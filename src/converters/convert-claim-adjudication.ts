// Copyright 2026 Conéctate Soluciones y Aplicaciones SL under the Apache License, Version 2.0.
import { isPlainObject, type FhirResource } from './convert-shared.js'

type ClaimCorrelation = Readonly<{ claim: string; patient: string; insurer: string }>
type AdjudicationTotal = Readonly<{
  category: Record<string, unknown>
  amount: Readonly<{ value: number; currency: string }>
}>

/** Extracts reported financial totals from an authenticated payer's final ClaimResponse. */
export function correlateCompletedClaimAdjudication(
  expected: ClaimCorrelation,
  response: FhirResource,
): ClaimCorrelation & Readonly<{ totals: readonly AdjudicationTotal[] }> {
  if (response.resourceType !== 'ClaimResponse' || response.status !== 'active' ||
      response.use !== 'claim' || response.outcome !== 'complete') {
    throw new TypeError('Expected an active completed claim adjudication')
  }
  if (!matchesReference(response.request, expected.claim) ||
      !matchesReference(response.patient, expected.patient) ||
      !matchesReference(response.insurer, expected.insurer)) {
    throw new TypeError('Claim adjudication correlation failed')
  }
  if (!Array.isArray(response.total) || response.total.length === 0) {
    throw new TypeError('Claim adjudication requires payer-reported totals')
  }
  return { ...expected, totals: response.total.map(readAdjudicationTotal) }
}

function matchesReference(resource: unknown, expected: string): boolean {
  return Boolean(expected.trim()) && isPlainObject(resource) && resource.reference === expected
}

function readAdjudicationTotal(value: unknown): AdjudicationTotal {
  if (!isPlainObject(value) || !isPlainObject(value.category) || !isPlainObject(value.amount)) {
    throw new TypeError('Invalid claim adjudication total')
  }
  const { category, amount } = value
  if (!Array.isArray(category.coding) || !category.coding.some(coding => isPlainObject(coding) &&
      typeof coding.system === 'string' && coding.system.trim() && typeof coding.code === 'string' && coding.code.trim()) ||
      typeof amount.value !== 'number' || !Number.isFinite(amount.value) ||
      typeof amount.currency !== 'string' || !/^[A-Z]{3}$/.test(amount.currency)) {
    throw new TypeError('Invalid claim adjudication total')
  }
  return { category, amount: { value: amount.value, currency: amount.currency } }
}
