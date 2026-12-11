import type { ClaimSpec } from './claim-types.js'

/** Compact claims keyed by the standard FHIR R4 Specimen search names. */
export const SpecimenClaim = Object.freeze({
  Accession: 'Specimen.accession',
  Collected: 'Specimen.collected',
  Collector: 'Specimen.collector',
  Container: 'Specimen.container',
  Identifier: 'Specimen.identifier',
  Parent: 'Specimen.parent',
  Status: 'Specimen.status',
  Subject: 'Specimen.subject',
  Type: 'Specimen.type',
} as const)

export type SpecimenClaimKey = typeof SpecimenClaim[keyof typeof SpecimenClaim]

export const SpecimenClaimSpecs: readonly ClaimSpec[] = Object.freeze([
  { key: SpecimenClaim.Accession, meaning: 'Laboratory-assigned accession identifier token.', example: 'https://example.org/lab|accession-1' },
  { key: SpecimenClaim.Collected, meaning: 'Specimen collection dateTime.', example: '2026-06-12T10:00:00Z' },
  { key: SpecimenClaim.Collector, meaning: 'Person or role that collected the specimen.', example: 'Practitioner/collector' },
  { key: SpecimenClaim.Container, meaning: 'Type token for a single coded container.', example: 'https://example.org/lab|container' },
  { key: SpecimenClaim.Identifier, meaning: 'Specimen business identifier token.', example: 'https://example.org/lab|specimen-1' },
  { key: SpecimenClaim.Parent, meaning: 'Comma-separated parent specimen references.', example: 'Specimen/parent' },
  { key: SpecimenClaim.Status, meaning: 'Specimen status.', example: 'available' },
  { key: SpecimenClaim.Subject, meaning: 'Specimen subject reference.', example: 'Patient/subject' },
  { key: SpecimenClaim.Type, meaning: 'Specimen type coding tokens.', example: 'https://example.org/lab|sample' },
])
