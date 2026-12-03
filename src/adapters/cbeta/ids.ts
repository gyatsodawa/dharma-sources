import { InvalidIdError } from "../../core/errors.ts";

/**
 * Native id grammar (the part after `cbeta:`):
 *   work     T0251                     canon letters + work number (CBETA's own work id)
 *   juan     T0251/1                   one fascicle (卷) of the work
 *   passage  T08n0251_p0848c07         one Taishō line, as CBETA writes line heads
 *            T08n0251_p0848c07-p0848c10   inclusive range within one volume
 *            T08n0251_p0848c07-        one page of lines from here
 */
export type CbetaId =
  | { kind: "work"; work: string }
  | { kind: "juan"; work: string; juan: number }
  | { kind: "passage"; file: string; from: string; to: string | undefined };

const WORK = /^([A-Z]{1,2})(\d{3,4}[A-Za-z]?)$/;
const LINE = /^p\d{4}[a-z]\d{2}$/;
const LINEHEAD = /^([A-Z]{1,2}\d{2,3}n\d{3,4}[A-Za-z]?)_(p\d{4}[a-z]\d{2})$/;

const EXPECTED =
  'a CBETA id such as "cbeta:T0251", "cbeta:T0251/1" or "cbeta:T08n0251_p0848c07-p0848c10"';

export function parseCbetaId(nativeId: string): CbetaId {
  const fail = () => new InvalidIdError(`cbeta:${nativeId}`, EXPECTED);
  const [head, rest] = splitOnce(nativeId, "-");
  const line = LINEHEAD.exec(head);
  if (line?.[1] && line[2]) {
    if (rest === undefined) return { kind: "passage", file: line[1], from: line[2], to: line[2] };
    if (rest === "") return { kind: "passage", file: line[1], from: line[2], to: undefined };
    // The end may repeat the file prefix or give only the page part.
    const end = rest.startsWith(`${line[1]}_`) ? rest.slice(line[1].length + 1) : rest;
    if (!LINE.test(end) || end < line[2]) throw fail();
    return { kind: "passage", file: line[1], from: line[2], to: end };
  }
  if (rest !== undefined) throw fail();
  const [work, juan, ...extra] = nativeId.split("/");
  if (!work || !WORK.test(work) || extra.length > 0) throw fail();
  if (juan === undefined) return { kind: "work", work };
  if (!/^[1-9]\d{0,3}$/.test(juan)) throw fail();
  return { kind: "juan", work, juan: Number(juan) };
}

function splitOnce(s: string, separator: string): [string, string | undefined] {
  const at = s.indexOf(separator);
  return at < 0 ? [s, undefined] : [s.slice(0, at), s.slice(at + 1)];
}

/** "T08n0251" → "T0251": the work a line belongs to. */
export function workOfFile(file: string): string {
  const match = /^([A-Z]{1,2})\d{2,3}n(\d{3,4}[A-Za-z]?)$/.exec(file);
  return match ? `${match[1]}${match[2]}` : file;
}

/**
 * The citation form CBETA asks for: "T08, no. 251, p. 848c7-10".
 * `from`/`to` are page parts such as "p0848c07".
 */
export function citeLines(file: string, from: string, to: string = from): string {
  const match = /^([A-Z]{1,2})(\d{2,3})n0*(\d+[A-Za-z]?)$/.exec(file);
  if (!match) return `${file}, ${from}`;
  const [, canon, vol, number] = match;
  const at = (p: string) => ({
    page: String(Number(p.slice(1, 5))),
    col: p.slice(5, 6),
    line: String(Number(p.slice(6))),
  });
  const a = at(from);
  const b = at(to);
  let range = `${a.page}${a.col}${a.line}`;
  if (to !== from) {
    range +=
      a.page === b.page && a.col === b.col
        ? `-${b.line}`
        : a.page === b.page
          ? `-${b.col}${b.line}`
          : `-${b.page}${b.col}${b.line}`;
  }
  return `${canon}${vol}, no. ${number}, p. ${range}`;
}

/**
 * Citations people write for a work: "T 251", "T0251", "T. 251", "Taishō 251",
 * "大正藏 251", "X 1001". Other canon letters collide with Pali abbreviations
 * (D, M, S, A), so only the Taishō and the Xuzangjing are recognised here.
 */
export function referenceToWork(reference: string): string | undefined {
  const text = reference.trim().replace(/^CBETA\s*/i, "");
  const named = /^(?:Taish[oō]|大正藏?|大正新脩大藏經)\s*(?:no\.?\s*)?(\d{1,4})([A-Za-z]?)$/i.exec(
    text,
  );
  const short = /^([TX])\s*\.?\s*(?:no\.?\s*)?(\d{1,4})([A-Za-z]?)$/.exec(text);
  const canon = named ? "T" : short?.[1];
  const number = named ? named[1] : short?.[2];
  const suffix = (named ? named[2] : short?.[3]) ?? "";
  if (!canon || !number) return undefined;
  return `${canon}${number.padStart(4, "0")}${suffix}`;
}
