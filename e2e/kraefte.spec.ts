import type { Server } from "node:http";
import { expect, test } from "@playwright/test";
import { starteServer, stoppeServer } from "./server";

let server: Server;
let baseURL: string;

test.beforeEach(async () => {
  ({ server, baseURL } = await starteServer());
});

test.afterEach(() => stoppeServer(server));

test("Einheiten erfassen, Status wechseln, Stärkemeldung ins Tagebuch und in den Bericht", async ({ page }) => {
  await page.goto(`${baseURL}/app/einsatz/`);
  await page.locator("#einsatz-stichwort").fill("ABC 2");
  await page.getByRole("button", { name: "Einsatz anlegen" }).click();
  await expect(page.getByTestId("kopf-einsatz")).toHaveText("ABC 2");
  await page.goto(`${baseURL}/app/tools/kraefte/`);

  const form = page.getByRole("form", { name: "Einheit erfassen" });
  const erfassen = async (rufname: string, status?: string) => {
    await form.getByLabel("Funkrufname *").fill(rufname);
    if (status) await form.getByLabel("Status").selectOption({ label: status });
    await form.getByRole("button", { name: "Einheit erfassen" }).click();
  };

  // Falsche Gesamtzahl fällt auf.
  await form.getByLabel("Funkrufname *").fill("Nord 1/46-1");
  await form.getByLabel(/^Stärke/).fill("0/1/8/10");
  await form.getByRole("button", { name: "Einheit erfassen" }).click();
  await expect(form.getByText(/Bitte als Führer/)).toBeVisible();
  await form.getByRole("button", { name: "Gruppe" }).click();
  await form.getByLabel("Abschnitt").fill("Nord");
  await erfassen("Nord 1/46-1");
  await expect(page.getByTestId("gesamtstaerke")).toHaveText("0/1/8/9");

  // Das Formular bleibt offen und der Abschnitt stehen, damit die nächste Einheit gleich folgen kann.
  await expect(form.getByLabel("Abschnitt")).toHaveValue("Nord");
  await form.getByRole("button", { name: "Staffel" }).click();
  await erfassen("Nord 2/48-1", "Anfahrt");
  const zweite = page.locator('[data-rufname="Nord 2/48-1"]');
  await expect(zweite).toBeVisible();
  await expect(page.getByTestId("gesamtstaerke")).toHaveText("0/1/8/9");
  await zweite.getByLabel("Status Nord 2/48-1").selectOption({ label: "Im Einsatz" });
  await expect(page.getByTestId("gesamtstaerke")).toHaveText("0/2/13/15");
  await expect(zweite).toContainText(/an \d\d:\d\d/);

  // Abgerückt: aus der Stärke, aber weiter in der Liste der Abgerückten.
  await page.getByLabel("Status Nord 1/46-1").selectOption({ label: "Abgerückt" });
  await expect(page.getByTestId("gesamtstaerke")).toHaveText("0/1/5/6");
  await page.getByRole("button", { name: "Abgerückt (1)" }).click();
  await expect(page.locator('[data-rufname="Nord 1/46-1"]')).toContainText(/ab \d\d:\d\d/);

  await page.getByRole("button", { name: "Ins Tagebuch eintragen" }).click();
  await expect(page.getByText("Als Nr. 1 ins Tagebuch eingetragen.")).toBeVisible();

  await page.goto(`${baseURL}/app/`);
  await expect(page.getByTestId("kraefte-kurz")).toContainText("0/1/5/6");
  await page.goto(`${baseURL}/app/export/bericht/`);
  await expect(page.locator(".lk-bericht")).toContainText("Kräfte (2)");
  await expect(page.locator(".lk-bericht")).toContainText("Stärkemeldung: vor Ort 0/1/5/6 (1 Einheit)");
});
