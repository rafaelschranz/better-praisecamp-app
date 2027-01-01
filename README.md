# better-praisecamp-app

Improved PraiseCamp 2026 App

Karte, Programm und Gruppe für das PraiseCamp 2026 in der Messe Basel (27.12.2026 bis 1.1.2027). Fürs Handy gebaut.

Live: https://praisecamp.wnw.li (auch https://better-praisecamp-app.vercel.app)

## Karte

- Hallen, Stockwerke und Bereiche antippen, drehen und zoomen
- Orte und Seminare suchen, nach Kategorie filtern
- Unteren Bereich am Griff hochziehen oder ganz einklappen, damit die Karte mehr Platz hat
- Öffnungszeiten und was gerade läuft oder als Nächstes kommt
- Lagepläne zu jedem Bereich
- "Wo bin ich?": ungefährer Standort mit Genauigkeitskreis, Halle und Stock erkennt die App selbst (Lage und gemessene Höhe), von Hand lässt es sich korrigieren. Wer den Standort einmal erlaubt hat, sieht ihn beim Öffnen sofort. Der Standort bleibt auf dem Gerät, ausser du zeigst ihn in einer Gruppe.
- Rolltreppen in `app.js`: `ESC` (Halle 1 Nord, mit Zwischenpodest, von dort eben hinüber in Halle 2) und `RUNS` (CCB nach den technischen Plänen, Halle 2 ungefähr). Ohne Stockwahl glatte Rampen, auf einem Stock pro Stelle eine Öffnung im Boden und ein Schild (`↑ 1 ↓ UG`)
- Toiletten: `WC` in `data.js` (Lage je Stock) und Orte mit Kategorie `wc`. Abgelesen aus Messeplänen, für Halle 1 im 1. und 2. OG, Halle 2 im 2. OG und das CCB im UG, 2. und 3. Stock fehlt ein Plan.
- Hallen stehen als Reihe über der Karte, die Stockwerke senkrecht am rechten Rand (oberster zuoberst). Die Navigation unten bleibt immer stehen, nur die Liste klappt zu.
- «Umgebung»: Supermärkte und Fast Food (Coop, Migros, McDonald's, Klara und weitere) rund um die Messe mit Öffnungszeiten und Fussweg (`NEAR` und Orte mit Kategorie `nah` in `data.js`).

## Gruppe

- Gruppe erstellen und per Link einladen, dann auf der Karte sehen, wer wo ist. Jede Person ist ein Farbpunkt, Antippen zeigt den Namen.
- Wer die Gruppe erstellt, ist Admin und kann Personen entfernen. Mit dem Admin-Passwort werden auch andere Admin. Es verlässt das Gerät nie, der Server prüft nur einen daraus abgeleiteten Code. Mit dem Einladungslink können sie wieder beitreten.
- Name und Farbe des eigenen Punkts lassen sich jederzeit ändern
- Den eigenen Standort zeigt nur, wer ihn selbst einschaltet. Es bleibt an, bis man es ausschaltet.
- Name und Ort werden auf dem Gerät mit dem Code aus dem Link verschlüsselt (AES-GCM). Der Server sieht den Code nie.
- Kein Verlauf: Pro Person liegt nur der letzte Eintrag im Runtime Cache von Vercel, bis die Person ihn löscht, höchstens 7 Tage.
- Gesendet wird, solange die App offen ist. Für den Standort bei geschlossener App lässt sich OwnTracks verbinden (iPhone und Android).
- OwnTracks verschlüsselt mit einem eigenen Schlüssel (NaCl secretbox), den nur die Gruppe kennt. Der Server behält die letzten drei Meldungen, solange die Person ihren Standort zeigt, und verwirft sonst alles.
- Sparmodus: Wer eine Minute am gleichen Ort bleibt, wird nur noch etwa ein Viertel der Zeit gemessen. Im Programm und ohne Berührung fragt die App seltener nach neuen Standorten. Im Hintergrund misst sie nicht.

## Mein Tag

- Oben im Programm: gewählte Angebote, zugesagte Treffpunkte und Pflicht-Termine des Tages, mit Hinweis bei Überschneidungen. Läuft mehreres gleichzeitig, zeigt der Kopf alles.

## Treffpunkte

- Ort und Zeit abmachen, für alle, eine Kleingruppe (z. B. Mädels, Jungs) oder einzelne Personen. Zusagen laufen über «Ich gehe hin», bei Pflicht braucht es keine.
- Jeder Treffpunkt ist ein eigener verschlüsselter Eintrag in der Gruppe. Treffpunkte für einzelne Personen blendet die App bei den anderen aus, verschlüsselt sind sie mit dem gemeinsamen Gruppenschlüssel.
- Ein Treffpunkt kann sich jeden Tag oder an einzelnen Tagen wiederholen. Zusage, Erinnerung und Absage gelten pro Tag.
- Eine Stunde nach Beginn verschwinden sie.

## Meldungen

- Web Push, auch bei geschlossener App: neuer oder abgesagter Treffpunkt für dich und 10 Minuten vor allem, was du mit «Ich gehe hin» gewählt hast. Einschalten in den Einstellungen, auf dem iPhone nur in der App auf dem Home-Bildschirm.
- `push.js` verschlüsselt den Text für das Empfängergerät, `api/push.js` plant ihn in Vercel Queues ein, `api/ping.js` schickt ihn zur richtigen Zeit ab. Der Server kennt nur Zeit und Adresse beim Push-Dienst. Der private Schlüssel steht in `VAPID_KEY`.

## Fotos

- Fotos und Videos ins Immich-Album der Gruppe laden, mit Fortschritt, zwei gleichzeitig und bei Unterbruch von selbst nochmals. Darunter die neusten Aufnahmen, antippen öffnet sie gross.
- Fotos herunterladen: einzeln, ausgewählt oder alle. Auf dem iPhone in Paketen zu 20 über das Teilen-Menü («Bilder sichern»), sonst als normale Downloads. Videos über 50 MB öffnet die App direkt bei Immich.
- Alben: eines pro Gruppe und eines pro Kleingruppe. `api/album.js` gibt die Links nur an bestehende Gruppen heraus und legt das Gruppenalbum beim ersten Mal an, höchstens 200. Der API-Schlüssel (`IMMICH_KEY`) steht in den Umgebungsvariablen von Vercel.
- Bilder und Uploads gehen vom Handy direkt an Immich (`HOST` in `fotos.js`), kleine Abfragen über die Weiterleitung `/immich/` in `vercel.json`, weil Immich fremden Seiten seine Antworten nicht zeigt.
- Grenze: 200 MB pro Datei.

## Einstellungen

Standort, Profil, Gruppe (Admin, verlassen) und App (Akku sparen, neuste Version laden) stehen in einem eigenen Bereich.

## Programm und Countdown

- Was gerade läuft oder als Nächstes kommt, mit Restzeit bis auf die Sekunde
- Zeit bis zum Lagerende
- Orte antippen und auf der Karte öffnen
- Ganzes Programm mit Restzeit und eigenen Notizen (nur im Browser gespeichert)

## Als App

Die Seite lässt sich auf den Home-Bildschirm legen und läuft dann ohne Browserleiste. Hallenplan, Programm und Lagepläne gehen auch offline (`sw.js`). Einen Standort im Hintergrund erlauben Web-Apps nicht, dafür gibt es die Anbindung an OwnTracks.

## Starten

Es gibt keinen Build-Schritt. Im Ordner einen Webserver starten:

```
python3 -m http.server 8000
```

Danach http://localhost:8000 öffnen. Die Gruppen brauchen zusätzlich die Funktion in `api/` und laufen nur auf Vercel oder mit `vercel dev`. three.js und die Schrift Outfit werden aus dem Internet geladen.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Seite und Gestaltung |
| `plan.js` | «Ich gehe hin»: Angebote auswählen, wer aus der Gruppe wohin geht |
| `treff.js` | Treffpunkte und Kleingruppen |
| `app.js` | 3D-Modell, Suche, Liste und Detailansicht |
| `info.js` | Beschreibungen, Speaker und Leitende zum Programm |
| `data.js` | Bereiche, Orte mit Öffnungszeiten und Programm |
| `locate.js` | Standort, Lage und Höhen der Hallen |
| `group.js` | Gruppe, Verschlüsselung und Abgleich |
| `fotos.js` | Fotoalbum: Upload, Raster und Grossansicht (Immich 2.7) |
| `regen.js` | «Let it rain» im Ü18-Panel. Das Bild kommt vom Handy und liegt verschlüsselt in der Gruppe, nie im Repo |
| `api/group.js` | Zwischenspeicher für die Gruppen (Vercel Function) |
| `api/album.js` | Links zu den Fotoalben, legt Gruppenalben in Immich an |
| `countdown.js` | Countdown, Programmliste und Notizen |
| `events.js` | Programmpunkte für den Countdown |
| `stamp.mjs` | Vor jedem Commit mit `node stamp.mjs` ausführen: setzt die Prüfsummen, damit kein Gerät alte und neue Dateien mischt. `sw.js` prüft jedes Skript gegen diese Summe, und `index.html` lädt sich selbst neu, wenn ein Skript fehlt oder nicht passt |
| `sw.js`, `manifest.webmanifest`, `icons/` | Installation und Offline-Betrieb |
| `lib/` | TweetNaCl 1.0.3 zum Entschlüsseln der Standorte aus OwnTracks |
| `plan/` | Lagepläne |

## Quelle und Hinweise

Dies ist ein inoffizielles Projekt. Programm, Orte und Lagepläne stammen aus der Camp-App auf https://app.praisecamp.ch/ (Stand 27.12.2026). Funktion und Programmpunkte des Countdowns folgen der früheren Seite unter praisecamp.wnw.li (Stand 27.12.2026). Die Rechte daran liegen bei den jeweiligen Inhabern. Das 3D-Modell ist vereinfacht und nicht massstäblich. Bei Abweichungen gilt die Camp-App.
