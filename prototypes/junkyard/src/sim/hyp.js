// Perf plan v2-perf2, stage 3.4: Math.hypot allocates in V8 (it is variadic: about 31 KB a fixed step on the main
// line). hyp has a fixed arity, so it does not. sqrt(a^2 + b^2 [+ c^2]) can differ from Math.hypot in the last bit;
// the ride fixtures were compared before and after (see the commit).
export const hyp = (a, b, c = 0) => Math.sqrt(a * a + b * b + c * c);
