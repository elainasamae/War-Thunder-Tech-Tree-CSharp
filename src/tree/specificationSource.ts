export function hasAircraftFlightPerformance(data: Record<string, unknown>) {
  return ['maximum_speed', 'climb_rate', 'turn_time', 'max_altitude', 'takeoff_run'].some((key) => data[key] != null);
}

