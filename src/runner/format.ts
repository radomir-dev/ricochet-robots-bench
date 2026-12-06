/** Below this a difference is not worth a reader's attention. */
export const WORTH_SHOWING = 1.05;

/** A multiple, at the precision that matters: one decimal until it stops mattering. */
export function formatRatio(ratio: number): string {
  return ratio >= 10 ? `${Math.round(ratio)}×` : `${ratio.toFixed(1)}×`;
}
