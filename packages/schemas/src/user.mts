import * as z from 'zod';
import * as errors from './errors.mjs';

const handleLength = { min: 1, max: 50 };
const displayNameLength = { min: 1, max: 50 };
const passwordLength = { min: 8, max: 100 };

const handle = z
  .string(errors.requiredErrorMsg())
  .min(
    handleLength.min,
    errors.lengthErrorMsg(handleLength.min, handleLength.max),
  )
  .max(
    handleLength.max,
    errors.lengthErrorMsg(handleLength.min, handleLength.max),
  )
  .regex(/^[a-zA-Z0-9_]*$/, errors.alphanumericErrorMsg());

const displayName = z
  .string(errors.requiredErrorMsg())
  .min(
    displayNameLength.min,
    errors.lengthErrorMsg(displayNameLength.min, displayNameLength.max),
  )
  .max(
    displayNameLength.max,
    errors.lengthErrorMsg(displayNameLength.min, displayNameLength.max),
  );

const password = z
  .string(errors.requiredErrorMsg())
  .min(
    passwordLength.min,
    errors.lengthErrorMsg(passwordLength.min, passwordLength.max),
  )
  .max(
    passwordLength.max,
    errors.lengthErrorMsg(passwordLength.min, passwordLength.max),
  )
  // Split checks into separate regexes so only relevant errors are shown.
  // This way, it will be more obvious to the user what they need to do.
  .regex(/(?=.*[A-Z]+)/, 'Should use at least one uppercase character')
  .regex(/(?=.*[a-z]+)/, 'Should use at least one lowercase character')
  .regex(/(?=.*[0-9])/, 'Should use at least one number')
  .regex(/(?=.*[@$!%*?&])/, 'Should use at least one special character');

/**
 * We don't want to give the same errors to the user twice,
 * on the password and passwordConfirm field, so limit the
 * errors on passwordConfirm to required, and non-matching.
 */
const passwordConfirm = z.string(errors.requiredErrorMsg());

export const doPasswordsMatch = (data: {
  password?: string;
  passwordConfirm?: string;
}) => data?.password === data?.passwordConfirm;

const signup = z
  .object(
    {
      handle,
      displayName,
      password,
      passwordConfirm,
    },
    errors.notObjectMsg(),
  )
  .refine(doPasswordsMatch, errors.nonMatchingPasswordsErrorObj());

type SignupData = z.infer<typeof signup>;

const updateAll = signup;

type UpdateAllData = z.infer<typeof updateAll>;

const updatePartial = z
  .object({
    handle: handle.optional(),
    displayName: displayName.optional(),
    password: password.optional(),
    passwordConfirm: passwordConfirm.optional(),
  })
  /**
   * Since all fields are optional, can use a default
   * of empty object instead of throwing an error.
   */
  .default({})
  // So if both passwords are undefined, no error as not trying to update.
  .refine(doPasswordsMatch, errors.nonMatchingPasswordsErrorObj());

type UpdatePartialData = z.infer<typeof updatePartial>;

export const fields = {
  handle,
  displayName,
  password,
  passwordConfirm,
};

export const chains = {
  signup,
  updateAll,
  updatePartial,
};

export const refinements = {
  doPasswordsMatch,
};

export type { SignupData, UpdateAllData, UpdatePartialData };
