# GitDock

GitDock is a self-hosted, browser-based development workspace for managing project files, GitHub repositories, application previews, and development databases. Run the server on your computer, then work in your browser instead of using a terminal for routine tasks.

It is a trusted-team prototype, not a hardened public hosting platform. Application code runs on the host, not in isolated containers. Only run projects you trust.

## Start here

- [Windows: CMD, no Ubuntu](WINDOWS.md) — native Windows startup and login confirmed by the user on Windows 10.
- [macOS](MACOS.md) — native launch instructions; not tested on a Mac.
- [Linux](LINUX.md) — recommended for the full existing runtime implementation.
- [Daily use](HOWTO.md) — files, GitHub, previews, databases, and troubleshooting.

## Features

These are implemented capabilities, not a guarantee that every feature works on every OS. Linux is the implementation baseline. Windows startup/login are confirmed; Windows runtime/build/database operations and macOS remain to be verified.

### Projects and files
- Create/import projects and clone GitHub repositories; detect project types and use service manifests.
- Drive-style file manager with nested folders, an editor, previews, light/dark themes, and responsive layouts.
- Upload files, whole folders, or mixed batches; ZIP import. Choose current/main/new branch and root/new nested destination folder before uploading.
- Open files with a single click; double-click files/folders to enter selection mode. Folder selection includes descendants.
- Rename, move, copy, delete, and bulk-select files/folders; Actions menu provides an alternative to right-click.
- Download individual files and scoped folder/project ZIPs. Folder downloads retain their folder prefix and nested contents.
- Delete local projects with a type-name confirmation; this does not delete GitHub repositories.

### Git and GitHub
- Connect using a GitHub token; browse repositories and clone public/private repositories permitted by that token.
- Review changes, commit/publish, pull, push, create/switch branches, merge, work with pull requests, and inspect history/rollback controls.
- Copy tracked files/folders between your own personal GitHub repositories: originals remain unchanged, destination changes are local for review, and publication is manual.
- Explicit opt-in permits copying tracked secret/key files. Ignored and untracked files are excluded from cross-repository copying. Never publish real secrets inadvertently.
- Cross-repository copying is restricted to your own personal repositories, not arbitrary or organization-owned repositories.

### Applications and data
- Static, Node.js, PHP, and Laravel workflows, depending on installed runtimes and project configuration.
- Start/stop services, view logs, and open separate application preview ports (normally 8100–8399).
- Branch/PR preview workspaces with teardown controls.
- SQLite and MySQL/MariaDB development workflows, environment configuration, and database import/export controls where supported and configured.
- Background jobs and runtime diagnostics.

### Access and help
- Login-protected panel, generated first owner account, and team account/access controls; no public self-service signup.
- Settings, contextual information, and in-panel How to instructions.
- GitHub tokens are held in memory and must be entered again after a server restart.

## What is included

Application source (`app/`), verification scripts (`scripts/`), package metadata, Linux bootstrap, example manifest, `start.cmd`, and these guides. No sample projects, live accounts, tokens, database credentials, logs, or installed dependencies are shipped.

The panel uses Node built-ins; `npm install` is not needed just to start it. Imported applications have their own dependencies. `npm ci` installs development/test dependencies, including a browser download, and can consume substantial storage.

## Safety and backups

Keep the panel on `127.0.0.1`; do not forward its port to the internet. App preview servers may bind more broadly, so retain your firewall. LAN/team hosting needs separate security and network planning.

Keep and protect the entire `data/` folder. It contains projects, account configuration, and potentially secrets. Do not commit it to GitHub. Export MariaDB databases separately: their contents normally live outside this folder. Stop services before taking a consistent file backup.

## Known limits

- No complete native Windows/macOS compatibility pass yet; some commands use `/bin/bash`, Unix process handling, and Linux-specific database setup.
- Installing Git Bash or XAMPP does not automatically fix those assumptions.
- No bundled Docker environment, production isolation, or automatic backup system.
- ZIP generation can use server memory; downloads inside embedded browser frames can be restricted.
- Repository permissions and network conditions still govern GitHub operations. Automated cross-repo checks use mocked GitHub responses, not live private GitHub certification.

To update an existing installation, stop GitDock and back it up, then replace source/guide/launcher files only. Preserve `data/`. The archive does not contain a `data/` directory.
