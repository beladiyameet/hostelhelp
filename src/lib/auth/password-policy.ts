export const NEW_PASSWORD_MIN_LENGTH = 15;
export const LOGIN_PASSWORD_MIN_LENGTH = 6;

const BCRYPT_MAX_PASSWORD_BYTES = 72;

export const NEW_PASSWORD_PLACEHOLDER = `Minimum ${NEW_PASSWORD_MIN_LENGTH} characters`;
export const NEW_PASSWORD_GUIDANCE = `Use a unique passphrase of at least ${NEW_PASSWORD_MIN_LENGTH} characters and no more than ${BCRYPT_MAX_PASSWORD_BYTES} UTF-8 bytes.`;
export const WEAK_PASSWORD_MESSAGE = `Choose a stronger password with at least ${NEW_PASSWORD_MIN_LENGTH} characters.`;

export function meetsLoginPasswordMinimum(password: string): boolean {
  return password.length >= LOGIN_PASSWORD_MIN_LENGTH;
}

export function validateNewPasswordLength(password: string): string | null {
  // bcrypt limits UTF-8 bytes. Reject oversized input without truncating it.
  if (
    password.length > BCRYPT_MAX_PASSWORD_BYTES ||
    new TextEncoder().encode(password).length > BCRYPT_MAX_PASSWORD_BYTES
  ) {
    return `Password must be ${BCRYPT_MAX_PASSWORD_BYTES} UTF-8 bytes or fewer. Some characters use more than one byte.`;
  }

  if ([...password].length < NEW_PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${NEW_PASSWORD_MIN_LENGTH} characters.`;
  }

  return null;
}
