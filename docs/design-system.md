# Design system — Precision Monochrome

An original identity inspired by the black-and-white restraint of Samsung's product design, not a copy of it. Operations are the product; decoration only where it helps orientation (login, onboarding, overview). No Samsung logos, typefaces, layouts or images are used.

## Principles

1. **Ink on paper.** Near-black ink on a cool off-white canvas; hierarchy from weight, size and space, not colour.
2. **One accent, rarely.** Cobalt marks focus and the single most important action state. Semantic success/warning/danger always come with an icon or words.
3. **Depth by layers.** Canvas → surface → raised surface; 1 px hairline borders plus soft, low shadows. No glassmorphism on data.
4. **Numbers are first-class.** Tabular numerals everywhere money or quantity appears (`.num`), right-aligned in tables, BDT with South-Asian grouping (৳1,23,456.00).
5. **Fast hands.** 44 px minimum touch targets, bottom navigation on phones, ⌘K command palette and keyboard paths on desktop.
6. **Honest motion.** 150–250 ms, transform/opacity only, never a success animation before the server commits, everything respects `prefers-reduced-motion`.

## Tokens (`src/app/globals.css`)

| Token | Light | Dark |
|---|---|---|
| canvas | #F5F5F7 | #101114 |
| surface | #FFFFFF | #1C1D21 |
| ink | #111114 | #F6F6F8 |
| muted | #62646D | #A8A9B2 |
| border | #E1E2E6 | #34363D |
| accent (cobalt) | #1F4FD8 | #7C9CFF |
| success / warning / danger | #12733F / #8A5A00 / #B42318 | #5CD394 / #F2C063 / #FF8A80 |

Radius: cards 16 px, controls 12 px, pills full. Spacing: 4/8 px scale. Type: Geist (Latin) + Noto Sans Bengali, both self-hosted at build by `next/font` (no runtime font requests). Display 32–40 px, tracking −0.035 em; body 15 px; labels 12–14 px. Easing `cubic-bezier(0.2, 0, 0, 1)`.

Contrast: ink/canvas ≈ 17:1; muted/surface ≈ 5.9:1 (light) — AA for body text. To verify with tooling in Phase 8.

## Components (Phase 1)

Button (primary/secondary/ghost/danger, loading state), TextField/SelectField (visible labels, hint, inline error, `aria-invalid`), Badge, Notice, EmptyState, PageHeader, Skeleton, Shell (sidebar + sticky top bar + mobile bottom nav), CommandPalette (focus contained, Esc, arrows, Enter), ThemeToggle (light/dark/system, no flash), AuthStage (CSS perspective stack, decorative, `aria-hidden`).

## Layout

Phones (360/390/430): single column, bottom nav Home/Sell/Inventory/Alerts/Studio (only shipped routes appear), sticky header, sheets for forms. Tablet 768/1024: two-column cards. Desktop 1440: 264 px sidebar, 1200 px content, Studio area rail. No horizontal page overflow; dense tables become summary cards on phones.

## Motion and depth

- Login: stacked panels in CSS 3D perspective, slow float (9 s, alternate), static under reduced motion. No WebGL, no video.
- Sidebar active indicator: shared-layout spring (Motion `layoutId`), instant under reduced motion.
- Command palette: 150–180 ms fade + 8 px rise.
- Not allowed on POS, stock entry, checkout or data tables: 3D, autoplay video, heavy blur.

## Reference research

Links found by web search on 2026-12-04. They have **not yet been visually reviewed** in a browser; the notes are what each source is known for and what to look for during the Phase 8 design pass, not claims about their current pages.

| Reference | Look for | How we adapt it |
|---|---|---|
| [Samsung One UI overview](https://developer.samsung.com/one-ui/overview.html) | reachability (content low, viewing area high), restrained surfaces | mobile actions in the lower half; sticky checkout |
| [Samsung One UI color system](https://developer.samsung.com/one-ui/color/system.html) | neutral-first palettes | monochrome base + single accent |
| [Samsung One UI layout & typography (accessibility)](https://developer.samsung.com/one-ui/accessibility/layout-and-typo.html) | readable sizes, touch targets | 15 px body, 44 px targets |
| [Samsung Design – One UI](https://www.design.samsung.com/global/contents/one-ui) | calm motion, depth | layered surfaces, quiet transitions |
| [Linear – navigating Linear](https://linear.app/enablement/guide/navigating-linear) | keyboard-first navigation | ⌘K palette, shortcuts in later phases |
| [Linear changelog – contextual command menu](https://linear.app/changelog/2019-10-07-contextual-command-menu) | context-aware commands | POS/catalog actions in palette (Phase 4) |
| [Superhuman – building a command palette](https://blog.superhuman.com/how-to-build-a-remarkable-command-palette/) | discoverability, speed | grouped results, Enter to go |
| [Stripe Apps UI components – Table](https://docs.stripe.com/stripe-apps/components) | precise financial tables | right-aligned tabular numerals, quiet row separators |

The full moodboard with screenshots is a Phase 8 deliverable (needs browser review of each reference).
