export const sandbox = 'sandbox';
export const sandboxKey = 'system-design-tycoon.sandbox';
export const sandboxFields = {
  baseline: { min: 100, max: 15000, value: 3200 },
  burst: { min: 100, max: 20000, value: 4600 },
  writes: { min: 1, max: 99, value: 10 },
  budget: { min: 150, max: 5000, value: 500 },
};

export function sandboxSettings(values) {
  if (!values || !Object.entries(sandboxFields).every(([key, { min, max }]) =>
    Number.isInteger(values[key]) && values[key] >= min && values[key] <= max)) return null;
  const { baseline, burst, writes, budget } = values;
  return { baseline, burst, writeFraction: writes / 100, budget, splitTargets: true };
}

export const sandboxDefaults = sandboxSettings(Object.fromEntries(Object.entries(sandboxFields).map(([key, spec]) => [key, spec.value])));
