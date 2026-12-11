import { CoverageEligibilityRequestClaim as Request, CoverageEligibilityResponseClaim as Response } from '../claims/coverage-eligibility-claims.js'
import { codingFromValue, codingToValue, isPlainObject, referenceToValue, requireClaim } from './convert-shared.js'
import type { FhirResource, FlatClaims } from './convert-shared.js'

type NativeReference = { reference?: string }
type Concept = { coding?: Array<{ system?: string; code?: string }> }
type Money = Readonly<{ value: number; currency: string }>
type Measure = number | string | Money

const purposes = new Set(['auth-requirements', 'benefits', 'discovery', 'validation'])
const outcomes = new Set(['queued', 'complete', 'error', 'partial'])

function purpose(raw: string) {
  const values = [...new Set(raw.split(',').map(value => value.trim()))]
  if (!values.every(value => purposes.has(value))) throw new TypeError('Unknown CoverageEligibility purpose')
  return values
}

function requiredReference(claims: FlatClaims, key: string) {
  return { reference: requireClaim(claims, key) }
}

function concept(token: string) {
  return { coding: codingFromValue(token) }
}

function optionalBoolean(value: string | undefined) {
  if (value === undefined) return undefined
  if (value === 'true' || value === 'false') return value === 'true'
  throw new TypeError('CoverageEligibility flag requires true or false')
}

function readBoolean(value: unknown): string | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'boolean') throw new TypeError('CoverageEligibility flag requires a boolean')
  return String(value)
}

export function coverageEligibilityRequestFlatToFhir(claims: FlatClaims): FhirResource {
  const facility = claims[Request.Facility]
  return {
    resourceType: 'CoverageEligibilityRequest',
    status: requireClaim(claims, Request.Status),
    purpose: purpose(requireClaim(claims, Request.Purpose)),
    patient: requiredReference(claims, Request.Patient),
    created: requireClaim(claims, Request.Created),
    servicedDate: claims[Request.ServicedDate],
    insurer: requiredReference(claims, Request.Insurer),
    facility: facility ? { reference: facility } : undefined,
    insurance: [{ coverage: requiredReference(claims, Request.Coverage) }],
    item: [{ productOrService: concept(requireClaim(claims, Request.ProductOrService)) }],
  }
}

/** Imports the supported one-coverage, one-service payer request profile. */
export function coverageEligibilityRequestFhirToFlat(resource: FhirResource): FlatClaims {
  if (resource.resourceType !== 'CoverageEligibilityRequest') throw new TypeError('Expected a CoverageEligibilityRequest')
  const insurance = single(resource.insurance, 'insurance')
  const item = single(resource.item, 'service item')
  const unsupported = [
    ...Object.keys(resource).filter(key => resource[key] !== undefined && ![
      'resourceType', 'id', 'meta', 'identifier', 'status', 'purpose', 'patient', 'created', 'servicedDate',
      'insurer', 'facility', 'insurance', 'item',
    ].includes(key)),
    ...Object.keys(insurance).filter(key => key !== 'coverage'),
    ...Object.keys(item).filter(key => key !== 'productOrService'),
  ]
  if (unsupported.length) throw new TypeError(`Unsupported CoverageEligibilityRequest field: ${unsupported[0]}`)
  const codings = (item.productOrService as Concept | undefined)?.coding
  const coding = single(codings, 'product or service coding')
  const claims = {
    [Request.Status]: resource.status as string | undefined,
    [Request.Purpose]: (resource.purpose as string[] | undefined)?.join(','),
    [Request.Patient]: referenceToValue(resource.patient as NativeReference | undefined),
    [Request.Created]: resource.created as string | undefined,
    [Request.ServicedDate]: resource.servicedDate as string | undefined,
    [Request.Insurer]: referenceToValue(resource.insurer as NativeReference | undefined),
    [Request.Facility]: referenceToValue(resource.facility as NativeReference | undefined),
    [Request.Coverage]: referenceToValue(insurance.coverage as NativeReference | undefined),
    [Request.ProductOrService]: codingToValue(coding),
  }
  coverageEligibilityRequestFlatToFhir(claims)
  return claims
}

export function coverageEligibilityResponseFlatToFhir(claims: FlatClaims): FhirResource {
  const outcome = requireClaim(claims, Response.Outcome)
  if (!outcomes.has(outcome)) throw new TypeError('Unknown CoverageEligibilityResponse outcome')
  const benefit: unknown = JSON.parse(claims[Response.Benefit] ?? '[]')
  if (!Array.isArray(benefit)) throw new TypeError('CoverageEligibilityResponse benefits must be a list')
  const start = claims[Response.BenefitPeriodStart]
  const end = claims[Response.BenefitPeriodEnd]
  return {
    resourceType: 'CoverageEligibilityResponse',
    status: requireClaim(claims, Response.Status),
    purpose: purpose(requireClaim(claims, Response.Purpose)),
    patient: requiredReference(claims, Response.Patient),
    created: requireClaim(claims, Response.Created),
    insurer: requiredReference(claims, Response.Insurer),
    request: requiredReference(claims, Response.Request),
    outcome,
    insurance: [{
      coverage: requiredReference(claims, Response.Coverage),
      inforce: optionalBoolean(claims[Response.Inforce]),
      benefitPeriod: start || end ? { start, end } : undefined,
      item: [{
        productOrService: concept(requireClaim(claims, Response.ProductOrService)),
        excluded: optionalBoolean(claims[Response.Excluded]),
        authorizationRequired: optionalBoolean(claims[Response.AuthorizationRequired]),
        benefit: benefit.length ? benefit.map(projectBenefit) : undefined,
      }],
    }],
  }
}

