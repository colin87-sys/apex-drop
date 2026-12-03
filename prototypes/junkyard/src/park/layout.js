// Junkyard Jam park layout. Since park v2 (docs-plan/PLAN-v2.md) the data lives in src/park/layout/: the
// mountain itself in mountain.js, today's park as the Scrap Garden in garden.js, and one file per zone after
// that. This file re-exports the joined lists so every reader keeps one import path.
export * from './layout/index.js';
