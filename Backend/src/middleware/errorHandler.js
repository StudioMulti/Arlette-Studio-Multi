import ApiError from '../utils/ApiError.js';
import env from '../utils/env.js';

// No method or URL in the message: it ends up on the customer's screen.
export function notFound(req, res, next) {
  next(ApiError.notFound('Deze pagina of gegevens bestaan niet'));
}

export function errorHandler(err, req, res, next) {
  // Malformed JSON body from express.json()
  if (err.type === 'entity.parse.failed') {
    err = new ApiError('VALIDATION_ERROR', 'Ongeldige JSON', {});
  }
  // Body over express.json()'s limit (100 kB), e.g. a big SVG icon
  if (err.type === 'entity.too.large') {
    err = new ApiError('VALIDATION_ERROR', 'Het bestand is te groot', {});
  }

  if (!(err instanceof ApiError)) {
    console.error(err.stack);
    // Real error text only in development; elsewhere it may reach a customer.
    const message = env.server.environment === 'development' ? err.message : 'Er ging iets mis';
    err = new ApiError('INTERNAL', message);
  }

  const body = { code: err.code, message: err.message };
  if (err.code === 'VALIDATION_ERROR') body.fields = err.fields ?? {};
  res.status(err.status).json({ error: body });
}
