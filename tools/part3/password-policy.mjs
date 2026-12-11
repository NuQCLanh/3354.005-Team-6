export function passwordChecks(password) {
  return {
    length: password.length >= 12 && password.length <= 128,
    lowercase: /[a-z]/.test(password),
    uppercase: /[A-Z]/.test(password),
    number: /[0-9]/.test(password),
    symbol: /[^a-zA-Z0-9\s]/.test(password),
  };
}
export function strongPassword(password) {
  return typeof password === 'string' && Object.values(passwordChecks(password)).every(Boolean);
}
