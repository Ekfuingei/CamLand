/**
 * Redis client for caching and real-time notifications
 */

import Redis from 'ioredis';

const url = process.env.REDIS_URL ?? 'redis://localhost:6379';
let redis: Redis | null = null;

export function getRedis(): Redis | null {
  if (!redis) {
    try {
      redis = new Redis(url, { maxRetriesPerRequest: 3 });
      redis.on('error', (err) => console.warn('Redis error:', err.message));
    } catch {
      redis = null;
    }
  }
  return redis;
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const r = getRedis();
  if (!r) return null;
  try {
    const val = await r.get(key);
    return val ? (JSON.parse(val) as T) : null;
  } catch {
    return null;
  }
}

export async function cacheSet(key: string, value: unknown, ttlSeconds = 300): Promise<void> {
  const r = getRedis();
  if (!r) return;
  try {
    await r.setex(key, ttlSeconds, JSON.stringify(value));
  } catch {
    // ignore
  }
}
