import { describe, expect, it } from "vitest";
import { Teilsammler } from "./teile";

describe("Teilsammler", () => {
  it("setzt Teile in beliebiger Reihenfolge zusammen", () => {
    const s = new Teilsammler();
    expect(s.annehmen({ teil: "a", i: 2, n: 3, d: "c" })).toBeNull();
    expect(s.annehmen({ teil: "b", i: 0, n: 1, d: "allein" })).toBe("allein");
    expect(s.annehmen({ teil: "a", i: 0, n: 3, d: "a" })).toBeNull();
    expect(s.annehmen({ teil: "a", i: 0, n: 3, d: "a" })).toBeNull(); // doppelt zählt einmal
    expect(s.annehmen({ teil: "a", i: 1, n: 3, d: "b" })).toBe("abc");
  });

  it("verwirft unpassende Teile", () => {
    const s = new Teilsammler();
    for (const t of [
      { teil: "a", i: 0, n: 1e9, d: "x" },
      { teil: "a", i: 3, n: 3, d: "x" },
      { teil: "a", i: -1, n: 3, d: "x" },
      { teil: "a", i: 0, n: 1, d: "x".repeat(20_000) },
      { teil: "a" },
    ]) {
      expect(s.annehmen(t)).toBeNull();
    }
    expect(s.annehmen({ teil: "a", i: 0, n: 2, d: "x" })).toBeNull();
    expect(s.annehmen({ teil: "a", i: 1, n: 5, d: "y" })).toBeNull(); // andere Anzahl
    expect(s.annehmen({ teil: "a", i: 1, n: 2, d: "y" })).toBe("xy");
  });

  it("hält nur wenige angefangene Nachrichten", () => {
    const s = new Teilsammler();
    for (let k = 0; k < 9; k++) s.annehmen({ teil: `t${k}`, i: 0, n: 2, d: String(k) });
    expect(s.annehmen({ teil: "t8", i: 1, n: 2, d: "!" })).toBe("8!");
    expect(s.annehmen({ teil: "t0", i: 1, n: 2, d: "!" })).toBeNull();
  });
});
