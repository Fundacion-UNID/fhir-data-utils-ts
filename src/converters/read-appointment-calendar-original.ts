import { readBundleResources, readCommunicationBundlePayloads } from '../fhir-bundle.js'
import type { FhirResource } from '../fhir-types.js'
import type { SupportedAppointmentFhirRelease } from './convert-appointment-communication.js'
import { isPlainObject } from './convert-shared.js'

export type AppointmentCalendarBinding = Readonly<{
  communicationId: string
  appointmentId: string
  documentId: string
  subjectReference: string
}>

/** Reads the selected inline calendar from an already authorized clinical Communication batch. */
export function readAppointmentCalendarOriginal(
  input: unknown,
  release: SupportedAppointmentFhirRelease,
  binding: AppointmentCalendarBinding,
): Uint8Array {
  if (release !== 'r4' && release !== 'r5') throw new TypeError('fhir_release_unsupported')

  const { communicationId, appointmentId, documentId, subjectReference } = binding
  if (![communicationId, appointmentId, documentId].every(isResourceId) ||
      typeof subjectReference !== 'string' || !subjectReference || /\s/u.test(subjectReference)) {
    throw new TypeError('fhir_calendar_binding_invalid')
  }

  const matches = readCommunicationBundlePayloads(input).filter(({ communication }) =>
    communication.id === communicationId)
  const selected = matches[0]
  if (matches.length !== 1 || reference(selected.communication.subject) !== subjectReference) {
    throw new TypeError('fhir_calendar_communication_binding_invalid')
  }

  const resources = readBundleResources(selected.bundle)
  const appointments = selectResource(resources, 'Appointment', appointmentId)
  const documentReference = 'DocumentReference/' + documentId
  if (appointments.length !== 1 || !hasUniqueReference(appointments[0].supportingInformation, documentReference)) {
    throw new TypeError('fhir_calendar_appointment_binding_invalid')
  }
  const documents = selectResource(resources, 'DocumentReference', documentId)
  const document = documents[0]
  if (documents.length !== 1 || document.status !== 'current' ||
      reference(document.subject) !== subjectReference ||
      !hasUniqueReference(appointmentContext(document, release), 'Appointment/' + appointmentId)) {
    throw new TypeError('fhir_calendar_document_binding_invalid')
  }

  const content = Array.isArray(document.content) ? document.content : []
  const calendars = content.flatMap(item => {
    const attachment = isPlainObject(item) ? item.attachment : undefined
    return isPlainObject(attachment) && attachment.contentType === 'text/calendar' ? [attachment] : []
  })
  const calendar = calendars[0]
  if (calendars.length !== 1 || calendar.url !== undefined || typeof calendar.data !== 'string' ||
      calendar.data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(calendar.data)) {
    throw new TypeError('fhir_calendar_attachment_invalid')
  }
  const binary = globalThis.atob(calendar.data)
  const size = release === 'r4' ? binary.length : String(binary.length)
  if (globalThis.btoa(binary) !== calendar.data || (calendar.size !== undefined && calendar.size !== size)) {
    throw new TypeError('fhir_calendar_attachment_invalid')
  }
  return Uint8Array.from(binary, character => character.charCodeAt(0))
}

function isResourceId(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9.-]{1,64}$/u.test(value)
}

function selectResource(resources: readonly FhirResource[], type: string, id: string): readonly FhirResource[] {
  return resources.filter(resource => resource.resourceType === type && resource.id === id)
}

function reference(value: unknown): unknown {
  return isPlainObject(value) ? value.reference : undefined
}

function hasUniqueReference(value: unknown, target: string): boolean {
  return Array.isArray(value) && value.filter(item => reference(item) === target).length === 1
}

function appointmentContext(document: FhirResource, release: SupportedAppointmentFhirRelease): unknown {
  if (release === 'r5') return document.context
  return isPlainObject(document.context) ? document.context.related : undefined
}
