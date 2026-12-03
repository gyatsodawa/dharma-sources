import { UpstreamError } from "./errors.ts";

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface HttpClientOptions {
  source: string;
  userAgent: string;
  fetch?: FetchLike;
  timeoutMs?: number;
  /** Minimum gap between two requests to the same source. */
  minIntervalMs?: number;
  /** Extra headers an archive asks callers to send, such as a Referer. */
  headers?: Record<string, string>;
}

/**
 * HTTP client shared by adapters: identifies itself, times out, and
 * spaces requests so one caller cannot hammer an archive through this server.
 */
export class HttpClient {
  readonly #source: string;
  readonly #userAgent: string;
  readonly #fetch: FetchLike;
  readonly #timeoutMs: number;
  readonly #minIntervalMs: number;
  readonly #headers: Record<string, string>;
  #nextSlot = 0;

  constructor(options: HttpClientOptions) {
    this.#source = options.source;
    this.#userAgent = options.userAgent;
    this.#fetch = options.fetch ?? ((input, init) => fetch(input, init));
    this.#timeoutMs = options.timeoutMs ?? 15_000;
    this.#minIntervalMs = options.minIntervalMs ?? 250;
    this.#headers = options.headers ?? {};
  }

  /** Returns parsed JSON, or `undefined` for a 404. Any other failure is an UpstreamError. */
  async getJson(url: string): Promise<unknown> {
    const response = await this.#request(url, "application/json");
    if (!response) return undefined;
    try {
      return await response.json();
    } catch {
      throw new UpstreamError(this.#source, "response was not JSON");
    }
  }

  /** Returns the body as text (for archives that publish HTML only), or `undefined` for a 404. */
  async getText(url: string): Promise<string | undefined> {
    const response = await this.#request(url, "text/html");
    if (!response) return undefined;
    try {
      return await response.text();
    } catch {
      throw new UpstreamError(this.#source, "response could not be read");
    }
  }

  async #request(url: string, accept: string): Promise<Response | undefined> {
    await this.#waitForSlot();
    let response: Response;
    try {
      response = await this.#fetch(url, {
        headers: { ...this.#headers, accept, "user-agent": this.#userAgent },
        signal: AbortSignal.timeout(this.#timeoutMs),
      });
    } catch (cause) {
      throw new UpstreamError(this.#source, cause instanceof Error ? cause.message : "network");
    }
    if (response.status === 404) return undefined;
    if (!response.ok) throw new UpstreamError(this.#source, `HTTP ${response.status}`);
    return response;
  }

  async #waitForSlot(): Promise<void> {
    const now = Date.now();
    const wait = Math.max(0, this.#nextSlot - now);
    this.#nextSlot = Math.max(now, this.#nextSlot) + this.#minIntervalMs;
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  }
}
