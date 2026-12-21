/**
 * Structured knowledge and bounded deductive reasoning.
 *
 * This is an explicit symbolic subsystem: it does not claim general language
 * understanding. Inputs must be normalised propositions and rules. Every
 * derived proposition retains the premises that support it.
 */

const text = value => typeof value === "string" ? value.trim() : "";
const keyOf = fact => [fact.subject, fact.predicate, fact.object, fact.polarity ? "true" : "false"].join("\u001f");
const oppositeKeyOf = fact => [fact.subject, fact.predicate, fact.object, fact.polarity ? "false" : "true"].join("\u001f");

function normaliseFact(input, index = 0) {
  const subject = text(input?.subject);
  const predicate = text(input?.predicate);
  const object = text(input?.object);
  if (!subject || !predicate || !object) throw new TypeError("Each proposition requires subject, predicate and object.");
  return {
    id: text(input.id) || `fact-${index + 1}`,
    subject, predicate, object,
    polarity: input.polarity !== false,
    confidence: Number.isFinite(Number(input.confidence)) ? Math.max(0, Math.min(1, Number(input.confidence))) : 1,
    source: text(input.source) || "unspecified",
    derived: input.derived === true,
    premises: Array.isArray(input.premises) ? [...input.premises] : []
  };
}

const isVariable = value => /^\?[A-Za-z][A-Za-z0-9_]*$/.test(value);

function match(pattern, fact, bindings = {}) {
  const next = { ...bindings };
  for (const field of ["subject", "predicate", "object", "polarity"]) {
    const expected = pattern[field];
    if (expected === undefined) continue;
    if (typeof expected === "string" && isVariable(expected)) {
      if (next[expected] !== undefined && next[expected] !== fact[field]) return null;
      next[expected] = fact[field];
    } else if (expected !== fact[field]) return null;
  }
  return next;
}

function instantiate(template, bindings) {
  const result = {};
  for (const field of ["subject", "predicate", "object", "polarity"]) {
    const value = template[field];
    result[field] = typeof value === "string" && isVariable(value) ? bindings[value] : value;
  }
  return result;
}

function joinPremises(patterns, facts) {
  let states = [{ bindings: {}, used: [] }];
  for (const pattern of patterns) {
    const next = [];
    for (const state of states) {
      for (const fact of facts) {
        if (state.used.includes(fact.id)) continue;
        const bindings = match(pattern, fact, state.bindings);
        if (bindings) next.push({ bindings, used: [...state.used, fact.id] });
      }
    }
    states = next;
    if (!states.length) break;
  }
  return states;
}

/**
 * Apply safe, explicitly supplied Horn-style rules until a fixed point.
 * Rule format: { id, when: [patterns], then: propositionTemplate }.
 */
export function reasonOverKnowledge({ facts = [], rules = [], maxRounds = 12, maxDerived = 500 } = {}) {
  if (!Array.isArray(facts) || !Array.isArray(rules)) throw new TypeError("facts and rules must be arrays.");
  const known = facts.map(normaliseFact);
  const ruleIds = new Set();
  for (const rule of rules) {
    if (!text(rule?.id) || ruleIds.has(rule.id)) throw new TypeError("Every rule requires a unique id.");
    ruleIds.add(rule.id);
    if (!Array.isArray(rule.when) || rule.when.length === 0 || !rule.then) {
      throw new TypeError(`Rule ${rule.id} requires non-empty when and then fields.`);
    }
  }

  const seen = new Set(known.map(keyOf));
  const derived = [];
  let rounds = 0;
  let changed = true;
  while (changed && rounds < Math.max(1, Math.min(50, maxRounds))) {
    changed = false;
    rounds++;
    for (const rule of rules) {
      for (const state of joinPremises(rule.when, known)) {
        const conclusion = instantiate(rule.then, state.bindings);
        const fact = normaliseFact({
          ...conclusion,
          id: `inferred-${rule.id}-${derived.length + 1}`,
          source: `rule:${rule.id}`,
          derived: true,
          premises: state.used,
          confidence: Math.min(...state.used.map(id => known.find(item => item.id === id)?.confidence ?? 0))
        }, derived.length);
        const key = keyOf(fact);
        if (seen.has(key)) continue;
        if (derived.length >= maxDerived) {
          return assess(known, derived, rounds, { status: "limit_reached", maxDerived });
        }
        seen.add(key);
        known.push(fact);
        derived.push(fact);
        changed = true;
      }
    }
  }
  return assess(known, derived, rounds, { status: changed ? "round_limit_reached" : "fixed_point" });
}

function assess(known, derived, rounds, termination) {
  const byKey = new Map(known.map(fact => [keyOf(fact), fact]));
  const contradictions = [];
  const visited = new Set();
  for (const fact of known) {
    const opposite = byKey.get(oppositeKeyOf(fact));
    if (!opposite) continue;
    const pair = [fact.id, opposite.id].sort().join("|");
    if (visited.has(pair)) continue;
    visited.add(pair);
    contradictions.push({
      proposition: { subject: fact.subject, predicate: fact.predicate, object: fact.object },
      positive_fact_id: fact.polarity ? fact.id : opposite.id,
      negative_fact_id: fact.polarity ? opposite.id : fact.id,
      sources: [fact.source, opposite.source]
    });
  }
  return {
    facts: known,
    derived,
    contradictions,
    evaluation: {
      status: contradictions.length ? "inconsistent_knowledge" : "consistent_under_supplied_rules",
      termination,
      rounds,
      input_fact_count: known.length - derived.length,
      derived_fact_count: derived.length,
      contradiction_count: contradictions.length,
      limitation: "Consistency is evaluated only over supplied propositions and rules; it does not establish real-world truth or completeness."
    }
  };
}
