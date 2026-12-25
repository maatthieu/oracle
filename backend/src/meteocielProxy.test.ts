import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildArchiveFallbackFrames,
  buildBasemapTileUrl,
  buildUpstreamStationsUrl,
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

  it("maps radar zoom levels to z+1 and relief zoom levels to z", () => {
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

    const relief = buildUpstreamTileUrl({
      kind: "relief",
      z: 2,
      x: 1,
      y: 2,
    });
    assert.ok("url" in relief);
    assert.equal(
      relief.url,
      "https://modeles14.meteociel.fr/test/arometiles/roads/100_2_1_2.png",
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

    const badKind = buildUpstreamTileUrl({
      kind: "roads",
      z: 0,
      x: 0,
      y: 0,
    });
    assert.ok("error" in badKind);
  });

  it("builds valid upstream rain-gauge station URLs with rounded viewport", () => {
    const res = buildUpstreamStationsUrl({
      zoom: 1,
      offsetx: 6150,
      offsety: 6120,
      width: 1200,
      height: 800,
      numEch: 12,
      date: 1797762600,
      mode: 3,
    });
    assert.ok("url" in res);
    assert.equal(
      res.url,
      "https://modeles14.meteociel.fr/radar/tiles/getdata.php?zoom=1&offsetx=6144&offsety=6144&width=1152&height=768&numEch=12&date=1797762600&mode=3&archiveheure=0",
    );
  });

  it("rejects invalid station query parameters", () => {
    assert.ok(
      "error" in
        buildUpstreamStationsUrl({
          zoom: 4,
          offsetx: 6144,
          offsety: 6144,
          width: 1200,
          height: 800,
          numEch: 12,
          date: 1797762600,
          mode: 0,
        }),
    );
    assert.ok(
      "error" in
        buildUpstreamStationsUrl({
          zoom: 0,
          offsetx: 6144,
          offsety: 6144,
          width: 1200,
          height: 800,
          numEch: 12,
          date: 100,
          mode: 0,
        }),
    );
    assert.ok(
      "error" in
        buildUpstreamStationsUrl({
          zoom: 0,
          offsetx: 6144,
          offsety: 6144,
          width: 1200,
          height: 800,
          numEch: 12,
          date: 1797762600,
          mode: 9,
        }),
    );
  });

  it("builds OpenTopoMap URLs with deterministic subdomain rotation", () => {
    const a = buildBasemapTileUrl({ provider: "opentopo", z: 6, x: 32, y: 22 });
    const b = buildBasemapTileUrl({ provider: "opentopo", z: 6, x: 33, y: 22 });
    const c = buildBasemapTileUrl({ provider: "opentopo", z: 6, x: 34, y: 22 });
    assert.ok("url" in a && "url" in b && "url" in c);
    assert.equal(a.url, "https://a.tile.opentopomap.org/6/32/22.png");
    assert.equal(b.url, "https://b.tile.opentopomap.org/6/33/22.png");
    assert.equal(c.url, "https://c.tile.opentopomap.org/6/34/22.png");
    assert.equal(a.ttlMs, 24 * 60 * 60 * 1000);
  });

  it("builds IGN Geoplateforme Plan IGN v2 WMTS PM URLs", () => {
    const ign = buildBasemapTileUrl({ provider: "ign", z: 8, x: 129, y: 88 });
    assert.ok("url" in ign);
    assert.equal(
      ign.url,
      "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX=8&TILEROW=88&TILECOL=129",
    );
    assert.ok("url" in buildBasemapTileUrl({ provider: "ign", z: 18, x: 132000, y: 90000 }));
    assert.ok("error" in buildBasemapTileUrl({ provider: "ign", z: 19, x: 0, y: 0 }));
  });

  it("builds IGN Geoplateforme Orthophotos HD WMTS PM JPEG URLs", () => {
    const ortho = buildBasemapTileUrl({ provider: "ortho", z: 18, x: 132000, y: 90000 });
    assert.ok("url" in ortho);
    assert.equal(
      ortho.url,
      "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=ORTHOIMAGERY.ORTHOPHOTOS&STYLE=normal&FORMAT=image/jpeg&TILEMATRIXSET=PM&TILEMATRIX=18&TILEROW=90000&TILECOL=132000",
    );
    assert.equal(ortho.ttlMs, 24 * 60 * 60 * 1000);
    assert.ok("error" in buildBasemapTileUrl({ provider: "ortho", z: 19, x: 0, y: 0 }));
  });

  it("rejects invalid basemap provider, zoom, and out-of-bounds coordinates", () => {
    assert.ok("error" in buildBasemapTileUrl({ provider: "invalid", z: 6, x: 0, y: 0 }));
    assert.ok("error" in buildBasemapTileUrl({ provider: "opentopo", z: 3, x: 0, y: 0 }));
    assert.ok("url" in buildBasemapTileUrl({ provider: "opentopo", z: 17, x: 66000, y: 45000 }));
    assert.ok("error" in buildBasemapTileUrl({ provider: "opentopo", z: 18, x: 0, y: 0 }));
    assert.ok("error" in buildBasemapTileUrl({ provider: "ign", z: 19, x: 0, y: 0 }));
    assert.ok("error" in buildBasemapTileUrl({ provider: "opentopo", z: 4, x: 16, y: 0 }));
    assert.ok("error" in buildBasemapTileUrl({ provider: "ign", z: 4, x: 0, y: -1 }));
  });
});
