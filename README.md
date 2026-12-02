# Checker

**Less checking. More researching.**

Checker is a local-first academic manuscript formatting compliance checker. It deterministically compares DOCX documents—and a deliberately limited set of PDF properties—against configurable JSON rules. It does not upload manuscripts, call an AI model, require an account, or store documents in a database.

> The included **Demo Academic Manuscript (A4)** template is demonstration data, not an official university standard. Replace it with values from your university's official thesis handbook before institutional use.

## Features

- Single or batch checking for DOCX and PDF files (up to 20 files, 25 MB each)
- Actual Office Open XML inspection with ZIP signature/CRC checks
- Document default, paragraph style, character style, `basedOn`, and direct-formatting resolution
- Multi-section page size, orientation, and margin validation
- Body typography, paragraph formatting, heading formatting, and required-section checks
- Limited PDF.js inspection with reliable and inferred properties clearly separated
- `PASSED`, `FAILED`, `MANUAL_REVIEW`, and `NOT_APPLICABLE` results
- Compliance score that excludes unverified checks, plus separate verification coverage
- Local template creation and JSON import/export
- Downloadable per-document PDF reports and consolidated batch summaries
- Reproducible Vitest DOCX fixtures; no fabricated validation results

## Install and run

Requirements: Node.js 20.9 or later and npm.

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

Production:

```bash
npm run build
npm start
```

## Verification commands

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Architecture

```text
Browser UI (Next.js App Router)
  ├─ File and template selection
  ├─ Batch orchestration (one failure cannot stop other files)
  ├─ DOCX parser
  │    ├─ JSZip archive and CRC validation
  │    ├─ hardened XML parsing (DOCTYPE/entity declarations rejected)
  │    ├─ OOXML defaults/style/direct-format resolution
  │    └─ deterministic rule comparisons
  ├─ PDF parser
  │    ├─ PDF.js page geometry and text inspection
  │    └─ unsupported properties → manual review
  ├─ Score and verification-coverage calculation
  ├─ localStorage JSON templates
  └─ jsPDF reports
```

All checking runs in the browser. The Next.js application serves static application code; it has no document-upload API.

## Validation algorithm

1. Validate the extension, size, and DOCX/PDF file signature.
2. For DOCX, open the ZIP with CRC checking and enforce entry/XML size limits.
3. Parse `word/document.xml` and `word/styles.xml` after rejecting XML entity or document-type declarations.
4. Resolve document defaults, recursive paragraph/character style inheritance, and direct overrides.
5. Inspect every section and the effective formatting of text, paragraphs, and headings.
6. For PDF, inspect page geometry and available text/font metadata. Treat layout inferences and properties not reliably recoverable from PDF as manual review.
7. Compare detected values with the selected JSON template.
8. Calculate score as `passed verified checks / all verified checks`; exclude manual review and not-applicable items. Calculate coverage separately as `verified checks / applicable checks`.
9. Present structured, explainable results and optionally generate a PDF report.

## Supported checks

| Requirement | DOCX | PDF |
|---|---|---|
| Paper size and orientation | Verified for every section | Verified for every page |
| Top/bottom/left/right margins | Verified for every section | Text-bound estimate shown; manual review |
| Body font family and size | Effective style/run validation | Font metadata shown; manual review |
| Alignment, line spacing, indentation | Effective paragraph validation | Manual review |
| Paragraph spacing before/after | Effective paragraph validation | Manual review |
| Heading level formatting | Recognized styles/outline levels | Manual review |
| Required manuscript sections | Deterministic normalized heading text | Manual review |

DOCX measurements use OOXML conversions: twips to millimetres and half-points to points. Values absent after inheritance resolution are not guessed.

## Templates

Use **Formatting Rules** to edit page setup, body, headings, and required sections. Templates are saved only to browser `localStorage` and can be imported/exported as JSON.

Before using Checker for a university, customize all of the following from the official handbook:

- paper size and orientation
- margins, including any section-specific exceptions not currently modeled
- body font family and size
- alignment, line spacing, first-line indentation, and paragraph spacing
- every heading level's family, size, weight, and alignment
- required section names and accepted variants
- rules not yet modeled, such as title pages, preliminary-page numbering, captions, tables, citations, references, binding offsets, and exception pages

## Tests and reproducible dataset

`tests/fixtures/docx-factory.ts` generates DOCX archives with controlled OOXML properties. Tests cover:

- correctly formatted inherited styles
- margins and paper size
- font family and size
- alignment, line spacing, indentation, and paragraph spacing
- missing required sections
- direct formatting overrides
- multiple simultaneous violations
- multiple document sections
- corrupted files and batch isolation
- score and verification-coverage calculation

Run `npm test` for actual pass/fail results and timing on the current machine.

### Precision, recall, and F1

The repository does **not** claim precision, recall, or F1 values. Those metrics require an independently labeled corpus of real manuscripts and official university rules. The generated unit fixtures establish deterministic functional correctness but are not an unbiased evaluation corpus. A thesis evaluation should lock an institutional ruleset, have qualified reviewers label a representative held-out corpus, then compare each automated rule decision with that ground truth and publish the raw confusion matrix and hardware/software conditions.

## Security and privacy

- Processing is local to the browser; documents are not persisted or sent to third parties.
- Only `.docx` and `.pdf` are accepted; file signatures are checked.
- Files are limited to 25 MB and batches to 20 files.
- DOCX archive entry count and XML size are bounded; CRC is checked.
- XML `DOCTYPE` and entity declarations are rejected.
- Macros and embedded scripts are never executed.
- The source document is never modified.

These controls reduce risk but do not make the app a general-purpose malware scanner. Deploy with normal browser/server patching and security headers.

## Known limitations

- PDF does not reliably preserve semantic paragraphs, styles, headings, indentation, or line spacing; those checks are manual review.
- PDF margin figures are text-bound estimates only and are never graded as pass/fail.
- Scanned PDFs may have no extractable text.
- DOCX section exceptions, tables, text boxes, footnotes/endnotes, captions, equations, headers/footers, list formatting, page-number schemes, and citation/reference style are not yet fully modeled.
- Required sections use normalized heading text and do not yet support configurable aliases.
- Theme font placeholders may appear ambiguous when a concrete theme mapping is unavailable.
- Templates are local to one browser profile unless exported.
- Performance and classification metrics depend on the documents, device, browser, and institutional ruleset and must be measured rather than assumed.

## Deployment

Any Node-compatible Next.js host can run Checker:

```bash
npm ci
npm run build
npm start
```

No environment variables, database, object storage, paid service, or external AI API is required.
