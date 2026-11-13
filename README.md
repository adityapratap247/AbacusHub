# AbacusHub — Browser Demo

AbacusHub currently runs in **database-free demo mode**. The frontend stores demo centre data in the browser's `localStorage`. No MongoDB, cloud database, backend server, account registration, password, or JWT is required to explore the demo.

## Requirements
- Node.js 20+

## Run locally
From the project root:

```bash
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally http://localhost:5173).

`npm run dev` starts only the frontend. It does not start Express or attempt a database connection. The previous backend and MongoDB implementation remain in `server/` for a future connected version, but they are not used by this demo.

## Demo workflow
1. Choose **Open demo centre**.
2. Create a batch.
3. Add a learner and note the generated username and PIN shown once after creation.
4. Open **Student practice**, sign in with that username and PIN, and complete the 10-question drill.
5. Return to the centre dashboard to see attendance and recent practice results.

## Data and privacy
- Demo batches, learners, attendance and practice sessions are saved only in the current browser profile on the current device.
- Clearing browser site data, using another browser/device, or using the Reset demo data button removes the local demo data.
- This is a demonstration mode, not secure multi-user authentication. Do not enter real student personal information or use these demo credentials for a real centre.
- For a public production deployment, connect a managed database and proper authentication before storing real student data. Never expose database credentials or private service keys in frontend code.

## Scripts
- `npm run dev` — start the database-free frontend demo.
- `npm run build` — build the frontend.
- `npm run dev:fullstack` — optional legacy API + frontend development (requires backend environment and MongoDB configuration).
- `npm run build:fullstack` — build the legacy backend and frontend.
