import * as z from 'zod';
import { preprocesses as arrayPreprocesses } from './array.mjs';
import * as errors from './errors.mjs';

const titleLength = { min: 1, max: 50 };

const invitedUserIds = arrayPreprocesses
  .ensureArray(z.string(errors.requiredErrorMsg()))
  .refine((value) => value.length !== 0, {
    error: 'Requires at least one user',
    path: ['invitedUserIds'],
  });

const title = z
  .string(errors.requiredErrorMsg())
  .min(titleLength.min, errors.lengthErrorMsg(titleLength.min, titleLength.max))
  .max(
    titleLength.max,
    errors.lengthErrorMsg(titleLength.min, titleLength.max),
  );

const post = z.object(
  {
    invitedUserIds,
    title,
  },
  errors.notObjectMsg(),
);

type PostData = z.infer<typeof post>;

const updateAll = z.object(
  {
    title,
  },
  errors.notObjectMsg(),
);

type UpdateAllData = z.infer<typeof updateAll>;

const updatePartial = z
  .object({
    title: title.optional(),
  })
  /**
   * Since all fields are optional, we can use an
   * empty object by default, unlike other chains
   * which will throw an error if the input is
   * not an object.
   */
  .default({});

type UpdatePartialData = z.infer<typeof updatePartial>;

export const fields = {
  invitedUserIds,
  title,
};

export const chains = {
  post,
  updateAll,
  updatePartial,
};

export type { PostData, UpdateAllData, UpdatePartialData };
