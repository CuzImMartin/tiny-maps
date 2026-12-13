// The ASFINAG list for the API relay (docs/api-relay.md). Run on the operator's side only.
//   node scripts/fetch_webcams.mjs <ASFINAG export.json or playwright-core dir> <private file outside the checkout>
import { createRequire } from "node:module";
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { launch } from "./browser.mjs";

// The same list the public map shows. No login, tokens or browser state carried over to the relay.
async function published(dir) {
  const { chromium } = createRequire(import.meta.url)(resolve(dir));
  const browser = await launch(chromium);
  try {
    const page = await browser.newPage({ locale: "de-AT" });
    const [list] = await Promise.all([
      page.waitForResponse((r) => r.ok() && r.url().startsWith("https://odo.asfinag.at/odo/rest/sec/resource/001/json/webcams")),
      page.goto("https://www.asfinag.at/verkehr-sicherheit/webcams/", { waitUntil: "domcontentloaded" }),
    ]);
    return await list.json();
  } finally { await browser.close(); }
}

const [input, out] = process.argv.slice(2);
if (!input || !out) throw new Error("Give the list or playwright-core directory and a new private file name");
const dir = relative(realpathSync(resolve(import.meta.dirname, "..")), realpathSync(dirname(out)));
if (!isAbsolute(dir) && dir !== ".." && !dir.startsWith(".." + sep)) throw new Error("Keep the file outside the checkout");
const rows = input.endsWith(".json") ? JSON.parse(readFileSync(input, "utf8")) : await published(input);
const cameras = [];
const partners = { LANDOOE: "Land Oberösterreich", LANDTIROL: "Land Tirol", BRENNERO: "Autostrada del Brennero" };
for (const row of rows) {
  const { wcs_id: key, position_txt: place, partner_txt: partner, url_campic: url } = row;
  if (!key || !place || !URL.canParse(url)) continue;
  const u = new URL(url);
  if (!["https://webcams2.asfinag.at", "https://webcamsservice.asfinag.at"].includes(u.origin)) continue;
  if (u.searchParams.has("wcsid") && u.searchParams.get("wcsid") !== decodeURIComponent(key)) continue;
  // The Upper Austria feed gives latitude first, even in the field marked longitude.
  let { wgs84_lon: lon, wgs84_lat: lat } = row;
  if (partner === "LANDOOE" && lon > 47 && lon < 49 && lat > 12 && lat < 16) [lon, lat] = [lat, lon];
  // "A23, bei Altmannsdorferstrasse, Blickrichtung Wien - Km 0,05"
  const m = /^([^,]+),\s*(?:bei\s+)?(.+?)\s*,?\s*Blickrichtung\b(.*)/i.exec(place.replace(/\s+/g, " "));
  if (!m) continue;
  const road = m[1].replace(/^([AS])0+(\d+)$/, "$1$2"), name = m[2].replace(/\s+Rchtg\..*$/, "").trim();
  const direction = m[3].replace(/,?\s*-\s*Km\s+.*/i, "").trim().replace(/,$/, "");
  // Some partner feeds use the kilometre field for a sequence number.
  const km = /-\s*Km\s+/i.test(place) ? row.km : undefined;
  const id = Buffer.from(key).toString("base64url");
  cameras.push({ id, lon, lat, road, name, direction, km, partner: partners[partner] || partner || undefined, url });
}
if (!cameras.length || new Set(cameras.map((c) => c.id)).size !== cameras.length) throw new Error("Empty or ambiguous camera list");
writeFileSync(out, JSON.stringify(cameras), { flag: "wx", mode: 0o600 });
console.log(cameras.length, "ASFINAG cameras at", new Set(cameras.map((c) => c.lon + "," + c.lat)).size, "sites");
