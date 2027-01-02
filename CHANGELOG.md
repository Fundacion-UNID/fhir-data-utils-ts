# Changelog

## Unreleased

## 0.8.10 - 2027-01-01

- Project verified DICOM metadata into FHIR R4 ImagingStudy series and SOP instances. Preserve the standard DICOM study identifier on round trip and keep original image bytes in the imaging store.

## 0.8.9 - 2026-12-31

- Author ordered R4 and R5 Communication batches that carry supplied calendar files as DocumentReference attachments in separate inner collections.

- Read the exact inline calendar bytes for the selected R4 or R5 Appointment and DocumentReference within their own Communication. Reject cross-message, stale or ambiguous attachments.

## 0.8.8 - 2026-12-29

- Bind the original attachments of a selected clinical invoice to the same patient and Encounter across all R4 or R5 charge references.

- Correlate a completed R4 or R5 Encounter to an exact resource version, patient, provider and originating service request before using its actual period as billing evidence.

- Reject an explicit payer service date or period that conflicts with the date of the correlated eligibility request.

- Check an explicitly selected clinical subject independently of the billing recipient when reading issued invoice originals.

- Project the authenticated payer's final patient and insurer amounts in exact minor units for reconciliation.

- Build an R4 or R5 invoice collection with resolvable invoice, original PDF and export provenance references.

- Read exact payer-reported deductible and out-of-pocket balances, and explicitly mapped coinsurance terms, after correlating a FHIR eligibility response. Keep missing balances unknown and require an approved benefit scope and currency.

- Recover an explicitly bound invoice attachment such as a payment receipt, preserving exact bytes and rejecting ambiguous or off-scope PDF links.
- Read exact PDF and UBL attachments from an authenticated issued Invoice collection with explicit issuer, recipient and document bindings.

- Read separate patient and insurer amounts from a completed adjudication using an explicit payer and currency profile. Reject missing, overlapping or ambiguous totals.

- Correlate completed FHIR claim adjudications to the exact claim, patient and insurer before exposing payer-reported amounts.


- Project document-backed invoice totals to FHIR R4 and R5 and link the authorized original PDF via DocumentReference and Provenance.


## 0.8.7 - 2026-12-23

- Add explicit flat-claim import and export for versioned R4/R5 questionnaire definitions and submitted responses, preserving repeated groups and rejecting mismatched definition versions and unlisted inline coded answers.

- Preserve valid FHIR R4 DocumentReference status through flat-claim import and export, including superseded and entered-in-error references.

## 0.8.5 - 2026-12-17

- Export the HL7 v2-0203 Medicare number identifier type (`MC`).

- Export the HL7 v2-0203 national unique individual identifier code (`NI`) from the canonical identifier catalog.

## 0.8.4 - 2026-12-15

- Export the standard HealthcareService coding for blood donation, whole-blood collection and plasmapheresis.

- Parse FHIR R5 id-only subscription notifications for source rereads, rejecting inline records and invalid event counters.

## 0.8.3 - 2026-12-11

- Export insurance SearchParameter codes and project document-backed agreements to linked R4/R5 Contract and DocumentReference resources while retaining the original bytes in their source store.

- Add shared R4/R5 flat projections for Contract and InsurancePlan metadata.
- Project insured Coverage to R4 or R5, preserving the contract, beneficiary,
  fixed copay, percentage and zero values. R5 uses its native insurer and plan
  references.
- Add an eligibility exchange profile for one coverage and one service, with
  explicit exclusion, authorization, benefit period and allowed/used benefits
  from the payer. Correlate a completed response to the original request,
  patient, insurer, coverage, purpose and service before returning its claims.
  Import the matching native request subset at the payer boundary.

- Add bidirectional FHIR R4 Specimen conversion with compact accession, collection and container claims. Preserve ordered container details and existing structural claims.
- Preserve separately supplied DiagnosticReport and Observation release timestamps and the system of a DiagnosticReport identifier.

## 0.8.2

- Accept one-to-two-minute intervals in three-reading vital-sign sessions, retain linked raw readings as registered on confirmation, and support personal attestation.

