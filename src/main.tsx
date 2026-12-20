import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { dagreLayout } from './adapters/dagre-layout.ts';
import { mermaidParser } from './adapters/mermaid-parser.ts';
import { App } from './ui/App.tsx';

const root = document.getElementById('root');
if (!root) throw new Error('#root がありません');

createRoot(root).render(
  <StrictMode>
    <App parser={mermaidParser} layoutEngine={dagreLayout} />
  </StrictMode>,
);
