export function clampInteger(value: number, min = 0, max = Number.MAX_SAFE_INTEGER) {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function divideHalfUp(numerator: number, denominator: number): number {
  if (denominator <= 0) throw new Error("O divisor precisa ser positivo.");
  if (numerator < 0) return -divideHalfUp(-numerator, denominator);
  return Math.floor((numerator + Math.floor(denominator / 2)) / denominator);
}

export function percentOf(cents: number, basisPoints: number) {
  return divideHalfUp(clampInteger(cents) * clampInteger(basisPoints, 0, 100_000), 10_000);
}

export function ratioToBasisPoints(numerator: number, denominator: number) {
  if (denominator <= 0) return 0;
  return divideHalfUp(numerator * 10_000, denominator);
}

export function reaisToCents(value: number) {
  if (!Number.isFinite(value)) return 0;
  return clampInteger(value * 100);
}

export function centsToReais(cents: number) {
  return clampInteger(cents) / 100;
}
