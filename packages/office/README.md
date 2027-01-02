# Office computer

Runs the whole app on one Windows computer of an office. The other computers and phones use it in a browser, over the
office WiFi or cable. It needs no internet.

## Install

1. Pick the computer. It needs Windows 10 or 11 (64-bit), 4 GB of memory (8 GB when someone also works on it all day), 2 GB of free space, and to stay on while others work.
2. Download `Damana-Accounting-Setup` from the newest green run of
   [Office installer](https://github.com/NathanKagoro/Xifuri/actions/workflows/office-installer.yml) and open it.
   Windows says that the publisher is unknown, because the installer is not signed yet. Choose More info, Run anyway.
3. Damana Accounting opens. Sign up and set up the company. Only this first person can sign up. Everyone else is invited.
4. Preferences, Office computer shows the address for the other computers, such as `http://192.168.1.20:8080`.
5. Preferences, Users invites the others. Without an email account, copy each link from the Office computer page.
6. Start the tutorial on the homepage, or from Help. It goes through the first steps on the real screens.

Ask whoever manages the router to always give this computer the same address. Otherwise the address can change after the
router restarts.

## Backups

One is made every day, and the last 30 are kept in `C:\ProgramData\DamanaAccounting\backups`. They are on the same computer, so
download one to a flash disk every week. A backup holds everything, including keys, so keep it safe.

To go back to one, or to move to another computer: install Damana Accounting there, then Start menu, Damana Accounting, Restore a backup.

## Common problems

| Problem | What to do |
| --- | --- |
| Someone forgot the password | Start menu, Damana Accounting, Set a new password |
| Another computer can't open the address | Check that both are on the same network, and that the address did not change |
| It does not start | Restart the computer. Then see `C:\ProgramData\DamanaAccounting\logs` |
| Another program uses port 8080 | Stop that program. The firewall rule and shortcuts use 8080 |
| An email did not leave | It waits for the internet and is tried for three days. The Office computer page shows how many wait |

An update is the same installer again. It makes a backup first and keeps the books. An uninstall keeps them too.

Installed a test build from when the app was called Xifuri? Uninstall that first, since both use port 8080. Its books and
backups do not work in Damana Accounting, so start with a new company.

## Limits

- The traffic inside the office is not encrypted. Use a WiFi password, and no open guest network.
- Redis has no official Windows version. This uses the one of the redis-windows project.
- PDFs are made by Microsoft Edge, which comes with Windows.

## For developers

- `src/cli.js` is the launcher. It starts MariaDB, Redis and the server, and makes and restores backups.
- `build.js <folder>` puts the app in one folder. Build the server, webapp and shared packages first.
- `test/office.test.js` uses the app like an office does. Set `OFFICE_APP_DIR` to the folder of `build.js`.
- `windows/` holds the installer. The workflow builds it, installs it on Windows and runs the tests there.
