# Academic Website

Personal academic website for Darwin Del Castillo, live at https://ddelcastillof.github.io/delcastillo/. It is a bilingual static site: English at `/`, Spanish at `/es/`. A small TypeScript build assembles plain HTML pages and renders the publication lists from a Paperpile `.bib` export.

## Tech Stack

- **Build**: `scripts/build.ts`, which Node (24.2 or later) runs directly through its built-in TypeScript type stripping. No framework or bundler.
- **Pages**: plain HTML in `src/pages/` (English) and `src/pages/es/` (Spanish). The head, nav and footer are shared partials in `src/partials/`.
- **Publications**: `src/references.bib` is synced by Paperpile. `scripts/bib.ts` reads it, bolds the author's name, features first- and second-author papers on the homepage, and formats Harvard citations.
- **Bilingual routing**: URL-based (`/` for EN, `/es/` for ES), with canonical and `hreflang` tags generated for every page.
- **Styling**: `src/styles.css`. Light and dark themes follow the operating system, and a toggle overrides it.
- **Interactivity**: `src/site.ts` adds the theme toggle, citation copying, a publication type filter, and a language switch that keeps your place. Every page works without it.
- **Deployment**: GitHub Actions builds `_site/` on each push to `main` and publishes it to GitHub Pages. Built HTML is not committed.

## Development

```bash
npm install     # TypeScript compiler and Node type definitions (development only)
npm test        # unit tests (node --test) and type check (tsc)
npm run build   # writes the site to _site/
npm run serve   # builds, then serves http://localhost:8765/ (EN) and /es/ (ES)
```

## License

[![CC BY-NC 4.0][cc-by-nc-shield]][cc-by-nc]

This work is licensed under a
[Creative Commons Attribution-NonCommercial 4.0 International License][cc-by-nc].

[![CC BY-NC 4.0][cc-by-nc-image]][cc-by-nc]

[cc-by-nc]: https://creativecommons.org/licenses/by-nc/4.0/
[cc-by-nc-image]: https://licensebuttons.net/l/by-nc/4.0/88x31.png
[cc-by-nc-shield]: https://img.shields.io/badge/License-CC%20BY--NC%204.0-lightgrey.svg
