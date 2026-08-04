# Semi-Transparent Edges

Place real AI-generated images with semi-transparent edges here for manual validation.

## Examples

- Glass
- Water
- Smoke
- Fog
- Translucent fabrics
- Motion blur

## What to inspect

- Smooth alpha gradients
- Correct color recovery at low alpha values
- No gray or colored background contamination
- Edge consistency across both observations

## Validation workflow

Use `validation/workflows/reconstruct-with-metrics.mjs` with two observations of the same subject over different backgrounds.

## Notes

- All files in this directory are gitignored.
- Do not commit proprietary or copyrighted images.
- Use assets you have permission to validate locally.
