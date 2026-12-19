export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  resetAtMs: number;
}

interface BucketEntry {
  timestamps: number[];
}

const localBuckets = new Map<string, BucketEntry>();

/**
 * Limitador de taxa por janela deslizante (fallback local para o @upstash/ratelimit
 * quando UPSTASH_REDIS_REST_URL não está configurado no ambiente SPA/offline).
 */
export function checkLocalRateLimit(
  identifier: string,
  limit = 12,
  windowMs = 60_000
): RateLimitResult {
  const now = Date.now();
  const windowStart = now - windowMs;
  const entry = localBuckets.get(identifier) ?? { timestamps: [] };
  const recent = entry.timestamps.filter((ts) => ts > windowStart);

  if (recent.length >= limit) {
    const oldest = recent[0] ?? now;
    localBuckets.set(identifier, { timestamps: recent });
    return {
      success: false,
      limit,
      remaining: 0,
      resetAtMs: oldest + windowMs,
    };
  }

  recent.push(now);
  localBuckets.set(identifier, { timestamps: recent });

  return {
    success: true,
    limit,
    remaining: Math.max(0, limit - recent.length),
    resetAtMs: now + windowMs,
  };
}

export function resetRateLimitsForTest() {
  localBuckets.clear();
}
