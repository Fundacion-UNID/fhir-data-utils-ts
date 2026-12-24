// Flow contract: imported questionnaire definitions and submitted answers retain version, order, nesting and typed values through explicit flat-claim exchange.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  questionnaireFhirToFlat,
  questionnaireFlatToFhir,
  questionnaireResponseFhirToFlat,
  questionnaireResponseFlatToFhir,
} from '../dist/index.js'

const canonicalUrl = 'https://example.org/fhir/Questionnaire/emergency-support'
const questionnaire = {
  resourceType: 'Questionnaire',
  id: 'emergency-support',
  url: canonicalUrl,
  version: '2',
  status: 'active',
  language: 'es',
  title: 'Apoyo en emergencias',
  item: [{
    linkId: 'contact',
    text: 'Contacto',
    type: 'group',
    repeats: true,
    item: [{
      linkId: 'interpreter',
      type: 'choice',
      required: false,
      code: [{system: 'http://loinc.org', code: '54588-9'}],
      answerOption: [{valueCoding: {system: 'http://loinc.org', code: 'LA33-6'}}],
    }, {
      linkId: 'note',
      type: 'string',
      enableWhen: [{question: 'interpreter', operator: '=', answerCoding: {system: 'http://loinc.org', code: 'LA33-6'}}],
    }],
  }],
}
const response = {
  resourceType: 'QuestionnaireResponse',
  questionnaire: canonicalUrl + '|2',
  status: 'completed',
  subject: {reference: 'Patient/donor'},
  source: {reference: 'RelatedPerson/respondent'},
  item: ['primero, texto libre', 'segundo'].map(valueString => ({
    linkId: 'contact',
    item: [{linkId: 'note', answer: [{valueString}]}],
  })),
}

test('round-trips an R4 questionnaire and maps closed choices to R5', () => {
  const claims = questionnaireFhirToFlat(questionnaire, 'R4')
  assert.ok(Object.values(claims).every(value => typeof value === 'string'))
  assert.deepEqual(questionnaireFlatToFhir(claims, 'R4'), questionnaire)
  const r5 = questionnaireFlatToFhir(claims, 'R5')
  assert.equal(r5.item[0].item[0].type, 'coding')
  assert.equal(r5.item[0].item[0].answerConstraint, 'optionsOnly')
  assert.deepEqual(questionnaireFhirToFlat(r5, 'R5'), claims)
})

test('preserves repeated answer groups and links the response to the exact definition', () => {
  const responseClaims = questionnaireResponseFhirToFlat(response, 'R5')
  const definitionClaims = questionnaireFhirToFlat(questionnaire, 'R4')
  assert.deepEqual(questionnaireResponseFlatToFhir(responseClaims, definitionClaims, 'R4'), response)
  assert.throws(() => questionnaireResponseFlatToFhir(
    questionnaireResponseFhirToFlat({...response, questionnaire: canonicalUrl + '|1'}, 'R4'), definitionClaims, 'R5',
  ), /questionnaire_response_version_mismatch/)
})

test('rejects unusable native resources and flat claims that cannot be projected exactly', () => {
  const claims = questionnaireFhirToFlat(questionnaire, 'R4')
  assert.throws(() => questionnaireFhirToFlat({...questionnaire, item: [{linkId: 'x', type: 'unsupported'}]}, 'R4'), /questionnaire_item_type_invalid/)
  assert.throws(() => questionnaireFlatToFhir({...claims, 'Questionnaire.item[1].linkId': 'missing-type'}, 'R4'), /questionnaire_item_type_invalid/)
  assert.throws(() => questionnaireResponseFhirToFlat({...response, questionnaire: canonicalUrl}, 'R5'), /questionnaire_response_version_required/)
})

test('projects response identifier cardinality explicitly and rejects an ambiguous R4 export', () => {
  const definition = questionnaireFhirToFlat(questionnaire, 'R4')
  const identifier = {system: 'https://example.org/responses', value: '001'}
  const fromR4 = questionnaireResponseFhirToFlat({...response, identifier}, 'R4')
  assert.deepEqual(questionnaireResponseFlatToFhir(fromR4, definition, 'R5').identifier, [identifier])
  assert.deepEqual(questionnaireResponseFlatToFhir(fromR4, definition, 'R4').identifier, identifier)
  const multiple = questionnaireResponseFhirToFlat({...response, identifier: [identifier, {...identifier, value: '002'}]}, 'R5')
  assert.throws(() => questionnaireResponseFlatToFhir(multiple, definition, 'R4'), /questionnaire_response_r4_projection_unsupported/)
})

