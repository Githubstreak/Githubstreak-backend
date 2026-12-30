import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  ensureTestEnv,
  clearDatabase,
  seedSnapshot,
  makeSnapshot,
  stopTestEnv,
} from "../helpers.js";

const { default: app } = await import("../../src/app.js");

describe("badge and embed routes", () => {
  before(async () => {
    await ensureTestEnv();
  });

  after(async () => {
    await stopTestEnv();
  });

  beforeEach(async () => {
    await clearDatabase();
    await seedSnapshot(
      makeSnapshot({
        userId: "user_badge",
        username: "octocat",
        streak: 21,
        contributions: 150,
      })
    );
  });

  it("renders an SVG streak badge", async () => {
    const res = await request(app).get("/v1/badges/octocat");

    assert.equal(res.status, 200);
    assert.match(res.headers["content-type"], /image\/svg\+xml/);
    const svg = res.text || res.body.toString();
    assert.match(svg, /21/);
    assert.match(svg, /days streak/);
  });

  it("renders the legacy /badge/:username route", async () => {
    const res = await request(app).get("/badge/octocat").query({ theme: "light" });

    assert.equal(res.status, 200);
    assert.match(res.headers["content-type"], /image\/svg\+xml/);
    const svg = res.text || res.body.toString();
    assert.match(svg, /21/);
    assert.match(svg, /streak/);
  });

  it("returns a zero-day badge when the user has no snapshot", async () => {
    const res = await request(app).get("/v1/badges/unknown-user");

    assert.equal(res.status, 200);
    const svg = res.text || res.body.toString();
    assert.match(svg, /0/);
    assert.match(svg, /days streak/);
  });

  it("renders an embeddable profile card", async () => {
    const res = await request(app)
      .get("/v1/embed/octocat")
      .query({ theme: "ocean" });

    assert.equal(res.status, 200);
    assert.match(res.headers["content-type"], /image\/svg\+xml/);
    const svg = res.text || res.body.toString();
    assert.match(svg, /octocat/);
    assert.match(svg, /21/);
    assert.match(svg, /GitHubStreak/);
  });

  it("supports the /card embed alias", async () => {
    const res = await request(app).get("/v1/embed/octocat/card");

    assert.equal(res.status, 200);
    const svg = res.text || res.body.toString();
    assert.match(svg, /day streak/);
  });
});
