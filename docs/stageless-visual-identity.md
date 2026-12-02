# STAGELESS Studio — Visual Identity & Interface DNA

An implementation reference for recreating the current STAGELESS Studio look in a sister product, additional window, companion application, or website.

**Audited:** December 2, 2026 · **Source checkpoint:** `f0058b68` · **Baseline:** default Dark appearance, bundled STAGELESS fonts, production shared controls and floating application frame.

This document describes the existing product rather than proposing a redesign. Values marked **guidance** are adaptations or design recommendations, not established production tokens. No separate attachment was available in this chat; the analysis uses repository source and direct visual inspection of the bundled logo and wordmark. Authenticated screens were not rendered for this audit, so this is a source-backed specification, not a claim of pixel-level screenshot verification.

The product's user-editable **Brand Kit** feature is documented separately in [brand-kit.md](brand-kit.md). That feature personalizes performance content and application accents; this document captures STAGELESS's own product identity.

## 1. The recognizable identity

STAGELESS feels like a precision instrument for live audiovisual performance: a dark control environment with illuminated signals, tightly organized information, and a large canvas reserved for expressive output.

Its defining combination is:

- Near-black, subtly blue-green backgrounds with distinct slate surface layers.
- Cyan as the main interaction signal; mint for success and supporting information; magenta as a restrained accent.
- A cyan-to-azure S mark, constructed from two rounded strokes with circular terminals.
- STAGELESS Sans for interface text and STAGELESS Modular for page titles.
- Small, light field text balanced against bold, tracked, uppercase structural headings.
- Transparent, underlined inputs and dropdown triggers instead of a box around every field.
- Hairline rules, 6px general corners, indented groups, compact icon actions, and limited local glows.
- Floating windows around a central performance canvas, with consistent gaps and independent scrolling.

**Design interpretation:** the brand's energy comes from contrast between quiet infrastructure and bright, purposeful signals. A screen filled with glowing cards, large pills, or saturated gradients would lose the present product's character. The performance imagery supplies visual richness; the interface supplies order.

### What must survive across products

| Identity invariant | What to preserve |
| --- | --- |
| Color relationships | Dark layered neutrals, cyan interaction, warm warning/error exceptions |
| Typography hierarchy | Modular page titles; Sans controls; stronger uppercase structural headings; light field text |
| Control vocabulary | Underlines, cyan state markers, compact icon actions, thin slider tracks |
| Surface geometry | 6px general radius, restrained borders, small consistent gutters |
| Layout rhythm | Predictable alignment, shallow grouping, space around major regions |
| Logo integrity | Original artwork, intrinsic proportions, cyan/azure gradient and white wordmark portion |

## 2. Source authority and cascade

Use these sources when implementing or reconciling a discrepancy:

| Responsibility | Authority |
| --- | --- |
| Product names | [src/brand.ts](../src/brand.ts) |
| Semantic appearance palette and aliases | [appearance.css](../src/styles/appearance.css) |
| Font files, field/heading/tab roles, override precedence | [typography.css](../src/styles/typography.css) |
| Base font stacks, reset, general radius | [src/styles.css](../src/styles.css) |
| Shared controls and interaction states | [canonicalControls.css](../src/components/vyzualz/react/controls/canonicalControls.css) |
| Dropdown trigger/menu | [Dropdown.css](../src/components/shared/Dropdown/Dropdown.css) |
| Group hierarchy, nesting and body indentation | [DualRailCollapsible.css](../src/components/vyzualz/react/DualRailCollapsible.css) |
| Global tab spacing and panel alignment | [tabRows.css](../src/styles/tabRows.css), [groupSpacing.css](../src/styles/groupSpacing.css) |
| Current outer frame | [floatingWorkspace.css](../src/styles/floatingWorkspace.css), [ApplicationWorkspaceFrame.tsx](../src/components/vyzualz/layout/ApplicationWorkspaceFrame.tsx) |
| Toolbar, brand cluster, action keys | [HeaderControlGroup.css](../src/components/vyzualz/layout/HeaderControlGroup.css) |
| Rail title bars and frame edge | [RailWindowHeader.css](../src/components/vyzualz/layout/RailWindowHeader.css) |
| Navigation geometry | [sidebar.css](../src/styles/sidebar.css) |
| Production inspector, tabs, dock and layout variants | [reactView.css](../src/styles/reactView.css) |
| Shared application/manager components | [vyzualz.css](../src/styles/vyzualz.css) |
| Authentication composition | [auth.css](../src/styles/auth.css) |
| Existing visual reference and CSS exporter | [brandKitModel.ts](../src/components/vyzualz/react/layoutLab/brandKitModel.ts), [BrandKitStudies.tsx](../src/components/vyzualz/react/layoutLab/BrandKitStudies.tsx) |

The stylesheet order in [main.tsx](../src/main.tsx) matters: base and workspace CSS load before appearance, floating-frame rules, tab/group spacing, and typography. Components also import styles lazily. The shared typography rules deliberately use higher specificity and `!important` to defeat older declarations.

**Resolve the final role, not the first declaration found.** For example, control CSS still contains `700 13px` and Manrope declarations; shared fields actually use STAGELESS Sans at 11px/300. Dropdown.css begins with a large glowing boxed design, then overrides it with the production Underline design. Likewise, comments referring to selected inspector “pills” can precede newer dot-marker rules.

Layout Lab includes both promoted production patterns and alternative studies. Its Midnight, Graphite, Tile, and Studio typography options are explicit studies, not the default brand. The Brand Kit reference is useful, but its isolated specimens are not proof of every production measurement: its page-heading specimen uses `.04em` tracking, while the actual header brand-name rule uses `.15em`.

## 3. Logo, wordmark and naming

### Existing artwork

| Asset | Intrinsic size | Use |
| --- | --- | --- |
| [stageless_logo.png](../public/stageless_logo.png) | 1296 × 1213px | Standalone S mark; app header and authentication |
| [stageless_wordmark.png](../public/stageless_wordmark.png) | 2172 × 724px | Horizontal S + STAGELESS lockup; dark website or brand surfaces |

