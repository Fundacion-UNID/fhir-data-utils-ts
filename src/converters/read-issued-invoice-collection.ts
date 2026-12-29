import { FhirVersions } from '../constants/fhir-versions.js'
import { readBundleResources } from '../fhir-bundle.js'
import type { FhirBundle, FhirResource } from '../fhir-types.js'
import { isPlainObject } from './convert-shared.js'

type InvoiceEncounter = Readonly<{
  reference: string
  fhirVersion: typeof FhirVersions[keyof typeof FhirVersions]
}>

type IssuedInvoiceBinding = Readonly<{
  invoiceIdentifier: string
  issuerReference: string
  recipientReference: string
  subjectReference?: string
  encounter?: InvoiceEncounter
  pdfIdentifier: string
  ublIdentifier: string
  appendedDocument?: Readonly<{ identifier: string; mediaType: string }>
}>

/** Reads exact originals and an explicitly requested appended document from a trusted, already authenticated FHIR collection. */
export function readIssuedInvoiceCollection(binding: IssuedInvoiceBinding, bundle: FhirBundle): Readonly<{
  pdf: Uint8Array
  ubl: Uint8Array
  appendedDocument?: Uint8Array
}> {
  const { appendedDocument, subjectReference, encounter, ...invoiceBinding } = binding
  if (bundle.type !== 'collection' || Object.values(invoiceBinding).some(value => !nonEmptyString(value)) ||
      (subjectReference !== undefined && !nonEmptyString(subjectReference)) ||
      binding.pdfIdentifier === binding.ublIdentifier ||
      (appendedDocument !== undefined && (!isPlainObject(appendedDocument) ||
        !nonEmptyString(appendedDocument.identifier) || !nonEmptyString(appendedDocument.mediaType) ||
        appendedDocument.identifier === binding.pdfIdentifier || appendedDocument.identifier === binding.ublIdentifier))) {
    throw new TypeError('Invalid issued invoice collection binding')
  }
  const resources = readBundleResources(bundle)
  const invoices = resources.filter(resource => resource.resourceType === 'Invoice' && hasIdentifier(resource, binding.invoiceIdentifier))
  const invoice = invoices[0]
  if (invoices.length !== 1 || invoice.status !== 'issued' ||
      reference(invoice.issuer) !== binding.issuerReference || reference(invoice.recipient) !== binding.recipientReference) {
    throw new TypeError('Expected exactly one issued invoice for the bound issuer and recipient')
  }
  const subject = reference(invoice.subject)
  if (!subject) throw new TypeError('Expected a subject on the issued invoice')
  if (subjectReference !== undefined && subject !== subjectReference) {
    throw new TypeError('The issued invoice does not match the expected subject')
  }
  if (encounter !== undefined) assertEncounterCharges(invoice, resources, subject, encounter)
  const pdf = findBoundDocument(resources, subject, binding.pdfIdentifier)
  const ubl = findBoundDocument(resources, subject, binding.ublIdentifier)
  const originals = { pdf: readInlineOriginal(pdf, 'application/pdf'), ubl: readInlineOriginal(ubl, 'application/xml') }
  if (!appendedDocument) return originals

  const appended = findBoundDocument(resources, subject, appendedDocument.identifier)
  const relations = Array.isArray(appended.relatesTo)
    ? appended.relatesTo.filter(relation => isPlainObject(relation) && relation.code === 'appends') : []
  if (!nonEmptyString(pdf.id) || appended === pdf || relations.length !== 1 ||
      reference(relations[0].target) !== `DocumentReference/${pdf.id}` ||
      resources.some(resource => resource !== pdf && resource.resourceType === 'DocumentReference' && resource.id === pdf.id)) {
    throw new TypeError('Expected the appended document to refer to the exact invoice PDF')
  }
  return { ...originals, appendedDocument: readInlineOriginal(appended, appendedDocument.mediaType) }
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && !!value.trim()
}

function hasIdentifier(resource: FhirResource, expected: string): boolean {
  return Array.isArray(resource.identifier) && resource.identifier.some(identifier => isPlainObject(identifier) && identifier.value === expected)
}

function reference(value: unknown): string | undefined {
  return isPlainObject(value) && typeof value.reference === 'string' && value.reference.trim() ? value.reference : undefined
}

function assertEncounterCharges(invoice: FhirResource, resources: readonly FhirResource[], subject: string, encounter: InvoiceEncounter) {
  const failure = () => new TypeError('Invoice charges do not match the selected Encounter')
  if (!isPlainObject(encounter) || typeof encounter.reference !== 'string' ||
      !/^Encounter\/[A-Za-z0-9][A-Za-z0-9.-]{0,63}$/u.test(encounter.reference)) throw failure()
  const r4 = encounter.fhirVersion === FhirVersions.R4 || encounter.fhirVersion === FhirVersions.R401
  if ((!r4 && encounter.fhirVersion !== FhirVersions.R5) || !Array.isArray(invoice.lineItem) || !invoice.lineItem.length) {
    throw failure()
  }
  const charges = new Map<string, FhirResource | undefined>()
  for (const resource of resources) {
    if (resource.resourceType === 'ChargeItem' && typeof resource.id === 'string') {
      const key = 'ChargeItem/' + resource.id
      charges.set(key, charges.has(key) ? undefined : resource)
    }
  }
  for (const item of invoice.lineItem) {
    const chargeReference = isPlainObject(item) && item.chargeItemCodeableConcept === undefined
      ? reference(item.chargeItemReference) : undefined
    const charge = chargeReference ? charges.get(chargeReference) : undefined
    if (!charge || reference(charge.subject) !== subject ||
        reference(r4 ? charge.context : charge.encounter) !== encounter.reference ||
        (r4 ? charge.encounter : charge.context) !== undefined) throw failure()
  }
}

function findBoundDocument(resources: readonly FhirResource[], subject: string, identifier: string): FhirResource {
  const documents = resources.filter(resource => resource.resourceType === 'DocumentReference' && hasIdentifier(resource, identifier))
  const document = documents[0]
  if (documents.length !== 1 || document.status !== 'current' || reference(document.subject) !== subject) {
    throw new TypeError('Invoice document binding did not resolve to one current DocumentReference')
  }
  return document
}

function readInlineOriginal(document: FhirResource, mediaType: string): Uint8Array {
  const attachments = Array.isArray(document.content) ? document.content.flatMap(item => {
    const attachment = isPlainObject(item) ? item.attachment : undefined
    return isPlainObject(attachment) && attachment.contentType === mediaType ? [attachment] : []
  }) : []
  const attachment = attachments[0]
  if (attachments.length !== 1 || attachment.url !== undefined || typeof attachment.data !== 'string' ||
      attachment.data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(attachment.data)) {
    throw new TypeError('Expected exactly one inline invoice original with base64 data')
  }
  const decoded = globalThis.atob(attachment.data)
  if (globalThis.btoa(decoded) !== attachment.data) throw new TypeError('Invalid inline invoice original encoding')
  return Uint8Array.from(decoded, byte => byte.charCodeAt(0))
}
