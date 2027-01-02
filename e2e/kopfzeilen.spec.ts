import type { Server } from "node:http";
import { expect, test } from "@playwright/test";
import { starteServer, stoppeServer } from "./server";

let server: Server;
let baseURL: string;

test.beforeEach(async () => {
  ({ server, baseURL } = await starteServer());
});

test.afterEach(() => stoppeServer(server));

test("Content-Security-Policy blockiert nichts, was die App braucht, aber fremde Skripte", async ({ page }) => {
  const verstoesse: string[] = [];
  page.on("console", (m) => {
    if (/Content Security Policy/i.test(m.text())) verstoesse.push(`${page.url()}: ${m.text()}`);
  });
  await page.route("https://tile.openstreetmap.org/**", (route) =>
    route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>' }),
  );

  const antwort = await page.goto(`${baseURL}/app/einsatz/`);
  expect(antwort?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  await page.locator("#einsatz-stichwort").fill("ABC 2");
  await page.getByRole("button", { name: "Einsatz anlegen" }).click();
  await expect(page.getByTestId("kopf-einsatz")).toHaveText("ABC 2");

  for (const pfad of ["/?ueber", "/docs/", "/app/", "/app/tools/karte/", "/app/tools/strahlenexposition/", "/app/sitzung/", "/app/export/", "/app/export/bericht/", "/app/hinweise/"]) {
    await page.goto(baseURL + pfad);
    await expect(page.locator("h1, .leaflet-container").first()).toBeVisible();
  }
  expect(verstoesse).toEqual([]);

  // Gegenprobe: Ein Skript von einer fremden Adresse lädt nicht.
  const geladen = await page.evaluate(
    () =>
      new Promise((fertig) => {
        const s = document.createElement("script");
        s.onload = () => fertig(true);
        s.onerror = () => fertig(false);
        s.src = "https://fremd.example/skript.js";
        document.head.append(s);
      }),
  );
  expect(geladen).toBe(false);
  expect(verstoesse).toHaveLength(1);
});