## 0.8.1

- Preserve supplied coding tokens in clinical card titles when source labels are absent, including minimized native resources. The existing translation callback can supply a missing English/source-language label; known labels and other-language precedence remain unchanged. Display does not confirm coding validity.
- Keep the separate local/international-label reader from representing a code
  token as local text. Pin the checksum-protected public IPS fixture to LF on
  every checkout so Windows and Unix package identical reference bytes.

## 0.8.0

- Expose a neutral native Parameters builder for repeated primitive search values, preserving false and zero and rejecting non-finite numbers.

- Expose the complete IPS all-sections reference JSON through a public fixture subpath, preserving its reference bytes for independent consumer integration tests.

- Own native R4 import/export adapters over the existing converters, preserving
  explicit claims, business identifiers, language and supported structural
  fallback. Keep qualified API syntax distinct from version-specific contexts.
- Own pure Communication participant projection filtering and pagination;
  identify indexed profile extensions separately from standard FHIR fields.
- Add a scalar vital-sign exchange bridge using canonical compact coding and
  the existing Observation converter, without performer or access authority.

## 0.7.2

- Preserve explicit R4 document imports containing Device, Location, Coverage,
  Appointment and AppointmentResponse through their existing owned converters.
  Keep business Identifier systems in the document-support claim projection,
  without adding generic fallback, changing clinical admission or asserting
  authority from source metadata. Recorded linked-document fixtures cover the
  previous accepted converter wire; full native documents remain caller-owned.

- Add an explicit indexed R4 semantic profile for the admitted resource families,
  preserving recorded parent Observation component columns and raw historical
  identifiers while retaining supplied identifier systems and multiple coding
  identities. Keep structural compatibility and document-support inputs behind
  separate explicit profiles; neither is an automatic fallback or authority.
  Uncoded AllergyIntolerance concept text remains text rather than creating a
  coding identity in the new profile.

- Add explicit R4 document inspection: aggregate the four basic Bundle/document/
  entry/Composition structure issues and resolve Patient display names through
  documented reference aliases and first-Patient compatibility fallback. Preserve
  name preference and input immutability without implying identity, signature
  verification or complete FHIR schema validation.

## 0.7.1

- Add the independent Communication payload-string claim and an exclusive R4
  payload item type. Provide pure single-item and controlled multipart adapters
  that retain literal text, ordered resource references and existing attachment
  fields, reject unrepresentable choices/order, and preserve Narrative/note
  separation. R5 coded payloads require an explicit R5 adapter. Existing native
  partial types and all prior claim wire values remain unchanged. The shared
  resource graph builder preserves literal message-body whitespace while
  retaining its existing trimming behavior for every prior claim.
- Add native R5 event-notification assembly with caller-owned full URLs and
  timestamps, exact integer64 counters and focus binding. Resolve advertised
  full-resource URLs while retaining relative-reference parsing.
- Add the supported literal-path subscription event matcher with R5 topic and
  subscription field names, explicit comparator declarations and rejection of
  unsupported filters. Keep transport, persistence and authorization downstream.

## 0.7.0

- Expose the clinical local-text/international-display reader so summaries can
  retain both supplied labels without a legacy utility dependency. Preserve
  manual text, canonical claim precedence and duplicate-label suppression;
  displaying a label does not confirm a terminology coding.
- Add neutral clinical section/card projections and pure document assembly for
  shared clinical editors. Preserve flat `LOINC|60591-5` claims, explicit final
  status, attesters and document links; native Coding.system uses the canonical
  LOINC URI. Final document status does not assert a verified signature.
- Pass coverage globs portably so Windows measures actual emitted files rather
  than reporting an empty file set.

- Own version-neutral FHIR API claim-key syntax normalization in the shared
  claim helpers, preserving namespace rejection and leaving membership checks
  and authorization to consumers.
- Expose the native Communication, attachment and metadata exchange projections
  through the root and existing FHIR types subpath. Keep consumer metadata
  extensions explicit and transport, storage and authorization policy downstream.

