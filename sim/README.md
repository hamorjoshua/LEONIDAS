# In Good Order

The playable campaign and the command-line study share the second iteration of the deterministic campaign model for In Good Order. The original Buffer Stack is available separately in the campaign menu. The campaign preserves the rotating queue, the four places in the rear guard, spending formations for special actions, scattering, rallying and the possibility of retreating past a pending attack. It groups several small card decisions into one order per engagement.

[Campaign results](REPORT.md) · [Summary](results/summary.json) · [Paired records](results/campaigns.csv.gz)

## Reproduce the study

Use Node 22.12+ or 24+. The simulation and tests use only built-in modules. Run these from the repository root.

```sh
npm test
npm run trials
node sim/audit.js build
npm run verify:campaigns
node sim/river-audit.js
node sim/replay.js 54004 5
node sim/replay.js 54004 6
```

The last two commands show the same situation with and without switching plans. The JSON records the starting armies and roads, the formations ready at each engagement, projections, orders, losses, subsequent crossings and the outcome. Unit IDs index the friendly roster and enemy IDs index the hostile roster, both starting at zero. Replay an order against the corresponding position with `step(state, order)`.

The study accepts a count, starting seed, output folder, worker count and count of campaigns for the additional tests. The default output folder is `sim/results`. Give a different folder to preserve the reference study. For example, this command uses 100 new campaigns and tests restrictions on the first 25.

```sh
node sim/study.js 100 60001 /tmp/leonidas-check 2 25
```

## What constitutes a win

The army must clear three stretches of road, get at least **seven of twelve** formations across and deny the bridge to the enemy before the clock runs out. A retreat that saves fewer than seven is recorded but misses the benchmark. Destroying the entire pursuit also opens a clear road for all remaining organized troops. Regiments still scattered at the river or when pursuit ends are left behind.

Each campaign begins with 27–34 sections of work before detours. There are 19–22 orders including the crossing. The rear guard collapses if an attack cannot be paid even by scattering troops or fewer than four organized formations remain on the road before the crossing. At the bridge the four-formation minimum is lifted. One failed defence there gives the enemy the crossing, even if seven formations already got out. A committed demolition party must survive a wave before it can blow the bridge. The final crossing leaves everyone still on the near bank behind.

These thresholds, timings, combat values and player preferences are experimental design choices. They are exposed in [scenario.js](scenario.js), [campaign.js](campaign.js), [bridge.js](bridge.js) and [players.js](players.js).

## An engagement

1. On entering a stretch choose a direct road or detour. A detour costs additional time. The road fixes frontage, cover and exposure until the next junction. Each of the three stretches offers a fresh pair of roads. A completed direct road delivers one artillery volley. The battery can store only one. A completed detour brings back the first scattered formation at strength one, even if it scattered in the closing engagement.
2. The pursuer selects a contingent from the front of its column. Its interval, the weather, the commander and any earlier delaying action determine arrivals. Fill up to four places from the friendly queue. A ford or causeway limits frontage to three. The first contact on each stretch allows at least two formations in line if the queue has enough troops. Fog, rapid pursuit and a fast flanking attack can shorten the same warning window only once. Later delays earned in battle are added after the minimum arrival calculation.
3. Issue one order. A formation given a special job is usually unavailable to hold the line. Unused formations stay ready. A reserve automatically intervenes if the rest would fall short. Each stretch has materials for **one** engineering order, shared between works, burning, equipping and a pontoon.
4. Commit defenders in march order until their combined strength covers the attack. Used formations rejoin the back of the column. Any deficit scatters the next formations in sequence, including troops already committed if the queue wraps. A recoil at least as long as the next enemy interval pushes that contingent to the back and buys an extra arrival next time.
5. Move the train one section plus one for holding and any bonuses. Carry excess movement to the next stretch. The armies, queue, casualties, postings and preparations persist. At the final bridge, recall detached units and the reserve. An unfinished pontoon gives no benefit.

