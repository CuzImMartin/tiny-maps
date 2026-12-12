// Worldwide GTFS & GBFS live client and station pictures, routed exclusively through our own API relay
// (api.nenaj.at primary, Cloudflare Worker /api/gtfs fallback -> prod.cuzimmartin.dev) so visitor IPs never
// leave our servers and concurrent visitors share server-side caches.

export const GTFS_API_ROOT = "https://api.nenaj.at/api/gtfs";
export const GTFS_BASE = GTFS_API_ROOT;
export const GTFS_CREDIT = "@martiinhier (cuzimmartin.dev)";

const API_ONLINE = "https://api.nenaj.at";
let relayDownUntil = 0;

function relayBase() {
  if (typeof document !== "undefined" && document.documentElement?.dataset?.api != null) {
    return document.documentElement.dataset.api;
  }
  if (typeof location === "undefined" || /(^|\.)nenaj\.at$/.test(location.hostname)) {
    return API_ONLINE;
  }
  return "";
}

function relayPath(endpoint, params) {
  const q = new URLSearchParams({ e: endpoint });
  if (params) for (const [k, v] of Object.entries(params)) if (v != null && v !== "") q.set(k, String(v));
  return "/api/gtfs?" + q;
}

async function relayFetch(path, { signal = null, timeout = 12000, keepNotFound = false } = {}) {
  const base = relayBase();
  const isApp = typeof document !== "undefined" && document.documentElement?.dataset?.api != null;
  const canFallback = !!base && !isApp && typeof location !== "undefined";
  const runOne = async (url) => {
    const ac = new AbortController();
    const onAbort = () => ac.abort();
    if (signal) {
      if (signal.aborted) return null;
      signal.addEventListener("abort", onAbort, { once: true });
    }
    const timer = setTimeout(() => ac.abort(), timeout);
    try {
      return await fetch(url, { signal: ac.signal, mode: "cors", credentials: "omit", referrerPolicy: "no-referrer" });
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onAbort);
    }
  };
  if (base && (!canFallback || Date.now() >= relayDownUntil)) {
    const r = await runOne(base + path);
    if (r) {
      if (r.ok) return r;
      const isJson = /json/i.test(r.headers.get("content-type") || "");
      if (keepNotFound && (r.status === 404 || r.status === 409) && isJson) return r;
      if (r.status < 500 && r.status !== 403 && r.status !== 404) return r;
    }
    if (!canFallback || signal?.aborted) return r;
    relayDownUntil = Date.now() + 180000;
  }
  return canFallback || !base ? runOne(path) : null;
}

const cache = new Map(); // key -> { exp, val }
const inflight = new Map(); // key -> Promise
const MAX_CACHE = 160;
const MAX_BYTES = 2 * 1024 * 1024; // 2 MB defensive cap on any single external JSON response

function clampStr(v, max = 120) {
  if (v == null) return "";
  return String(v).replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);
}

function validCoord(lon, lat) {
  return Number.isFinite(lon) && Number.isFinite(lat) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
}

function safeHttpUrl(v) {
  if (typeof v !== "string" || !v || v.length > 500) return "";
  try {
    const u = new URL(v.trim());
    if ((u.protocol !== "https:" && u.protocol !== "http:") || u.username || u.password) return "";
    return u.href;
  } catch {
    return "";
  }
}

async function readJsonCapped(res) {
  const len = Number(res.headers.get("content-length"));
  if (Number.isFinite(len) && len > MAX_BYTES) return null;
  if (!res.body?.getReader) {
    const txt = await res.text();
    if (txt.length > MAX_BYTES) return null;
    return JSON.parse(txt);
  }
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BYTES) { try { await reader.cancel(); } catch {} return null; }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { out.set(c, off); off += c.byteLength; }
  return JSON.parse(new TextDecoder().decode(out));
}

function cacheSet(key, val, ttl) {
  if (cache.size >= MAX_CACHE) {
    const first = cache.keys().next().value;
    if (first !== undefined) cache.delete(first);
  }
  cache.set(key, { exp: Date.now() + ttl, val });
}