The mark uses two interlocking curved strokes with large round ends. The wordmark combines a heavier gradient **STAGE** and a much lighter white **LESS**. Reuse the artwork: typing the name in a similar font does not reproduce the lockup. The shipped raster artwork includes its own edge detail and transparent margins; preserve those when reproducing the current asset exactly.

- Preserve the intrinsic aspect ratio. Use `object-fit: contain` within a square header allocation; do not stretch the image itself into a square.
- The production toolbar allocates **30 × 30px** to the mark, followed by an **8px** gap before the page title. Layout Lab also shows a 26px illustrative header example; that is not the production toolbar size.
- Keep the wordmark on a dark ground: its white LESS portion disappears on light backgrounds. The standalone cyan mark can be used on light surfaces.
- **Guidance already suggested by Layout Lab:** reserve clear space of approximately one quarter of the mark's displayed height on every side. This is a suggestion, not an enforced minimum-size or exclusion-zone contract.
- Keep the original colors and proportions. There is no verified alternate light-ground wordmark or comprehensive print/CMYK specification in this audit.

### Brand color versus interface accent

The artwork-inspired gradient recipe is `linear-gradient(135deg, #00cfe1, #0090dc)`. It is recorded in the Layout Lab brand model and record-index studies. It is a useful companion-surface treatment, not an exact mathematical reconstruction of every pixel in the PNG. The main UI interaction color is the softer **#4ac7db**, not either gradient endpoint.

### Naming and voice

Use **STAGELESS**, **STAGELESS Studio**, and **STAGELESS Receiver** exactly as defined in src/brand.ts. Preserve engine names: **Cinema 2.0**, **CANVAS**, **HEADLINER**, **PixGrid**, **LaserDMX**, **Sound Drawing XY**.

Use the responsibility names in [stageless-terminology.md](stageless-terminology.md): Music Input, Audio Intelligence, Music Synchronizer, Performance Architect, Creative Designer, Visual Producer, Visual Animator, and Live Visual Performance. Historical `drmvyz`, `az`, `vz`, and `rv` identifiers are implementation names, not public-facing brand vocabulary.

**Guidance:** write short, specific action labels and descriptive state messages. Let CSS uppercase structural labels; retain natural capitalization in field labels, values, descriptions, and content titles.

## 4. Color system

### Default Dark semantic tokens

These are exact values from appearance.css. Use the token names in new UI; keep alpha values rather than replacing them with opaque approximations.

| Token | Dark value | Role |
| --- | --- | --- |
| `--color-background` | `#090d0f` | Application ground |
| `--color-panel` | `#0b1012` | Structural panels and toolbar |
| `--color-panel-alt` | `#151a1d` | Raised panels; floating surfaces |
| `--color-card` | `#151a1d` | Cards |
| `--color-popover` | `#171b1d` | Theme-aware popovers |
| `--color-surface` | `#1a2024` | Control/chip surface |
| `--color-surface-hover` | `#252d32` | Hover surface |
| `--color-muted` | `#1a2024` | Muted surface |
| `--color-input` | `#1a2024` | Boxed input surface where used |
| `--color-border` | `rgba(154, 178, 188, 0.26)` | Stronger hairline |
| `--color-border-subtle` | `rgba(154, 178, 188, 0.18)` | Standard surface boundary |
| `--color-border-faint` | `rgba(154, 178, 188, 0.1)` | Quiet divider |
| `--color-primary` | `#4ac7db` | Primary interaction cyan |
| `--color-primary-rgb` | `74, 199, 219` | Alpha/tint construction |
| `--color-secondary` | `#61d6aa` | Mint |
| `--color-secondary-rgb` | `97, 214, 170` | Alpha/tint construction |
| `--color-accent` | `#b84fc9` | Magenta |
| `--color-ring` | `#4ac7db` | Semantic focus color |
| `--color-text-strong` | `rgba(245, 248, 250, 0.94)` | Strong text |
| `--color-text` | `rgba(232, 238, 240, 0.88)` | Primary text |
| `--color-text-muted` | `rgba(196, 207, 211, 0.58)` | Secondary text |
| `--color-text-faint` | `rgba(196, 207, 211, 0.32)` | Faint text |
| `--color-text-on-primary` | `#081014` | Dark ink on primary fills |

The layers are not interchangeable. A floating window uses panel-alt; the main toolbar uses panel; its underlying app ground remains background. Transparent underlined controls reveal their parent rather than painting color-input.

### Fixed production colors and local treatments

| Value | Observed purpose |
| --- | --- |
| `#00cfe1` → `#0090dc` | Logo-inspired cyan-to-azure gradient |
| `#19bff2` | Authentication edge/glow, generally at low opacity |
| `#8ef4ff` | Bright selected text, tinted primary actions, slider readout |
| `#67f7ff` | Header active ink and indicator light; information treatment |
| `#a8fbff` | Active header-action hover ink |
| `#04060a` | Authentication page ground |
| `#060d10` | Performance-shell stage ground |
| `#0d1417` | Canonical Underline dropdown menu and slider popover |
| `#333944` / `#1c2026` | Upper/lower rail-title bands |
| `#d8b95a` | Warning gold |
| `#61d6aa` | Success mint |
| `#e05a5a` | Analyzer error/red token |
| `#f87171` | Notice/header error treatment in shared application styles |
| `#c0314a` | Canonical Inline Flag error rail |
| `#e0687d` | Destructive confirmation icon/count |

There is no single universally applied danger token in the present implementation. Match the component being reproduced instead of normalizing its red. Similarly, the fixed Underline menu can differ from the semantic popover surface.

**Typical cyan treatment:** rest with a low-opacity tint; stronger color on hover, selection, or live state; small bright dots and lines for precise emphasis. Do not infer an enforced percentage-of-screen color formula from this palette.

### Supported appearance themes

