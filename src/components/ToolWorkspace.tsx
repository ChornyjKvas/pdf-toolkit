import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ToolIcon } from './ToolIcon'
import { tools } from '../lib/tools'

type ToolId = (typeof tools)[number]['id']

type WorkspaceProps = {
  toolId: ToolId
  files: ReactNode
  output: ReactNode
  editLabel?: string
  children: ReactNode
}

export function ToolWorkspace({ toolId, files, output, editLabel = 'Settings', children }: WorkspaceProps) {
  const tool = tools.find((entry) => entry.id === toolId)!
  const titleId = `${tool.id}-title`

  return (
    <section className="workspace" data-tool={tool.id} aria-labelledby={titleId}>
      <header className="workspace-heading">
        <Link className="workspace-back" to="/">← Your files</Link>
        <div className="workspace-title">
          <span className="workspace-icon"><ToolIcon name={tool.icon} /></span>
          <h1 id={titleId}>{tool.name}</h1>
        </div>
      </header>
      <div className="workspace-layout">
        <section className="workspace-panel workspace-files" aria-labelledby={`${tool.id}-files`}>
          <h2 id={`${tool.id}-files`}>Files</h2>
          {files}
          <details className="workspace-help">
            <summary>File limits</summary>
            <p>We show a warning above 50 MiB{toolId === 'merge' ? ' total' : ''}. Large or complex PDFs may exceed browser memory. Use unencrypted PDFs.</p>
          </details>
        </section>
        <section className="workspace-panel workspace-editor" aria-labelledby={`${tool.id}-editor`}>
          <h2 id={`${tool.id}-editor`}>{editLabel}</h2>
          {children}
        </section>
        <section className="workspace-panel workspace-output" aria-labelledby={`${tool.id}-output`}>
          <h2 id={`${tool.id}-output`}>Output</h2>
          {output}
        </section>
      </div>
      <p className="workspace-privacy">Files are processed in this browser. No PDF content is sent to our servers.</p>
    </section>
  )
}
