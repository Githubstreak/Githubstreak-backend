import { getDateDiff } from "./index.js";

/**
 * Build contribution totals, streaks, and calendar aggregates from GitHub
 * contribution calendar days. Behavior matches the original inline logic in
 * fetchUserStats so production snapshots stay consistent.
 *
 * @param {Array<{ contributionCount: number, date: string }>} allContributionDays
 * @returns {{
 *   currentStreak: { count: number, startDate: string|null },
 *   longestStreak: { count: number, startDate: string|null, endDate: string|null },
 *   contributions: number,
 *   lastContributionDate: string|null,
 *   contributionDays: Array<{ date: string, count: number }>,
 *   weeklyStats: Record<string, number>,
 *   monthlyStats: Array<{ month: string, count: number }>
 * }}
 */
export const buildContributionStats = (allContributionDays = []) => {
  let currentStreakCount = 0;
  let longestStreakCount = 0;
  let currentStreakStart = null;
  let currentStreakEnd = null;

  let totalContributions = 0;
  let lastContributionDate = null;
  let contributionDays = [];

  for (let i = 0; i < allContributionDays.length; i++) {
    const { contributionCount, date } = allContributionDays[i];

    if (contributionCount > 0) {
      totalContributions += contributionCount;
      contributionDays.push({ date, count: contributionCount });

      if (!lastContributionDate || date > lastContributionDate) {
        lastContributionDate = date;
      }
    }
  }

  // Sort by date descending and dedupe by date
  contributionDays = contributionDays
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter(
      (item, index, self) =>
        index === self.findIndex((t) => t.date === item.date)
    );

  // Extract dates for streak calculation
  const sortedForStreak = contributionDays
    .map((d) => d.date)
    .sort((a, b) => a.localeCompare(b));

  let longestStart = null;
  let longestEnd = null;

  for (let i = 0; i < sortedForStreak.length; i++) {
    const date = sortedForStreak[i];

    if (i === 0) {
      currentStreakStart = date;
      currentStreakEnd = date;
      currentStreakCount = 1;
    } else {
      const prevDate = sortedForStreak[i - 1];
      const diffFromPrev = getDateDiff(prevDate, date);

      if (diffFromPrev === 1) {
        currentStreakCount += 1;
        currentStreakEnd = date;
      } else {
        currentStreakStart = date;
        currentStreakEnd = date;
        currentStreakCount = 1;
      }
    }

    if (currentStreakCount > longestStreakCount) {
      longestStreakCount = currentStreakCount;
      longestStart = currentStreakStart;
      longestEnd = currentStreakEnd;
    }
  }

  const weeklyStats = {
    Sun: 0,
    Mon: 0,
    Tue: 0,
    Wed: 0,
    Thu: 0,
    Fri: 0,
    Sat: 0,
  };
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  for (const day of contributionDays) {
    const dayOfWeek = new Date(day.date).getUTCDay();
    weeklyStats[dayNames[dayOfWeek]] += day.count;
  }

  const monthlyStatsMap = {};
  for (const day of contributionDays) {
    const monthKey = day.date.substring(0, 7); // YYYY-MM
    monthlyStatsMap[monthKey] = (monthlyStatsMap[monthKey] || 0) + day.count;
  }

  const monthlyStats = Object.entries(monthlyStatsMap)
    .map(([month, count]) => ({ month, count }))
    .sort((a, b) => b.month.localeCompare(a.month))
    .slice(0, 12);

  return {
    currentStreak: {
      count: currentStreakCount,
      startDate: currentStreakStart
        ? new Date(currentStreakStart).toISOString()
        : null,
    },
    longestStreak: {
      count: longestStreakCount,
      startDate: longestStart ? new Date(longestStart).toISOString() : null,
      endDate: longestEnd ? new Date(longestEnd).toISOString() : null,
    },
    contributions: totalContributions,
    lastContributionDate: lastContributionDate
      ? new Date(lastContributionDate).toISOString()
      : null,
    contributionDays,
    weeklyStats,
    monthlyStats,
  };
};

/**
 * Calculate earned streak freezes from longest streak milestones.
 * 7 days -> 1, 30 days -> 3, 100 days -> 6.
 */
export const calculateEarnedFreezes = (longestStreak) => {
  if (longestStreak >= 100) return 6; // 1 + 2 + 3
  if (longestStreak >= 30) return 3; // 1 + 2
  if (longestStreak >= 7) return 1;
  return 0;
};