// A caller with its own abort signal must not cancel another caller's request.
async function cached(path, run, signal) {
  const hit = cache.get(path);
  if (hit && hit.exp > Date.now()) return hit.val;
  if (!signal && inflight.has(path)) return inflight.get(path);
  const p = run().finally(() => { if (inflight.get(path) === p) inflight.delete(path); });
  if (!signal) inflight.set(path, p);
  return p;
}

async function fetchJson(endpoint, params, { ttl = 30000, signal = null, timeout = 12000 } = {}) {
  const path = relayPath(endpoint, params);
  const run = async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      if (signal?.aborted) return null;
      const res = await relayFetch(path, { signal, timeout });
      if (res?.ok) {
        const data = await readJsonCapped(res);
        if (data == null) return null;
        if (ttl > 0) cacheSet(path, data, ttl);
        return data;
      }
      if (attempt < 1 && res && (res.status === 502 || res.status === 503)) {
        await new Promise((r) => setTimeout(r, 180));
        continue;
      }
      return null;
    }
    return null;
  };

  return cached(path, run, signal);
}

const MODE_KIND = {
  SUBWAY: "U-Bahn",
  METRO: "U-Bahn",
  SUBURBAN: "S-Bahn",
  TRAM: "Straßenbahn",
  STREETCAR: "Straßenbahn",
  BUS: "Bus",
  TROLLEYBUS: "Bus",
  COACH: "Bus",
  RAIL: "Zug",
  REGIONAL_RAIL: "Zug",
  REGIONAL_FAST_RAIL: "Zug",
  LONG_DISTANCE: "Zug",
  HIGHSPEED_RAIL: "Zug",
  NIGHT_RAIL: "Zug",
  FERRY: "Fähre",
  AERIAL_LIFT: "Seilbahn",
  FUNICULAR: "Seilbahn",
};

const MODE_COLOUR = {
  SUBWAY: "#0055A4",
  METRO: "#0055A4",
  SUBURBAN: "#00975F",
  TRAM: "#D7141A",
  STREETCAR: "#D7141A",
  BUS: "#1E5AA8",
  RAIL: "#B8293D",
  REGIONAL_RAIL: "#B8293D",
  LONG_DISTANCE: "#B8293D",
  HIGHSPEED_RAIL: "#B8293D",
  NIGHT_RAIL: "#2C3E6E",
  FERRY: "#0E87B8",
  AERIAL_LIFT: "#8C5A2B",
};

export function modeKind(mode, category) {
  const m = String(mode || "").toUpperCase();
  if (MODE_KIND[m]) return MODE_KIND[m];
  const c = String(category || "");
  if (/u-?bahn|metro|subway/i.test(c)) return "U-Bahn";
  if (/s-?bahn|suburban|rer/i.test(c)) return "S-Bahn";
  if (/tram|straßen|strassen/i.test(c)) return "Straßenbahn";
  if (/bus/i.test(c)) return "Bus";
  if (/rail|zug|train|ic|ec|rj|tgv|ice/i.test(c)) return "Zug";
  return c || "Andere";
}

export function modeColour(mode, color) {
  if (typeof color === "string" && /^#?[0-9a-f]{6}$/i.test(color.trim())) {
    const h = color.trim();
    return h.startsWith("#") ? h : "#" + h;
  }
  return MODE_COLOUR[String(mode || "").toUpperCase()] || "#4A5A75";
}

const normName = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/* ---------- a station's picture, only for its open card ---------- */
// Keep the whole name, in any script. Two stations can be on the very same square (Wien Floridsdorf and the
// U-Bahn Floridsdorf): neither a nearby point alone nor a name found in the other one's aliases is enough.
function stationName(s) {
  return typeof s === "string" ? s.normalize("NFKC").toLowerCase().replace(/\bhbf\b/g, "hauptbahnhof")
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim().replace(/^(?:bahnhof|station) /, "")
    .replace(/ (?:bahnhof|(?:railway |railroad |train |metro |subway )?station)$/, "") : "";
}

