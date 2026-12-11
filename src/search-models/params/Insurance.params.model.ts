/** Published search codes shared by FHIR R4 and R5 Contract. */
export enum ContractParameters {
  Identifier = 'org.hl7.fhir.api.Contract.identifier',
  Authority = 'org.hl7.fhir.api.Contract.authority',
  Patient = 'org.hl7.fhir.api.Contract.patient',
}

/** Published search codes shared by FHIR R4 and R5 InsurancePlan. */
export enum InsurancePlanParameters {
  Identifier = 'org.hl7.fhir.api.InsurancePlan.identifier',
  Name = 'org.hl7.fhir.api.InsurancePlan.name',
  OwnedBy = 'org.hl7.fhir.api.InsurancePlan.owned-by',
}

/** Use the payer search code for the wire release selected by the caller. */
export enum CoverageParameters {
  Identifier = 'org.hl7.fhir.api.Coverage.identifier',
  Beneficiary = 'org.hl7.fhir.api.Coverage.beneficiary',
  Patient = 'org.hl7.fhir.api.Coverage.patient',
  Status = 'org.hl7.fhir.api.Coverage.status',
  PayorR4 = 'org.hl7.fhir.api.Coverage.payor',
  InsurerR5 = 'org.hl7.fhir.api.Coverage.insurer',
}
