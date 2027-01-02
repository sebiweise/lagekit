import type { Server } from "node:http";
import { expect, test } from "@playwright/test";
import { starteServer, stoppeServer } from "./server";

let server: Server;
let baseURL: string;

test.beforeEach(async () => {
  ({ server, baseURL } = await starteServer());
});

test.afterEach(() => stoppeServer(server));

test("Jahressumme: Übungswert über zwei Übungen", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-11-14T12:00:00") });
  for (const [uebung, beginn, ende] of [
    ["Übung Frühjahr", "2026-11-14T08:00", "2026-11-14T08:30"],
    ["Übung Herbst", "2026-11-14T09:00", "2026-11-14T09:24"],
  ]) {
    await page.goto(`${baseURL}/app/einsatz/`);
    // Ab dem zweiten Einsatz ist das Formular eingeklappt.
    const neu = page.getByRole("button", { name: "Neuer Einsatz" });
    await expect(neu.or(page.locator("#einsatz-stichwort"))).toBeVisible();
    if (await neu.isVisible()) await neu.click();
    await page.locator("#einsatz-stichwort").fill(uebung);
    await page.getByRole("button", { name: "Einsatz anlegen" }).click();
    await expect(page.getByTestId("kopf-einsatz")).toHaveText(uebung);
    await page.goto(`${baseURL}/app/tools/strahlenexposition/`);
    const anlegen = page.getByRole("form", { name: "Person anlegen" });
    await anlegen.getByLabel("Name *").fill("Meier");
    await anlegen.getByLabel("Richtwert").selectOption("uebung");
    await anlegen.getByRole("button", { name: "Person anlegen" }).click();
    const karte = page.locator('[data-person="Meier"]');
    await karte.getByRole("button", { name: "Aufenthalt nachtragen", expanded: false }).click();
    const nachtrag = karte.getByRole("form", { name: "Aufenthalt nachtragen" });
    await nachtrag.getByLabel("Ort", { exact: true }).fill("Strahler");
    await nachtrag.getByLabel("Beginn", { exact: true }).fill(beginn);
    await nachtrag.getByLabel("Ende", { exact: true }).fill(ende);
    await nachtrag.getByLabel("Ortsdosisleistung (ODL)").fill("1");
    await nachtrag.getByLabel("Einheit der ODL").selectOption("mSv/h");
    await nachtrag.getByRole("button", { name: "Aufenthalt nachtragen" }).click();
    await expect(karte.getByTestId("aufenthalt-zeile").or(karte.getByTestId("aufenthalt-block")).first()).toBeAttached();
  }

  // Jede Übung für sich ist grün, zusammen sind es 90 % des Jahreswerts.
  const karte = page.locator('[data-person="Meier"]');
  await expect(karte.getByTestId("ampel")).toHaveAttribute("data-ampel", "gruen");
  const jahr = karte.getByTestId("jahressumme");
  await expect(jahr).toHaveAttribute("data-ampel", "gelb");
  await expect(jahr).toContainText("Kalenderjahr 2026: 0,900 mSv von 1 mSv, noch 0,100 mSv");
  await expect(jahr).toContainText("0,500 mSv aus: Übung Frühjahr");
  await page.goto(`${baseURL}/app/tools/strahlenexposition/nachweis/`);
  await expect(page.getByTestId("jahressumme")).toContainText("0,900 mSv");
});