function stationPicture(data, name, metro, radius) {
  const { station: s, image, copyright: c } = data || {};
  if (!s?.name || !/^Q[1-9]\d*$/.test(s.wikidataId) || !Number.isFinite(s.distanceMeters) || s.distanceMeters < 0 || s.distanceMeters > radius) return null;
  const key = stationName(name), labels = [s.name, s.localName];
  if (!key || !labels.some((l) => stationName(l) === key)) return null;
  const other = metro ? /\b(?:railway|railroad|train) station\b/i : /\b(?:m[eé]tro|subway|u[- ]bahn|underground)\b/i;
  if (labels.some((l) => other.test(l))) return null;

  const photo = (v) => {
    const url = safeHttpUrl(v);
    return /^https:\/\/(?:(?:commons|upload|thumb)\.wikimedia\.org|api\.railway-stations\.org)\//.test(url) ? url : "";
  };
  const sourcePage = (v) => {
    const url = safeHttpUrl(v);
    return /^https:\/\/(?:commons\.wikimedia\.org|(?:www\.)?railway-stations\.org)\//.test(url) ? url : "";
  };
  const licenseLink = (v) => {
    const url = safeHttpUrl(v);
    return /^https:\/\/(?:creativecommons\.org|(?:www\.)?gnu\.org|spdx\.org|opendatacommons\.org|commons\.wikimedia\.org|(?:de|en)\.wikipedia\.org|(?:www\.)?railway-stations\.org)\//.test(url) ? url : "";
  };
  const url = photo(image?.url), thumbnailUrl = photo(image?.thumbnailUrl);
  const sourcePageUrl = sourcePage(c?.sourcePageUrl), licenseUrl = licenseLink(c?.licenseUrl);
  const attribution = c?.attribution?.trim(), licenseName = c?.licenseName?.trim();
  // Never shorten a credit to fit the head.
  if ((!url && !thumbnailUrl) || !sourcePageUrl || !attribution || attribution.length > 200 || !c.photographerName?.trim()
      || !licenseName || licenseName.length > 80 || (c.licenseUrl && !licenseUrl)) return null;
  return { url, thumbnailUrl, title: clampStr(image.title, 240) || name, attribution, sourcePageUrl, licenseName, licenseUrl };
}

export async function stationImage(lat, lon, name, kind) {
  const q = typeof name === "string" && name.trim(), metro = kind === "ubahn";
  if (!q || q.length > 256 || !validCoord(lon, lat) || !(metro || kind === "bahnhof" || kind === "fernbahnhof")) return null;
  const radius = metro ? 100 : 250;
  const path = relayPath("station-image", { q, lat: lat.toFixed(5), lng: lon.toFixed(5), radius });
  return cached(path, async () => {
    try {
      const res = await relayFetch(path, { timeout: 5000, keepNotFound: true });
      // The map has no Wikidata id to tell a 409's candidates apart. Remember a miss too, never retry by distance.
      if (!res || (!res.ok && res.status !== 404 && res.status !== 409)) return null;
      const answer = res.ok ? await readJsonCapped(res) : null;
      const picture = answer && answer.success !== false ? stationPicture(answer.data, q, metro, radius) : null;
      cacheSet(path, picture, (picture ? 60 : 10) * 60000);
      return picture;
    } catch { return null; }
  });
}

/* ---------- 1. Worldwide Station Lookup & Live Departures ---------- */
export async function findStation(lat, lon, name = "", { radius = 260, signal = null } = {}) {
  const rLat = (+lat).toFixed(4), rLon = (+lon).toFixed(4);
  const res = await fetchJson("stations", { latitude: rLat, longitude: rLon, radius }, { ttl: 10 * 60000, signal });
  const list = Array.isArray(res?.data) ? res.data : [];
  if (!list.length && name && name.length >= 3) {
    const byName = await fetchJson("stations", { query: name }, { ttl: 10 * 60000, signal });
    const qList = Array.isArray(byName?.data) ? byName.data : [];
    const near = qList.filter((s) => s.location && Math.hypot((s.location.latitude - lat) * 110540, (s.location.longitude - lon) * 111320 * Math.cos(lat * Math.PI / 180)) < 500);
    if (near.length) return near[0];
    return null;
  }
  if (!list.length) return null;
  const target = normName(name);
  // Score candidates: prefer local feed & name match over cross-border long-distance duplicates (e.g. ch-opentransport for Paris),
  // and closer distanceMeters.
  const scored = list.map((s) => {
    const nm = normName(s.name);
    const d = Number(s.metadata?.distanceMeters ?? 150);
    let score = d;
    if (target && nm) {
      if (nm === target) score -= 180;
      else if (nm.includes(target) || target.includes(nm)) score -= 110;
    }
    // Prefer multimodal hubs (more station types) and non-foreign-copy feeds
    const nTypes = Array.isArray(s.types) ? s.types.length : 1;
    score -= Math.min(3, nTypes) * 20;
    if (/opentransportdataswiss2[67]_/i.test(s.id || "") && !(lat > 45.7 && lat < 47.9 && lon > 5.8 && lon < 10.6)) score += 260;
    return { s, score };
  }).sort((a, b) => a.score - b.score);
  return scored[0]?.s || null;
}

