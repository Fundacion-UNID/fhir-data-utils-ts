// Flow contract: read both exact inline invoice originals from the authenticated collection for the expected issuer, buyer, subject when selected, and document references. Reject ambiguous or off-scope records before delivery, including a charge for another encounter of the same patient. When an appended document is requested, bind it to the exact PDF reference and reject missing, ambiguous or off-scope evidence.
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

test('requires the independently selected clinical subject even when the billing recipient matches', () => {
  const clinical = {...binding, subjectReference: subject.reference}
  const selected = collection(invoice, pdfDocument, ublDocument)
  const foreignSubject = {reference: 'Patient/another-person-with-the-same-billing-recipient'}
  const foreign = collection(...[invoice, pdfDocument, ublDocument].map(resource => ({...resource, subject: foreignSubject})))
  assert.equal(Buffer.from(converters.readIssuedInvoiceCollection(clinical, selected).pdf).toString(), pdf)
  assert.throws(() => converters.readIssuedInvoiceCollection(clinical, foreign), /expected subject/i)
  assert.throws(() => converters.readIssuedInvoiceCollection({...clinical, subjectReference: ' '}, selected), /binding/i)
  assert.equal(Buffer.from(converters.readIssuedInvoiceCollection(binding, foreign).pdf).toString(), pdf)
})

test('binds every selected invoice charge to the same patient and Encounter in R4 and R5', () => {
  const encounterReference = 'Encounter/selected'
  for (const [fhirVersion, key] of [['4.0', 'context'], ['5.0', 'encounter']]) {
    const clinical = {...binding, subjectReference: subject.reference, encounter: {reference: encounterReference, fhirVersion}}
    const line = id => ({chargeItemReference: {reference: 'ChargeItem/' + id}})
    const charge = id => ({resourceType: 'ChargeItem', id, subject, [key]: {reference: encounterReference}})
    const selected = {...invoice, lineItem: [line('consultation'), line('tests')]}
    const recover = (invoice, ...charges) => converters.readIssuedInvoiceCollection(clinical,
      collection(invoice, pdfDocument, ublDocument, ...charges))
    const first = charge('consultation')
    const second = charge('tests')
    assert.equal(Buffer.from(recover(selected, second, first).pdf).toString(), pdf)
    for (const bad of [
      [{...second, [key]: {reference: 'Encounter/another-visit'}}, first],
      [{...second, subject: {reference: 'Patient/foreign'}}, first],
      [second, first, first],
      [second],
    ]) assert.throws(() => recover(selected, ...bad), /Encounter/)
    assert.throws(() => recover(invoice, first, second), /Encounter/)
    assert.throws(() => recover({...selected, lineItem: [...selected.lineItem, {chargeItemCodeableConcept: {text: 'unbound'}}]}, first, second), /Encounter/)
  }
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

test('recovers an explicitly bound appended document as exact bytes', () => {
  const appendedDocument = {identifier: 'receipt-1', mediaType: 'application/json'}
  const pdfWithId = {...pdfDocument, id: 'invoice-pdf'}
  const bytes = '{"paymentStatus":"paid"}\n'
  const appends = {code: 'appends', target: {reference: 'DocumentReference/invoice-pdf'}}
  const receipt = {...document(appendedDocument.identifier, [attach(appendedDocument.mediaType, bytes)]),
    id: 'receipt', relatesTo: [appends]}
  const recover = (...otherResources) => converters.readIssuedInvoiceCollection(
    {...binding, appendedDocument}, collection(invoice, ublDocument, pdfWithId, ...otherResources))
  const recovered = recover(receipt)
  assert.equal(Buffer.from(recovered.appendedDocument).toString('utf8'), bytes)
  assert.equal(Buffer.from(recovered.pdf).toString('utf8'), pdf)
  assert.equal(Buffer.from(recovered.ubl).toString('utf8'), ubl)
  assert.throws(() => recover(), /document binding/i)
  assert.throws(() => recover(receipt, receipt), /document binding/i)
  assert.throws(() => recover({...receipt, subject: {reference: 'Patient/other'}}), /document binding/i)
  for (const invalidReceipt of [
    {...receipt, relatesTo: [ {...appends, target: {reference: 'DocumentReference/other'}} ]},
    {...receipt, relatesTo: [appends, appends]},
    {...receipt, relatesTo: [{...appends, code: 'signs'}]},
    {...receipt, id: pdfWithId.id},
  ]) assert.throws(() => recover(invalidReceipt), /appended document/i)
  assert.throws(() => recover(receipt, {...pdfWithId, identifier: [{value: 'unrelated'}]}), /appended document/i)
  assert.throws(() => recover({...receipt, content: [attach('text/plain', bytes)]}), /inline invoice original/i)
})
