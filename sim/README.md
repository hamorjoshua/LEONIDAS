# In Good Order

A deterministic campaign model for LEONIDAS. The installed game still uses the original Buffer Stack rules. This experiment runs from the command line. It preserves the rotating queue, the four places in the rear guard, spending formations for special actions, scattering, rallying and the possibility of retreating past a pending attack. It groups several small card decisions into one order per engagement.

[Campaign results](REPORT.md) · [Summary](results/summary.json) · [Paired records](results/campaigns.csv.gz)

## Reproduce the study

Use Node 22.12+ or 24+. The simulation and tests use only built-in modules. Run these from the repository root.

```sh
npm test
npm run trials
node sim/replay.js 54001 5
node sim/replay.js 54001 6
```

The last two commands show the same situation with and without switching plans. The JSON records the starting armies and roads, the formations ready at each engagement, projections, orders, losses, subsequent crossings and the outcome. Unit IDs index the friendly roster and enemy IDs index the hostile roster, both starting at zero. Replay an order against the corresponding position with `step(state, order)`.

The study accepts a count, starting seed, output folder, worker count and count of campaigns for the additional tests. The default output folder is `sim/results`. Give a different folder to preserve the reference study. For example, this command uses 100 new campaigns and tests restrictions on the first 25.

```sh
node sim/study.js 100 60001 /tmp/leonidas-check 2 25
```

## What constitutes a win

The army must clear three stretches of road, get at least **seven of twelve** formations across and deny the bridge to the enemy before the clock runs out. A retreat that saves fewer than seven is recorded but misses the benchmark. The last formation over closes the bridge automatically. Destroying the entire pursuit also opens a clear road for all remaining organized troops. Neither route recovers scattered regiments automatically.

Each campaign begins with 27–34 sections of work before detours. There are 19–22 orders including the crossing. The rear guard collapses if an attack cannot be paid even by scattering troops or fewer than four organized formations remain on the road before the crossing. At the bridge the four-formation minimum is lifted. One failed defence there gives the enemy the crossing, even if seven formations already got out. Firing the bridge ends the withdrawal and leaves everyone still on the near bank behind.

These thresholds, timings, combat values and player preferences are experimental design choices. They are exposed in [scenario.js](scenario.js), [campaign.js](campaign.js) and [players.js](players.js).

## An engagement

1. On entering a stretch choose a direct road or detour. A detour costs additional time. The road fixes frontage, cover and exposure until the next junction. Each of the three stretches offers a fresh pair of roads.
2. The pursuer selects a contingent from the front of its column. Its interval, the weather, the commander and any earlier delaying action determine arrivals. Fill up to four places from the friendly queue. A ford or causeway limits frontage to three.
3. Issue one order. A formation given a special job is usually unavailable to hold the line. Unused formations stay ready. A reserve automatically intervenes if the rest would fall short.
4. Commit defenders in march order until their combined strength covers the attack. Used formations rejoin the back of the column. Any deficit scatters the next formations in sequence, including troops already committed if the queue wraps. A recoil at least as long as the next enemy interval pushes that contingent to the back and buys an extra arrival next time.
5. Move the train one section plus one for holding and any bonuses. Carry excess movement to the next stretch. The armies, queue, casualties, postings and preparations persist. At the final bridge, recall detached units and the reserve. An unfinished pontoon gives no benefit.

| Order | Effect |
| --- | --- |
| Stand, delay, yield | Hold normally, bring up one more formation against a stronger attack, or concede ground for an extra section of movement against a stronger attack. |
| Reserve | Hold one formation outside the four slots until a shortfall calls it in. |
| March | Send a formation to help the convoy immediately and for two more engagements. Up to two can serve together. |
| Sortie | Grenadiers advance the train by twice their strength. |
| Counter | Grenadiers damage the attacker permanently and reduce incoming pressure. They get a damage bonus against cavalry. |
| Equip | Pioneers and another formation retire from the line to increase the latter's strength, up to three. |
| Works | Send pioneers ahead to prepare cover for the next three engagements, four in a village. |
| Burn | Once per road, pioneers destroy infrastructure. The enemy loses pressure and time. All currently scattered formations are stranded. |
| Pontoon | Dispatch pioneers during the first two stretches. After four further engagements the crossing gains a place per wave. |
| Scout | Horse delay a following enemy, bring a strong friendly unit forward and improve arrivals. |
| Raid | Horse leave for one further engagement to damage and delay another enemy. Batteries are particularly vulnerable. |
| Rally | Line infantry recover scattered formations in order at strength one. Hospital wagons increase recovery. |

