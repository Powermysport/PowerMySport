import { describe, expect, it } from "vitest";

import { roadGeometry } from "@/modules/pathway/utils/roadGeometry";
import { createRoadWorld } from "@/modules/pathway/utils/roadWorld3d";

/**
 * The three.js road must put every pin where the SVG geometry says it is, open and flat,
 * because the HTML buttons and labels are laid out from these numbers in both renderers.
 * Projection needs no WebGL, so this runs in node.
 */
const STOPS = 6;
const TOLERANCE_PX = 1;

describe.each([
  { width: 800, viewportHeight: 900 },
  { width: 360, viewportHeight: 640 },
  { width: 320, viewportHeight: 568 },
])("road world at $width px", ({ width, viewportHeight }) => {
  it.each([0, 1])("matches the svg geometry at collapse %i", (collapse) => {
    const world = createRoadWorld(width, STOPS, viewportHeight);
    world.update({ collapse, position: 0, open: false });
    const projected = world.stops();
    const expected = roadGeometry(width, STOPS, collapse, viewportHeight).stops;

    expected.forEach((stop, i) => {
      // A pin head lifted in real perspective leans a little off its base, so compare the
      // base: where the pin touches the road. Flat, base and head are the same point.
      expect(Math.abs(projected[i].baseX - stop.x), `stop ${i + 1} x`).toBeLessThan(TOLERANCE_PX);
      expect(Math.abs(projected[i].baseY - stop.baseY), `stop ${i + 1} y`).toBeLessThan(
        TOLERANCE_PX
      );
      if (collapse === 1) {
        expect(Math.abs(projected[i].y - stop.y), `stop ${i + 1} head y`).toBeLessThan(
          TOLERANCE_PX
        );
      }
      expect(Math.abs(projected[i].radius - stop.radius), `stop ${i + 1} radius`).toBeLessThan(
        TOLERANCE_PX
      );
    });
    world.dispose();
  });
});
