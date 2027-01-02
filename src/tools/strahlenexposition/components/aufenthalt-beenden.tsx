"use client";

import { useState, type ReactNode } from "react";
import { Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getDb } from "@/core/db/db";
import { fehlerText } from "@/lib/formular";
import { aufenthaltBeenden } from "../repository";

/** Beendet laufende Aufenthalte sofort. Klappt das Speichern nicht, steht der Grund darunter. */
export function AufenthaltBeenden({ personIds, children }: { personIds: string[]; children: ReactNode }) {
  const [fehler, setFehler] = useState<string | null>(null);

  async function beenden() {
    setFehler(null);
    try {
      await aufenthaltBeenden(getDb(), personIds);
    } catch (e) {
      setFehler(fehlerText(e));
    }
  }

  return (
    <div className="flex w-full flex-col gap-2 sm:w-auto">
      <Button variant="destructive" size="lg" className="w-full sm:w-fit" onClick={() => void beenden()}>
        <Square /> {children}
      </Button>
      {fehler && (
        <p role="alert" className="text-sm text-destructive">
          Nicht beendet: {fehler}
        </p>
      )}
    </div>
  );
}
