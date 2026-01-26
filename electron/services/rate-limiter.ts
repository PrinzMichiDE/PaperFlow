/**
 * Simple rate limiter for IPC calls
 */

interface RateLimitEntry {
  count: number;
  resetTime: number;
}

const rateLimits = new Map<string, RateLimitEntry>();

/**
 * Rate limit configuration
 */
const RATE_LIMITS = {
  'file:process-pdf': { max: 10, window: 60000 }, // 10 per minute
  'ai:test-connection': { max: 5, window: 60000 }, // 5 per minute
  'email:test-connection': { max: 5, window: 60000 }, // 5 per minute
  'profile:save': { max: 20, window: 60000 }, // 20 per minute
};

/**
 * Check if an IPC call should be rate limited
 */
export function checkRateLimit(channel: string): { allowed: boolean; remaining: number } {
  const limit = RATE_LIMITS[channel as keyof typeof RATE_LIMITS];
  
  if (!limit) {
    // No rate limit for this channel
    return { allowed: true, remaining: Infinity };
  }

  const now = Date.now();
  const entry = rateLimits.get(channel);

  if (!entry || now > entry.resetTime) {
    // Reset or create new entry
    rateLimits.set(channel, {
      count: 1,
      resetTime: now + limit.window,
    });
    return { allowed: true, remaining: limit.max - 1 };
  }

  if (entry.count >= limit.max) {
    return { allowed: false, remaining: 0 };
  }

  entry.count++;
  return { allowed: true, remaining: limit.max - entry.count };
}

/**
 * Clear rate limit for a channel (useful for testing)
 */
export function clearRateLimit(channel: string): void {
  rateLimits.delete(channel);
}
