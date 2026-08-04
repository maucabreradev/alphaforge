/**
 * @module
 *
 * Deterministic alpha-field builders for synthetic benchmark fixtures.
 *
 * Every builder is a pure function: identical parameters always produce
 * identical output, and no input is mutated. All builders return a
 * `Float32Array` of `width * height` alpha values in [0, 1].
 *
 * The seeded-noise fixture uses an integer hash of the pixel coordinates and
 * a fixed seed; no randomness is involved (see `seededHash`).
 *
 * Shape parameters must satisfy the fixture definition schema
 * (`definitions.mjs`). Builders still perform explicit lightweight checks so
 * that invalid direct calls fail with clear errors instead of producing
 * `NaN` or out-of-range values.
 */

/**
 * Clamp a value into the inclusive range [min, max].
 *
 * @param {number} value
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

/**
 * Hermite interpolation between two edges (smoothstep).
 *
 * When `edge0 === edge1`, the transition is a hard step at that edge value to
 * avoid division by zero.
 *
 * @param {number} edge0
 * @param {number} edge1
 * @param {number} value
 * @returns {number} A value in [0, 1].
 */
export function smoothstep(edge0, edge1, value) {
  if (edge0 === edge1) {
    return value <= edge0 ? 0 : 1;
  }
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic pseudo-random value in [0, 1) derived from integer coordinates
 * and a seed. This is not randomness: identical inputs always produce
 * identical outputs.
 *
 * @param {number} x
 * @param {number} y
 * @param {number} seed
 * @returns {number} A value in [0, 1).
 */
export function seededHash(x, y, seed) {
  let value = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  value = value ^ (value >>> 16);
  return (value >>> 0) / 4294967296;
}

/**
 * Euclidean distance from a point to a line segment.
 *
 * @param {number} x
 * @param {number} y
 * @param {number} x1
 * @param {number} y1
 * @param {number} x2
 * @param {number} y2
 * @returns {number}
 */
function distanceToSegment(x, y, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) {
    return Math.hypot(x - x1, y - y1);
  }
  const t = clamp(((x - x1) * dx + (y - y1) * dy) / lengthSquared, 0, 1);
  return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}

/**
 * Distance from the center to the edge of a regular N-gon along a ray.
 *
 * For a regular polygon with circumradius `R`, the ray at angle `phi` crosses
 * the polygon edge at distance `R * cos(pi / N) / cos(rem)`, where `rem` is
 * the angle normalized into the sector `[-pi / N, pi / N]`.
 *
 * @param {number} angle - Ray angle in radians.
 * @param {number} sides
 * @param {number} circumRadius
 * @param {number} [rotation=0] - Vertex rotation offset in radians.
 * @returns {number}
 */
function polygonEdgeRadius(angle, sides, circumRadius, rotation = 0) {
  const sectorSize = (2 * Math.PI) / sides;
  const normalized = angle - rotation;
  const remainder = normalized - sectorSize * Math.round(normalized / sectorSize);
  return (circumRadius * Math.cos(Math.PI / sides)) / Math.cos(remainder);
}

/**
 * Build a disc with a smoothstep-feathered edge.
 *
 *   alpha = opacity * (1 - smoothstep(innerRadius, outerRadius, distance))
 *
 * @param {object} params - `center`, `innerRadius`, `outerRadius`, `opacity`.
 * @param {number} width
 * @param {number} height
 * @returns {Float32Array}
 */
export function buildDisc(params, width, height) {
  assertPoint(params, "center");
  assertNumber(params, "innerRadius");
  assertNumber(params, "outerRadius");
  assertNumber(params, "opacity");

  const [cx, cy] = params.center;
  const { innerRadius, outerRadius, opacity } = params;
  const alpha = new Float32Array(width * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const distance = Math.hypot(x - cx, y - cy);
      const index = y * width + x;
      alpha[index] = opacity * (1 - smoothstep(innerRadius, outerRadius, distance));
    }
  }

  return alpha;
}

