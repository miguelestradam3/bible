# Bible Explorer

A responsive Bible API client built with **HTML, CSS, and vanilla JavaScript**. It is designed to make reading and sharing the Bible easy on any device (phones, tablets, and desktop PCs) and runs as a static website on GitHub Pages.

## Features

- **Quick Lookup & Topic Chips**: Search any Bible reference (single verse, verse ranges, or full chapters) or tap a quick-start topic (*Love*, *Comfort*, *Peace*, *Strength*, *Wisdom*, *Hope*).
- **Effortless Library Browsing**: Choose a translation, testament, book, and chapter (auto-loads on selection), with **Previous / Next chapter** navigation.
- **Share Scripture Anywhere**: Share full passages, individual verses, random verses, or saved favorites via the Web Share API or a formatted quote + shareable link (`?ref=...&translation=...`) copied to your clipboard.
- **Comfortable Reading**: Adjust verse text size (`A-` / `A+`), filter loaded verses by keyword, sort ascending/descending, and filter by dynamic verse ranges.
- **Random Verse Discovery**: Discover a random verse from the whole Bible, Old Testament, New Testament, or a specific book, and immediately save, copy, or share it.
- **Favorites**: Save, read in context, share, and manage favorite verses in browser `localStorage`.
- **Saved Preferences**: Remembers your preferred translation and text size locally.
- **Responsive & Accessible**: Clean layout for mobile phones, tablets, and desktop screens, with keyboard-friendly controls and Open Graph sharing metadata.
- **Rate-Limit Aware**: Caches API responses in memory and displays a friendly cooldown notice if the API rate limit is reached.

## Project structure

```text
bible-api-explorer/
├── index.html
├── README.md
├── css/
│   └── styles.css
└── js/
    └── app.js
```

## Run locally

No build tools, package manager, or backend are required. Open `index.html` in a browser, or serve the folder with any static local server:

```bash
npx serve .
# or
python -m http.server 8080
```

## Deploy to GitHub Pages

1. Create a GitHub repository (for example, `bible-api-explorer`).
2. Upload `index.html`, `css/`, `js/`, and `README.md` to the repository root.
3. Open **Settings → Pages** in the repository.
4. Under **Build and deployment**, choose **Deploy from a branch**.
5. Select the `main` branch and `/ (root)` folder, then save.
6. Wait for GitHub Pages to publish the site.

## API

This project uses [bible-api.com](https://bible-api.com/). It requires no API key and supports browser requests through CORS. The service documents a rate limit of 15 requests per 30 seconds per IP address. The app caches successful responses in memory, so avoid repeatedly refreshing or automating requests.

## Notes

- Favorites, preferred translation, and text size are stored locally in the current browser using `localStorage`; they are not synchronized between devices.
- Keyword filtering is performed locally on the verses already loaded.
- Translation availability depends on the API's current catalog and the availability of that translation for a given book.