Dark is the default in [appearanceTypes.ts](../src/features/appearance/appearanceTypes.ts). Light and CDJ change standard UI colors; they do not globally recolor authored media, renderer effects, waveforms, branding, or typography. Some canonical shared controls retain fixed dark/cyan values.

| Token suffix (`--color-`) | Light | CDJ |
| --- | --- | --- |
| `background` | `#e7edf1` | `#0b0e12` |
| `panel` | `#f3f6f8` | `#0f1318` |
| `panel-alt` | `#ffffff` | `#171d23` |
| `card`, `popover` | `#ffffff` | `#181e25` |
| `surface` | `#e2e9ee` | `#202731` |
| `surface-hover` | `#d3dfe6` | `#29333d` |
| `muted` | `#dbe4e9` | `#202731` |
| `input` | `#ffffff` | `#202731` |
| `border` | `#9fadb7` | `#343e48` |
| `border-subtle` | `#bcc7cf` | `#343e48` |
| `border-faint` | `#d5dde2` | `#252d35` |
| `primary`, `ring` | `#087f9c` | `#168cff` |
| `primary-rgb` | `8, 127, 156` | `22, 140, 255` |
| `secondary` | `#168e68` | `#38afff` |
| `secondary-rgb` | `22, 142, 104` | `56, 175, 255` |
| `accent` | `#b33954` | `#ef4e5d` |
| `text` | `#1a2931` | `rgba(232, 238, 244, 0.9)` |
| `text-strong` | `#0d1b22` | `rgba(247, 250, 252, 0.96)` |
| `text-muted` | `#4f626d` | `rgba(196, 207, 218, 0.62)` |
| `text-faint` | `#70818b` | `rgba(196, 207, 218, 0.36)` |
| `text-on-primary` | `#f7fbfc` | `#07111c` |

### Compatibility aliases

Under `[data-theme]`, `--bg`, `--bg-panel`, `--bg-panel2`, `--border`, and `--text*` map to the corresponding semantic tokens. `--az-bg`, `--az-sidebar`, `--az-panel`, `--az-panel2`, `--az-dock`, `--az-border`, and `--az-text*` provide older application aliases. Notably, `--az-panel` maps to color-card and `--az-border` maps to color-border-subtle. Older `--az-cyan` and base `--primary` values are not a promise that every component follows a user-selected accent.

## 5. Typography

### Families and supplied weights

All eight branded font files are under [src/assets/fonts](../src/assets/fonts).

| Family | Weight | File |
| --- | --- | --- |
| STAGELESS Sans | 100 | `STAGELESS_Sans-Thin.otf` |
| STAGELESS Sans | 200 | `STAGELESS_Sans-ExtraLight.otf` |
| STAGELESS Sans | 300 | `STAGELESS_Sans-Light.otf` |
| STAGELESS Sans | 400 | `STAGELESS_Sans-Regular.otf` |
| STAGELESS Sans | 500 | `STAGELESS_Sans-Medium.otf` |
| STAGELESS Sans | 600 | `STAGELESS_Sans-SemiBold.otf` |
| STAGELESS Sans | 700 | `STAGELESS_Sans-Bold.otf` |
| STAGELESS Modular | 200 | `STAGELESS_Modular-ExtraLight-Updated.ttf` |

Use the final `Updated` Modular file. Each face uses `font-display: swap`. The exact UI stack is `'STAGELESS Sans','Space Grotesk','Helvetica Neue',system-ui,sans-serif`.

Manrope is the secondary/preset family. `--font-mono` is historically named: its actual stack is `'Manrope','Helvetica Neue',system-ui,sans-serif`, which is proportional. Preset names use `'Manrope', 'Avenir Next', Avenir, sans-serif`. The root HTML loads Google-hosted Space Grotesk, Manrope, Barlow, and Barlow Semi Condensed; these are not replacements for bundled STAGELESS Sans. Inter appears in the shared header-readout role but is not loaded by that Google Fonts link, so the installed font/fallback affects exact reproduction there. Anton is bundled for font-picker specimens, not the standard UI face.

### Production role table

Sizes are CSS pixels at the default scale. Line heights below are unitless unless a fixed size is shown.

| Role | Family | Weight | Size / line height | Tracking and case |
| --- | --- | --- | --- | --- |
| Base body | STAGELESS Sans | 300 | Root 13px; application root 12px | Natural case |
| Page title | STAGELESS Modular | 200 | 16px / 1.2 | Actual toolbar `.15em`, uppercase; `.35px` text stroke |
| Window title | STAGELESS Sans | 700 | 12px / 1.2 | `.15em`, uppercase |
| Parent group | STAGELESS Sans | 700 | 12px / 1.2 | `.15em`, uppercase, with icon |
| Every nested group depth | STAGELESS Sans | 800 | 11px / 1 | `.09em`, uppercase |
| Field label | STAGELESS Sans | 300 | 11px / 1 | Normal tracking, natural case |
| Field value, search, option label | STAGELESS Sans | 300 | 11px / 1.2 | Normal tracking |
| Placeholder | Same as field value | 300 | 11px / 1.2 | Same metrics as entered text |
| Tab / icon-chip text | STAGELESS Sans | 700 | 11px / 1 | Tab commonly `.08em`, uppercase |
| Active nested tab | STAGELESS Sans | 800 | 11px / 1 | Retains nested-tab case/tracking |
| Engine-card eyebrow | STAGELESS Sans | 500 | 9px / 1.2 | `.24em` |
| Engine-card name | STAGELESS Sans | 800 | `clamp(20px, 8cqi, 30px)` / 1.1 | `.015em`, uppercase |
| Compact engine-card name | STAGELESS Sans | 800 | `clamp(11px, 11cqi, 16px)` / 1.1 | Uppercase |
| Selected engine preset | Manrope | 400 | 16px / 1.2 | `.12em`, uppercase |
| Library artist/type eyebrow | STAGELESS Sans | 600 | 11px / 1.2 | Component-owned case |
| Library item title | STAGELESS Sans | 700 | 12.5px / 1.2 | Content case |
| Preset thumbnail / pad label | Manrope | 500 | 12px / 1.22 | `.12em`, uppercase |
| Poster preset caption | Manrope | 400 | 12px / 1.2 | `.12em`, uppercase |
| Notice title | Component family | 700 | 12px / 1.3 | Capitalized title |
| Dialog heading | STAGELESS Sans through `--az-font` | 700 | 14px / 1.2 | Capitalized, centered |
| Dialog copy | STAGELESS Sans through `--az-font` | 400 | 11px / 1.5 | Centered |
| Authentication heading | STAGELESS Sans | 700 | 22px / 1.2 | Content case |
| Authentication supporting copy | Manrope | 400 | 12px / 1.5 | Content case |

