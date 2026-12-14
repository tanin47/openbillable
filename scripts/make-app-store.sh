#!/bin/sh
set -e

APP_STORE=1 SIGN=1 npx electron-forge package --platform=mas --arch=universal

productbuild \
  --component out/OpenTasklog-mas-universal/OpenTasklog.app /Applications \
  --sign "3rd Party Mac Developer Installer: Tanin Na Nakorn (S6482XAL5E)" \
  out/OpenTasklog.pkg
