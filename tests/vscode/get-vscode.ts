import { downloadAndUnzipVSCode } from '@vscode/test-electron';

/**
 * テスト専用の VS Code を `.vscode-test` に用意する。はじめの 1 回だけ取得する。
 * ふだん使っている VS Code は、更新の仕上げを待っている間は新しく起動できないので使わない。
 */
export default async function getVSCode(): Promise<void> {
  process.env.VSCODE_PATH = await downloadAndUnzipVSCode('1.132.0');
}