Production roles request weight 800 even though STAGELESS Sans ships only through 700. Match the existing browser's font matching/synthesis behavior for those roles; do not invent a nonexistent ExtraBold asset. Modular page titles explicitly disable font synthesis and add the `.35px` stroke.

The dock uses a specialized hierarchy: track title `800 12.5px/1.12`, detail `400 9.5px/normal`, meter label `700 9.5px/1`, BPM `800 18px/1`, source `800 12px/1`. Header readout roles use the Inter-first stack at label `700 8px/1.25`, primary `700 11px/1.25`, secondary `450 10px/1.25`.

### Alignment rules

- A field's label and value share the same family, size, and weight; only line height differs.
- Placeholders must not change type size or weight. Use color to distinguish them.
- Parent group text starts after a 15px icon plus an 8px gap: **23px** from the heading origin.
- A first-level nested heading starts on that same text line. With a 16px body inset, it adds **7px**, not a second full indent.
- All deeper groups keep the 11px nested role; they do not return to the 12px parent role.
- Apply reusable roles to body-portaled menus, raw input elements, and detached windows too.
- UI fonts do not dictate authored lyric, media, or rendered scene typography.

## 6. Shape, spacing and density

The system uses explicit small pixel values, not a strict universal 4px or 8px grid. Preserve the actual 9px, 11px, and 25px measurements.

| Measurement | Value | Context |
| --- | --- | --- |
| General corner | 6px | `--radius-group`, `--radius`, `--radius-lg` |
| Standard boundary | 1px | Panels, cards, divider rules |
| Floating outer inset | 9px | `--fw-outer-inset` |
| Floating region gap | 11px | `--fw-region-gap` |
| Primary toolbar | 44px high | `--workspace-header-height`, includes border |
| Toolbar inner horizontal padding | 12px | Floating header interior |
| Compact navigation rail | 72px wide | Floating navigation |
| Rail window title | 42px minimum | 14px horizontal padding, 8px icon gap |
| Inspector rail inset | 12px | `--workspace-rail-inset` |
| Inspector panel inset | 6px | `--workspace-panel-inset` |
| Ordinary control gap | 9px | `--workspace-control-gap` |
| Group top breathing space | 12px | `--workspace-group-top` |
| Group body row gap | 12px | `--workspace-group-gap` |
| Group body top margin | 10px | `--workspace-group-body-top` |
| Group body padding | 10px top, 8px right, 16px bottom, 16px left | `--workspace-group-body-padding` |
| Nested group separation | 12px | Shared compensation rules prevent stacked parent spacing |
| Group after ordinary controls | 20px | Special nested-group separation |
| Tab-row top space | 25px | Row owns it; wrapper must not add another copy |
| Default Underline tab gap | 18px | Main inspector variant uses 22px |
| Boxed control token | 30px high, 9px inline padding | Does not override intrinsic Underline geometry |
| Panel action token | 36px high, 12px inline padding | Distinct from toolbar/icon-only sizes |

The body tint inside a collapsible group is only `rgba(255,255,255,.012)`. Indentation and spacing do most of the organizational work. Keep the group header's bottom hairline `rgba(154,178,188,.16)` and 8px bottom padding. The body has both a top margin and internal padding; eliminating one changes the present rhythm.

There are real exceptions to the general radius: the canonical dropdown menu is **8px**, Inline Flag uses `0 8px 8px 0`, and performance pads are **8px**. Tags, badges, toggle glyphs, dots, and slider tracks use circular/capsule geometry. Underlined fields have **0px** corners.

## 7. Component recipes

### 7.1 Text, search and numeric inputs

The standard `.dv-text-input` recipe is:

```css
.brand-field {
  box-sizing: border-box;
  width: 100%;
  padding: 4px 2px 8px;
  border: 0;
  border-bottom: 1px solid rgba(154, 178, 188, .22);
  border-radius: 0;
  background: transparent;
  color: rgba(232, 238, 240, .94);
  font: var(--type-field-value);
  letter-spacing: normal;
  outline: none;
  box-shadow: none;
  transition: border-color 140ms ease;
}
.brand-field::placeholder {
  font: var(--type-field-placeholder);
  color: rgba(196, 207, 211, .4);
}
.brand-field:hover:not(:disabled):not(:read-only),
.brand-field:focus,
.brand-field:focus-visible {
  border-bottom-color: #4ac7db;
}
.brand-field:disabled { opacity: .46; cursor: not-allowed; }
```

This is an extracted visual recipe using neutral class names, not a replacement stylesheet for the existing app. Its values include the final shared typography overrides. Numeric native fields reveal a custom plus/minus spinner on hover/focus; the production spinner allocation is 16 × 22px. Search rows can put the magnifier and input inside one wrapper-owned underline; remove the input's second rule in that composition.

### 7.2 Dropdowns

Use the shared [Dropdown](../src/components/shared/Dropdown) and its Underline treatment. The trigger visually matches the text field: transparent, square, `4px 2px 8px` padding, single bottom rule, 14px muted chevron. Hover/open/focus turn the underline cyan; an open chevron rotates 180° and becomes cyan. Field labels, values, option labels, search inputs, and placeholders inherit the 11px/300 field roles.

The final menu recipe is:

