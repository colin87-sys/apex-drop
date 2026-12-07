// Crouch-pop plan 4.2 on the glacier map (tests/crouchLaw.lib.mjs)
process.env.JJ_MAP = 'glacier';
const { crouchLaw } = await import('./crouchLaw.lib.mjs');
crouchLaw('glacier', { braking: !!0 });