/**
 * Build a rectangle with a smoothstep-feathered edge.
 *
 *   alpha = opacity * (1 - smoothstep(0, feather, dx))
 *
 * where `dx` is the signed distance to the rectangle boundary (positive
 * inside, negative outside).
 *
 * @param {object} params - `x0`, `y0`, `x1`, `y1`, `feather`, `opacity`.
 * @param {number} width
 * @param {number} height
 * @returns {Float32Array}
 */
export function buildRectangle(params, width, height) {
  assertNumber(params, "x0");
  assertNumber(params, "y0");
  assertNumber(params, "x1");
  assertNumber(params, "y1");
  assertNumber(params, "feather");
  assertNumber(params, "opacity");

  const { x0, y0, x1, y1, feather, opacity } = params;
  const alpha = new Float32Array(width * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const distance = Math.max(x0 - x, x - x1, y0 - y, y - y1);
      const index = y * width + x;
      alpha[index] = opacity * (1 - smoothstep(0, feather, distance));
    }
  }

  return alpha;
}

/**
 * Build a regular polygon with a smoothstep-feathered edge.
 *
 * The feathered band spans from `innerRadius` to `outerRadius` (the
 * circumradius), following the exact distance to the polygon edge along each
 * ray.
 *
 * @param {object} params - `center`, `sides`, `innerRadius`, `outerRadius`,
 *   `rotationDeg`, `opacity`.
 * @param {number} width
 * @param {number} height
 * @returns {Float32Array}
 */
export function buildPolygon(params, width, height) {
  assertPoint(params, "center");
  assertIntegerAtLeast(params, "sides", 3);
  assertNumber(params, "innerRadius");
  assertNumber(params, "outerRadius");
  assertNumber(params, "rotationDeg");
  assertNumber(params, "opacity");

  const [cx, cy] = params.center;
  const { sides, innerRadius, outerRadius, rotationDeg, opacity } = params;
  const rotation = (rotationDeg * Math.PI) / 180;
  const feather = outerRadius - innerRadius;
  const alpha = new Float32Array(width * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const distance = Math.hypot(x - cx, y - cy);
      const angle = Math.atan2(y - cy, x - cx);
      const edgeRadius = polygonEdgeRadius(angle, sides, outerRadius, rotation);
      const index = y * width + x;
      alpha[index] = opacity * (1 - smoothstep(edgeRadius - feather, edgeRadius, distance));
    }
  }

  return alpha;
}

/**
 * Build an irregular polygon silhouette with deterministic per-vertex jitter.
 *
 * Each vertex radius is derived from a seeded hash of the vertex index:
 *
 *   radius(i) = baseRadius * (1 - jitter / 2 + jitter * hash(i, 0, seed))
 *
 * The silhouette radius along each ray is linearly interpolated between the
 * two nearest vertex radii, producing a deterministic jagged contour.
 *
 * @param {object} params - `center`, `sides`, `baseRadius`, `jitter`, `seed`,
 *   `feather`, `opacity`.
 * @param {number} width
 * @param {number} height
 * @returns {Float32Array}
 */
export function buildJaggedSilhouette(params, width, height) {
  assertPoint(params, "center");
  assertIntegerAtLeast(params, "sides", 3);
  assertNumber(params, "baseRadius");
  assertNumber(params, "jitter");
  assertNumber(params, "seed");
  assertNumber(params, "feather");
  assertNumber(params, "opacity");

  const [cx, cy] = params.center;
  const { sides, baseRadius, jitter, seed, feather, opacity } = params;

  const vertexRadii = new Float64Array(sides);
  for (let i = 0; i < sides; i += 1) {
    vertexRadii[i] = baseRadius * (1 - jitter / 2 + jitter * seededHash(i, 0, seed));
  }

  const sectorSize = (2 * Math.PI) / sides;
  const alpha = new Float32Array(width * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const distance = Math.hypot(x - cx, y - cy);
      const angle = Math.atan2(y - cy, x - cx);
      const sector = (angle + Math.PI) / sectorSize;
      const k = Math.floor(sector) % sides;
      const t = sector - Math.floor(sector);
      const next = (k + 1) % sides;
      const edgeRadius = vertexRadii[k] + (vertexRadii[next] - vertexRadii[k]) * t;
      const index = y * width + x;
      alpha[index] = opacity * (1 - smoothstep(edgeRadius - feather, edgeRadius, distance));
    }
  }

  return alpha;
}

