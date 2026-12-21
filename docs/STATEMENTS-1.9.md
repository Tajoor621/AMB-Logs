# AMC-Logs 1.9 client statement validation

## Workflow

Open Clients → Statement, or Reports → Client. Select Daily, Weekly, Monthly, All dates or Custom. Weekly runs Monday–Sunday; monthly runs from the first to last calendar day. Use a historical date or previous/next/current period. All periods include both endpoints. Select PDF, Word, Excel or printable HTML, then Download, Share file, or Preview / Print. Other financial reports remain available below.

## Accounting controls

- Only the selected client's active fares and receipts within the selected period are included; earlier transactions determine opening balance. Voided rows and other clients are excluded.
- Opening balance is a carry-forward row and is not treated as period cash movement. Period fares and payments are exact integer minor-unit sums. The displayed amount due / credit is distinct from the running cash-book balance.
- Invalid client transaction dates or failed data checks prevent official statement export.
- One unchanged selection keeps its issued reference across formats in the same unlocked session. The existing signed audit and vault storage are retained.
- Large monetary values preserve exact cents; Excel uses text for values beyond its 15-digit precision.

## File capabilities and limitations

PDF is real A4 PDF, rendered locally at high resolution with repeated table headers and page numbering. Word is editable native Office Open XML with table headers and inline brand image. Excel and printable HTML are retained. Sharing uses the device's native file share when supported; otherwise the file is downloaded for manual sharing. No server or third-party upload is required. Original exports embed a verifiable accounting payload; this is not a full-file PDF/Office digital signature. PDF artwork is not text-selectable; use Word or HTML if text selection is required. Exact rendering depends on the device's installed fonts. Generated statements contain private accounting data in plaintext; share only with intended recipients.

## Verification

89 automated tests passed, with 96.92% core line coverage. Independent Python PDF and DOCX readers confirmed the generated files; a real 80-row synthetic PDF with an extended multilingual note produced six A4 pages with an embedded signature. ESLint, syntax, format and secret checks passed. A clean synthetic vault checks calendar navigation, reports, credit and opening balance, exports, signed file verification, offline export, backup and older filename compatibility, and mobile width. No existing customer records are accessed.
