// Hides identity numbers before anything is saved. The last four digits stay so a helper can still tell papers apart.
const hide = (digits) => `${'X'.repeat(Math.max(0, digits.length - 4))}${digits.slice(-4)}`;

const RULES = [
  // Aadhaar-like: 12 digits, often written in groups of four.
  [/(?<![\d/.-])\d{4}[ -]?\d{4}[ -]?\d{4}(?![\d/.-])/g, (m) => `XXXX XXXX ${m.replace(/\D/g, '').slice(-4)}`],
  // Bank account numbers that follow an account label.
  [/((?:a\/c|account|acct|खाता)[^\d\n]{0,20})(\d{9,18})(?!\d)/gi, (m, label, n) => `${label}${hide(n)}`],
  // Indian mobile numbers.
  [/(?<![\d/.-])(?:\+91[ -]?)?[6-9]\d{4}[ -]?\d{5}(?![\d/.-])/g, (m) => hide(m.replace(/\D/g, '').slice(-10))],
];

export function maskIdentifiers(text) {
  let count = 0;
  let out = text;
  for (const [re, fn] of RULES) out = out.replace(re, (...args) => { count += 1; return fn(...args); });
  return { text: out, count };
}
