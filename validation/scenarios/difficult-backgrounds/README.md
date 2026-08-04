# Difficult Backgrounds

Place real AI-generated images with challenging backgrounds here for manual validation.

## Examples

- Gradients
- Textured backgrounds
- Noisy backgrounds
- Backgrounds with strong color variation
- Backgrounds that are not pure black or white
- Backgrounds that touch the foreground

## What to inspect

- Background analysis reliability (`isReliable` flag)
- Declared-vs-measured background mismatch detection
- Quality of reconstruction when background estimation is imperfect
- Whether two-pass alpha-mask refinement improves results

## Validation workflow

Use `validation/workflows/reconstruct-with-metrics.mjs` with two observations of the same subject over different backgrounds.

Also try `examples/automatic-background-analysis/` and `examples/two-pass-alpha-mask-workflow/` to compare background estimation strategies.

## Notes

- All files in this directory are gitignored.
- Do not commit proprietary or copyrighted images.
- Use assets you have permission to validate locally.
