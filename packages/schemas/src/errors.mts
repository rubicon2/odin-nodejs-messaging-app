export const alphanumericErrorMsg = () =>
  'Should only contain alphanumeric characters and underscores';

export const intErrorMsg = () => 'Should be a whole number';

export const lengthErrorMsg = (min: number, max: number) =>
  `Should be between ${min.toLocaleString()} and ${max.toLocaleString()} characters long`;

export const nonMatchingPasswordsErrorObj = (path = ['passwordConfirm']) => ({
  error: 'Passwords do not match',
  path,
});

export const notObjectMsg = () => 'Should be an object';

export const notUuidMsg = () => 'Should be a uuid';

export const numberErrorMsg = () => 'Should be a number';

export const positiveNumberMsg = () => 'Should be a positive number';

export const requiredErrorMsg = () => 'Required field';

export const sortOrderErrorMsg = () => 'Should be asc or desc';
