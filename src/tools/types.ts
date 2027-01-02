import type { LucideIcon } from "lucide-react";
import type { ZodType } from "zod";
import type { LagekitDB } from "@/core/db/db";

/**
 * Jedes Tool meldet sich mit einem Manifest an. Die Startseite baut ihre
 * Kacheln aus `toolRegistry`, ohne die Tools selbst zu kennen.
 */
export interface ToolManifest {
  /** Ordnername unter `src/tools/` und Pfadsegment unter `/app/tools/`. */
  id: string;
  name: string;
  beschreibung: string;
  icon: LucideIcon;
  /** Version des Datenschemas, für Export/Import-Kompatibilität. */
  schemaVersion: number;
  /**
   * Dexie-Tabellen des Tools mit ihrem Zod-Schema. Jede Zeile braucht `id`
   * und `einsatzId` (beide indiziert), damit Export, Import und Löschen je
   * Einsatz ohne Wissen über das Tool funktionieren.
   */
  tabellen: Record<string, ZodType<EinsatzbezogeneZeile>>;
  /**
   * Optional: Konfliktlösung beim gemeinsamen Arbeiten. Der Host ruft die Funktion
   * für jede eingehende Zeile der Tabelle auf, bevor er sie speichert, und verteilt
   * das Ergebnis an alle Geräte (z. B. eindeutige laufende Nummern vergeben). Der Import
   * einer Sicherung nutzt sie, wenn es den Einsatz auf dem Gerät schon gibt.
   */
  abgleich?: Record<string, AbgleichFunktion>;
  /**
   * Optional: Tabellen, deren Zeilen nach dem Speichern feststehen (fortlaufende Nachweise).
   * Der Host einer Sitzung nimmt dafür nur neue Zeilen an; Änderungen und Löschungen
   * vorhandener Zeilen beantwortet er mit seiner eigenen Fassung.
   */
  unveraenderlich?: string[];
  /**
   * Optional: Vorgänge, die nicht weiterlaufen dürfen, wenn der Einsatz abgeschlossen ist.
   * `offen` beschreibt sie je Zeile lesbar für die Rückfrage, `beenden` beendet sie.
   */
  abschluss?: {
    offen: (db: LagekitDB, einsatzId: string) => Promise<string[]>;
    beenden: (db: LagekitDB, einsatzId: string, jetzt: Date) => Promise<void>;
  };
  /**
   * Optional: Einstellung, die alle Geräte eines Einsatzes gleich brauchen (z. B. Richtwerte).
   * `lesen` liefert, was auf diesem Gerät für den Einsatz gilt. Sitzung und Sicherung nehmen
   * den Wert mit, das andere Gerät speichert ihn nur für diesen Einsatz (`src/core/einsatz/werte.ts`).
   */
  einsatzWert?: {
    schema: ZodType;
    lesen: (db: LagekitDB, einsatzId: string) => Promise<unknown>;
  };
}

export type AbgleichFunktion = (db: LagekitDB, zeile: EinsatzbezogeneZeile) => Promise<EinsatzbezogeneZeile>;

export interface EinsatzbezogeneZeile {
  id: string;
  einsatzId: string;
}
