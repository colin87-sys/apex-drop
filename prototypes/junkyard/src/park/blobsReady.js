// Side-effect import for every module that reads a blob synchronously: evaluation waits here until the chosen map's blob files are fetched (see blob.js).
import { MAP_ID } from './map.js';
import { loadBlobs } from './blob.js';
import { BLOB_FILES, workerBlobs } from './blobFiles.js';
await loadBlobs(workerBlobs(BLOB_FILES[MAP_ID] || {}));
