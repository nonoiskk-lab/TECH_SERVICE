---
name: site-image-upgrade
description: Audit and upgrade the images on the THIRD SPACE site (third-space/). Measures every photo against the design system, lists the weaknesses with numbers, rewrites weak image prompts into strong ones, runs the right route (real photos first, AI only as labelled concept images), wires accepted images in, and reports honestly. Use when asked to update, replace, regenerate, fix or review site photos, hero images, gallery or any image prompt.
---

# Site image upgrade (THIRD SPACE)

Goal: every picture on the site is sharp, on-palette, truthful and consistent. Work like a senior art director plus QA: measure first, never guess, never claim more than was measured.

Project: `/home/user/TECH_SERVICE/third-space`. Read `AGENTS.md` and `docs/COLOUR_SYSTEM.md` before starting. The owner writes Hinglish; reply in Hinglish.

## Hard rules (never break)

1. **Truth over polish.** AI pictures are concept images. Never call one "our venue". Keep the label in `docs/ASSET_LICENCES.md` and in alt text. Real photos always win (`docs/PHOTO_SHOOT_GUIDE.md`, `npm run photos`).
2. **No fake people.** No AI face as a guest, staff or customer. No film title, poster, actor, brand or third-party logo.
3. **No generator text.** AI-drawn signs and words are wrong. The real logo is the traced mark (`public/brand/`); add it in post, never ask the generator to write "THIRD SPACE".
4. **No recolouring existing photos** to fit the palette (the owner rejected a purple regrade). Fix at the source: new generation or a real shoot.
5. **Never upscale and call it sharp.** Only pixels that exist count. If the full-size file cannot reach the sandbox (the proxy blocks Canva and Figma downloads), stop and say so.
6. **Tests stay at zero errors.** Typecheck, lint, build, unit and e2e. Preview first; production only after the owner says "haan". After every push give the preview URL and the production URL, and say if the preview is not READY.

## Procedure

### 1. Measure (always first)

```bash
cd /home/user/TECH_SERVICE/third-space && npm run image-audit
```

It writes `docs/IMAGE_AUDIT.md`: pixels against 2x of the displayed width, KB against the ceiling, share of saturated red, orange and indigo/violet light, alt-text length, and signs described in alt text. Quote these numbers; do not paraphrase them. Then walk the manual checklist at the end of the report with your own eyes (open the images with Read) and tick or fail each line, with a reason.

### 2. List weaknesses, worst first

One table: image, defect, measured value, rule it breaks, fix. Separate **fixable in code** (crop, slot, alt text, remove from page) from **needs a new picture**. Typical defects: orange/red dominance from the old design, red panels, mixed styles across the set, AI person, AI-drawn sign, 1600px source on a 2336px need, over-budget weight.

### 3. Strengthen every prompt (10x)

Never send the owner's one-line wish to a generator. Rewrite it with `prompt-engine.md` (same folder): purpose and placement, aspect and pixel target, camera and lens, composition, light in palette colours, materials, props that really exist, negative list, and the locked series preamble so all pictures look like one venue. Show the weak prompt, the weaknesses found in it, and the strong prompt. Generate 3 variants per slot, not 1.

### 4. Choose the route honestly

| Route | Use when | Limit to state |
|---|---|---|
| Real photos | always the first choice | needs the owner; `npm run photos` does the rest |
| Higgsfield CLI (`higgsfield generate ...`) | logged in and the host is reachable | `hf auth login`, workspace, credits |
| Vercel AI Gateway image tool | team authorised for AI Gateway | 401 means the owner must allow it |
| Canva or Figma image tools | only as a preview | the sandbox gets a thumbnail only; the owner downloads full size |

Try the tool; do not assume. If a route fails, say which step failed and what the owner can do in one line.

### 5. Gate every candidate

Put the file where the site reads it, run `npm run image-audit`, and accept it only if there is no FAIL. Then judge manually: one venue, no person, no generator text, right equipment. Reject and regenerate on any miss; say why.

### 6. Wire in and verify

Update `src/config/images.ts` (width, height, alt, the concept label), `docs/ASSET_LICENCES.md`, `docs/IMAGE_AUDIT.md`. Run gates, push to the dev branch, read the Vercel preview state for the new commit.

## Honest reply format (Hinglish)

1. What was measured (numbers from the report).
2. What was fixed, what was not, and why.
3. What the owner must provide, one line each.
4. Links: preview (say if not READY) and production.

Never write "perfect", "world-class" or "guaranteed". Write what was measured and what passed.
