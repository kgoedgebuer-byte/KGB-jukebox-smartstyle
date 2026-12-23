# KGB Jukebox

Persoonlijke muziekspeler in KGB-stijl, gratis te hosten via GitHub Pages.

## Eigen bibliotheek

- Kies audiobestanden via "Bestanden kiezen". Ze worden blijvend bewaard in
  IndexedDB (`kgb-jukebox`, store `tracks`) in de browseropslag van dit toestel,
  inclusief metadata (naam, grootte, type, toegevoegd op).
- Bij het openen laadt de bibliotheek automatisch en staat ze samen met de
  online nummers in de playlist. Afspelen gebeurt via een tijdelijke object URL.
- Duplicaten (zelfde naam + grootte) worden overgeslagen. Per nummer verwijderen
  kan in de playlist; "Bibliotheek wissen" verwijdert alleen eigen nummers.
  "Wis online playlist" verwijdert alleen online/gratis nummers.
- De app toont aantal eigen nummers, totale grootte en, indien beschikbaar,
  het browseropslaggebruik. Bij de eerste toevoeging vraagt de app
  `navigator.storage.persist()` aan (best effort).

## Privacy en beperkingen

- Eigen bestanden worden **niet geüpload**: ze blijven op dit toestel, in deze
  browser. Er is geen account en geen synchronisatie tussen toestellen.
- Wis je de sitegegevens van de browser, of verwijder je de app met gegevens,
  dan verdwijnt de bibliotheek. Houd je originele bestanden dus ook elders.
- De browser bepaalt hoeveel opslag beschikbaar is (quota). Bij "opslag vol"
  verwijder je eerst nummers uit de bibliotheek.
- Online/gratis nummers staan als URL's in `localStorage`. Thema's ook.
- De service worker cachet alleen de app-shell (HTML/CSS/JS/manifest/iconen)
  voor offline openen; audio en de bibliotheek worden niet gecachet.

## Jaartallen ophalen

- "Jaartallen ophalen" in de Playlist zoekt per artiest (deel vóór " - " in de
  titel) bij de gratis iTunes Search API naar het vroegste releasejaar per
  nummer, alleen voor nummers zonder bekend jaartal. Tempo ongeveer één
  zoekopdracht per 3,2 seconden (iTunes-limiet ±20/minuut); bij een 429
  pauzeert de app en gaat daarna verder of stopt netjes.
- Gevonden jaren + bron en al gecontroleerde nummers staan in `localStorage`
  (`kgb_jukebox_track_years`), zodat stoppen en later hervatten kan zonder
  opnieuw te zoeken. Alleen artiest- en titelnamen gaan naar iTunes; muziek
  wordt niet geüpload. Niet elk nummer wordt gegarandeerd gevonden.
