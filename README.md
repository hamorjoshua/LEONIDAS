# LEONIDAS · In Good Order

A fighting retreat for one player. Lead twelve regiments over three roads, cross the river with at least seven and destroy the bridge. Time spent on an early engineering project can change who gets home on the last wave.

## Play

Start on the ridge in campaign 638. The two roads show their travel cost and what they deliver on completion. The direct road brings guns. The detour recovers one scattered regiment. Compare the incoming attack with the strength in your rear guard, select a regiment or order and open **Forecast**. Only **Issue order** spends the turn. The first committed order locks that road until the next junction.

- **Campaign** opens the itinerary, seed picker, verified random campaigns, replay and recent results. The turn counter opens the itinerary directly.
- **Army roll** lists all twelve regiments and their assignments. The shape on each card matches its place in the marching column.
- **Advice** consults five doctrines up to six road engagements ahead. At the river the captain compares three decisions and the forced last crossing. You can inspect the proposal without committing it.
- **Journal** records the route, order, losses, recoveries and rescues by turn. The seed and legal order history are saved locally after each committed order. The ten most recent completed results remain on that browser.
- **Field guide** explains combat, equipment and the fuse. Leave at least two orders to finish the crossing.

The original [Buffer Stack game](classic.html) remains available from the campaign menu with its original save key.

## Playtest positions

| Seed | Focus |
| --- | --- |
| 638 | All four arms begin in the rear guard |
| 6546 | A pontoon and two waves with nobody on the main bridge |
| 48 | Keeping a trained demolition party in reserve |
| 11 | Whether to spend the first project on equipment |
| 4146 | A difficult but winnable ford in fog |

The selection pool uses the [verified starts](sim/results/audit.json) from the [10,000-campaign study](sim/REPORT.md). The browser receives the exclusion list. The winning lines are kept out of the player build.

## Build and verify

Use Node 22.12+ or 24+ and run these commands from the repository root.

```sh
npm ci
npm test
npm run verify:campaigns
npm run build
npm run preview
```

For development use `npm run dev`. The production build uses relative paths and precaches the campaign, classic game, fonts, icons and art with a service worker. Serve over HTTPS or localhost for installation and offline access.

The UI in [src/retreat.js](src/retreat.js) uses [the campaign model](src/retreat-model.js) to select legal orders, preview exact outcomes and reconstruct saves using [the simulator](sim/campaign.js). [Interface tests](test/retreat.test.js) play all 9,993 verified winning sequences through the command handler and check every order type on the curated starts. See the [study instructions](sim/README.md) to reproduce the policy comparisons. Running a new benchmark in the reference results directory changes the seed pool embedded at build time.

Fonts and original toolbar glyphs are bundled locally. [Attribution and licenses](public/NOTICE.txt).
