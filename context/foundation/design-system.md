---
project: bible-app
created: 2026-12-25
updated: 2026-12-25
---

# Bible App — Design System

The single source of truth for how the app looks. Every UI change, by a person
or an AI agent, follows this file. Token **values** live only in
`app/globals.css`; this file explains what each token is for.

Principle: **the Word comes first.** The interface is quiet and the text is
clear. One color leads to action (lapis), one marks light (gold). Everything
else is ink and vellum.

## Hard rules

1. **Tokens only.** No hex, `rgb()`, `hsl()` or `oklch()` values and no Tailwind
   palette classes (`bg-yellow-500`, `text-gray-400`) in `app/` or `components/`.
   Use the semantic classes below. `pnpm lint` enforces this
   (`scripts/check-design-tokens.mjs`); `components/ui/` and `app/globals.css`
   are the only exemptions.
2. **Components first.** Build screens from `components/ui/` (shadcn/ui) and the
   app components listed below. Extend an existing component before writing a
   new one; do not restyle a primitive ad hoc at the call site.
3. **Lapis is for actions** and the "current" state only. **Gold is for
   highlights and AI search hits** only. Never use either as decoration.
4. **Both themes.** Every change must work in light and dark. Tokens switch
   automatically; do not write `dark:` color overrides.
5. **Contrast** at least 4.5:1 for text, 3:1 for text of 24 px and larger.
6. **Touch targets** at least 44 × 44 px.
7. **Borders, not shadows.** Shadows only under sheets, dialogs and toasts.
8. A new token or a changed value is a design decision: propose it, do not add
   it silently.

## Color tokens

| Token (Tailwind class) | Light | Dark | Use |
|---|---|---|---|
| `background` | `#f7f6f2` vellum 50 | `#0d1220` ink 950 | Page ground |
| `foreground` | `#0d1220` ink 950 | `#f1efe9` vellum 50 | Main text |
| `card`, `popover` | `#ffffff` | `#151c2e` ink 900 | Tiles, sheets, menus |
| `secondary`, `muted` | `#eeece5` vellum 100 | `#1f2940` ink 800 | Quiet fills, "read" state |
| `muted-foreground` | `#596178` ink 500 | `#a3abc0` ink 300 | Secondary text, labels |
| `border`, `input` | `#dddad0` vellum 200 | `#2c3753` ink 700 | Outlines, dividers |
| `primary`, `ring` | `#2b50c8` lapis 600 | `#8aa5ff` lapis 400 | Actions, current item, focus |
| `primary-foreground` | `#ffffff` | `#0d1220` | Text on primary |
| `accent` | `#e3eaff` lapis 100 | `#1b2a5c` lapis 900 | Hover and selection fill |
| `highlight` | `#faedc8` gold 100 | `#4a3a12` gold 900 | Highlighted verse, AI hit |
| `highlight-foreground` | `#7f5a0f` gold 700 | `#e6b450` gold 400 | Text and marks on highlight |
| `destructive` | `#b3362b` | `#e5584a` | Errors, destructive actions |

Browser chrome (`themeColor` in `app/layout.tsx`, `theme_color` and
`background_color` in `public/manifest.json`) mirrors `background`. Keep them in
step when `background` changes.

## Typography

| Role | Class | Face | Size / line |
|---|---|---|---|
| Scripture text | `font-serif` | Literata | user setting 14–24 px, default 19 / 1.35+ |
| Display, book and chapter titles | `font-serif font-medium` | Literata | 28–40 px |
| Interface text | `font-sans` | Geist | 15 / 22 |
| Buttons, tiles | `font-sans text-sm font-medium` | Geist | 14–15 / 20 |
| Section labels | `text-xs font-medium uppercase tracking-wider text-muted-foreground` | Geist | 12 / 16 |
| Verse numbers | `font-sans text-xs` | Geist | 11–12 |

Both faces are OFL and load through `next/font` in `app/layout.tsx`. Do not add
another typeface. Scripture is never set in the sans face, and interface text is
never set in the serif face except titles.

## Shape and spacing

- Spacing follows the 4 px grid: 4, 8, 12, 16, 24, 32, 48 (Tailwind `1`–`12`).
- Radius: `rounded-md` (8) small controls, `rounded-lg` (10) buttons and cells,
  `rounded-xl` (14) tiles and cards, `rounded-full` filters and badges.
  `--radius` is `0.625rem`.
- Scripture column is at most about 34 em wide.
- Focus: `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`.

## Components

| Component | File | Pattern |
|---|---|---|
| Primitives (Button, Sheet, Select, Dialog…) | `components/ui/` | shadcn/ui, styled by tokens; use their variants |
| Book tile | `components/book-list.tsx` (`BookButton`) | `border-border bg-card`, hover `border-primary bg-accent` |
| Chapter cell | `components/chapter-grid.tsx` | same as book tile, square, min 44 px |
| Testament filter | `app/page.tsx` (`FilterButton`) | pill; active `bg-foreground text-background` |
| Verse | `components/verse-reader.tsx` | unread `text-muted-foreground` on `bg-secondary/40`; read `text-foreground`; search hit `bg-highlight` |
| AI search result | `components/ai-search.tsx` | card `bg-muted`; strong match badge `bg-highlight text-highlight-foreground` |
| App mark | `components/scripture-icon.tsx` | book in `currentColor`, spark in `fill-highlight-foreground` |

Opacity modifiers on tokens (`bg-secondary/40`, `ring-primary/30`) are fine.

## App icon and PWA assets

The mark is an open book with a four-point spark: ink ground `#0d1220`, vellum
pages `#f7f6f2`, gold spark `#e6b450`. Sources are the SVGs in `public/`:

| Source | Outputs |
|---|---|
| `icon-512.svg` (full-bleed square) | `icon-192x192.png`, `icon-512x512.png`, `apple-touch-icon*.png` |
| `icon-maskable.svg` (drawing inside the 80% safe zone) | `icon-maskable-*.png` |
| `icon-monochrome.svg` (alpha-only glyph) | `icon-monochrome-512x512.png` |
| `icon.svg` (rounded tile, enlarged drawing) | browser favicon, `favicon-16x16.png`, `favicon-32x32.png` |

Change the SVG sources, then regenerate the PNGs (`scripts/generate-icons.mjs`).
Never edit a PNG by hand.
