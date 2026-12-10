// Feel pass R1 (fun-research/FEEL_PASS_PLAN.md R1) on the Yard: the centred approach of tests/railCentred.mjs. Glacier:
// tests/railCentredGlacier.test.mjs. The list may only shrink.
import { railCentredTests } from './railCentred.mjs';

const CHAIN = 'chain: the start 9 m back sits on the previous rail of its gapTo chain (a test artefact; the chain is ridden from that rail)';
await railCentredTests({
  minRails: 170,
  exceptions: {
    P4: CHAIN, // at 0 m it locks P3
    P2: CHAIN, // at -0.5 m it locks P1
    R3b: CHAIN, // at -0.5 m it locks R3a
    YGR2: CHAIN, // the Siding chain: at 0 and +/- 0.5 m it locks YGR1
  },
});
