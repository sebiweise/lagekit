import { dateienManifest } from "./dateien/manifest";
import { einsatztagebuchManifest } from "./einsatztagebuch/manifest";
import { kraefteManifest } from "./kraefte/manifest";
import { karteManifest } from "./karte/manifest";
import { rechercheManifest } from "./recherche/manifest";
import { strahlenexpositionManifest } from "./strahlenexposition/manifest";
import type { AbgleichFunktion, ToolManifest } from "./types";

/**
 * Liste aller Tool-Module. Neue Tools werden hier mit ihrem
 * `manifest.ts` eingetragen; bestehende Tools bleiben unberührt.
 */
export const toolRegistry: ToolManifest[] = [
  strahlenexpositionManifest,
  einsatztagebuchManifest,
  kraefteManifest,
  karteManifest,
  dateienManifest,
  rechercheManifest,
];

export function toolHref(tool: ToolManifest): string {
  return `/app/tools/${tool.id}/`;
}

/** Alle einsatzbezogenen Tool-Tabellen mit Schema, über alle Tools. */
export function toolTabellen(tools: ToolManifest[] = toolRegistry) {
  return tools.flatMap((tool) =>
    Object.entries(tool.tabellen).map(([name, schema]) => ({ tool: tool.id, name, schema })),
  );
}

/** Konfliktlösungen der Tools je Tabelle (siehe `ToolManifest.abgleich`). */
export function abgleichFunktionen(tools: ToolManifest[] = toolRegistry): Map<string, AbgleichFunktion> {
  return new Map(tools.flatMap((tool) => Object.entries(tool.abgleich ?? {})));
}

/** Tabellen, deren Zeilen nach dem Speichern feststehen (siehe `ToolManifest.unveraenderlich`). */
export function unveraenderlicheTabellen(tools: ToolManifest[] = toolRegistry): Set<string> {
  return new Set(tools.flatMap((tool) => tool.unveraenderlich ?? []));
}
