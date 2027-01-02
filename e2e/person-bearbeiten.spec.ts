import type { Server } from "node:http";
import { expect, test, type Page } from "@playwright/test";
import { starteServer, stoppeServer } from "./server";

let server: Server;
let baseURL: string;

test.beforeEach(async () => {
  ({ server, baseURL } = await starteServer());
});

test.afterEach(() => stoppeServer(server));

/** Feste Uhr, ein Einsatz, Dosisüberwachung geöffnet. */
async function mitEinsatz(page: Page) {
  await page.clock.install({ time: new Date("2026-11-14T10:00:00") });
  await page.goto(`${baseURL}/app/einsatz/`);
  await page.locator("#einsatz-stichwort").fill("ABC 2");
  await page.getByRole("button", { name: "Einsatz anlegen" }).click();
  await expect(page.getByTestId("kopf-einsatz")).toHaveText("ABC 2");

  await page.goto(`${baseURL}/app/tools/strahlenexposition/`);
}

test("Person bearbeiten, Nachtrag prüfen und Abschließen mit laufendem Aufenthalt", async ({ page }) => {
  await mitEinsatz(page);
  await page.getByRole("form", { name: "Person anlegen" }).getByLabel("Name *").fill("Maier");
  await page.getByRole("button", { name: "Person anlegen" }).click();

  // Tippfehler im Namen berichtigen und Trupp ergänzen.
  await page.getByRole("button", { name: "Person bearbeiten oder löschen" }).click();
  const formular = page.getByRole("form", { name: "Maier bearbeiten" });
  await expect(formular.getByRole("button", { name: "Speichern" })).toBeDisabled();
  await formular.getByLabel("Name *").fill("Meier");
  await formular.getByLabel("Trupp").fill("AT 1");
  await formular.getByRole("button", { name: "Speichern" }).click();
  const karte = page.locator('[data-person="Meier"]');
  await expect(karte).toContainText("AT 1");
  await expect(karte.getByRole("button", { name: "Speichern" })).toBeDisabled();

  const start = karte.getByRole("form", { name: "Aufenthalt starten" });
  await start.getByLabel("Ort", { exact: true }).fill("Halle 3");
  await start.getByLabel("Ortsdosisleistung (ODL)").fill("600");
  await start.getByRole("button", { name: "Aufenthalt starten" }).click();
  await expect(karte.getByTestId("laufender-aufenthalt")).toBeVisible();

  // Nachtrag: Ende in der Zukunft abgelehnt, Überschneidung gemeldet.
  await page.clock.runFor(30 * 60 * 1000);
  await karte.getByRole("button", { name: "Aufenthalt nachtragen", expanded: false }).click();
  const nachtrag = karte.getByRole("form", { name: "Aufenthalt nachtragen" });
  await nachtrag.getByLabel("Ort", { exact: true }).fill("Messpunkt 2");
  await nachtrag.getByLabel("Beginn", { exact: true }).fill("2026-11-14T10:10");
  await nachtrag.getByLabel("Ende", { exact: true }).fill("2026-11-14T11:20");
  await nachtrag.getByLabel("Ortsdosisleistung (ODL)").fill("1");
  await nachtrag.getByRole("button", { name: "Aufenthalt nachtragen" }).click();
  await expect(nachtrag.getByText("Ende liegt in der Zukunft", { exact: false })).toBeVisible();
  await nachtrag.getByLabel("Ende", { exact: true }).fill("2026-11-14T10:20");
  await nachtrag.getByRole("button", { name: "Aufenthalt nachtragen" }).click();
  await expect(karte.getByTestId("ueberschneidung")).toContainText("Halle 3 ab 10:00, Messpunkt 2 ab 10:10");

  // Abschließen fragt nach und beendet den Aufenthalt.
  await page.goto(`${baseURL}/app/einsatz/`);
  const eintrag = page.getByTestId("einsatz-eintrag");
  await eintrag.getByRole("button", { name: "Abschließen" }).click();
  const rueckfrage = page.getByRole("alertdialog");
  await expect(rueckfrage.getByTestId("offene-vorgaenge")).toContainText("Meier: im Bereich „Halle 3“");
  await rueckfrage.getByRole("button", { name: "Abbrechen" }).click();
  await expect(eintrag.getByText("läuft", { exact: true })).toBeVisible();
  await eintrag.getByRole("button", { name: "Abschließen" }).click();
  await rueckfrage.getByRole("button", { name: "Beenden und abschließen" }).click();
  await expect(eintrag.getByText("abgeschlossen", { exact: true })).toBeVisible();
  await page.goto(`${baseURL}/app/tools/strahlenexposition/`);
  await expect(page.getByTestId("person-karte")).toBeVisible();
  await expect(page.getByTestId("laufender-aufenthalt")).toHaveCount(0);
});
