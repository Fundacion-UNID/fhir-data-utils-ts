// Flow contract: an R5 id-only subscription callback carries an event cursor and focus reference. The receiver can verify and reread the source without accepting resource data from the callback.
import assert from 'node:assert/strict'
import test from 'node:test'
import * as fhir from '../dist/index.js'

const subscriptionReference='Subscription/institutional-notices'
const topic='https://publisher.example.invalid/SubscriptionTopic/institutional-notices'
const focusReference='CommunicationRequest/notice-01'
const timestamp='2026-12-15T00:00:00.000Z'
const envelope={
  subscriptionReference,topic,eventNumber:'17',eventsSinceSubscriptionStart:'17',timestamp,focusReference,
  statusFullUrl:'urn:uuid:062c25c1-bcfa-49d5-a78e-ea661caf4ec1',
}
test('reads an id-only resource-change signal without requiring inline record data',()=>{
  const bundle=fhir.buildSubscriptionNotificationR5(envelope)
  assert.deepEqual(fhir.parseIdOnlySubscriptionNotificationR5(bundle),{
    type:'event-notification',subscriptionReference,topic,
    events:[{eventNumber:'17',timestamp,focusReference}],
  })
  assert.throws(()=>fhir.parseSubscriptionNotificationR5(bundle),/focus_missing/)
})

test('rejects resource data or invalid event counters on the id-only route',()=>{
  const content=fhir.buildSubscriptionNotificationR5({...envelope,focusFullUrl:'https://publisher.example.invalid/'+focusReference,
    focusResource:{resourceType:'CommunicationRequest',id:'notice-01'}})
  assert.throws(()=>fhir.parseIdOnlySubscriptionNotificationR5(content),/id_only/)
  const malformed=fhir.buildSubscriptionNotificationR5(envelope)
  malformed.entry[0].resource.notificationEvent[0].eventNumber='-1'
  assert.throws(()=>fhir.parseIdOnlySubscriptionNotificationR5(malformed),/counter_invalid/)
})
