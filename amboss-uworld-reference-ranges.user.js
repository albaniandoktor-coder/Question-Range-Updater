// ==UserScript==
// @name         AMBOSS + UWorld Reference Ranges
// @namespace    local.cprh.study
// @version      2.0.0
// @description  Compact, source-labeled adult reference ranges (course + Step 1) beside lab values, with low/high flags.
// @match        https://*.amboss.com/*
// @match        https://amboss.com/*
// @match        https://*.uworld.com/*
// @match        https://uworld.com/*
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/albaniandoktor-coder/question-range-updater/main/amboss-uworld-reference-ranges.user.js
// @downloadURL  https://raw.githubusercontent.com/albaniandoktor-coder/question-range-updater/main/amboss-uworld-reference-ranges.user.js
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// ==/UserScript==

(() => {
  'use strict';

  // No network requests. Course ranges keep the source labels from the
  // original script (not re-verified). Added Step 1 ranges are tagged with
  // step1Ref / clinicalRef: check them against your own First Aid edition.

  const renal = 'CPRH lectures.pdf, PDF p. 1552 (Renal function tests, slide 15)';
  const rbc = '30. Red Blood Cell Disorders.pdf, PDF p. 2';
  const histologyReference =
    "Lippincott's Illustrated Q&A Review of Histology, Appendix A: Normal Reference Range, pp. 336–337";
  const firstAidReference =
    'First Aid for the USMLE Step 1 2025, Selected USMLE Laboratory Values';
  const respiratoryReference =
    'CPRH lectures.pdf, Pulmonology: A-a Gradient and Arterial Hypoxemia';
  const cbc = 'CPRH lectures.pdf, PDF p. 1188 (WBC Disorders Part 2, slide 42)';
  const referenceTable =
    'Robbins and Cotran Review of Pathology-4th.pdf, PDF p. 506 (Normal Values)';
  const aki = '21. AKI-Tubulointerstitial diseases-UTI.pdf, PDF pp. 12 and 17';
  const step1Ref =
    'Standard USMLE Step 1 / NBME lab table (First Aid "Selected USMLE Laboratory Values" style); confirm against your First Aid edition';
  const clinicalRef =
    'Standard clinical reference (not in the First Aid lab table); confirm against your course notes';

  // Lab entry fields:
  //   names   regex source for the label       units  '|'-separated units ('' = unitless)
  //   range   text; simple forms are parsed for ↓/↑ flags: "a–b", "male a–b; female c–d", "<a", ">a"
  //   specimen  urine | csf (label must be near that word)
  //   cutoff  true = AKI-style comparison guide, never flagged
  //   noFlag  true = show the range but never flag low/high
  //   pre     true = also match "70% neutrophils" (value before label)
  //   group   'vitals' = only shown when vitals are switched on (menu command)
  //   short   shorter text for the badge
  //   exclude regex source; skip if the text just before the label matches it
  const LABS = [
    // ---------- Course ranges (original script) ----------
    ['BUN|blood urea nitrogen|urea nitrogen', 'mg/dL', '7–22', renal],
    ['creatinine', 'mg/dL', '0.6–1.2', renal],
    ['urea', 'mg/dL', '10–50', renal],
    ['sodium|Na\\+?', 'mEq/L|mmol/L', '136–146', renal],
    ['potassium|K\\+?', 'mEq/L|mmol/L', '3.5–5.1', renal],
    ['chloride|Cl[−-]?', 'mEq/L|mmol/L', '101–109', renal],
    ['(?:serum )?bicarbonate|HCO3[−-]?|carbon dioxide(?:,? total)?|total CO2',
      'mEq/L|mmol/L', '22–28', firstAidReference],
    ['(?:total )?calcium', 'mg/dL', '8.8–10.2', renal],
    ['(?:serum )?magnesium|Mg(?:2\\+)?', 'mg/dL', '1.5–2.4', firstAidReference],
    ['phosphate|phosphorus', 'mg/dL', '2.8–4', renal],
    ['(?:serum )?albumin', 'g/dL', '3.2–4.6', renal],
    ['total protein', 'g/dL', '6.4–8.1', renal],
    ['uric acid', 'mg/dL', 'male 3.5–7.2; female 2.6–6', renal],
    ['hemoglobin|haemoglobin|Hgb|Hb', 'g/dL', 'male 13.5–17.5; female 12–16',
      rbc + '; male: CPRH lectures.pdf, PDF p. 1070'],
    ['mean corpuscular volume|MCV', 'fL|μm³|µm³|μm3|µm3', '80–100', rbc],
    ['mean corpuscular hemoglobin|mean corpuscular haemoglobin|MCH',
      'pg/cell|pg', '26–34', histologyReference],
    ['mean corpuscular hemoglobin concentration|mean corpuscular haemoglobin concentration|MCHC',
      'g/dL', '32–36.5', histologyReference],
    ['mean corpuscular hemoglobin concentration|mean corpuscular haemoglobin concentration|MCHC',
      '%', '31–36', firstAidReference],
    ['(?:serum )?iron|iron,? serum', 'μg/dL|µg/dL|ug/dL',
      'male 55–160; female 40–155', histologyReference],
    ['total iron[- ]binding capacity|iron[- ]binding capacity|TIBC',
      'μg/dL|µg/dL|ug/dL', '250–400', histologyReference],
    ['(?:serum )?ferritin|ferritin,? serum', 'ng/mL|ng/ml',
      'male 15–300; female 10–160', histologyReference],
    ['(?:fasting |random )?(?:blood |serum |plasma )?glucose(?: concentration| level)?|fasting blood sugar|FBS',
      'mg/dL', 'fasting 70–99; random <140', firstAidReference],
    ['(?:fasting |random )?(?:blood |serum |plasma )?glucose(?: concentration| level)?|fasting blood sugar|FBS',
      'mmol/L', 'fasting 3.9–5.5; random <7.8', firstAidReference],
    ['(?:glycated |glycosylated )?hemoglobin A1c|HbA1c|glycated hemoglobin|A1C', '%',
      '<5.7% (prediabetes 5.7–6.4%; diabetes ≥6.5%)', firstAidReference,
      { short: '<5.7 · prediabetes 5.7–6.4 · DM ≥6.5' }],
    ['thyroid[- ]stimulating hormone(?: \\(TSH\\))?|thyrotropin|TSH',
      'μIU/mL|µIU/mL|uIU/mL|mIU/L|μU/mL|µU/mL|uU/mL|mU/L', '0.4–4.0', firstAidReference],
    ['free thyroxine(?: \\(FT4\\))?|free T4|FT4', 'ng/dL', '0.8–1.8', firstAidReference],
    ['(?:total )?thyroxine(?: \\(T4\\))?|(?:total )?T4', 'μg/dL|µg/dL|ug/dL',
      '4.5–12.0', firstAidReference],
    ['free triiodothyronine(?: \\(FT3\\))?|free T3|FT3', 'pg/mL', '2.3–4.2', firstAidReference],
    ['(?:total )?triiodothyronine(?: \\(T3\\))?|(?:total )?T3', 'ng/dL', '80–200', firstAidReference],
    ['(?:thyroid[- ]stimulating hormone receptor|TSH receptor|thyroid receptor|thyrotropin receptor) antibody|TRAb|thyroid[- ]stimulating immunoglobulin|TSI',
      'IU/L|U/L|%', '<1.75 IU/L (TSI <130%)', firstAidReference, { noFlag: true }],
    ['thyrotropin[- ]releasing hormone|thyroid[- ]releasing hormone|thyroid receptor hormone|TRH',
      'pg/mL', '0–20', firstAidReference],
    ['erythrocyte sedimentation rate(?: \\(ESR\\))?|sedimentation rate|sed rate|ESR',
      'mm/hr|mm/h', 'male 0–15; female 0–20', firstAidReference],
    ['(?:serum )?C[- ]reactive protein|CRP', 'mg/dL|mg/L',
      '<0.8 mg/dL (<8 mg/L)', firstAidReference, { noFlag: true }],
    ['(?:serum )?alkaline phosphatase(?: \\(ALP\\))?|alk(?:\\.|aline)? phos(?:phatase)?|ALP',
      'U/L|IU/L|units/L', '30–120', firstAidReference],
    ['aspartate (?:amino)?transferase(?: \\(AST\\))?|serum glutamic[- ]oxaloacetic transaminase|AST|SGOT',
      'U/L|IU/L|units/L', '8–40', firstAidReference],
    ['alanine (?:amino)?transferase(?: \\(ALT\\))?|serum glutamic[- ]pyruvic transaminase|ALT|SGPT',
      'U/L|IU/L|units/L', '8–40', firstAidReference],
    ['gamma[- ]glutamyl (?:transferase|transpeptidase)|GGT|GGTP',
      'U/L|IU/L|units/L', '9–48', firstAidReference],
    ['(?:serum )?lipase', 'U/L|IU/L|units/L', '0–160', firstAidReference],
    ['(?:serum )?amylase', 'U/L|IU/L|units/L', '25–125', firstAidReference],
    ['troponin I|cardiac troponin I|cTnI', 'ng/mL|μg/L|µg/L|ug/L', '<0.04', firstAidReference],
    ['troponin T|cardiac troponin T|cTnT', 'ng/mL|μg/L|µg/L|ug/L', '<0.01', firstAidReference],
    ['B[- ]type natriuretic peptide|brain natriuretic peptide|BNP',
      'pg/mL|ng/L', '<100', firstAidReference],
    ['creatine (?:phospho)?kinase|total (?:creatine kinase|CK)|CK|CPK',
      'U/L|IU/L|units/L', 'male 25–90; female 10–70', firstAidReference],
    ['CK[- ]MB|creatine kinase[- ]MB', 'ng/mL|μg/L|µg/L|ug/L|%',
      '<3 ng/mL (<5%)', firstAidReference, { noFlag: true }],
    ['lactate dehydrogenase|lactic dehydrogenase|LDH|LD',
      'U/L|IU/L|units/L', '100–200', histologyReference],
    ['PaO2|PaO₂|arterial PO2|arterial PO₂|arterial oxygen tension|arterial oxygen partial pressure',
      'mm Hg|mmHg', '83–108', histologyReference],
    ['PaCO2|PaCO₂|arterial PCO2|arterial PCO₂|arterial carbon dioxide tension|arterial carbon dioxide partial pressure',
      'mm Hg|mmHg', '31–45', histologyReference],
    ['A[-–— ]?a gradient|A[-–— ]?a oxygen gradient|alveolar[-–— ]arterial gradient|alveolar[-–— ]arterial oxygen gradient|alveolar arterial gradient|alveolar arterial oxygen gradient',
      'mm Hg|mmHg', '5–15', respiratoryReference],

    // CBC / coagulation / bilirubin
    ['(?:total )?(?:leukocyte|leucocyte|white blood cell|white cell)(?:s)?(?: count)?(?: \\(WBC\\))?|WBC(?: count)?',
      '/μL|/µL|/uL|/mm3|/mm³|/mm^3|cells/μL|cells/µL|cells/uL|cells/mm3|cells/mm³|cells/mm^3|/microliter|/microlitre|cells per microliter|cells per microlitre',
      '4,500–11,000', cbc],
    ['(?:total )?(?:leukocyte|leucocyte|white blood cell|white cell)(?:s)?(?: count)?(?: \\(WBC\\))?|WBC(?: count)?',
      'K/μL|K/µL|K/uL|×10³/μL|×10³/µL|×10³/uL|×10^3/μL|×10^3/µL|×10^3/uL|x10^3/uL|10^3/uL|×10⁹/L|×10^9/L|x10^9/L|10^9/L',
      '4.5–11', cbc + '; equivalent scaled units'],
    ['platelets?(?: count)?|PLT(?: count)?',
      '/μL|/µL|/uL|/mm3|/mm³|/mm^3|cells/μL|cells/µL|cells/uL|cells/mm3|cells/mm³|cells/mm^3|/microliter|/microlitre|cells per microliter|cells per microlitre',
      '150,000–400,000', cbc],
    ['platelets?(?: count)?|PLT(?: count)?',
      'K/μL|K/µL|K/uL|×10³/μL|×10³/µL|×10³/uL|×10^3/μL|×10^3/µL|×10^3/uL|x10^3/uL|10^3/uL|×10⁹/L|×10^9/L|x10^9/L|10^9/L',
      '150–400', cbc + '; equivalent scaled units'],
    ['prothrombin time(?: \\(PT\\))?|PT', 'seconds|second|secs|sec|s', '11–15', referenceTable],
    ['(?:activated )?partial thromboplastin time(?: \\(a?PTT\\))?|aPTT|PTT',
      'seconds|second|secs|sec|s', '25–40', referenceTable],
    ['total (?:serum )?bilirubin|bilirubin(?:,? total| \\(total\\))|T[.-]?\\s?Bili|TBili|T\\. Bili',
      'mg/dL', '0.1–1.0', 'CPRH lectures.pdf, PDF p. 1395 (RBC Disorders, case 2)'],
    ['(?:direct|conjugated) (?:serum )?bilirubin|bilirubin(?:,? (?:direct|conjugated)| \\((?:direct|conjugated)\\))|D[.-]?\\s?Bili|DBili|D\\. Bili',
      'mg/dL', '0.0–0.3', referenceTable],

    // Urine AKI guides (comparison thresholds, never flagged)
    ['osmolality', 'mOsmol/kg|mOsm/kg',
      'hydration-dependent; AKI clues: prerenal >500, intrinsic <350 mOsm/kg', aki,
      { specimen: 'urine', cutoff: true, water: true, short: 'AKI: prerenal >500 · intrinsic <350' }],
    ['sodium|Na\\+?', 'mEq/L|mmol/L',
      'intake/volume-dependent; AKI clues: prerenal <20, intrinsic >40', aki,
      { specimen: 'urine', cutoff: true, short: 'AKI: prerenal <20 · intrinsic >40' }],

    // ---------- NEW: hematology ----------
    ['hematocrit|haematocrit|Hct', '%', 'male 41–53; female 36–46', step1Ref],
    ['reticulocytes?(?: count)?|retics?', '%', '0.5–1.5', step1Ref, { exclude: 'corrected\\s*$' }],
    ['(?:red blood cell|erythrocyte|RBC)(?:s)?(?: count)?', 'million/mm3|million/mm³|million/μL|million/µL|million/uL|×10^6/μL|×10^6/µL|x10^6/uL|×10¹²/L|×10^12/L|x10^12/L|10^12/L',
      'male 4.3–5.9; female 3.5–5.5', step1Ref],
    ['red cell distribution width|RDW(?:-CV)?', '%', '11.5–14.5', clinicalRef],
    ['(?:segmented )?neutrophils?|polymorphonuclear (?:leukocytes|cells)|PMNs?|segs', '%', '54–62', step1Ref, { pre: true, noFlag: true }],
    ['(?:band (?:cells|neutrophils|forms)|bands)', '%', '3–5', step1Ref, { pre: true, noFlag: true }],
    ['lymphocytes?', '%', '25–33', step1Ref, { pre: true, noFlag: true }],
    ['monocytes?', '%', '3–7', step1Ref, { pre: true, noFlag: true }],
    ['eosinophils?', '%', '1–3', step1Ref, { pre: true, noFlag: true }],
    ['basophils?', '%', '0–0.75', step1Ref, { pre: true, noFlag: true }],
    ['bleeding time', 'minutes|minute|min', '2–7', step1Ref],
    ['thrombin time', 'seconds|second|secs|sec|s', '<21', step1Ref],
    ['INR|international normalized ratio', '', '0.8–1.1', clinicalRef],
    ['D[- ]dimer', 'ng/mL FEU|ng/mL DDU|ng/mL|μg/mL FEU|µg/mL FEU', '<500 ng/mL', step1Ref, { noFlag: true }],
    ['haptoglobin', 'mg/dL', '30–200', step1Ref],
    ['transferrin saturation|iron saturation|TSAT', '%', '20–50', step1Ref],

    // ---------- NEW: acid–base / chemistry ----------
    ['(?:arterial |blood |serum |venous )?pH', '', '7.35–7.45', step1Ref],
    ['anion gap|AG', 'mEq/L|mmol/L', '8–12', step1Ref],
    ['lactate|lactic acid', 'mmol/L|mEq/L', '<2', clinicalRef],
    ['(?:serum |plasma )?osmolality', 'mOsmol/kg|mOsm/kg', '275–295', step1Ref, { water: true }],
    ['(?:total )?cholesterol', 'mg/dL', '<200', step1Ref, { exclude: '(?:LDL|HDL|VLDL|density lipoprotein)[- ]?(?:C\\s*)?$' }],
    ['LDL(?:[- ]C| cholesterol)?|low[- ]density lipoprotein(?: cholesterol)?', 'mg/dL', '<100 (optimal)', clinicalRef, { short: '<100 optimal' }],
    ['HDL(?:[- ]C| cholesterol)?|high[- ]density lipoprotein(?: cholesterol)?', 'mg/dL', '>40', clinicalRef],
    ['triglycerides?|TGs?', 'mg/dL', '<150', step1Ref],
    ['(?:serum )?gastrin(?:, fasting)?', 'pg/mL', '<100', step1Ref],
    ['prostate[- ]specific antigen|PSA', 'ng/mL', '<4', step1Ref],

    // ---------- NEW: endocrine ----------
    ['parathyroid hormone|PTH|intact PTH', 'pg/mL', '10–60', step1Ref],
    ['prolactin', 'ng/mL', '<20', step1Ref],
    ['growth hormone|GH', 'ng/mL', '<5 (fasting)', step1Ref, { noFlag: true }],
    ['adrenocorticotropic hormone|ACTH|corticotropin', 'pg/mL', '6–76', step1Ref],
    ['(?:serum |plasma )?cortisol(?:, 8 ?AM| \\(8 ?AM\\))?', 'μg/dL|µg/dL|ug/dL', '8 AM: 5–23', step1Ref, { noFlag: true }],

    // ---------- NEW: renal / urine / CSF / sweat ----------
    ['creatinine clearance', 'mL/min', 'male 97–137; female 88–128', step1Ref, { anySpecimen: true }],
    ['eGFR|GFR|glomerular filtration rate', 'mL/min/1.73 m2|mL/min/1.73 m²|mL/min per 1.73 m2|mL/min/1.73m2|mL/min', '≥90', clinicalRef + ' (KDIGO CKD staging)', { anySpecimen: true }],
    ['FENa|fractional excretion of sodium', '%', '<1% prerenal; >2% intrinsic (ATN)', aki + ' (standard AKI teaching)', { cutoff: true, anySpecimen: true, short: 'AKI: prerenal <1 · ATN >2' }],
    ['(?:urine )?albumin[- ](?:to[- ])?creatinine ratio|ACR|UACR', 'mg/g|mg/mmol', '<30 mg/g', clinicalRef, { noFlag: true }],
    ['(?:total )?protein', 'mg/24h|mg/24 h|mg/24 hr|mg/24 hours|mg/day', '<150', step1Ref, { specimen: 'urine' }],
    ['calcium', 'mg/24h|mg/24 h|mg/24 hr|mg/24 hours|mg/day', '100–300', step1Ref, { specimen: 'urine' }],
    ['specific gravity', '', '1.003–1.030', clinicalRef, { specimen: 'urine' }],
    ['(?:total )?protein', 'mg/dL', '<40', step1Ref, { specimen: 'csf' }],
    ['glucose', 'mg/dL', '40–70', step1Ref, { specimen: 'csf' }],
    ['chloride', 'mEq/L|mmol/L', '118–132', step1Ref, { specimen: 'csf' }],
    ['(?:opening |CSF )?pressure', 'mm H2O|mmH2O|mm H₂O', '70–180', step1Ref, { specimen: 'csf' }],
    ['(?:white blood cell|leukocyte|WBC|cell) count|(?:white blood cells|leukocytes|WBCs|cells)',
      '/mm3|/mm³|/μL|/µL|/uL|cells/mm3|cells/mm³|cells/μL|cells/µL|cells/uL', '0–5', step1Ref, { specimen: 'csf' }],
    ['sweat chloride', 'mmol/L|mEq/L', '0–35 (≥60 diagnostic for CF)', step1Ref, { noFlag: true, anySpecimen: true, short: '0–35 · CF ≥60' }],

    // ---------- NEW: cardiopulmonary ----------
    ['(?:left ventricular )?ejection fraction|LVEF|EF', '%', '55–70', clinicalRef + ' (HFrEF ≤40%)'],
    ['cardiac output', 'L/min', '4–8', clinicalRef],
    ['cardiac index', 'L/min/m2|L/min/m²|L/min per m2', '2.5–4.2', clinicalRef],
    ['pulmonary capillary wedge pressure|PCWP|wedge pressure', 'mm Hg|mmHg', '6–12', step1Ref],
    ['FEV1\\s*\\/\\s*FVC(?: ratio)?|FEV1:FVC(?: ratio)?', '%', '≥70 (obstructive <70)', clinicalRef, { short: '≥70 · obstructive <70' }],

    // ---------- NEW: vitals (menu: "Toggle vitals ranges") ----------
    ['(?:oxygen|O2|O₂) saturation|SaO2|SaO₂|SpO2|SpO₂|pulse oximetry', '%', '95–100', clinicalRef, { group: 'vitals' }],
    ['BMI|body mass index', 'kg/m2|kg/m²|kg/m\\^2', '18.5–24.9', clinicalRef + ' (WHO/CDC adult BMI)', { group: 'vitals' }],
    ['pulse|heart rate|HR', '/min|bpm|beats/min|beats per minute', '60–100', clinicalRef, { group: 'vitals' }],
    ['respirations|respiratory rate|RR', '/min|breaths/min|breaths per minute', '12–20', clinicalRef, { group: 'vitals' }],
    ['temperature|temp', '°C|° C|ºC', '36.5–37.5', clinicalRef, { group: 'vitals' }],
    ['temperature|temp', '°F|° F|ºF', '97.7–99.5', clinicalRef, { group: 'vitals' }],
    ['blood pressure|BP', 'mm Hg|mmHg', 'normal <120/<80; hypertension ≥130/80', clinicalRef,
      { group: 'vitals', noFlag: true, valueRx: '\\d{2,3}\\s*\\/\\s*\\d{2,3}', short: 'normal <120/<80' }]
  ].map(([names, units, range, source, opt = {}]) => ({ names, units, range, source, ...opt }));

  // -------- compile once --------
  const num = '(?:\\d{1,3}(?:,\\d{3})+|\\d+)(?:\\.\\d+)?';
  const defaultValue = `[<>≤≥]?\\s*${num}(?:\\s*[–−-]\\s*${num})?`;
  const filler =
    '(?:(?:concentration|level|count|value|is|was|of|at|measures|measured|approximately|serum|plasma|arterial|venous)\\b[\\s:….,=]*){0,6}';

  const unitRx = units =>
    '(?:' + units.split('|').sort((a, b) => b.length - a.length).map(u =>
      u.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/ /g, '\\s*')
        .replace('/', '\\s*\\/\\s*')
        .replace(/([×x])/g, '$1\\s*')
    ).join('|') + ')';

  const N = '(\\d[\\d,]*(?:\\.\\d+)?)';
  const DASH = '\\s*[–−-]\\s*';
  function parseRange(range) {
    const n = s => parseFloat(String(s).replace(/,/g, ''));
    let m = range.match(new RegExp(`^male ${N}${DASH}${N}; female ${N}${DASH}${N}$`));
    if (m) return { male: [n(m[1]), n(m[2])], female: [n(m[3]), n(m[4])] };
    m = range.match(new RegExp(`^${N}${DASH}${N}$`));
    if (m) return { any: [n(m[1]), n(m[2])] };
    m = range.match(new RegExp(`^([<≤>≥])\\s*${N}`));
    if (m) {
      const v = n(m[2]);
      return m[1] === '<' ? { upper: v, strict: true } :
             m[1] === '≤' ? { upper: v, strict: false } :
             m[1] === '>' ? { lower: v, strict: true } : { lower: v, strict: false };
    }
    return null;
  }

  for (const lab of LABS) {
    lab.labelRx = new RegExp('(?:^|\\b)(?:' + lab.names + ')(?![a-zA-Z])', 'gi');
    lab.labelTest = new RegExp('(?:^|\\b)(?:' + lab.names + ')(?![a-zA-Z])', 'i');
    const val = '(' + (lab.valueRx || defaultValue) + ')';
    if (lab.units) {
      lab.tailRx = new RegExp(
        '^[\\s:….,=]*' + filler + val + '\\s*(' + unitRx(lab.units) + ')(?![a-zA-Z])', 'i');
    } else {
      // Unitless values (pH, INR, specific gravity): refuse when a unit follows.
      lab.tailRx = new RegExp(
        '^[\\s:….,=]*' + filler + val +
        '(?!\\d)(?![.,]\\d)(?!\\s*(?:%|\\/|mg|g\\b|mEq|mmol|mm\\b|mL|U\\b|IU|ng|pg|μ|µ|seconds?\\b|sec\\b|min\\b))', 'i');
    }
    if (lab.units) {
      lab.preRx = lab.pre
        ? new RegExp('(' + defaultValue + ')\\s*(' + unitRx(lab.units) + ')\\s*(?:of\\s+)?$', 'i')
        : null;
    }
    lab.exclude = lab.exclude ? new RegExp(lab.exclude, 'i') : null;
    lab.parsed = lab.cutoff || lab.noFlag ? null : parseRange(lab.range);
  }

  const SPECIMEN_WORDS =
    /\b(urine|urinary|urinalysis|csf|cerebrospinal|lumbar puncture|pleural|ascitic|synovial|sweat|serum|plasma|blood|arterial|venous)\b/g;
  const SPECIMEN_GROUP = {
    urine: /^(urine|urinary|urinalysis)$/,
    csf: /^(csf|cerebrospinal|lumbar puncture)$/
  };
  const BLOOD = /^(serum|plasma|blood|arterial|venous)$/;

  // ---------- matching ----------
  function matches(text, inherited = '') {
    if (!/\d/.test(text)) return [];
    const result = [];

    for (const lab of LABS) {
      if (lab.group === 'vitals' && !matches.vitals) continue;

      for (const label of text.matchAll(lab.labelRx)) {
        // Short lowercase abbreviations ("k", "na", "pt", "ld") are ordinary words.
        if (label[0].length <= 3 && /[a-z]/.test(label[0]) && label[0] === label[0].toLowerCase()) continue;

        const start = label.index + label[0].length;
        let m = text.slice(start).match(lab.tailRx);
        let end;
        let valueText;

        if (m) {
          end = start + m[0].length;
          valueText = m[1];
        } else if (lab.preRx) {
          const lead = text.slice(Math.max(0, label.index - 40), label.index);
          const p = lead.match(lab.preRx);
          if (!p) continue;
          m = [p[0], p[1], p[2]];
          end = start;
          valueText = p[1];
        } else {
          continue;
        }

        const beforeText = text.slice(Math.max(0, label.index - 80), label.index);
        if (lab.exclude && lab.exclude.test(beforeText)) continue;

        const before = (inherited + ' ' + beforeText + ' ' + label[0]).toLowerCase();
        const specimen = [...before.matchAll(SPECIMEN_WORDS)].at(-1)?.[0];

        if (lab.anySpecimen) {
          // value is self-identifying; ignore nearby specimen words
        } else if (lab.specimen) {
          if (!SPECIMEN_GROUP[lab.specimen].test(specimen || '')) continue;
        } else if (specimen && !BLOOD.test(specimen)) {
          continue;
        }

        if (/ionized\s+(?:calcium)?\s*$/i.test(before)) continue;

        if (lab.water) {
          const water = text.slice(end).match(/^\s*H[₂2]O\b/i);
          if (water) end += water[0].length;
        }

        // Respect reference intervals already supplied by the question.
        if (/^\s*\(?\s*(?:normal|reference|ref\b)/i.test(text.slice(end, end + 35))) continue;

        const prior = result.findIndex(hit => hit.end === end);
        if (prior !== -1) {
          // Prefer the more specific (specimen-matched) entry at the same spot.
          if (lab.specimen && !result[prior].lab.specimen) result.splice(prior, 1);
          else continue;
        }
        result.push({ end, lab, unit: m[2] || '', valueText });
      }
    }

    return result.sort((a, b) => b.end - a.end);
  }
  matches.vitals = false;

  // ---------- flags and display ----------
  function evaluate(valueText, lab, sex) {
    const p = lab.parsed;
    if (!p) return null;
    // Only plain single numbers are flagged, never "a–b" or "<x" values.
    if (/[<>≤≥]/.test(valueText) || new RegExp(DASH).test(valueText.trim())) return null;
    const v = parseFloat(valueText.replace(/,/g, ''));
    if (!Number.isFinite(v)) return null;

    if (p.upper !== undefined) {
      return (p.strict ? v >= p.upper : v > p.upper) ? 'high' : 'normal';
    }
    if (p.lower !== undefined) {
      return (p.strict ? v <= p.lower : v < p.lower) ? 'low' : 'normal';
    }
    let lo, hi;
    if (p.any) [lo, hi] = p.any;
    else if (sex === 'male') [lo, hi] = p.male;
    else if (sex === 'female') [lo, hi] = p.female;
    else {
      lo = Math.min(p.male[0], p.female[0]);
      hi = Math.max(p.male[1], p.female[1]);
    }
    return v < lo ? 'low' : v > hi ? 'high' : 'normal';
  }

  function displayRange(lab, sex) {
    if (lab.short) return lab.short;
    const p = lab.parsed;
    if (p && p.male) {
      const [m1, m2] = p.male;
      const [f1, f2] = p.female;
      const fmt = (a, b) => `${a}–${b}`.replace(/\.0(?=–|$)/g, '');
      if (sex === 'male') return fmt(m1, m2);
      if (sex === 'female') return fmt(f1, f2);
      return `M ${fmt(m1, m2)} · F ${fmt(f1, f2)}`;
    }
    return lab.range
      .replace(/\bfemale\b/g, 'F').replace(/\bmale\b/g, 'M')
      .replace(/; /g, ' · ');
  }

  function note(lab, sex, status) {
    const arrow = status === 'low' ? '↓ ' : status === 'high' ? '↑ ' : '';
    return `${arrow}${lab.cutoff ? '' : 'ref '}${displayRange(lab, sex)}`;
  }

  function detectSex(text) {
    const f = (text.match(/\b(woman|women|female|girl|she|her|mother|wife|pregnan\w*|gravida|primigravid\w*)\b/gi) || []).length;
    const m = (text.match(/\b(man|men|male|boy|he|his|him|father|husband)\b/gi) || []).length;
    return f > m ? 'female' : m > f ? 'male' : '';
  }

  function isUnit(text) {
    return LABS.some(lab => lab.units &&
      new RegExp('^' + unitRx(lab.units) + '$', 'i').test(text.trim()));
  }

  function headerParts(header) {
    let unit = '';
    const label = header.replace(/\(([^)]+)\)/g, (whole, candidate) => {
      if (!unit && isUnit(candidate)) { unit = candidate.trim(); return ''; }
      return whole;
    }).trim();
    return { label, unit };
  }

  // Pure functions remain available for local testing.
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { matches, LABS, note, evaluate, detectSex, headerParts, displayRange };
    return;
  }

  // ---------- page integration ----------
  const badgeClass = 'cprh-lab-reference';
  let enabled = GM_getValue('enabled', true);
  matches.vitals = GM_getValue('vitals', false);
  let timer;
  let sex = '';

  const ROOTS = [
    'section[aria-label="Question Text"]',
    '[data-testid="question-stem"]',
    '[data-testid="question-text"]',
    '#questionText'
  ].join(', ');

  function questionRoots() {
    const roots = [...document.querySelectorAll(ROOTS)];
    return roots.filter(root => !roots.some(other => other !== root && other.contains(root)));
  }

  const style = document.createElement('style');
  style.textContent = `
    .${badgeClass} {
      display: inline-block !important;
      white-space: nowrap !important;
      vertical-align: baseline;
      margin: 0 0 0 6px;
      padding: 0 7px;
      border-radius: 999px;
      border: 1px solid rgba(7,89,133,.25);
      font: 600 11px/1.55 system-ui, -apple-system, sans-serif !important;
      letter-spacing: 0 !important;
      text-transform: none !important;
      font-style: normal !important;
      text-decoration: none !important;
      color: #075985 !important;
      background: #e0f2fe !important;
      cursor: help;
      user-select: none;
      -webkit-user-select: none;
    }
    .${badgeClass}.cprh-low  { color:#92400e !important; background:#fef3c7 !important; border-color:rgba(146,64,14,.35); }
    .${badgeClass}.cprh-high { color:#991b1b !important; background:#fee2e2 !important; border-color:rgba(153,27,27,.35); }
    .${badgeClass}.cprh-block { display: block !important; width: max-content; margin: 3px 0 0 0; }
    .${badgeClass}.cprh-long { white-space: normal !important; max-width: 24em; border-radius: 8px; }

    #cprh-lab-toggle {
      position: fixed; bottom: 16px; right: 18px; z-index: 2147483646;
      background: #075985; color: #fff; border: 0; border-radius: 7px;
      padding: 8px 12px; font: 12px system-ui; cursor: pointer;
      touch-action: none; user-select: none; opacity: .92;
    }
    #cprh-lab-toggle:hover { opacity: 1; }
  `;
  document.head.append(style);

  const button = document.createElement('button');
  button.id = 'cprh-lab-toggle';
  button.type = 'button';
  button.title =
    'Adult reference ranges. Hover a badge for its source. ' +
    'Blue = normal, amber = low, red = high. Ranges vary by lab, age and pregnancy. ' +
    'Drag to move; click to toggle. Tampermonkey menu: vitals on/off.';
  document.body.append(button);

  function clean() {
    document.querySelectorAll('.' + badgeClass).forEach(badge => {
      const parent = badge.parentNode;
      badge.remove();
      parent?.normalize();
    });
  }

  function nodesIn(el, skipTables = false) {
    const nodes = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (skipTables && parent.closest('table')) return NodeFilter.FILTER_REJECT;
        if (parent.closest(
          'script,style,button,input,textarea,select,[contenteditable="true"],.' + badgeClass
        )) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let node;
    while ((node = walker.nextNode())) nodes.push(node);
    return nodes;
  }

  function makeBadge(hit, inCell) {
    const lab = hit.lab;
    const status = lab.cutoff ? null : evaluate(hit.valueText, lab, sex);
    const text = note(lab, sex, status);

    const badge = document.createElement('span');
    badge.className = badgeClass +
      (status === 'low' ? ' cprh-low' : status === 'high' ? ' cprh-high' : '') +
      (inCell ? ' cprh-block' : '') +
      (text.length > 34 ? ' cprh-long' : '');
    badge.textContent = text;

    const verdict = status === 'low' ? 'Below the reference range. '
      : status === 'high' ? 'Above the reference range. ' : '';
    badge.title =
      `${verdict}${lab.range}${hit.unit ? ' ' + hit.unit : ''}. Source: ${lab.source}. ` +
      (lab.cutoff
        ? 'Comparison thresholds, not a normal interval or a diagnosis. Hydration, diuretics and clinical context matter.'
        : 'Adult reference; varies by laboratory and patient. Not a diagnostic cutoff.');
    badge.setAttribute('aria-label', badge.title);
    return badge;
  }

  function annotate(el, prefix = '', suffix = '', suppliedNodes = null) {
    const nodes = suppliedNodes || nodesIn(el);
    if (!nodes.length) return;

    const text = nodes.map(node => node.data).join('');
    const full = prefix + text + suffix;

    // Right to left so earlier offsets stay valid.
    for (const hit of matches(full)) {
      const end = Math.min(hit.end - prefix.length, text.length);
      if (end <= 0) continue;

      let offset = 0;
      for (const node of nodes) {
        if (end <= offset + node.length) {
          const inCell = !!node.parentElement?.closest('td,th');
          const badge = makeBadge(hit, inCell);

          if (end - offset === node.length) {
            // Keep the badge out of <sup>/<sub> (e.g. mm<sup>3</sup>).
            let target = node;
            while (target.parentElement && target.parentElement.matches('sup,sub')) target = target.parentElement;
            target.after(badge);
          } else {
            const range = document.createRange();
            range.setStart(node, end - offset);
            range.collapse(true);
            range.insertNode(badge);
          }
          break;
        }
        offset += node.length;
      }
    }
  }

  function annotateTable(table) {
    let specimen = '';
    const header = table.rows[0];

    for (const row of table.rows) {
      const cells = [...row.cells];
      const rowText = row.textContent.trim();

      if (/^(serum|plasma|blood|arterial|urine|urinary|csf)\s*:?$/i.test(rowText)) {
        specimen = rowText + ' ';
        continue;
      }

      const first = cells[0]?.textContent.trim() || '';

      if (cells.length >= 2 && LABS.some(lab => lab.labelTest.test(first))) {
        // Row oriented: Sodium | 140 | mEq/L
        const { label, unit } = headerParts(first);
        for (let i = 1; i < cells.length; i++) {
          const nextText = cells[i + 1]?.textContent.trim() || '';
          const separateUnit = isUnit(nextText) ? nextText : '';
          const suffixUnit = unit || separateUnit;
          annotate(cells[i], specimen + label + ' ', suffixUnit ? ' ' + suffixUnit : '');
        }
        continue;
      }

      cells.forEach((cell, i) => {
        // Self-contained cells such as "Hemoglobin 9.0 g/dL".
        annotate(cell, specimen);

        // Column oriented: header "Hemoglobin (g/dL)" over a column of values.
        if (row === header) return;
        const headerText = header?.cells[i]?.textContent.trim() || '';
        const { label, unit } = headerParts(headerText);
        if (unit) annotate(cell, specimen + label + ' ', ' ' + unit);
      });
    }
  }

  function annotateStem(root) {
    // Group text nodes per block so labels split across bold/spans still match.
    // Tables are handled separately to avoid duplicate badges.
    const groups = new Map();
    for (const node of nodesIn(root, true)) {
      const block = node.parentElement.closest('p,li,div,section') || root;
      if (!groups.has(block)) groups.set(block, []);
      groups.get(block).push(node);
    }
    for (const nodes of groups.values()) annotate(root, '', '', nodes);
  }

  const observer = new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(scan, 400);
  });

  function scan() {
    observer.disconnect();
    try {
      clean();
      const roots = questionRoots();

      button.textContent = enabled
        ? 'Ranges: ON' + (matches.vitals ? ' + vitals' : '') + (roots.length ? '' : ' · waiting')
        : 'Ranges: OFF';

      if (enabled) {
        for (const root of roots) {
          sex = detectSex(root.textContent || '');
          root.querySelectorAll('table').forEach(annotateTable);
          annotateStem(root);
        }
      }
    } finally {
      observer.observe(document.body, { subtree: true, childList: true, characterData: true });
    }
  }

  function toggle() {
    enabled = !enabled;
    GM_setValue('enabled', enabled);
    scan();
  }

  function toggleVitals() {
    matches.vitals = !matches.vitals;
    GM_setValue('vitals', matches.vitals);
    scan();
  }

  // ---------- draggable button ----------
  let drag = null;
  let suppressClick = false;

  function place(x, y) {
    const rect = button.getBoundingClientRect();
    const pos = {
      x: Math.max(0, Math.min(x, innerWidth - rect.width)),
      y: Math.max(0, Math.min(y, innerHeight - rect.height))
    };
    Object.assign(button.style, { left: pos.x + 'px', top: pos.y + 'px', right: 'auto', bottom: 'auto' });
    return pos;
  }

  function restorePosition() {
    const pos = GM_getValue('buttonPosition', null);
    if (pos && Number.isFinite(pos.x) && Number.isFinite(pos.y)) place(pos.x, pos.y);
  }

  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    suppressClick = false;
    const rect = button.getBoundingClientRect();
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, moved: false };
    button.setPointerCapture(event.pointerId);
  });

  button.addEventListener('pointermove', event => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > 5) drag.moved = true;
    if (drag.moved) {
      event.preventDefault();
      button.style.cursor = 'grabbing';
      place(drag.left + dx, drag.top + dy);
    }
  });

  function finishDrag(event) {
    if (!drag || drag.id !== event.pointerId) return;
    if (drag.moved) {
      suppressClick = true;
      const rect = button.getBoundingClientRect();
      GM_setValue('buttonPosition', place(rect.left, rect.top));
    }
    drag = null;
    button.style.cursor = 'pointer';
    if (button.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
  }

  button.addEventListener('pointerup', finishDrag);
  button.addEventListener('pointercancel', finishDrag);
  button.addEventListener('lostpointercapture', finishDrag);

  button.addEventListener('click', event => {
    if (suppressClick && event.detail !== 0) {
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
      return;
    }
    toggle();
  });

  function keepButtonInView() {
    if (button.style.left) {
      const rect = button.getBoundingClientRect();
      place(rect.left, rect.top);
    }
  }

  window.addEventListener('resize', keepButtonInView);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(keepButtonInView).observe(button);

  GM_registerMenuCommand('Reset Lab ranges button position', () => {
    GM_setValue('buttonPosition', null);
    Object.assign(button.style, { left: '', top: '', right: '', bottom: '' });
  });
  GM_registerMenuCommand('Toggle reference ranges', toggle);
  GM_registerMenuCommand('Toggle vitals ranges (HR, RR, temp, BP, SpO2, BMI)', toggleVitals);
  GM_registerMenuCommand('Rescan question', scan);

  scan();
  restorePosition();
})();
