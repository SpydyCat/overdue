import { defineConfig } from 'vitest/config';

// Several tests generate hundreds of buildings; with every file running in parallel they can pass
// the default 5 s per test on a busy machine without anything being wrong.
export default defineConfig({
  test: {
    testTimeout: 20000,
  },
});
