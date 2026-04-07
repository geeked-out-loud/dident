import type { Request, RequestHandler, Response } from "express";

interface BucketState {
  windowStartMs: number;
  count: number;
}

export interface RateLimiterOptions {
  maxRequests: number;
  windowMs: number;
}

export class InMemoryRateLimiter {
  private readonly buckets = new Map<string, BucketState>();

  constructor(private readonly options: RateLimiterOptions) {}

  public check(key: string, nowMs: number = Date.now()): { allowed: boolean; remaining: number } {
    const bucket = this.buckets.get(key);

    if (!bucket || nowMs - bucket.windowStartMs >= this.options.windowMs) {
      this.buckets.set(key, {
        windowStartMs: nowMs,
        count: 1,
      });

      return {
        allowed: true,
        remaining: this.options.maxRequests - 1,
      };
    }

    bucket.count += 1;

    if (bucket.count > this.options.maxRequests) {
      return {
        allowed: false,
        remaining: 0,
      };
    }

    return {
      allowed: true,
      remaining: this.options.maxRequests - bucket.count,
    };
  }
}

export function createRateLimitMiddleware(
  limiter: InMemoryRateLimiter,
  bucketName: string
): RequestHandler {
  return (req: Request, res: Response, next?: () => void) => {
    const key = `${bucketName}:${extractClientKey(req)}`;
    const verdict = limiter.check(key);

    if (!verdict.allowed) {
      res.status(429).json({
        error: "Too many requests, please retry shortly",
      });
      return;
    }

    if (next) {
      next();
    }
  };
}

function extractClientKey(req: Request): string {
  const forwardedFor = normalizeHeader(req.headers["x-forwarded-for"]);
  const realIp = normalizeHeader(req.headers["x-real-ip"]);

  const firstForwarded = forwardedFor?.split(",")[0]?.trim();
  if (firstForwarded) {
    return firstForwarded;
  }

  if (realIp && realIp.trim().length > 0) {
    return realIp.trim();
  }

  return "local-client";
}

function normalizeHeader(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }

  return value;
}
