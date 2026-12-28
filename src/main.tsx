import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { browserFiles } from './adapters/browser-files.ts';
import { localDrafts } from './adapters/local-drafts.ts';
import { localRangeUse } from './adapters/local-range-use.ts';
import { localSettings } from './adapters/local-settings.ts';
import { mermaidLayout } from './adapters/mermaid-layout.ts';
import { mermaidParser } from './adapters/mermaid-parser.ts';
import { mermaidRenderer } from './adapters/mermaid-renderer.ts';
import { languageOf } from './domain/text.ts';
import { App } from './ui/App.tsx';
import { LanguageContext } from './ui/language.ts';

const root = document.getElementById('root');
if (!root) throw new Error('#root is missing');

const language = languageOf(navigator.language);
document.documentElement.lang = language;

createRoot(root).render(
  <StrictMode>
    <LanguageContext value={language}>
      <App
        parser={mermaidParser}
        layoutEngine={mermaidLayout}
        renderer={mermaidRenderer}
        files={browserFiles}
        drafts={localDrafts}
        settingsStore={localSettings}
        rangeUse={localRangeUse}
      />
    </LanguageContext>
  </StrictMode>,
);
