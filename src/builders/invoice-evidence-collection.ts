import { documentBackedInvoiceFlatToFhir } from '../converters/convert-invoice.js'

type InvoiceProjectionInput = Parameters<typeof documentBackedInvoiceFlatToFhir>[0]
type InvoiceProjectionVersion = Parameters<typeof documentBackedInvoiceFlatToFhir>[1]
type CollectionInput = InvoiceProjectionInput & Readonly<{ fhirBaseUrl: string; provenanceId: string }>

/** Package the derived invoice and its authorized PDF reference as an interoperable FHIR collection. */
export function buildDocumentBackedInvoiceCollection(input: CollectionInput, version: InvoiceProjectionVersion) {
  const base = URL.parse(input.fhirBaseUrl)
  if (!base || base.protocol !== 'https:' || base.username || base.password || base.search || base.hash ||
    !/^\/(?:[A-Za-z0-9._~-]+\/)*[A-Za-z0-9._~-]*$/u.test(base.pathname) ||
    base.pathname.split('/').includes('_history')) {
    throw new TypeError('Invoice collection requires a versionless HTTPS FHIR base URL')
  }
  const { invoice: invoiceInput, document, provenanceId } = input
  if (typeof provenanceId !== 'string' || !/^[A-Za-z0-9.-]{1,64}$/u.test(provenanceId)) {
    throw new TypeError('Invoice collection requires a valid provenance resource id')
  }
  if ([invoiceInput.id, document.id, provenanceId].some(id => id === '.' || id === '..')) {
    throw new TypeError('Invoice collection resource ids cannot be URL dot segments')
  }

  const { invoice, documentReference, provenance } = documentBackedInvoiceFlatToFhir(input, version)
  const namespace = base.origin + base.pathname.replace(/\/$/u, '')
  return {
    resourceType: 'Bundle' as const,
    type: 'collection' as const,
    entry: [
      { fullUrl: namespace + '/Invoice/' + invoiceInput.id, resource: invoice },
      { fullUrl: namespace + '/DocumentReference/' + document.id, resource: documentReference },
      { fullUrl: namespace + '/Provenance/' + provenanceId, resource: { ...provenance, id: provenanceId } },
    ],
  }
}