| Part | Treatment |
| --- | --- |
| Container | `#0d1417`, 1px `rgba(154,178,188,.14)` border, 8px corner |
| Shadow | `0 14px 30px rgba(0,0,0,.45)` |
| Outer padding | `4px 0` |
| Header | `7px 14px`; faint lower rule |
| Option | `9px 14px 9px 18px`; transparent background; no boxed row |
| Option rest | `rgba(196,207,211,.65)` |
| Hover/keyboard-active | `rgba(245,248,250,.92)`; 2px cyan bar at left |
| Selected | `#8ef4ff`; same 2px cyan bar |
| Left bar | Left 0; top/bottom 3px |
| Secondary description | `500 9px/1.25` data face; `rgba(196,207,211,.42)` |
| Disabled option | Opacity `.34`, unavailable cursor |

The menu is body-portaled at z-index 12000. Carry the relevant theme/font context into a new document or portal. The early 58/40/30/72px boxed trigger settings in Dropdown.css are overridden by the final Underline rules; do not use them as current trigger heights.

### 7.3 Sliders and numeric scrubbers

**Bubble slider:** 3px track, cyan filled section, white `.08` unfilled section. A 13px round thumb appears only on hover, keyboard focus, or active dragging. Thumb glow: `0 0 8px #4ac7db` plus a 2px dark ring in Chromium. Disabled opacity `.42`. The small value popover uses the dark menu ground, 6px corners, `3px 8px` padding, bright cyan 10px readout, and a small rotated-square pointer.

**Drag scrubber:** 32px high, `0 10px` padding, 6px corners, white `.04` surface, white `.1` border. A cyan fill spans the represented amount: `linear-gradient(90deg, rgba(74,199,219,.22), rgba(74,199,219,.06))`, ending with a cyan `.4` rule. Focus border is cyan `.55`, with `0 0 0 3px rgba(74,199,219,.12)`. Values and edit text follow the shared 11px field role and tabular numerals. Units sit at the right in 9px/700 muted text. Disabled opacity `.46`.

### 7.4 Boolean controls

The canonical Icon Morph toggle/checkbox uses a **17 × 17px transparent circular allocation** and **12 × 12px glyph**. Off is `rgba(154,178,188,.6)`; On is cyan with a brighter `#8ef4ff` circular detail. Focus uses a 2px `rgba(103,247,255,.45)` outline offset 2px. Disabled opacity `.42`. Preserve semantic checked/pressed state and a text label.

Older settings switches remain in some contexts. They use a small track/thumb rather than the Icon Morph glyph. A faithful reproduction of a particular screen should reuse that screen's component rather than replacing all boolean controls with one new style.

### 7.5 Buttons and icon actions

There are several intentional sizes and surfaces:

| Context | Dimensions and appearance |
| --- | --- |
| Ordinary Icon Chip | `7px 14px` padding, 6px corners, white `.04` fill, cool border `.16`, 6px icon/text gap; shared 11px/700 type |
| Primary chip | Cyan `.16` fill, cyan `.4` border, `#8ef4ff` ink; hover fill `.26` |
| Ordinary chip hover | White `.08` fill; near-white ink |
| Destructive chip | `rgba(255,72,92,.08)` fill, `rgba(255,96,112,.34)` border, `rgba(255,174,184,.9)` ink; hover fill `.16` |
| Icon-only chip | 32 × 32px, 16px glyph |
| Rail-title action | 26 × 26px, white `.07` wash, white `.15` border, 6px corner |
| Main toolbar action | 38px high, minimum 38px wide; icon-only exactly 38px wide; 24px glyph; transparent background, no keycap |
| Authentication submit | Full width, minimum 44px high, 13px padding; tinted cyan primary treatment |

Ordinary chips hide their text labels visually unless the labeled modifier is used; the accessible name remains. Confirmation dialogs use labeled chips. Main toolbar actions use `700 9px/1` text when present, rather than the chip text role. Toolbar hover brightens ink without adding a panel. On/active ink is `#67f7ff`; hover is `#a8fbff`; disabled opacity `.4`.

Toolbar toggles reserve an **8px indicator-light slot** even when off, avoiding width changes. On: `radial-gradient(circle at 35% 30%, #d6ffff, #67f7ff 55%, #167a86)` with local glow. Main toolbar keyboard focus uses a 2px cyan `.6` outline inset by 2px.

### 7.6 Tabs: preserve the hierarchy

- **Underline Tabs:** transparent, uppercase 11px/700, muted rest ink, 10px bottom padding. Selected ink `#8ef4ff`; 2px cyan underline with `0 0 8px rgba(74,199,219,.6)` glow. Default 18px gap; main inspector tabs use equal-width items and a 22px gap. A cool `.16` hairline sits beneath the row.
- **Nested inspector tabs:** centered text separated by 11px-high cool vertical pipes; `5px 10px` item padding. The active item uses 11px/800 cyan text and a **6px cyan dot before the label**. Its neighboring divider disappears. The final state has no filled pill, outline, or glow, despite retained capsule geometry in the underlying box rule.
- **Boxed panel tabs:** `.vz-panel-tabs` remains a separate pattern: 30px-high items, 6px corners, compact spacing, themed cyan fill/border when selected. Do not flatten this into the Underline pattern when reproducing an existing boxed strip.

All supported horizontal tab strips share the **25px top-space contract** in tabRows.css. That file compensates for parent padding/margins; adding 25px to both parent and row doubles the gap. Nested subtabs retain 12px below; groupSpacing.css makes the first following parent-group heading start with the intended 21px combined separation rather than accumulated padding.

### 7.7 Tags, badges, cards and performance pads

**Tag Pill:** capsule, 1px `rgba(103,247,255,.3)` border, field-value typography, `3px 4px 3px 10px` padding, 6px content gap. Static tags use 10px right padding. Removable tags add an 18px circular remove action.

**Badge:** capsule with white `.04` fill, tone-owned 1px border, `3px 5px 3px 8px` padding, 5px gap, 6px status dot, uppercase `750 8.5px/1` data typography and `.05em` tracking. These miniature status roles are distinct from field labels.

