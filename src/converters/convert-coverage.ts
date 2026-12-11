// Copyright 2026 Conéctate Soluciones y Aplicaciones SL under the Apache License, Version 2.0.
// File: src/utils/convert-coverage.ts

import { CoverageClaim } from '../claims/coverage-claims.js';
import type { FhirResource, FlatClaims } from './convert-shared.js';
import { codingFromValue, codingToValue, identifierFromValue, identifierToValue, isPlainObject, referenceListToCsv, referenceToValue } from './convert-shared.js';

export function coverageFlatToFhirR4(claims: FlatClaims): FhirResource {
  const identifier = identifierFromValue(claims[CoverageClaim.Identifier]);
  return {
    resourceType: 'Coverage',
    identifier: identifier ? [identifier] : undefined,
    status: claims[CoverageClaim.Status],
    type: claims[CoverageClaim.Type] ? { coding: codingFromValue(claims[CoverageClaim.Type]) } : undefined,
    policyHolder: claims[CoverageClaim.PolicyHolder] ? { reference: claims[CoverageClaim.PolicyHolder] } : undefined,
    subscriber: claims[CoverageClaim.Subscriber] ? { reference: claims[CoverageClaim.Subscriber] } : undefined,
    beneficiary: claims[CoverageClaim.Beneficiary] ? { reference: claims[CoverageClaim.Beneficiary] } : undefined,
    relationship: claims[CoverageClaim.Relationship] ? { coding: codingFromValue(claims[CoverageClaim.Relationship]) } : undefined,
    period: (claims[CoverageClaim.PeriodStart] || claims[CoverageClaim.PeriodEnd]) ? {
      start: claims[CoverageClaim.PeriodStart],
      end: claims[CoverageClaim.PeriodEnd],
    } : undefined,
    payor: claims[CoverageClaim.Payor] ? claims[CoverageClaim.Payor]!.split(',').map((reference) => ({ reference: reference.trim() })) : undefined,
    contract: claims[CoverageClaim.Contract]?.split(',').map(reference => ({ reference: reference.trim() })),
    costToBeneficiary: decodeCoverageCosts(claims[CoverageClaim.CostToBeneficiary]),
    class: claims[CoverageClaim.Class]
      ? claims[CoverageClaim.Class]!.split(',').map((value) => {
        const [type, val] = value.trim().split('|');
        return { type: { text: type }, value: val ?? type };
      })
      : undefined,
  };
}

export function coverageFhirR4ToFlat(resource: FhirResource): FlatClaims {
  const classValues = Array.isArray(resource.class)
    ? (resource.class as Array<Record<string, unknown>>)
      .map((item) => {
        const type = (item?.type as { text?: string } | undefined)?.text;
        const value = item?.value as string | undefined;
        return type && value ? `${type}|${value}` : undefined;
      })
      .filter((item): item is string => Boolean(item))
    : [];
  return {
    [CoverageClaim.Identifier]: identifierToValue((resource.identifier as Array<{ value?: string; system?: string }> | undefined)?.[0]),
    [CoverageClaim.Status]: resource.status as string | undefined,
    [CoverageClaim.Type]: codingToValue((resource.type as { coding?: Array<{ system?: string; code?: string }> } | undefined)?.coding?.[0]),
    [CoverageClaim.PolicyHolder]: referenceToValue(resource.policyHolder as { reference?: string } | undefined),
    [CoverageClaim.Subscriber]: referenceToValue(resource.subscriber as { reference?: string } | undefined),
    [CoverageClaim.Beneficiary]: referenceToValue(resource.beneficiary as { reference?: string } | undefined),
    [CoverageClaim.Relationship]: codingToValue((resource.relationship as { coding?: Array<{ system?: string; code?: string }> } | undefined)?.coding?.[0]),
    [CoverageClaim.PeriodStart]: (resource.period as { start?: string } | undefined)?.start,
    [CoverageClaim.PeriodEnd]: (resource.period as { end?: string } | undefined)?.end,
    [CoverageClaim.Payor]: referenceListToCsv(resource.payor as Array<{ reference?: string }> | undefined),
    [CoverageClaim.Class]: classValues.length ? classValues.join(',') : undefined,
    [CoverageClaim.Contract]: referenceListToCsv(resource.contract as Array<{ reference?: string }> | undefined),
    [CoverageClaim.CostToBeneficiary]: encodeCoverageCosts(resource.costToBeneficiary),
  };
}

