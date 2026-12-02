import type { License, Segment, SourceManifest, SourceRecord } from "./model.ts";

/** What an adapter found out about one edition's licence. */
export interface RightsEvidence {
  /** Licence stated by the source for this exact edition, if any. */
  license?: License | undefined;
  /** Why no licence applies, when the adapter knows better than "none was stated". */
  withheldBecause?: string | undefined;
}

export interface RightsDecision {
  textAllowed: boolean;
  reason: string;
}

/**
 * The single place that decides whether passage text leaves this server.
 * Adapters report evidence; they do not decide. Text is released only when the
 * source permits full text AND the edition's stated licence is on the source's
 * allowlist. Anything unknown is withheld.
 */
export function decideRights(manifest: SourceManifest, evidence: RightsEvidence): RightsDecision {
  if (manifest.passageAccess !== "full-text") {
    return {
      textAllowed: false,
      reason: `${manifest.name} is served as metadata and links only. ${manifest.termsNote}`,
    };
  }
  const license = evidence.license;
  if (!license) {
    return {
      textAllowed: false,
      reason:
        evidence.withheldBecause ??
        `${manifest.name} states no licence for this edition, so its text is not reproduced. Read it at the source URL.`,
    };
  }
  if (!manifest.textLicenseAllowlist.includes(license.id)) {
    return {
      textAllowed: false,
      reason: `This edition is licensed ${license.id}, which this server does not reproduce. Read it at the source URL.`,
    };
  }
  return { textAllowed: true, reason: `Text reproduced under ${license.id}.` };
}

/** Removes every piece of passage text from a record that may not carry it. */
export function enforceRights(record: SourceRecord, decision: RightsDecision): SourceRecord {
  if (decision.textAllowed) {
    return {
      ...record,
      metadata: { ...record.metadata, textStatus: "included", textStatusReason: decision.reason },
    };
  }
  const { segments: _segments, nextId: _nextId, ...metadata } = record.metadata;
  // A record that never carried text (a work, an unsegmented edition) keeps its own explanation.
  const hadText = record.text !== "" || record.metadata.segments !== undefined;
  const reason = hadText ? decision.reason : record.metadata.textStatusReason || decision.reason;
  return {
    ...record,
    text: "",
    metadata: { ...metadata, textStatus: "withheld", textStatusReason: reason },
  };
}

/** Renders segments so every line carries the reference a reader can check. */
export function renderSegments(segments: readonly Segment[]): string {
  return segments.map((s) => `[${s.ref}] ${s.text}`).join("\n");
}
