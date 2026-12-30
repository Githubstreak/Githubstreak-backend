import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildContributionStats,
  calculateEarnedFreezes,
} from "../../src/utils/streak.js";
import { daysAgo } from "../helpers.js";

const day = (date, contributionCount) => ({ date, contributionCount });

describe("buildContributionStats", () => {
  it("returns zeros when there are no contributions", () => {
    const stats = buildContributionStats([
      day(daysAgo(2), 0),
      day(daysAgo(1), 0),
      day(daysAgo(0), 0),
    ]);

    assert.equal(stats.contributions, 0);
    assert.equal(stats.currentStreak.count, 0);
    assert.equal(stats.longestStreak.count, 0);
    assert.equal(stats.lastContributionDate, null);
    assert.deepEqual(stats.contributionDays, []);
  });

  it("counts a consecutive run as both current and longest streak", () => {
    const stats = buildContributionStats([
      day(daysAgo(2), 3),
      day(daysAgo(1), 1),
      day(daysAgo(0), 4),
    ]);

    assert.equal(stats.contributions, 8);
    assert.equal(stats.currentStreak.count, 3);
    assert.equal(stats.longestStreak.count, 3);
    assert.equal(stats.contributionDays.length, 3);
    assert.equal(stats.contributionDays[0].date, daysAgo(0));
  });

  it("uses the most recent consecutive run as the current streak", () => {
    const stats = buildContributionStats([
      day("2026-01-01", 1),
      day("2026-01-02", 1),
      day("2026-01-03", 1),
      day("2026-01-04", 1),
      day("2026-01-10", 2),
      day("2026-01-11", 2),
    ]);

    assert.equal(stats.longestStreak.count, 4);
    assert.equal(stats.currentStreak.count, 2);
    assert.equal(stats.contributions, 8);
    assert.equal(
      stats.lastContributionDate,
      new Date("2026-01-11").toISOString()
    );
  });

  it("ignores zero-count days when measuring gaps", () => {
    const stats = buildContributionStats([
      day("2026-02-01", 1),
      day("2026-02-02", 0),
      day("2026-02-03", 1),
    ]);

    assert.equal(stats.currentStreak.count, 1);
    assert.equal(stats.longestStreak.count, 1);
    assert.equal(stats.contributions, 2);
  });

  it("dedupes repeated dates and keeps the first occurrence after sorting", () => {
    const stats = buildContributionStats([
      day("2026-03-01", 2),
      day("2026-03-01", 9),
      day("2026-03-02", 1),
    ]);

    assert.equal(stats.contributionDays.length, 2);
    assert.equal(stats.contributions, 12);
  });

  it("aggregates weekly and monthly contribution totals", () => {
    // 2026-01-04 is a Sunday, 2026-01-05 is a Monday
    const stats = buildContributionStats([
      day("2026-01-04", 5),
      day("2026-01-05", 7),
      day("2025-12-31", 3),
    ]);

    assert.equal(stats.weeklyStats.Sun, 5);
    assert.equal(stats.weeklyStats.Mon, 7);
    assert.equal(stats.weeklyStats.Wed, 3);
    assert.deepEqual(stats.monthlyStats, [
      { month: "2026-01", count: 12 },
      { month: "2025-12", count: 3 },
    ]);
  });
});

describe("calculateEarnedFreezes", () => {
  it("awards freezes at the 7, 30, and 100 day milestones", () => {
    assert.equal(calculateEarnedFreezes(0), 0);
    assert.equal(calculateEarnedFreezes(6), 0);
    assert.equal(calculateEarnedFreezes(7), 1);
    assert.equal(calculateEarnedFreezes(29), 1);
    assert.equal(calculateEarnedFreezes(30), 3);
    assert.equal(calculateEarnedFreezes(99), 3);
    assert.equal(calculateEarnedFreezes(100), 6);
  });
});
