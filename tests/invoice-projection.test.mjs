// Flow contract: project canonical invoice claims and link the authorized PDF as source evidence in R4 and R5 without claiming a signature over the export.
import assert from 'node:assert/strict'
import test from 'node:test'
import { DocumentReferenceClaim as D, InvoiceClaim as I } from '../dist/claims/index.js'
import { FhirVersions } from '../dist/index.js'
import * as converters from '../dist/converters/index.js'

const issuedAt = '2026-12-28T12:00:00Z'
const sourceUrl = 'https://example.org/fhir/Binary/invoice-original'
const input = {
  invoice: { id: 'case-invoice', claims: {
    [I.Identifier]: 'https://example.org/invoices|case-invoice',
    [I.Status]: 'issued', [I.Date]: issuedAt,
    [I.Issuer]: 'Organization/hospital', [I.Recipient]: 'Patient/recipient',
    [I.TotalGrossValue]: '360.00', [I.TotalGrossCurrency]: 'USD',
  } },
  document: { id: 'invoice-source', claims: {
    [D.ContentType]: 'application/pdf', [D.Location]: sourceUrl,
    [D.ContentData]: 'c2lnbmVk',
  } },
  projection: { recorded: issuedAt, agent: 'Organization/exporter' },
}

test('links the unchanged PDF from a version-specific Invoice via Provenance', () => {
  for (const [version, dateKey] of [[FhirVersions.R401, 'date'], [FhirVersions.R5, 'creation']]) {
    const { invoice, documentReference, provenance } = converters.documentBackedInvoiceFlatToFhir(input, version)
    assert.equal(invoice.resourceType, 'Invoice')
    assert.equal(invoice[dateKey], issuedAt)
    assert.equal(invoice[dateKey === 'date' ? 'creation' : 'date'], undefined)
    assert.deepEqual(invoice.totalGross, { value: 360, currency: 'USD' })
    assert.deepEqual(invoice.recipient, { reference: 'Patient/recipient' })
    assert.deepEqual(documentReference.content, [{ attachment: { contentType: 'application/pdf', url: sourceUrl } }])
    assert.deepEqual(provenance.target, [{ reference: 'Invoice/case-invoice' }])
    assert.deepEqual(provenance.entity, [{ role: 'source', what: { reference: 'DocumentReference/invoice-source' } }])
    assert.deepEqual(provenance.agent, [{ who: { reference: 'Organization/exporter' } }])
    assert.equal(provenance.signature, undefined)
  }
})

test('rejects an unsafe PDF link and incomplete money instead of inventing values', () => {
  const project = (value, version = FhirVersions.R5) => converters.documentBackedInvoiceFlatToFhir(value, version)
  assert.throws(() => project(input, '6.0.0'), /FHIR version/i)
  assert.throws(() => project({ ...input, document: { ...input.document, claims: {
    ...input.document.claims, [D.Location]: 'https://user@example.org/original',
  } } }), /HTTPS PDF/i)
  assert.throws(() => project({ ...input, invoice: { ...input.invoice, claims: {
    ...input.invoice.claims, [I.TotalGrossCurrency]: undefined,
  } } }), /amount and currency/i)
})