| Order | Effect |
| --- | --- |
| Stand, delay, yield | Hold normally, bring up one more formation against a stronger attack, or concede ground for an extra section of movement against a stronger attack. |
| Volley | Use the stored battery to block three pressure, giving up its support later. |
| Reserve | Hold one formation outside the four slots until a shortfall calls it in. |
| March | Send a formation to help the convoy immediately and for two more engagements. Up to two can serve together. |
| Sortie | Grenadiers advance the train by twice their strength. |
| Counter | Grenadiers damage the attacker permanently and reduce incoming pressure. They get a damage bonus against cavalry. |
| Equip | Pioneers retire. Another formation gains a strength point immediately, up to three, stays in line and receives tools. It can build works or burn on a later road and act as a demolition party. On its first overrun it discards its tools and bonus instead of scattering. |
| Works | Send pioneers or equipped troops ahead to prepare cover for the next three engagements, four in a village. |
| Burn | Pioneers or equipped troops destroy infrastructure. The enemy loses pressure and time. All currently scattered formations are stranded. |
| Pontoon | Dispatch pioneers when the current stretch has more than three sections left before extra road costs. After two further engagements they return with a ferry. The project can span a junction. |
| Scout | Horse delay a following enemy, bring a strong friendly unit forward and improve arrivals. |
| Raid | Horse leave for one further engagement to damage and delay another enemy. Batteries are particularly vulnerable. |
| Rally | Line infantry recover scattered formations in order at strength one. Hospital wagons increase recovery. |

## The last crossing

Up to four formations stage at the bridge. Its normal capacity is two or three. A completed pontoon ferries one formation directly from the back of the queue during every wave, including the last. When none is waiting it adds one front crossing place. There is one free wave only if the guard held **and** advanced at least three sections on the final road contact. After every two waves pressure increases by one, up to three extra.

1. **Cross** any number up to capacity, leaving at least one formation. Send the weakest first. The strongest remaining troops cover the crossing and return to the queue. A shortage gives the bridge to the enemy.
2. **Keep** sets a specialist aside for one wave while others cross. That unit neither crosses nor defends. It stays ready for the next decision. The game prefers equipped troops, then pioneers, choosing the weakest within each class.
3. **Light** starts the fuse irrevocably. The chosen party stays behind and cannot defend. Without a specialist the weakest formation must improvise, using one crossing place for powder. A party with tools supplies one cover. The far bank automatically spends a stored volley if it can close a remaining gap of one or two.
4. **Last** is forced after a successful lighting. The party crosses first, accompanied by one other formation if skilled. The ferry can still help. The span is then destroyed. Both lighting and the last crossing must fit inside the deadline.

All eight players look ahead up to three river decisions and the forced last crossing. They compare complete sequences by rescues, breaking ties in favor of earlier finishes. They replan after each wave, so an actual crossing can last longer than the forecast. A party that lights the fuse on the deadline cannot get out.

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

## Decision experiments

Each of the 10,000 starts is played 26 times. The [control definitions](controls.js) list thirteen restrictions on road orders or routes, plus five extra runs. Replay any one by appending its name to player 5.

```sh
node sim/replay.js 54004 5 upgrades
node sim/replay.js 54004 5 long
node sim/replay.js 54004 5 longNoEquip
node sim/replay.js 54004 5 longNoPontoon
node sim/replay.js 54004 5 shortBridge
node sim/replay.js 54004 5 noKeep
```

The long runs use six road contacts, with the same river planner. Compare longNoEquip and longNoPontoon to long in the summary's sixContact field. All entries in sensitivity use the ordinary three-contact player as their reference. The river experiments change the captain only on arrival. shortBridge allows two river decisions plus the forced last wave. noKeep removes only the option of reserving a specialist. Both retain the original road planner and its expectations of the crossing.

## Files and checks

