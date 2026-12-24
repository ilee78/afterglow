# afterglow

Predicts how vivid the next week of sunsets will be, from 0 to 100.

**Try it:** https://ilee78.github.io/afterglow/

    npm install
    npm start        # scan the QR code with Expo Go, or press w for web
    npm test         # scoring model tests
    npm run build:web  # static web build in dist/
    npm run live     # print live scores for a few cities

Node 24 is installed inside the project (the `node` dev dependency), so an older system Node is fine.

## How the score works

`src/score.ts` multiplies five parts, because one failure is enough to ruin a sunset:

- **Clouds to catch the light:** broken mid and high cloud is best.
- **Path for the sun:** cloud 80, 170 and 280 km away toward the sunset, where the light has to pass.
- **Open sky overhead:** low cloud hides the view.
- **Air clarity:** haze and very humid air mute color.
- **Dry weather:** rain at sunset hides it.

The curves are set by hand and have not been checked against real sunsets.

Data: [Open-Meteo](https://open-meteo.com) (CC BY 4.0) and CAMS. The free API is for non-commercial use.

Every push to `main` publishes the web app through `.github/workflows/web.yml`.
