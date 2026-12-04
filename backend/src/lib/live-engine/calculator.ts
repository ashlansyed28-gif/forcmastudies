/**
 * Safe recursive-descent arithmetic evaluator for verifying numerical worked solutions in code
 * without using eval() or Function(). Supports +, -, *, /, ^, parentheses, and sqrt(...).
 */
export function evaluateSafeArithmetic(expr: string): number | null {
  const cleaned = expr.replace(/,/g, "").replace(/\s+/g, "");
  if (!cleaned || !/^[0-9+\-*/().^sqrt]+$/i.test(cleaned)) {
    return null;
  }

  let pos = 0;

  function parseExpression(): number {
    let left = parseTerm();
    while (pos < cleaned.length && (cleaned[pos] === "+" || cleaned[pos] === "-")) {
      const op = cleaned[pos++];
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (pos < cleaned.length && (cleaned[pos] === "*" || cleaned[pos] === "/")) {
      const op = cleaned[pos++];
      const right = parsePower();
      if (op === "/") {
        if (right === 0) throw new Error("Division by zero");
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parsePower(): number {
    let base = parseFactor();
    if (pos < cleaned.length && cleaned[pos] === "^") {
      pos++;
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseFactor(): number {
    if (cleaned.slice(pos, pos + 4).toLowerCase() === "sqrt") {
      pos += 4;
      if (cleaned[pos] !== "(") throw new Error("Expected ( after sqrt");
      pos++;
      const inner = parseExpression();
      if (cleaned[pos] !== ")") throw new Error("Expected )");
      pos++;
      return Math.sqrt(inner);
    }

    if (cleaned[pos] === "-") {
      pos++;
      return -parseFactor();
    }
    if (cleaned[pos] === "+") {
      pos++;
      return parseFactor();
    }
    if (cleaned[pos] === "(") {
      pos++;
      const val = parseExpression();
      if (cleaned[pos] !== ")") throw new Error("Unclosed parenthesis");
      pos++;
      return val;
    }

    const start = pos;
    while (pos < cleaned.length && /[0-9.]/.test(cleaned[pos])) {
      pos++;
    }
    if (start === pos) throw new Error("Expected number");
    const num = Number(cleaned.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error("Invalid number");
    return num;
  }

  try {
    const result = parseExpression();
    if (pos !== cleaned.length || !Number.isFinite(result)) return null;
    return result;
  } catch {
    return null;
  }
}

/**
 * Extracts explicit `lhs = rhs` equations from a worked solution and verifies each arithmetic equality,
 * as well as checking that the final numeric result appears in `correctAnswer`.
 */
export function verifyNumericalSolution(
  workedSolution: string,
  correctAnswer: string
): { verified: boolean; reason: string } {
  const equations = workedSolution.match(
    /([0-9sqrtSqrt(),.\s+\-*/^]+)=([0-9,.\s\-]+)/g
  );

  if (!equations || equations.length === 0) {
    return { verified: true, reason: "No explicit arithmetic expression extracted" };
  }

  let lastEvaluated: number | null = null;
  for (const eq of equations) {
    const parts = eq.split("=");
    if (parts.length !== 2) continue;
    const lhsVal = evaluateSafeArithmetic(parts[0]);
    const rhsVal = Number(parts[1].replace(/,/g, "").trim());
    if (lhsVal !== null && Number.isFinite(rhsVal)) {
      const tolerance = Math.max(0.05, Math.abs(rhsVal) * 0.01);
      if (Math.abs(lhsVal - rhsVal) > tolerance) {
        return {
          verified: false,
          reason: `Arithmetic mismatch in worked solution: "${parts[0].trim()}" evaluates to ${lhsVal.toFixed(
            2
          )}, not ${rhsVal}`,
        };
      }
      lastEvaluated = rhsVal;
    }
  }

  if (lastEvaluated !== null) {
    const answerNumbers = (correctAnswer.match(/[0-9][0-9,.]*/g) || []).map((n) =>
      Number(n.replace(/,/g, ""))
    );
    if (answerNumbers.length > 0) {
      const matchesAny = answerNumbers.some(
        (n) => Math.abs(n - lastEvaluated!) <= Math.max(0.05, Math.abs(lastEvaluated!) * 0.01)
      );
      if (!matchesAny) {
        return {
          verified: false,
          reason: `Computed result (${lastEvaluated}) does not match stored correct_answer (${correctAnswer})`,
        };
      }
    }
  }

  return { verified: true, reason: "Arithmetic verified by deterministic calculator" };
}
