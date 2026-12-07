// Crouch-pop plan 4.2 on the indy540 map (tests/crouchLaw.lib.mjs)
process.env.JJ_MAP = 'indy540';
const { crouchLaw } = await import('./crouchLaw.lib.mjs');
crouchLaw('indy540', { braking: !!0 });
