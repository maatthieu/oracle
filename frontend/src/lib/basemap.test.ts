import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { WORLD_SIZE, worldToLatLon } from "./meteociel.js";
import {
  BASEMAP_MAX_ZOOM,
  BASEMAP_MIN_ZOOM,
  BASEMAP_PROVIDER_MAX_ZOOM,
  getBasemapZoomForView,
  getVisibleBasemapTiles,
  latLonToTileFrac,
  latLonToWorld,
  tileFracToLatLon,
} from "./basemap.js";

describe("basemap projection & tile math", () => {
  it("inverts worldToLatLon accurately across France and tile corners", () => {
    const samples = [
      { label: "Paris", lat: 48.8566, lon: 2.3522 },
      { label: "Brest", lat: 48.3904, lon: -4.4861 },
      { label: "Nice", lat: 43.7102, lon: 7.262 },
      { label: "Strasbourg", lat: 48.5734, lon: 7.7521 },
      { label: "Ajaccio", lat: 41.9192, lon: 8.7386 },
      { label: "NW corner", ...worldToLatLon(0, 0) },
      { label: "SE corner", ...worldToLatLon(12288, 12288) },
    ];

    for (const s of samples) {
      const { wx, wy } = latLonToWorld(s.lat, s.lon);
      const back = worldToLatLon(wx, wy);
      assert.ok(
        Math.abs(back.lat - s.lat) < 1e-4,
        `${s.label}: lat drift ${Math.abs(back.lat - s.lat)}`,
      );
      assert.ok(
        Math.abs(back.lon - s.lon) < 1e-4,
        `${s.label}: lon drift ${Math.abs(back.lon - s.lon)}`,
      );

      // Verify world-unit round-trip when starting from known world coords
      const worldBack = latLonToWorld(back.lat, back.lon);
      assert.ok(
        Math.hypot(worldBack.wx - wx, worldBack.wy - wy) < 0.05,
        `${s.label}: world error ${Math.hypot(worldBack.wx - wx, worldBack.wy - wy)}`,
      );
    }
  });

  it("round-trips Web Mercator tile coordinates cleanly", () => {
    const targets = [
      { lat: 48.8566, lon: 2.3522 },
      { lat: 43.2965, lon: 5.3698 },
    ];
    for (const z of [6, 8, 10]) {
      for (const t of targets) {
        const frac = latLonToTileFrac(t.lat, t.lon, z);
        const back = tileFracToLatLon(frac.x, frac.y, z);
        assert.ok(Math.abs(back.lat - t.lat) < 1e-6);
        assert.ok(Math.abs(back.lon - t.lon) < 1e-6);
      }
    }
  });

  it("returns monotonic basemap zoom levels within bounds", () => {
    const zWide = getBasemapZoomForView(6144, 6144, 0.05);
    const zMid = getBasemapZoomForView(6144, 6144, 0.25);
    const zTight = getBasemapZoomForView(6144, 6144, 1.5);
    assert.ok(zWide >= BASEMAP_MIN_ZOOM && zWide <= BASEMAP_MAX_ZOOM);
    assert.ok(zMid >= zWide);
    assert.ok(zTight >= zMid && zTight <= BASEMAP_MAX_ZOOM);
  });

  it("reaches full per-provider max zoom levels without capping at z13", () => {
    const deepScale = 240;
    const zIgn = getBasemapZoomForView(6144, 6144, deepScale, 1, "ign");
    const zOrtho = getBasemapZoomForView(6144, 6144, deepScale, 1, "ortho");
    const zOpenTopo = getBasemapZoomForView(6144, 6144, deepScale, 1, "opentopo");

    assert.equal(zIgn, BASEMAP_PROVIDER_MAX_ZOOM.ign);
    assert.equal(zOrtho, BASEMAP_PROVIDER_MAX_ZOOM.ortho);
    assert.equal(zOpenTopo, BASEMAP_PROVIDER_MAX_ZOOM.opentopo);
  });

  it("boosts selected basemap zoom on HiDPI displays and avoids edge jumps", () => {
    const zLowDpr = getBasemapZoomForView(6144, 6144, 0.22, 1, "ign");
    const zHighDpr = getBasemapZoomForView(6144, 6144, 0.22, 2, "ign");
    assert.ok(zHighDpr >= zLowDpr);

    // Search for a scale where 1.55x HiDPI boost strictly crosses a zoom threshold
    let foundStrict = false;
    for (let s = 0.1; s <= 10; s *= 1.08) {
      if (
        getBasemapZoomForView(6144, 6144, s, 2, "ign") >
        getBasemapZoomForView(6144, 6144, s, 1, "ign")
      ) {
        foundStrict = true;
        break;
      }
    }
    assert.ok(foundStrict, "Expected HiDPI boost to raise zoom level at mid-range scale");

    const zLeft = getBasemapZoomForView(0, 6144, 1.0, 1, "ign");
    const zNearLeft = getBasemapZoomForView(128, 6144, 1.0, 1, "ign");
    const zRight = getBasemapZoomForView(WORLD_SIZE, 6144, 1.0, 1, "ign");
    const zNearRight = getBasemapZoomForView(WORLD_SIZE - 128, 6144, 1.0, 1, "ign");
    assert.ok(Math.abs(zLeft - zNearLeft) <= 1);
    assert.ok(Math.abs(zRight - zNearRight) <= 1);
  });

  it("computes valid bounded visible tile indices over France", () => {
    const z = 6;
    const maxIdx = (1 << z) - 1;
    const bounds = getVisibleBasemapTiles(2000, 2000, 8000, 8000, z);
    assert.ok(bounds.txMin >= 0 && bounds.txMax <= maxIdx && bounds.txMin <= bounds.txMax);
    assert.ok(bounds.tyMin >= 0 && bounds.tyMax <= maxIdx && bounds.tyMin <= bounds.tyMax);
    assert.ok(bounds.txMin <= 32 && bounds.txMax >= 32);
    assert.ok(bounds.tyMin <= 22 && bounds.tyMax >= 22);
  });
});
