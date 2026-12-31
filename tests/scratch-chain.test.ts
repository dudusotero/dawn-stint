import { it } from 'vitest';
import { createRace, stepRace } from '../src/core/race';
import { createRoadPath } from '../src/core/road-path';
it('search', () => {
  const out: string[] = [];
  const day = Number(process.env.DAY ?? 1);
  for (let seed = Number(process.env.FROM ?? 1); seed <= Number(process.env.TO ?? 400); seed++) {
    const path = createRoadPath(seed);
    let race = createRace(seed, { ...(day > 1 && { startDay: day, path }), target: 1 });
    const end = race.tick + Number(process.env.TICKS ?? 4000);
    let best = 0;
    let at = 0;
    const links: number[] = [];
    while (race.tick < end && race.result === null) {
      const b = race;
      race = stepRace(race, { steer: 0, brake: false }, path);
      const c = race.close!;
      if (c.passes > b.close!.passes) links.push(race.tick);
      if (c.chain.length > best) {
        best = c.chain.length;
        at = race.tick;
      }
    }
    if (best >= Number(process.env.MIN ?? 2))
      out.push(`seed ${seed}: chain ${best} at ${at} links ${links.join(',')}`);
  }
  console.log(out.join('\n'));
}, 3_600_000);