- Add active personal relationship and selected representative descriptors from
  HL7 Terminology RoleCode 4.0.0. Use the actual RoleCode system, exclude retired
  spelling aliases, and keep role selection and legal authority downstream.

- Own the published R5 OperationOutcome issue and severity vocabularies,
  exact membership guards and minimal native exchange types. Keep HTTP status
  policy and operational error classes outside this FHIR package.

- Own the standard FHIR Communication category codings and compact tokens.

- Export the canonical IPS document type independently of clinical section codes.

- Own deterministic FHIR JSON canonicalization and explicit HL7 functional
  RelatedPerson coding descriptors without importing occupation catalogs or
  downstream projects. Preserve resource identifiers and significant array order.

- Guard source, emitted modules and the resolved dependency graph against GDC
  dependencies. Keep occupation catalogs outside the generic FHIR utilities.

- Add one linked repository rules index and executable governance contract.
  Delegate every install, build, test and pack gate to the canonical Node.js
  26.13.0 runtime skill without changing FHIR behavior, package version or
  registry state.

## 0.6.24 - 2026-10-27

- Export one typed, immutable, repository-safe emergency Encounter, Condition
  and ordered status-update fixture for reuse by portals, SDKs and gateways.
  The neutral fixture carries no product authorization or family relationship.

- Add a FHIR-neutral, identifier-free public-health statistics projection for
  coded human or animal events. Preserve only a coarse date, jurisdiction,
  code and optional coarse demographics; keep source records, hashes,
  signatures, SHC issuance, private datasets and free text outside the
  projection.

- Re-establish the public repository from a clean source snapshot while
  retaining this changelog as the package release record.

## 0.6.22 - 2026-10-22

- Add FHIR-owned flat claims and a lossless R4 extension round trip for the
  optional US Core Patient race and ethnicity extensions. Preserve OMB and
  detailed Coding tokens separately from the required human-readable text;
  derive the official `Patient.race` and `Patient.ethnicity` token-search
  claims instead of accepting them from a browser; and do not expose these
  jurisdictional fields as universal demographics or org.schema properties.

## 0.6.21 - 2026-10-21

- Add the shared CommunicationRequest form, flat-claim and materialization
  fields needed for categorized public alerts, related attachments and bounded
  occurrence periods without introducing a proprietary alert resource.

## 0.6.20 - 2026-10-12

- Export the deduplicated official LOINC Document Ontology subject-matter-
  domain catalogue supplied from the LOINC Knowledge Base for human-health
  selectors. Keep it explicitly separate from veterinary service types.

## 0.6.19 - 2026-10-12

- Add the official `HealthcareService.appointmentRequired` flat claim and
  R4/R5 materialization round trip. Availability remains authoritative in the
  associated Schedule and Slot resources and is not duplicated on the service.

## 0.6.18 - 2026-10-08

- Add the canonical Immunization series-dose claim, its FHIR R4 round trip,
  reusable dose-order validation and a standalone claims-first
  ImmunizationRecommendation builder for progressive clinical authoring.

## 0.6.17 - 2026-10-08

- Add the preferred HL7 Observation category catalogue for shared clinical
  editors. English and Spanish labels retain a compact `HL7|code` suffix while
  the stored option remains the complete canonical `system|code` token.

## 0.6.16 - 2026-10-07

- Export the required FHIR R4 code bindings used by reusable IPS authoring
  forms, keyed by their exact flat claim. The canonical code is stable while
  English and Spanish presentation labels follow the user's locale. Fields
  with extensible or example bindings remain terminology searches instead of
  being incorrectly constrained to a closed dropdown.

## 0.6.14 - 2026-10-06

- Own the product-neutral HL7 v2-0203 person and healthcare identifier-type
  catalog used by FHIR adapters, including national, passport, driving licence,
  health, insurance-member/subscriber, donor and patient identifiers. Contact
  points and veterinary evidence remain in their respective standards.

- Add a reusable, data-only `CommunicationRequest` form schema backed by
  canonical flat claims, including exact Patient, RelatedPerson or Group
  recipients, information providers, Encounter context and referenced or
  attached payloads. Projection adapters are deliberately limited to the
  published FHIR R4 and R5 specifications; no R6 API is exposed.

