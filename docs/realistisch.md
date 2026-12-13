# Realistisch, the look out of a window

A third map look beside the game map and Miniatur (settings, "Kartenstil"). The game look stays the default.
Realistisch is made for the views near the ground and in the air (the driver's cab, riding along, the chase camera,
the 3D cockpit) and still works as a map from above. Its design, with pictures of the real build at six moments, is
on the Bogen page "Realistisch" of the file "tiny vienna". The code is `site/realistisch.mjs`, loaded only when the
look is chosen; `site/app.js` switches it on in `applyLook`.

## What it draws (phase 1)

| Part | How | From |
| --- | --- | --- |
| Ground | the aerial photo as it is, no pass over the picture: basemap.at's orthophoto, the City of Vienna's own from zoom 18.6, on the world map Blue Marble and Sentinel-2 cloudless 2016 | the same tiles and hosts as Miniatur |
| Streets close up | "Straßen und Fassaden im Detail" (`site/boden.mjs`) comes with the look, in the tones of a real street (`PAL.real`): asphalt, markings, kerbs, zebra crossings, facades from zoom 17 | OpenStreetMap |
| Houses | from zoom 14.2 a layer of our own (`site/fassaden.mjs`, see "The houses" below): every wall once, with whole windows between its corners and whole storeys under its cornice, in 12 regionally weighted kinds (Gründerzeit, Jugendstil, Barock, Backstein/Loft, Gemeindebau, Nachkrieg, Stein & Holz, Glas, Alpin, Mediterran, Halle/Markt, Hof), true 3D pitched/hipped/mansard/shed/parapet roofs, and varied night room & shopfront light. Supports 3D terrain natively via per-building ground elevation plus live per-frame terrain lock (`c.g0` / `dz`). From above on flat ground every roof can wear the photo of its own roof; further out, while flying along, while navigating and to save power: MapLibre's houses in plaster tones | the tiles' houses, Vienna's building model |
| Land's height | MapLibre's terrain, only while flying along (chase camera, cockpit) | Terrain Tiles on AWS |
| Sky, haze, light | from the sun's height and bearing at the view's middle, worked out in the browser once a minute: day, golden hour, dusk, night; the photo darkens with it, the drawn streets, facades and walls in steps of 15 % | nothing fetched |
| Trees | one small tree drawn for all in one instanced call, scattered over the woods and parks of the map's own tiles around the view's middle | OpenStreetMap |

The streets stay flat. Everything of ours that is drawn in layers of its own (vehicles, rails, cabs, signals,
runway lights, aircraft) is placed over height 0, and `site/vehicles.mjs` and the cabs are not touched by this look.
While the terrain is on (flying along), those layers are handed the view lifted by one height (`lifts` in
`realistisch.mjs`), the same the camera is lifted by (`flyLift`, `flyStep` in `app.js`): the land's height under the
aircraft, followed at once near the ground and eased over three seconds higher up. An aircraft's drawn height is
squeezed above 1,000 m (`drawnHeight` in `site/aircraft.mjs`), so over mountains it is drawn that much over the
land below it, not at its true height over the sea: it never flies into a ridge, and it is not a true profile. The
line from an aircraft down to its shadow is not drawn while the terrain is on (`groundLine` in `site/aircraft.mjs`): it
would run straight down through the mountains.

