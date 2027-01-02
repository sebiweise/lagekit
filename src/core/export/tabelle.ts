/**
 * Abschnitt des Einsatzberichts mit einer einfachen Tabelle. Ein Tool beschreibt ihn einmal,
 * HTML-Bericht und PDF setzen ihn jeweils in ihrer Form.
 */
export interface BerichtTabelle {
  titel: string;
  /** `anteil`: Breite im Verhältnis zu den anderen Spalten (PDF). */
  spalten: { titel: string; anteil: number }[];
  zeilen: string[][];
  /** Text unter der Tabelle. */
  hinweis?: string;
}
