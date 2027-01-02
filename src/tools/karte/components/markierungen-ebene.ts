"use client";

import { useEffect } from "react";
import { beschriftung, mitte } from "../logic";
import type { Markierung } from "../schema";
import { formZeichnen, hinweisText, type KartenObjekt } from "./zeichnen";

/** Zeichnet die gespeicherten Markierungen mit Beschriftung; die gerade bearbeitete fehlt. */
export function useMarkierungenEbene(karte: KartenObjekt | null, liste: readonly Markierung[] | undefined, ohne: string | null) {
  useEffect(() => {
    if (!karte || !liste) return;
    const { L, m } = karte;
    const ebene = L.layerGroup();
    // Flächen zuerst, damit Punkte darüber liegen und antippbar bleiben.
    const rang = { flaeche: 0, kreis: 1, punkt: 2 };
    for (const markierung of [...liste].sort((a, b) => rang[a.form] - rang[b.form])) {
      if (markierung.id === ohne) continue;
      for (const form of formZeichnen(L, markierung)) form.addTo(ebene);
      // Bei Kreis und Fläche unter der Unterkante, damit die Beschriftung nicht verdeckt, was darin liegt.
      const { lat, lon } = mitte(markierung.punkte);
      const punkt = markierung.form === "punkt";
      const unten = markierung.radiusM
        ? L.latLng(lat, lon).toBounds(markierung.radiusM * 2).getSouth()
        : Math.min(...markierung.punkte.map((p) => p.lat));
      L.tooltip({ permanent: true, direction: punkt ? "top" : "bottom", offset: [0, punkt ? -8 : 2], className: "font-semibold" })
        .setLatLng([unten, lon])
        .setContent(hinweisText(beschriftung(markierung)))
        .addTo(ebene);
    }
    ebene.addTo(m);
    return () => {
      ebene.remove();
    };
  }, [karte, liste, ohne]);
}
