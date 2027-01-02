# fhir-data-utils-ts

FHIR-neutral data contracts for flat claims, governed SearchParameter names,
resource graphs and explicit R4/R5/R6 projection adapters. This package has no
network clients and no dependency on downstream product packages.

`document-bundle-r4` exposes `validateR4DocumentBundleStructure` for the four
basic document-shape checks and `getR4DocumentBundlePatientFullName` for display
name extraction. The latter uses the Composition subject reference and retains
an explicit first-Patient compatibility fallback. Neither result verifies
identity or a signature. See [R4 document inspection](docs/R4_DOCUMENT_INSPECTION.md)
for the supported input profile and name-selection rules.

`indexed-r4` composes the admitted semantic import/export pairs under an explicit
indexed R4 profile. Separate opt-in profiles cover historical structural
compatibility and document-support entries. The indexed profile retains parent
Observation component columns rather than migrating them to child resources.
See [indexed clinical compatibility](docs/INDEXED_CLINICAL_COMPATIBILITY.md)
for exact resource sets, identifier and coding rules, and representation limits.

Release order is local-first: local tarball consumers, complete local matrix,
merge and push `main`, publish bottom-up, install exact registry versions, then
staging. Never commit `file:`, Git or workspace dependencies.

Repository governance starts at [`AGENTS.md`](AGENTS.md); the complete,
machine-checked rule graph is indexed in
[`docs/RULES_INDEX.md`](docs/RULES_INDEX.md). All executable Node/npm gates use
the approved Node.js 26.15.1 runtime described there, while the package
`engines` range remains consumer compatibility metadata.

## Public source history

The public repository begins from a clean 2026 source snapshot. The retained
[`CHANGELOG.md`](CHANGELOG.md) records package releases without republishing
the former Git push history.

## Ownership boundary

This package owns only standards-based FHIR SearchParameters, flat-claim
graphs, validation and explicit R4/R5/R6 projection rules. Sector terminology,
product policy, transport, authorization, mutable editors, network clients and
application workflows belong downstream and are deliberately unnamed here.

FHIR resource graphs use independent entries. A parent links children only
through `<ResourceType>.contained-reference-list`; children do not carry
`is-contained` or `contained-parent-reference`. Narrative source is preserved
as `<ResourceType>.language`, `.narrative-status` and `.xhtml`. Native FHIR is
materialized only by an explicit R4/R5/R6 import or export adapter.

Laboratory authoring uses `buildDiagnosticReportFlatGraph(...)`.
`DiagnosticReport.code` is the coded report or panel type, atomic results are
independent LOINC-coded `Observation` entries, and PDF/JPEG/PNG evidence is an
independent `DocumentReference`. Preliminary reports can be reviewed and
securely exchanged; ledger and research eligibility remain downstream policy
and normally require the confirmed final lifecycle state.

For laboratory specimen exchange, use `specimenFhirR4ToFlat(...)` and
`specimenFlatToFhirR4(...)` from the package root or `fhir-data-utils-ts/converters`.
The native R4 adapter also supports Specimen. Use the `SpecimenClaim` catalog
for compact accession identifiers, collection times, collectors and container
types. Rich fields and multiple containers retain their indexed structural
paths so that a container identifier stays with its type and other details.
Existing structural Specimen claims also project to native R4.

Provider catalogs keep legal Organizations, department Organizations,
HealthcareServices and Locations separate. A department uses
`Organization.part-of`; each offered service references its provider through
`HealthcareService.organization`, and may reference several geocoded
Locations. Professional Groups are bound to one department without turning
membership into authorization. See
[Organization departments and healthcare-service catalogs](docs/HEALTHCARE_SERVICE_DEPARTMENT_CATALOG.md).

Cross-participant data always uses an outer FHIR batch Bundle containing
Communication entries. Each Communication carries exactly one
`application/fhir+json` inner document, batch or collection Bundle; arbitrary
files are DocumentReference resources inside that Bundle. This package owns
strict parsing and projection tools; mutable editors, transport and
cross-sector policy belong downstream. See
[Communication Bundle contract](docs/COMMUNICATION_BUNDLE_CONTRACT.md).

