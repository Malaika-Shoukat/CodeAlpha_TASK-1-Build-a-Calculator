class Calculator {
  constructor(currentEl, historyEl) {
    this.currentEl = currentEl;
    this.historyEl = historyEl;
    this.MAX_DIGITS = 15;
    this.SYMBOLS = { "*": "×", "/": "÷", "-": "−", "+": "+" };
    this.clear();
  }

  /* ---------- State helpers ---------- */
  clear() {
    this.tokens = [];
    this.current = "0";
    this.justEvaluated = false;
    this.error = null;
    this.expression = "";
    this.render();
  }

  // Start fresh after "=" or an error when the user begins a new number
  resetIfFinished() {
    if (this.error || this.justEvaluated) {
      this.tokens = [];
      this.current = "0";
      this.error = null;
      this.justEvaluated = false;
      this.expression = "";
    }
  }

  /* ---------- Input handlers ---------- */
  inputNumber(digits) {
    this.resetIfFinished();
    if (this.current === "0" && /^0+$/.test(digits)) return; // no "00" on a lone zero
    if (this.current.replace(/[-.]/g, "").length + digits.length > this.MAX_DIGITS) return;
    this.current = this.current === "0" || this.current === "" ? digits : this.current + digits;
    this.render();
  }

  inputDecimal() {
    this.resetIfFinished();
    if (this.current.includes(".")) return; // only one dot per number
    this.current = (this.current === "" ? "0" : this.current) + ".";
    this.render();
  }

  inputOperator(op) {
    if (this.error) return;
    // Starting with an operator is not allowed
    if (!this.tokens.length && this.current === "0" && !this.justEvaluated) return;

    if (this.current === "") {
      this.tokens[this.tokens.length - 1] = op; // consecutive operators: replace
    } else {
      this.tokens.push(this.current, op);
      this.current = "";
    }
    this.justEvaluated = false;
    this.expression = "";
    this.render();
  }

  percent() {
    if (this.error || this.current === "") return;
    this.current = this.format(parseFloat(this.current) / 100);
    this.justEvaluated = false;
    this.render();
  }

  delete() {
    if (this.error || this.justEvaluated) return this.clear();
    if (this.current === "") {
      // Undo the trailing operator and edit the previous number again
      this.tokens.pop();
      this.current = this.tokens.pop() ?? "0";
    } else {
      this.current = this.current.length > 1 ? this.current.slice(0, -1) : "0";
    }
    this.render();
  }

  equals() {
    if (this.error || !this.tokens.length) return;
    const parts = [...this.tokens];
    if (this.current !== "") parts.push(this.current);
    else parts.pop(); // drop dangling operator ("5 +" -> "5")

    const result = this.evaluate(parts);
    this.expression = this.toDisplay(parts) + " =";
    this.tokens = [];
    this.justEvaluated = true;

    if (result === null) {
      this.error = "Cannot divide by zero";
      this.current = "Error";
    } else {
      this.current = this.format(result);
    }
    this.render();
  }

  /* ---------- Math ---------- */
  evaluate(parts) {
    // Pass 1: * and /
    const stack = [parseFloat(parts[0])];
    for (let i = 1; i < parts.length; i += 2) {
      const op = parts[i];
      const next = parseFloat(parts[i + 1]);
      if (op === "*") stack.push(stack.pop() * next);
      else if (op === "/") {
        if (next === 0) return null; // division by zero
        stack.push(stack.pop() / next);
      } else stack.push(op, next);
    }
    // Pass 2: + and -
    let total = stack[0];
    for (let i = 1; i < stack.length; i += 2) {
      total = stack[i] === "+" ? total + stack[i + 1] : total - stack[i + 1];
    }
    return total;
  }

  // Round to 12 significant digits to hide float noise (0.1 + 0.2 -> 0.3)
  format(n) {
    return String(parseFloat(n.toPrecision(12)));
  }

  toDisplay(parts) {
    return parts.map((p) => this.SYMBOLS[p] ?? p).join(" ");
  }

  /* ---------- Rendering ---------- */
  render() {
    this.currentEl.textContent = this.current === "" ? "0" : this.current;
    const live = this.tokens.length ? this.toDisplay(this.tokens) : "";
    this.historyEl.textContent = this.expression || live;

    // Shrink long numbers so they stay inside the card
    const len = this.currentEl.textContent.length;
    this.currentEl.classList.toggle("is-long", len > 9 && len <= 13);
    this.currentEl.classList.toggle("is-xlong", len > 13);
  }
}

/* ---------- Wiring ---------- */
const calc = new Calculator(
  document.getElementById("current"),
  document.getElementById("history")
);

const actions = {
  clear: () => calc.clear(),
  delete: () => calc.delete(),
  percent: () => calc.percent(),
  decimal: () => calc.inputDecimal(),
  equals: () => calc.equals(),
};

// Event delegation: one listener handles every button
document.getElementById("calculator").addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const { number, operator, action } = btn.dataset;
  if (number !== undefined) calc.inputNumber(number);
  else if (operator) calc.inputOperator(operator);
  else if (action) actions[action]();
});

// Keyboard support
const keyMap = { Enter: "equals", "=": "equals", Backspace: "delete", Escape: "clear", ".": "decimal", ",": "decimal", "%": "percent" };

document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  let selector = null;

  if (/^[0-9]$/.test(e.key)) selector = `[data-number="${e.key}"]`;
  else if (["+", "-", "*", "/"].includes(e.key)) selector = `[data-operator="${e.key}"]`;
  else if (keyMap[e.key]) selector = `[data-action="${keyMap[e.key]}"]`;
  if (!selector) return;

  e.preventDefault(); // stops "/" quick-find and Enter re-clicking a focused button
  const btn = document.querySelector(selector);
  btn.click();
  btn.classList.add("is-pressed"); // visual feedback for key presses
  setTimeout(() => btn.classList.remove("is-pressed"), 120);
});