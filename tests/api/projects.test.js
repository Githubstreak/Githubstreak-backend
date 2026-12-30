import { describe, it, before, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import {
  ensureTestEnv,
  clearDatabase,
  seedProject,
  stopTestEnv,
} from "../helpers.js";

const { default: app } = await import("../../src/app.js");

describe("project routes", () => {
  before(async () => {
    await ensureTestEnv();
  });

  after(async () => {
    await stopTestEnv();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  it("lists projects with pagination metadata", async () => {
    await seedProject({ name: "alpha", stars: 50, repoUrl: "https://github.com/octocat/alpha" });
    await seedProject({
      name: "beta",
      stars: 5,
      projectLanguage: "Python",
      lookingForContributors: false,
      repoUrl: "https://github.com/octocat/beta",
    });

    const res = await request(app).get("/v1/projects");

    assert.equal(res.status, 200);
    assert.equal(res.body.total, 2);
    assert.equal(res.body.projects[0].name, "alpha");
  });

  it("filters projects by language and contributor flag", async () => {
    await seedProject({
      name: "js-help",
      projectLanguage: "JavaScript",
      lookingForContributors: true,
      repoUrl: "https://github.com/octocat/js-help",
    });
    await seedProject({
      name: "py-quiet",
      projectLanguage: "Python",
      lookingForContributors: false,
      repoUrl: "https://github.com/octocat/py-quiet",
    });

    const res = await request(app).get("/v1/projects").query({
      language: "javascript",
      lookingForContributors: "true",
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.total, 1);
    assert.equal(res.body.projects[0].name, "js-help");
  });

  it("returns a project by id and 404 for a missing id", async () => {
    const project = await seedProject();

    const found = await request(app).get(`/v1/projects/${project._id}`);
    assert.equal(found.status, 200);
    assert.equal(found.body.name, "demo-repo");

    const missing = await request(app).get("/v1/projects/64b0f2c2f1a2b3c4d5e6f7a8");
    assert.equal(missing.status, 404);
    assert.equal(missing.body.code, "PROJECT_NOT_FOUND");
  });

  it("returns 400 for an invalid project id", async () => {
    const res = await request(app).get("/v1/projects/not-an-id");
    assert.equal(res.status, 400);
    assert.equal(res.body.code, "INVALID_ID");
  });

  it("lets the owner update and delete a project", async () => {
    const project = await seedProject({ submittedBy: "user_owner" });

    const updated = await request(app)
      .put(`/v1/projects/${project._id}`)
      .send({
        userId: "user_owner",
        description: "Updated description",
        lookingForContributors: false,
      });

    assert.equal(updated.status, 200);
    assert.equal(updated.body.description, "Updated description");
    assert.equal(updated.body.lookingForContributors, false);

    const forbidden = await request(app)
      .delete(`/v1/projects/${project._id}`)
      .send({ userId: "someone_else" });
    assert.equal(forbidden.status, 403);

    const removed = await request(app)
      .delete(`/v1/projects/${project._id}`)
      .send({ userId: "user_owner" });
    assert.equal(removed.status, 200);
    assert.equal(removed.body.success, true);
  });

  it("lists projects submitted by a user", async () => {
    await seedProject({ submittedBy: "user_owner", repoUrl: "https://github.com/octocat/one" });
    await seedProject({
      submittedBy: "other",
      name: "other-repo",
      repoUrl: "https://github.com/octocat/two",
    });

    const res = await request(app).get("/v1/projects/my").query({ userId: "user_owner" });

    assert.equal(res.status, 200);
    assert.equal(res.body.length, 1);
    assert.equal(res.body[0].submittedBy, "user_owner");
  });
});
