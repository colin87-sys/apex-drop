// The board clip pack, decoded once from the embedded module (src/vendor/apex/animBoardData.js, written by
// tools/embed-anim.mjs), so the page loads no .bin file. No three.js: the Node tests use it too.
import { ANIM_BOARD_INDEX, ANIM_BOARD_DATA } from '../vendor/apex/animBoardData.js';
import { decodePack, registerPack } from '../vendor/apex/library.js';

let pack = null;

/** The decoded board pack: { index, layout, clips: Map(name -> clip) }. */
export function boardPack() {
  if (pack) return pack;
  const s = atob(ANIM_BOARD_DATA);
  const u8 = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
  pack = decodePack(ANIM_BOARD_INDEX, new Int16Array(u8.buffer));
  registerPack('board', pack);
  return pack;
}
