// Flow contract: only a completed adjudication for the exact submitted claim, patient and payer can supply invoice totals. Prior authorization and estimated costs never establish a final claim result.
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
