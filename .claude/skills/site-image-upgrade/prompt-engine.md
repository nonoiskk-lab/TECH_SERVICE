# Prompt engine for THIRD SPACE images

## A. Weakness scan (run on every incoming prompt)

| # | Weakness | Test | Fix |
|---|---|---|---|
| 1 | No purpose | Which page and slot shows it? | State slot, display width, crop |
| 2 | No format | Aspect and pixels missing | 16:9 at 2400x1350 or larger for lead images; 4:3 for cards |
| 3 | No camera language | "nice photo" | Lens, height, angle, depth of field |
| 4 | No colour direction | generator picks orange and red | Name the palette (section C) and cap red |
| 5 | Unreal contents | invented equipment, famous screen content | List only equipment the venue has; screen shows an abstract gradient |
| 6 | People or text | faces, signs, logos | Say "no people, no readable text, no logos" and add the real logo in post |
| 7 | No series | each image a new style | Prepend the series preamble (section B) |
| 8 | No test | "looks good" | Gates: `npm run image-audit` plus manual list |

## B. Series preamble (paste at the start of every prompt)

"Photorealistic interior photograph, one consistent premium private venue in an Indian city: dark walnut wood slats, charcoal acoustic panels, matte black fixtures, soft warm-white ceiling light, one thin indigo LED strip as the only coloured accent. Natural colours, true white balance, 24 mm full-frame look, eye height 1.3 m, shallow depth of field on the hero object, crisp detail, no HDR glow, no lens flare, uncluttered."

## C. Colour direction (matches `docs/COLOUR_SYSTEM.md`)

- Base: warm neutral wood and charcoal, about 70 percent of the frame.
- Accent: indigo light close to `#5b5ce2`, 2 to 10 percent, as an LED strip or wall wash.
- Warm light: soft white around 3500 K, not deep orange. Orange and amber under 35 percent of pixels.
- Red: none. Saturated red under 6 percent of pixels (checked by `image-audit`).
- Never ask for "orange", "red velvet", "neon red", "sunset glow" unless it is the screen content.

## D. Slot specs

| Slot | File | Aspect, pixels | Subject | Screen or props |
|---|---|---|---|---|
| Home hero | `hero/third-space-hero.webp` | 16:9, 2400x1350 | wide view that shows theatre seating and a glass-walled podcast corner in one room | screen: abstract soft gradient |
| Private theatre | `gallery/third-space-theatre-sign.webp` | 16:9, 2400x1350 | back-corner wide shot, two rows of recliners, screen | screen: abstract gradient, no film |
| Podcast | `podcast/third-space-podcast.webp` | 16:9, 2400x1280 | two chairs, two boom mics, mixer, round table | no people |
| Studio | `studio/third-space-studio.webp` | 16:9, 2400x1350 | backdrop wall, ring light, camera on tripod, empty desk and chair | no people |
| Celebration | `celebration/...` | 4:3, 2000x1500 | balloon wall and cake table, empty room | no names, no text |
| Exterior and reception | `exterior/`, `reception/` | 4:3 | real photos only | do not generate |

## E. Worked example (theatre)

Weak: "private theatre with a big screen, cinematic, orange lighting, THIRD SPACE sign."
Weaknesses: no slot or pixel target (2), generator-chosen orange (4), drawn sign text (6), no series (7).
Strong: series preamble + "Wide back-corner view of a private theatre for 6 to 8 guests: two rows of dark grey recliners, a white 120-inch projection screen showing a soft abstract blue-to-lavender gradient, a thin indigo LED strip along the ceiling edge, walnut slat wall behind the screen, dark carpet. Plain blank wall panel where a sign will be added later. 16:9, 2400x1350. No people, no readable text, no logos, no film, no red, no orange glow."
Then: three variants, `npm run image-audit` on each, manual checklist, pick one.

## F. Negative list (append to every prompt)

"no people, no faces, no hands, no readable text, no signs, no logos, no brand names, no film posters or titles, no red or neon red, no orange glow, no lens flare, no HDR halo, no watermark, no extra equipment."


## G. Master prompt and expert audit

The full ready-to-paste master prompt, slot blocks, negative list and acceptance gate are in `third-space/docs/IMAGE_MASTER_PROMPT.md`. The last full expert audit is `third-space/docs/IMAGE_EXPERT_AUDIT.md`. Use those as the baseline; update them after each accepted image.
