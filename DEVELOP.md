# Developing OpenBillable

OpenBillable is an [Electron](https://www.electronjs.org) app built with [Electron Forge](https://www.electronforge.io) and webpack. The UI is written in [Svelte 5](https://svelte.dev) with [Tailwind CSS](https://tailwindcss.com) and [daisyUI](https://daisyui.com). Data is stored in SQLite through Node's built-in `node:sqlite`.

## Prerequisites

- [Node.js](https://nodejs.org) 26 (the version CI uses)
- npm

Install the dependencies:

```sh
npm install
```

## Project layout

| Path | What's in it |
| --- | --- |
| `src/main` | The Electron main process: database, API, idle monitor, PDF export and integrations such as Mercury |
| `src/preload.ts` | The bridge that exposes the main-process API to the renderer |
| `src/renderer` | The Svelte UI |
| `src/shared` | Types and formatting shared by the main process and the renderer |
| `test/specs` | End-to-end tests |
| `test/pageobjects` | Page objects used by the tests |
| `forge.config.ts` | Packaging, signing and installer configuration |

## Running the app

```sh
npm start
```

This starts the app with webpack in watch mode. Changes to the renderer reload the window; type `rs` in the terminal to restart the main process.

By default the app stores its data in Electron's `userData` folder, which is named after `name` in `package.json`:

| OS | Database |
| --- | --- |
| Mac | `~/Library/Application Support/openbillable/openbillable.sqlite` |
| Windows | `%APPDATA%\openbillable\openbillable.sqlite` |
| Linux | `~/.config/openbillable/openbillable.sqlite` |

The Mercury settings are saved next to it in `integrations.json`. To use a different database, pass `--db`:

```sh
npm start -- -- --db=/path/to/test.sqlite
npm start -- -- --db=:memory:
```

`:memory:` starts with an empty database that's thrown away when the app quits.

## Type checking

```sh
npm run typecheck
```

## Running the tests

The tests are end-to-end tests written with [WebdriverIO](https://webdriver.io) and Jasmine. They drive the packaged app in `out/`, each with an in-memory database, so package the app first whenever the code changes:

```sh
npm run package
```

Run a single spec file:

```sh
npx wdio run ./wdio.conf.ts --spec test/specs/tasks.e2e.ts
```

Run a single test by name:

```sh
npx wdio run ./wdio.conf.ts --spec test/specs/tasks.e2e.ts --jasmineOpts.grep "<test name>"
```

Run the whole suite:

```sh
npm run wdio
```

The full suite is slow. CI runs it on Mac, Windows and Linux for every pull request, split into 6 shards, so locally it's usually enough to run the specs related to your change.

Screenshots of failed tests are saved in `.wdio/screenshots`.

On Linux without a display, run the tests under Xvfb:

```sh
xvfb-run -a --server-args="-screen 0 1920x1080x24" npm run wdio
```

## Building installers

```sh
npm run make
```

This builds unsigned installers for the current platform into `out/make`. Signed and notarized builds for releases are produced by the [Release](.github/workflows/release.yml) workflow when a GitHub release is created. The release tag must match the version in `package.json` (e.g. `v0.1.0`).

## Updates

The direct-download builds for Mac and Windows update themselves through [update.electronjs.org](https://github.com/electron/update.electronjs.org), which serves the assets of this repo's GitHub releases. The app checks for an update at launch and then every hour, downloads it in the background, and asks to restart when it's ready.

- Only the latest published release is offered. Drafts and pre-releases are skipped, so a pre-release is a safe way to try a build before users get it.
- Mac updates use the signed `.zip` in the release, and Windows updates use the `RELEASES` file and `.nupkg`. Keep uploading them.
- Updates are turned off in the Mac App Store build, in Linux builds, when running with `npm start`, and in tests.
