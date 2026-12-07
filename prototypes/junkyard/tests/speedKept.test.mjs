// Feel pass S1 on the Yard (map junkyard): see tests/speedKept.mjs. Glacier: tests/speedKeptGlacier.test.mjs.
import { speedKeptTests, railKeepTests } from './speedKept.mjs';

speedKeptTests({ lines: ['main', 'yard', 'courts'] });
railKeepTests({ minPark: 20 });
