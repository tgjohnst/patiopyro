<p align="center">
  <img src="public/icon.svg" alt="PatioPyro logo" width="120">
</p>

<h1 align="center">patiopyro</h1>

<p align="center">A show design application for backyard fireworks.</p>

PatioPyro is a browser-only web app for planning 1.4G consumer fireworks shows. You can:
- keep an inventory of cakes, shells and racks
- lay out up to five launch positions on a site map
- draw fuse chains visually
- map them to a wireless firing system
- arrange cue timing on a piano-roll timeline
- print everything you need on show day

There is no server. Your show autosaves in the browser, and you can save or open `.patiopyro.json` files to back up or share a show.

Once you have opened it, PatioPyro works with no connection: it caches itself in the browser, and you can install it to your phone's home screen or as a desktop app. A new version takes over the next time you open it after closing every PatioPyro tab.

[![The position canvas: igniters, fuse runs, a cake board and a shell rack, with fire times on each cake](docs/screenshots/03-positions.png)](docs/TOUR.md#position-canvas)

## Tour

Each screen from the demo show, in the order you'd plan a show. Click one for the annotated version in the [tour](docs/TOUR.md).

<table>
  <tr><td width="33%" align="center"><a href="docs/TOUR.md#inventory"><img src="docs/screenshots/01-inventory.png" alt="Inventory"><br>Inventory</a></td><td width="33%" align="center"><a href="docs/TOUR.md#site-map"><img src="docs/screenshots/02-site-map.png" alt="Site map"><br>Site map</a></td><td width="33%" align="center"><a href="docs/TOUR.md#position-canvas"><img src="docs/screenshots/03-positions.png" alt="Position canvas"><br>Position canvas</a></td></tr>
  <tr><td width="33%" align="center"><a href="docs/TOUR.md#rack-editor"><img src="docs/screenshots/04-rack-editor.png" alt="Rack editor"><br>Rack editor</a></td><td width="33%" align="center"><a href="docs/TOUR.md#firing-system"><img src="docs/screenshots/05-firing-system.png" alt="Firing system"><br>Firing system</a></td><td width="33%" align="center"><a href="docs/TOUR.md#timeline"><img src="docs/screenshots/06-timeline.png" alt="Timeline"><br>Timeline</a></td></tr>
  <tr><td width="33%" align="center"><a href="docs/TOUR.md#summary"><img src="docs/screenshots/07-reports.png" alt="Summary"><br>Summary</a></td><td width="33%" align="center"><a href="docs/TOUR.md#setup-worksheet"><img src="docs/screenshots/08-setup-worksheet.png" alt="Setup worksheet"><br>Setup worksheet</a></td><td width="33%" align="center"><a href="docs/TOUR.md#show-overview"><img src="docs/screenshots/09-show-overview.png" alt="Show overview"><br>Show overview</a></td></tr>
  <tr><td width="33%" align="center"><a href="docs/TOUR.md#show-mode"><img src="docs/screenshots/10-show-mode.png" alt="Show mode"><br>Show mode</a></td><td width="33%" align="center"><a href="docs/TOUR.md#dry-run"><img src="docs/screenshots/11-dry-run.png" alt="Dry run"><br>Dry run</a></td></tr>
</table>

## Features

- **Inventory**
  - Cakes: shots, duration, lead delay, exit fuse, 1.4G / 1.4G Pro-line grade, brand, cost.
  - Cake weight class (200g, 350g, 500g, 1000g+) and color-coded labels in two groups:
    - Tags for how a cake fires: big breaks, small, medium, long, finale, zipper, NOAB, fan, barrage, transition, fast, slow.
    - Effects for what it looks like: crackle, strobe, willow, comets, mines, ghost, dahlia, peony, chrysanthemum, brocade, palm, flying fish, ring, crossette, special, tourbillion, pistil, coconut, girandola, horsetail, nishiki, salute, spider, chasers.
    - Colors, each label shown in the color it names: red, orange, golden, green, neon, blue, purple, silver.
  - Compound cakes: break a cake into its fused sub cakes, each with shots, start time, duration, effect notes, tags, effects and colors. The cake's shots and duration come from its sub cakes.
  - Assortments: packs of cakes bought for one price. Tag each cake with its assortment (and how many come in it); the assortment's shots and duration come from its cakes, so cost per shot and per second are worked out across the whole assortment, and each cake's cost is its share of the price by shots.
  - Cost per shot and cost per second for cakes and roman candles.
  - Rockets (light-to-burst, burst time) and roman candles (shots, duration, lead delay), priced each or by the pack.
  - Shells: effect, size, light-to-burst time, per-shell or bulk-case pricing.
  - Racks: rows × tubes, tube size and spacing.
  - Used vs. owned counts and notes for every item.
  - Inventory export: `.xlsx` with a sheet per section (cakes, sub cakes, roman candles, rockets, shells, racks, assortments, supplies, fuse), one `.csv` with every section, or a print-friendly PDF with the same tables (print / save as PDF).
  - Supplies: fuse tape, stakes, PPE and anything else the show needs, with quantity needed, quantity owned and cost. Supplies with a quantity needed go on the setup worksheet's shopping list and into the show cost. A new show starts with none; "Add common supplies" fills in a starter list.
- **Fuse library:** green visco, fast visco, time fuse, black match and quickmatch, with editable burn rates and roll pricing (20 ft rolls by default). Pick the default type, set any run's type individually, or apply one type to a whole position.
- **Site map:** a top-down, to-scale yard.
  - Drag positions and the audience line.
  - Safety-radius circles and distance-to-audience labels.
  - Optional background image.
  - Drop inventory onto a position to place it.
- **Position layout:** a node canvas per position.
  - Drag cakes and racks in from the inventory.
  - Add igniters (e-match or Talon) on module cues. A run from an igniter is its e-match (or Talon) lead: it lights whatever it touches instantly at the cue time, with no fuse length, burn time or fuse cost.
  - Draw fuse between lead fuses, exit fuses, junctions and individual rack tubes.
  - Helpers chain cakes in sequence or fan them out from one junction.
  - Boards: add a board, set its width and depth, and it is drawn to scale. Drop or drag items onto a board (or pick it in the inspector) to set them on it; they move with the board.
- **Rack editor:** open a rack to load shells, rockets or roman candles tube by tube (click or drag). Rockets and roman candles can also be placed on the canvas by themselves. Lay fuse by clicking tubes in order, or series-fuse a whole rack in one click.
- **Firing systems:** presets for a generic receiver system, COBRA 18R2 (channels and banks), IGNITE (per-module cues, 6-module limit), Bilusocn and P1200-style kits. Add modules, assign them to positions, and link module cues to the same controller cue so they fire together. Bilusocn receivers are coded as a whole to blocks of 4 sequential remote cues (1–4, 5–8…) and link only as whole receivers; older shows with single-cue links are converted on load, keeping cue times. **Suggest programming** lays Bilusocn receivers out in the order they fire, keeps each inside one district, and puts receivers that fire together in one block. Set cues per district for remotes that switch between districts (channel systems use channels). Numbered cues then also show their place in the district, so with 12 cues per district, cue 13 reads "Cue 13 (2-1)".
- **Timing engine:** computes every effect's ignition and burst time from the cue time, fuse burn time, cake lead and exit fuses, and junction splits (earliest arrival wins).
- **Piano-roll timeline:**
  - Rows by cue or by position, showing effect bars for everything each cue fires.
  - Drag cues in time with snapping; shift-select to move several.
  - Drag onto another row to link cues.
  - Scenes: colored, named sections of the timeline. Draw one on the Scenes strip or wrap selected cues. Any cue in a scene's time range belongs to it. Dragging a scene moves its cues with it and stops at the neighbouring scene; dragging an edge resizes it. Removing a scene leaves its cues in place. Scenes also appear in Show mode, the show plan and the `.xlsx` cue sheet.
  - Play/scrub playhead.
- **Pre-show checklist:** higher-level tasks on the Checklist tab, grouped in sections you name (day before, day of, 2 hours before…). Drag tasks and sections to reorder them. Make colored tags (who does it, what it needs) and put them on tasks. Starts with a default set of final checks and prints at the end of the setup worksheet, one page per section.
- **Layout:** tabs are grouped by phase, in the order the work happens: Plan (Inventory, Site Map, Firing System, Positions), Design (Timeline), Show day (Checklist and Show mode) and Review (Summary).
- **Problems in the header:** the count of errors and warnings from the checks is always in view. Open it for the list; each problem jumps to the tab where it's fixed (and the position, where it has one).
- **Summary:**
  - Totals for fuse by type (with tie-in allowance, waste and rolls), igniters with spares, cues used vs. available, and module usage.
  - Checks: over-allocated inventory, unconnected items, too many igniters per cue, cues out of range, and positions too close to the audience, each linking to where it's fixed.
  - Show cost, plus inventory value.
- **Print & export:** every printout and export in one list, from the header, grouped by when you need it: planning (inventory, cost, show overview), setup (worksheet, labels, show plan) and after the show (sweep list, and clearing the show-night marks). The Inventory and Checklist tabs open it at their own document.
  - **Setup worksheet** (print / save as PDF): shopping list with fuse, igniters and the supplies from the inventory (with how many to buy), module map, and for each position a layout diagram drawn from the position canvas (boards to scale, items, igniters and fuse), a board list with what sits on each, placement checklists, sub cake breakdowns, a loading and fuse diagram for each rack (fuse type, fire direction and where fuse joins the rack) step-by-step fuse chains, and the pre-show checklist.
  - **Cost spreadsheet** (`.xlsx` with cost, inventory, fuse and cue sheets, `.csv`, or a print-friendly PDF with the same tables as the `.xlsx`), including each firework's duration (burst time for shells and rockets), cost per shot and per second, and supplies.
  - **Show plan** (print / save as PDF): a large-type cue sheet with times, gaps and district switches.
  - **Labels** (print / save as PDF) on Avery 5160, 5195 or 5167 sheets, or plain paper with cut lines. Module labels carry the module name, with each terminal's cue (number and district, e.g. `13` over `2-1`) spaced across the top on modules of up to 4 cues, or the module's cue range (a list when pins are linked elsewhere) on larger ones. E-match labels are fold-over wire flags, the same text on both halves: cue, module, position and the first firework the igniter lights, plus how many more it lights through fuse. Leave modules out, and skip labels already used on a sheet.
  - **Show overview** (print / save as PDF, portrait or landscape): a summary to share with guests, a venue or neighbors. Run time, how the show builds, and optional sections for each scene, what's in the show, cost, and safety and site.
  - **Show mode:** a full-screen countdown to the next cue for running the show. Shows what is going off at each position right now (including the active sub cake), jumps to the next cue (N), and shows each cue's district with a callout when it's time to switch.
    - Keeps the screen awake while it is open, where the browser allows it, and says when it can't.
    - Callouts, off, as beeps or spoken: a warning 10 s before each cue ("Cue 7 in 10"), a 3-2-1 count, a beep on the cue, and a district-switch alert as soon as the cue before a switch fires.
    - Mark what didn't go off: a cue that didn't fire (M, or the button by the last cue or in the cue list), or a dud in what's going off now.
    - **Sweep list** (print / save as PDF): everything still live after the show, by position, rack and tube. Duds, misfired cues, cakes fused after a dud cake that never lit, and items never connected to a timed cue. Also in Print & export, where the marks can be cleared.
    - **Dry run:** practise the show. Tap Fire (F) when you would press a remote button and Switched (S) when you change district; each cue shows how early or late you were, with the time you had for each district switch and how much of it you had to spare.

Burn rates and firing-system specs are typical starting values. Time your own fuse and check your hardware's cue counts and igniter limits. PatioPyro is a planning aid: follow product labels, local laws and safe distances.

## Prerequisites

- **Node.js 22.12 or newer** (Vite and Vitest require it). With [nvm](https://github.com/nvm-sh/nvm): `nvm install 22 && nvm use 22`.
- npm (bundled with Node).

Then install dependencies from the repo root:

```sh
npm install
```

## Running the app

### Development

```sh
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173). The page reloads as you edit code.

To explore a finished example, choose **File → Load demo show**. Your work autosaves in the browser. Use **File → Save show file** to keep a copy on disk.

### Production build

```sh
npm run build      # type-check, then build the static site into dist/
npm run preview    # serve dist/ locally (usually http://localhost:4173)
```

`dist/` is a fully static site that can be hosted anywhere, including GitHub Pages or any file server. Asset paths are relative, so it also works from a subfolder.

### Deployment

The live app is at **https://tgjohnst.github.io/patiopyro/**.

Every push to `main` runs `.github/workflows/deploy-pages.yml`, which runs the unit tests and build in one job and the Playwright end-to-end tests in another. `dist/` is published to GitHub Pages only if both jobs pass. When the browser tests run, the HTML report and screenshots are uploaded as a `playwright-report` artifact on the run page. To redeploy without a push, run the workflow manually from the repository's **Actions** tab.

## Testing

### Unit tests (Vitest)

These cover the engine: fuse timing, cue addressing and linking, fuse/igniter totals, cost, validation, and show-file loading.

```sh
npm test             # run once
npm run test:watch   # re-run on change
```

### End-to-end tests (Playwright)

These drive the real app in headless Chromium. One test loads the demo show, places a cake, draws fuse, moves a cue and exports reports. The other builds a show from scratch and checks undo, autosave and printing.

One-time setup, to download the browser:

```sh
npx playwright install chromium
# Linux only, if Chromium fails to start with missing shared libraries:
sudo npx playwright install-deps chromium
```

Run the tests:

```sh
npm run e2e                  # starts a dev server on port 5199 automatically
npx playwright test --headed # watch the browser while it runs
npx playwright show-report   # open the HTML report after a failure
```

Screenshots of each screen are saved to `test-results/shots/`.

### README screenshots

The annotated screenshots in `docs/screenshots/` (used here and in [the tour](docs/TOUR.md)) come from `e2e/readme-shots.spec.ts`. It isn't part of `npm run e2e`. Regenerate them after a UI change with:

```sh
npm run shots
```

### Lint and type-check

```sh
npm run lint
npx tsc -b
```

Before committing, run `npm run lint && npm test && npm run build && npm run e2e`.

## Scripts

| Command              | What it does                                       |
| -------------------- | -------------------------------------------------- |
| `npm run dev`        | Start the Vite dev server                          |
| `npm run build`      | Type-check and build the static site into `dist/`  |
| `npm run preview`    | Serve the production build                         |
| `npm test`           | Unit tests (Vitest), single run                    |
| `npm run test:watch` | Unit tests in watch mode                           |
| `npm run e2e`        | End-to-end browser tests (Playwright)              |
| `npm run shots`      | Regenerate the README screenshots                  |
| `npm run lint`       | ESLint                                             |
| `npm run format`     | Prettier                                           |

## Project layout

```
src/
  model/      Zod schema (show file format), presets, cue addressing, demo show
  engine/     Pure functions: timing, totals, cost, validation, cue list, worksheet chains, position layout
  store/      Zustand store (autosave + undo/redo) and all show mutations
  features/   inventory, site map, positions (React Flow + rack editor), firing system,
              timeline, checklist, reports (Summary tab, print views, show mode),
              exports (Print & export list), labels, checks (header problems), settings
  components/ Small UI kit
e2e/          Playwright tests (readme-shots.spec.ts makes the README screenshots)
docs/         Tour and its screenshots
```
