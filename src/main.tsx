import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { browserFiles } from './adapters/browser-files.ts';
import { dagreLayout } from './adapters/dagre-layout.ts';
import { localDrafts } from './adapters/local-drafts.ts';
import { mermaidParser } from './adapters/mermaid-parser.ts';
import { mermaidRenderer } from './adapters/mermaid-renderer.ts';
import { App } from './ui/App.tsx';

const root = document.getElementById('root');
if (!root) throw new Error('#root がありません');

createRoot(root).render(
  <StrictMode>
    <App
      parser={mermaidParser}
      layoutEngine={dagreLayout}
      renderer={mermaidRenderer}
      files={browserFiles}
      drafts={localDrafts}
    />
  </StrictMode>,
);
