Portfolio Intelligence 3.5 — Market Comparison
Starting from 3.4.1. Replaces the Opportunities page with Market Comparison.
Preserves Market Intelligence filter-linked maps, ZIP outlines, radius searches,
pricing and the underlying database. No spreadsheet or geocoding changes.

BACKEND INSTALLATION — additive, do not replace your existing Phase3.gs
1. In your existing Apps Script project create a script file named
   Comparison35.gs. Paste all of Comparison35.gs.txt into it.
2. In the existing Phase3.gs, inside function api(request), replace:
   if(action==='catalog')return catalog3_(db);
   with BOTH of these lines:
   if(action==='catalog')return comparisonCatalog5_(db);
   if(action==='comparisonArea')return comparisonArea5_(db,p);
   Keep every other route, especially marketArea4_ / marketZip, unchanged.
   Optional: change doGet's version string to '3.5'.
3. Save, then Deploy > Manage deployments > edit your current Web App
   deployment > New version > Deploy. Keep the current /exec URL.
   No-login deployment remains for non-confidential test data only.
4. In GitHub replace app.js with the included app.js, commit, and wait for
   GitHub Pages. Keep index.html, style.css, config.js and files.js as-is.
5. Hard-refresh the site. Select Market Comparison in the sidebar.

HOW TO USE
- Select a primary account (assigned or Metro-observed), then Same ZIP, 1, 2,
  5 or 10 miles. Click Find nearby accounts. First available assigned account
  with a ZIP is preselected when practical; you choose whether to analyze it.
- Select up to three additional distinct accounts; total four including the
  primary. The dropdowns only list accounts inside the selected postal ZIP
  or radius and search text can narrow the choices. Unmapped addresses can
  join same-ZIP comparisons but cannot be evaluated for distance.
- The Accounts detail view has a Compare nearby accounts shortcut.
- Choose FYTD or MTD, product text, spirit type, brand and portfolio filters.
  Both period totals and PODs appear in the top comparison table; the detail
  matrix follows the chosen FYTD/MTD period.
- Show SKUs: Purchased by selected accounts (union of their positive PODs),
  Include local market PODs (adds positive account-SKU PODs from anywhere in
  the local area), or Primary gaps vs selected peers (peer has a positive POD,
  primary is observed and lacks a positive POD). The latter is not a claim the
  account has never purchased the item.
- Click any product to open actual pricing, deals, and product detail.
- Volume and rank per account are shown in each cell, with a distinct
  unknown state for accounts with no Metro rows. Adjacent 0 or negative
  means no positive depletion in that period, not necessarily no past purchase.

METHODOLOGY
- Source is the SAME uploaded Metro Compass snapshot for all four accounts,
  including your assigned accounts, so store, local, and Metro rankings are
  comparable. No mixing territory numbers from a different report.
  An assigned account not observed in Metro remains unknown here, even if
  territory report data exists. Metro is the actual uploaded coverage.
- POD is a distinct account+SKU with positive net 9L in the selected period;
  750mL and 1.75L variants count separately. No negative or zero-volume POD.
- Store rank: SKU volume across entire observed supplier portfolio of that
  account; local rank: SKU total net volume across observed accounts in the
  area; Metro rank: SKU total net volume across all uploaded Metro accounts.
  Ranks are based on positive net 9L for that period, before product or core
  filters (stable absolute rankings). Equal volumes rounded to 6 decimal
  places share competition rank (1, 1, 3); non-positive not ranked.
- Product filters affect visible products and account totals, not ranks.
- Geographic search returns compact local account/SKU records and overall
  Metro totals together; peer selection, rank period, filters and sort are
  all client-side. No additional database calls until area changes.
- No map needed for this tab; ZIP outlines, circles and interactive
  distribution maps remain available in Market Intelligence.
- Comparison backend is read-only; the existing legacy opportunities route
  can remain in Phase3.gs for compatibility, but the old UI is replaced.

TESTING
Syntax checks and local VM tests passed using original 785-account, 18,278-row
mock Metro data plus synthetic coordinates and an unobserved roster account.
Same ZIP totals, 1/2/5/10-mile inclusion, local and Metro sums, four-account
limit and duplicate prevention, FYTD/MTD ranking, tied ranks, gaps, unobserved
records, filters and demo rendering checked. Existing Market Intelligence
view and ZIP geometry functions unchanged. Live deployment and interactive
browser appearance not tested.
