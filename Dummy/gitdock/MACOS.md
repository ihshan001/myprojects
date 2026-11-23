# Start GitDock on macOS

These native macOS instructions have not been tested on a Mac. The Node panel may run, but full build, process, and database behavior is not certified. No Ubuntu is required for this launch attempt.

## 1. Install prerequisites

Install Node.js 22 or 24 LTS for your Mac from https://nodejs.org/. Install Apple's command-line tools for Git if needed:

```bash
xcode-select --install
```

After installation, open Terminal and check:

```bash
node --version
git --version
```

## 2. Extract and launch

Extract `gitdock-local.zip` in Finder. If the resulting location is `~/Downloads/gitdock-local/gitdock`:

```bash
cd "$HOME/Downloads/gitdock-local/gitdock"
GITDOCK_BIND=127.0.0.1 GITDOCK_SWEEP_MS=5000 node app/server.js
```

Adjust the path to the folder containing `app/server.js`. You do not need `npm install` just to launch the panel.

Open **http://localhost:3000** after the listening message appears. First launch creates **admin** and prints a generated password. Change it in Settings → Access. Keep Terminal open; Ctrl+C stops the panel. Repeat the launch command on subsequent days; do not delete `data/`.

To reset a forgotten admin password, stop the panel and run from this folder:

```bash
node app/lib/auth.js passwd admin
```

Then restart and sign in using the newly printed password.

## Optional runtimes and limitations

If you already use Homebrew, `brew install php composer mariadb` supplies optional project runtimes, and `brew services start mariadb` starts MariaDB. This alone does not configure GitDock's database account or guarantee database integration. SQLite projects may need additional tooling.

**Do not use bootstrap.sh on macOS.** It assumes apt, Linux service paths, and Linux MariaDB socket paths. macOS database provisioning must be configured separately. The presence of `/bin/bash` does not guarantee Linux-specific commands work on macOS.

Start with login, files, and a simple project. Check runtime logs before relying on advanced workflows. Keep the panel on loopback, the firewall enabled, and run trusted code only. See [README.md](README.md) for backup/update guidance and [HOWTO.md](HOWTO.md) for daily use.
