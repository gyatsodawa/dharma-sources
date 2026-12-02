import { InvalidIdError } from "../../core/errors.ts";

/**
 * Native id grammar (the part after `sc:`):
 *   work     mn10
 *   edition  mn10/en/sujato
 *   passage  mn10/en/sujato:1.1        one segment
 *            mn10/en/sujato:1.1-1.6    inclusive range
 *            mn10/en/sujato:4.1-       from 4.1, one page
 *            dhp1-20/en/sujato:dhp1:1-dhp2:4   collections keep each segment's own prefix
 */
export type ParsedId =
  | { kind: "work"; uid: string }
  | { kind: "edition"; uid: string; lang: string; author: string }
  | {
      kind: "passage";
      uid: string;
      lang: string;
      author: string;
      from: string;
      /** Inclusive end; `undefined` means "one page starting at `from`". */
      to: string | undefined;
      openEnded: boolean;
    };

const UID = /^[a-z][a-z0-9.-]*$/;
const PART = /^[a-z][a-z0-9-]*$/;
/** "1.1", or "dhp1:1" inside a collection such as dhp1-20 whose segments carry their own prefix. */
const REF = /^([a-z][a-z0-9.]*:)?\d[\d.a-z]*$/;

const EXPECTED =
  'a SuttaCentral id such as "sc:mn10", "sc:mn10/en/sujato" or "sc:mn10/en/sujato:1.1-1.6"';

export function parseNativeId(nativeId: string): ParsedId {
  const fail = () => new InvalidIdError(`sc:${nativeId}`, EXPECTED);
  const [uid, lang, authorAndRange, ...extra] = nativeId.split("/");
  if (!uid || !UID.test(uid) || extra.length > 0) throw fail();
  if (lang === undefined && authorAndRange === undefined) return { kind: "work", uid };
  if (!lang || !PART.test(lang) || !authorAndRange) throw fail();

  const colon = authorAndRange.indexOf(":");
  const author = colon < 0 ? authorAndRange : authorAndRange.slice(0, colon);
  if (!PART.test(author)) throw fail();
  if (colon < 0) return { kind: "edition", uid, lang, author };

  const range = authorAndRange.slice(colon + 1);
  const dash = range.indexOf("-");
  const from = dash < 0 ? range : range.slice(0, dash);
  const to = dash < 0 ? from : range.slice(dash + 1);
  if (!REF.test(from) || (to !== "" && !REF.test(to))) throw fail();
  return {
    kind: "passage",
    uid,
    lang,
    author,
    from,
    to: to === "" ? undefined : to,
    openEnded: to === "",
  };
}

export const workId = (uid: string) => `sc:${uid}`;
export const editionId = (uid: string, lang: string, author: string) =>
  `sc:${uid}/${lang}/${author}`;
export const passageId = (uid: string, lang: string, author: string, range: string) =>
  `${editionId(uid, lang, author)}:${range}`;

/** "MN 10", "sn 47.18", "Dhp1" → "mn10", "sn47.18", "dhp1". Returns undefined for free text. */
export function referenceToUid(reference: string): string | undefined {
  const compact = reference.trim().toLowerCase().replace(/\s+/g, "").replace(/[–—]/g, "-");
  return /^[a-z]+(-[a-z]+)*\d[\d.-]*$/.test(compact) ? compact : undefined;
}
