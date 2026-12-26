/**
 * Stable programmatic entry point for Vishn core intelligence.
 * Domain logic remains implemented in engine/; adapters belong outside this module.
 */
export { runIndependentOrchestration } from "../engine/independent-orchestrator.js";
export { proposeControlAdjustment, evaluateControlOutcome } from "../engine/cybernetics.js";
export { evaluateOperationalControls } from "../engine/operational-control.js";
export { buildCentralIntelligenceReview } from "../engine/central-intelligence.js";
export { runPipeline, STEPS } from "../engine/pipeline.js";
export { validateMemoryEntry, memoryInsertStatement, buildMemoryQuery } from "../engine/memory.js";
export { TIERS, classifyAction, evaluatePermission, evaluateSpendLimit } from "../engine/permissions.js";
export { CONSTITUTION, CONSTITUTION_SHA256, evaluateConstitutionalAction } from "../engine/constitution.js";
export { runIntelligenceCycle } from "../engine/intelligence-cycle.js";
export { respondToUser } from "../engine/dialogue.js";
export { buildSelfModel } from "../engine/self-model.js";
export { proposeSafeAdaptation } from "../engine/adaptation.js";
export { reasonOverKnowledge } from "../engine/knowledge-reasoner.js";
export { createEpistemicBoundary, assessEpistemicClaim } from "../engine/epistemic-boundary.js";
export { runConstitutionalResearchCycle } from "../engine/research-cycle.js";
export { runAutonomousCycle } from "../engine/autonomous-kernel.js";
export { identifyResearchGaps, runAutonomousResearchCycle } from "../engine/autonomous-research.js";

export { AgentRegistry, createMicroOperation, runMicroOperationPlan, transitionOperation } from "../engine/micro-operation-runtime.js";
export { createReceivablesAgentRegistry, runReceivablesMicroWorkflow } from "../engine/receivables-micro-workflow.js";

export { evolveOperationalPolicy } from "../engine/operational-evolution.js";

export { createDecisionValidityEnvelope, validateDecisionValidityEnvelope } from "../engine/decision-validity-envelope.js";

// The learning laboratory is an isolated training surface. Its external teacher
// adapters are never imported by the production inference path.
export {
  TrainingEngine,
  TRAINING_CYCLE_STAGES,
  MANUAL_TEACHER_ID,
  DEFAULT_BUDGET,
  DEFAULT_EVALUATION,
  wilsonInterval,
  LearningStore,
  MemoryBackend,
  FileBackend,
  DurableObjectSqlBackend,
  hashEventBody,
  TeacherProvider,
  DEFAULT_TEACHER_PROFILES,
  TEACHER_KINDS,
  validateTeacherBaseUrl,
  resolveProfileFromEnv,
  buildSessionInspection,
  summarizeSessionForList,
  SESSION_INSPECTION_QUESTIONS
} from "../engine/learning/index.js";

export { normalizeCrossrefWork, createCrossrefSearch, persistAutonomousResearchRecord, readAutonomousResearchSources, getAutonomousResearchSummary } from "../engine/literature-retrieval.js";

export { evaluateFreightInvoiceDispute } from "../engine/freight-invoice-dispute.js";
