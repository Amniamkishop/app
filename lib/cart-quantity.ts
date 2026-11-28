export function clampCartQuantity(value: unknown, stock: number): number {
  const maximum = Number.isSafeInteger(stock) && stock > 0 ? stock : 0;
  if (!maximum) return 0;
  const quantity = typeof value === "number" && Number.isSafeInteger(value) ? value : 1;
  return Math.min(maximum, Math.max(1, quantity));
}