export async function stationDepartures(stationId, { signal = null } = {}) {
  if (!stationId) return null;
  const res = await fetchJson("departures", { stationId }, { ttl: 25000, signal });
  if (!res?.success || !Array.isArray(res.data)) return null;
  const now = Date.now();
  // Group departures by (line, destination, kind) to match tiny maps' compact departure board layout
  const groups = new Map();
  for (const d of res.data.slice(0, 250)) {
    if (!d || typeof d !== "object" || d.cancelled) continue;
    const tStr = d.estimatedTime || d.scheduledTime;
    const ts = Date.parse(tStr);
    if (!Number.isFinite(ts)) continue;
    const min = Math.round((ts - now) / 60000);
    if (min < -1 || min > 120) continue;
    const line = clampStr(d.line || d.tripNumber, 16);
    const towards = clampStr(d.destination, 100);
    if (!line || !towards) continue;
    const kind = modeKind(d.vehicleType || d.mode, d.category);
    const colour = modeColour(d.vehicleType || d.mode, d.color);
    const live = !!d.estimatedTime && d.estimatedTime !== d.scheduledTime || d.delay != null;
    const late = Number.isFinite(d.delay) ? Math.min(240, Math.max(0, Math.round(d.delay))) : 0;
    const key = `${kind}|${line}|${towards}`;
    let g = groups.get(key);
    if (!g) {
      g = { line, towards, kind, colour, mins: [], tripId: clampStr(d.tripId || d.id, 200), live: false, late: 0, platform: clampStr(d.platform || d.scheduledPlatform, 20), wheelchair: !!d.vehicle?.wheelchairAccessible, operator: clampStr(d.operator, 60) };
      groups.set(key, g);
    }
    if (g.mins.length < 3 && !g.mins.includes(Math.max(0, min))) {
      g.mins.push(Math.max(0, min));
      if (g.mins.length === 1) { g.live = live; g.late = late; if (d.tripId) g.tripId = clampStr(d.tripId, 200); }
    }
  }
  const lines = [...groups.values()].map((g) => { g.mins.sort((a, b) => a - b); return g; });
  return { lines, source: GTFS_CREDIT };
}

