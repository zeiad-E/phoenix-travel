# Frontend design direction (P7-T2)

**Status:** approved by the owner on 2026-12-25. The home page and the public pages in `frontend/` are built on it.

## The idea: a day in Matrouh

The visitor lives one day in Marsa Matrouh by scrolling. The phoenix, which burns out and is reborn, is the sun of that day.

| Scroll | Time | Scene | Service it sells |
|---|---|---|---|
| 0 | Sunrise | The phoenix rises out of a moving 3D sea, the yacht sails past | the brand, "see our services" |
| 1 | Morning | The camera comes alongside the yacht | Yacht trips (WhatsApp) |
| 2 | Noon | Up in the air with the parasail, the red water car draws circles below | Water sports, aqua park |
| 3 | Afternoon | In to the shore: umbrellas, palms, balconies | Apartments, hotels |
| 4 | Night | Over the town into the desert: tent, camp fire, stars | Safari |
| 5 | Late night | Sparks leave the fire and build the phoenix again | "You choose, we bring the fun": book |

- **Why only this company could use it:** the logo is a phoenix, the services really do fill one day in this order, and the coast, the turquoise with dark seagrass patches, the red water car and the three-deck yacht come from the client's own photos and videos.
- **Thread:** the sparks. They build the phoenix, become the sun, come back as the camp fire, and build the phoenix again.
- **One signature moment.** The 3D voyage is the only spectacle. Everything after it is calm: real photos, prices, one clear button.

## Two audiences, foreigners first

The site is for foreign visitors and for Egyptians, and foreigners are the larger group (owner, 2026-12-25).

- English is the default when the browser does not ask for Arabic. Arabic is a complete, equal version, right to left.
- English copy is written for someone who has never heard of Marsa Matrouh. It explains local things in plain words ("Bedouin dinner cooked under the sand") and is not a translation of the Egyptian slogans. Arabic copy keeps the playful Egyptian tone.
- A "Where is Matrouh?" section shows the coast, the distance from Cairo and Alexandria, and how a booking works.
- The language switch is always visible in the header, written as a word ("العربية" / "English"), never a flag, and keeps the visitor on the same page.

## Approaches considered

| Option | Trade-off | |
|---|---|---|
| **Real-time 3D sea (three.js), driven by scroll** | Most work; needs care on phones. Sharp at any size, light to download, sides swap for Arabic, day and night are free | **chosen** |
| Pre-rendered video frames | Film quality, but 7–10 MB, needs paid AI video, and the picture cannot be mirrored for Arabic | no |
| Photo slider with parallax (the original HOME-01) | Cheapest, but the client's activity photos are 352–640 px wide and look soft at full screen | no |

This replaces the static slider of HOME-01/D3. The slides' messages and links stay, as the chapters of the day.

## Look

- **Colour by hour, brand on top.** Sky and sea change through the day. The brand colours (crimson `#A3123A`, plum `#5E1A55`, flame `#F28C1E`, gold `#FFC20E`) are kept for the phoenix, the yacht's stripe, the main button and prices.
- **After the voyage** the page moves from night to a new white-sand day, with torn-paper edges and brush-stroke photo masks taken from the client's printed banner and card.
- **Type.** Arabic display: Rakkas (the lettering of old Egyptian film posters, fits "الدلع له ناسه"). English display: Bree Serif (closest to the slab letters of the logo). Text in both languages: Alexandria.
- **No** gradient text, glass cards, small labels above headings, or sun rays behind the phoenix.

## Rules for the 3D

- The page works without it: every chapter is real HTML text; a still picture shows first and stays if WebGL is missing.
- `prefers-reduced-motion`: no pinning, still picture, chapters as a normal list.
- three.js loads after the text. Pixel ratio capped at 1.5 (1.25 on phones). The scene stops drawing when it is off screen.
- Arabic: the camera's subject moves to the other side of the text. Headlines animate by word, never by letter.
