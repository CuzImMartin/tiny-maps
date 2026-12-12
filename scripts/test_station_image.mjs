// A station's picture, without the network. Even on the same square a U-Bahn station and a railway station
// can have the same name. The card must never borrow the other one's picture.
//   node scripts/test_station_image.mjs
import assert from "node:assert/strict";
import { stationImage } from "../site/gtfs-global.mjs";

const station = { wikidataId: "Q697300", name: "Wien Hauptbahnhof", distanceMeters: 12 };
const image = {
  title: "Wien Hauptbahnhof", url: "https://upload.wikimedia.org/wikipedia/commons/c/c8/Wien.jpg",
  thumbnailUrl: "https://commons.wikimedia.org/wiki/Special:FilePath/Wien.jpg?width=400",
};
const copyright = {
  attribution: "Eweht · CC BY-SA 4.0 · Wikimedia Commons", photographerName: "Eweht",
  licenseName: "CC BY-SA 4.0", licenseUrl: "https://creativecommons.org/licenses/by-sa/4.0",
  source: "wikimedia-commons", sourcePageUrl: "https://commons.wikimedia.org/wiki/File:Wien.jpg",
};
const data = { station, image, copyright }, asked = [];
let status = 200, body = { success: true, data };
let now = Date.now();
Date.now = () => now;
globalThis.fetch = async (url, opts) => {
  assert.equal(opts.credentials, "omit");
  assert.equal(opts.referrerPolicy, "no-referrer");
  asked.push(new URL(url));
  return Response.json(body, { status });
};

const hbf = (lat = 48.185) => stationImage(lat, 16.37778, "Wien Hbf", "fernbahnhof");
assert.equal(await stationImage(48.185, 16.37778, "  ", "bahnhof"), null);
assert.equal(await stationImage(48.185, 16.37778, "Wien Hbf", "bus"), null);
assert.equal(asked.length, 0);
const [a, b] = await Promise.all([hbf(), hbf()]);
assert.deepEqual(a, b);
assert.deepEqual(await hbf(), a);
assert.equal(asked.length, 1, "two taps and a return share one request");
const { origin, pathname, searchParams: q } = asked[0];
assert.equal(origin, "https://api.nenaj.at");
assert.equal(pathname, "/api/gtfs");
assert.equal(q.get("e"), "station-image");
assert.equal(q.get("q"), "Wien Hbf");
assert.equal(+q.get("lat"), 48.185);
assert.equal(+q.get("lng"), 16.37778);
assert.ok(+q.get("radius") > 0 && +q.get("radius") <= 500);
for (const k of ["thumbnailUrl", "url", "title"]) assert.equal(a[k], image[k]);
for (const k of ["attribution", "licenseName", "licenseUrl", "sourcePageUrl"]) assert.equal(a[k], copyright[k]);

// Each answer at a different point. A cached match must not carry over to another station of the same name.
let lat = 48.185;
for (const change of [
  { station: { ...station, name: "Wien Meidling" } },
  { station: { ...station, distanceMeters: 501 } },
  { station: { ...station, distanceMeters: null } },
  { image: { url: "https://upload.wikimedia.org.example.org/Wien.jpg" } },
  { copyright: { ...copyright, photographerName: "" } },
  { copyright: { ...copyright, attribution: "" } },
  { copyright: { ...copyright, sourcePageUrl: "javascript:alert(1)" } },
  { copyright: { ...copyright, sourcePageUrl: "https://evil.example/File:Wien.jpg" } },
  { copyright: { ...copyright, licenseUrl: "javascript:alert(1)" } },
  { copyright: { ...copyright, licenseUrl: "https://evil.example/license" } },
]) {
  body = { success: true, data: { ...data, ...change } };
  assert.equal(await hbf(lat += 0.001), null, JSON.stringify(change));
}
body = { success: true, data: { ...data, station: { ...station, name: "Wien Floridsdorf railway station", localName: "Floridsdorf" } } };
assert.equal(await stationImage(48.257, 16.4, "Floridsdorf", "ubahn"), null);

body = { success: true, data: { ...data, image: { ...image, thumbnailUrl: null } } };
const original = await hbf(lat += 0.001);
assert.equal(original.thumbnailUrl || original.url, image.url);

for (status of [404, 409]) {
  body = { success: false, candidates: status === 409 ? [station, { ...station, wikidataId: "Q123" }] : [] };
  const before = asked.length;
  assert.equal(await hbf(lat += 0.001), null);
  assert.equal(await hbf(lat), null);
  assert.equal(asked.length, before + 1, `a ${status} is remembered, no guess or retry`);
}
// A miss expires before the picture. A network failure must not turn into a lasting miss.
now += 11 * 60000;
assert.deepEqual(await hbf(), a);
status = 503;
assert.equal(await hbf(lat), null);
status = 200; body = { success: true, data };
assert.deepEqual(await hbf(lat), a);
now += 60 * 60000;
status = 404;
assert.equal(await hbf(), null);
console.log("ok station pictures, credits and cache");
