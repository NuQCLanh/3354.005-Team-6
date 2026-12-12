# CometEats Menu

UTD dining hall menus with student ratings and reviews. CS 3354.005, Fall 2026, Team 6.

## Prerequisites

- **Node.js 20 or newer** (`node -v` to check). Download the LTS version from https://nodejs.org.
- **Git**.
- Internet access (to download packages and to import menus from Dine On Campus).

## Clone

```bash
git clone https://github.com/NuQCLanh/3354.005-Team-6.git
cd 3354.005-Team-6
```

## Build

```bash
npm install
```

## Configure

```bash
cp .env.example .env        # Windows: copy .env.example .env
```

Then open `.env` and set `FIREBASE_PROJECT_ID` (ask the team for the value). Leave `ALLOW_TEST_TOKENS=false`.
`.env` is never committed.

## Run

```bash
npm run import     # one import from Dine On Campus, so the database has today's menu
npm start          # starts the app at http://localhost:3000
```

The server also imports menus when it starts and then every 6 hours. The database is created automatically in `data/cometeats.db`.

## Run the tests

```bash
npm test
```

## Where things are

| Folder | P2 component |
|---|---|
| `public/` | C1 Web Client |
| `src/menu-service/` | C2 MenuService |
| `src/menu-import/` | C3 Menu Import Job |
| `src/review-moderation/` | C4 Review and Moderation Service |
| `src/auth-gateway/` | C5 Authorization Gateway |
| `src/database/` | C6 Database |
| `tests/` | Tests, one folder per component |
| `scripts/import-once.js` | One manual import (`npm run import`) |
