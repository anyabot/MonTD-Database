# Monmusu TD Database

A fan-made database for **Monster Musume TD** (モンスター娘TD): monster girls with their icons, battle sprites,
story art and voices, plus equipment icons and event art.

A React (Vite) site on the shared [game-hub](https://github.com/Altterisk/game-hub) shell. The data under
`public/data/` is loaded as static files; art is served from the [Altterisk-Sites](https://github.com/Altterisk-Sites) `MonTD-assets`
repositories (see `.env.production`).

## Run

```sh
npm install
npm run dev
```

`npm run build` type-checks and builds to `dist/`. `npm run lint:design` checks the shared design contract.

## License

Code: AGPL-3.0-or-later. Monster Musume TD art and data © DMM GAMES; this site is not affiliated with the game's
publisher.
