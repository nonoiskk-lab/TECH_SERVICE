# Image expert audit: THIRD SPACE (4 Dec 2026)

Method: every image opened and inspected at full size plus 100 percent crops of faces, signs, equipment and hands, then measured with `npm run image-audit` (numbers in `docs/IMAGE_AUDIT.md`). Verdict: **no image is publish-grade yet.** All six are AI concept images made for the old orange design.

## Scorecard

| Image | Sharpness | Palette fit | Glitches and truth issues | Verdict |
|---|---|---|---|---|
| Hero (`hero/third-space-hero.webp`) | OK (1600 for 633 css) | FAIL: orange 71.4 percent, red 8.2 percent, indigo 1.6 percent | Orange sofa fills the bottom third and is soft; two rooms merged into one frame (theatre plus glass podcast and studio booth) that the real venue may not have; headphones and mixer labels are generator gibberish | Replace |
| Theatre (`gallery/third-space-theatre-sign.webp`) | FAIL: 1600 for 1168 css (needs 2336) | FAIL: orange 57.2 percent, red 12.0 percent | Sign is the generator's redraw of the logo ("THIRD" with a mic as the I), not the traced logo; screen is a retouched sunset made by a script, edges are visible on close look | Replace |
| Podcast (`podcast/third-space-podcast.webp`) | FAIL: 1600 for 1168 css | FAIL: red 20.2 percent, no indigo | Red wall and red cushions break the colour rule; headphone cups carry fake brand marks; marble veins and table reflection are plausible but unverifiable | Replace |
| Studio (`studio/third-space-studio.webp`) | FAIL: 1600 for 1168 css | FAIL: red 18.3 percent, no indigo | **AI-generated person** shown as a creator (fake face, hand on a laptop keyboard with soft fingers); red wall; camera screen shows tiny fake content | Remove from site, replace |
| Podcast sign (`gallery/third-space-podcast-sign.webp`) | Just under (1254 for 1280); 269 KB over the 220 KB ceiling | FAIL: orange 63.3 percent, red 7.3 percent | Logo repeated on a plant pot (inconsistent), AI-drawn sign, tiny fake camera screens, decor that may not exist | Replace |
| Creative sign (`gallery/third-space-creative-sign.webp`) | Just under (1254 for 1280) | WARN: orange 40.7 percent, no indigo | Bright cream daylight look, a different venue from the other five (series break); AI-drawn sign, mug logo | Replace |

## Weaknesses, worst first

1. **No real photograph exists.** Everything is generated, so any visitor who visits the venue sees a different room. Trust risk, and against the rule "real over generated".
2. **Colour mismatch.** Photos were made for orange; the site is indigo and lavender. Red appears at 7 to 20 percent in five of six images.
3. **A fake person** in the studio image.
4. **Not one venue.** Hero is warm orange, podcast is red, creative is cream daylight. Same style, light and materials are needed across the set.
5. **Generator text and logos** (signs, pot, mugs, headphones).
6. **Resolution.** Three lead images are 1600 px where 2336 px is needed for sharp 2x display.
7. **Weight.** One image is 269 KB against a 220 KB ceiling.
8. **Alt text claims** that describe the AI sign as the venue's sign.
9. **Items that may not exist** (globe, clapperboard, camera rigs, a glass booth). Showing equipment the venue does not have is a misleading claim.

## What "professional" means here (the bar every image must meet)

1. **One venue, one look.** Same walnut slat wall, charcoal panels, matte black fixtures, same lens (24 mm full-frame look), same eye height, same light, across all pictures.
2. **Palette by proportion.** About 60 percent neutral (charcoal and night `#14123a`, walnut), 30 percent cool lavender-white and indigo-tinted light (`#ecebff`, `#5b5ce2`), at most 10 percent warm spark highlights (`#ffb454`: lamps, practical lights). Saturated red under 6 percent (none by design), orange and amber under 35 percent.
3. **Sharp where the eye lands.** Focus on the hero object, clean edges, no smeared texture, no plastic skin, noise-free shadows.
4. **Physically plausible.** Straight verticals, consistent shadows, reflections that match, correct perspective, no melted objects, no duplicated objects, correct number of chair legs, hands and cables.
5. **Truth.** Only equipment and rooms that really exist. No people unless consented. No generator text; the real logo is added afterwards.
6. **Fit.** Delivered at 2x the displayed width, the exact aspect of its slot (16:9 or 4:3), under the KB ceiling, WebP.

## Glitch checklist (every image, at 100 percent, all items must be "none")

Hands and fingers, faces and eyes, duplicated or merged objects, warped straight lines, chair and table legs count, cables going nowhere, text or numerals anywhere, logos, reflections that do not match, floating objects, texture smears (carpet, wood), banding in gradients, halos around bright lights, cut-off equipment at the frame edge, wrong shadow direction, screen content (must be an abstract gradient).

## Can this be made zero-glitch?

- A **real photograph** is the only route with a guaranteed zero-glitch result.
- An **AI image** can only be accepted after it passes `npm run image-audit` and the glitch checklist above on a 100 percent view. Generators do not guarantee zero glitches; the gate is what makes it zero, by rejecting and regenerating.
- This session cannot generate full-size images yet: AI Gateway returns 401 (needs owner authorisation), Higgsfield needs login, and Canva/Figma give only a thumbnail through the sandbox. See `.claude/skills/site-image-upgrade/SKILL.md`.
