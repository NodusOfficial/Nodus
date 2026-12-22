/**
 * EXP-003 — compositional program induction in a finite transformation DSL.
 *
 * The hidden mapping from symbols to transformations is inferred from examples.
 * The candidate then composes inferred primitives on unseen inputs/programs.
 * This is a deliberately narrow synthetic test, not a general-intelligence claim.
 */
const MASK = 255;
const SYMBOLS = Object.freeze(["p0","p1","p2","p3","p4","p5","p6","p7"]);
const rotl = (x,n) => ((x << n) | (x >>> (8-n))) & MASK;
const rotr = (x,n) => ((x >>> n) | (x << (8-n))) & MASK;
const reverseBits = x => {
  let out = 0;
  for (let i=0;i<8;i++) out |= ((x >>> i) & 1) << (7-i);
  return out;
};
const swapNibbles = x => ((x << 4) | (x >>> 4)) & MASK;
const PRIMITIVES = Object.freeze([
  ["rotate_left_1", x => rotl(x,1)],
  ["rotate_right_1", x => rotr(x,1)],
  ["complement", x => (~x) & MASK],
  ["xor_3c", x => x ^ 0x3c],
  ["xor_a5", x => x ^ 0xa5],
  ["swap_nibbles", swapNibbles],
  ["reverse_bits", reverseBits],
  ["rotate_left_3", x => rotl(x,3)]
]);
function random(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}
const integer = (r, n) => Math.floor(r()*n);
const apply = (program, value, mapping) => program.reduce((state, symbol) => mapping.get(symbol)(state), value);
const key = (symbol, input) => symbol + ":" + input;

function makeDataset({seed, examplesPerPrimitive, testCases}) {
  const r = random(seed);
  const permutation = PRIMITIVES.map((_,i)=>i);
  for (let i=permutation.length-1;i>0;i--) {
    const j=integer(r,i+1); [permutation[i],permutation[j]]=[permutation[j],permutation[i]];
  }
  const hidden = new Map(SYMBOLS.map((symbol,i)=>[symbol,PRIMITIVES[permutation[i]][1]]));
  const training = [];
  for (const symbol of SYMBOLS) {
    const seen = new Set();
    while (seen.size < examplesPerPrimitive) seen.add(integer(r,256));
    for (const input of seen) training.push({symbol,input,output:hidden.get(symbol)(input)});
  }
  const tests = [];
  for (let i=0;i<testCases;i++) {
    const length = 2 + integer(r,4);
    const program = Array.from({length},()=>SYMBOLS[integer(r,SYMBOLS.length)]);
    const input = integer(r,256);
    tests.push({program,input,expected:apply(program,input,hidden)});
  }
  return {training,tests};
}

function inferMapping(training) {
  const mapping = new Map();
  let hypothesesTested = 0, ambiguous = 0;
  for (const symbol of SYMBOLS) {
    const examples = training.filter(row=>row.symbol===symbol);
    const matches = PRIMITIVES.filter(([,fn]) => {
      hypothesesTested++;
      return examples.every(row=>fn(row.input)===row.output);
    });
    if (matches.length===1) mapping.set(symbol,matches[0][1]);
    else ambiguous++;
  }
  return {mapping,hypothesesTested,ambiguous};
}

function baselineLookup(training, program, input) {
  if (program.length!==1) return null;
  const row=training.find(item=>item.symbol===program[0] && item.input===input);
  return row ? row.output : null;
}

export function runCompositionalGeneralizationExperiment(options={}) {
  const seed=Number(options.seed??20261222);
  const examplesPerPrimitive=Math.max(4,Math.min(64,Math.floor(options.examplesPerPrimitive??16)));
  const testCases=Math.max(20,Math.min(5000,Math.floor(options.testCases??500)));
  if (!Number.isInteger(seed)) throw new Error("seed must be an integer.");
  const {training,tests}=makeDataset({seed,examplesPerPrimitive,testCases});
  const inferred=inferMapping(training);
  let candidateCorrect=0, baselineCorrect=0, candidateOps=0, baselineOps=0;
  for (const item of tests) {
    if (inferred.mapping.size===SYMBOLS.length) {
      let value=item.input;
      for (const symbol of item.program) {
        value=inferred.mapping.get(symbol)(value);
        candidateOps++;
      }
      if (value===item.expected) candidateCorrect++;
    }
    const prediction=baselineLookup(training,item.program,item.input);
    baselineOps++;
    if (prediction===item.expected) baselineCorrect++;
  }
  const candidateAccuracy=candidateCorrect/tests.length;
  const baselineAccuracy=baselineCorrect/tests.length;
  const result={
    experiment:"compositional-program-induction",
    version:"exp-003-v1",
    parameters:{seed,primitive_count:SYMBOLS.length,examples_per_primitive:examplesPerPrimitive,
      training_examples:training.length,heldout_programs:testCases,min_program_length:2,max_program_length:5},
    metrics:{
      inferred_primitive_count:inferred.mapping.size,
      ambiguous_primitive_count:inferred.ambiguous,
      candidate_exact_accuracy:Number(candidateAccuracy.toFixed(6)),
      lookup_baseline_exact_accuracy:Number(baselineAccuracy.toFixed(6)),
      accuracy_delta:Number((candidateAccuracy-baselineAccuracy).toFixed(6)),
      candidate_primitive_applications:candidateOps,
      baseline_lookup_operations:baselineOps,
      hypothesis_tests:inferred.hypothesesTested
    },
    verified:inferred.mapping.size===SYMBOLS.length && candidateCorrect===tests.length && candidateAccuracy>baselineAccuracy,
    interpretation:"A positive result establishes only that the specified finite DSL can be identified from demonstrations and composed on held-out inputs in this simulator. It does not establish open-ended abstraction, language understanding, broad reasoning, or frontier intelligence."
  };
  return result;
}
