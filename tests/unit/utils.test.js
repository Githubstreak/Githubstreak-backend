import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { fmtDateAsIso, getDateDiff } from "../../src/utils/index.js";
import { getStreakTier } from "../../src/utils/constants.js";
import { parseGitHubUrl } from "../../src/services/projects.service.js";
import { calculateXpMultiplier } from "../../src/services/squad.service.js";
import { getPledgeTemplates } from "../../src/services/pledge.service.js";

describe("date helpers", () => {
  it("returns the difference in days between two ISO dates", () => {
    assert.equal(getDateDiff("2026-01-01", "2026-01-02"), 1);
    assert.equal(getDateDiff("2026-01-01", "2026-01-04"), 3);
  });

  it("normalizes dates to UTC midnight ISO strings", () => {
    assert.equal(fmtDateAsIso("2026-04-15T18:22:11.000Z"), "2026-04-15T00:00:00.000Z");
  });
});

describe("getStreakTier", () => {
  it("maps streak counts onto the documented tiers", () => {
    assert.equal(getStreakTier(0).name, "Starter");
    assert.equal(getStreakTier(7).name, "Rising");
    assert.equal(getStreakTier(30).name, "Warrior");
    assert.equal(getStreakTier(100).name, "Master");
    assert.equal(getStreakTier(365).name, "Legendary");
  });
});

describe("parseGitHubUrl", () => {
  it("parses common GitHub repository URL shapes", () => {
    assert.deepEqual(parseGitHubUrl("https://github.com/Githubstreak/Githubstreak-backend"), {
      owner: "Githubstreak",
      repo: "Githubstreak-backend",
    });
    assert.deepEqual(parseGitHubUrl("https://www.github.com/octocat/Hello-World.git"), {
      owner: "octocat",
      repo: "Hello-World",
    });
    assert.deepEqual(parseGitHubUrl("github.com/octocat/Hello-World"), {
      owner: "octocat",
      repo: "Hello-World",
    });
  });

  it("returns null for invalid URLs", () => {
    assert.equal(parseGitHubUrl("https://gitlab.com/octocat/Hello-World"), null);
    assert.equal(parseGitHubUrl("not-a-url"), null);
  });
});

describe("squad and pledge helpers", () => {
  it("caps squad XP multiplier at 2.0", () => {
    assert.equal(calculateXpMultiplier(1), 1.1);
    assert.equal(calculateXpMultiplier(10), 2.0);
    assert.equal(calculateXpMultiplier(20), 2.0);
  });

  it("exposes the four pledge templates", () => {
    const templates = getPledgeTemplates();
    assert.deepEqual(
      templates.map((template) => template.id),
      ["7-day", "30-day", "100-day", "365-day"]
    );
    assert.equal(templates[0].days, 7);
  });
});
