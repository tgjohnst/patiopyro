import { describe, expect, it } from 'vitest';
import { createDemoShow } from '../model/demo';
import { flatAddressId } from '../model/addressing';
import type { Show } from '../model/schema';
import { buildEmatchLabels, buildModuleLabels, moduleCuesText } from './labels';
import { computeTiming } from './timing';

const demo = () => createDemoShow();
const mod = (show: Show, name: string) => show.firing.modules.find((m) => m.name === name)!;

describe('module labels', () => {
  it('labels each terminal of a 4-cue module with its cue and district', () => {
    const show = demo();
    const m2 = buildModuleLabels(show).find((l) => l.name === 'M2')!;
    expect(m2.pins).toEqual([
      { pin: 1, main: '5', sub: '2-1' },
      { pin: 2, main: '6', sub: '2-2' },
      { pin: 3, main: '7', sub: '2-3' },
      { pin: 4, main: '8', sub: '2-4' },
    ]);
    expect(m2.cues).toBe('Cues 5–8 (2-1 to 2-4)');
  });

  it('gives larger modules a range, or a list when pin overrides leave gaps', () => {
    const show = demo();
    const m = mod(show, 'M1');
    m.cueCount = 12;
    expect(buildModuleLabels(show).find((l) => l.name === 'M1')!.pins).toBeNull();
    expect(moduleCuesText(show, m.id)).toBe('Cues 1–12 (1-1 to 3-4)');
    m.cueCount = 6;
    m.pinOverrides = { '6': flatAddressId(20) };
    expect(moduleCuesText(show, m.id)).toBe('Cues 1 (1-1), 2 (1-2), 3 (1-3), 4 (1-4), 5 (2-1), 20 (5-4)');
  });

  it('leaves districts out when the remote has none', () => {
    const show = demo();
    show.firing.controller.cuesPerDistrict = 0;
    expect(moduleCuesText(show, mod(show, 'M3').id)).toBe('Cues 9–12');
    expect(buildModuleLabels(show).find((l) => l.name === 'M3')!.pins![0]).toEqual({ pin: 1, main: '9', sub: null });
  });

  it('groups cues by channel on channel systems', () => {
    const show = demo();
    show.firing.controller.addressing = 'channels';
    const m = mod(show, 'M1');
    m.cueCount = 12;
    m.bankChannels = [3, 4];
    expect(moduleCuesText(show, m.id)).toBe('Cues Ch 3: 1–6 · Ch 4: 1–6');
  });
});

describe('e-match labels', () => {
  it('has one label per igniter, with its cue, position and first firework', () => {
    const show = demo();
    const labels = buildEmatchLabels(show, computeTiming(show));
    expect(labels).toHaveLength(show.fuseNodes.filter((n) => n.kind === 'igniter').length);
    expect(labels[0]).toMatchObject({ moduleName: 'M1', cue: 'Cue 1 (1-1)', firework: 'Night Owl' });
    expect(labels[0].positionName).toBe(show.positions[0].name);
    // Sorted by module, then pin.
    expect(labels.map((l) => l.moduleName)).toEqual([...labels.map((l) => l.moduleName)].sort());
  });

  it('counts the rest of a fuse chain as "more"', () => {
    const show = demo();
    const labels = buildEmatchLabels(show, computeTiming(show));
    // Night Owl's exit fuse lights the Willow cake.
    expect(labels[0]).toMatchObject({ firework: 'Night Owl', more: 1 });
    // A rack row: the first shell, then the two chained after it.
    expect(labels[1]).toMatchObject({ cue: 'Cue 2 (1-2)', firework: 'Red Peony Canister', more: 2 });
  });

  it('still names fireworks without timing', () => {
    const show = demo();
    expect(buildEmatchLabels(show, null)[0].firework).toBe('Night Owl');
  });
});
