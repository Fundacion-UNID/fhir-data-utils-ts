// Flow contract: read both exact inline invoice originals from the authenticated collection for the expected issuer, buyer and document references. Reject ambiguous or off-scope records before delivery.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as converters from '../dist/converters/index.js'

const binding = {
  invoiceIdentifier: 'INV-1', issuerReference: 'Organization/seller', recipientReference: 'Organization/buyer',
  pdfIdentifier: 'INV-1-pdf', ublIdentifier: 'INV-1-json',
}
const subject = { reference: 'Patient/subject' }
const pdf = '%PDF-1.4\n%%EOF\n'
const ubl = '<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"/>'
const attach = (contentType, body) => ({ attachment: { contentType, data: btoa(body) } })
const document = (identifier, content) => ({ resourceType: 'DocumentReference', identifier: [{value: identifier}], status: 'current', subject, content })
const invoice = { resourceType: 'Invoice', identifier: [{ value: binding.invoiceIdentifier }], status: 'issued', subject,
  issuer: { reference: binding.issuerReference }, recipient: { reference: binding.recipientReference } }
const pdfDocument = document(binding.pdfIdentifier, [attach('application/pdf', pdf)])
const ublDocument = document(binding.ublIdentifier, [attach('application/json', '{}'), attach('application/xml', ubl)])
const collection = (...resources) => ({ resourceType: 'Bundle', type: 'collection', entry: resources.map(resource => ({resource})) })
const read = (...resources) => converters.readIssuedInvoiceCollection(binding, collection(...resources))

test('recovers PDF and UBL bytes, scoped to the paid invoice rather than resource order', () => {
  const originals = read(ublDocument, invoice, pdfDocument, document('unrelated', [attach('application/pdf', 'other')]))
  assert.equal(Buffer.from(originals.pdf).toString('utf8'), pdf)
  assert.equal(Buffer.from(originals.ubl).toString('utf8'), ubl)
})

test('rejects another buyer or seller, duplicates, unbound subjects and linked or malformed originals', () => {
  for (const change of [{ recipient: {reference: 'Organization/other'} }, {issuer: {reference: 'Organization/other'}}, {status: 'draft'}]) {
    assert.throws(() => read({...invoice, ...change}, pdfDocument, ublDocument), /issued invoice/i)
  }
  assert.throws(() => read(invoice, invoice, pdfDocument, ublDocument), /issued invoice/i)
  assert.throws(() => read(invoice, pdfDocument, pdfDocument, ublDocument), /document binding/i)
  assert.throws(() => read(invoice, pdfDocument, {...ublDocument, subject: {reference: 'Patient/other'}}), /document binding/i)
  for (const content of [[], [attach('application/xml', ubl), attach('application/xml', ubl)],
    [{attachment: {contentType: 'application/xml', url: 'https://example.org/invoice.xml', data: btoa(ubl)}}],
    [{attachment: {contentType: 'application/xml', data: 'not base64'}}]]) {
    assert.throws(() => read(invoice, pdfDocument, {...ublDocument, content}), /inline invoice original/i)
  }
})
