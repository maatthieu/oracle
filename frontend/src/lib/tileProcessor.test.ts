import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  WORLD_SIZE,
  filterStationsInBounds,
  isOutsideDomePixel,
  summarizeVisibleStations,
} from "./meteociel.js";
import {
  THEME_PALETTES,
  analyzeOverviewTile,
  analyzeViewportTiles,
  isBorderOrCoastPixel,
  sampleRadarPixelWithNeighborhood,
  transformBasemapPixelForNervDark,
  transformOrthoPixelForNervDark,
  transformPixelForNervDark,
  transformPixelForRadarOverlay,
} from "./tileProcessor.js";

function makeGrid(width: number, height: number, fill: [number, number, number] = [255, 255, 255]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = fill[0];
    data[i * 4 + 1] = fill[1];
    data[i * 4 + 2] = fill[2];
    data[i * 4 + 3] = 255;
  }
  return { data, width, height };
}

function setPx(
  grid: { data: Uint8ClampedArray; width: number },
  x: number,
  y: number,
  rgb: [number, number, number],
) {
  const i = (y * grid.width + x) * 4;
  grid.data[i] = rgb[0];
  grid.data[i + 1] = rgb[1];
  grid.data[i + 2] = rgb[2];
  grid.data[i + 3] = 255;
}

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

  it("recovers adjacent rain echo when cursor sits on a department border pixel", () => {
    const grid = makeGrid(5, 5, [1, 253, 1]); // 0.9 mm/h green rain
    setPx(grid, 2, 2, [127, 127, 127]); // department contour line
    assert.equal(isBorderOrCoastPixel(127, 127, 127, "radar"), true);

    const sample = sampleRadarPixelWithNeighborhood(grid.data, 5, 5, 2, 2, "radar");
    assert.equal(sample.hasEcho, true);
    assert.equal(sample.value, 0.9);
    assert.equal(sample.sampledFromNeighbor, true);
  });

  it("returns dry when a border pixel is surrounded by dry white pixels", () => {
    const grid = makeGrid(5, 5, [255, 255, 255]);
    setPx(grid, 2, 2, [127, 127, 127]);

    const sample = sampleRadarPixelWithNeighborhood(grid.data, 5, 5, 2, 2, "radar");
    assert.equal(sample.hasEcho, false);
    assert.equal(sample.value, 0);
    assert.equal(sample.sampledFromNeighbor, false);
  });

  it("filters isolated 1px intense clutter while detecting compact 2x2 convective cells", () => {
    // 1. Isolated 1px extreme spike (210 mm/h magenta #F800FD)
    const clutterGrid = makeGrid(10, 10, [255, 255, 255]);
    setPx(clutterGrid, 5, 5, [248, 0, 253]);
    const clutterTel = analyzeOverviewTile(
      { imageData: clutterGrid as unknown as ImageData, width: 10, height: 10 },
      "202612201500",
      "radar",
    );
    assert.equal(clutterTel.peakValue, 0);
    assert.equal(clutterTel.alertLevel, "NOMINAL");

    // 2. Real compact 2x2 convective cell (120 mm/h dark red #BC0000)
    const cellGrid = makeGrid(10, 10, [255, 255, 255]);
    setPx(cellGrid, 4, 4, [188, 0, 0]);
    setPx(cellGrid, 5, 4, [188, 0, 0]);
    setPx(cellGrid, 4, 5, [188, 0, 0]);
    setPx(cellGrid, 5, 5, [188, 0, 0]);
    const cellTel = analyzeOverviewTile(
      { imageData: cellGrid as unknown as ImageData, width: 10, height: 10 },
      "202612201500",
      "radar",
    );
    assert.equal(cellTel.peakValue, 120);
    assert.equal(cellTel.alertLevel, "CRITICAL");
  });

  it("clips overview analysis strictly to viewport bounds and ignores outside storms", () => {
    const grid = makeGrid(10, 10, [255, 255, 255]);
    // Place extreme 2x2 storm in bottom-right corner (pixels 8..9, 8..9)
    setPx(grid, 8, 8, [188, 0, 0]);
    setPx(grid, 9, 8, [188, 0, 0]);
    setPx(grid, 8, 9, [188, 0, 0]);
    setPx(grid, 9, 9, [188, 0, 0]);

    // Analyze only top-left quadrant (world 0..WORLD_SIZE/2)
    const topLeftTel = analyzeOverviewTile(
      { imageData: grid as unknown as ImageData, width: 10, height: 10 },
      "202612201500",
      "radar",
      { minX: 0, maxX: WORLD_SIZE / 2, minY: 0, maxY: WORLD_SIZE / 2 },
    );
    assert.equal(topLeftTel.peakValue, 0);
    assert.equal(topLeftTel.wetRatio, 0);
    assert.equal(topLeftTel.alertLevel, "NOMINAL");

    // Analyze bottom-right quadrant (must capture the storm)
    const bottomRightTel = analyzeOverviewTile(
      { imageData: grid as unknown as ImageData, width: 10, height: 10 },
      "202612201500",
      "radar",
      { minX: WORLD_SIZE / 2, maxX: WORLD_SIZE, minY: WORLD_SIZE / 2, maxY: WORLD_SIZE },
    );
    assert.equal(bottomRightTel.peakValue, 120);
    assert.equal(bottomRightTel.alertLevel, "CRITICAL");
    assert.ok(bottomRightTel.meanWetValue > 100);
  });

  it("aggregates multi-tile viewport analysis across adjacent tiles", () => {
    const dry = makeGrid(4, 4, [255, 255, 255]);
    const wet = makeGrid(4, 4, [1, 253, 1]); // 0.9 mm/h everywhere
    const tel = analyzeViewportTiles(
      [
        { raw: { imageData: dry as unknown as ImageData, width: 4, height: 4 }, worldX: 0, worldY: 0, worldSize: 6144 },
        { raw: { imageData: wet as unknown as ImageData, width: 4, height: 4 }, worldX: 6144, worldY: 0, worldSize: 6144 },
      ],
      "202612201500",
      "radar",
      { minX: 0, maxX: 12288, minY: 0, maxY: 6144 },
    );
    assert.equal(tel.insidePixels, 32);
    assert.equal(tel.wetRatio, 50);
    assert.equal(tel.peakValue, 0.9);
  });

  it("filters and summarizes rain-gauge stations strictly inside viewport bounds", () => {
    const stations = [
      { id: "1", name: "Inside Wet", altitudeM: 50, type: 1, x: 300, y: 300, valueMm: 4.5 },
      { id: "2", name: "Inside Dry", altitudeM: 60, type: 2, x: 310, y: 310, valueMm: 0 },
      { id: "3", name: "Outside Heavy", altitudeM: 120, type: 1, x: 700, y: 700, valueMm: 22.0 },
    ];
    const bounds = { minX: 4000, maxX: 6000, minY: 4000, maxY: 6000 }; // x,y in [250..375]
    const visible = filterStationsInBounds(stations, bounds);
    assert.equal(visible.length, 2);

    const summary = summarizeVisibleStations(visible);
    assert.equal(summary.totalCount, 2);
    assert.equal(summary.wetCount, 1);
    assert.equal(summary.maxStation?.name, "Inside Wet");
    assert.equal(summary.meanWetMm, 4.5);
  });

  it("produces translucent radar overlay pixels over topographic basemaps", () => {
    const dry = transformPixelForRadarOverlay(255, 255, 255, 255, "original", "radar", true);
    assert.deepEqual(dry, [0, 0, 0, 0]);

    const outsideDark = transformPixelForRadarOverlay(128, 128, 128, 255, "original", "radar", true);
    assert.equal(outsideDark[3], 118);

    const outsideRaw = transformPixelForRadarOverlay(128, 128, 128, 255, "original", "radar", false);
    assert.equal(outsideRaw[3], 76);

    const rain = transformPixelForRadarOverlay(1, 253, 1, 255, "original", "radar", true);
    assert.deepEqual(rain, [1, 253, 1, 212]);

    const dept = transformPixelForRadarOverlay(127, 127, 127, 255, "original", "radar", true);
    assert.equal(dept[3], 112);

    const hail = transformPixelForRadarOverlay(238, 238, 238, 255, "original", "radar", true);
    assert.deepEqual(hail, [238, 238, 238, 212]);

    const fringe = transformPixelForRadarOverlay(245, 245, 245, 255, "original", "radar", true);
    assert.deepEqual(fringe, [0, 0, 0, 0]);
  });

  it("transforms topographic basemap tiles for NERV dark mode", () => {
    const brightLand = transformBasemapPixelForNervDark(248, 246, 242, 255, "original");
    const darkContour = transformBasemapPixelForNervDark(35, 32, 30, 255, "original");
    const water = transformBasemapPixelForNervDark(150, 195, 232, 255, "original");
    const forest = transformBasemapPixelForNervDark(170, 215, 165, 255, "original");
    const highway = transformBasemapPixelForNervDark(235, 165, 85, 255, "original");

    assert.ok(brightLand[0] < 30 && brightLand[1] < 30 && brightLand[2] < 30);
    assert.ok(darkContour[0] > brightLand[0] + 100);
    assert.ok(water[2] > water[0] && water[2] > brightLand[2]);
    assert.ok(forest[1] > forest[0] && forest[1] > brightLand[1]);
    assert.ok(highway[0] > brightLand[0] + 90 && highway[0] > highway[2]);
  });

  it("grades orthophotography for NERV dark mode without inverting brightness", () => {
    const shadow = transformOrthoPixelForNervDark(30, 35, 30, 255, "original");
    const brightRoof = transformOrthoPixelForNervDark(225, 220, 215, 255, "original");
    const monoMid = transformOrthoPixelForNervDark(120, 165, 95, 255, "mono");

    const lumShadow = 0.299 * shadow[0] + 0.587 * shadow[1] + 0.114 * shadow[2];
    const lumRoof = 0.299 * brightRoof[0] + 0.587 * brightRoof[1] + 0.114 * brightRoof[2];
    assert.ok(lumRoof > lumShadow, "Bright roofs must remain brighter than dark shadows");
    assert.ok(lumRoof < 140, `Expected dark grading for radar legibility, got ${lumRoof}`);
    assert.equal(monoMid[0], monoMid[1]);
    assert.equal(monoMid[1], monoMid[2]);
  });
});
