# My Maps

An interactive world map for tracking the places you have been. Tap a country or search for it, then mark it with a status. The map colors each place to match.

Live site: https://mymaps.alltripsconsidered.com/

![My Maps link preview](docs/assets/og-image.png)

## Features

### Marking places

- **Four statuses:** Visited, Planning, Lived and Living.
- **Search:** The search box is a drop-down: tap it or its arrow to see every place A to Z, and type to narrow the list. The × clears the box. Find any place by its English name, by its name in its official languages, or by its two- or three-letter country code. Deutschland, 日本 and España all work, as do former and common names such as Turkey, Swaziland or Ivory Coast, and "St" finds "Saint". Each result shows the English name, then the names in its official languages in gray, with the flag at the right edge, for example "Switzerland Schweiz · Suisse · Svizzera 🇨🇭". The English name is not repeated, so France shows just "France" and its flag.
- **Zoom and pan:** Zoom up to 24 times with the buttons, a mouse wheel or touch gestures. On phones, one finger scrolls the page and two fingers zoom the map; once the map is zoomed in, one finger moves it.
- **Small places:** Islands and microstates too small to see get a dot that can be tapped and takes the status color.
- **Counts and lists:** See totals for each status and a full list under "My countries".

### World, Region and Country tabs

- **World:** The world map, with every country, territory and disputed area.
- **Region:** The tab opens on the whole world. Tap any country, or search for or choose one of 6 continents (Africa, North America, South America, Asia, Europe and Oceania) or one of their 22 UN subregions, such as South-eastern Asia or the Caribbean, and the map zooms to it. The list is grouped by continent, with each continent followed by its subregions. Its countries can then be marked, and the rest are drawn faintly; tapping a faint country zooms to its continent. ⟲, or a tap on the sea, returns to the whole world. Marks here are the same as on the World map. Typing a country's name finds its continent and subregions. Continents come from the UN M49 groupings in Unicode CLDR. Places with no country code, such as disputed areas, join the continent of the nearest country.
- **Zooming out:** On every map, a tap on an empty area (the sea) zooms back out and closes the chooser. Dragging the map does not count as a tap.
- **Clearing a search:** Every search box shows × whenever it has text, including the selected continent or country; it clears the box and opens the full list.
- **Country:** Search for or choose a country, as in the World search, then mark its states, provinces or regions with the same four statuses. A second search box below it lists that country's areas. Picking one zooms the map to it and opens its chooser. 222 places have region maps. The country list opens with the country you looked at last, or the one you live in. With the box empty, countries already on your maps are listed first, except ones marked only as Planning.
- **Shortcut:** When you select a country on the World map, a "See its states" button opens its map. The button names the country's regions, such as provinces or prefectures.
- **Saving:** Region marks are saved in this browser under `my-maps-regions`, separately from the world marks. "Reset all" on this tab clears the current country only.
- **Map fit:** Each map is fitted to the country's main area. Far-off small islands stay on the map and can be reached by zooming out of frame. The United States uses an inset layout for Alaska and Hawaii.

### Places on the map

- **Territories:** Overseas territories are separate from their home country, such as French Guiana, the Canary Islands, the Azores, Svalbard and the Caribbean Netherlands.
- **Tiny places:** Places missing from the map data, such as Gibraltar, Tuvalu and Tokelau, are added as small circles.
- **Lakes:** About 160 large lakes, such as the Great Lakes, Lake Victoria and Lake Baikal, are drawn in the sea color on every map and in downloads and shares, so the water separates the countries around it. Taps pass through a lake to the country or region underneath. On the Country tab, only lakes inside the chosen country are shown.
- **Disputed areas:** Places such as Crimea, the Golan Heights and Abkhazia are separate entries. Each shows a note about who administers it and who claims it. Flags and notes follow the position of the United Nations where it has one.

### Export, download and share

Each tab has its own Reset all, Export, Download and Share. They cover the map on that tab: the whole world, one continent, or one country's regions. On the Region tab, Reset all clears that continent's countries, which also clears them on the World map.

