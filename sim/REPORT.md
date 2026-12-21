# In Good Order · 10,000 campaigns

**Keep the retreat and the changing order of march. The strongest decisions concern when to buy time and which troops can be spared.** The evidence for building up individual formations is much weaker. The next prototype should test those decisions on a small set of verified roads before expanding the card pool.

[Rules and reproduction](README.md) · [Summary](results/summary.json) · [Campaign records](results/campaigns.csv.gz) · [Verified lines](results/witnesses.csv.gz)

## What won

Each player faced the same 10,000 starting positions, with 2,000 per enemy commander. A win required getting at least seven of twelve formations out and denying the crossing, or destroying the pursuing force and bringing at least seven organized formations home. Mean rescues include losses.

| Player | Wins | Win rate | Mean rescued | All twelve |
| --- | ---: | ---: | ---: | ---: |
| Generalist, three contacts ahead | 7,792 | 77.92% | 8.70 | 2,944 |
| Adaptive, three contacts ahead | 7,291 | 72.91% | 8.01 | 2,226 |
| Defence in depth | 5,241 | 52.41% | 6.30 | 2,395 |
| Adaptive opening, then locked | 5,002 | 50.02% | 5.79 | 1,502 |
| Scorched earth | 4,418 | 44.18% | 4.92 | 611 |
| Fighting retreat | 4,108 | 41.08% | 4.77 | 1,227 |
| Counteroffensive | 2,681 | 26.81% | 3.47 | 588 |
| Forced march | 2,466 | 24.66% | 3.19 | 89 |

**There is a reason to reconsider a plan mid-retreat.** The adaptive player changed an order by switching doctrines in 9,729 campaigns. It averaged 3.39 such switches and used at least three doctrines in 7,935 campaigns. Against the same opening choice held for the whole retreat, replanning turned 2,486 losses into wins and 197 wins into losses. That is a gain of 22.89 percentage points, with an approximate paired 95% interval of 21.98 to 23.80 points. The locked player also gives up repeated lookahead.

**The generalist is the more demanding comparison.** It ranks up to five distinct orders using a common set of priorities and follows each for the same three contacts. The adaptive player asks five doctrines to propose continuations. Several may recommend the same opening move. The generalist alone won 1,019 of their paired contests, the adaptive player alone won 518. The generalist advantage was 5.01 points, with an approximate interval of 4.25 to 5.77 points. Broader candidate coverage is one plausible explanation. A useful next trial would give duplicate proposals to unexplored legal orders and hold the evaluation budget constant.

For the player interface, expose the consequences of possible orders. Keep doctrines as opponents and test strategies. A permanent choice of doctrine at the start would constrain some of the best play.

## Which strategies have a place?

Defence in depth placed first among fixed players against every enemy commander. Each fixed doctrine also won some campaigns that defeated the other four.

| Fixed doctrine | Pursuer | Methodical | Manoeuvrist | Opportunist | Cautious | Only fixed winner |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Defence in depth | 20.90% | 54.35% | 47.55% | 71.95% | 67.30% | 703 |
| Scorched earth | 20.30% | 36.50% | 42.75% | 65.40% | 55.95% | 401 |
| Fighting retreat | 14.15% | 31.40% | 36.85% | 67.00% | 56.00% | 200 |
| Counteroffensive | 7.75% | 30.90% | 22.55% | 41.10% | 31.75% | 155 |
| Forced march | 3.90% | 22.65% | 18.20% | 45.05% | 33.50% | 54 |
| **Adaptive** | **43.35%** | **76.00%** | **69.65%** | **87.60%** | **87.95%** | — |
| Generalist | 53.25% | 81.10% | 74.90% | 91.30% | 89.05% | — |

- At least two fixed doctrines succeeded on 5,023 starts. All five succeeded on 1,112. Exactly one succeeded on 1,513.
- The adaptive player won 1,191 campaigns that defeated all five fixed players. At least one fixed player succeeded on 436 campaigns the adaptive player lost.
- The counteroffensive destroyed every pursuing contingent 695 times. Of those, 672 saved enough troops to win. Its high cost is visible in 916 defeats at the deadline.
- The adaptive player recovered to win 145 of 2,338 campaigns in which the organized force fell to six or fewer before the bridge. Recovery exists, but it is rare. This group includes losses where some troops had already become irrecoverable.

