/** Shared R4/R5 flat profile for a query about one coverage and one service. */
export const CoverageEligibilityRequestClaim = Object.freeze({
  Status: 'CoverageEligibilityRequest.status',
  Purpose: 'CoverageEligibilityRequest.purpose',
  Patient: 'CoverageEligibilityRequest.patient',
  Created: 'CoverageEligibilityRequest.created',
  ServicedDate: 'CoverageEligibilityRequest.servicedDate',
  Insurer: 'CoverageEligibilityRequest.insurer',
  Facility: 'CoverageEligibilityRequest.facility',
  Coverage: 'CoverageEligibilityRequest.insurance.coverage',
  ProductOrService: 'CoverageEligibilityRequest.item.productOrService',
} as const)

/** Shared R4/R5 flat profile for the payer's answer to one coverage and service. */
export const CoverageEligibilityResponseClaim = Object.freeze({
  Status: 'CoverageEligibilityResponse.status',
  Purpose: 'CoverageEligibilityResponse.purpose',
  Patient: 'CoverageEligibilityResponse.patient',
  Created: 'CoverageEligibilityResponse.created',
  Insurer: 'CoverageEligibilityResponse.insurer',
  Request: 'CoverageEligibilityResponse.request',
  Outcome: 'CoverageEligibilityResponse.outcome',
  Coverage: 'CoverageEligibilityResponse.insurance.coverage',
  Inforce: 'CoverageEligibilityResponse.insurance.inforce',
  BenefitPeriodStart: 'CoverageEligibilityResponse.insurance.benefitPeriod.start',
  BenefitPeriodEnd: 'CoverageEligibilityResponse.insurance.benefitPeriod.end',
  ProductOrService: 'CoverageEligibilityResponse.insurance.item.productOrService',
  Excluded: 'CoverageEligibilityResponse.insurance.item.excluded',
  AuthorizationRequired: 'CoverageEligibilityResponse.insurance.item.authorizationRequired',
  /** JSON list of flat benefit lines with the type and optional allowed/used quantities. */
  Benefit: 'CoverageEligibilityResponse.insurance.item.benefit',
} as const)
