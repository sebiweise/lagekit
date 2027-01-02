/**
 * HTTP-Hülle des Vermittlungsdiensts, gleich für Cloudflare Worker, Node-Server
 * und Vercel-Funktion: Größenbegrenzung, JSON, CORS und Fehlertexte.
 *
 * Statische Installationen und Docker-Images ohne eigenen Dienst rufen ihn von ihrer
 * eigenen Adresse aus auf, daher CORS für alle Ursprünge. Cookies oder andere
 * Zugangsdaten gibt es nicht; geschützt wird über Kurzcode, Schlüssel und die
 * Begrenzung pro IP-Adresse. Diese Datei nutzt nur Web-Standards (Request, Response).
 */
import type { Ergebnis } from "./vermittlung-dienst.js";

/** Größte erlaubte Anfrage in Byte; ein Verbindungscode hat höchstens 4000 Zeichen. */
export const MAX_GROESSE = 8_000;

export const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-max-age": "86400",
};

export function json(inhalt: unknown, status: number): Response {
  return Response.json(inhalt, { status, headers: { ...CORS, "cache-control": "no-store" } });
}

/**
 * Liest den Inhalt einer Anfrage, aber nie mehr als {@link MAX_GROESSE}; `null`, wenn er
 * größer ist. So belegt eine große Anfrage keinen Speicher, bevor sie abgelehnt wird.
 */
export async function inhaltBegrenzt(request: Request): Promise<string | null> {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_GROESSE) return null;
  if (!request.body) return "";
  const leser = request.body.getReader();
  const dekoder = new TextDecoder();
  let text = "";
  let groesse = 0;
  for (;;) {
    const { done, value } = await leser.read();
    if (done) return text + dekoder.decode();
    groesse += value.byteLength;
    if (groesse > MAX_GROESSE) {
      await leser.cancel().catch(() => {});
      return null;
    }
    text += dekoder.decode(value, { stream: true });
  }
}

/** Beantwortet eine Anfrage an `/api/vermittlung/`; `vermitteln` führt die Aktion aus. */
export async function vermittlungBeantworten(
  request: Request,
  ip: string,
  vermitteln: (eingabe: unknown, ip: string) => Promise<Ergebnis>,
): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (request.method !== "POST") return json({ fehler: "Nur POST." }, 405);
  const text = await inhaltBegrenzt(request);
  if (text === null) return json({ fehler: "Anfrage zu groß." }, 413);
  let eingabe: unknown;
  try {
    eingabe = JSON.parse(text);
  } catch {
    return json({ fehler: "Ungültige Anfrage." }, 400);
  }
  try {
    const { status, inhalt } = await vermitteln(eingabe, ip);
    return json(inhalt, status);
  } catch (e) {
    console.error("Vermittlung fehlgeschlagen", e);
    return json({ fehler: "Der Vermittlungsdienst ist gerade gestört." }, 502);
  }
}
