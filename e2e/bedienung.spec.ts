import type { Server } from "node:http";
import { expect, test } from "@playwright/test";
import { starteServer, stoppeServer } from "./server";

/** Mindestgröße aus docs/konzept/bedienung-im-einsatz.md, mit etwas Luft für Rundung. */
const MINDESTENS = 43.5;

const SEITEN = [
  "/app/",
  "/app/einsatz/",
  "/app/tools/strahlenexposition/",
  "/app/tools/einsatztagebuch/",
  "/app/tools/karte/",
  "/app/tools/recherche/",
  "/app/tools/dateien/",
  "/app/suche/",
  "/app/sitzung/",
  "/app/export/",
  "/app/hinweise/",
  "/",
  "/docs/",
];

let server: Server;
let baseURL: string;

test.beforeEach(async () => {
  ({ server, baseURL } = await starteServer());
});

test.afterEach(() => stoppeServer(server));

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test("Handy: Bedienflächen mindestens 44 px hoch, nichts läuft seitlich über", async ({ page }) => {
  await page.goto(`${baseURL}/app/einsatz/`);
  await page.locator("#einsatz-stichwort").fill("ABC 2");
  await page.getByRole("button", { name: "Einsatz anlegen" }).click();
  await expect(page.getByTestId("kopf-einsatz")).toHaveText("ABC 2");

  // Mit Daten, damit auch Karten, Zeilen und aufgeklappte Steuerung gemessen werden.
  await page.goto(`${baseURL}/app/tools/strahlenexposition/`);
  await page.getByLabel("Name *").fill("Meier");
  await page.getByRole("button", { name: "Person anlegen" }).click();
  await expect(page.getByTestId("person-karte")).toBeVisible();
  await page.goto(`${baseURL}/app/tools/einsatztagebuch/`);
  await page.getByLabel("Inhalt").fill("Lage erkundet, siehe [[Drohne/Flug1/DJI_0001.JPG]] am Nordtor");
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("tagebuch-eintrag")).toBeVisible();

  for (const seite of SEITEN) {
    await page.goto(`${baseURL}${seite}`);
    await expect(page.getByRole("main")).toBeVisible();
    if (seite === "/app/tools/karte/") await expect(page.locator(".leaflet-control-zoom-in")).toBeVisible();
    const gemessen = () =>
      page.evaluate((mindestens) => {
        // Ausgenommen: Links und Dateiverweise im Fließtext, Schalter mit großer Beschriftung, Quellenangabe der Karte.
        const klein = [...document.querySelectorAll<HTMLElement>("a, button, input, select, textarea, [role=button]")]
          .filter((e) => {
            const stil = getComputedStyle(e);
            const r = e.getBoundingClientRect();
            if (r.width <= 2 || r.height <= 2 || stil.visibility === "hidden") return false;
            if (e.matches("a") && stil.display === "inline") return false;
            if (e.dataset.testid === "datei-verweis") return false;
            if (e.closest("label, [aria-hidden=true], .leaflet-control-attribution")) return false;
            return r.height < mindestens;
          })
          .map((e) => `${(e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 40)}: ${Math.round(e.getBoundingClientRect().height)} px`);
        return { klein, ueberlauf: Math.max(0, document.documentElement.scrollWidth - window.innerWidth) };
      }, MINDESTENS);
    await expect.soft.poll(gemessen, { message: seite }).toEqual({ klein: [], ueberlauf: 0 });
  }
});
