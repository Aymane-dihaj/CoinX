# CoinX design system

The idea: **the market is a race.** Every coin starts at zero and runs to now. A page answers one question, says the answer in huge letters, then shows the track that proves it.

Tokens live in `src/index.css` and `tailwind.config.js`. Shared parts live in `src/components/race`. Build new pages from those before writing anything new.

## Colour

Two colours carry everything.

| Token | Value | Use |
|---|---|---|
| `track` | `#FFD700` | The ground of every page |
| `ink` | `#171200` | Text, rules, lines, filled buttons |
| `under` | `#F0C400` | Below the zero line, and hover |
| `pale` | `#FFF0A3` | Lightest step in the market map |
| `ink-soft` | `#4D4200` | Labels and hints |

- No red and no green. A plus or minus sign and the position on the track show direction, so colour-blind visitors lose nothing.
- For search, menus and toasts, swap the pair: ink ground, yellow text. Use the `on-ink` class.
- The only other colours are the coins' own logos.

## Type

One family, Archivo.

- `.headline` is wide and heavy. Use it for page statements and section titles.
- Body text is medium or bold, never light. Thin type is hard to read on yellow.
- Numbers that change or line up use `tabular-nums`.

## Shape

- Square corners. Only coin logos and the slider are round.
- 2px ink rules separate the main parts. Thin 25% ink lines separate rows.
- No shadows, gradients or cards.
- Controls are 44px or taller.

## The track

`Track` is the CoinX chart. Use it before adding another kind.

- The ink line is zero. Below it the ground turns darker.
- One line matters and is 4px thick. The rest are thin and stay behind it.
- When several lines matter, tell them apart by dash pattern, with the logo at the front of each.
- Use `scale="bent"` for a crowded field, so 1% and 70% both stay readable. Use `even` for up to five lines.
- Pair it with `ReplayBar`, so people can run the period again or drag to a moment.

## Parts

| Part | Use |
|---|---|
| `Page` | Navigation, page title, footer. Every page starts here |
| `Lead` | The statement at the top, plus one short explanation |
| `SubHead` | Section title |
| `Button`, `ButtonLink` | `ink` for the main action, `line` for the others |
| `Segmented` | One choice out of a few |
| `Field` | Number and text input with its label |
| `Lane`, `Lanes`, `EmptyLane` | One coin in a race: logo, line pattern, change. Used to pick, swap or remove coins |
| `Facts` | Small set of labelled numbers |
| `Standings` | Ranked list of coins |
| `MarketMap` | The whole market by size |
| `CoinLogo` | Official logo from CoinGecko |

## Motion

- Movement shows time passing or a value changing. Nothing moves for decoration.
- Charts draw on canvas and must hold 60 fps in Firefox, also while scrolling.
- With reduced motion, nothing plays by itself. Replay becomes "Next step".

## Words

- The home page says what CoinX is before anything else.
- The headline is the answer: "Ethereum is ahead", not "Comparison".
- Choices come before their result: coin pickers sit above the track, where they can be seen without scrolling.
- Short, plain sentences. No long dashes.
- Racing words belong in headlines. Labels, buttons and errors use the normal word.
- Errors say what happened and what to do next.

## Data

- Every CoinGecko call goes through `src/lib/gecko.ts`, which shares answers and falls back to the last good one.
- Never show a number that was not loaded or worked out from loaded data. With no data, say so.
- What people save stays in their browser. Say that where they enter it.
