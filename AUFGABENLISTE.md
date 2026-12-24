# Kayo 3D Studio – Aufgabenliste (Etappe 1 abgeschlossen, Stopp)
- [x] MVP gesichert (kayo-3d-studio-pwa-mvp-gesichert.zip)
- [x] GLB-Import: Geometrie, UV, Normalen, Node-Transformationen, Hierarchie-Pfade
- [x] Originaltexturen PNG/JPEG/WebP (EXT_texture_webp), PBR-Faktoren, Transparenz alphaMode/alphaCutoff/doubleSided
- [x] GLB-Export eingebettete Texturen (Original-Bytes), prozedurale PBR-Texturen für eigene Objekte
- [x] Undo/Redo, Materialbibliothek, Editor-Aktionen, Qualitätskontrolle
- [x] Robot2.glb Import/Export-Vergleich (siehe HANDBUCH.md)
- [ ] Skelette/Animationen abspielen/bearbeiten (Etappe später; unverändert = Original-Export byte-identisch, bearbeitet = Verlust mit Warnung)
- [ ] LOD/Polygonreduzierung, Rigging, Reparatur, TRELLIS-Anbindung, APK (spätere Etappen, nicht begonnen)

## Gesammelt (nicht jetzt)
- [ ] Kompakt wie Nomad Sculpt: kleine Buttons, einklappbare Panels, mehr 3D-Fläche (Kayhan 24.12.2026, erst sammeln)
- [x] Vollbild-Button v1.1.1
- [x] Kompakt-UI wie Nomad + Vollbild v1.2.0
- [x] Lesbare UI v1.2.1: größere Schrift/Buttons/Slider/Panel + A−/A+
- [x] A+ Fix v1.2.2: Cache-Mischung behoben, Prozentanzeige, Updateweg robust
- [x] Handy kompakt v1.2.3: eine wischbare Button-Zeile, Panel als einklappbares Blatt, mehr 3D-Flaeche, Tablet unveraendert; Generator/TRELLIS.2 noch nicht angeschlossen (Etappe 2)

## v1.3.0 Generator (Etappe 2 Start)
- Bild (PNG/JPG/WebP) auswählen, Vorschau, entfernen/ersetzen.
- TRELLIS/Gradio Server-URL lokal speichern, Verbindung nur auf Klick prüfen, API-Endpunkt automatisch erkennen (optional API-Name unter Erweitert).
- Generieren nur mit Bild + URL und nach Kostenbestätigung; Fortschritt, Abbrechen, Ergebnis-GLB Download + Auto-Import in Editor.
- Echter TRELLIS-Test offen, bis Kayhan Gradio-Link gibt. Kein Auto-Start, keine Servermiete.
- [x] v1.3.1 3D-Hintergrund Test: 3 Bilder Hinten/Mitte/Vorne, Parallax beim Drehen, Stärke/An-Aus, Farbverlauf-Test ohne Bilder, lokal gespeichert
- [x] Startbildschirm v1.3.1: Weiter/Neu leer/Öffnen/Generator/Hintergrund, keine Start-Würfel/Kugel
- [x] v1.3.2 Parallax-Touch-Fix: Ziehen/Pinch/Mausrad bewegen Ebenen auch leer
- [x] v1.3.3 Panel/Regler-Fix: Panel öffnen/schließen und Slider per Simulation kontrolliert
