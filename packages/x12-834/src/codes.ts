// The code lists the parser checks in v1 (RFC 00003, decision 6), each with
// the name of every code. The model keeps codes as sent (decision 2), so a
// caller who wants the name looks it up here: `insuranceLineCodes.HLT` is
// `'Health'`. The spec builds its code lists from these tables, so the two
// never disagree.
//
// The codes are those `005010X220A1` allows, as the pyx12 map lists them
// (read as a reference only); HCA's companion guide sends a few of them.

// Source: HCA-4.12 #41.
/** BGN08, the action code (pyx12 HEADER BGN08). */
export const actionCodes: Readonly<Record<string, string>> = {
  '2': 'Change (Update)',
  '4': 'Verify',
  RX: 'Replace',
};

// Source: HCA-4.12 #68–78.
/**
 * INS03, the maintenance type code (pyx12 INS03). HD01 has
 * a longer list of the same element, which v1 doesn't check.
 */
export const maintenanceTypeCodes: Readonly<Record<string, string>> = {
  '001': 'Change',
  '021': 'Addition',
  '024': 'Cancellation or Termination',
  '025': 'Reinstatement',
  '030': 'Audit or Compare',
};

/** DMG03, the gender code (pyx12 2100A DMG03). */
export const genderCodes: Readonly<Record<string, string>> = {
  F: 'Female',
  M: 'Male',
  U: 'Unknown',
};

// Source: HCA-4.12 #190–194.
/** HD03, the insurance line code (pyx12 2300 HD03). */
export const insuranceLineCodes: Readonly<Record<string, string>> = {
  AG: 'Preventative Care/Wellness',
  AH: '24 Hour Care',
  AJ: 'Medicare Risk',
  AK: 'Mental Health',
  DCP: 'Dental Capitation',
  DEN: 'Dental',
  EPO: 'Exclusive Provider Organization',
  FAC: 'Facility',
  HE: 'Hearing',
  HLT: 'Health',
  HMO: 'Health Maintenance Organization',
  LTC: 'Long-Term Care',
  LTD: 'Long-Term Disability',
  MM: 'Major Medical',
  MOD: 'Mail Order Drug',
  PDG: 'Prescription Drug',
  POS: 'Point of Service',
  PPO: 'Preferred Provider Organization',
  PRA: 'Practitioners',
  STD: 'Short-Term Disability',
  UR: 'Utilization Review',
  VIS: 'Vision',
};
