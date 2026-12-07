// Crouch-pop plan 4.2 on the frozenwood map (tests/crouchLaw.lib.mjs)
process.env.JJ_MAP = 'frozenwood';
const { crouchLaw } = await import('./crouchLaw.lib.mjs');
crouchLaw('frozenwood', { braking: !!1 });
