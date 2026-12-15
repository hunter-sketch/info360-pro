# Info360 Pro – V2 Updated | TEAM X-RAY

A responsive static GitHub Pages website based on the supplied V2 website bundle.

## Deploy
1. Extract this ZIP.
2. Open the `Info360-Pro-Website` folder.
3. Upload **the contents inside that folder** (`index.html`, `assets/`, `data/`) to the root of your existing GitHub repository.
4. Replace the same-name files/folders when GitHub asks.
5. Commit the changes. Keep GitHub Pages set to the `main` branch and `/ (root)` if that is your current setup.

## Main features
- V2 dashboard and navigation style retained.
- Model Finder searches SKU, Marketing Code, Search Keyword, Material, Material Description, brand and product.
- Partial search and brand/product filters.
- Exact normalized Marketing Code matching from `Model Name.xlsx`; duplicate source matches are retained rather than guessed.
- Separate Warranty, Service Center, Shop Address, Service Charge, Sirius Problems and Shop Code sections.
- Separate DQM Message workspace, with independent search, section filter and copy buttons for Bangla/English messages.
- Mobile-responsive layout.

## Data handling
- Main database source: `Singer Information.xlsx`.
- Model Name / Material enrichment source: `Model Name.xlsx`.
- DQM data source: `DQM Message.xlsx`, saved separately as `data/dqm.json`.
- `Number` (staff contact directory) and `🔗Link` (internal portal/domain links) are excluded from the public website data bundle.
- The site is static and public: anyone with the GitHub Pages URL can access all bundled JSON files. Review DQM content and service contacts before publishing.
- Warranty expiry is calculated only when the model record contains a recognizable explicit duration and the user enters a purchase date. No expiry is invented where duration is missing.

Copyright © 2026 Info360 Pro. Designed & Developed by TEAM X-RAY. All rights reserved.
