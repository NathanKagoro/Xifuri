import { spawn } from 'node:child_process';
import { createWriteStream, existsSync, renameSync, statSync } from 'node:fs';
import { connect } from 'node:net';
import { setTimeout as wait } from 'node:timers/promises';
import { inData } from './paths.js';

const MAX_LOG_SIZE = 10 * 1024 * 1024;

/** Opens a log. Keeps one older file, so the logs never fill the disk. */
export const openLog = (name) => {
  const path = inData('logs', `${name}.log`);

  if (existsSync(path) && statSync(path).size > MAX_LOG_SIZE) {
    renameSync(path, `${path}.old`);
  }
  return createWriteStream(path, { flags: 'a' });
};

export const log = (message) => {
  const line = `${new Date().toISOString()} ${message}\n`;
  process.stdout.write(line);
  launcherLog ??= openLog('launcher');
  launcherLog.write(line);
};
let launcherLog;

/** Runs a program to its end. */
export const run = (command, args, { input, output, ...options } = {}) =>
  new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      windowsHide: true,
      ...options,
      stdio: [input ? 'pipe' : 'ignore', 'pipe', 'pipe'],
    });
    let text = '';
    let errors = '';
    const failures = [];
    const fail = (error) => {
      failures.push(error);
      child.kill();
    };

    if (output) {
      output.on('error', fail);
      child.stdout.pipe(output);
    } else {
      child.stdout.on('data', (data) => (text += data));
    }
    child.stderr.on('data', (data) => (errors = (errors + data).slice(-4000)));

    if (input) {
      input.on('error', fail);
      // The program may end before it has read everything.
      child.stdin.on('error', () => {});
      input.pipe(child.stdin);
    }
    child.on('error', reject);
    child.on('close', (code) => {
      if (failures.length > 0) return reject(failures[0]);
      if (code === 0) return resolve(text);
      reject(
        new Error(`${command} ended with ${code}. ${(errors || text).trim()}`),
      );
    });
  });

/**
 * Starts a program that keeps running. The server ends by itself when its input
 * closes, so it never outlives the launcher.
 */
export const startProgram = (name, command, args, options = {}) => {
  const output = openLog(name);
  const child = spawn(command, args, {
    windowsHide: true,
    ...options,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  child.stdin.on('error', () => {});
  child.stdout.pipe(output, { end: false });
  child.stderr.pipe(output, { end: false });
  child.on('error', (error) => log(`${name} failed: ${error.message}`));

  const ended = new Promise((resolve) => child.once('close', resolve));
  return {
    name,
    child,
    ended,
    isRunning: () => child.exitCode === null && child.signalCode === null,
  };
};

/** Waits for a program to end, and ends it when it takes too long. */
export const waitForEnd = async (program, timeout = 30000) => {
  const isEnded = await Promise.race([
    program.ended.then(() => true),
    wait(timeout, false, { ref: false }),
  ]);
  if (!isEnded) {
    log(`${program.name} did not stop in time.`);
    program.child.kill('SIGKILL');
    await program.ended;
  }
};

export const isPortOpen = (port) =>
  new Promise((resolve) => {
    const socket = connect({ port, host: '127.0.0.1' });
    const finish = (isOpen) => {
      socket.destroy();
      resolve(isOpen);
    };
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });

/** Waits until a program is ready. */
export const waitUntil = async (check, program, timeout = 180000) => {
  const end = Date.now() + timeout;

  while (Date.now() < end) {
    if (program && !program.isRunning()) {
      throw new Error(`${program.name} stopped while it was starting.`);
    }
    if (await check()) return;
    await wait(250);
  }
  throw new Error(`${program?.name ?? 'The app'} took too long to start.`);
};
