import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  FIVE_MIN_MS,
  formatCountdownParts,
  getMsUntilNextFiveMinuteSlot,
  getNextFiveMinuteSlotMs,
} from "./meteociel.js";

describe("fixed 5-minute clock-aligned countdown", () => {
  it("targets the next fixed slot from mid-slot timestamps", () => {
    const t = Date.UTC(2026, 11, 20, 13, 34, 20, 0); // 14:34:20 CET
    const next = getNextFiveMinuteSlotMs(t);
    assert.equal(next, Date.UTC(2026, 11, 20, 13, 35, 0, 0));
    assert.equal(getMsUntilNextFiveMinuteSlot(t), 40 * 1000);
    assert.deepEqual(formatCountdownParts(40 * 1000), {
      mins: "0",
      secs: "40",
      centis: "00",
    });
  });

  it("advances a full 5 minutes when already on an exact boundary", () => {
    const t0 = Date.UTC(2026, 11, 20, 13, 0, 0, 0); // 14:00:00 CET
    const next = getNextFiveMinuteSlotMs(t0);
    assert.equal(next, Date.UTC(2026, 11, 20, 13, 5, 0, 0));
    assert.equal(getMsUntilNextFiveMinuteSlot(t0), FIVE_MIN_MS);
    assert.deepEqual(formatCountdownParts(FIVE_MIN_MS), {
      mins: "5",
      secs: "00",
      centis: "00",
    });

    const t5 = Date.UTC(2026, 11, 20, 13, 5, 0, 0); // 14:05:00 CET
    assert.equal(getNextFiveMinuteSlotMs(t5), Date.UTC(2026, 11, 20, 13, 10, 0, 0));
  });

  it("handles hour rollover and centiseconds accurately", () => {
    const t = Date.UTC(2026, 11, 20, 13, 59, 59, 500); // 14:59:59.500 CET
    const next = getNextFiveMinuteSlotMs(t);
    assert.equal(next, Date.UTC(2026, 11, 20, 14, 0, 0, 0));
    assert.equal(getMsUntilNextFiveMinuteSlot(t), 500);
    assert.deepEqual(formatCountdownParts(500), {
      mins: "0",
      secs: "00",
      centis: "50",
    });
  });

  it("clamps negative or overflowing values safely", () => {
    assert.deepEqual(formatCountdownParts(-120), {
      mins: "0",
      secs: "00",
      centis: "00",
    });
    assert.deepEqual(formatCountdownParts(FIVE_MIN_MS + 9999), {
      mins: "5",
      secs: "00",
      centis: "00",
    });
  });
});
