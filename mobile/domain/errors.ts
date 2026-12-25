/** A problem the shopkeeper can understand and act on. Its message is shown as is. */
export class AppError extends Error {
  constructor(
    message: string,
    readonly status = 400
  ) {
    super(message);
    this.name = 'AppError';
  }
}

/** Text to show for any caught error: our own wording if we have it, else the fallback. */
export function getErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof AppError) return error.message;
  console.error(fallback, error);
  return fallback;
}
