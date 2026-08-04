/**
 * @module
 *
 * Fixture definition schema validation for the benchmark framework.
 *
 * Fixture definitions are committed JSON files under
 * `benchmarks/fixtures/synthetic/<category>/`. This module validates them
 * deterministically and throws explicit typed errors when a definition is
 * malformed. A malformed definition is a defect, never silently ignored.
 */

/**
 * Error thrown when a fixture definition is invalid.
 */
export class FixtureDefinitionError extends Error {
  /**
   * @param {string} message
   * @param {Record<string, unknown>} [context]
   */
  constructor(message, context = {}) {
    super(message);
    this.name = "FixtureDefinitionError";
    this.context = context;
  }
}

export const FIXTURE_CATEGORIES = ["alpha", "transparency", "edges", "backgrounds", "difficult"];
export const VALID_DIFFICULTIES = ["easy", "medium", "hard"];
export const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const SHAPE_TYPES = new Set([
  "disc",
  "rectangle",
  "polygon",
  "jaggedSilhouette",
  "ring",
  "hairLines",
  "linearGradient",
  "radialGlow",
  "noisyDisc",
]);

export const FOREGROUND_TYPES = new Set(["solid", "gradient"]);
export const CONTAMINATION_TYPES = new Set(["color-spill"]);

/**
 * Validate a fixture definition.
 *
 * @param {unknown} value - The parsed JSON value of a fixture definition.
 * @param {string} [source] - File path of the definition, used in error messages.
 * @returns {Record<string, unknown>} The validated definition.
 * @throws {FixtureDefinitionError} When the definition is invalid.
 */
export function validateFixtureDefinition(value, source = "<fixture>") {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new FixtureDefinitionError("Fixture definition must be an object.", { source });
  }

  const definition = /** @type {Record<string, unknown>} */ (value);
  const context = { source };

  assertString(definition, "id", true, context);
  assertId(definition.id, context);
  assertEnum(definition, "category", FIXTURE_CATEGORIES, context);
  assertEnum(definition, "difficulty", VALID_DIFFICULTIES, context);
  assertBoolean(definition, "enabled", true, context);
  assertString(definition, "description", true, context);
  assertString(definition, "purpose", true, context);
  assertPositiveInteger(definition, "width", context);
  assertPositiveInteger(definition, "height", context);
  assertLinearColor(definition, "backgroundA", context);
  assertLinearColor(definition, "backgroundB", context);

  const shape = assertObject(definition, "shape", true, context);
  validateShape(shape, context);

  const foreground = assertObject(definition, "foreground", true, context);
  validateForeground(foreground, context);

  if (definition.contamination !== undefined) {
    const contamination = assertObject(definition, "contamination", true, context);
    validateContamination(contamination, context);
  }

  return definition;
}

/**
 * @param {Record<string, unknown>} shape
 * @param {{ source: string }} context
 */
function validateShape(shape, context) {
  assertString(shape, "type", true, context);
  const type = /** @type {string} */ (shape.type);

  if (!SHAPE_TYPES.has(type)) {
    throw new FixtureDefinitionError(
      `Invalid shape type "${type}". Expected one of: ${[...SHAPE_TYPES].join(", ")}.`,
      context,
    );
  }

  switch (type) {
    case "disc":
    case "noisyDisc":
      assertPoint(shape, "center", context);
      assertNonNegativeNumber(shape, "innerRadius", context);
      assertNonNegativeNumber(shape, "outerRadius", context);
      assertOpacity(shape, "opacity", context);
      assertInnerOuter(shape, context);
      if (type === "noisyDisc") {
        assertNonNegativeNumber(shape, "amplitude", context);
        assertNumber(shape, "seed", context);
      }
      break;
    case "rectangle":
      assertNumber(shape, "x0", context);
      assertNumber(shape, "y0", context);
      assertNumber(shape, "x1", context);
      assertNumber(shape, "y1", context);
      assertNonNegativeNumber(shape, "feather", context);
      assertOpacity(shape, "opacity", context);
      if (Number(shape.x0) >= Number(shape.x1) || Number(shape.y0) >= Number(shape.y1)) {
        throw new FixtureDefinitionError(
          `Rectangle bounds must satisfy x0 < x1 and y0 < y1.`,
          context,
        );
      }
      break;
    case "polygon":
    case "jaggedSilhouette":
      assertPoint(shape, "center", context);
      assertIntegerAtLeast(shape, "sides", 3, context);
      assertOpacity(shape, "opacity", context);
      if (type === "polygon") {
        assertNonNegativeNumber(shape, "innerRadius", context);
        assertNonNegativeNumber(shape, "outerRadius", context);
        assertInnerOuter(shape, context);
        assertNumber(shape, "rotationDeg", context);
      } else {
        assertNonNegativeNumber(shape, "baseRadius", context);
        assertNumber(shape, "jitter", context);
        if (Number(shape.jitter) < 0 || Number(shape.jitter) > 1) {
          throw new FixtureDefinitionError(`"jitter" must be in [0, 1].`, context);
        }
        assertNonNegativeNumber(shape, "feather", context);
        assertNumber(shape, "seed", context);
      }
      break;
    case "ring":
      assertPoint(shape, "center", context);
      assertNumber(shape, "radius", context);
      assertNonNegativeNumber(shape, "halfWidth", context);
      assertNonNegativeNumber(shape, "feather", context);
      assertOpacity(shape, "opacity", context);
      break;
    case "hairLines":
      assertSegments(shape, "segments", context);
      assertNonNegativeNumber(shape, "halfWidth", context);
      assertOpacity(shape, "opacity", context);
      break;
    case "linearGradient":
      assertPoint(shape, "start", context);
      assertPoint(shape, "end", context);
      assertAlphaValue(shape, "startAlpha", context);
      assertAlphaValue(shape, "endAlpha", context);
      {
        const [sx, sy] = /** @type {number[]} */ (shape.start);
        const [ex, ey] = /** @type {number[]} */ (shape.end);
        if (sx === ex && sy === ey) {
          throw new FixtureDefinitionError(`Gradient start and end points must differ.`, context);
        }
      }
      break;
    case "radialGlow":
      assertPoint(shape, "center", context);
      assertNonNegativeNumber(shape, "innerRadius", context);
      assertNonNegativeNumber(shape, "outerRadius", context);
      assertAlphaValue(shape, "startAlpha", context);
      assertAlphaValue(shape, "endAlpha", context);
      if (Number(shape.innerRadius) > Number(shape.outerRadius)) {
        throw new FixtureDefinitionError(
          `"innerRadius" must be less than or equal to "outerRadius".`,
          context,
        );
      }
      break;
    default:
      break;
  }
}

