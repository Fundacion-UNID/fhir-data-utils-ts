/** Root keys for the version-neutral questionnaire exchange profile. Item paths
 * use the existing indexed flat-claim syntax to preserve repeated groups. */
export const QuestionnaireClaim = Object.freeze({
  Url: 'Questionnaire.url',
  Version: 'Questionnaire.version',
  Status: 'Questionnaire.status',
  Item: 'Questionnaire.item',
} as const)

export const QuestionnaireResponseClaim = Object.freeze({
  Questionnaire: 'QuestionnaireResponse.questionnaire',
  Status: 'QuestionnaireResponse.status',
  Item: 'QuestionnaireResponse.item',
} as const)
