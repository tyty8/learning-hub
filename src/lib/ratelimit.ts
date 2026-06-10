/**
 * Minimal in-memory rate limiter (per process instance).
 * Good enough for the demo: blocks naive brute-force against the login
 * endpoint without external dependencies. Fluid Compute reuses instances,
 * so the window survives across most consecutive requests.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitResult {
  allowed: boolean;
  /** Seconds until the window resets (only meaningful when blocked). */
  retryAfter: number;
}

export function rateLimit(key: string, max: number, windowMs: number): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfter: 0 };
  }

  bucket.count++;
  if (bucket.count > max) {
    return { allowed: false, retryAfter: Math.ceil((bucket.resetAt - now) / 1000) };
  }
  return { allowed: true, retryAfter: 0 };
}

/** Clears a key after a successful attempt so legitimate users aren't penalized. */
export function rateLimitReset(key: string): void {
  buckets.delete(key);
}
