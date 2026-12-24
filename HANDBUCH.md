# Kayo 3D Studio – Handbuch Etappe 1
## Bedienung
Öffnen: GLB/OBJ/STL/Projekt-JSON. Export: GLB (PBR) oder OBJ. Materialbibliothek,
Emissive, Zentrieren/Boden/Spiegeln/Glätten, Qualitätskontrolle, Undo/Redo (Strg+Z/Y).
## Robot2-Test (24.12.2026, Drive Robot2.glb, 16.728.884 Bytes)
Import: 1 Teil, 497.726 Dreiecke, 299.877 Vertices, UV+Normalen vorhanden,
BaseColor WebP 877.632 B SHA256 aad20600ab9e00632d92584f836c351852b6d41f473b2f0c4526de36263c45c4,
MetallicRoughness WebP 280.600 B SHA256 c2065028f6ae828f30cddd2b7c19e8edd188ae9b6e1ae1220fd46eacaf2763b8,
Metallic 1 / Rauheit 1, alphaMode OPAQUE, keine Skelette/Animationen im Original.
Export-Roundtrip: beide Bild-SHA256 identisch, EXT_texture_webp gesetzt, QC ohne Fehler
außer Dreieck-Warnung >300k (Android/Godot-LOD spätere Etappe).
## Erhalten / Grenzen (ehrlich)
Geometrie/UV/Normalen/Transformationen erhalten (Hierarchie als Pfad+Gruppe exportiert,
nicht als Original-Nodebaum). Transparenz BLEND/MASK/alphaCutoff/doubleSided erhalten
und in Vorschau dargestellt. Skelette/Animationen: Vorschau spielt sie nicht ab;
unveränderter Export gibt Original-GLB byte-identisch zurück, nach Bearbeitung gehen
sie verloren (Warnung beim Import). Projekt-JSON/Autosave speichert keine Textur-Bytes;
nach Neuladen Texturen erneut importieren. Große Modelle: Undo-Snapshot >4 MB wird
übersprungen.
## Schwachstellen Artwork / GPU
Artwork: nur postMessage-Brücke (?embed=1, kayo3d:project/load), kein gemeinsamer
Speicher, keine Herkunftsprüfung (origin '*') – vor Produktivnutzung Origin einschränken,
große Geometrie als JSON kann langsam/zu groß sein, Texturen gehen über Brücke verloren.
GPU/TRELLIS: nur URL-Erreichbarkeitsprüfung (no-cors, Antwort nicht lesbar), Bild→3D
nicht verdrahtet, keine Authentifizierung/Kostenkontrolle/Job-Status; erst mit fester
Gradio-API, sicherer serverseitiger Schnittstelle und Kayhans Kostenfreigabe anbinden.
Keine GPU-/Kostenaufrufe in Etappe 1.

## Lesbare UI v1.2.1
Schrift, Buttons, Slider und Panel größer. Oben A−/A+ für Schriftgröße, Auswahl wird lokal gespeichert. Panel weiterhin einklappbar, Vollbild und Update oben.

## Kompakt v1.2.0
Kleine Buttons, Panel mit ☰ ein-/ausklappen, Abschnitte per Überschrift einklappen, mehr 3D-Fläche. Vollbild-Button bleibt.

## A+ Fix v1.2.2
- Ursache: alter Service-Worker-Cache konnte neue index.html mit alter app.js/style.css mischen, A+ ohne Handler.
- Fix: app.js/style.css mit ?v=1.2.2, SW network-first fuer HTML/CSS/JS/version.json, A-/A+ mit Prozentanzeige 80-155 %, Auswahl gespeichert.

## Handy kompakt v1.2.3
Nur Handy (Hoch-/Querformat): oben eine horizontal wischbare Button-Zeile statt
mehrerer Reihen, Panel als Blatt ueber dem Modell, standardmaessig eingeklappt
(☰ Panel oeffnet/schliesst, Auswahl wird auf dem Handy gespeichert), dadurch
deutlich mehr 3D-Flaeche. Tablet-Ansicht unveraendert. A-/A+ mit Prozent,
Vollbild, Update, GLB/OBJ und Projektdaten bleiben. Generator/TRELLIS.2 ist
weiterhin NICHT angeschlossen (Etappe 2, erst nach Kayhans Freigabe).

## v1.3.0 Generator (Etappe 2 Start)
- Bild (PNG/JPG/WebP) auswählen, Vorschau, entfernen/ersetzen.
- TRELLIS/Gradio Server-URL lokal speichern, Verbindung nur auf Klick prüfen, API-Endpunkt automatisch erkennen (optional API-Name unter Erweitert).
- Generieren nur mit Bild + URL und nach Kostenbestätigung; Fortschritt, Abbrechen, Ergebnis-GLB Download + Auto-Import in Editor.
- Echter TRELLIS-Test offen, bis Kayhan Gradio-Link gibt. Kein Auto-Start, keine Servermiete.

## v1.3.1 3D-Hintergrund Test
- Panel „3D-Hintergrund Test“: 3 Bilder Hinten/Mitte/Vorne (PNG/JPG/WebP), Vorschau, Entfernen.
- Ebenen hinter dem Modell, Transparenz bleibt; beim Drehen Parallax unterschiedlich stark, Stärke-Regler und An/Aus.
- Ohne Bilder eingebauter Farbverlauf-Testhintergrund, Effekt sofort sichtbar.
- Bilder nur lokal im Browser (IndexedDB), kein Upload, keine großen Bilddateien im Repo.
- Startbildschirm: Weiter machen (letztes Projekt mit Name/Datum), Neu (leer, keine Würfel/Kugel), Öffnen, Generator, Hintergrund-Test; 🏠 Start im Editor.
- Letztes Projekt lokal per Autosave; große GLB-Texturen/Bytes können im Browser-Speicher fehlen, Original-GLB behalten.

## v1.3.2 Parallax-Touch-Fix
Hintergrund reagiert sichtbar auf 1-Finger-Ziehen, 2-Finger-Pinch und Mausrad, auch in leerer Szene mit Testhintergrund.

## v1.3.3 Panel/Regler-Fix
Panel-Schalter oben und Schließen-Button im Panel. Regler bleiben auch ohne Objekt beweglich; Wirkung erst mit Objekt. Vor Übergabe Panel und Regler per Event-Simulation kontrolliert.
