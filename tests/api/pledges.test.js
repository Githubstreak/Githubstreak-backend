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

describe("pledge routes", () => {
  before(async () => {
    await ensureTestEnv();
  });

  after(async () => {
    await stopTestEnv();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  it("lists pledge templates", async () => {
    const res = await request(app).get("/v1/pledges/templates");

    assert.equal(res.status, 200);
    assert.equal(res.body.length, 4);
    assert.equal(res.body[0].id, "7-day");
    assert.equal(res.body[0].xpBonus, 100);
  });

  it("creates, reads, completes, and records a pledge", async () => {
    await seedSnapshot(
      makeSnapshot({
        userId: "user_pledge",
        username: "pledger",
        streak: 7,
        contributions: 21,
      })
    );

    const created = await request(app).post("/v1/pledges").send({
      userId: "user_pledge",
      templateId: "7-day",
    });

    assert.equal(created.status, 201);
    assert.equal(created.body.templateId, "7-day");
    assert.equal(created.body.status, "active");

    const duplicate = await request(app).post("/v1/pledges").send({
      userId: "user_pledge",
      templateId: "30-day",
    });
    assert.equal(duplicate.status, 400);
    assert.equal(duplicate.body.code, "PLEDGE_ALREADY_ACTIVE");

    const mine = await request(app)
      .get("/v1/pledges/my")
      .query({ userId: "user_pledge" });
    assert.equal(mine.body.active.templateId, "7-day");
    assert.deepEqual(mine.body.completed, []);

    const completed = await request(app)
      .put(`/v1/pledges/${created.body._id}/complete`)
      .send({ userId: "user_pledge" });

    assert.equal(completed.status, 200);
    assert.equal(completed.body.xpAwarded, 100);
    assert.equal(completed.body.pledge.status, "completed");

    const completedIds = await request(app)
      .get("/v1/pledges/completed")
      .query({ userId: "user_pledge" });
    assert.deepEqual(completedIds.body, ["7-day"]);
  });

  it("rejects completing a pledge before the target streak", async () => {
    await seedSnapshot(
      makeSnapshot({
        userId: "user_short",
        username: "short",
        streak: 2,
        contributions: 4,
      })
    );

    const created = await request(app).post("/v1/pledges").send({
      userId: "user_short",
      templateId: "7-day",
    });

    const res = await request(app)
      .post(`/v1/pledges/${created.body._id}/complete`)
      .send({ userId: "user_short" });

    assert.equal(res.status, 400);
    assert.equal(res.body.code, "PLEDGE_INCOMPLETE");
  });

  it("abandons an active pledge", async () => {
    const created = await request(app).post("/v1/pledges").send({
      userId: "user_abandon",
      templateId: "30-day",
    });

    const res = await request(app)
      .delete(`/v1/pledges/${created.body._id}`)
      .send({ userId: "user_abandon" });

    assert.equal(res.status, 200);
    assert.equal(res.body.success, true);

    const active = await request(app)
      .get("/v1/pledges/active")
      .query({ userId: "user_abandon" });
    assert.equal(active.body, null);
  });

  it("rejects an unknown template", async () => {
    const res = await request(app).post("/v1/pledges").send({
      userId: "user_bad",
      templateId: "12-day",
    });

    assert.equal(res.status, 400);
    assert.equal(res.body.code, "INVALID_TEMPLATE");
  });
});
