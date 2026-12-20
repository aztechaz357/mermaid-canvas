import {
  FileProblem,
  type FileRef,
  type FileStore,
  type OpenedFile,
} from '../application/files.ts';
import { text } from '../domain/text.ts';

// TypeScript の DOM の型には、まだ入っていない
type PickerOptions = {
  readonly suggestedName?: string;
  readonly types: readonly { description: string; accept: Record<string, readonly string[]> }[];
};
type Pickers = {
  readonly showOpenFilePicker?: (options: PickerOptions) => Promise<FileSystemFileHandle[]>;
  readonly showSaveFilePicker?: (options: PickerOptions) => Promise<FileSystemFileHandle>;
};

const pickers = () => window as Pickers;
const typesOf = (description: string) => [
  { description, accept: { 'text/plain': ['.mmd', '.mermaid'] } },
];

async function readText(file: File): Promise<string> {
  try {
    const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
    return decoder.decode(await file.arrayBuffer());
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
    throw new FileProblem(
      text(
        `${file.name} is not a UTF-8 text file, so it cannot be opened`,
        `${file.name} は UTF-8 の文字のファイルではないので、開けません`,
      ),
    );
  }
}

/** 利用者が選ぶのをやめたら `null`。 */
async function unlessCancelled<T>(picking: Promise<T>): Promise<T | null> {
  try {
    return await picking;
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return null;
    throw error;
  }
}

async function write(handle: FileSystemFileHandle, content: string): Promise<number> {
  const out = await handle.createWritable();
  await out.write(content);
  await out.close();
  return (await handle.getFile()).lastModified;
}

function refTo(handle: FileSystemFileHandle, lastModified: number): FileRef {
  let known = lastModified;
  return {
    name: handle.name,
    async save(content, force) {
      if (!force && (await handle.getFile()).lastModified !== known) return 'changed';
      known = await write(handle, content);
      return 'saved';
    },
  };
}

function download(name: string, content: string) {
  const url = URL.createObjectURL(new Blob([content], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** ファイルを直接書けないブラウザでは、保存のたびにダウンロードする。 */
function downloadRef(name: string): FileRef {
  return {
    name,
    async save(content) {
      download(name, content);
      return 'saved';
    },
  };
}

function openWithInput(): Promise<OpenedFile | null> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.mmd,.mermaid';
    input.addEventListener('cancel', () => resolve(null));
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) return resolve(null);
      readText(file).then((content) => resolve({ ref: downloadRef(file.name), content }), reject);
    });
    input.click();
  });
}

// @trace SPEC-FILE-001 SPEC-FILE-003 SPEC-FILE-005 SPEC-FILE-006
export const browserFiles: FileStore = {
  async open(kind) {
    const pick = pickers().showOpenFilePicker;
    if (!pick) return openWithInput();
    const [handle] = (await unlessCancelled(pick({ types: typesOf(kind) }))) ?? [];
    if (!handle) return null;
    const file = await handle.getFile();
    return { ref: refTo(handle, file.lastModified), content: await readText(file) };
  },
  async saveAs(suggestedName, content, kind) {
    const pick = pickers().showSaveFilePicker;
    if (!pick) {
      download(suggestedName, content);
      return downloadRef(suggestedName);
    }
    const handle = await unlessCancelled(pick({ suggestedName, types: typesOf(kind) }));
    return handle && refTo(handle, await write(handle, content));
  },
};