Typed native Communication exchange values use `FhirCommunicationResource`,
`FhirAttachment` and `FhirMeta` from the root or `fhir-types` subpath. See the
[native projection scope and validation limits](docs/NATIVE_COMMUNICATION_PROJECTION.md).
For Communication payloads, use `CommunicationClaim.ContentString` and
the explicit single-item or controlled multipart R4 adapters described in
[the native Communication guide](docs/NATIVE_COMMUNICATION_PROJECTION.md).
They preserve a body plus ordered Bundle references while keeping Narrative
and sender notes separate.


`normalizeFhirApiClaimKey` in the root and `claim-helpers` exports normalizes
short or qualified version-neutral claim syntax. It does not check catalogue
membership, search support or authorization.

Reservable equipment remains a `Device` actor of its service-specific
`Schedule`. Technical calibration is recorded as a `Procedure` focused on that
Device plus the current `DeviceMetric.calibration` state and an optional
`DocumentReference` evidence hash. A public operating approval is a separate
R5 `RegulatedAuthorization`; it is never inferred from calibration or from an
employee role.

## Public contract

The root export and stable subpaths provide:

- strict version-neutral FHIR datatypes, value/token helpers, Bundle traversal
  and typed search parsing/building;
- the canonical Communication Bundle validation boundary and Appointment
  exchange projection, including calendar DocumentReference evidence;
- complete flat-claim catalogs and claim helpers for the resource families
  formerly scattered through `gdc-common-utils-ts`;
- explicit R4/R5 conversion adapters, including Consent and PractitionerRole;
- resource search/template types, terminology model types,
  RelatedPerson/telecom helpers and type-only DICOMDIR tree contract;
- cross-sector terminology, Immunization graphs/reminders, and FHIR R5 Group
  and ResearchStudy contracts;
- native FHIR R5 SubscriptionTopic/Subscription configuration builders,
  official search catalogs and a strict notification-Bundle parser; terminal
  asynchronous job messages remain claims-first Communication resources.

Claim catalogs and graph builders are deliberately different surfaces.
`fhir-data-utils-ts/claims` owns canonical storage names and their specs;
`fhir-data-utils-ts/builders` authors correlated multi-resource graphs using
those catalogs. The old `/immunization-flat-claims` and
`/immunization-reminder-plan` paths are deprecated compatibility re-exports;
new code imports `/builders` or `/builders/immunization`.

Encounter projection preserves the originating `Appointment` reference and
uses the canonical R4 lifecycle (`in-progress` while care is underway,
`finished` when it ends). ImagingStudy projection stores searchable study
metadata and protected endpoint references only. DICOM instances and pixel
payloads remain outside this neutral package and are never embedded as flat
claims.

FHIR instants, resource ids and provider business identifiers remain separate.
Use `fhirInstantToEpochSeconds(...)` only when a downstream convention needs a
derived whole-second value; retain the original timezone-bearing instant and
an independent `Encounter.id`. See
[`docs/ENCOUNTER_IDENTIFIERS_AND_TIME.md`](docs/ENCOUNTER_IDENTIFIERS_AND_TIME.md).

Use the `/fhir-temporal-presentation` entry point at UI boundaries. It formats
FHIR date, dateTime and instant values with the user's locale and IANA time
zone, composes separate `YYYY-MM-DD` and `HH:mm[:ss]` editor fields, and
evaluates inclusive date-time ranges. ISO values remain the wire/storage form;
they are not user-facing labels.

No consumer should copy claim paths or rebuild these structures with literals.
Use `fhir-data-utils-ts/claims`, `/converters`, `/fhir-bundle`,
`/fhir-search-parameters`, `/clinical-terminology`, `/group-r5` or
`/research-study-r5` as appropriate.

The `/healthcare-service-specialty-map` subpath exposes the complete supplied
C80-to-LOINC candidate mapping. Only strict equivalence can be selected
automatically; wider, related, inexact and unmatched candidates remain review
evidence.

