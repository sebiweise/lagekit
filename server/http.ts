/**
 * HTTP-Teil des Kurzcode-Diensts für Node, ohne Speicher und ohne Start, damit er sich
 * testen lässt: Absenderadresse, Größenbegrenzung und Fehlerbehandlung.
 */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";
import { DIENST_PFAD } from "../src/core/sync/dienst-adresse";
import type { Ergebnis } from "../src/core/sync/vermittlung-dienst";
import { json, MAX_GROESSE, vermittlungBeantworten } from "../src/core/sync/vermittlung-http";

/**
 * Anzahl vertrauenswürdiger Proxys aus `LAGEKIT_PROXIES`. Standard 1: das nginx des
 * Lagekit-Images. Mit einem Reverse-Proxy davor sind es 2.
 */
export function proxyAnzahl(wert: string | undefined): number {
  const text = (wert ?? "").trim();
  if (text === "") return 1;
  if (!/^\d{1,2}$/.test(text)) throw new Error(`LAGEKIT_PROXIES: „${text}“ ist keine Anzahl (0, 1, 2 …).`);
  return Number(text);
}

/**
 * Adresse des Geräts. Jeder Proxy hängt an `X-Forwarded-For` hinten an, wer ihn angesprochen
 * hat; alles davor kann der Aufrufer selbst geschrieben haben. Deshalb zählt der Eintrag,
 * den der äußerste eigene Proxy angehängt hat, von hinten gezählt.
 */
export function absenderAdresse(kopf: string | string[] | undefined, verbindung: string | undefined, proxys: number): string {
  const kette = (Array.isArray(kopf) ? kopf.join(",") : (kopf ?? ""))
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  const ausKette = proxys > 0 ? kette[Math.max(0, kette.length - proxys)] : undefined;
  return (ausKette ?? verbindung ?? "unbekannt").slice(0, 64);
}

/** Liest den Inhalt bis zur erlaubten Größe; `null`, wenn er größer ist. */
function inhaltLesen(req: IncomingMessage): Promise<Buffer | null> {
  return new Promise((fertig, fehler) => {
    const teile: Buffer[] = [];
    let groesse = 0;
    req.on("data", (teil: Buffer) => {
      groesse += teil.length;
      if (groesse > MAX_GROESSE) {
        req.pause();
        fertig(null);
      } else teile.push(teil);
    });
    req.on("end", () => fertig(Buffer.concat(teile)));
    req.on("error", fehler);
    req.on("close", () => fehler(new Error("Verbindung abgebrochen")));
  });
}

async function beantworten(
  req: IncomingMessage,
  ip: string,
  vermitteln: (eingabe: unknown, ip: string) => Promise<Ergebnis>,
): Promise<Response> {
  const pfad = (req.url ?? "/").split("?")[0];
  if (pfad === "/gesund") return new Response("ok");
  if (pfad !== DIENST_PFAD && pfad !== DIENST_PFAD.slice(0, -1)) return json({ fehler: "Unbekannte Adresse." }, 404);
  if (req.method !== "POST" && req.method !== "OPTIONS") return json({ fehler: "Nur POST." }, 405);
  const inhalt = req.method === "POST" ? await inhaltLesen(req) : undefined;
  if (inhalt === null) return json({ fehler: "Anfrage zu groß." }, 413);
  // Feste Adresse statt des Host-Kopfs: Der kommt vom Aufrufer, und der Dienst braucht ihn nicht.
  const request = new Request(`http://dienst${DIENST_PFAD}`, {
    method: req.method,
    body: inhalt && new Uint8Array(inhalt),
  });
  return vermittlungBeantworten(request, ip, vermitteln);
}

async function bearbeiten(
  req: IncomingMessage,
  res: ServerResponse,
  proxys: number,
  vermitteln: (eingabe: unknown, ip: string) => Promise<Ergebnis>,
) {
  const ip = absenderAdresse(req.headers["x-forwarded-for"], req.socket.remoteAddress, proxys);
  const antwort = await beantworten(req, ip, vermitteln);
  const inhalt = Buffer.from(await antwort.arrayBuffer());
  // Nicht zu Ende gelesene Anfrage: Verbindung danach schließen, sonst bliebe der Rest liegen.
  const kopf = { ...Object.fromEntries(antwort.headers), ...(req.complete ? {} : { connection: "close" }) };
  res.writeHead(antwort.status, kopf);
  res.end(inhalt);
}

/** Server für den Kurzcode-Dienst. Keine Anfrage darf ihn beenden, auch keine abgebrochene. */
export function kurzcodeServer(optionen: {
  proxys: number;
  vermitteln: (eingabe: unknown, ip: string) => Promise<Ergebnis>;
}): Server {
  return createServer((req, res) => {
    bearbeiten(req, res, optionen.proxys, optionen.vermitteln).catch((e: unknown) => {
      if (req.destroyed || res.destroyed) return; // Gerät hat aufgelegt: nichts mehr zu beantworten.
      console.error("Anfrage fehlgeschlagen", e);
      if (!res.headersSent) res.writeHead(500, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(JSON.stringify({ fehler: "Der Vermittlungsdienst ist gerade gestört." }));
    });
  });
}
