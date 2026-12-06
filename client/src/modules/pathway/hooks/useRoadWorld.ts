"use client";

import { useCallback, useEffect, useRef } from "react";
import type { WebGLRenderer } from "three";

import { SHORT_VIEWPORT_PX } from "../utils/roadGeometry";
import type { ProjectedStop, RoadWorld, RoadWorldState } from "../utils/roadWorld3d";

type WorldModule = typeof import("../utils/roadWorld3d");

interface Engine {
  readonly mod: WorldModule;
  readonly renderer: WebGLRenderer;
  world: RoadWorld | null;
  key: string;
}

interface UseRoadWorldOptions {
  /** Load three.js and create the renderer. False tears it all down. */
  readonly enabled: boolean;
  readonly stopCount: number;
  readonly onReady: () => void;
  /** three.js failed to load, WebGL is unavailable, or the GPU context was lost. */
  readonly onFail: () => void;
}

/**
 * Owns the three.js renderer for the road. three.js is imported on demand, so a visitor
 * who never sees the road never downloads it, and the road falls back to SVG if anything
 * goes wrong. Rendering is explicit: `render` draws one frame and returns where each pin
 * landed, and the caller decides when (a tween frame or a resize). There is no loop.
 */
export function useRoadWorld({ enabled, stopCount, onReady, onFail }: UseRoadWorldOptions) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const callbacks = useRef({ onReady, onFail });

  useEffect(() => {
    callbacks.current = { onReady, onFail };
  }, [onReady, onFail]);

  useEffect(() => {
    if (!enabled) return;
    let disposed = false;

    import("../utils/roadWorld3d")
      .then((mod) => {
        const canvas = canvasRef.current;
        if (disposed || !canvas) return;
        const renderer = mod.createRoadRenderer(canvas, () => callbacks.current.onFail());
        engineRef.current = { mod, renderer, world: null, key: "" };
        callbacks.current.onReady();
      })
      .catch(() => {
        if (!disposed) callbacks.current.onFail();
      });

    return () => {
      disposed = true;
      const engine = engineRef.current;
      engineRef.current = null;
      engine?.world?.dispose();
      engine?.renderer.dispose();
    };
  }, [enabled]);

  /** Draws one frame. Null until three.js has loaded. */
  const render = useCallback(
    (
      width: number,
      viewportHeight: number,
      state: RoadWorldState,
      maxHeight: number = Infinity
    ): ProjectedStop[] | null => {
      const engine = engineRef.current;
      if (!engine) return null;

      // The world only depends on the layout, so it is rebuilt on a width, orientation or
      // available-height change.
      const key = `${width}|${viewportHeight < SHORT_VIEWPORT_PX}|${stopCount}|${maxHeight}`;
      if (engine.key !== key || !engine.world) {
        engine.world?.dispose();
        engine.world = engine.mod.createRoadWorld(width, stopCount, viewportHeight, maxHeight);
        engine.renderer.setSize(width, engine.world.height);
        engine.key = key;
      }
      engine.world.update(state);
      engine.renderer.render(engine.world.scene, engine.world.camera);
      return engine.world.stops();
    },
    [stopCount]
  );

  return { canvasRef, render };
}
