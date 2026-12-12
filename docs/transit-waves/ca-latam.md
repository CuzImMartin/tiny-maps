# Transit wave 5: Canada and Latin America

23 cities with live vehicles, all keyless GTFS + GTFS-Realtime VehiclePositions from the agencies' own open data, read only
through the train relay (`rt.via = "relay"`, one `/raw/ca-...` feed per city, read at most every 30 s while a map asks).
The manifest is `data/transit-waves/ca-latam.json`; `scripts/transit_registry.py` compiles it into `site/data/feeds.json`,
`relay/rail.mjs`, `site/sources.mjs` and `relay/og.mjs`.

## Verified cities

Live figures are one reading of each feed on 2026-12-12 17:12 UTC (a Saturday, late morning to midday local time), decoded with
`site/rt.mjs` `tripUpdates()`. "Matched" counts the distinct trips the map can place (it keeps one position per trip id), from vehicles with a position at most 120 s older than the
reading (as `tripUpdatesFeed` asks), inside the city's box, and a trip id found in `site/data/<slug>/rt-index.json`
(`pre` + `i[]`). 2538 trips matched in all. The BC Transit cities share one reading, so "in the reading" is all 14 systems together.

| Slug | City | Operator | Modes | Licence | Static GTFS | GTFS-RT (relay id) | Live vehicles | Matched trip ids | transit2 / rt-index |
|---|---|---|---|---|---|---|---|---|---|
| `toronto` | Toronto | TTC | tram/LRT, bus | [Open Government Licence – Toronto](https://open.toronto.ca/open-data-licence/) | https://ckan0.cf.opendata.inter.prod-toronto.ca/dataset/bd4809dd-e289-4de8-bbde-c5c00dafbf4f/resource/28514055-d011-4ed7-8bb0-97961dfe2b66/download/SurfaceGTFS.zip | https://gtfsrt.ttc.ca/vehicles/position?format=binary (`/raw/ca-ttc`) | 1134 in the reading, 1128 fresh in bounds | 1115 trips (1115 vehicles, 99% of those in bounds) | 5.01 / 1.75 MB |
| `calgary` | Calgary | Calgary Transit | tram/LRT, bus | [Open Government Licence – City of Calgary](https://data.calgary.ca/stories/s/Open-Calgary-Terms-of-Use/u45n-7awa/) | https://data.calgary.ca/download/npk7-z3bj/application%2Fzip | https://data.calgary.ca/download/am7c-qe3u/application%2Foctet-stream (`/raw/ca-calgary`) | 290 in the reading, 290 fresh in bounds | 290 trips (290 vehicles, 100% of those in bounds) | 2.31 / 0.51 MB |
| `edmonton` | Edmonton | ETS | tram/LRT, bus | [City of Edmonton Open Data Terms of Use 2.1 (Open Government Licence – Edmonton)](https://www.edmonton.ca/sites/default/files/public-files/documents/Web-version2.1-OpenDataAgreement.pdf) | https://gtfs.edmonton.ca/TMGTFSRealTimeWebService/GTFS/GTFS.zip | https://gtfs.edmonton.ca/TMGTFSRealTimeWebService/Vehicle/VehiclePositions.pb (`/raw/ca-edmonton`) | 286 in the reading, 283 fresh in bounds | 283 trips (283 vehicles, 100% of those in bounds) | 2.04 / 0.83 MB |
| `halifax` | Halifax | Halifax Transit | bus | [Open Government Licence – Halifax](https://data-hrm.hub.arcgis.com/pages/open-data-licence) | https://gtfs.halifax.ca/static/google_transit.zip | https://gtfs.halifax.ca/realtime/Vehicle/VehiclePositions.pb (`/raw/ca-halifax`) | 117 in the reading, 108 fresh in bounds | 107 trips (107 vehicles, 99% of those in bounds) | 0.77 / 0.16 MB |
| `hamilton-on` | Hamilton | HSR | bus | [City of Hamilton Open Data Licence](https://www.hamilton.ca/city-council/data-maps/open-data/open-data-licence-terms-and-conditions) | https://opendata.hamilton.ca/GTFS-Static/google_transit.zip | https://opendata.hamilton.ca/GTFS-RT/GTFS_VehiclePositions.pb (`/raw/ca-hamilton-hsr`) | 141 in the reading, 132 fresh in bounds | 132 trips (132 vehicles, 100% of those in bounds) | 0.52 / 0.22 MB |
| `durham-region` | Durham Region | Durham Region Transit | bus | [Regional Municipality of Durham Open Data Licence](https://www.durham.ca/regional-government/access-to-information/open-data/) | https://maps.durham.ca/OpenDataGTFS/GTFS_Durham_TXT.zip | https://drtonline.durhamregiontransit.com/gtfsrealtime/VehiclePositions (`/raw/ca-durham`) | 69 in the reading, 64 fresh in bounds | 64 trips (64 vehicles, 100% of those in bounds) | 0.49 / 0.33 MB |
| `waterloo` | Kitchener-Waterloo | Grand River Transit | bus | [Region of Waterloo Open Data Licence](https://regionofwaterloo-018-ca.govstack.com/government-and-council/transparency-and-accountability/open-data/) | https://webapps.regionofwaterloo.ca/api/grt-routes/api/staticfeeds/1 | https://webapps.regionofwaterloo.ca/api/grt-routes/api/vehiclepositions/1 (`/raw/ca-grt`) | 110 in the reading, 108 fresh in bounds | 108 trips (108 vehicles, 100% of those in bounds) | 0.58 / 0.24 MB |
| `kingston-on` | Kingston | Kingston Transit | bus | [City of Kingston Open Data Licence 1.0](https://www.cityofkingston.ca/media/wtpgpkb0/gis_license_opendata.pdf) | https://api.cityofkingston.ca/gtfs/gtfs.zip | https://api.cityofkingston.ca/gtfs-realtime/vehicleupdates.pb (`/raw/ca-kingston`) | 43 in the reading, 42 fresh in bounds | 42 trips (42 vehicles, 100% of those in bounds) | 0.33 / 0.30 MB |
| `brampton` | Brampton | Brampton Transit | bus | [CC BY (City of Brampton Open Data)](https://geohub.brampton.ca/pages/brampton-transit) | https://www.arcgis.com/sharing/rest/content/items/a355aabd5a8c490186bdce559c9c75fb/data | https://gtfs-rt-merge.prod.bt-cadavl.com/BramptonTransit/GTFS/merged_VehiclePosition.pb (`/raw/ca-brampton`) | 157 in the reading, 141 fresh in bounds | 140 trips (140 vehicles, 99% of those in bounds) | 0.68 / 0.36 MB |
| `victoria-bc` | Victoria | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=48 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 109 fresh in bounds | 107 trips (107 vehicles, 98% of those in bounds) | 0.71 / 0.66 MB |
| `kelowna` | Kelowna | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=47 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 29 fresh in bounds | 29 trips (29 vehicles, 100% of those in bounds) | 0.26 / 0.17 MB |
| `kamloops` | Kamloops | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=46 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 18 fresh in bounds | 18 trips (18 vehicles, 100% of those in bounds) | 0.26 / 0.11 MB |
| `nanaimo` | Nanaimo | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=41 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 22 fresh in bounds | 22 trips (22 vehicles, 100% of those in bounds) | 0.24 / 0.11 MB |
| `abbotsford` | Abbotsford | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=13 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 20 fresh in bounds | 20 trips (20 vehicles, 100% of those in bounds) | 0.26 / 0.07 MB |
| `whistler` | Whistler | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=44 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 14 fresh in bounds | 14 trips (14 vehicles, 100% of those in bounds) | 0.12 / 0.03 MB |
| `prince-george` | Prince George | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=22 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 12 fresh in bounds | 12 trips (12 vehicles, 100% of those in bounds) | 0.20 / 0.10 MB |
| `comox-valley` | Comox Valley | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=45 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 7 fresh in bounds | 7 trips (7 vehicles, 100% of those in bounds) | 0.13 / 0.02 MB |
| `cowichan-valley` | Cowichan Valley | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=10 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 6 fresh in bounds | 6 trips (6 vehicles, 100% of those in bounds) | 0.22 / 0.02 MB |
| `penticton` | Penticton | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=15 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 7 fresh in bounds | 6 trips (6 vehicles, 86% of those in bounds) | 0.28 / 0.04 MB |
| `campbell-river` | Campbell River | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=12 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 4 fresh in bounds | 4 trips (4 vehicles, 100% of those in bounds) | 0.09 / 0.02 MB |
| `squamish` | Squamish | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=43 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 3 fresh in bounds | 3 trips (3 vehicles, 100% of those in bounds) | 0.07 / 0.02 MB |
| `sunshine-coast` | Sunshine Coast | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=18 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 4 fresh in bounds | 4 trips (4 vehicles, 100% of those in bounds) | 0.11 / 0.02 MB |
| `nelson-bc` | Nelson | BC Transit | bus | [BC Transit Open Data Terms of Use](https://www.bctransit.com/open-data/terms-of-use/) | https://bct.tmix.se/Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=20 | https://bct.tmix.se/gtfs-realtime/vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20 (`/raw/ca-bct`) | 283 in the reading, 5 fresh in bounds | 5 trips (5 vehicles, 100% of those in bounds) | 0.62 / 0.04 MB |

## Build notes

- Reference week: `20261207` (Monday) for Toronto, Calgary, Edmonton, Halifax, Hamilton, Durham Region,
  Kitchener-Waterloo, Kingston and Brampton; `20261214` for the BC Transit cities, whose current feeds only begin on
  10 December 2026 (the week of 7 December would have left Monday to Wednesday empty).
- BC Transit: one shared relay feed `ca-bct` for all 14 systems
  (`vehicleupdates.pb?operatorIds=48,47,46,41,13,44,22,45,10,15,12,43,18,20`, one reading holds every system's vehicles,
  about 43 KB), so 14 cities cost the upstream one request per 30 s. Each city's timetable is its own
  `Tmix.Cap.TdExport.WebApi/gtfs/?operatorIds=N`. The seven small systems had 3 to 7 vehicles out on a Saturday morning.
  A further system is added by putting its operator id into the shared address and building its feed.
- Toronto is built from `SurfaceGTFS.zip` (buses and streetcars, the feed the TTC publishes for its real-time ids), not
  from "TTC Routes and Schedules": that file already holds the board period from 20 December 2026 and none of today's trip
  ids. `SurfaceGTFS.zip` ends on 19 December 2026: build Toronto again when the TTC publishes the next period. The subway
  is in neither the surface feed nor the positions. (Its `frequencies.txt` is empty: every trip has its own times.)
- Toronto's positions come from `gtfsrt.ttc.ca/vehicles/position?format=binary`, listed on the TTC's own index page at
  `gtfsrt.ttc.ca` (the City's "TTC GTFS Realtime" dataset, Open Government Licence – Toronto). The other documented
  address, `bustime.ttc.ca/gtfsrt/vehicles`, did not answer from the build machine (connection timed out).
- Calgary's positions are the City's open data asset `am7c-qe3u` (`data.calgary.ca/download/...`), which redirects to a
  short-lived signed storage address on
  `sa-core-blob-storage-us-east-1-fedramp-prod.s3-fips.us-east-1.amazonaws.com`. **Deploy step:** that host must be added
  by hand to `rail-relay.service`'s `--allow-net` beside the hosts `scripts/transit_registry.py` prints (it only sees
  `data.calgary.ca`); without it the relay cannot read Calgary and the map draws the timetable's vehicles. Not tested
  against the production relay. `transitdata.calgary.ca` (the address in the catalogues) did not answer.
- New relay hosts for `--allow-net`: `api.cityofkingston.ca`, `bct.tmix.se`, `data.calgary.ca` (and the storage host
  above), `drtonline.durhamregiontransit.com`, `gtfs-rt-merge.prod.bt-cadavl.com`, `gtfs.edmonton.ca`, `gtfs.halifax.ca`,
  `gtfsrt.ttc.ca`, `opendata.hamilton.ca`, `webapps.regionofwaterloo.ca`.
- Kitchener-Waterloo uses `.../api/vehiclepositions/1` (the buses), linked from the Region's API index page. The address
  without `/1` that the catalogues list answers with a reading frozen in February 2026 (header timestamp 298 days old, no
  trip id of today's timetable). The ION light rail is a second pair of feeds (`staticfeeds/2`, `vehiclepositions/2`,
  7 vehicles) and is not included: one raw feed per city.
- Slugs: `hamilton-on`, `kingston-on` and `victoria-bc` because `hamilton` (Bermuda), `kingston` (Jamaica) and `victoria`
  (Seychelles) are capitals' slugs in `site/data/welt/staedte.json`. `durham-region` covers Pickering to Oshawa; `waterloo`
  covers Kitchener, Waterloo and Cambridge; `abbotsford` is BC Transit's Central Fraser Valley system (with Mission);
  `penticton` is South Okanagan-Similkameen; `nelson-bc` is West Kootenay (Nelson, Castlegar, Trail).
- None of the feeds was read through the production relay (`rail.nenaj.at`): every reading here was made directly from the
  build machine with the relay's User-Agent.

## Licence evidence

Each licence text was read on 2026-12-12 from the publisher's own page (grant and attribution wording):

| City | Licence | Where read | Attribution asked for |
|---|---|---|---|
| Toronto | Open Government Licence – Toronto 1.0 | open.toronto.ca/open-data-licence (the three TTC datasets carry it in the City's CKAN) | "Contains information licensed under the Open Government Licence – Toronto" |
| Calgary | Open Government Licence – City of Calgary 2.1 | data.calgary.ca/stories/s/u45n-7awa ("Open Calgary Terms of Use", named by both datasets) | "Contains information licensed under the Open Government Licence – City of Calgary" |
| Edmonton | City of Edmonton Open Data Terms of Use 2.1 (the portal's terms page is titled "Open Government Licence - Edmonton") | edmonton.ca/sites/default/files/public-files/documents/Web-version2.1-OpenDataAgreement.pdf; the feed is the portal's dataset `uyt2-vrrn` | none fixed; a copy of or link to the terms goes with any redistribution of the datasets (the licence link on the map) |
| Halifax | Open Government Licence – Halifax | data-hrm.hub.arcgis.com/pages/open-data-licence (named by the portal's GTFS and GTFS-RT items) | "Contains information licenced under the Open Government Licence – Halifax" |
| Hamilton | City of Hamilton Open Data Licence | hamilton.ca/.../open-data-licence-terms-and-conditions | "Contains public sector Data made available under the City of Hamilton's Open Data Licence" |
| Durham Region | Regional Municipality of Durham Open Data Licence | durham.ca/regional-government/access-to-information/open-data (named by the portal's GTFS and GTFS-RT items) | "Contains public sector information made available under The Regional Municipality of Durham's Open Data Licence" (optional) |
| Kitchener-Waterloo | Region of Waterloo Open Data Licence | the Region's licence page linked from grt.ca/about-grt/open-data | "Contains information provided by the Regional Municipality of Waterloo under licence" (optional) |
| Kingston | City of Kingston Open Data Licence 1.0 | cityofkingston.ca/media/wtpgpkb0/gis_license_opendata.pdf (linked from the portal, named by its GTFS-RT items) | "Contains information licensed under the Open Data Licence – City of Kingston" |
| Brampton | "CC BY" (no version given) | the City's GeoHub items for the schedule and the real-time data; geohub.brampton.ca/pages/brampton-transit lists the feed addresses | the City of Brampton named |
| BC Transit (14 cities) | BC Transit Open Data Terms of Use | bctransit.com/open-data/terms-of-use: a limited, revocable, non-exclusive licence to use, reproduce and redistribute; BC Transit named as the source | "Data source: BC Transit" |

Open points: Brampton's portal gives no licence version; BC Transit's terms speak of its "GTFS Data" and are revocable;
Hamilton's feed addresses were taken from the catalogues (the host is the City's own `opendata.hamilton.ca`), the
portal item listing them was not read.

## Tested and skipped

Probed on 2026-12-12 from the build machine (in Europe) with the relay's User-Agent. "No answer" means the connection timed
out on HTTPS and on HTTP alike, so the host may only answer from North America; none was added, as the relay could not be
shown to reach it. "Catalogue only" means the feed itself was not requested: the row repeats what MobilityData's catalogue
or the Transitland atlas says, and is worth a real probe later.

| City / feed | Result | Why skipped |
|---|---|---|
| Greater Sudbury (GOVA) `sudbury.tmix.se/gtfs-realtime/vehiclepositions.pb` | live, 26 vehicles, 100 % matched against `sudbury.tmix.se/gtfs/gtfs.zip` | the City's open data portal publishes only the static GTFS (`greatersudbury.ca/image/opendata/gtfs.zip`, Open Data Licence); the real-time address is known only from Transitland, not shown as published or licensed by the City |
| York Region (YRT) `rtu.york.ca/gtfsrealtime/VehiclePositions` | live, 126 vehicles | static GTFS no longer downloadable (`yrt.ca/google/google_transit.zip` 404, now behind the form `forms.yrt.ca/YRT-GTFS-Data`) |
| Saskatoon `saskprdtmgtfs.sasktrpcloud.com/.../VehiclePositions.pb` (linked from transit.saskatoon.ca) | live, 38 vehicles | none of the three live trip ids checked is in the published static feed (`apps5.saskatoon.ca/data/gtfs/google_transit.zip` is the next period, 3 January 2027 on, ids from 1538000; live ids below). Try again after 3 January 2027 |
| Guelph `glphprdtmgtfs.glphtrpcloud.com/.../vehiclepositions.pb` | live, 34 vehicles | no licence on the City's portal items, static GTFS only as a Google Drive link |
| Saguenay (STS) `saguenay.tmix.se/gtfs-realtime/vehicleupdates.pb` | live, 18 vehicles | no licence found |
| Medicine Hat `medicinehat.tmix.se`, North Bay `northbay.tmix.se` | live, 9 and 6 vehicles | no licence found |
| Mississauga (MiWay) `www.miapp.ca/GTFS_RT/...` | no answer | unreachable |
| Barrie `www.myridebarrie.ca/gtfs/...` | no answer | unreachable |
| Burlington `opendata.burlington.ca/gtfs-rt/...` | no answer | unreachable |
| Thunder Bay `api.nextlift.ca/gtfs-realtime/...` | no answer | unreachable, no licence in the catalogue |
| Toronto `bustime.ttc.ca/gtfsrt/vehicles` | no answer | `gtfsrt.ttc.ca` used instead (integrated) |
| Calgary `transitdata.calgary.ca/ctransit/...` | no answer | the City's `data.calgary.ca` asset used instead (integrated) |
| London, Ontario `gtfs.ltconline.ca/Vehicle/VehiclePositions.pb` | answers on HTTP only (HTTPS: connection reset) | the registry takes HTTPS feeds only |
| Montreal (STM) `api.stm.info/pub/od/gtfs-rt/ic/v2` | catalogue only: API key in a header | key |
| Montreal region (exo, all sectors; RTL Longueuil) `exo.chrono-saeiv.com/api/opendata/v1/...` | catalogue only: token | key |
| Sherbrooke (STS) `exo.chrono-saeiv.com/.../STS/vehicleposition?token=...` | catalogue only: token in the address | key |
| Ottawa (OC Transpo) `nextrip-public-api.azure-api.net` | catalogue only: subscription key in a header | key |
| Vancouver (TransLink) `gtfsapi.translink.ca/v3` | catalogue only: API key | key |
| Quebec City (RTC), Gatineau (STO), Laval (STL), Lévis, Regina, Winnipeg, St. John's, Moncton, Fredericton, Oakville, Windsor, Red Deer, Lethbridge | catalogue only: static GTFS, no GTFS-RT address listed | not probed at the agencies' own sites |
| Belleville, Milton, Sarnia, Cornwall `metrolinx.tmix.se/gtfs-realtime-.../tripupdates.pb`; Wood Buffalo `rmwb-gtfsrt.civilia.ca`; La Pêche (Transcollines, a plain IP address over HTTP) | catalogue only | no licence in the catalogues, not probed |
| Rio de Janeiro `dados.mobilidade.rio/gtfs/realtime` (CC BY 4.0 per Transitland, keyless) | live, 143 vehicles, 40 of 44 distinct trip ids found in `dados.mobilidade.rio/gtfs/schedule` | the timetable is frequency based (`frequencies.txt` for 17 275 of 17 361 trips), which `scripts/transit.py` does not read: 143 vehicles share 44 trip ids, each a template without real departures, so a vehicle could not be placed on a real run. Mostly BRT. Needs frequency support in the build first |
| Belo Horizonte (BHTrans) `realtime4.mobilibus.com/web/4ch6j/vehicle-positions?accesskey=...` (published with CC BY on dados.pbh.gov.br) | HTTPS: no answer (published as HTTP) | access key in the address, HTTP only |
| Buenos Aires `apitransporte.buenosaires.gob.ar/colectivos/vehiclePositions` | 401 "Authentication denied" | needs credentials |
| Montevideo `api.montevideo.gub.uy/api/transportepublico/buses` | 403 | needs credentials |
| San José, Costa Rica: INCOFER `feeds.simovi.org/incofer/realtime/vehicle_positions.pb` (a guessed path beside the catalogue's static feed: 404), bUCR `databus.bucr.digital` (address from memory: no answer) | no reading | no feed found; INCOFER's real-time address, if any, is worth looking up |
| Mexico City, Bogotá, Santiago de Chile, São Paulo, Curitiba, Porto Alegre, Recife, Fortaleza, Brasília, Guadalajara, Monterrey, Medellín, Lima, Quito, Panama City | catalogue only: static GTFS (or nothing), no GTFS-RT address in either catalogue. The CKAN searches at datos.cdmx.gob.mx and datosabiertos.bogota.gov.co did not answer with JSON | not probed at the agencies' own sites; São Paulo (Olho Vivo), Curitiba (URBS) and Santiago (Red) are believed to need a registered token, unverified here |

Sources for discovery: MobilityData's catalogue (`sources.csv`: not one keyless GTFS-RT row for Latin America), the
Transitland atlas (DMFR files), and the official portals named above.
