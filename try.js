const { launch } = require('puppeteer-core'); const fs = require('fs'); const os = require('os');
const out = (...a) => fs.appendFileSync('C:\\et\\out.txt', a.join(' ') + '\n');
const edge = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', chrome = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const base = ['--disable-extensions', '--disable-background-networking', '--no-first-run'];
const clean = { SystemRoot: process.env.SystemRoot, PATH: process.env.Path ?? process.env.PATH, TEMP: process.env.TEMP, TMP: process.env.TMP };
(async () => {
  out('user', os.userInfo().username, 'tmp', os.tmpdir(), 'env', JSON.stringify(Object.keys(process.env)));
  for (const [name, exe, args, env, extra] of [
    ['edge full env', edge, base, process.env], ['chrome full env', chrome, base, process.env],
    ['edge clean env', edge, base, clean], ['edge my env', edge, base, { ...clean, LOCALAPPDATA: 'C:\\et\\tmp', APPDATA: 'C:\\et\\tmp', USERPROFILE: 'C:\\et\\tmp', HOME: 'C:\\et\\tmp', ProgramData: process.env.ProgramData, ProgramFiles: process.env.ProgramFiles, 'ProgramFiles(x86)': process.env['ProgramFiles(x86)'] }],
    ['edge nosandbox', edge, [...base, '--no-sandbox'], process.env], ['edge pipe', edge, base, process.env, { pipe: true }],
    ['edge de-elevate', edge, [...base, '--do-not-de-elevate', '--disable-gpu'], process.env],
  ]) {
    const t = Date.now(); let b;
    try {
      b = await launch({ executablePath: exe, headless: true, args, env, timeout: 15000, ...extra });
      const p = await b.newPage(); await p.setContent('<h1>Habari</h1>'); const pdf = await Promise.race([p.pdf(), new Promise((_, r) => setTimeout(() => r(new Error('pdf timeout')), 15000))]);
      out('OK  ', name, pdf.length, Date.now() - t);
    } catch (e) { out('FAIL', name, Date.now() - t, String(e.message).slice(0, 1500)); }
    await Promise.race([b?.close().catch(() => {}), new Promise(r => setTimeout(r, 5000))]);
  }
  out('DONE'); setInterval(() => {}, 1000);
})();
