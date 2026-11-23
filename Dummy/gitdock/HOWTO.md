# Using GitDock

For installation, choose [Windows](WINDOWS.md), [macOS](MACOS.md), or [Linux](LINUX.md). For scope and platform limitations, see [README.md](README.md). The panel also includes contextual information and an in-panel How to guide.

## 1. Sign in and connect GitHub

Use the generated first-start admin password and immediately change it under Settings → Access. Add only trusted teammates through the access controls; this is not a public signup service.

In Settings → GitHub, enter a token with access to the repositories you need. Fine-grained tokens generally need Contents read/write to publish and Pull requests read/write for PR actions; workflow changes can require additional permission. Organization policies may require authorization. A 403 usually means insufficient permissions, policy restrictions, or wrong repository access—not necessarily a broken clone feature.

Tokens are memory-only; re-enter them after restarting. Never include them in screenshots or published files.

## 2. Create or clone a project

Use Projects to create/import or clone a repository. Check the job log if cloning is still running. Select the project to open its file manager. Nothing is preloaded in this distribution.

## 3. Work with files

- Single-click to open a file or expand a folder. Double-click a file/folder to enter selection mode; folder selection includes descendants.
- Drag files or whole folders into the upload area, or use file/folder pickers. Mixed loose files and folders can share one queue.
- Before upload, choose the current branch, main, or a new branch, then the root or a new destination folder. Nested folder names are supported.
- Use the editor to make and save changes. Use selection mode for bulk move/copy/delete.
- Right-click or use Actions for available operations; Close dismisses the menu.
- Download a file directly or a folder as a ZIP. Folder archives include that folder and its nested contents, not the entire project.

Large uploads remain subject to network, memory, and GitHub limits. GitHub normally blocks ordinary Git files above 100 MiB; use an appropriate large-file workflow instead. Embedded browser frames can restrict downloads—use the supplied download link or open the panel directly in a browser tab.

## 4. Review and publish

Select/create a branch before editing. Review changes and commit/publish intentionally. Use Pull to bring down remote work; review conflicts rather than overwriting blindly. Use merge/PR controls for combining branches and history/rollback controls only after checking the target commit and any uncommitted work. Push/Publish changes GitHub; local edits alone do not.

## 5. Copy between your own repositories

Choose source files/folders and the cross-repository copy action. Select another of your own personal repositories, a destination branch, and destination folder. Review the local destination changes, then Publish when ready. Source files remain unchanged and there is no automatic push.

Only tracked source files are included; ignored/untracked files are excluded. Tracked secret/key paths require explicit consent. This checkbox is not a safety guarantee: review content carefully and never publish real credentials accidentally. Destination collisions or ignored paths can require correction before copying.

## 6. Run and preview

Use project detection/manifest settings to select services, then Run. Check logs for missing dependencies, incorrect commands, or occupied ports. App previews are separate from the panel's port 3000 and normally use 8100–8399. Branch/PR preview controls create separate preview workspaces; tear them down when no longer needed.

Windows panel startup/login are confirmed, but native Windows runtime/build supervision is not fully validated. macOS is untested. Linux has the closest match to the current implementation. A missing `/bin/bash` on Windows is a compatibility gap, not an instruction to install Ubuntu just to log in.

## 7. Environment and databases

Supply project environment variables/.env as needed. Do not commit secret values. Configure SQLite or a development MySQL/MariaDB connection before using database controls. Import only trusted dumps into the intended development database; dumps can execute SQL and overwrite data. Export backups before destructive changes.

Linux bootstrap provisions the local development database account. Windows/macOS do not have equivalent automated database provisioning in this release. Installing a database server alone does not configure this integration.

## 8. Delete and back up

File/folder deletion removes local content; Git may allow recovery of previously committed files, but untracked data may be unrecoverable. Project deletion is a hard local delete requiring the project name. It does not delete the GitHub remote. Back up first.

Protect the entire `data/` directory and export MariaDB databases separately. Preserve `data/` when updating application source. Keep terminal logs private if they contain passwords or project output.

## 9. Troubleshooting

- Panel unavailable: keep its terminal open and check its startup log; avoid launching two copies on port 3000.
- Existing account missing: check that you started the intended extracted copy, not a new folder with separate data.
- GitHub access fails after restart: re-enter the token and verify its permissions.
- Project refuses to run: inspect logs and installed runtimes; verify platform compatibility.
- UI looks stale after update: refresh the browser; backend changes require a server restart.
- Missing password: follow the reset command in your operating-system guide.

Run only trusted code. Authentication is not container isolation; this release is not ready to expose directly to the public internet.
