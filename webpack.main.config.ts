import { spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { DefinePlugin, IgnorePlugin } from 'webpack';
import type { Compiler, Configuration } from 'webpack';

import { rules } from './webpack.rules';

if (fs.existsSync(path.resolve(__dirname, '.env'))) process.loadEnvFile(path.resolve(__dirname, '.env'));

export const mainConfig: Configuration = {
  entry: {
    index: './src/main/index.ts',
    database: './src/database/index.ts',
    sqliteWorker: './src/database/sqliteWorker.ts',
  },
  output: {
    filename: '[name].cjs',
  },
  module: { rules },
  resolve: {
    extensions: ['.js', '.ts', '.json'],
  },
  externals: [],
  plugins: [
    new DefinePlugin({
      APTABASE_APP_KEY: JSON.stringify(process.env.APTABASE_APP_KEY ?? ''),
      SENTRY_ENVIRONMENT: JSON.stringify(process.env.SENTRY_ENVIRONMENT ?? 'development'),
    }),
  ],
};
