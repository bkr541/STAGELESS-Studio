# POP! lettering sources

Downloaded on 2026-12-19 from https://github.com/google/fonts (`main`). Both may be bundled in a commercial product.

| File | Upstream path | Licence | SHA-256 |
|---|---|---|---|
| `Bangers-Regular.ttf` | `ofl/bangers/` | SIL OFL 1.1 (`Bangers-OFL.txt`) | `4160a7311de9342674cce9160cde9fcbb30f48190397d86ff1b70b455af65824` |
| `LuckiestGuy-Regular.ttf` | `apache/luckiestguy/` | Apache 2.0 (`LuckiestGuy-LICENSE.txt`) | `cfbdd68a039f92df51cf3721506af6242e64594c6325fe0bedbeff3fe385d980` |

Rebuild the outlines with `python3 -P scripts/cinema2-assets/build-pop-fonts.py` (needs fontTools). It writes
`src/components/vyzualz/cinema2/modules/pop/PopGlyphs.generated.json`; the app does not load the TTF files.
