import { QuestionnaireClaim, QuestionnaireResponseClaim } from '../claims/questionnaire-claims.js'
import { codingFromValue, codingToValue, fhirResourceToFlatClaims, flatClaimsToFhirResource, isPlainObject } from './convert-shared.js'
import type { FhirResource, FlatClaims } from './convert-shared.js'

export type QuestionnaireFhirRelease = 'R4' | 'R5'

const r5Types = new Set([
  'group', 'display', 'question', 'boolean', 'decimal', 'integer', 'date', 'dateTime',
  'time', 'string', 'text', 'url', 'coding', 'attachment', 'reference', 'quantity',
])
const r4Types = new Set([...r5Types].filter(type => type !== 'question' && type !== 'coding').concat('choice', 'open-choice'))
const forbiddenResourcePath = /^(?:Questionnaire|QuestionnaireResponse)\.(?:resourceType|meta)(?:\.|\[|#|$)/u
const unsafePath = /(?:^|\.)(?:__proto__|prototype|constructor)(?:\.|\[|#|$)/u
const codingPath = /\.(?:useContext\[\d+\]\.code|(?:code|coding)\[\d+\]|[a-z][A-Za-z]*Coding)$/u
const claimPath = /^(?:[A-Za-z_][A-Za-z_0-9]*(?:\[(?:0|[1-9][0-9]{0,3})\])?)(?:\.[A-Za-z_][A-Za-z_0-9]*(?:\[(?:0|[1-9][0-9]{0,3})\])?)*(?:#type)?$/u

function field(resource: Record<string, unknown>, key: string, error: string): string {
  const value = resource[key]
  if (typeof value !== 'string' || value.length === 0 || value.trim() !== value) {
    throw new TypeError(error)
  }
  return value
}

function records(value: unknown): readonly Record<string, unknown>[] {
  if (value === undefined) return []
  if (!Array.isArray(value) || !Array.from(value).every(isPlainObject)) throw new TypeError('questionnaire_items_invalid')
  return value
}

function checkRelease(release: QuestionnaireFhirRelease): void {
  if (release !== 'R4' && release !== 'R5') throw new TypeError('questionnaire_fhir_release_unsupported')
}

function mapDefinitionItems(value: unknown, from: QuestionnaireFhirRelease, to: QuestionnaireFhirRelease, ids: Set<string>): object[] {
  return records(value).map(item => {
    const linkId = field(item, 'linkId', 'questionnaire_link_id_required')
    if (ids.has(linkId)) throw new TypeError('questionnaire_duplicate_link_id')
    ids.add(linkId)
    const type = field(item, 'type', 'questionnaire_item_type_invalid')
    if (!(from === 'R4' ? r4Types : r5Types).has(type)) throw new TypeError('questionnaire_item_type_invalid')
    const result = { ...item }
    if (from === 'R4') {
      if ('answerConstraint' in item || 'disabledDisplay' in item) throw new TypeError('questionnaire_r4_item_field_unsupported')
      if (type === 'choice' || type === 'open-choice') {
        result.type = 'coding'
        if (item.answerOption !== undefined || item.answerValueSet !== undefined) {
          result.answerConstraint = type === 'choice' ? 'optionsOnly' : 'optionsOrString'
        } else if (type === 'open-choice') {
          throw new TypeError('questionnaire_open_choice_options_required')
        }
      }
    } else if (to === 'R4') {
      if (type === 'question' || 'disabledDisplay' in item || item.answerConstraint === 'optionsOrType') {
        throw new TypeError('questionnaire_r4_projection_unsupported')
      }
      if (type === 'coding') result.type = item.answerConstraint === 'optionsOrString' ? 'open-choice' : 'choice'
      else if ('answerConstraint' in item) throw new TypeError('questionnaire_r4_projection_unsupported')
      delete result.answerConstraint
    }
    if ('item' in item) result.item = mapDefinitionItems(item.item, from, to, ids)
    return result
  })
}

function checkedClaims(claims: FlatClaims, type: string): FlatClaims {
  const entries = Object.entries(claims)
  for (const [path, value] of entries) {
    if (!path.startsWith(type + '.') || !claimPath.test(path) || unsafePath.test(path)
      || forbiddenResourcePath.test(path) || path.split('.').length > 48 || typeof value !== 'string') {
      throw new TypeError('questionnaire_claim_path_invalid')
    }
    if (path.endsWith('#type')) {
      const leaf = claims[path.slice(0, -5)]
      if ((value !== 'boolean' || (leaf !== 'true' && leaf !== 'false'))
        && (value !== 'number' || typeof leaf !== 'string' || !leaf || !Number.isFinite(Number(leaf)))) {
        throw new TypeError('questionnaire_claim_type_invalid')
      }
    }
  }
  return claims
}

function compactCodings(claims: FlatClaims): FlatClaims {
  for (const [path, code] of Object.entries(claims)) {
    if (!path.endsWith('.code') || code === undefined) continue
    const stem = path.slice(0, -5)
    if (!codingPath.test(stem)) continue
    const system = claims[stem + '.system']
    if (!code || code.includes('|') || (system !== undefined && (!system || system.includes('|')))) {
      throw new TypeError('questionnaire_coding_invalid')
    }
    claims[stem] = codingToValue({system, code})
    delete claims[stem + '.system']
    delete claims[path]
  }
  return claims
}

function expandCodings(claims: FlatClaims): FlatClaims {
  const expanded = {...claims}
  for (const [path, token] of Object.entries(claims)) {
    if (!codingPath.test(path)) continue
    const coding = codingFromValue(token)?.[0]
    if (!coding || codingToValue(coding) !== token || expanded[path + '.code'] !== undefined
      || expanded[path + '.system'] !== undefined) {
      throw new TypeError('questionnaire_coding_invalid')
    }
    delete expanded[path]
    expanded[path + '.code'] = coding.code
    if (coding.system !== undefined) expanded[path + '.system'] = coding.system
  }
  return expanded
}

function flatten(resource: FhirResource, type: string): FlatClaims {
  if (resource.resourceType !== type || 'meta' in resource || (type === 'QuestionnaireResponse' && 'contained' in resource)) {
    throw new TypeError('questionnaire_native_resource_unsupported')
  }
  const { '@context': _context, ...claims } = fhirResourceToFlatClaims(resource)
  return checkedClaims(compactCodings(claims), type)
}

function inflate(claims: FlatClaims, type: string): FhirResource {
  const resource = flatClaimsToFhirResource(expandCodings(checkedClaims(claims, type)))
  const projected = flatten(resource, type)
  if (Object.keys(projected).length !== Object.keys(claims).length
    || Object.entries(claims).some(([path, value]) => projected[path] !== value)) {
    throw new TypeError('questionnaire_claim_shape_invalid')
  }
  return resource
}

function withoutTransportMetadata(resource: FhirResource): FhirResource {
  const {meta, ...body} = resource
  if (meta !== undefined && (!isPlainObject(meta)
    || Object.keys(meta).some(key => key !== 'versionId' && key !== 'lastUpdated'))) {
    throw new TypeError('questionnaire_native_metadata_unsupported')
  }
  return body
}

function checkAnswerLists(resource: FhirResource): void {
  const valueSets = new Set<string>()
  for (const contained of records(resource.contained)) {
    const id = field(contained, 'id', 'questionnaire_answer_value_set_id_required')
    if (contained.resourceType !== 'ValueSet' || valueSets.has(id) || 'contained' in contained) {
      throw new TypeError('questionnaire_contained_resource_unsupported')
    }
    valueSets.add(id)
  }
  const pending = [...records(resource.item)]
  while (pending.length) {
    const item = pending.pop()!
    if (typeof item.answerValueSet === 'string' && item.answerValueSet.startsWith('#')
      && !valueSets.has(item.answerValueSet.slice(1))) {
      throw new TypeError('questionnaire_answer_value_set_missing')
    }
    pending.push(...records(item.item))
  }
}

function definition(resource: FhirResource, from: QuestionnaireFhirRelease, to: QuestionnaireFhirRelease): FhirResource {
  checkRelease(from)
  checkRelease(to)
  const url = field(resource, 'url', 'questionnaire_url_required')
  const version = field(resource, 'version', 'questionnaire_version_required')
  if (!/^[a-z][a-z0-9+.-]*:[^|\s]+$/iu.test(url) || /[|\s]/u.test(version)) {
    throw new TypeError('questionnaire_canonical_invalid')
  }
  const status = field(resource, 'status', 'questionnaire_status_required')
  if (!['draft', 'active', 'retired', 'unknown'].includes(status)) throw new TypeError('questionnaire_status_invalid')
  if (to === 'R4' && ('versionAlgorithmString' in resource || 'versionAlgorithmCoding' in resource || 'copyrightLabel' in resource)) {
    throw new TypeError('questionnaire_r4_projection_unsupported')
  }
  checkAnswerLists(resource)
  return {
    ...resource,
    ...('item' in resource ? {item: mapDefinitionItems(resource.item, from, to, new Set())} : {}),
  }
}

function inspectResponse(resource: FhirResource, release: QuestionnaireFhirRelease): void {
  checkRelease(release)
  const canonical = field(resource, 'questionnaire', 'questionnaire_response_version_required')
  if (!/^[a-z][a-z0-9+.-]*:[^|\s]+\|[^|\s]+$/iu.test(canonical)) {
    throw new TypeError('questionnaire_response_version_required')
  }
  const status = field(resource, 'status', 'questionnaire_response_status_required')
  if (!['in-progress', 'completed', 'amended', 'entered-in-error', 'stopped'].includes(status)) {
    throw new TypeError('questionnaire_response_status_invalid')
  }
  for (const item of records(resource.item)) inspectResponseItem(item)
}

function inspectResponseItem(item: Record<string, unknown>): void {
  field(item, 'linkId', 'questionnaire_link_id_required')
  if ('item' in item && 'answer' in item) throw new TypeError('questionnaire_response_item_answer_conflict')
  for (const child of records(item.item)) inspectResponseItem(child)
  for (const answer of records(item.answer)) {
    if (Object.keys(answer).filter(key => /^value[A-Z]/u.test(key)).length !== 1) {
      throw new TypeError('questionnaire_response_answer_value_required')
    }
    for (const child of records(answer.item)) inspectResponseItem(child)
  }
}

/** Explicit import for versioned R4/R5 definitions. Indexed paths retain item order and hierarchy. */
export function questionnaireFhirToFlat(resource: FhirResource, release: QuestionnaireFhirRelease): FlatClaims {
  return flatten(definition(withoutTransportMetadata(resource), release, 'R5'), 'Questionnaire')
}

export function questionnaireFlatToFhir(claims: FlatClaims, release: QuestionnaireFhirRelease): FhirResource {
  return definition(inflate(claims, 'Questionnaire'), 'R5', release)
}

function matchResponseItems(responseItems: unknown, definitionItems: unknown): void {
  const definitionById = new Map(records(definitionItems).map(item => [item.linkId, item]))
  for (const item of records(responseItems)) {
    const question = definitionById.get(item.linkId)
    if (!question) throw new TypeError('questionnaire_response_link_id_unknown')
    matchResponseItems(item.item, question.item)
    for (const answer of records(item.answer)) {
      validateInlineCodedAnswer(question, answer)
      matchResponseItems(answer.item, question.item)
    }
  }
}

/** Enforce the inline coding choices without resolving external value sets.
 * R4 open-choice and the equivalent R5 constraint permit a literal string.
 */
function validateInlineCodedAnswer(question: Record<string, unknown>, answer: Record<string, unknown>): void {
  if (!['choice', 'open-choice', 'coding'].includes(String(question.type))
    || question.answerConstraint === 'optionsOrType') return
  const allowed = records(question.answerOption).map(option => option.valueCoding).filter(isPlainObject)
  if (!allowed.length) return
  if (typeof answer.valueString === 'string'
    && (question.type === 'open-choice' || question.answerConstraint === 'optionsOrString')) return
  const coding = answer.valueCoding
  if (!isPlainObject(coding) || !allowed.some(option =>
    option.system === coding.system && option.code === coding.code
    && (option.version === undefined || option.version === coding.version))) {
    throw new TypeError('questionnaire_response_answer_not_allowed')
  }
}

function normalizeResponseIdentifiers(resource: FhirResource, release: QuestionnaireFhirRelease): FhirResource {
  if (resource.identifier === undefined) return resource
  if (release === 'R4') {
    if (!isPlainObject(resource.identifier)) throw new TypeError('questionnaire_response_r4_identifier_invalid')
    return {...resource, identifier: [resource.identifier]}
  }
  records(resource.identifier)
  return resource
}

/** Import captures declared answers only. A matching definition is required at export. */
export function questionnaireResponseFhirToFlat(resource: FhirResource, release: QuestionnaireFhirRelease): FlatClaims {
  inspectResponse(resource, release)
  return flatten(normalizeResponseIdentifiers(withoutTransportMetadata(resource), release), 'QuestionnaireResponse')
}

export function questionnaireResponseFlatToFhir(
  claims: FlatClaims,
  definitionClaims: FlatClaims,
  release: QuestionnaireFhirRelease,
): FhirResource {
  const response = inflate(claims, 'QuestionnaireResponse')
  inspectResponse(response, release)
  const form = questionnaireFlatToFhir(definitionClaims, release)
  const canonical = definitionClaims[QuestionnaireClaim.Url] + '|' + definitionClaims[QuestionnaireClaim.Version]
  if (claims[QuestionnaireResponseClaim.Questionnaire] !== canonical) {
    throw new TypeError('questionnaire_response_version_mismatch')
  }
  matchResponseItems(response.item, form.item)
  if (release === 'R4' && response.identifier !== undefined) {
    const identifiers = records(response.identifier)
    if (identifiers.length !== 1) throw new TypeError('questionnaire_response_r4_projection_unsupported')
    return {...response, identifier: identifiers[0]}
  }
  return response
}
