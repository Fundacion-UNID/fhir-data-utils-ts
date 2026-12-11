import { DocumentReferenceClaim } from '../claims/document-reference-claims.js'
import { FhirVersions } from '../constants/fhir-versions.js'
import { ContractClaim, InsurancePlanClaim } from '../claims/insurance-claims.js'
import { identifierFromValue, identifierToValue, requireClaim, referenceListToCsv, referenceToValue } from './convert-shared.js'
import type { FhirResource, FlatClaims } from './convert-shared.js'

type Reference = { reference?: string }
type Identifier = { value?: string; system?: string }
type Period = { start?: string; end?: string }

function reference(value?: string) {
  return value ? { reference: value } : undefined
}

function references(value?: string) {
  return value?.split(',').map(item => item.trim()).filter(Boolean).map(item => ({ reference: item }))
}

function identifier(value?: string) {
  const token = identifierFromValue(value)
  return token ? [token] : undefined
}

function period(start?: string, end?: string): Period | undefined {
  return start || end ? { start, end } : undefined
}

/** Projects the shared R4/R5 agreement subset, including a reference to the original document. */
export function contractFlatToFhir(claims: FlatClaims): FhirResource {
  return {
    resourceType: 'Contract',
    identifier: identifier(claims[ContractClaim.Identifier]),
    status: claims[ContractClaim.Status],
    subject: references(claims[ContractClaim.Subject]),
    authority: references(claims[ContractClaim.Authority]),
    applies: period(claims[ContractClaim.AppliesStart], claims[ContractClaim.AppliesEnd]),
    legallyBindingReference: reference(claims[ContractClaim.LegallyBindingReference]),
  }
}

export function contractFhirToFlat(resource: FhirResource): FlatClaims {
  return {
    [ContractClaim.Identifier]: identifierToValue((resource.identifier as Identifier[] | undefined)?.[0]),
    [ContractClaim.Status]: resource.status as string | undefined,
    [ContractClaim.Subject]: referenceListToCsv(resource.subject as Reference[] | undefined),
    [ContractClaim.Authority]: referenceListToCsv(resource.authority as Reference[] | undefined),
    [ContractClaim.AppliesStart]: (resource.applies as Period | undefined)?.start,
    [ContractClaim.AppliesEnd]: (resource.applies as Period | undefined)?.end,
    [ContractClaim.LegallyBindingReference]: referenceToValue(resource.legallyBindingReference as Reference | undefined),
  }
}

/** Projects plan metadata shared by R4 and R5. Personal benefits belong to Coverage. */
export function insurancePlanFlatToFhir(claims: FlatClaims): FhirResource {
  return {
    resourceType: 'InsurancePlan',
    identifier: identifier(claims[InsurancePlanClaim.Identifier]),
    status: claims[InsurancePlanClaim.Status],
    name: claims[InsurancePlanClaim.Name],
    ownedBy: reference(claims[InsurancePlanClaim.OwnedBy]),
    administeredBy: reference(claims[InsurancePlanClaim.AdministeredBy]),
    coverageArea: references(claims[InsurancePlanClaim.CoverageArea]),
    period: period(claims[InsurancePlanClaim.PeriodStart], claims[InsurancePlanClaim.PeriodEnd]),
  }
}

export function insurancePlanFhirToFlat(resource: FhirResource): FlatClaims {
  return {
    [InsurancePlanClaim.Identifier]: identifierToValue((resource.identifier as Identifier[] | undefined)?.[0]),
    [InsurancePlanClaim.Status]: resource.status as string | undefined,
    [InsurancePlanClaim.Name]: resource.name as string | undefined,
    [InsurancePlanClaim.OwnedBy]: referenceToValue(resource.ownedBy as Reference | undefined),
    [InsurancePlanClaim.AdministeredBy]: referenceToValue(resource.administeredBy as Reference | undefined),
    [InsurancePlanClaim.CoverageArea]: referenceListToCsv(resource.coverageArea as Reference[] | undefined),
    [InsurancePlanClaim.PeriodStart]: (resource.period as Period | undefined)?.start,
    [InsurancePlanClaim.PeriodEnd]: (resource.period as Period | undefined)?.end,
  }
}

type IndexedContractResource = Readonly<{ id: string; claims: FlatClaims }>

/**
 * Projects agreement metadata and its source reference for R4 or R5 exchange.
 * The caller supplies an authorized source URL. Original bytes stay in storage.
 */
export function documentBackedContractFlatToFhir(
  input: Readonly<{ contract: IndexedContractResource; document: IndexedContractResource }>,
  version: typeof FhirVersions.R401 | typeof FhirVersions.R5,
): Readonly<{ contract: FhirResource; documentReference: FhirResource }> {
  if (version !== FhirVersions.R401 && version !== FhirVersions.R5) {
    throw new TypeError('Unsupported document-backed Contract FHIR version')
  }
  const fhirId = /^[A-Za-z0-9.-]{1,64}$/
  if ([input.contract.id, input.document.id].some(id => typeof id !== 'string' || !fhirId.test(id))) {
    throw new TypeError('Document-backed Contract requires FHIR resource ids')
  }
  const legallyBindingReference = `DocumentReference/${input.document.id}`
  const existingReference = input.contract.claims[ContractClaim.LegallyBindingReference]
  if (existingReference && existingReference !== legallyBindingReference) {
    throw new TypeError('Contract binding does not match the supplied DocumentReference')
  }
  const claims = input.document.claims
  const contentType = requireClaim(claims, DocumentReferenceClaim.ContentType)
  const url = URL.parse(claims[DocumentReferenceClaim.Location] ?? '')
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.hash) {
    throw new TypeError('Document-backed Contract requires an HTTPS source URL')
  }
  return {
    contract: {
      ...contractFlatToFhir({ ...input.contract.claims, [ContractClaim.LegallyBindingReference]: legallyBindingReference }),
      id: input.contract.id,
    },
    documentReference: {
      resourceType: 'DocumentReference',
      id: input.document.id,
      status: 'current',
      identifier: identifier(claims[DocumentReferenceClaim.Identifier]),
      description: claims[DocumentReferenceClaim.Description],
      content: [{ attachment: { contentType, url: url.href, language: claims[DocumentReferenceClaim.Language] } }],
    },
  }
}
