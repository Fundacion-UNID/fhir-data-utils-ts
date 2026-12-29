// Flow contract: export the authoritative invoice claims and exact original PDF reference as one R4 or R5 collection. The internal references resolve and the exporting agent is distinct from the clinic. The original is reachable only through its authorized attachment URL. Reject a non-HTTPS, credential-bearing or version-specific FHIR base and omit publisher signatures and executable entries.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as builders from '../dist/builders/index.js'
import { DocumentReferenceClaim as D, InvoiceClaim as I } from '../dist/claims/index.js'
import { FhirVersions } from '../dist/index.js'

const recorded = '2026-12-29T00:00:00Z'
const pdfUrl = 'https://portal.example/api/invoices/pdf?invoice=clinic-123'
const input = {
  invoice: { id: 'clinic-123', claims: {
    [I.Status]: 'issued', [I.Date]: recorded, [I.Issuer]: 'Organization/clinic',
    [I.Recipient]: 'Patient/responsible', [I.TotalGrossValue]: '100.00', [I.TotalGrossCurrency]: 'USD',
  } },
  document: { id: 'original-pdf', claims: {
    [D.Identifier]: 'https://provider.example/content|precise-original',
    [D.ContentType]: 'application/pdf', [D.Location]: pdfUrl, [D.ContentData]: 'c2lnbmVk',
  } },
  projection: { recorded, agent: 'Organization/exporting-portal' },
  provenanceId: 'export-provenance',
}

test('exports a resolvable invoice and original evidence collection for both FHIR versions', () => {
  for (const [version, dateField] of [[FhirVersions.R401, 'date'], [FhirVersions.R5, 'creation']]) {
    const base = 'https://portal.example/fhir/' + version
    const exported = JSON.parse(JSON.stringify(builders.buildDocumentBackedInvoiceCollection({...input, fhirBaseUrl: base}, version)))
    assert.equal(exported.resourceType, 'Bundle')
    assert.equal(exported.type, 'collection')
    const [invoice, evidence, provenance] = exported.entry
    assert.equal(exported.entry.length, 3)
    assert.equal(invoice.resource[dateField], recorded)
    assert.equal(invoice.resource.issuer.reference, 'Organization/clinic')
    assert.equal(invoice.resource.recipient.reference, 'Patient/responsible')
    assert.deepEqual(invoice.resource.totalGross, {value: 100, currency: 'USD'})
    assert.deepEqual(evidence.resource.identifier, [{system: 'https://provider.example/content', value: 'precise-original'}])
    assert.deepEqual(evidence.resource.content, [{attachment: {contentType: 'application/pdf', url: pdfUrl}}])
    assert.equal(provenance.resource.agent[0].who.reference, 'Organization/exporting-portal')
    assert.equal(provenance.fullUrl, base + '/Provenance/export-provenance')
    assert.equal(new URL(provenance.resource.target[0].reference, base + '/').href, invoice.fullUrl)
    assert.equal(new URL(provenance.resource.entity[0].what.reference, base + '/').href, evidence.fullUrl)
    assert.equal(new Set(exported.entry.map(entry => entry.fullUrl)).size, 3)
    assert.ok(exported.entry.every(entry => !entry.request && !entry.response && !entry.resource.signature))
    assert.equal(exported.signature, undefined)
  }
})

test('rejects invalid collection identities and preserves the original PDF source checks', () => {
  const build = options => builders.buildDocumentBackedInvoiceCollection({
    ...input, fhirBaseUrl: 'https://portal.example/fhir/', ...options,
  }, FhirVersions.R5)
  for (const fhirBaseUrl of ['//portal.example/fhir', 'http://portal.example/fhir',
    'https://user@portal.example/fhir', 'https://portal.example/fhir?a=1', 'https://portal.example/fhir#s',
    'https://portal.example/fhir/_history/3', 'https://portal.example/fhir/%5fhistory/3']) {
    assert.throws(() => build({fhirBaseUrl}), /FHIR base/i)
  }
  assert.throws(() => build({provenanceId: 'invalid/provenance'}), /provenance resource id/i)
  assert.throws(() => build({invoice: {...input.invoice, id: '..'}}), /dot segments/i)
  assert.throws(() => build({document: {...input.document, claims: {...input.document.claims, [D.ContentType]: 'application/xml'}}}), /PDF source/i)
})
