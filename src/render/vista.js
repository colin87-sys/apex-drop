// Shared vista state: the boss scenery opens the valley (sinks the horizon ranges) on the run-in
// to a landmark jump so the far mountain stands clear, then closes it again after the landing.
export const vista = { open: 0 };

// Flight biome (plans/flight-paths): the camera-attached cloud sea and horizon ranges would float
// under the rider in the look-down, so the flight scenery fades them out over the ridge and back
// in after touchdown. Its own field: the boss scenery writes vista.open every frame.
export const flightSky = { hide: 0 };