/**
 * @param {Record<string, unknown>} foreground
 * @param {{ source: string }} context
 */
function validateForeground(foreground, context) {
  assertString(foreground, "type", true, context);
  const type = /** @type {string} */ (foreground.type);

  if (!FOREGROUND_TYPES.has(type)) {
    throw new FixtureDefinitionError(
      `Invalid foreground type "${type}". Expected one of: ${[...FOREGROUND_TYPES].join(", ")}.`,
      context,
    );
  }

  if (type === "solid") {
    assertLinearColor(foreground, "color", context);
  } else {
    assertLinearColor(foreground, "startColor", context);
    assertLinearColor(foreground, "endColor", context);
  }
}

/**
 * @param {Record<string, unknown>} contamination
 * @param {{ source: string }} context
 */
function validateContamination(contamination, context) {
  assertString(contamination, "type", true, context);
  const type = /** @type {string} */ (contamination.type);

  if (!CONTAMINATION_TYPES.has(type)) {
    throw new FixtureDefinitionError(
      `Invalid contamination type "${type}". Expected one of: ${[...CONTAMINATION_TYPES].join(
        ", ",
      )}.`,
      context,
    );
  }

  if (type === "color-spill") {
    assertNonNegativeNumber(contamination, "strength", context);
    if (Number(contamination.strength) > 1) {
      throw new FixtureDefinitionError(`"strength" must be in [0, 1].`, context);
    }
  }
}

/**
 * Assert that a definition field is a valid linear RGB color in [0, 1]^3.
 *
 * @param {Record<string, unknown>} object
 * @param {string} key
 * @param {{ source: string }} context
 */
function assertLinearColor(object, key, context) {
  const color = object[key];
  if (
    !Array.isArray(color) ||
    color.length !== 3 ||
    !color.every((channel) => typeof channel === "number" && Number.isFinite(channel)) ||
    color.some((channel) => channel < 0 || channel > 1)
  ) {
    throw new FixtureDefinitionError(
      `"${key}" must be a linear RGB color [r, g, b] with channels in [0, 1].`,
      context,
    );
  }
}

/**
 * @param {Record<string, unknown>} object
 * @param {string} key
 * @param {{ source: string }} context
 */
function assertPoint(object, key, context) {
  const point = object[key];
  if (
    !Array.isArray(point) ||
    point.length !== 2 ||
    !point.every((value) => typeof value === "number" && Number.isFinite(value))
  ) {
    throw new FixtureDefinitionError(`"${key}" must be a point [x, y].`, context);
  }
}

/**
 * @param {Record<string, unknown>} object
 * @param {string} key
 * @param {{ source: string }} context
 */
function assertSegments(object, key, context) {
  const segments = object[key];
  if (!Array.isArray(segments) || segments.length === 0) {
    throw new FixtureDefinitionError(`"${key}" must be a non-empty array of segments.`, context);
  }
  for (const [index, segment] of segments.entries()) {
    if (
      !Array.isArray(segment) ||
      (segment.length !== 4 && segment.length !== 5) ||
      !segment.every((value) => typeof value === "number" && Number.isFinite(value))
    ) {
      throw new FixtureDefinitionError(
        `"${key}[${index}]" must be [x1, y1, x2, y2] or [x1, y1, x2, y2, width].`,
        context,
      );
    }
    if (segment.length === 5 && Number(segment[4]) <= 0) {
      throw new FixtureDefinitionError(
        `"${key}[${index}]" width must be a positive number.`,
        context,
      );
    }
  }
}

