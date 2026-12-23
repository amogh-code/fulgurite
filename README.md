# Fulgurite

**Surprise a machine. A ten-minute test of creative intelligence: you make five things while it guesses every move, and you score by being hard to guess and still making sense.**

Play it: https://amogh-code.github.io/fulgurite/

![A glass sculpture grown from one player's moves](shots/result.jpg)

A fulgurite is the glass left when lightning strikes sand.

## The idea

A machine reads every move twice. First it knows only the past and bets on what you will do. Later it sees everything and looks for a reason.

    strike = -log2 P(move | what came before)
    smoke  = -log2 P(move | everything else)
    glass  = strike - smoke

Habit never strikes. Randomness strikes all day and leaves smoke. Glass takes both a surprise and a reason.

## Checks

| Average glass, in bits | Made | Shuffled or wrong |
|---|---|---|
| Folk tunes, 64 notes | 51 | -1 |
| Grids drawn by people (ARC) | 21 | 7 |
| Three-word puzzles, right or wrong answer | 18 | 3 |

It has not been tested on a group of people. It can't rank or diagnose anyone.

## Run it

No build step. Serve the folder with any static server, for example `npx http-server`, and open it.

    node --test                     engine checks
    node tools/ceiling.mjs sand 10  search for the most glass a room allows

`src/engine` scores, `src/rooms` holds the start page, the five rooms and the result, `src/stage` draws and plays.

Data sources and licences are in [CREDITS.md](CREDITS.md).

Built by Amogh Sai Krishnan. More at [All my cool projects](https://amogh-code.github.io/).
