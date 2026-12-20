"use client";

import { useEffect } from "react";
import { useMap } from "react-leaflet";
import type { Map as LibreMap } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";

const LOAD_TIMEOUT_MS = 12000;
type MaplibreLayer = ReturnType<typeof import("@maplibre/maplibre-gl-leaflet").maplibreGL>;

interface OpenFreeMapLayerProps {
  style: string;
  attribution: string;
  onFailure: () => void;
  onReady: (style: string) => void;
}

/** Leaflet keeps ownership of the camera/markers. MapLibre only draws the base map. */
export function OpenFreeMapLayer({ style, attribution, onFailure, onReady }: OpenFreeMapLayerProps) {
  const map = useMap();

  useEffect(() => {
    let cancelled = false;
    let failed = false;
    let loaded = false;
    let consecutiveErrors = 0;
    let layer: MaplibreLayer | undefined;
    let gl: LibreMap | undefined;

    const fail = () => {
      if (cancelled || failed) return;
      failed = true;
      onFailure();
    };
    const timer = window.setTimeout(() => {
      if (!loaded) fail();
    }, LOAD_TIMEOUT_MS);
    const onLoad = () => {
      loaded = true;
      if (layer) layer.getContainer().dataset.nfBasemapReady = "true";
      consecutiveErrors = 0;
      window.clearTimeout(timer);
      if (!cancelled) onReady(style);
    };
    const onError = () => {
      if (!loaded || ++consecutiveErrors >= 3) fail();
    };
    const onIdle = () => {
      consecutiveErrors = 0;
    };

    const initialize = async () => {
      try {
        // A browser without WebGL2 should use raster tiles immediately.
        const probe = document.createElement("canvas").getContext("webgl2");
        if (!probe) {
          fail();
          return;
        }
        probe.getExtension("WEBGL_lose_context")?.loseContext();

        const { maplibreGL } = await import("@maplibre/maplibre-gl-leaflet");
        if (cancelled || failed) return;

        layer = maplibreGL({
          style,
          interactive: false,
          attributionControl: false,
          fadeDuration: 0,
        });

        // Leaflet may register the layer before WebGL creation finishes.
        // Safely remove a partially initialized layer if its constructor fails.
        const currentLayer = layer;
        const originalRemove = currentLayer.onRemove.bind(currentLayer);
        currentLayer.onRemove = (leafletMap) => {
          if (!currentLayer.getMaplibreMap()) {
            currentLayer.getContainer()?.remove();
            return currentLayer;
          }
          return originalRemove(leafletMap);
        };

        currentLayer.addTo(map);
        currentLayer.getContainer().dataset.nfBasemapStyle = style;
        gl = currentLayer.getMaplibreMap();
        gl.on("load", onLoad);
        gl.on("error", onError);
        gl.on("idle", onIdle);
        gl.on("webglcontextlost", fail);
      } catch {
        fail();
      }
    };

    map.attributionControl?.addAttribution(attribution);
    void initialize();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      gl?.off("load", onLoad);
      gl?.off("error", onError);
      gl?.off("idle", onIdle);
      gl?.off("webglcontextlost", fail);
      if (layer && map.hasLayer(layer)) map.removeLayer(layer);
      map.attributionControl?.removeAttribution(attribution);
    };
  }, [map, style, attribution, onFailure, onReady]);

  return null;
}
