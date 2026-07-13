
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const resultsPath = path.join(root, "public", "results.json");
const outputPath = path.join(root, "public", "district4.geojson");

const serviceUrl =
  "https://gis-public.sandiegocounty.gov/arcgis/rest/services/Map4Tool_June2_2026_MIL1/MapServer/3/query";

function cleanPrecinct(value) {
  return String(Math.trunc(Number(value)));
}

async function main() {
  const results = JSON.parse(await readFile(resultsPath, "utf8"));
  const ids = Object.keys(results).map(Number);

  const params = new URLSearchParams({
    where: `CONSNUM IN (${ids.join(",")})`,
    outFields: "CONSNUM,CONSNAME,RV_TOTALS,SEQ",
    returnGeometry: "true",
    outSR: "4326",
    f: "geojson",
  });

  console.log("Downloading official June 2, 2026 election precincts…");

  const response = await fetch(`${serviceUrl}?${params.toString()}`, {
    headers: { Accept: "application/geo+json,application/json" },
  });

  if (!response.ok) {
    throw new Error(`County GIS returned HTTP ${response.status}.`);
  }

  const geojson = await response.json();

  if (!Array.isArray(geojson.features) || geojson.features.length === 0) {
    throw new Error("The County service returned no precinct polygons.");
  }

  let matched = 0;

  geojson.features = geojson.features.map((feature) => {
    const precinct = cleanPrecinct(feature.properties.CONSNUM);
    const result = results[precinct] || null;

    if (result) matched += 1;

    return {
      ...feature,
      properties: {
        precinct,
        county_name: feature.properties.CONSNAME || null,
        county_registered_voters: feature.properties.RV_TOTALS ?? null,
        sequence: feature.properties.SEQ ?? null,
        ...(result || {}),
      },
    };
  });

  await writeFile(outputPath, JSON.stringify(geojson));

  console.log(`Created public/district4.geojson`);
  console.log(`Polygons returned: ${geojson.features.length}`);
  console.log(`Results matched: ${matched}`);
}

main().catch((error) => {
  console.error("");
  console.error("Could not create the self-contained map file.");
  console.error(error.message);
  console.error("");
  console.error("Confirm that your Mac is connected to the internet and try again.");
  process.exit(1);
});
