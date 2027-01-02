import * as vscode from 'vscode';
import { mermaidParser, supportsDiagram } from '../adapters/mermaid-parser.ts';
import { type CodeProblem, codeProblems } from '../application/code-problems.ts';
import { type Language, say } from '../domain/text.ts';

/** 打つたびに解析しないように、手が止まるのを待つ時間 */
const DELAY_MS = 200;

const SEVERITY = {
  error: vscode.DiagnosticSeverity.Error,
  warning: vscode.DiagnosticSeverity.Warning,
  info: vscode.DiagnosticSeverity.Information,
};

function isTarget({ languageId, uri }: vscode.TextDocument): boolean {
  // 過去の版など、書き換えられないものの誤りは出さない
  return languageId === 'mermaid' && vscode.workspace.fs.isWritableFileSystem(uri.scheme) !== false;
}

// @trace SPEC-VSC-011
/** 開いている Mermaid のコードに、誤りの波線を出す。図を開いていなくても働く。 */
export function watchProblems(language: Language): vscode.Disposable {
  const { workspace } = vscode;
  const collection = vscode.languages.createDiagnosticCollection('canvext-for-mermaid');
  const waiting = new Map<vscode.TextDocument, ReturnType<typeof setTimeout>>();

  const toDiagnostic = ({ severity, message, start, end }: CodeProblem) => {
    const diagnostic = new vscode.Diagnostic(
      new vscode.Range(start.line, start.character, end.line, end.character),
      typeof message === 'string' ? message : say(message, language),
      SEVERITY[severity],
    );
    diagnostic.source = 'Canvext for Mermaid';
    return diagnostic;
  };
  const stop = (document: vscode.TextDocument) => {
    clearTimeout(waiting.get(document));
    waiting.delete(document);
  };
  const check = (document: vscode.TextDocument) => {
    stop(document);
    if (!isTarget(document)) return;
    const problems = codeProblems(document.getText(), mermaidParser, supportsDiagram);
    collection.set(document.uri, problems.map(toDiagnostic));
  };

  for (const document of workspace.textDocuments) check(document);
  return vscode.Disposable.from(
    collection,
    workspace.onDidOpenTextDocument(check),
    workspace.onDidChangeTextDocument(({ document, contentChanges }) => {
      if (contentChanges.length === 0 || !isTarget(document)) return;
      stop(document);
      waiting.set(
        document,
        setTimeout(() => check(document), DELAY_MS),
      );
    }),
    // 言語を Mermaid 以外に変えたときも、閉じたものとして届く
    workspace.onDidCloseTextDocument((document) => {
      stop(document);
      collection.delete(document.uri);
    }),
    new vscode.Disposable(() => {
      for (const timer of waiting.values()) clearTimeout(timer);
    }),
  );
}
