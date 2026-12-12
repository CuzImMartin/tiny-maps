# Transit wave 6: Asia, Oceania, Middle East & Africa

Live public transport from keyless, openly licensed GTFS + GTFS-Realtime feeds. Compiled from `data/transit-waves/apac-mea.json` by `scripts/transit_registry.py`; every city reads its vehicles through the rail relay (`/raw/<id>`, on demand, one upstream request per 30 s at most, shared by all cities on the same feed).

Timetables were built with `scripts/transit.py <zip> <slug> 20261212` (the seven days from Saturday 12 December 2026: the Queensland and Adelaide feeds only begin on 11/12 December). "Live in bounds" is the number of vehicles with a trip id inside the city bounds in one reading of the feed, "matched" how many of those trip ids are in the city's `rt-index.json` (`pre + i[n]`), decoded with `site/rt.mjs` `tripUpdates()`. The readings were taken between 4 and 5 on a Sunday morning in Australia and at 2 in the night in Malaysia, hence the small numbers; the reading with the most matches is listed.

## Cities

| Slug | Name | Operator | Modes | Licence | Static GTFS | Realtime (VehiclePositions) | Relay id | Live in bounds | Matched trip ids | Checked (UTC) | transit2.json | rt-index.json |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `brisbane` | Brisbane | Translink | rail, bus | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://www.data.qld.gov.au/dataset/translink-real-time-data)) | https://gtfsrt.api.translink.com.au/GTFS/SEQ_GTFS.zip | https://gtfsrt.api.translink.com.au/api/realtime/SEQ/VehiclePositions | `au-qld-seq` | 34 | 33 (97 %) | 2026-12-12 18:22 | 2912 KB | 2448 KB |
| `cairns` | Cairns | Translink | bus | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://www.data.qld.gov.au/dataset/translink-real-time-data)) | https://gtfsrt.api.translink.com.au/GTFS/CNS_GTFS.zip | https://gtfsrt.api.translink.com.au/api/realtime/CNS/VehiclePositions | `au-qld-cns` | 2 | 2 (100 %) | 2026-12-12 18:46 | 216 KB | 81 KB |
| `adelaide` | Adelaide | Adelaide Metro | tram, rail, bus | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://data.sa.gov.au/data/dataset/https-gtfs-adelaidemetro-com-au)) | https://gtfs.adelaidemetro.com.au/v1/static/latest/google_transit.zip | https://gtfs.adelaidemetro.com.au/v1/realtime/vehicle_positions | `au-adelaide` | 6 | 6 (100 %) | 2026-12-12 18:23 | 2161 KB | 490 KB |
| `gold-coast` | Gold Coast | Translink | tram, rail, bus | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://www.data.qld.gov.au/dataset/translink-real-time-data)) | https://gtfsrt.api.translink.com.au/GTFS/SEQ_GTFS.zip | https://gtfsrt.api.translink.com.au/api/realtime/SEQ/VehiclePositions | `au-qld-seq` | 11 | 10 (91 %) | 2026-12-12 18:46 | 545 KB | 427 KB |
| `johor-bahru` | Johor Bahru | BAS.MY | bus | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://developer.data.gov.my/realtime-api/gtfs-realtime)) | https://api.data.gov.my/gtfs-static/mybas-johor | https://api.data.gov.my/gtfs-realtime/vehicle-position/mybas-johor/ | `my-johor` | 2 | 2 (100 %) | 2026-12-12 18:50 | 168 KB | 72 KB |

5 cities, 4 relay feeds, 9.3 MB of timetables and indexes.

## Built, but not verified live (not committed)

These passed the licence, keyless and build gates on 12 December 2026, but it was between 2 and 5 in the morning there, so the feeds had no vehicles with trip ids to match ("last reading": vehicles with a trip id in the whole feed / inside the bounds / matched). They are not in the manifest and their timetables are not in the repository. To finish one: add its entry to `data/transit-waves/apac-mea.json`, run `python3 -I scripts/transit_registry.py --prepare`, build it, and compare a daytime reading with its `rt-index.json`; keep it only if trip ids match.

