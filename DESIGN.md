> **Actualizado 14/12: el sistema vigente es «Cristal» (marca Buru).** Lo que sigue sobre Furrow es histórico; la fuente de verdad son los tokens de `src/app/globals.css` y la sección «Diseño» de `CLAUDE.md`.

# Design: BiBuru

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: modern-minimal
- Shape of the first page: app screen (la app); `/conoce` = Narrative Workflow, hero Counter
- Theme: Furrow (deal 2/3, seed personal-panel-run-several-cc36·7e42a5a9·2026-12-14·r0)
- Axes: light/grotesk-sans/warm · posture: committed · modes: light+dark (`.dark` de next-themes)

## Tokens
`src/app/globals.css` is the source of truth (no hay `tokens.css` aparte: Tailwind 4 + nombres propios de la app que apuntan a los del tema). The roles:
```css
:root {
  --color-paper: oklch(96% 0.011 85);  --color-paper-2: oklch(99.5% 0.005 85);  --color-paper-3: oklch(92% 0.016 85);
  --color-ink: oklch(18% 0.006 60);  --color-ink-2: oklch(28% 0.008 60);  --color-muted: oklch(44% 0.012 60);  --color-rule: oklch(88% 0.013 85);
  --color-accent: oklch(70% 0.19 40);  --color-accent-ink: oklch(18% 0.006 60);  --color-focus: oklch(60% 0.19 40);
  --color-green: oklch(48% 0.11 150);  --color-error: oklch(52% 0.19 27);
  --font-display-face: "Red Hat Display Variable";  --font-body-face: "Red Hat Text Variable";  --font-outlier-face: "Red Hat Mono Variable";
  --radius-card: 10px;  --radius-entry: 14px;  --radius-pill: 6px;
}
```
Dark values live in `:root` as `--dk-*` and `.dark` connects them. App names (`--background`, `--surface`, `--accent`, `--muted`…) map onto these.

## Rules
- Tangerine is a fill with ink on it (primary key, selected tab/nav, progress), never type: as text, border or ring the accent is ink (`--accent-text`).
- Green = what is fine (`--good`); red = error, loss, «Sin llegar». No other colours.
- Labels: body face, a step smaller, sentence case, never uppercase or tracked. Heads: Red Hat Display 600, tight.
- Big figures: display face (automatic for `tabular-nums` with `text-xl`+ or `tracking-[-0.03…]`). Copyable figures (dates, times, refs): `.num` = Red Hat Mono.
- Page header: title over a 1px ink rule. Lists: `.ruled` (ink rule on top, hairlines between rows).

## Controls
- Primary: tangerine moulded key · 6px · 44px mobile / 40px desktop · sinks 1px on press
- Secondary: white key with rule border and lit top edge · same radius and height
- Fields: white, 1px `--color-field` border, 6px, focus ring in tangerine

## Motion
- Character: brisk; state only (`--dur-micro`, `--dur-short`), no reveals in the app; reduced motion ends everything at once.

## Exports
`src/app/globals.css` in this project. Fonts self-hosted with `@fontsource-variable/red-hat-{display,text,mono}`.
