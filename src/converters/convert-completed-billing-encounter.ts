import { EncounterStatus, EncounterStatusR5 } from '../claims/encounter-claims.js'
import { FhirVersions } from '../constants/fhir-versions.js'
import { fhirInstantToEpochSeconds } from '../fhir-instant.js'
import { isPlainObject } from './convert-shared.js'

export type BillingEncounterSelection = Readonly<{
  encounter: string
  versionId: string
  serviceRequest: string
  patient: string
  provider: string
  fhirVersion: typeof FhirVersions[keyof typeof FhirVersions]
}>

const versionIdShape = /^[A-Za-z0-9][A-Za-z0-9.-]{0,63}$/u
const failure = () => new TypeError('The completed Encounter does not match the selected clinical evidence.')

/** Correlates native clinical evidence after its caller has authenticated and selected the exact resource. */
export function correlateCompletedBillingEncounter(expected: BillingEncounterSelection, resource: unknown) {
  const r4 = expected.fhirVersion === FhirVersions.R4 || expected.fhirVersion === FhirVersions.R401
  if ((!r4 && expected.fhirVersion !== FhirVersions.R5) || !isPlainObject(resource)
    || resource.resourceType !== 'Encounter' || typeof resource.id !== 'string' || !versionIdShape.test(resource.id)
    || expected.encounter !== 'Encounter/' + resource.id || typeof expected.versionId !== 'string'
    || !versionIdShape.test(expected.versionId) || !isPlainObject(resource.meta) || resource.meta.versionId !== expected.versionId
    || !matchesReference(resource.subject, expected.patient) || !matchesReference(resource.serviceProvider, expected.provider)
    || !Array.isArray(resource.basedOn) || !resource.basedOn.some(request => matchesReference(request, expected.serviceRequest))
    || resource.status !== (r4 ? EncounterStatus.Finished : EncounterStatusR5.Completed)) throw failure()

  const period = r4 ? resource.period : resource.actualPeriod
  if (!isPlainObject(period) || typeof period.start !== 'string' || typeof period.end !== 'string') throw failure()
  try {
    fhirInstantToEpochSeconds(period.start)
    fhirInstantToEpochSeconds(period.end)
  } catch {
    throw failure()
  }
  if (Date.parse(period.end) < Date.parse(period.start)) throw failure()
  return { ...expected, completedAt: period.end }
}

function matchesReference(value: unknown, expected: string) {
  return typeof expected === 'string' && expected.length > 0 && isPlainObject(value) && value.reference === expected
}
