import { useId, useRef } from 'react'

type Props = {
  multiple?: boolean
  hasFiles: boolean
  disabled: boolean
  onFiles: (files: File[]) => void
  onClear: () => void
}

export function WorkspaceFilePicker({ multiple, hasFiles, disabled, onFiles, onClear }: Props) {
  const helpId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const label = multiple ? (hasFiles ? 'Add PDFs' : 'Choose PDF files') : (hasFiles ? 'Replace PDF' : 'Choose one PDF')

  return (
    <div
      className="merge-dropzone"
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = disabled ? 'none' : 'copy'
      }}
      onDrop={(event) => {
        event.preventDefault()
        if (!disabled) onFiles(Array.from(event.dataTransfer.files))
      }}
    >
      <label className="workspace-picker">
        {label}
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          multiple={multiple}
          disabled={disabled}
          aria-describedby={helpId}
          onChange={(event) => {
            const files = Array.from(event.currentTarget.files ?? [])
            event.currentTarget.value = ''
            onFiles(files)
          }}
        />
      </label>
      {hasFiles && (
        <button className="secondary-button" type="button" disabled={disabled} onClick={() => {
          onClear()
          inputRef.current?.focus()
        }}>
          {multiple ? 'Clear all' : 'Clear PDF'}
        </button>
      )}
      <p id={helpId}>{multiple ? 'Or drop PDFs here.' : 'Or drop one PDF here.'}</p>
    </div>
  )
}
