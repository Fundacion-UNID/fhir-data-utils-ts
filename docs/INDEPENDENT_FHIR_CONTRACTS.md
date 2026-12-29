# Independent FHIR contracts

`indexed-r4` owns the explicit indexed semantic profile and separate opt-in
structural/document-support profiles. It preserves the admitted stored parent
component representation without a silent graph migration. See
[indexed clinical compatibility](INDEXED_CLINICAL_COMPATIBILITY.md).

`document-bundle-r4` owns basic document-shape checks and Patient display-name
inspection with explicit compatibility fallback. It does not bind imported
subjects or validate identity. See [R4 document inspection](R4_DOCUMENT_INSPECTION.md).

`normalizeFhirApiClaimKey` accepts short claim names or their qualified
`org.hl7.fhir.api` spelling and rejects version-specific namespaces. It validates
syntax only; resource/parameter catalogue membership and permission checks stay
with callers. Original compatibility source:
<https://github.com/Global-DataCare/gdc-common-utils-ts>, specifically the
[reviewed claim-key helper](https://github.com/Global-DataCare/gdc-common-utils-ts/blob/f4031b221216cacd9917d1d20c5ff0b03bed7045/src/utils/fhir-api-claim-helpers.ts).

`FhirCommunicationResource` and its `FhirCommunication` spelling describe a
native exchange subset using package-owned references and annotations.
`FhirAttachment`, `FhirCommunicationPayload` and `FhirMeta` are also exported
through the root and `fhir-types` subpath. Metadata extensions stay unknown
unless a consumer supplies its explicit generic contract. These declarations
do not perform full resource/profile validation or transport delivery. See
[native Communication projection](NATIVE_COMMUNICATION_PROJECTION.md).
`FhirR4CommunicationPayloadItem` adds an exclusive authoring choice without
narrowing those existing partial types. The root and `converters` subpath expose
single-item and controlled multipart R4 payload adapters. Literal message text
has its own `CommunicationClaim.ContentString`; Narrative and notes retain
their existing claims and wire values.


`HL7_PERSONAL_RELATIONSHIP_ROLES` contains active, selectable concepts in the
[personal relationship ValueSet](https://terminology.hl7.org/ValueSet-v3-PersonalRelationshipRoleType.html),
using its underlying RoleCode coding system. The snapshot is derived from
[HL7 Terminology RoleCode 4.0.0](https://terminology.hl7.org/CodeSystem-v3-RoleCode.json)
under [CC0](https://terminology.hl7.org/license.html). Retired spelling aliases
are excluded. `HL7_V3_ROLE_CODE_LEGAL_REPRESENTATIVE` provides selected standard
representative descriptors. Neither catalog sets a selected role, UI default,
employment status, legal appointment or permission.

`IssueType`, `IssueSeverity` and their coding-system URLs expose the published
[R5 issue types](https://hl7.org/fhir/R5/valueset-issue-type.html) and
[R5 severities](https://hl7.org/fhir/R5/valueset-issue-severity.html).
Exact membership guards reject unknown codes without normalization. The
deprecated `IssueLevel` name references the same severity catalog.
`OperationOutcome` and `OperationOutcomeDetails` are minimal native exchange
projections, not alternative persisted clinical models or full validators.
Consumers apply their selected FHIR version's constraints; R5 success severity
must not imply R4 acceptance. HTTP mappings, status decisions and runtime errors
remain in downstream adapters and SDKs.

`CommunicationCategoryCodes` exposes the standard FHIR Communication categories
with an explicit coding-system URL, code and compact attribute token.

`FHIR_IPS_DOCUMENT_CODE` identifies the IPS document type. It is distinct from
`FHIR_IPS_SECTION_CODES`, which describe the document's clinical sections.

The root package exports `canonicalizeFhirResource` and
`FhirCanonicalizationOptions`. The function sorts object keys, preserves array
order and leaves the input untouched. By default it removes `meta.versionId`;
callers may explicitly retain it or remove root narrative and nested element
identifiers. This deterministic projection is not JSON-LD canonicalization.

`HL7_RELATED_PERSON_FUNCTIONAL_ROLES` carries a coding-system URL for each
functional descriptor. RoleCode and RoleClass remain distinct. These descriptors
describe a role and never establish legal evidence, employment or access.

`HealthcareConsentPurposes` contains the selected HL7 v3 ActReason code values.
Occupation definitions, role eligibility and authorization remain downstream.
The package has no dependency on an occupation-catalog provider.

## Native R4 adapters and Communication participant projections

`clinical-resource-adapters` composes the existing semantic R4 converters.
Unsupported resource families retain their structural fallback; explicit
`meta.claims`, primary business identifiers and language remain separate from
technical resource ids. Qualified API keys are normalized at import, while
version-specific claim contexts are rejected.

`communication-participant-search` owns normalization, projection indexes,
matching, pagination and native Parameters construction for its supported
profile. Actor, user and target controls are profile extensions. Matching a
filter does not authenticate or authorize a participant.

`buildVitalSignObservationEntry` is the scalar exchange bridge used by examples;
its coding keys come from the Observation catalog and it retains the supplied
timestamp spelling after validation. It emits no performer or attester. The
existing primary/member graph remains the owner of component panels.

`buildClinicalDocumentBundle` accepts an explicit caller-owned subject
projection for absolute subject references. The supplied full URL must match
the Composition subject exactly. It preserves clinical subject claims and
adds only native document context; it creates no index identity or authority.

## Versioned questionnaires

The questionnaire converters cover explicit R4/R5 import and export of versioned
definitions and responses. They use indexed scalar paths to preserve item and
answer correlation. Response export requires the matching canonical definition
version. Contained answer-list ValueSets and translation extensions are retained. Advanced SDC, questionnaire publication,
tenant access and complete answer validation remains outside this adapter.

### Issued invoice original evidence

`readIssuedInvoiceCollection` reads issued R4 Invoice collections scoped to
explicit issuer and recipient references. The PDF and UBL are exact inline
originals. An explicitly identified appended document, such as a payment
receipt, is returned separately when its current DocumentReference shares
the invoice subject and appends the unique PDF reference. The consumer
authenticates the source and determines the business meaning of the receipt.


### Payer-reported benefit balances

The eligibility balance reader correlates the payer's active, complete
response to the exact benefits request. It checks the service calendar day
against an available benefit period and requires the configured network,
unit and term before reporting amounts. The payer's selected codes identify
deductible, out-of-pocket maximum and optional coinsurance. Missing allowed
or used amounts leave the remainder unknown. The downstream workflow owns
transport availability, patient responsibility and settlement.
