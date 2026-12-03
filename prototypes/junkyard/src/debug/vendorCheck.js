// Decodes the embedded clip pack through the vendored game code and samples a clip, to prove the copies work.
import { sampleClip } from '../vendor/apex/library.js';
import { Pose } from '../vendor/apex/pose.js';
import { boardPack } from '../render/animPack.js';

export async function vendorCheck() {
  const out = { ok: false };
  try {
    const pack = boardPack();
    out.clips = pack.clips.size;
    out.bones = pack.layout.nb;
    out.fps = pack.index.fps;
    const pose = new Pose(pack.layout);
    sampleClip(pack.clips.get('board_ride'), 0.3, pose);
    out.sampled = Array.from(pose.getQ('hips')).every(Number.isFinite);
    out.ok = out.clips === 40 && out.bones === 22 && out.sampled;
  } catch (e) {
    out.error = String(e && e.stack || e);
  }
  console.log('[vendor]', JSON.stringify(out));
  return out;
}
