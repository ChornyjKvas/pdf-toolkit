import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ToolIcon } from './ToolIcon'
import { tools } from '../lib/tools'

type ToolId = (typeof tools)[number]['id']

type WorkspaceProps = {
  toolId: ToolId
  description: string
  children: ReactNode
}

export function ToolWorkspace({ toolId, description, children }: WorkspaceProps) {
  const tool = tools.find((entry) => entry.id === toolId)!
  const titleId = `${tool.id}-title`

  return (
    <section className="workspace" data-tool={tool.id} aria-labelledby={titleId}>
      <Link className="workspace-back" to="/">← All tools</Link>
      <div className="workspace-layout">
        <header className="workspace-intro">
          <span className="workspace-icon"><ToolIcon name={tool.icon} /></span>
          <h1 id={titleId}>{tool.name}</h1>
          <p>{description}</p>
          <p className="workspace-privacy">
            {toolId === 'organize' ? 'Previews and PDF processing happen on your device.' : 'Processing happens on your device.'}
            {' '}No PDF content is sent to our servers.
          </p>
        </header>
        <div className="workspace-panel">{children}</div>
      </div>
    </section>
  )
}
