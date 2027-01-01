import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const isWindows = process.platform === 'win32';
const exe = isWindows ? '.exe' : '';

/** The folder of the program. An update replaces everything in it. */
export const appDir =
  process.env.OFFICE_APP_DIR ??
  resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** The folder of the books. An update or uninstall never touches it. */
export const dataDir =
  process.env.OFFICE_DATA_DIR ??
  (isWindows
    ? join(process.env.ProgramData ?? 'C:\\ProgramData', 'DamanaAccounting')
    : '/var/lib/damana-accounting');

export const inData = (...parts) => join(dataDir, ...parts);

const findFirst = (candidates) =>
  candidates.find((path) => path && existsSync(path));

/** Finds a program in the app folder, or the one of the system. */
const findProgram = (folder, name) => {
  const found = findFirst([
    join(appDir, folder, 'bin', name + exe),
    join(appDir, folder, name + exe),
    ...(isWindows ? [] : [`/usr/bin/${name}`, `/usr/sbin/${name}`]),
  ]);
  if (!found)
    throw new Error(`${name} is missing. Install Damana Accounting again.`);
  return found;
};

export const programs = {
  database: () => findProgram('mariadb', 'mariadbd'),
  databaseSetup: () => findProgram('mariadb', 'mariadb-install-db'),
  databaseClient: () => findProgram('mariadb', 'mariadb'),
  databaseDump: () => findProgram('mariadb', 'mariadb-dump'),
  redis: () => findProgram('redis', 'redis-server'),
  // The one of Windows. Git for Windows adds another that misreads "C:".
  tar: () =>
    isWindows
      ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe')
      : 'tar',
};

/** The browser that makes the PDFs. Edge comes with Windows. */
export const findBrowser = () => {
  const windowsFolders = [
    process.env['ProgramFiles(x86)'],
    process.env.ProgramFiles,
  ].filter(Boolean);

  return findFirst([
    process.env.OFFICE_BROWSER,
    ...windowsFolders.flatMap((folder) => [
      join(folder, 'Microsoft/Edge/Application/msedge.exe'),
      join(folder, 'Google/Chrome/Application/chrome.exe'),
    ]),
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ]);
};
