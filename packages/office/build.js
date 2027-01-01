import { execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Puts the app in one folder: node build.js <folder>
 * The server and webapp must be built first. The database, Redis and Node for
 * Windows are added by the workflow that makes the installer.
 */
const office = dirname(fileURLToPath(import.meta.url));
const root = resolve(office, '../..');
const target = resolve(process.argv[2] ?? join(root, 'dist-office'));
const git = (...args) =>
  execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });

// Version 10 puts the packages in one plain folder. Version 9 makes links that
// break when the folder moves, and changes the lockfile.
execFileSync(
  'npx',
  [
    '--yes',
    'pnpm@10.28.0',
    '--config.manage-package-manager-versions=false',
    '--config.inject-workspace-packages=true',
    '--config.node-linker=hoisted',
    '--filter',
    '@bigcapital/server',
    '--prod',
    'deploy',
    join(target, 'server'),
  ],
  { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' },
);
const copy = (from, to) =>
  cpSync(join(root, from), join(target, to), { recursive: true });

rmSync(join(target, 'server/src'), { recursive: true, force: true });
rmSync(join(target, 'server/test'), { recursive: true, force: true });
rmSync(join(target, 'server/.env'), { force: true });
copy('packages/server/dist', 'server/dist');
// The deploy leaves out what git ignores.
for (const folder of readdirSync(join(root, 'shared'))) {
  if (folder.startsWith('.')) continue;
  const { name } = JSON.parse(
    readFileSync(join(root, 'shared', folder, 'package.json'), 'utf8'),
  );
  copy(`shared/${folder}/dist`, `server/node_modules/${name}/dist`);
}
mkdirSync(join(target, 'server/public/pdf'), { recursive: true });
copy('packages/webapp/dist', 'webapp');
copy('packages/office/src', 'launcher/src');
copy('packages/office/package.json', 'launcher/package.json');
copy('LICENSE', 'LICENSE.txt');

// Files that only matter while the app is being written.
for (const name of readdirSync(target, { recursive: true })) {
  if (/\.(map|d\.[cm]?ts)$/.test(name)) rmSync(join(target, name));
}

writeFileSync(
  join(target, 'version.json'),
  JSON.stringify({
    version: process.env.OFFICE_VERSION ?? '1.0.0',
    source: `https://github.com/NathanKagoro/Xifuri/tree/${git('rev-parse', 'HEAD')}`,
    built: new Date().toISOString(),
  }),
);
