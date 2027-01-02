import { ImagingStudyClaim } from '../claims/imaging-study-claims.js';
import { CodingSystem } from '../terminology-models/CommonModels.js';
import type { FhirResource, FlatClaims } from './convert-shared.js';
import { codingFromValue, codingToValue, referenceListToCsv, referenceToValue } from './convert-shared.js';

export const dicomStudyIdentifierSystem = 'urn:dicom:uid';
export const dicomModalitySystem = 'http://dicom.nema.org/resources/ontology/DCM';
export const dicomOidPrefix = 'urn:oid:';

export type ImagingStudyDicomInstance = Readonly<{
  seriesUid: string;
  instanceUid: string;
  sopClassUid: string;
  modality: string;
  instanceNumber?: number;
}>;

export function isDicomOid(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 64 && /^(?:0|[1-9][0-9]*)(?:\.(?:0|[1-9][0-9]*))+$/u.test(value);
}

function projectSeries(instances: readonly ImagingStudyDicomInstance[]) {
  const groups = new Map<string, { modality: string; images: Array<{
    uid: string; sopClass: { system: string; code: string }; number?: number;
  }> }>();
  const instanceUids = new Set<string>();
  for (const instance of instances) {
    if (![instance.seriesUid, instance.instanceUid, instance.sopClassUid].every(isDicomOid)) {
      throw new TypeError('Invalid DICOM series, instance or SOP Class UID.');
    }
    if (instanceUids.has(instance.instanceUid)) throw new TypeError('Duplicate DICOM instance UID.');
    const group = groups.get(instance.seriesUid) ?? { modality: instance.modality, images: [] };
    if (!/^[A-Z0-9_]{1,16}$/u.test(instance.modality) || group.modality !== instance.modality) {
      throw new TypeError('A DICOM series requires one consistent modality.');
    }
    const { instanceNumber } = instance;
    group.images.push({
      uid: instance.instanceUid,
      sopClass: { system: CodingSystem.uuid, code: `${dicomOidPrefix}${instance.sopClassUid}` },
      ...(instanceNumber !== undefined && Number.isInteger(instanceNumber) && instanceNumber >= 0
        && instanceNumber <= 2_147_483_647 && { number: instanceNumber }),
    });
    groups.set(instance.seriesUid, group);
    instanceUids.add(instance.instanceUid);
  }
  return [...groups].map(([uid, group]) => ({
    uid,
    modality: { system: dicomModalitySystem, code: group.modality },
    numberOfInstances: group.images.length,
    instance: group.images,
  }));
}

function csv(values: unknown): string | undefined {
  if (!Array.isArray(values)) return undefined;
  const normalized = values.map((value) => String(value || '').trim()).filter(Boolean);
  return normalized.length ? normalized.join(',') : undefined;
}

function codingCsv(values: unknown): string | undefined {
  if (!Array.isArray(values)) return undefined;
  return csv(values.map((value) => codingToValue(value as { system?: string; code?: string })));
}

function codingList(value: unknown): Array<{ system?: string; code?: string }> | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const codings = value.split(',').flatMap((token) => codingFromValue(token.trim()) || []);
  return codings.length ? codings : undefined;
}

