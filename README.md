# matt-albar.github.io

Personal portfolio for Matt Albar: I-O psychology, talent selection research and people analytics.

**Live:** https://matt-albar.github.io

## Structure
| Path | What |
|---|---|
| `index.html` | Home: hero chart, featured work project (Fit Finder), case-study cards, tools, about, personal-project teasers |
| `personal.html` | Personal projects: fantasy football, Your Next Hobby, travel map (read live from the [travel-map](https://github.com/matt-albar/travel-map) site), traffic cam, CribGuessr, watch log, reading log, NJ basketball |
| `books.html` | Bookshelf: books read since 2025, ratings vs. Goodreads, pace, up-next list (data: `data/books.js`, from the "Matt - Books" Google Sheet) |
| `movies.html` | Screening room: every movie and TV season since 2024 as a marquee, poster wall, ratings by genre, season arcs, sequels, binges and the watchlist (data: `data/watch.js`, `data/watchlist.js`, from the "Matt - Movies & TV Shows" Google Sheet; posters looked up in the browser from TVmaze and Wikipedia) |
| `your-next-hobby/` | Interest quiz (RIASEC plus leisure motives) that matches people to hobbies, plus a network map of related hobbies. Self-contained page; ratings go to a Google Form |
| `work.html` | Long-form work case studies (narrative only, no proprietary data) |
| `tools/adverse-impact.html` | Interactive 4/5ths-rule, Z-test and Fisher's exact calculator |
| `tools/survival.html` | Kaplan–Meier tenure demo on simulated data |
| `scripts/` | Weekly refresh of the books and movies data from Google Sheets ([how it works](scripts/README.md)) |
| `assets/` | Styles, chart code (D3 v7) and headshot |
| `data/` | Small, scrubbed data files (as JS, so pages also open from disk) that drive the charts |

Plain static HTML with no build step. GitHub Pages serves it straight from `main`.

## Data & privacy
Work projects (Charter/Spectrum, GAF) are described as case studies only. No company data, figures or code are published.
Side-project data is trimmed to what each chart needs: no teammate names, account handles or third-party player names.
