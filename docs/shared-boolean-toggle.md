# Shared boolean toggle

`IconMorphToggle`, `IconMorphCheckbox` and standalone `ToggleGlyph` share Layout
Lab's **Iris switch** design. A 17 × 17px segmented ring rotates from −65° to 0°
when enabled, while its centre opens from 35% to full size. Off is muted grey;
on uses the primary cyan colour. Switches and checkbox adapters retain the compact
28 × 22px control target. The former I/O capsule and legends are replaced by the
iris artwork. Reduced-motion preferences disable the transitions.

Shared controls align themselves to the centre of flex rows and use middle inline
alignment. Labels containing a direct switch or checkbox use centered inline-flex
layout. Keyboard focus, disabled styling, switch/checkbox semantics, native form
submission and reset behavior are retained.

Run `node scripts/verify-toggle-alignment.mjs` to check the rendered dimensions
and vertical alignment in six browser cases: shared rows, inline switches and
native checkbox labels, each on/off. Visual evidence is saved under ignored
`artifacts/toggle-alignment/`.
