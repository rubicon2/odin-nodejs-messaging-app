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
  data: Record<string, unknown>;
  message?: string | undefined;
}

export function success(
  data: Record<string, unknown>,
  message?: string,
): SuccessResponseBody {
  return {
    status: 'success',
    message,
    data,
  };
}

export interface SuccessResponseBodySingle<T> extends SuccessResponseBody {
  data: {
    item: T;
  };
}

export function successSingle<T>(
  item: T,
  message?: string,
): SuccessResponseBodySingle<T> {
  return {
    status: 'success',
    message,
    data: {
      item,
    },
  };
}

export interface SuccessResponseBodyPagedCursor<T> extends SuccessResponseBody {
  data: {
    meta: PagedResponseCursorMeta;
    results: T[];
  };
}

export function successPagedCursor<T>(
  meta: PagedResponseCursorMeta,
  results: T[],
  message?: string,
): SuccessResponseBodyPagedCursor<T> {
  return {
    status: 'success',
    message,
    data: {
      meta,
      results,
    },
  };
}

export interface SuccessResponseBodyPagedOffset<T> extends SuccessResponseBody {
  data: {
    meta: PagedResponseOffsetMeta;
    results: T[];
  };
}

export function successPagedOffset<T>(
  meta: PagedResponseOffsetMeta,
  results: T[],
  message?: string,
): SuccessResponseBodyPagedOffset<T> {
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
export interface FailValidationResponseBody<T> {
  status: 'fail-validation';
  data: ValidationErrors<T>;
  message?: string | undefined;
}

export function failValidation<T>(
  data: ValidationErrors<T>,
  message?: string,
): FailValidationResponseBody<T> {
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
