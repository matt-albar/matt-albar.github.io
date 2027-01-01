# Refreshing the books and movies pages

`refresh-data.mjs` rebuilds `data/books.js`, `data/watch.js` and `data/watchlist.js` from rows of two private Google Sheets. It runs weekly as a scheduled Claude task, which reads the sheets, runs the script and merges the result. The sheets stay private and nothing in them is edited.

## Steps
1. Read these ranges and save each, header row included, as JSON rows in a temporary folder **outside the repo**. Copy the cells exactly. Columns the script doesn't use can be left out.

   | File | Sheet and tab | Rows |
   |---|---|---|
   | `books-<year>.json` | Matt - Books, "<year> Reading List" | all, for the current year and every later list; in January and February also last year's |
   | `watch.json` | Matt - Movies & TV Shows, "Watch history" | the header plus the last 45 or so filled rows, more after a long gap |
   | `watchlist.json` | Matt - Movies & TV Shows, "Watchlist" | all |
2. `node scripts/refresh-data.mjs <folder> --dry-run`, and read the list of changes.
3. Fix what it reports, then run it without `--dry-run`.
4. Open `books.html`, `movies.html` and `personal.html` in a browser and check for page errors, `undefined` and `NaN`.

## What it checks
- Nothing is written if a column is missing, a value can't be read, a date is in the future, or a published book or watched title would disappear.
- A title missing a year or genre stops the run. Add it to `fixes.json`, which also holds title clean-ups. Values there win over the sheet, except those under `fill`, which are used only where the sheet is blank (`m` media, `y` year, `g` genres, `h` hours).
- Books appear once they have a start date. Watched titles appear once they have a rating.
- A title entered twice in the same month is published once. If it really was a rewatch, set `"again": true` for it under `watch` in `fixes.json`.
- Watch history older than the rows supplied is left as it is, so a late edit to an old row needs those rows included.
- All-time favorites, the 2025 reading list and `goals` (in `fixes.json`) change rarely and are edited by hand.
