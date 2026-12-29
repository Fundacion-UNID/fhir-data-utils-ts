// Flow contract: 1) author one clinical Communication per authorized appointment; 2) bind each exact calendar to its own Appointment and DocumentReference; 3) recover both files byte for byte under R4 and R5 without crossing Communication boundaries.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as fhir from '../dist/index.js'

const fhirBase = 'https://example.invalid/fhir'
const fixture = fhir.FHIR_APPOINTMENT_COMMUNICATION_TEST_DATA
const {payload: existingPayload, ...communication} = fixture.communication
const first = {
  communication,
  appointment: {
    ...fixture.appointment,
    supportingInformation: [{...fixture.appointment.supportingInformation[0], display: 'Calendar attachment'}],
  },
  documentId: fixture.calendarDocument.id,
  bytes: Uint8Array.from(Buffer.from(fixture.calendarData, 'base64')),
}
const second = {
  communication: {...communication, id: 'communication-two'},
  appointment: {...first.appointment, id: 'appointment-two', supportingInformation: undefined},
  documentId: 'calendar-two',
  bytes: Uint8Array.from(Buffer.from('BEGIN:VCALENDAR\r\nX-WR-CALNAME:Révision\r\nEND:VCALENDAR\r\n', 'utf8')),
}

function binding(item) {
  return {
    communicationId: item.communication.id,
    appointmentId: item.appointment.id,
    documentId: item.documentId,
    subjectReference: item.communication.subject.reference,
  }
}

test('authors usable R4 and R5 batches with version-specific context and exact bytes', () => {
  for (const release of ['r4', 'r5']) {
    const batch = fhir.buildAppointmentCalendarBatch([first, second], release, fhirBase)
    assert.deepEqual(batch.entry.map(entry => entry.resource.id), [communication.id, second.communication.id])
    for (const [index, item] of [first, second].entries()) {
      assert.deepEqual(fhir.readAppointmentCalendarOriginal(batch, release, binding(item)), item.bytes)
      const {bundle} = fhir.readCommunicationBundlePayloads(batch)[index]
      const document = fhir.findBundleResources(bundle, 'DocumentReference')[0]
      assert.deepEqual(bundle.entry.map(entry => entry.fullUrl), [
        fhirBase + '/Appointment/' + item.appointment.id, fhirBase + '/DocumentReference/' + item.documentId,
      ])
      if (index === 0) {
        const appointment = fhir.findBundleResources(bundle, 'Appointment')[0]
        assert.equal(appointment.supportingInformation[0].display, 'Calendar attachment')
      }
      const appointmentRef = {reference: 'Appointment/' + item.appointment.id}
      assert.deepEqual(document.context, release === 'r4' ? {related: [appointmentRef]} : [appointmentRef])
      assert.equal(document.content[0].attachment.size, release === 'r4' ? item.bytes.length : String(item.bytes.length))
    }
    assert.equal(first.appointment.supportingInformation.length, 1)
    assert.equal(second.appointment.supportingInformation, undefined)
  }
})

test('rejects inputs that cannot be authored without overwriting content or losing a binding', () => {
  for (const inputs of [
    [],
    [first, {...second, communication: first.communication}],
    [{...first, communication: {...communication, payload: existingPayload}}],
    [{...first, communication: {...communication, subject: undefined}}],
    [{...first, appointment: {...first.appointment, id: 'not an id'}}],
    [{...first, bytes: new Uint8Array()}],
  ]) {
    assert.throws(() => fhir.buildAppointmentCalendarBatch(inputs, 'r4', fhirBase), /fhir_calendar_batch/)
  }
})

test('rejects an untrusted resource namespace shape', () => {
  for (const base of ['http://example.invalid', 'https://example.invalid/fhir?_format=json', 'https://example.invalid/fhir/_history/one']) {
    assert.throws(() => fhir.buildAppointmentCalendarBatch([first], 'r5', base), /fhir_calendar_batch_namespace/)
  }
})

test('rejects an R5 Appointment linked to a different subject', () => {
  const appointment = {...first.appointment, subject: {reference: 'Patient/different'}}
  assert.throws(
    () => fhir.buildAppointmentCalendarBatch([{...first, appointment}], 'r5', fhirBase),
    /fhir_calendar_batch_appointment/,
  )
})
