import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  latToV,
  lonToU,
  metresPerUnit,
  ringCentroid,
} from "../src/lib/map/geo";
import { decodeHeights } from "../src/lib/map/assets";
import type { MapMeta } from "../src/lib/map/types";

const dir = new URL("../src/data/map/", import.meta.url);
const meta = JSON.parse(
  readFileSync(new URL("meta.json", dir), "utf-8"),
) as MapMeta;

describe("geo", () => {
  it("maps lon/lat to normalised mercator", () => {
    expect(lonToU(0)).toBeCloseTo(0.5);
    expect(latToV(0)).toBeCloseTo(0.5);
    expect(metresPerUnit(0)).toBeCloseTo(40_075_016.686, 0);
    expect(metresPerUnit(60)).toBeCloseTo(40_075_016.686 / 2, 0);
  });
  it("finds the centroid of a square", () => {
    const [x, y] = ringCentroid([
      [0, 0],
      [2, 0],
      [2, 2],
      [0, 2],
      [0, 0],
    ]);
    expect(x).toBeCloseTo(1);
    expect(y).toBeCloseTo(1);
  });
});

describe("baked terrain", () => {
  it("decodes to heights inside the recorded range", () => {
    const b = readFileSync(new URL("terrain.bin", dir));
    const buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
    const h = decodeHeights(buf, meta);
    expect(h.length).toBe(meta.terrain.cols * meta.terrain.rows);
    expect(Math.min(...h)).toBeCloseTo(meta.terrain.min_m, 1);
    expect(Math.max(...h)).toBeCloseTo(meta.terrain.max_m, 1);
  });
  it("refuses a file of the wrong size", () => {
    expect(() => decodeHeights(new ArrayBuffer(10), meta)).toThrow(/expected/);
  });
});

import { dataset } from "../src/lib/data";
import {
  buildHomeLayers,
  buildLayer,
  buildPoster,
  mapAreaCodes,
} from "../src/lib/map/layers";
import parishesJson from "../src/data/map/parishes.json";

describe("map layers (built from the real dataset)", () => {
  it("covers Cholsey and every comparator, never Cholsey alone", () => {
    const codes = mapAreaCodes();
    expect(codes).toContain("E04012474");
    expect(codes.length).toBeGreaterThanOrEqual(9);
  });
  it("home layers are the overview plus one per story (ADR-0020)", () => {
    const layers = buildHomeLayers();
    expect(layers.map((l) => l.id)).toEqual([
      "overview",
      "electricity",
      "solar_pv",
      "greenspace",
    ]);
    expect(layers.find((l) => l.id === "greenspace")?.mode).toBe("greenspace");
  });
  it("values come straight from the data, with no data left as null", () => {
    const canopy = buildLayer("canopy");
    const cholsey = canopy.items.find((i) => i.code === "E04012474")!;
    expect(cholsey.value).toBe(10.4);
    expect(cholsey.label).toBe("10.4%");
    // Aldworth has no canopy figure (documented exception), shown as no data, never zero.
    const aldworth = canopy.items.find((i) => i.name === "Aldworth")!;
    expect(aldworth.value).toBeNull();
    expect(aldworth.label).toBe("No data");
  });
  it("parishes sharing Cholsey's ward are marked, not drawn as separate figures", () => {
    const shared = buildLayer("canopy").items.filter((i) => i.sameWard);
    expect(shared.map((i) => i.name).sort()).toEqual([
      "Aston Tirrold",
      "Brightwell-cum-Sotwell",
      "Moulsford",
      "South Moreton",
    ]);
    for (const i of shared) {
      expect(i.value).toBeNull();
      expect(i.label).toBe("Same ward");
    }
    // Only ward-level metrics: energy figures sharing an area keep their values.
    expect(buildLayer("electricity").items.some((i) => i.sameWard)).toBe(false);
  });
  it("solar PV and heat pump now have a figure for every parish (P3.11)", () => {
    for (const id of ["solar_pv", "heat_pump"]) {
      const layer = buildLayer(id);
      expect(layer.items.filter((i) => i.value === null)).toEqual([]);
      expect(layer.note).toBe("");
    }
  });
  it("warns on the map when only one area has a figure", () => {
    const sparse = structuredClone(dataset);
    sparse.metrics.solar_pv = sparse.metrics.solar_pv.filter(
      (r) => r.area_code === "E04012474",
    );
    expect(buildLayer("solar_pv", sparse).note).toMatch(/Only one area/);
    expect(buildLayer("canopy").note).toBe("");
  });
  it("a changed dataset value changes the layer", () => {
    const changed = structuredClone(dataset);
    const rows = changed.metrics.canopy.filter(
      (r) => r.area_code === "E04012474",
    );
    rows[rows.length - 1].value = 55.5;
    expect(
      buildLayer("canopy", changed).items.find((i) => i.code === "E04012474")
        ?.value,
    ).toBe(55.5);
  });
  it("builds a poster with a path and centroid for each parish", () => {
    const meta = JSON.parse(
      readFileSync(new URL("meta.json", dir), "utf-8"),
    ) as MapMeta;
    const poster = buildPoster(parishesJson.features as never, meta.bbox_uv);
    expect(poster.items).toHaveLength(parishesJson.features.length);
    for (const p of poster.items) {
      expect(p.d.startsWith("M")).toBe(true);
      expect(p.cx).toBeGreaterThan(0);
      expect(p.cx).toBeLessThan(100);
      expect(p.cy).toBeGreaterThan(0);
      expect(p.cy).toBeLessThan(100);
    }
  });
});
