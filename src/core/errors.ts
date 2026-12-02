/**
 * Two failures a caller must never confuse: the record does not exist, or the
 * source could not be reached. Reporting an outage as "not found" would let a
 * model conclude that a real passage is fabricated.
 */
export class NotFoundError extends Error {
  override readonly name = "NotFoundError";
  constructor(readonly id: string) {
    super(`No record with id "${id}" exists at the source.`);
  }
}

export class UpstreamError extends Error {
  override readonly name = "UpstreamError";
  constructor(
    readonly source: string,
    detail: string,
  ) {
    super(
      `The source "${source}" could not be reached (${detail}). This says nothing about whether the record exists; try again later.`,
    );
  }
}

export class InvalidIdError extends Error {
  override readonly name = "InvalidIdError";
  constructor(id: string, expected: string) {
    super(`"${id}" is not a valid record id. Expected ${expected}.`);
  }
}
