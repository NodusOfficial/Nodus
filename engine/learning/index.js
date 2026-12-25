/** Stable public surface for Vishn's isolated learning laboratory. */
export {
  TrainingEngine,
  TRAINING_CYCLE_STAGES,
  MANUAL_TEACHER_ID,
  DEFAULT_BUDGET,
  DEFAULT_EVALUATION,
  wilsonInterval
} from "./training-engine.js";
export {
  LearningStore,
  MemoryBackend,
  FileBackend,
  DurableObjectSqlBackend,
  hashEventBody
} from "./store.js";
export {
  TeacherProvider,
  DEFAULT_TEACHER_PROFILES,
  TEACHER_KINDS,
  validateTeacherBaseUrl,
  resolveProfileFromEnv
} from "./teacher-providers.js";
export {
  buildSessionInspection,
  summarizeSessionForList,
  SESSION_INSPECTION_QUESTIONS
} from "./inspection.js";
