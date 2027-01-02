import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SICHERHEITS_KOPFZEILEN } from "./kopfzeilen.mjs";

const lesen = (datei: string) => readFileSync(new URL(`../${datei}`, import.meta.url), "utf8");
const soll = Object.entries(SICHERHEITS_KOPFZEILEN);

describe("Sicherheits-Kopfzeilen sind überall gleich", () => {
  it("Vercel", () => {
    const { headers } = JSON.parse(lesen("vercel.json")) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
    const alle = headers.find((h) => h.source === "/(.*)")!;
    expect(alle.headers.map((h) => [h.key, h.value])).toEqual(soll);
  });

  it("Cloudflare und Netlify", () => {
    const block = lesen("public/_headers").split("\n/*\n")[1].split("\n/")[0].trimEnd().split("\n");
    expect(block).toEqual(soll.map(([name, wert]) => `  ${name}: ${wert}`));
  });

  it("nginx, und keine location verwirft sie", () => {
    const conf = lesen("docker/nginx.conf");
    for (const [name, wert] of soll) expect(conf).toContain(`    add_header ${name} "${wert}" always;`);
    expect(conf).not.toMatch(/^ {8,}add_header/m);
  });
});
