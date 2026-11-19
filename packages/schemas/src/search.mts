/**
 * These schemas are for making searches at GET endpoints,
 * with url search parameters.
 *
 * Will definitely be used on server side once the search
 * parameters have been parsed into an object, but may or may
 * not be used on client side. Depends on how the search is
 * run, e.g. whether submitting a form (in which case all
 * fields will be of type string names of params with the
 * same name will be in fields like "orderBy[0]", "orderBy[1]")
 * or with JSON (where other values are possible, as well as
 * arrays and nesting).
 */

import * as z from 'zod';
import { preprocesses as arrayPreprocesses } from './array.mjs';
import { notObjectMsg, sortOrderErrorMsg } from './errors.mjs';
import { fields as numberFields } from './number.mjs';

const cursor = z.coerce.string();

type Cursor = z.infer<typeof cursor>;

const q = z.coerce.string();

type Q = z.infer<typeof q>;

const skip = numberFields.positiveInt.default(0);

type Skip = z.infer<typeof take>;

const sortOrder = z.coerce
  .string()
  .refine((v) => v === 'asc' || v === 'desc', {
    error: sortOrderErrorMsg(),
    path: ['sortOrder'],
  })
  .transform((v) => v as 'asc' | 'desc');

type SortOrder = z.infer<typeof sortOrder>;

const take = numberFields.positiveInt.default(10);

type Take = z.infer<typeof take>;

const searchParams = z.object(
  {
    take,
    q: q.optional(),
  },
  notObjectMsg(),
);

type SearchParams = z.infer<typeof searchParams>;

const searchParamsCursor = searchParams.extend({
  cursor: cursor.optional(),
});

type SearchParamsCursor = z.infer<typeof searchParamsCursor>;

const searchParamsOffset = searchParams.extend({
  skip,
});

type SearchParamsOffset = z.infer<typeof searchParamsOffset>;

type SearchUserSortColumn =
  | 'id'
  | 'handle'
  | 'displayName'
  | 'createdAt'
  | 'updatedAt';

/**
 * Just so we can use to check if user-provided column
 * name is correct and easily create a list for the error.
 */
const searchUserSortColumns: SearchUserSortColumn[] = [
  'id',
  'handle',
  'displayName',
  'createdAt',
  'updatedAt',
];

const searchUserSortColumn = z.coerce
  .string()
  .refine((v) => searchUserSortColumns.includes(v as SearchUserSortColumn), {
    error: `Can only order by: ${searchUserSortColumns.join(', ')}`,
    path: ['orderBy'],
  })
  .transform((v) => v as SearchUserSortColumn);

/**
 * Same as regular searchParams, but different
 * default orderBy and sortOrder parameters.
 */
const searchUserParams = searchParamsCursor.extend({
  orderBy: arrayPreprocesses
    .ensureArray(searchUserSortColumn)
    .default(['handle']),
  sortOrder: arrayPreprocesses.ensureArray(sortOrder).default(['asc']),
});

type SearchUserParams = z.infer<typeof searchUserParams>;

export const fields = {
  cursor,
  q,
  searchUserSortColumn,
  skip,
  sortOrder,
  take,
};

export const chains = {
  searchParams,
  searchParamsCursor,
  searchParamsOffset,
  searchUserParams,
};

export type {
  Cursor,
  Q,
  SearchParams,
  SearchParamsCursor,
  SearchParamsOffset,
  SearchUserParams,
  SearchUserSortColumn,
  Skip,
  SortOrder,
  Take,
};