Repeatable `CodeableConcept.coding[]` identities are serialized in the owning
token claim as a comma-separated list of complete `system|code` tokens. The
first `*-display` remains source evidence for compatibility; authoritative
labels for every coding are resolved from each token at the terminology
boundary. FHIR `Quantity.unit` remains separate from its coded identity:
MedicationStatement dosage uses `dose-quantity-unit` for the human unit and
`dose-quantity` for `system|code`.

## Insurance projections

The `claims` and `converters` subpaths expose Contract, InsurancePlan and
Coverage claim catalogs and native exchange projections. Contract and
InsurancePlan share a supported metadata subset across R4 and R5. Coverage
retains fixed currency amounts and UCUM percentages as separate cost lines.
Its R5 insurance projection uses the insurer, insurance kind and plan reference.
Policy-wide costs here describe the terms and remain independent of a dated
payer eligibility response. The supported eligibility profile exchanges one
coverage and one service and preserves payer-reported authorization, exclusion
and allowed or used benefits together with their applicable period.

### Agreements originating outside FHIR

Retain the original PDF, scanned agreement or JSON document in the authorized
document store. Record reviewed agreement facts as Contract flat claims. At
exchange time, supply those claims and the source document's identity, MIME
type and authorized HTTPS URL to `documentBackedContractFlatToFhir` with
`FhirVersions.R401` or `FhirVersions.R5`. The projection links
`Contract.legallyBindingReference` to the exported DocumentReference and
keeps the original bytes under the source store's custody. Storage, document
access and verification of signatures are responsibilities of the caller.

The `search-models` subpath exports the supported Contract, InsurancePlan and
Coverage search codes. Use `payor` for native R4 Coverage and `insurer` for
native R5 Coverage. Query parsing and serialization use
`fhir-search-parameters`. Agreement search by authority or identifier is
independent of permission to retrieve the source file.

### Example exchange with an insurer

The provider sends `coverageEligibilityRequestFlatToFhir(requestClaims)` with
the payer's coverage reference and the code for the proposed service. The
request uses the location where the service would take place. Keep the exact
request reference assigned in the exchange. The payer can import this native
request with `coverageEligibilityRequestFhirToFlat(request)` before evaluating
the service. Given the authenticated payer's
native response, import it with
`correlateCoverageEligibilityResponse(requestClaims, requestReference, response)`.
This accepts a complete active answer for the same request, patient, payer,
coverage, purpose and service. For a request for one service date, an explicit
response date must match. A response period matches when both date-only bounds
equal that day. A payer may omit the service date and correlate through the
exact request reference. The benefit period describes the limits and remains
separate from the service day. Transport authorization and reference
normalization belong to the payer adapter.

In the [executable example](tests/insurance-projection.test.mjs), the insurer
reports a limit of EUR 300 and EUR 180 used for the illustrated benefit
period. EUR 120 is the unused portion of that specific benefit at the time of
the response. The answer separately indicates whether prior authorization is
required. Diagnosis, tariffs, other benefits, exclusions and adjudication
can affect the member's final amount.

