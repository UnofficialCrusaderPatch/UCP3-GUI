import Option from '../structs/option';

export type JSType = {
  undefined: undefined;
  object: object;
  boolean: boolean;
  number: number;
  bigint: bigint;
  string: string;
  symbol: symbol;
  // eslint-disable-next-line @typescript-eslint/ban-types
  function: Function;
};

export function getPropertyIfExistsAndTypeOf<
  T extends Exclude<keyof JSType, 'undefined'>,
>(
  object: Record<string, unknown>,
  property: string,
  type: T,
): Option<JSType[T]> {
  // eslint-disable-next-line valid-typeof
  return object[property] !== undefined && typeof object[property] === type
    ? Option.of(object[property] as JSType[T])
    : Option.ofEmpty();
}

// source: https://stackoverflow.com/a/51250818
export function createSplitRange(left: number, right: number, parts: number) {
  const internParts = Math.round(parts);
  if (internParts < 1) {
    return [];
  }
  switch (internParts) {
    case 1:
      return [left];
    case 2:
      return [left, right];
    default: {
      const result = [];
      const delta = (right - left) / (internParts - 1);
      let runValue = left;
      // eslint-disable-next-line no-plusplus
      for (let index = 0; index < internParts - 1; ++index) {
        result.push(runValue);
        runValue += delta;
      }
      result.push(right);
      return result;
    }
  }
}

// https://www.sitepoint.com/delay-sleep-pause-wait/
export async function sleep(ms: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Runs `steps` to the end, letting the window draw after about 8 ms of work.
 * Resolves undefined when `signal` aborted first.
 */
export async function runBetweenFrames<T>(
  steps: Generator<void, T>,
  signal?: AbortSignal,
) {
  let slice = performance.now();
  let step = steps.next();
  while (!step.done) {
    if (performance.now() - slice > 8) {
      // eslint-disable-next-line no-await-in-loop
      await sleep(0);
      if (signal?.aborted) return undefined;
      slice = performance.now();
    }
    step = steps.next();
  }
  return step.value;
}
