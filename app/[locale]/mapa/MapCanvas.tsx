"use client";

import React, { useRef } from "react";
import { MapContainer, TileLayer, Marker, Tooltip, Popup } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import Link from "next/link";
import { Skull, ArrowRight } from "lucide-react";
import { useTranslations, useLocale } from "next-intl";
import type { Point } from "./points";
import { MapControls } from "./components/MapControls";
import { CategoryFilter } from "./components/CategoryFilter";
import { useMapControls } from "./hooks/useMapControls";
import { Atmosphere } from "../../components/Atmosphere";
import {
  CATEGORIES,
  HOME_CENTER,
  HOME_ZOOM,
  TILE_URLS,
  TILE_ATTRIBUTION,
  WORLD_BOUNDS,
  type CategoryKey
} from "./constants";

interface MapCanvasProps {
  points?: Point[];
  initialCenter?: [number, number];
  compact?: boolean; // Compact mode for sidebar
  zoom?: number; // Custom zoom level
  hideControls?: boolean; // Hide map controls
  hideFilters?: boolean; // Hide category filters
  hideAtmosphere?: boolean; // Hide atmospheric effects
}

function useThemeDark(): boolean {
  const [isDark, setIsDark] = React.useState(false);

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
const getMarkerIcon = (color: string, dark: boolean) => {
  const key = color + String(dark);
  const existing = markerIcons.get(key);
  if (existing) return existing;
  const icon = L.divIcon({
    className: "nf-map-point",
    html: `<span aria-hidden="true" style="display:grid;width:44px;height:44px;place-items:center;border-radius:50%;background:transparent;"><span style="display:block;width:14px;height:14px;border-radius:50%;background:${color};border:2px solid ${dark ? '#111827' : '#ffffff'};box-shadow:0 0 0 1px ${dark ? '#ffffff55' : '#11182755'},0 2px 7px #0005;"></span></span>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -12],
  });
  markerIcons.set(key, icon);
  return icon;
};

const allowMapMotion = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export default function MapCanvas({
  points = [],
  initialCenter,
  compact = false,
  zoom,
  hideControls = false,
  hideFilters = false,
  hideAtmosphere = false
}: MapCanvasProps) {
  const isDark = useThemeDark();
  const mapRef = useRef<L.Map | null>(null);
  const { activeCats, toggleCat } = useMapControls();
  const [locationError, setLocationError] = React.useState<string | null>(null);
  const t = useTranslations('Map');
  const tr = useTranslations('Routes');
  const tm = useTranslations('Data.points');
  const locale = useLocale();
  const [touchDevice, setTouchDevice] = React.useState(false);
  const [exploring, setExploring] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const sync = () => { setTouchDevice(mq.matches); setExploring(false); };
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  React.useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const enabled = !touchDevice || exploring;
    if (enabled) { map.dragging.enable(); map.touchZoom.enable(); }
    else { map.dragging.disable(); map.touchZoom.disable(); map.closePopup(); }
  }, [touchDevice, exploring]);
  const getPointName = React.useCallback((point: Point) => {
    const key = `${point.id}.name`;
    if (typeof tm.has === 'function' && tm.has(key)) {
      return tm(key);
    }
    return point.name;
  }, [tm]);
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

  const recenter = React.useCallback(() => {
    mapRef.current?.setView(initialCenter || HOME_CENTER, zoom || HOME_ZOOM, { animate: allowMapMotion() });
  }, [initialCenter, zoom]);

  const locate = React.useCallback(() => {
    setLocationError(null);
    if (!navigator.geolocation) {
      setLocationError(t('locationError.notSupported'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const ll: L.LatLngExpression = [pos.coords.latitude, pos.coords.longitude];
        mapRef.current?.setView(ll, Math.max(12, mapRef.current?.getZoom() ?? 12), { animate: allowMapMotion() });
      },
      () => setLocationError(t('locationError.failed')),
      { enableHighAccuracy: true, timeout: 5000 }
    );
  }, [t]);

  const [isGhostMode, setIsGhostMode] = React.useState(false);
  const toggleGhost = React.useCallback(() => setIsGhostMode(prev => !prev), []);

  const [isNomadMode, setIsNomadMode] = React.useState(false);
  const toggleNomad = React.useCallback(() => setIsNomadMode(prev => !prev), []);

  // Filter points based on active categories and ghost/nomad mode
  const filteredPoints = React.useMemo(() => {
    if (activeCats.size === 0) return [];

    return points.filter((p) => {
      // Ghost logic: if point is ghost, only show if mode is ON
      if (p.isGhost && !isGhostMode) return false;

      const categoryKey = isCategoryKey(p.category) ? p.category : undefined;

      // Nomad logic: if mode is ON, only show wifi and cowork
      if (isNomadMode) {
        return Boolean(categoryKey && activeCats.has(categoryKey) && (categoryKey === 'wifi' || categoryKey === 'cowork'));
      }

      return categoryKey ? activeCats.has(categoryKey) : false;
    });
  }, [points, activeCats, isGhostMode, isNomadMode]);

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
    <div className={`relative overflow-hidden z-0 ${compact ? 'h-[300px]' : 'h-[65svh] min-h-[360px] sm:h-[62vh] sm:min-h-[420px]'}`}>
      {/* MAP */}
      <div className="absolute inset-0 z-0">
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
          attributionControl
          className="h-full w-full"
        >
          <TileLayer
            url={isDark ? TILE_URLS.dark : TILE_URLS.light}
            attribution={TILE_ATTRIBUTION}
          />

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
                icon={getMarkerIcon(color, isDark)}
                title={getPointName(p)}
                alt={getPointName(p)}
                keyboard
              >
                <Tooltip direction="top" offset={[0, -6]} opacity={0.95}>
                  {getPointName(p)}
                </Tooltip>
                <Popup>
                  <div className="min-w-[140px] space-y-2 py-1">
                    <div className="text-base font-semibold leading-tight">{getPointName(p)}</div>
                    <div className="text-xs opacity-80">
                      {t('legend.category')}: <span className="font-medium">{categoryLabel}</span>
                    </div>
                    {p.townSlug && (
                      <Link
                        href={`/${locale}/rutas-magicas/lago-atitlan/${p.townSlug}`}
                        className="mt-2 inline-flex min-h-[44px] items-center gap-1 font-semibold text-[#087c95] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
                      >
                        {tr('viewFullGuide')} <ArrowRight className="w-3 h-3" />
                      </Link>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {touchDevice && !exploring && (
        <div className="absolute inset-0 z-[25] grid place-items-center bg-background/15" style={{ touchAction: "pan-y" }}>
          <button type="button" onClick={() => setExploring(true)} className="min-h-[48px] touch-manipulation rounded-full border border-primary/40 bg-card px-5 text-sm font-semibold text-foreground shadow-lg active:opacity-75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
            {locale === "es" ? "Explorar mapa" : "Explore map"}
          </button>
        </div>
      )}
      {touchDevice && exploring && (
        <button type="button" onClick={() => setExploring(false)} className="absolute bottom-8 right-3 z-[40] min-h-[44px] touch-manipulation rounded-full border border-border bg-card px-4 text-sm font-semibold text-foreground shadow-lg active:opacity-75 focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
          {locale === "es" ? "Salir del mapa" : "Exit map"}
        </button>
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
      {!compact && !hideFilters && <div role="status" className="pointer-events-none absolute bottom-8 left-3 z-20 rounded-full border border-border/70 bg-card/95 px-3 py-1.5 text-xs font-medium text-foreground shadow-sm">{filteredPoints.length} / {points.length} {t('stats.places')}</div>}

      {/* Map Controls */}
      {!hideControls && (
        <MapControls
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