At a US payer boundary, use the applicable eligibility transport, such as
X12 270/271, and correlate the response before applying it to a service.
Da Vinci Coverage Requirements Discovery (CRD) identifies requirements.
Documentation Templates and Rules (DTR) collects supporting information and
Prior Authorization Support (PAS) exchanges prior authorization where required.
Payer Data Exchange (PDex) addresses supported payer-data access use cases.
An animal-health adapter can use the standard FHIR patient-animal extension
and the local payer's service codes and authentication. Its conformance
claims depend on the profiles it actually implements.
[Da Vinci PDex](https://hl7.org/fhir/us/davinci-pdex/PDexImplementationActorsInteractionsDataPayloadsandMethods.html)
· [Da Vinci CRD, DTR and PAS](https://hl7.org/fhir/us/davinci-crd/STU2.1/burden.html)
· [CMS eligibility transaction](https://www.cms.gov/priorities/key-initiatives/burden-reduction/administrative-simplification/transactions/health-plan-eligibility-benefit-inquiry-response)
· [FHIR patient-animal](https://hl7.org/fhir/R4/extension-patient-animal.html)

Use `readCoverageEligibilityBalances` on the authenticated response to the
exact outstanding benefits request. The payer profile selects the currency,
minor-unit precision, benefit codes and optional network, unit and term.
Deductible and out-of-pocket balances preserve reported allowed and used
amounts. The remaining amount is available when both are known. Coinsurance
is a payer-reported term. This output describes eligibility and does not
determine patient responsibility or authorize treatment.

### Invoices and settlement

The insurer issues the premium invoice when the product and jurisdiction
require one. The clinic issues the treatment invoice after services are
provided. Both can use Schema.org metadata for discovery and exchange the
original structured fiscal document through the required local profile.
UBL with Peppol BIS Billing 3.0 is one EN 16931 profile. Peppol PINT has a
shared model with jurisdiction-specific specializations.
[Schema.org Invoice](https://schema.org/Invoice)
· [Peppol BIS Billing](https://docs.peppol.eu/poacc/billing/3.0/)
· [Peppol PINT](https://docs.peppol.eu/poac/pint/)

For R4 or R5 export, `documentBackedInvoiceFlatToFhir` projects invoice totals
from canonical claims and creates a `DocumentReference` for the authorized PDF
URL. `Provenance` connects the projection and its source and identifies the
exporting agent. A downstream verifier checks the proof against the issued
originals. The FHIR projection carries no assertion that the issuer signed its
JSON.

Use `buildDocumentBackedInvoiceCollection` from `fhir-data-utils-ts/builders`
to return the invoice, PDF reference and provenance in one R4 or R5 collection.
Supply the FHIR resource namespace for the selected version and a provenance
resource id. The caller authorizes the original PDF endpoint and supplies the
correct source identifier. Attach the collection using the requested FHIR version.
[HL7 FHIR R4 Bundle](https://hl7.org/fhir/R4/bundle.html)
· [HL7 FHIR R5 Bundle](https://hl7.org/fhir/R5/bundle.html)

Use `readIssuedInvoiceCollection` on an authenticated R4 collection to recover
the exact PDF and UBL bytes for a known issuer and recipient. A caller that
expects a separate receipt supplies `appendedDocument` with its identifier
and media type. The reader requires a current document for the same subject
with an `appends` relationship to the unambiguous PDF resource. It returns
the original bytes without interpreting the payment status. For an invoice
for one selected encounter, `encounter` takes its relative resource reference
and the FHIR release. Every invoice line must reference a ChargeItem in
the collection for that same subject and encounter. The reader uses
`ChargeItem.context` in R4 or `ChargeItem.encounter` in R5.

The insurer adjudicates claims and the payment provider reports settlement.
Use `correlateCompletedClaimAdjudication` on a trusted payer response to
match the submitted claim, patient and insurer. The projection preserves
coded payer totals. `readCompletedClaimResponsibilities` selects separate
patient and insurer amounts using the agreed payer coding and currency.
Use `readCompletedClaimResponsibilitiesInMinorUnits` when the billing
adapter requires integer amounts. It applies the configured currency
precision and rejects values that would require rounding.
The reported insurer responsibility can be reconciled against a separate
settlement record. Da Vinci PAS prior authorization and
estimates are separate from adjudication and settlement.
Use FHIR `ClaimResponse` for adjudication, `PaymentNotice` where a payment
notification is exchanged, and `PaymentReconciliation` for matching settled
amounts to claims or accounts. Keep the payer's settlement identifier and
reconcile partial payments and reversals against the original transaction.
Da Vinci Patient Cost Transparency describes estimates before treatment.
[FHIR PaymentNotice](https://hl7.org/fhir/R4/paymentnotice.html)
· [FHIR PaymentReconciliation](https://hl7.org/fhir/R5/paymentreconciliation.html)
· [Da Vinci Patient Cost Transparency](https://hl7.org/fhir/us/davinci-pct/gfe_submission_and_aeob_specification.html)

## Observation components

Composite observations use a claims-first resource graph. The primary
Observation owns `Observation.has-member`; each component is an independent
reduced Observation entry using the ordinary code and quantity claims and no
top-level `Observation.status`. This allows every component to be indexed
without inventing scale-specific claim families. At the explicit FHIR export
boundary, the graph is projected back to one native Observation with
`component[]`.

Historical JSON/CSV `Observation.component-*` claims and blood-pressure `bp-*`
aliases are read-only compatibility inputs. Current writers emit none of them.
Components never use `is-contained`, `contained-parent-reference` or the
generic contained-resource link.

This is why blood pressure does not have writable `bp-*` claims. Systolic and
diastolic are independently indexed reduced Observation rows linked by the
parent's `Observation.has-member`; the R4/R5 adapter alone reconstructs native
`component[]`. The same representation works for future assessment scales
without inventing a new flat-claim family for each scale.

`buildVitalSignObservation` owns the graph, canonical displays and optional
`Observation.user-selected` provenance flag. Consumers submit its `entries`
without reconstructing component claims or relationships.

Repeated morning/evening capture uses `buildRepeatedVitalSignAverage`: three
two-minute raw readings remain `registered`, while their derived arithmetic
mean is `preliminary`. `buildVitalSignDailyDocument` groups the day's top-level
Observations under one preliminary Composition; only
`finalizeVitalSignDailyDocument` returns a final Composition and final
top-level Observations with a professional attester. Ledger hashing, index
updates, Digital Twin and research eligibility remain owning-service policy.
See [Daily vital-sign document lifecycle](docs/VITAL_SIGN_DAILY_DOCUMENT.md).

See [Clinical typed accessor boundary](docs/CLINICAL_TYPED_ACCESSOR_BOUNDARY.md)
for the exact division between canonical clinical claims/converters here,
downstream schemas and mutable Bundle getters/setters.

## Coding review for imported clinical text

Coding review uses one neutral contract from
`fhir-data-utils-ts/coding-review-flat-claims`:

- imported wording is the canonical `<ResourceType>.<code-field>-text` claim;
- `meta.codingProposals[]` is a sibling of `meta.claims` on that same contained
  clinical resource, never on `ResearchSubject.meta`;
- a proposal targets the coded claim, such as `Condition.code` or
  `Immunization.vaccination-code`;
- accepting a candidate adds `system|code` and the official `-display`, while
  retaining the imported local `-text` value;
- language-qualified generated local labels use `-text_<BCP47>` and do not
  replace imported text until review explicitly chooses that operation.

The package exports builders, traversal/confirmation helpers and
`CODING_REVIEW_EXAMPLES`. Tests and consumers reuse them instead of duplicating
claim strings, terminology identifiers, codes or UUIDs.

## R5 asynchronous notifications

`fhir-data-utils-ts/subscription-r5` also exports
`buildSubscriptionNotificationR5(...)` and `matchesSubscriptionEventR5(...)`.
The builder requires a caller-owned timestamp and an absolute `fullUrl` for
every entry, preserving integer64 event/count values as strings. It can include
one full-resource focus; the parser resolves that entry by its advertised URL
or an existing relative resource reference. It does not create identities or
send notifications.

The matcher supports the declared literal-path `eq`/`ne` profile, exact
references and the `patient`/`subject` reference aliases. Unknown filters,
modifiers and comparators do not match. It uses the standard topic field
`canFilterBy.resource` and subscription field `filterBy.resourceType`; it does
not implement all FHIR search operators or grant access.

The element names and notification entry requirements follow the permanent
[SubscriptionTopic definitions](https://hl7.org/fhir/R5/subscriptiontopic-definitions.html),
[Subscription definitions](https://hl7.org/fhir/R5/subscription-definitions.html),
[SubscriptionStatus definitions](https://hl7.org/fhir/R5/subscriptionstatus-definitions.html)
and [Bundle invariants](https://hl7.org/fhir/R5/bundle-definitions.html).

`fhir-data-utils-ts/subscription-r5` separates three boundaries:

- `SubscriptionTopic` and `Subscription` are native R5 configuration resources;
- the job-completion `Communication` is canonical flat-claim business data;
- `Bundle[type=subscription-notification]` is parsed only at the receiving
  rest-hook boundary.

The shared package owns types, builders, official SearchParameter metadata and
validation. DataConv owns emitting the terminal Communication, GW owns durable
subscription delivery, and each BFF owns authenticated inbox persistence and
browser/email/push fan-out. Tenant-level Communication subscriptions initially
use no server-side filter; the receiving BFF routes the minimal full resource by
its canonical `Communication.recipient` claim.

## Verification gate

`npm run check` runs strict type checking, all contract tests and built-in
coverage over converters, builders and core FHIR utilities. The package also
tests every stable export subpath. Release validation additionally inspects the
packed artifact and installs it in an isolated consumer before publication.

## Care, emergency and population-alert graphs

The package provides the neutral FHIR foundation for Location-linked Encounter care
journeys, emergency ServiceRequest plus triage Task, and cohort
CommunicationRequest against a frozen Group snapshot. See
[the contract guide](docs/CARE_EMERGENCY_ALERT_CONTRACTS.md). Product policy,
access, encryption and delivery do not belong in these builders.

### FHIR data and emergency incident exchange

FHIR `ServiceRequest` represents the requested service. NENA's Emergency
Incident Data Object (EIDO) represents the public-safety incident exchanged
between systems. FHIR SearchParameters define supported query semantics.
This package owns neutral claim catalogs and explicit native FHIR
projections for the supported resource profiles.

A downstream interoperability adapter can validate EIDO against its own
versioned schema and map agreed incident references at the exchange
boundary. The partner's profile determines which supplemental data can
be referenced and retrieved.

[FHIR ServiceRequest](https://hl7.org/fhir/R5/servicerequest.html) ·
[FHIR SearchParameter](https://hl7.org/fhir/R5/searchparameter.html) ·
[NENA EIDO schema and samples](https://github.com/NENA911/EIDO-JSON) ·
[NENA Additional Data component](https://www.nena.org/resource/resmgr/standards/NENA-STA-021.1b-2021_2024121.pdf#page=48)

## Communication request authoring

`FHIR_COMMUNICATION_REQUEST_FORM_SCHEMA` and its typed adapters are exported
from `fhir-data-utils-ts/data`. They let Personal and Professional portals use
the same fields while keeping UI labels, widgets and authorization outside this
package. Recipients remain exact FHIR references, so a request can target the
patient and only the authorized `RelatedPerson` records selected for that
message. `requester` records who prepared the request and
`informationProviders` records the professionals expected to supply or review
its content; neither field grants permission by itself.

The package exposes separate `CommunicationRequest` projections for published
FHIR R4 and FHIR R5. It intentionally exposes no R6 or combined R5/R6 adapter.

## Original calendar attachments in clinical Communications

Use `buildAppointmentCalendarBatch(messages, release, fhirBaseUrl)` to
package already authorized calendar bytes for clinical delivery. Each message
supplies its version-native Communication metadata and Appointment, a
DocumentReference ID, and the original calendar bytes. The author emits a
FHIR batch whose Communications contain independent inner collections.
Resource URLs use the supplied HTTPS FHIR namespace. See the
[HL7 Bundle rules](https://hl7.org/fhir/R5/bundle.html#constraints).

Use `readAppointmentCalendarOriginal(batch, release, binding)` when a
trusted integration has authorized a particular Communication, Appointment,
DocumentReference and subject. It selects the file within that Communication's
inner FHIR Bundle. The Appointment references the DocumentReference through
`supportingInformation`. The DocumentReference points back to the Appointment
through `context.related` in R4 or `context` in R5. See the
[HL7 R4 DocumentReference](https://hl7.org/fhir/R4/documentreference-definitions.html)
and [HL7 R5 DocumentReference](https://hl7.org/fhir/R5/documentreference-definitions.html).

The result contains the exact inline `text/calendar` bytes. The reader checks
the declared size when present and rejects ambiguous attachments and external
URLs. The integration remains responsible for current read and delivery
authorization, document digest and issuer evidence, and the decision to file
the document in an index.

## Clinical documents and Encounter journeys

The `clinical-resource-view` subpath exports
`toClinicalResourceClaimFieldViews`, `toClinicalResourceCardView`,
`toClinicalSectionViews` and `getLocalTextAndIntDisplay`. These pure projections
retain supplied local wording alongside international displays. Rendering a
label does not accept a coding proposal or authorize access to another record.

When a card has no source label, its existing translation callback may provide one. If no label is available, the reader displays the supplied `system|code` token before falling back to a resource type. This preserves information in minimized native bundles without translating or validating the coding. Known local/international labels retain their existing precedence.

The `clinical-document-bundle` subpath exports `buildClinicalDocumentBundle`
and `FHIR_IPS_DOCUMENT_TYPE_CLAIM`; the builder is also available through
`builders` and the package root. It assembles a Composition-first native
document from independent entries with canonical flat claims. The native
Bundle is an explicit exchange projection, not a second persistence model.
The caller supplies document status, authors and attester references; final
status and an attester reference do not establish a verified signature.

A FHIR document always starts with `Composition`; `Encounter` is its optional
care context through `Composition.encounter`, not the document root. The same
section viewer can therefore render an IPS, emergency note, progress note or
diagnostic report by reading the Composition title/type and section graph.

Encounter navigation is a separate journey graph. Child service encounters
use `Encounter.partOf` for the strict care hierarchy and their periods provide
chronological previous/next navigation. The individual remains the clinical
subject. `ResearchSubject` is not used for care delivery or document browsing.
See [Clinical documents and Encounter exploration](docs/CLINICAL_DOCUMENT_ENCOUNTER_EXPLORATION.md).
# Coding-review workflow

Imported wording remains in the resource's canonical `*-text` flat claim. Each
unconfirmed terminology suggestion lives beside `meta.claims` in the owning
contained resource's `meta.codingProposals[]`; it is never moved to
`ResearchSubject.meta`.

Review state comes only from `codingProposals[].status`. A Coding
`userSelected=true` flat claim records that a human selected the accepted code;
it is not a draft, publication or promotion flag. Consumers can use the shared
review families `allergies-intolerances`, `procedures`, `diagnostics` and
`immunizations` without product-specific literals.

Independent canonicalization and HL7 functional coding exports are documented in [Independent FHIR contracts](docs/INDEPENDENT_FHIR_CONTRACTS.md).

`clinical-resource-adapters` imports native R4 through the existing semantic
converters, preserves explicit `meta.claims` and business identifiers, and
exports version-neutral claim maps as native R4. Qualified API keys are
accepted at this boundary; version-specific claim namespaces are rejected.
`communication-participant-search` owns pure token normalization, indexed
matching and pagination. Its actor/user/target controls are profile extensions
and never authorize a caller. Scalar vital-sign exchange examples reuse
`buildVitalSignObservationEntry`; panel/component authoring continues through
the existing correlated Observation graph.
The document builder also accepts an explicit `subjectProjection` when an
absolute Composition subject needs an included native context resource. Its
full URL must match that subject; the caller supplies the resource type and id.

The public `fhir-data-utils-ts/fixtures/fhir-ips-bundle-all-sections.json` reference asset preserves the existing HL7 IPS all-sections example used by integration tests (42 entries, 17 resource types). Its source reference is https://build.fhir.org/ig/HL7/fhir-ips/en/Bundle-bundle-ips-all-sections.json.html. It is synthetic interoperability data, not an identity or authorization grant. The package contract pins the inherited bytes so upgrades are explicit.

`fhir-data-utils-ts/fhir-parameters` exports `buildFhirParametersResourceFromSearchParams` for typed native primitive choices, including repeated values. It omits missing/empty values, preserves false and zero, and rejects non-finite numbers. Operation semantics and authorization remain with the consumer.

### Versioned questionnaire exchange

The root entry point exposes `questionnaireFhirToFlat`, `questionnaireFlatToFhir`,
`questionnaireResponseFhirToFlat` and `questionnaireResponseFlatToFhir`.
Pass the FHIR release explicitly. A definition needs an absolute canonical URL
and a version. Response export requires the matching definition claims and
checks the version and item linkage. Indexed scalar paths retain item order,
nesting and repeated response groups.

This is a bounded exchange profile. Contained answer-list ValueSets and item translations are retained. Transport
version and last-updated metadata are discarded on import. Other resource
metadata and contained resource families require separate handling. Exports do not certify complete FHIR/SDC
conformance, evaluate enablement, or establish whether a response is complete
against clinical or organization rules. Consumers still own validation of the
authored form, allowed answers and sharing, as well as storage and publishing.
