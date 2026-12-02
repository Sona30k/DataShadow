import { describe, expect, test } from "vitest";
import { classifyField, classifyDataset } from "../classifier";
import { fieldRules } from "../rules";
import { maskSensitiveValue } from "../masking";
import { passesLuhn } from "../patterns";
import { generateClassificationSummary } from "../summary";
import { sampleData } from "../../data-input/model";
describe("field policy and aliases", () => {
  for (const rule of fieldRules) {
    test(`${rule.id} and all its aliases preserve the policy`, () => {
      for (const alias of rule.aliases) {
        expect(classifyField(alias, "synthetic").category).toBe(rule.category);
        expect(
          classifyField(alias.toUpperCase(), "synthetic").matchedRuleIds,
        ).toContain(rule.id);
      }
    });
  }
  test.each([
    "monthlyIncome",
    "MONTHLY_INCOME",
    "Monthly Income",
    "monthly-income",
  ])("normalizes %s", (name) =>
    expect(classifyField(name, "5000").category).toBe("SENSITIVE"),
  );
  test.each([
    "websiteTheme",
    "displayPreference",
    "uiLanguage",
    "layoutPreference",
  ])("%s is L0", (name) =>
    expect(classifyField(name, "dark").level).toBe("L0"),
  );
});
test("email detection and combined evidence", () => {
  expect(classifyField("unrecognized", "synthetic@example.com")).toMatchObject({
    category: "PERSONAL",
    detectionMethod: "Value pattern",
    maskedValue: "s***@example.com",
  });
  expect(classifyField("email", "synthetic@example.com").detectionMethod).toBe(
    "Combined detection",
  );
});
test("phone detection requires context or explicit formatting", () => {
  expect(classifyField("phone", "2025550147").matchedRuleIds).toContain(
    "pattern.phone",
  );
  expect(classifyField("contact", "+1 202-555-0147").category).toBe("CRITICAL");
  expect(classifyField("contact", "+12025550147").category).toBe("CRITICAL");
  expect(classifyField("unrecognized", "2025550147").category).toBe("UNKNOWN");
  expect(classifyField("unrecognized", "1234567").category).toBe("UNKNOWN");
});
test("PAN pattern is potential, case-insensitive and constrained", () => {
  expect(classifyField("custom", "abcpa1234a").matchedRuleIds).toContain(
    "pattern.pan",
  );
  expect(classifyField("custom", "ABCZA1234A").category).toBe("UNKNOWN");
  expect(classifyField("custom", "ABCPA1234A").reason).toContain("Potential");
});
test("Aadhaar uses grouping or field context, not any twelve-digit number", () => {
  expect(classifyField("custom", "2345 6789 0123").matchedRuleIds).toContain(
    "pattern.aadhaar",
  );
  expect(classifyField("aadhaar", "234567890123").matchedRuleIds).toContain(
    "pattern.aadhaar",
  );
  expect(classifyField("custom", "234567890123").category).toBe("UNKNOWN");
  expect(
    classifyField("custom", "1234 5678 9012").matchedRuleIds,
  ).not.toContain("pattern.aadhaar");
});
test("payment cards require length, allowed separators and Luhn", () => {
  expect(passesLuhn("4111111111111111")).toBe(true);
  expect(passesLuhn("4111111111111112")).toBe(false);
  expect(passesLuhn("0000000000000000")).toBe(false);
  expect(passesLuhn("12345")).toBe(false);
  expect(
    classifyField("custom", "4111 1111 1111 1111").matchedRuleIds,
  ).toContain("pattern.card");
  expect(classifyField("custom", "4111111111111112").category).toBe("UNKNOWN");
  expect(classifyField("cardNumber", "invalid").category).toBe("CRITICAL");
});
test.each(["salary", "monthlyExpenses", "age", "debt", "balance"])(
  "numeric %s is not an identifier",
  (name) => {
    for (const value of [
      "5000",
      "2025550147",
      "2345 6789 0123",
      "4111111111111111",
    ]) {
      const result = classifyField(name, value);
      expect(
        result.matchedRuleIds.some((id) => id.startsWith("pattern.")),
      ).toBe(false);
    }
  },
);
test("unknown and unsupported values fail conservatively", () => {
  expect(classifyField("mystery", "private")).toMatchObject({
    category: "UNKNOWN",
    level: "UNKNOWN",
    maskedValue: "Hidden unclassified value",
  });
  expect(classifyField("theme", { nested: "secret" }).category).toBe("UNKNOWN");
  expect(classifyField("password", { nested: "secret" }).category).toBe(
    "CRITICAL",
  );
});
test("empty values are separate, while zero and false are populated", () => {
  for (const value of ["", " ", null, undefined])
    expect(classifyField("phone", value)).toMatchObject({
      isEmpty: true,
      category: "UNKNOWN",
      maskedValue: "Not entered",
    });
  expect(
    classifyDataset({ name: " ", phone: null, age: 0, theme: false }),
  ).toHaveLength(2);
});
test("stronger evidence wins without revealing secrets", () => {
  expect(classifyField("theme", "synthetic@example.com").category).toBe(
    "PERSONAL",
  );
  expect(classifyField("theme", "+12025550147").category).toBe("CRITICAL");
  expect(classifyField("email", "4111111111111111").category).toBe("CRITICAL");
  expect(classifyField("password", "synthetic@example.com")).toMatchObject({
    category: "CRITICAL",
    maskedValue: "********",
  });
  expect(classifyField("salary", "synthetic@example.com")).toMatchObject({
    category: "SENSITIVE",
    maskedValue: "Hidden financial value",
  });
});
test("masking is separate and conservative for short inputs and secrets", () => {
  for (const name of ["password", "otp", "pin", "apiKey", "authToken"]) {
    for (const value of [
      "1",
      "12",
      "1234",
      "synthetic@example.com",
      "long-secret-1234",
    ])
      expect(classifyField(name, value).maskedValue).toBe("********");
  }
  for (const name of [
    "phone",
    "accountReference",
    "email",
    "fullName",
    "custom",
  ]) {
    for (const value of ["a", "12"])
      expect(classifyField(name, value).maskedValue).toBe(
        name === "custom" ? "Hidden unclassified value" : "********",
      );
  }
  expect(classifyField("email", "s@example.com").maskedValue).toBe(
    "***@example.com",
  );
  expect(classifyField("accountReference", "DEMO-1234567").maskedValue).toBe(
    "******4567",
  );
  expect(maskSensitiveValue("dark", { category: "NON_SENSITIVE" })).toBe(
    "dark",
  );
  expect(classifyField("salary", "5000").maskedValue).toBe(
    "Hidden financial value",
  );
});
test("summary counts only populated fields and no raw values are copied", () => {
  const results = classifyDataset(sampleData);
  expect(
    generateClassificationSummary([...results, classifyField("empty", "")]),
  ).toEqual({
    total: 9,
    counts: {
      NON_SENSITIVE: 0,
      PERSONAL: 4,
      SENSITIVE: 3,
      CRITICAL: 2,
      UNKNOWN: 0,
    },
  });
  expect(JSON.stringify(results)).not.toContain(sampleData.fullName);
  expect(JSON.stringify(results)).not.toContain(sampleData.phone);
  expect(JSON.stringify(results)).not.toContain(sampleData.email);
});
