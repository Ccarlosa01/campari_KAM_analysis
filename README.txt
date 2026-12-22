PORTFOLIO INTELLIGENCE 3.3 — CUMULATIVE UPDATE (includes 3.2)

Do not install 3.2 first. This replaces three files:
  Apps Script: Phase3.gs (copy contents of Phase3.gs.txt)
  GitHub: app.js and index.html
Keep Code.gs, config.js, files.js, style.css, .nojekyll and all existing Sheets.
No Google Cloud project, API key or OAuth client configuration is needed.

INSTALL
1. In the Apps Script editor, replace Phase3.gs with the contents of Phase3.gs.txt.
   Save. The no-login endpoint is disabled by default, as in the earlier updates.
   If using a non-confidential development copy only, set
   ENABLE_UNAUTHENTICATED_TEST_DATA to true to enable testing. A public no-login
   deployment is NOT private; anyone with the web app endpoint can request data.
2. In the function dropdown choose geocodeAccountsBatch and click Run.
   Approve the standard Apps Script authorization prompt for external requests.
   Each run processes up to 75 pending accounts (785 rows in your original seed,
   so approximately 11 runs). The execution log shows processed, mapped, review,
   and remaining. Repeat until remaining is 0. If a Census request fails, retry
   later; no updates occur if the response is incomplete or invalid.
   Run this function again after future report/roster uploads for new or moved
   accounts. It skips existing coordinates. No scheduled trigger is installed.
3. Inspect Accounts columns H (latitude), I (longitude), J (geocode_status).
   CENSUS_EXACT means the public Census address geocoder returned an exact address
   match (the location itself can still be interpolated along a street).
   REVIEW means no exact match. Correct the public business address if needed,
   clear H/I and set J to PENDING, then run the function again. Alternatively,
   manually verify coordinates, put numeric latitude/longitude in H/I and
   enter MANUAL_VERIFIED in J. Never guess coordinates.
4. Deploy > Manage deployments > edit existing Web App > New version > Deploy.
   Verify your existing /exec URL reports version 3.3. For the non-confidential
   pilot, check that dataEnabled is true.
5. Replace app.js and index.html in GitHub; leave config.js (your /exec URL)
   unchanged. Commit, wait for GitHub Pages to update, then refresh the site.

GEOGRAPHIC ANALYSIS
- Same ZIP remains available immediately without geocoding. For radius 1, 2, 5
  or 10 miles choose a mapped center account. These are Haversine straight-line
  distances from street-address coordinates, not road distances.
- Market Intelligence: choose the radius, select any mapped account as the
  center or select a ZIP in same-ZIP mode. Analyze the area, rank all local
  products, and compare matching territory SKUs. Select a product in the map
  panel to see positive FYTD carrier accounts.
- Opportunities: account-to-products and product-to-accounts use the selected
  radius. Target account is excluded from peer demand. The reverse view lets
  you select a suggested target and see its carrying peers for that SKU.
  An unobserved target is not assumed to be missing a POD.
- Map: blue center, radius circle, green Metro carrying accounts, gold assigned
  carrying accounts, marker size based on FYTD 9L. Click a marker to see account,
  address, distance (if a center is available), FYTD and MTD 9L. Only accounts
  with positive FYTD for that exact SKU are plotted. No fabricated coordinates.
- Unmapped accounts are excluded from a radius comparison, with the number
  excluded shown. Same ZIP tables still include unmapped accounts; the map
  explicitly counts carriers that could not be plotted.
- Geography only spans the actual uploaded Metro coverage, currently Queens
  and New York, NY; circular areas may extend beyond available report coverage.
- Leaflet 1.9.4 renders the map; OpenStreetMap tiles are best effort and attributed.
  A failed tile/library request does not affect the tables.
- Public business street, city, state, ZIP and anonymous per-batch tokens go to
  the US Census Geocoder. No account names, real IDs, product or depletion data
  are submitted. Geocoding results persist in existing Accounts columns.
  Census docs: https://geocoding.geo.census.gov/geocoder/Geocoding_Services_API.html
  Leaflet docs: https://leafletjs.com/examples-v1/quick-start/
  Tile policy: https://operations.osmfoundation.org/policies/tiles/

INCLUDES ALL 3.2 FEATURES
- FYTD change = current FYTD minus prior FYTD.
- MTD gap to LY = prior full month minus current MTD (positive means shortfall).
- Portfolio classification preservation, historical SKU data, and price tiers.
- Local peer penetration = FYTD positive SKU peer PODs / observed peers.
  Market penetration includes all observed market accounts within the area.

TESTING
- Local JavaScript syntax and demo view render checks passed.
- Original seed: 109 observed ZIPs; account 17009 still has 65 same-ZIP opportunities.
- Synthetic coordinate tests checked 1 vs 2-mile boundaries, reverse opportunity
  parity, target exclusion, actual SKU depletion in map markers, and omitted coverage.
- Actual Census requests, Google Apps Script deployment/authorization, live tiles
  and interactive browser rendering were not tested here. No real coordinates
  were geocoded or added to the user's workbook.
