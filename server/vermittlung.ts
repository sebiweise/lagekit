/**
 * Vermittlungsdienst für den Kurzcode als kleiner Node-Server, z. B. neben Redis in
 * Docker Compose (siehe compose.yaml und docs/betrieb/docker.md).
 *
 * Umgebungsvariablen:
 * - `REDIS_URL`: z. B. `redis://redis:6379`. Ohne Angabe liegen die Kurzcodes im
 *   Arbeitsspeicher und sind nach einem Neustart weg.
 * - `PORT`: Standard 8787.
 * - `LAGEKIT_PROXIES`: Anzahl der eigenen Proxys davor, Standard 1 (siehe server/http.ts).
 *
 * Genau ein Prozess je Redis, sonst weckt eine Beitrittsanfrage den wartenden Host
 * nicht sofort (er bekommt sie dann erst bei der nächsten Abfrage).
 *
 * Läuft hinter dem nginx des Lagekit-Images, das `/api/vermittlung/` hierher
 * weiterreicht. Die IP-Adresse des Geräts kommt aus `X-Forwarded-For`.
 */
import { createClient } from "redis";
import { DIENST_PFAD } from "../src/core/sync/dienst-adresse";
import {
  redisSpeicher,
  speicherImArbeitsspeicher,
  vermitteln,
  warteliste,
  type Speicher,
} from "../src/core/sync/vermittlung-dienst";
import { kurzcodeServer, proxyAnzahl } from "./http";

const port = Number(process.env.PORT ?? 8787);

async function speicherOeffnen(): Promise<Speicher> {
  const url = process.env.REDIS_URL;
  if (!url) {
    console.warn("REDIS_URL fehlt: Kurzcodes liegen nur im Arbeitsspeicher.");
    return speicherImArbeitsspeicher();
  }
  const client = createClient({ url });
  client.on("error", (e: unknown) => console.error("Redis:", e));
  await client.connect();
  console.log("Redis verbunden.");
  return redisSpeicher({
    befehl: async <T>(b: (string | number)[]) => (await client.sendCommand(b.map(String))) as T,
    transaktion: async (befehle) => {
      const multi = client.multi();
      for (const b of befehle) multi.addCommand(b.map(String));
      return (await multi.exec()) as unknown[];
    },
  });
}

const speicher = await speicherOeffnen();
/** Long-Polling; geht, weil genau ein Prozess die Anfragen beantwortet. */
const wartende = warteliste();

kurzcodeServer({
  proxys: proxyAnzahl(process.env.LAGEKIT_PROXIES),
  vermitteln: (eingabe, ip) => vermitteln(speicher, eingabe, ip, wartende),
}).listen(port, () => console.log(`Kurzcode-Dienst auf Port ${port}, Pfad ${DIENST_PFAD}`));
