import { AppError } from '../utils/AppError.js';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export const assertValidUuid = (value: unknown, fieldName = 'id'): string => {
  if (typeof value !== 'string' || !UUID_REGEX.test(value)) {
    throw new AppError(`Invalid ${fieldName}: expected a valid UUID`, 400, 'INVALID_UUID');
  }
  return value;
};

export const assertAllowedBodyKeys = (
  body: unknown,
  allowedKeys: readonly string[],
): Record<string, unknown> => {
  if (body === undefined || body === null) {
    return {};
  }
  if (typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError('Request body must be a JSON object', 400, 'INVALID_BODY');
  }

  const record = body as Record<string, unknown>;
  const unexpectedKeys = Object.keys(record).filter((key) => !allowedKeys.includes(key));
  if (unexpectedKeys.length > 0) {
    throw new AppError(
      `Unsupported request field(s): ${unexpectedKeys.join(', ')}`,
      400,
      'UNSUPPORTED_FIELDS',
    );
  }
  return record;
};
