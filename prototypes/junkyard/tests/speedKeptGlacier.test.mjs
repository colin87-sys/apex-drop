// Feel pass S1 on Glacier (JJ_MAP=glacier): see tests/speedKept.mjs. Physics only: no Glacier geometry changes.
process.env.JJ_MAP = 'glacier';
const { speedKeptTests, casedTest, railKeepTests } = await import('./speedKept.mjs');

speedKeptTests({ lines: ['A', 'B', 'C', 'E', 'fall', 'sbx'] });
casedTest();
railKeepTests({ minPark: 0 });