- Canonicalize native FHIR relative subject references at the shared clinical
  editor boundary before claims-first operations, while preserving governed
  URN and `did:web` identifiers unchanged.

- Add the shared clinical-artifact editor boundary for native FHIR R4 imports:
  hydrate only schema-owned fields, materialize supported IPS resources from
  editor plus host-owned claims, and prove FHIR-to-form-to-FHIR semantic
  round trips for every reusable IPS authoring schema.
- Give every reusable IPS authoring schema canonical initial claims so portal
  components do not invent resource status defaults.

- Recover useful locale-aware behavior from historical compatibility helpers
  as strict FHIR temporal presentation tools.
  Date-only values retain their calendar day, instants render with the user's
  locale and IANA time zone, editor date/time fields compose a canonical FHIR
  instant with optional seconds defaulted to `00`, and inclusive ranges treat
  an omitted upper bound as the supplied current instant.

- Preserve locally entered `Observation.code.text` when a terminology code has
  not yet been confirmed, so profile-aware authoring remains visible and can be
  coded later without inventing a code.

- Add section-specific Observation authoring profiles for vital signs,
  laboratory results, social history and pregnancy history. Each profile owns
  its IPS section, HL7 Observation category and initial claims.
- Add a reusable synthetic document directory in which every document starts
  with Composition, points to its Encounter context and shares a chronological
  parent/child Encounter journey. ResearchSubject is deliberately absent.

- Export data-only, coverage-excluded authoring schemas for the six minimum IPS
  resource families used by shared Personal and Professional forms:
  AllergyIntolerance, MedicationStatement, Immunization, Condition, Procedure
  and Observation. Every field reuses its owning flat-claim catalog, records
  the terminology-enabled source-text claims and remains neutral between human
  and veterinary subjects.
  Bind every schema to its canonical section in the shared IPS all-sections
  document so portals can update the Composition without duplicating LOINC
  section codes.

- Recover neutral SHC and EU DGC QR prefix classification from compatibility
  evidence, with exported repository-safe `*.data.ts` examples.
  Recognition explicitly provides no decoding, verification or authorization.

- Export one repository-safe, telephone-free IPS demo document with all sixteen
  clinical sections from the explicit `fhir-data-utils-ts/data` entry point so
  product portals and visual tests share the same typed source data.
- Publish repository-safe Appointment/Communication and Encounter-transfer
  fixtures from the explicit `fhir-data-utils-ts/data` entry point. Their
  `*.data.ts` implementations are excluded from executable coverage while the
  historical source modules remain compatibility reexports.
- Remove notification-channel policy from the general root and `builders`
  surfaces. The historical reminder subpath and non-standard `Task.channel`
  claim remain deprecated compatibility only while consumers migrate;
  downstream applications own channel choices and dispatch behavior.

## 0.6.2 - 2026-09-30

- Add strict FHIR `instant` to Unix epoch-second derivation while preserving
  the boundary between clinical time, `Encounter.id`, provider business
  identifiers and human display codes.

## 0.6.1 - 2026-09-30

- Add canonical flat claims, a claims-first builder and native R5 projection
  for `EncounterHistory`, including explicit Encounter, HealthcareService,
  subject, status, class, period and Location boundaries.
- Add the R5 Encounter lifecycle and projection without weakening the existing
  R4 adapter; `on-hold`, `discharged` and `completed` are validated only at the
  R5 boundary.

## 0.6.0 - 2026-09-29

- Add canonical two-level Communication Bundle validation tools recovered from
  the frozen shared implementation: outer batch Bundle, one FHIR Bundle
  attachment per Communication, and validated document/batch/collection inner
  Bundles. Reject direct clinical or binary Communication payloads while
  leaving high-level mutable editors downstream.
- Add a typed Appointment exchange projection that preserves start/end,
  participants, slots and supporting information while keeping an ICS calendar
  file as an independent DocumentReference flat-claim resource.

## 0.5.0 - 2026-09-29

