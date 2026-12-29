// Copyright 2026 Conéctate Soluciones y Aplicaciones SL under the Apache License, Version 2.0.
import { isPlainObject, type FhirResource } from './convert-shared.js'
import { exactPayerMinorUnits } from './payer-money.js'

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

type AdjudicationCoding = Readonly<{system: string; code: string}>
type PayerResponsibilityProfile = Readonly<{
  insurer: string
  currency: string
  patient: AdjudicationCoding
  insurerTotal: AdjudicationCoding
}>

/** Reads distinct amounts from the server-selected payer profile and a completed claim response. */
export function readCompletedClaimResponsibilities(
  expected: ClaimCorrelation,
  response: FhirResource,
  profile: PayerResponsibilityProfile,
): ClaimCorrelation & Readonly<{
  patientResponsibility: AdjudicationTotal['amount']
  insurerResponsibility: AdjudicationTotal['amount']
}> {
  if (profile.insurer !== expected.insurer || !/^[A-Z]{3}$/.test(profile.currency)) {
    throw new TypeError('Claim responsibility profile must bind the insurer and currency')
  }
  const {totals} = correlateCompletedClaimAdjudication(expected, response)
  const patient = totals.filter(total => hasCategory(total, profile.patient))
  const insurer = totals.filter(total => hasCategory(total, profile.insurerTotal))
  if (patient.length !== 1 || insurer.length !== 1 || patient[0] === insurer[0] ||
      [patient[0], insurer[0]].some(total => total.amount.currency !== profile.currency || total.amount.value < 0)) {
    throw new TypeError('Claim responsibility totals must be distinct, unambiguous nonnegative amounts in the profile currency')
  }
  return {...expected, patientResponsibility: patient[0].amount, insurerResponsibility: insurer[0].amount}
}

function hasCategory(total: AdjudicationTotal, coding: AdjudicationCoding): boolean {
  return Array.isArray(total.category.coding) && total.category.coding.some(value =>
    isPlainObject(value) && value.system === coding.system && value.code === coding.code)
}

/** Projects final payer amounts in the agreed currency for exact reconciliation. */
export function readCompletedClaimResponsibilitiesInMinorUnits(
  expected: ClaimCorrelation,
  response: FhirResource,
  profile: PayerResponsibilityProfile & Readonly<{minorUnitDigits: number}>,
) {
  const {patientResponsibility, insurerResponsibility} = readCompletedClaimResponsibilities(expected, response, profile)
  return {
    ...expected,
    currency: profile.currency,
    patientResponsibilityMinor: exactPayerMinorUnits(patientResponsibility.value, profile.minorUnitDigits),
    insurerResponsibilityMinor: exactPayerMinorUnits(insurerResponsibility.value, profile.minorUnitDigits),
  }
}
