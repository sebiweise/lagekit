import { Map as KartenIcon } from "lucide-react";
import type { ToolManifest } from "@/tools/types";
import { TABELLE_MARKIERUNGEN } from "./repository";
import { markierungSchema } from "./schema";

export const karteManifest: ToolManifest = {
  id: "karte",
  name: "Karte",
  beschreibung:
    "Lagekarte mit Einsatzort, eigenem Standort und eigenen Markierungen: Messpunkte, Absperrbereich, Bereitstellungsraum. UTMREF und Entfernung. Kartenbild braucht Internet.",
  icon: KartenIcon,
  schemaVersion: 2,
  // Der Einsatzort gehört zum Einsatz selbst.
  tabellen: { [TABELLE_MARKIERUNGEN]: markierungSchema },
};
