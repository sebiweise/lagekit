"use client";

import { Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { verweiseZerlegen } from "../verweis";
import { dateiZeigen } from "./datei-vorschau";

/** Text, in dem Dateiverweise `[[Ordner/Pfad]]` als antippbare Links erscheinen. */
export function TextMitVerweisen({ text, einsatzId }: { text: string; einsatzId: string }) {
  const teile = verweiseZerlegen(text);
  const verweise = teile.flatMap((t) => (t.art === "verweis" ? [{ ordner: t.ordner, pfad: t.pfad }] : []));
  let nr = 0;
  return (
    <>
      {teile.map((t, i) => {
        if (t.art === "text") return <span key={i}>{t.text}</span>;
        const index = nr++;
        return (
          <Button
            key={i}
            type="button"
            variant="link"
            data-testid="datei-verweis"
            title={`${t.ordner}/${t.pfad} öffnen`}
            className="mx-0.5 h-auto max-w-full shrink items-baseline gap-1 rounded bg-primary/10 px-1.5 text-left text-[length:inherit] font-normal whitespace-normal [text-decoration:inherit]"
            onClick={() => dateiZeigen(einsatzId, verweise, index)}
          >
            <Paperclip className="size-4 self-center" aria-hidden />
            {t.pfad.split("/").pop()}
          </Button>
        );
      })}
    </>
  );
}
