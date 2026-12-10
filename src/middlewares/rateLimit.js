// Per-process fixed-window limiter. Multi-instance deployments should use a
// shared store (for example Redis) or enforce limits at the gateway/proxy.
const createRateLimit = ({
  windowMs,
  max,
  keyGenerator,
  message,
  maxEntries = 10000,
}) => {
  const hits = new Map();
  let lastCleanup = Date.now();

  const setHeaders = (res, entry) => {
    const remaining = Math.max(0, max - entry.count);
    res.setHeader("X-RateLimit-Limit", String(max));
    res.setHeader("X-RateLimit-Remaining", String(remaining));
    res.setHeader(
      "X-RateLimit-Reset",
      String(Math.ceil(entry.resetAt / 1000))
    );
  };

  const cleanup = (now) => {
    // Prevent unbounded growth in long-running processes.
    if (now - lastCleanup < windowMs) return;
    for (const [key, entry] of hits) {
      if (entry.resetAt <= now) hits.delete(key);
    }
    lastCleanup = now;
  };

  return (req, res, next) => {
    const now = Date.now();
    cleanup(now);

    const key =
      (typeof keyGenerator === "function" ? keyGenerator(req) : req.ip) ||
      "anonymous";

    let entry = hits.get(key);
    if (!entry || entry.resetAt <= now) {
      if (!entry && hits.size >= maxEntries) {
        // Drop the oldest bucket so a flood of unique keys cannot grow memory forever.
        const oldestKey = hits.keys().next().value;
        if (oldestKey !== undefined) hits.delete(oldestKey);
      }
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(key, entry);
    }

    entry.count += 1;
    setHeaders(res, entry);

    if (entry.count > max) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((entry.resetAt - now) / 1000)
      );
      res.setHeader("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({
        status: "error",
        message: message || "Too many requests, please try again later.",
        requestId: req.id,
      });
    }

    return next();
  };
};

module.exports = { createRateLimit };
