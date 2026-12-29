import type { FhirBundle, FhirResource } from '../fhir-types.js'
import type { SupportedAppointmentFhirRelease } from '../converters/convert-appointment-communication.js'
import { isPlainObject } from '../converters/convert-shared.js'
import { fhirHttpsBaseNamespace } from './fhir-https-base-namespace.js'

export type AppointmentCalendarMessage = Readonly<{
  communication: FhirResource
  appointment: FhirResource
  documentId: string
  bytes: Uint8Array
}>

/** Packages supplied originals in a native clinical batch. The caller supplies authorized metadata and bytes. */
export function buildAppointmentCalendarBatch(
  messages: readonly AppointmentCalendarMessage[],
  release: SupportedAppointmentFhirRelease,
  fhirBaseUrl: string,
): FhirBundle {
  if (release !== 'r4' && release !== 'r5') throw new TypeError('fhir_release_unsupported')
  const namespace = fhirHttpsBaseNamespace(fhirBaseUrl)
  if (!namespace) throw new TypeError('fhir_calendar_batch_namespace_invalid')
  if (!messages.length) throw new TypeError('fhir_calendar_batch_messages_required')

  const communicationIds = new Set<string>()
  const entry = messages.map(({ communication, appointment, documentId, bytes }) => {
    const subject = isPlainObject(communication.subject) ? communication.subject : undefined
    if (communication.resourceType !== 'Communication' || !isCalendarResourceId(communication.id) ||
        communication.payload !== undefined || communicationIds.has(communication.id) ||
        typeof subject?.reference !== 'string' || !subject.reference || /\s/u.test(subject.reference) ||
        appointment.resourceType !== 'Appointment' || !isCalendarResourceId(appointment.id) ||
        !isCalendarResourceId(documentId) || !(bytes instanceof Uint8Array) || !bytes.length) {
      throw new TypeError('fhir_calendar_batch_message_invalid')
    }
    communicationIds.add(communication.id)

    const documentPath = 'DocumentReference/' + documentId
    const appointmentPath = 'Appointment/' + appointment.id
    const documentUrl = namespace + '/' + documentPath
    if (release === 'r5' && appointment.subject !== undefined &&
        (!isPlainObject(appointment.subject) || appointment.subject.reference !== subject.reference)) {
      throw new TypeError('fhir_calendar_batch_appointment_subject_mismatch')
    }
    const projectedAppointment = {
      ...appointment,
      supportingInformation: bindCalendarReference(appointment.supportingInformation, documentPath, documentUrl),
    }
    const context = [{ reference: appointmentPath }]
    const document: FhirResource = {
      resourceType: 'DocumentReference',
      id: documentId,
      status: 'current',
      subject,
      context: release === 'r4' ? { related: context } : context,
      content: [{ attachment: {
        contentType: 'text/calendar',
        size: release === 'r4' ? bytes.length : String(bytes.length),
        data: encodeBase64(bytes),
      } }],
    }
    const collection: FhirBundle = {
      resourceType: 'Bundle',
      type: 'collection',
      entry: [
        { fullUrl: namespace + '/' + appointmentPath, resource: projectedAppointment },
        { fullUrl: documentUrl, resource: document },
      ],
    }
    return {
      resource: {
        ...communication,
        payload: [{ contentAttachment: {
          contentType: 'application/fhir+json',
          data: encodeBase64(new TextEncoder().encode(JSON.stringify(collection))),
        } }],
      },
      request: { method: 'POST', url: 'Communication' },
    }
  })
  return { resourceType: 'Bundle', type: 'batch', entry }
}

function bindCalendarReference(value: unknown, path: string, url: string): readonly unknown[] {
  const references = value ?? []
  if (!Array.isArray(references)) throw new TypeError('fhir_calendar_batch_appointment_invalid')
  let matched = false
  const updated = references.map(item => {
    if (!isPlainObject(item) || (item.reference !== path && item.reference !== url)) return item
    if (matched) throw new TypeError('fhir_calendar_batch_appointment_ambiguous_reference')
    matched = true
    return { ...item, reference: path }
  })
  return matched ? updated : [...updated, { reference: path }]
}

function isCalendarResourceId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9.-]{1,64}$/u.test(value) && value !== '.' && value !== '..'
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return globalThis.btoa(binary)
}
