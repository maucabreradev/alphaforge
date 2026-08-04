# Character Assets

Place real AI-generated character images here for manual validation.

## Examples

- Fantasy characters
- Stylized avatars
- Game NPCs
- Animated/cartoon characters
- Realistic portraits

## What to inspect

- Edge preservation around hair, fur, and clothing
- Semi-transparent edges (gauze, feathers, soft shadows)
- Color contamination from the background
- Alpha consistency across different poses

## Validation workflow

Use `validation/workflows/reconstruct-with-metrics.mjs` with two observations of the same character over different backgrounds.

## Notes

- All files in this directory are gitignored.
- Do not commit proprietary or copyrighted images.
- Use assets you have permission to validate locally.
