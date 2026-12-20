import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const outDir = 'extension/dist';

// VS Code の拡張機能。本体（Node.js で動く）と画面（webview で動く）は形式が違うので、別々に作る
export default defineConfig(({ mode }) =>
  mode === 'host'
    ? {
        // 配布物に node_modules は入らないので、使うライブラリも 1 つのファイルにまとめる
        ssr: { noExternal: true },
        build: {
          outDir,
          emptyOutDir: false,
          ssr: 'src/vscode/extension.ts',
          target: 'node22',
          rollupOptions: {
            external: ['vscode'],
            output: { format: 'cjs', entryFileNames: 'extension.cjs' },
          },
        },
      }
    : {
        base: './',
        plugins: [react()],
        build: {
          outDir,
          emptyOutDir: true,
          cssCodeSplit: false,
          // 同梱するライブラリの、ライセンスの文
          license: { fileName: 'licenses.md' },
          rollupOptions: {
            input: 'src/vscode/view.tsx',
            output: { entryFileNames: 'view.js', assetFileNames: 'view[extname]' },
          },
        },
      },
);