- The study sorts completed campaigns by seed before writing any results. Changing worker count leaves their order unchanged.
- The compressed CSV has one row per seed. Columns ending in 0–7 follow the policy IDs above. W means the withdrawal ended under friendly control. Count a win only when W accompanies at least seven saved. R means routed, C means bridge captured and T means overtaken at the deadline.
- Opening and plans record the adaptive player's doctrine IDs. Routes record 0 for direct and 1 for detour. Read these sequences as strings to preserve leading zeroes.
- The columns prefixed with `without_` record whether the adaptive player won after replanning under each restriction. For straightOnly and detourOnly the named route is the only one allowed at each junction. The five additional columns use the experiment names above. A blank means no extra run was requested.
- The summary includes a SHA-256 digest of the **uncompressed** CSV. Estimates use within-seed paired differences. Each interval approximates sampling variation across campaign setups under these rules. It cannot quantify model uncertainty or predict human win rates.

## Winning lines and unresolved campaigns

Run these after the main study to regenerate or check the replay records. The last command shows the first winning line found for a seed from the reference study, including cases the eight players all lost.

```sh
node sim/audit.js build
npm run verify:campaigns
node sim/replay.js 4146 witness
```

The audit also accepts a results directory after `build` or `verify`. For each seed it first replays a win from the eight main players or, failing that, from one of the eighteen experiments. For the remaining cases it explores legal histories offline with [beam search](search.js), retaining 32, 128, 512 and finally 2,048 candidate positions per turn. Starts still unresolved receive additional searches at widths 128, 512, 2,048 and 8,192, one favoring a ferry and one favoring preservation of the guard. Later passes run only on unresolved starts. This search can find evidence of a win. Its failures leave the result open if it ever discarded a position for lack of space.

The [audit](audit.js) independently checks every reported exhaustive loss without a width limit. It considers every legal order from each reachable position, stopping once a win, a terminal state or six irreversible losses make further search unnecessary. Scattered troops become irrecoverable at the bridge. A win during this check would fail verification.

[Witnesses](results/witnesses.csv.gz) contain a seed, source, number rescued and a string of orders. Each character indexes the current list of legal orders using A–Z, a–z, 0–9, dash and underscore. A blank sequence means no winning proof was recorded. The source is the first successful player or search, so frequencies of these labels depend on the order of checking. The [audit counts](results/audit.json) are separate from the benchmark win rates.

For a playtest draw from the inclusive seed range in playtestPool in [audit.json](results/audit.json), omitting every number in exclude. All excluded seeds remain in the benchmark. Never feed witness moves or future results to the player.

## Solve the river independently

`node sim/river-audit.js` reads the recorded three-contact adaptive plan for each start. The plan determines its road orders. The program plays the original captain from each resulting bridge position and checks the terminal cause, number rescued and turn against the CSV. It also evaluates **every legal river continuation** by backwards induction. Identical positions within an arrival share a value. Already evacuated troops cannot return, so their count is enough. The full river solver only sees the particular column that reached the river. It cannot change decisions made on the road.

The [river results](results/river.json) distinguish a missed opportunity on the river from an impossible rescue after a poor approach. An arrival can be winnable even when lighting immediately loses. A last window is a winning fuse decision after which postponing by even one wave would make seven rescues impossible. The deadlineForced subset has no legal waiting order.

## Compare the two versions

The [first study](https://github.com/hamorjoshua/LEONIDAS/blob/62572663f17192d31aa4db09a20725b887016019/sim/REPORT.md) is pinned to its original rules and order encoding. Its result files can be read directly from the parent revision. The comparison checks the CSV digests and pairs starts by seed, commander, weather, convoy and bridge width. The scenario generator is unchanged.

```sh
old=$(mktemp -d)
git archive 62572663f17192d31aa4db09a20725b887016019 sim/results | tar -x -C "$old"
node sim/compare.js "$old/sim/results"
```

Use each version's own simulator for its witnesses. The same character may select a different order after the rules change.