- Add claims-first equipment compliance graphs: technical calibration as a
  Device-focused Procedure plus DeviceMetric state and optional hashed
  DocumentReference evidence, and public operating approval as a separate R5
  RegulatedAuthorization. Keep these records independent from Schedule
  availability and downstream role authorization.

- Add official R5 Schedule and Slot search-claim catalogs, claims-first
  materializers and a service availability graph builder. Preserve independent
  HealthcareService/Location actors and derive booking duration from each
  Slot start/end interval.
- Add schedulable child Location construction and composite Schedule actors for
  Location, Device and PractitionerRole capacity. Correct R5 Location
  projection to use `form` instead of the removed R4 `physicalType` field.
- Add a strict claims-first department/service graph builder that emits a
  department Organization and one independently schedulable HealthcareService
  per offered service, with complete identifiers, coding tokens and Location
  references. Add governed
  R5 Organization description and HealthcareService comment projection without
  presenting either as an R4 SearchParameter.

- Added strict claims-first R5 materialization for Organization,
  HealthcareService and Location. Canonical `system|value` identifiers and
  `system|code` codings now retain their systems, while nested native FHIR
  beside `resource.meta.claims` is rejected.

- Document the ownership boundary for allergy reaction severity, medication
  treatment period, immunization route/site and Observation reference-range
  text across neutral FHIR projections, SOS multichannel schemas and typed SDK
  Bundle editors.

- Add the complete official FHIR R4 HealthcareService search-claim catalog and
  a lossless R4 converter that keeps provider departments and services distinct.
- Preserve Location WGS84 coordinates and require each professional service
  Group to have one managing department Organization without granting access.
- Add the supplied 115-row SNOMED CT C80 to LOINC specialty candidate map;
  only strict equivalence is eligible for automatic selection.

## 0.4.0 - 2026-09-27

- Add the neutral daily vital-sign document lifecycle: registered raw readings,
  preliminary three-reading means, MORN/EVE EventTiming, one preliminary daily
  Composition and explicit professional finalization.
- Preserve mean provenance through `Observation.derived-from`, validate the
  local calendar day with an IANA time zone and project Composition status plus
  section entry references at the FHIR R4 boundary.
- Add governed UCUM Fahrenheit and avoirdupois-pound input alongside Celsius
  and kilograms without moving regional UI preferences into shared FHIR data.

## 0.3.7 - 2026-09-26

- Add claims-first FHIR contracts for Location-linked Encounter care journeys,
  emergency ServiceRequest plus triage Task, and Group-snapshot
  CommunicationRequest campaigns.
- Add R4 projections for ServiceRequest and CommunicationRequest and preserve
  `Encounter.partOf` without introducing split coding claims or persisted code
  displays.

## 0.3.6 - 2026-09-26

- Add a product-neutral claims-first DiagnosticReport graph builder for coded
  laboratory panels, independent Observation results and PDF/image
  DocumentReference evidence.
- Correct the document builder to emit the canonical DocumentReference claim
  catalog and complete list helpers for report results, performers, specimens
  and graph references.

## 0.3.5 - 2026-09-26

- Preserve the originating `Encounter.appointment` reference and expose the
  canonical FHIR R4 Encounter lifecycle vocabulary.
- Add product-neutral ImagingStudy flat claims, helpers and R4 projection for
  searchable clinical metadata and protected endpoint references without
  embedding DICOM payloads.
- Cover Encounter and ImagingStudy with rich round-trip, catalog, helper,
  documentation and package-surface contracts.

## 0.3.4 - 2026-09-23

- Add native FHIR R5 `SubscriptionTopic` and HTTPS rest-hook `Subscription`
  builders plus the official resource-specific SearchParameter catalogs.
- Add a strict `subscription-notification` Bundle parser that resolves each
  advertised full-resource event focus and distinguishes handshake events.
- Add the claims-first terminal-job `Communication` contract used by DataConv
  and professional BFFs without introducing transport, storage or product
  policy into the neutral package.

## 0.3.3 - 2026-09-23

