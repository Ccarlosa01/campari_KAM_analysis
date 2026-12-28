Portfolio Intelligence — Update 3.4 | Filter-linked Market Intelligence map

Starting point: installed 3.3.1 map fix, 3.3 Apps Script backend.
No Google Sheets changes, re-geocoding, API key, or new Google Cloud project.
Preserves your existing geocodeAllAccounts function and direct-mode configuration.

INSTALL BACKEND
1. Open your existing Apps Script project.
2. Add a new script file named Market34.gs. Paste all contents of Market34.gs.txt.
3. In Phase3.gs (inside function api), find:
   if(action==='marketZip')return marketZip3_(db,String(p.zip||''),radius3_(p.radius),String(p.center_id||''));
   Change that ONE line to:
   if(action==='marketZip')return marketArea4_(db,String(p.zip||''),radius3_(p.radius),String(p.center_id||''));
   Do not change other lines or delete marketZip3_ itself. The new function calls it.
   Optional: change the doGet version label from '3.3' to '3.4'.
4. Save, Deploy > Manage deployments > edit existing deployment > New version > Deploy.
   Keep the existing URL. No-login access remains suitable only for non-confidential test data.

INSTALL FRONTEND
5. Replace app.js in GitHub with the included app.js and commit.
   Keep index.html, style.css, files.js, config.js and all other files unchanged.
6. Wait for GitHub Pages to update, then hard-refresh the site.

USAGE
- On the first Market Intelligence visit per connected session, the site selects
  the first geocoded assigned account and a 2-mile radius, then analyzes it.
  If no assigned account is geocoded, it uses the first assigned ZIP with market
  coverage when available; otherwise select an area manually. This default is
  unrelated to your current device location. You can select any available center
  and radius or covered ZIP. Returning to the page retains the analyzed area
  for the connected session, but resets the product filters to supplier overview.
- No SKU dropdown is required for Market Intelligence. With no brand, category
  or text filter it summarizes the selected portfolio; choose Full Portfolio
  in the existing upper selector if you want historical unpriced SKUs included.
- Type a brand, exact SKU, or product description, pick a spirit type and/or
  choose a brand. All conditions apply together to the cards, comparison,
  table, and map. Filters work directly on the downloaded area data; only a new
  geography or refresh needs another backend analysis.
- One marker per account. Toggle FYTD or MTD map period. A marker is displayed for
  each mapped account with a positive matching SKU POD in that time frame. The
  marker size reflects that period's matching net 9L volume; select it for both
  periods and distinct SKU PODs, plus address and distance (radius mode).
- Observed market accounts = all accounts with reported rows in the selected
  area; carrying account counts by period reflect the applied product filters.
  Map totals are not expected to match card totals by adding only marker volumes
  when accounts are unplotted or non-positive net rows exist.
- Unmapped accounts cannot be evaluated for radius inclusion. In same ZIP mode,
  unmapped carriers count in the summaries but cannot be plotted. Map summary
  and coverage notes keep those distinctions explicit.
- The Opportunities page stays SKU-specific and its existing map is unchanged.
- FYTD/MTD gaps, selection filters, pricing and original workbook are preserved.

VALIDATION
JavaScript syntax checks and automated reconciliation against the existing mock
dataset passed for same ZIP and all four configured radii, with synthetic
coordinates for radius testing. Map-selected volume and PODs match corresponding
summary totals across portfolio, product, spirit-type and brand filters. Unique
account markers checked. Live Apps Script deployment, real coordinates and live
Leaflet tiles were not tested in this update. The map uses the previous 3.3.1
initialization fix.