type CoverageClass = { type: { text: string }; value: string };
type CoverageClassR5 = { type: { text: string }; value: { value: string } };
const ucum = 'http://unitsofmeasure.org';

/** Projects the insurance profile. R5 requires kind and models exactly one insurer. */
export function coverageFlatToFhirR5(claims: FlatClaims): FhirResource {
  const { payor, class: classes, ...coverage } = coverageFlatToFhirR4(claims);
  const insurers = payor as Array<{ reference: string }> | undefined;
  if (insurers?.length !== 1 || !/^Organization\/[^/]+$/.test(insurers[0].reference)) {
    throw new TypeError('R5 insurance Coverage requires exactly one Organization insurer');
  }
  const plan = claims[CoverageClaim.InsurancePlan];
  return {
    ...coverage,
    kind: 'insurance',
    insurer: insurers[0],
    class: (classes as CoverageClass[] | undefined)?.map(item => ({ ...item, value: { value: item.value } })),
    insurancePlan: plan ? { reference: plan } : undefined,
  };
}

export function coverageFhirR5ToFlat(resource: FhirResource): FlatClaims {
  if (resource.kind !== 'insurance' || !referenceToValue(resource.insurer as { reference?: string } | undefined)) {
    throw new TypeError('R5 insurance Coverage requires kind insurance and an insurer');
  }
  return {
    ...coverageFhirR4ToFlat({
      ...resource,
      payor: [resource.insurer],
      class: (resource.class as CoverageClassR5[] | undefined)?.map(item => ({ ...item, value: item.value.value })),
    }),
    [CoverageClaim.InsurancePlan]: referenceToValue(resource.insurancePlan as { reference?: string } | undefined),
  };
}

function decodeCoverageCosts(value?: string) {
  if (value === undefined) return undefined;
  const rows: unknown = JSON.parse(value);
  if (!Array.isArray(rows)) throw new TypeError('Coverage costToBeneficiary must be a list');
  return rows.map(row => {
    if (!isPlainObject(row) || Object.keys(row).some(key => !['type', 'amount', 'currency', 'percentage'].includes(key))) {
      throw new TypeError('Invalid flat Coverage cost');
    }
    const type = row.type === undefined ? undefined : { coding: codingFromValue(requireText(row.type)) };
    if (row.percentage !== undefined) {
      if (row.amount !== undefined || row.currency !== undefined ||
          typeof row.percentage !== 'number' || !Number.isFinite(row.percentage) || row.percentage < 0 || row.percentage > 100) {
        throw new TypeError('Invalid Coverage cost percentage');
      }
      return { type, valueQuantity: { value: row.percentage, system: ucum, code: '%' } };
    }
    if (typeof row.amount !== 'number' || !Number.isFinite(row.amount) || row.amount < 0 ||
        typeof row.currency !== 'string' || !/^[A-Z]{3}$/.test(row.currency)) {
      throw new TypeError('Invalid Coverage cost money');
    }
    return { type, valueMoney: { value: row.amount, currency: row.currency } };
  });
}

function requireText(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError('Invalid Coverage cost type');
  return value;
}

function encodeCoverageCosts(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw new TypeError('Coverage costToBeneficiary must be a list');
  const serialized = JSON.stringify(value.map(row => {
    if (!isPlainObject(row) || Object.keys(row).some(key => !['type', 'valueMoney', 'valueQuantity'].includes(key))) {
      throw new TypeError('Unsupported native Coverage cost');
    }
    const type = codingToValue((row.type as { coding?: Array<{ system?: string; code?: string }> } | undefined)?.coding?.[0]);
    const money = row.valueMoney;
    const quantity = row.valueQuantity;
    if (isPlainObject(money) && quantity === undefined) return { type, amount: money.value, currency: money.currency };
    if (isPlainObject(quantity) && money === undefined && quantity.system === ucum && quantity.code === '%') {
      return { type, percentage: quantity.value };
    }
    throw new TypeError('Unsupported native Coverage cost value');
  }));
  decodeCoverageCosts(serialized);
  return serialized;
}
