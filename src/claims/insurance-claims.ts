import type { ClaimSpec } from './claim-types.js'

/** Agreement metadata carried by both FHIR R4 and R5 Contract. */
export const ContractClaim = Object.freeze({
  Identifier: 'Contract.identifier',
  Status: 'Contract.status',
  Subject: 'Contract.subject',
  Authority: 'Contract.authority',
  AppliesStart: 'Contract.applies-start',
  AppliesEnd: 'Contract.applies-end',
  LegallyBindingReference: 'Contract.legallyBindingReference',
} as const)

export const ContractClaimSpecs: readonly ClaimSpec[] = [
  { key: ContractClaim.Identifier, meaning: 'Business identifier, optionally scoped to an Identifier system.', example: '1234' },
  { key: ContractClaim.Status, meaning: 'Status of the legal agreement.', example: 'executed' },
  { key: ContractClaim.Subject, meaning: 'Comma-separated subject references.', example: 'Patient/example' },
  { key: ContractClaim.Authority, meaning: 'Comma-separated authority Organization references.', example: 'Organization/example' },
  { key: ContractClaim.AppliesStart, meaning: 'Start of the period of applicability.', example: '2026-01-01' },
  { key: ContractClaim.AppliesEnd, meaning: 'End of the period of applicability.', example: '2026-12-31' },
  { key: ContractClaim.LegallyBindingReference, meaning: 'Reference to the legally binding document.', example: 'DocumentReference/example' },
]

/** Product and plan metadata carried by both FHIR R4 and R5 InsurancePlan. */
export const InsurancePlanClaim = Object.freeze({
  Identifier: 'InsurancePlan.identifier',
  Status: 'InsurancePlan.status',
  Name: 'InsurancePlan.name',
  OwnedBy: 'InsurancePlan.owned-by',
  AdministeredBy: 'InsurancePlan.administered-by',
  CoverageArea: 'InsurancePlan.coverage-area',
  PeriodStart: 'InsurancePlan.period-start',
  PeriodEnd: 'InsurancePlan.period-end',
} as const)

export const InsurancePlanClaimSpecs: readonly ClaimSpec[] = [
  { key: InsurancePlanClaim.Identifier, meaning: 'Business identifier, optionally scoped to an Identifier system.', example: '1234' },
  { key: InsurancePlanClaim.Status, meaning: 'Status of the plan definition.', example: 'active' },
  { key: InsurancePlanClaim.Name, meaning: 'Product or plan name.', example: 'Example plan' },
  { key: InsurancePlanClaim.OwnedBy, meaning: 'Organization that owns the product.', example: 'Organization/example' },
  { key: InsurancePlanClaim.AdministeredBy, meaning: 'Organization that administers the product.', example: 'Organization/example' },
  { key: InsurancePlanClaim.CoverageArea, meaning: 'Comma-separated Location references where the product applies.', example: 'Location/example' },
  { key: InsurancePlanClaim.PeriodStart, meaning: 'Start of the plan period.', example: '2026-01-01' },
  { key: InsurancePlanClaim.PeriodEnd, meaning: 'End of the plan period.', example: '2026-12-31' },
]
