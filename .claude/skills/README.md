# Project skills

Claude Code loads every folder here as a project skill, in every session that opens this repository.

## Source and license

These skills are copied unchanged from Emil Kowalski's public repository
[emilkowalski/skills](https://github.com/emilkowalski/skills), commit
`f2a50de0df80919bea4a498af1c7d2b38bce5ebf` (2026-12-02). They are MIT licensed,
Copyright (c) 2026 Emil Kowalski. The full license text is in
[LICENSE-emilkowalski-skills](LICENSE-emilkowalski-skills) and must stay with the copies.

To update, diff against a newer upstream commit, read every changed file, and bump the
commit hash above. Do not pull upstream changes in blindly.

## What is here

| Skill | Use it for |
| --- | --- |
| `emil-design-eng` | General UI polish: press and hover states, popover origin, transitions, review table |
| `animate` | Building one animation (gate, tool, properties, curve, duration, reduced motion) |
| `review-animations` | Strict review of motion code. Invoke by name only (`/review-animations`) |
| `animation-performance` | Janky or dropped-frame animations |
| `choreograph` | Several elements moving together (stagger, view swaps, exits) |
| `mobile-native` | Making the app feel native on phones: tap delay, 16px inputs, `dvh`, safe areas |
| `break-ui` | Stress-testing a screen with worst-case data (long Bangla/English names, huge counts, empty lists) |

Upstream skills these files mention but that were not copied (`pick-ui-library`,
`improve-animations`, `find-animation-opportunities`, `remove-animations`, `animate-expo`)
are not available here. Treat those references as pointers to upstream only.

## Project rules win

The skills are generic. Where they differ from this project, follow the project:

- `CLAUDE.md` and `docs/design-system.md` override these skills. Motion here is 150 to 250 ms,
  transform and opacity only, and uses the existing `--ease-precise` token in
  `src/app/globals.css`. Extend that token set; do not add a parallel one.
- Reduced motion: the project currently near-disables animation under
  `prefers-reduced-motion`. Keep that unless the design system is changed on purpose.
- Never show a success animation before the server has committed the posting.
- `break-ui` fixtures use invented people and medicines only. No real patient or customer
  data, and the Demo/Worst-case toggle stays dev-only (no dead buttons in production).
- No skill may add a dependency or call a paid service without the owner's approval.

## Why the rest were skipped

- `animate-expo`, `write-swift`: React Native and Swift, not used here.
- `fix-layout-shift`: ships a Node script that needs `playwright-core`, Google Chrome and
  `ffmpeg`. Useful later, but kept out until it is reviewed together with the Playwright
  setup in `tests/e2e`.
- `prototype`, `gestures`, `apple-design`, `learn-taste`, `animation-vocabulary`,
  `ask-emil`, `ask-sonner`, `pick-ui-library`, `improve-animations`,
  `find-animation-opportunities`, `remove-animations`: overlap with the skills above, target
  libraries this app does not use, or would push new dependencies. Add one deliberately if a
  phase needs it.
