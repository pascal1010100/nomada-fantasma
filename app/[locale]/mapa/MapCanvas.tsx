"use client";
import { hasMapTownGuide } from './lib/mapTowns';

import React, { useRef } from "react";
import { MapContainer, TileLayer, Marker, Tooltip, Popup, CircleMarker, Circle, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { Skull, ArrowRight, Hand, LockOpen } from "lucide-react";
import { useTranslations, useLocale } from "next-intl";
import type { Point } from "./points";
import { filterMapVisibility } from "./lib/mapPoints";
import { MapControls } from "./components/MapControls";
import { CategoryFilter } from "./components/CategoryFilter";
import { useMapControls } from "./hooks/useMapControls";
import { Atmosphere } from "../../components/Atmosphere";
import { getMapBasemap } from "./tileSource";
import { OpenFreeMapLayer } from "./components/OpenFreeMapLayer";
import {
  CATEGORIES,
  HOME_CENTER,
  HOME_ZOOM,
  WORLD_BOUNDS,
  type CategoryKey
} from "./constants";

export interface MapCanvasProps {
  points?: Point[];
  fitPoints?: Point[];
  fitKey?: string;
  initialCenter?: [number, number];
  compact?: boolean; // Compact mode for sidebar
  zoom?: number; // Custom zoom level
  hideControls?: boolean; // Hide map controls
  hideFilters?: boolean; // Hide category filters
  hideAtmosphere?: boolean; // Hide atmospheric effects
  explorer?: boolean;
  panoramic?: boolean;
  selectedPointId?: string;
  focusRequest?: { id: string } | null;
  onSelectPoint?: (id: string) => void;
  onClearSelection?: () => void;
  onNearbyPoints?: (ids: string[]) => void;
  modes?: { ghost: boolean; nomad: boolean };
  onToggleMode?: (mode: "ghost" | "nomad") => void;
}

function useThemeDark(): boolean {
  const [isDark, setIsDark] = React.useState(() => typeof document !== "undefined" && document.documentElement.classList.contains("dark"));

  React.useEffect(() => {
    const root = document.documentElement;
    const update = () => setIsDark(root.classList.contains("dark"));
    update();

    const obs = new MutationObserver(update);
    obs.observe(root, { attributes: true, attributeFilter: ["class"] });

    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    const onChange = () => update();
    mq?.addEventListener?.("change", onChange);

    return () => {
      obs.disconnect();
      mq?.removeEventListener?.("change", onChange);
    };
  }, []);

  return isDark;
}

const categoryColor = (cat?: string) => {
  const found = CATEGORIES.find((c) => c.key === cat);
  return found?.color ?? "#38BDF8";
};

const isCategoryKey = (value: Point["category"]): value is CategoryKey =>
  CATEGORIES.some((c) => c.key === value);

// Static, centered markers: shared icons avoid per-marker animations and style tags.
const markerIcons = new Map<string, L.DivIcon>();
const getMarkerIcon = (color: string, dark: boolean, touch: boolean, selected: boolean) => {
  const size = touch ? 44 : 30;
  const key = `${color}-${dark}-${size}-${selected}`;
  const existing = markerIcons.get(key);
  if (existing) return existing;
  const icon = L.divIcon({
    className: selected ? "nf-map-point nf-map-point-selected" : "nf-map-point",
    html: `<span aria-hidden="true" style="display:grid;width:${size}px;height:${size}px;place-items:center;border-radius:50%;background:transparent;"><span class="nf-map-marker-core" style="position:relative;color:${color};display:grid;place-items:center;width:${selected ? 30 : 19}px;height:${selected ? 30 : 19}px;border-radius:50%;background:${dark ? '#08121e' : '#ffffff'};border:2px solid ${color};box-shadow:0 0 0 ${selected ? 5 : 1}px ${selected ? color + '44' : '#0f172a33'},0 2px 9px #0005;"><span style="width:${selected ? 12 : 7}px;height:${selected ? 12 : 7}px;background:${color};border-radius:50%;"></span></span></span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -12],
  });
  markerIcons.set(key, icon);
  return icon;
};

const allowMapMotion = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const touchQuery = "(pointer: coarse)";
const getTouch = () => window.matchMedia(touchQuery).matches;
const getServerTouch = () => false;
function subscribeTouch(listener: () => void) {
  const media = window.matchMedia(touchQuery);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

/** Keep vertical page scrolling native until a touch user explicitly moves the map. */
function MapGestures({ allow }: { allow: boolean }) {
  const map = useMap();
  React.useEffect(() => {
    for (const handler of [map.dragging, map.touchZoom, map.doubleClickZoom]) {
      if (allow) handler.enable();
      else handler.disable();
    }
    const container = map.getContainer();
    container.classList.toggle("nf-map-page-scroll", !allow);
    return () => { container.classList.remove("nf-map-page-scroll"); };
  }, [map, allow]);
  return null;
}

/** Runs inside the map context, after Leaflet creates its actual instance. */
function MapViewport({ explorer, fit, fitKey, focusRequest, markerRefs, onClearSelection }: {
  explorer: boolean;
  fit: (map: L.Map) => void;
  fitKey: string;
  focusRequest?: { id: string } | null;
  markerRefs: React.RefObject<Map<string, L.Marker>>;
  onClearSelection?: () => void;
}) {
  const map = useMap();
  const lastFit = React.useRef<string | null>(null);
  const lastFocus = React.useRef<typeof focusRequest>(null);
  React.useEffect(() => {
    if (!explorer) return;
    // The Places tab hides the canvas on small screens. Never fit or fly
    // against a zero-size map: defer until its ResizeObserver sees real size.
    const syncViewport = () => {
      const container = map.getContainer();
      if (!container.clientWidth || !container.clientHeight) return;
      map.invalidateSize({ pan: true, animate: false, debounceMoveend: true });
      if (lastFit.current !== fitKey) {
        fit(map);
        lastFit.current = fitKey;
      }
      if (!focusRequest) {
        if (lastFocus.current) map.stop();
        lastFocus.current = null;
        return;
      }
      if (lastFocus.current === focusRequest) return;
      const marker = markerRefs.current.get(focusRequest.id);
      if (!marker) return;
      lastFocus.current = focusRequest;
      const target = marker.getLatLng();
      const targetZoom = Math.max(15, map.getZoom());
      map.stop();
      if (!allowMapMotion() || (map.getCenter().equals(target) && map.getZoom() === targetZoom)) {
        map.setView(target, targetZoom, { animate: false });
      } else {
        map.flyTo(target, targetZoom, { duration: 0.65 });
      }
    };
    syncViewport();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(syncViewport);
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, explorer, fit, fitKey, focusRequest, markerRefs]);

  React.useEffect(() => {
    if (!explorer || !onClearSelection) return;
    map.on("click", onClearSelection);
    return () => { map.off("click", onClearSelection); };
  }, [map, explorer, onClearSelection]);

  // Compact town maps retain their original resize treatment.
  React.useEffect(() => {
    if (explorer || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => map.invalidateSize({ pan: true, animate: false, debounceMoveend: true }));
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map, explorer]);
  return null;
}

/** A geographic scale follows the actual map projection and zoom. */
function ExplorerScale() {
  const map = useMap();
  React.useEffect(() => {
    const scale = L.control.scale({ position: "bottomleft", imperial: false, maxWidth: 100 });
    scale.addTo(map);
    return () => { scale.remove(); };
  }, [map]);
  return null;
}

export default function MapCanvas({
  points = [],
  fitPoints,
  fitKey = "map",
  initialCenter,
  compact = false,
  zoom,
  hideControls = false,
  hideFilters = false,
  hideAtmosphere = false,
  explorer = false,
  panoramic = false,
  selectedPointId,
  focusRequest,
  onSelectPoint,
  onClearSelection,
  onNearbyPoints,
  modes,
  onToggleMode,
}: MapCanvasProps) {
  const isDark = useThemeDark();
  const touch = React.useSyncExternalStore(subscribeTouch, getTouch, getServerTouch);
  const [moveMap, setMoveMap] = React.useState(false);
  const allowGestures = !touch || moveMap;
  const [basemapFailed, setBasemapFailed] = React.useState(false);
  const [readyStyle, setReadyStyle] = React.useState<string | null>(null);
  const tileSource = getMapBasemap(isDark, process.env.NEXT_PUBLIC_MAPTILER_API_KEY, basemapFailed);
  const onBasemapFailure = React.useCallback(() => setBasemapFailed(true), []);
  const onBasemapReady = React.useCallback((style: string) => setReadyStyle(style), []);
  const mapRef = useRef<L.Map | null>(null);
  const markerRefs = useRef(new Map<string, L.Marker>());
  const [userPosition, setUserPosition] = React.useState<{ lat: number; lng: number; accuracy: number } | null>(null);
  const { activeCats, toggleCat } = useMapControls();
  const [locationError, setLocationError] = React.useState<string | null>(null);
  const t = useTranslations('Map');
  const tr = useTranslations('Routes');
  const tm = useTranslations('Data.points');
  const locale = useLocale();
  const getPointName = React.useCallback((point: Point) => {
    const key = `${point.id}.name`;
    if (typeof tm.has === 'function' && tm.has(key)) {
      return tm(key);
    }
    return locale === 'en' ? point.nameEn || point.name : point.name;
  }, [tm, locale]);
  const getCategoryLabel = React.useCallback((key: string) => {
    try {
      return t(`categories.${key}`);
    } catch {
      return key;
    }
  }, [t]);

  // Invalidate size when theme changes
  React.useEffect(() => {
    const t = setTimeout(() => mapRef.current?.invalidateSize(), 60);
    return () => clearTimeout(t);
  }, [isDark]);

  // Map controls
  const zoomIn = React.useCallback(() => mapRef.current?.zoomIn(), []);
  const zoomOut = React.useCallback(() => mapRef.current?.zoomOut(), []);


  const locate = () => {
    setLocationError(null);
    if (explorer) onClearSelection?.();
    if (!navigator.geolocation) {
      setLocationError(t('locationError.notSupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const ll: L.LatLngExpression = [pos.coords.latitude, pos.coords.longitude];
        setUserPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy });
        mapRef.current?.setView(ll, Math.max(12, mapRef.current?.getZoom() ?? 12), { animate: allowMapMotion() });
      },
      () => setLocationError(t('locationError.failed')),
      { enableHighAccuracy: true, timeout: 5000 }
    );
  };

  const [localGhost, setLocalGhost] = React.useState(false);
  const [localNomad, setLocalNomad] = React.useState(false);
  const isGhostMode = modes?.ghost ?? localGhost;
  const isNomadMode = modes?.nomad ?? localNomad;
  const toggleGhost = React.useCallback(() => {
    if (onToggleMode) onToggleMode("ghost");
    else setLocalGhost(prev => !prev);
  }, [onToggleMode]);
  const toggleNomad = React.useCallback(() => {
    if (onToggleMode) onToggleMode("nomad");
    else setLocalNomad(prev => !prev);
  }, [onToggleMode]);

  const filteredPoints = React.useMemo(
    () => explorer ? points : filterMapVisibility(points, activeCats, isGhostMode, isNomadMode),
    [explorer, points, activeCats, isGhostMode, isNomadMode]
  );

  const fitVisiblePoints = React.useCallback((mapOverride?: L.Map, fitSource?: Point[]) => {
    const map = mapOverride ?? mapRef.current;
    if (!map) return;
    map.stop();
    map.closePopup();
    const fittingPoints = fitSource ?? filteredPoints;
    if (!fittingPoints.length) {
      map.setView(initialCenter || HOME_CENTER, zoom || HOME_ZOOM, { animate: false });
      return;
    }
    if (fittingPoints.length === 1) {
      const point = fittingPoints[0];
      map.setView([point.lat, point.lng], 15, { animate: false });
      return;
    }
    const narrow = map.getContainer().clientWidth < 640;
    map.fitBounds(L.latLngBounds(fittingPoints.map(point => L.latLng(point.lat, point.lng))), {
      maxZoom: 15,
      paddingTopLeft: narrow ? [20, 24] : [78, 36],
      paddingBottomRight: narrow ? [20, 140] : [32, 42],
      animate: false,
    });
  }, [filteredPoints, initialCenter, zoom]);

  const fitInitialScope = React.useCallback((map: L.Map) => fitVisiblePoints(map, fitPoints), [fitVisiblePoints, fitPoints]);

  const recenter = React.useCallback(() => {
    if (explorer) { onClearSelection?.(); fitVisiblePoints(); }
    else mapRef.current?.setView(initialCenter || HOME_CENTER, zoom || HOME_ZOOM, { animate: allowMapMotion() });
  }, [explorer, fitVisiblePoints, initialCenter, zoom, onClearSelection]);

  const chooseMarker = (point: Point) => {
    if (selectedPointId === point.id) { onSelectPoint?.(point.id); return; }
    const map = mapRef.current;
    if (explorer && map && onNearbyPoints) {
      // Use the real projected hit targets, not shifted or invented coordinates.
      // When pins overlap, offer the corresponding places for an exact choice.
      const target = map.latLngToContainerPoint([point.lat, point.lng]);
      const size = touch ? 44 : 30;
      const nearby = filteredPoints.filter(candidate => {
        const position = map.latLngToContainerPoint([candidate.lat, candidate.lng]);
        return Math.abs(position.x - target.x) < size && Math.abs(position.y - target.y) < size;
      });
      if (nearby.length > 1) {
        onNearbyPoints(nearby.map(candidate => candidate.id));
        return;
      }
    }
    onSelectPoint?.(point.id);
  };

  const categoryCounts = React.useMemo(() => {
    return points.reduce<Partial<Record<CategoryKey, number>>>((acc, point) => {
      if ((!point.isGhost || isGhostMode) && isCategoryKey(point.category)) {
        const key = point.category;
        acc[key] = (acc[key] ?? 0) + 1;
      }
      return acc;
    }, {});
  }, [points, isGhostMode]);

  return (
    <div id={explorer ? "map-viewport" : undefined} className={`relative overflow-hidden z-0 ${compact ? 'h-[300px]' : explorer ? `nf-map-explorer ${panoramic ? "nf-map-panoramic-height" : "nf-map-standard-height"}` : 'h-[56svh] min-h-[420px] sm:h-[62vh]'}`}>
      {/* MAP */}
      <div className={`absolute inset-0 z-0${tileSource.provider === "osm" ? " nf-map-osm" : ""}`}>
        <MapContainer
          ref={mapRef}
          center={initialCenter || HOME_CENTER}
          zoom={zoom || HOME_ZOOM}
          minZoom={2}
          maxZoom={18}
          maxBounds={L.latLngBounds(
            L.latLng(WORLD_BOUNDS.southWest[0], WORLD_BOUNDS.southWest[1]),
            L.latLng(WORLD_BOUNDS.northEast[0], WORLD_BOUNDS.northEast[1])
          )}
          maxBoundsViscosity={0.9}
          worldCopyJump={false}
          zoomControl={false}
          scrollWheelZoom={false}
          dragging={allowGestures}
          touchZoom={allowGestures}
          doubleClickZoom={allowGestures}
          attributionControl
          className="h-full w-full"
        >
          <MapGestures allow={allowGestures} />
          {explorer && <ExplorerScale />}
          {tileSource.provider === "openfreemap" ? (
            <OpenFreeMapLayer
              key={tileSource.id}
              style={tileSource.style}
              attribution={tileSource.attribution}
              onFailure={onBasemapFailure}
              onReady={onBasemapReady}
            />
          ) : (
            <TileLayer
              key={tileSource.id}
              url={tileSource.url}
              attribution={tileSource.attribution}
              eventHandlers={tileSource.provider === "maptiler" ? { tileerror: onBasemapFailure } : undefined}
            />
          )}

          {userPosition && (
            <>
              <Circle center={[userPosition.lat, userPosition.lng]} radius={userPosition.accuracy}
                pathOptions={{ color: "#38bdf8", weight: 1, fillOpacity: 0.12 }} interactive={false} />
              <CircleMarker center={[userPosition.lat, userPosition.lng]} radius={7}
                pathOptions={{ color: "#ffffff", fillColor: "#0284c7", fillOpacity: 1, weight: 2 }}>
                <Tooltip>{t("controls.locate")}</Tooltip>
              </CircleMarker>
            </>
          )}
          {filteredPoints.map((p, i) => {
            const category = p.category;
            const categoryLabel = getCategoryLabel(category);
            // Use a special color for ghost points if needed, or just standard category color
            const color = p.isGhost ? "#A855F7" : categoryColor(category); // Purple for ghosts

            // Custom icon logic could go here, for now we stick to the neon pin but with correct category color
            return (
              <Marker
                key={p.id ?? `${p.lat}-${p.lng}-${i}`}
                position={[p.lat, p.lng]}
                icon={getMarkerIcon(color, isDark, touch, selectedPointId === p.id)}
                zIndexOffset={selectedPointId === p.id ? 1000 : 0}
                ref={marker => { if (marker) markerRefs.current.set(p.id, marker); else markerRefs.current.delete(p.id); }}
                bubblingMouseEvents={false}
                eventHandlers={explorer ? { click: () => chooseMarker(p) } : undefined}
                title={getPointName(p)}
                alt={getPointName(p)}
                keyboard
              >
                <Tooltip direction="top" offset={[0, -6]} opacity={0.95}>
                  {getPointName(p)}
                </Tooltip>
                {!explorer && <Popup className="nf-place-popup" maxHeight={p.isGhost ? (touch ? 195 : 270) : undefined} maxWidth={touch ? 200 : 240} autoPanPaddingTopLeft={[68, 12]} autoPanPaddingBottomRight={[12, touch ? 76 : 36]}>
                  <div className="min-w-[140px] space-y-2 py-1 pr-2">
                    <div className="text-base font-semibold leading-tight">{getPointName(p)}</div>
                    <div className="text-xs opacity-80">
                      {t('legend.category')}: <span className="font-medium">{categoryLabel}</span>
                    </div>
                    {p.isGhost && <div className="space-y-1 rounded-lg border border-purple-500/30 bg-purple-500/10 p-2 text-xs leading-relaxed text-purple-900 dark:text-purple-100">
                      <div className="font-semibold">{locale === 'es' ? 'Modo Fantasma · Referencia' : 'Ghost Mode · Reference'}</div>
                      {p.accessNote && <p>{locale === 'en' ? p.accessNote.en : p.accessNote.es}</p>}
                    </div>}
                    {!p.isGhost && p.accessNote && <p className="text-xs leading-relaxed opacity-90">{locale === 'en' ? p.accessNote.en : p.accessNote.es}</p>}
                    {explorer && !p.referenceOnly && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.lat},${p.lng}`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 font-medium text-[#087c95] dark:text-sky-300 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{locale === 'es' ? 'Abrir ubicación' : 'Open location'} <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" /></a>}
                    {explorer && p.sourceUrl && <a href={p.sourceUrl} target="_blank" rel="noopener noreferrer" className="block min-h-11 text-xs font-medium text-[#087c95] dark:text-sky-300 hover:underline">{p.isGhost ? (locale === 'es' ? 'Fuente de información' : 'Information source') : (locale === 'es' ? 'Fuente cartográfica' : 'Location source')}</a>}
                    {p.townSlug && hasMapTownGuide(p.townSlug) && (
                      <Link
                        href={`/${locale}/rutas-magicas/lago-atitlan/${p.townSlug}`}
                        className="mt-2 inline-flex min-h-[44px] items-center gap-1 font-semibold text-[#087c95] dark:text-sky-300 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                      >
                        {tr('viewFullGuide')} <ArrowRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </Popup>}
              </Marker>
            );
          })}
          <MapViewport explorer={explorer} fit={fitInitialScope} fitKey={fitKey} focusRequest={focusRequest} markerRefs={markerRefs} onClearSelection={onClearSelection} />
        </MapContainer>
      </div>

      {tileSource.provider === "openfreemap" && readyStyle !== tileSource.style && (
        <div role="status" className="pointer-events-none absolute inset-x-0 top-1/2 z-20 mx-auto w-fit -translate-y-1/2 rounded-full border border-border bg-card/95 px-3 py-2 text-xs text-foreground shadow-sm">
          {t("locating")}
        </div>
      )}

      {tileSource.provider === "maptiler" && (
        <a href="https://www.maptiler.com/" className="absolute bottom-1 left-2 z-20 rounded bg-white px-1.5 py-1" aria-label="MapTiler">
          {/* Use the provider’s official logo; no image optimization or credential required. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="https://api.maptiler.com/resources/logo.svg" alt="MapTiler" className="h-4 w-auto" />
        </a>
      )}

      {/* Atmosphere Effects */}
      {!hideAtmosphere && <Atmosphere active={isGhostMode} />}

      {!hideAtmosphere && (
        <>
          <div aria-hidden className="pointer-events-none absolute inset-0 z-10 nf-map-vignette" />
          {isGhostMode && <div aria-hidden className="pointer-events-none absolute bottom-10 right-4 z-20 text-purple-500"><Skull className="h-6 w-6" /></div>}
        </>
      )}
      {locationError && (
        <div role="alert" className="absolute inset-x-3 bottom-10 z-[60] mx-auto flex w-fit max-w-[90%] items-center gap-3 rounded-xl border border-border bg-card p-3 text-sm text-foreground shadow-sm">
          <span>{locationError}</span>
          <button type="button" onClick={() => setLocationError(null)} className="min-h-[44px] shrink-0 rounded-lg px-2 font-medium text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">{t('close')}</button>
        </div>
      )}
      {!explorer && !compact && !hideFilters && <div role="status" className="pointer-events-none absolute bottom-8 left-3 z-20 rounded-full border border-border/70 bg-card/95 px-3 py-1.5 text-xs font-medium text-foreground shadow-sm">{filteredPoints.length} / {points.length} {t('stats.places')}</div>}

      {/* Map Controls */}
      {!hideControls && (
        <MapControls
          compact={compact}
          mobile={touch && explorer && !compact}
          showExplorationModes={!explorer}
          onZoomIn={zoomIn}
          onZoomOut={zoomOut}
          onLocate={locate}
          onRecenter={recenter}
          onToggleGhost={toggleGhost}
          isGhostMode={isGhostMode}
          onToggleNomad={toggleNomad}
          isNomadMode={isNomadMode}
        />
      )}

      {touch && (
        <button
          type="button"
          data-map-gesture-toggle
          onClick={() => setMoveMap(value => !value)}
          title={moveMap ? t("touch.releaseHint") : t("touch.moveHint")}
          className={`absolute bottom-[100px] left-1/2 z-[35] inline-flex min-h-[44px] -translate-x-1/2 whitespace-nowrap items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold shadow-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary motion-reduce:transition-none ${moveMap ? "border-primary bg-card text-primary" : "border-border/80 bg-card text-foreground"}`}
        >
          {moveMap ? <LockOpen aria-hidden="true" className="h-4 w-4 shrink-0" /> : <Hand aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />}
          {moveMap ? t("touch.release") : t("touch.move")}
        </button>
      )}

      {/* Category Filters */}
      {!hideFilters && (
        <CategoryFilter
          activeCats={activeCats}
          onToggleCategory={toggleCat}
          categoryCounts={categoryCounts}
        />
      )}
    </div>
  );
}
