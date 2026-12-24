export const BRACKETS = {
  rectangle: ['[', ']'],
  rounded: ['(', ')'],
  diamond: ['{', '}'],
  circle: ['((', '))'],
  cylinder: ['[(', ')]'],
} as const;
/** 括弧で書き分ける、フローチャートの形 */
export type BracketShape = keyof typeof BRACKETS;

/** 引用符なしで書いても、意味が変わらない文字だけでできたラベル。 */
const PLAIN = /^[\p{L}\p{N} _、。・！？]+$/u;

const REFERENCES: Readonly<Record<string, string>> = {
  '"': '#quot;',
  '#': '#35;',
  '&': '#amp;',
  '<': '#lt;',
  '>': '#gt;',
  '`': '#96;',
  ';': '#59;',
  ':': '#58;',
};

/** 引用符なしで、どの括弧の中にも書けるか。 */
export const isPlain = (label: string) => PLAIN.test(label);

/** 入力された文字をラベルとしてそろえる。前後と改行の周りの空白は、Mermaid が無視するので除く。 */
export function normalizeLabel(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[^\S\n]+(?=\n)|(?<=\n)[^\S\n]+/g, '')
    .trim();
}

// @trace SPEC-EDIT-001
/** ラベルを、図にその文字のまま出るように Mermaid の書き方へ変える。 */
export function encodeLabel(label: string, quoted: boolean): string {
  if (!quoted && PLAIN.test(label)) return label;
  return `"${encodeText(label, /["#&<>`]/g)}"`;
}

// @trace SPEC-STATE-003
/** 状態遷移図の文字。引用符で囲めないので、文の区切りになる `;` と、両端か続けて書いた `:` も置き換える。 */
export function encodeStateLabel(label: string): string {
  return encodeText(label, /["#&<>`;]|^:|:(?=:|$)/g);
}

// @trace SPEC-NOTE-003
/** 状態遷移図の 1 行のメモ。途中の `:` も、文の終わりと読まれる。 */
export function encodeStateNote(label: string): string {
  return encodeText(label, /["#&<>`;:]/g);
}

// @trace SPEC-SEQ-003
/** シーケンス図の文字。折り返しの指定と読まれる `wrap:` も避ける。 */
export function encodeSequenceLabel(label: string): string {
  return encodeText(label, /["#&<>`;]|^:|(?<=^(?:no)?wrap\s*):/gi);
}

// @trace SPEC-CLASS-004
/** クラス図の線の文字。途中の `:` も、文の終わりと読まれる。 */
export function encodeRelationLabel(label: string): string {
  return encodeText(label, /["#&<>`;:]/g);
}

function encodeText(label: string, special: RegExp): string {
  return label
    .replace(special, (c) => REFERENCES[c] ?? c)
    .replace(/%(?=%)/g, '#37;') // %% はコメントや設定の始まり
    .replace(/\$(?=\$)/g, '#36;') // $$ は数式の始まり
    .replace(/\\(?=n)/g, '#92;') // \n は改行として描かれることがある
    .replace(/\n/g, '<br>');
}
