# PDF Toolkit review and next development stage

## What users can do today

| Workflow | Current behavior | Implication for the next stage |
| --- | --- | --- |
| Home and navigation | Users drop files anywhere on the home screen, select a document, then open Edit or PDF to…. The document editor combines edits in one export and keeps the applied draft when returning to the list. | Test mixed selections and the return trip on touch devices. |
| Text and conversion | Users can edit extracted text, convert between PDF and text-only DOCX, export one PDF page as PNG, and create PDFs from TXT, PNG or JPEG. | Evaluate richer Word layout and multi-page image export separately. |
| Merge | Users validate, order and remove files before producing one PDF. A change to the list invalidates the download. | Keep file order and per-file errors visible together. Exercise long filenames on small screens. |
| Split | Separate mode accepts up to 30 page groups. Each group produces an individual download link. | A 30-group job can take 30 download actions. This is the first proposed functional improvement. |
| Rotate | All-page and selected-page rotation are relative to each page's original angle. | Keep the selection summary and direction next to the action. Verify a mixed-rotation source when changing controls. |
| Delete | The user previews removal and retention counts. Both the UI and the PDF operation enforce a remaining page. | Keep the summary, validation error and result visually distinct, including on one-page files. |
| Organize | The grid displays six source pages at a time, with two preview renders in flight. Earlier/Later moves retain focus across groups. Undo restores one edit. | Keep room for thumbnails. A direct move to a numbered position would shorten long moves while remaining keyboard accessible. |

## Findings and first visual changes

File selection comes before the two operation groups. The shared page editor workspace gives file selection,
editing, and output their own labeled panels. Settings appear when the source
PDF is ready. Merge uses the editing area for file order. Organize places Files
and Output in a side column to give the thumbnails more room. On narrow screens
the panels follow the order of the task. File limits and editing notes open on
demand.

The processing layer already separates PDF transformations from React and tests
the resulting bytes. The browser lifecycle needs individual attention. For
example, Split permits source replacement during validation, while Rotate locks
the picker. Keep those behaviors explicit when sharing presentation components.
PDF.js preview work uses a worker. Validation and pdf-lib exports still run on
the UI thread. The 50 MiB warning measures input size, which is an imperfect
predictor of peak memory.

The CI workflow checks the locked install, lint, types, tests, production build,
local preview assets and notices. UI tests run in jsdom. The release checklist
adds real downloads, keyboard focus, screen-reader use, physical mobile and
200% browser zoom. On Windows, running Vitest and Vite build simultaneously in
one checkout can collide while both copy PDF.js assets into public. The current
CI sequence already runs them serially.

## Proposed implementation order

### 1. Download all Split results as a ZIP

Start in `src/pages/SplitPage.tsx` with the successful separate-file results
from `src/lib/pdf/split.ts`. For two or more outputs, offer **Download all as ZIP**
alongside the individual links. Build the archive locally on demand from the
generated PDFs. Reuse the sanitized output names and the existing 30-group limit.
Measure added bundle size and peak memory with 30 groups before choosing the
archive implementation. Load any new archive code only when requested.

Acceptance requires opening a three-group archive in an independent reader and
checking each entry's name, page order, geometry and rotation against its
individual PDF. Repeat at one group and at the 30-group boundary. Exercise
double-click, archive failure, retry, range edits, replacement and navigation
during generation. Individual downloads must survive an archive failure. Revoke
obsolete URLs and discard late results. Verify one completed download on a
physical mobile browser.

### 2. Move an organizer page directly to a position

Use the stable source page ID and a 1-based destination in the current retained
list. On commit, update the existing edit history, switch to the destination
group and focus the moved page. Preserve Earlier/Later and Undo. Test moving
the first of 120 pages to the last position and back, invalid input, and movement
after removal. Reopen the exported PDF and compare its page labels with the grid.

### 3. Measure export responsiveness before introducing workers

Run Merge, Split and Organize on the same small, 120-page and image-heavy local
fixtures. Record input size, elapsed time, longest UI stall and peak memory
where available, including device/browser details. Prototype a worker for the
worst observed export. Compare output bytes by reopening and inspecting pages.
Adopt it only if interaction improves on the measured device and cancellation,
replacement and failure release resources correctly.

### Release and conversion decisions

Run the manual matrix on the integrated candidate, including actual 200% zoom,
screen-reader announcements, another browser engine and a physical mobile
download. Record the tested commit, device and outcome in the release checklist.
The owner selects the release artifact and host. See [release checklist](RELEASE_CHECKLIST.md).

Layout-preserving DOCX and PPTX conversion deserve a separate feasibility decision. Use a small corpus
with missing fonts, tables, images and slide layouts. Compare page breaks, text
placement, runtime, licensing and local processing against reference exports.
Decide which formats and fidelity can be supported before adding a catalog entry.
See [tool catalog](TOOL_CATALOG.md).
