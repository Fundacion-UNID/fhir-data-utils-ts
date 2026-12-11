// Flow contract: native laboratory resources preserve their coded fields and references through the R4 flat-claim adapters.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  ClinicalTerminologySystems, DiagnosticReportClaim, ObservationClaim, ResourceTypesFhirR4,
  SpecimenClaim, convertClaimsToFhirResource, diagnosticReportFhirR4ToFlat, diagnosticReportFlatToFhirR4,
  fhirResourceToFlatClaims, normalizeClaimsFromFhirResource, observationFromFlatToFhirR4,
  observationToFlatFhirR4, specimenFhirR4ToFlat, specimenFlatToFhirR4,
} from 'fhir-data-utils-ts'

const system = 'https://example.org/lab'
const collected = '2026-06-12T10:00:00Z'
const issued = '2026-06-12T11:00:00Z'
const identifier = { system, value: 'accession-1' }
const type = { coding: [{ system, code: 'sample' }] }
const collector = { reference: 'Practitioner/collector' }
const subject = { reference: 'Patient/subject' }
const containerType = { coding: [{ system, code: 'container' }] }
const specimen = {
  resourceType: ResourceTypesFhirR4.Specimen,
  accessionIdentifier: identifier,
  type,
  status: 'available',
  subject,
  collection: { collector, collectedDateTime: collected },
  container: [{ type: containerType }],
}

test('Specimen imports at the public R4 adapter with canonical accession, collection and container claims', () => {
  const claims = normalizeClaimsFromFhirResource(specimen)
  assert.equal(claims[SpecimenClaim.Accession], system + '|accession-1')
  assert.equal(claims[SpecimenClaim.Collected], collected)
  assert.equal(claims[SpecimenClaim.Collector], collector.reference)
  assert.equal(claims[SpecimenClaim.Container], system + '|container')
  assert.deepEqual(convertClaimsToFhirResource(claims), specimen)
  assert.deepEqual(convertClaimsToFhirResource(fhirResourceToFlatClaims(specimen)), specimen)
})

test('Specimen preserves container order and pairing, periods, and non-token clinical details', () => {
  const detail = {
    ...specimen,
    identifier: [identifier, { system, value: 'specimen-1' }],
    collection: { collector, collectedPeriod: { start: collected, end: issued } },
    container: [
      { type: containerType, identifier: [{ value: 'first' }], capacity: { value: 0, unit: 'mL' } },
      { identifier: [{ value: 'second' }], description: 'Secondary container' },
    ],
    type: { ...type, text: 'Original lab text' },
  }
  assert.deepEqual(specimenFlatToFhirR4(specimenFhirR4ToFlat(detail)), detail)
  assert.deepEqual(convertClaimsToFhirResource(normalizeClaimsFromFhirResource(detail)), detail)
  assert.deepEqual(specimenFlatToFhirR4({}), { resourceType: ResourceTypesFhirR4.Specimen })
  assert.throws(() => specimenFhirR4ToFlat({ resourceType: ResourceTypesFhirR4.Observation }), /Specimen/)
  assert.throws(() => specimenFlatToFhirR4({ 'Specimen.__proto__.invalid': 'value' }), /Specimen/)
})

test('DiagnosticReport and Observation retain both timestamps and the report identifier system', () => {
  const report = {
    resourceType: ResourceTypesFhirR4.DiagnosticReport,
    identifier: [identifier], effectiveDateTime: collected, issued,
    code: { coding: [{ system: ClinicalTerminologySystems.Loinc, code: '58410-2' }] },
  }
  const reportClaims = diagnosticReportFhirR4ToFlat(report)
  assert.equal(reportClaims[DiagnosticReportClaim.Issued], issued)
  const output = diagnosticReportFlatToFhirR4(reportClaims)
  for (const key of ['identifier', 'effectiveDateTime', 'issued']) assert.deepEqual(output[key], report[key])
  const observation = { resourceType: ResourceTypesFhirR4.Observation, effectiveDateTime: collected, issued }
  const observationClaims = observationToFlatFhirR4(observation)
  assert.equal(observationClaims[ObservationClaim.Issued], issued)
  assert.equal(observationFromFlatToFhirR4(observationClaims).issued, issued)
  assert.equal(observationFromFlatToFhirR4(observationClaims).effectiveDateTime, collected)
  const reportIssuedOnly = diagnosticReportFlatToFhirR4(diagnosticReportFhirR4ToFlat({ ...report, effectiveDateTime: undefined }))
  const observationIssuedOnly = observationFromFlatToFhirR4(observationToFlatFhirR4({ ...observation, effectiveDateTime: undefined }))
  for (const output of [reportIssuedOnly, observationIssuedOnly]) {
    assert.equal(output.issued, issued)
    assert.equal(output.effectiveDateTime, undefined)
  }
})