**Library records:** use the actual track/preset/media card component for the target workspace. Shared titles use 12.5px/700 Sans with 11px/600 eyebrow. Small thumbnail, name, metadata, favorite/overflow affordances, and an accent rail establish the record hierarchy; performance thumbnails can introduce authored color. There is no universal card size or aspect ratio across every library. Hover actions must retain accessible names and keyboard access.

**Performance pads:** [performancePad.css](../src/components/vyzualz/react/controls/performancePad.css) defines the shared production surface. Expanded pads have a 94px minimum height, 8px corners, `#10171b` ground and `#ffffff40` border. Labels use the shared uppercase Manrope preset role; a large faint outlined shortcut and small colored line provide identity. Selected ground mixes pad color at 12%; Hit shifts 1px and adds local color glow. Compact pads are 34px high with a left accent rail. These are performance controls, not a recipe for general dashboard cards.

### 7.8 Notices and dialogs

**Inline Flag notice:** `12px 14px` padding, 3px tone-colored left rail, `0 8px 8px 0` corners, `rgba(16,24,28,.92)` background. Tone defaults cyan; warning `#d8b95a`, error `#c0314a`, success `#61d6aa`. Header has an 8px gap and 17px icon. Title is 12px; body is `500 12px/1.5` in the data face. The dismiss action reveals on hover/focus.

**Confirmation dialog:** centered card `min(400px, calc(100vw - 32px))`, `22px 20px` padding, 10px grid gap, 6px corners, panel-alt surface, 1px cyan `.28` border, `0 22px 70px rgba(0,0,0,.55)` shadow. Backdrop is `rgba(4,6,8,.6)`, z-index 1500. A 42px circular icon badge sits above centered title/copy. Actions share one centered nonwrapping row with 7px gaps; labels remain short. An embedded notice keeps left-aligned text.

## 8. Windows, navigation and responsive composition

### Current desktop frame

The production ApplicationWorkspaceFrame uses the floating layout. Despite early-phase comments still present in floatingWorkspace.css, this is implemented application chrome, not merely a dormant study.

```text
9px outer inset
┌──────────────────── 44px app toolbar ─────────────────────┐
└───────────────────────────────────────────────────────────┘
                         11px gap
┌─72px nav─┐  11px  ┌──────── workspace content ─────────────┐
│          │        │ left rail | stage | right inspector   │
│          │        │          lower workspace              │
│          │        │          audio dock                   │
└──────────┘        └───────────────────────────────────────┘
```

This diagram shows relationships, not an exact universal grid: each workspace owns its content composition. Floating surfaces use panel-alt, 1px subtle borders, 6px corners and `0 2px 12px rgba(0,0,0,.12)` shadows. Headers use panel. Use `min-width: 0` and `min-height: 0` on grid/flex content, then assign scrolling to the actual list/body. The shared surface does not impose clipping on its children; menus and collapse grips need space to escape.

For floating React/Performance Manager rails, `--fw-performance-rail-width` is `clamp(210px, 22vw, 354px)`; at viewport widths ≤1100px it becomes `clamp(190px, 24vw, 260px)`, and at ≤800px `clamp(150px, 22vw, 190px)`. Collapsed rails are 32px. Legacy/shared React/Lyric measurements also exist at 354px, 324px below 1180px, and 294px below 900px; the active floating selector overrides relevant rail geometry. WorkspaceShell's 400px rails and 60px header are a separate helper's base values, not the current global chrome contract.

### Navigation signature

The floating navigation uses a **72px rail with a cyan-edged moving notch** around the selected icon. Its notch allocation is 49.5 × 72px; items are 46px high. Rest medallions are 40px; the selected medallion is 52px and shifts toward the notch. The SVG mask and stroke live in sidebar.css and should be reused rather than approximated with a generic round active button. Movement is `380ms cubic-bezier(.22,1,.36,1)`; reduced-motion disables the sweep.

An older expanded sidebar remains defined at 240px, with a 72px collapsed variant. Its uppercase labeled navigation, left active border, and glow belong to that variant. It is not the same silhouette as the current notched floating rail.

### Rail window title treatment

The title bar has two flat slate bands: `#333944` from 0–41%, a white `.08` seam from 41–42%, and `#1c2026` from 42–100%. A directional black `.22` wash fades across 45% from the rail's outside edge. Title ink is `rgba(230,238,242,.95)`, with the 12px/700/.15em window role, icon, and right-aligned actions. In contiguous layouts the frame can have a 2px slate edge thread; floating layouts suppress that seam between independently separated surfaces.

### Audio dock and output

The React dock uses a 106px full-height allocation and 72px collapsed allocation. In floating layout it is a genuine second grid row, with one continuous background behind transport, waveform, and source/BPM/action regions. Its primary actions are bare glyphs; do not reproduce old keycap backgrounds that later rules reset. Keep specialized timeline and waveform colors tied to their content/state.

Live Visual Performance is content, not UI chrome. Keep stage pixels, engine palettes, logos within performance content, and output-window backgrounds under their owning rendering logic. A receiver/fullscreen output should not inherit the desktop control rail or decorative overlay unless that output intentionally includes it.

### Mobile companion

The mobile app reuses production controls and cards; it changes their composition. See [mobileScreens.css](../src/components/vyzualz/layout/mobileScreens.css) and [mobileApp.css](../src/components/vyzualz/mobile/mobileApp.css).

- Use the same floating colors, 6px surfaces, 9px inset and 11px region gap, with safe-area padding and `100dvh`.
- Stack a header surface, body, and bottom navigation; keep the stage/preset header stationary while their associated content list scrolls.
- The production mobile page header is an explicit exception: minimum 38px high, centered 17px title, without the desktop title icon.
- Bottom navigation locally reduces the shared 25px tab top gap to 4px; labels/icons use 3px gaps and 7px vertical padding.
- Mobile pads use three columns and four 94px rows with 4px gaps. The output canvas is 16:9 with a black ground.

## 9. Iconography, depth, texture and motion

### Icon system

