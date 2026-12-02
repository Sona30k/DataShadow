import type { DataErrors, PersonalData } from "../types/personal-data";
export function validateData(data: PersonalData): DataErrors {
  const errors: DataErrors = {};
  for (const [key, value] of Object.entries(data)) {
    if (!value.trim())
      errors[key as keyof PersonalData] = "This field is required.";
    else if (value.length > 120)
      errors[key as keyof PersonalData] = "Use 120 characters or fewer.";
  }
  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))
    errors.email = "Enter a valid email address.";
  if (
    data.phone &&
    (!/^[+\d\s().-]+$/.test(data.phone) ||
      data.phone.replace(/\D/g, "").length < 7 ||
      data.phone.replace(/\D/g, "").length > 15)
  )
    errors.phone = "Enter a phone number with 7–15 digits.";
  if (
    data.age &&
    (!Number.isInteger(Number(data.age)) ||
      Number(data.age) < 0 ||
      Number(data.age) > 120)
  )
    errors.age = "Enter a whole age between 0 and 120.";
  for (const key of ["monthlyIncome", "monthlyExpenses"] as const) {
    if (
      data[key] &&
      (!Number.isFinite(Number(data[key])) || Number(data[key]) < 0)
    )
      errors[key] = "Enter a non-negative amount.";
  }
  return errors;
}
