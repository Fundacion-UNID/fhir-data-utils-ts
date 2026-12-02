// Flow contract: reuse shared test fixtures and canonical types; do not introduce duplicated literals.
import assert from 'node:assert/strict'
import test from 'node:test'
import { CoverageClaim, ContractClaim, InsurancePlanClaim } from '../dist/claims/index.js'
import {
  contractFhirToFlat, contractFlatToFhir,
  coverageFhirR4ToFlat, coverageFhirR5ToFlat, coverageFlatToFhirR4, coverageFlatToFhirR5,
  insurancePlanFhirToFlat, insurancePlanFlatToFhir,
} from '../dist/converters/index.js'

const payer = 'Organization/example'
const agreement = 'Contract/example'
const document = 'DocumentReference/example'
const plan = 'InsurancePlan/example'
const beneficiary = 'Patient/example'
const policyNumber = 'https://example.org/policy|1234'
const start = '2026-01-01'
const end = '2026-12-31'
const cost = [
  { type: 'http://terminology.hl7.org/CodeSystem/coverage-copay-type|copay', amount: 0, currency: 'EUR' },
  { type: 'http://terminology.hl7.org/CodeSystem/coverage-copay-type|copaypct', percentage: 20 },
]
const compact = (resource) => JSON.parse(JSON.stringify(resource))

test('insured Coverage preserves policy links and zero copay in R4 and R5', () => {
  const claims = {
    [CoverageClaim.Identifier]: policyNumber,
    [CoverageClaim.Status]: 'active',
    [CoverageClaim.Beneficiary]: beneficiary,
    [CoverageClaim.Payor]: payer,
    [CoverageClaim.Class]: 'plan|1234',
    [CoverageClaim.Contract]: agreement,
    [CoverageClaim.CostToBeneficiary]: JSON.stringify(cost),
  }
  const r4 = compact(coverageFlatToFhirR4(claims))
  const r5 = compact(coverageFlatToFhirR5({ ...claims, [CoverageClaim.InsurancePlan]: plan }))
  assert.deepEqual(r4.payor, [{ reference: payer }])
  assert.equal(r5.kind, 'insurance')
  assert.equal(r5.insurer.reference, payer)
  assert.equal(r5.insurancePlan.reference, plan)
  assert.deepEqual(r5.class[0].value, { value: '1234' })
  for (const resource of [r4, r5]) {
    assert.deepEqual(resource.contract, [{ reference: agreement }])
    assert.deepEqual(resource.costToBeneficiary[0].valueMoney, { value: 0, currency: 'EUR' })
    assert.deepEqual(resource.costToBeneficiary[1].valueQuantity, { value: 20, system: 'http://unitsofmeasure.org', code: '%' })
  }
  assert.deepEqual(compact(coverageFhirR4ToFlat(r4)), claims)
  assert.deepEqual(compact(coverageFhirR5ToFlat(r5)), { ...claims, [CoverageClaim.InsurancePlan]: plan })
  assert.throws(() => coverageFlatToFhirR5({ ...claims, [CoverageClaim.Payor]: `${payer},Organization/other` }), /insurer/i)
  assert.throws(() => coverageFlatToFhirR4({ ...claims, [CoverageClaim.CostToBeneficiary]: '[{"percentage":101}]' }), /percentage/i)
})

test('stable Contract and InsurancePlan subsets round-trip across R4 and R5', () => {
  const terms = {
    [ContractClaim.Identifier]: policyNumber,
    [ContractClaim.Status]: 'executed',
    [ContractClaim.Subject]: beneficiary,
    [ContractClaim.Authority]: payer,
    [ContractClaim.AppliesStart]: start,
    [ContractClaim.AppliesEnd]: end,
    [ContractClaim.LegallyBindingReference]: document,
  }
  const product = {
    [InsurancePlanClaim.Identifier]: policyNumber,
    [InsurancePlanClaim.Status]: 'active',
    [InsurancePlanClaim.Name]: 'Example plan',
    [InsurancePlanClaim.OwnedBy]: payer,
    [InsurancePlanClaim.CoverageArea]: 'Location/example',
    [InsurancePlanClaim.PeriodStart]: start,
    [InsurancePlanClaim.PeriodEnd]: end,
  }
  const contract = compact(contractFlatToFhir(terms))
  const insurancePlan = compact(insurancePlanFlatToFhir(product))
  assert.equal(contract.legallyBindingReference.reference, document)
  assert.equal(insurancePlan.ownedBy.reference, payer)
  assert.deepEqual(compact(contractFhirToFlat(contract)), terms)
  assert.deepEqual(compact(insurancePlanFhirToFlat(insurancePlan)), product)
})