| Slug | Name | Operator | Licence | Static GTFS | Realtime (VehiclePositions) | Relay id | Bounds | Built size (transit2 + rt-index) | Last reading |
|---|---|---|---|---|---|---|---|---|---|
| `sunshine-coast` | Sunshine Coast | Translink | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://www.data.qld.gov.au/dataset/translink-real-time-data)) | https://gtfsrt.api.translink.com.au/GTFS/SEQ_GTFS.zip | https://gtfsrt.api.translink.com.au/api/realtime/SEQ/VehiclePositions | `au-qld-seq` | `[[153.02, -26.76], [153.15, -26.61]]` | 175 + 135 KB | 53 / 0 / 0 at 18:24 UTC |
| `penang` | Penang | Rapid Penang | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://developer.data.gov.my/realtime-api/gtfs-realtime)) | https://api.data.gov.my/gtfs-static/prasarana?category=rapid-bus-penang | https://api.data.gov.my/gtfs-realtime/vehicle-position/prasarana?category=rapid-bus-penang | `my-penang` | `[[100.18, 5.25], [100.5, 5.49]]` | 546 + 108 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `melaka` | Melaka | BAS.MY | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://developer.data.gov.my/realtime-api/gtfs-realtime)) | https://api.data.gov.my/gtfs-static/mybas-melaka | https://api.data.gov.my/gtfs-realtime/vehicle-position/mybas-melaka/ | `my-melaka` | `[[102.17, 2.16], [102.33, 2.3]]` | 137 + 32 KB | 1 / 0 / 0 at 18:19 UTC (one bus, last heard 100 minutes before, outside the bounds, its trip id `0006_M17CWLMYMK_12582_1_P2_ALLDAY_1_4` not in the static feed of the day) |
| `kuching` | Kuching | BAS.MY | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://developer.data.gov.my/realtime-api/gtfs-realtime)) | https://api.data.gov.my/gtfs-static/mybas-kuching | https://api.data.gov.my/gtfs-realtime/vehicle-position/mybas-kuching/ | `my-kuching` | `[[110.27, 1.47], [110.43, 1.6]]` | 27 + 9 KB | one parked bus without a trip id (92 bytes) at 18:15 UTC |
| `alor-setar` | Alor Setar | BAS.MY | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://developer.data.gov.my/realtime-api/gtfs-realtime)) | https://api.data.gov.my/gtfs-static/mybas-alor-setar | https://api.data.gov.my/gtfs-realtime/vehicle-position/mybas-alor-setar/ | `my-alor-setar` | `[[100.3, 6.05], [100.45, 6.2]]` | 23 + 7 KB | eight parked buses without trip ids (730 bytes) at 18:15 UTC |
| `kangar` | Kangar | BAS.MY | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://developer.data.gov.my/realtime-api/gtfs-realtime)) | https://api.data.gov.my/gtfs-static/mybas-kangar | https://api.data.gov.my/gtfs-realtime/vehicle-position/mybas-kangar/ | `my-kangar` | `[[100.13, 6.38], [100.28, 6.5]]` | 18 + 5 KB | one parked bus without a trip id (80 bytes) at 18:15 UTC |
| `tokio` | Tokyo | Toei Bus | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://ckan.odpt.org/dataset/b_bus_gtfs_rt-toei)) | https://api-public.odpt.org/api/v4/files/Toei/data/ToeiBus-GTFS.zip | https://api-public.odpt.org/api/v4/gtfs/realtime/ToeiBus | `jp-toei-bus` | `[[139.68, 35.63], [139.85, 35.76]]` | 847 + 1200 KB | header-only feed (13 bytes) at 18:19 UTC |
| `kochi` | Kochi | Tosaden Traffic | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://ckan.odpt.org/dataset/odpt_tosaden_traffic_regularbus)) | https://api-public.odpt.org/api/v4/files/odpt/TosadenTraffic/Regularbus.zip?date=current | https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_TosadenTraffic_Regularbus_vehicle | `jp-kochi-tosaden` | `[[133.48, 33.52], [133.62, 33.6]]` | 298 + 47 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `aomori` | Aomori | Aomori City Bus | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://ckan.odpt.org/dataset/odpt_aomori_city_all_lines)) | https://api-public.odpt.org/api/v4/files/odpt/AomoriCity/AllLines.zip?date=current | https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_AomoriCity_AllLines_vehicle | `jp-aomori-city` | `[[140.68, 40.78], [140.82, 40.86]]` | 690 + 99 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `sendai` | Sendai | Sendai City Bus | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://ckan.odpt.org/dataset/odpt_sendai_municipal_bus_realtime_information)) | https://api-public.odpt.org/api/v4/files/odpt/SendaiMunicipal/bus_realtime_information.zip?date=current | https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_SendaiMunicipal_bus_realtime_information_vehicle | `jp-sendai-bus` | `[[140.8, 38.21], [140.95, 38.32]]` | 485 + 220 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `maebashi` | Maebashi | Nippon Chuo Bus | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://ckan.odpt.org/dataset/odpt_nippon_chuo_bus_maebashi_area)) | https://api-public.odpt.org/api/v4/files/odpt/NipponChuoBus/Maebashi_Area.zip?date=current | https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_NipponChuoBus_Maebashi_Area_vehicle | `jp-maebashi-ncb` | `[[139.0, 36.35], [139.13, 36.43]]` | 149 + 35 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `fukui` | Fukui | Keifuku Bus | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://ckan.odpt.org/dataset/odpt_keifuku_bus_keifuku_rosen)) | https://api-public.odpt.org/api/v4/files/odpt/KeifukuBus/keifuku_rosen.zip?date=current | https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_KeifukuBus_keifuku_rosen_vehicle | `jp-fukui-keifuku` | `[[136.16, 36.02], [136.29, 36.11]]` | 245 + 57 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `takasaki` | Takasaki | Gunma Bus | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://ckan.odpt.org/dataset/odpt_gunma_bus_all_lines)) | https://api-public.odpt.org/api/v4/files/odpt/GunmaBus/AllLines.zip?date=current | https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_GunmaBus_AllLines_vehicle | `jp-takasaki-gunmabus` | `[[138.95, 36.29], [139.07, 36.38]]` | 154 + 41 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `toyama` | Toyama | Toyama Chiho Railway | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) ([source](https://gtfs-data.jp/search?q=chitetsubus)) | https://api.gtfs-data.jp/v2/organizations/chitetsu/feeds/chitetsubus/files/feed.zip?rid=current | https://gtfs-rt-files.buscatch.jp/toyama/chitetsu/VehiclePositions.pb | `jp-toyama-chitetsu` | `[[137.16, 36.65], [137.28, 36.76]]` | 209 + 74 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `takaoka` | Takaoka | Kaetsuno Bus | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) ([source](https://gtfs-data.jp/search?q=kaetsunouippan)) | https://api.gtfs-data.jp/v2/organizations/kaetsunou/feeds/kaetsunouippan/files/feed.zip?rid=current | https://gtfs-rt-files.buscatch.jp/toyama/kaetsuno/VehiclePositions.pb | `jp-takaoka-kaetsuno` | `[[136.96, 36.71], [137.08, 36.8]]` | 105 + 26 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `kumamoto` | Kumamoto | Kumamoto Toshi Bus | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://gtfs-data.jp/search?q=kumamoto-toshibus)) | https://api.gtfs-data.jp/v2/organizations/kumamoto-toshibus/feeds/kumamoto-toshibus/files/feed.zip?rid=current | https://km.bus-vision.jp/realtime/toshibus_vpos_update.bin | `jp-kumamoto-toshibus` | `[[130.66, 32.75], [130.79, 32.84]]` | 185 + 94 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `nagano` | Nagano | Nagano City Bus | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://gtfs-data.jp/search?q=shiei_noriaibus)) | https://api.gtfs-data.jp/v2/organizations/naganocity/feeds/shiei_noriaibus/files/feed.zip?rid=current | https://realtime.gtfs.info/api/vehicle/F23EA2FD-DAB8-4E7D-AC4F-67E482555472 | `jp-nagano-city` | `[[138.05, 36.58], [138.26, 36.7]]` | 16 + 6 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `yokkaichi` | Yokkaichi | Mie Kotsu | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://gtfs-data.jp/search?q=sancoyokkaichi)) | https://api.gtfs-data.jp/v2/organizations/mie-kotsu/feeds/sancoyokkaichi/files/feed.zip?rid=current | https://bus-vision.jp/realtime/yokkaichi_vpos_update_v2.bin | `jp-mie-yokkaichi` | `[[136.55, 34.92], [136.67, 35.01]]` | 115 + 53 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `tsu` | Tsu | Mie Kotsu | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://gtfs-data.jp/search?q=sancochusei)) | https://api.gtfs-data.jp/v2/organizations/mie-kotsu/feeds/sancochusei/files/feed.zip?rid=current | https://bus-vision.jp/realtime/chusei_vpos_update_v2.bin | `jp-mie-chusei` | `[[136.45, 34.67], [136.56, 34.77]]` | 201 + 61 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `ise` | Ise | Mie Kotsu | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://gtfs-data.jp/search?q=sancoise)) | https://api.gtfs-data.jp/v2/organizations/mie-kotsu/feeds/sancoise/files/feed.zip?rid=current | https://bus-vision.jp/realtime/ise_vpos_update_v2.bin | `jp-mie-ise` | `[[136.65, 34.44], [136.78, 34.53]]` | 81 + 35 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `matsusaka` | Matsusaka | Mie Kotsu | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://gtfs-data.jp/search?q=sancomatsusaka)) | https://api.gtfs-data.jp/v2/organizations/mie-kotsu/feeds/sancomatsusaka/files/feed.zip?rid=current | https://bus-vision.jp/realtime/matsusaka_vpos_update_v2.bin | `jp-mie-matsusaka` | `[[136.47, 34.53], [136.58, 34.61]]` | 28 + 15 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `kuwana` | Kuwana | Mie Kotsu | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://gtfs-data.jp/search?q=sancokuwana)) | https://api.gtfs-data.jp/v2/organizations/mie-kotsu/feeds/sancokuwana/files/feed.zip?rid=current | https://bus-vision.jp/realtime/kuwana_vpos_update_v2.bin | `jp-mie-kuwana` | `[[136.62, 35.03], [136.73, 35.11]]` | 205 + 101 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `iga` | Iga | Mie Kotsu | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://gtfs-data.jp/search?q=sancoiga)) | https://api.gtfs-data.jp/v2/organizations/mie-kotsu/feeds/sancoiga/files/feed.zip?rid=current | https://bus-vision.jp/realtime/iga_vpos_update_v2.bin | `jp-mie-iga` | `[[136.08, 34.72], [136.19, 34.8]]` | 31 + 13 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `ichikawa` | Ichikawa | Keisei Bus Chiba West | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://ckan.odpt.org/dataset/odpt_keisei_transit_bus_all_lines)) | https://api-public.odpt.org/api/v4/files/odpt/KeiseiTransitBus/AllLines.zip?date=current | https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_KeiseiTransitBus_AllLines_vehicle | `jp-keisei-transit` | `[[139.88, 35.65], [139.95, 35.73]]` | 79 + 39 KB | header-only feed (13-15 bytes) at 18:15 UTC |
| `ipswich` | Ipswich | Translink | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) ([source](https://www.data.qld.gov.au/dataset/translink-real-time-data)) | https://gtfsrt.api.translink.com.au/GTFS/SEQ_GTFS.zip | https://gtfsrt.api.translink.com.au/api/realtime/SEQ/VehiclePositions | `au-qld-seq` | `[[152.7, -27.68], [152.82, -27.57]]` | 210 + 120 KB | 54 / 0 / 0 at 18:24 UTC; 5 of its trip ids in the SEQ TripUpdates reading of 18:22 UTC |

Notes for the follow-up:

- `sunshine-coast` and `ipswich` read the same feed and the same static GTFS as Brisbane and the Gold Coast (relay id `au-qld-seq`, no extra upstream request); their trip ids are of the same kind, and five of Ipswich's were already named in the SEQ TripUpdates feed. Only vehicles inside their bounds were missing before the first Sunday services.
- Malaysia: `penang` (Rapid Penang) was empty at night. `melaka` is an open risk: its only reading named a trip id of the Johor Bahru kind, but one that is not in the static feed of the day (0 matched in the whole feed), so its real-time and static ids may be of different versions. `kuching`, `alor-setar` and `kangar` listed parked buses without a trip id at night: check in the daytime whether their vehicles carry trip ids at all (`225_0_WE_1` style in the static feed) before keeping them.
- Japan: the ODPT feeds (`api-public.odpt.org`, CC BY 4.0) and the gtfs-data.jp feeds (CC BY 4.0 / CC0 1.0) were header-only at night. Toyama has a second feed for the trams (`chitetsu/chitetsushinaidensha`, `.../toyama/chitetsu_tram/VehiclePositions.pb`), Takaoka one for the Manyosen tram (`manyosen/manyosen`), Kumamoto three more bus operators (`kuma-bus`, `kumamotodentetsu-bus`, `sankobus` on `km.bus-vision.jp`): a city has one real-time feed, so the largest bus network was built.
- All were built with the reference week `20261212`; a later build should start from its own day.
- `python3 -I scripts/transit_registry.py --prepare` writes the four compiled files and then stops with a FileNotFoundError in its closing summary while a city's timetable does not exist yet: the build can go on after it (the script was not changed in this wave).

The entries as they were built, ready for the manifest (`raw` and `cities` of `data/transit-waves/apac-mea.json`):

<details><summary>Manifest entries of the 25 unverified cities</summary>

```json
{
 "raw": {
  "my-penang": {
   "credit": "Prasarana / Malaysia Open Data (data.gov.my)",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://api.data.gov.my/gtfs-realtime/vehicle-position/prasarana?category=rapid-bus-penang"
  },
  "my-melaka": {
   "credit": "BAS.MY (APAD) / Malaysia Open Data (data.gov.my)",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://api.data.gov.my/gtfs-realtime/vehicle-position/mybas-melaka/"
  },
  "my-kuching": {
   "credit": "BAS.MY (APAD) / Malaysia Open Data (data.gov.my)",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://api.data.gov.my/gtfs-realtime/vehicle-position/mybas-kuching/"
  },
  "my-alor-setar": {
   "credit": "BAS.MY (APAD) / Malaysia Open Data (data.gov.my)",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://api.data.gov.my/gtfs-realtime/vehicle-position/mybas-alor-setar/"
  },
  "my-kangar": {
   "credit": "BAS.MY (APAD) / Malaysia Open Data (data.gov.my)",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://api.data.gov.my/gtfs-realtime/vehicle-position/mybas-kangar/"
  },
  "jp-toei-bus": {
   "credit": "Bureau of Transportation, Tokyo Metropolitan Government / ODPT",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://api-public.odpt.org/api/v4/gtfs/realtime/ToeiBus"
  },
  "jp-kochi-tosaden": {
   "credit": "Tosaden Traffic / ODPT",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_TosadenTraffic_Regularbus_vehicle"
  },
  "jp-aomori-city": {
   "credit": "Aomori City Bus / ODPT",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_AomoriCity_AllLines_vehicle"
  },
  "jp-sendai-bus": {
   "credit": "Sendai City Transportation Bureau / ODPT",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_SendaiMunicipal_bus_realtime_information_vehicle"
  },
  "jp-maebashi-ncb": {
   "credit": "Nippon Chuo Bus / ODPT",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_NipponChuoBus_Maebashi_Area_vehicle"
  },
  "jp-fukui-keifuku": {
   "credit": "Keifuku Bus / ODPT",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_KeifukuBus_keifuku_rosen_vehicle"
  },
  "jp-takasaki-gunmabus": {
   "credit": "Gunma Bus / ODPT",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_GunmaBus_AllLines_vehicle"
  },
  "jp-toyama-chitetsu": {
   "credit": "Toyama Chiho Railway / gtfs-data.jp",
   "licence": "CC0 1.0",
   "every": 30000,
   "url": "https://gtfs-rt-files.buscatch.jp/toyama/chitetsu/VehiclePositions.pb"
  },
  "jp-takaoka-kaetsuno": {
   "credit": "Kaetsuno Bus / gtfs-data.jp",
   "licence": "CC0 1.0",
   "every": 30000,
   "url": "https://gtfs-rt-files.buscatch.jp/toyama/kaetsuno/VehiclePositions.pb"
  },
  "jp-kumamoto-toshibus": {
   "credit": "Kumamoto Toshi Bus / gtfs-data.jp",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://km.bus-vision.jp/realtime/toshibus_vpos_update.bin"
  },
  "jp-nagano-city": {
   "credit": "Nagano City / gtfs-data.jp",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://realtime.gtfs.info/api/vehicle/F23EA2FD-DAB8-4E7D-AC4F-67E482555472"
  },
  "jp-mie-yokkaichi": {
   "credit": "Mie Kotsu / gtfs-data.jp",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://bus-vision.jp/realtime/yokkaichi_vpos_update_v2.bin"
  },
  "jp-mie-chusei": {
   "credit": "Mie Kotsu / gtfs-data.jp",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://bus-vision.jp/realtime/chusei_vpos_update_v2.bin"
  },
  "jp-mie-ise": {
   "credit": "Mie Kotsu / gtfs-data.jp",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://bus-vision.jp/realtime/ise_vpos_update_v2.bin"
  },
  "jp-mie-matsusaka": {
   "credit": "Mie Kotsu / gtfs-data.jp",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://bus-vision.jp/realtime/matsusaka_vpos_update_v2.bin"
  },
  "jp-mie-kuwana": {
   "credit": "Mie Kotsu / gtfs-data.jp",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://bus-vision.jp/realtime/kuwana_vpos_update_v2.bin"
  },
  "jp-mie-iga": {
   "credit": "Mie Kotsu / gtfs-data.jp",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://bus-vision.jp/realtime/iga_vpos_update_v2.bin"
  },
  "jp-keisei-transit": {
   "credit": "Keisei Bus Chiba West / ODPT",
   "licence": "CC BY 4.0",
   "every": 30000,
   "url": "https://api-public.odpt.org/api/v4/gtfs/realtime/odpt_KeiseiTransitBus_AllLines_vehicle"
  }
 },
 "cities": {
  "sunshine-coast": {
   "name": "Sunshine Coast",
   "tz": "Australia/Brisbane",
   "page": "world",
   "start": [
    153.091,
    -26.652
   ],
   "zoom": 15.4,
   "bounds": [
    [
     153.02,
     -26.76
    ],
    [
     153.15,
     -26.61
    ]
   ],
   "gtfs": "https://gtfsrt.api.translink.com.au/GTFS/SEQ_GTFS.zip",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Translink, Queensland Government, CC BY 4.0",
   "creditUrl": "https://www.data.qld.gov.au/dataset/translink-real-time-data",
   "colours": {
    "bus": "#0091D2"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/au-qld-seq",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Sunshine Coast as a 3D map with a video game look: Translink's buses move where they really are, live from Translink's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Translink"
  },
  "penang": {
   "name": "Penang",
   "tz": "Asia/Kuala_Lumpur",
   "page": "world",
   "start": [
    100.3354,
    5.4141
   ],
   "zoom": 15.4,
   "bounds": [
    [
     100.18,
     5.25
    ],
    [
     100.5,
     5.49
    ]
   ],
   "gtfs": "https://api.data.gov.my/gtfs-static/prasarana?category=rapid-bus-penang",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Prasarana / Malaysia Open Data (data.gov.my), CC BY 4.0",
   "creditUrl": "https://developer.data.gov.my/realtime-api/gtfs-realtime",
   "colours": {
    "bus": "#D71920"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/my-penang",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Penang as a 3D map with a video game look: Rapid Penang's buses move where they really are, live from Malaysia's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Rapid Penang"
  },
  "melaka": {
   "name": "Melaka",
   "tz": "Asia/Kuala_Lumpur",
   "page": "world",
   "start": [
    102.2501,
    2.196
   ],
   "zoom": 15.4,
   "bounds": [
    [
     102.17,
     2.16
    ],
    [
     102.33,
     2.3
    ]
   ],
   "gtfs": "https://api.data.gov.my/gtfs-static/mybas-melaka",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "BAS.MY (APAD) / Malaysia Open Data (data.gov.my), CC BY 4.0",
   "creditUrl": "https://developer.data.gov.my/realtime-api/gtfs-realtime",
   "colours": {
    "bus": "#0057B8"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/my-melaka",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Melaka as a 3D map with a video game look: the BAS.MY buses move where they really are, live from Malaysia's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "BAS.MY"
  },
  "kuching": {
   "name": "Kuching",
   "tz": "Asia/Kuching",
   "page": "world",
   "start": [
    110.344,
    1.558
   ],
   "zoom": 15.4,
   "bounds": [
    [
     110.27,
     1.47
    ],
    [
     110.43,
     1.6
    ]
   ],
   "gtfs": "https://api.data.gov.my/gtfs-static/mybas-kuching",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "BAS.MY (APAD) / Malaysia Open Data (data.gov.my), CC BY 4.0",
   "creditUrl": "https://developer.data.gov.my/realtime-api/gtfs-realtime",
   "colours": {
    "bus": "#0057B8"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/my-kuching",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Kuching as a 3D map with a video game look: the BAS.MY buses move where they really are, live from Malaysia's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "BAS.MY"
  },
  "alor-setar": {
   "name": "Alor Setar",
   "tz": "Asia/Kuala_Lumpur",
   "page": "world",
   "start": [
    100.3685,
    6.121
   ],
   "zoom": 15.4,
   "bounds": [
    [
     100.3,
     6.05
    ],
    [
     100.45,
     6.2
    ]
   ],
   "gtfs": "https://api.data.gov.my/gtfs-static/mybas-alor-setar",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "BAS.MY (APAD) / Malaysia Open Data (data.gov.my), CC BY 4.0",
   "creditUrl": "https://developer.data.gov.my/realtime-api/gtfs-realtime",
   "colours": {
    "bus": "#0057B8"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/my-alor-setar",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Alor Setar as a 3D map with a video game look: the BAS.MY buses move where they really are, live from Malaysia's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "BAS.MY"
  },
  "kangar": {
   "name": "Kangar",
   "tz": "Asia/Kuala_Lumpur",
   "page": "world",
   "start": [
    100.1986,
    6.4414
   ],
   "zoom": 15.4,
   "bounds": [
    [
     100.13,
     6.38
    ],
    [
     100.28,
     6.5
    ]
   ],
   "gtfs": "https://api.data.gov.my/gtfs-static/mybas-kangar",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "BAS.MY (APAD) / Malaysia Open Data (data.gov.my), CC BY 4.0",
   "creditUrl": "https://developer.data.gov.my/realtime-api/gtfs-realtime",
   "colours": {
    "bus": "#0057B8"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/my-kangar",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Kangar as a 3D map with a video game look: the BAS.MY buses move where they really are, live from Malaysia's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "BAS.MY"
  },
  "tokio": {
   "name": "Tokyo",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    139.7671,
    35.6812
   ],
   "zoom": 15.4,
   "bounds": [
    [
     139.68,
     35.63
    ],
    [
     139.85,
     35.76
    ]
   ],
   "gtfs": "https://api-public.odpt.org/api/v4/files/Toei/data/ToeiBus-GTFS.zip",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Toei Bus / Public Transportation Open Data Center (ODPT), CC BY 4.0",
   "creditUrl": "https://ckan.odpt.org/dataset/b_bus_gtfs_rt-toei",
   "colours": {
    "bus": "#00A04B"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-toei-bus",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Tokyo as a 3D map with a video game look: Toei Bus's buses move where they really are, live from Toei Bus's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Toei Bus"
  },
  "kochi": {
   "name": "Kochi",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    133.5436,
    33.567
   ],
   "zoom": 15.4,
   "bounds": [
    [
     133.48,
     33.52
    ],
    [
     133.62,
     33.6
    ]
   ],
   "gtfs": "https://api-public.odpt.org/api/v4/files/odpt/TosadenTraffic/Regularbus.zip?date=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Tosaden Traffic / Public Transportation Open Data Center (ODPT), CC BY 4.0",
   "creditUrl": "https://ckan.odpt.org/dataset/odpt_tosaden_traffic_regularbus",
   "colours": {
    "bus": "#F08300"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-kochi-tosaden",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Kochi as a 3D map with a video game look: Tosaden Traffic's buses move where they really are, live from Tosaden Traffic's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Tosaden Traffic"
  },
  "aomori": {
   "name": "Aomori",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    140.7346,
    40.829
   ],
   "zoom": 15.4,
   "bounds": [
    [
     140.68,
     40.78
    ],
    [
     140.82,
     40.86
    ]
   ],
   "gtfs": "https://api-public.odpt.org/api/v4/files/odpt/AomoriCity/AllLines.zip?date=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Aomori City Bus / Public Transportation Open Data Center (ODPT), CC BY 4.0",
   "creditUrl": "https://ckan.odpt.org/dataset/odpt_aomori_city_all_lines",
   "colours": {
    "bus": "#0068B7"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-aomori-city",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Aomori as a 3D map with a video game look: Aomori City Bus's buses move where they really are, live from Aomori City Bus's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Aomori City Bus"
  },
  "sendai": {
   "name": "Sendai",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    140.8824,
    38.2601
   ],
   "zoom": 15.4,
   "bounds": [
    [
     140.8,
     38.21
    ],
    [
     140.95,
     38.32
    ]
   ],
   "gtfs": "https://api-public.odpt.org/api/v4/files/odpt/SendaiMunicipal/bus_realtime_information.zip?date=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Sendai City Bus / Public Transportation Open Data Center (ODPT), CC BY 4.0",
   "creditUrl": "https://ckan.odpt.org/dataset/odpt_sendai_municipal_bus_realtime_information",
   "colours": {
    "bus": "#00833E"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-sendai-bus",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Sendai as a 3D map with a video game look: Sendai City Bus's buses move where they really are, live from Sendai City Bus's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Sendai City Bus"
  },
  "maebashi": {
   "name": "Maebashi",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    139.0734,
    36.3833
   ],
   "zoom": 15.4,
   "bounds": [
    [
     139.0,
     36.35
    ],
    [
     139.13,
     36.43
    ]
   ],
   "gtfs": "https://api-public.odpt.org/api/v4/files/odpt/NipponChuoBus/Maebashi_Area.zip?date=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Nippon Chuo Bus / Public Transportation Open Data Center (ODPT), CC BY 4.0",
   "creditUrl": "https://ckan.odpt.org/dataset/odpt_nippon_chuo_bus_maebashi_area",
   "colours": {
    "bus": "#D7003A"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-maebashi-ncb",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Maebashi as a 3D map with a video game look: Nippon Chuo Bus's buses move where they really are, live from Nippon Chuo Bus's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Nippon Chuo Bus"
  },
  "fukui": {
   "name": "Fukui",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    136.2236,
    36.062
   ],
   "zoom": 15.4,
   "bounds": [
    [
     136.16,
     36.02
    ],
    [
     136.29,
     36.11
    ]
   ],
   "gtfs": "https://api-public.odpt.org/api/v4/files/odpt/KeifukuBus/keifuku_rosen.zip?date=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Keifuku Bus / Public Transportation Open Data Center (ODPT), CC BY 4.0",
   "creditUrl": "https://ckan.odpt.org/dataset/odpt_keifuku_bus_keifuku_rosen",
   "colours": {
    "bus": "#E60012"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-fukui-keifuku",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Fukui as a 3D map with a video game look: Keifuku Bus's buses move where they really are, live from Keifuku Bus's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Keifuku Bus"
  },
  "takasaki": {
   "name": "Takasaki",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    139.0127,
    36.3219
   ],
   "zoom": 15.4,
   "bounds": [
    [
     138.95,
     36.29
    ],
    [
     139.07,
     36.38
    ]
   ],
   "gtfs": "https://api-public.odpt.org/api/v4/files/odpt/GunmaBus/AllLines.zip?date=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Gunma Bus / Public Transportation Open Data Center (ODPT), CC BY 4.0",
   "creditUrl": "https://ckan.odpt.org/dataset/odpt_gunma_bus_all_lines",
   "colours": {
    "bus": "#E95513"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-takasaki-gunmabus",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Takasaki as a 3D map with a video game look: Gunma Bus's buses move where they really are, live from Gunma Bus's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Gunma Bus"
  },
  "toyama": {
   "name": "Toyama",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    137.2137,
    36.7013
   ],
   "zoom": 15.4,
   "bounds": [
    [
     137.16,
     36.65
    ],
    [
     137.28,
     36.76
    ]
   ],
   "gtfs": "https://api.gtfs-data.jp/v2/organizations/chitetsu/feeds/chitetsubus/files/feed.zip?rid=current",
   "modes": [
    3
   ],
   "licence": "CC0 1.0",
   "licenceUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
   "credit": "Toyama Chiho Railway / GTFS Data Repository (gtfs-data.jp), CC0 1.0",
   "creditUrl": "https://gtfs-data.jp/search?q=chitetsubus",
   "colours": {
    "bus": "#E60012"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-toyama-chitetsu",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Toyama as a 3D map with a video game look: Toyama Chiho Railway's buses move where they really are, live from Toyama Chiho Railway's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Toyama Chiho Railway"
  },
  "takaoka": {
   "name": "Takaoka",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    137.0116,
    36.7417
   ],
   "zoom": 15.4,
   "bounds": [
    [
     136.96,
     36.71
    ],
    [
     137.08,
     36.8
    ]
   ],
   "gtfs": "https://api.gtfs-data.jp/v2/organizations/kaetsunou/feeds/kaetsunouippan/files/feed.zip?rid=current",
   "modes": [
    3
   ],
   "licence": "CC0 1.0",
   "licenceUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
   "credit": "Kaetsuno Bus / GTFS Data Repository (gtfs-data.jp), CC0 1.0",
   "creditUrl": "https://gtfs-data.jp/search?q=kaetsunouippan",
   "colours": {
    "bus": "#0068B7"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-takaoka-kaetsuno",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Takaoka as a 3D map with a video game look: Kaetsuno Bus's buses move where they really are, live from Kaetsuno Bus's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Kaetsuno Bus"
  },
  "kumamoto": {
   "name": "Kumamoto",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    130.7079,
    32.8032
   ],
   "zoom": 15.4,
   "bounds": [
    [
     130.66,
     32.75
    ],
    [
     130.79,
     32.84
    ]
   ],
   "gtfs": "https://api.gtfs-data.jp/v2/organizations/kumamoto-toshibus/feeds/kumamoto-toshibus/files/feed.zip?rid=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Kumamoto Toshi Bus / GTFS Data Repository (gtfs-data.jp), CC BY 4.0",
   "creditUrl": "https://gtfs-data.jp/search?q=kumamoto-toshibus",
   "colours": {
    "bus": "#009944"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-kumamoto-toshibus",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Kumamoto as a 3D map with a video game look: Kumamoto Toshi Bus's buses move where they really are, live from Kumamoto Toshi Bus's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Kumamoto Toshi Bus"
  },
  "nagano": {
   "name": "Nagano",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    138.1881,
    36.6431
   ],
   "zoom": 15.4,
   "bounds": [
    [
     138.05,
     36.58
    ],
    [
     138.26,
     36.7
    ]
   ],
   "gtfs": "https://api.gtfs-data.jp/v2/organizations/naganocity/feeds/shiei_noriaibus/files/feed.zip?rid=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Nagano City Bus / GTFS Data Repository (gtfs-data.jp), CC BY 4.0",
   "creditUrl": "https://gtfs-data.jp/search?q=shiei_noriaibus",
   "colours": {
    "bus": "#D7003A"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-nagano-city",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Nagano as a 3D map with a video game look: Nagano City Bus's buses move where they really are, live from Nagano City Bus's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Nagano City Bus"
  },
  "yokkaichi": {
   "name": "Yokkaichi",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    136.6186,
    34.9665
   ],
   "zoom": 15.4,
   "bounds": [
    [
     136.55,
     34.92
    ],
    [
     136.67,
     35.01
    ]
   ],
   "gtfs": "https://api.gtfs-data.jp/v2/organizations/mie-kotsu/feeds/sancoyokkaichi/files/feed.zip?rid=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Mie Kotsu / GTFS Data Repository (gtfs-data.jp), CC BY 4.0",
   "creditUrl": "https://gtfs-data.jp/search?q=sancoyokkaichi",
   "colours": {
    "bus": "#1B7F3B"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-mie-yokkaichi",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Yokkaichi as a 3D map with a video game look: Mie Kotsu's buses move where they really are, live from Mie Kotsu's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Mie Kotsu"
  },
  "tsu": {
   "name": "Tsu",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    136.5086,
    34.7303
   ],
   "zoom": 15.4,
   "bounds": [
    [
     136.45,
     34.67
    ],
    [
     136.56,
     34.77
    ]
   ],
   "gtfs": "https://api.gtfs-data.jp/v2/organizations/mie-kotsu/feeds/sancochusei/files/feed.zip?rid=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Mie Kotsu / GTFS Data Repository (gtfs-data.jp), CC BY 4.0",
   "creditUrl": "https://gtfs-data.jp/search?q=sancochusei",
   "colours": {
    "bus": "#1B7F3B"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-mie-chusei",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Tsu as a 3D map with a video game look: Mie Kotsu's buses move where they really are, live from Mie Kotsu's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Mie Kotsu"
  },
  "ise": {
   "name": "Ise",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    136.7093,
    34.4913
   ],
   "zoom": 15.4,
   "bounds": [
    [
     136.65,
     34.44
    ],
    [
     136.78,
     34.53
    ]
   ],
   "gtfs": "https://api.gtfs-data.jp/v2/organizations/mie-kotsu/feeds/sancoise/files/feed.zip?rid=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Mie Kotsu / GTFS Data Repository (gtfs-data.jp), CC BY 4.0",
   "creditUrl": "https://gtfs-data.jp/search?q=sancoise",
   "colours": {
    "bus": "#1B7F3B"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-mie-ise",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Ise as a 3D map with a video game look: Mie Kotsu's buses move where they really are, live from Mie Kotsu's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Mie Kotsu"
  },
  "matsusaka": {
   "name": "Matsusaka",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    136.5352,
    34.5776
   ],
   "zoom": 15.4,
   "bounds": [
    [
     136.47,
     34.53
    ],
    [
     136.58,
     34.61
    ]
   ],
   "gtfs": "https://api.gtfs-data.jp/v2/organizations/mie-kotsu/feeds/sancomatsusaka/files/feed.zip?rid=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Mie Kotsu / GTFS Data Repository (gtfs-data.jp), CC BY 4.0",
   "creditUrl": "https://gtfs-data.jp/search?q=sancomatsusaka",
   "colours": {
    "bus": "#1B7F3B"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-mie-matsusaka",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Matsusaka as a 3D map with a video game look: Mie Kotsu's buses move where they really are, live from Mie Kotsu's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Mie Kotsu"
  },
  "kuwana": {
   "name": "Kuwana",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    136.6838,
    35.0668
   ],
   "zoom": 15.4,
   "bounds": [
    [
     136.62,
     35.03
    ],
    [
     136.73,
     35.11
    ]
   ],
   "gtfs": "https://api.gtfs-data.jp/v2/organizations/mie-kotsu/feeds/sancokuwana/files/feed.zip?rid=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Mie Kotsu / GTFS Data Repository (gtfs-data.jp), CC BY 4.0",
   "creditUrl": "https://gtfs-data.jp/search?q=sancokuwana",
   "colours": {
    "bus": "#1B7F3B"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-mie-kuwana",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Kuwana as a 3D map with a video game look: Mie Kotsu's buses move where they really are, live from Mie Kotsu's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Mie Kotsu"
  },
  "iga": {
   "name": "Iga",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    136.1298,
    34.7686
   ],
   "zoom": 15.4,
   "bounds": [
    [
     136.08,
     34.72
    ],
    [
     136.19,
     34.8
    ]
   ],
   "gtfs": "https://api.gtfs-data.jp/v2/organizations/mie-kotsu/feeds/sancoiga/files/feed.zip?rid=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Mie Kotsu / GTFS Data Repository (gtfs-data.jp), CC BY 4.0",
   "creditUrl": "https://gtfs-data.jp/search?q=sancoiga",
   "colours": {
    "bus": "#1B7F3B"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-mie-iga",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Iga as a 3D map with a video game look: Mie Kotsu's buses move where they really are, live from Mie Kotsu's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Mie Kotsu"
  },
  "ichikawa": {
   "name": "Ichikawa",
   "tz": "Asia/Tokyo",
   "page": "world",
   "start": [
    139.9247,
    35.6906
   ],
   "zoom": 15.4,
   "bounds": [
    [
     139.88,
     35.65
    ],
    [
     139.95,
     35.73
    ]
   ],
   "gtfs": "https://api-public.odpt.org/api/v4/files/odpt/KeiseiTransitBus/AllLines.zip?date=current",
   "modes": [
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Keisei Bus Chiba West / Public Transportation Open Data Center (ODPT), CC BY 4.0",
   "creditUrl": "https://ckan.odpt.org/dataset/odpt_keisei_transit_bus_all_lines",
   "colours": {
    "bus": "#0B3D91"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/jp-keisei-transit",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Ichikawa as a 3D map with a video game look: Keisei Bus Chiba West's buses move where they really are, live from Keisei Bus Chiba West's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Keisei Bus Chiba West"
  },
  "ipswich": {
   "name": "Ipswich",
   "tz": "Australia/Brisbane",
   "page": "world",
   "start": [
    152.7609,
    -27.6161
   ],
   "zoom": 15.4,
   "bounds": [
    [
     152.7,
     -27.68
    ],
    [
     152.82,
     -27.57
    ]
   ],
   "gtfs": "https://gtfsrt.api.translink.com.au/GTFS/SEQ_GTFS.zip",
   "modes": [
    2,
    3
   ],
   "licence": "CC BY 4.0",
   "licenceUrl": "https://creativecommons.org/licenses/by/4.0/",
   "credit": "Translink, Queensland Government, CC BY 4.0",
   "creditUrl": "https://www.data.qld.gov.au/dataset/translink-real-time-data",
   "colours": {
    "bus": "#0091D2",
    "rail": "#E0261B"
   },
   "rt": {
    "kind": "gtfsrt",
    "via": "relay",
    "relay": "/raw/au-qld-seq",
    "every": 30,
    "fresh": 15
   },
   "deps": true,
   "desc": "Ipswich as a 3D map with a video game look: Translink's trains and buses move where they really are, live from Translink's open data. Places, routes and the whole world around it. A map from OpenStreetMap.",
   "source": "Translink"
  }
 }
}
```

</details>

## Tested & skipped

Probed on 12 December 2026 (evening UTC) with the relay's User-Agent. Nothing below is in the manifest.

### Needs an API key or a registration (not keyless)

| Place | Source | Result |
|---|---|---|
| Auckland | Auckland Transport `api.at.govt.nz/realtime/legacy/*` | 401 without a subscription key |
| Wellington | Metlink `api.opendata.metlink.org.nz/v1/gtfs-rt/*` | 403 without `x-api-key` |
| Christchurch | Metro `apis.metroinfo.co.nz/rti/gtfsrt/v1/*` | 401 without a subscription key |
| Canberra (buses) | `transport.api.act.gov.au/gtfs/data/gtfs/v2/*` | 401 without a key |
| Sydney / NSW | `api.transport.nsw.gov.au/v1/gtfs/*` | 401 without an API key |
| Melbourne / Victoria | `api.opendata.transport.vic.gov.au/.../gtfs/realtime/v1/*` | 401 without a key |
| Singapore | LTA DataMall | 403 without `AccountKey` (`singapur` and `singapore` are also the country page's slugs) |
| Taipei, Kaohsiung, Taichung | TDX `tdx.transportdata.tw` | 401 without a token; Taichung's catalogued hosts (`tcgtfs.maxwin.com.tw:18300`, `gtfs.taichung.gov.tw`) did not answer |
| Seoul, Busan | `apis.data.go.kr` | 401 without a service key |
| Delhi | Open Transit Data `otd.delhi.gov.in` | 410 / key required |
| Japan, ODPT operators under the "Public Transportation Open Data Basic License" (Yokohama municipal bus and subway, Tokyo Metro, Kyoto Bus, Kawasaki, Akita, Hakodate, Matsue, Iyotetsu / Matsuyama, Shimoden and Uno Bus / Okayama, Kanto Bus, Keio, JR East, Tobu and others; 30 datasets) | `api.odpt.org` | consumer key required and not an open licence; only the CC BY 4.0 datasets are on the keyless `api-public.odpt.org` |

### Keyless, but no usable GTFS-Realtime

| Place | Source | Result |
|---|---|---|
| Canberra light rail | `files.transport.act.gov.au/feeds/lightrail.pb` (MobilityData 1423) | 403 for the relay's User-Agent, static `google_transit_lr.zip` 403 too; not worked around |
| Darwin, Alice Springs | data.nt.gov.au | static GTFS only (CC BY), no real time |
| Hobart, Perth | Metro Tasmania, Transperth | no public keyless GTFS-Realtime found |
| Dunedin, Queenstown | Otago Regional Council `orc.govt.nz/transit/google_transit.zip` | static only |
| Kuantan | `api.data.gov.my` `prasarana?category=rapid-bus-kuantan` | 404: the category does not exist (valid: rapid-bus-kl, rapid-bus-mrtfeeder, rapid-bus-penang, rapid-rail-kl) |
| Kota Bharu, Kuala Terengganu | `api.data.gov.my/gtfs-static/mybas-kota-bharu`, `mybas-kuala-terengganu` | the static zips are empty shells (1.2 KB, no routes), so no timetable to match |
| Ipoh, Seremban | `mybas-ipoh`, `mybas-seremban-a`, `mybas-seremban-b` | calendar.txt covers a single day (20261213..20261213): a week's timetable cannot be built from it honestly; Seremban is also split over two feeds |
| KTMB | `api.data.gov.my/gtfs-realtime/vehicle-position/ktmb`, `gtfs-static/ktmb` | not tested further: keyless and CC BY 4.0, the static feed has 379 trips (ids like `1004`), the real-time feed was header-only at night. A country-wide railway, not a city of its own: Kuala Lumpur (already live, not this wave) would be its place |
| Kuala Lumpur MRT feeder buses, Rapid Rail | `prasarana?category=rapid-bus-mrtfeeder`, `rapid-rail-kl` | Kuala Lumpur is already live (not this wave's); rapid-rail-kl has no real-time feed (404) |
| Hong Kong | data.gov.hk (KMB, Citybus, MTR) | JSON arrival APIs only, no GTFS-Realtime (the slug would also collide with the country page `hongkong`) |
| Israel (Tel Aviv, Jerusalem, Haifa) | Ministry of Transport `gtfs.mot.gov.il` | static GTFS only; real time is SIRI with a registered key, Open Bus Stride is a third-party JSON API |
| Istanbul, Ankara, Izmir, Antalya, Konya | municipal open data | no keyless GTFS-Realtime (MobilityData lists 26 Turkish static feeds, none with real time) |
| Dubai, Abu Dhabi | RTA open data | static only / registration |
| Cape Town, Johannesburg | MyCiTi, Gautrain | no GTFS-Realtime |
| Jakarta, Bangkok, Manila, Bengaluru, Kochi (India) | MobilityData catalogue | static feeds only, no keyless real time |
| Colombo | "Lanka Metro Transit" `api.transit.seyone.dev` (MobilityData 3487-3489) | not an official operator feed, and empty |
| Okayama | Ryobi and Okaden `loc.bus-vision.jp` | feeds answer, but no licence statement could be found: not integrated |
| Kumagaya | `kumagaya.bus-go.com` | http only (the relay reads https only) |
| Sapporo, Nagoya, Osaka, Kobe, Kyoto, Fukuoka, Hiroshima, Kanazawa, Naha, Takamatsu, Akita, Morioka | gtfs-data.jp, ODPT | no keyless, openly licensed GTFS-Realtime found in either catalogue (Nagoya has only the small SRT line; Yanbaru Express is an intercity coach) |

### Not determined (probe again in service hours)

| Place | Source | Result |
|---|---|---|
| Townsville, Toowoomba, Mackay, Rockhampton, Bundaberg, Maryborough-Hervey Bay, Gladstone | Translink `gtfsrt.api.translink.com.au/api/realtime/<TSV,TWB,MKY,RKY,BUN,MHB,GLT>/VehiclePositions` and `/TripUpdates` (static: `GTFS/<code>_GTFS.zip`, CC BY 4.0) | 200, but header-only (15 bytes) at 4-5 on a Sunday morning: not determinable at night. Only SEQ and Cairns are listed as real time on data.qld.gov.au, so these may stay empty |
| Hamilton / Waikato, Tauranga | BUSIT, Baybus | not tested: no documented keyless GTFS-Realtime endpoint found (none in the MobilityData catalogue), only guessed addresses tried |

### Keyless and openly licensed, found but not built

Smaller or secondary feeds from the two Japanese catalogues, for a later wave (all were header-only at night):

- ODPT `api-public.odpt.org/api/v4/gtfs/realtime/<id>_vehicle` (CC BY 4.0, static at `files/odpt/<Org>/<Feed>.zip?date=current`): Toei subway (`toei_odpt_train_vehicle`, `toei_odpt_train_trip_update`: Tokyo's second feed), `odpt_UrbanDevelopment_AomoriCity_AllLines`, `odpt_NagaiTransportation_AllLines` and `odpt_GunmachuoBus_AllLines` (Maebashi), `odpt_JoshinKankoBus_AllLines`, `odpt_JoshinHire_AllLines`, `odpt_Kan_etsuTransportation_AllLines` and `odpt_TakasakiCity_yosiibus` (Takasaki), `odpt_KochiTabi_myyubus`, `odpt_KochiKoryoKotsu_Localbus`, `odpt_KenkoHokubuKotsu_Localbus`, `odpt_KochiSeinanTraffic_Localbus`, `odpt_TosadenTraffic_Airportbus`, `odpt_SusakiCity_Citybus` and `odpt_TosaCity_AllLines` (Kochi prefecture), `odpt_KiyoseCity_KiyoBus`, `odpt_TokyoSuginamiCity_GreenSlowMobility`, `odpt_NagoyaHousingCityPlanningBureau_NagoyaSRT_AllLines`.
- gtfs-data.jp (`api.gtfs-data.jp/v2/feeds`, 51 feeds with real time): Toyama prefecture's town and community buses on `gtfs-rt-files.buscatch.jp/toyama/*` (CC0 1.0: Imizu, Uozu, Kurobe, Namerikawa, Nanto, Tonami, Oyabe, Takaoka's municipal bus, Tateyama, Kamiichi, Nyuzen, Asahi, Himi, the Manyosen tram, Toyama's tram and community buses), Mie Kotsu's Shima and Nanki offices and the Ise and Komono community buses on `bus-vision.jp` (CC BY 4.0), Kumamoto's `kuma-bus`, `kumamotodentetsu-bus` and `sankobus` on `km.bus-vision.jp` (CC BY 4.0), Takeya Kotsu (Sendai area), Tsuchiura, Chita, Owariasahi, Tokoname, the Hakuba Valley shuttle and Nagai Bus (Maebashi).
