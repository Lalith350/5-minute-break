# Five Minute Fun

Seventeen solo games, each a 5-minute score run: Bubble Burst, Hoop Hero, Beat Bugs, Sky Stack, Pin Party, Block Nest, Putt Pals, Hop Home, Merge Meadow, Goo Keep, Comet Squadron, Turbo Critters, Snow Slide, Sky Rings,
Blob Chain, Berry Trail, Brick Party. The 3D games use the small renderer in `js/lowpoly.js`.
Plain HTML, CSS and JavaScript. No dependencies, no build step.

## Run locally
Open `index.html` in a browser, or run `python3 -m http.server 3000`.

## Deploy to Vercel
**CLI:** in this folder, run `npx vercel` (preview), then `npx vercel --prod`.

**Dashboard:** push this folder to a GitHub repository, choose *Add New > Project* in Vercel,
import it, set Framework Preset to **Other**, leave the build command empty, and deploy.

## Notes
- High scores are saved in the player's browser only.
- The clock stops while paused or when the tab is hidden.
- Game length is `DURATION` in `js/core.js`. The speed ramps in Berry Trail, Snow Slide and Sky Rings also assume 300 seconds.

## Add a game
Create a file in `js/` that calls `Arcade.register({ id, name, blurb, help, create })`,
then add a script tag for it in `index.html`. `create(api)` returns `update(dt)`, `draw(ctx)`
and any of `down`, `move`, `up`, `key`, `release`.
