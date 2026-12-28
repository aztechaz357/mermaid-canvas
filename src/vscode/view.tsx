import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { mermaidLayout } from '../adapters/mermaid-layout.ts';
import { mermaidParser } from '../adapters/mermaid-parser.ts';
import { mermaidRenderer } from '../adapters/mermaid-renderer.ts';
import { type ToHost, type ToView, viewEnd } from '../application/document-link.ts';
import { USUAL_VIEW } from '../application/view-settings.ts';
import { languageOf } from '../domain/text.ts';
import { EmbeddedApp, type EmbeddedEvents } from '../ui/EmbeddedApp.tsx';
import { LanguageContext } from '../ui/language.ts';

declare function acquireVsCodeApi(): { postMessage(message: ToHost): void };

const root = document.getElementById('root');
if (!root) throw new Error('#root is missing');

const vscode = acquireVsCodeApi();
let events: EmbeddedEvents | null = null;
let isShown = false;
let settings = USUAL_VIEW;
let isRangeUsed = false;

const link = viewEnd((message) => vscode.postMessage(message), {
  onText: (source) => events?.onText(source),
  onRefused: () => events?.onRefused(),
  onCursor: (base, offset) => events?.onCursor(base, offset),
  onSettings: (next) => {
    settings = next;
    events?.onSettings(next);
  },
  onRangeUsed: () => {
    isRangeUsed = true;
  },
});

const setEvents = (next: EmbeddedEvents | null) => {
  events = next;
};

const applyHistory = (action: 'undo' | 'redo') => link[action]();

window.addEventListener('message', ({ data }: MessageEvent<ToView>) => {
  link.receive(data);
  if (isShown || (data.type !== 'text' && data.type !== 'answer')) return;
  // 最初の本文が届いてから描く。空の図を一瞬見せない
  isShown = true;
  createRoot(root).render(
    <StrictMode>
      <LanguageContext value={languageOf(document.documentElement.lang)}>
        <EmbeddedApp
          parser={mermaidParser}
          layoutEngine={mermaidLayout}
          renderer={mermaidRenderer}
          document={link}
          initialSettings={settings}
          onSettings={link.saveSettings}
          initialRangeUsed={isRangeUsed}
          onRangeUsed={link.markRangeUsed}
          onSave={link.save}
          onSaveImage={link.saveImage}
          onHistory={applyHistory}
          onReady={setEvents}
        />
      </LanguageContext>
    </StrictMode>,
  );
});
link.start();
