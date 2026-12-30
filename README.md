# Last Card

**English** · [Tiếng Việt](README.vi.md)

**Empty your hand first and you win. Easy, until somebody throws a bomb.**

An online card game for 2 to 10 players. Match the color or the number, and watch out for bombs, duels, hand swaps and draw stacks that just keep growing.

### [▶ Play now at lastcard.workday.com.de](https://lastcard.workday.com.de)

No sign-in needed against bots. Online games use your Google account.

![Last Card home page](docs/images/en/hero.webp)

## How do you play?

1. **Join a room.** Create one and send the 4-character code to your friends, join an open room, or warm up against bots.
2. **Play cards.** Same color, same number, or any black card. No rules to memorize: on your turn, the cards you can play light up.
3. **Finish first.** Whoever empties their hand first wins, but your last card cannot be black. Hold more than 30 cards and you are out!

![A six-player table in the Sunset theme](docs/images/en/table-sunset.webp)

Got a pair, a run or three pairs in a row? Play the whole set at once. Facing a draw stack? Block it, pile more on for the next player, or grit your teeth and draw it all.

## One card can flip the whole game

Every action card shows what it does right in the middle: a +8 really has eight cards fanned out on it.

![The special cards](docs/images/en/special-cards.webp)

There is also **/2** (draw only half, or a quarter if you play two), **Reverse**, **Steal**, **Gift**, **Eye**, **Draw-until-color** and more. Strong cards usually have an answer: Shield and Counter stop draw stacks, bombs and even a Swap.

The full rules are in the game, under **Rules**.

## What else is in there?

- **Three themes, three background tunes:** Sunset, Night and Tea house, plus seasonal decorations such as Tet, Mid-Autumn and Christmas.
- **Your own deck:** pick Default, Lite or Chaos, or set the count of every card, 4 or 5 colors, a time limit, and a 25 or 30 card hand limit.
- **Short on players? Play anyway:** fill the table with bots, and friends can still sit down mid-game.
- **A leaderboard and 28 achievements:** wear a badge next to your name and unlock card backs, each with its own pattern.
- **Room chat and spectating,** in English and Vietnamese.

![Seven card backs, from Classic red to Midnight](docs/images/en/card-backs.webp)

| Night | Tea house |
|---|---|
| ![Night theme: a +2 is on its way to another player](docs/images/en/table-night.webp) | ![Tea house theme: somebody just played a Swap](docs/images/en/table-tea.webp) |

### Just as good on a phone

Play in the browser, or add it to your home screen to run it full screen like an app.

<p align="center">
  <img src="docs/images/en/phone-turn.webp" width="30%" alt="Your turn, on a phone">
  <img src="docs/images/en/phone-duel.webp" width="30%" alt="Choosing who to duel">
  <img src="docs/images/en/phone-stack.webp" width="30%" alt="A draw stack has grown to 14 cards">
</p>

## For developers

TypeScript end to end: React + Vite in the browser, Cloudflare Workers + Durable Objects on the server, Firebase for sign-in only. The server checks every move and keeps everyone's hand, so there is no peeking.

```bash
npm install
cp env/.env.local.example env/.env.local
npm run dev
```

That is enough to play against bots at http://127.0.0.1:3000. To run the online part too, see the first page below.

- [Local setup, code layout and tests](docs/DEVELOPMENT.md)
- [Deploying](docs/DEPLOY.md)
- [Detailed rules](docs/last-card-rules.md)