/**
 * Build a thin ring (annulus) with smoothstep-feathered edges.
 *
 *   alpha = smoothstep(inner, inner + feather, d)
 *         * (1 - smoothstep(outer - feather, outer, d))
 *
 * where `inner = radius - halfWidth` and `outer = radius + halfWidth`.
 *
 * @param {object} params - `center`, `radius`, `halfWidth`, `feather`,
 *   `opacity`.
 * @param {number} width
 * @param {number} height
 * @returns {Float32Array}
 */
export function buildRing(params, width, height) {
  assertPoint(params, "center");
  assertNumber(params, "radius");
  assertNumber(params, "halfWidth");
  assertNumber(params, "feather");
  assertNumber(params, "opacity");

  const [cx, cy] = params.center;
  const { radius, halfWidth, feather, opacity } = params;
  const inner = radius - halfWidth;
  const outer = radius + halfWidth;
  const alpha = new Float32Array(width * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const distance = Math.hypot(x - cx, y - cy);
      const innerFalloff = smoothstep(inner, inner + feather, distance);
      const outerFalloff = 1 - smoothstep(outer - feather, outer, distance);
      const index = y * width + x;
      alpha[index] = opacity * innerFalloff * outerFalloff;
    }
  }

  return alpha;
}

/**
 * Build hair-like line strands from line segments.
 *
 * For each segment the alpha falls off smoothly from the segment axis:
 *
 *   alpha = opacity * max over segments of (1 - smoothstep(0, 2 * w, d))
 *
 * where `w` is the segment half-width (the per-segment width, or the shared
 * `halfWidth` when a segment omits it).
 *
 * @param {object} params - `segments`, `halfWidth`, `opacity`.
 * @param {number} width
 * @param {number} height
 * @returns {Float32Array}
 */
export function buildHairLines(params, width, height) {
  assertSegments(params, "segments");
  assertNumber(params, "halfWidth");
  assertNumber(params, "opacity");

  const { segments, halfWidth, opacity } = params;
  const alpha = new Float32Array(width * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      let maxAlpha = 0;
      for (const segment of segments) {
        const [x1, y1, x2, y2, widthOverride] = segment;
        const w = widthOverride ?? halfWidth;
        const distance = distanceToSegment(x, y, x1, y1, x2, y2);
        const strandAlpha = 1 - smoothstep(0, 2 * w, distance);
        if (strandAlpha > maxAlpha) {
          maxAlpha = strandAlpha;
        }
      }
      alpha[index] = opacity * maxAlpha;
    }
  }

  return alpha;
}

/**
 * Build a linear alpha gradient along an axis.
 *
 *   t = projection of (x, y) on the axis from `start` to `end`, clamped to [0, 1]
 *   alpha = startAlpha + (endAlpha - startAlpha) * t
 *
 * @param {object} params - `start`, `end`, `startAlpha`, `endAlpha`.
 * @param {number} width
 * @param {number} height
 * @returns {Float32Array}
 */
export function buildLinearGradient(params, width, height) {
  assertPoint(params, "start");
  assertPoint(params, "end");
  assertNumber(params, "startAlpha");
  assertNumber(params, "endAlpha");

  const [startX, startY] = params.start;
  const [endX, endY] = params.end;
  const { startAlpha, endAlpha } = params;
  const dx = endX - startX;
  const dy = endY - startY;
  const lengthSquared = dx * dx + dy * dy;
  const alpha = new Float32Array(width * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const t = clamp(((x - startX) * dx + (y - startY) * dy) / lengthSquared, 0, 1);
      const index = y * width + x;
      alpha[index] = startAlpha + (endAlpha - startAlpha) * t;
    }
  }

  return alpha;
}

/**
 * Build a radial glow with smooth falloff.
 *
 *   alpha = startAlpha + (endAlpha - startAlpha) * smoothstep(innerRadius, outerRadius, d)
 *
 * @param {object} params - `center`, `innerRadius`, `outerRadius`,
 *   `startAlpha`, `endAlpha`.
 * @param {number} width
 * @param {number} height
 * @returns {Float32Array}
 */
