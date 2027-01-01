import { existsSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { createBackup, isBackupDue, restoreBackup } from './backup.js';
import { getAddress, loadConfig } from './config.js';
import {
  startDatabase,
  startRedis,
  stopDatabase,
  stopRedis,
} from './database.js';
import { inData } from './paths.js';
import { isPortOpen, log, waitUntil } from './processes.js';
import {
  isUpdated,
  startServer,
  startWaitingPage,
  stopServer,
  updateBooks,
} from './server.js';

const REQUESTS = ['stop', 'restore', 'restart', 'backup'];
const HOUR = 60 * 60 * 1000;

/** Keeps the app running until it is asked to stop. */
export const supervise = async () => {
  const config = await loadConfig();
  const programs = {};
  let isStopping = false;
  let nextBackupCheck = 0;

  const stop = () => (isStopping = true);
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);

  // What was asked of an earlier run.
  for (const request of REQUESTS) {
    await rm(inData('requests', request), { force: true });
  }
  await writeFile(inData('running'), String(process.pid));

  const startApp = async () => {
    // The server of a launcher that crashed needs a moment to end.
    await waitUntil(
      async () => !(await isPortOpen(config.port)),
      null,
      40000,
    ).catch(() => {
      throw new Error(`Another program uses port ${config.port}.`);
    });
    const page = startWaitingPage(config.port);
    await page.isOpen;

    try {
      programs.database ??= await startDatabase(config);
      programs.redis ??= await startRedis(config);

      if (isUpdated()) {
        // A failed update can be taken back.
        if (existsSync(inData('version.json'))) await createBackup(config);
        await updateBooks(config);
      }
    } catch (error) {
      page.showError(error.message);
      log(error.stack);
      // Leaves the reason on the screen for a while before the next try.
      for (let count = 0; count < 60 && !isStopping; count++) {
        if (existsSync(inData('requests', 'stop'))) stop();
        await wait(1000);
      }
      throw error;
    } finally {
      await page.close();
    }
    programs.server = await startServer(config);
    log(`Ready on ${getAddress(config.port)}`);
  };

  const stopAll = async () => {
    await stopServer(programs.server);
    await stopRedis(programs.redis, config);
    await stopDatabase(programs.database);
  };

  const handlers = {
    stop,
    restart: async () => {
      await stopServer(programs.server);
      await startApp();
    },
    backup: () => createBackup(config).catch((error) => log(error.message)),
    restore: async (file) => {
      let result = 'ok';
      await stopServer(programs.server);
      try {
        await restoreBackup(config, file);
        await updateBooks(config);
      } catch (error) {
        result = error.message;
        log(`The restore failed: ${error.message}`);
      }
      await startApp();
      await writeFile(inData('restore-result.txt'), result);
    },
  };

  try {
    await startApp();

    while (!isStopping) {
      const dead = Object.values(programs).find(
        (program) => !program.isRunning(),
      );
      // The service starts everything again.
      if (dead) throw new Error(`${dead.name} stopped. See its log.`);

      for (const request of REQUESTS) {
        const path = inData('requests', request);
        if (!existsSync(path)) continue;

        const content = await readFile(path, 'utf8');
        await handlers[request](content);
        await rm(path, { force: true });
      }
      if (!isStopping && Date.now() > nextBackupCheck) {
        nextBackupCheck = Date.now() + HOUR;
        if (await isBackupDue()) await handlers.backup();
      }
      await wait(1000);
    }
  } finally {
    log('Stopping.');
    await stopAll();
    await rm(inData('running'), { force: true });
    log('Stopped.');
  }
};