- **Export:** Save your list as CSV, JSON or TXT.
- **Download:** Save the map as JPG, PNG or SVG in the same design as the Share images: a headline with the number of places you have been to, the map, your status counts and the site address, in the wide 1.91:1 shape. All three are 1200 × 630, the most common size for wide images and link previews. The SVG also scales to any size and carries its own copy of the title font.
- **Share:** Make an Instagram-ready image of your map.
  - **Shapes:** Square (1:1, 1080 × 1080), Portrait (4:5, 1080 × 1350), Landscape (1.91:1, 1080 × 566) and Story (9:16, 1080 × 1920).
  - **Design:** A headline with the number of places you have been to, the map, your status counts and the site address, in your color scheme. Story images keep text clear of the top and bottom 250 px that Instagram covers.
  - **Format:** JPG, which Instagram and most networks prefer.
  - **Holiday video:** During a holiday with decorations on, Share makes an 8-second video instead, with the decoration playing over the map and the color band along the bottom flowing through the status colors. It is MP4 where the browser supports it, otherwise WebM.
  - **Delivery:** On phones the file opens in the share sheet; for videos, a Share button appears when the video is ready. Elsewhere it downloads.

### Appearance

One button opens the Appearance panel.

- **Mode:** System, Light or Dark. System follows the device.
- **Map style:** Flat, Outline (a tinted fill with a bold border) or Vintage (parchment tones).
- **Small place dots:** Show or hide the dots that mark places too small to tap on the map. They are shown by default. When hidden, places you have marked and the one you have selected keep their dot; the rest can be found with search.
- **Color scheme:**
  - **Automatic** is the default. It follows the seasons and these holidays: New Year's Eve, Lunar New Year, Valentine's Day, St. Patrick's Day, Earth Day, Pride, Independence Day, Halloween, Diwali, Thanksgiving and Christmas. When two holidays overlap, the one whose own date is closer wins, so Valentine's Day always has February 14 and Halloween always has October 31.
  - **Classic:** Classic, Daylight (best in light mode) and Midnight (best in dark mode).
  - **Seasons:** Spring, Summer, Autumn and Winter. Seasons follow the hemisphere of the device time zone.
  - **Holidays:** All the holidays above, plus Holi, Día de los Muertos and Hanukkah, which can only be picked by hand.
- **Holiday decorations:** An animation plays over the map on whichever tab is open (World, Region or Country), without stopping, during holidays, such as falling snow at Christmas or fireworks on New Year's Eve. It can be turned off, and it stays off on devices set to reduce motion. While it is on, Share makes holiday videos. It uses a fixed number of items, so memory stays flat, and it pauses while the tab is in the background, another tab is open or the map is scrolled off screen.

### Language and region

Dates, numbers and A to Z sorting follow the device's language and region settings. Holidays and seasons use the device's local date and time zone. The site shows no distances or other measurements, so there are no units to convert.

### App

- **Installable:** Install My Maps on phones, tablets and computers. It opens like an app and works offline.
- **Updates:** When a new version is ready, the app offers a Reload button.

## Privacy

Your selections and settings are saved only in your browser's local storage, and they stay in the browser. Nothing is uploaded or sent to a server, so clearing your browser data clears your map. The full policy is in [`docs/privacy.html`](docs/privacy.html), which the site links from its footer.

## Project structure

Everything the site serves lives in `docs/`, which GitHub Pages publishes. Development files stay at the repository root and are not published.

