import { request, type Server } from "node:http";
import { connect, type AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { DIENST_PFAD } from "../src/core/sync/dienst-adresse";
import { absenderAdresse, kurzcodeServer, proxyAnzahl } from "./http";

describe("absenderAdresse", () => {
  it("nimmt den Eintrag des äußersten eigenen Proxys, nicht den vom Aufrufer", () => {
    expect(absenderAdresse("1.1.1.1, 192.0.2.7", "172.18.0.2", 1)).toBe("192.0.2.7");
    expect(absenderAdresse("1.1.1.1, 192.0.2.7, 172.18.0.5", "172.18.0.2", 2)).toBe("192.0.2.7");
    expect(absenderAdresse(["1.1.1.1", "192.0.2.7"], "172.18.0.2", 1)).toBe("192.0.2.7");
  });
  it("fällt auf die Verbindung zurück", () => {
    expect(absenderAdresse(undefined, "172.18.0.2", 1)).toBe("172.18.0.2");
    expect(absenderAdresse("1.1.1.1", "172.18.0.2", 0)).toBe("172.18.0.2");
    expect(absenderAdresse("192.0.2.7", undefined, 3)).toBe("192.0.2.7");
  });
  it("liest LAGEKIT_PROXIES und lehnt Unsinn ab", () => {
    expect([undefined, "", "0", "2"].map(proxyAnzahl)).toEqual([1, 1, 0, 2]);
    expect(() => proxyAnzahl("viele")).toThrow(/LAGEKIT_PROXIES/);
  });
});

describe("kurzcodeServer", () => {
  let server: Server;
  afterEach(() => new Promise<void>((r) => (server.closeAllConnections(), server.close(() => r()))));

  async function starten() {
    const ips: string[] = [];
    server = kurzcodeServer({ proxys: 1, vermitteln: async (eingabe, ip) => (ips.push(ip), { status: 200, inhalt: { eingabe } }) });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    return { ips, port: (server.address() as AddressInfo).port };
  }

  function senden(port: number, o: { methode?: string; pfad?: string; kopf?: Record<string, string>; inhalt?: string }) {
    return new Promise<{ status: number; text: string }>((fertig, fehler) => {
      const r = request({ port, host: "127.0.0.1", method: o.methode ?? "POST", path: o.pfad ?? DIENST_PFAD, headers: o.kopf }, (res) => {
        let text = "";
        res.on("data", (d) => (text += d));
        res.on("end", () => fertig({ status: res.statusCode!, text }));
      });
      r.on("error", fehler);
      r.end(o.inhalt);
    });
  }

  it("beantwortet Anfragen und gibt die Adresse des Proxys weiter", async () => {
    const { port, ips } = await starten();
    const antwort = await senden(port, { inhalt: '{"aktion":"x"}', kopf: { "x-forwarded-for": "9.9.9.9, 192.0.2.7" } });
    expect(antwort).toEqual({ status: 200, text: '{"eingabe":{"aktion":"x"}}' });
    expect(ips).toEqual(["192.0.2.7"]);
    expect((await senden(port, { methode: "GET", pfad: "/gesund" })).text).toBe("ok");
    expect((await senden(port, { methode: "OPTIONS" })).status).toBe(204);
    expect((await senden(port, { pfad: "/anders" })).status).toBe(404);
  });

  it("lehnt Ungültiges ab und läuft weiter", async () => {
    const { port } = await starten();
    expect((await senden(port, { inhalt: "{}", kopf: { host: "a b[" } })).status).toBe(200);
    expect((await senden(port, { methode: "TRACE" })).status).toBe(405);
    expect((await senden(port, { inhalt: "kein json" })).status).toBe(400);
    expect((await senden(port, { inhalt: "x".repeat(20_000) })).status).toBe(413);

    // Anfrage mitten im Senden abbrechen.
    await new Promise<void>((fertig) => {
      const s = connect(port, "127.0.0.1", () => {
        s.write(`POST ${DIENST_PFAD} HTTP/1.1\r\nHost: x\r\nContent-Length: 100\r\n\r\nabc`, () => s.destroy());
      });
      s.on("close", () => fertig());
    });
    await new Promise((r) => setTimeout(r, 20));
    expect((await senden(port, { inhalt: "{}" })).status).toBe(200);
  });
});
