# better-praisecamp-app

Improved PraiseCamp 2026 App

Drehbarer 3D-Hallenplan für das PraiseCamp 2026 in der Messe Basel (27.12.2026 bis 1.1.2027). Fürs Handy gebaut.

- Hallen, Stockwerke und Bereiche antippen, drehen und zoomen
- Orte und Seminare suchen, nach Kategorie filtern
- Öffnungszeiten und was gerade läuft oder als Nächstes kommt
- Lagepläne zu jedem Bereich

## Starten

Es gibt keinen Build-Schritt. Im Ordner einen Webserver starten:

```
python3 -m http.server 8000
```

Danach http://localhost:8000 öffnen. three.js und die Schrift Outfit werden aus dem Internet geladen.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Seite und Gestaltung |
| `app.js` | 3D-Modell, Suche, Liste und Detailansicht |
| `data.js` | Bereiche, Orte mit Öffnungszeiten und Programm |
| `plan/` | Lagepläne |

## Quelle und Hinweise

Dies ist ein inoffizielles Projekt. Programm, Orte und Lagepläne stammen aus der Camp-App auf https://app.praisecamp.ch/ (Stand 27.12.2026), die Rechte daran liegen bei den jeweiligen Inhabern. Das 3D-Modell ist vereinfacht und nicht massstäblich. Bei Abweichungen gilt die Camp-App.
