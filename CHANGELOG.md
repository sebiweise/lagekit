# Änderungen

Alle wichtigen Änderungen an Lagekit stehen hier. Die App zeigt diese Liste vor jedem Update an.

Regeln für diese Datei:

- Jeder Pull Request trägt seine Änderung unter **Unveröffentlicht** ein, in Worten für Einsatzkräfte.
- Gruppen: `### Neu`, `### Geändert`, `### Behoben`, `### Entfernt` und `### Daten`.
- Unter `### Daten` steht alles, was beim Update gespeicherte Daten umbaut oder verwirft, auch Einstellungen im Browser. Umbauten der Datenbank meldet die App zusätzlich von selbst aus `src/core/db/migrations.ts`.
- Versionen folgen [Semantic Versioning](https://semver.org/lang/de/). Ein Release legt der Workflow „Release vorbereiten“ an, siehe [CONTRIBUTING.md](CONTRIBUTING.md#releases).

## [Unveröffentlicht]

## [0.18.1] - 2027-01-02

### Behoben
- Docker-Image: Der Build für ARM-Geräte wie den Raspberry Pi bricht nicht mehr zeitweise ab.

## [0.18.0] - 2027-01-02

### Neu
- Eigene Markierungen auf der Karte: Messpunkt, Absperrbereich, Bereitstellungsraum, Gefahrenstelle oder Sonstiges, als Punkt, Kreis mit Radius oder Fläche. Messpunkte können eine Ortsdosisleistung tragen, auch direkt aus der Strahlenexposition übernommen.
- Markierungen stehen mit UTMREF und Größe unter der Karte, im Einsatzbericht, in der Sicherung und als CSV-Datei bereit und werden in einer gemeinsamen Sitzung abgeglichen.

### Behoben
- Beschriftungen auf der Karte zeigen Eingaben immer als reinen Text.

## [0.17.0] - 2027-01-02

### Neu
- Tool „Kräfteübersicht“: Fahrzeuge und Einheiten mit Funkrufname, Stärke (Führer/Unterführer/Mannschaft/Gesamt), Status und Abschnitt. Ankunft und Abrücken setzt Lagekit beim Statuswechsel, beides lässt sich berichtigen.
- Die Gesamtstärke vor Ort steht auf der Startseite, die Stärkemeldung kommt auf Knopfdruck ins Einsatztagebuch. Einsatzbericht, PDF, Mailtext und Sicherung enthalten die Kräfte, dazu gibt es eine CSV-Datei.

## [0.16.0] - 2027-01-02

### Neu
- Wiedervorlagen im Einsatztagebuch: „Lagemeldung in 30 min“, „Trupp abfragen alle 10 min“ oder eine feste Uhrzeit. Lagekit erinnert auf jeder Seite und fasst alle 5 Minuten nach, bis die Wiedervorlage erledigt oder verschoben ist. Beim Erledigen lässt sich der Text direkt ins Tagebuch übernehmen.
- In einer gemeinsamen Sitzung erinnern alle Geräte, in der Sicherung sind Wiedervorlagen enthalten. Die Erinnerung kommt nur, solange Lagekit geöffnet und sichtbar ist.

### Geändert
- Die Rückfrage beim Abschließen eines Einsatzes nennt auch offene Wiedervorlagen.

## [0.15.1] - 2027-01-02

### Geändert
- Am Handy sind alle Knöpfe, Felder und einzeln stehenden Links mindestens 44 px hoch, auch die Art-Auswahl im Einsatztagebuch, die Zoom-Knöpfe der Karte und das Inhaltsverzeichnis der Dokumentation.
- Einträge im Dateibrowser, Suchtreffer der Karte und Dateiverweise zeigen bei Bedienung mit der Tastatur denselben Fokusrahmen wie alle anderen Knöpfe.

## [0.15.0] - 2027-01-02

### Geändert
- In einer gemeinsamen Sitzung gelten auf allen Geräten die Richtwerte des Hosts, aber nur für diesen Einsatz. Bisher konnte dieselbe Person auf zwei Geräten verschiedene Ampeln haben.
- Die Sicherung enthält die Richtwerte je Einsatz. Weichen sie beim Import von denen des Geräts ab, gelten sie nur für den importierten Einsatz und lassen sich unter „Richtwerte einstellen“ wieder verwerfen. Ältere Sicherungen bleiben lesbar.

## [0.14.0] - 2027-01-02

### Neu
- Jahressumme je Person: War jemand im selben Kalenderjahr schon in anderen Einsätzen oder Übungen auf diesem Gerät, zeigen Karte und Dosisnachweis die Summe. Beim Richtwert „Übung“ warnt Lagekit ab 80 % und beim Erreichen von 1 mSv im Jahr. Die Zuordnung läuft über den Namen.

## [0.13.0] - 2027-01-02

### Neu
- Erreicht eine Person 80 % oder 100 % ihres Richtwerts, warnt Lagekit auf jeder Seite, auch wenn gerade das Einsatztagebuch offen ist.
- Solange jemand im Bereich ist, bleibt der Bildschirm an, wenn der Browser das kann. Abschaltbar in der Dosisüberwachung unter der Übersicht.

## [0.12.0] - 2027-01-02

### Neu
- Name und Trupp einer Person lassen sich ändern, ohne ihre Aufenthalte zu verlieren.
- Überschneiden sich Aufenthalte einer Person, weist ihre Karte darauf hin. Die Zeit zählt dort doppelt, meist ist ein Nachtrag falsch.
- Beim Abschließen eines Einsatzes nennt Lagekit alle, die noch als „im Bereich“ geführt werden, und beendet ihre Aufenthalte erst nach Rückfrage.

### Behoben
- Nachträge mit einem Ende in der Zukunft werden abgelehnt.

## [0.11.5] - 2027-01-02

### Geändert
- Dauert ein Einsatz über Mitternacht, zeigen Einsatztagebuch, Druck, Bericht, PDF, Mailtext und Dosisnachweis den Tag zur Uhrzeit.
- CSV-Dateien enthalten Datum und Uhrzeit in Ortszeit (`14.11.2026 10:30:05`), sodass Excel und LibreOffice sie als Datum lesen. Wer die Dateien maschinell auswertet, muss das neue Format beachten.

### Behoben
- Dateinamen von Sicherung, ZIP, Bericht und CSV tragen kurz nach Mitternacht nicht mehr das Datum von gestern.

## [0.11.4] - 2027-01-02

### Behoben

- Einsatztagebuch beim Import: Wurde ein Einsatz auf zwei Geräten getrennt weitergeführt, konnten nach dem Einlesen der Sicherung mehrere Einträge dieselbe laufende Nummer haben. Jetzt bekommt der hinzukommende Eintrag die nächste freie Nummer, und die App sagt, wie viele Einträge das betrifft.
- Einsatztagebuch beim gemeinsamen Arbeiten: Der Host nimmt zu vorhandenen Einträgen keine Änderungen und Löschungen von anderen Geräten mehr an. Korrekturen gehen wie bisher als neuer Eintrag.

## [0.11.3] - 2027-01-02

### Geändert

- Docker-Image, Vercel, Cloudflare und Netlify liefern Lagekit jetzt mit denselben Sicherheits-Kopfzeilen aus. Der Browser lädt damit keine Skripte von fremden Adressen, und andere Seiten können Lagekit nicht einbetten. Wer einen eigenen Webserver betreibt, findet die Werte unter Dokumentation → Statisches Hosting. GitHub Pages kann keine Kopfzeilen setzen.

### Behoben

- Docker: Die Karte und die Adresssuche senden wieder die Angabe, von welcher Domain sie kommen. OpenStreetMap verlangt das und kann Anfragen ohne sie ablehnen.

## [0.11.2] - 2027-01-02

### Geändert

- Eigener Kurzcode-Dienst mit Docker Compose: Die neue Einstellung `LAGEKIT_PROXIES` sagt dem Dienst, wie viele eigene Proxys davorstehen (Standard 1). Wer einen Reverse-Proxy für HTTPS davor betreibt, setzt sie auf 2, sonst teilen sich alle Geräte die Begrenzung der Anfragen.
- Beim gemeinsamen Arbeiten zeigt der Host höchstens 20 offene Beitrittsanfragen gleichzeitig; weitere lehnt er ab.

### Behoben

- Der Kurzcode-Dienst für Docker läuft bei ungültigen oder abgebrochenen Anfragen zuverlässig weiter und lehnt zu große Anfragen früh ab.
- Verbindungsdaten aus Kurzcode, QR-Code und Datei werden vor dem Verbinden strenger geprüft.

## [0.11.1] - 2027-01-02

### Behoben

- Strahlenexposition: Ampel, Restdosis und Restzeit fielen zu niedrig aus, wenn nur für einen Teil der Aufenthalte ein Dosimeterwert eingetragen war. Jetzt zählt je Aufenthalt der höhere Wert aus Berechnung und Dosimeter, danach wird summiert. Liegt diese Dosis über der berechneten, steht sie in der Karte der Person, in der Übersicht, im Dosisnachweis und im Einsatzbericht. Bewertungen laufender und früherer Einsätze können dadurch strenger ausfallen; gespeicherte Werte ändern sich nicht.
- Die Vorplanung berücksichtigt jetzt auch die Dosimeterwerte der gewählten Person. Bisher konnte sie dadurch zu lange Aufenthalte nennen.
- Trägt beim gemeinsamen Arbeiten ein anderes Gerät einen Dosimeterwert ein, erscheint er sofort im Feld. Bisher konnte der alte Wert ihn wieder überschreiben.
- Ein Aufenthalt lässt sich jetzt auch beenden, wenn ihn ein Gerät mit vorgehender Uhr gestartet hat. Klappt das Beenden nicht, steht der Grund unter dem Knopf.

## [0.11.0] - 2026-12-19

### Neu

- Lagekit lässt sich auch in einem Unterordner betreiben, z. B. als Projektseite auf GitHub Pages unter `https://sebiweise.github.io/lagekit/`. Anleitung unter Dokumentation → GitHub Pages.
- Zieht eine Installation auf eine neue Adresse um, kann sie einen Hinweis zeigen: Gespeicherte Daten ziehen nicht von selbst mit, deshalb gibt es dort gleich „Alles sichern“ und den Link zur neuen Adresse. Wie die Sicherung an der neuen Adresse eingelesen wird, steht unter Dokumentation → Selbst betreiben → Umzug auf eine neue Adresse.
- Feedback direkt aus der App: Unter Hinweise → Feedback (oder „Feedback senden“ in der Befehlspalette) lassen sich Fehler, Wünsche und Sonstiges melden, ohne GitHub-Konto. Gesendet wird nur auf Knopfdruck und nur der eingegebene Text, freiwillig eine E-Mail-Adresse und, wenn angehakt, App-Version und Plattform, nie Einsatzdaten. Der Text geht über einen Cloudflare Worker als Issue in ein privates GitHub-Repository; die Hinweise zum Datenschutz nennen beide Empfänger. Ohne Netz sagt die App, dass Feedback Internet braucht. Docker-Image, Release-ZIP, Forks und eigene Builds zeigen statt des Formulars den Link zu GitHub.

### Geändert

- Wer die App mit der Tastatur bedient, sieht jetzt deutlich, welcher Knopf gerade ausgewählt ist: Der Fokusrahmen ist dunkel (im dunklen Farbschema hell) statt blassgrau.
- Startseite ruhiger und besser lesbar: Rot nur noch für „App öffnen“, Überschriften weniger fett, Text links ausgerichtet. Am Handy zeigt sie das Einsatztagebuch in der Handy-Ansicht statt einer unlesbar verkleinerten PC-Ansicht.
- Links in der Fußzeile der Startseite und der Dokumentation lassen sich am Handy leichter antippen.

## [0.10.0] - 2026-11-16

### Neu

- „Sitzung beenden“ steht beim Host jetzt oben neben dem Titel der Sitzung und in der Befehlspalette (Strg+K). Vor dem Beenden fragt die App nach; danach sind alle Geräte getrennt und der Kurzcode gelöscht.

### Geändert

- Der Kurzcode für „Gemeinsam arbeiten“ gilt jetzt nur noch, solange der Host verbunden ist, und erlischt spätestens 30 Minuten danach (bisher starr 12 Stunden). Ist der Host länger offline, bekommt er beim nächsten Verbinden von selbst einen neuen Kurzcode.
- Der Kurzcode-Dienst löscht Beitrittsanfragen und Antworten genau zu ihrer Ablaufzeit und speichert keine Logs mit IP-Adressen mehr.
- Der Kurzcode-Dienst wehrt Missbrauch früher ab: zu viele Aufrufe von einer Adresse lehnt Cloudflare ab, bevor der Dienst arbeitet, und pro Adresse gibt es höchstens 10 neue Kurzcodes in 10 Minuten.

## [0.9.0] - 2026-11-16

### Neu

- Der Kurzcode für „Gemeinsam arbeiten“ läuft jetzt über einen Dienst bei Cloudflare, der im kostenlosen Plan auskommt. Beitrittsanfragen erscheinen beim Host und die Freigabe beim Gerät jetzt sofort statt nach bis zu 2 Sekunden, weil der Dienst Neuigkeiten direkt zurückmeldet, statt sich ständig fragen zu lassen.
- Docker: Mit der neuen Datei `compose.yaml` laufen App, Kurzcode-Dienst und Redis zusammen auf dem eigenen Server. Der Kurzcode braucht dann keinen Dienst aus dem Internet mehr.
- Lagekit lässt sich komplett als Cloudflare Worker betreiben, mit eigenem Kurzcode-Dienst. Anleitung unter Dokumentation → Cloudflare Workers.

### Geändert

- Installationen auf Vercel ohne Upstash nutzen jetzt den Kurzcode-Dienst des Lagekit-Projekts, statt „Kein Kurzcode“ zu melden. Ältere Installationen, die noch die alte Adresse ansprechen, werden dorthin weitergeleitet.

## [0.8.0] - 2026-11-15

### Neu

- Befehlspalette: Strg+K (am Mac ⌘K) oder die Lupe oben in der Kopfzeile öffnet ein Suchfeld über allem. Ein paar Buchstaben tippen, mit ↑↓ wählen, Enter führt aus. So erreicht man jedes Tool und jede Seite, schreibt einen Tagebuch-Eintrag (der Cursor steht gleich in der Eingabezeile), legt einen Einsatz an, bearbeitet oder wechselt ihn, druckt den Einsatzbericht, sichert den Einsatz oder schaltet zwischen hell und dunkel um. Umlaute dürfen fehlen („uebung“ findet „Übung“).
- Ein Suchbegriff wie „UN 1005“ führt aus der Befehlspalette direkt zur Suche in den externen Tools oder öffnet die passende Datenbank sofort.
- Am Handy steht die Befehlspalette oben unter „Mehr“.

### Geändert

- Löschen von Einsätzen, Personen und Aufenthalten fragt in einem eigenen Fenster nach. Der Fokus steht auf „Abbrechen“, damit ein versehentliches Enter nichts löscht.
- Der Papierkorb bei Aufenthalten zeigt am PC beim Darüberfahren, was er tut.

## [0.7.0] - 2026-11-15

### Neu

- Einsatztagebuch: Von und An schlagen beim Tippen bereits genutzte Angaben vor, zuerst die aus dem laufenden Einsatz, dann aus früheren Einsätzen. Die wahrscheinlichste Ergänzung steht grau im Feld, Tab übernimmt sie. Mit ↑↓ lässt sich ein anderer Vorschlag aus der Liste wählen, am Handy einfach antippen. Ohne Vorschlag wechselt Tab wie gewohnt ins nächste Feld.
- Suche: Eine UN-Nummer öffnet jetzt auch in CAMEO Chemicals direkt das Datenblatt mit ERG-Leitfaden und Schutzabständen. Stoffnamen und CAS-Nummern springen in PubChem direkt zum Stoff.
- Neue externe Tools: DWD Waldbrand-Gefahrenindex und Grasland-Feuerindex, Rettungspunkte im Wald (KWF), Amtliche Warnungen des DWD, Naturgefahrenportal, ChemInfo mit Gefahrstoffschnellauskunft, Rigoletto (Wassergefährdungsklassen), EURDEP-Messnetz, ELWIS und OpenFireMap (Hydranten und Feuerwachen).
- Mehr Vorschläge passend zum Einsatz, z. B. bei „Gewitter“, „Starkregen“, „Gewässer“, „Schiff“ oder „Forst“.

### Geändert

- ERI-Cards öffnet direkt die Suchseite statt der alten Startseite.
- Einheitliche Bedienelemente in der ganzen App: „Mehr“ am Handy, die Glocke, die Dateivorschau, die Tool-Auswahl im Arbeitsbereich, Auswahllisten, Tabellen und aufklappbare Bereiche sehen überall gleich aus und lassen sich mit Tastatur und Screenreader gleich bedienen, hell wie dunkel.
- Art im Einsatztagebuch, Filter, Aufteilung im Arbeitsbereich, Hell/Dunkel und „Mit Kurzcode / Offline mit QR-Code“ sind Umschaltleisten; mit den Pfeiltasten wechselt man zwischen den Möglichkeiten.
- „Am Bildschirmrand einblenden“ an der Glocke ist ein Schalter.
- Aufklappbare Bereiche (z. B. „Aufenthalt nachtragen“, „Richtwerte einstellen“) behalten halb ausgefüllte Eingaben beim Zuklappen, und die Suche im Browser (Strg+F) findet auch Text darin.
- Dateien: Der Ordnerpfad oben zeigt den aktuellen Ordner hervorgehoben.

### Behoben

- Link zu den Giftinformationszentren zeigt auf die neue Adresse beim BfR.
- Kopfzeile am Handy (auch als installierte App auf dem iPhone): „Kein Einsatz aktiv“ wurde auf „K…“ gekürzt. Der Knopf zum Anlegen zeigt am Handy nur noch das Plus, die Uhr ist etwas kleiner und Stichwort, Ort und Laufzeit des Einsatzes haben mehr Platz. Am PC bleibt die Kopfzeile wie bisher.

## [0.6.0] - 2026-11-15

### Neu

- Startseite unter der Hauptadresse mit Überblick über alle Funktionen und Links zu GitHub, Releases, Docker-Image und Hilfe.
- Dokumentation unter `/docs/`, auch offline lesbar: Bedienung, fachliche Grundlagen und Anleitungen zum Selbstbetrieb mit Docker, auf einem eigenen Webserver, bei Vercel und bei Cloudflare Pages. In der App erreichbar über „Dokumentation“ in der Seitenleiste und unter „Mehr“.

### Geändert

- Die App liegt jetzt unter `/app/`. Als App installierte Fassungen starten direkt dort, ebenso Geräte, auf denen Lagekit schon genutzt wird, wenn sie die Hauptadresse öffnen. Die Startseite ist in der App über „Über Lagekit“ erreichbar.
- Alte Adressen wie `/einsatz/` oder `/tools/einsatztagebuch/` führen automatisch an die neue Stelle, auch offline. Lesezeichen und Verknüpfungen funktionieren weiter.

### Behoben

- Offline öffneten Adressen mit Zusatz nach einem Fragezeichen (z. B. aus einem Link) die Seite „nicht gefunden“ statt der App.
- „Jetzt aktualisieren“ blieb manchmal bei „Wird aktualisiert …“ stehen. Übernimmt die neue Version nicht innerhalb weniger Sekunden, lädt Lagekit jetzt selbst neu.

### Daten

- Umzug der App nach `/app/`: Einsätze, Tagebuch, Strahlenexposition, verknüpfte Ordner und Einstellungen bleiben unverändert erhalten, weil sie an die Domain gebunden sind, nicht an die Adresse der Seite. Nach dem Update lädt die App an der neuen Adresse neu. Benachrichtigungen im Verlauf verweisen auf die neuen Adressen.

## [0.4.0] - 2026-11-15

### Neu

- Eingaben werden direkt am Feld geprüft, mit verständlichen Hinweisen auf Deutsch statt der Hinweisblasen des Browsers: Einsatz anlegen und bearbeiten, Einsatztagebuch, Personen, Aufenthalte, Dosimeterwerte, Richtwerte, Vorplanung, „Gemeinsam arbeiten“ und Senden per E-Mail.
- Senden per E-Mail: Lagekit meldet Empfänger, die keine gültige E-Mail-Adresse sind, bevor sich das Mailprogramm öffnet.

### Geändert

- Zahlen wie ODL oder Dosimeterwerte: Ungültige Eingaben (z. B. Buchstaben oder negative Werte) bleiben stehen und werden am Feld erklärt; ein ungültiger Dosimeterwert wird nicht mehr still verworfen.
- Ende vor Beginn beim Nachtragen eines Aufenthalts und ein unvollständiger Kurzcode werden sofort am Feld gemeldet.

## [0.3.0] - 2026-11-15

### Neu

- Benachrichtigungen in der App: Neue Tagebucheinträge von anderen Geräten der gemeinsamen Sitzung, neue Dateien in verknüpften Ordnern, Geräte, die sich verbinden oder trennen, und eine neue Version erscheinen kurz unten rechts (am Handy über der unteren Leiste), mit Link zur passenden Seite. Eigene Einträge, auch aus einem anderen Tab, lösen keine Meldung aus.
- Glocke in der Kopfzeile: zeigt die Zahl ungelesener Benachrichtigungen und den Verlauf. Dort lässt sich das Einblenden je Gerät ausschalten; der Verlauf füllt sich weiter. Funktioniert vollständig offline.

## [0.2.0] - 2026-11-15

### Neu

- Einsatzbericht als PDF-Datei, direkt im Browser erzeugt: zum Herunterladen, im ZIP-Export und als Anhang beim Senden per E-Mail. Das Format des Mail-Anhangs ist wählbar, voreingestellt ist PDF.
- Einsätze lassen sich nachträglich bearbeiten: Stichwort, Ort (auch per Standort), eigene Einheit und Beginn. Der Knopf „Bearbeiten“ steht beim aktiven Einsatz auf der Startseite und bei jedem Einsatz in der Liste. Beim gemeinsamen Arbeiten sehen alle Geräte die Änderung sofort.
- Jede Änderung der Einsatzdaten wird im Einsatztagebuch als Notiz mit altem und neuem Wert vermerkt, auch ein über die Karte gesetzter Einsatzort.
- Links zu „Hilfe und Feedback“ (Fehler melden, Verbesserung vorschlagen) und zum Quellcode auf GitHub, in der Seitenleiste, unter „Mehr“ und bei den Hinweisen.
- Kurzcode für „Gemeinsam arbeiten“ auch bei selbst gehosteten Installationen (Docker, ZIP): Sie nutzen den Vermittlungsdienst des Lagekit-Projekts. Abschaltbar mit `LAGEKIT_KURZCODE_DIENST=false`, im Docker-Image ohne neuen Build.
- Datenschutzhinweis beim Kurzcode: welcher Dienst genutzt wird und welche Angaben darüber laufen.
- Seite „Export, Druck, Mail“: alles zum Einsatz als eine ZIP-Datei (Einsatzbericht, Tagebuch, Strahlenexposition und Suchverlauf als CSV, Sicherung zum Wiedereinlesen, dazu Dateien wie Fotos oder Drohnenaufnahmen).
- Einsatzbericht mit allen Daten zum Drucken oder als PDF.
- Per E-Mail senden ohne Server: Lagekit öffnet das eigene Mailprogramm mit Betreff und Kurzbericht; auf iPhone, iPad, Android und unter Windows lässt sich die Datei direkt an Mail oder Outlook teilen.
- Ordner verknüpfen (Chrome und Edge am PC): Lagekit prüft z. B. den Ordner mit Drohnenaufnahmen alle 15 Sekunden, meldet neue Dateien und nimmt sie in den ZIP-Export mit.
- Tool „Dateien“: verknüpfte Ordner durchsehen, Unterordner, Suche und Vorschau für Bilder, Videos, PDF und Text.
- Einsatztagebuch: „/“ im Textfeld oder die Büroklammer verknüpft eine Datei; der Verweis lässt sich in der Liste antippen und öffnet die Vorschau.

### Behoben

- Docker-Image: In der GitHub Container Registry erscheinen nur noch die Plattformen amd64 und arm64, kein Eintrag „unknown/unknown“ mehr.
- Der Vermittlungsdienst auf Vercel startete nicht mehr, Kurzcodes schlugen fehl.

### Daten

- Lokale Datenbank auf Version 6: neue Tabelle für verknüpfte Ordner. Vorhandene Daten bleiben unverändert.

## [0.1.0] - 2026-11-15

Erste Version für den Praxistest.

### Neu

- Offline-fähige App: Nach dem ersten Laden läuft Lagekit ohne Netz und lässt sich als App installieren.
- Einsätze anlegen, wechseln und abschließen; alle Daten bleiben auf dem Gerät.
- Sicherung als JSON-Datei für Backup und Übernahme auf ein anderes Gerät.
- Tool Strahlenexposition mit Richtwerten, Werten je Trupp und Ortsdosisleistung in Sv/h.
- Tool Einsatztagebuch mit fortlaufender Nummer; Einträge werden nie verändert.
- Gemeinsam arbeiten (Beta): mehrere Geräte an einem Einsatz, Beitritt über Kurzcode, QR-Code oder Datei.
- Suche über alle Tools und Sammlung externer Recherche-Seiten mit Suchverlauf je Einsatz.
- Standort und Karte (OpenStreetMap).
- Arbeitsbereich: mehrere Tools nebeneinander, Aufteilung frei wählbar, Felder per Ziehen belegen.
- Darstellung hell, dunkel oder wie im System.
- Vor einem Update zeigt die App, was sich ändert und ob gespeicherte Daten umgebaut werden.
- Fertiges Docker-Image zum Selbsthosten unter `ghcr.io/sebiweise/lagekit`.

### Daten

- Lokale Datenbank auf Version 5: Einsätze, Einstellungen, Strahlenexposition, Einsatztagebuch und Suchverlauf.
