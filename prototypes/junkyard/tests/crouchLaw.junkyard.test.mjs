// Crouch-pop plan 4.2 on the junkyard map (tests/crouchLaw.lib.mjs)
process.env.JJ_MAP = 'junkyard';
const { crouchLaw } = await import('./crouchLaw.lib.mjs');
crouchLaw('junkyard', { braking: !!1 });
