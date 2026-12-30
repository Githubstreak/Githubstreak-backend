import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import apicache from "apicache";
import database from "../src/lib/database.js";
import Project from "../src/models/project.model.js";

let mongoServer;
let started;

const COLLECTIONS = [
  "snapshots",
  "freezes",
  "syncs",
  "squads",
  "pledges",
  "projects",
];

export const daysAgo = (days, from = new Date()) => {
  const date = new Date(
    Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate())
  );
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
};

export const makeSnapshot = ({
  userId,
  username,
  streak = 0,
  longestStreak = streak,
  contributions = 0,
  lastContributionDate = daysAgo(0),
  contributionDays,
  updatedAt = new Date(),
} = {}) => {
  const days =
    contributionDays ??
    (streak > 0
      ? Array.from({ length: streak }, (_, index) => ({
          date: daysAgo(index),
          count: 1,
        }))
      : []);

  return {
    _id: userId,
    username,
    avatar: `https://avatars.githubusercontent.com/u/1?s=400`,
    currentStreak: {
      count: streak,
      startDate: streak ? new Date(daysAgo(streak - 1)).toISOString() : null,
    },
    longestStreak: {
      count: longestStreak,
      startDate: longestStreak
        ? new Date(daysAgo(longestStreak - 1)).toISOString()
        : null,
      endDate: longestStreak ? new Date(daysAgo(0)).toISOString() : null,
    },
    contributions,
    lastContributionDate: lastContributionDate
      ? new Date(lastContributionDate).toISOString()
      : null,
    contributionDays: days,
    weeklyStats: { Sun: 0, Mon: 0, Tue: 0, Wed: 0, Thu: 0, Fri: 0, Sat: 0 },
    monthlyStats: [],
    updatedAt,
    createdAt: updatedAt,
  };
};

export const ensureTestEnv = async () => {
  if (started) return started;

  started = (async () => {
    mongoServer = await MongoMemoryServer.create();
    process.env.DB_URI = mongoServer.getUri();

    if (mongoose.connection.readyState === 0) {
      await database.connect();
    } else if (!database.conn) {
      database.conn = mongoose.connection;
    }

    return { mongoServer, database };
  })();

  return started;
};

export const clearDatabase = async () => {
  apicache.clear();

  if (mongoose.connection.readyState !== 1) return;

  await Promise.all(
    COLLECTIONS.map((name) =>
      mongoose.connection.collection(name).deleteMany({})
    )
  );
};

export const seedSnapshot = async (snapshot) => {
  await mongoose.connection.collection("snapshots").insertOne(snapshot);
  return snapshot;
};

export const seedProject = async (overrides = {}) => {
  const project = await Project.create({
    name: "demo-repo",
    owner: "octocat",
    ownerAvatar: "https://github.com/octocat.png",
    description: "Demo project",
    repoUrl: "https://github.com/octocat/demo-repo",
    homepage: "",
    projectLanguage: "JavaScript",
    stars: 10,
    forks: 2,
    watchers: 10,
    techStack: ["JavaScript"],
    topics: ["demo"],
    lookingForContributors: true,
    submittedBy: "user_owner",
    ...overrides,
  });

  return project.toObject();
};

export const stopTestEnv = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (mongoServer) {
    await mongoServer.stop();
    mongoServer = undefined;
  }
  started = undefined;
};
