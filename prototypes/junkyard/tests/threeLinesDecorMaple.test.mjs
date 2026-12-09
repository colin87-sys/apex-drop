// maplepetrov: every built record is drawn where it stands (tests/threeLinesDecor.lib.mjs)
import test from 'node:test';
import { checkDecor } from './threeLinesDecor.lib.mjs';
test('maplepetrov: the built scenery (houses, eagles, flags, rocks, decks) is drawn', async () => { await checkDecor('maplepetrov'); });
