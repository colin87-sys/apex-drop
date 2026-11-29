// APEX DROP — which toy part files a rider outfit uses. Themes map here as their toy parts land;
// anything not mapped yet falls back to the base helmet / hoodie / cargo / boots.
export const TOY_BASE_PATH = './assets/toy/';

export const TOY_BASE_PARTS = {
  head: 'toy_head_base.glb',
  top: 'toy_top_hoodie.glb',
  bottom: 'toy_bottom_cargo.glb',
  feet: 'toy_feet_boots.glb',
};

/** Catalogue piece id -> toy file, filled in as each theme is built. */
export const TOY_PIECE_FILES = {};

export function toyPartsForOutfit(outfit = {}) {
  const pick = (slot, id) => TOY_BASE_PATH + (TOY_PIECE_FILES[id] || TOY_BASE_PARTS[slot]);
  return [pick('head', outfit.head), pick('top', outfit.top), pick('bottom', outfit.bottom), pick('feet', outfit.feet)];
}
