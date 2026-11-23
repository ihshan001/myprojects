# Start GitDock on Windows — CMD, no Ubuntu

Native startup and admin login were confirmed by the user on Windows 10. You do not need Ubuntu, WSL, Docker, or a virtual machine to launch the panel. This does not yet certify all build, preview, Git, or database features on Windows.

## 1. Install prerequisites

Install Node.js 22 LTS or 24 LTS from https://nodejs.org/ and Git for Windows from https://git-scm.com/download/win. Enable command-line/PATH access in their installers. Close and reopen CMD afterward.

```cmd
node --version
git --version
```

You do not need `npm install` just to run the panel.

## 2. Extract the ZIP

Right-click `gitdock-local.zip` and choose Extract All. Do not run it from inside the ZIP viewer.

For your current location, open CMD and enter:

```cmd
cd /d "C:\Users\AL MUBDIE\Downloads\gitdock-local\gitdock"
```

For another location, replace that path. This directory must contain `start.cmd` and `app\server.js`.

## 3. Start directly through CMD

```cmd
set "GITDOCK_BIND=127.0.0.1"
set "GITDOCK_SWEEP_MS=5000"
node app\server.js
```

Wait for `GitDock POC listening on http://127.0.0.1:3000`, then open:

**http://localhost:3000**

On a fresh installation, sign in as **admin**, using the generated password printed in CMD. Change it under **Settings → Access**. If you already have a `data` folder, your existing account remains; a new password is not generated each startup.

Never share the startup password. If you already pasted it into a message, change it.

## 4. Easier: double-click start.cmd

The archive includes `start.cmd` in the `gitdock` folder. Double-click it instead of entering the commands each time. It works with spaces in the folder path and does not require running as Administrator.

Keep its window open while working. Press **Ctrl+C** to stop the panel; if CMD asks whether to terminate the batch job, answer **Y**. If a project process remains running, stop it using Task Manager rather than assuming every child exited cleanly on Windows.

## 5. Start using the panel

1. Change your password in Settings → Access.
2. Connect a GitHub token under Settings → GitHub when needed.
3. Create or clone a project and try file editing/upload first.
4. Test Git and Run/preview operations individually; report any error and the relevant log.

Tokens must be re-entered after a restart. Accounts and project files remain in `data`.

## Updating your existing copy

Stop GitDock and back up the existing folder. Extract the new ZIP into a separate folder, then copy its contents over your existing `gitdock` folder, replacing source/docs/start.cmd when prompted. **Keep your existing `data` folder.** The new ZIP contains no account or project data.

You may delete these obsolete documentation files if they remain from the old ZIP: `README-poc.md`, `LOCAL-SETUP.md`, `VERIFICATION.md`, `blueprint.md`, `github-connection.md`, `hosting-and-access.md`, and `settings-guide.md`. Their relevant user guidance is consolidated into the new guides.

## Troubleshooting

- **node is not recognized:** reinstall Node with PATH enabled, then reopen CMD.
- **Cannot find app/server.js:** you are in the wrong folder; use the quoted `cd /d` command above.
- **EADDRINUSE / port 3000 already in use:** another panel or application is running. Use the existing panel or stop that process before starting another.
- **Forgot password:** stop the panel, run `node app\lib\auth.js passwd admin` from the GitDock directory, note the generated password, then restart.
- **/bin/bash, shell, build, or process errors:** these may be native-Windows compatibility gaps rather than mistakes in your setup.
- **PHP/Composer/MySQL not found:** those are separate runtimes, not bundled with Node. Installing them is necessary for those projects but does not resolve all OS-specific code.

Do not run `bootstrap.sh` in CMD: it is a Linux setup script. Full native-Windows runtime/database provisioning is not included in this release. Keep the listener bound to `127.0.0.1` and your firewall enabled.
