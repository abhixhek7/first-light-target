import { expect, it, vi } from 'vitest';
import '../benchmarks/performance/add.bench.ts';
import { benchmarks, do_not_optimize } from '../benchmarks/performance/harness.ts';

vi.mock(import('../benchmarks/performance/harness.ts'), async importOriginal => ({
  ...(await importOriginal()),
  do_not_optimize: vi.fn(),
}));

it('registers both add benchmarks and produces matching sums', () => {
  expect(benchmarks.map(({ group, name }) => [group, name])).toEqual([
    ['add function benchmark', 'es-toolkit/compat/add'],
    ['add function benchmark', 'lodash/add'],
  ]);

  const sink = vi.mocked(do_not_optimize);
  const [toolkit, lodash] = benchmarks.map(({ fn }) => {
    sink.mockClear();
    fn();
    return sink.mock.calls.map(([value]) => value);
  });

  expect(toolkit).toEqual([5, -6, Number.NaN, Number.NaN, Number.NaN]);
  expect(lodash).toEqual(toolkit);
});
