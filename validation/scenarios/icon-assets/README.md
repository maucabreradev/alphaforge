# Icon Assets

Place real AI-generated icon images here for manual validation.

## Examples

- App icons
- Game icons
- UI glyphs
- Logo marks
- Small pixel-art sprites

## What to inspect

- Crisp edges at small sizes
- Preservation of anti-aliasing
- No background fringing
- Consistent transparency across the icon family

## Validation workflow

Use `validation/workflows/reconstruct-with-metrics.mjs` with two observations of the same icon over different backgrounds.

## Notes

- All files in this directory are gitignored.
- Do not commit proprietary or copyrighted images.
- Use assets you have permission to validate locally.
