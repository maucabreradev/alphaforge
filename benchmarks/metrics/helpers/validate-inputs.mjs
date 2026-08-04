/**
 * @module
 *
 * Input validation helpers for benchmark metrics.
 *
 * Metrics receive plain data objects that must satisfy the shapes defined in
 * `../types.mjs`. These helpers validate that shape deterministically and
 * throw explicit typed errors when an input is malformed. They never mutate
 * their inputs and never guess: a malformed input is always an error.
 */

/**
 * Assert that a value is a valid alpha channel object.
 *
 * @param {unknown} value
 * @param {string} label - Field name used in error messages.
 * @returns {object} The validated alpha channel.
 * @throws {TypeError} When the value is not an object or the format is wrong.
 * @throws {RangeError} When dimensions, channel count, buffer length, or
 *   buffer values are invalid.
 */
export function assertAlphaChannelData(value, label) {
  if (value === null || typeof value !== "object") {
    throw new TypeError(`${label} must be an object.`);
  }

  const width = /** @type {Record<string, unknown>} */ (value).width;
  const height = /** @type {Record<string, unknown>} */ (value).height;
  const channels = /** @type {Record<string, unknown>} */ (value).channels;
  const format = /** @type {Record<string, unknown>} */ (value).format;
  const data = /** @type {Record<string, unknown>} */ (value).data;

  if (!Number.isInteger(width) || width <= 0) {
    throw new RangeError(`${label}.width must be a positive integer.`);
  }
  if (!Number.isInteger(height) || height <= 0) {
    throw new RangeError(`${label}.height must be a positive integer.`);
  }
  if (channels !== 1) {
    throw new RangeError(`${label}.channels must be 1 for an alpha channel.`);
  }
  if (format !== "alpha") {
    throw new TypeError(`${label}.format must be "alpha".`);
  }
  if (!(data instanceof Float32Array) || data.length !== width * height) {
    throw new RangeError(`${label}.data must be a Float32Array of length width * height.`);
  }

  for (const channel of data) {
    if (!Number.isFinite(channel) || channel < 0 || channel > 1) {
      throw new RangeError(`${label}.data must contain finite values in [0, 1].`);
    }
  }

  return value;
}

/**
 * Assert that a value is a valid foreground image object.
 *
 * @param {unknown} value
 * @param {string} label - Field name used in error messages.
 * @returns {object} The validated foreground image.
 * @throws {TypeError} When the value is not an object or the format is wrong.
 * @throws {RangeError} When dimensions, channel count, buffer length, or
 *   buffer values are invalid.
 */
export function assertForegroundImageData(value, label) {
  if (value === null || typeof value !== "object") {
    throw new TypeError(`${label} must be an object.`);
  }

  const width = /** @type {Record<string, unknown>} */ (value).width;
  const height = /** @type {Record<string, unknown>} */ (value).height;
  const channels = /** @type {Record<string, unknown>} */ (value).channels;
  const format = /** @type {Record<string, unknown>} */ (value).format;
  const data = /** @type {Record<string, unknown>} */ (value).data;

  if (!Number.isInteger(width) || width <= 0) {
    throw new RangeError(`${label}.width must be a positive integer.`);
  }
  if (!Number.isInteger(height) || height <= 0) {
    throw new RangeError(`${label}.height must be a positive integer.`);
  }
  if (channels !== 3) {
    throw new RangeError(`${label}.channels must be 3 for a linear RGB foreground.`);
  }
  if (format !== "linear-rgb") {
    throw new TypeError(`${label}.format must be "linear-rgb".`);
  }
  if (!(data instanceof Float32Array) || data.length !== width * height * 3) {
    throw new RangeError(`${label}.data must be a Float32Array of length width * height * 3.`);
  }

  for (const channel of data) {
    if (!Number.isFinite(channel) || channel < 0 || channel > 1) {
      throw new RangeError(`${label}.data must contain finite values in [0, 1].`);
    }
  }

  return value;
}

/**
 * Assert that a value is a linear RGB color in [0, 1]^3.
 *
 * @param {unknown} value
 * @param {string} label - Field name used in error messages.
 * @returns {readonly [number, number, number]} The validated color.
 * @throws {TypeError} When the value is not a three-element array or a
 *   channel is not a number.
 * @throws {RangeError} When a channel is non-finite or outside [0, 1].
 */
export function assertLinearColor(value, label) {
  if (!Array.isArray(value) || value.length !== 3) {
    throw new TypeError(`${label} must be a linear RGB color [r, g, b].`);
  }

  for (const channel of value) {
    if (typeof channel !== "number") {
      throw new TypeError(`${label} channels must be numbers.`);
    }
    if (!Number.isFinite(channel) || channel < 0 || channel > 1) {
      throw new RangeError(`${label} channels must be finite numbers in [0, 1].`);
    }
  }

  return /** @type {readonly [number, number, number]} */ (value);
}

/**
 * Assert that two images have identical dimensions.
 *
 * @param {object} first
 * @param {object} second
 * @param {string} firstLabel - Field name used in error messages.
 * @param {string} secondLabel - Field name used in error messages.
 * @throws {RangeError} When the dimensions differ.
 */
export function assertMatchingDimensions(first, second, firstLabel, secondLabel) {
  if (first.width !== second.width || first.height !== second.height) {
    throw new RangeError(
      `${firstLabel} and ${secondLabel} must have identical dimensions ` +
        `(${first.width}x${first.height} vs ${second.width}x${second.height}).`,
    );
  }
}

/**
 * Assert that a value satisfies the benchmark metric context contract.
 *
 * @param {unknown} context
 * @returns {object} The validated context.
 * @throws {TypeError} When a required field is missing or malformed.
 * @throws {RangeError} When a numeric field is out of range or ground-truth
 *   dimensions differ from the actual output.
 */
export function assertMetricContext(context) {
  if (context === null || typeof context !== "object") {
    throw new TypeError("Metric context must be an object.");
  }

  const contextObject = /** @type {Record<string, unknown>} */ (context);

  assertAlphaChannelData(contextObject.actualAlpha, "actualAlpha");
  assertForegroundImageData(contextObject.actualForeground, "actualForeground");

  if (contextObject.expectedAlpha !== undefined && contextObject.expectedAlpha !== null) {
    assertAlphaChannelData(contextObject.expectedAlpha, "expectedAlpha");
    assertMatchingDimensions(
      contextObject.actualAlpha,
      contextObject.expectedAlpha,
      "actualAlpha",
      "expectedAlpha",
    );
  }

  if (contextObject.expectedForeground !== undefined && contextObject.expectedForeground !== null) {
    assertForegroundImageData(contextObject.expectedForeground, "expectedForeground");
    assertMatchingDimensions(
      contextObject.actualForeground,
      contextObject.expectedForeground,
      "actualForeground",
      "expectedForeground",
    );
  }

  assertLinearColor(contextObject.backgroundA, "backgroundA");
  assertLinearColor(contextObject.backgroundB, "backgroundB");

  return context;
}
