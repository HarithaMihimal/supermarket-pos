import dotenv from 'dotenv';

import { createApp } from './app';
import { pool, testDatabaseConnection } from './config/database';
import { runMigrations } from './config/migrations';

dotenv.config();

const PORT = Number(process.env.PORT || 5000);

async function start() {
  try {
    await runMigrations();
    await testDatabaseConnection();

    const app = createApp();
    const server = app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });

    const shutdown = async (signal: string) => {
      console.log(JSON.stringify({ event: 'shutdown_started', signal }));
      server.close(async () => {
        await pool.end();
        process.exit(0);
      });
    };

    process.once('SIGINT', () => void shutdown('SIGINT'));
    process.once('SIGTERM', () => void shutdown('SIGTERM'));
  } catch (error) {
    console.error('Failed to start backend:', error);
    process.exit(1);
  }
}


start();