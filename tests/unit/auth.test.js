import { describe, it, mock, beforeEach } from "node:test";
import assert from "node:assert/strict";

const verifyToken = mock.fn();

mock.module("@clerk/backend", {
  exports: {
    verifyToken,
  },
});

const { requireAuth, optionalAuth } = await import("../../src/middleware/auth.js");

const createRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

describe("requireAuth", () => {
  beforeEach(() => {
    verifyToken.mock.resetCalls();
  });

  it("rejects requests without a Bearer token", async () => {
    const req = { headers: {} };
    const res = createRes();
    let nextCalled = false;

    await requireAuth(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.code, "UNAUTHORIZED");
  });

  it("attaches the Clerk subject as req.auth.userId", async () => {
    verifyToken.mock.mockImplementation(async () => ({ sub: "user_123" }));

    const req = { headers: { authorization: "Bearer valid-token" } };
    const res = createRes();
    let nextCalled = false;

    await requireAuth(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.deepEqual(req.auth, { userId: "user_123" });
    assert.equal(verifyToken.mock.callCount(), 1);
  });

  it("returns 401 when Clerk verification fails", async () => {
    verifyToken.mock.mockImplementation(async () => {
      throw new Error("bad token");
    });

    const req = { headers: { authorization: "Bearer nope" } };
    const res = createRes();

    await requireAuth(req, res, () => {});

    assert.equal(res.statusCode, 401);
    assert.equal(res.body.code, "UNAUTHORIZED");
  });
});

describe("optionalAuth", () => {
  beforeEach(() => {
    verifyToken.mock.resetCalls();
  });

  it("continues without auth when no token is present", async () => {
    const req = { headers: {} };
    const res = createRes();
    let nextCalled = false;

    await optionalAuth(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(req.auth, undefined);
  });

  it("attaches userId when a valid token is present", async () => {
    verifyToken.mock.mockImplementation(async () => ({ sub: "user_abc" }));

    const req = { headers: { authorization: "Bearer valid-token" } };
    let nextCalled = false;

    await optionalAuth(req, createRes(), () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.deepEqual(req.auth, { userId: "user_abc" });
  });

  it("ignores invalid tokens and still continues", async () => {
    verifyToken.mock.mockImplementation(async () => {
      throw new Error("expired");
    });

    const req = { headers: { authorization: "Bearer expired" } };
    let nextCalled = false;

    await optionalAuth(req, createRes(), () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(req.auth, undefined);
  });
});
