// The Glacier's meshes at runtime: its data/meshes.js bound to the shared real-map module (layout/real/meshes.js).
import { MESHES, PATCHES } from './data/meshes.js';
import { makeMeshes } from '../real/meshes.js';

export const { decodeMesh, instanceTriangles, recordTriangles, patchSurfaceOf } = makeMeshes({ MESHES, PATCHES });
