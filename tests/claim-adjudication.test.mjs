// Flow contract: only a completed adjudication for the exact submitted claim, patient and payer can supply invoice totals. Preserve exact minor units and explicit zeroes. Prior authorization and estimated costs never establish a final claim result.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as converters from '../dist/converters/index.js'

const expected = { claim: 'Claim/emergency-claim', patient: 'Patient/test-member', insurer: 'Organization/test-payer' }
const category = code => ({ coding: [{ system: 'http://terminology.hl7.org/CodeSystem/adjudication', code }] })
const response = {
  resourceType: 'ClaimResponse', id: 'settled-claim', status: 'active', use: 'claim', outcome: 'complete',
  type: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/claim-type', code: 'institutional' }] },
  created: '2026-12-28T15:00:00Z',
  request: { reference: expected.claim }, patient: { reference: expected.patient }, insurer: { reference: expected.insurer },
  total: [
    { category: category('eligible'), amount: { value: 1000, currency: 'USD' } },
    { category: category('deductible'), amount: { value: 0, currency: 'USD' } },
    { category: category('benefit'), amount: { value: 1000, currency: 'USD' } },
  ],
  payment: { type: { text: 'Partial payment' }, amount: { value: 50, currency: 'USD' } },
}
const correlate = (value = response) => converters.correlateCompletedClaimAdjudication(expected, value)

test('preserves payer-reported totals and coded categories, including zero', () => {
  assert.deepEqual(correlate(), { ...expected, totals: response.total })
})

test('rejects mismatched claim, patient or insurer and incomplete or non-claim uses', () => {
  for (const field of ['request', 'patient', 'insurer']) {
    assert.throws(() => correlate({ ...response, [field]: { reference: 'Organization/unrelated' } }), /correlation/i)
  }
  for (const variation of [{ use: 'preauthorization' }, { use: 'predetermination' }, { outcome: 'partial' },
    { outcome: 'queued' }, { outcome: 'error' }, { status: 'cancelled' }, { resourceType: 'CoverageEligibilityResponse' }]) {
    assert.throws(() => correlate({ ...response, ...variation }), /completed claim/i)
  }
})

test('rejects missing totals, malformed money and absent category codes', () => {
  assert.throws(() => correlate({ ...response, total: [] }), /totals/i)
  for (const total of [
    { category: category('benefit'), amount: { value: '360.00', currency: 'USD' } },
    { category: category('benefit'), amount: { value: 360 } },
    { category: { text: 'Benefit' }, amount: { value: 360, currency: 'USD' } },
  ]) {
    assert.throws(() => correlate({ ...response, total: [total] }), /adjudication total/i)
  }
})

const payerSystem = 'https://example.org/fhir/CodeSystem/test-payer-totals'
const patientCode = {system: payerSystem, code: 'member-due'}
const insurerCode = {system: payerSystem, code: 'plan-due'}
const profile = {insurer: expected.insurer, currency: 'USD', patient: patientCode, insurerTotal: insurerCode}
const total = (coding, value, currency = 'USD') => ({category: {coding: [coding]}, amount: {value, currency}})
const responsibilities = (value, mapping = profile) => converters.readCompletedClaimResponsibilities(expected, value, mapping)

test('uses explicit final payer totals for deductible, coinsurance and an exhausted out-of-pocket limit', () => {
  for (const [patientAmount, insurerAmount] of [[1000, 0], [360, 640], [0, 1000]]) {
    const result = responsibilities({...response, total: [
      ...response.total, total(patientCode, patientAmount), total(insurerCode, insurerAmount),
    ]})
    assert.deepEqual(result, {
      ...expected,
      patientResponsibility: {value: patientAmount, currency: 'USD'},
      insurerResponsibility: {value: insurerAmount, currency: 'USD'},
    })
  }
})

test('does not fall back to payment, estimated totals, an unbound profile or ambiguous amounts', () => {
  const patient = total(patientCode, 360)
  const insurer = total(insurerCode, 640)
  const final = {...response, total: [patient, insurer]}
  for (const totals of [[insurer], [patient, patient, insurer], [patient, total(insurerCode, 640, 'CAD')],
    [total(patientCode, -360), insurer], [{category: {coding: [patientCode, insurerCode]}, amount: {value: 360, currency: 'USD'}}]]) {
    assert.throws(() => responsibilities({...final, total: totals}), /responsibility totals/i)
  }
  assert.throws(() => responsibilities(response), /responsibility totals/i)
  assert.throws(() => responsibilities({...final, use: 'predetermination'}), /completed claim/i)
  assert.throws(() => responsibilities(final, {...profile, insurer: 'Organization/other'}), /profile/i)
})

test('projects exact minor units from the final payer responsibilities without rounding', () => {
  const projected = (patient, insurer, currency = 'USD', minorUnitDigits = 2) =>
    converters.readCompletedClaimResponsibilitiesInMinorUnits(expected, {...response, total: [
      total(patientCode, patient, currency), total(insurerCode, insurer, currency),
    ]}, {...profile, currency, minorUnitDigits})

  assert.deepEqual(projected(60.07, 240.03), {
    ...expected, currency: 'USD', patientResponsibilityMinor: 6007, insurerResponsibilityMinor: 24003,
  })
  assert.deepEqual(projected(0, 900, 'JPY', 0), {
    ...expected, currency: 'JPY', patientResponsibilityMinor: 0, insurerResponsibilityMinor: 900,
  })
  assert.equal(projected(1.001, 2, 'KWD', 3).patientResponsibilityMinor, 1001)
  assert.throws(() => projected(1.001, 2), /precision/i)
  assert.throws(() => projected(100_000_000_000_000, 1), /precision/i)
  assert.throws(() => projected(1, 2, 'USD', -1), /precision/i)
  assert.throws(() => projected(1, 2, 'USD', 1.5), /precision/i)
})
