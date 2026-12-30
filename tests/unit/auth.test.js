import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { requireAuth, optionalAuth } from "../../src/middleware/auth.js";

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

  it("rejects a malformed Authorization header", async () => {
    const req = { headers: { authorization: "Token abc" } };
    const res = createRes();
    let nextCalled = false;

    await requireAuth(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.code, "UNAUTHORIZED");
  });

  it("returns 401 when Clerk verification fails", async () => {
    const req = { headers: { authorization: "Bearer not-a-valid-clerk-jwt" } };
    const res = createRes();
    let nextCalled = false;

    await requireAuth(req, res, () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 401);
    assert.equal(res.body.code, "UNAUTHORIZED");
  });
});

describe("optionalAuth", () => {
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

  it("ignores invalid tokens and still continues", async () => {
    const req = { headers: { authorization: "Bearer expired-or-invalid" } };
    let nextCalled = false;

    await optionalAuth(req, createRes(), () => {
      nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(req.auth, undefined);
  });
});
