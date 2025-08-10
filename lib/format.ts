export function formatCr(value: number) {
  // Format in ₹ Crores with 2 decimals
  return `₹ ${value.toFixed(2)} Cr`
}

export function parseCr(input: string) {
  // Accepts numbers like 1, 1.25, "1.25", trims spaces
  const n = Number(String(input).trim())
  if (Number.isNaN(n) || n < 0) return null
  return n
}
