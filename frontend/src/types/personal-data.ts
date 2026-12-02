// Keep numeric inputs as strings so blank and partially edited values remain distinct.
export interface PersonalData {
  fullName: string;
  email: string;
  phone: string;
  age: string;
  monthlyIncome: string;
  monthlyExpenses: string;
  occupation: string;
  city: string;
  accountReference: string;
}
export type DataErrors = Partial<Record<keyof PersonalData, string>>;
