// The chosen map's big text files (blob.js), listed once: realmap.js and blobsReady.js both preload them.
// the big data of a map is in text files next to its modules (blob.js), fetched here once for the chosen map (the page and the tile worker share the assets)
export const BLOB_FILES = {
  frozenwood: {
    'fw.heightfield': new URL('./layout/frozenwood/data/heightfield.b64.txt', import.meta.url), 'fw.features': new URL('./layout/frozenwood/data/features.b64.txt', import.meta.url),
    'fw.meshes': new URL('./layout/frozenwood/data/meshes.json', import.meta.url), 'fw.trees': new URL('./layout/frozenwood/data/trees.json', import.meta.url),
  },
};
