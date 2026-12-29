# Aashman Biyani · The Tea Desk

Live at **https://aashmanbiyani.vercel.app**. The same files are also at https://aashmanbiyani08.github.io.

A portfolio you can pick up. The top of the page is a small 3D room in Jaipur with a desk on which every object stands for something real: the phone is the Pushaan order agent, the laptop is the Pivot Path document pipeline, the calculator is Sahi Byaaj, the sailboat is Keel, the shelf holds the hackathon trophies, the frame on the wall holds the awards. Each object carries a numbered pin, and the same number is stamped on its part of the page below. Click an object (or its pin) and the page scrolls down to that part: the working demo or the story behind it. Below the room the content reads as an ordinary scrolling page, so nothing is locked behind the 3D.

Plain HTML, CSS and JavaScript. No build step, no framework, no npm install.

## Run it locally

From this folder:

```bash
python3 -m http.server 4321
```

Then open http://localhost:4321. Opening `index.html` straight from the file system will not work, because the 3D modules load over HTTP.

## Publishing

The site is served from the `main` branch of `AashmanBiyani08/aashmanbiyani08.github.io` in two places:

- Vercel, project `aashmanbiyani`, at https://aashmanbiyani.vercel.app. This is the main address. It is linked to the same repo, with no build step (the "Other" preset), and redeploys itself on every push to `main`.
- GitHub Pages, at https://aashmanbiyani08.github.io. It stays up, so links shared before the move still work.

From the working folder, `python3 .claude/deploy.py "what changed"` publishes an update. It copies the site into that repo, leaves out the local tooling (`.claude/`) and the old résumé PDF, and strips the `TODO(Aashman)` working notes. Then it commits and pushes, and both addresses pick up the change a minute or two later.

- `canonical`, `og:url`, the share image and the `Person` data all point at the vercel.app address. That way search engines and link previews treat it as the main site, even when someone opens or shares the github.io copy.

- `og:image` and `twitter:image` are full URLs on purpose: LinkedIn and WhatsApp only show the preview card when the image link is a full URL.
- `404.html` sends people back to `/`, which works because this is a user site at the domain root.

## The page, top to bottom

The number on each desk pin is the number stamped on that part of the page.

| Section | On the desk (pin) | Key |
| --- | --- | --- |
| Hero: name and "Pick anything up" | the whole room | |
| Lens: pick a role, get walked to the matching work | | |
| 01–02 Internships: Pushaan Tradelink | the phone and the tea tins (both 01) | `pushaan`, `blend` |
| 01–02 Internships: Pivot Path | the laptop (02) | `pivot` |
| 03–05 Projects: Sahi Byaaj, Semantic File Search, Keel | the calculator (03), the folders (04), the sailboat (05) | `sahi`, `nexa`, `keel` |
| 06 Hackathons | the shelf (06) | `hacks` |
| 07 GDG On Campus VIT and the two blogs | the magazines (07) | `gdg` |
| 08 Awards, and the skill each one stands for | the frame by the clock (08) | `awards` |
| 09 Skills and tools | the corkboard (09) | `how` |
| Contact (no number) | the kulhad (@) | `contact` |

## What is where

| File | What it does |
| --- | --- |
| `index.html` | All the words and links. Each block a desk object scrolls to carries `data-panel="…"`. |
| `404.html` | The "fell off the desk" page. Self-contained, follows the saved theme. |
| `css/style.css` | Design tokens at the top (light "gallery white" and dark "Night shift"), then every section in page order. |
| `js/main.js` | Theme switch, scroll reveals, and the lens: chips, the jump to each match, the floating "1 of N" bar. |
| `js/ui.js` | Desk tour order and pin numbers, the scroll from a desk object down to its part of the page, ⌘K menu and its answers, the 30-second version, chai cup, India time for the room's daylight. |
| `js/agent.js` | The WhatsApp order agent demo and the tea blending widget. |
| `js/docai.js` | The page router demo for the Document AI pipeline. |
| `js/builds.js` | The Sahi Byaaj interest check and the search-by-meaning demo. |
| `js/world.js` | The 3D room: renderer, camera moves, lighting, day and night, pins, the order bubbles. |
| `js/scroll.js` | Motion on the way down: the room tips back as you leave it, headlines rise word by word, section numbers land like a block-print stamp, cards settle in, a highlighter sweeps over the proof. Styles at the end of `css/style.css`. |
| `js/talk.js` | "Talk to the desk": say or type what you want and the desk does it, on Keel's rules (held until you finish, dropped if you take it back, runs once, says "done" only after checking). |
| `js/world/room.js`, `props.js`, `tex.js` | Room and shelf, desk objects, and every texture and screen (all drawn in code, no image files). |
| `js/vendor/` | Three.js r170 (MIT) and the two add-ons the room uses (`RoundedBoxGeometry`, `RoomEnvironment`), served from this site. The only edit: the add-ons import `./three.module.min.js` instead of the bare name `three`. |
| `assets/` | Favicon and share image (`og.jpg`, 1200×630, captured from the site at night). The résumé download is off the live site until the new PDF is in. |

