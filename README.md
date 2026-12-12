# Info360 Pro — Website Starter (Step 3)

A responsive, static website starter for GitHub Pages.

## Run locally
Open `index.html` in a browser. For best results, use a local static server because the browser may block `fetch()` from a `file://` URL. You can use VS Code Live Server.

## Deploy to GitHub Pages
1. Create a GitHub repository (for example `info360-pro`).
2. Upload the contents of this folder to the repository root (not the outer ZIP folder).
3. In GitHub, open **Settings → Pages**.
4. Select **Deploy from a branch**, choose `main` and `/ (root)`, then Save.
5. Wait for GitHub Pages to publish the site.

## Database updates
Replace `data/database.json` with the updated prepared database, keeping the same structure, then commit and push to GitHub. The public site is static; edits in one browser do not automatically sync to other users.

## Public-data warning
This deployable package includes only the public-candidate sheets. It intentionally excludes `Number` and `🔗Link` because they contain employee contact information and internal portal/network details. Review those records and obtain approval before any public release.

## Current limitation
This is the first working UI/database integration. Some source sheets have merged cells or nonstandard headers, so their values are preserved and displayed in a general searchable table. The next refinement should add tailored filters and polished field mapping for each section.