- Define product-neutral coding-review families and pending-proposal helpers.
- Keep review workflow in `meta.codingProposals[].status`; reserve
  `userSelected=true` for a code explicitly selected by a reviewer.

## 0.3.2 - 2026-09-23

- Preserve every coding identity from repeatable AllergyIntolerance and
  MedicationStatement CodeableConcepts instead of retaining only `coding[0]`.
- Keep the MedicationStatement dose quantity's human `unit` separate from its
  coded `system|code`, with read compatibility for records written by 0.3.1.
- Add executable regressions using the exact allergy and medication examples
  from the HL7 IPS all-sections Bundle.

## 0.3.1 - 2026-09-21

- Separate canonical claim catalogs from graph builders and move Immunization
  graph/reminder implementations under the stable `builders` subpaths, leaving
  their historical root paths as deprecated compatibility re-exports.
- Add missing Medication and ImmunizationRecommendation catalogs, Group and
  ResearchStudy named claim constants, legacy-read aliases and missing neutral
  FHIR resource type constants; remove duplicated flat-claim literals from
  builders and converters.
- Correct impossible calendar-date acceptance, empty list persistence and
  nested `meta.claims` leakage through generic fallback flattening.
- Expand executable contracts to the complete converter/helper matrix, rich
  optional resource fields, FHIR primitives/search/Bundle behavior,
  Immunization graphs and Group/ResearchStudy row boundaries.
- Enforce coverage and packed-subpath gates as part of the release contract.

## 0.3.0 - 2026-09-21

- Consolidate the complete product-neutral claim catalogs, claim helpers and
  R4/R5 converters previously exposed from `gdc-common-utils-ts`, without
  modifying that frozen source repository.
- Recover strict FHIR primitives, value/search/token utilities, Bundle readers,
  resource search/template types, terminology model types, RelatedPerson and
  telecom helpers, and DICOMDIR structural types from compatibility evidence.
- Move cross-sector terminology, Immunization graph/reminder, Group R5 and
  ResearchStudy R5 contracts into their neutral standards-based owner.
- Require component Observations to use independently indexable graph entries;
  deprecated JSON-array component claims remain read-only compatibility input.
- Add stable package subpaths for every migrated contract family.

## 0.2.4 - 2026-09-21

- Restore the canonical composite-Observation resource graph: the primary
  Observation owns `has-member` references to independently indexable reduced
  Observation entries, while R4/R5 projection reconstructs native
  `component[]`.
- Keep JSON/CSV component arrays, `bp-*` aliases and deprecated child-owned
  containment markers read-only; current writers emit none of them.

## 0.2.3 - 2026-09-21

- Preserve the deployed flat-claim component number wire contract by encoding
  aligned numeric values as JSON string arrays while parsing them as numbers
  at typed and native-FHIR boundaries.

## 0.2.2 - 2026-09-21

- Make the neutral vital-sign builder own canonical code displays, component
  displays and the optional user-selected provenance claim so portals and
  assistants no longer assemble those Observation fields from literals.

## 0.2.1 - 2026-09-21

- Add the repository skill that governs Observation component authoring,
  compatibility, generic indexing, R4/R5 projection and consumer promotion.

## 0.2.0 - 2026-09-21

- Consolidate the canonical Observation claim names, vital-sign terminology,
  JSON repeatable-component encoding, generic component index projection and
  explicit R4/R5 projection boundary. Historical component CSV and `bp-*`
  aliases remain read-only compatibility inputs.
- Record the reuse/rewrite/retire audit of historical compatibility utilities
  without adding obsolete product, transport, SHA-1, DICOM or build
  dependencies to the neutral package.
- Add the neutral contained-resource coding-review contract: canonical imported
  `*-text`, resource-scoped `meta.codingProposals[]`, batch traversal, candidate
  confirmation and reusable governed fixtures for downstream consumers.
- Add channel-neutral FHIR-like vital-sign Observation builders and lossless device-batch normalization while preserving device source without inventing professional attestation.
- Introduce product-neutral flat-claim resource graphs, parent-owned
  `contained-reference-list`, narrative `language`/`xhtml`, and governed
  SearchParameter definitions.
