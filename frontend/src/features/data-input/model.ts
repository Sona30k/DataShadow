import type { PersonalData } from "../../types/personal-data";
export const emptyData: PersonalData = {
  fullName: "",
  email: "",
  phone: "",
  age: "",
  monthlyIncome: "",
  monthlyExpenses: "",
  occupation: "",
  city: "",
  accountReference: "",
};
export const sampleData: PersonalData = {
  fullName: "Alex Example",
  email: "alex@example.com",
  phone: "+1 202-555-0147",
  age: "29",
  monthlyIncome: "5000",
  monthlyExpenses: "2800",
  occupation: "Product designer",
  city: "Example City",
  accountReference: "DEMO-000123",
};
export const fields: {
  key: keyof PersonalData;
  label: string;
  type: "text" | "email" | "tel" | "number";
  placeholder: string;
  group: string;
}[] = [
  {
    key: "fullName",
    label: "Full name",
    type: "text",
    placeholder: "e.g. Alex Example",
    group: "Personal details",
  },
  {
    key: "email",
    label: "Email address",
    type: "email",
    placeholder: "alex@example.com",
    group: "Personal details",
  },
  {
    key: "phone",
    label: "Phone number",
    type: "tel",
    placeholder: "+1 202-555-0147",
    group: "Personal details",
  },
  {
    key: "age",
    label: "Age",
    type: "number",
    placeholder: "29",
    group: "Personal details",
  },
  {
    key: "occupation",
    label: "Occupation",
    type: "text",
    placeholder: "Product designer",
    group: "Personal details",
  },
  {
    key: "city",
    label: "City",
    type: "text",
    placeholder: "Example City",
    group: "Personal details",
  },
  {
    key: "monthlyIncome",
    label: "Monthly income",
    type: "number",
    placeholder: "5000",
    group: "Financial details",
  },
  {
    key: "monthlyExpenses",
    label: "Monthly expenses",
    type: "number",
    placeholder: "2800",
    group: "Financial details",
  },
  {
    key: "accountReference",
    label: "Account reference number",
    type: "text",
    placeholder: "DEMO-000123",
    group: "Financial details",
  },
];