/* ---------- 2. Worldwide Micromobility Rentals (Bikes, E-Bikes, E-Scooters, Mopeds) ---------- */
export async function rentalsNear(lat, lon, { radius = 700, signal = null } = {}) {
  // Snap coordinates to ~150 m grid so tiny pans reuse cached results politely
  const rLat = (Math.round(lat * 650) / 650).toFixed(4);
  const rLon = (Math.round(lon * 450) / 450).toFixed(4);
  const rad = Math.min(2000, Math.max(250, Math.round(radius / 100) * 100));
  const res = await fetchJson("rentals", { latitude: rLat, longitude: rLon, radius: rad }, { ttl: 45000, signal });
  if (!res?.success || !res.data) return null;
  const provMap = new Map();
  const typeMap = new Map();
  for (const p of (Array.isArray(res.data.providers) ? res.data.providers : []).slice(0, 60)) {
    if (!p || typeof p !== "object") continue;
    provMap.set(p.id, p);
    for (const vt of (Array.isArray(p.vehicleTypes) ? p.vehicleTypes : []).slice(0, 30)) if (vt && typeof vt === "object") typeMap.set(`${p.id}|${vt.id}`, vt);
  }
  const rawStations = Array.isArray(res.data.stations) ? res.data.stations.slice(0, 400) : [];
  const stations = rawStations.filter((s) => s?.location && validCoord(Number(s.location.longitude), Number(s.location.latitude))).map((s) => {
    const prov = provMap.get(s.providerId);
    const breakdown = [];
    for (const [tid, cnt] of Object.entries(s.vehicleTypesAvailable || {}).slice(0, 12)) {
      const n = Number(cnt);
      if (!Number.isFinite(n) || n <= 0) continue;
      const vt = typeMap.get(`${s.providerId}|${tid}`);
      breakdown.push({
        id: clampStr(tid, 40), count: Math.min(999, Math.round(n)),
        name: clampStr(vt?.name || (vt?.formFactor === "SCOOTER_STANDING" ? "E-Scooter" : vt?.formFactor === "MOPED" ? "Moped" : "Fahrrad"), 40),
        formFactor: clampStr(vt?.formFactor || s.formFactors?.[0] || "BICYCLE", 32),
        electric: vt?.propulsionType === "ELECTRIC" || vt?.propulsionType === "ELECTRIC_ASSIST",
      });
    }
    const docks = Object.values(s.docksAvailable || {}).slice(0, 12).reduce((a, b) => a + Math.max(0, Math.min(999, Number(b) || 0)), 0);
    return {
      id: clampStr(s.id, 120),
      kind: "station",
      name: clampStr(s.name || prov?.name || s.providerGroupId || "Station", 100),
      provider: clampStr(prov?.name || s.providerGroupId, 60),
      operator: clampStr(prov?.operator, 60),
      url: safeHttpUrl(s.rentalUris?.web) || safeHttpUrl(prov?.url),
      pos: [Number(s.location.longitude), Number(s.location.latitude)],
      count: Math.max(0, Math.min(999, Number(s.vehiclesAvailable) || 0)),
      docks,
      isRenting: s.isRenting !== false,
      isReturning: s.isReturning !== false,
      formFactor: clampStr(s.formFactors?.[0] || breakdown[0]?.formFactor || "BICYCLE", 32),
      hasElectric: breakdown.some((b) => b.electric),
      breakdown,
    };
  });
  // Only keep FREE-FLOATING vehicles (no stationId) to avoid duplicating docked station bikes!
  const rawVehs = Array.isArray(res.data.vehicles) ? res.data.vehicles.slice(0, 300) : [];
  const freeVehicles = rawVehs.filter((v) => v && !v.stationId && !v.isReserved && !v.isDisabled && v.location && validCoord(Number(v.location.longitude), Number(v.location.latitude))).map((v) => {
    const prov = provMap.get(v.providerId);
    const vt = typeMap.get(`${v.providerId}|${v.typeId}`);
    return {
      id: clampStr(v.id, 120),
      kind: "vehicle",
      name: clampStr(vt?.name || (v.formFactor === "SCOOTER_STANDING" ? "E-Scooter" : v.formFactor === "MOPED" ? "E-Moped" : "Leihrad"), 60),
      provider: clampStr(prov?.name || v.providerGroupId, 60),
      operator: clampStr(prov?.operator, 60),
      url: safeHttpUrl(v.rentalUris?.web) || safeHttpUrl(prov?.url),
      pos: [Number(v.location.longitude), Number(v.location.latitude)],
      count: 1,
      formFactor: clampStr(v.formFactor || vt?.formFactor || "BICYCLE", 32),
      electric: v.propulsionType === "ELECTRIC" || v.propulsionType === "ELECTRIC_ASSIST",
    };
  });
  return { stations, freeVehicles, source: GTFS_CREDIT };
}

