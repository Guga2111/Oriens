export interface ApiFieldError { field: string; message: string }

/**
 * Error body of the API: Problem Details (`application/problem+json` with `code`, `detail`, `traceId` and
 * `errors`, ADR 017). The former format (`message`, `fieldErrors`) is still read, in case the API is rolled back.
 */
interface ErrorBody {
  code?: string; message?: string; detail?: string; traceId?: string;
  fieldErrors?: ApiFieldError[]; errors?: ApiFieldError[];
}

export interface ApiError { code?: string; message?: string; fieldErrors: ApiFieldError[]; traceId?: string }

/** Reads the error body of a failed request; any other value yields an empty error. */
export function apiError(error: unknown): ApiError {
  const body: ErrorBody = (error as { response?: { data?: ErrorBody } } | null)?.response?.data ?? {};
  return {
    code: body.code,
    message: body.detail ?? body.message,
    fieldErrors: body.errors ?? body.fieldErrors ?? [],
    traceId: body.traceId,
  };
}