export function buildRadialGlow(params, width, height) {
  assertPoint(params, "center");
  assertNumber(params, "innerRadius");
  assertNumber(params, "outerRadius");
  assertNumber(params, "startAlpha");
  assertNumber(params, "endAlpha");

  const [cx, cy] = params.center;
  const { innerRadius, outerRadius, startAlpha, endAlpha } = params;
  const alpha = new Float32Array(width * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const distance = Math.hypot(x - cx, y - cy);
      const t = smoothstep(innerRadius, outerRadius, distance);
      const index = y * width + x;
      alpha[index] = startAlpha + (endAlpha - startAlpha) * t;
    }
  }

  return alpha;
}

/**
 * Build a disc whose alpha carries deterministic high-frequency noise.
 *
 *   alpha = clamp(base + (2 * hash(x, y, seed) - 1) * amplitude, 0, 1)
 *
 * The noise term is derived from `seededHash` and is fully deterministic.
 *
 * @param {object} params - disc parameters plus `amplitude` and `seed`.
 * @param {number} width
 * @param {number} height
 * @returns {Float32Array}
 */
export function buildNoisyDisc(params, width, height) {
  assertPoint(params, "center");
  assertNumber(params, "innerRadius");
  assertNumber(params, "outerRadius");
  assertNumber(params, "opacity");
  assertNumber(params, "amplitude");
  assertNumber(params, "seed");

  const base = buildDisc(params, width, height);
  const { amplitude, seed } = params;
  const alpha = new Float32Array(width * height);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = y * width + x;
      const noise = 2 * seededHash(x, y, seed) - 1;
      alpha[index] = clamp(base[index] + noise * amplitude, 0, 1);
    }
  }

  return alpha;
}

/**
 * Dispatch to the alpha builder matching a validated shape specification.
 *
 * @param {Record<string, unknown>} shape - A validated shape object.
 * @param {number} width
 * @param {number} height
 * @returns {Float32Array}
 */
export function buildAlphaShape(shape, width, height) {
  const type = /** @type {string} */ (shape.type);
  switch (type) {
    case "disc":
      return buildDisc(shape, width, height);
    case "rectangle":
      return buildRectangle(shape, width, height);
    case "polygon":
      return buildPolygon(shape, width, height);
    case "jaggedSilhouette":
      return buildJaggedSilhouette(shape, width, height);
    case "ring":
      return buildRing(shape, width, height);
    case "hairLines":
      return buildHairLines(shape, width, height);
    case "linearGradient":
      return buildLinearGradient(shape, width, height);
    case "radialGlow":
      return buildRadialGlow(shape, width, height);
    case "noisyDisc":
      return buildNoisyDisc(shape, width, height);
    default:
      throw new TypeError(`Unsupported shape type "${type}".`);
  }
}

function assertPoint(object, key) {
  const point = object[key];
  if (!Array.isArray(point) || point.length !== 2 || point.some((v) => !Number.isFinite(v))) {
    throw new TypeError(`"${key}" must be a point [x, y] with finite coordinates.`);
  }
}

function assertNumber(object, key) {
  if (typeof object[key] !== "number" || !Number.isFinite(object[key])) {
    throw new TypeError(`"${key}" must be a finite number.`);
  }
}

function assertIntegerAtLeast(object, key, minimum) {
  if (typeof object[key] !== "number" || !Number.isInteger(object[key]) || object[key] < minimum) {
    throw new TypeError(`"${key}" must be an integer >= ${minimum}.`);
  }
}

function assertSegments(object, key) {
  const segments = object[key];
  if (!Array.isArray(segments) || segments.length === 0) {
    throw new TypeError(`"${key}" must be a non-empty array.`);
  }
  for (const segment of segments) {
    if (
      !Array.isArray(segment) ||
      (segment.length !== 4 && segment.length !== 5) ||
      segment.some((value) => !Number.isFinite(value))
    ) {
      throw new TypeError(`"${key}" entries must be [x1, y1, x2, y2] or [x1, y1, x2, y2, width].`);
    }
  }
}
