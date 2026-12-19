# Black Graffiti (AFTERSTREET lettering)

| File | What it is |
|---|---|
| `BlackGraffiti-source.otf` | The supplied file, unchanged: the **Demo** build of Black Graffiti by Yoga Letter. Letters, digits and space only. |
| `AfterstreetGraffiti.otf` | The same font with 32 punctuation marks drawn for STAGELESS. |

Built by `python3 scripts/cinema2-assets/build-afterstreet-font.py`, which also writes the outlines the scene draws (`src/components/vyzualz/cinema2/modules/afterstreet/AfterstreetGlyphs.generated.json`). Neither OTF is in `public/`, so the app does not serve the font for download.

## Licence

The owner states that they hold a paid licence for this font (2026-12-18). The licence text is not stored here.

Before a commercial release:

- Store the licence or receipt and confirm it covers **embedding glyph outlines in an application** and **modifying the font** (the added punctuation).
- The public listing of the Demo build (<https://www.fontspace.com/black-graffiti-font-f163734>) marks it non-commercial. Replace `BlackGraffiti-source.otf` with the licensed full file and rebuild. The full file may already contain punctuation, in which case use its marks.
