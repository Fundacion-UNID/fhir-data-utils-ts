// Flow contract: insurance converters preserve typed coverage and correlate the exact payer response. An explicit service date must agree with the request. Reported financial balances require the selected payer coding, currency and benefit scope.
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
    correlateCoverageEligibilityResponse, readCoverageEligibilityBalances } =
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
  const serviceDay = query[Q.ServicedDate]
  const sameDay = {start: serviceDay, end: serviceDay}
  const correlate = fields => compact(correlateCoverageEligibilityResponse(query, response[A.Request], { ...answer, ...fields }))
  assert.deepEqual(correlate({servicedDate: serviceDay}), benefits)
  assert.deepEqual(correlate({servicedPeriod: sameDay}), benefits)
  for (const fields of [
    {servicedDate: '2026-11-27'},
    {servicedPeriod: {start: '2026-11-27', end: serviceDay}},
    {servicedPeriod: {start: serviceDay}},
    {servicedDate: serviceDay, servicedPeriod: sameDay},
  ]) {
    assert.throws(() => correlate(fields), /service date/i)
  }
  const codes = 'https://payer.example.test/benefits'
  const deductible = codes + '|deductible'
  const outOfPocketMaximum = codes + '|out-of-pocket-maximum'
  const coinsurance = codes + '|coinsurance'
  const profile = {insurer: payer, currency: 'USD', minorUnitDigits: 2, deductible, outOfPocketMaximum, coinsurance}
  const money = value => ({value, currency: 'USD'})
  const rows = [
    {type: deductible, allowed: money(1000.07), used: money(750.03)},
    {type: outOfPocketMaximum, allowed: money(5000), used: money(5000)},
    {type: coinsurance, allowed: '20 percent'},
  ]
  function read(entries = rows, patch = {}, policy = profile, item = {}) {
    const resource = compact(coverageEligibilityResponseFlatToFhir({
      ...response, ...patch, [A.Benefit]: JSON.stringify(entries),
    }))
    Object.assign(resource.insurance[0].item[0], item)
    return readCoverageEligibilityBalances(query, response[A.Request], resource, policy)
  }
  assert.deepEqual(read(), {
    coverageInForce: true, serviceExcluded: false, authorizationRequired: true, currency: 'USD',
    deductible: {allowedMinor: 100007, usedMinor: 75003, remainingMinor: 25004},
    outOfPocketMaximum: {allowedMinor: 500000, usedMinor: 500000, remainingMinor: 0},
    coinsurance: '20 percent',
  })
  assert.deepEqual(read([{type: deductible, allowed: money(100)}]).deductible, {allowedMinor: 10000})
  assert.equal(read(rows, {[A.Inforce]: 'false'}).deductible, undefined)
  assert.equal(read(rows, {[A.Excluded]: 'true'}).coinsurance, undefined)
  assert.equal(read(rows, {[A.Inforce]: undefined}).outOfPocketMaximum, undefined)
  assert.throws(() => read([...rows, rows[0]]), /ambiguous/i)
  assert.throws(() => read([{...rows[0], used: {value: 50, currency: 'CAD'}}]), /currency/i)
  assert.throws(() => read([{...rows[0], used: money(2.005)}]), /precision/i)
  assert.throws(() => read(rows, {[A.BenefitPeriodEnd]: '2026-11-27'}), /benefit period/i)
  assert.equal(read(rows, {[A.BenefitPeriodStart]: '2026-11-28T00:00:00-08:00'}).deductible.remainingMinor, 25004)
  assert.throws(() => read(rows, {[A.BenefitPeriodStart]: '2026-02-30'}), /calendar date/i)
  const alternateCoding = [{allowedMoney: money(50), usedMoney: money(10), type: {
    coding: [{system: codes, code: 'other'}, {system: codes, code: 'deductible'}],
  }}]
  assert.equal(read(rows, {}, profile, {benefit: alternateCoding}).deductible.remainingMinor, 4000)
  const network = {coding: [{system: codes, code: 'in-network'}]}
  assert.throws(() => read(rows, {}, profile, {network}), /scope/i)
  assert.equal(read(rows, {}, {...profile, scope: {network: codes + '|in-network'}}, {network}).deductible.remainingMinor, 25004)

})

