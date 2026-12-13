// ASFINAG cameras. The list and the service are made up here, no network and no partner file.
//   deno run --no-prompt scripts/test_webcams.mjs
import { createApiRelay, memoryCache, upstreamFetch } from "../relay/api.mjs";
import worker from "../worker.js";

let fails = 0, ip = 0, now = Date.now();
Date.now = () => now;
const ok = (cond, what) => { console.log((cond ? "ok   " : "FAIL ") + what); if (!cond) fails++; };
const asked = [], origin = "https://maps.nenaj.at";
const camera = { id: "a1-west", lon: 14.3, lat: 48.2, road: "A1", name: "Linz", direction: "Salzburg", km: 170.5 };
const url = "https://webcamsservice.asfinag.at/frame?key=private";
const jpeg = new Uint8Array([255, 216, 255, 224, 0, 2, 255, 217]);
const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII="),
  (c) => c.charCodeAt(0));
const headers = { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600", "Set-Cookie": "key=private", "X-Source": url };
const pngHeaders = { ...headers, "Content-Type": "image/png" };
const fetch = upstreamFetch({ services: {}, realFetch: async (u, init) => {
  asked.push({ url: String(u), init });
  switch (new URL(u).pathname) {
    case "/webcamviewer/CamPicServlet": return new Response(png, { headers: pngHeaders });
    case "/short-png": return new Response(png.slice(0, -1), { headers: pngHeaders });
    case "/wrong-png": return new Response(png.slice(1), { headers: pngHeaders });
    case "/jpeg-as-png": return new Response(jpeg, { headers: pngHeaders });
    case "/png-as-jpeg": return new Response(png, { headers });
    case "/wrong": return new Response(jpeg, { headers: { "Content-Type": "text/html" } });
    case "/short": return new Response(jpeg.slice(0, -1), { headers });
    case "/large": {
      const body = new Uint8Array((2 << 20) + 1);
      body.set(jpeg); body.set([255, 217], body.length - 2);
      return new Response(body, { headers });
    }
    case "/busy": return new Response(null, { status: 429 });
    default: return new Response(jpeg, { headers });
  }
} });
const make = (webcams) => createApiRelay({ webcams, fetch, cache: memoryCache(), origins: origin, quietWorker: false, log() {} });
const ask = (relay, path) => relay.handle(new Request("http://127.0.0.1/api/" + path,
  { headers: { Origin: origin, "User-Agent": "visitor", Cookie: "client=visitor", "CF-Connecting-IP": "198.51.100.1" } }),
  { remoteAddr: { hostname: `198.51.100.${++ip}` } });
const empty = make([]);
ok((await (await ask(empty, "webcams")).json()).length === 0, "without a list there are no cameras");
empty.close();

const rejected = ["wrong", "short", "large", "short-png", "wrong-png"];
const relay = make([
  { ...camera, url, note: "private" },
  { ...camera, id: "east", direction: "Wien", url: "https://webcams2.asfinag.at/webcamviewer/CamPicServlet?key=private" },
  { ...camera, id: "bad-place", lat: 35.68, lon: 139.69, url },
  { ...camera, id: "partner", lat: 45.75, lon: 15.89, partner: "HAK", url },
  ...[...rejected, "jpeg-as-png", "png-as-jpeg", "busy"].map((id) => ({ ...camera, id, url: new URL("/" + id, url).href })),
  ...["http://a.asfinag.at", "https://a.asfinag.at.example.org", "https://user:pass@a.asfinag.at", "https://a.asfinag.at:8080"]
    .map((url, i) => ({ ...camera, id: "bad" + i, url })),
  { ...camera, id: "twice", url }, { ...camera, id: "twice", url: url + "2" },
]);
const list = await (await ask(relay, "webcams")).json();
ok(Array.isArray(list) && list.length === rejected.length + 6 && list.every((c) => !c.id.startsWith("bad") && c.id !== "twice"),
  "only positions in the service area, approved hosts and unambiguous ids");
ok(list.some((c) => c.id === "partner" && c.partner === "HAK"), "a partner's camera and credit across the border");
const one = list.find?.((c) => c.id === camera.id);
ok(Object.keys(camera).every((k) => one?.[k] === camera[k]) && list.every((c) => Object.keys(c).every((k) => k === "partner" || Object.hasOwn(camera, k))),
  "the map sees the position and direction, never the partner link");
const frame = (id) => ask(relay, "webcam?id=" + encodeURIComponent(id));
ok((await ask(relay, "webcam")).status === 400 && (await frame(url)).status === 400 && (await frame("bad0")).status === 404 && !asked.length,
  "an id is needed and the caller cannot choose an upstream address");

const frames = await Promise.all([frame(camera.id), frame(camera.id)]);
now += 19000;
frames.push(await frame(camera.id));
ok(asked.length === 1 && asked[0].url === url && asked[0].init.redirect === "error" && asked[0].init.signal instanceof AbortSignal,
  "three visitors share one timed request to the listed address, no redirects");
const sent = new Headers(asked[0].init.headers);
ok([...sent.keys()].every((k) => k === "accept" || k === "user-agent") && sent.get("user-agent") !== "visitor",
  "no visitor headers, address or cookies sent to ASFINAG");
async function sameFrame(r, type, bytes) {
  const body = new Uint8Array(await r.arrayBuffer());
  return r.status === 200 && body.length === bytes.length && body.every((b, i) => b === bytes[i]) &&
    r.headers.get("Content-Type") === type && r.headers.get("Cache-Control") === "no-store" &&
    !r.headers.has("Set-Cookie") && !r.headers.has("X-Source");
}
const valid = await Promise.all(frames.map((r) => sameFrame(r, "image/jpeg", jpeg)));
ok(valid.every(Boolean), "the same frame with the relay's own headers");
now += 2000;
ok((await frame(camera.id)).status === 200 && asked.length === 2, "a new picture after twenty seconds");
ok(await sameFrame(await frame("east"), "image/png", png) && await sameFrame(await frame("east"), "image/png", png) && asked.length === 3,
  "the other direction keeps its own picture and type, also from the cache");
for (const id of rejected) ok((await frame(id)).status === 502, "no picture for " + id);
ok(await sameFrame(await frame("jpeg-as-png"), "image/jpeg", jpeg), "CamPicServlet's JPEG with a PNG header");
ok(await sameFrame(await frame("png-as-jpeg"), "image/png", png), "a PNG with a JPEG header");
ok((await frame("busy")).status === 429, "a busy camera stays busy");
relay.close();

const before = asked.length;
for (const mode of ["app", "own", "edge"]) {
  for (const path of ["webcams", "webcam?id=a1-west", ...(mode === "edge" ? [] : ["verkehr"])]) {
    const req = new Request(origin + "/api/" + path, { headers: { "Sec-Fetch-Site": "same-origin" } });
    const r = await worker.fetch(req, { API_GATE: mode }, { waitUntil() {} });
    ok(r.status === 503 && asked.length === before, mode + ": no direct request for " + path);
  }
}
Deno.exit(fails ? 1 : 0);
