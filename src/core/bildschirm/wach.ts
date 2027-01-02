/**
 * Bildschirm anlassen (Screen Wake Lock), solange etwas läuft, das man im Blick haben muss.
 * Die Wahl gilt je Gerät (localStorage, kein Sync). Browser ohne die Schnittstelle bleiben
 * unverändert; der Schalter erscheint dort nicht.
 */
const SCHLUESSEL = "lagekit.bildschirm-anlassen";
const hoerer = new Set<() => void>();

export function wachUnterstuetzt(): boolean {
  return typeof navigator !== "undefined" && "wakeLock" in navigator;
}

export const bildschirmWahl = {
  abonnieren(h: () => void) {
    hoerer.add(h);
    window.addEventListener("storage", h);
    return () => {
      hoerer.delete(h);
      window.removeEventListener("storage", h);
    };
  },
  /** Standard ist an. */
  lesen(): boolean {
    try {
      return localStorage.getItem(SCHLUESSEL) !== "aus";
    } catch {
      return true;
    }
  },
  setzen(an: boolean) {
    try {
      localStorage.setItem(SCHLUESSEL, an ? "an" : "aus");
    } catch {
      // ohne Speicher gilt der Standard
    }
    for (const h of hoerer) h();
  },
};

/**
 * Hält den Bildschirm an, bis die zurückgegebene Funktion aufgerufen wird. Der Browser gibt
 * die Sperre frei, sobald die Seite in den Hintergrund geht; danach wird sie neu angefordert.
 * Verweigert er sie (z. B. Energiesparmodus), folgt ein neuer Versuch beim nächsten Tippen.
 */
export function wachHalten(): () => void {
  let beendet = false;
  let unterwegs = false;
  let sperre: WakeLockSentinel | null = null;

  const anfordern = async () => {
    if (beendet || unterwegs || document.visibilityState !== "visible" || (sperre && !sperre.released)) return;
    unterwegs = true;
    try {
      const neu = await navigator.wakeLock.request("screen");
      if (beendet) void neu.release();
      else sperre = neu;
    } catch {
      // nächster Versuch bei Sichtbarkeit oder Tippen
    } finally {
      unterwegs = false;
    }
  };
  const versuchen = () => void anfordern();

  versuchen();
  document.addEventListener("visibilitychange", versuchen);
  document.addEventListener("pointerup", versuchen);
  return () => {
    beendet = true;
    document.removeEventListener("visibilitychange", versuchen);
    document.removeEventListener("pointerup", versuchen);
    void sperre?.release();
  };
}
