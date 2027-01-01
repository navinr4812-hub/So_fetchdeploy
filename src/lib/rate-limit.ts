// Lightweight in-memory rate limiter for server functions.
//
// LIMITATION (be aware of this): Cloudflare Workers can spin up multiple
// isolates across edge locations, and any isolate can be recycled at any
// time. This Map is per-isolate memory, not a shared/global store — so this
// is a real speed bump against casual/scripted brute force, but it is NOT a
// guarantee against a determined attacker distributing requests across
// edge locations. For hard guarantees, move this to Cloudflare Rate
// Limiting rules (dashboard, edge-level, no code) or a Durable
// Object/KV-backed counter. This in-memory version is a good, free first
// layer and is fine for a single-shared-password admin panel at low
// traffic — just don't consider it the final word.

type Bucket = {
  count: number;
  windowStart: number;
  lockedUntil?: number;
};

const buckets = new Map<string, Bucket>();

// Periodically forget old buckets so this Map can't grow unbounded over a
// long-lived isolate.
const MAX_BUCKETS = 5000;

export type RateLimitResult = {
  allowed: boolean;
  retryAfterSeconds?: number;
};

/**
 * @param key         Unique identifier for what's being limited, e.g.
 *                    `admin-login:${ip}` or `track-order:${ip}`.
 * @param maxAttempts Attempts allowed per window before lockout.
 * @param windowMs    Sliding window length in ms.
 * @param lockoutMs   How long to lock out once maxAttempts is exceeded.
 */
export function checkRateLimit(
  key: string,
  { maxAttempts, windowMs, lockoutMs }: { maxAttempts: number; windowMs: number; lockoutMs: number },
): RateLimitResult {
  const now = Date.now();

  if (buckets.size > MAX_BUCKETS) {
    for (const [k, b] of buckets) {
      if (now - b.windowStart > windowMs && (!b.lockedUntil || now > b.lockedUntil)) {
        buckets.delete(k);
      }
    }
  }

  const bucket = buckets.get(key);

  if (bucket?.lockedUntil && now < bucket.lockedUntil) {
    return { allowed: false, retryAfterSeconds: Math.ceil((bucket.lockedUntil - now) / 1000) };
  }

  if (!bucket || now - bucket.windowStart > windowMs) {
    buckets.set(key, { count: 1, windowStart: now });
    return { allowed: true };
  }

  bucket.count += 1;

  if (bucket.count > maxAttempts) {
    bucket.lockedUntil = now + lockoutMs;
    return { allowed: false, retryAfterSeconds: Math.ceil(lockoutMs / 1000) };
  }

  return { allowed: true };
}

/** Clear a key's bucket, e.g. after a successful login. */
export function resetRateLimit(key: string) {
  buckets.delete(key);
}

/**
 * Best-effort client identifier for keying rate limits. Falls back to a
 * shared bucket if no IP is available (better than no limiting at all).
 */
export function getClientKey(request: Request | null | undefined): string {
  if (!request) return "unknown";
  const headers = request.headers;
  return (
    headers.get("cf-connecting-ip") ??
    headers.get("x-real-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  );
}
