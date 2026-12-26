# Master prompt: THIRD SPACE images

Use for any generator (Higgsfield, GPT Image, Flux, Canva). Paste PART 1 + the slot block from PART 2 + PART 3. Generate 3 variants. Accept only after the gate in PART 4. Always label AI output as a concept image.

## PART 1: Style bible (same for every image so all look like one venue)

Photorealistic interior photograph taken by a professional architectural photographer in one premium private entertainment and recording venue in an Indian city. 24 mm full-frame look, camera at eye height 1.3 m, perfectly vertical walls, shallow depth of field only on the hero object, tack-sharp focus, clean low-noise shadows, natural material textures, true white balance, no HDR halo, no lens flare, no glow.

Materials: dark walnut wood slat walls, charcoal acoustic panels, matte black metal fixtures, dark grey fabric and leather, polished dark floor with a plain low-pile carpet.

Colour palette by proportion: about 60 percent neutral charcoal, near-black navy (#14123a) and walnut; about 30 percent cool lavender-white (#ecebff) and indigo-tinted light (#5b5ce2), as one thin LED strip or soft wall wash; at most 10 percent warm amber highlights (#ffb454) from small lamps. Soft white key light around 3500 K. No red anywhere. No saturated orange.

## PART 2: Slot blocks (append one)

| Slot | Aspect and size | Block |
|---|---|---|
| Hero | 16:9, 2400x1350 | "Wide view of the private theatre from the back corner: two rows of dark grey recliners facing a 120-inch white projection screen that shows a soft abstract blue-to-lavender gradient, indigo LED strip along the ceiling edge, walnut slat wall, blank dark wall panel at left." |
| Theatre | 16:9, 2400x1350 | "Low-angle close view of two dark grey recliners with cup holders in front of the screen, abstract gradient on screen, indigo LED floor strip, plain carpet." |
| Podcast | 16:9, 2400x1280 | "Two charcoal armchairs facing each other across a round dark walnut table, two black boom-arm microphones, one compact mixer, two closed-back headphones, one small plant, walnut slat wall behind, indigo LED strip, no people." |
| Studio | 16:9, 2400x1350 | "Plain backdrop wall with seamless paper, one ring light, one softbox, one camera on a tripod, an empty desk with a laptop closed and a microphone on a boom arm, empty chair, no people." |
| Celebration | 4:3, 2000x1500 | "Empty private room set for a birthday: a balloon arch in white and lavender, a cake table with a plain white cake, warm fairy lights, no text, no names, no people." |

## PART 3: Negative prompt (always append)

no people, no faces, no hands, no readable text, no numbers, no signs, no logos, no brand names, no film posters or titles, no watermark, no red, no neon, no orange glow, no lens flare, no HDR halo, no extra or duplicate objects, no warped lines, no melted objects, no reflections that do not match, no floating objects, no fake screen content.

## PART 4: Acceptance gate (all must pass)

1. `npm run image-audit` shows no FAIL for the file (sharpness at 2x, weight, red, orange, indigo).
2. Open at 100 percent and tick every item of the glitch checklist in `docs/IMAGE_EXPERT_AUDIT.md`.
3. Same style as the images already accepted (side by side).
4. No equipment or room element that the venue does not really have.
5. The real logo is placed in post (from `public/brand/`), never drawn by the generator.
6. Alt text says what is shown and keeps the concept label.

Fail any item: regenerate with the failing item named in the prompt ("fix: warped chair leg"). Real photos replace all of this as soon as they exist (`docs/PHOTO_SHOOT_GUIDE.md`).
