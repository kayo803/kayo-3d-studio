# Kayo 3D Studio (PWA, Etappe 1)

Installierbare Web-App für Android (S23), Tablet (OnePlus Pad 2) und Windows.
3D-Bearbeitung läuft lokal im Browser (eigenes WebGL, keine Fremd-Bibliotheken,
offline-fähig). Der GPU-Server wird nur für rechenintensive KI (TRELLIS.2)
genutzt und nur nach ausdrücklichem Klick kontaktiert.

## Starten / Installieren
Ordner über HTTPS (oder `localhost`) bereitstellen, Seite öffnen,
„Installieren“ tippen (Android/Windows Chrome/Edge). Ohne HTTPS ist eine
PWA nicht installierbar – das ist eine Browser-Regel, keine App-Einschränkung.

Lokal testen: `python3 -m http.server 8080` im Ordner, dann
`http://localhost:8080` öffnen.

## MVP-Funktionen
- Objekte: Würfel, Kugel, Zylinder, Kegel, Ring; duplizieren, löschen, auswählen (Antippen)
- Bearbeiten lokal: Position, Drehung, Größe, Farbe, Metallic, Rauheit, Drahtgitter
- Import lokal: GLB, OBJ, STL, Projekt-JSON · Export: GLB (PBR, Texturen eingebettet), OBJ + Projekt-JSON
- Etappe 1: Undo/Redo (Buttons + Strg+Z/Y), Materialbibliothek (Metall/Gold/Stein/Holz/Haut/Fell/Schuppen/Neon/Kristall), Emissive, Zentrieren/Boden/Spiegeln/Glätten, Qualitätskontrolle (Dreiecke, entartet, Normalen, UV/PBR)
- Autosave im Browser (localStorage), Offline-Cache (Service Worker)
- Kamera: Ziehen drehen, Pinch/Mausrad Zoom (Touch + Maus)
- KI-Panel: Server-URL + Erreichbarkeitsprüfung; Bild→3D erst nach
  Feststehen der Gradio-API und Kayhans Freigabe verdrahten (kein Blind-Aufruf)

## Bekannte Grenzen (ehrlich)
- GLB-Import: Geometrie aller Meshes, ohne Node-Transformationen,
  Texturen/Animationen/Rigging werden im MVP nicht dargestellt.
- GLB-Export Etappe 1: eigene Objekte mit prozeduralen PBR-Texturen (BaseColor/Normal/Metallic-Roughness/AO/Emissive), UV prozedural. GLB-Import erhält Original-UV/Normalen/Node-Transformationen und eingebettete Originaltexturen (PNG/JPEG/WebP inkl. EXT_texture_webp) samt PBR-Faktoren; Export bettet dieselben Bild-Bytes wieder ein. Getestet mit Robot2.glb (Drive): 497.726 Dreiecke, BaseColor+MetallicRoughness WebP SHA256 identisch im Roundtrip. Animationen/Rigging/Skins noch nicht erhalten. Projekt-JSON/Autosave speichert Texturen nicht (nur Sitzung/Undo-Registry), große Modelle >300k Dreiecke warnt die QC.
- Nicht auf S23/Pad 2/Windows praktisch getestet; Syntax- und
  Strukturprüfung lokal erfolgt.

## Artwork-Integration (optional, keine Doppelentwicklung)
Eigenständig nutzbar. In Artwork per iframe `index.html?embed=1` einbetten:
- App → Artwork: `postMessage({type:'kayo3d:project', project, obj})`
- Artwork → App: `postMessage({type:'kayo3d:load', project})`
Gleicher Code für eigenständig und eingebettet.

## Spätere APK (vorbereitet, noch nicht gebaut)
`capacitor.config.json` liegt bei. Weg: Capacitor (kostenlos, Open Source)
wrappt exakt diese PWA-Dateien als Android-APK – kein zweiter Editor.
Voraussetzungen dann: Node + Android SDK/Studio, Signing-Key von Kayhan.
Alternativ TWA (Bubblewrap) bei gehosteter HTTPS-PWA. Keine Kosten ohne Freigabe.

## Plan
1. MVP (dieser Stand): PWA lokal, Import/Export, KI-Panel, Artwork-Brücke
2. GLB-Export + Materialbibliothek + Undo + QC (Etappe 1, erledigt); danach GLB-Import-Texturen/PBR-Anzeige
3. TRELLIS.2-Anbindung (Bild→GLB) über eigenen GPU-Server, nur auf Klick
4. Modellreparatur, Rigging/Animationen (lokal soweit möglich, KI auf Server)
5. APK via Capacitor/TWA, danach Play-Store-Vorbereitung

Siehe AUFGABENLISTE.md und HANDBUCH.md (Robot2-Test, Grenzen, Artwork/GPU-Schwachstellen).

## Update-Funktion (v1.1.0)
Ein Button „🔄 Update“ oben: prüft `version.json` frisch vom Server, findet neue Service-Worker-Version, zeigt „⬇ Update installieren“. Ein Tipp speichert Projekt (localStorage bleibt, wird nie gelöscht), aktiviert neue Version, lädt neu. Alter App-Cache wird ersetzt. Grenze: PWA-Update braucht HTTPS (oder localhost) und dass die neue Version auf demselben Server/Link liegt; offline kein Update. APK später über Play Store/Capacitor.

## v1.3.0 Generator (Etappe 2 Start)
- Bild (PNG/JPG/WebP) auswählen, Vorschau, entfernen/ersetzen.
- TRELLIS/Gradio Server-URL lokal speichern, Verbindung nur auf Klick prüfen, API-Endpunkt automatisch erkennen (optional API-Name unter Erweitert).
- Generieren nur mit Bild + URL und nach Kostenbestätigung; Fortschritt, Abbrechen, Ergebnis-GLB Download + Auto-Import in Editor.
- Echter TRELLIS-Test offen, bis Kayhan Gradio-Link gibt. Kein Auto-Start, keine Servermiete.
