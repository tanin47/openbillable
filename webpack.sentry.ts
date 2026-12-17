import { sentryWebpackPlugin } from '@sentry/webpack-plugin';

import { version } from './package.json';

export const sentryPlugins = () =>
  process.env.GLITCHTIP_AUTH_TOKEN
    ? [
        sentryWebpackPlugin({
          url: 'https://g.superintendent.app',
          org: 'tanin',
          project: 'opentasklog-2',
          authToken: process.env.GLITCHTIP_AUTH_TOKEN,
          telemetry: false,
          sourcemaps: { ignore: ['**/native_modules/**'] },
          release: { name: version, inject: false, setCommits: false },
        }),
      ]
    : [];
