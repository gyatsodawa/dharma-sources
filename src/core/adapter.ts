import type { SearchHit, SearchOptions, SourceManifest, SourceRecord } from "./model.ts";
import type { RightsEvidence } from "./rights.ts";

/** A record as an adapter found it, before the core applies the rights decision. */
export interface AdapterRecord {
  record: SourceRecord;
  rights: RightsEvidence;
}

/** A search hit plus whether its snippet may be shown. */
export interface AdapterHit {
  hit: SearchHit;
  rights: RightsEvidence;
}

/**
 * One archive. Adapters fetch and map; they report licence evidence and never
 * decide what text is released. New archives are added by implementing this.
 */
export interface SourceAdapter {
  readonly manifest: SourceManifest;
  search(query: string, options: SearchOptions): Promise<AdapterHit[]>;
  /** `nativeId` is the record id without the source prefix. Throws NotFoundError when absent. */
  fetch(nativeId: string): Promise<AdapterRecord>;
  /** Turns a citation as people write it ("MN 10") into a work record, or undefined. */
  resolve(reference: string): Promise<AdapterRecord | undefined>;
}
