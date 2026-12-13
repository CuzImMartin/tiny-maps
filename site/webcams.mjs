// ASFINAG motorway webcams. One blip per site, even where there is a camera looking each way.
export async function setup({ map, rows, zoom, icon, $, tr, locale, apiFetch, dayLimited }) {
  const sites = new Map(), features = [];
  for (const cam of rows) {
    const key = cam.lon + "," + cam.lat;
    if (!sites.has(key)) {
      sites.set(key, []);
      features.push({ type: "Feature", geometry: { type: "Point", coordinates: [cam.lon, cam.lat] }, properties: { key } });
    }
    sites.get(key).push(cam);
  }
  const img = new Image(64, 64);
  img.src = icon;
  await img.decode();
  map.addImage("cat-webcam", img, { pixelRatio: 2 });
  map.addSource("webcams", { type: "geojson", data: { type: "FeatureCollection", features } });
  map.addLayer({ id: "webcams", type: "symbol", source: "webcams", minzoom: zoom,
    layout: { visibility: "none", "icon-image": "cat-webcam", "icon-size": ["interpolate", ["linear"], ["zoom"], 11, .6, 16, .82], "icon-padding": 5 } }, "pois-hover");
  let visible = false, stop;
  function show(on) {
    if (visible === on) return;
    visible = on;
    map.setLayoutProperty("webcams", "visibility", on ? "visible" : "none");
  }
  function hit(p, finger) {
    if (!visible || map.getZoom() < zoom) return;
    const area = finger ? [[p.x - 8, p.y - 8], [p.x + 8, p.y + 8]] : p;
    const f = map.queryRenderedFeatures(area, { layers: ["webcams"] })[0];
    return f && sites.get(f.properties.key)?.[0];
  }
  function open(first) {
    const card = $("card"), views = sites.get(first.lon + "," + first.lat);
    const figure = document.createElement("figure"), caption = document.createElement("figcaption"), status = document.createElement("span");
    const picture = document.createElement("div"), ways = document.createElement("div");
    figure.className = "webcam-photo";
    const credit = document.createElement("span");
    caption.append(credit, status);
    figure.append(picture, caption);
    card.prepend(figure);
    $("cardIcon").src = icon;
    $("cardKind").hidden = false;
    const clock = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    let active, timer, request, shown, watching = false;
    function clear() {
      if (shown) URL.revokeObjectURL(shown);
      shown = null;
      picture.replaceChildren();
    }
    function pause() {
      clearTimeout(timer);
      request?.abort();
      request = null;
    }
    // Keep the last frame in place until the next is decoded. Never pass a stale picture off as current.
    async function refresh() {
      const ac = request = new AbortController();
      const timeout = setTimeout(() => ac.abort(), 6000);
      let url;
      try {
        if (dayLimited()) throw new Error();
        const r = await apiFetch("/api/webcam?id=" + encodeURIComponent(active.id), ac.signal);
        if (!r.ok || !/^image\/(jpeg|png)$/.test(r.headers.get("Content-Type"))) throw new Error();
        const frame = new Image();
        if (r.headers.get("Content-Type") === "image/png") frame.className = "png";
        frame.alt = [active.road, active.name, direction(active)].filter(Boolean).join(" · ");
        frame.src = url = URL.createObjectURL(await r.blob());
        await frame.decode();
        if (request !== ac) return;
        if (ac.signal.aborted) throw new Error();
        clear();
        picture.append(frame);
        shown = url; url = null;
        status.textContent = tr("Abgerufen um {time}", { time: clock.format(new Date()) });
      } catch {
        if (request !== ac) return;
        clear();
        status.textContent = "";
        picture.textContent = tr("Bild nicht verfügbar");
      } finally {
        if (url) URL.revokeObjectURL(url);
        clearTimeout(timeout);
        if (request === ac) timer = setTimeout(refresh, 30000);
      }
    }
    function resume() {
      pause();
      if (watching && figure.isConnected && !document.hidden) refresh();
    }
    function direction(cam) {
      if (cam.direction === "beide Fahrtrichtungen") return tr("Beide Fahrtrichtungen");
      if (cam.direction === "LKW Stellplatz") return tr("Lkw-Stellplatz");
      return cam.direction;
    }
    function choose(cam) {
      if (cam === active) return;
      active = cam;
      clear();
      credit.textContent = cam.partner ? "© " + cam.partner + " · ASFINAG" : "© ASFINAG";
      status.textContent = "";
      picture.textContent = tr("Bild wird geladen …");
      $("cardName").textContent = cam.name;
      $("cardKind").textContent = [cam.road, cam.km != null && "km " + cam.km.toLocaleString(locale),
        views.length === 1 && direction(cam)].filter(Boolean).join(" · ");
      views.forEach((v, i) => ways.children[i]?.setAttribute("aria-pressed", String(v === cam)));
      resume();
    }
    if (views.length > 1) {
      ways.className = "webcam-ways";
      ways.setAttribute("role", "group");
      ways.setAttribute("aria-label", tr("Richtung"));
      const label = (v) => direction(v) || tr("Kamera");
      for (const cam of views) {
        const b = document.createElement("button");
        b.type = "button";
        const same = views.filter((v) => label(v) === label(cam));
        b.textContent = label(cam) + (same.length > 1 ? " " + (same.indexOf(cam) + 1) : "");
        b.addEventListener("click", () => choose(cam));
        ways.append(b);
      }
      card.querySelector(".card-body").prepend(ways);
    }
    choose(first);
    // The folded phone sheet shows only the title. Stop there as well as in a background tab.
    const observer = new IntersectionObserver((entries) => { watching = entries.at(-1).isIntersecting; resume(); });
    observer.observe(figure);
    document.addEventListener("visibilitychange", resume);
    stop = () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", resume);
      pause(); clear(); figure.remove(); ways.remove();
    };
  }
  function close() { stop?.(); stop = null; }
  return { show, hit, open, close };
}
