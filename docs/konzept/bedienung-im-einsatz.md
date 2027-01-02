# Bedienung im Einsatz

Lagekit wird im ELW oder an der Einsatzstelle unter Stress benutzt, oft mit Handschuhen, am Handy, Tablet oder PC. Die folgenden Grundsätze gelten für alle Seiten und Tools.

## Grundsätze

1. **Kontext immer sichtbar.** Stichwort, Laufzeit, Ort und Gerätezeit stehen in einer festen Kopfzeile auf jeder Seite. Ohne Einsatz ist die Leiste ein deutlicher Hinweis mit Knopf.
2. **Daumenzone.** Auf Handy und Tablet liegt die Navigation unten (Start, Tagebuch, Strahlen, Suche, Mehr), mit Symbol und Text, 64 px hoch. Am PC im ELW (ab 1024 px) steht sie als feste Seitenleiste links mit allen Bereichen, ohne „Mehr“; neue Tools wachsen nach unten statt zur Seite. Die Strahlenexposition nutzt ab 1536 px zwei Spalten (Personen links, Übersicht und Steuerung rechts).
3. **Lage zuerst.** Die Startseite zeigt je Tool den Stand (Einträge, letzter Eintrag, nächste Wiedervorlage; Personen im Bereich, schlechteste Ampel; Gesamtstärke vor Ort; Markierungen). Ohne Einsatz beginnt sie mit dem Formular: ein Schritt bis zum Einsatz.
4. **Häufiges oben, Seltenes eingeklappt.** Formulare zum Anlegen klappen ein, sobald es Daten gibt. Person bearbeiten oder löschen, Nachtragen liegen hinter einer Zeile.
5. **Ein Tipper statt zwei.** Art im Tagebuch als Knöpfe; Von/An tauschen per Knopf (Rückmeldung); Von/An schlagen genutzte Angaben vor, Tab oder Antippen übernimmt; Enter-Taste der Bildschirmtastatur heißt „Senden“.
6. **Große Flächen, keine seitliche Verschiebung.** Mindestens 44 px, meist 48 px; nichts läuft auf 390 px Breite über.
7. **Farbe nie allein.** Ampeln haben immer Text oder einen Screenreader-Text.
8. **Tastatur am PC.** Strg+K (Mac: ⌘K) öffnet die Befehlspalette: ein paar Buchstaben tippen, ↑↓ wählen, Enter. Damit erreicht man jedes Tool, schreibt einen Tagebuch-Eintrag, legt Einsätze an, bearbeitet oder wechselt sie, druckt den Bericht, sichert den Einsatz und sucht Begriffe in den externen Tools. Am Handy steht sie oben unter „Mehr“.
9. **Löschen nur mit Rückfrage.** Was sich nicht rückgängig machen lässt, fragt in einem eigenen Fenster nach; „Abbrechen“ ist vorausgewählt.

## Wiedervorlagen

Im Einsatztagebuch erinnern Wiedervorlagen an das, was zu einer festen Zeit ansteht: „Lagemeldung in 30 min“, „Trupp abfragen alle 10 min“, „Ablösung um 14:30“.

- **Anlegen** unter der Eingabezeile des Tagebuchs oder über die Befehlspalette. Eine Zahl sind Minuten, `14:30` oder `1430` eine Uhrzeit; ist sie heute schon vorbei, gilt der nächste Tag.
- **Erinnern** mit einer Einblendung auf jeder Seite, an der Glocke und auf der Startseite. Bleibt eine Wiedervorlage liegen, fasst Lagekit alle 5 Minuten nach.
- **Erledigen** schließt sie ab; mit „Wiederholen“ beginnt der Abstand ab diesem Moment neu. „+5 min“ verschiebt. Der Stift erledigt und übernimmt den Text in die Eingabezeile, damit das Ergebnis im Tagebuch steht. Wiedervorlagen selbst erscheinen nicht im Bericht.
- **Gemeinsam:** Wiedervorlagen gehören zum Einsatz. In einer Sitzung erinnern alle Geräte; erledigt es eines, verschwindet die Erinnerung überall.
- **Grenze:** Ohne Server erinnert Lagekit nur, solange es geöffnet und sichtbar ist. Im Hintergrund oder bei gesperrtem Bildschirm kommt die Erinnerung erst beim Zurückkehren.

## Arbeitsbereich selbst anordnen

Am PC im ELW (ab 1024 px) lässt sich der Arbeitsbereich frei aufteilen; auf Handy und schmalen Tablets bleibt es bei einem Tool mit Tabs.

- **Aufteilung** rechts in der Tableiste: ein Tool, zwei nebeneinander, zwei übereinander, drei (eins groß links, zwei rechts) oder vier im Raster.
- **Feld belegen** auf drei Wegen, je nach Vorliebe: Auswahlliste im Kopf jedes Felds (auch per Tastatur), einen Tab auf ein Feld ziehen, oder Feld anklicken und dann einen Tab antippen. Steht ein Tool schon in einem anderen Feld, tauschen die beiden Felder. Den Griff (⠿) im Feldkopf ziehen, um ein Tool in ein anderes Feld zu verschieben.
- **Größe** über die Trenner zwischen den Feldern ziehen (20 bis 80 %); Pfeiltasten ändern in 5-%-Schritten, Doppelklick oder Pos1 teilt gleichmäßig.
- **Gespeichert** wird alles pro Gerät im Browser (`lagekit.arbeitsbereich`): Tabs, Aufteilung, Belegung und Größen. Nichts davon geht in den Gemeinsam-Modus; jedes Gerät hat seine eigene Anordnung. Wer zurück auf ein Tool schaltet und später wieder auf vier, findet die alte Belegung wieder.
- Die Felder füllen den Bildschirm bis unten und scrollen einzeln; die Karte passt sich der Feldhöhe an. Offene Tabs bleiben geladen, halb ausgefüllte Eingaben gehen beim Umordnen nicht verloren.
