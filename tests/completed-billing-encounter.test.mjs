// Flow contract: a pinned R4 or R5 Encounter can support billing only after actual completion. Its resource version, service request, patient and provider must match the approved job.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as converters from '../dist/converters/index.js'

const expected = {encounter: 'Encounter/approved', versionId: '2', serviceRequest: 'ServiceRequest/emergency',
  patient: 'Patient/treated', provider: 'Organization/clinic', fhirVersion: '4.0'}
const period = {start: '2026-12-29T09:00:00-05:00', end: '2026-12-29T15:00:00Z'}
const record = {
  resourceType: 'Encounter', id: 'approved', meta: {versionId: '2'}, status: 'finished',
  subject: {reference: expected.patient}, serviceProvider: {reference: expected.provider},
  basedOn: [{reference: expected.serviceRequest}], period,
}

test('correlates the resource version and actual completion period for R4 and R5', () => {
  assert.deepEqual(converters.correlateCompletedBillingEncounter(expected, record), {...expected, completedAt: period.end})
  const {period: _, ...rest} = record
  const r5 = {...expected, fhirVersion: '5.0'}
  assert.deepEqual(converters.correlateCompletedBillingEncounter(r5, {...rest, status: 'completed', actualPeriod: period}),
    {...r5, completedAt: period.end})
})

test('rejects unfinished, mismatched and invalid clinical evidence', () => {
  for (const changed of [
    {...record, resourceType: 'Task'}, {...record, status: 'completed'}, {...record, status: 'in-progress'},
    {...record, status: 'cancelled'}, {...record, id: 'another'}, {...record, meta: {versionId: '3'}},
    {...record, subject: {reference: 'Patient/other'}}, {...record, serviceProvider: {reference: 'Organization/other'}},
    {...record, basedOn: [{reference: 'ServiceRequest/other'}]}, {...record, period: {start: period.start}},
    {...record, period: {...period, end: '2026-12-29T08:00:00-05:00'}},
    {...record, period: {...period, end: '2026-12-29T15:00:00'}},
  ]) assert.throws(() => converters.correlateCompletedBillingEncounter(expected, changed), /encounter/i)
  assert.throws(() => converters.correlateCompletedBillingEncounter({...expected, fhirVersion: '4.3'}, record), /encounter/i)
})
