import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildArchiveFallbackFrames,
  buildUpstreamTileUrl,
  parseArchiveHtmlFrames,
  unpadDatePath,
} from "./meteocielProxy.js";

describe("meteocielProxy helpers", () => {
  it("formats unpadded UTC date paths for Meteociel folders", () => {
    const dt = new Date(Date.UTC(2024, 5, 5, 9, 5));
    assert.equal(unpadDatePath(dt), "2024/6/5");
  });

  it("parses archive frames from radarzoom.php inline script", () => {
    const sampleHtml = `
      <script>
        radardate[0] = "2024/6/5";
        radardate2[0] = "202406050905";
        radardate3[0] = "Mercredi 5 juin 2024";
        radardate4[0] = "11:05 locale";
        radardate5[0] = "11:05";
        radardate[1] = "2024/6/5";
        radardate2[1] = "202406050910";
        radardate3[1] = "Mercredi 5 juin 2024";
        radardate4[1] = "11:10 locale";
        radardate5[1] = "11:10";
      </script>
    `;
    const frames = parseArchiveHtmlFrames(sampleHtml);
    assert.equal(frames.length, 2);
    assert.equal(frames[0].datePath, "2024/6/5");
    assert.equal(frames[0].ts, "202406050905");
    assert.equal(frames[0].timeUtcShort, "09:05");
    assert.equal(frames[1].timeLocalShort, "11:10");
  });

  it("builds deterministic UTC archive fallback frames aligned with Europe/Paris", () => {
    const frames = buildArchiveFallbackFrames("2026-12-19", 18, 1);
    assert.equal(frames.length, 12);
    assert.equal(frames[0].datePath, "2026/12/19");
    assert.equal(frames[0].ts, "202612191605");
    assert.equal(frames[11].ts, "202612191700");
  });

  it("maps radar zoom levels to z+1 and roads zoom levels to z", () => {
    const radar = buildUpstreamTileUrl({
      kind: "radar",
      z: 2,
      x: 1,
      y: 2,
      datePath: "2024/6/5",
      ts: "202406050905",
    });
    assert.ok("url" in radar);
    assert.equal(
      radar.url,
      "https://modeles14.meteociel.fr/radar/tiles/2024/6/5/3/202406050905-1-2.png",
    );

    const roads = buildUpstreamTileUrl({
      kind: "roads",
      z: 2,
      x: 1,
      y: 2,
      layer: "101",
    });
    assert.ok("url" in roads);
    assert.equal(
      roads.url,
      "https://modeles14.meteociel.fr/test/arometiles/roads/101_2_1_2.png",
    );
  });

  it("rejects out-of-bounds tile coordinates and invalid parameters", () => {
    const badZoom = buildUpstreamTileUrl({
      kind: "radar",
      z: 0,
      x: 1,
      y: 0,
      datePath: "2026/12/20",
      ts: "202612201100",
    });
    assert.ok("error" in badZoom);

    const badLayer = buildUpstreamTileUrl({
      kind: "roads",
      z: 0,
      x: 0,
      y: 0,
      layer: "abc",
    });
    assert.ok("error" in badLayer);
  });
});
