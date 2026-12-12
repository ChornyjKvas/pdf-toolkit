import type { SplitMode } from '../lib/pdf/ranges'
import { MAX_SPLIT_FILES } from '../lib/pdf/ranges'

export function SplitOptions({ mode, expression, disabled, error, summary, onMode, onExpression, onBlur }: {
  mode: SplitMode; expression: string; disabled: boolean; error: string; summary: string
  onMode: (mode: SplitMode) => void; onExpression: (value: string) => void; onBlur: () => void
}) {
  return (
    <div className="split-options">
      <fieldset disabled={disabled} className="workspace-choices">
        <legend>Output mode</legend>
        <label className="split-mode"><input type="radio" name="split-mode" checked={mode === 'extract'} onChange={() => onMode('extract')} />Extract pages to one PDF</label>
        <label className="split-mode"><input type="radio" name="split-mode" checked={mode === 'files'} onChange={() => onMode('files')} />Split into separate files</label>
      </fieldset>
      <label className="range-label" htmlFor="page-ranges">{mode === 'extract' ? 'Pages to extract' : 'Page groups to split'}</label>
      <input id="page-ranges" className="range-input" type="text" disabled={disabled} value={expression} onChange={(event) => onExpression(event.target.value)} onBlur={onBlur} aria-invalid={!!error} aria-describedby={`range-help range-summary${error ? ' range-error' : ''}`} placeholder={mode === 'extract' ? 'e.g. 1-3,6' : 'e.g. 1-3,4-5,6'} autoComplete="off" spellCheck={false} />
      <p className="size-help" id="range-help">{mode === 'extract' ? 'Pages follow the order entered. For example, 5,2–3 outputs pages 5, 2, 3.' : `Each comma starts a new file. Use up to ${MAX_SPLIT_FILES} groups.`}</p>
      <p id="range-summary" className="selection-summary" role="status">{summary}</p>
      {error && <p id="range-error" className="merge-error" role="alert">{error}</p>}
    </div>
  )
}
