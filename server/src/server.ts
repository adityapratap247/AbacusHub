import { connectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { createApp } from './app.js';

const app = createApp();

connectDatabase()
  .then(() =>
    app.listen(env.port, () => console.log(`AbacusHub API v1.0 listening on ${env.port}`))
  )
  .catch((err) => {
    console.error('Database connection failed', err);
    process.exit(1);
  });
