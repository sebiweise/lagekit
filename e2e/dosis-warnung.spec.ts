import type { Server } from "node:http";
import { expect, test } from "@playwright/test";
import { starteServer, stoppeServer } from "./server";

let server: Server;
let baseURL: string;

test.beforeEach(async () => {
  ({ server, baseURL } = await starteServer());
});

test.afterEach(() => stoppeServer(server));

test("Warnung bei 80 und 100 % des Richtwerts auf anderen Seiten, Bildschirm bleibt an", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-11-14T10:00:00") });
  await page.addInitScript(() => {
    const zaehler = { aktiv: 0 };
    Object.assign(window, { wachZaehler: zaehler });
    Object.defineProperty(navigator, "wakeLock", {
      value: {
        request: async () => {
          zaehler.aktiv++;
          return { released: false, release: async () => void zaehler.aktiv-- };
        },
      },
    });
  });
  const wach = () => page.evaluate(() => (window as unknown as { wachZaehler: { aktiv: number } }).wachZaehler.aktiv);

  await page.goto(`${baseURL}/app/einsatz/`);
  await page.locator("#einsatz-stichwort").fill("ABC 2");
  await page.getByRole("button", { name: "Einsatz anlegen" }).click();
  await expect(page.getByTestId("kopf-einsatz")).toHaveText("ABC 2");
  await page.goto(`${baseURL}/app/tools/strahlenexposition/`);
  await page.getByLabel("Name *").fill("Meier");
  await page.getByRole("button", { name: "Person anlegen" }).click();
  const start = page.getByRole("form", { name: "Aufenthalt starten" });
  await start.getByLabel("Ort", { exact: true }).fill("Halle 3");
  await start.getByLabel("Ortsdosisleistung (ODL)").fill("100");
  await start.getByLabel("Einheit der ODL").selectOption("mSv/h");
  expect(await wach()).toBe(0);
  await start.getByRole("button", { name: "Aufenthalt starten" }).click();
  await expect.poll(wach).toBe(1);

  // Abschaltbar, gilt sofort.
  await page.getByTestId("bildschirm-anlassen").click();
  await expect.poll(wach).toBe(0);
  await page.getByTestId("bildschirm-anlassen").click();
  await expect.poll(wach).toBe(1);

  // Im Tagebuch weiterarbeiten: 100 mSv/h bei 100 mSv Richtwert.
  await page.goto(`${baseURL}/app/tools/einsatztagebuch/`);
  await expect(page.getByLabel("Inhalt")).toBeVisible();
  await page.clock.runFor(40 * 60 * 1000);
  await expect(page.getByTestId("toast")).toHaveCount(0);
  await page.clock.runFor(9 * 60 * 1000);
  await expect(page.getByTestId("toast")).toContainText("Meier: 80 % des Richtwerts erreicht");
  await page.clock.runFor(12 * 60 * 1000);
  await expect(page.getByTestId("toast").filter({ hasText: "Meier: Richtwert erreicht" })).toContainText("Bereich sofort verlassen");
  await expect(page.getByTestId("toast")).toHaveCount(2);
});
