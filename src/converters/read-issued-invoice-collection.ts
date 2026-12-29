import { readBundleResources } from '../fhir-bundle.js'
import type { FhirBundle, FhirResource } from '../fhir-types.js'
import { isPlainObject } from './convert-shared.js'

type IssuedInvoiceBinding = Readonly<{
  invoiceIdentifier: string
  issuerReference: string
  recipientReference: string
  pdfIdentifier: string
  ublIdentifier: string
}>

/** Reads two original byte streams from a trusted, already authenticated FHIR collection. */
export function readIssuedInvoiceCollection(binding: IssuedInvoiceBinding, bundle: FhirBundle): Readonly<{
  pdf: Uint8Array
  ubl: Uint8Array
}> {
  if (bundle.type !== 'collection' || Object.values(binding).some(value => typeof value !== 'string' || !value.trim()) ||
      binding.pdfIdentifier === binding.ublIdentifier) {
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
  return {
    pdf: readInlineOriginal(resources, subject, binding.pdfIdentifier, 'application/pdf'),
    ubl: readInlineOriginal(resources, subject, binding.ublIdentifier, 'application/xml'),
  }
}

function hasIdentifier(resource: FhirResource, expected: string): boolean {
  return Array.isArray(resource.identifier) && resource.identifier.some(identifier => isPlainObject(identifier) && identifier.value === expected)
}

function reference(value: unknown): string | undefined {
  return isPlainObject(value) && typeof value.reference === 'string' && value.reference.trim() ? value.reference : undefined
}

function readInlineOriginal(resources: readonly FhirResource[], subject: string, identifier: string, mediaType: string): Uint8Array {
  const documents = resources.filter(resource => resource.resourceType === 'DocumentReference' && hasIdentifier(resource, identifier))
  const document = documents[0]
  if (documents.length !== 1 || document.status !== 'current' || reference(document.subject) !== subject) {
    throw new TypeError('Invoice document binding did not resolve to one current DocumentReference')
  }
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
