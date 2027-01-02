# Kräfteübersicht

Das Tool `kraefte` führt Fahrzeuge und Einheiten eines Einsatzes mit Funkrufname, Stärke, Status, Abschnitt und Bemerkung.

## Stärke

Die Stärke steht als `Führer/Unterführer/Mannschaft/Gesamt`, z. B. `1/2/6/9`. Eingegeben werden die ersten drei Zahlen, mit Schrägstrich, Leerzeichen, Komma, Punkt oder Strich getrennt. Steht die Gesamtzahl dabei, muss sie stimmen.

Die Knöpfe Trupp (0/1/2), Staffel (0/1/5), Gruppe (0/1/8) und Zug (1/3/18) übernehmen die taktischen Grundstärken nach FwDV 3. Maßgeblich ist immer, was die Einheit meldet.

## Status und Zeiten

| Status | Zählt als | Zeiten |
| --- | --- | --- |
| Anfahrt | in Anfahrt | keine |
| Bereitstellung, Im Einsatz, Ruhe | vor Ort | setzt beim ersten Mal die Ankunft |
| Abgerückt | eingesetzt, aber nicht mehr vor Ort | setzt das Abrücken |

- Eine Einheit, die auf der Anfahrt umdreht, bekommt ein Abrücken ohne Ankunft und zählt nicht zu den eingesetzten Kräften.
- Wer „Abgerückt“ zurücknimmt, löscht das Abrücken. Die erste Ankunft bleibt stehen.
- Ankunft und Abrücken lassen sich über den Stift berichtigen.

## Stärkemeldung

Der Text nennt die Stärke vor Ort, je Abschnitt und die Kräfte in Anfahrt. „Ins Tagebuch eintragen“ hält den Stand als Meldung fest. Statuswechsel selbst stehen nicht im Tagebuch; wer einen Verlauf braucht, trägt die Stärkemeldung in Abständen ein, zum Beispiel mit einer [Wiedervorlage](../konzept/bedienung-im-einsatz.md#wiedervorlagen).

Bericht, PDF und `kraefte.csv` enthalten alle Einheiten mit ihren Zeiten, dazu die Summe aller eingesetzten Kräfte. Beim Abschließen des Einsatzes bleibt der Status stehen; Lagekit trägt kein Abrücken ein, das niemand gemeldet hat.

Code: `src/tools/kraefte/logic.ts`, Tests: `kraefte.test.ts`.
