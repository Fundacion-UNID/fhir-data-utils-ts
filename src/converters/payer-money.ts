/** Scale payer money in the configured currency without rounding. */
export function exactPayerMinorUnits(value: number, minorUnitDigits: number): number {
  if (!Number.isInteger(minorUnitDigits) || minorUnitDigits < 0 || minorUnitDigits > 3) {
    throw new TypeError('Invalid payer currency precision')
  }
  const parts = /^(\d+)(?:\.(\d+))?$/u.exec(String(value))
  const fraction = parts?.[2] ?? ''
  if (!parts || fraction.length > minorUnitDigits) throw new TypeError('The payer amount exceeds the supported precision')
  const result = Number(parts[1] + fraction.padEnd(minorUnitDigits, '0'))
  if (!Number.isSafeInteger(result)) throw new TypeError('The payer amount exceeds the supported precision')
  return result
}
