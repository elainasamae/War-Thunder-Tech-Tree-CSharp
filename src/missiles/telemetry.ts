import { atmosphere, motor, thrustMultiplier, type Flight, type Sample } from './physics';
import { attitudeAngles, unit } from './aerodynamics';

/**
 * The simulation ends in the time step in which the missile comes inside the radius of its proximity
 * fuze, or within 3 m of the target without one. How close it would have come after that is not known;
 * where in the step it was noticed says nothing. So a hit has no closest distance, only this limit.
 */
export function hitWithin(flight: Pick<Flight, 'outcome' | 'reason' | 'missile'>): number | undefined {
  if (flight.outcome !== 'hit') return undefined;
  return flight.reason.startsWith('命中：近炸引信') ? flight.missile.rocket.proximityFuse?.radius : 3;
}

// Match the displayed marker to playback time, including non-uniform final samples.
export function sampleAtTime(flight: Flight, time: number): Sample | null {
  const samples = flight.samples;
  if (!samples.length) return null;
  if (time <= samples[0].t) return samples[0];
  const last = samples[samples.length - 1];
  if (time >= last.t) return last;
  let low = 0,
    high = samples.length - 1;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (samples[middle].t <= time) low = middle;
    else high = middle;
  }
  const a = samples[low],
    b = samples[high];
  const fraction = (time - a.t) / (b.t - a.t);
  const sample = { ...a };
  for (const key of Object.keys(a) as (keyof Sample)[])
    sample[key] = a[key] + (b[key] - a[key]) * fraction;
  // A motor stage switches instantaneously; do not smooth its thrust at a boundary.
  const currentMotor = motor(flight.missile.rocket, time, flight.ignitions);
  sample.thrust = currentMotor.thrust * thrustMultiplier(flight.missile.rocket, atmosphere(sample.y));
  sample.mass = currentMotor.mass;
  sample.distance = Math.hypot(sample.tx - sample.x, sample.ty - sample.y, sample.tz - sample.z);
  const velocity: [number, number, number] = [sample.velocityX, sample.velocityY, sample.velocityZ];
  const body = unit([sample.bodyX, sample.bodyY, sample.bodyZ]);
  [sample.bodyX, sample.bodyY, sample.bodyZ] = body;
  Object.assign(sample, attitudeAngles(velocity, body));
  sample.speed = Math.hypot(...velocity) * 3.6;
  sample.flightPathAngle =
    (Math.atan2(velocity[1], Math.hypot(velocity[0], velocity[2])) * 180) / Math.PI;
  return sample;
}
