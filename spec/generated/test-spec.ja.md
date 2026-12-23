<!-- spec/usdm/*.yaml と、コードの印から `just trace` で生成する。直接編集しない。 -->

# テスト仕様書 — mermaid-canvas

[English](test-spec.md) | **日本語**

テストの一覧。名前が、確かめる条件と期待する結果を表す。手順はリンク先のテストコードにある。分け方・環境・技法・合格の基準は[テスト設計書](../../docs/design/test-design.ja.md)にある。

- 関連文書: [要求仕様書（USDM）](requirements-spec.ja.md)、[トレーサビリティマトリクス](traceability-matrix.ja.md)

## テストレベル

| ID の頭 | レベル | 確かめること | 件数 |
|---|---|---|---|
| `UT-` | コンポーネントテスト | 画面も外部の部品も使わない計算。Vitest で動かす | 128 |
| `IT-` | コンポーネント統合テスト | 本物の Mermaid と組み合わせた動き。Vitest で動かす | 309 |
| `ST-` | システムテスト | 本物の Chrome と VS Code での操作。Playwright で動かす | 187 |
| `SA-` | 静的な検査 | 層の依存の向きと、英語と日本語の文言。動かす前のコードを調べる | 20 |

同じテストを値を変えて繰り返すものは、1 件と数える。乱数で多数の本文や操作を作って、いつも成り立つ性質を確かめるテストもある。

## コンポーネントテスト（UT）

| ID | 確かめること | 検証する仕様 | テストコード |
|---|---|---|---|
| UT-CLBOX | **クラスの箱の中の並び**<br>・種類・名前・属性・操作を上から並べ、間を線で区切る<br>・属性も操作もなくても、区切りの線を出す<br>・改行のある名前は、行の分だけ高くする | [SPEC-CLASS-001](traceability-matrix.ja.md#spec-class-001) | [class-box.test.ts](../../src/application/class-box.test.ts) |
| UT-CLMARK | **クラス図の線の先**<br>・… の先を、両端のそれぞれに付ける<br>・先の形に重ならないように、線を短くする | [SPEC-CLASS-002](traceability-matrix.ja.md#spec-class-002) | [route-path.test.ts](../../src/application/route-path.test.ts) |
| UT-CLSVG | **クラス図の SVG**<br>・箱の中の行・区切り・線の先・多重度を書く | [SPEC-CLASS-008](traceability-matrix.ja.md#spec-class-008) | [diagram-svg.test.ts](../../src/application/diagram-svg.test.ts) |
| UT-CLVIS | **属性と操作の、公開範囲・抽象・静的の記号**<br>・… の記号を読む<br>・… の公開範囲を … にする<br>・… の抽象・静的を … にする | [SPEC-CLASS-010](traceability-matrix.ja.md#spec-class-010) | [class-member.test.ts](../../src/domain/class-member.test.ts) |
| UT-DOC | **仕様書とマトリクスの中身**<br>・仕様ごとに、上位の要求・定数・種別・検証の方法をまとめる<br>・仕様とモジュールの交わる所に、実装とテストの数を書く<br>・英語でも、同じ中身を書く | [SPEC-ARCH-002](traceability-matrix.ja.md#spec-arch-002) | [documents.test.ts](../../tests/trace/documents.test.ts) |
| UT-EOL | **改行コードの維持**<br>・編集欄では \\n にそろえ、BOM を外す<br>・値を変えて繰り返す確認<br>・触っていなければ、元と完全に一致する<br>・何を書いても、本文は変わらない | [SPEC-FILE-002](traceability-matrix.ja.md#spec-file-002) | [line-endings.test.ts](../../src/application/line-endings.test.ts) |
| UT-ERBOX | **エンティティの箱の中の並び**<br>・書かれている列だけを、型・名前・キー・説明の順に並べる<br>・名前の下に、属性を 1 行ずつ、列の幅をそろえて並べる<br>・属性がなければ、名前だけの箱にする | [SPEC-ER-001](traceability-matrix.ja.md#spec-er-001) | [entity-box.test.ts](../../src/application/entity-box.test.ts) |
| UT-ERSVG | **ER 図の SVG**<br>・エンティティの名前と属性の表、線の両端の数の記号を書く | [SPEC-ER-001](traceability-matrix.ja.md#spec-er-001)<br>[SPEC-ER-002](traceability-matrix.ja.md#spec-er-002)<br>[SPEC-ER-008](traceability-matrix.ja.md#spec-er-008) | [diagram-svg.test.ts](../../src/application/diagram-svg.test.ts) |
| UT-FRAME | **動かしたときの枠**<br>・中身を動かすと、同じ余白で囲み直し、外の枠も広がる<br>・中身に関係のない移動では、変わらない<br>・中身を寄せても、題より狭くならない<br>・枠につないだ矢印も、動いた枠の縁に引き直す | [SPEC-VIEW-017](traceability-matrix.ja.md#spec-view-017) | [placement.test.ts](../../src/application/placement.test.ts) |
| UT-IMAGE | **画像のファイル名**<br>・値を変えて繰り返す確認 | [SPEC-EXPORT-001](traceability-matrix.ja.md#spec-export-001)<br>[SPEC-EXPORT-005](traceability-matrix.ja.md#spec-export-005)<br>[SPEC-VSC-009](traceability-matrix.ja.md#spec-vsc-009)<br>[SPEC-VSC-010](traceability-matrix.ja.md#spec-vsc-010) | [image-file.test.ts](../../src/application/image-file.test.ts) |
| UT-LANG | **言語を選ぶ**<br>・表示言語 … なら …<br>・組から選び、Mermaid が返す文は、そのまま出す | [SPEC-LANG-001](traceability-matrix.ja.md#spec-lang-001) | [text.test.ts](../../src/domain/text.test.ts) |
| UT-LINK | **図の画面と、外にある文書をつなぐ**<br>・始めると本文が届き、文書が変わると届き直す<br>・図からの書き換えは、画面ではすぐに、文書には届いたときに反映される<br>・返事を待たずに続けて書き換えても、すべて順に入る<br>・続けて届いた 2 つの書き換えを、1 つずつ順に行う<br>・先に本文が変わっていたら、古い位置で書き換えずに断る<br>・書き換えられない文書なら、断って元の本文に戻す<br>・書き換えた直後の保存は、書き換えの後に行う<br>・書き換えた直後に元に戻すと、書き換えの後に行う<br>・画像の保存先を選んでいる間も、書き換えは待たせない<br>・コードと図の編集がどう重なっても、最後は同じ本文になり、図の書き換えは狙った本文にだけ入る<br>・… 文字目を、行と桁にする | [SPEC-VSC-008](traceability-matrix.ja.md#spec-vsc-008) | [document-link.test.ts](../../src/application/document-link.test.ts) |
| UT-MDBLOCK | **Markdown の中の mermaid のブロックを探す**<br>・mermaid のブロックだけを、開く行と一緒に返す。ほかの言語や、コードの中の ``` は数えない<br>・字下げしたブロックと、箇条書きの中のブロックは、字下げを外して読む<br>・閉じていないブロックは、文書の終わりまで<br>・行を指すと、その行を含むブロックを返す。外なら null | [SPEC-VSC-014](traceability-matrix.ja.md#spec-vsc-014) | [markdown-block.test.ts](../../src/application/markdown-block.test.ts) |
| UT-MDEDIT | **図からの書き換えを、Markdown のブロックの中に戻す**<br>・値を変えて繰り返す確認<br>・最後の改行まで消しても、閉じる行は別の行に残る<br>・どう書き換えても、ブロックの外は変わらず、中は書き換えたとおりになる | [SPEC-VSC-015](traceability-matrix.ja.md#spec-vsc-015) | [markdown-block.test.ts](../../src/application/markdown-block.test.ts) |
| UT-MDLINK | **図の画面を、Markdown の 1 つのブロックにつなぐ**<br>・選んだブロックの中だけを見せ、書き換える。ほかは変わらない<br>・前に行が増えても、同じブロックを追いかける<br>・ブロックが消えたら、書き換えずに理由を出す。図は前のまま<br>・別のブロックに切り替えられる<br>・保存・元に戻す・やり直し・画像は、Markdown の文書のものを使う | [SPEC-VSC-015](traceability-matrix.ja.md#spec-vsc-015)<br>[SPEC-VSC-016](traceability-matrix.ja.md#spec-vsc-016)<br>[SPEC-VSC-017](traceability-matrix.ja.md#spec-vsc-017) | [markdown-link.test.ts](../../src/application/markdown-link.test.ts) |
| UT-MDTRACK | **本文が変わっても、同じブロックを追いかける**<br>・値を変えて繰り返す確認 | [SPEC-VSC-016](traceability-matrix.ja.md#spec-vsc-016) | [markdown-block.test.ts](../../src/application/markdown-block.test.ts) |
| UT-MIDDLE | **線の中ほど**<br>・長さの半分の点を返す<br>・長さがなくても失敗しない | [SPEC-VIEW-008](traceability-matrix.ja.md#spec-view-008) | [route-path.test.ts](../../src/application/route-path.test.ts) |
| UT-NOTE | **まだ正確に表示できない要素**<br>・なければ空<br>・ほかの形・ほかの線を知らせる | [SPEC-VIEW-013](traceability-matrix.ja.md#spec-view-013) | [diagram-view.test.ts](../../src/application/diagram-view.test.ts) |
| UT-NOTEWRAP | **長いメモの折り返し**<br>・… を … にする | [SPEC-NOTE-001](traceability-matrix.ja.md#spec-note-001) | [note.test.ts](../../src/adapters/note.test.ts) |
| UT-PAGE | **文書をサイトのページにする**<br>・…へのリンクを、サイトで開ける先にする<br>・図を描き、見出しから目次を作る | [SPEC-ARCH-003](traceability-matrix.ja.md#spec-arch-003) | [pages.test.ts](../../tests/trace/pages.test.ts) |
| UT-PAGELANG | **文書の言語を切り替える**<br>・英語のページから、同じページの日本語版へ移れる<br>・日本語のページからも戻れ、文書の間のリンクは同じ言語の中でつながる | [SPEC-LANG-004](traceability-matrix.ja.md#spec-lang-004) | [pages.test.ts](../../tests/trace/pages.test.ts) |
| UT-PATH | **折れ線を、角の丸い線にする**<br>・2 点なら直線<br>・途中の点は、角だけを丸める<br>・短い線では、となりの角と重ならない<br>・滑らかな線では、途中の点を曲線の制御点にする<br>・矢印の先を付ける線は、先の分だけ短くする<br>・点がなければ空 | [SPEC-VIEW-008](traceability-matrix.ja.md#spec-view-008) | [route-path.test.ts](../../src/application/route-path.test.ts) |
| UT-PLACE | **決めた位置への配置**<br>・決めた位置がなければ、自動配置のまま<br>・決めたノードだけが動き、関係のない矢印は変わらない<br>・動いたノードの矢印は、両端のノードの辺を結び、文字は線の中ほどに置く<br>・両端が同じだけ動いたら、線の形を保つ<br>・ひし形では、外枠ではなく辺で止まる<br>・丸では、外枠ではなく縁で止まる<br>・同じ組を結ぶ矢印は、向きが逆でも重ならない<br>・ぴったり重ねても、計算できない値にならない | [SPEC-MOVE-002](traceability-matrix.ja.md#spec-move-002)<br>[SPEC-MOVE-003](traceability-matrix.ja.md#spec-move-003) | [placement.test.ts](../../src/application/placement.test.ts) |
| UT-PROBLEMS | **コードに出す誤り**<br>・正しい本文には、何も出さない<br>・誤りの場所を、行と桁で返す<br>・CRLF のファイルでも、場所がずれない<br>・値を変えて繰り返す確認<br>・書き始める前の本文 … には、何も出さない<br>・扱えない種類の図 … は、誤りとはせず、1 つだけ知らせる | [SPEC-VSC-011](traceability-matrix.ja.md#spec-vsc-011)<br>[SPEC-VSC-012](traceability-matrix.ja.md#spec-vsc-012) | [code-problems.test.ts](../../src/application/code-problems.test.ts) |
| UT-SQACT | **活性の帯**<br>・… の帯の数・重なり・持ち主が、本物の Mermaid と同じになる<br>・始めたメッセージの線から、終えたメッセージの線まで伸びる<br>・矢印は、帯の縁につながる<br>・すぐに終わる活性も、見える長さにする<br>・SVG に帯を描く | [SPEC-SEQ-010](traceability-matrix.ja.md#spec-seq-010) | [sequence-layout.test.ts](../../src/application/sequence-layout.test.ts) |
| UT-SQCOLOR | **シーケンス図の参加者の色**<br>・箱・人・データベースの塗りと線が、色が一巡した後も本物の Mermaid と同じになる<br>・入れ子と明示的な活性の帯の色が本物の Mermaid と同じになる | [SPEC-SEQ-014](traceability-matrix.ja.md#spec-seq-014) | [sequence-layout.test.ts](../../src/application/sequence-layout.test.ts) |
| UT-SQFRAME | **シーケンス図の枠**<br>・… の枠の種類・題・区切りが、本物の Mermaid と同じになる<br>・枠は中のメッセージだけを囲み、内側の枠は外側より小さい<br>・題の行は、メッセージの文字と重ならない<br>・長い題と、深い入れ子でも、枠が図からはみ出さない<br>・SVG に、枠・区切り・題と、rect の色を描く<br>・色として読めない文字は、SVG に入れない | [SPEC-SEQ-012](traceability-matrix.ja.md#spec-seq-012) | [sequence-layout.test.ts](../../src/application/sequence-layout.test.ts) |
| UT-SQLAYOUT | **シーケンス図の配置**<br>・参加者を左から順に、重ねずに並べる<br>・メッセージを上から順に、文字が重ならないように並べる<br>・長い文字は、両端の線の間に収まる<br>・SVG に、縦の線と、線の種類を描く | [SPEC-SEQ-002](traceability-matrix.ja.md#spec-seq-002) | [sequence-layout.test.ts](../../src/application/sequence-layout.test.ts) |
| UT-SQNUM | **番号の丸**<br>・続けて送っても、丸どうしと、参加者の箱に重ならない<br>・SVG に、丸と番号を描き、画像の中に収める<br>・桁が多いほど、文字を小さくする | [SPEC-SEQ-009](traceability-matrix.ja.md#spec-seq-009) | [sequence-layout.test.ts](../../src/application/sequence-layout.test.ts) |
| UT-SVG | **見たままの SVG**<br>・図がちょうど収まる大きさに、余白を付ける<br>・はみ出した線と文字も収める<br>・端数のある位置でも、欠けない整数の大きさにする<br>・形ごとに描き分ける<br>・記号を、壊れない形で書く<br>・XML に書けない文字を除く<br>・改行を、行に分けて書く<br>・矢印の先と、点線を付ける<br>・枠と題を、ノードより後ろに描き、はみ出さないようにする<br>・ノードがなければ、大きさのない図にしない | [SPEC-EXPORT-001](traceability-matrix.ja.md#spec-export-001) | [diagram-svg.test.ts](../../src/application/diagram-svg.test.ts) |
| UT-TRACE | **要求・仕様・テストのつながりの検査**<br>・そろっていれば、何も言わない<br>・…を見つける<br>・ブラウザのテストの番号が重なっていれば見つける<br>・まだ作っていない仕様には、実装もテストも求めない<br>・制約には、実装の印を求めない<br>・印を、すぐ後ろの宣言と結び付ける | [SPEC-ARCH-002](traceability-matrix.ja.md#spec-arch-002) | [trace.test.ts](../../tests/trace/trace.test.ts) |
| UT-VIEW | **本文の変化と図の状態**<br>・正しい本文なら、その図を出す<br>・誤りがある間は、直近の正しい図を残し、誤りも返す<br>・誤りを直すと、新しい図に替わる<br>・警告だけなら、図を替える<br>・最初から誤りがあるときは、読めた部分を出す | [SPEC-VIEW-011](traceability-matrix.ja.md#spec-view-011) | [diagram-view.test.ts](../../src/application/diagram-view.test.ts) |
| UT-WORDS | **文書の英語と日本語**<br>・組になった文から、片方の言語を選ぶ<br>・…を見つける<br>・そろっていれば、何も言わない<br>・テストの名前を英語にし、訳のないものと、使わない訳を見つける<br>・値の入る場所の記号を、名前から除く<br>・英語版と日本語版で、見出し・表・箇条書き・図の並びが違う場所を見つける<br>・切り替えの「日本語」は、英語版に残っていてよい | [SPEC-LANG-005](traceability-matrix.ja.md#spec-lang-005) | [languages.test.ts](../../tests/trace/languages.test.ts) |

## コンポーネント統合テスト（IT）

| ID | 確かめること | 検証する仕様 | テストコード |
|---|---|---|---|
| IT-ADD | **ノードを足す**<br>・… は … と書く<br>・値を変えて繰り返す確認<br>・記号を含むラベルは、引用符で囲む<br>・… は断る | [SPEC-EDIT-005](traceability-matrix.ja.md#spec-edit-005) | [add-connect.test.ts](../../src/adapters/add-connect.test.ts) |
| IT-APPEND | **足した後の本文の性質**<br>・もとの図はそのままで、足したものだけが最後に増える | [SPEC-EDIT-005](traceability-matrix.ja.md#spec-edit-005)<br>[SPEC-EDIT-007](traceability-matrix.ja.md#spec-edit-007) | [add-connect.test.ts](../../src/adapters/add-connect.test.ts) |
| IT-BLOCKEDIT | **ブロック図を書き換える**<br>・引用符と改行のある文字を読み戻し、ほかの行には触れない<br>・点線の文字を付け外ししても、矢印の有無が変わらない<br>・枠の題を変えても、幅・中の文字・コメントを保つ<br>・箱を消しても、別の箱の色の指定は残る<br>・箱を内外に足し、つなぎ、線の文字を付け外しする<br>・削除した箱につながる線だけを消し、線だけの削除もできる<br>・空きとの入れ替え、列数と幅の追加で、改行とコメントを保つ<br>・危険な書き換えは理由を返し、読み直して意図しない変更を検出する<br>・文字・幅・順番・列数の指定だけを変える | [SPEC-BLOCK-003](traceability-matrix.ja.md#spec-block-003)<br>[SPEC-BLOCK-004](traceability-matrix.ja.md#spec-block-004)<br>[SPEC-BLOCK-005](traceability-matrix.ja.md#spec-block-005)<br>[SPEC-BLOCK-006](traceability-matrix.ja.md#spec-block-006) | [block.test.ts](../../src/adapters/block.test.ts) |
| IT-BLOCKREAD | **ブロック図を読む**<br>・自分への線と隣の箱を飛び越す線の文字を箱の外に置く<br>・線の種類と文字を読み、色や未対応の形を知らせる<br>・列数・幅・空きに合わせて、入れ子の箱と線を並べる | [SPEC-BLOCK-001](traceability-matrix.ja.md#spec-block-001)<br>[SPEC-BLOCK-002](traceability-matrix.ja.md#spec-block-002)<br>[SPEC-BLOCK-007](traceability-matrix.ja.md#spec-block-007) | [block.test.ts](../../src/adapters/block.test.ts) |
| IT-CLANY | **どんなクラス図でも、操作したところだけが変わる**<br>・書き換えた本文を読み直すと、操作で決まる図と一致する | [SPEC-CLASS-006](traceability-matrix.ja.md#spec-class-006) | [class-diagram.test.ts](../../src/adapters/class-diagram.test.ts) |
| IT-CLDECOR | **種類・型引数・多重度を、図から変える**<br>・… の種類を「…」にする<br>・本体の中の種類は、空白や / を含めて書き換えられる<br>・変えずに閉じると、決まりに合わない種類でも、何も書き換えない<br>・文の形の種類は、1 語に限る<br>・… の型引数を「…」にする<br>・線の両端の多重度を付け、変え、外す | [SPEC-CLASS-011](traceability-matrix.ja.md#spec-class-011) | [class-diagram.test.ts](../../src/adapters/class-diagram.test.ts) |
| IT-CLEDIT | **クラス図を、図から足して変える**<br>・クラスを足し、つなぐ<br>・… のクラスの表示名を変える<br>・線の文字を付け、変え、消す<br>・線を … に変える<br>・線の種類を変えても、もとの向きを保つ<br>・線の記号が、となりの名前とくっつかないようにする<br>・表示名と線の文字は、記号を含んでいても、そのまま図に出る | [SPEC-CLASS-003](traceability-matrix.ja.md#spec-class-003)<br>[SPEC-CLASS-004](traceability-matrix.ja.md#spec-class-004) | [class-diagram.test.ts](../../src/adapters/class-diagram.test.ts) |
| IT-CLHIDE | **クラス図の、まだ出せないもの**<br>・丸で書くインターフェースを知らせる | [SPEC-CLASS-007](traceability-matrix.ja.md#spec-class-007) | [class-diagram.test.ts](../../src/adapters/class-diagram.test.ts) |
| IT-CLLAYOUT | **クラス図の配置**<br>・先の形と多重度の場所を空け、多重度を端の近くに置く<br>・namespace の枠は、中のクラスを囲む | [SPEC-CLASS-002](traceability-matrix.ja.md#spec-class-002) | [mermaid-layout.test.ts](../../src/adapters/mermaid-layout.test.ts) |
| IT-CLMEMBER | **属性と操作を、図から足し、変え、消す**<br>・属性と操作に、書いた行と ID がある<br>・… のクラスに属性を足す<br>・書いてある場所で、属性と操作を変える<br>・書いてある場所から、属性と操作を消す<br>・クラスと一緒に選んだ属性も、クラスごと消す<br>・同じ種類の中で、並び順を変える | [SPEC-CLASS-009](traceability-matrix.ja.md#spec-class-009) | [class-diagram.test.ts](../../src/adapters/class-diagram.test.ts) |
| IT-CLREAD | **クラス図を読む**<br>・名前・種類・属性・操作を読む<br>・… の線と、両端の形を読む<br>・多重度と、線の文字を読む<br>・namespace を、同じ名前のクラスと区別して枠にする | [SPEC-CLASS-001](traceability-matrix.ja.md#spec-class-001)<br>[SPEC-CLASS-002](traceability-matrix.ja.md#spec-class-002) | [class-diagram.test.ts](../../src/adapters/class-diagram.test.ts) |
| IT-CLREFUSE | **クラス図で、できないこと**<br>・… は、理由を返す<br>・操作したところ以外も変わった図は、見分ける<br>・属性の行に書くと、ほかの意味になる文字は、断る<br>・誤りのある本文を、誤りと判断する | [SPEC-CLASS-006](traceability-matrix.ja.md#spec-class-006) | [class-diagram.test.ts](../../src/adapters/class-diagram.test.ts) |
| IT-CLREMOVE | **クラス図から消す**<br>・クラスを消すと、線・属性・種類・メモ・色の指定も消し、つながっていたクラスは残す<br>・線を消しても、両端のクラスは残す<br>・中のクラスがなくなった namespace は、一緒に消す<br>・丸で書いたインターフェースを消しても、相手のクラスは残す | [SPEC-CLASS-005](traceability-matrix.ja.md#spec-class-005) | [class-diagram.test.ts](../../src/adapters/class-diagram.test.ts) |
| IT-CONNECT | **ノードをつなぐ**<br>・矢印を 1 行足す<br>・矢印の番号で決まる書式が、ずれない<br>・… へは断る | [SPEC-EDIT-007](traceability-matrix.ja.md#spec-edit-007) | [add-connect.test.ts](../../src/adapters/add-connect.test.ts) |
| IT-CONTAINEREDIT | **C4 コンテナ図を書き換える**<br>・位置引数と名前付き引数の値だけを変える<br>・省かれた技術と説明を足し、引用符と改行を読み戻す<br>・選んだ関係の文字だけを変え、技術を残す<br>・境界の内外に足してつなぎ、要素とその関係だけを消す<br>・省略された関係を知らせ、見えない参照を残す削除を断る<br>・両端の色の指定を残して関係だけを消せる<br>・入れ子の境界を保ち、同じ二つの要素を結ぶ関係を区別する<br>・重複した定義や参照の残る削除を断り、変更対象外の差を検出する | [SPEC-C4-003](traceability-matrix.ja.md#spec-c4-003)<br>[SPEC-C4-004](traceability-matrix.ja.md#spec-c4-004)<br>[SPEC-C4-005](traceability-matrix.ja.md#spec-c4-005)<br>[SPEC-C4-006](traceability-matrix.ja.md#spec-c4-006) | [c4.test.ts](../../src/adapters/c4.test.ts) |
| IT-CONTAINERREAD | **C4 コンテナ図を読む**<br>・外部の人・システム・コンテナ・データベース・キューと境界内の所属を読む<br>・境界と技術・説明を含めて SVG に書き出す<br>・色や配置の指定を省くときに知らせる | [SPEC-C4-001](traceability-matrix.ja.md#spec-c4-001)<br>[SPEC-C4-002](traceability-matrix.ja.md#spec-c4-002)<br>[SPEC-C4-007](traceability-matrix.ja.md#spec-c4-007)<br>[SPEC-C4-008](traceability-matrix.ja.md#spec-c4-008) | [c4.test.ts](../../src/adapters/c4.test.ts) |
| IT-DELETE | **矢印を消す**<br>・値を変えて繰り返す確認<br>・linkStyle の番号を合わせ、指す矢印がなくなれば消す<br>・サブグラフの中では、ノードが枠から外れないように残す<br>・… は断る | [SPEC-EDIT-010](traceability-matrix.ja.md#spec-edit-010) | [remove.test.ts](../../src/adapters/remove.test.ts) |
| IT-DELETE | **ノードを消す**<br>・値を変えて繰り返す確認<br>・CRLF を保つ<br>・ないノードとサブグラフは断る | [SPEC-EDIT-010](traceability-matrix.ja.md#spec-edit-010)<br>[SPEC-MOVE-006](traceability-matrix.ja.md#spec-move-006) | [remove.test.ts](../../src/adapters/remove.test.ts) |
| IT-DELETE | **消したときの性質**<br>・消したもの以外は、色や枠も含めて変わらない | [SPEC-EDIT-010](traceability-matrix.ja.md#spec-edit-010) | [remove.test.ts](../../src/adapters/remove.test.ts) |
| IT-EDGE | **矢印のラベルの書き換え**<br>・値を変えて繰り返す確認<br>・続けて書いた矢印のうち、指定したものだけを変える<br>・… は、理由を出して断る<br>・どんな文字を入れても読み戻せ、消せば矢印だけが残り、ほかは変わらない | [SPEC-EDIT-004](traceability-matrix.ja.md#spec-edit-004)<br>[SPEC-EDIT-013](traceability-matrix.ja.md#spec-edit-013) | [relabel-edge.test.ts](../../src/adapters/relabel-edge.test.ts) |
| IT-ERANY | **どんな ER 図でも、操作したところだけが変わる**<br>・書き換えた本文を読み直すと、操作で決まる図と一致する | [SPEC-ER-006](traceability-matrix.ja.md#spec-er-006) | [er-diagram.test.ts](../../src/adapters/er-diagram.test.ts) |
| IT-ERATTR | **ER 図の属性行を図から編集する**<br>・属性の原文と位置を読み、選んだ行だけを変える<br>・既存の表・表示名だけの箱・関係にだけ書いた箱に属性を足す<br>・行を入れ替えても字下げとコメントを残し、属性だけを複数消せる<br>・分けて書いた同名の属性と一行の表を区別する<br>・説明の波かっこを保ち、複数行にまたがる属性の削除を断る<br>・空欄や複数行を断り、別の属性・関係・色の変化を見逃さない | [SPEC-ER-009](traceability-matrix.ja.md#spec-er-009)<br>[SPEC-ER-010](traceability-matrix.ja.md#spec-er-010)<br>[SPEC-ER-006](traceability-matrix.ja.md#spec-er-006) | [er-diagram.test.ts](../../src/adapters/er-diagram.test.ts) |
| IT-EREDIT | **ER 図を、図から足して変える**<br>・エンティティを足し、つなぐ<br>・… のエンティティの表示名を変える<br>・線の文字を変え、消す<br>・両端の数と線を … に変える<br>・言葉で書いた線も、記号にして変える<br>・表示名と線の文字は、記号を含んでいても、そのまま図に出る | [SPEC-ER-003](traceability-matrix.ja.md#spec-er-003)<br>[SPEC-ER-004](traceability-matrix.ja.md#spec-er-004) | [er-diagram.test.ts](../../src/adapters/er-diagram.test.ts) |
| IT-ERHIDE | **ER 図の、まだ出せないもの**<br>・subgraph につないだ線を知らせる | [SPEC-ER-007](traceability-matrix.ja.md#spec-er-007) | [er-diagram.test.ts](../../src/adapters/er-diagram.test.ts) |
| IT-ERREAD | **ER 図を読む**<br>・エンティティの名前と、属性の表を読む<br>・… の線と、両端の数を読む<br>・線の文字を読む<br>・subgraph を枠にする | [SPEC-ER-001](traceability-matrix.ja.md#spec-er-001)<br>[SPEC-ER-002](traceability-matrix.ja.md#spec-er-002) | [er-diagram.test.ts](../../src/adapters/er-diagram.test.ts) |
| IT-ERREFUSE | **ER 図で、できないこと**<br>・… は、理由を返す<br>・操作したところ以外も変わった図は、見分ける<br>・誤りのある本文を、誤りと判断する | [SPEC-ER-006](traceability-matrix.ja.md#spec-er-006) | [er-diagram.test.ts](../../src/adapters/er-diagram.test.ts) |
| IT-ERREMOVE | **ER 図から消す**<br>・エンティティを消すと、線と色の指定も消し、つながっていたエンティティは残す<br>・線を消しても、両端のエンティティは残す<br>・色の指定より前に現れなくなるエンティティは、名前を残す<br>・中のエンティティがなくなった subgraph は、一緒に消す | [SPEC-ER-005](traceability-matrix.ja.md#spec-er-005) | [er-diagram.test.ts](../../src/adapters/er-diagram.test.ts) |
| IT-FRAME | **枠の配置**<br>・枠は、中のノードと中の枠と題を囲み、外のノードを囲まない<br>・枠の中だけの向きに並ぶ<br>・枠につないだ矢印は、枠の縁で止まる<br>・… でも失敗しない | [SPEC-VIEW-016](traceability-matrix.ja.md#spec-view-016) | [mermaid-layout.test.ts](../../src/adapters/mermaid-layout.test.ts) |
| IT-GADATE | **タスクの始まりと長さを変える**<br>・長さで書いたタスクは、始まりの日だけを書き換える<br>・終わりの日で書いたタスクは、両方の日を書き換える<br>・始まりを書いていないタスクには、始まりの日を書き足す<br>・after で決めた始まりと、until で決めた終わりは変えられない<br>・長さは、もとの単位で書く<br>・長さを 0 にはできない<br>・休みの日を数えずに、引いた所までの長さにする<br>・終わりの日を含む書き方では、その日までにする<br>・ほかの日付の書式と時刻も、書いてあるとおりの書式で書く<br>・書けない日付の書式なら、理由を出す<br>・書式のない本文でも、日付を書き換えられる | [SPEC-GANTT-004](traceability-matrix.ja.md#spec-gantt-004)<br>[SPEC-GANTT-006](traceability-matrix.ja.md#spec-gantt-006) | [gantt.test.ts](../../src/adapters/gantt.test.ts) |
| IT-GADRAW | **ガントチャートを本物の Mermaid で描く**<br>・記号を入れた名前が、そのまま描かれる | [SPEC-GANTT-008](traceability-matrix.ja.md#spec-gantt-008) | [gantt.test.ts](../../src/adapters/gantt.test.ts) |
| IT-GALAYOUT | **ガントチャートを並べる**<br>・棒の幅は長さに比例し、行は重ならない<br>・横に引いた分を、日付だけの図では 1 日ずつにする<br>・タスクが 1 つの時刻だけでも、場所が決まる<br>・SVG に、棒と日付と区分を書き出す | [SPEC-GANTT-001](traceability-matrix.ja.md#spec-gantt-001) | [gantt.test.ts](../../src/adapters/gantt.test.ts) |
| IT-GANOTE | **ガントチャートの、まだ出せないもの**<br>・詰めた表示・リンク・今日の線の見た目を知らせる | [SPEC-GANTT-007](traceability-matrix.ja.md#spec-gantt-007) | [gantt.test.ts](../../src/adapters/gantt.test.ts) |
| IT-GAPROP | **どんなガントチャートでも、操作したところだけが変わる**<br>・書き換えるか、理由を出すかのどちらかになる<br>・順番で決まる ID の指す先が変わる書き換えは、見つけて断る | [SPEC-GANTT-006](traceability-matrix.ja.md#spec-gantt-006) | [gantt.test.ts](../../src/adapters/gantt.test.ts) |
| IT-GAREAD | **ガントチャートを読む**<br>・タスクの日付と、区分と、印を読む<br>・区切りの点と縦の線は、別の形にする<br>・見出しだけの本文は、誤りにしない<br>・読めない日付は、誤りとして場所と一緒に出す<br>・前のタスクを動かすと、after のタスクも動く<br>・done・active・crit の見た目は、どれも違う | [SPEC-GANTT-001](traceability-matrix.ja.md#spec-gantt-001)<br>[SPEC-GANTT-002](traceability-matrix.ja.md#spec-gantt-002)<br>[SPEC-GANTT-005](traceability-matrix.ja.md#spec-gantt-005) | [gantt.test.ts](../../src/adapters/gantt.test.ts) |
| IT-GATASK | **タスクを足し、変え、消し、並べ替える**<br>・選んだタスクの次に、その終わりの日から 1 日のタスクを足す<br>・選んでいなければ、最後に足す<br>・タスクのない図にも足せる<br>・名前だけを変える<br>・空の名前にはできない<br>・タスクを消す<br>・after や click が指すタスクは消せない<br>・となりのタスクと入れ替える<br>・区分の境目をこえて、となりの区分へ移す<br>・端のタスクは、それより先へは動かない<br>・始まりの日のないタスクは、いちばん上にはできない<br>・1 行に 2 つ書いたタスクは、動かさない | [SPEC-GANTT-003](traceability-matrix.ja.md#spec-gantt-003) | [gantt.test.ts](../../src/adapters/gantt.test.ts) |
| IT-GROUP | **枠で囲む、外す、題を変える、中に足す**<br>・フローチャートのノードを、新しいサブグラフで囲む<br>・状態を、新しい入れ子の状態で囲む<br>・…の中でも、囲める<br>・…で囲んで外すと、もとの本文に戻る<br>・サブグラフだけを外し、向きの指定と色も消して、中身と字下げを戻す<br>・入れ子の状態だけを外し、題の行も消して、開始は外側の開始にする<br>・内側の枠は残して、外側だけを外す<br>・題を変える（…）<br>・別の行に書いた状態の題は、その行を変える<br>・枠の中に、ノードと状態を足す | [SPEC-GROUP-001](traceability-matrix.ja.md#spec-group-001)<br>[SPEC-GROUP-002](traceability-matrix.ja.md#spec-group-002)<br>[SPEC-GROUP-003](traceability-matrix.ja.md#spec-group-003)<br>[SPEC-GROUP-004](traceability-matrix.ja.md#spec-group-004) | [group-edit.test.ts](../../src/adapters/group-edit.test.ts) |
| IT-GROUPNO | **枠についての、できない操作**<br>・…ときは、理由を返す<br>・書き換えた本文を読み直すと、操作で決まる図と一致する | [SPEC-GROUP-005](traceability-matrix.ja.md#spec-group-005) | [group-edit.test.ts](../../src/adapters/group-edit.test.ts) |
| IT-ID | **新しいノードの ID**<br>・… では … | [SPEC-EDIT-006](traceability-matrix.ja.md#spec-edit-006) | [add-connect.test.ts](../../src/adapters/add-connect.test.ts) |
| IT-JOURNEYEDIT | **ユーザージャーニーを書き換える**<br>・見出しだけの本文や選んだ作業の後ろに点数 3 の作業を足す<br>・同名の作業を入れ替え、場面の境を越えて動かせる<br>・複数の作業を消しても CRLF とコメントを残す<br>・名前に含むカンマを別の人と取り違えない<br>・人の欄を足し、空にすると区切りごと外す<br>・余白と区切りを保ち、名前に含む記号を読み戻せる<br>・危険な変更は理由を返し、ほかの場面の変化を検出する<br>・選んだ作業の名前・点数・関わる人だけを変える | [SPEC-JOURNEY-003](traceability-matrix.ja.md#spec-journey-003)<br>[SPEC-JOURNEY-004](traceability-matrix.ja.md#spec-journey-004)<br>[SPEC-JOURNEY-005](traceability-matrix.ja.md#spec-journey-005)<br>[SPEC-JOURNEY-006](traceability-matrix.ja.md#spec-journey-006) | [journey.test.ts](../../src/adapters/journey.test.ts) |
| IT-JOURNEYREAD | **ユーザージャーニーを読む**<br>・点数の範囲外・余分な欄・読み上げ用の説明を知らせる<br>・題・場面・作業・点数・関わる人を順に読む | [SPEC-JOURNEY-001](traceability-matrix.ja.md#spec-journey-001)<br>[SPEC-JOURNEY-007](traceability-matrix.ja.md#spec-journey-007) | [journey.test.ts](../../src/adapters/journey.test.ts) |
| IT-JOURNEYVIEW | **ユーザージャーニーの配置と画像**<br>・点数が高いほど顔を上に置き、同名の場面を分けて SVG に書き出す | [SPEC-JOURNEY-002](traceability-matrix.ja.md#spec-journey-002)<br>[SPEC-JOURNEY-008](traceability-matrix.ja.md#spec-journey-008) | [journey.test.ts](../../src/adapters/journey.test.ts) |
| IT-LAYOUT | **自動配置**<br>・… の向きに並ぶ<br>・ノードは重ならず、渡した大きさのままになる<br>・同じ組の矢印と、自分に戻る矢印にも、別々の線を引く<br>・ラベルのある矢印だけ、ラベルの位置を返す<br>・ひし形につなぐ線は、外枠ではなく辺で止まる<br>・丸につなぐ線は、外枠ではなく縁で止まる<br>・長く書いた矢印は、その分だけ離す<br>・空の図でも失敗しない | [SPEC-VIEW-006](traceability-matrix.ja.md#spec-view-006)<br>[SPEC-VIEW-007](traceability-matrix.ja.md#spec-view-007) | [mermaid-layout.test.ts](../../src/adapters/mermaid-layout.test.ts) |
| IT-MMADD | **枝を足す**<br>・子は、いちばん下の子の後ろに、同じ字下げで足す<br>・子がなければ、本文の字下げの幅で 1 段深くする<br>・となりの枝は、下の枝の後ろに、同じ字下げで足す<br>・そのまま書けない文字は、四角の中に引用符で書く<br>・何もなければ、根を足す<br>・根のとなりや、ほかに根がある本文には足せない | [SPEC-MIND-002](traceability-matrix.ja.md#spec-mind-002)<br>[SPEC-MIND-006](traceability-matrix.ja.md#spec-mind-006) | [mindmap.test.ts](../../src/adapters/mindmap.test.ts) |
| IT-MMANY | **どんなマインドマップでも、操作したところだけが変わる**<br>・書き換えた本文を読み直すと、操作で決まる図と一致する | [SPEC-MIND-006](traceability-matrix.ja.md#spec-mind-006) | [mindmap.test.ts](../../src/adapters/mindmap.test.ts) |
| IT-MMHIDE | **マインドマップの、まだ出せないもの**<br>・アイコン・雲などの形・Markdown を知らせる | [SPEC-MIND-007](traceability-matrix.ja.md#spec-mind-007) | [mindmap.test.ts](../../src/adapters/mindmap.test.ts) |
| IT-MMMOVE | **枝を移す**<br>・下の枝と一緒に、新しい親のいちばん下の子にする<br>・線を引くと、引いた先の枝を、引いた元の枝の下へ移す<br>・アイコンとコメントも一緒に移す<br>・根や、自分の下へは移せない<br>・今の親へ移しても、何も変えない | [SPEC-MIND-004](traceability-matrix.ja.md#spec-mind-004)<br>[SPEC-MIND-006](traceability-matrix.ja.md#spec-mind-006) | [mindmap.test.ts](../../src/adapters/mindmap.test.ts) |
| IT-MMREAD | **マインドマップを読む**<br>・根と枝を、形と親子と一緒に読む<br>・同じ名前の枝は、別の枝として読む<br>・見出しだけの本文は、誤りにしない | [SPEC-MIND-001](traceability-matrix.ja.md#spec-mind-001) | [mindmap.test.ts](../../src/adapters/mindmap.test.ts) |
| IT-MMREMOVE | **枝を消す**<br>・下の枝も一緒に消す<br>・根は消せない<br>・線だけは消せない | [SPEC-MIND-005](traceability-matrix.ja.md#spec-mind-005)<br>[SPEC-MIND-006](traceability-matrix.ja.md#spec-mind-006) | [mindmap.test.ts](../../src/adapters/mindmap.test.ts) |
| IT-MMRENAME | **枝の文字を変える**<br>・形の中の文字だけを書き換える<br>・形のない枝は、そのまま書ければそのまま、書けなければ四角にする<br>・空にはできない | [SPEC-MIND-003](traceability-matrix.ja.md#spec-mind-003)<br>[SPEC-MIND-006](traceability-matrix.ja.md#spec-mind-006) | [mindmap.test.ts](../../src/adapters/mindmap.test.ts) |
| IT-MOVE | **ノードを動かす**<br>・値を変えて繰り返す確認<br>・整数に丸め、負の値は 0 にする（Mermaid は負の位置を無視する）<br>・同じ位置なら何も変えない<br>・… は断る<br>・形だけの指定があるノードも動かせる | [SPEC-MOVE-001](traceability-matrix.ja.md#spec-move-001) | [move-node.test.ts](../../src/adapters/move-node.test.ts) |
| IT-MOVE | **動かしたときの性質**<br>・動かしたノードの位置だけが変わり、戻すと位置だけがなくなる | [SPEC-MOVE-001](traceability-matrix.ja.md#spec-move-001)<br>[SPEC-MOVE-005](traceability-matrix.ja.md#spec-move-005) | [move-node.test.ts](../../src/adapters/move-node.test.ts) |
| IT-NOTE | **メモを読み取る**<br>・状態遷移図の、1 行と複数行のメモを読む<br>・枠の中の状態のメモは、同じ枠に入る<br>・シーケンス図のメモを、付いた参加者と一緒に読む<br>・クラス図の、クラスへのメモと全体へのメモを読む | [SPEC-NOTE-001](traceability-matrix.ja.md#spec-note-001) | [note.test.ts](../../src/adapters/note.test.ts) |
| IT-NOTEEDIT | **メモを足し、変え、消す**<br>・…に、メモを足す<br>・枠の中の状態にも、枠にも、メモを足せる<br>・メッセージのすぐ下に、両方の参加者にかかるメモを足し、その ID を返す<br>・…の文字を、書き方を保って変える<br>・改行コードが CRLF でも、同じように変える<br>・複数行のメモの終わりと読まれる文字も、そのまま出るように書く<br>・変わっていなければ、書き換えない<br>・メモだけを消す。メモにしか現れない相手は残す | [SPEC-NOTE-002](traceability-matrix.ja.md#spec-note-002)<br>[SPEC-NOTE-003](traceability-matrix.ja.md#spec-note-003)<br>[SPEC-NOTE-004](traceability-matrix.ja.md#spec-note-004) | [note.test.ts](../../src/adapters/note.test.ts) |
| IT-NOTENO | **安全に書き換えられないメモは、理由を出す**<br>・…メモの文字は変えない<br>・空の文字、本文にない相手やメモ、フローチャートは断る | [SPEC-NOTE-005](traceability-matrix.ja.md#spec-note-005) | [note.test.ts](../../src/adapters/note.test.ts) |
| IT-NOTEPBT | **どんな本文でも、操作したメモだけが変わる**<br>・書き換えた本文を読み直すと、操作で決まる図と一致する | [SPEC-NOTE-002](traceability-matrix.ja.md#spec-note-002)<br>[SPEC-NOTE-003](traceability-matrix.ja.md#spec-note-003)<br>[SPEC-NOTE-004](traceability-matrix.ja.md#spec-note-004)<br>[SPEC-NOTE-005](traceability-matrix.ja.md#spec-note-005) | [note.test.ts](../../src/adapters/note.test.ts) |
| IT-NOTEVIEW | **メモの置き場所と、書き出し**<br>・状態のメモを、書いた側に応じて流れの前か後に置き、点線でつなぐ<br>・全体へのメモは、線でつながない<br>・シーケンス図のメモを、メッセージの間に、参加者に合わせて置く<br>・枠の中のメモも、枠に収める | [SPEC-NOTE-001](traceability-matrix.ja.md#spec-note-001)<br>[SPEC-NOTE-006](traceability-matrix.ja.md#spec-note-006) | [note.test.ts](../../src/adapters/note.test.ts) |
| IT-PARSE | **ノード**<br>・… の形とラベルを読む<br>・ID・全体・ラベルの、本文中の位置が分かる<br>・引用符つきのラベルは、範囲に引用符を含み、文字には含まない<br>・何度も現れるノードは 1 つにまとめ、後に書いたラベルを使う<br>・@{ } の中に書いたラベルは、読めるが書き換えられない | [SPEC-VIEW-002](traceability-matrix.ja.md#spec-view-002) | [mermaid-parser.test.ts](../../src/adapters/mermaid-parser.test.ts) |
| IT-PARSE | **ラベルの文字**<br>・… は、図に出る文字 … として読む<br>・矢印のラベルも、図に出る文字として読む<br>・… のラベルは、理由をつけて書き換えを止める | [SPEC-VIEW-003](traceability-matrix.ja.md#spec-view-003) | [mermaid-parser.test.ts](../../src/adapters/mermaid-parser.test.ts) |
| IT-PARSE | **矢印**<br>・つなぐ先・ラベルと、前後の空白を除いた位置を読む<br>・& で書いた矢印と、同じ組の重複した矢印を、別の ID で区別する<br>・… は、ほかの種類として読む | [SPEC-VIEW-002](traceability-matrix.ja.md#spec-view-002) | [mermaid-parser.test.ts](../../src/adapters/mermaid-parser.test.ts) |
| IT-PARSE | **図の全体**<br>・… の向きは …<br>・未対応の構文があっても、誤りにせずノードと矢印を読む | [SPEC-VIEW-002](traceability-matrix.ja.md#spec-view-002)<br>[SPEC-VIEW-006](traceability-matrix.ja.md#spec-view-006) | [mermaid-parser.test.ts](../../src/adapters/mermaid-parser.test.ts) |
| IT-PARSE | **誤り**<br>・位置と理由を返し、読めた部分の図も返す<br>・フローチャートでない本文 … は誤りになる<br>・正しい本文には誤りがない | [SPEC-VIEW-012](traceability-matrix.ja.md#spec-view-012) | [mermaid-parser.test.ts](../../src/adapters/mermaid-parser.test.ts) |
| IT-PARSE | **位置の性質（Mermaid の更新で意味が変わったら失敗する）**<br>・どの範囲も、書いたとおりの文字を指す | [SPEC-VIEW-002](traceability-matrix.ja.md#spec-view-002) | [mermaid-parser.test.ts](../../src/adapters/mermaid-parser.test.ts) |
| IT-POS | **位置を読む**<br>・書かれた位置を読み、なければ null にする<br>・何度も書かれていれば、後のものを使う<br>・位置だけの指定なら、ラベルは書き換えられる | [SPEC-MOVE-002](traceability-matrix.ja.md#spec-move-002) | [move-node.test.ts](../../src/adapters/move-node.test.ts) |
| IT-RENAME | **ラベルの書き換え**<br>・ほかの本文を変えずに、ラベルだけを書き換える<br>・値を変えて繰り返す確認<br>・何度も書かれたラベルは、図に出ている最後のものを書き換える<br>・… は、理由を出して断る<br>・どんな文字を入れても、その文字として読み戻せて、ほかは変わらない | [SPEC-EDIT-001](traceability-matrix.ja.md#spec-edit-001)<br>[SPEC-EDIT-013](traceability-matrix.ja.md#spec-edit-013) | [rename-label.test.ts](../../src/adapters/rename-label.test.ts) |
| IT-RENDER | **本物の Mermaid で描く**<br>・単独で開ける大きさの SVG を返す<br>・動かした位置が反映されないことを知らせる<br>・危険なリンクや HTML を入れない<br>・続けて描いても、同じ結果になる<br>・誤りのある本文では失敗する | [SPEC-EXPORT-004](traceability-matrix.ja.md#spec-export-004)<br>[SPEC-EXPORT-006](traceability-matrix.ja.md#spec-export-006) | [mermaid-renderer.test.ts](../../src/adapters/mermaid-renderer.test.ts) |
| IT-RESET | **自動の配置に戻す**<br>・位置だけの行は行ごと、ほかと一緒なら位置だけを消す<br>・ほかに現れないノードは、位置を消しても残す<br>・形の指定と混ざった位置があれば断る | [SPEC-MOVE-005](traceability-matrix.ja.md#spec-move-005) | [move-node.test.ts](../../src/adapters/move-node.test.ts) |
| IT-SAME | **本物の Mermaid と同じ配置**<br>・大きさが同じなら、… のノードと枠と文字が同じ場所に並ぶ | [SPEC-VIEW-006](traceability-matrix.ja.md#spec-view-006)<br>[SPEC-VIEW-016](traceability-matrix.ja.md#spec-view-016) | [mermaid-layout.test.ts](../../src/adapters/mermaid-layout.test.ts) |
| IT-SQACT | **活性の始まりと終わり**<br>・値を変えて繰り返す確認<br>・…操作は、活性のことだと分かる理由で断る<br>・始まりと終わりの間を動かしても、活性は変わらない<br>・終わりのない活性だけを、出せないものとして知らせる | [SPEC-SEQ-010](traceability-matrix.ja.md#spec-seq-010)<br>[SPEC-SEQ-011](traceability-matrix.ja.md#spec-seq-011)<br>[SPEC-SEQ-006](traceability-matrix.ja.md#spec-seq-006) | [sequence-diagram.test.ts](../../src/adapters/sequence-diagram.test.ts) |
| IT-SQANY | **どんな図でも、操作したところだけが変わる**<br>・書き換えた本文を読み直すと、操作で決まる図と一致する | [SPEC-SEQ-006](traceability-matrix.ja.md#spec-seq-006) | [sequence-diagram.test.ts](../../src/adapters/sequence-diagram.test.ts) |
| IT-SQDELETE | **参加者とメッセージを消す**<br>・参加者を消す: …<br>・メッセージを消しても、参加者とその並びは残る<br>・活性の始まりだけを消すことはできず、終わりと一緒なら消せる | [SPEC-SEQ-005](traceability-matrix.ja.md#spec-seq-005)<br>[SPEC-SEQ-006](traceability-matrix.ja.md#spec-seq-006) | [sequence-diagram.test.ts](../../src/adapters/sequence-diagram.test.ts) |
| IT-SQEDIT | **参加者とメッセージを足し、文字を変える**<br>・値を変えて繰り返す確認<br>・メッセージの文字を…<br>・参加者と人を、右端に足す<br>・メッセージを、最後に足す。自分自身にも送れる<br>・… は断る | [SPEC-SEQ-003](traceability-matrix.ja.md#spec-seq-003)<br>[SPEC-SEQ-006](traceability-matrix.ja.md#spec-seq-006) | [sequence-diagram.test.ts](../../src/adapters/sequence-diagram.test.ts) |
| IT-SQFRAME | **枠を読む**<br>・枠と区切りの種類と文字を、入れ子も含めて順に読む<br>・枠は、まだ出せないものに挙げない | [SPEC-SEQ-012](traceability-matrix.ja.md#spec-seq-012) | [sequence-diagram.test.ts](../../src/adapters/sequence-diagram.test.ts) |
| IT-SQMOVE | **順番を変える**<br>・メッセージを、上と下へ 1 つ動かす<br>・参加者の並びが変わるときは、先に宣言を足して保つ<br>・loop などは、まとめて飛び越える<br>・… へは動かさない<br>・宣言が並んでいれば、行を入れ替える<br>・宣言がなければ、先頭に足す。後ろの宣言は先頭に移す | [SPEC-SEQ-004](traceability-matrix.ja.md#spec-seq-004)<br>[SPEC-SEQ-006](traceability-matrix.ja.md#spec-seq-006) | [sequence-diagram.test.ts](../../src/adapters/sequence-diagram.test.ts) |
| IT-SQNUM | **メッセージの番号**<br>・… の番号が、本物の Mermaid と同じになる<br>・メッセージを消すと、番号を付け直す<br>・番号は、まだ出せないものに挙げない | [SPEC-SEQ-009](traceability-matrix.ja.md#spec-seq-009) | [sequence-diagram.test.ts](../../src/adapters/sequence-diagram.test.ts) |
| IT-SQREAD | **シーケンス図を読む**<br>・参加者を現れた順に、メッセージを本文の順に読む<br>・枠の中のメッセージも順に読み、まだ出せないものを挙げる<br>・誤りは、場所と理由を返す | [SPEC-SEQ-001](traceability-matrix.ja.md#spec-seq-001)<br>[SPEC-SEQ-002](traceability-matrix.ja.md#spec-seq-002) | [sequence-diagram.test.ts](../../src/adapters/sequence-diagram.test.ts) |
| IT-SQWRAP | **枠で囲み、区切り、外す**<br>・値を変えて繰り返す確認<br>・離れたメッセージは、囲めない理由を返す<br>・… の中のメッセージの前に、… の区切りを入れる<br>・loop の中は区切れない<br>・枠を外すと、区切りもなくなり、中身は順に残る<br>・区切りだけを外す<br>・枠の文字を… | [SPEC-SEQ-013](traceability-matrix.ja.md#spec-seq-013)<br>[SPEC-SEQ-006](traceability-matrix.ja.md#spec-seq-006) | [sequence-diagram.test.ts](../../src/adapters/sequence-diagram.test.ts) |
| IT-STANY | **どんな図でも、操作したところだけが変わる**<br>・書き換えた本文を読み直すと、操作で決まる図と一致する | [SPEC-STATE-006](traceability-matrix.ja.md#spec-state-006) | [state-diagram.test.ts](../../src/adapters/state-diagram.test.ts) |
| IT-STDELETE | **状態と矢印を消す**<br>・状態を消す: …<br>・矢印だけを消すと、両端の状態は残る<br>・開始を消すと、そこからの矢印が消える | [SPEC-STATE-005](traceability-matrix.ja.md#spec-state-005)<br>[SPEC-STATE-006](traceability-matrix.ja.md#spec-state-006) | [state-diagram.test.ts](../../src/adapters/state-diagram.test.ts) |
| IT-STEDIT | **状態の文字を変え、足し、つなぐ**<br>・値を変えて繰り返す確認<br>・入れ子の中の状態でも、同じ枠の中に書く<br>・… は、理由を付けて断る<br>・状態を、最後に足す<br>・状態どうしと、開始・終了をつなぐ<br>・矢印の文字を… | [SPEC-STATE-003](traceability-matrix.ja.md#spec-state-003)<br>[SPEC-STATE-006](traceability-matrix.ja.md#spec-state-006) | [state-diagram.test.ts](../../src/adapters/state-diagram.test.ts) |
| IT-STREAD | **状態遷移図を読む**<br>・状態・開始・終了と、矢印とその文字を読む<br>・… を、文字のない … にする<br>・入れ子の状態は、枠にする<br>・-- で区切った部分も、題のない枠にする<br>・… で始まる本文を、状態遷移図として読む<br>・誤りは、場所と理由を返す | [SPEC-STATE-001](traceability-matrix.ja.md#spec-state-001)<br>[SPEC-STATE-002](traceability-matrix.ja.md#spec-state-002) | [state-diagram.test.ts](../../src/adapters/state-diagram.test.ts) |
| IT-SUBGRAPH | **サブグラフの枠**<br>・入れ子は、外側から書かれた順に並べ、題と向きを読む<br>・2 つの枠に書かれたノードは、片方だけに入る | [SPEC-VIEW-016](traceability-matrix.ja.md#spec-view-016) | [mermaid-parser.test.ts](../../src/adapters/mermaid-parser.test.ts) |

## システムテスト（ST）

| ID | 確かめること | 検証する仕様 | テストコード |
|---|---|---|---|
| ST-ADD-01 | 四角のノードを足し、続けてラベルを書ける | [SPEC-EDIT-005](traceability-matrix.ja.md#spec-edit-005) | [add-connect.spec.ts](../../tests/e2e/add-connect.spec.ts) |
| ST-ADD-02 | 続けて足しても、ID が重ならない | [SPEC-EDIT-006](traceability-matrix.ja.md#spec-edit-006) | [add-connect.spec.ts](../../tests/e2e/add-connect.spec.ts) |
| ST-ADD-03 | 本文に誤りがある間は足せず、理由が出る | [SPEC-EDIT-012](traceability-matrix.ja.md#spec-edit-012) | [add-connect.spec.ts](../../tests/e2e/add-connect.spec.ts) |
| ST-BLOCK-01 | 箱の順番と幅、外側と内側の列数を変える | [SPEC-BLOCK-001](traceability-matrix.ja.md#spec-block-001)<br>[SPEC-BLOCK-002](traceability-matrix.ja.md#spec-block-002)<br>[SPEC-BLOCK-004](traceability-matrix.ja.md#spec-block-004)<br>[SPEC-BLOCK-005](traceability-matrix.ja.md#spec-block-005) | [block.spec.ts](../../tests/e2e/block.spec.ts) |
| ST-BLOCK-02 | 線の文字を変え、箱を足してつなぎ、消す | [SPEC-BLOCK-003](traceability-matrix.ja.md#spec-block-003)<br>[SPEC-BLOCK-006](traceability-matrix.ja.md#spec-block-006)<br>[SPEC-BLOCK-007](traceability-matrix.ja.md#spec-block-007) | [block.spec.ts](../../tests/e2e/block.spec.ts) |
| ST-BLOCK-03 | SVG と PNG に書き出す | [SPEC-BLOCK-008](traceability-matrix.ja.md#spec-block-008) | [block.spec.ts](../../tests/e2e/block.spec.ts) |
| ST-BLOCK-04 | 枠の題を変え、中に箱を足して元に戻す | [SPEC-BLOCK-003](traceability-matrix.ja.md#spec-block-003)<br>[SPEC-BLOCK-006](traceability-matrix.ja.md#spec-block-006) | [block.spec.ts](../../tests/e2e/block.spec.ts) |
| ST-BLOCK-05 | 本物の Mermaid で描いて確かめる | [SPEC-BLOCK-008](traceability-matrix.ja.md#spec-block-008) | [block.spec.ts](../../tests/e2e/block.spec.ts) |
| ST-CLASS-01 | クラスの中身と、線の先・多重度・枠を表示する | [SPEC-CLASS-001](traceability-matrix.ja.md#spec-class-001)<br>[SPEC-CLASS-002](traceability-matrix.ja.md#spec-class-002) | [class.spec.ts](../../tests/e2e/class.spec.ts) |
| ST-CLASS-02 | クラスを足して名前を入れ、つなぎ、表示名を変える | [SPEC-CLASS-003](traceability-matrix.ja.md#spec-class-003) | [class.spec.ts](../../tests/e2e/class.spec.ts) |
| ST-CLASS-03 | 選んだ線の種類と向きを変える | [SPEC-CLASS-004](traceability-matrix.ja.md#spec-class-004) | [class.spec.ts](../../tests/e2e/class.spec.ts) |
| ST-CLASS-04 | クラスを消すと線も消え、空になった枠も消える | [SPEC-CLASS-005](traceability-matrix.ja.md#spec-class-005) | [class.spec.ts](../../tests/e2e/class.spec.ts) |
| ST-CLASS-05 | クラスを動かそうとすると、理由を出す | [SPEC-CLASS-006](traceability-matrix.ja.md#spec-class-006) | [class.spec.ts](../../tests/e2e/class.spec.ts) |
| ST-CLASS-06 | SVG に書き出し、本物の Mermaid でも描ける | [SPEC-CLASS-008](traceability-matrix.ja.md#spec-class-008) | [class.spec.ts](../../tests/e2e/class.spec.ts) |
| ST-CLASS-07 | 見出しだけの本文に、はじめのクラスを足せる | [SPEC-CLASS-003](traceability-matrix.ja.md#spec-class-003) | [class.spec.ts](../../tests/e2e/class.spec.ts) |
| ST-CLASS-08 | 属性と操作を図から足し、書き換え、消す | [SPEC-CLASS-009](traceability-matrix.ja.md#spec-class-009) | [class.spec.ts](../../tests/e2e/class.spec.ts) |
| ST-CLASS-09 | 公開範囲・抽象・静的と、並び順を変える | [SPEC-CLASS-010](traceability-matrix.ja.md#spec-class-010) | [class.spec.ts](../../tests/e2e/class.spec.ts) |
| ST-CLASS-10 | 種類・型引数・多重度を、図から付け、変え、外す | [SPEC-CLASS-011](traceability-matrix.ja.md#spec-class-011) | [class.spec.ts](../../tests/e2e/class.spec.ts) |
| ST-CLASS-11 | «» の行をダブルクリックすると種類を、名前の行なら名前を書き換える | [SPEC-CLASS-011](traceability-matrix.ja.md#spec-class-011) | [class.spec.ts](../../tests/e2e/class.spec.ts) |
| ST-CLASS-12 | 空白を含む本体の中の種類も、ダブルクリックで書き換えられる | [SPEC-CLASS-011](traceability-matrix.ja.md#spec-class-011) | [class.spec.ts](../../tests/e2e/class.spec.ts) |
| ST-CONNECT-01 | ノードの端から引いて、別のノードの上で離すとつながる | [SPEC-EDIT-007](traceability-matrix.ja.md#spec-edit-007) | [add-connect.spec.ts](../../tests/e2e/add-connect.spec.ts) |
| ST-CONNECT-02 | LR では、右端から引く | [SPEC-EDIT-007](traceability-matrix.ja.md#spec-edit-007) | [add-connect.spec.ts](../../tests/e2e/add-connect.spec.ts) |
| ST-CONNECT-03 | 何もない場所や自分の上で離すと、何も起きない | [SPEC-EDIT-008](traceability-matrix.ja.md#spec-edit-008) | [add-connect.spec.ts](../../tests/e2e/add-connect.spec.ts) |
| ST-CONNECT-04 | 1 回の Ctrl+Z で、つなぐ前に戻る | [SPEC-HIST-001](traceability-matrix.ja.md#spec-hist-001) | [add-connect.spec.ts](../../tests/e2e/add-connect.spec.ts) |
| ST-CONTAINER-01 | 境界内の名前・技術・説明と関係の文字を変える | [SPEC-C4-001](traceability-matrix.ja.md#spec-c4-001)<br>[SPEC-C4-002](traceability-matrix.ja.md#spec-c4-002)<br>[SPEC-C4-004](traceability-matrix.ja.md#spec-c4-004)<br>[SPEC-C4-005](traceability-matrix.ja.md#spec-c4-005) | [c4.spec.ts](../../tests/e2e/c4.spec.ts) |
| ST-CONTAINER-02 | 境界内にデータベースを足し、つないで消し、元に戻す | [SPEC-C4-003](traceability-matrix.ja.md#spec-c4-003)<br>[SPEC-C4-006](traceability-matrix.ja.md#spec-c4-006) | [c4.spec.ts](../../tests/e2e/c4.spec.ts) |
| ST-CONTAINER-03 | 色の指定を知らせ、参照先の削除を断る | [SPEC-C4-006](traceability-matrix.ja.md#spec-c4-006)<br>[SPEC-C4-007](traceability-matrix.ja.md#spec-c4-007) | [c4.spec.ts](../../tests/e2e/c4.spec.ts) |
| ST-CONTAINER-04 | SVG と PNG に書き出す | [SPEC-C4-008](traceability-matrix.ja.md#spec-c4-008) | [c4.spec.ts](../../tests/e2e/c4.spec.ts) |
| ST-CONTAINER-05 | 本物の Mermaid で描いて確かめる | [SPEC-C4-008](traceability-matrix.ja.md#spec-c4-008) | [c4.spec.ts](../../tests/e2e/c4.spec.ts) |
| ST-DELETE-01 | ノードを選んで Delete を押すと、つながる矢印と style も消える | [SPEC-EDIT-009](traceability-matrix.ja.md#spec-edit-009)<br>[SPEC-EDIT-010](traceability-matrix.ja.md#spec-edit-010) | [delete.spec.ts](../../tests/e2e/delete.spec.ts) |
| ST-DELETE-02 | 矢印を選んで Backspace を押すと、両端のノードは残る | [SPEC-EDIT-009](traceability-matrix.ja.md#spec-edit-009)<br>[SPEC-EDIT-010](traceability-matrix.ja.md#spec-edit-010) | [delete.spec.ts](../../tests/e2e/delete.spec.ts) |
| ST-DELETE-03 | ボタンでも消せて、1 回の Ctrl+Z で戻る | [SPEC-EDIT-009](traceability-matrix.ja.md#spec-edit-009)<br>[SPEC-HIST-001](traceability-matrix.ja.md#spec-hist-001) | [delete.spec.ts](../../tests/e2e/delete.spec.ts) |
| ST-DELETE-04 | Ctrl を押しながら選ぶと、まとめて消せる | [SPEC-EDIT-009](traceability-matrix.ja.md#spec-edit-009) | [delete.spec.ts](../../tests/e2e/delete.spec.ts) |
| ST-DELETE-05 | 何もない所か、選んだものをもう一度 Ctrl で選ぶと、選択が外れる | [SPEC-EDIT-009](traceability-matrix.ja.md#spec-edit-009) | [delete.spec.ts](../../tests/e2e/delete.spec.ts) |
| ST-DELETE-06 | 文字を編集している間の Delete や Backspace では、図から消さない | [SPEC-EDIT-011](traceability-matrix.ja.md#spec-edit-011) | [delete.spec.ts](../../tests/e2e/delete.spec.ts) |
| ST-DELETE-07 | 安全に消せない矢印は、理由が出て残る | [SPEC-EDIT-013](traceability-matrix.ja.md#spec-edit-013) | [delete.spec.ts](../../tests/e2e/delete.spec.ts) |
| ST-DELETE-08 | 動かしたノードを消すと、位置の行も消える | [SPEC-MOVE-006](traceability-matrix.ja.md#spec-move-006) | [delete.spec.ts](../../tests/e2e/delete.spec.ts) |
| ST-DRAFT-01 | 入力した直後に再読み込みしても、本文とファイル名と改行コードが残る | [SPEC-FILE-008](traceability-matrix.ja.md#spec-file-008) | [files.spec.ts](../../tests/e2e/files.spec.ts) |
| ST-DRAFT-02 | 壊れた下書きがあっても、起動できる | [SPEC-FILE-008](traceability-matrix.ja.md#spec-file-008) | [files.spec.ts](../../tests/e2e/files.spec.ts) |
| ST-EDGE-01 | 文字のない矢印に、文字を足せる | [SPEC-EDIT-004](traceability-matrix.ja.md#spec-edit-004) | [edge-label.spec.ts](../../tests/e2e/edge-label.spec.ts) |
| ST-EDGE-02 | 文字をダブルクリックして変えられ、1 回の Ctrl+Z で戻る | [SPEC-EDIT-004](traceability-matrix.ja.md#spec-edit-004)<br>[SPEC-HIST-001](traceability-matrix.ja.md#spec-hist-001) | [edge-label.spec.ts](../../tests/e2e/edge-label.spec.ts) |
| ST-EDGE-03 | 空にすると、文字だけが消える | [SPEC-EDIT-004](traceability-matrix.ja.md#spec-edit-004) | [edge-label.spec.ts](../../tests/e2e/edge-label.spec.ts) |
| ST-EDGE-04 | Escape でやめると、何も変わらない | [SPEC-EDIT-002](traceability-matrix.ja.md#spec-edit-002) | [edge-label.spec.ts](../../tests/e2e/edge-label.spec.ts) |
| ST-EDGE-05 | 安全に書き換えられない矢印は、理由が出る | [SPEC-EDIT-013](traceability-matrix.ja.md#spec-edit-013) | [edge-label.spec.ts](../../tests/e2e/edge-label.spec.ts) |
| ST-EDGE-06 | 枠の中の矢印でも、文字の入力欄が線より上に出る | [SPEC-EDIT-004](traceability-matrix.ja.md#spec-edit-004) | [edge-label.spec.ts](../../tests/e2e/edge-label.spec.ts) |
| ST-ER-01 | エンティティの属性の表と、線の両端の記号・枠を表示する | [SPEC-ER-001](traceability-matrix.ja.md#spec-er-001)<br>[SPEC-ER-002](traceability-matrix.ja.md#spec-er-002) | [er.spec.ts](../../tests/e2e/er.spec.ts) |
| ST-ER-02 | エンティティを足して名前を入れ、つなぎ、表示名を変える | [SPEC-ER-003](traceability-matrix.ja.md#spec-er-003) | [er.spec.ts](../../tests/e2e/er.spec.ts) |
| ST-ER-03 | 選んだ線の両端の数と、実線か点線かを変える | [SPEC-ER-004](traceability-matrix.ja.md#spec-er-004) | [er.spec.ts](../../tests/e2e/er.spec.ts) |
| ST-ER-04 | エンティティを消すと線も消え、空になった枠も消える | [SPEC-ER-005](traceability-matrix.ja.md#spec-er-005) | [er.spec.ts](../../tests/e2e/er.spec.ts) |
| ST-ER-05 | SVG と PNG に書き出し、本物の Mermaid でも描ける | [SPEC-ER-008](traceability-matrix.ja.md#spec-er-008) | [er.spec.ts](../../tests/e2e/er.spec.ts) |
| ST-ER-06 | 見出しだけの本文に、はじめのエンティティを足せる | [SPEC-ER-003](traceability-matrix.ja.md#spec-er-003) | [er.spec.ts](../../tests/e2e/er.spec.ts) |
| ST-ER-07 | 属性を足して編集し、並べ替え・削除・取り消しを行う | [SPEC-ER-009](traceability-matrix.ja.md#spec-er-009)<br>[SPEC-ER-010](traceability-matrix.ja.md#spec-er-010)<br>[SPEC-ER-006](traceability-matrix.ja.md#spec-er-006) | [er.spec.ts](../../tests/e2e/er.spec.ts) |
| ST-ER-08 | 取り消しや不正な属性で本文を変えず、理由を表示する | [SPEC-ER-006](traceability-matrix.ja.md#spec-er-006)<br>[SPEC-ER-009](traceability-matrix.ja.md#spec-er-009) | [er.spec.ts](../../tests/e2e/er.spec.ts) |
| ST-EXPORT-01 | 見えている配置のまま、SVG に書き出す | [SPEC-EXPORT-001](traceability-matrix.ja.md#spec-export-001) | [export.spec.ts](../../tests/e2e/export.spec.ts) |
| ST-EXPORT-02 | PNG は、SVG の 2 倍の細かさで書き出す | [SPEC-EXPORT-002](traceability-matrix.ja.md#spec-export-002) | [export.spec.ts](../../tests/e2e/export.spec.ts) |
| ST-EXPORT-03 | 拡大や選択をしても、同じ画像になる | [SPEC-EXPORT-001](traceability-matrix.ja.md#spec-export-001) | [export.spec.ts](../../tests/e2e/export.spec.ts) |
| ST-EXPORT-04 | 入力した直後でも、今の本文の図を書き出す | [SPEC-EXPORT-001](traceability-matrix.ja.md#spec-export-001) | [export.spec.ts](../../tests/e2e/export.spec.ts) |
| ST-EXPORT-05 | 書き出せないときは、理由が出る | [SPEC-EXPORT-003](traceability-matrix.ja.md#spec-export-003) | [export.spec.ts](../../tests/e2e/export.spec.ts) |
| ST-EXPORT-06 | 矢印の文字の改行が、画面でも行に分かれる | [SPEC-EXPORT-001](traceability-matrix.ja.md#spec-export-001) | [export.spec.ts](../../tests/e2e/export.spec.ts) |
| ST-EXPORT-07 | 円柱のふたの中も、同じ色で塗る | [SPEC-EXPORT-001](traceability-matrix.ja.md#spec-export-001)<br>[SPEC-VIEW-015](traceability-matrix.ja.md#spec-view-015) | [export.spec.ts](../../tests/e2e/export.spec.ts) |
| ST-EXPORT-08 | 参加者の箱と活性の帯の色を SVG と PNG に書き出す | [SPEC-SEQ-014](traceability-matrix.ja.md#spec-seq-014)<br>[SPEC-EXPORT-001](traceability-matrix.ja.md#spec-export-001) | [export.spec.ts](../../tests/e2e/export.spec.ts) |
| ST-FILE-01 | 開いて GUI で変え、上書き保存すると、そこだけが変わる | [SPEC-FILE-001](traceability-matrix.ja.md#spec-file-001) | [files.spec.ts](../../tests/e2e/files.spec.ts) |
| ST-FILE-02 | 変えずに保存すると、元と完全に一致する | [SPEC-FILE-002](traceability-matrix.ja.md#spec-file-002) | [files.spec.ts](../../tests/e2e/files.spec.ts) |
| ST-FILE-03 | 新しい図は、保存先を選んで保存し、次からは上書きする | [SPEC-FILE-001](traceability-matrix.ja.md#spec-file-001) | [files.spec.ts](../../tests/e2e/files.spec.ts) |
| ST-FILE-04 | 保存していない変更は、確かめてから捨てる | [SPEC-FILE-004](traceability-matrix.ja.md#spec-file-004) | [files.spec.ts](../../tests/e2e/files.spec.ts) |
| ST-FILE-05 | 選ぶのをやめても、何も変わらない | [SPEC-FILE-004](traceability-matrix.ja.md#spec-file-004) | [files.spec.ts](../../tests/e2e/files.spec.ts) |
| ST-FILE-06 | ほかで書き換えられたファイルを、黙って上書きしない | [SPEC-FILE-005](traceability-matrix.ja.md#spec-file-005) | [files.spec.ts](../../tests/e2e/files.spec.ts) |
| ST-FILE-07 | UTF-8 でないファイルは、壊さないように断る | [SPEC-FILE-006](traceability-matrix.ja.md#spec-file-006) | [files.spec.ts](../../tests/e2e/files.spec.ts) |
| ST-FILE-08 | 誤りのあるファイルを開いても、前の図が残らず、Ctrl+Z で前の本文に戻らない | [SPEC-FILE-007](traceability-matrix.ja.md#spec-file-007) | [files.spec.ts](../../tests/e2e/files.spec.ts) |
| ST-FILE-09 | ファイルを直接扱えないブラウザでは、ダウンロードで保存する | [SPEC-FILE-003](traceability-matrix.ja.md#spec-file-003) | [files.spec.ts](../../tests/e2e/files.spec.ts) |
| ST-FRAME-01 | 枠が中身を囲み、中身を動かすと付いてきて、枠の矢印も直せる | [SPEC-VIEW-016](traceability-matrix.ja.md#spec-view-016)<br>[SPEC-VIEW-017](traceability-matrix.ja.md#spec-view-017)<br>[SPEC-EDIT-001](traceability-matrix.ja.md#spec-edit-001) | [diagram.spec.ts](../../tests/e2e/diagram.spec.ts) |
| ST-GANTT-01 | 日付に合わせて棒を並べ、区分と目盛りを出す | [SPEC-GANTT-001](traceability-matrix.ja.md#spec-gantt-001)<br>[SPEC-GANTT-002](traceability-matrix.ja.md#spec-gantt-002)<br>[SPEC-GANTT-007](traceability-matrix.ja.md#spec-gantt-007) | [gantt.spec.ts](../../tests/e2e/gantt.spec.ts) |
| ST-GANTT-02 | 棒を引くと始まりの日が変わり、after のタスクもついてくる | [SPEC-GANTT-004](traceability-matrix.ja.md#spec-gantt-004)<br>[SPEC-GANTT-005](traceability-matrix.ja.md#spec-gantt-005) | [gantt.spec.ts](../../tests/e2e/gantt.spec.ts) |
| ST-GANTT-03 | 右の端を引くと、長さか終わりの日が変わる | [SPEC-GANTT-004](traceability-matrix.ja.md#spec-gantt-004)<br>[SPEC-GANTT-006](traceability-matrix.ja.md#spec-gantt-006) | [gantt.spec.ts](../../tests/e2e/gantt.spec.ts) |
| ST-GANTT-04 | after で決めた始まりは、引いても動かさず、理由を出す | [SPEC-GANTT-004](traceability-matrix.ja.md#spec-gantt-004) | [gantt.spec.ts](../../tests/e2e/gantt.spec.ts) |
| ST-GANTT-05 | タスクを足し、名前を変え、並べ替え、消す | [SPEC-GANTT-003](traceability-matrix.ja.md#spec-gantt-003) | [gantt.spec.ts](../../tests/e2e/gantt.spec.ts) |
| ST-GANTT-06 | ほかのタスクが指すタスクは消さずに、理由を出す | [SPEC-GANTT-003](traceability-matrix.ja.md#spec-gantt-003) | [gantt.spec.ts](../../tests/e2e/gantt.spec.ts) |
| ST-GANTT-07 | 見出しだけの本文に、はじめのタスクを足す | [SPEC-GANTT-003](traceability-matrix.ja.md#spec-gantt-003) | [gantt.spec.ts](../../tests/e2e/gantt.spec.ts) |
| ST-GANTT-08 | SVG と PNG に書き出す | [SPEC-GANTT-008](traceability-matrix.ja.md#spec-gantt-008) | [gantt.spec.ts](../../tests/e2e/gantt.spec.ts) |
| ST-GANTT-09 | 本物の Mermaid で描いて確かめる | [SPEC-GANTT-008](traceability-matrix.ja.md#spec-gantt-008) | [gantt.spec.ts](../../tests/e2e/gantt.spec.ts) |
| ST-GROUP-01 | ノードを囲み、題を変え、中に足し、枠だけを外す | [SPEC-GROUP-001](traceability-matrix.ja.md#spec-group-001)<br>[SPEC-GROUP-002](traceability-matrix.ja.md#spec-group-002)<br>[SPEC-GROUP-003](traceability-matrix.ja.md#spec-group-003)<br>[SPEC-GROUP-004](traceability-matrix.ja.md#spec-group-004) | [group.spec.ts](../../tests/e2e/group.spec.ts) |
| ST-GROUP-02 | 入れ子の状態の中に、さらに入れ子を作る | [SPEC-GROUP-001](traceability-matrix.ja.md#spec-group-001)<br>[SPEC-GROUP-002](traceability-matrix.ja.md#spec-group-002) | [group.spec.ts](../../tests/e2e/group.spec.ts) |
| ST-GROUP-03 | 外せない枠は、本文を変えずに理由を出す | [SPEC-GROUP-005](traceability-matrix.ja.md#spec-group-005) | [group.spec.ts](../../tests/e2e/group.spec.ts) |
| ST-JOURNEY-01 | 題と場面を表示し、点数と関わる人を変える | [SPEC-JOURNEY-001](traceability-matrix.ja.md#spec-journey-001)<br>[SPEC-JOURNEY-002](traceability-matrix.ja.md#spec-journey-002)<br>[SPEC-JOURNEY-004](traceability-matrix.ja.md#spec-journey-004)<br>[SPEC-JOURNEY-005](traceability-matrix.ja.md#spec-journey-005) | [journey.spec.ts](../../tests/e2e/journey.spec.ts) |
| ST-JOURNEY-02 | 作業を足し、名前を変え、動かし、消して元に戻す | [SPEC-JOURNEY-003](traceability-matrix.ja.md#spec-journey-003)<br>[SPEC-JOURNEY-006](traceability-matrix.ja.md#spec-journey-006) | [journey.spec.ts](../../tests/e2e/journey.spec.ts) |
| ST-JOURNEY-03 | 表示できない欄を知らせ、変更を断って本文を保つ | [SPEC-JOURNEY-006](traceability-matrix.ja.md#spec-journey-006)<br>[SPEC-JOURNEY-007](traceability-matrix.ja.md#spec-journey-007) | [journey.spec.ts](../../tests/e2e/journey.spec.ts) |
| ST-JOURNEY-04 | SVG と PNG に書き出す | [SPEC-JOURNEY-008](traceability-matrix.ja.md#spec-journey-008) | [journey.spec.ts](../../tests/e2e/journey.spec.ts) |
| ST-JOURNEY-05 | 本物の Mermaid で描いて確かめる | [SPEC-JOURNEY-008](traceability-matrix.ja.md#spec-journey-008) | [journey.spec.ts](../../tests/e2e/journey.spec.ts) |
| ST-LANG-01 | はじめの図も、どの種類の図のボタンも英語で出る | [SPEC-LANG-001](traceability-matrix.ja.md#spec-lang-001)<br>[SPEC-LANG-002](traceability-matrix.ja.md#spec-lang-002) | [language.spec.ts](../../tests/e2e/language.spec.ts) |
| ST-LANG-02 | 断る理由と、本文に足す文字も英語になる | [SPEC-LANG-001](traceability-matrix.ja.md#spec-lang-001) | [language.spec.ts](../../tests/e2e/language.spec.ts) |
| ST-LANG-03 | 日本語のブラウザでは、日本語で出る | [SPEC-LANG-001](traceability-matrix.ja.md#spec-lang-001) | [language.spec.ts](../../tests/e2e/language.spec.ts) |
| ST-MIND-01 | 根を真ん中に置き、枝を左右に広げ、形を出す | [SPEC-MIND-001](traceability-matrix.ja.md#spec-mind-001)<br>[SPEC-MIND-007](traceability-matrix.ja.md#spec-mind-007) | [mindmap.spec.ts](../../tests/e2e/mindmap.spec.ts) |
| ST-MIND-02 | 選んだ枝の下と、となりに枝を足す。字下げの幅はそろえる | [SPEC-MIND-002](traceability-matrix.ja.md#spec-mind-002)<br>[SPEC-MIND-006](traceability-matrix.ja.md#spec-mind-006) | [mindmap.spec.ts](../../tests/e2e/mindmap.spec.ts) |
| ST-MIND-03 | 見出しだけの本文に、根を足せる | [SPEC-MIND-002](traceability-matrix.ja.md#spec-mind-002) | [mindmap.spec.ts](../../tests/e2e/mindmap.spec.ts) |
| ST-MIND-04 | 枝をダブルクリックして、文字を変える | [SPEC-MIND-003](traceability-matrix.ja.md#spec-mind-003) | [mindmap.spec.ts](../../tests/e2e/mindmap.spec.ts) |
| ST-MIND-05 | 枝をほかの枝の上で離すと、下の枝ごとその下へ移る | [SPEC-MIND-004](traceability-matrix.ja.md#spec-mind-004) | [mindmap.spec.ts](../../tests/e2e/mindmap.spec.ts) |
| ST-MIND-06 | 枝を消すと下の枝も消え、根は消せない | [SPEC-MIND-005](traceability-matrix.ja.md#spec-mind-005) | [mindmap.spec.ts](../../tests/e2e/mindmap.spec.ts) |
| ST-MIND-07 | SVG に書き出し、本物の Mermaid でも描ける | [SPEC-MIND-008](traceability-matrix.ja.md#spec-mind-008) | [mindmap.spec.ts](../../tests/e2e/mindmap.spec.ts) |
| ST-MOVE-01 | 動かすと、位置が本文に書かれ、ほかのノードと表示は動かない | [SPEC-MOVE-001](traceability-matrix.ja.md#spec-move-001) | [move.spec.ts](../../tests/e2e/move.spec.ts) |
| ST-MOVE-02 | 左や上にも動かせる | [SPEC-MOVE-001](traceability-matrix.ja.md#spec-move-001) | [move.spec.ts](../../tests/e2e/move.spec.ts) |
| ST-MOVE-03 | つかんでいる間も、矢印が付いてくる | [SPEC-MOVE-003](traceability-matrix.ja.md#spec-move-003) | [move.spec.ts](../../tests/e2e/move.spec.ts) |
| ST-MOVE-04 | 同じ本文を開き直すと、同じ配置になる | [SPEC-MOVE-002](traceability-matrix.ja.md#spec-move-002) | [move.spec.ts](../../tests/e2e/move.spec.ts) |
| ST-MOVE-05 | 動かした後もラベルを変えられ、位置は残る | [SPEC-MOVE-006](traceability-matrix.ja.md#spec-move-006) | [move.spec.ts](../../tests/e2e/move.spec.ts) |
| ST-MOVE-06 | 1 回の Ctrl+Z で、動かす前に戻る | [SPEC-HIST-001](traceability-matrix.ja.md#spec-hist-001) | [move.spec.ts](../../tests/e2e/move.spec.ts) |
| ST-MOVE-07 | ボタンで、すべて自動配置に戻せる | [SPEC-MOVE-005](traceability-matrix.ja.md#spec-move-005) | [move.spec.ts](../../tests/e2e/move.spec.ts) |
| ST-MOVE-08 | クリックやダブルクリックだけでは、位置を書かない | [SPEC-MOVE-004](traceability-matrix.ja.md#spec-move-004) | [move.spec.ts](../../tests/e2e/move.spec.ts) |
| ST-MOVE-09 | 本文に誤りがある間は動かせず、理由が出て元の場所に戻る | [SPEC-EDIT-012](traceability-matrix.ja.md#spec-edit-012) | [move.spec.ts](../../tests/e2e/move.spec.ts) |
| ST-MOVE-10 | 動かしている間に、警告やエラーを出さない | [SPEC-VIEW-014](traceability-matrix.ja.md#spec-view-014) | [move.spec.ts](../../tests/e2e/move.spec.ts) |
| ST-NOTE-01 | 状態にメモを付け、文字を変え、消す | [SPEC-NOTE-001](traceability-matrix.ja.md#spec-note-001)<br>[SPEC-NOTE-002](traceability-matrix.ja.md#spec-note-002)<br>[SPEC-NOTE-003](traceability-matrix.ja.md#spec-note-003)<br>[SPEC-NOTE-004](traceability-matrix.ja.md#spec-note-004) | [note.spec.ts](../../tests/e2e/note.spec.ts) |
| ST-NOTE-02 | シーケンス図で、選んだメッセージのすぐ下にメモを足す | [SPEC-NOTE-001](traceability-matrix.ja.md#spec-note-001)<br>[SPEC-NOTE-002](traceability-matrix.ja.md#spec-note-002) | [note.spec.ts](../../tests/e2e/note.spec.ts) |
| ST-NOTE-03 | クラス図にメモを足し、画像にも出す | [SPEC-NOTE-001](traceability-matrix.ja.md#spec-note-001)<br>[SPEC-NOTE-002](traceability-matrix.ja.md#spec-note-002)<br>[SPEC-NOTE-006](traceability-matrix.ja.md#spec-note-006) | [note.spec.ts](../../tests/e2e/note.spec.ts) |
| ST-NOTE-04 | 図から変えられないメモは、本文を変えずに理由を出す | [SPEC-NOTE-005](traceability-matrix.ja.md#spec-note-005) | [note.spec.ts](../../tests/e2e/note.spec.ts) |
| ST-PREVIEW-01 | 本物の Mermaid で描いた図を見て、閉じられる | [SPEC-EXPORT-004](traceability-matrix.ja.md#spec-export-004) | [preview.spec.ts](../../tests/e2e/preview.spec.ts) |
| ST-PREVIEW-02 | 入力した直後の本文で描き、SVG と PNG に書き出す | [SPEC-EXPORT-005](traceability-matrix.ja.md#spec-export-005) | [preview.spec.ts](../../tests/e2e/preview.spec.ts) |
| ST-PREVIEW-03 | 動かした位置が反映されないことを知らせる | [SPEC-EXPORT-006](traceability-matrix.ja.md#spec-export-006) | [preview.spec.ts](../../tests/e2e/preview.spec.ts) |
| ST-PREVIEW-04 | 本文に誤りがあれば、理由が出て開かない | [SPEC-EXPORT-007](traceability-matrix.ja.md#spec-export-007) | [preview.spec.ts](../../tests/e2e/preview.spec.ts) |
| ST-PREVIEW-05 | 開いている間のキーは、後ろの図に効かない | [SPEC-EXPORT-008](traceability-matrix.ja.md#spec-export-008) | [preview.spec.ts](../../tests/e2e/preview.spec.ts) |
| ST-RENAME-01 | ダブルクリックして書き換えると、コードのラベルだけが変わる | [SPEC-EDIT-001](traceability-matrix.ja.md#spec-edit-001) | [rename.spec.ts](../../tests/e2e/rename.spec.ts) |
| ST-RENAME-02 | Shift+Enter で改行できる | [SPEC-EDIT-002](traceability-matrix.ja.md#spec-edit-002) | [rename.spec.ts](../../tests/e2e/rename.spec.ts) |
| ST-RENAME-03 | Escape でやめると、何も変わらない | [SPEC-EDIT-002](traceability-matrix.ja.md#spec-edit-002) | [rename.spec.ts](../../tests/e2e/rename.spec.ts) |
| ST-RENAME-04 | ほかの場所を押すと確定する | [SPEC-EDIT-002](traceability-matrix.ja.md#spec-edit-002) | [rename.spec.ts](../../tests/e2e/rename.spec.ts) |
| ST-RENAME-05 | 変換中の Enter では確定しない | [SPEC-EDIT-003](traceability-matrix.ja.md#spec-edit-003) | [rename.spec.ts](../../tests/e2e/rename.spec.ts) |
| ST-RENAME-06 | 本文に誤りがある間は、編集できず理由が出る | [SPEC-EDIT-012](traceability-matrix.ja.md#spec-edit-012) | [rename.spec.ts](../../tests/e2e/rename.spec.ts) |
| ST-RENAME-07 | 安全に書き換えられないラベルは、理由が出る | [SPEC-EDIT-013](traceability-matrix.ja.md#spec-edit-013) | [rename.spec.ts](../../tests/e2e/rename.spec.ts) |
| ST-RENAME-08 | 1 回の Ctrl+Z で、書き換える前に戻る | [SPEC-HIST-001](traceability-matrix.ja.md#spec-hist-001) | [rename.spec.ts](../../tests/e2e/rename.spec.ts) |
| ST-SEQ-01 | 参加者を横に、メッセージを上から順に表示する | [SPEC-SEQ-001](traceability-matrix.ja.md#spec-seq-001)<br>[SPEC-SEQ-002](traceability-matrix.ja.md#spec-seq-002) | [sequence.spec.ts](../../tests/e2e/sequence.spec.ts) |
| ST-SEQ-02 | 参加者を足し、引いてメッセージを送り、文字を変える | [SPEC-SEQ-003](traceability-matrix.ja.md#spec-seq-003) | [sequence.spec.ts](../../tests/e2e/sequence.spec.ts) |
| ST-SEQ-03 | メッセージと参加者の順番を変える | [SPEC-SEQ-004](traceability-matrix.ja.md#spec-seq-004) | [sequence.spec.ts](../../tests/e2e/sequence.spec.ts) |
| ST-SEQ-04 | 名前を変え、消して、元に戻せる | [SPEC-SEQ-003](traceability-matrix.ja.md#spec-seq-003)<br>[SPEC-SEQ-005](traceability-matrix.ja.md#spec-seq-005) | [sequence.spec.ts](../../tests/e2e/sequence.spec.ts) |
| ST-SEQ-05 | できない操作と、表示できない書き方は、理由を出す | [SPEC-SEQ-006](traceability-matrix.ja.md#spec-seq-006)<br>[SPEC-SEQ-007](traceability-matrix.ja.md#spec-seq-007) | [sequence.spec.ts](../../tests/e2e/sequence.spec.ts) |
| ST-SEQ-06 | 画像に書き出し、本物の Mermaid で確かめる | [SPEC-SEQ-002](traceability-matrix.ja.md#spec-seq-002)<br>[SPEC-SEQ-008](traceability-matrix.ja.md#spec-seq-008) | [sequence.spec.ts](../../tests/e2e/sequence.spec.ts) |
| ST-SEQ-07 | autonumber の番号を出し、順番を変えると付け直す | [SPEC-SEQ-009](traceability-matrix.ja.md#spec-seq-009) | [sequence.spec.ts](../../tests/e2e/sequence.spec.ts) |
| ST-SEQ-08 | 活性の帯を出し、図から始まりと終わりを付け外しする | [SPEC-SEQ-010](traceability-matrix.ja.md#spec-seq-010)<br>[SPEC-SEQ-011](traceability-matrix.ja.md#spec-seq-011) | [sequence.spec.ts](../../tests/e2e/sequence.spec.ts) |
| ST-SEQ-09 | メッセージを枠で囲み、区切り、文字を変えて、枠だけを外す | [SPEC-SEQ-012](traceability-matrix.ja.md#spec-seq-012)<br>[SPEC-SEQ-013](traceability-matrix.ja.md#spec-seq-013) | [sequence.spec.ts](../../tests/e2e/sequence.spec.ts) |
| ST-SEQ-10 | 参加者を並べ替えると、絵・箱と活性の帯の色も変わる | [SPEC-SEQ-014](traceability-matrix.ja.md#spec-seq-014) | [sequence.spec.ts](../../tests/e2e/sequence.spec.ts) |
| ST-STATE-01 | 状態・開始・終了と、矢印の文字を表示する | [SPEC-STATE-001](traceability-matrix.ja.md#spec-state-001)<br>[SPEC-STATE-002](traceability-matrix.ja.md#spec-state-002) | [state.spec.ts](../../tests/e2e/state.spec.ts) |
| ST-STATE-02 | 状態を足して文字を入れ、つなぎ、矢印に文字を付ける | [SPEC-STATE-003](traceability-matrix.ja.md#spec-state-003) | [state.spec.ts](../../tests/e2e/state.spec.ts) |
| ST-STATE-03 | 選んだ状態を、開始と終了につなぐ | [SPEC-STATE-004](traceability-matrix.ja.md#spec-state-004) | [state.spec.ts](../../tests/e2e/state.spec.ts) |
| ST-STATE-04 | 文字を変え、消して、元に戻せる | [SPEC-STATE-003](traceability-matrix.ja.md#spec-state-003)<br>[SPEC-STATE-005](traceability-matrix.ja.md#spec-state-005) | [state.spec.ts](../../tests/e2e/state.spec.ts) |
| ST-STATE-05 | できない操作と、表示できない書き方は、理由を出す | [SPEC-STATE-006](traceability-matrix.ja.md#spec-state-006)<br>[SPEC-STATE-007](traceability-matrix.ja.md#spec-state-007) | [state.spec.ts](../../tests/e2e/state.spec.ts) |
| ST-STATE-06 | 画像に書き出し、本物の Mermaid で確かめる | [SPEC-STATE-002](traceability-matrix.ja.md#spec-state-002)<br>[SPEC-STATE-008](traceability-matrix.ja.md#spec-state-008) | [state.spec.ts](../../tests/e2e/state.spec.ts) |
| ST-UNDO-01 | 消した直後に、図から戻して、やり直せる | [SPEC-HIST-001](traceability-matrix.ja.md#spec-hist-001) | [undo.spec.ts](../../tests/e2e/undo.spec.ts) |
| ST-UNDO-02 | コードの編集と図の操作を、行った順に 1 つずつ戻せる | [SPEC-HIST-001](traceability-matrix.ja.md#spec-hist-001) | [undo.spec.ts](../../tests/e2e/undo.spec.ts) |
| ST-UNDO-03 | すぐに続けた図の操作も、1 つずつ戻る | [SPEC-HIST-001](traceability-matrix.ja.md#spec-hist-001) | [undo.spec.ts](../../tests/e2e/undo.spec.ts) |
| ST-UNDO-04 | 図の文字を編集している間は、その欄の中だけで戻る | [SPEC-HIST-002](traceability-matrix.ja.md#spec-hist-002) | [undo.spec.ts](../../tests/e2e/undo.spec.ts) |
| ST-UNDO-05 | コードの側で戻しても、二重には戻らない | [SPEC-HIST-001](traceability-matrix.ja.md#spec-hist-001) | [undo.spec.ts](../../tests/e2e/undo.spec.ts) |
| ST-VIEW-01 | 最初の例が図になっている | [SPEC-VIEW-001](traceability-matrix.ja.md#spec-view-001) | [diagram.spec.ts](../../tests/e2e/diagram.spec.ts) |
| ST-VIEW-02 | 本文を変えると、図が変わる | [SPEC-VIEW-004](traceability-matrix.ja.md#spec-view-004) | [diagram.spec.ts](../../tests/e2e/diagram.spec.ts) |
| ST-VIEW-03 | TD は縦、LR は横に並ぶ | [SPEC-VIEW-006](traceability-matrix.ja.md#spec-view-006) | [diagram.spec.ts](../../tests/e2e/diagram.spec.ts) |
| ST-VIEW-04 | 誤りがある間は図が薄く残り、波線が出て、直すと戻る | [SPEC-VIEW-011](traceability-matrix.ja.md#spec-view-011)<br>[SPEC-VIEW-012](traceability-matrix.ja.md#spec-view-012) | [diagram.spec.ts](../../tests/e2e/diagram.spec.ts) |
| ST-VIEW-05 | まだ正確に出せない要素を知らせる | [SPEC-VIEW-013](traceability-matrix.ja.md#spec-view-013) | [diagram.spec.ts](../../tests/e2e/diagram.spec.ts) |
| ST-VIEW-06 | 図を変えても、全体が見える位置に収まる | [SPEC-VIEW-009](traceability-matrix.ja.md#spec-view-009) | [diagram.spec.ts](../../tests/e2e/diagram.spec.ts) |
| ST-VIEW-07 | 画面の警告や例外が出ない | [SPEC-VIEW-014](traceability-matrix.ja.md#spec-view-014) | [diagram.spec.ts](../../tests/e2e/diagram.spec.ts) |
| ST-VIEW-08 | 日本語入力の変換中は図を変えず、確定すると変える | [SPEC-VIEW-005](traceability-matrix.ja.md#spec-view-005) | [diagram.spec.ts](../../tests/e2e/diagram.spec.ts) |
| ST-VIEW-09 | OS の配色が light でも、図の背景は白い | [SPEC-VIEW-010](traceability-matrix.ja.md#spec-view-010) | [diagram.spec.ts](../../tests/e2e/diagram.spec.ts) |
| ST-VIEW-10 | DFD の丸と円柱を、文字がはみ出さない大きさで描く | [SPEC-VIEW-015](traceability-matrix.ja.md#spec-view-015) | [diagram.spec.ts](../../tests/e2e/diagram.spec.ts) |
| ST-VSCODE-01 | .mmd を開くと、コードの右に図が出て、入力の位置はコードに残る | [SPEC-VSC-001](traceability-matrix.ja.md#spec-vsc-001) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-02 | コードを変えると図が変わり、誤りがある間は図が残る | [SPEC-VSC-004](traceability-matrix.ja.md#spec-vsc-004)<br>[SPEC-VIEW-011](traceability-matrix.ja.md#spec-view-011) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-03 | 図で変えて Ctrl+S を押すと、そこだけが変わって保存される | [SPEC-VSC-005](traceability-matrix.ja.md#spec-vsc-005) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-04 | 図の操作を、図からも 1 回ずつ元に戻して、やり直せる | [SPEC-VSC-006](traceability-matrix.ja.md#spec-vsc-006) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-05 | 足す・つなぐ・動かす・消す操作が、コードに反映される | [SPEC-VSC-005](traceability-matrix.ja.md#spec-vsc-005)<br>[SPEC-MOVE-001](traceability-matrix.ja.md#spec-move-001)<br>[SPEC-EDIT-010](traceability-matrix.ja.md#spec-edit-010) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-06 | 文字を入れている途中の Ctrl+S で、その文字も保存される | [SPEC-VSC-007](traceability-matrix.ja.md#spec-vsc-007) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-07 | 図を閉じても勝手には開かず、ボタンで開き直すと今の本文の図が出る | [SPEC-VSC-003](traceability-matrix.ja.md#spec-vsc-003) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-08 | 後ろの行を変えても、位置も改行コードもずれない | [SPEC-VSC-005](traceability-matrix.ja.md#spec-vsc-005) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-09 | 図を操作した後に別のファイルを選んでも、左にコード、右にその図が出る | [SPEC-VSC-002](traceability-matrix.ja.md#spec-vsc-002) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-10 | コードだけが開き、ボタンで右に図を開ける | [SPEC-VSC-003](traceability-matrix.ja.md#spec-vsc-003) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-11 | 入力した直後の図を、見えている配置のまま、選んだ場所に保存する | [SPEC-VSC-009](traceability-matrix.ja.md#spec-vsc-009) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-12 | 保存先を選ばずにやめると何も保存せず、その後も編集できる | [SPEC-VSC-009](traceability-matrix.ja.md#spec-vsc-009) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-13 | 本物の Mermaid で描いた図を見て、SVG と PNG で保存する | [SPEC-VSC-010](traceability-matrix.ja.md#spec-vsc-010)<br>[SPEC-EXPORT-008](traceability-matrix.ja.md#spec-export-008) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-14 | 本文に誤りがあれば、書き出しも確認もせずに理由を出す | [SPEC-EXPORT-003](traceability-matrix.ja.md#spec-export-003)<br>[SPEC-EXPORT-007](traceability-matrix.ja.md#spec-export-007) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-15 | 状態遷移図も右に開き、図で変えるとコードに反映される | [SPEC-STATE-001](traceability-matrix.ja.md#spec-state-001)<br>[SPEC-STATE-003](traceability-matrix.ja.md#spec-state-003) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-16 | シーケンス図も右に開き、図で変えるとコードに反映される | [SPEC-SEQ-001](traceability-matrix.ja.md#spec-seq-001)<br>[SPEC-SEQ-003](traceability-matrix.ja.md#spec-seq-003) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-17 | コマンドも図の画面も、日本語で出る | [SPEC-LANG-001](traceability-matrix.ja.md#spec-lang-001)<br>[SPEC-VSC-013](traceability-matrix.ja.md#spec-vsc-013) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-18 | 配るファイルに、同梱したライブラリのライセンスの文が入っている | [SPEC-ARCH-004](traceability-matrix.ja.md#spec-arch-004) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-19 | コードに波線が、「問題」に理由が出て、直すと消える | [SPEC-VSC-011](traceability-matrix.ja.md#spec-vsc-011) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-20 | ファイルを閉じると、「問題」からも消える | [SPEC-VSC-011](traceability-matrix.ja.md#spec-vsc-011) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-21 | 図のタブは、図エディタだと分かる名前になる | [SPEC-VSC-013](traceability-matrix.ja.md#spec-vsc-013) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-22 | コードのタブを切り替えると、図も付いてきて、閉じた図は開き直す | [SPEC-VSC-002](traceability-matrix.ja.md#spec-vsc-002)<br>[SPEC-VSC-003](traceability-matrix.ja.md#spec-vsc-003) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-23 | コードと図を同じ列に置いても、コードを見られる | [SPEC-VSC-002](traceability-matrix.ja.md#spec-vsc-002) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-24 | ブロックの上の「図エディタで開く」で右に図が開き、図で変えるとそのブロックだけが変わる | [SPEC-VSC-014](traceability-matrix.ja.md#spec-vsc-014)<br>[SPEC-VSC-015](traceability-matrix.ja.md#spec-vsc-015)<br>[SPEC-VSC-017](traceability-matrix.ja.md#spec-vsc-017) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-25 | 前に行が増えても同じブロックを追い、元に戻すと Markdown の文書が戻る | [SPEC-VSC-016](traceability-matrix.ja.md#spec-vsc-016)<br>[SPEC-VSC-017](traceability-matrix.ja.md#spec-vsc-017) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-26 | ブロックを消すと、図から変えても書き換えずに理由を出す | [SPEC-VSC-016](traceability-matrix.ja.md#spec-vsc-016) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-27 | ブロック図で文字と幅を変えて保存し、コメントと改行を保つ | [SPEC-BLOCK-001](traceability-matrix.ja.md#spec-block-001)<br>[SPEC-BLOCK-003](traceability-matrix.ja.md#spec-block-003)<br>[SPEC-BLOCK-004](traceability-matrix.ja.md#spec-block-004)<br>[SPEC-BLOCK-006](traceability-matrix.ja.md#spec-block-006)<br>[SPEC-VSC-005](traceability-matrix.ja.md#spec-vsc-005) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-28 | ユーザージャーニーで名前と点数を変え、改行とコメントを保って保存する | [SPEC-JOURNEY-003](traceability-matrix.ja.md#spec-journey-003)<br>[SPEC-JOURNEY-004](traceability-matrix.ja.md#spec-journey-004)<br>[SPEC-JOURNEY-006](traceability-matrix.ja.md#spec-journey-006)<br>[SPEC-VSC-005](traceability-matrix.ja.md#spec-vsc-005) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-29 | C4 の技術を変更し、名前付き引数・コメント・改行を保って保存する | [SPEC-C4-004](traceability-matrix.ja.md#spec-c4-004)<br>[SPEC-C4-006](traceability-matrix.ja.md#spec-c4-006)<br>[SPEC-VSC-005](traceability-matrix.ja.md#spec-vsc-005) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-30 | ER 図の属性を変え、関係・コメント・改行を保って保存する | [SPEC-ER-006](traceability-matrix.ja.md#spec-er-006)<br>[SPEC-ER-009](traceability-matrix.ja.md#spec-er-009)<br>[SPEC-VSC-005](traceability-matrix.ja.md#spec-vsc-005) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |
| ST-VSCODE-31 | 人と箱を順に色分けし、活性の帯を箱と同じ色にする | [SPEC-SEQ-014](traceability-matrix.ja.md#spec-seq-014)<br>[SPEC-VSC-005](traceability-matrix.ja.md#spec-vsc-005) | [extension.spec.ts](../../tests/vscode/extension.spec.ts) |

## 静的な検査（SA）

| ID | 確かめること | 検証する仕様 | テストコード |
|---|---|---|---|
| SA-LAYER | **層の依存の向き**<br>・… から … は使えない<br>・… から … は使える | [SPEC-ARCH-001](traceability-matrix.ja.md#spec-arch-001) | [layers.test.ts](../../tests/static/layers.test.ts) |
| SA-NOTES | **公開する前の確認**<br>・その版の変更点だけを取り出す<br>・版の番号と違うタグ … では止まる<br>・どちらかの言語に変更点がなければ止まる<br>・似た番号の版と取り違えない | [SPEC-ARCH-007](traceability-matrix.ja.md#spec-arch-007) | [release.test.ts](../../tests/static/release.test.ts) |
| SA-PACKAGE | **Marketplace に出すもの**<br>・アイコンは、正方形で 128 px 以上の PNG<br>・今の版の変更点が、両方の言語の変更履歴にある<br>・説明の画像は、公開先からも見える場所にあり、ファイルもある<br>・探すための語と、問い合わせ先がある<br>・MIT ライセンスの文が、リポジトリと配るファイルの両方にある<br>・配るファイルに、変更履歴とアイコンと日本語の文言を含める | [SPEC-ARCH-004](traceability-matrix.ja.md#spec-arch-004)<br>[SPEC-ARCH-005](traceability-matrix.ja.md#spec-arch-005) | [package.test.ts](../../tests/static/package.test.ts) |
| SA-RELEASE | **公開の仕組み**<br>・版のタグを付けたときだけ動く<br>・公開できる権限は、公開する処理だけに渡す<br>・main にあるコミットか、版がそろっているかを確かめ、テストに通ったものだけを公開する<br>・作り直さず、検査した配布ファイルそのものを、鍵を使わずに公開する | [SPEC-ARCH-006](traceability-matrix.ja.md#spec-arch-006)<br>[SPEC-ARCH-007](traceability-matrix.ja.md#spec-arch-007) | [release.test.ts](../../tests/static/release.test.ts) |
| SA-TEXT | **画面に出す文字は、英語と日本語の両方を書く**<br>・組にしていない日本語が、コードにない<br>・英語の側に日本語がなく、どちらも空でない<br>・差し込む値は、両方の言語で同じ<br>・拡張機能の説明・コマンド・設定も、両方の言語にある | [SPEC-LANG-003](traceability-matrix.ja.md#spec-lang-003) | [texts.test.ts](../../tests/static/texts.test.ts) |
