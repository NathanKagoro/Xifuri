import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import {
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
} from 'node:fs';
import { createConnection } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';

/**
 * Runs the whole app the way an office does. XIFURI_APP_DIR is the folder that
 * build.js made. On Windows the workflow runs it on the installed app, which
 * is already running as a service.
 */
const appDir = process.env.XIFURI_APP_DIR;
const isInstalled = process.env.XIFURI_IS_INSTALLED === 'true';
const dataDir =
  process.env.XIFURI_DATA_DIR ?? mkdtempSync(join(tmpdir(), 'xifuri-'));
const port = Number(process.env.XIFURI_PORT ?? 18080);
const node = process.env.XIFURI_NODE ?? process.execPath;
const api = `http://127.0.0.1:${port}/api`;
const env = {
  ...process.env,
  XIFURI_APP_DIR: appDir,
  XIFURI_DATA_DIR: dataDir,
  XIFURI_PORT: String(port),
};
const user = { email: 'owner@example.co.tz', password: 'first-password' };
const headers = { 'Content-Type': 'application/json' };
let launcher;

const startLauncher = () => {
  launcher = spawn(node, [join(appDir, 'launcher/src/cli.js'), 'start'], {
    env,
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  launcher.ended = new Promise((resolve) => launcher.once('exit', resolve));
};

const runCli = (args, extraEnv = {}) =>
  new Promise((resolve) => {
    const child = spawn(node, [join(appDir, 'launcher/src/cli.js'), ...args], {
      env: { ...env, ...extraEnv },
    });
    let output = '';
    child.stdout.on('data', (data) => (output += data));
    child.stderr.on('data', (data) => (output += data));
    child.on('close', (code) => resolve({ code, output }));
  });

const waitFor = async (check, seconds = 240) => {
  const end = Date.now() + seconds * 1000;
  while (Date.now() < end) {
    const result = await check().catch(() => false);
    if (result) return result;
    await wait(500);
  }
  throw new Error(`Nothing after ${seconds} seconds: ${check}`);
};

const isReady = () =>
  fetch(`${api}/auth/meta`).then(async (response) => {
    await response.text();
    return response.ok;
  });

const isOpen = (host, port) =>
  new Promise((resolve) => {
    const socket = createConnection({ host, port });
    socket.once('connect', () => resolve(true) || socket.destroy());
    socket.once('error', () => resolve(false));
  });

const call = async (method, path, body, extraHeaders = {}) => {
  const response = await fetch(`${api}/${path}`, {
    method,
    headers: { ...headers, ...extraHeaders },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  let data = text;
  try {
    data = JSON.parse(text);
  } catch {
    // Some answers are plain text.
  }
  return { status: response.status, data };
};

const succeed = async (...args) => {
  const { status, data } = await call(...args);
  assert.ok(status < 300, `${args[0]} ${args[1]}: ${JSON.stringify(data)}`);
  return data;
};

const signIn = async () => {
  const session = await succeed('POST', 'auth/signin', user);
  headers.Authorization = `Bearer ${session.access_token}`;
  headers['organization-id'] = session.organization_id;
};

const addCustomer = (name) =>
  succeed('POST', 'customers', {
    customerType: 'business',
    displayName: name,
    currencyCode: 'TZS',
  });

const getCustomers = async () =>
  (await succeed('GET', 'customers')).data.map(
    ({ display_name }) => display_name,
  );

const backUp = async () => {
  const before = (await succeed('GET', 'office')).backups.length;
  await succeed('POST', 'office/backups');

  return waitFor(async () => {
    const office = await succeed('GET', 'office');
    assert.equal(office.backup_error, null);
    return (
      !office.is_backing_up &&
      office.backups.length > before &&
      office.backups[0]
    );
  });
};

before(async () => {
  if (!isInstalled) startLauncher();
  await waitFor(async () => {
    if (launcher?.exitCode != null) process.exit(1);
    return isReady();
  }, 600);
});

after(async () => {
  if (isInstalled) return;
  await runCli(['stop']);
  rmSync(dataDir, { recursive: true, force: true, maxRetries: 5 });
});

test('opens the app, without asking the internet for anything', async () => {
  const page = await fetch(`http://127.0.0.1:${port}/customers`);
  const html = await page.text();

  assert.equal(page.status, 200);
  assert.match(html, /id="root"/);
  assert.doesNotMatch(html, /(src|href)="https?:/);
});

test('lets the first person set up the company, and nobody else', async () => {
  await succeed('POST', 'auth/signup', {
    firstName: 'Asha',
    lastName: 'Juma',
    ...user,
  });
  await signIn();

  const build = await succeed('POST', 'organization/build', {
    name: 'Karibu Consulting',
    location: 'TZ',
    baseCurrency: 'TZS',
    timezone: 'Africa/Dar_es_Salaam',
    fiscalYear: 'january',
    language: 'en',
  });
  await waitFor(
    async () =>
      (await succeed('GET', `organization/build/${build.data.job_id}`))
        .state === 'completed',
  );
  const second = await call('POST', 'auth/signup', {
    firstName: 'Other',
    lastName: 'Person',
    email: 'other@example.co.tz',
    password: 'another-password',
  });
  assert.ok(second.status >= 400);
});

let invoiceId;

test('makes an invoice and its PDF', async () => {
  const customer = await addCustomer('Mteja Mmoja');
  const accounts = await succeed('GET', 'accounts');
  const income = (accounts.accounts ?? accounts).find(
    ({ account_type }) => account_type === 'income',
  );
  const item = await succeed('POST', 'items', {
    name: 'Ushauri',
    type: 'service',
    sellable: true,
    sellPrice: 250000,
    sellAccountId: income.id,
  });
  const invoice = await succeed('POST', 'sale-invoices', {
    customerId: customer.id,
    invoiceDate: '2027-01-01',
    dueDate: '2027-01-31',
    delivered: true,
    entries: [{ index: 1, itemId: item.id, quantity: 2, rate: 250000 }],
  });
  invoiceId = invoice.id;

  const pdf = await fetch(`${api}/sale-invoices/${invoiceId}`, {
    headers: { ...headers, Accept: 'application/pdf' },
  });
  const content = Buffer.from(await pdf.arrayBuffer());

  assert.equal(pdf.status, 200, content.toString('utf8', 0, 300));
  assert.equal(content.toString('latin1', 0, 5), '%PDF-');
  assert.ok(content.length > 10000);
});

test('says that the email account is missing', async () => {
  const { status, data } = await call(
    'POST',
    `sale-invoices/${invoiceId}/mail`,
    { to: ['mteja@example.co.tz'], subject: 'Ankara', message: 'Habari' },
  );
  assert.equal(status, 400);
  assert.equal(data.errors[0].type, 'OFFICE_MAIL_NOT_SET_UP');
});

test('invites someone without an email account', async () => {
  const roles = await succeed('GET', 'roles');
  const role = (roles.roles ?? roles.data ?? roles)[0];
  await succeed('PATCH', 'invite', {
    email: 'juma@example.co.tz',
    roleId: role.id,
  });
  const { invites } = await succeed('GET', 'office');
  assert.equal(invites[0].email, 'juma@example.co.tz');

  const token = invites[0].link.split('/').at(-2);
  await succeed('POST', `invite/accept/${token}`, {
    firstName: 'Juma',
    lastName: 'Ali',
    password: 'juma-password',
  });
  const session = await succeed('POST', 'auth/signin', {
    email: 'juma@example.co.tz',
    password: 'juma-password',
  });
  const { status } = await call('GET', 'office', undefined, {
    Authorization: `Bearer ${session.access_token}`,
  });
  assert.equal(status, 403);
});

let fileKey;

test('brings everything back from a backup', async () => {
  const form = new FormData();
  form.append('file', new Blob(['%PDF-1.4 risiti']), 'risiti.pdf');
  const upload = await fetch(`${api}/attachments`, {
    method: 'POST',
    headers: {
      Authorization: headers.Authorization,
      'organization-id': headers['organization-id'],
    },
    body: form,
  });
  const uploaded = await upload.json();
  assert.equal(upload.status, 200, JSON.stringify(uploaded));
  fileKey = uploaded.data.key;

  const backup = await backUp();
  await addCustomer('Mteja wa Baadaye');
  assert.ok((await getCustomers()).includes('Mteja wa Baadaye'));

  const wrong = await runCli(['restore', join(appDir, 'version.json')]);
  assert.equal(wrong.code, 1, wrong.output);
  await waitFor(isReady);
  assert.ok((await getCustomers()).includes('Mteja wa Baadaye'));

  const restored = await runCli([
    'restore',
    join(dataDir, 'backups', backup.name),
  ]);
  assert.equal(restored.code, 0, restored.output);
  await waitFor(isReady);

  // The sign in of before still works, since the keys are in the backup.
  assert.deepEqual(await getCustomers(), ['Mteja Mmoja']);

  const link = await succeed(
    'GET',
    `attachments/${encodeURIComponent(fileKey)}/presigned-url`,
  );
  const url = new URL(link.presigned_url, `http://127.0.0.1:${port}`);
  const file = await fetch(
    `http://127.0.0.1:${port}${url.pathname}${url.search}`,
  );
  assert.equal(await file.text(), '%PDF-1.4 risiti');
});

test('downloads a backup for the owner only', async () => {
  const [{ name }] = (await succeed('GET', 'office')).backups;
  const file = await fetch(`${api}/office/backups/${name}`, { headers });
  assert.deepEqual(
    [...new Uint8Array(await file.arrayBuffer()).slice(0, 2)],
    [0x1f, 0x8b],
  );
  for (const path of [
    'office/backups/config.json',
    'office/backups/..%2Fconfig.json',
  ]) {
    assert.equal((await call('GET', path)).status, 404, path);
  }
  const signedOut = await fetch(`${api}/office/backups/${name}`);
  assert.ok(signedOut.status >= 400);
});

test('sets a new password from the office computer', async () => {
  const short = await runCli(['reset-password', user.email], {
    XIFURI_NEW_PASSWORD: 'short',
  });
  assert.equal(short.code, 1);

  user.password = 'second-password';
  const { code, output } = await runCli(['reset-password', user.email], {
    XIFURI_NEW_PASSWORD: user.password,
  });
  assert.equal(code, 0, output);
  await signIn();
});

test('saves the email account and restarts with it', async () => {
  await succeed('PUT', 'office/mail', {
    host: '127.0.0.1',
    port: 1,
    secure: false,
    username: 'ofisi',
    password: 'mail-password',
    fromAddress: 'ofisi@example.co.tz',
    fromName: 'Ofisi',
  });
  await wait(3000);
  await waitFor(async () => (await isReady()) && true);

  const { mail } = await succeed('GET', 'office');
  assert.equal(mail.host, '127.0.0.1');
  assert.equal(mail.has_password, true);
  assert.equal(mail.password, undefined);
});

test('keeps an email until there is internet', async () => {
  await succeed('POST', `sale-invoices/${invoiceId}/mail`, {
    from: ['ofisi@example.co.tz'],
    to: ['mteja@example.co.tz'],
    subject: 'Ankara',
    message: 'Habari',
    attachInvoice: true,
  });
  await waitFor(
    async () => (await succeed('GET', 'office')).waiting_emails === 1,
  );
});

test('keeps the database and Redis away from the network', async () => {
  const [address] = (await succeed('GET', 'office')).addresses;
  if (!address) return;

  const host = new URL(address).hostname;
  const config = JSON.parse(readFileSync(join(dataDir, 'config.json'), 'utf8'));
  assert.equal(await isOpen(host, config.port), true);
  assert.equal(await isOpen(host, config.databasePort), false);
  assert.equal(await isOpen(host, config.redisPort), false);
});

/** The programs that belong to this test. */
const findPrograms = () =>
  readdirSync('/proc').filter((id) => {
    if (!/^\d+$/.test(id) || Number(id) === process.pid) return false;
    try {
      if (statSync(`/proc/${id}`).uid !== process.getuid()) return false;
      const command = readFileSync(`/proc/${id}/cmdline`, 'utf8');
      return (
        command.includes(`${dataDir}/database`) ||
        /redis-server.*:33679|dist\/main\.js/.test(command)
      );
    } catch {
      return false;
    }
  });

test(
  'starts again after the launcher crashed',
  { skip: isInstalled },
  async () => {
    const name = 'Kabla ya kusimama ghafla';
    await addCustomer(name);

    launcher.kill('SIGKILL');
    await launcher.ended;
    startLauncher();
    await wait(5000);
    await waitFor(isReady);
    assert.ok((await getCustomers()).includes(name));
  },
);

test('keeps the books when the power goes', { skip: isInstalled }, async () => {
  const name = 'Kabla ya umeme kukatika';
  await addCustomer(name);

  launcher.kill('SIGKILL');
  for (const id of findPrograms()) process.kill(Number(id), 'SIGKILL');
  await launcher.ended;
  await waitFor(async () => findPrograms().length === 0);

  startLauncher();
  await waitFor(isReady);
  assert.ok((await getCustomers()).includes(name));
});

test('stops everything when asked', { skip: isInstalled }, async () => {
  assert.equal((await runCli(['stop'])).code, 0);
  assert.equal(await launcher.ended, 0);

  const config = JSON.parse(readFileSync(join(dataDir, 'config.json'), 'utf8'));
  for (const port of [config.port, config.databasePort, config.redisPort]) {
    assert.equal(await isOpen('127.0.0.1', port), false);
  }
});
