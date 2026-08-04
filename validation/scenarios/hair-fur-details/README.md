# Hair, Fur, and Fine Details

Place real AI-generated images with hair, fur, grass, or other fine detail here for manual validation.

## Examples

- Human hair
- Animal fur
- Feathers
- Grass and foliage
- Thin wires or strings

## What to inspect

- Fine strands are preserved
- No background color bleeding between strands
- Alpha gradients are smooth
- Noise removal does not eat fine detail

## Validation workflow

Use `validation/workflows/reconstruct-with-metrics.mjs` with two observations of the same subject over different backgrounds.

## Notes

- All files in this directory are gitignored.
- Do not commit proprietary or copyrighted images.
- Use assets you have permission to validate locally.
