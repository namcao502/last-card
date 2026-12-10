import { cloudflareTest } from '@cloudflare/vitest-plugin';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: '../wrangler.jsonc' },
      // Tests mint unsigned Auth-emulator tokens; production keeps AUTH_EMULATOR "false".
      miniflare: { bindings: { AUTH_EMULATOR: 'true' } },
    }),
  ],
  test: { include: ['test/**/*.test.ts'] },
});
