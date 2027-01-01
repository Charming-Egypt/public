# WWW redesign — Join UP! visual analysis and page mapping

Sources, in order of authority:
1. The 10 real screenshots the owner supplied (country hero, pagination, hotel detail x6 sections, results list).
2. Measured values read from the live site (joinup.lv/en and /en/tours/egypt) with a real browser through Microlink: computed CSS, class names, headings, link list. The site screenshots themselves could not be downloaded into the sandbox (the image host is blocked), so no pixel diff against the live site was possible.
3. Nothing else. Anything not in 1 or 2 is not reproduced.

## 1. Measured design tokens (live site)

| Token | Value |
|---|---|
| Page background | `#eff2f7` (cool grey-blue) |
| Ink | `#16164f` (deep navy-indigo), secondary `#788da9` |
| Body | 18px, 400, letter-spacing -0.32px, font EuclidSquare (commercial: **not** copied; Figtree is the closest free face and is used) |
| Header | 80px, solid white, side padding 20px, no shadow |
| Nav links | 14px / 700 / uppercase, 60px tall hit area, 20px side padding; active = orange with an orange dot under it |
| Dropdown link | 16px / 400, 20px 25px padding, 220px wide |
| Search cell | 90px tall, white, inset hairline shadow `0 .5px 1px #fff inset, 0 -.5px 1px rgba(0,0,0,.15) inset`; radius 12px; first cell radius `45px 12px 12px 45px`; content padding-left 50px (icon in the gutter) |
| Cell text | label 600 navy, sub-label `#788da9` |
| Secondary button | gradient `#ffe5de → #ffd4c8`, text `#ff5600` 16px/600 uppercase, radius 25px, inset highlight |
| Primary button | orange gradient (≈ `#ff6a1a → #ff5600`), white uppercase 600 text, pill (seen in screenshots) |
| Cards | white, radius ~24px, no heavy shadow, sit on the grey page |

## 2. Shared design system (from the screenshots)

- **Header**: white bar; logo left; centred uppercase nav; right side = three peach pill buttons (language, selections, support) + a wider LOGIN pill. On hotel pages the centre becomes the hotel name + star rating, then (after scrolling) an in-page section nav ABOUT · MAP · ROOMS · INFRASTRUCTURE · FOOD · VIBE · DOCS with the active item orange + dot.
- **Hero (country page)**: a full-width rounded (24px) photo carousel whose neighbouring slides peek in at both edges; a centred, slightly rotated white pill "Vacation in" over a rotated orange pill with a dark round pin badge; two peach pill buttons below (ABOUT EGYPT / FAQ).
- **Search bar**: five white cells floating over the bottom edge of the hero (destination, departure city, dates, nights, tourists), each with an orange line icon, bold value and grey caption; first cell has the big left radius, then a round orange search button.
- **Results page**: compact search row in the header; hotel search + sort select on top; left filter card (collapsible sections with chevrons, peach icon chips for popular filters, from/to price selects); result cards are white, 24px radius, photo left (≈ 320px, dots), content right (breadcrumb-style location in blue, name + star, thin divided info rows with orange icons, price bold + SELECT orange pill, round peach "⋮" menu top right). Pager is an inset pill with a white round current page.
- **Detail page**: gallery with neighbours peeking and round peach arrows; right sticky booking card (segmented dark-navy toggle, grey field tiles with label above and orange icon, bold centred price, wide orange CONTINUE flanked by two round orange icon buttons); left column made of white cards, each section headed by a 4px orange bar + uppercase bold title; info as `label: bold value`; room cards with dots; tab chips (active = peach fill, inactive = grey); "vibe" tiles; docs list; a floating round navy support button bottom-right.

## 3. Mapping to Discover Sharm www routes

| Join UP! reference | Discover Sharm route | Adaptation |
|---|---|---|
| Country page hero + search (screens 1, 2) | `/` | Same hero frame, tilted pill headline, peach pills (Things to Do / Travel Guide), 5-cell search bar with round orange submit. Content stays Sharm / tours |
| Results list (screen 10) | `/excursions/`, `/restaurants/`, `/transfers/`, `/photographers/`, `/nightlife/` (+ `/hotels/` when enabled) | Filter card, sort bar, horizontal white cards, orange select pill, pager pill |
| Hotel detail, gallery + booking card (screen 3) | `/excursions/view`, `/restaurants/view`, `/nightlife/view`, `/transfers/view`, `/photographers/view`, `/destinations/view`, `/journal/view`, `/hotels/view` | Peeking gallery, sticky white booking card, section cards with orange bar, header title + section nav |
| Detail sections About / Map / Rooms / Infra / Food / Vibe / Docs (screens 4–9) | the existing `.rd-sec` sections of each detail (Overview, Included, Schedule, Reviews…) | Only sections that exist in the data are shown; nothing invented (no map, rooms, docs for tours) |
| Header + footer | all | Same header anatomy; footer re-skinned |
| Login | auth overlay | Peach/orange button grammar; logic untouched |
| Info pages (about, contact, terms…) | `/about`, `/contact`, `/privacy`, `/terms`, `/refund-policy`, `/cancellation-policy`, `/partner`, `/affiliate` | Page background, white content card, same buttons. **No reference screenshots were provided for these**, so they only inherit the tokens |
| Not covered by any reference | `/bookings`, `/favorites`, `/notifications`, `/profile`, `/settings`, `/reviews`, `/exchange`, `/packages` | Inherit tokens only; not claimed as matched |

## 4. Not reproduced (no reference or would be invented)

3D vibe icons, hotel maps, rooms, documents, flight rows, a country carousel with real country photos, the live "Last Minute" and "Countries" pages. Join UP! logos and artwork are not used; the Discover Sharm logo stays.

## 5. Second source: the owner's reference mock-up (deepseek_html_20270101)

Ported onto the live www with real data: Manrope; page `#F4F7FB`; 21px cards with 1px `#E5EAF6`; underline nav; header search pills after scrolling the hero; looping hero slider with peeking neighbours and D-shaped arrows (slide 1 = configured hero photo, the others = real catalog photos); 90px search cells with the circular notch for the round button (CSS mask); 2-up horizontal tour cards; 4-up destination cards; listing with sticky search + filter column and pager pill (10 per page); detail page with collage gallery slider, title card with Share / Contact / Save, section cards with the orange bar, sticky booking card (info tiles from the real facts, heart · BOOK NOW · share row); white footer; round support button.
Not ported because the data or logic does not exist: the TOUR/HOTEL toggle and flight fields in the booking card, rooms, maps, documents, benefits grid and CTA banner.
