import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { ensureTestEnv, stopTestEnv } from "../helpers.js";

const { default: app } = await import("../../src/app.js");

describe("health", () => {
  before(async () => {
    await ensureTestEnv();
  });

  after(async () => {
    await stopTestEnv();
  });

  it("returns a running message at GET /", async () => {
    const res = await request(app).get("/");
    assert.equal(res.status, 200);
    assert.equal(res.text, "Githubstreak API is running.");
  });
});