test('preserves payer eligibility, authorization and allowed or used amounts for one service', async () => {
  const { CoverageEligibilityRequestClaim: Q, CoverageEligibilityResponseClaim: A } = await import('../dist/claims/index.js')
  const { coverageEligibilityRequestFlatToFhir, coverageEligibilityRequestFhirToFlat, coverageEligibilityResponseFhirToFlat, coverageEligibilityResponseFlatToFhir,
    correlateCoverageEligibilityResponse } =
    await import('../dist/converters/index.js')
  const coverage = 'Coverage/example'
  const service = 'http://snomed.info/sct|80146002'
  const created = '2026-11-27T10:00:00Z'
  const query = {
    [Q.Status]: 'active', [Q.Purpose]: 'benefits', [Q.Patient]: beneficiary,
    [Q.Insurer]: payer, [Q.Created]: created, [Q.Coverage]: coverage,
    [Q.Facility]: 'Location/example', [Q.ProductOrService]: service, [Q.ServicedDate]: '2026-11-28',
  }
  const request = compact(coverageEligibilityRequestFlatToFhir(query))
  assert.deepEqual(request.facility, { reference: 'Location/example' })
  assert.equal(request.item[0].productOrService.coding[0].code, '80146002')
  assert.deepEqual(compact(coverageEligibilityRequestFhirToFlat(request)), query)
  assert.throws(() => coverageEligibilityRequestFhirToFlat({ ...request, item: [...request.item, ...request.item] }), /one service item/)
  assert.throws(() => coverageEligibilityRequestFhirToFlat({
    ...request, servicedDate: undefined, servicedPeriod: { start, end },
  }), /servicedPeriod/)
  const response = {
    [A.Status]: 'active', [A.Purpose]: 'benefits', [A.Patient]: beneficiary,
    [A.Insurer]: payer, [A.Created]: created, [A.Request]: 'CoverageEligibilityRequest/example',
    [A.Outcome]: 'complete', [A.Coverage]: coverage, [A.Inforce]: 'true',
    [A.ProductOrService]: service, [A.Excluded]: 'false', [A.AuthorizationRequired]: 'true',
    [A.Benefit]: JSON.stringify([{ type: 'http://terminology.hl7.org/CodeSystem/benefit-type|benefit', allowed: 10, used: 0 }]),
  }
  const resource = compact(coverageEligibilityResponseFlatToFhir(response))
  assert.equal(resource.insurance[0].item[0].benefit[0].allowedUnsignedInt, 10)
  assert.equal(resource.insurance[0].item[0].benefit[0].usedUnsignedInt, 0)
  assert.equal(resource.insurance[0].item[0].excluded, false)
  assert.deepEqual(compact(coverageEligibilityResponseFhirToFlat(resource)), response)
  assert.throws(() => coverageEligibilityResponseFhirToFlat({ ...resource, insurance: [...resource.insurance, ...resource.insurance] }), /one insurance/)

  const period = { start, end }
  const benefits = {
    ...response,
    [A.BenefitPeriodStart]: start,
    [A.BenefitPeriodEnd]: end,
    [A.Benefit]: JSON.stringify([{
      type: 'http://terminology.hl7.org/CodeSystem/benefit-type|benefit',
      allowed: { value: 300, currency: 'EUR' },
      used: { value: 180, currency: 'EUR' },
    }]),
  }
  const answer = compact(coverageEligibilityResponseFlatToFhir(benefits))
  assert.deepEqual(answer.insurance[0].benefitPeriod, period)
  assert.deepEqual(compact(correlateCoverageEligibilityResponse(query, response[A.Request], answer)), benefits)
  assert.throws(() => correlateCoverageEligibilityResponse({ ...query, [Q.Coverage]: 'Coverage/other' }, response[A.Request], answer), /coverage/i)
  assert.throws(() => correlateCoverageEligibilityResponse(query, 'CoverageEligibilityRequest/other', answer), /request/i)
  assert.throws(() => correlateCoverageEligibilityResponse(query, response[A.Request], { ...answer, outcome: 'partial' }), /complete/i)
})
