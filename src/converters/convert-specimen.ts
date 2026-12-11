import { SpecimenClaim } from '../claims/specimen-claims.js'
import { ResourceTypesFhirR4 } from '../constants/fhir-resource-types.js'
import {
  codingListFromCsv, codingListToCsv, flatClaimsToFhirResource, fhirResourceToFlatClaims,
  identifierFromValue, identifierToValue, isPlainObject, referenceListToCsv,
  type FhirResource, type FlatClaims,
} from './convert-shared.js'

const resourceType = ResourceTypesFhirR4.Specimen
const prefix = resourceType + '.'
const compactKeys = new Set<string>(Object.values(SpecimenClaim))
const unsafePathSegments = new Set(['__proto__', 'constructor', 'prototype'])

/**
 * Imports FHIR R4 Specimen fields as compact tokens where lossless.
 * Other fields use existing structural flat paths, including repeated containers
 * whose identifiers, contents and types must stay associated with one another.
 * @see https://hl7.org/fhir/R4/specimen.html
 */
export function specimenFhirR4ToFlat(resource: FhirResource): FlatClaims {
  if (resource.resourceType !== resourceType) throw new TypeError('Expected a FHIR R4 Specimen')
  const remaining = { ...resource }
  const claims: FlatClaims = {}
  take(remaining, 'accessionIdentifier', SpecimenClaim.Accession, identifierToken, claims)
  take(remaining, 'identifier', SpecimenClaim.Identifier, value => single(value, identifierToken), claims)
  take(remaining, 'type', SpecimenClaim.Type, conceptToken, claims)
  take(remaining, 'subject', SpecimenClaim.Subject, referenceToken, claims)
  take(remaining, 'parent', SpecimenClaim.Parent, value => {
    if (!Array.isArray(value) || !value.length || !value.every(referenceToken)) return undefined
    return referenceListToCsv(value)
  }, claims)
  take(remaining, 'container', SpecimenClaim.Container, value =>
    single(value, container => isPlainObject(container) && Object.keys(container).length === 1
      ? conceptToken(container.type) : undefined), claims)
  if (isPlainObject(remaining.collection)) {
    const collection = { ...remaining.collection }
    take(collection, 'collector', SpecimenClaim.Collector, referenceToken, claims)
    take(collection, 'collectedDateTime', SpecimenClaim.Collected, value =>
      typeof value === 'string' && value ? value : undefined, claims)
    remaining.collection = collection
  }
  const { '@context': _context, ...structural } = fhirResourceToFlatClaims(remaining)
  return { ...structural, ...claims }
}

/** Projects both canonical compact and historical structural Specimen claims to R4. */
export function specimenFlatToFhirR4(claims: FlatClaims): FhirResource {
  const fields: FlatClaims = {}
  for (const [key, value] of Object.entries(claims)) {
    if (value === undefined || !key.startsWith(prefix) || compactKeys.has(key)) continue
    if (!/^Specimen(?:\.[_A-Za-z][\w-]*(?:\[\d+\])?)+(?:#type)?$/u.test(key)
      || key.split(/[.\[\]]/u).some(segment => unsafePathSegments.has(segment))) {
      throw new TypeError('Invalid Specimen flat claim path')
    }
    fields[key] = value
  }
  const result = Object.keys(fields).length ? { ...flatClaimsToFhirResource(fields) } : { resourceType }
  const accession = identifierFromValue(claims[SpecimenClaim.Accession])
  const identifier = identifierFromValue(claims[SpecimenClaim.Identifier])
  const type = codingListFromCsv(claims[SpecimenClaim.Type])
  const container = codingListFromCsv(claims[SpecimenClaim.Container])
  const subject = claims[SpecimenClaim.Subject]
  const parents = claims[SpecimenClaim.Parent]
  const status = claims[SpecimenClaim.Status]
  const collector = claims[SpecimenClaim.Collector]
  const collected = claims[SpecimenClaim.Collected]
  if (accession) result.accessionIdentifier = accession
  if (identifier && !result.identifier) result.identifier = [identifier]
  if (type) result.type = { coding: type }
  if (container) result.container = [{ type: { coding: container } }]
  if (subject) result.subject = { reference: subject }
  if (parents) result.parent = parents.split(',').map(reference => ({ reference }))
  if (status) result.status = status
  if (collector || collected) {
    const collection = isPlainObject(result.collection) ? result.collection : {}
    result.collection = {
      ...collection,
      ...(collector ? { collector: { reference: collector } } : {}),
      ...(collected ? { collectedDateTime: collected } : {}),
    }
  }
  return result
}

function take(
  source: Record<string, unknown>, field: string, key: string,
  encode: (value: unknown) => string | undefined, claims: FlatClaims,
): void {
  const value = encode(source[field])
  if (value === undefined) return
  claims[key] = value
  delete source[field]
}

function single(value: unknown, encode: (item: unknown) => string | undefined): string | undefined {
  return Array.isArray(value) && value.length === 1 ? encode(value[0]) : undefined
}

function tokenParts(value: unknown, key: 'value' | 'code'): value is { system?: string; value?: string; code?: string } {
  if (!isPlainObject(value)) return false
  const part = value[key]
  return typeof part === 'string' && Boolean(part) && part === part.trim() && !/[|,]/u.test(part)
    && (value.system === undefined || (typeof value.system === 'string' && Boolean(value.system) && value.system === value.system.trim() && !/[|,]/u.test(value.system)))
    && Object.keys(value).every(field => field === key || field === 'system')
}

function identifierToken(value: unknown): string | undefined {
  return tokenParts(value, 'value') ? identifierToValue(value) : undefined
}

function conceptToken(value: unknown): string | undefined {
  if (!isPlainObject(value) || Object.keys(value).length !== 1 || !Array.isArray(value.coding)
    || !value.coding.length || !value.coding.every(coding => tokenParts(coding, 'code'))) return undefined
  return codingListToCsv(value.coding)
}

function referenceToken(value: unknown): string | undefined {
  return isPlainObject(value) && Object.keys(value).length === 1
    && typeof value.reference === 'string' && Boolean(value.reference) && !value.reference.includes(',')
    ? value.reference : undefined
}
