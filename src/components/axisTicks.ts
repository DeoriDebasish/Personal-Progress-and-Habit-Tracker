/** Round numbers for an axis, from below the lowest value to above the highest, in steps of 1, 2 or 5 (or 10, 20, 50...). */
export function axisTicks(low: number, high: number, steps = 4): number[] {
  const rough = (high - low) / steps;
  const size = rough > 1 ? 10 ** Math.floor(Math.log10(rough)) : 1;
  const step = [1, 2, 5, 10].find(times => times * size >= rough)! * size;
  const ticks = [Math.floor(low / step) * step];
  do ticks.push(ticks.at(-1)! + step);
  while (ticks.at(-1)! < high);
  return ticks;
}
