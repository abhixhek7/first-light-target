import { defineConfig } from 'vitest/config';
import packageJson from './package.json';

export default defineConfig({
  test: {
    name: packageJson.name,
    exclude: ['./benchmarks/**/*', './tests/types/**/*', '.yarn/**/*'],
    coverage: {
      provider: 'istanbul',
      include: [
        '.github/scripts/stage4-candidate.mjs',
        'src/**/*',
        'benchmarks/performance/add.bench.ts',
        'benchmarks/performance/harness.ts',
      ],
      exclude: ['src/**/*.spec.ts'],
      reporter: ['lcov', 'text-summary'],
    },
    watch: false,
    deps: {
      optimizer: {
        ssr: {
          enabled: true,
          include: ['es-toolkit', 'es-toolkit/compat'],
        },
      },
    },
  },
});
