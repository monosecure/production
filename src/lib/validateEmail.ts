/**
 * Validates whether the given string is a valid email address format.
 * Returns an error message if invalid, or an empty string if valid.
 */
export const validateEmail = (email: string): string => {
  const trimmed = email.trim();
  if (!trimmed) {
    return 'Email is required.';
  }

  // Standard email validation pattern matching local-part@domain.tld
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  
  if (!emailRegex.test(trimmed)) {
    return 'Please enter a valid email address.';
  }

  return '';
};
