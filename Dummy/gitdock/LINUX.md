# Start GitDock on Linux

Ubuntu 24.04 / Debian-family Linux is the closest fit to the existing full-runtime implementation. Other distributions can launch the Node panel but need their own package and database setup. A fresh installation on your particular machine has not been tested here.

## 1. Basic panel

Install Node.js 22 or 24 LTS using the Linux instructions at https://nodejs.org/en/download. Confirm `node --version`. Ubuntu's default Node package may be older than the intended version.

Install Git, extract the ZIP, and enter its `gitdock` directory (adjust the path):

```bash
sudo apt-get update
sudo apt-get install -y git
cd ~/Downloads/gitdock-local/gitdock
GITDOCK_BIND=127.0.0.1 GITDOCK_SWEEP_MS=5000 node app/server.js
```

Open **http://localhost:3000**. First launch creates **admin** and prints a password; change it in Settings → Access. Keep the terminal open. Ctrl+C stops the panel. The panel itself does not require `npm install` or a database to show its login UI.

## 2. Optional full development runtimes (Ubuntu/Debian)

Stop the panel before setup. Install all packages below even if PHP is already installed; bootstrap only checks PHP before deciding whether to install its package list.

```bash
sudo apt-get update
sudo apt-get install -y git curl unzip zip openssl util-linux python3 php-cli php-sqlite3 php-mysql php-mbstring php-xml php-curl php-zip php-gd php-intl php-bcmath sqlite3 mariadb-server mariadb-client composer
sudo service mariadb start
bash bootstrap.sh
```

Run bootstrap from the GitDock directory. It provisions a development database account and writes sensitive connection settings to `data/mysql.json`; it does not start the panel. This script assumes Linux MariaDB paths and administrative access. Review it before using it on an existing database server. Never use production database credentials here.

Restart:

```bash
GITDOCK_BIND=127.0.0.1 GITDOCK_SWEEP_MS=5000 node app/server.js
```

Individual projects may require additional dependencies/extensions. App previews start using the panel's Run controls and normally use ports 8100–8399.

## 3. Starting another day

Enter the GitDock directory, start MariaDB if using it, and run the same Node command. Preserve `data/`. Re-enter your GitHub token after a restart.

Forgot your password? Stop the panel, run `node app/lib/auth.js passwd admin`, then restart and use the new password printed by that command.

## Verification and safety

`npm ci` installs test dependencies including Puppeteer and a browser download. `npm test` runs the core verification suites; browser tests may require extra Linux libraries. Tests create disposable accounts/projects; use a development installation. Live private GitHub workflows still need separate validation. `npm run test:external` downloads external projects for additional checks.

Run as your normal user, not root. Keep the listener on loopback and your firewall enabled. Project servers may listen on all interfaces. See [README.md](README.md) for limitations, updates, and backups.
