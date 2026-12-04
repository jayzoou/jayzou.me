import { useEffect, useState } from 'react'
import { SandpackCodeEditor, SandpackConsole, SandpackLayout, SandpackPreview, SandpackProvider, useSandpack } from '@codesandbox/sandpack-react'
import type { DemoDraft } from '../../lib/ai/chatSession'

const ObserveDraft = ({ onDraftChange }: { onDraftChange: (draft: DemoDraft) => void }) => {
  const { sandpack } = useSandpack()
  const code = sandpack.files['/App.tsx']?.code
  const css = sandpack.files['/styles.css']?.code
  useEffect(() => {
    if (sandpack.editorState === 'dirty' && code !== undefined && css !== undefined) {
      onDraftChange({ '/App.tsx': code.slice(0, 20000), '/styles.css': css.slice(0, 5000) })
    }
  }, [code, css, onDraftChange, sandpack.editorState])
  return null
}

const SandboxRuntime = ({ files, onDraftChange }: {
  files: DemoDraft; onDraftChange: (draft: DemoDraft) => void
}) => {
  const [initialFiles] = useState(files)
  return <SandpackProvider template="react-ts" theme="dark" files={initialFiles}
    customSetup={{ dependencies: { react: '19.1.2', 'react-dom': '19.1.2' } }}
    options={{ visibleFiles: ['/App.tsx', '/styles.css'] }}>
    <ObserveDraft onDraftChange={onDraftChange} />
    <SandpackLayout>
      <SandpackCodeEditor showTabs style={{ height: 420 }} />
      <SandpackPreview showNavigator={false} style={{ height: 420 }} />
    </SandpackLayout>
    <SandpackConsole style={{ height: 128 }} />
  </SandpackProvider>
}

export default SandboxRuntime
