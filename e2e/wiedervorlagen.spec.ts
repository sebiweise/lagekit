import type { Server } from "node:http";
import { expect, test } from "@playwright/test";
import { starteServer, stoppeServer } from "./server";

let server: Server;
let baseURL: string;

test.beforeEach(async () => {
  ({ server, baseURL } = await starteServer());
});

test.afterEach(() => stoppeServer(server));

test("Wiedervorlage erinnert auf anderen Seiten und landet beim Erledigen im Tagebuch", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-11-14T10:00:00") });
  await page.goto(`${baseURL}/app/einsatz/`);
  await page.locator("#einsatz-stichwort").fill("ABC 2");
  await page.getByRole("button", { name: "Einsatz anlegen" }).click();
  await expect(page.getByTestId("kopf-einsatz")).toHaveText("ABC 2");

  // Über die Befehlspalette direkt ins Formular.
  await page.keyboard.press("Control+k");
  await page.getByRole("combobox", { name: "Befehl oder Suchbegriff" }).fill("Zeitgeber");
  await page.getByTestId("befehl").filter({ hasText: "Wiedervorlage anlegen" }).click();
  const formular = page.getByRole("form", { name: "Wiedervorlage anlegen" });
  await formular.getByLabel("Woran erinnern?").fill("Trupp abfragen");
  await formular.getByRole("button", { name: "10 Minuten" }).click();
  await expect(formular.getByLabel("In Minuten oder um (Uhrzeit)")).toHaveValue("10");
  await formular.getByRole("switch").click();
  await formular.getByRole("button", { name: "Anlegen" }).click();

  const zeile = page.getByTestId("wiedervorlage");
  await expect(zeile).toContainText("10:10 Uhr, alle 10 min");
  await expect(zeile).toContainText("in 10 min");

  // Auf der Lage-Seite: Kachel zeigt die nächste, bei Fälligkeit erscheint die Erinnerung.
  await page.getByRole("link", { name: "Start", exact: true }).first().click();
  await expect(page.getByTestId("naechste-wiedervorlage")).toContainText("Trupp abfragen");
  await page.clock.fastForward("10:02");
  const meldung = page.getByTestId("toast").filter({ hasText: "Trupp abfragen" });
  await expect(meldung).toBeVisible();

  // Erledigt mit Eintrag: Text steht in der Eingabezeile, die nächste Runde läuft.
  await meldung.getByText("Wiedervorlagen ansehen").click();
  await expect(zeile).toHaveAttribute("data-faellig", "true");
  await zeile.getByRole("button", { name: "Erledigt, Eintrag dazu schreiben" }).click();
  await expect(page.getByLabel("Inhalt")).toHaveValue("Trupp abfragen");
  await expect(zeile).toHaveAttribute("data-faellig", "false");
  await expect(zeile).toContainText("in 10 min");
  await expect(page.getByTestId("toast")).toHaveCount(0);
  await zeile.getByRole("button", { name: "Nicht mehr wiederholen" }).click();
  await expect(zeile).toHaveCount(0);
});
