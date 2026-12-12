# File workspace and tool catalog

Drop mixed files anywhere on the home screen and select a file in the list. Edit opens the document editor. Pages controls the current page. Insert PDF appends staged or newly dropped PDFs. Page ranges extracts, splits, rotates or removes positions in the edited order. Edit text replaces one source page with reflowed text. Export PDF saves the combined edits. Returning home retains staged files and applied PDF edits in this tab until refresh.

The five page editors in src/lib/tools.ts retain their direct hash routes. The home screen loads text and conversion controls on demand. PDF input supports selected-page PNG rendering and text extraction to DOCX. PNG and JPEG become single-page PDFs. DOCX and TXT produce reflowed text PDFs. Editing extracted text creates a fresh PDF with a local embedded font. Scans need OCR for text extraction. Unsupported files stay visible and removable.
