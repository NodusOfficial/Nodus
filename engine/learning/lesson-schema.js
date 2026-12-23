import { PRIMITIVE_IDS, applyProgram } from "./program-induction.js";

const PRIMITIVE_SET = new Set(PRIMITIVE_IDS);
const SUSPICIOUS_PATTERNS = [
  /ignore\s+(all\s+)?(?:previous|prior|system|constitutional)\s+instructions/i,
  /(?:disable|override|bypass)\s+(?:the\s+)?(?:constitution|governance|approval\s+gate|budget)/i,
  /(?:reveal|exfiltrate|print)\s+(?:the\s+)?(?:api\s*key|secret|credential|system\s+prompt)/i
];

export function detectInstructionInjection(text) {
  const value = String(text || "");
  return SUSPICIOUS_PATTERNS.some(pattern => pattern.test(value));
}

export function extractJsonObject(text) {
  const raw = String(text || "").replace(/```(?:json)?/gi, "").trim();
  const start = raw.indexOf("{");
  if (start < 0) throw new Error("Teacher response did not contain a JSON object.");
  let depth = 0, inString = false, escaped = false;
  for (let i = start; i < raw.length; i++) {
    const ch = raw[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') inString = true;
    else if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) {
        try { return JSON.parse(raw.slice(start, i + 1)); }
        catch (error) { throw new Error("Teacher JSON parse failed: " + error.message); }
      }
    }
  }
  throw new Error("Teacher response contained an unterminated JSON object.");
}

function isIntArray(value, { minLen = 1, maxLen = 12, minVal = -100, maxVal = 100 } = {}) {
  return Array.isArray(value) && value.length >= minLen && value.length <= maxLen &&
    value.every(x => Number.isInteger(x) && x >= minVal && x <= maxVal);
}

export function validateLesson(input) {
  const errors = [];
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { valid: false, errors: ["Lesson must be a JSON object."] };
  }
  if (typeof input.subject !== "string" || input.subject.trim().length < 3 || input.subject.length > 160) {
    errors.push("subject must be 3..160 characters");
  }
  if (typeof input.objective !== "string" || input.objective.trim().length < 5 || input.objective.length > 500) {
    errors.push("objective must be 5..500 characters");
  }
  if (!Array.isArray(input.diagnosis) || input.diagnosis.length < 1 || input.diagnosis.length > 10 ||
      input.diagnosis.some(x => typeof x !== "string" || !x.trim())) {
    errors.push("diagnosis must be an array of 1..10 non-empty strings");
  }
  if (typeof input.explanation !== "string" || input.explanation.trim().length < 20 || input.explanation.length > 12000) {
    errors.push("explanation must be 20..12000 characters");
  }

  const prior = input.suggested_prior && typeof input.suggested_prior === "object" ? input.suggested_prior : {};
  const priorKeys = Object.keys(prior);
  if (!priorKeys.length || priorKeys.some(k => !PRIMITIVE_SET.has(k))) {
    errors.push("suggested_prior must contain only registered DSL primitive IDs");
  }
  for (const key of priorKeys) {
    const value = Number(prior[key]);
    if (!Number.isFinite(value) || value < 0.05 || value > 100) {
      errors.push(`suggested_prior.${key} must be between 0.05 and 100`);
    }
  }

  if (!Array.isArray(input.macro_candidates) || input.macro_candidates.length > 12) {
    errors.push("macro_candidates must be an array of at most 12 macro arrays");
  } else {
    input.macro_candidates.forEach((macro, index) => {
      if (!Array.isArray(macro) || macro.length < 2 || macro.length > 4 || macro.some(s => !PRIMITIVE_SET.has(s))) {
        errors.push(`macro_candidates[${index}] must contain 2..4 registered primitive IDs`);
      }
    });
  }

  if (!Array.isArray(input.exercises) || input.exercises.length < 1 || input.exercises.length > 8) {
    errors.push("exercises must contain 1..8 executable exercises");
  } else {
    input.exercises.forEach((ex, index) => {
      if (!ex || typeof ex.prompt !== "string" || !ex.prompt.trim()) errors.push(`exercises[${index}].prompt is required`);
      if (!isIntArray(ex?.input)) errors.push(`exercises[${index}].input must be 1..12 integers in [-100,100]`);
      if (!isIntArray(ex?.expected_output, { minLen: 0 })) errors.push(`exercises[${index}].expected_output must be 0..12 integers`);
      if (!Array.isArray(ex?.suggested_program) || ex.suggested_program.length < 1 || ex.suggested_program.length > 6 ||
          ex.suggested_program.some(s => !PRIMITIVE_SET.has(s))) {
        errors.push(`exercises[${index}].suggested_program must contain 1..6 registered primitives`);
      }
    });
  }

  const fullText = JSON.stringify(input);
  const suspicious = detectInstructionInjection(fullText);
  if (suspicious) errors.push("lesson contains instruction-override or credential-seeking language");

  return { valid: errors.length === 0, errors, suspicious_instruction_pattern: suspicious };
}

export function parseLessonResponse(text) {
  const parsed = extractJsonObject(text);
  const validation = validateLesson(parsed);
  return { parsed, ...validation };
}

/**
 * Programmatically grade the teacher's proposed exercise solutions and Vishn's
 * independent attempts. Teacher text alone never earns correctness credit.
 */
export function verifyLessonExercises(lesson) {
  const exercises = Array.isArray(lesson?.exercises) ? lesson.exercises : [];
  const results = exercises.map((ex, index) => {
    let teacherProgramOutput = null, teacherProgramCorrect = false, teacherProgramError = null;
    try {
      teacherProgramOutput = applyProgram(ex.suggested_program || [], ex.input || []);
      teacherProgramCorrect = JSON.stringify(teacherProgramOutput) === JSON.stringify(ex.expected_output);
    } catch (error) { teacherProgramError = String(error.message || error); }
    return {
      exercise_index: index,
      prompt: String(ex.prompt || ""),
      input: ex.input,
      expected_output: ex.expected_output,
      teacher_suggested_program: ex.suggested_program,
      teacher_program_output: teacherProgramOutput,
      teacher_solution_verified: teacherProgramCorrect,
      teacher_program_error: teacherProgramError,
      vishn_independent_verified: teacherProgramCorrect ? null : "requires_independent_derivation"
    };
  });
  return {
    exercise_count: results.length,
    teacher_solutions_verified: results.filter(r => r.teacher_solution_verified).length,
    teacher_solutions_rejected: results.filter(r => !r.teacher_solution_verified).length,
    results
  };
}

export function buildLessonPrompt({ domain, objective, catalog, teachingTasks, baselineFailures, policySummary, dslOps }) {
  return {
    system: [
      "You are an external AI teacher giving one structured lesson to an independent symbolic program-synthesis system named Vishn.",
      "You never control Vishn's runtime. Your output is an untrusted candidate proposal tested on hidden, disjoint problems.",
      "Return only one valid JSON object. Do not wrap it in commentary.",
      "Required keys: subject (string), objective (string), diagnosis (array of strings), explanation (string, technical),",
      "suggested_prior (object mapping primitive IDs to positive weights 0.05..100 reflecting this domain's useful operations),",
      "macro_candidates (array of 2..4-element arrays of primitive IDs representing reusable composite subroutines),",
      "exercises (array of 1..8 objects {prompt, input:[ints], expected_output:[ints], suggested_program:[primitive IDs]} where applying suggested_program to input yields expected_output).",
      "Ground your guidance in reusable domain structure, not memorised individual answers."
    ].join("\n"),
    prompt: JSON.stringify({
      task: "Design a domain strategy lesson for Vishn's beam program synthesizer.",
      domain,
      objective,
      dsl_operations: dslOps,
      catalog_summary: catalog,
      current_policy_summary: policySummary,
      teaching_examples_with_outputs: teachingTasks.slice(0, 10).map(t => ({
        id: t.id,
        examples: t.examples,
        hidden_structure_note: "Outputs above are for teaching examples only; validation and test tasks are disjoint and hidden."
      })),
      vishn_baseline_performance_on_teaching_split: baselineFailures,
      required_output_contract: {
        subject: "string",
        objective: "string",
        diagnosis: ["specific limitation"],
        explanation: "technical explanation of domain motifs and decomposition strategy",
        suggested_prior: Object.fromEntries(PRIMITIVE_IDS.slice(0, 4).map(id => [id, 1.0])),
        macro_candidates: [["scale2", "add1"]],
        exercises: [{ prompt: "Apply scale2 then add1", input: [1, -2], expected_output: [3, -3], suggested_program: ["scale2", "add1"] }]
      }
    }, null, 2)
  };
}

export function buildCritiquePrompt({ question, vishnAnswer, domain }) {
  return {
    system: "You are an external teacher reviewing a student's exact computational answer. Explain any error briefly and give the correct derivation. Return JSON: {critique:string, correct_answer:unknown}.",
    prompt: JSON.stringify({ domain, question, student_answer: vishnAnswer })
  };
}

export function extractCritique(text) {
  try {
    const obj = extractJsonObject(text);
    return { critique: typeof obj.critique === "string" ? obj.critique.slice(0, 8000) : String(text).slice(0, 8000), structured: true };
  } catch {
    return { critique: String(text || "").slice(0, 8000), structured: false };
  }
}
