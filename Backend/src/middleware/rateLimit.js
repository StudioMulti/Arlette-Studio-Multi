import ApiError from '../utils/ApiError.js';

/** Default bucket: the visitor's IP. Needs TRUST_PROXY behind a reverse proxy, else everyone shares the proxy's IP. */
const byIp = (req) => req.ip;

/** Bucket per staff login email, e.g. for login and "wachtwoord vergeten". Undefined (no email) = not counted here. */
export const byEmail = (req) => {
  const email = req.body?.email;
  return typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : undefined;
};

/** Bucket per logged-in user. */
export const byUser = (req) => req.user?.id;

/**
 * In-memory fixed window limiter (one process). `key` picks the bucket: the IP by default, or e.g. byEmail
 * so guessing one account's password stays limited even when the attempts come from many IPs.
 * Over the limit: 429 TOO_MANY_REQUESTS with Retry-After.
 */
export function rateLimit({ max, windowMs, key = byIp }) {
  const hits = new Map();
  let nextSweep = Date.now() + windowMs;

  return (req, res, next) => {
    const now = Date.now();
    // Drop finished windows now and then, so the map doesn't grow forever
    if (now > nextSweep) {
      for (const [k, entry] of hits) if (entry.resetAt < now) hits.delete(k);
      nextSweep = now + windowMs;
    }

    const id = key(req);
    if (id === undefined || id === null || id === '') return next();
    const entry = hits.get(id);

    if (!entry || entry.resetAt < now) {
      hits.set(id, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (++entry.count > max) {
      res.set('Retry-After', Math.ceil((entry.resetAt - now) / 1000));
      throw new ApiError('TOO_MANY_REQUESTS', 'Te veel pogingen, probeer later opnieuw');
    }
    next();
  };
}