At the bridge, stage up to four troops and choose how many to send across. The weakest go first. The rest must hold. There is one free wave and a second if the last road engagement held while advancing at least three sections. The bridge normally carries two or three formations a wave. All players use the same three-wave search to maximize rescues and can fire the bridge early.

## Opposition and information

The five commanders each bring seven to nine persistent contingents, all five types represented. The Pursuer favors fast attacks. The Methodical commander concentrates strength at the cost of time. The Manoeuvrist reaches deeper into the column and favors flanking exposed detachments. The Opportunist targets disorder and stragglers. The Cautious commander favors intact units and delays attacks on prepared positions. Pressure falls as units take damage. Destroyed contingents leave the queue permanently.

This is a full-information study. Troops, road alternatives and weather are known. The seed determines setup only. The commanders react to the position during each forecast. There is no hidden roll or policy-specific redraw. The model abstracts geography into successive forks, defensive commitments into one order per contact and rallying into unit recovery. It does not simulate individual soldiers, fog of war, a freely navigable map or human play time.

## The players

| ID | Player | Decision rule |
| --- | --- | --- |
| 0 | Fighting retreat | Favors sorties, an orderly stand and rallying. |
| 1 | Scorched earth | Values demolitions, delaying actions and reconnaissance. |
| 2 | Forced march | Prioritizes convoy speed, even at a cost to the rear guard. |
| 3 | Defence in depth | Prepares future positions, equips formations and protects reserves. |
| 4 | Counteroffensive | Tries to disable the pursuit through attacks and raids. |
| 5 | Adaptive | Projects each of the five plans for up to three contacts, compares the resulting positions, issues the first order and plans again. |
| 6 | Opening locked | Makes the adaptive opening choice, then keeps that doctrine. |
| 7 | Generalist | Considers up to five distinct immediate orders ranked by a single neutral evaluation. Projects each for up to three contacts using the same neutral policy and compares them using the adaptive player's evaluator. |

Each fixed doctrine evaluates all legal orders after simulating their immediate consequence. It retains its priorities throughout the retreat. The adaptive player gets five proposed trajectories, which can share the same first move. Its score considers time, force preservation, preparation, enemy strength, the next threat and projected crossings. A switch is recorded only when changing plans changes the actual order. The generalist tests how much the choice of candidate orders matters at comparable search depth. The candidate sets and amount of computation can differ.

The locked control is played independently. Its outcome and order counts are checked against the corresponding fixed run on every seed. The planner cannot use the later results of those runs. All eight controllers share the same legal orders and bridge procedure.

## Files and checks

- The study sorts completed campaigns by seed before writing any results. Changing worker count leaves their order unchanged.
- The compressed CSV has one row per seed. Columns ending in 0–7 follow the policy IDs above. W means the withdrawal ended under friendly control. Count a win only when W accompanies at least seven saved. R means routed, C means bridge captured and T means overtaken at the deadline.
- Opening and plans record the adaptive player's doctrine IDs. Routes record 0 for direct and 1 for detour. Read these sequences as strings to preserve leading zeroes.
- The columns prefixed with `without_` record whether the adaptive player won after replanning under each restriction. For straightOnly and detourOnly the named route is the only one allowed at each junction. A blank means no restricted run was requested.
- The summary includes a SHA-256 digest of the **uncompressed** CSV. Estimates use within-seed paired differences. Each interval approximates sampling variation across campaign setups under these rules. It cannot quantify model uncertainty or predict human win rates.

## Winning lines and unresolved campaigns

Run these after the main study to regenerate or check the replay records. The last command shows the first winning line found for a seed from the reference study, including cases the eight players all lost.

```sh
node sim/audit.js build
npm run verify:campaigns
node sim/replay.js 31 witness
```

The audit also accepts a results directory after `build` or `verify`. For each seed it first replays a win from the eight main players or, failing that, from one of the restricted runs. For the remaining cases it explores legal histories offline with [beam search](search.js), retaining 32 and then 128 candidate positions per turn. This search can find evidence of a win. Its failures leave the result open if it ever discarded a position for lack of space.

The [audit](audit.js) independently checks every reported exhaustive loss without a width limit. It considers every legal order from each reachable position, stopping once a win, a terminal state or six irreversible losses make further search unnecessary. Scattered troops become irrecoverable at the bridge. A win during this check would fail verification.

[Witnesses](results/witnesses.csv.gz) contain a seed, source, number rescued and a string of orders. Each character indexes the current list of legal orders using A–Z, a–z, 0–9, dash and underscore. A blank sequence means no winning proof was recorded. The source is the first successful player or search, so frequencies of these labels depend on the order of checking. The [audit counts](results/audit.json) are separate from the benchmark win rates.