## Editing content

- Words, links and write-ups: `index.html`.
- Desk tour order, pin labels and pin numbers: `TOUR` in `js/ui.js`. Each key needs a matching `data-panel` in `index.html`, and each pin's `num` should match the number stamped on that part of the page (`sec-num` in `index.html`).
- Answers in the ⌘K menu: `FAQ` in `js/ui.js`.
- What each lens says and where it walks people: `LENS` in `js/main.js`, plus the `data-tags` on each block in `index.html`.
- Messages on the 3D phone: `MSGS` in `js/world.js`.
- What "Talk to the desk" understands: `NAMES` (desk objects) and `ACTS` (tour, lights, the 30-second version) in `js/talk.js`. Questions that aren't about the desk get answered from `FAQ` in `js/ui.js`.
- The awards print on the wall and the laptop screen: `awards()` and `docScreen()` in `js/world/tex.js`.

## Notes

- Three.js 0.170 is served from this site (`js/vendor/`), not a CDN, so a blocked or slow CDN on a phone network can't stop the room loading. The files match the official 0.170.0 release byte for byte (apart from the one import line in the two add-ons). If a browser has no WebGL2, or the 3D can't start, the page shows the 2D version automatically.
- Phones and tablets (any touch screen, any screen 760px or narrower, or a 4-core-or-less device) get a lighter room: sharpness capped at 1.5×, cheaper shadows, about 30 frames a second when nothing is moving, and sharpness stepped down further if frames start to drop. The room stops drawing once it's scrolled away. If the phone's graphics reset (iOS and Android both do this under memory pressure), the room rebuilds itself; it only switches to the 2D version if the graphics don't come back within 5 seconds.
- Zoom on phones: pinch-zoom works everywhere, including over the room. A quick double tap on a button doesn't zoom the page, and every text box is at least 16px so iPhones don't zoom in when you type. Held sideways, the hero grows to fit its words. The layout fits screens from 280px wide (folded phones' cover screens) up, and keeps clear of the notch and home bar.
- Email, LinkedIn and GitHub sit right under the name (a tap on the email copies it); the full contact section stays at the end of the page.
- People who ask their system for reduced motion get a still room, no animated reveals and none of the scroll motion.
- The cards settling in and the hero text leaving use CSS scroll-driven animations (Chrome and Edge 115+, Safari 26+). Browsers without them skip just those two effects.
- "Talk to the desk" uses the browser's own speech-to-text (the Web Speech API). Chrome sends the audio to Google to do that; the site itself stores nothing. Where a browser can't listen (Firefox, for now), people type or play an example instead.
- Customer names, order quantities and file names in the demos are illustrative, not real client data. The Document AI scores are the pipeline's own measured results.
- The three hackathon cards say what was built, taken from each project's own files: Sahi Byaaj from its README, NexaFiles from its README and pitch slides, C-DAWN from its finals deck. C-DAWN's numbers come from the organisers' official simulator, not from real flights, so keep the word “simulator” next to them.
- The GDG card's DevJams figure (3,500+ registrations) is the 2025 edition's, from the official DevJams site.
- Keel's card is written from the project's own README (Samsung PRISM GenAI Hackathon 2026). Its "with and without Keel" replay is a simplified illustration. The card has no code link because the repo is private; it links to the team's demo video instead.
