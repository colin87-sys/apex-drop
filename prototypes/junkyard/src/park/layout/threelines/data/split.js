// PEAK PARK and MAPLE & PETROV are cut from THREE LINES (tools/threelines/split.mjs, docs-plan/MAP_SPLIT_STREAMING.md): the chosen map's cut, or null on
// THREE LINES itself. The blob files (park/blobFiles.js) already point at the cut's files; this gives the sizes and the heightfield frame that go with them.
import { MAP_ID } from '../../../map.js';
import { SPLIT } from './split.meta.js';

export const SPLIT_MAP = SPLIT.maps[MAP_ID] || null;
