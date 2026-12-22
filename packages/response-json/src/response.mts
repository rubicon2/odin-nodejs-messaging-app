import type { ValidationErrors } from '@repo/validation/zod';

export interface PagedResponseMeta {
  total: number;
  pageSize: number;
}

export interface PagedResponseOffsetMeta extends PagedResponseMeta {
  totalPages: number;
  currentPage: number;
  currentOffset: number;
  atFirstPage: boolean;
  atLastPage: boolean;
}

export function pagedResponseOffsetMeta(
  total: number,
  take: number,
  skip: number,
): PagedResponseOffsetMeta {
  const pageSize = take;
  const currentOffset = Math.min(skip, total);
  const totalPages = Math.max(Math.ceil(total / pageSize), 1);
  const currentPage = Math.min(
    Math.floor(currentOffset / pageSize + 1),
    totalPages,
  );
  return {
    total,
    pageSize,
    totalPages,
    currentPage,
    currentOffset,
    atFirstPage: total === 0 || currentOffset === 0,
    atLastPage: currentPage === totalPages,
  };
}

export interface PagedResponseCursorMeta extends PagedResponseMeta {
  cursor: string | null;
  previous: string | null;
  next: string | null;
}

export function pagedResponseCursorMeta(
  total: number,
  take: number,
  // For maximum flexibility, accept null or undefined.
  cursor?: string | null,
  previous?: string | null,
  next?: string | null,
): PagedResponseCursorMeta {
  return {
    total,
    pageSize: take,
    /**
     * Make sure we use null on the returned object.
     * If we use undefined, the property will be
     * missing from the returned object.
     */
    cursor: cursor ?? null,
    previous: previous ?? null,
    next: next ?? null,
  };
}

export interface SuccessResponseBody {
  status: 'success';
  message?: string | undefined;
}

export function success(message?: string): SuccessResponseBody {
  return {
    status: 'success',
    message,
  };
}

export interface SuccessResponseBodySingle<ResourceType>
  extends SuccessResponseBody {
  data: {
    item: ResourceType;
  };
}

export function successSingle<ResourceType>(
  item: ResourceType,
  message?: string,
): SuccessResponseBodySingle<ResourceType> {
  return {
    status: 'success',
    message,
    data: {
      item,
    },
  };
}

export interface SuccessResponseBodyPagedCursor<ResourceType>
  extends SuccessResponseBody {
  data: {
    meta: PagedResponseCursorMeta;
    results: ResourceType[];
  };
}

export function successPagedCursor<ResourceType>(
  meta: PagedResponseCursorMeta,
  results: ResourceType[],
  message?: string,
): SuccessResponseBodyPagedCursor<ResourceType> {
  return {
    status: 'success',
    message,
    data: {
      meta,
      results,
    },
  };
}

export interface SuccessResponseBodyPagedOffset<ResourceType>
  extends SuccessResponseBody {
  data: {
    meta: PagedResponseOffsetMeta;
    results: ResourceType[];
  };
}

export function successPagedOffset<ResourceType>(
  meta: PagedResponseOffsetMeta,
  results: ResourceType[],
  message?: string,
): SuccessResponseBodyPagedOffset<ResourceType> {
  return {
    status: 'success',
    message,
    data: {
      meta,
      results,
    },
  };
}

export interface FailResponseBody {
  status: 'fail';
  message: string;
}

/**
 * A general purpose fail body which
 * can be used for things like 404's.
 */
export function fail(message: string): FailResponseBody {
  return {
    status: 'fail',
    message,
  };
}

/**
 * A fail validation response body should be
 * sent when the user provides invalid input.
 */
export interface FailValidationResponseBody<SchemaType> {
  status: 'fail-validation';
  data: ValidationErrors<SchemaType>;
  message?: string | undefined;
}

export function failValidation<SchemaType>(
  data: ValidationErrors<SchemaType>,
  message?: string,
): FailValidationResponseBody<SchemaType> {
  return {
    status: 'fail-validation',
    message,
    data,
  };
}

/**
 * An error response body should be sent
 * upon encountering an unexpected error.
 */
export interface ErrorResponseBody {
  status: 'error';
  message: string;
}

export function error(message: string): ErrorResponseBody {
  return {
    status: 'error',
    message,
  };
}

/**
 * Compound types so the consumer can import the one
 * for the api route and narrow the type down via the
 * status property and discriminated unions, instead of
 * having to import ErrorResponseBody, FailResponseBody,
 * etc. separately.
 */
export type ResponseBody =
  | ErrorResponseBody
  | FailResponseBody
  | SuccessResponseBody;
export type ResponseBodySingle<ResourceType, SchemaType> =
  | ErrorResponseBody
  | FailResponseBody
  | FailValidationResponseBody<SchemaType>
  | SuccessResponseBodySingle<ResourceType>;
export type ResponseBodyPagedCursor<ResourceType, SchemaType> =
  | ErrorResponseBody
  | FailResponseBody
  | FailValidationResponseBody<SchemaType>
  | SuccessResponseBodyPagedCursor<ResourceType>;
export type ResponseBodyPagedOffset<ResourceType, SchemaType> =
  | ErrorResponseBody
  | FailResponseBody
  | FailValidationResponseBody<SchemaType>
  | SuccessResponseBodyPagedOffset<ResourceType>;
