process.env.NODE_ENV = "test";
process.env.DATABASE_URL = "postgresql://localhost:5432/schobase_test";
process.env.ACCESS_TOKEN_SECRET = "test-access-token-secret-at-least-32-chars";
process.env.LOG_REQUESTS = "false";

const test = require("node:test");
const assert = require("node:assert/strict");

const { createRateLimit } = require("../src/middlewares/rateLimit");
const requestContext = require("../src/middlewares/requestContext");
const securityHeaders = require("../src/middlewares/securityHeaders");
const errorHandler = require("../src/middlewares/errorHandler");
const { parsePagination } = require("../src/utils/pagination");

const silenceConsole = (method, callback) => {
  const original = console[method];
  console[method] = () => {};
  try {
    return callback();
  } finally {
    console[method] = original;
  }
};

const createMockResponse = () => {
  const headers = new Map();
  const listeners = new Map();

  const res = {
    headersSent: false,
    statusCode: 200,
    body: undefined,
    setHeader(name, value) {
      headers.set(name.toLowerCase(), value);
    },
    getHeader(name) {
      return headers.get(name.toLowerCase());
    },
    removeHeader(name) {
      headers.delete(name.toLowerCase());
    },
    on(event, listener) {
      listeners.set(event, listener);
    },
    status(code) {
      res.statusCode = code;
      return res;
    },
    json(body) {
      res.body = body;
      return res;
    },
    end() {
      return res;
    },
  };

  return { res, headers, listeners };
};

test("pagination normalizes invalid values and caps the page size", () => {
  assert.deepEqual(parsePagination("0", "1000"), { page: 1, limit: 100 });
  assert.deepEqual(parsePagination("2", "25"), { page: 2, limit: 25 });
  assert.deepEqual(parsePagination("not-a-number", "not-a-number"), {
    page: 1,
    limit: 10,
  });
});

test("rate limiter allows the configured maximum and then returns 429", () => {
  const limiter = createRateLimit({ windowMs: 60_000, max: 2 });
  let nextCalls = 0;

  for (let index = 0; index < 2; index += 1) {
    const { res } = createMockResponse();
    limiter({ ip: "203.0.113.10" }, res, () => {
      nextCalls += 1;
    });
    assert.equal(nextCalls, index + 1);
  }

  const { res } = createMockResponse();
  limiter({ ip: "203.0.113.10" }, res, () => {
    nextCalls += 1;
  });

  assert.equal(nextCalls, 2);
  assert.equal(res.statusCode, 429);
  assert.equal(res.body.status, "error");
  assert.equal(res.getHeader("X-RateLimit-Limit"), "2");
  assert.equal(res.getHeader("X-RateLimit-Remaining"), "0");
  assert.ok(Number(res.getHeader("Retry-After")) >= 1);
});

test("request context assigns a request id and echoes accepted ids", () => {
  const req = {
    headers: { "x-request-id": "client-request-123" },
    method: "GET",
    originalUrl: "/health?probe=1",
    ip: "127.0.0.1",
  };
  const { res } = createMockResponse();
  let called = false;

  requestContext(req, res, () => {
    called = true;
  });

  assert.equal(called, true);
  assert.equal(req.id, "client-request-123");
  assert.equal(res.getHeader("X-Request-ID"), "client-request-123");
});

test("request context replaces unsafe request ids", () => {
  const req = {
    headers: { "x-request-id": "bad id with spaces" },
    method: "GET",
    originalUrl: "/health",
    ip: "127.0.0.1",
  };
  const { res } = createMockResponse();

  requestContext(req, res, () => {});

  assert.match(req.id, /^[0-9a-f-]{36}$/);
  assert.equal(res.getHeader("X-Request-ID"), req.id);
});

test("security headers include no-store for auth responses", () => {
  const req = { secure: false, originalUrl: "/api/auth/login" };
  const { res } = createMockResponse();

  securityHeaders(req, res, () => {});

  assert.equal(res.getHeader("X-Content-Type-Options"), "nosniff");
  assert.equal(res.getHeader("X-Frame-Options"), "DENY");
  assert.equal(res.getHeader("Cache-Control"), "no-store");
  assert.equal(res.getHeader("Strict-Transport-Security"), undefined);
});

test("error handler maps Prisma unique violations to 409", () => {
  const error = Object.assign(new Error("Unique constraint failed"), {
    code: "P2002",
    meta: { target: ["email"] },
  });
  const req = { id: "request-1", method: "POST", originalUrl: "/api/students" };
  const { res } = createMockResponse();

  errorHandler(error, req, res, () => {});

  assert.equal(res.statusCode, 409);
  assert.equal(
    res.body.message,
    "Unique constraint failed on field(s): email"
  );
  assert.equal(res.body.requestId, "request-1");
});

test("error handler maps malformed JSON to 400", () => {
  const error = Object.assign(new SyntaxError("Unexpected token"), {
    type: "entity.parse.failed",
  });
  const req = { id: "request-2", method: "POST", originalUrl: "/api/students" };
  const { res } = createMockResponse();

  errorHandler(error, req, res, () => {});

  assert.equal(res.statusCode, 400);
  assert.equal(res.body.message, "Invalid JSON request body");
});

test("error handler hides internal details outside development", () => {
  const error = new Error("connection string leaked");
  error.stack = "Error: connection string leaked\n  at secret";
  const req = { id: "request-3", method: "GET", originalUrl: "/api/students" };
  const { res } = createMockResponse();

  silenceConsole("error", () => {
    errorHandler(error, req, res, () => {});
  });

  assert.equal(res.statusCode, 500);
  assert.equal(res.body.message, "Internal Server Error");
  assert.equal(res.body.requestId, "request-3");
  assert.equal(res.body.stack, undefined);
});
