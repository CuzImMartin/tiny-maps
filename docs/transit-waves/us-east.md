# Transit wave 3: USA East & Midwest

Manifest: `data/transit-waves/us-east.json`, compiled by `scripts/transit_registry.py`. Probed and built on 2026-12-12
(final live check 19:33 UTC, a Saturday afternoon/evening in the US). Every city reads its real time only through the
relay (`rt.via = "relay"`, `/raw/<id>`, `every` 30000 ms, `rt.every` 30 s, `fresh` 15 s); no browser-direct host.

How the numbers were made: the live `.pb` decoded with `site/rt.mjs` `tripUpdates()`, as the page does it. "Live" is
vehicles that name a trip and a position; "in box" is those not older than 120 s inside the city's bounds; "matched" is
those whose trip id is exactly `pre + i[n]` of `site/data/<slug>/rt-index.json`.

## Live cities (11, 9 raw feeds)

| Slug | Name | Operator | Modes | Licence (terms URL) | Static GTFS | Real time (VehiclePositions) | Live | In box | Matched | transit2 / rt-index |
|---|---|---|---|---|---|---|---|---|---|---|
| `st-louis` | St. Louis | Metro Transit St. Louis (Bi-State Development) | rail (MetroLink), bus | [GTFS Terms of Use](https://www.metrostlouis.org/developer-resources/): "non-exclusive, limited and revocable rights to use, reproduce, and redistribute" | https://www.metrostlouis.org/Transit/google_transit.zip | https://www.metrostlouis.org/RealTimeData/StlRealTimeVehicles.pb (`us-stl-metro`) | 89 | 39 | 39 (100%) | 400 KB / 109 KB |
| `cincinnati` | Cincinnati | Metro / SORTA | streetcar, bus | [Developer Data licence](https://www.go-metro.com/about/developer-data/): rights "to use, reproduce, and redistribute" | https://www.go-metro.com/uploads/GTFS/google_transit_info.zip | https://tmgtfsprd.sorttrpcloud.com/TMGTFSRealTimeWebService/vehicle/vehiclepositions.pb (`us-sorta`) | 104 | 81 | 81 (100%) | 885 KB / 156 KB |
| `hartford` | Hartford | CTtransit / CTDOT | bus | [GTFS Data Terms of Use](https://www.cttransit.com/about/developers/terms-of-use): free, "right to use, reproduce and redistribute" (see note 1) | https://www.cttransit.com/sites/default/files/gtfs/googlect_transit.zip | https://cttprdtmgtfs.ctttrpcloud.com/TMGTFSRealTimeWebService/Vehicle/VehiclePositions.pb (`us-cttransit`, shared) | 209 (statewide) | 76 | 75 (99%) | 858 KB / 163 KB |
| `new-haven` | New Haven | CTtransit / CTDOT | bus | as Hartford | as Hartford | `us-cttransit` (shared, no extra request) | 209 (statewide) | 39 | 39 (100%) | 538 KB / 113 KB |
| `stamford` | Stamford | CTtransit / CTDOT | bus | as Hartford | as Hartford | `us-cttransit` (shared, no extra request) | 209 (statewide) | 13 | 13 (100%) | 215 KB / 41 KB |
| `duluth` | Duluth | Duluth Transit Authority | bus | [Developer Terms of Use](https://www.duluthtransit.com/home/doing-business/developer-resources/): rights "to use, reproduce, and redistribute DTA Data" | https://duluthtransit.com/gtf/google_transit.zip | https://duluthtransit.com/gtfsrt/Vehicle/VehiclePositions.pb (`us-dta`) | 25 | 25 | 25 (100%) | 156 KB / 56 KB |
| `portland-maine` | Portland (Maine) | Greater Portland Transit District (Metro) | bus | [Developers](https://www.gpmetro.org/about-us/projects-initiatives/developers/): "Developers may use this data without further permission for the purposes of disseminating static and real-time information about Metro's transit system" | https://gtfs.gptd.cadavl.com/GPTD/GTFS/GTFS_GPTD.zip | https://gtfsrt.gptd.cadavl.com/ProfilGtfsRt2_0RSProducer-GPTD/VehiclePosition.pb (`us-gpmetro`) | 19 | 11 | 11 (100%) | 346 KB / 95 KB |
| `fairfax` | Fairfax County | Fairfax Connector (Fairfax County, Virginia) | bus | [Licence agreement to use transportation data](https://www.fairfaxcounty.gov/connector/bustracker/data) (GTFS and GTFS-RT, accepted by use, for "assisting mass transit users, promoting the use of mass transit services, and providing transportation-related information"; the required line "Visit fairfaxconnector.com for more information" with its link is the credit) | https://www.fairfaxcounty.gov/connector/sites/connector/files/Assets/connector_gtfs.zip | https://www.fairfaxcounty.gov/gtfsrt/vehicles (`us-fairfax`) | 92 | 51 | 51 (100%) | 563 KB / 95 KB |
| `new-york` | New York | MTA Long Island Rail Road | rail | [MTA data feeds terms and conditions](https://www.mta.info/developers/terms-and-conditions) (redistributed through our own server, credited as obtained from the MTA, see note 2) | https://rrgtfsfeeds.s3.amazonaws.com/gtfslirr.zip | https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/lirr%2Fgtfs-lirr (`us-mta-lirr`, positions and trip updates in one feed) | 50 | 16 | 15 (94%), and 142 of 155 trip updates | 538 KB / 40 KB |
| `durham` | Durham | GoDurham (City of Durham) | bus | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), stated on [GoDurham's developer resources](https://godurhamtransit.org/developer-resources/) (see note 3) | https://godurham.rideralerts.com/InfoPoint/GTFS-Zip.ashx | https://godurham.rideralerts.com/InfoPoint/GTFS-Realtime.ashx?Type=VehiclePosition (`us-godurham`) | 45 | 45 | 45 (100%) | 217 KB / 93 KB |
| `chapel-hill` | Chapel Hill | Chapel Hill Transit | bus | CC BY 3.0, same page as Durham (it lists Chapel Hill's feeds) | https://mychtransit.org/gtfs | https://mychtransit.org/gtfs-rt/vehiclepositions (`us-chtransit`) | 13 | 10 | 10 (100%) | 199 KB / 55 KB |

Reference week: `20261207`, except `st-louis`, `portland-maine`, `durham` and `new-york`, built from `20261212` on
(their calendars begin between 10 and 12 December 2026, so the Monday before has no service).

Notes

1. CTtransit's terms page (last updated 2013) words the licence as accepted through a form before downloading; the zip
   and the real-time feed themselves are served without key or login. The licence text names the "Trip Planning Data"
   (the schedule) only; for real time, https://www.cttransit.com/about/developers says "We encourage developers to
   create applications based on these data feeds to provide real-time information to transit riders", without a
   licence clause of its own. No use of CTtransit's trademarks is allowed (the credit is its name in text).
2. The MTA's terms (read in full) allow hosting the feed on a non-MTA server and handing it on from there (the relay
   does), forbid stating or implying an MTA licence or an MTA server, ask for a notice where the data may lag by more
   than a minute, and forbid calling it accurate, complete or timely: the credit says all of that. They also say to
   check "MTA's requirements for when you need a license from MTA in order to distribute your app"; those
   requirements were not found or read. The subway feeds are not used (see below).
3. GoDurham's page says: "License: Except as otherwise noted, the content of this section is licensed under the
   Creative Commons Attribution 3.0 License"; the section lists GoDurham's and Chapel Hill Transit's feeds (and Duke,
   GoCary, GoRaleigh, GoTriangle, NCSU). It also says "Before downloading, please agree to the Terms and Conditions"
   (https://godurhamtransit.org/terms-of-use/), which is a liability waiver for the agencies' ride-matching services
   and says nothing about data. Chapel Hill Transit is another agency than the page's host and has no terms page of
   its own that was found: its licence rests on this regional page alone.
4. New York's build: LIRR's `routes.txt` has no `route_short_name` column, which `scripts/transit.py` (line 157) reads
   without a fallback. The timetable was built from a temporary copy of the zip with that column added, empty; nothing
   else changed. A rebuild from the official zip fails with `KeyError: 'route_short_name'` until transit.py reads
   it with `r.get("route_short_name")`.
5. `python3 -I scripts/transit_registry.py --prepare` writes `feeds.json` and the three blocks, then ends with a
   `FileNotFoundError` in its size summary for a city not yet built. Harmless (the build needs only feeds.json), but
   its exit code is 1.
6. Several files are under the 0.5 MB target because the networks are small; none is near the 15 MB cap.

## Technically verified, licence not confirmed (not committed)

Keyless official feeds, built and matched on 2026-12-12 exactly as above, left out because no explicit data terms were
found (the user's decision: strict set only). Each needs only its terms confirmed, a manifest entry and a build.

| Slug | Operator | Static GTFS | VehiclePositions | In box / matched | Bounds used | Licence finding |
|---|---|---|---|---|---|---|
| `minneapolis` | Metro Transit (Twin Cities) | https://svc.metrotransit.org/mtgtfs/gtfs.zip (slow host: about 80 KB/s, 15 MB) | https://svc.metrotransit.org/mtgtfs/vehiclepositions.pb | 274 / 274 | [[-93.35, 44.88], [-93.05, 45.05]], week 20261212 | Official page https://svc.metrotransit.org/ publishes the feeds, no licence text on it |
| `louisville` | TARC | https://tarc.rideralerts.com/InfoPoint/gtfs-zip.ashx | https://tarc.rideralerts.com/InfoPoint/GTFS-realtime.ashx?Type=VehiclePosition | 45 / 45 | [[-85.87, 38.14], [-85.60, 38.32]] | https://www.ridetarc.org/developers/ lists the feeds, no licence text |
| `harrisburg` | Capital Area Transit (rabbittransit) | https://cat.rideralerts.com/InfoPoint/gtfs-zip.ashx | https://cat.rideralerts.com/InfoPoint/gtfs-realtime.ashx?type=vehicleposition | 12 / 12 | [[-76.95, 40.21], [-76.78, 40.33]] | https://www.rabbittransit.org/about/developer-resources/ lists the GTFS, no licence text |
| `des-moines` | DART | https://www.ridedart.com/gtfs/data/gtfsdata | https://www.ridedart.com/gtfs/real-time/vehicle-positions | 26 / 26 | [[-93.80, 41.52], [-93.53, 41.68]] | https://www.ridedart.com/open-data-policy-and-terms-use exists but answered HTTP 202 (bot challenge): not read |
| `detroit` | DDOT | https://www.detroitmi.gov/Portals/0/docs/deptoftransportation/pdfs/ddot_gtfs.zip | https://myddotbus.com/gtfsrt/vehicles | 114 / 114 | [[-83.29, 42.28], [-82.91, 42.45]] | No developer page or terms found |
| `fort-lauderdale` | Broward County Transit | https://www.arcgis.com/sharing/rest/content/items/acd9791dc1fd49a8aaeaab261dd61b89/data | https://myride2.broward.org/gtfsrealtime/api/vehiclepositions | 63 / 63 | [[-80.26, 26.05], [-80.09, 26.22]] | Only Broward County's general site terms (https://www.broward.org/Terms) |
| `grand-rapids` | The Rapid | https://connect.ridetherapid.org/InfoPoint/gtfs-zip.ashx | https://connect.ridetherapid.org/infopoint/GTFS-Realtime.ashx?Type=VehiclePosition | 42 / 42 | [[-85.78, 42.86], [-85.56, 43.03]] | None found |
| `knoxville` | KAT | https://knoxville.syncromatics.com/gtfs | https://knoxville.syncromatics.com/gtfs-rt/vehiclepositions | 26 / 26 | [[-84.05, 35.90], [-83.84, 36.05]] | City open-data page 404/403; katbus.com has general terms and a "GTFS Data" page, not read |
| `lincoln` | StarTran | https://startran.connexionz.net/rtt/public/resource/gtfs.zip | https://startran.connexionz.net/rtt/public/utility/gtfsrealtime.aspx/vehicleposition | 14 / 14 | [[-96.79, 40.73], [-96.60, 40.87]] | None found |
| `wichita` | Wichita Transit | https://bus.wichitatransit.org/InfoPoint/gtfs-zip.ashx | https://bus.wichitatransit.org/InfoPoint/GTFS-Realtime.ashx?Type=VehiclePosition | 16 / 16 | [[-97.44, 37.61], [-97.21, 37.75]] | Website answers 403 |
| `lexington` | Lextran | https://mystop.lextran.com/InfoPoint/gtfs-zip.ashx | https://mystop.lextran.com/InfoPoint/GTFS-Realtime.ashx?Type=VehiclePosition | 18 / 18 | [[-84.56, 37.97], [-84.42, 38.10]] | Website answers 403 |
| `baton-rouge` | CATS | https://cats.rideralerts.com/InfoPoint/gtfs-zip.ashx | https://cats.rideralerts.com/InfoPoint/gtfs-realtime.ashx?type=vehicleposition | 23 / 23 | [[-91.20, 30.35], [-91.00, 30.58]] | None found |
| `allentown` | LANta | https://realtimelanta.availtec.com/InfoPoint/GTFS-Zip.ashx | https://realtimelanta.availtec.com/InfoPoint/GTFS-Realtime.ashx?Type=VehiclePosition | 30 / 30 | [[-75.56, 40.56], [-75.33, 40.70]] | None found |
| `greenville` | Greenlink | https://gtfs.greenlink.cadavl.com/GTA/GTFS/GTFS_GTA.zip | https://gtfsrt.greenlink.cadavl.com/ProfilGtfsRt2_0RSProducer-GTA/VehiclePosition.pb | 12 / 12 | [[-82.46, 34.78], [-82.30, 34.90]], week 20261212 | None found |
| `daytona-beach` | Votran | https://realtimevotran.availtec.com/InfoPoint/gtfs-zip.ashx | https://realtimevotran.availtec.com/infopoint/GTFS-Realtime.ashx?&Type=VehiclePosition | 24 / 24 | [[-81.12, 29.10], [-80.95, 29.30]] | https://www.votran.org/documents-data/ offers the GTFS, no terms |
| `ithaca` | TCAT | https://s3.amazonaws.com/tcat-gtfs/tcat-ny-us.zip | https://realtimetcatbus.availtec.com/InfoPoint/GTFS-Realtime.ashx?&Type=VehiclePosition&serverid=0 | 13 / 13 | [[-76.56, 42.40], [-76.43, 42.50]] | None found |

## Tested & skipped

Discovery: MobilityData catalog `feeds_v2.csv` (122 keyless US East/Midwest VehiclePositions entries), plus agency URLs.

| City / agency | Result |
|---|---|
| New York subway (MTA `nyct%2Fgtfs`, `gtfs-ace`) | Keyless, but no positions and stop times without delays: `tripUpdates()` yields 0 vehicles, 0 trips. Skipped |
| New York: Metro-North (`mnr%2Fgtfs-mnr`) | Keyless and live (33 vehicles, 12 trip updates); not built, one raw feed per city and LIRR was taken |
| New York: NYC Ferry (connexionz) | Live over https (14 vessels); not built (ferries, route type 4; one raw feed per city) |
| New York: MTA buses, NJ Transit, PATH | No keyless real-time feed in the catalog (NJ Transit and PATH: static only there); not probed further |
| Washington: WMATA (bus, rail) | API key required (`api.wmata.com`) |
| Washington area: DC Streetcar, Alexandria DASH (Swiftly) | API key required. DASH's `realtime.prod.dash.obaweb.org` is listed keyless as trip updates, not probed |
| Washington area: Arlington Transit (ART) | `realtime.arlingtontransit.com`: connection failed from here (HTTP 000) |
| Washington area: MARC (MDOT MTA S3) | Reachable, 0 vehicles on a Saturday evening; VRE: 3 special trains only |
| Baltimore (MDOT MTA bus, light rail, metro) | Swiftly, API key required |
| Pittsburgh (PRT `truetime.portauthority.org`) | Connection times out from here (EU address), twice |
| Rochester (RTS `api.rgrta.com`) | Connection times out; the catalog URL also carries a key |
| Albany (CDTA `gtfs.cdta.org:8080`) | The catalog URL is http; the https attempt failed (HTTP 000) and the registry needs https |
| Buffalo (NFTA) | Static only in the catalog, no keyless real-time feed found |
| Providence (RIPTA `realtime.ripta.com:81`) | The catalog URL is http; the https attempt failed (HTTP 000) and the registry needs https |
| Springfield MA (PVTA) | Live (71 vehicles, InfoPoint ids `t514-b17E-...`), but pvta.com's GTFS has other trip ids (`4900964-H2601-...`) and `bustracker.pvta.com/InfoPoint/gtfs-zip.ashx` returns no zip. Swiftly's PVTA feed needs a key |
| Miami (Miami-Dade Transit) | Static only in the catalog, no keyless real-time feed found |
| Tri-Rail | Keyless, 3 trains; not built (one raw feed per city) |
| Orlando (LYNX `gtfsrt.golynx.com`) | Connection times out |
| Tampa (HART `api.tampa.onebusaway.org:8088`) | The catalog URL is http; the https attempt failed (HTTP 000) and the registry needs https |
| St. Petersburg (PSTA), Jacksonville (JTA) | No keyless real-time URL in the catalog (JTA: static only; "City of Jacksonville" there is Jacksonville, North Carolina) |
| Palm Beach (Palm Tran) | Real-time URL returns 404 |
| Sarasota (Breeze `tripsparkhost.com`) | Connection failed (HTTP 000) |
| Charlotte (CATS `gtfsrealtime.ridetransit.org`) | Answers, but not a protobuf feed (decoder: wire type 4) |
| Raleigh (GoRaleigh `goraleighlive.org`), GoTriangle (`tripsparkhost.com`) | Connection times out. Both are listed on GoDurham's CC BY 3.0 developer page (static: https://goraleigh.org/gr_gtfs), so only reachability is missing. GoCary is live but its trip ids are UUIDs, not built |
| Charleston (CARTA), Kansas City (KCATA), Detroit SMART and QLine | Swiftly, API key required |
| Richmond (GRTC) | Static only in the catalog, no keyless real-time feed found |
| Norfolk (HRT) | Static only; guessed real-time URL 404 |
| Nashville (WeGo `transitdata.nashvillemta.org`) | Connection failed (HTTP 000) |
| Memphis (MATA), New Orleans (RTA), Indianapolis (IndyGo), Ann Arbor (TheRide) | No keyless real-time URL found in the catalog |
| Chicago (CTA, Metra, Pace) | Metra: API key required; CTA and Pace: static only in the catalog, no keyless real-time feed found |
| Milwaukee (MCTS `realtime.ridemcts.com`) | Connection failed (HTTP 000) |
| Madison (Metro Transit) | Real time live (50 vehicles), but the static host `transitdata.cityofmadison.com` times out from here: no build |
| Cleveland (GCRTA vontascloud) | HTTP 403 |
| Columbus (COTA `realtime.cota.com`) | Connection times out |
| Akron (METRO RTA) | Live (44 vehicles, ids `t578-b44-sl1C`); yourmetrobus.org's GTFS has other ids (`2026FALL-MVS-...`), the InfoPoint zip is stale (ends 2026-08-22): 0 matches |
| Omaha (Metro) | Guessed real-time URL 503 |
| Lansing (CATA), Northern Kentucky (TANK), Jefferson Parish (JeT) | Connection times out |
| Gwinnett County (Ride Gwinnett) | Live (20 vehicles), static fetched; suburban Atlanta county, not built |
| Smaller live feeds seen, not built | Mobile AL (6), Norwalk CT (10), Housatonic CT (8), Champaign-Urbana (28, static URL 404), Minnesota Valley (404), Shreveport (500), Suffolk County NY (https attempt failed) |

Connection timeouts above were seen from a European address; the relay may see the same.