/**
 * @param {Record<string, unknown>} object
 * @param {{ source: string }} context
 */
function assertInnerOuter(object, context) {
  if (Number(object.innerRadius) > Number(object.outerRadius)) {
    throw new FixtureDefinitionError(
      `"innerRadius" must be less than or equal to "outerRadius".`,
      context,
    );
  }
}

/**
 * @param {Record<string, unknown>} object
 * @param {string} key
 * @param {{ source: string }} context
 */
function assertOpacity(object, key, context) {
  const value = object[key];
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new FixtureDefinitionError(`"${key}" must be a number in [0, 1].`, context);
  }
}

/**
 * @param {Record<string, unknown>} object
 * @param {string} key
 * @param {{ source: string }} context
 */
function assertAlphaValue(object, key, context) {
  const value = object[key];
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
    throw new FixtureDefinitionError(`"${key}" must be a number in [0, 1].`, context);
  }
}

/**
 * @param {Record<string, unknown>} object
 * @param {string} key
 * @param {{ source: string }} context
 */
function assertNumber(object, key, context) {
  const value = object[key];
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new FixtureDefinitionError(`"${key}" must be a finite number.`, context);
  }
}

/**
 * @param {Record<string, unknown>} object
 * @param {string} key
 * @param {{ source: string }} context
 */
function assertNonNegativeNumber(object, key, context) {
  const value = object[key];
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new FixtureDefinitionError(`"${key}" must be a finite non-negative number.`, context);
  }
}

/**
 * @param {Record<string, unknown>} object
 * @param {string} key
 * @param {number} minimum
 * @param {{ source: string }} context
 */
function assertIntegerAtLeast(object, key, minimum, context) {
  const value = object[key];
  if (typeof value !== "number" || !Number.isInteger(value) || value < minimum) {
    throw new FixtureDefinitionError(
      `"${key}" must be an integer greater than or equal to ${minimum}.`,
      context,
    );
  }
}

/**
 * @param {Record<string, unknown>} object
 * @param {string} key
 * @param {{ source: string }} context
 */
function assertPositiveInteger(object, key, context) {
  const value = object[key];
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) {
    throw new FixtureDefinitionError(`"${key}" must be a positive integer.`, context);
  }
}

/**
 * @param {unknown} id
 * @param {{ source: string }} context
 */
function assertId(id, context) {
  if (typeof id !== "string" || !ID_PATTERN.test(id)) {
    throw new FixtureDefinitionError(
      `"id" must be a kebab-case string such as "alpha-disc-001".`,
      context,
    );
  }
}

/**
 * @param {Record<string, unknown>} object
 * @param {string} key
 * @param {readonly string[]} values
 * @param {{ source: string }} context
 */
function assertEnum(object, key, values, context) {
  const value = object[key];
  if (typeof value !== "string" || !values.includes(value)) {
    throw new FixtureDefinitionError(`"${key}" must be one of: ${values.join(", ")}.`, context);
  }
}

/**
 * @param {Record<string, unknown>} object
 * @param {string} key
 * @param {boolean} required
 * @param {{ source: string }} context
 */
function assertString(object, key, required, context) {
  const exists = object[key] !== undefined;
  if (required && !exists) {
    throw new FixtureDefinitionError(`"${key}" is required.`, context);
  }
  if (exists && (typeof object[key] !== "string" || object[key].length === 0)) {
    throw new FixtureDefinitionError(`"${key}" must be a non-empty string.`, context);
  }
}

/**
 * @param {Record<string, unknown>} object
 * @param {string} key
 * @param {boolean} required
 * @param {{ source: string }} context
 */
function assertBoolean(object, key, required, context) {
  const exists = object[key] !== undefined;
  if (required && !exists) {
    throw new FixtureDefinitionError(`"${key}" is required.`, context);
  }
  if (exists && typeof object[key] !== "boolean") {
    throw new FixtureDefinitionError(`"${key}" must be a boolean.`, context);
  }
}

/**
 * @param {Record<string, unknown>} object
 * @param {string} key
 * @param {boolean} required
 * @param {{ source: string }} context
 * @returns {Record<string, unknown>}
 */
function assertObject(object, key, required, context) {
  const exists = object[key] !== undefined;
  if (required && !exists) {
    throw new FixtureDefinitionError(`"${key}" is required.`, context);
  }
  if (exists && (object[key] === null || typeof object[key] !== "object")) {
    throw new FixtureDefinitionError(`"${key}" must be an object.`, context);
  }
  return /** @type {Record<string, unknown>} */ (object[key]);
}
