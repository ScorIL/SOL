import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

const apiDir = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  resolve: {
    alias: {
      '@sol/shared': path.resolve(apiDir, '../../packages/shared/src/index.ts'),
    },
  },
  test: {
    // Multiple files run migrations against the same Postgres; prevent parallel DDL.
    fileParallelism: false,
    environment: 'node',
    include: ['test/**/*.test.ts'],
    testTimeout: 30_000,
    // DB integration tests share one Postgres; avoid cross-file deadlocks.
    sequence: { concurrent: false },
    maxThreads: 1,
    minThreads: 1,
  },
})