test('rejects conflicting flat positions and answers absent from the pinned form', () => {
  const definition = questionnaireFhirToFlat(questionnaire, 'R4')
  assert.throws(() => questionnaireFlatToFhir({...definition, 'Questionnaire.item': 'collision'}, 'R4'), /questionnaire_claim_shape_invalid/)
  assert.throws(() => questionnaireFlatToFhir({...definition, 'Questionnaire.resourceType': 'Patient'}, 'R4'), /questionnaire_claim_path_invalid/)
  const unknown = questionnaireResponseFhirToFlat({
    ...response, item: [{linkId: 'contact', item: [{linkId: 'other', answer: [{valueString: 'value'}]}]}],
  }, 'R4')
  assert.throws(() => questionnaireResponseFlatToFhir(unknown, definition, 'R4'), /questionnaire_response_link_id_unknown/)
})

test('keeps coded question and answer identities in compact system-code tokens', () => {
  const definition = questionnaireFhirToFlat(questionnaire, 'R4')
  assert.equal(definition['Questionnaire.item[0].item[0].code[0]'], 'http://loinc.org|54588-9')
  assert.equal(definition['Questionnaire.item[0].item[0].answerOption[0].valueCoding'], 'http://loinc.org|LA33-6')
  assert.equal(definition['Questionnaire.item[0].item[0].answerOption[0].valueCoding.system'], undefined)
  assert.deepEqual(questionnaireFlatToFhir(definition, 'R4'), questionnaire)
})

test('imports a versioned panel with a contained answer list and item translations', () => {
  const panel = {
    ...questionnaire,
    meta: {versionId: 'repository-sequence', lastUpdated: '2026-01-01T10:00:00Z'},
    contained: [{
      resourceType: 'ValueSet', id: 'options', status: 'active',
      compose: {include: [{system: 'http://loinc.org', concept: [{code: 'LA33-6', display: 'Yes'}]}]},
    }],
    item: [{
      linkId: 'interpreter', type: 'choice', text: '¿Necesita intérprete?',
      _text: {extension: [{
        url: 'http://hl7.org/fhir/StructureDefinition/translation',
        extension: [{url: 'lang', valueCode: 'fr'}, {url: 'content', valueString: 'Avez-vous besoin d’un interprète ?'}],
      }]},
      answerValueSet: '#options',
    }],
  }
  const claims = questionnaireFhirToFlat(panel, 'R4')
  const {meta, ...definition} = panel
  assert.deepEqual(questionnaireFlatToFhir(claims, 'R4'), definition)
  assert.throws(() => questionnaireFhirToFlat({...panel, meta: {security: [{code: 'R'}]}}, 'R4'), /questionnaire_native_metadata_unsupported/)
  assert.throws(() => questionnaireFhirToFlat({...panel, contained: []}, 'R4'), /questionnaire_answer_value_set_missing/)
})

test('validates coded emergency answers against the exact closed options in the pinned panel', () => {
  const panel = {
    ...questionnaire,
    item: [{
      linkId: 'preferred-language',
      type: 'choice',
      code: [{system: 'http://loinc.org', code: '54899-0'}],
      answerOption: [{valueCoding: {system: 'urn:ietf:bcp:47', code: 'es'}}],
    }],
  }
  const definition = questionnaireFhirToFlat(panel, 'R4')
  const answered = {
    ...response,
    item: [{
      linkId: 'preferred-language',
      answer: [{valueCoding: {system: 'urn:ietf:bcp:47', code: 'es'}}],
    }],
  }
  assert.deepEqual(questionnaireResponseFlatToFhir(questionnaireResponseFhirToFlat(answered, 'R4'), definition, 'R4'), answered)
  for (const value of [
    {valueCoding: {system: 'http://loinc.org', code: 'LA44-3'}},
    {valueCoding: {system: 'urn:ietf:bcp:47', code: 'unlisted'}},
    {valueString: 'free text'},
  ]) {
    const changed = {...answered, item: [{linkId: 'preferred-language', answer: [value]}]}
    assert.throws(() => questionnaireResponseFlatToFhir(
      questionnaireResponseFhirToFlat(changed, 'R4'), definition, 'R4',
    ), /questionnaire_response_answer_not_allowed/)
  }
})
