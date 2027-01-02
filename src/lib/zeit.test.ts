import { describe, expect, it } from "vitest";
import { datumOrtszeit, formatTabelle, formatTagZeit, formatZeitAmTag, mehrereTage } from "./zeit";

// Zeitpunkte bewusst in Ortszeit gebaut, damit die Tests in jeder Zeitzone gelten.
const abends = new Date(2026, 10, 14, 23, 50, 5);
const nachts = new Date(2026, 10, 15, 0, 30, 0);

describe("Zeiten in Ortszeit", () => {
  it("nimmt für Dateinamen den Kalendertag des Geräts", () => {
    expect(datumOrtszeit(nachts)).toBe("2026-11-15");
    expect(datumOrtszeit(abends)).toBe("2026-11-14");
  });

  it("schreibt Tabellenzellen so, dass Excel sie als Datum liest", () => {
    expect(formatTabelle(abends.toISOString())).toBe("14.11.2026 23:50:05");
    expect(formatTabelle(nachts)).toBe("15.11.2026 00:30:00");
  });

  it("nennt den Tag nur, wenn er vom Bezug abweicht", () => {
    expect(formatTagZeit(nachts)).toBe("15.11. 00:30");
    expect(formatZeitAmTag(nachts, abends)).toBe("15.11. 00:30");
    expect(formatZeitAmTag(abends, new Date(2026, 10, 14, 8, 0))).toBe("23:50");
  });

  it("erkennt Zeitpunkte an mehreren Tagen", () => {
    expect(mehrereTage([])).toBe(false);
    expect(mehrereTage([abends, new Date(2026, 10, 14, 0, 0)])).toBe(false);
    expect(mehrereTage([abends, nachts.toISOString()])).toBe(true);
  });
});
