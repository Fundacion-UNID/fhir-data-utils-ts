// Copyright 2026 Conéctate Soluciones y Aplicaciones SL under the Apache License, Version 2.0.
import { DocumentReferenceClaim } from '../claims/document-reference-claims.js'
import { InvoiceClaim } from '../claims/invoice-claims.js'
import { FhirVersions } from '../constants/fhir-versions.js'
import { identifierFromValue, type FhirResource, type FlatClaims } from './convert-shared.js'

const fhirId = /^[A-Za-z0-9.-]{1,64}$/
const invoiceStatuses = new Set(['draft', 'issued', 'balanced', 'cancelled', 'entered-in-error'])
type IndexedResource = Readonly<{ id: string; claims: FlatClaims }>

/** Projects invoice totals and links the original PDF. The caller authorizes the document URL and supplies the projection agent. */
export function documentBackedInvoiceFlatToFhir(
  input: Readonly<{
    invoice: IndexedResource
    document: IndexedResource
    projection: Readonly<{ recorded: string; agent: string }>
  }>,
  version: typeof FhirVersions.R401 | typeof FhirVersions.R5,
): Readonly<{ invoice: FhirResource; documentReference: FhirResource; provenance: FhirResource }> {
  if (version !== FhirVersions.R401 && version !== FhirVersions.R5) {
    throw new TypeError('Unsupported document-backed Invoice FHIR version')
  }
  if ([input.invoice.id, input.document.id].some(id => typeof id !== 'string' || !fhirId.test(id))) {
    throw new TypeError('Document-backed Invoice requires FHIR resource ids')
  }
  const claims = input.invoice.claims
  const status = claims[InvoiceClaim.Status]
  if (!status || !invoiceStatuses.has(status)) throw new TypeError('Invoice requires a valid status')
  const source = input.document.claims
  const url = URL.parse(source[DocumentReferenceClaim.Location] ?? '')
  if (source[DocumentReferenceClaim.ContentType] !== 'application/pdf' ||
      !url || url.protocol !== 'https:' || url.username || url.password || url.hash) {
    throw new TypeError('Document-backed Invoice requires an HTTPS PDF source URL')
  }
  const { agent, recorded } = input.projection
  if (!agent.trim() || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(recorded) ||
      !Number.isFinite(Date.parse(recorded))) {
    throw new TypeError('Invoice projection requires a provenance agent and recorded instant')
  }
  const identifier = identifierFromValue(claims[InvoiceClaim.Identifier])
  const sourceIdentifier = identifierFromValue(source[DocumentReferenceClaim.Identifier])
  const dateField = version === FhirVersions.R401 ? 'date' : 'creation'
  return {
    invoice: {
      resourceType: 'Invoice', id: input.invoice.id, status,
      identifier: identifier ? [identifier] : undefined,
      [dateField]: claims[InvoiceClaim.Date],
      subject: reference(claims[InvoiceClaim.Subject]),
      recipient: reference(claims[InvoiceClaim.Recipient]),
      issuer: reference(claims[InvoiceClaim.Issuer], claims[InvoiceClaim.IssuerDisplay]),
      totalNet: money(claims[InvoiceClaim.TotalNetValue], claims[InvoiceClaim.TotalNetCurrency]),
      totalGross: money(claims[InvoiceClaim.TotalGrossValue], claims[InvoiceClaim.TotalGrossCurrency]),
      paymentTerms: claims[InvoiceClaim.PaymentTerms],
    },
    documentReference: {
      resourceType: 'DocumentReference', id: input.document.id, status: 'current',
      identifier: sourceIdentifier ? [sourceIdentifier] : undefined,
      content: [{ attachment: { contentType: 'application/pdf', url: url.href } }],
    },
    provenance: {
      resourceType: 'Provenance',
      target: [{ reference: `Invoice/${input.invoice.id}` }],
      recorded,
      agent: [{ who: { reference: agent } }],
      entity: [{ role: 'source', what: { reference: `DocumentReference/${input.document.id}` } }],
    },
  }
}

function reference(value?: string, display?: string) {
  return value ? { reference: value, ...(display ? { display } : {}) } : undefined
}

function money(amount?: string, currency?: string) {
  if (amount === undefined && currency === undefined) return undefined
  if (amount === undefined || currency === undefined ||
      !/^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(amount) || !/^[A-Z]{3}$/.test(currency)) {
    throw new TypeError('Invoice money requires a decimal amount and currency code')
  }
  const value = Number(amount)
  const normalized = amount.includes('.') ? amount.replace(/0+$/, '').replace(/\.$/, '') : amount
  if (!Number.isFinite(value) || (normalized !== '-0' && String(value) !== normalized)) {
    throw new TypeError('Invoice amount cannot be represented without loss')
  }
  return { value, currency }
}
