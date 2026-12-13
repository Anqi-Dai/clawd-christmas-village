# 🎄 Clawd's Christmas Village

A cozy, low-poly 3D Christmas village for **Clawd**, the little Claude Code robot. Runs in the browser (Three.js + Vite).

## Run it

```bash
npm install
npm run dev      # open the printed localhost URL
npm run build    # static site in dist/
```

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move (Shift to run) |
| Space | Jump |
| Mouse drag / wheel | Orbit / zoom camera |
| E | Interact with the glowing prompt |
| C | Open the wardrobe anywhere |
| G | Give a gift to a nearby friend (Santa suit on) |
| Esc | Close a panel / leave the booth |

## Things to do

- **Big tree**: clear glass baubles with tiny AI treasures inside (GPU, server rack, terminal mug, battery, token, neural net, floppy).
- **Santa Clawd**: grab the gift sack under the tree, then press G near Mochi, Bolt, Snowbyte or Jingle to give them a gift.
- **Clawd's Closet**: hats, eyewear, scarves and outfits.
- **Byte Café**: order from Nova, Pixel and Echo, three original robot baristas.
- **Merry-go-round** with robot reindeer, and a **zip line** from the tall tower.
- **Frozen lake**: Clawd puts on skates automatically and glides.
- **Selfie Booth**: pick a pose, invite friends for a group shot, snap; the photo saves as a PNG.

## Art direction

Low-poly with chamfered, higher-facet shapes. Palette: rust, emerald, mustard, cranberry and snow white, under a twilight sky with broad Colorado-style mountains.

## Deploy

`.github/workflows/pages.yml` builds and deploys to GitHub Pages on every push to `main`. Turn it on once in **Settings → Pages → Source: GitHub Actions**.

## Code map

- `src/main.js`: renderer, input, camera, game modes and UI
- `src/world.js`: village layout, attractions, mountains, forest
- `src/clawd.js`: Clawd model, poses, accessories, baristas
- `src/items.js`: AI-themed gifts and gift boxes
- `src/palette.js`: palette and geometry helpers



## Music

`public/audio/bgm.mp3` is the background track (Angel's Suno song). It starts on the first click, tap or key press, crossfades over 3 seconds at the loop point, and the 🔊 button (or M) mutes it.

## Phone controls

Left stick moves (push all the way to run), drag the scene to look, pinch to zoom. Buttons: ✋ interact, ⤒ jump (snaps a photo in the booth), 🎁 gift, 👗 wardrobe. Tapping the prompt also interacts.

## Bonfire and live band
- Walk north of the big tree to find the **bonfire** and the **Campfire Stage**.
- Press **E** at the fire to sit on a log and toast a marshmallow (it browns after a few seconds).
- The robot band plays live (synthesized in the browser, public-domain carols). It gets louder as Clawd walks closer, pans left/right with the camera, and the background track fades down near the stage.
- Press **E** in front of the stage to dance. Move or press E again to stop.
