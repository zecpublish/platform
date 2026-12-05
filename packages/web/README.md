# Zpublish web

The Next.js board and the ZKool indexer share a SQLite database. See the [project setup](../../README.md#run-the-memo-board) for regtest, production Compose, memo formats, tests, and Loom previews.

## Feed benchmark

From this directory, install the benchmark browser once with `npx playwright-core install chromium`. Run `npm run build` and then `npm run bench:feed`.

The benchmark starts a production server on loopback with a temporary SQLite database containing 1,000 posts, 200 replies and 40 pending memos. It expands the composer and pending list, loads all 50 pages, then measures a forward and reverse scroll over 180 animation frames. Each run reports the peak number of mounted top-level rows, visible gaps, the 95th-percentile frame interval and the number of intervals over 33.4ms. Desktop and mobile viewport sizes run three times each. Use `BENCH_RUNS` to change the repetition count or `BENCH_PORT` to change the default port of 3218.
