import ApiError from '../utils/ApiError.js';

// In-memory fixed window limiter per IP
export function rateLimit({ max, windowMs }) {
  const hits = new Map();

  return (req, res, next) => {
    const now = Date.now();
    const entry = hits.get(req.ip);

    if (!entry || entry.resetAt < now) {
      hits.set(req.ip, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (++entry.count > max) {
      res.set('Retry-After', Math.ceil((entry.resetAt - now) / 1000));
      throw new ApiError('TOO_MANY_REQUESTS', 'Te veel pogingen, probeer later opnieuw');
    }
    next();
  };
}
