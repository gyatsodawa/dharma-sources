import type { AdapterRecord, SourceAdapter } from "./adapter.ts";
import { InvalidIdError, UpstreamError } from "./errors.ts";
import type { SearchHit, SearchOptions, SourceManifest, SourceRecord } from "./model.ts";
import { decideRights, enforceRights } from "./rights.ts";

export interface SearchOutcome {
  results: SearchHit[];
  /** Sources that could not be reached; their absence from results means nothing. */
  unavailable: { source: string; reason: string }[];
}

/** Routes requests to adapters and applies the rights decision to everything that leaves. */
export class SourceRegistry {
  readonly #adapters: Map<string, SourceAdapter>;

  constructor(adapters: readonly SourceAdapter[]) {
    this.#adapters = new Map(adapters.map((a) => [a.manifest.id, a]));
  }

  manifests(): SourceManifest[] {
    return [...this.#adapters.values()].map((a) => a.manifest);
  }

  async search(
    query: string,
    options: SearchOptions,
    sources?: readonly string[],
  ): Promise<SearchOutcome> {
    const adapters = [...this.#adapters.values()].filter(
      (a) => !sources || sources.includes(a.manifest.id),
    );
    const settled = await Promise.allSettled(adapters.map((a) => a.search(query, options)));
    const outcome: SearchOutcome = { results: [], unavailable: [] };
    settled.forEach((result, index) => {
      const adapter = adapters[index];
      if (!adapter) return;
      if (result.status === "rejected") {
        const reason = result.reason instanceof Error ? result.reason.message : "unknown error";
        outcome.unavailable.push({ source: adapter.manifest.id, reason });
        return;
      }
      for (const { hit, rights } of result.value) {
        const decision = decideRights(adapter.manifest, rights);
        if (decision.textAllowed) {
          outcome.results.push(hit);
        } else {
          const { snippet: _snippet, ...withoutSnippet } = hit;
          outcome.results.push(withoutSnippet);
        }
      }
    });
    return outcome;
  }

  async fetch(id: string): Promise<SourceRecord> {
    const separator = id.indexOf(":");
    const prefix = separator > 0 ? id.slice(0, separator) : "";
    const adapter = this.#adapters.get(prefix);
    if (!adapter) {
      const known = [...this.#adapters.keys()].map((k) => `${k}:`).join(", ");
      throw new InvalidIdError(id, `an id starting with one of: ${known}`);
    }
    return this.#release(adapter, await adapter.fetch(id.slice(separator + 1)));
  }

  async resolve(
    reference: string,
  ): Promise<{ matches: SourceRecord[]; unavailable: SearchOutcome["unavailable"] }> {
    const adapters = [...this.#adapters.values()];
    const settled = await Promise.allSettled(adapters.map((a) => a.resolve(reference)));
    const matches: SourceRecord[] = [];
    const unavailable: SearchOutcome["unavailable"] = [];
    settled.forEach((result, index) => {
      const adapter = adapters[index];
      if (!adapter) return;
      if (result.status === "rejected") {
        if (result.reason instanceof UpstreamError) {
          unavailable.push({ source: adapter.manifest.id, reason: result.reason.message });
          return;
        }
        throw result.reason;
      }
      if (result.value) matches.push(this.#release(adapter, result.value));
    });
    return { matches, unavailable };
  }

  #release(adapter: SourceAdapter, found: AdapterRecord): SourceRecord {
    return enforceRights(found.record, decideRights(adapter.manifest, found.rights));
  }
}
