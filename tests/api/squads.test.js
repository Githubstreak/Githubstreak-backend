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

describe("squad routes", () => {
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
        userId: "user_leader",
        username: "leader",
        streak: 11,
        contributions: 30,
      })
    );
    await seedSnapshot(
      makeSnapshot({
        userId: "user_member",
        username: "member",
        streak: 4,
        contributions: 12,
      })
    );
  });

  it("creates a squad with an invite code", async () => {
    const res = await request(app).post("/v1/squads").send({
      userId: "user_leader",
      name: "Night Owls",
      weeklyGoal: 5,
      isPrivate: false,
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.name, "Night Owls");
    assert.equal(res.body.code.length, 6);
    assert.equal(res.body.members.length, 1);
    assert.equal(res.body.leaderId, "user_leader");
    assert.equal(res.body.members[0].username, "leader");
  });

  it("rejects invalid squad names and weekly goals", async () => {
    const missingName = await request(app).post("/v1/squads").send({
      userId: "user_leader",
      weeklyGoal: 5,
    });
    assert.equal(missingName.status, 400);
    assert.equal(missingName.body.code, "INVALID_NAME");

    const badGoal = await request(app).post("/v1/squads").send({
      userId: "user_leader",
      name: "Goal Check",
      weeklyGoal: 6,
    });
    assert.equal(badGoal.status, 400);
    assert.equal(badGoal.body.code, "INVALID_GOAL");
  });

  it("lists public squads and hides private ones", async () => {
    await request(app).post("/v1/squads").send({
      userId: "user_leader",
      name: "Public Squad",
      weeklyGoal: 7,
      isPrivate: false,
    });
    await request(app).post("/v1/squads").send({
      userId: "user_member",
      name: "Private Squad",
      weeklyGoal: 5,
      isPrivate: true,
    });

    const res = await request(app).get("/v1/squads/public");

    assert.equal(res.status, 200);
    assert.equal(res.body.total, 1);
    assert.equal(res.body.squads[0].name, "Public Squad");
  });

  it("lets a second user join by invite code and then leave", async () => {
    const created = await request(app).post("/v1/squads").send({
      userId: "user_leader",
      name: "Joinable",
      weeklyGoal: 5,
    });

    const joined = await request(app).post("/v1/squads/join").send({
      userId: "user_member",
      code: created.body.code,
    });

    assert.equal(joined.status, 200);
    assert.equal(joined.body.members.length, 2);
    assert.equal(joined.body.totalStreak, 15);

    const duplicate = await request(app)
      .post(`/v1/squads/join/${created.body.code}`)
      .send({ userId: "user_member" });
    assert.equal(duplicate.status, 409);
    assert.equal(duplicate.body.code, "ALREADY_MEMBER");

    const left = await request(app)
      .delete(`/v1/squads/${created.body._id}/leave`)
      .send({ userId: "user_leader" });

    assert.equal(left.status, 200);
    assert.equal(left.body.success, true);
    assert.equal(left.body.deleted, false);
    assert.equal(left.body.newLeaderId, "user_member");
  });

  it("returns squad details including the XP multiplier", async () => {
    const created = await request(app).post("/v1/squads").send({
      userId: "user_leader",
      name: "Details",
      weeklyGoal: 5,
    });

    const res = await request(app)
      .get(`/v1/squads/${created.body._id}`)
      .query({ userId: "user_leader" });

    assert.equal(res.status, 200);
    assert.equal(res.body.name, "Details");
    assert.equal(res.body.xpMultiplier, 1.1);
  });

  it("returns the current user's squads", async () => {
    await request(app).post("/v1/squads").send({
      userId: "user_leader",
      name: "Mine",
      weeklyGoal: 7,
    });

    const res = await request(app)
      .get("/v1/squads/my")
      .query({ userId: "user_leader" });

    assert.equal(res.status, 200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].name, "Mine");
    assert.equal(res.body[0].isLeader, true);
  });
});