```
docs/index.html                         Page markup
docs/privacy.html                       Privacy page
docs/manifest.webmanifest               App name, colors and icons for installing
docs/sw.js                              Service worker for offline use
docs/css/styles.css                     Page styles, color schemes and map styles
docs/css/privacy.css                    Privacy page styles
docs/js/appearance.js                   Appearance panel, color schemes and holiday decorations
docs/js/map.js                          Map, statuses, search, export, download and share
docs/js/install.js                      Install banner, offline and update messages
docs/js/back-to-top.js                  Back to top button
docs/data/world.json                    Map shapes, built by scripts/build-map.mjs
docs/data/places.json                   Names, codes, flags and notes for each place
docs/data/lakes.json                    Large lakes, built by scripts/build-lakes.mjs
docs/data/regions/                      One region map per country, plus index.json, built by scripts/build-regions.mjs
docs/js/world-regions.js                Region tab
docs/data/world-regions.json            Continents, built by scripts/build-world-regions.mjs
docs/js/regions.js                      Tabs, and the Country map
docs/assets/icon.png                    Site icon
docs/assets/icon-192.png                App icon, small
docs/assets/icon-512.png                App icon, large
docs/assets/icon-maskable-512.png       App icon for Android home screens
docs/assets/apple-touch-icon.png        App icon for iPhone and iPad
docs/assets/tabicon.png                 Full-size All Trips Considered artwork
docs/assets/tabicon-32.png              Browser tab icon: All Trips Considered artwork, 32 px
docs/assets/tabicon-192.png             Browser tab icon: All Trips Considered artwork, 192 px
docs/favicon.ico                        Favicon: the globe app icon (16, 32 and 48 px)
docs/assets/og-image.png                Preview image for links shared on social media
docs/assets/fonts/                      Instrument Serif and its license (OFL.txt)
docs/vendor/                            D3 and TopoJSON Client
docs/vendor/licenses/                   Licenses for the vendored libraries and Unicode CLDR
docs/robots.txt                         Search engine crawl rules
docs/sitemap.xml                        Page list for search engines
docs/CNAME                              Custom domain for GitHub Pages
README.md                               This file
scripts/build-map.mjs                   Builds docs/data/world.json and docs/data/places.json
scripts/build-regions.mjs               Builds docs/data/regions/ from Natural Earth states and provinces
scripts/rules.mjs                       Territory splits, tiny places, full names, other names and notes
scripts/source/disputed.json            Disputed and occupied area outlines
scripts/package.json                    Build tools for the map data
scripts/package-lock.json               Locked versions of the build tools
```

### Map data

The browser loads two ready-made files instead of fixing up raw map data on every visit:

- `docs/data/world.json` holds the shapes. Territories are split from their home country, tiny places are added as small circles, and disputed areas are cut out of the countries around them. Borders are simplified to about the detail the map can show, and small places keep every point so they never disappear.
- `docs/data/places.json` holds each place's name, its names in its official languages, other names people search for, its two- and three-letter codes, flag and note. The official-language names come from [Unicode CLDR](https://cldr.unicode.org), which lists each country's official languages and its name in each. Places CLDR does not cover, such as the disputed areas, are listed in `NATIVE` in `scripts/rules.mjs`.

Each place keeps the same key the site has always saved, such as `840` for the United States or `x-Crimea`, so visitors' maps carry over unchanged.

## Run locally

The site loads its map data with `fetch` and registers a service worker, and browsers allow neither from a page opened as a file. Serve `docs/` with any local web server instead. From the repository root, run:

```bash
python3 -m http.server 8000 --directory docs
```

Open http://localhost:8000.

## Making changes

### Updating the map data

To change a place, edit `scripts/rules.mjs` or `scripts/source/disputed.json`. Then rebuild from the `scripts` folder:

```bash
cd scripts
npm install
npm run build
```

The build writes `docs/data/world.json` and `docs/data/places.json`. Set `KEEP` to change how much border detail is kept, for example `KEEP=0.5 npm run build`. The default is `0.35`.

Run `npm run build:lakes` to rebuild `docs/data/lakes.json` (Natural Earth 1:10m lakes; set `LAKE_RANK` to include smaller ones). Then run `npm run build:world-regions` to rebuild the Region tab groupings, and `npm run build:regions` to rebuild the Country tab maps in `docs/data/regions/`. On its first run it downloads the Natural Earth 1:10m states and provinces file (about 40 MB) into `scripts/source/`, and the geoBoundaries files for small countries into `scripts/source/geoboundaries/`. Git ignores both. After rebuilding, raise `REGIONS_VERSION` in `docs/sw.js`.