function projectBenefit(value: unknown) {
  if (!isPlainObject(value) || typeof value.type !== 'string' || !value.type.trim()) {
    throw new TypeError('CoverageEligibilityResponse benefit requires a type')
  }
  return {
    type: concept(value.type),
    ...projectMeasure('allowed', value.allowed),
    ...projectMeasure('used', value.used),
  }
}

function measure(value: unknown): Measure {
  if (typeof value === 'string' && value.trim()) return value
  if (typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 2147483647) return value
  if (isPlainObject(value) && typeof value.value === 'number' && Number.isFinite(value.value) && value.value >= 0 &&
      typeof value.currency === 'string' && /^[A-Z]{3}$/.test(value.currency)) {
    return { value: value.value, currency: value.currency }
  }
  throw new TypeError('Invalid CoverageEligibility benefit measure')
}

function projectMeasure(prefix: 'allowed' | 'used', value: unknown) {
  if (value === undefined) return {}
  const amount = measure(value)
  const suffix = typeof amount === 'number' ? 'UnsignedInt' : typeof amount === 'string' ? 'String' : 'Money'
  return { [`${prefix}${suffix}`]: amount }
}

function readMeasure(prefix: 'allowed' | 'used', row: Record<string, unknown>) {
  const choices = [row[`${prefix}UnsignedInt`], row[`${prefix}String`], row[`${prefix}Money`]]
    .filter(value => value !== undefined)
  if (choices.length > 1) throw new TypeError('CoverageEligibility benefit may have one measure per choice')
  return choices.length ? measure(choices[0]) : undefined
}

function single(value: unknown, label: string): Record<string, unknown> {
  if (!Array.isArray(value) || value.length !== 1 || !isPlainObject(value[0])) {
    throw new TypeError(`CoverageEligibility profile requires one ${label}`)
  }
  return value[0]
}

export function coverageEligibilityResponseFhirToFlat(resource: FhirResource): FlatClaims {
  if (resource.resourceType !== 'CoverageEligibilityResponse') throw new TypeError('Expected a CoverageEligibilityResponse')
  const insurance = single(resource.insurance, 'insurance')
  const item = single(insurance.item, 'service item')
  const period = insurance.benefitPeriod as { start?: string; end?: string } | undefined
  const benefits = item.benefit as Array<Record<string, unknown>> | undefined
  const claims = {
    [Response.Status]: resource.status as string | undefined,
    [Response.Purpose]: (resource.purpose as string[] | undefined)?.join(','),
    [Response.Patient]: referenceToValue(resource.patient as NativeReference | undefined),
    [Response.Created]: resource.created as string | undefined,
    [Response.Insurer]: referenceToValue(resource.insurer as NativeReference | undefined),
    [Response.Request]: referenceToValue(resource.request as NativeReference | undefined),
    [Response.Outcome]: resource.outcome as string | undefined,
    [Response.Coverage]: referenceToValue(insurance.coverage as NativeReference | undefined),
    [Response.Inforce]: readBoolean(insurance.inforce),
    [Response.BenefitPeriodStart]: period?.start,
    [Response.BenefitPeriodEnd]: period?.end,
    [Response.ProductOrService]: codingToValue((item.productOrService as Concept | undefined)?.coding?.[0]),
    [Response.Excluded]: readBoolean(item.excluded),
    [Response.AuthorizationRequired]: readBoolean(item.authorizationRequired),
    [Response.Benefit]: benefits?.length ? JSON.stringify(benefits.map(row => ({
      type: codingToValue((row.type as Concept | undefined)?.coding?.[0]),
      allowed: readMeasure('allowed', row),
      used: readMeasure('used', row),
    }))) : undefined,
  }
  coverageEligibilityResponseFlatToFhir(claims)
  return claims
}

/** Imports a complete answer for an exact outstanding request within the one-service profile. */
export function correlateCoverageEligibilityResponse(
  request: FlatClaims,
  requestReference: string,
  response: FhirResource,
): FlatClaims {
  if (response.resourceType !== 'CoverageEligibilityResponse' || response.status !== 'active' || response.outcome !== 'complete') {
    throw new TypeError('Expected an active, complete CoverageEligibilityResponse')
  }
  const claims = coverageEligibilityResponseFhirToFlat(response)
  if (!requestReference || claims[Response.Request] !== requestReference) {
    throw new TypeError('CoverageEligibilityResponse request reference mismatch')
  }
  const correlation = [
    [Request.Patient, Response.Patient],
    [Request.Insurer, Response.Insurer],
    [Request.Coverage, Response.Coverage],
    [Request.ProductOrService, Response.ProductOrService],
  ] as const
  for (const [requestKey, responseKey] of correlation) {
    if (claims[responseKey] !== requireClaim(request, requestKey)) {
      throw new TypeError(`CoverageEligibilityResponse mismatch for ${responseKey}`)
    }
  }
  const expectedPurpose = purpose(requireClaim(request, Request.Purpose))
  const observedPurpose = purpose(requireClaim(claims, Response.Purpose))
  if (expectedPurpose.length !== observedPurpose.length || !expectedPurpose.every(value => observedPurpose.includes(value))) {
    throw new TypeError('CoverageEligibilityResponse purpose mismatch')
  }
  return claims
}
