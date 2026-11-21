/**
 * The password rule, mirrored from the API.
 *
 * It lives here because the screens were only checking length, while the API
 * demanded a capital, a digit and a symbol -- so a password the form happily
 * accepted came back rejected, and the only thing the user saw was
 * "Validation failed". Checking the real rule before the request means the
 * person is told what is wrong while they are still looking at the field.
 *
 * Must stay in step with PASSWORD_PATTERN in the API's account.dto.ts.
 */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 64;

export const PASSWORD_HINT =
  "At least 8 characters, with a capital letter, a small letter, a number and a symbol.";

/**
 * Returns the reason a password is unacceptable, or null when it is fine.
 *
 * One specific reason at a time rather than the whole rulebook: being told
 * the single thing to change is faster than being handed a list and left to
 * work out which part you failed.
 */
export const passwordProblem = (password: string): string | null => {
  if (password.length < PASSWORD_MIN)
    return `Password needs at least ${PASSWORD_MIN} characters.`;
  if (password.length > PASSWORD_MAX)
    return `Password can be at most ${PASSWORD_MAX} characters.`;
  if (/\s/.test(password)) return "Password cannot contain spaces.";
  if (!/[a-z]/.test(password))
    return "Password needs at least one small letter.";
  if (!/[A-Z]/.test(password))
    return "Password needs at least one capital letter.";
  if (!/\d/.test(password)) return "Password needs at least one number.";
  if (!/[^A-Za-z0-9]/.test(password))
    return "Password needs at least one symbol, like ! @ # - or _";
  return null;
};
