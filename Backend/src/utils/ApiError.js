const STATUS = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  TOO_MANY_REQUESTS: 429,
  INTERNAL: 500,
};

export default class ApiError extends Error {
  constructor(code, message, fields) {
    super(message);
    this.code = code;
    this.status = STATUS[code] ?? 500;
    this.fields = fields;
  }

  static validation(fields, message = 'Ongeldige invoer') {
    return new ApiError('VALIDATION_ERROR', message, fields);
  }

  static notFound(message = 'Niet gevonden') {
    return new ApiError('NOT_FOUND', message);
  }
}
