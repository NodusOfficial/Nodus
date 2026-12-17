// NODUS mathematical decision engine.
// Dependency-free numerical methods. All inputs must be supplied with explicit units,
// provenance and business semantics by the calling domain adapter.

const finite = (value, fallback = NaN) => Number.isFinite(Number(value)) ? Number(value) : fallback;

export function descriptiveStatistics(values = []) {
  const data = values.map(value => finite(value)).filter(Number.isFinite);
  if (!data.length) return { count: 0, mean: null, median: null, variance: null, standard_deviation: null, min: null, max: null };
  const sorted = [...data].sort((a, b) => a - b);
  const mean = data.reduce((sum, value) => sum + value, 0) / data.length;
  const variance = data.length > 1 ? data.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (data.length - 1) : 0;
  const middle = Math.floor(sorted.length / 2);
  return {
    count: data.length,
    mean,
    median: sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2,
    variance,
    standard_deviation: Math.sqrt(variance),
    min: sorted[0],
    max: sorted[sorted.length - 1]
  };
}

export function linearRegression(points = []) {
  const data = points.map(point => ({ x: finite(point?.x), y: finite(point?.y) })).filter(point => Number.isFinite(point.x) && Number.isFinite(point.y));
  if (data.length < 2) return { status: "insufficient_data", sample_size: data.length, slope: null, intercept: null, r_squared: null };
  const meanX = data.reduce((sum, p) => sum + p.x, 0) / data.length;
  const meanY = data.reduce((sum, p) => sum + p.y, 0) / data.length;
  const xx = data.reduce((sum, p) => sum + (p.x - meanX) ** 2, 0);
  const yy = data.reduce((sum, p) => sum + (p.y - meanY) ** 2, 0);
  if (xx === 0) return { status: "degenerate_x", sample_size: data.length, slope: null, intercept: null, r_squared: null };
  const xy = data.reduce((sum, p) => sum + (p.x - meanX) * (p.y - meanY), 0);
  const slope = xy / xx;
  const intercept = meanY - slope * meanX;
  const residual = data.reduce((sum, p) => sum + (p.y - (intercept + slope * p.x)) ** 2, 0);
  return { status: "fit", sample_size: data.length, slope, intercept, r_squared: yy === 0 ? 1 : 1 - residual / yy };
}

export function pearsonCorrelation(xs = [], ys = []) {
  const pairs = xs.map((x, index) => ({ x: finite(x), y: finite(ys[index]) })).filter(p => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (pairs.length < 2) return { status: "insufficient_data", sample_size: pairs.length, correlation: null };
  const mx = pairs.reduce((sum, p) => sum + p.x, 0) / pairs.length;
  const my = pairs.reduce((sum, p) => sum + p.y, 0) / pairs.length;
  const covariance = pairs.reduce((sum, p) => sum + (p.x - mx) * (p.y - my), 0);
  const vx = pairs.reduce((sum, p) => sum + (p.x - mx) ** 2, 0);
  const vy = pairs.reduce((sum, p) => sum + (p.y - my) ** 2, 0);
  return vx === 0 || vy === 0
    ? { status: "zero_variance", sample_size: pairs.length, correlation: null }
    : { status: "computed", sample_size: pairs.length, correlation: covariance / Math.sqrt(vx * vy) };
}

// Primal simplex for max(c.x), A.x <= b, x >= 0.
// The caller must transform other constraint senses and provide finite non-negative RHS values.
export function solveLinearProgram({ objective = [], constraints = [], tolerance = 1e-9, maxIterations = 10000 } = {}) {
  const n = objective.length, m = constraints.length;
  if (!n || constraints.some(row => !Array.isArray(row.coefficients) || row.coefficients.length !== n || !Number.isFinite(row.rhs) || row.rhs < 0 || row.coefficients.some(value => !Number.isFinite(value)))) {
    return { status: "invalid_model", reason: "Expected a non-empty objective and finite <= constraints with non-negative right-hand sides." };
  }
  if (objective.some(value => !Number.isFinite(value))) return { status: "invalid_model", reason: "Objective coefficients must be finite." };
  const width = n + m + 1;
  const tableau = Array.from({ length: m + 1 }, () => Array(width).fill(0));
  const basis = [];
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) tableau[i][j] = constraints[i].coefficients[j];
    tableau[i][n + i] = 1;
    tableau[i][width - 1] = constraints[i].rhs;
    basis[i] = n + i;
  }
  for (let j = 0; j < n; j++) tableau[m][j] = -objective[j];
  let iterations = 0;
  while (iterations < maxIterations) {
    let entering = -1;
    for (let j = 0; j < width - 1; j++) if (tableau[m][j] < -tolerance) { entering = j; break; }
    if (entering < 0) {
      const solution = Array(n).fill(0);
      for (let i = 0; i < m; i++) if (basis[i] < n) solution[basis[i]] = tableau[i][width - 1];
      return { status: "optimal", objective_value: tableau[m][width - 1], variables: solution, iterations };
    }
    let leaving = -1, bestRatio = Infinity;
    for (let i = 0; i < m; i++) {
      const coefficient = tableau[i][entering];
      if (coefficient > tolerance) {
        const ratio = tableau[i][width - 1] / coefficient;
        if (ratio < bestRatio - tolerance || (Math.abs(ratio - bestRatio) <= tolerance && (leaving < 0 || basis[i] < basis[leaving]))) {
          bestRatio = ratio; leaving = i;
        }
      }
    }
    if (leaving < 0) return { status: "unbounded", iterations };
    const pivot = tableau[leaving][entering];
    for (let j = 0; j < width; j++) tableau[leaving][j] /= pivot;
    for (let i = 0; i <= m; i++) {
      if (i === leaving) continue;
      const factor = tableau[i][entering];
      if (Math.abs(factor) <= tolerance) continue;
      for (let j = 0; j < width; j++) tableau[i][j] -= factor * tableau[leaving][j];
    }
    basis[leaving] = entering;
    iterations++;
  }
  return { status: "iteration_limit", iterations };
}

