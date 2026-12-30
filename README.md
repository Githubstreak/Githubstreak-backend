# GitHubStreak Backend

Express and MongoDB API for [GitHubStreak](https://www.ggithubstreak.com), a live app that tracks developers' GitHub coding streaks. The frontend lives at [Githubstreak/Githubstreak-frontend](https://github.com/Githubstreak/Githubstreak-frontend).

The API stores contribution snapshots, serves leaderboards and public profiles, and powers badges, embeddable cards, squads, pledges, streak freezes, and a community projects list.

## Features

- GitHub contribution stats and streak snapshots (last 365 days, UTC)
- Public leaderboard ranked by current streak, then contributions
- Public profiles, SVG streak badges, and embeddable profile cards
- Squads with invite codes, pledges, and streak freeze tokens
- Community project submissions backed by GitHub repository metadata
- Clerk session tokens for identifying the signed-in user

## Tech stack

- Node.js, Express, MongoDB, Mongoose
- Clerk for authentication
- Octokit for GitHub API access
- SendGrid for optional milestone emails

## Getting started

### Prerequisites

- Node.js 18.17 or newer
- npm
- A MongoDB database (local or Atlas)
- A Clerk secret key if you want authenticated GitHub sync

### Install

```bash
git clone https://github.com/Githubstreak/Githubstreak-backend.git
cd Githubstreak-backend
npm install
cp .env.example .env
```

Fill in `.env` with your own values. Never commit real secrets.

### Run locally

```bash
npm run dev
```

The API listens on `http://localhost:3001` by default. `GET /` returns a health message.

### Run tests

Tests use Node's built-in test runner, Supertest, and an in-memory MongoDB. They do not need real Clerk, GitHub, SendGrid, or Atlas credentials.

```bash
npm test
```

GitHub Actions runs the same suite on every push and pull request.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No | HTTP port. Defaults to `3001`. |
| `DB_URI` | Yes | MongoDB connection string. |
| `CLERK_SECRET_KEY` | Yes for live auth/sync | Verifies Clerk JWTs and loads GitHub OAuth tokens. |
| `GITHUB_TOKEN` | No | Raises GitHub rate limits for project metadata. |
| `FRONTEND_URL` | No | Fallback CORS origin. Defaults to `https://www.ggithubstreak.com`. |
| `SENDGRID_API_KEY` | No | Sends streak milestone emails. |
| `SENDGRID_FROM_EMAIL` | No | Verified SendGrid sender address. |

See `.env.example` for a template with placeholder values.

## Authentication

Protected flows accept a Clerk session token:

```http
Authorization: Bearer <clerk_session_token>
```

`optionalAuth` attaches `req.auth.userId` when the token is valid. Several routes still fall back to `userId` in the query string or body, or `id` for `GET /v1/users/stat`. That fallback is existing production behavior.

CORS allows `https://www.ggithubstreak.com` and `http://localhost:3000`.

## Main endpoints

Base URL in production: `https://api.ggithubstreak.com`

### Health

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/` | Health check |

### Users and leaderboard

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/v1/users/stat?id={clerkUserId}` | Contribution stats and streaks. Uses a snapshot up to 60 minutes old unless `refresh=true`. |
| `POST` | `/v1/users/sync` | Force a GitHub refresh. Limited to once per user every 5 minutes. |
| `POST` | `/v1/users/use-freeze` | Spend a streak freeze earned from longest-streak milestones. |
| `GET` | `/v1/users/public/:username` | Public stats for streak comparisons. |
| `GET` | `/v1/users/:username/profile` | Public profile with tier and contribution rank. |
| `GET` | `/v1/leaderboard` | Rank users from stored snapshots. Optional `userId` includes that user. |

`GET /v1/users/stat` response shape:

```json
{
  "success": true,
  "data": {
    "username": "octocat",
    "avatar": "https://github.com/octocat.png?s=400",
    "currentStreak": { "count": 15, "startDate": "2025-12-20T00:00:00.000Z" },
    "longestStreak": {
      "count": 45,
      "startDate": "2025-10-01T00:00:00.000Z",
      "endDate": "2025-11-14T00:00:00.000Z"
    },
    "contributions": 1234,
    "lastContributionDate": "2026-01-04T00:00:00.000Z",
    "contributionDays": [{ "date": "2026-01-04", "count": 5 }],
    "weeklyStats": { "Sun": 45, "Mon": 120, "Tue": 135, "Wed": 140, "Thu": 125, "Fri": 110, "Sat": 60 },
    "monthlyStats": [{ "month": "2026-01", "count": 32 }]
  }
}
```

### Squads

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/v1/squads` | Create a squad. Body: `{ name, weeklyGoal: 5\|7, isPrivate }`. |
| `GET` | `/v1/squads/public` | Paginated public squads. |
| `GET` | `/v1/squads/my?userId=` | Squads for a user. |
| `POST` | `/v1/squads/join` | Join with `{ code }` in the body. |
| `POST` | `/v1/squads/join/:code` | Join with the invite code in the URL. |
| `DELETE` | `/v1/squads/:id/leave` | Leave a squad. Empty squads are deleted; a leaving leader is replaced. |
| `GET` | `/v1/squads/:id?userId=` | Squad details, including XP multiplier `min(1 + members * 0.1, 2.0)`. |

Squads allow at most 10 members. Names are limited to 30 characters.

### Pledges

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/v1/pledges/templates` | Available pledge templates. |
| `POST` | `/v1/pledges` | Start a pledge with `{ templateId }`. |
| `GET` | `/v1/pledges/my?userId=` | Active pledge plus completed template IDs. |
| `GET` | `/v1/pledges/active?userId=` | Active pledge or `null`. |
| `GET` | `/v1/pledges/completed?userId=` | Completed template IDs. |
| `PUT`/`POST` | `/v1/pledges/:id/complete` | Complete a pledge when current streak meets the target. |
| `DELETE` | `/v1/pledges/:id` | Abandon an active pledge. |

Templates: `7-day`, `30-day`, `100-day`, `365-day`.

### Badges and embeds

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/badge/:username` | SVG streak badge used by the frontend. Query: `style`, `theme`. |
| `GET` | `/v1/badges/:username` | Same badge under the v1 prefix. |
| `GET` | `/v1/embed/:username` | SVG profile card. Themes: `dark`, `midnight`, `fire`, `ocean`, `forest`. |
| `GET` | `/v1/embed/:username/card` | Alias for the profile card. |

Unknown users still receive a zero-day badge or card rather than a 404.

### Projects

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/v1/projects` | List community projects. Query: `page`, `limit`, `language`, `lookingForContributors`, `search`. |
| `GET` | `/v1/projects/contributors` | Aggregate contributors from the GitHubStreak GitHub repos. |
| `GET` | `/v1/projects/my?userId=` | Projects submitted by a user. |
| `GET` | `/v1/projects/:id` | Project details. |
| `POST` | `/v1/projects` | Submit a GitHub repo URL. |
| `PUT` | `/v1/projects/:id` | Update description, tech stack, or contributor flag. Owner only. |
| `DELETE` | `/v1/projects/:id` | Delete a project. Owner only. |
| `POST` | `/v1/projects/:id/refresh` | Refresh stars, forks, and language from GitHub. |

## Streaks, tiers, and freezes

All contribution dates are handled in UTC.

Profile tiers from `src/utils/constants.js`:

| Tier | Days |
| --- | --- |
| Starter | 0-6 |
| Rising | 7-29 |
| Warrior | 30-99 |
| Master | 100-364 |
| Legendary | 365+ |

The leaderboard currently uses a shorter label set: Starter, Warrior (7+), Master (30+), Legendary (100+).

Freeze tokens earned from longest streak:

| Longest streak | Freezes earned |
| --- | --- |
| 7+ | 1 |
| 30+ | 3 |
| 100+ | 6 |

## Project layout

```text
src/
  app.js                 Express app and server startup
  lib/database.js        MongoDB access for snapshots, squads, pledges, freezes
  middleware/auth.js     Clerk JWT helpers
  routes/                v1 route modules
  controllers/           HTTP handlers
  services/              Streaks, leaderboard, squads, pledges, badges, projects
  utils/                 Date helpers, constants, streak calculation
tests/
  unit/                  Pure logic and auth middleware
  api/                   Route tests against in-memory MongoDB
```

## Notes

- Snapshots are reused for 60 minutes unless a refresh is requested.
- `GET /v1/users/stat` and project list/contributor routes use a 1 hour API cache.
- Current streak is the latest consecutive run of contribution days in the stored snapshot.
- Production deploy settings are unchanged by the test and documentation work in this repository.
