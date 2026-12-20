import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isOutsideDomePixel } from "./meteociel.js";
import { THEME_PALETTES, transformPixelForNervDark } from "./tileProcessor.js";

describe("NERV dark tile processor & department contour legibility", () => {
  it("classifies only exact RGB(128,128,128) as outside-radar dome", () => {
    assert.equal(isOutsideDomePixel(128, 128, 128), true);
    assert.equal(isOutsideDomePixel(127, 127, 127), false);
    assert.equal(isOutsideDomePixel(191, 191, 191), false);
    assert.equal(isOutsideDomePixel(63, 63, 63), false);
    assert.equal(isOutsideDomePixel(255, 255, 255), false);
  });

  it("renders French department contour RGB(127) and RGB(191) brightly distinct from outside dome", () => {
    const outside = transformPixelForNervDark(128, 128, 128, 255, "original", "radar");
    const deptCore = transformPixelForNervDark(127, 127, 127, 255, "original", "radar");
    const deptEdge = transformPixelForNervDark(191, 191, 191, 255, "original", "radar");
    const dryBg = transformPixelForNervDark(255, 255, 255, 255, "original", "radar");

    assert.deepEqual(outside.slice(0, 3), THEME_PALETTES.original.outsideRgb);
    assert.deepEqual(dryBg.slice(0, 3), THEME_PALETTES.original.voidRgb);

    // Core department contour must have high red/amber brightness (> 180) vs void (< 10) and dome (20)
    assert.ok(deptCore[0] > 180, `Expected bright dept core R, got ${deptCore[0]}`);
    assert.ok(deptCore[1] > 120, `Expected bright dept core G, got ${deptCore[1]}`);
    assert.ok(deptEdge[0] > 120, `Expected visible dept AA edge R, got ${deptEdge[0]}`);
    assert.ok(deptCore[0] > deptEdge[0], "Core contour should be brighter than anti-aliased edge");
  });

  it("renders coastlines RGB(0/63/95) sharply across themes", () => {
    const coast0 = transformPixelForNervDark(0, 0, 0, 255, "original", "radar");
    const coast63 = transformPixelForNervDark(63, 63, 63, 255, "original", "radar");
    const coast95 = transformPixelForNervDark(95, 95, 95, 255, "original", "radar");

    assert.ok(coast0[0] > 235);
    assert.ok(coast63[0] > 200);
    assert.ok(coast95[0] > 140);
  });

  it("preserves exact scientific precipitation colors in non-mono themes", () => {
    const rainGreen = transformPixelForNervDark(1, 253, 1, 255, "original", "radar");
    assert.deepEqual(rainGreen, [1, 253, 1, 255]);

    const hailGrey = transformPixelForNervDark(238, 238, 238, 255, "original", "radar");
    assert.deepEqual(hailGrey, [238, 238, 238, 255]);
  });

  it("converts precipitation pixels to luminance grayscale in mono theme", () => {
    const monoRain = transformPixelForNervDark(253, 0, 0, 255, "mono", "radar");
    assert.equal(monoRain[0], monoRain[1]);
    assert.equal(monoRain[1], monoRain[2]);
  });
});