Use [AppIcon.tsx](../src/components/shared/icons/AppIcon.tsx), its [Carbon glyph registry](../src/components/shared/icons/carbonGlyphs.ts), and [navMedallionIcons.css](../src/components/vyzualz/navMedallionIcons.css). Production prefers Carbon glyphs where equivalents exist and custom linework for engine, brand, lighting, and workspace concepts. Custom artwork normally uses a 32px viewBox with 1.5px rounded strokes, muted structure and cyan functional detail. Default AppIcon display size is 18px; context-specific dimensions above take precedence.

Some glyphs retain supplied 16/24/512px viewBoxes and filled geometry. An optional outline appearance uses 24px artwork and 1.25px strokes; it is not a reason to replace the default set. Header wrappers can size icons to 24px; preserve the renderer's filled/outline behavior. Disabled/destructive/output/playback contexts intentionally inherit their state ink instead of forcing cyan signal details.

### Depth recipes

| Surface | Existing shadow |
| --- | --- |
| Floating workspace window | `0 2px 12px rgba(0,0,0,.12)` |
| Underline dropdown | `0 14px 30px rgba(0,0,0,.45)` |
| Bubble-slider popover | `0 8px 18px rgba(0,0,0,.45)` |
| Confirmation | `0 22px 70px rgba(0,0,0,.55)` |
| Authentication card | `0 0 0 1px rgba(25,191,242,.04), 0 0 60px rgba(25,191,242,.07), 0 32px 80px rgba(0,0,0,.7)` |
| Main toolbar glyph | `drop-shadow(0 2px 2px rgba(0,0,0,.55))` |

These are local treatments, not a universal shadow applied to every panel. The default is dark separation and hairlines. Glows belong to select actions, live indicators, active underlines, and performance hits.

### Background motifs

Authentication uses a **40 × 40px grid**, with 1px lines in `rgba(0,229,255,.018)` over `#04060a`. The base `.grid-bg` uses the same scale with cyan `rgba(74,199,219,.025)`. Optional scanlines repeat every 4px, with a 2px dark `.07` band. HUD corner decorations are another existing motif, not a requirement for every content panel.

The authentication card is `min(940px,94vw)` wide and `min(620px,92vh)` high, with two panels, 6px corners, cyan `.14` border and the shadow above. Form padding is `32px 40px 28px`; form ground is `rgba(6,9,14,.97)`. The source has a narrow-screen adaptation below 640px. Use this composition as the existing example of a more atmospheric brand surface; do not blanket every dashboard with its grid/glow.

### Motion character

| Behavior | Timing |
| --- | --- |
| Field underline / normal control ink | 140ms ease |
| Group heading hover | 120ms |
| Dropdown option marker | 120ms ease |
| Dropdown entry | 135ms `cubic-bezier(.2,.82,.2,1)`; 5px travel, `.992` scale |
| Dropdown chevron | 170ms `cubic-bezier(.2,.8,.2,1)` |
| Tab underline | 200ms `cubic-bezier(.4,0,.2,1)` |
| Scrubber fill | 60ms linear |
| Performance pad hit | Immediate hit; 60ms other state transitions |
| Navigation notch | 380ms `cubic-bezier(.22,1,.36,1)` |

Reduced-motion treatments already exist for dropdowns, navigation, pads, and activity icons. Preserve those behaviors when copying their components. A loading icon normally rotates in 1.2s; reduced-motion uses a slower opacity pulse in the icon stylesheet.

## 10. Portable implementation starter

This starter establishes the default identity in a new codebase. It does not recreate every application component. For an identical in-repository window, reuse the production components and role styles instead of maintaining a second implementation.

1. Copy the two approved PNG assets and all eight branded font files to the new product's asset tree; keep their names and proportions. Include Manrope for preset/secondary text if that role is used. Font redistribution/licensing terms were not verified by this repository audit.
2. Register each branded face at its supplied weight; load the tokens before rendering the final layout.
3. Copy the complete Dark palette from section 4. Add Light/CDJ only when those appearances are required.
4. Apply the shared typography roles and component recipes. Scope layout adaptations separately from the underlying roles.
5. Carry the same tokens and font registrations into portal hosts, embedded documents and new windows.

