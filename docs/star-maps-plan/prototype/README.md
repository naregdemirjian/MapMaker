# Mock-up prototype for the star maps plan

A throwaway prototype. It made the pictures in `docs/STAR_MAPS_PLAN.md` and showed that borders can be
generated from claimed stars on the real catalogue. It is **not** part of the product, is not built or tested
with it, and nothing in `src/` uses it.

- `render.js` — the trial border generator (a reach round every held star, merged into smooth shapes, rivals
  competing where they meet), six trial themes, curved territory names, the tilt view. Browser code, no imports.
- `page.html`, `workspace.html` — pages that load it; `workspace.html` is the mock-up of the new screen.
- `shoot.mjs` — draws every picture into the folder above this one, using the project's own Playwright and the
  real star file `data/stars/hyg-50ly.json`.

```
node docs/star-maps-plan/prototype/shoot.mjs
```

Three of the typefaces are optional. Without them the pictures fall back to system fonts. To get them:

```
cd docs/star-maps-plan/prototype
npm i --no-save --no-package-lock @fontsource/rajdhani @fontsource/cormorant-garamond @fontsource/cinzel
```

The invented powers (Sol Commonwealth, Vega Concord and the rest) are examples only. Each simply holds the real
stars within a set distance of its capital on the map.
