export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface PasswordRule {
  key: 'length' | 'upper' | 'lower' | 'number' | 'special';
  label: string;
  isValid: boolean;
}

export function getPasswordRules(password: string): PasswordRule[] {
  return [
    { key: 'length', label: 'לפחות 8 תווים', isValid: password.length >= 8 },
    { key: 'upper', label: 'אות גדולה (A-Z)', isValid: /[A-Z]/.test(password) },
    { key: 'lower', label: 'אות קטנה (a-z)', isValid: /[a-z]/.test(password) },
    { key: 'number', label: 'ספרה (0-9)', isValid: /[0-9]/.test(password) },
    { key: 'special', label: 'תו מיוחד (!@#...)', isValid: /[^A-Za-z0-9]/.test(password) },
  ];
}

export const PASSWORD_RULE_ERRORS: Record<PasswordRule['key'], string> = {
  length: 'הסיסמה חייבת לכלול לפחות 8 תווים',
  upper: 'הסיסמה חייבת לכלול אות גדולה אחת לפחות',
  lower: 'הסיסמה חייבת לכלול אות קטנה אחת לפחות',
  number: 'הסיסמה חייבת לכלול ספרה אחת לפחות',
  special: 'הסיסמה חייבת לכלול תו מיוחד אחד לפחות',
};

export type PasswordStrength = 'weak' | 'medium' | 'strong';

export function getPasswordStrength(rules: PasswordRule[]): PasswordStrength {
  const satisfied = rules.filter((r) => r.isValid).length;
  if (satisfied >= 5) return 'strong';
  if (satisfied >= 3) return 'medium';
  return 'weak';
}