### Adding a status

Each status appears in a few places. To add one, update all of them:

1. `docs/css/styles.css`: add a color token in the light and dark theme rules and in each color scheme, then add the `.dot-*`, `.country.*` and `.status-btn` rules.
2. `docs/index.html`: add a count in the stats bar and a button in the chooser.
3. `docs/js/map.js`: add the status to `STATUSES` and `LABEL`, and to the color list `c` in `imageLayout()`, which image downloads use.

### Adding a color scheme

1. `docs/css/styles.css`: add light and dark rules for `data-scheme="your-id"`.
2. `docs/js/appearance.js`: add the scheme to `SCHEMES` and its sea color to the preview list. For a holiday, also add its dates to `forDate`, add it to `HOLIDAYS` and give it a decoration in `DECOR`.

### Updating a library

Replace the file in `docs/vendor/` with one whose name carries the new version. Update the `<script>` tag or import, and replace the old file name in `SHELL_FILES` in `docs/sw.js`. Update its license in `docs/vendor/licenses/` if it changed.

### Search engines

The page's search and sharing details live in the `<head>` of `docs/index.html`:

| Item | Value |
|---|---|
| Page title | My Maps by All Trips Considered |
| Description | Free travel map. Mark the countries, continents and states you have visited, plan to visit or lived in, then share your map. Works offline. |
| Social title (Open Graph, X) | My Maps: Free Travel Map of Countries, Continents and States |
| Preview image | `docs/assets/og-image.png`, 1200 × 630, with alt text |
| Canonical address | https://mymaps.alltripsconsidered.com/ |
| Structured data | WebApplication, Organization, WebSite and an ItemList of the Travel Tools |
| Last modified | 2026-12-01, in the sitemap and the structured data |

Keep the page title under about 60 characters and the description under about 150, so search results show them in full. The same description is used in the social tags, the structured data and `docs/manifest.webmanifest`; change it in all four places together.

`docs/robots.txt` allows crawling and points to `docs/sitemap.xml`. After a major change, update `lastmod` in the sitemap and `dateModified` in the structured data.

### Privacy policy

Update `docs/privacy.html` before adding anything that collects information, such as analytics.

### Releasing an update

The service worker caches the site for offline use. When any cached file changes, raise `VERSION` in `docs/sw.js`. This changes the cache name (`my-maps-shell-` plus the version), so installed copies download the update and offer a Reload button. When you add a file that should work offline, add it to `SHELL_FILES` in the same file.

The Country tab's maps are saved in a separate cache, `my-maps-regions-` plus `REGIONS_VERSION`. All 222 maps (about 6 MB) download in the background when the app installs, so every country works offline. Files already saved are skipped, so a `VERSION` bump does not download them again. Raise `REGIONS_VERSION` only after rebuilding `docs/data/regions/`.

## Security

The site follows the hardening in `atc-web-template`:

- **Content Security Policy:** A `<meta>` policy in `docs/index.html` and `docs/privacy.html` lets scripts, styles, fonts, data and the offline worker load only from this site. There is no inline code and no `eval`. Keep the policy the same in both pages. If a feature needs another source or an HTML sink, add it to both pages' policies and to the Cloudflare header below.
- **Trusted Types:** The browser blocks `innerHTML` and similar HTML sinks. Build interface with `textContent`, `createElement` and `replaceChildren`. The only allowed policy, `my-maps-sw`, approves the offline worker's address (`sw.js`) and nothing else.
- **No third-party requests:** The font, libraries and map data are all served from the site itself. The page makes no requests to other services. Share images and videos are made on the device and saved or passed to the share sheet; nothing is uploaded.
- **Checked input:** Saved data that cannot be read as a map is ignored, and saved settings are checked against the known values before use.
- **Offline cache:** The service worker saves only successful, same-site responses, each under its own address.

### Headers to set in Cloudflare

GitHub Pages cannot send custom headers, and a `<meta>` policy cannot set `frame-ancestors`. So the headers are set with a Cloudflare Transform Rule. With the DNS record proxied (orange cloud), add them under **Rules > Transform Rules > Modify Response Header** for `mymaps.alltripsconsidered.com`:

- `Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self'; font-src 'self'; img-src 'self' data: blob:; connect-src 'self'; manifest-src 'self'; worker-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; require-trusted-types-for 'script'; trusted-types my-maps-sw; upgrade-insecure-requests`
- `Strict-Transport-Security: max-age=63072000; includeSubDomains`
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()`
- `Cross-Origin-Opener-Policy: same-origin`
- `Cross-Origin-Resource-Policy: same-origin`

Add `preload` to the HSTS header only when every subdomain of alltripsconsidered.com serves HTTPS, and only then submit the domain to hstspreload.org.

## Deployment

GitHub Pages publishes the `/docs` folder of the `prod` branch (**Settings > Pages > Deploy from a branch**). The `docs/CNAME` file sets the custom domain, `mymaps.alltripsconsidered.com`, and Cloudflare provides DNS. `prod` is the default branch. Changes reach it only through an approved pull request, and the site updates a few minutes after a merge. To help search engines find the site, submit `https://mymaps.alltripsconsidered.com/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

## Roadmap

- [ ] **Import and backup:** Add an Import button that loads an exported JSON file, so visitors can restore their map after clearing their browser or switching devices. Remind visitors to back up after they mark 10 or more places.
- [ ] **Smaller D3:** D3 is served from the site, but in full. Bundling only the parts the map uses would cut about 200 KB.
- [ ] **Accessibility review:** Check color contrast in every scheme, especially holiday schemes in dark mode and the Vintage style. Add a "Skip to search" link so keyboard users do not have to tab through every country, and make sure counts and messages are announced by screen readers.
- [ ] **Repository housekeeping:** Redirect the old `world.alltripsconsidered.com` address, and update local checkouts to the renamed repository.
- [ ] **Holiday dates after 2035:** The Lunar New Year and Diwali tables in `docs/js/appearance.js` end in 2035. Add later years before then, or Automatic will skip both holidays from 2036.
- [ ] **Search and growth:** Add a "How it works" and FAQ section with FAQ structured data, a 404 page, shareable map links and links to My Maps from alltripsconsidered.com. Submit the sitemap in Google Search Console and Bing Webmaster Tools.

## Credits and licenses

- **Font:** [Instrument Serif](https://fonts.google.com/specimen/Instrument+Serif) for the title, in `docs/assets/fonts/`, under the SIL Open Font License (`docs/assets/fonts/OFL.txt`).
- **Libraries:** These are served from `docs/vendor/`, with their licenses in `docs/vendor/licenses/`:
  - [D3](https://d3js.org) 7.9.0 for the map projection and zoom.
  - [TopoJSON Client](https://github.com/topojson/topojson-client) 3.1.0 for reading the map shapes.
- **Country names in other languages:** [Unicode CLDR](https://cldr.unicode.org) 49, under the Unicode License (`docs/vendor/licenses/unicode-cldr.txt`).
- **Map data:** Country borders come from [World Atlas](https://github.com/topojson/world-atlas) 2.0.2, and disputed area outlines, lakes, and state and province borders come from [Natural Earth](https://www.naturalearthdata.com) 5.1.2. Both are in the public domain.
- **Small countries' regions:** 58 countries and territories under 50,000 km² use sharper, more current divisions from [geoBoundaries](https://www.geoboundaries.org) (Runfola et al. 2020, PLOS ONE 15(4): e0231866). Only public domain, CC0, CC BY and ODbL sources are used; share-alike and custom licenses are skipped. Each country's source and license is listed in `docs/data/regions/SOURCES.txt`, and the files from ODbL sources are available under the Open Database License 1.0.
- **Hong Kong:** The 18 districts use the Hong Kong government's official English and Chinese names.

<p align="center">
  <img src="docs/assets/icon-512.png" alt="My Maps app icon" width="96" height="96">
</p>

<p align="center">© 2026 All Trips Considered. All rights reserved.</p>
