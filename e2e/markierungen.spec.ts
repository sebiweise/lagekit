import type { Server } from "node:http";
import { expect, test } from "@playwright/test";
import { starteServer, stoppeServer } from "./server";

let server: Server;
let baseURL: string;

test.beforeEach(async () => {
  ({ server, baseURL } = await starteServer());
});

test.afterEach(() => stoppeServer(server));

test("Messpunkt, Absperrkreis und Fläche setzen, ändern und im Bericht sehen", async ({ page }) => {
  await page.route("https://tile.openstreetmap.org/**", (route) => route.fulfill({ status: 204 }));
  await page.goto(`${baseURL}/app/einsatz/`);
  await page.locator("#einsatz-stichwort").fill("ABC 2");
  await page.getByRole("button", { name: "Einsatz anlegen" }).click();
  await expect(page.getByTestId("kopf-einsatz")).toHaveText("ABC 2");

  // Ein Messwert in der Strahlenexposition, zum Übernehmen.
  await page.goto(`${baseURL}/app/tools/strahlenexposition/`);
  await page.getByLabel("Name *").fill("Meier");
  await page.getByRole("button", { name: "Person anlegen" }).click();
  const start = page.getByRole("form", { name: "Aufenthalt starten" });
  await start.getByLabel("Ort", { exact: true }).fill("Halle 3");
  await start.getByLabel("Ortsdosisleistung (ODL)").fill("12,5");
  await start.getByRole("button", { name: "Aufenthalt starten" }).click();
  await expect(page.getByTestId("laufender-aufenthalt")).toBeVisible();

  await page.goto(`${baseURL}/app/tools/karte/`);
  const karte = page.getByRole("application", { name: "Karte" });
  await expect(karte.locator(".leaflet-control-attribution")).toBeVisible();
  const form = page.getByRole("form", { name: "Markierung setzen" });
  const neu = () => page.getByRole("button", { name: "Markierung setzen" }).click();
  const speichern = () => form.getByRole("button", { name: "Markierung speichern" }).click();

  // Messpunkt: ohne Punkt auf der Karte kein Speichern, der Wert kommt aus der Strahlenexposition.
  await neu();
  await form.getByLabel("Wert aus der Strahlenexposition").selectOption({ index: 1 });
  await expect(form.getByLabel("Bezeichnung *")).toHaveValue("Halle 3");
  await speichern();
  await expect(form.getByRole("alert")).toContainText("auf der Karte antippen");
  await karte.click({ position: { x: 300, y: 200 } });
  await expect(page.getByTestId("markierung-lage")).toContainText(/\d\dU /);
  await speichern();
  const zeilen = page.getByTestId("markierung");
  await expect(zeilen).toHaveCount(1);
  await expect(zeilen.first()).toContainText("Halle 3 12,5 µSv/h");
  await expect(karte.locator(".leaflet-tooltip")).toHaveText("Halle 3: 12,5 µSv/h");

  // Absperrbereich als Kreis. HTML in der Bezeichnung bleibt Text.
  await neu();
  await form.getByLabel("Art").selectOption({ label: "Absperrbereich" });
  await form.getByLabel("Radius (m)").fill("100");
  await form.getByLabel("Bezeichnung *").fill("<b>Innen</b>");
  await karte.click({ position: { x: 320, y: 220 } });
  await expect(page.getByTestId("markierung-lage")).toContainText("Radius 100 m");
  await speichern();
  await expect(karte.locator(".leaflet-tooltip", { hasText: "<b>Innen</b>" })).toHaveCount(1);

  // Fläche aus Ecken, mit Rücknahme.
  await neu();
  await form.getByLabel("Art").selectOption({ label: "Bereitstellungsraum" });
  for (const [x, y] of [[150, 150], [250, 150], [250, 250], [20, 300]]) await karte.click({ position: { x, y } });
  await form.getByRole("button", { name: "Letzte Ecke entfernen" }).click();
  await form.getByRole("button", { name: "Letzte Ecke entfernen" }).click();
  await expect(page.getByTestId("markierung-lage")).toHaveText("2 von mindestens 3 Ecken gesetzt.");
  await speichern();
  await expect(form.getByRole("alert")).toContainText("noch eine Ecke");
  await karte.click({ position: { x: 250, y: 250 } });
  await speichern();
  await expect(zeilen).toHaveCount(3);

  // Ändern und löschen.
  await page.getByRole("button", { name: "Halle 3 bearbeiten" }).click();
  const aendern = page.getByRole("form", { name: "Halle 3 bearbeiten" });
  await aendern.getByLabel("Ortsdosisleistung (ODL)").fill("20");
  await aendern.getByRole("button", { name: "Änderung speichern" }).click();
  await expect(zeilen.filter({ hasText: "Halle 3" })).toContainText("20 µSv/h");
  await page.getByRole("button", { name: "<b>Innen</b> löschen" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Löschen" }).click();
  await expect(zeilen).toHaveCount(2);

  await page.goto(`${baseURL}/app/export/bericht/`);
  await expect(page.locator(".lk-bericht")).toContainText("Lagekarte (2 Markierungen)");
  await expect(page.locator(".lk-bericht")).toContainText("Bereitstellungsraum 1");
});
