/** Typed API error with HTTP status from Frappe responses. */
export class ApiError extends Error {
  readonly status: number;
  readonly excType?: string;

  constructor(message: string, status: number, excType?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.excType = excType;
  }
}

export function isPermissionError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.status === 403) return true;
  if (error.excType === 'PermissionError') return true;
  return /permission|access denied|not allowed/i.test(error.message);
}

export function isNotFoundError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  if (error.status === 404) return true;
  if (error.excType === 'DoesNotExistError') return true;
  return /not found|does not exist/i.test(error.message);
}
