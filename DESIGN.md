# 06 · Buffer Stack (Buffer-as-Health Stack): design notes

Living brainstorm doc.

## Pitch
A cycling deck where your buffer is both your hand and your health. Kit cards you store can be spent on effects *or* used to pay for incoming strikes, and if you can't pay, you burn kit cards for good.

## Core loop
- The front card is either a kit card (Store / Activate valve / Pass) or a strike (Resolve by paying from the buffer, or Delay once for +1 damage).
- Valves: A = damage, B = upgrade, C = reorder the top 3, D = restore burned cards.
- Win: deal 30 damage. Lose: fewer than 4 kit cards left.

## What's interesting
- **Buffer as health** is the standout: every stored card is both a resource and armour, so spending it to attack makes you fragile.
- **Delay** is a nice push-your-luck lever.
- Burning cards permanently thins your deck, so the run degrades in a meaningful way.
- Deep: random play and a shallow look-ahead never won, while a stronger search won every time.

## What isn't working yet
- Opaque: knowing when a strike is coming and what you can afford takes a lot of tracking.

## Ideas
- Always show the next strike and its cost against the current buffer value.
- Let the player draft new kit cards at LOOP so the deck grows as well as shrinks.

## Series-wide note
The UI always starts from seed 1 (`initRun()` / `initRun(1)` in `src/ui.js`), so every run is the same, even where the rules call for a shuffle. Fix this before judging replay value.