export function optimizeResourceAllocation(options = [], constraints = {}) {
  const items = options.filter(item => item && item.id);
  if (!items.length) return { status: "no_candidates", objective_value: 0, allocations: [] };
  const rows = [];
  // Relax binary action decisions to 0 <= x_i <= 1. This is an upper bound,
  // not a claim that fractional business actions can be executed.
  items.forEach((item, index) => {
    const upper = Array(items.length).fill(0); upper[index] = 1;
    rows.push({ coefficients: upper, rhs: 1 });
  });
  const actionLimit = Math.max(0, finite(constraints.max_actions, items.length));
  rows.push({ coefficients: Array(items.length).fill(1), rhs: actionLimit });
  if (constraints.resource_budget !== undefined && Number.isFinite(Number(constraints.resource_budget))) {
    rows.push({ coefficients: items.map(item => Math.max(0, finite(item.resource_cost, 0))), rhs: Math.max(0, Number(constraints.resource_budget)) });
  }
  const result = solveLinearProgram({ objective: items.map(item => finite(item.expected_utility, finite(item.priority_score, 0))), constraints: rows });
  return {
    ...result,
    status: result.status,
    interpretation: "continuous_relaxation_upper_bound_not_executable_action_plan",
    allocations: result.variables?.map((fraction, index) => ({ id: items[index].id, fraction })) || []
  };
}

// Numerical calculus: central finite-difference derivative and bounded golden-section
// optimization. These estimate derivatives/optima; they are not symbolic calculus.
export function numericalDerivative(fn, x, step = 1e-5) {
  if (typeof fn !== "function" || !Number.isFinite(x) || !Number.isFinite(step) || step <= 0) throw new Error("A function, finite x and positive finite step are required.");
  const value = (fn(x + step) - fn(x - step)) / (2 * step);
  if (!Number.isFinite(value)) return { status: "non_finite", derivative: null, at: x, step };
  return { status: "estimated", derivative: value, at: x, step, method: "central_finite_difference" };
}

export function maximizeBounded(fn, lower, upper, tolerance = 1e-6, maxIterations = 200) {
  if (typeof fn !== "function" || !Number.isFinite(lower) || !Number.isFinite(upper) || lower >= upper || tolerance <= 0) {
    return { status: "invalid_bounds" };
  }
  const ratio = (Math.sqrt(5) - 1) / 2;
  let a = lower, b = upper;
  let x1 = b - ratio * (b - a), x2 = a + ratio * (b - a);
  let f1 = fn(x1), f2 = fn(x2), iterations = 0;
  if (!Number.isFinite(f1) || !Number.isFinite(f2)) return { status: "non_finite_objective" };
  while (b - a > tolerance && iterations < maxIterations) {
    if (f1 < f2) { a = x1; x1 = x2; f1 = f2; x2 = a + ratio * (b - a); f2 = fn(x2); }
    else { b = x2; x2 = x1; f2 = f1; x1 = b - ratio * (b - a); f1 = fn(x1); }
    if (!Number.isFinite(f1) || !Number.isFinite(f2)) return { status: "non_finite_objective" };
    iterations++;
  }
  const x = (a + b) / 2;
  return { status: "estimated_optimum", x, value: fn(x), interval: [a, b], iterations, method: "golden_section_unimodal_assumption" };
}

export function forecastLinearTrend(observations = [], periods = 1) {
  const points = observations.map((item, index) => ({ x: finite(item?.x, index), y: finite(item?.value) }));
  const fit = linearRegression(points);
  if (fit.status !== "fit") return { status: "insufficient_data", fit, forecasts: [] };
  const count = Math.max(0, Math.min(24, Math.floor(finite(periods, 1))));
  const lastX = Math.max(...points.map(point => point.x));
  return {
    status: "baseline_trend_only",
    fit,
    forecasts: Array.from({ length: count }, (_, index) => ({ x: lastX + index + 1, value: fit.intercept + fit.slope * (lastX + index + 1) })),
    warning: "Linear extrapolation is a baseline, not a causal forecast; seasonality, structural breaks and uncertainty intervals are not modelled."
  };
}
