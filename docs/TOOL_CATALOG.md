# File workspace and tool catalog

The homepage accepts a mixed file list. After adding files, choose Edit or PDF to…. The working-file selector applies to single-file actions. Merge includes the staged PDFs in list order and offers reordering before export. Returning home retains the staged inputs for the current browser session. Refresh clears them.

The five page editors in src/lib/tools.ts retain their direct hash routes. The home screen loads text and conversion controls on demand. PDF input supports selected-page PNG rendering and text extraction to DOCX. PNG and JPEG become single-page PDFs. DOCX and TXT produce reflowed text PDFs. Editing extracted text creates a fresh PDF with a local embedded font. Scans need OCR for text extraction. Unsupported files stay visible and removable.