/** Projects searchable ImagingStudy metadata; DICOM bytes remain in protected imaging storage. */
export function imagingStudyFlatToFhirR4(claims: FlatClaims, instances?: readonly ImagingStudyDicomInstance[]): FhirResource {
  const subject = claims[ImagingStudyClaim.Subject] ?? claims[ImagingStudyClaim.Patient];
  const studyIdentifier = claims[ImagingStudyClaim.Identifier];
  const dicomIdentifierPrefix = `${dicomStudyIdentifierSystem}|`;
  const identifier = typeof studyIdentifier === 'string' && studyIdentifier.startsWith(dicomIdentifierPrefix)
    ? { system: dicomStudyIdentifierSystem, value: studyIdentifier.slice(dicomIdentifierPrefix.length) }
    : studyIdentifier ? { value: studyIdentifier } : undefined;
  const series = instances?.length ? projectSeries(instances) : undefined;
  return {
    resourceType: 'ImagingStudy',
    identifier: identifier ? [identifier] : undefined,
    status: claims[ImagingStudyClaim.Status],
    modality: codingList(claims[ImagingStudyClaim.Modality]),
    subject: subject ? { reference: subject } : undefined,
    encounter: claims[ImagingStudyClaim.Encounter] ? { reference: claims[ImagingStudyClaim.Encounter] } : undefined,
    started: claims[ImagingStudyClaim.Started],
    basedOn: references(claims[ImagingStudyClaim.BasedOn]),
    referrer: claims[ImagingStudyClaim.Referrer] ? { reference: claims[ImagingStudyClaim.Referrer] } : undefined,
    interpreter: references(claims[ImagingStudyClaim.Interpreter]),
    endpoint: references(claims[ImagingStudyClaim.Endpoint]),
    procedureReference: claims[ImagingStudyClaim.ProcedureReference] ? { reference: claims[ImagingStudyClaim.ProcedureReference] } : undefined,
    procedureCode: claims[ImagingStudyClaim.ProcedureCode] ? [{ coding: codingFromValue(claims[ImagingStudyClaim.ProcedureCode]) }] : undefined,
    reasonCode: claims[ImagingStudyClaim.ReasonCode] ? [{ coding: codingFromValue(claims[ImagingStudyClaim.ReasonCode]) }] : undefined,
    reasonReference: references(claims[ImagingStudyClaim.ReasonReference]),
    location: claims[ImagingStudyClaim.Location] ? { reference: claims[ImagingStudyClaim.Location] } : undefined,
    numberOfSeries: series?.length ?? numberValue(claims[ImagingStudyClaim.NumberOfSeries]),
    numberOfInstances: instances?.length || numberValue(claims[ImagingStudyClaim.NumberOfInstances]),
    description: claims[ImagingStudyClaim.Description],
    ...(series && { series }),
  };
}

export function imagingStudyFhirR4ToFlat(resource: FhirResource): FlatClaims {
  const identifier = (resource.identifier as Array<{ system?: string; value?: string }> | undefined)?.[0];
  return {
    [ImagingStudyClaim.Identifier]: identifier?.system === dicomStudyIdentifierSystem && identifier.value
      ? `${identifier.system}|${identifier.value}` : identifier?.value,
    [ImagingStudyClaim.Status]: resource.status as string | undefined,
    [ImagingStudyClaim.Modality]: codingCsv(resource.modality),
    [ImagingStudyClaim.Subject]: referenceToValue(resource.subject as { reference?: string } | undefined),
    [ImagingStudyClaim.Patient]: referenceToValue(resource.subject as { reference?: string } | undefined),
    [ImagingStudyClaim.Encounter]: referenceToValue(resource.encounter as { reference?: string } | undefined),
    [ImagingStudyClaim.Started]: resource.started as string | undefined,
    [ImagingStudyClaim.BasedOn]: referenceListToCsv(resource.basedOn as Array<{ reference?: string }> | undefined),
    [ImagingStudyClaim.Referrer]: referenceToValue(resource.referrer as { reference?: string } | undefined),
    [ImagingStudyClaim.Interpreter]: referenceListToCsv(resource.interpreter as Array<{ reference?: string }> | undefined),
    [ImagingStudyClaim.Endpoint]: referenceListToCsv(resource.endpoint as Array<{ reference?: string }> | undefined),
    [ImagingStudyClaim.ProcedureReference]: referenceToValue(resource.procedureReference as { reference?: string } | undefined),
    [ImagingStudyClaim.ProcedureCode]: codingToValue((resource.procedureCode as Array<{ coding?: Array<{ system?: string; code?: string }> }> | undefined)?.[0]?.coding?.[0]),
    [ImagingStudyClaim.ReasonCode]: codingToValue((resource.reasonCode as Array<{ coding?: Array<{ system?: string; code?: string }> }> | undefined)?.[0]?.coding?.[0]),
    [ImagingStudyClaim.ReasonReference]: referenceListToCsv(resource.reasonReference as Array<{ reference?: string }> | undefined),
    [ImagingStudyClaim.Location]: referenceToValue(resource.location as { reference?: string } | undefined),
    [ImagingStudyClaim.NumberOfSeries]: scalarNumber(resource.numberOfSeries),
    [ImagingStudyClaim.NumberOfInstances]: scalarNumber(resource.numberOfInstances),
    [ImagingStudyClaim.Description]: resource.description as string | undefined,
  };
}

function references(value: unknown): Array<{ reference: string }> | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const output = value.split(',').map((reference) => reference.trim()).filter(Boolean).map((reference) => ({ reference }));
  return output.length ? output : undefined;
}

function scalarNumber(value: unknown): string | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : undefined;
}

function numberValue(value: unknown): number | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}
