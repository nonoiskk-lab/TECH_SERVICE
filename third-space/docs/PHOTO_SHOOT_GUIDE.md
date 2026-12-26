# Photo shoot guide: real venue photos in one afternoon

Real photos of the real rooms beat any AI picture: they are what guests will actually see, they build trust, and Google ranks real local photos. A recent phone (12 MP or more) is enough. The site is already built to take them: drop the files in, run one command, done.

## Phone settings (2 minutes)

- Use the main (1x) camera, not the zoom. Wipe the lens. Hold the phone sideways (landscape) for almost everything.
- Turn grid on. Keep the horizon level and the walls vertical. Stand in a corner for room shots, so the whole room fits.
- Switch off beauty filters and HDR flash. Turn the room lights on; switch off mixed colours (set the LED strip to its normal colour).
- Do not move phone while it shoots; tap to focus on the screen or the sign, take 2 to 3 shots of each frame.
- Photos with people: only with their written consent. Empty-room shots are best.

## Shot list (about 40 photos, 90 minutes)

| Folder | What to shoot | Count |
|---|---|---|
| `theatre` | Wide shot from the back corner (screen + seating), wide from the front (seats), recliner close-up, screen on with a neutral picture (no film title, no actor), lighting close-up, entry door, snack counter | 8 |
| `podcast` | Wide shot of the room, mics and boom arms close-up, mixer, two seats from the guest side, wall panels, camera angle (what a video looks like) | 7 |
| `studio` | Backdrop wall, light kit, green screen, product table with a sample shoot, equipment close-up, wide shot | 7 |
| `celebration` | One decorated set-up per package (birthday, anniversary, proposal) before guests arrive, cake table, balloons, name board | 8 |
| `exterior` | Building from the road, signboard, entrance, parking, the lift or stairs, 4 to 5 photos along the route from the main road | 7 |
| `reception` | Reception desk, waiting area, THIRD SPACE sign on the wall | 3 |

Best light: daytime for exterior; for rooms switch on every light so nothing is dark. Do not take photos of third-party posters, film titles or logos on the screen.

## Put them on the site

1. Copy the photos from the phone to the computer. Do not edit or compress them; bigger is better.
2. Create `third-space/incoming/<folder>/` (folders above) and put the photos inside.
3. Run:

```bash
npm run photos
```

4. The command makes `public/images/<folder>/<name>-800.webp`, `-1600.webp` and `-2400.webp` (it never upscales, strips location data, fixes rotation) and tells you which photos are too small for a hero or the lead gallery image (need 2400 px wide, which any modern phone gives).
5. Send the folder or the command output to Claude: it wires the photos into the hero, cards, gallery and Visit page, writes the alt text, removes the "concept image" label, runs all tests and gives you the preview link.

## What the site does until then

The current rooms are AI-generated concept images, labelled as such in `docs/ASSET_LICENCES.md`. They stay until real photos replace them. No image is ever described as the real venue unless it is.
