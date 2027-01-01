/* Watchlist + all-time favorites from the "Matt - Movies & TV Shows" Google Sheet (Watchlist and Favorites tabs).
   The queue is written by scripts/refresh-data.mjs; favorites are edited here by hand. Watch history lives in data/watch.js.
   Fields: t title · m media · y release year · g genre · i interest (0-2 stars, where set) · tier favorite tier */
window.DATA = window.DATA || {};
DATA.watchlist = {
  updated: "2027-01-01",
  queue: [
    { t: "Full Metal Jacket", m: "Movie", y: 1987, g: "Drama" },
    { t: "Apocalypse Now", m: "Movie", y: 1979, g: "Drama" },
    { t: "Lawrence of Arabia", m: "Movie", y: 1962, g: "Drama" },
    { t: "All the President's Men", m: "Movie", y: 1976, g: "Drama" },
    { t: "Deadwood", m: "TV", y: 2004, g: "Western" },
    { t: "Boogie Nights", m: "Movie", y: 1997, g: "Drama" },
    { t: "A Clockwork Orange", m: "Movie", y: 1971, g: "Sci-fi" },
    { t: "Requiem for a Dream", m: "Movie", y: 2000, g: "Drama" },
    { t: "The Good, the Bad and the Ugly", m: "Movie", y: 1966, g: "Western" },
    { t: "Unforgiven", m: "Movie", y: 1992, g: "Western" },
    { t: "Dr. Strangelove", m: "Movie", y: 1964, g: "Comedy" },
    { t: "The Usual Suspects", m: "Movie", y: 1995, g: "Mystery" },
    { t: "Metropolis", m: "Movie", y: 1927, g: "Sci-fi" },
    { t: "Friday Night Lights", m: "TV", y: 2006, g: "Drama" },
    { t: "Mad Men", m: "TV", y: 2007, g: "Drama" },
    { t: "The Wire", m: "TV", y: 2002, g: "Crime" }
  ],
  favorites: [
    { t: "Interstellar", m: "Movie", y: 2014, tier: 3 },
    { t: "Good Will Hunting", m: "Movie", y: 1997, tier: 3 },
    { t: "Apollo 13", m: "Movie", y: 1995, tier: 3 },
    { t: "Jaws", m: "Movie", y: 1975, tier: 3 },
    { t: "Shrek 2", m: "Movie", y: 2004, tier: 2 },
    { t: "Schindler's List", m: "Movie", y: 1993, tier: 2 },
    { t: "The Prestige", m: "Movie", y: 2006, tier: 1 },
    { t: "Severance", m: "TV", y: 2022, tier: 3 },
    { t: "Avatar: The Last Airbender", m: "TV", y: 2005, tier: 3 },
    { t: "True Detective", m: "TV", y: 2014, tier: 3 },
    { t: "The Legend of Korra", m: "TV", y: 2012, tier: 3 },
    { t: "Leah Remini: Scientology and the Aftermath", m: "TV", y: 2016, tier: 3 },
    { t: "Arcane", m: "TV", y: 2021, tier: 2 },
    { t: "Stranger Things", m: "TV", y: 2016, tier: 2 },
    { t: "Westworld", m: "TV", y: 2016, tier: 2 },
    { t: "For All Mankind", m: "TV", y: 2019, tier: 2 },
    { t: "The Office", m: "TV", y: 2005, tier: 2 },
    { t: "Game of Thrones", m: "TV", y: 2011, tier: 2 },
    { t: "Invincible", m: "TV", y: 2021, tier: 1 }
  ]
};
