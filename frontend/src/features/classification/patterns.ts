import type { FieldRule, RuleMatch } from "./types";
export function passesLuhn(digits: string): boolean {
  if (!/^\d{13,19}$/.test(digits) || /^(\d)\1+$/.test(digits)) return false;
  let sum = 0;
  let double = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let digit = Number(digits[i]);
    if (double) {
      digit *= 2;
      if (digit > 9) digit -= 9;
    }
    sum += digit;
    double = !double;
  }
  return sum % 10 === 0;
}
interface PatternRule extends RuleMatch {
  matches: (value: string, context?: FieldRule) => boolean;
}
export const patternRules: readonly PatternRule[] = [
  {
    id: "pattern.email",
    category: "PERSONAL",
    mask: "email",
    reason: "Potential email address detected by its format.",
    matches: (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value),
  },
  {
    id: "pattern.pan",
    category: "CRITICAL",
    mask: "identifier",
    reason:
      "Potential Indian PAN format detected; identity and issuance are not verified.",
    matches: (value) => /^[A-Z]{3}[ABCFGHLJPT][A-Z]\d{4}[A-Z]$/i.test(value),
  },
  {
    id: "pattern.card",
    category: "CRITICAL",
    mask: "identifier",
    reason:
      "Potential payment card detected by length and Luhn checksum; issuance is not verified.",
    matches: (value, context) =>
      !context?.numeric &&
      /^[\d -]+$/.test(value) &&
      passesLuhn(value.replace(/[ -]/g, "")),
  },
  {
    id: "pattern.aadhaar",
    category: "CRITICAL",
    mask: "identifier",
    reason:
      "Potential Aadhaar format detected (12 digits, starts 2–9, with grouping or Aadhaar field context). No checksum or identity verification.",
    matches: (value, context) =>
      !context?.numeric &&
      (/^[2-9]\d{3}[ -]\d{4}[ -]\d{4}$/.test(value) ||
        (context?.id === "field.aadhaar" && /^[2-9]\d{11}$/.test(value))),
  },
  {
    id: "pattern.phone",
    category: "CRITICAL",
    mask: "identifier",
    reason:
      "Potential phone number detected using formatting or phone field context; ownership is not verified.",
    matches: (value, context) => {
      if (context?.numeric) return false;
      const digits = value.replace(/\D/g, "");
      if (
        !/^[+\d ().-]+$/.test(value) ||
        digits.length < 7 ||
        digits.length > 15 ||
        /^(\d)\1+$/.test(digits)
      )
        return false;
      return (
        context?.id === "field.phone" ||
        /^\+[1-9]\d{6,14}$/.test(value) ||
        /^\+?[1-9]\d{0,2}[ -]\(?\d{2,4}\)?[ -]\d{3,4}[ -]\d{3,4}$/.test(
          value,
        ) ||
        /^\(?\d{3}\)?[ -]\d{3}[ -]\d{4}$/.test(value)
      );
    },
  },
];
export function detectPatterns(
  value: string,
  context?: FieldRule,
): RuleMatch[] {
  return patternRules.filter((rule) => rule.matches(value, context));
}