/* ---------- 3. Worldwide Live Transit Vehicles in Viewport BBox ---------- */
export async function vehiclesInBbox(bbox, { limit = 90, signal = null } = {}) {
  // Snap outward to a 0.01 deg (~1 km) grid with a fixed limit so concurrent visitors share upstream Redis cache keys
  const w = (Math.floor(bbox[0] * 100) / 100).toFixed(2);
  const s = (Math.floor(bbox[1] * 100) / 100).toFixed(2);
  const e = (Math.ceil(bbox[2] * 100) / 100).toFixed(2);
  const n = (Math.ceil(bbox[3] * 100) / 100).toFixed(2);
  const q = `${w},${s},${e},${n}`;
  const res = await fetchJson("vehicles", { bbox: q, limit, format: "geojson" }, { ttl: 15000, signal });
  if (!res || !Array.isArray(res.features)) return null;
  return res;
}

/* ---------- 4. Worldwide Transit Journey Routing ---------- */
function hhmmLocal(iso) {
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function durText(sec) {
  const mins = Math.max(1, Math.round((Number(sec) || 0) / 60));
  return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, "0")}`;
}

export async function planJourneys(fromPos, toPos, { time = null, arriveBy = false, wheelchair = false, signal = null } = {}) {
  const f = `${fromPos[1].toFixed(5)},${fromPos[0].toFixed(5)}`;
  const t = `${toPos[1].toFixed(5)},${toPos[0].toFixed(5)}`;
  const params = { from: f, to: t };
  if (time) params[arriveBy ? "arrival" : "departure"] = time;
  if (wheelchair) params.wheelchair = "true";
  const res = await fetchJson("journeys", params, { ttl: 40000, signal, timeout: 15000 });
  const list = res?.data?.journeys;
  if (!Array.isArray(list) || !list.length) return [];
  return list.slice(0, 12).map((j) => {
    const legs = (Array.isArray(j?.legs) ? j.legs : []).slice(0, 16).map((l) => {
      const walk = !l.transit && (l.mode === "WALK" || l.mode === "FOOT");
      const pts = [];
      if (l.origin?.location && validCoord(Number(l.origin.location.longitude), Number(l.origin.location.latitude))) pts.push([Number(l.origin.location.longitude), Number(l.origin.location.latitude)]);
      for (const st of (Array.isArray(l.intermediateStops) ? l.intermediateStops : []).slice(0, 80)) {
        if (st?.location && validCoord(Number(st.location.longitude), Number(st.location.latitude))) pts.push([Number(st.location.longitude), Number(st.location.latitude)]);
      }
      if (l.destination?.location && validCoord(Number(l.destination.location.longitude), Number(l.destination.location.latitude))) pts.push([Number(l.destination.location.longitude), Number(l.destination.location.latitude)]);
      const depIso = l.departure || l.scheduledDeparture || l.origin?.departure || l.origin?.scheduledDeparture;
      const arrIso = l.arrival || l.scheduledArrival || l.destination?.arrival || l.destination?.scheduledArrival;
      const line = walk ? "" : clampStr(l.line || l.category || l.mode, 20);
      return {
        walk,
        line,
        kind: walk ? "Fußweg" : modeKind(l.vehicleType || l.mode, l.category),
        colour: walk ? "#FFFFFF" : modeColour(l.vehicleType || l.mode, l.color),
        towards: clampStr(l.direction, 100),
        platform: clampStr(l.platform || l.scheduledPlatform, 20),
        realtime: !!l.realtime,
        from: {
          name: l.origin?.name === "START" ? "" : clampStr(l.origin?.name, 100),
          time: hhmmLocal(depIso),
          pos: l.origin?.location && validCoord(Number(l.origin.location.longitude), Number(l.origin.location.latitude)) ? [Number(l.origin.location.longitude), Number(l.origin.location.latitude)] : null,
        },
        to: {
          name: l.destination?.name === "END" ? "" : clampStr(l.destination?.name, 100),
          time: hhmmLocal(arrIso),
          pos: l.destination?.location && validCoord(Number(l.destination.location.longitude), Number(l.destination.location.latitude)) ? [Number(l.destination.location.longitude), Number(l.destination.location.latitude)] : null,
        },
        path: pts,
      };
    });
    return {
      duration: durText(j?.duration),
      changes: Math.max(0, Math.min(20, Number(j?.transfers ?? Math.max(0, legs.filter((l) => !l.walk).length - 1)) || 0)),
      legs,
      source: GTFS_CREDIT,
    };
  });
}

/* ---------- 5. Global Trip Details (Intermediate Stops + Polyline6 Route Geometry) ---------- */
export function decodePolyline(encoded, precision = 6) {
  if (!encoded || typeof encoded !== "string" || encoded.length > 120000) return [];
  const prec = Number.isInteger(precision) && precision >= 4 && precision <= 7 ? precision : 6;
  const factor = 10 ** prec;
  const coords = [];
  let i = 0, lat = 0, lon = 0;
  while (i < encoded.length && coords.length < 4000) {
    let shift = 0, res = 0, b;
    do { b = encoded.charCodeAt(i++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20 && i < encoded.length && shift < 35);
    lat += (res & 1) ? ~(res >> 1) : (res >> 1);
    shift = 0; res = 0;
    do { b = encoded.charCodeAt(i++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20 && i < encoded.length && shift < 35);
    lon += (res & 1) ? ~(res >> 1) : (res >> 1);
    const la = lat / factor, lo = lon / factor;
    if (validCoord(lo, la)) coords.push([lo, la]);
  }
  return coords;
}

const tzFmtCache = new Map();
function hhmmInTz(iso, tz) {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  if (tz && typeof tz === "string" && tz.length <= 40) {
    try {
      let fmt = tzFmtCache.get(tz);
      if (!fmt) {
        if (tzFmtCache.size >= 32) tzFmtCache.delete(tzFmtCache.keys().next().value);
        fmt = new Intl.DateTimeFormat("de-AT", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: tz });
        tzFmtCache.set(tz, fmt);
      }
      return fmt.format(d);
    } catch {}
  }
  return hhmmLocal(iso);
}

export async function tripDetails(tripId, { signal = null } = {}) {
  const idClean = clampStr(tripId, 240);
  if (!idClean) return null;
  const res = await fetchJson("trip", { tripId: idClean }, { ttl: 25000, signal, timeout: 12000 });
  const d = res?.data;
  if (!res?.success || !d || typeof d !== "object") return null;
  const now = Date.now();
  const tz = clampStr(d.metadata?.timezone, 40);
  const rawStops = Array.isArray(d.stops) ? d.stops.slice(0, 150) : [];
  const stops = rawStops.map((s) => {
    if (!s || typeof s !== "object") return null;
    const stopTz = clampStr(s.metadata?.timezone, 40) || tz;
    const schedIso = s.scheduledDeparture || s.scheduledArrival || "";
    const estIso = s.estimatedDeparture || s.estimatedArrival || schedIso;
    const estMs = Date.parse(estIso);
    const delay = Number.isFinite(s.departureDelay) ? Math.max(-120, Math.min(360, Math.round(s.departureDelay)))
      : Number.isFinite(s.arrivalDelay) ? Math.max(-120, Math.min(360, Math.round(s.arrivalDelay))) : 0;
    return {
      stationId: clampStr(s.stationId, 160),
      name: clampStr(s.stationName, 100),
      schedTime: hhmmInTz(schedIso, stopTz),
      estTime: hhmmInTz(estIso, stopTz),
      estMs: Number.isFinite(estMs) ? estMs : 0,
      delay,
      platform: clampStr(s.actualPlatform || s.platform || s.scheduledPlatform, 20),
      cancelled: !!s.cancelled,
      past: Number.isFinite(estMs) && estMs < now - 30000,
    };
  }).filter((s) => s && s.name);
  const precision = Number(d.metadata?.polylinePrecision) || 6;
  const polyline = d.polyline ? decodePolyline(d.polyline, precision) : [];
  return {
    id: clampStr(d.id, 240) || idClean,
    line: clampStr(d.line, 20),
    kind: modeKind(d.vehicleType || d.metadata?.mode, d.category),
    colour: modeColour(d.vehicleType || d.metadata?.mode, d.lineColor),
    operator: clampStr(d.operator, 60),
    origin: clampStr(d.origin?.stationName, 100) || stops[0]?.name || "",
    destination: clampStr(d.destination?.stationName, 100) || stops[stops.length - 1]?.name || "",
    realtime: !!d.realtime,
    status: clampStr(d.status, 40),
    stops,
    polyline,
    source: GTFS_CREDIT,
  };
}