## Which orders mattered?

The adaptive player replanned from the beginning of each seed under each restriction. The unrestricted win rate was 72.91%. The last two columns count outcomes that flipped in either direction. Removing an option can steer a bounded planner away from a bad decision. These are effects on this player's choices. A lost comparison cannot establish that the missing order was the only winning move.

| Restriction | Win rate | Wins lost | Wins gained |
| --- | ---: | ---: | ---: |
| No demolition | 62.64% | 1,388 | 361 |
| No fieldworks | 62.77% | 1,334 | 320 |
| Direct roads only | 63.04% | 1,163 | 176 |
| No counterattacks or raids | 67.62% | 939 | 410 |
| No convoy detachments | 70.47% | 771 | 527 |
| No rallying | 70.58% | 561 | 328 |
| Detours only | 70.73% | 965 | 747 |
| No sorties | 72.38% | 504 | 451 |
| No cavalry scouting or raids | 72.70% | 252 | 231 |
| No reserve | 72.70% | 97 | 76 |
| No pontoon | 73.08% | 39 | 56 |
| No equipment upgrades | 73.11% | 62 | 82 |
| No voluntary withdrawal | 73.21% | 150 | 180 |

**Prioritize the engineers' choices.** Giving up demolition cost 10.27 points. Giving up fieldworks cost 10.14. Equipment upgrades and pontoons had small net effects with intervals spanning zero. The adaptive player ordered only 805 upgrades and 166 pontoons across 10,000 campaigns. A pontoon takes four further engagements, beyond the three-contact projection. Test a longer planning horizon and an explicit forecast of downstream rescue capacity before dropping it.

For route design, 263 campaigns were won with free route choice and lost under both fixed road rules. Conversely, committing to the detour every time came within 2.18 points of free choice overall. Give the direct road a stronger situational appeal. One possible change would let an early arrival move the gun train over before the first enemy wave.

## Fairness and replayability

| Evidence | Campaigns |
| --- | ---: |
| Won by at least one of the eight players | 8,431 |
| Additional wins found by restricting the adaptive player's menu | 404 |
| Further wins found by offline search | 783 |
| **Total with a replayed winning line** | **9,618** |
| No answer within the search budget | 371 |
| No possible win under the model, checked exhaustively | 11 |

All 11 proven losses began in fog. The affected seeds were 471, 2106, 2306, 4113, 4146, 4353, 5247, 8463, 8758, 9366 and 9616. In fog against the Pursuer the adaptive player won only 89 of 666 campaigns (13.36%). Fog and pursuit speed both reduce how many troops can reach the line. Test a minimum arrival window before adjusting all five enemies.

For immediate playtests, draw from seeds with a verified win. Keep unresolved positions for study. Every main player shared the same bridge procedure, and none surrendered the bridge by failed defence. They could see danger and cut it early. That limits how much this experiment tells us about the tension of the last crossing.

## Three replays worth examining

**Seed 20, the recovery.** In fog at the ford the adaptive army fell to five organized formations. On the plain it used a sortie, a counterattack and fieldworks. It rallied twice on the ridge, then brought nine formations over a two-place bridge. Every other main player failed. The opening-locked player routed.

**Seed 103, the cost of changing plans.** Sticking with defence in depth saved nine. The adaptive player left that plan, eventually burned the ford with two formations scattered and fired the bridge after saving four. The generalist saved ten.

**Seed 31, the hidden win.** All eight players missed the target. Search found a legal sequence saving eight. This is a useful difficulty test for a future interface.

```sh
node sim/replay.js 20 5
node sim/replay.js 20 6
node sim/replay.js 103 5
node sim/replay.js 103 7
node sim/replay.js 31 witness
```

## Scope

This is the first operational simulation. It aggregates small card actions into one order per engagement. The adaptive player averaged 15.32 orders including bridge waves. The study cannot establish a 30–45 minute play time, player enjoyment or long-term human replayability.

The benchmark used seeds 1–10,000 after separate pilots above 50,000. Eight players and thirteen restricted variants yielded 210,000 runs. No seeds were removed. The diagnostic search came afterwards. Its lines are excluded from player scores. The game is deterministic with public information. The paired intervals use one observation per campaign. Balancing conclusions apply to this generator, victory threshold and set of programmed players.
