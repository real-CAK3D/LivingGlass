# LivingGlass

The Weatherglass scene plus a Live button that follows the real weather, time of day and season, and a radar.

With Live on, dragging the sun or the time slider moves through the next 24 hours of real forecast; the forecast radar adds rain or snow where it sees it.

On the web: https://livingglass.vercel.app (the same scenes, with a read-only live copy of the owner's plants; My area uses each visitor's own location)

**Licence:** `LICENSE` covers only the code written for this project. The original scene (`scene.orig.js`, `scene.js`, `scene.css`), everything in `models/` and `vendor/`, and all data belong to their own makers and keep their own terms, listed below. Some are non-commercial or may not be passed on.

Double-click `Start Weatherglass.cmd`, then open http://localhost:4815.

- `scene.orig.js`, `scene.css`: the original scene, from https://claude.ai/code/artifact/150ad192-2cfa-40fa-b56b-fa79594898db (not ours; no licence stated)
- `patch.py`: makes `scene.js` from it, so the readouts can show real values, other landscapes can reuse its ground, plants, rocks and water, and wiped glass stays clear about two minutes
- `live.js`, `live.css`: everything added
- `diorama.js`: puts a different landscape in the glass, built with the original's own materials, and restores the original
- `area.js`: My area (block, neighborhood, town). `mapdata.js`: downloads and reads the maps and photos, and finds trees and pavement in the photos
- `names.js`: business, landmark and street names: labels, shop signs, tap a building, find by name; also the holiday lights (Dec 1 to Jan 6, made up)
- `server.py`: serves the page on the PC, with the plants and room sensors. `api/lookups.py`: three look-ups browsers cannot make themselves (planes, satellites, news), used by `server.py` and by Vercel; keeps satellite lists in `cache/`. `vercel.json`, `.vercelignore`: the web version
- `sky.js`, `astro.js`: real stars, planets, moon, satellites (Starlink, space stations and others) and passes, planes overhead, northern lights when strong enough, and city light from NASA's 2016 night picture, which sets how many stars show
- `news.js`: local news and places to read about. `streets.js`: people, traffic, trains (made up)
- `events.js`: seasonal events (plows, shoveling, leaf raking, trick-or-treaters, Santa and more). Real dates, hours and weather decide when; the people and trucks are made up. Nearby lets you try any of them out of season
- `terrarium.js`: the Chameleon terrarium, with its own heat, humidity, light, mist and feeding. It ignores the weather. Its state is saved on each device separately, and the chameleon cannot die. If the model does not load, a hand-built chameleon stands in
- `chameleon.js`: moves the bones of the realistic chameleon. `bake_chameleon.mjs` made its files from `models/chameleon.glb` ("Chameleon" by Trouvaille, CC BY 4.0, https://sketchfab.com/3d-models/chameleon-3877371976754df68d2b93a181bd4893)
- `desert.js`: the Bearded dragon desert, which shares the terrarium's lamp, food and controls. `dragon.js` moves its bones. `bake_dragon.mjs` made its files from `models/bearded_dragon.glb` ("Rigged Low-Poly Bearded Dragon Hunt" by nataliedesign, CC BY 4.0, https://sketchfab.com/3d-models/rigged-low-poly-bearded-dragon-hunt-3c1fff79f5004c2e82a1c30e52c1164d)
- `finger.js`: one finger on the glass. `Finger` works out where it touches and what lies under it; each animal reads `ctx.finger` and decides what to do. `Lure` leads the island's fish, dolphins, shark, turtle and gulls off their course and back. Play in the bar switches one finger between the animals and turning the view.
- `dens.js`: the Spider tank and the Snake tank, built on the desert's lamp, bowl and controls. The Care panel picks who lives there. Spiders use baked steps; snakes are straight bodies bent along the path the head took. `node --max-old-space-size=6000 bake_more.mjs --only=pets` makes `models/pet_*`. Models, all CC BY 4.0: Wolf spider by Dreaming In Alternation 27 (https://sketchfab.com/3d-models/wolf-spider-rigged-rabidosa-rabida-6392e4cfb64d407182fdad2cea9e0abe); Goliath birdeater by Nikita2013 (https://sketchfab.com/3d-models/goliath-birdeater-5ee6243c9f2e4d48b013755fa70f19d7); Black widow by Андрей (https://sketchfab.com/3d-models/black-widow-animated-downloadable-2429ae17b56241cd9c24a954b77443e2); Cobra by Imagigoo (https://sketchfab.com/3d-models/snake-attack-animations-multiple-83c4290cd4b648fd942d4bbc2280a3f6); Ball python by bluekiwi.dog (https://sketchfab.com/3d-models/ball-python-74166573c34c40bc977c7a8db5b92ff4); Black mamba by Animal Animator (https://sketchfab.com/3d-models/black-mamba-rigged-snake-6-science-anims-7427c67d7c954cb3a05c0830a8de8da6)
- `frogs.js`: the Frog tank: where each frog sits, leaps, hunts and sleeps (`KINDS` holds each kind; `residents` which ones live together). `node --max-old-space-size=6000 bake_frogs.mjs --pics`, then `python bake_frogs_pics.py`, makes `models/frogs.*` and `models/frog_*`.
- `times.js`: Times Square: buildings, signals, traffic, crowd, billboards, ticker, New Year's ball. `boats.js`: the boats in Lighthouse bay and round the island. `island.js`: the Island, its reef, wreck, fish and dolphins. `node --max-old-space-size=6000 bake_city.mjs && python bake_city_pics.py` makes `models/city.*`, `models/crowd.*`, `models/boats.*` and `models/sea.*` (add `--only=city`, `crowd`, `boats` or `sea`; the same word after `bake_city_pics.py`). `bake_kit.mjs` is shared with `bake_more.mjs`. `models/ads.jpg` holds the billboard pictures; every brand on it is made up. Models, all CC BY 4.0: "New York Buildings" by sumitmangela (https://sketchfab.com/3d-models/new-york-buildings-e7922fe0f7b14ed786f84529f9217dac); "Taxi NYC 1980" by zhe_kan (https://sketchfab.com/3d-models/taxi-nyc-1980-ebb975dca8c64417b9f7be517297f9ad); "New York Hot Dog Cart" by Outlier Spa (https://sketchfab.com/3d-models/new-york-hot-dog-cart-d363905ab6db442789acf06e031e2b21); "Low Detail Animated Crowd" by Shahriar Shahrabi (https://sketchfab.com/3d-models/low-detail-animated-crowd-4fe76fdec12d456f9b0db06b45cc53d6); "Street and City Props Dumpster Traffic Light" by VR.Space (https://sketchfab.com/3d-models/street-and-city-props-dumpster-traffic-light-27a6775c51e44bfda8e1ac8725eb3e9e); "Generic passenger car pack" by Comrade1280 (https://sketchfab.com/3d-models/generic-passenger-car-pack-20f9af9b8a404d5cb022ac6fe87f21f5); "Generic civil service vehicles pack" by Comrade1280 (https://sketchfab.com/3d-models/generic-civil-service-vehicles-pack-8ff2a13f30914932a70c7950cfa58465); "Fisher boat" by Batuhan13 (https://sketchfab.com/3d-models/fisher-boat-385b039e95754dca8d8c045ed0c515cf); "Svitzer Gelliswick - Fishing boat 3D Scan" by Sircher (https://sketchfab.com/3d-models/svitzer-gelliswick-fishing-boat-3d-scan-172f7b2cddb942c4a6867e55bea4c47a); "Riva aquarama lamborghini" by Anton Kovalev (https://sketchfab.com/3d-models/riva-aquarama-lamborghini-9d5716a2ab6645b9a1452f1d6b0372ef).
- `landmarks.js`: real shapes for famous buildings, from the pieces in Overture's buildings map (heights, domes, spires, colours). Scene, Go anywhere (`live.js`) finds the place with Wikipedia and Photon (komoot), then `area.js` builds it. Both receive the words typed. Bridges are drawn flat.
- `tokyo.js`: Tokyo: the crossing and its signals, left-hand traffic, sign-covered buildings, train, shrine garden and shop street. `homes.js`: the two house models used in Farm and Lighthouse bay, and in My area only where the map has no house (never in place of a real one). Bake them with `--only=tokyo`, `homes`, `ocean` (island animals) or `mouse`. `models/ads_tokyo.jpg` is made up, like `ads.jpg`.
- `pond.js`: the Koi pond: waterfall, lilies, bridge, lantern, bamboo spout. `koi.js`: the koi, each with its own markings, which steer themselves, follow a finger and eat; Tokyo's shrine pond uses them too. `wet.js`: the underwater light and splashes shared with the island. `node bake_pond.mjs`, then `python bake_pond_pics.py`, makes `models/koi.*` and `models/pond.*`.
- `aquarium.js`: the Freshwater tank and the Saltwater tank: water, light, plants, reef, bubbles, food, and fish that steer themselves (`FISH` holds each kind, `STOCK` which ones live together). `node --max-old-space-size=6000 bake_fish.mjs`, then `python bake_fish_pics.py`, makes `models/fresh.*`, `models/salt.*`, `models/school.*` (reef fish, used by the Island too) and `models/fish_*` (add `--only=fresh`, `salt` or `school`).
- `room.js`: the Reading room and its sun room. `desc.over` gives the camera the floor and furniture heights, because the terrain there is the roof (that is what keeps rain and snow outside). Things you can tap have `say` and `tap`. The music is made in the page. `node --max-old-space-size=6000 bake_room.mjs`, then `python bake_room_pics.py`, makes `models/room*`.
- `garden.js`: the Plant garden, built from the owner's own plant list. `plants.js`: the Plants list, cards and buttons. `water.js`: the watering estimate; no page code, so it can be tested with node. `node bake_plants.mjs`, then `python bake_plants_pics.py`, makes `models/house*`.
- Plant data lives outside the project and is not in this repository: `plants.json` (the plants), `sensors.json` (how to read each room), `air.jsonl` (readings, every ten minutes) and `log.json` (the watering log), in `../weatherglass-private/plants` or the folder in `WEATHERGLASS_PLANTS`. Without them the garden shows example plants. With a gist named in `share.json` there, `server.py` sends the web version a read-only copy (plants, log and room air only) every ten minutes and after each watering.
- Room temperatures: a Pi warms its own sensor, so `server.py` takes off `heat` times the gap between processor and sensor (an hour's average). The Correct button sets `heat` from a real thermometer; without a processor reading the fixed `warm` is used.
- The two `.glb` files are only needed to bake again; the page does not load them. The credits in the Care panel must stay
- `dwelling.js`: builds a house by hand from a description of its parts. The descriptions are private, because they say where someone lives: `server.py` reads them from `../weatherglass-private/house/homes.json`, and the web version has none.
- `jay.js`: Jay Peak in Vermont: the real mountain, all 89 named downhill trails, lifts and buildings. `python bake_jay.py osm.json models/jay.json` makes its file from Terrain Tiles heights and OpenStreetMap (ODbL). Skiers, chairs, towers and trees are larger than life. An unnamed backcountry area is left out. The trail map in Settings colors the runs
- `me.js`: the small person who follows the visitor's own location in My area: walks, goes indoors and out, drives when the phone moves fast, and does something fitting where they stop. `track.js`: reads the location and keeps home, work and looks on the device only. `jobs.js`: the activities and their tools. `rig.js`: bends the bodies. `node bake_me.mjs` makes `models/me.*` from the crowd, Labrador and car models listed below
- `shop.js`: a tire shop with working bays and a drive-through truck bay. Where one stands is private, like the houses: `server.py` reads it, and `me.json` beside it, from `../weatherglass-private`
- `menu.js`: the menu button and Settings (this scene, whole app). `layout.js`: three arrangements for each tank. `pack.js`: several animals of one kind that stay solid to each other
- `places.js`: the City, Lighthouse bay, Red canyon and Farm scenes, and shared painting tools
- My area data: Overture Maps (building shapes and heights, businesses, addresses, power poles, wires, lamps, signals, crosswalks, pools), OpenFreeMap / OpenStreetMap (roads, water), USDA NAIP infrared aerial photos through Microsoft Planetary Computer (tree positions, roof colors, driveways; lower 48 states only), USGS and Terrain Tiles on AWS (hills). Tree types, wall colors, porches and cars are made up; the Scene menu says so.
- Only whole map squares about 2 km wide are requested. They are kept on the device for 30 days so an area opens faster.
- Every scene but the original valley zooms to street level, toward the pointer or fingers
- Misted glass wipes with a finger or the mouse using the normal hand tool; dragging clear glass turns the view
- Snow on the ground follows the real or forecast depth, and falling snow piles up on top
- Data: Open-Meteo (weather), National Weather Service (US warnings), Iowa Environmental Mesonet (US radar and HRRR forecast), RainViewer (radar elsewhere), OpenStreetMap (map). No keys.
- More data: adsb.fi (planes), adsbdb (flight routes, can be wrong), CelesTrak (satellites), d3-celestial (stars), Bing News, Wikipedia, USGS (earthquakes), NOAA (northern lights), NASA GIBS Black Marble (city light). Planes only show for right now. Locations sent are rounded: about 10 km for planes, 1 km for weather and stories
- GPS only works on localhost or https.

## Models added on 2026-12-27

- `bake_props.mjs` (trees, mealworm, sculpted cricket) and `bake_more.mjs` (farm animals, barn, tractor, tank plants, scanned cricket) turn the files in `models/src` into what the page loads. Run them with `node --max-old-space-size=6000`
- `trees.js` draws the trees, `tank.js` the terrarium insects and rocks, `wild.js` loads the newer models, `herd.js` runs the farm
- All CC BY 4.0 unless noted, and credited on the page:
  - Mealworm Party, nodoxi: https://sketchfab.com/3d-models/mealworm-party-c498cc9823b24f268728aafaae0c5383
  - Grasshopper / Cricket Sculpt, POLYCOSM: https://sketchfab.com/3d-models/grasshopper-cricket-sculpt-c24afa00a3804120b1d1e29ebce00d6b
  - Realistic Trees Collection, Jungle Jim: https://sketchfab.com/3d-models/realistic-trees-collection-fe67c886eebf4bcb988d7c45e69995ad
  - Realistic Tree, Daniel: https://sketchfab.com/3d-models/realistic-tree-d989c0f801d847b9a74992ec4ddcfdfc
  - Realistics grass 06, Digital screen official: https://sketchfab.com/3d-models/realistics-grass-06-b5956b7d4d1f4ff6ae1dd1320dab0d12
  - Sticks, Loïc Norgeot: https://sketchfab.com/3d-models/none-396f8957029e4440ba15efb0fe217d5f
  - Tropical plants, MozzarellaARC: https://sketchfab.com/3d-models/none-2f093afb792742438f0f7ba7eaab90f0
  - Pothos, AllQuad: https://sketchfab.com/3d-models/none-e9832f38484f4f85b3f9081b51fa3799
  - Mossy stone, 3dhdscan: https://sketchfab.com/3d-models/none-2a8274b2560c4c679891ff6db496877e
  - Koi Fish, vadeacust: https://sketchfab.com/3d-models/koi-fish-0cc8a85a63a747ee93ea36cb5c1ca82a
  - Pond Weed, Valery.Li: https://sketchfab.com/3d-models/pond-weed-b34ed521c5bb45ca9191b6213e1830d6
  - Begonia, SCADL & Co: https://sketchfab.com/3d-models/begonia-4850d779e9bc46719333f0d266f74f4d
  - Snake plant In Pot, FranklySketch: https://sketchfab.com/3d-models/snake-plant-in-pot-68b8acaeb29e402ea4dc7c981cb5b497
  - Snake Plant, digitalurban: https://sketchfab.com/3d-models/snake-plant-b02cbf156a024565ab6e89e27261b30f
  - Peace Lilies, Rafael Rodrigues: https://sketchfab.com/3d-models/peace-lilies-spathiphyllum-0e2f0ce141c040a1b716993709ce4d32
  - Christmas Cactus 3D Scan, Arkify 3D, CC BY-NC 4.0 (non-commercial only): https://sketchfab.com/3d-models/christmas-cactus-3d-scan-6b47dc40ed3f445899aec7fd3037b612
  - Goat skull, Everton Bohnenberger: https://sketchfab.com/3d-models/none-99b738abd7d34b27a38b363900856043
  - Red barn, volvor: https://sketchfab.com/3d-models/none-906b74a1b8d7443eb66545dcc8a1b1c7
  - David Brown 25D tractor, Lassi Kaukonen: https://sketchfab.com/3d-models/none-85720bad20b341ec8508ddbc84f11795
  - Farm cow, Rukh3D: https://sketchfab.com/3d-models/none-0e780cb5ab6d457198ded7d4e191a03e
  - Sheep, kenchoo: https://sketchfab.com/3d-models/none-08b05ae799d947f1a68c49b2d661eb53
  - Labrador, kenchoo: https://sketchfab.com/3d-models/none-1f56cfbab07e4fe49b5d9e521c82073a
  - Elk, WildMesh 3D: https://sketchfab.com/3d-models/none-787834f9caa2474d9f1814b807c072d7
  - Field cricket scan, ffish.asia / floraZia.com (CC0): https://sketchfab.com/3d-models/none-718fb6335a1c4b01a3a8a92d835d3020
  - (FREE) Shipwreck, at the bottom of the ocean ..., SDC PERFORMANCE™️: https://sketchfab.com/3d-models/free-shipwreck-at-the-bottom-of-the-ocean-5bb435a7cc3d4372830783e53ac56426
  - Rainbow Haven Reef - coral, Brian Trepanier: https://sketchfab.com/3d-models/rainbow-haven-reef-coral-5b55156920cf4a5dbb8af86a18279d22
  - Coral piece, Nik: https://sketchfab.com/3d-models/coral-piece-8d241235784e4be8895c26f20dbf5610
  - Blue Sea Anemone L, stefanorivera: https://sketchfab.com/3d-models/blue-sea-anemone-l-f2542a8681584d048e515c660e6866fe
  - Pink Sea Anemone L, stefanorivera: https://sketchfab.com/3d-models/pink-sea-anemone-l-44c7357fcc6c4fbbb13e72f1ceb058bf
  - Dolphin, Alex_Pfe: https://sketchfab.com/3d-models/dolphin-c24dc835a6aa4d3c827450513525cdb8
  - School Of Fish, seth the yutyrannus: https://sketchfab.com/3d-models/school-of-fish-7d2d816ab3a34130b51e0bb42247700c
  - blue powder tang, Major: https://sketchfab.com/3d-models/blue-powder-tang-e5ce0c518ecf4631931d824b24b75e89
  - Seahorse Sf, kenchoo: https://sketchfab.com/3d-models/seahorse-sf-a803bd39df534becb587453c27a0a9a9
  - American House, AleixoAlonso: https://sketchfab.com/3d-models/american-house-798ffaeadacf4e08a2665785422fb45d
  - Fisherman Fishing, volkanongun: https://sketchfab.com/3d-models/fisherman-fishing-4ca43cc270fd42c78c9d0566dcb1a5f0
  - Great White Shark / Megalodon, Sealife Fan 3: https://sketchfab.com/3d-models/great-white-shark-megalodon-cca78990f5b04b169768aed4ab49db38
  - Japanese house 2.0, annzep: https://sketchfab.com/3d-models/japanese-house-20-5ae0121e33b54b7789c6b9113da444bf
  - Japanese neon sign set (low poly for background), YD Visual: https://sketchfab.com/3d-models/japanese-neon-sign-set-low-poly-for-background-188e5d8dd2cb4f098871b5dd5f6fa990
  - Japanese paper lantern, Abel Gamero: https://sketchfab.com/3d-models/japanese-paper-lantern-4450069fee444ae0920aa5babd5d9239
  - Japanese Torii gate Game Asset, Bazylonator: https://sketchfab.com/3d-models/japanese-torii-gate-game-asset-e12d2fa1b2b94928b8b87cb7787e2462
  - Japanese Vending Machine, filadog: https://sketchfab.com/3d-models/japanese-vending-machine-4768555100004c75b5167d1aa02c683b
  - Japanese Traffic Assets, Erik Kinč: https://sketchfab.com/3d-models/japanese-traffic-assets-1a4833770ace4df6aecfdabb76e36d60
  - Model 53A - Flatback Sea Turtle, DigitalLife3D: https://sketchfab.com/3d-models/model-53a-flatback-sea-turtle-442372b7f02b4730882d41d959726156
  - Octopus rig, Dirk.z: https://sketchfab.com/3d-models/octopus-rig-48f40cb3dfd5473fbb200cf1dcd7b944
  - Ranch-Style House, rcfranklin: https://sketchfab.com/3d-models/ranch-style-house-020c8c23a4f845c1852a89b089d0bcaa
  - Rat Animated, Lobbyvictor: https://sketchfab.com/3d-models/rat-animated-cba5c3b8a946499083b4adfbb6d568b8
  - Sakura Tree 01 - Low Poly Model, Jogoss: https://sketchfab.com/3d-models/sakura-tree-01-low-poly-model-147ae7d0d332456a99ec6195e9b0cd4f
  - Seagull, Dayvable: https://sketchfab.com/3d-models/seagull-dc42ffc81c86480e9e7f7752fa134174
  - Wooden Boat, donnichols: https://sketchfab.com/3d-models/wooden-boat-627ba38e06aa4536b90706a8626c74d4
  - Animated Halfmoon Betta Fish – PBR 3D Model, Rogue Developer: https://sketchfab.com/3d-models/animated-halfmoon-betta-fish-pbr-3d-model-aa4a2973cba84d90bc0d3649404c873a
  - Discus_Animated, Comitre: https://sketchfab.com/3d-models/discus-animated-ab3afd24b72f4ad3a2bfc9d6b8e31042
  - Paracheirodon Innesi _ Tetra Neon, BlueMesh: https://sketchfab.com/3d-models/paracheirodon-innesi---tetra-neon-2fabf5db754746b7b81ebfa0bbe99161
  - Tosakin goldfish, somitsu: https://sketchfab.com/3d-models/tosakin-goldfish-b2f0681c1e2145bcb0289f03ed75ea37
  - Aquariumplants like Anubia Barteri, Nullified: https://sketchfab.com/3d-models/aquariumplants-like-anubia-barteri-4dbbcb2abf864ee2af70ea7f2b2c691e
  - Real Aquarium Wood 3D scan, grafi: https://sketchfab.com/3d-models/real-aquarium-wood-3d-scan-c53807eff7c4427faacfde6c1b581532
  - Temple ruin aquarium decoration - Photoscan, DonCoasn: https://sketchfab.com/3d-models/temple-ruin-aquarium-decoration-photoscan-fad156666c33460a9074ceaa6ed6c93e
  - CC0 ミノカサゴ 🐟 Luna Lionfish, Pterois lunulata, ffish.asia / floraZia.com, CC0: https://sketchfab.com/3d-models/cc0-luna-lionfish-pterois-lunulata-701f33ba0db84058900232bf7ee91fec
  - Freshwater Angelfish, Wataru Onuki, Sketchfab Standard licence, NOT CC BY (the model must not be handed out as a file, so check this before the project goes public): https://sketchfab.com/3d-models/freshwater-angelfish-37475fc6c8904b6bbf7e27617bd851b8
  - Red Eyed Tree Frog, MadeByYeshe, CC BY-NC-ND 4.0 (non-commercial, and changed versions may not be shared: replace it or ask before going public): https://sketchfab.com/3d-models/red-eyed-tree-frog-8540e81fe3bd475e8edd7597ca9ee0ea
  - Gold Dartfrog, kenchoo, CC BY-NC 4.0 (non-commercial only): https://sketchfab.com/3d-models/gold-dartfrog-ddf0b500eb5f4ed5a582936547507477
  - Common Frog, kenchoo, CC BY-NC-SA 4.0 (non-commercial only): https://sketchfab.com/3d-models/common-frog-d1c6eae168a04f2b96afd4b16d4cf560
  - Japanese Tree Frog, ffish.asia / floraZia.com, CC0: https://sketchfab.com/3d-models/cc0-japanese-tree-frog-eaab4311b5ee4d16b5235ff30c8ba1a1
  - Schlegel's Green Tree Frog, ffish.asia / floraZia.com, CC0: https://sketchfab.com/3d-models/cc0-schlegels-green-tree-frog-218caec043db49d4b41855ab7e92765d
  - Weed Bud, Shanti: https://sketchfab.com/3d-models/weed-bud-bfeabeb5adff45b79d3b3b543bb673d0
  - Moon Nonkey nug, jin: https://sketchfab.com/3d-models/moon-nonkey-nug-35012b2477174ac697fa8c5d85c3db01
  - Joint scan (v2), PreyK: https://sketchfab.com/3d-models/joint-scan-v2-c91b6896fa41446c96feb09ed0002a3a
  - Herb Grinder, Shanti: https://sketchfab.com/3d-models/herb-grinder-5b4d477f40044ef5a95d0e3288518a2d
  - CC0 - Ashtray, plaggy: https://sketchfab.com/3d-models/cc0-ashtray-313192b7abae47ffa82e4ba24e947f70
  - Hammock (low poly), Andrey 3D (AndreyUEDev): https://sketchfab.com/3d-models/hammock-low-poly-c5fd4cef873f44f5a31db1fc6a04c572
  - Sofa Couch, jimbogies: https://sketchfab.com/3d-models/sofa-couch-1485031bb7904bed9590234137a58539
  - Flat Screen Television, HippoStance: https://sketchfab.com/3d-models/flat-screen-television-f90d4fb91dd34b6791e8d66d00f96591
  - VINTAGE RETRO RADIO, Pavlo_Holubov: https://sketchfab.com/3d-models/vintage-retro-radio-26fb0de1015d4570bac28cd8b1fb0a62
  - Wooden Bookcases with Books, Matthew Collings: https://sketchfab.com/3d-models/wooden-bookcases-with-books-d0618ac16b2a4a87b9b6c7d5e6765626
  - 5x7 Ojai Cali Rug, walkerhicks: https://sketchfab.com/3d-models/5x7-ojai-cali-rug-1cd66dd7ecfd4e52b1c8b6047076123b
  - Vintage Stereo Hi-Fi Stack w/ Speakers, Glowbox 3D: https://sketchfab.com/3d-models/vintage-stereo-hi-fi-stack-w-speakers-31f5862ac47b436f8db70f8aa47d2b07
  - Sleeping Cat On The Bed 1 (3D scan), Alben Tan: https://sketchfab.com/3d-models/sleeping-cat-on-the-bed-1-3d-scan-ae07a741be6944e8ba5e2657069d3aaf
  - PitBull, Joseph.AD: https://sketchfab.com/3d-models/pitbull-2be37d5b9f754ed4bcc2d8f41b23a1d7
  - Lawn Mower, sixpence: https://sketchfab.com/3d-models/lawn-mower-0b63793c9cc44cd589938f940f9a0df6
  - Yellow semi-truck with trailer, Chenzoss: https://sketchfab.com/3d-models/yellow-semi-truck-with-trailer-ee0a8763bd8941f1bc546b43332d4001
  - Old, dirty, stacked tires, ZiemniaQ: https://sketchfab.com/3d-models/old-dirty-stacked-tires-pbr-textures-free-f9d64bd1fdde49fe8571f83f59114663
  - Wheel Loader, doty_aecom: https://sketchfab.com/3d-models/wheel-loader-a294549f416149ad823dddf804f69610
  - Chair Lift, Kagelok: https://sketchfab.com/3d-models/chair-lift-afd305cdd4cb450f80b59f24b4b3e236
  - Ski gongola and lift station detailed drafts, Wilin_Amaurea: https://sketchfab.com/3d-models/ski-gongola-and-lift-station-detailed-drafts-a8fabd3e955643a2a9e9f09bd46635db
  - Scorpion, anthonyvanoo: https://sketchfab.com/3d-models/scorpion-4c0fd62d33ab4d2592ee0a1d985a480d
  - Jackson's Chameleon, RISD Nature Lab (a scan used as the pattern for the head and horns): https://sketchfab.com/3d-models/jacksons-chameleon-695e5d1b11794acca685c1e86a29d35f
  - 2014 Subaru Impreza WRX STi (inaccurate), Ddiaz Design, CC BY-NC-SA 4.0 (non-commercial only, changed versions keep the same licence): https://sketchfab.com/3d-models/2014-subaru-impreza-wrx-sti-inaccurate-5eec9521f50b40779c2252d332a5c1ec
  - Reading room, from Poly Haven (CC0): CoffeeTable_01, side_table_01, throw_pillows_01, modern_ceiling_lamp_01, stone_01, rock_moss_set_01, namaqualand_boulder_02
- `earth.js`: photographed sand and soil in the tanks, from Poly Haven (CC0): sand_01, brown_mud_leaves_01. Also saved for later scenes in `models/src/ground`: coast_sand_01, red_sand, forrest_ground_01
- `lake.js`: the Maine lake. Loons are modelled here, the moose is the farm's elk reshaped; boats when it is warm, ice fishing once the lake freezes
- Real roof shapes near home come from USGS 3DEP lidar (public domain). They are worked out and kept on the owner's computer only, never in this project
- `manifest.json`, `sw.js`, `icons/`: let the page be installed as an app and open without a connection
