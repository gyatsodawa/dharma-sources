# Permissions: what is served, what is not, and whom to ask

This server only returns passage text when a source's own stated licence allows it.
Everything else is linked. This file records, for each source, what is held back,
why, and what to ask the source for. Update it when an answer comes back.

Requests are sent from hi@gyatsodawa.com on behalf of the project.

| Source         | Sent       | To                    | Answer  |
| -------------- | ---------- | --------------------- | ------- |
| BDRC           | 2026-12-02 | inquiry@tbrc.org      | waiting |
| Lotsawa House  | 2026-12-11 | their mailbox directly (info@lotsawahouse.org bounced on 2026-12-02 and 2026-12-11) | waiting |
| CBETA (notice) | 2026-12-02 | winxd@dila.edu.tw     | waiting |

## Lotsawa House (`lh`)

**Served now.** Translations credited "Translated by …", under the site's
[CC BY-NC 4.0](https://www.lotsawahouse.org/about/terms) licence. Every passage
carries translator, version and URL. Catalogue metadata (CC0) for search.

**Held back.** Texts whose credit line names another copyright holder or says
"Reproduced with permission" (for example "© Rigpa Translations, 2009.
Reproduced with permission."). The site-wide licence may not extend to these.

**Ask.** Lotsawa House, info@lotsawahouse.org (director: Adam Pearcey). Sent 2026-12-02.

1. Does CC BY-NC cover the "reproduced with permission" texts too, or should we
   ask each holder (Rigpa Translations and others) directly?
2. Confirm that a free, open-source MCP server that quotes passages with full
   attribution to people using AI assistants counts as non-commercial use.
3. Is there a catalogue feed or sitemap we could use instead of reading the
   listing pages? (We now read listing pages once, one request every two
   seconds, and never use /search, as robots.txt asks.)

If holders say yes, mark their texts as licensed in
`src/adapters/lotsawahouse/parse.ts` (`thirdPartyCopyright`).

## BDRC (`bdrc`)

**Served now.** Catalogue records by id (persons, works, editions), which BDRC
releases under CC0, fetched one at a time from purl.bdrc.io when a user asks for
that id. Lotsawa House pages link to these ids, so a text leads to its author
and Tibetan edition.

**Held back.**

- Search. The search service (autocomplete.bdrc.io) is meant for BDRC's own
  library app and its robots.txt disallows all automated access.
- Scans and e-texts. The records mark them "open access" but state no licence
  for reuse (checked: the Derge Kangyur OCR e-text IE0OPI6440489A).
- Note: purl.bdrc.io and ldspdi.bdrc.io also carry `Disallow: /` in robots.txt.
  We read single records on demand, cached for a day, which is not crawling, but
  this should be confirmed with BDRC. If they object, switch `bdrc` off in
  `src/server.ts` until there is an agreement.

**Ask.** BDRC, inquiry@tbrc.org (the address on BDRC's GitHub organisation; bdrc.io lists no email). Sent 2026-12-02.

1. May an open-source, non-commercial server read single records from
   purl.bdrc.io on demand (identified User-Agent, one request a second at most,
   responses cached for a day)?
2. Is there a search endpoint we may use, or should we index the CC0 data dumps
   at gitlab.com/bdrc-data ourselves?
3. Under what terms may e-text passages (for example the Kangyur and Tengyur
   e-texts) be quoted, with attribution and a link back to the scan?

## CBETA (`cbeta`)

**Served now.** Passages from the canons CBETA lists under CC BY-NC-SA 4.0
(www.cbeta.org/copyright, category A: Taishō, Xuzangjing, Jiaxing and the
others), unchanged, with the CBETA citation (for example "CBETA, T08, no. 251,
p. 848c7-10"). Read through the public CBETA API at cbdata.dila.edu.tw, which
asks callers to send a Referer; we do.

**Held back.** Category B, which CBETA hosts by permission only: the collected
works of Yinshun (Y), Taixu (TX), Lü Cheng (LC) and Yanpei (YP). Ask their
holders (for example the Yinshun Cultural and Educational Foundation) if these
are ever needed.

**To do.** The CBETA API is introducing API keys; calls without a key still
work during a transition period whose end date is not yet announced. When it is,
register for a key (cbdata.dila.edu.tw, "登入取得 API key"), store it as a Worker
secret and send it with each request.

## 84000 (`84000`)

**Served now.** Every translation 84000 has published, passage by passage as
84000 numbers them (1.1, 1.2, p.1, c.1), with Degé folio markers, translator,
version, Tohoku number and URL. Each translation states CC BY-NC-ND 3.0, which
allows copying for non-commercial use with full attribution and no changes, so
no request is needed. Passages are quoted word for word; 84000's notes are left
out, not altered.

The text comes from 84000's TEI files at github.com/84000/data-tei, pinned to
one commit in `scripts/build-84000.ts`. CI turns them into JSON, one file per
chapter, which the Worker serves as static assets; 84000's own servers are never
called. To take a newer release, change `DATA_TEI_COMMIT` and run
`pnpm data:84000`.

**Held back.** Nothing. Texts 84000 has not yet translated are listed by title
and Degé location only.