The roofs from above: the lids are drawn in a key colour that carries their height, the photo on the screen is
copied before streets and houses are drawn over it, and one pass after the houses gives each key pixel the photo's
colour at the point on the ground straight below it (the method of Miniatur's roofs). It needs flat ground, so it
runs only while the terrain is off, and not in the cab (no roof top is in sight there).

## The houses (phase 2, December 12, 2026)

Until now a house was four MapLibre extrusion layers on one footprint (ground floor, patterned wall, parapet, roof
lid), its windows a picture tiled along each ring. Facades came out double, cut and shifting, and no change to the
layers could end it, for three reasons found in the running page:

1. **MapLibre cuts every house again at every zoom.** The bundled MapLibre (6.21) reparses the tiles' last zoom for
   each zoom above it (`reparseOverscaled`): a house is handed out in pieces, one per tile of the zoom shown, each
   reaching a little over its tile's edge. Both pieces draw the strip where they overlap, each with the window
   picture starting where its own cut begins: two window grids in one plane, and another cut at the next zoom.
2. **Vienna's building model shares walls.** In four cells of the inner city 54 % of all walls (95,696 of 176,906)
   lie between two parts, half of them wholly inside a neighbour, and bay windows, balconies and roof steps stand as
   parts of their own a metre in front of the wall, each with a window grid of its own.
3. **A tiled picture knows nothing of the wall.** It ends where the wall ends: half a window at a corner, half a
   storey at the top.

`site/fassaden.mjs` draws the houses itself, as one custom layer with one material, and MapLibre's house layers are
not drawn while it does (they stay in the map at no opacity: a tap on a house and the sight lines still ask them).

- **Each wall once** (`site/fassaden-bau.mjs`, in a worker, about 0.1 s for a cell of Vienna's model): a wall two
  parts share is left out where the neighbour covers it and kept only above or below; the same wall given twice is
  drawn once; a house in tile pieces is cut exactly along its tiles' edges, the cut gets no wall, and the facade's
  pieces are joined to one run again. The four cells above: 135,629 walls left of 176,906, none of them twice.
- **Windows that fit.** The straight pieces of a facade are one run; the vertex shader fits whole bays between two
  piers and whole storeys between ground floor and cornice. A small or floating part takes the plaster and the
  storeys of the house it is attached to.
- **One material (expanded 2026-12-13).** Expanded from 5 to 12 regionally weighted architectural kinds (Gründerzeit,
  Jugendstil, Barock, Backstein/Loft, Gemeindebau, Nachkrieg, Stein & Holz, Glas, Alpin, Mediterran, Halle/Markt, Hof),
  drawn once into two `TEXTURE_2D_ARRAY`s of 39 layers at 256 px with mip levels (26.0 MB on the GPU). Per-house
  variation covers bay width, storey and ground-floor height, frame/paint colours, shopfront joinery, striped awnings,
  shutters, weathering, tint, and varied night colour temperatures (2700 K, amber, warm/cold white, TV blue). A 60-house
  street gets 60 distinct wall looks.
- **3D architectural roofs & native 3D terrain (2026-12-13).** Roofs are built as true 3D hip, gable, half-hip, mansard,
  shed, or parapet-walled flat shapes (terracotta tile, slate, zinc, copper, gravel, green/terrace) with chimneys,
  skylights, HVAC/plant rooms, and gable/fire walls; in photo-keyed mode the same mesh flattens to eave height without
  rebuilding. With 3D terrain on, each building stores its build-time ground elevation `g` (in `a_sty.w`) plus a 5 m
  foundation skirt, and `render()` applies live per-frame `dz = (gNow - c.g0) / (EARTH * c.cl)` so houses stay locked
  to the terrain across DEM LOD transitions while zooming (the legacy tiled `boden.mjs` facade fallback is retired in
  Realistisch).
- **The pavement.** Close up a strip along every wall that stands on the ground: the house's shade by day, the
  glow of its ground floor by night.
- **Streaming.** A cell is 3 by 3 pieces; from street level only the pieces in the view are drawn, from a cab roofs
  above 7 m within 260 m (450 m for small cells), nothing beyond 2.1 km. A new cell comes in over a third of a second.
  Riding or following, Vienna's cells 600 m and 1.2 km ahead are loaded before they come into sight (`nearCells` in `app.js`).

Measured (`scripts/perf_check.mjs`, phone screen, look Realistisch, the tiles' houses, software rendering in headless Chromium):

| View | Draw calls | Triangles | Budget |
| --- | --- | --- | --- |
| Riding along, from above | 185 | 46,002 | 400, 400,000 |
| The driver's view | 262 | 52,024 | 500, 600,000 |

With Vienna's building model on (960 by 540, a tram on the Ring): the driver's view 410 calls and 2,553,168
triangles before, 371 and 289,818 now; beside the tram 463 and 2,108,441 before, 449 and 253,848 now.

Not measured: the time per frame on a graphics chip. The test browser in this sandbox has no graphics card; there
the new material takes about three times the old patterns' time per frame (two filtered lookups a pixel instead of
one plain one, worked out on the processor). Read it on a phone and a desktop card before calling it 60 frames.

Known flaws: the facade's kind and plaster are guessed from the place, the height and the house's number, not from
what stands there; a wall that follows a curve in short pieces has piers and no windows; a house whose tile next
door is not loaded yet shows a wall less until it is; the low roofs of the arches under the U6 show on its track bed
from the cab; the landmarks' own walls still shimmer at a flat angle (`site/landmarks.mjs`).

```
node scripts/test_fassaden.mjs [cells of Vienna's model, as 1636_4820 ...]
```

## Why not three.js

Looked at, and left out. The map's own WebGL context already draws everything this look needs: MapLibre drapes the
photo over its terrain mesh, picks the tiles by distance and fades the far edge into the sky; trees, cabs and
cockpits are instanced layers in that context. three.js would add about 170 KB (compressed) to a look most visits
never open, and a second scene with its own camera, depth and tile loading to keep in step with the map's, on a
phone whose limit is pixels and frames (see `docs/performance.md`: no second pass over the whole picture, no
shadows or bloom at three device pixels). What it would bring that this look lacks, real-time sun shadows above all,
is one shadow map over the near field and can be added as a layer of this kind, for the "60 fps" setting on
computers first.

## Sources, licences and what the browser contacts

| Source | Host | Licence, credit | New with this look |
| --- | --- | --- | --- |
| basemap.at orthophoto | mapsneu.wien.gv.at | CC BY 4.0, "Datenquelle: basemap.at" in the map's footer | no (Miniatur) |
| Stadt Wien orthophoto | mapsneu.wien.gv.at | CC BY 4.0, "Stadt Wien" | no |
| EOX Sentinel-2 cloudless 2016 | tiles.maps.eox.at | CC BY 4.0, full credit in the sources list; the years from 2018 on are CC BY-NC-SA and not used | no |
| NASA Blue Marble | gibs.earthdata.nasa.gov | public domain, credited | no |
| Terrain Tiles (Mapzen's, on AWS Open Data) | s3.amazonaws.com | open data; its sources ask to be named ([attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)): in Austria "offene Daten Österreichs, Digitales Geländemodell (DGM) Österreich" (CC BY 3.0 AT), elsewhere SRTM (USGS) and others | **yes** |

- No key, no account. The heights' host is in the page's policy (`connect-src` in `scripts/pages.py`,
  `site/_headers` and `worker.js`) and its tiles are kept by the service worker with the photos.
- The privacy page has to name the new host: a visitor's browser asks Amazon S3 (USA) for height tiles, only with
  Realistisch chosen and only while flying along with an aircraft.
- Nothing is fetched ahead. A flight asks for a few megabytes of height tiles (see the numbers below).
- Looked at and not taken: Mapterhorn (finer and smaller tiles, but no published terms for its tile service),
  basemap.at's own terrain as tiles (would have to be built and hosted by us: a later phase).

## Quality steps

By the power setting (the Öffis' motion) and the cool mode:

| Part | 60 fps | Flüssig (default) | Sparsam, data saving, cool mode |
| --- | --- | --- | --- |
| Photo | full resolution from zoom 15, half below | the same | half resolution at every zoom |
| Houses | our own layer from zoom 15, its pictures filtered eightfold at a flat angle | the same, fourfold | MapLibre's houses in plain plaster |
| Roofs | wearing the photo from above | the same | no lids |
| Terrain while flying | heights to zoom 12, mesh 64 by 64 a tile, from a cockpit to 70 km | the same | heights to zoom 10, mesh 32 by 32, to 45 km |
| Trees | up to 1,400 within 500 m | up to 800 within 350 m | none |

## Measured

`scripts/perf_check.mjs` on the phone's screen (390x844, three device pixels), GPU test browser, "Flüssig", the same
vehicles and the same aircraft on the same course in both looks (December 7, 2026). The counts are what the page
asks of any device. The milliseconds are the test computer's, measured while other work ran on it (load 18 to 28):
read them only as game look against Realistisch, back to back.

| View | Draw calls | Triangles | Frames/s, Mpx/s | Map's drawing, CPU 4x slower | Budget (calls, triangles) |
| --- | --- | --- | --- | --- | --- |
| Opening view | 174 to 97 | 346,815 to 18,454 | 13, 17 | 12.9 to 11.1 ms | 300, 500,000 |
| Vehicles close up | 292 to 276 | 109,136 to 147,144 | 30, 39.7 | 8.9 to 10.0 ms | 400, 400,000 |
| Riding along, from above | 201 to 276 | 30,421 to 82,737 | 30, 39.5 | 21.4 to 26.8 ms | 400, 400,000 |
| The driver's view | 200 to 251 | 44,417 to 98,637 | 18 to 21, 52 to 63 | 14.7 to 16.0 ms | 500, 600,000 |
| Flying along, behind (over the Alps) | 318 to 45 | 314,188 to 249,574 | 30, 22.2 | 15.7 to 9.9 ms | 550, 500,000 |
| Flying along, 3D cockpit (over the Alps) | 602 to 335 | 444,538 to 468,000 | 30, 22 | 22.6 to 25.7 ms | 1,100, 1,100,000 |
| Flying along, behind (approach to Wien) | 350 to 56 | 185,568 to 329,596 | 30, 22.2 | not measured | 550, 500,000 |
| Flying along, 3D cockpit (approach) | 632 to 347 | 594,477 to 641,401 | 30, 22.2 | not measured | 1,100, 1,100,000 |

Each cell: game look to Realistisch. Every view is within its line of `docs/performance.md`.

- The terrain replaces draw calls with triangles: the map's own layers are drawn into the land's tiles once, and
  the land is a mesh. With MapLibre's own mesh (128 by 128 a tile) the cockpit drew 2.3 million triangles and the
  chase view 909,000; at 64 by 64 they are within budget, with the land drawn to 70 km from a cockpit (45 km to
  save power).
- The 3D cockpit is the view to watch. Its drawing takes about a seventh longer than in the game look on the
  slowed processor, and the graphics chip's time per frame went from 0.5 to 3.6 ms on the test computer: the land's
  mesh and its tiles' pictures. On the slowed processor both looks miss thirty frames a second there (27 and 26).
  Not yet read on an iPhone.
- Riding along from above costs a quarter more drawing time: the roofs' two passes and their lids.
- Memory: about 100 to 160 MB more than the game look in the street views (438 against 314 MB riding along): the
  photos' tiles and the streets' and facades' pictures in a second set of tones.
- Loaded: reaching the driver's view takes 1.4 to 2.2 MB of photos upright and 3.3 to 4.4 MB with the phone held
  sideways. A flight takes 0.6 to 1.6 MB of photos and 1.6 to 3.9 MB of heights over the Alps; the approach to
  Wien-Schwechat 4 to 4.5 MB of photos and 1.3 MB of heights. Nothing of the heights is asked for outside a flight.

While flying, the photo is first drawn into the land's own tiles and those are laid over the mesh. Sharper
filtering of the photo's tiles (anisotropy on raster sources) therefore does not reach the ground in a flight; what
sharpens it there is the full-resolution photo (four times the tiles) or filtering on the land's pictures.

Known flaws of phase 1 (the houses' since phase 2, see above): the cab's view is the weakest (the photo is coarse
from two metres up, no street trees, nothing casts a shadow); where a drawn square meets the photo a seam can show;
runways and taxiways keep the game map's pale fills over the photo; toward dusk the facades stay brighter than the
street; an aircraft and the vehicles are not dimmed at night.

## Pictures and checks

```
node scripts/realistisch_shots.mjs <playwright-core index.mjs> <base url> <out dir> [above,bus,tram,dusk,final,alps,...]
SETTINGS='{"tv-look":"real"}' SUN=38,150 DEM_CACHE=<dir> node scripts/perf_check.mjs <playwright-core index.mjs> <base url>
```

`realistisch_shots.mjs` takes the six moments on a phone's screen with one aircraft of its own on a fixed course
(the local server runs with its relay on, the script answers in its place). `?test` hooks: `window.__realSun =
{ el, az }` sets the sun, `window.__real` is the look. The sandboxed GPU test browser reaches only the hosts on its
own list, which does not have the heights' host: both scripts answer those tiles from `DEM_CACHE`, fetched once by
the script itself.

## Next: the view from the ground (phase 2)

The driver's cab, riding along and the street-level views are the weakest part of phase 1 and come next, as a branch
of their own, inside `site/realistisch.mjs` and modules beside it, measured against the driver's view's budget (95
Mpx/s, 500 draw calls, 600,000 triangles). In the order of what a frame gains:

1. **Street trees where they stand.** Vienna's tree register (Stadt Wien, CC BY 4.0: 233,751 trees with a height
   and a crown class each; one WFS request, `ogdwien:BAUMKATOGD`) as a build script `scripts/fetch_trees.py` writing
   small binary cells of about 1.5 km (position in the cell, height class, crown class: 6 bytes a tree, about 1.4 MB
   for the city) under `site/data/wien/`, loaded for the nine cells round the camera. The trees' layer exists (one
   instanced call); the register replaces the scatter in parks and adds the avenues, the Ring first. Elsewhere
   OpenStreetMap's `natural=tree` the same way.
2. **Facades near the camera.** Done on December 12, 2026 for all houses from zoom 15 ("The houses" above); what
   is left of this point: the wall's colour from the photo or `building:colour` (the tiles' `colour` is used where
   they carry it), a shadow side by the houses' heights. As it was planned: a layer of our own for the houses within about 150 m:
   window rows by floor height (about 3 m, taller in the Gründerzeit blocks inside the Gürtel), a ground floor of
   shop fronts, a cornice at the eave, the wall's colour from the photo's roof sample beside it or OpenStreetMap's
   `building:colour`, the sun's side lit and the other in shade, a dark band at the foot of the wall (ambient
   occlusion without a pass), windows lit by night (a hash per window). Houses further off stay as they are.
3. **The street's surface.** Asphalt with a grain instead of a flat tone, lane markings from `lanes` and
   `turn:lanes`, the tram's rails set into the road, kerbs with a height, pavements at their width, the zebra
   crossings there are, and the photo only beyond about 200 m, blended in. The seam where a drawn square meets the
   photo goes with this.
4. **Things in the street.** Street lamps, stop shelters, bollards as instanced models (lamps from OpenStreetMap
   where mapped, else along the kerb at a regular step); the traffic lights exist.
5. **Light.** A shadow side for every street from the sun's bearing and the houses' heights (a cheap darkening of
   the ground along the walls, no shadow map on phones), the sun's glare low over the street, the haze by distance,
   vehicles and aircraft dimmed with the hour and their lights on by night.
6. **Textures from the asset pipeline** (below, materials): facade sets, roof tiles, asphalt, rails, tree pictures
   as atlases with a manifest, so they can come from any tool.

Pictures to take from the real build for it, with their frame numbers: the tram's cab on the Ring and on
Mariahilfer Straße, a bus in a Gründerzeit street, on foot at Stephansplatz, each by day, at dusk and by night,
upright and with the phone held sideways (`scripts/realistisch_shots.mjs` has the Ring; `WIDE=1` for sideways).

## Later phases

1. **Height in the streets**: terrain in the cab too, each vehicle, rail and signal at its own height (needs
   `site/vehicles.mjs`, the cabs and the rails), mountains from the bus in Innsbruck and Salzburg; the roofs' photo
   on sloping ground; the countries' own aerial photos on the world map (Miniatur's list).
2. **Water and weather**: a reflection on the Danube and the lakes, a wet road, clouds from the weather reports the
   aircraft already read; a shadow map over the near field on computers.
3. **Materials from an asset pipeline**: facade sets per building type and era, roof tiles, asphalt with wear,
   tram tracks, tree impostors, baked offline by whatever tool makes them (the pipeline only asks for a folder of
   images and a manifest: name, size in metres, tiling), compressed as KTX2/Basis with a WebP fallback, loaded by
   this look on demand. Today's facades are drawn in the browser by `site/boden.mjs`.
4. **Heights of our own**: Austria's terrain model as our own tiles on Cloudflare, so no third host is asked.
