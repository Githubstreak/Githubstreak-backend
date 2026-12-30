import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import mongoose from "mongoose";
import {
  ensureTestEnv,
  clearDatabase,
  seedSnapshot,
  makeSnapshot,
  stopTestEnv,
} from "../helpers.js";

const { default: app } = await import("../../src/app.js");

describe("user routes", () => {
  before(async () => {
    await ensureTestEnv();
  });

  after(async () => {
    await stopTestEnv();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  it("returns 400 when GET /v1/users/stat has no user id", async () => {
    const res = await request(app).get("/v1/users/stat");
    assert.equal(res.status, 400);
    assert.equal(res.body.error, "MISSING_USER_ID");
  });

  it("returns a cached snapshot for GET /v1/users/stat?id=", async () => {
    await seedSnapshot(
      makeSnapshot({
        userId: "user_stats",
        username: "octocat",
        streak: 12,
        contributions: 340,
      })
    );

    const res = await request(app).get("/v1/users/stat").query({ id: "user_stats" });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.username, "octocat");
    assert.equal(res.body.data.currentStreak.count, 12);
    assert.equal(res.body.data.contributions, 340);
  });

  it("returns public stats by GitHub username", async () => {
    await seedSnapshot(
      makeSnapshot({
        userId: "user_public",
        username: "hubot",
        streak: 4,
        longestStreak: 9,
        contributions: 80,
      })
    );

    const res = await request(app).get("/v1/users/public/hubot");

    assert.equal(res.status, 200);
    assert.equal(res.body.data.username, "hubot");
    assert.equal(res.body.data.currentStreak, 4);
    assert.equal(res.body.data.longestStreak, 9);
    assert.equal(res.body.data.isPublic, true);
  });

  it("returns 404 for an unknown public username", async () => {
    const res = await request(app).get("/v1/users/public/missing-user");
    assert.equal(res.status, 404);
    assert.equal(res.body.error, "USER_NOT_FOUND");
  });

  it("returns a public profile with tier and rank", async () => {
    await seedSnapshot(
      makeSnapshot({
        userId: "user_a",
        username: "alpha",
        streak: 40,
        contributions: 900,
      })
    );
    await seedSnapshot(
      makeSnapshot({
        userId: "user_b",
        username: "beta",
        streak: 10,
        contributions: 100,
      })
    );

    const res = await request(app).get("/v1/users/alpha/profile");

    assert.equal(res.status, 200);
    assert.equal(res.body.username, "alpha");
    assert.equal(res.body.tier, "Warrior");
    assert.equal(res.body.rank, 1);
    assert.equal(res.body.contributions, 900);
  });

  it("uses a freeze when the user has earned one", async () => {
    await seedSnapshot(
      makeSnapshot({
        userId: "user_freeze",
        username: "freeze-user",
        streak: 8,
        longestStreak: 8,
        contributions: 20,
      })
    );

    const res = await request(app)
      .post("/v1/users/use-freeze")
      .send({ userId: "user_freeze" });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.equal(res.body.data.usedFreezes, 1);
    assert.equal(res.body.data.availableFreezes, 0);
    assert.equal(res.body.data.streakRestored, true);
  });

  it("rejects freeze use when none are available", async () => {
    await seedSnapshot(
      makeSnapshot({
        userId: "user_nofreeze",
        username: "nofreeze",
        streak: 3,
        longestStreak: 3,
        contributions: 5,
      })
    );

    const res = await request(app)
      .post("/v1/users/use-freeze")
      .send({ userId: "user_nofreeze" });

    assert.equal(res.status, 400);
    assert.equal(res.body.error, "NO_FREEZES_AVAILABLE");
  });

  it("returns 404 when using a freeze before stats exist", async () => {
    const res = await request(app)
      .post("/v1/users/use-freeze")
      .send({ userId: "missing" });

    assert.equal(res.status, 404);
    assert.equal(res.body.error, "USER_NOT_FOUND");
  });

  it("rate-limits manual sync to once every 5 minutes", async () => {
    await mongoose.connection.collection("syncs").insertOne({
      _id: "user_sync",
      lastSyncedAt: new Date(),
    });

    const res = await request(app)
      .post("/v1/users/sync")
      .send({ userId: "user_sync" });

    assert.equal(res.status, 429);
    assert.equal(res.body.error, "RATE_LIMITED");
  });
});
