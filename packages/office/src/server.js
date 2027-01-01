import { existsSync, readFileSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { getAddress, readMail } from './config.js';
import { COMPANY_PREFIX, SYSTEM_DATABASE } from './database.js';
import { appDir, findBrowser, inData, isWindows } from './paths.js';
import { log, run, startProgram, waitForEnd, waitUntil } from './processes.js';

const serverDir = join(appDir, 'server');

/** The settings of the server. Nothing of the computer itself gets in. */
export const getServerEnv = (config) => {
  const mail = readMail();
  const keep = ['PATH', 'Path', 'SystemRoot', 'TEMP', 'TMP', 'TZ', 'LANG'];
  const browser = findBrowser();

  return {
    ...Object.fromEntries(
      keep
        .filter((name) => process.env[name])
        .map((name) => [name, process.env[name]]),
    ),
    HOME: inData('tmp'),
    // Edge needs these, and the account of the service has no folders.
    ...(isWindows && {
      LOCALAPPDATA: inData('tmp'),
      APPDATA: inData('tmp'),
      USERPROFILE: inData('tmp'),
      ProgramData: process.env.ProgramData,
      ProgramFiles: process.env.ProgramFiles,
      'ProgramFiles(x86)': process.env['ProgramFiles(x86)'],
    }),
    NODE_ENV: 'production',
    HOST: '0.0.0.0',
    PORT: String(config.port),
    BASE_URL: config.address ?? getAddress(config.port),
    WEBAPP_DIR: join(appDir, 'webapp'),
    OFFICE_INSTALL: 'true',
    OFFICE_DATA_DIR: inData(),
    APP_JWT_SECRET: config.jwtSecret,
    PAYMENT_GATEWAYS_ENCRYPTION_KEY: config.paymentsKey,
    DB_CLIENT: 'mysql',
    DB_HOST: '127.0.0.1',
    DB_PORT: String(config.databasePort),
    DB_USER: 'xifuri',
    DB_PASSWORD: config.databasePassword,
    DB_CHARSET: 'utf8',
    SYSTEM_DB_NAME: SYSTEM_DATABASE,
    SYSTEM_DB_MIGRATION_DIR: join(serverDir, 'dist/database/system/migrations'),
    SYSTEM_DB_SEEDS_DIR: join(serverDir, 'dist/database/system/seeds'),
    SYSTEM_DB_PORT: String(config.databasePort),
    TENANT_DB_PORT: String(config.databasePort),
    TENANT_DB_NAME_PERFIX: COMPANY_PREFIX,
    REDIS_HOST: '127.0.0.1',
    REDIS_PORT: String(config.redisPort),
    REDIS_PASSWORD: config.redisPassword,
    QUEUE_HOST: '127.0.0.1',
    QUEUE_PORT: String(config.redisPort),
    QUEUE_PASSWORD: config.redisPassword,
    ATTACHMENTS_STORAGE: 'local',
    ATTACHMENTS_LOCAL_PATH: inData('attachments'),
    ...(browser && { PDF_BROWSER_PATH: browser }),
    ...(process.env.PDF_BROWSER_NO_SANDBOX && {
      PDF_BROWSER_NO_SANDBOX: process.env.PDF_BROWSER_NO_SANDBOX,
    }),
    ...(mail.host && {
      MAIL_HOST: mail.host,
      MAIL_PORT: String(mail.port),
      MAIL_SECURE: String(mail.secure),
      MAIL_USERNAME: mail.username ?? '',
      MAIL_PASSWORD: mail.password ?? '',
      MAIL_FROM_NAME: mail.fromName,
      MAIL_FROM_ADDRESS: mail.fromAddress,
    }),
  };
};

/** Runs a command of the server, such as an update of the database. */
export const runServerCommand = (config, args, extraEnv = {}) =>
  run(process.execPath, [join('dist', 'cli.js'), ...args], {
    cwd: serverDir,
    env: { ...getServerEnv(config), ...extraEnv },
  });

const getVersion = () =>
  readFileSync(join(appDir, 'version.json'), 'utf8').trim();

/** Whether the program changed since the books were last updated. */
export const isUpdated = () =>
  !existsSync(inData('version.json')) ||
  readFileSync(inData('version.json'), 'utf8').trim() !== getVersion();

export const updateBooks = async (config) => {
  log('Updating the books.');
  await runServerCommand(config, ['system:migrate:latest']);
  await runServerCommand(config, ['tenants:migrate:latest']);
  await writeFile(inData('version.json'), getVersion());
};

export const startServer = async (config) => {
  const program = startProgram(
    'server',
    process.execPath,
    [join('dist', 'main.js')],
    { cwd: serverDir, env: getServerEnv(config) },
  );
  await waitUntil(
    () =>
      fetch(`http://127.0.0.1:${config.port}/api/auth/meta`).then(
        ({ ok }) => ok,
        () => false,
      ),
    program,
  );
  return program;
};

export const stopServer = async (program) => {
  if (!program?.isRunning()) return;
  program.child.stdin.end();
  await waitForEnd(program);
};

const escapeHtml = (text) =>
  text.replace(/[&<>"]/g, (letter) => `&#${letter.charCodeAt(0)};`);

/** Shows what is going on while the app can't be opened yet. */
export const startWaitingPage = (port) => {
  let error = '';
  const server = createServer((_req, res) => {
    res.writeHead(503, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'Retry-After': '3',
    });
    res.end(`<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="3">
<title>Xifuri</title><style>body{font:18px system-ui;display:grid;place-content:center;
min-height:90vh;text-align:center;padding:16px}p{max-width:36em;color:#555}</style>
${
  error
    ? `<h1>Xifuri could not start</h1><p lang="sw">Xifuri imeshindwa kuwaka</p>
<p>${escapeHtml(error)}</p><p>${escapeHtml(inData('logs'))}</p>`
    : '<h1>Starting…</h1><p lang="sw">Inawaka…</p>'
}</html>`);
  });
  const isOpen = new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '0.0.0.0', resolve);
  });
  return {
    isOpen,
    showError: (message) => (error = message),
    close: () =>
      new Promise((resolve) => {
        server.close(resolve);
        server.closeAllConnections();
      }),
  };
};
