import { documentBackedInvoiceFlatToFhir } from '../converters/convert-invoice.js'

import { fhirHttpsBaseNamespace } from './fhir-https-base-namespace.js'

type InvoiceProjectionInput = Parameters<typeof documentBackedInvoiceFlatToFhir>[0]
type InvoiceProjectionVersion = Parameters<typeof documentBackedInvoiceFlatToFhir>[1]
type CollectionInput = InvoiceProjectionInput & Readonly<{ fhirBaseUrl: string; provenanceId: string }>

/** Package the derived invoice and its authorized PDF reference as an interoperable FHIR collection. */
export function buildDocumentBackedInvoiceCollection(input: CollectionInput, version: InvoiceProjectionVersion) {
  const namespace = fhirHttpsBaseNamespace(input.fhirBaseUrl)
  if (!namespace) {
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
