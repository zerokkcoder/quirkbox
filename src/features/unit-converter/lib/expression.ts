type Token = { type: "number"; value: number } | { type: "op" | "paren"; value: string };

const PRECEDENCE: Record<string, number> = { "+": 1, "-": 1, "*": 2, "/": 2 };

function tokenize(input: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const char = input[i];

    if (/\s/.test(char)) {
      i += 1;
      continue;
    }

    if (char === "+" || char === "-") {
      const atStart = tokens.length === 0;
      const afterOp = tokens.length > 0 && tokens[tokens.length - 1].type === "op";
      const afterOpen = tokens.length > 0 && tokens[tokens.length - 1].value === "(";
      if (atStart || afterOp || afterOpen) {
        // Unary sign: fold into the number that follows.
        let j = i + 1;
        while (j < input.length && /\s/.test(input[j])) j += 1;
        const match = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(input.slice(j));
        if (!match) return null;
        tokens.push({ type: "number", value: (char === "-" ? -1 : 1) * Number(match[0]) });
        i = j + match[0].length;
        continue;
      }
    }

    if (/[0-9.]/.test(char)) {
      const match = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(input.slice(i));
      if (!match) return null;
      tokens.push({ type: "number", value: Number(match[0]) });
      i += match[0].length;
      continue;
    }

    if (char in PRECEDENCE || char === "(" || char === ")") {
      tokens.push({ type: char === "(" || char === ")" ? "paren" : "op", value: char });
      i += 1;
      continue;
    }

    return null;
  }

  return tokens;
}

function apply(op: string, left: number, right: number): number {
  switch (op) {
    case "+":
      return left + right;
    case "-":
      return left - right;
    case "*":
      return left * right;
    case "/":
      return right === 0 ? Number.NaN : left / right;
    default:
      return Number.NaN;
  }
}

/**
 * Shunting-yard evaluator for + - * / with parentheses. Returns null for any
 * malformed input so callers never render a partially parsed result.
 */
export function evaluate(input: string): number | null {
  const tokens = tokenize(input);
  if (!tokens || tokens.length === 0) return null;

  const output: number[] = [];
  const operators: string[] = [];

  for (const token of tokens) {
    if (token.type === "number") {
      output.push(token.value);
      continue;
    }

    if (token.value === "(") {
      operators.push(token.value);
      continue;
    }

    if (token.value === ")") {
      while (operators.length > 0 && operators[operators.length - 1] !== "(") {
        const op = operators.pop()!;
        const right = output.pop();
        const left = output.pop();
        if (left === undefined || right === undefined) return null;
        output.push(apply(op, left, right));
      }
      if (operators.pop() !== "(") return null;
      continue;
    }

    while (
      operators.length > 0 &&
      operators[operators.length - 1] !== "(" &&
      PRECEDENCE[operators[operators.length - 1]] >= PRECEDENCE[token.value]
    ) {
      const op = operators.pop()!;
      const right = output.pop();
      const left = output.pop();
      if (left === undefined || right === undefined) return null;
      output.push(apply(op, left, right));
    }
    operators.push(token.value);
  }

  while (operators.length > 0) {
    const op = operators.pop()!;
    if (op === "(") return null;
    const right = output.pop();
    const left = output.pop();
    if (left === undefined || right === undefined) return null;
    output.push(apply(op, left, right));
  }

  if (output.length !== 1) return null;
  const result = output[0];
  return Number.isFinite(result) ? result : null;
}