test('exports the signed source as a linked DocumentReference in both native FHIR releases', async () => {
  const { DocumentReferenceClaim: D } = await import('../dist/claims/index.js')
  const { FhirVersions } = await import('../dist/index.js')
  const { documentBackedContractFlatToFhir } = await import('../dist/converters/index.js')
  const link = 'https://example.org/fhir/Binary/agreement-source'
  const claims = { [ContractClaim.Identifier]: policyNumber, [ContractClaim.Authority]: payer }
  const input = {
    contract: { id: 'agreement', claims },
    document: { id: 'agreement-source', claims: {
      [D.Identifier]: 'agreement-original',
      [D.ContentType]: 'application/pdf',
      [D.Location]: link,
      [D.ContentData]: 'c2lnbmVk',
    } },
  }
  for (const version of [FhirVersions.R401, FhirVersions.R5]) {
    const projected = compact(documentBackedContractFlatToFhir(input, version))
    assert.deepEqual(projected, {
      contract: {
        resourceType: 'Contract', id: 'agreement',
        identifier: [{ system: 'https://example.org/policy', value: '1234' }],
        authority: [{ reference: payer }],
        legallyBindingReference: { reference: 'DocumentReference/agreement-source' },
      },
      documentReference: {
        resourceType: 'DocumentReference', id: 'agreement-source', status: 'current',
        identifier: [{ value: 'agreement-original' }],
        content: [{ attachment: { contentType: 'application/pdf', url: link } }],
      },
    })
    assert.equal(claims[ContractClaim.LegallyBindingReference], undefined)
  }
  assert.throws(() => documentBackedContractFlatToFhir(input, '6.0.0'), /FHIR version/i)
  assert.throws(() => documentBackedContractFlatToFhir({
    ...input, document: { ...input.document, id: undefined },
  }, FhirVersions.R5), /resource ids/i)
  assert.throws(() => documentBackedContractFlatToFhir({
    ...input,
    contract: { ...input.contract, claims: { ...claims, [ContractClaim.LegallyBindingReference]: document } },
  }, FhirVersions.R401), /binding/i)
  for (const location of [undefined, 'file:///private/agreement.pdf', 'https://user@example.org/agreement']) {
    assert.throws(() => documentBackedContractFlatToFhir({
      ...input, document: { ...input.document, claims: { ...input.document.claims, [D.Location]: location } },
    }, FhirVersions.R5), /source URL/i)
  }
})

test('exports the verified insurance SearchParameter names and keeps native payer versions explicit', async () => {
  const { ContractParameters, CoverageParameters, InsurancePlanParameters } = await import('../dist/search-models/index.js')
  const { parseFhirSearchParameter, buildFhirSearchQuery } = await import('../dist/fhir-search-parameters.js')
  assert.equal(ContractParameters.Authority, 'org.hl7.fhir.api.Contract.authority')
  assert.equal(InsurancePlanParameters.OwnedBy, 'org.hl7.fhir.api.InsurancePlan.owned-by')
  assert.equal(CoverageParameters.PayorR4, 'org.hl7.fhir.api.Coverage.payor')
  assert.equal(CoverageParameters.InsurerR5, 'org.hl7.fhir.api.Coverage.insurer')
  const payerParameter = CoverageParameters.InsurerR5.split('.').at(-1)
  const filter = parseFhirSearchParameter({ name: payerParameter, type: 'reference', value: payer })
  assert.equal(new URLSearchParams(buildFhirSearchQuery([filter])).get('insurer'), payer)
})
