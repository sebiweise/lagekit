"use client";

import { useEffect } from "react";
import { Switch } from "@/components/ui/switch";
import { useBildschirmAnlassen } from "@/core/bildschirm/hooks";
import { bildschirmWahl, wachHalten } from "@/core/bildschirm/wach";
import { useAktiverEinsatz } from "@/core/einsatz/hooks";
import { useAufenthalte } from "../hooks";

/** Einmal im Layout: lässt den Bildschirm an, solange im aktiven Einsatz jemand im Bereich ist. */
export function BildschirmAnlassen() {
  const einsatz = useAktiverEinsatz();
  const aufenthalte = useAufenthalte(einsatz?.id);
  const anlassen = useBildschirmAnlassen();
  const aktiv = anlassen === true && (aufenthalte?.some((a) => a.ende === null) ?? false);
  useEffect(() => (aktiv ? wachHalten() : undefined), [aktiv]);
  return null;
}

/** Schalter dazu, nur wo der Browser es kann. */
export function BildschirmSchalter() {
  const anlassen = useBildschirmAnlassen();
  if (anlassen === null) return null;
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
      <Switch checked={anlassen} onCheckedChange={(an) => bildschirmWahl.setzen(an)} data-testid="bildschirm-anlassen" />
      Bildschirm anlassen, solange jemand im Bereich ist
    </label>
  );
}