```css
/* Assumes a fonts/ directory beside this new stylesheet. */
@font-face { font-family: 'STAGELESS Sans'; src: url('fonts/STAGELESS_Sans-Thin.otf') format('opentype'); font-weight: 100; font-display: swap; }
@font-face { font-family: 'STAGELESS Sans'; src: url('fonts/STAGELESS_Sans-ExtraLight.otf') format('opentype'); font-weight: 200; font-display: swap; }
@font-face { font-family: 'STAGELESS Sans'; src: url('fonts/STAGELESS_Sans-Light.otf') format('opentype'); font-weight: 300; font-display: swap; }
@font-face { font-family: 'STAGELESS Sans'; src: url('fonts/STAGELESS_Sans-Regular.otf') format('opentype'); font-weight: 400; font-display: swap; }
@font-face { font-family: 'STAGELESS Sans'; src: url('fonts/STAGELESS_Sans-Medium.otf') format('opentype'); font-weight: 500; font-display: swap; }
@font-face { font-family: 'STAGELESS Sans'; src: url('fonts/STAGELESS_Sans-SemiBold.otf') format('opentype'); font-weight: 600; font-display: swap; }
@font-face { font-family: 'STAGELESS Sans'; src: url('fonts/STAGELESS_Sans-Bold.otf') format('opentype'); font-weight: 700; font-display: swap; }
@font-face { font-family: 'STAGELESS Modular'; src: url('fonts/STAGELESS_Modular-ExtraLight-Updated.ttf') format('truetype'); font-weight: 200; font-style: normal; font-display: swap; }

:root {
  /* Add every --color-* token from the Dark table in section 4. */
  color-scheme: dark;
  --font-ui: 'STAGELESS Sans', 'Space Grotesk', 'Helvetica Neue', system-ui, sans-serif;
  --font-mono: 'Manrope', 'Helvetica Neue', system-ui, sans-serif;
  --az-font: var(--font-ui);
  --az-font-data: var(--font-mono);
  --radius-group: 6px;
  --radius: 6px;
  --radius-lg: var(--radius-group);
  --type-field-family: var(--font-ui);
  --type-field-size: 11px;
  --type-field-weight: 300;
  --type-field-label: var(--type-field-weight) var(--type-field-size)/1 var(--type-field-family);
  --type-field-value: var(--type-field-weight) var(--type-field-size)/1.2 var(--type-field-family);
  --type-field-placeholder: var(--type-field-value);
  --type-tab-family: var(--font-ui);
  --type-tab: 700 11px/1 var(--type-tab-family);
  --type-tab-active-nested: 800 11px/1 var(--type-tab-family);
  --type-page-heading: 200 16px/1.2 'STAGELESS Modular', var(--font-ui, sans-serif);
  --type-page-heading-stroke: .35px;
  --type-window-heading: 700 12px/1.2 var(--font-ui);
  --type-group-heading: var(--type-window-heading);
  --type-window-heading-tracking: .15em;
  --type-nested-group-heading: 800 11px/1 var(--font-ui);
  --type-preset-name-family: 'Manrope', 'Avenir Next', Avenir, sans-serif;
  --type-preset-name-weight: 400;
  --type-preset-name-tracking: .12em;
  --workspace-header-height: 44px;
  --workspace-rail-inset: 12px;
  --workspace-panel-inset: 6px;
  --workspace-control-gap: 9px;
  --workspace-group-top: 12px;
  --workspace-group-gap: 12px;
  --workspace-group-body-top: 10px;
  --workspace-group-body-padding: 10px 8px 16px 16px;
  --workspace-tab-top-gap: 25px;
  --fw-outer-inset: 9px;
  --fw-region-gap: 11px;
  /* Convenience name from the existing Brand Kit exporter. */
  --brand-gradient: linear-gradient(135deg, #00cfe1, #0090dc);
  font-size: 13px;
}
*, *::before, *::after { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--color-background);
  color: var(--color-text);
  font-family: var(--font-ui);
  font-weight: 300;
  -webkit-font-smoothing: antialiased;
}
button, input, select, textarea { font-family: var(--font-ui); font-weight: inherit; }
```

The existing `buildBrandCss()` in brandKitModel.ts exports the theme's color tokens, branded font registrations, radius, gradient, and authentication glow. It is a convenient starting point, but it does not include the complete typography, spacing, state, or layout contracts documented here.

### Sister application or additional window

**Guidance:** preserve the full toolbar/rail/control vocabulary and substitute the product's own content and task structure. Use the floating frame, title bars, tab hierarchy and underlined fields directly. A detached utility window may omit global navigation but should retain the 6px geometry, shared title/field roles, colors, and local action sizes.

### Website

**Guidance:** keep the same logo, dark palette, typography families, edge treatments and cyan interaction states, while allowing more whitespace and larger editorial text. There is no canonical marketing hero type scale, content max-width, or website section-padding system in the production application. Layout Lab contains a website demonstration, not a shipped website specification.

Use Modular as a display accent and Sans for navigation, forms, and body. Retain a dark area behind the existing horizontal wordmark. Use output imagery for expressive sections and quiet dark surfaces for explanatory content. If larger buttons or body text are introduced for a website, document those as website-specific roles rather than silently changing the app's 11px control contract.

## 11. Reproduction review checklist

For a future implementation, inspect the rendered result against the corresponding production screen at the same viewport, browser engine, device scale, theme, and font availability. This checklist records acceptance criteria; these browser checks were not executed as part of this documentation-only audit.

- [ ] Bundled STAGELESS Sans and final Modular revision actually load; Manrope loads for its roles.
- [ ] Logo proportions and transparent margins match; the white wordmark remains readable.
- [ ] Background/panel/card layers remain distinguishable; translucent colors composite over the intended surface.
- [ ] Parent headers use 12px/700/.15em plus icons; every nested level uses the 11px role.
- [ ] Field labels, values, placeholders, and body-portaled option labels share the 11px/300 face.
- [ ] Inputs/dropdowns use the final Underline style, including hover, focus, open, invalid, read-only and disabled behavior where supported.
- [ ] General 6px corners and documented 8px/capsule exceptions match.
- [ ] Outer 9px inset, 11px gutters, 44px toolbar, group indentation, and tab spacing do not stack accidentally.
- [ ] Main underline tabs, nested dot-marker tabs, and boxed tab variants retain their distinct roles.
- [ ] Toolbar actions stay background-free; ordinary/rail-title chips retain their appropriate dimensions.
- [ ] Selection, keyboard focus, hover, disabled and error states are distinguishable without relying solely on color.
- [ ] Long labels, empty libraries, placeholders, multiline values, and overflow menus preserve alignment.
- [ ] Mobile safe areas, scroll ownership, collapsed rails and detached windows retain the same roles.
- [ ] Reduced-motion preferences are respected by copied controls.
- [ ] Scene imagery and engine-owned colors remain independent of UI theme changes.

Faint text and hairlines are intentionally low contrast in places; this document records those source values without claiming every pairing is suitable for every new reading context. Evaluate actual foreground/background combinations and focus visibility in the target product. Any readability adaptation should be recorded explicitly so it is not confused with an exact reproduction.

## 12. Maintenance and limits

Keep this document synchronized when appearance.css, typography.css, the canonical controls, the global toolbar, floating layout, or logo assets change. Prefer updating the shared role definition over adding a workspace-specific font override.

The existing [BrandKitStudies tests](../src/components/vyzualz/react/layoutLab/BrandKitStudies.test.tsx) check the visual reference's dark palette, font inventory, asset dimensions, and source declarations. They do not prove a new product is visually identical. This Markdown snapshot likewise cannot replace rendering the target screen.

This audit did not change product code, fonts, or artwork. No new logo construction grid, marketing scale, font license, print specification, or universal contrast certification is asserted. These are the remaining design/verification decisions for any new surface; the current application's reproducible visual values and their implementation authorities are captured above.
