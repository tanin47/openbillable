# OpenTasklog

[![Test (Mac)](https://github.com/tanin47/opentasklog/actions/workflows/test-mac.yml/badge.svg?branch=main)](https://github.com/tanin47/opentasklog/actions/workflows/test-mac.yml)
[![Test (Windows)](https://github.com/tanin47/opentasklog/actions/workflows/test-windows.yml/badge.svg?branch=main)](https://github.com/tanin47/opentasklog/actions/workflows/test-windows.yml)
[![Test (Linux)](https://github.com/tanin47/opentasklog/actions/workflows/test-linux.yml/badge.svg?branch=main)](https://github.com/tanin47/opentasklog/actions/workflows/test-linux.yml)
[![Release](https://img.shields.io/github/v/release/tanin47/opentasklog)](https://github.com/tanin47/opentasklog/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

OpenTasklog is a free, open-source, offline-first time tracker and invoicing desktop app for consultants and freelancers. It runs on Mac, Windows and Linux.

Your data lives in a local SQLite database on your machine. There's no account to sign up for and no server in between. To keep a copy in the cloud storage of your choice, such as Dropbox, Google Drive, OneDrive or iCloud Drive, OpenTasklog regularly writes a backup to a folder on your machine that the storage app syncs.

## Features

- **Time tracking**: organize work into projects and tasks, and start or stop a timer on any task. The running time shows in the status bar and the app badge.
- **Away detection**: when you step away from your computer with a timer running, OpenTasklog asks what to do with the idle time when you come back.
- **Invoicing**: turn completed tasks into invoices with from, to and PO number fields, reusing values from past invoices. A task can be split across several invoices.
- **PDF invoices**: export invoices as PDFs, with an optional logo.
- **Backups**: back up your data every 30 minutes while you work to a folder you choose, such as one synced by Google Drive, Dropbox, OneDrive or iCloud Drive. The latest 100 copies are kept, and any of them can be restored from Settings.
- **Export and import**: export all your data, including attachments, as a single JSON file, and import it on another computer. Backups use the same JSON format, so you can read them with other tools.
- **Mercury**: send invoices through [Mercury](https://mercury.com) with your own API key. The key is encrypted with your operating system's keychain.

More integrations, such as FreshBooks, QuickBooks Online, Xero, Zoho Invoice and Wave, and syncing through your own cloud storage are planned.

## Install

### Download a release

Download the installer for your system from the [latest GitHub release](https://github.com/tanin47/opentasklog/releases/latest):

- **Mac**: the `.dmg` for your Mac, `arm64` for Apple silicon or `x64` for Intel. Open it and drag OpenTasklog into Applications.
- **Windows**: `OpenTasklog-<version>-Setup.exe`.
- **Linux**: the `.deb` for Debian and Ubuntu, or the `.rpm` for Fedora and RHEL, for `x64` or `arm64`.

On Mac and Windows, OpenTasklog updates itself when a new release comes out. On Linux, it doesn't update itself: it tells you when a new release is out, and you download and install the new `.deb` or `.rpm` yourself.

### Mac App Store

Coming soon.

## Development

See [DEVELOP.md](DEVELOP.md) for how to run the app locally and run the tests.

## License

[MIT](LICENSE)
