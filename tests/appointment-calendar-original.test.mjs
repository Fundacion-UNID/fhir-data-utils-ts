// Flow contract: 1) read the selected Communication in a clinical batch; 2) resolve its own Appointment and current DocumentReference for the bound subject; 3) recover exact inline calendar bytes and reject ambiguous, off-subject or external content.
import assert from 'node:assert/strict'
import test from 'node:test'

import * as fhir from '../dist/index.js'

const fixture = fhir.FHIR_APPOINTMENT_COMMUNICATION_TEST_DATA
const binding = {
  communicationId: fixture.communicationId,
  appointmentId: fixture.appointment.id,
  documentId: fixture.calendarDocument.id,
  subjectReference: fixture.subjectReference,
}
const original = Uint8Array.from(Buffer.from(fixture.calendarData, 'base64'))

function entry({
  communication = fixture.communication,
  appointment = fixture.appointment,
  documents = [fixture.calendarDocument],
} = {}) {
  const resource = {
    ...communication,
    payload: [{contentAttachment: {
      contentType: 'application/fhir+json',
      data: Buffer.from(JSON.stringify({
        resourceType: 'Bundle',
        type: 'collection',
        entry: [appointment, ...documents].map(resource => ({resource})),
      })).toString('base64'),
    }}],
  }
  return {resource, request: {method: 'POST', url: 'Communication'}}
}

function batch(...entry) {
  return {resourceType: 'Bundle', type: 'batch', entry}
}

test('reads only the selected appointment calendar from a multi-Communication batch', () => {
  const unrelated = entry({
    communication: {...fixture.communication, id: 'other-communication'},
    documents: [{...fixture.calendarDocument, content: [{attachment: {
      contentType: 'text/calendar', data: Buffer.from('Different bytes').toString('base64'),
    }}]}],
  })
  const inputs = [
    ['r4', fixture.calendarDocument],
    ['r5', {
      ...fixture.calendarDocument,
      context: [{reference: fixture.appointmentReference}],
      content: [{attachment: {...fixture.calendarDocument.content[0].attachment, size: String(original.length)}}],
    }],
  ]
  for (const [release, document] of inputs) {
    assert.deepEqual(
      fhir.readAppointmentCalendarOriginal(batch(unrelated, entry({documents: [document]})), release, binding),
      original,
    )
  }
})

test('will not resolve a missing document through another Communication in the same batch', () => {
  const unrelated = entry({communication: {...fixture.communication, id: 'other-communication'}})
  assert.throws(
    () => fhir.readAppointmentCalendarOriginal(batch(entry({documents: []}), unrelated), 'r4', binding),
    /document_binding/,
  )
})

test('rejects duplicate Communication IDs, off-subject documents and missing appointment links', () => {
  assert.throws(() => fhir.readAppointmentCalendarOriginal(batch(entry(), entry()), 'r4', binding), /communication_binding/)
  for (const document of [
    {...fixture.calendarDocument, subject: {reference: 'Patient/other'}},
    {...fixture.calendarDocument, context: {related: [{reference: 'Appointment/other'}]}},
    {...fixture.calendarDocument, status: 'superseded'},
  ]) {
    assert.throws(
      () => fhir.readAppointmentCalendarOriginal(batch(entry({documents: [document]})), 'r4', binding),
      /document_binding/,
    )
  }
  assert.throws(
    () => fhir.readAppointmentCalendarOriginal(batch(entry({documents: [fixture.calendarDocument, fixture.calendarDocument]})), 'r4', binding),
    /document_binding/,
  )
  assert.throws(
    () => fhir.readAppointmentCalendarOriginal(batch(entry({appointment: {...fixture.appointment, supportingInformation: []}})), 'r4', binding),
    /appointment_binding/,
  )
})

test('rejects ambiguous, external and noncanonical calendar data', () => {
  const attachment = fixture.calendarDocument.content[0].attachment
  for (const options of [
    [attachment, attachment],
    [{...attachment, url: 'https://example.invalid/calendar.ics'}],
    [{...attachment, data: 'Zh=='}],
    [{...attachment, size: 1}],
    [{...attachment, contentType: 'application/pdf'}],
  ]) {
    const document = {...fixture.calendarDocument, content: options.map(attachment => ({attachment}))}
    assert.throws(
      () => fhir.readAppointmentCalendarOriginal(batch(entry({documents: [document]})), 'r4', binding),
      /calendar_attachment/,
    )
  }
})
