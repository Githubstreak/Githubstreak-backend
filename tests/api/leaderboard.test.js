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

describe("leaderboard", () => {
  before(async () => {
    await ensureTestEnv();
  });

  after(async () => {
    await stopTestEnv();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  it("returns an empty leaderboard when no snapshots exist", async () => {
    const res = await request(app).get("/v1/leaderboard");

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);
    assert.deepEqual(res.body.data, []);
    assert.equal(res.body.meta.total, 0);
  });

  it("ranks users by current streak, then contributions, then username", async () => {
    await seedSnapshot(
      makeSnapshot({
        userId: "u1",
        username: "charlie",
        streak: 10,
        contributions: 50,
      })
    );
    await seedSnapshot(
      makeSnapshot({
        userId: "u2",
        username: "alice",
        streak: 20,
        contributions: 10,
      })
    );
    await seedSnapshot(
      makeSnapshot({
        userId: "u3",
        username: "bob",
        streak: 10,
        contributions: 80,
      })
    );
    await seedSnapshot(
      makeSnapshot({
        userId: "u4",
        username: "dana",
        streak: 10,
        contributions: 80,
      })
    );

    const res = await request(app).get("/v1/leaderboard");

    assert.equal(res.status, 200);
    assert.deepEqual(
      res.body.data.map((entry) => entry.username),
      ["alice", "bob", "dana", "charlie"]
    );
    assert.equal(res.body.data[0].rank, 1);
    assert.equal(res.body.data[0].highlight, "top");
    assert.equal(res.body.data[0].tier, "Warrior");
    assert.equal(res.body.meta.total, 4);
    assert.deepEqual(res.body.meta.topUsers, ["alice", "bob", "dana"]);
  });

  it("skips snapshots that are missing required leaderboard fields", async () => {
    await seedSnapshot(
      makeSnapshot({
        userId: "valid",
        username: "valid-user",
        streak: 5,
        contributions: 12,
      })
    );
    await seedSnapshot({
      _id: "invalid",
      username: "incomplete",
      updatedAt: new Date(),
    });

    const res = await request(app).get("/v1/leaderboard");

    assert.equal(res.body.data.length, 1);
    assert.equal(res.body.data[0].username, "valid-user");
  });

  it("includes a requested user from snapshots when userId is provided", async () => {
    await seedSnapshot(
      makeSnapshot({
        userId: "leader",
        username: "leader",
        streak: 15,
        contributions: 40,
      })
    );
    await seedSnapshot(
      makeSnapshot({
        userId: "viewer",
        username: "viewer",
        streak: 2,
        contributions: 6,
      })
    );

    const res = await request(app).get("/v1/leaderboard").query({ userId: "viewer" });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 2);
    assert.equal(res.body.data[1].username, "viewer");
  });
});
