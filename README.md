# Singer Info — Product & Warranty Information Portal

A responsive, static website designed for GitHub Pages and ordinary shared hosting (including Namecheap). No backend or database server is required.

## Upload to GitHub Pages
1. Extract this ZIP.
2. Open the `singer-info-main` folder.
3. Upload the **contents inside** that folder (`index.html`, `assets/`, and `data/`) to the root of your GitHub repository.
4. Replace the previous website files when prompted.
5. Commit the changes. Keep GitHub Pages configured to publish from your selected branch and repository root.

## Hosting later
The site uses relative file paths and static JSON data. Upload the same folder contents to the public web root (often `public_html`) on Namecheap or another standard web host. Keep the `assets` and `data` folders beside `index.html`.

## Features
- Singer Info branding, clean responsive dashboard, gentle welcome animation and reduced-motion support.
- Separate Model Finder and Warranty Finder.
- Model details include a purchase-date warranty check.
- Warranty durations are parsed separately from source text, so multiple coverages (for example compressor and spare parts) get separate expiry dates and statuses.
- No warranty period or expiry is invented when the source data does not provide a recognizable duration.
- DQM messages are in a separate workspace with partial-word search, Bangla/English display and copy buttons.
- Search and result state are cleared when switching workspaces.
- Contact links: rahmanmahfuzur636@gmail.com and WhatsApp +8801793261586.

## Data sources and handling
- `data/database.json` is generated from the uploaded `Singer Information.xlsx` and `Model Name.xlsx`.
- Model Name matches are exact on Material/SKU or normalized Marketing Code; no fuzzy name guesses are made.
- `data/dqm.json` preserves all non-empty rows from all four sheets in the uploaded `DQM Message.xlsx`: Message Template, Raw Deta, Wrap-up and AC.
- The `Number` sheet (staff contact directory) and `🔗Link` sheet (internal portal links) are not included in the public website data.
- This is a public static website. Anyone who can access the website can also access its JSON data files. Review the source workbook and messages before publishing.

## Copyright
© 2026 Singer Info. All rights reserved.
