# Pods of Power — District 4 Election Explorer

This is the self-contained version of the map.

The public website does not contact the County GIS server, does not use a Vercel API route, and does not rely on cross-origin requests from visitors' phones.

## First-time setup

Open this project folder in VS Code. In the terminal run:

```bash
npm install
npm run prepare-map
npm run dev
```

`npm run prepare-map` contacts the official San Diego County GIS service one time on your Mac and creates:

```text
public/district4.geojson
```

That one file includes:

- precinct boundaries
- candidate vote totals
- percentages
- winner
- turnout
- margin

After it says `Created public/district4.geojson`, start the website:

```bash
npm run dev
```

## Publish the fix

Make sure `public/district4.geojson` exists, then run:

```bash
git add .
git commit -m "Make election map fully self-contained"
git push
```

Vercel will deploy the GeoJSON with the website. Every phone will then load the precincts directly from podsofpower.org.

## Important

Do not add `district4.geojson` to `.gitignore`. It must be committed to GitHub so Vercel receives it.
