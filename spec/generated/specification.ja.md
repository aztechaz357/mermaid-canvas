<!-- spec/usdm/*.yaml と、コードの印から `just trace` で生成する。直接編集しない。 -->

# 仕様書 — Canvext for Mermaid

[English](specification.md) | **日本語**

[要求仕様書（USDM）](requirements-spec.ja.md)の仕様を 1 件ずつ取り出し、上位の要求・種別・検証の方法をまとめる。

- **種別**: 「機能」は、実装とテストの両方が必要。「制約」は構造や性質の決まりで、テストだけが必要
- **検証**: 確かめているテストの ID の数。レベルの意味は[テスト設計書](../../docs/design/test-design.ja.md)にある

## 定数

| 名前 | 値 | 単位 | 内容 | グループ |
|---|---|---|---|---|
| `update_delay` | 150 | ミリ秒 | 入力が止まってから、図を作り直すまでの時間 | VIEW |
| `min_drag` | 5 | px | これより短い移動（画面上）は、クリックとみなす | MOVE |
| `png_scale` | 2 | 倍 | PNG の細かさ（SVG の大きさに対する比） | EXPORT |

## VIEW — 図の表示

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-view-001"></a>**[SPEC-VIEW-001](traceability-matrix.ja.md#spec-view-001)** | ブラウザ版は、残っている下書きがなければ、例の本文とその図を表示する | [REQ-VIEW-01](requirements-spec.ja.md#view) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-view-002"></a>**[SPEC-VIEW-002](traceability-matrix.ja.md#spec-view-002)** | 本文から、ノードと矢印と、それぞれの本文中の位置を読み取る | [REQ-VIEW-01](requirements-spec.ja.md#view) | 機能 | IT 1 | ✅ 実装済 |
| <a id="spec-view-003"></a>**[SPEC-VIEW-003](traceability-matrix.ja.md#spec-view-003)** | ラベルは、Mermaid が図に出す文字として読む（文字参照と改行を含む） | [REQ-VIEW-01](requirements-spec.ja.md#view) | 機能 | IT 1 | ✅ 実装済 |
| <a id="spec-view-004"></a>**[SPEC-VIEW-004](traceability-matrix.ja.md#spec-view-004)** | 入力が `update_delay`（150 ミリ秒）の間止まったら、図を作り直す | [REQ-VIEW-01](requirements-spec.ja.md#view) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-view-005"></a>**[SPEC-VIEW-005](traceability-matrix.ja.md#spec-view-005)** | 日本語入力の変換中は図を変えず、確定した後に変える | [REQ-VIEW-01](requirements-spec.ja.md#view) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-view-006"></a>**[SPEC-VIEW-006](traceability-matrix.ja.md#spec-view-006)** | 本文で指定した向き（TB・TD・BT・LR・RL）に並べる | [REQ-VIEW-01](requirements-spec.ja.md#view) | 機能 | IT 3、ST 1 | ✅ 実装済 |
| <a id="spec-view-007"></a>**[SPEC-VIEW-007](traceability-matrix.ja.md#spec-view-007)** | ノードを、重ならないように自動で配置する | [REQ-VIEW-02](requirements-spec.ja.md#view) | 機能 | IT 1 | ✅ 実装済 |
| <a id="spec-view-015"></a>**[SPEC-VIEW-015](traceability-matrix.ja.md#spec-view-015)** | 四角・角丸・ひし形・丸・円柱を、それぞれの形で描く。文字ははみ出さない | [REQ-VIEW-02](requirements-spec.ja.md#view) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-view-016"></a>**[SPEC-VIEW-016](traceability-matrix.ja.md#spec-view-016)** | サブグラフと入れ子の状態を、題の付いた枠で描く。ノード・枠・矢印は、Mermaid の標準の配置で並べる | [REQ-VIEW-02](requirements-spec.ja.md#view) | 機能 | IT 3、ST 1 | ✅ 実装済 |
| <a id="spec-view-017"></a>**[SPEC-VIEW-017](traceability-matrix.ja.md#spec-view-017)** | ノードを動かしたら、それを囲む枠を中身に合わせる | [REQ-VIEW-02](requirements-spec.ja.md#view) | 機能 | UT 1、ST 1 | ✅ 実装済 |
| <a id="spec-view-008"></a>**[SPEC-VIEW-008](traceability-matrix.ja.md#spec-view-008)** | 矢印は角の丸い線で描き、文字は線の途中に置く | [REQ-VIEW-02](requirements-spec.ja.md#view) | 機能 | UT 2 | ✅ 実装済 |
| <a id="spec-view-009"></a>**[SPEC-VIEW-009](traceability-matrix.ja.md#spec-view-009)** | ノードや矢印が増減したら、図の全体が見えるように収め直す。ボタンで収めるときも、等倍より大きくせず、上の欄に重ねない | [REQ-VIEW-02](requirements-spec.ja.md#view) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-view-010"></a>**[SPEC-VIEW-010](traceability-matrix.ja.md#spec-view-010)** | OS の配色が暗くても、図の背景を白くする | [REQ-VIEW-02](requirements-spec.ja.md#view) | 制約 | ST 1 | ✅ 実装済 |
| <a id="spec-view-011"></a>**[SPEC-VIEW-011](traceability-matrix.ja.md#spec-view-011)** | 誤りがある間は、直近の正しい図を薄く表示する | [REQ-VIEW-03](requirements-spec.ja.md#view) | 機能 | UT 1、ST 2 | ✅ 実装済 |
| <a id="spec-view-012"></a>**[SPEC-VIEW-012](traceability-matrix.ja.md#spec-view-012)** | 誤りの場所と理由を、画面の下に出す。ブラウザ版では本文に波線も引く | [REQ-VIEW-03](requirements-spec.ja.md#view) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-view-013"></a>**[SPEC-VIEW-013](traceability-matrix.ja.md#spec-view-013)** | まだ正確に表示できない要素（ほかの形や線）があれば、知らせる | [REQ-VIEW-03](requirements-spec.ja.md#view) | 機能 | UT 1、ST 1 | ✅ 実装済 |
| <a id="spec-view-014"></a>**[SPEC-VIEW-014](traceability-matrix.ja.md#spec-view-014)** | 表示と操作の間に、画面の内部の警告や例外を出さない | [REQ-VIEW-03](requirements-spec.ja.md#view) | 制約 | ST 2 | ✅ 実装済 |
| <a id="spec-view-018"></a>**[SPEC-VIEW-018](traceability-matrix.ja.md#spec-view-018)** | 入れた文字を含むノードと矢印を、ノードを先に、それぞれ本文の順で見つける。大文字と小文字、全角と半角、改行の違いは区別しない | [REQ-VIEW-04](requirements-spec.ja.md#view) | 機能 | UT 1、ST 3 | ✅ 実装済 |
| <a id="spec-view-019"></a>**[SPEC-VIEW-019](traceability-matrix.ja.md#spec-view-019)** | 見つけたものをすべて強調し、件数と今の番号を出す。「次へ」「前へ」で、読める大きさにして中央に出し、端まで行くと反対の端へ回る。なければ知らせる | [REQ-VIEW-04](requirements-spec.ja.md#view) | 機能 | ST 4 | ✅ 実装済 |
| <a id="spec-view-020"></a>**[SPEC-VIEW-020](traceability-matrix.ja.md#spec-view-020)** | 検索を閉じると、強調が消える。検索では、本文・選択・元に戻す履歴を変えない | [REQ-VIEW-04](requirements-spec.ja.md#view) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-view-021"></a>**[SPEC-VIEW-021](traceability-matrix.ja.md#spec-view-021)** | ノード・矢印・枠・メモ・属性や操作を選ぶと、それを書いた所を強調し、見える所まで動かす。ノードが何か所にも書いてあれば、中身や名前を書いた所、なければはじめに現れた所にする。いくつも選ぶと、すべて強調し、最後に選んだ所まで動かす。選択を外すと消す | [REQ-VIEW-05](requirements-spec.ja.md#view) | 機能 | UT 1、ST 3 | ✅ 実装済 |
| <a id="spec-view-022"></a>**[SPEC-VIEW-022](traceability-matrix.ja.md#spec-view-022)** | コードの強調は、図の選択と同じ色にする。明るいテーマでも暗いテーマでも同じ | [REQ-VIEW-05](requirements-spec.ja.md#view) | 機能 | UT 1、ST 4 | ✅ 実装済 |
| <a id="spec-view-023"></a>**[SPEC-VIEW-023](traceability-matrix.ja.md#spec-view-023)** | 選んでも、本文・カーソル・元に戻す履歴は変えない。本文を変えると、強調も一緒に動く。本文に誤りがある間に選んだものは、場所がずれているかもしれないので強調しない | [REQ-VIEW-05](requirements-spec.ja.md#view) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-view-024"></a>**[SPEC-VIEW-024](traceability-matrix.ja.md#spec-view-024)** | コードのカーソルの所にある要素を図で示し、その記述も強調する。どちらも、選んだものと同じ色にする。1 行にいくつもあれば、カーソルのある所か、いちばん近いものにする。コメント・空行・要素のない行では、何も示さない。要素が画面の外にあれば、大きさは変えずに、見える所まで図を動かす | [REQ-VIEW-05](requirements-spec.ja.md#view) | 機能 | UT 1、ST 4 | ✅ 実装済 |
| <a id="spec-view-025"></a>**[SPEC-VIEW-025](traceability-matrix.ja.md#spec-view-025)** | コードと図の、後から操作したほうに合わせる。コードでカーソルを動かすか打つと、図の選択を外す。図で選ぶか、何もない所を押すと、カーソルの所の印を消す。本文に誤りがある間は、何も示さない | [REQ-VIEW-05](requirements-spec.ja.md#view) | 機能 | ST 4 | ✅ 実装済 |
| <a id="spec-view-026"></a>**[SPEC-VIEW-026](traceability-matrix.ja.md#spec-view-026)** | 色の書き方がある図では、どの図でも、ノードと枠の塗り・線・文字の色を、classDef・class・:::・style（C4 では UpdateElementStyle）から読み、SVG と PNG にも出す。優先順位は Mermaid と同じで、classDef default、付けた順のクラス、style の順に強い。塗りだけを指定し、標準の文字が読みにくくなるときは、文字を黒か白にする。選んだことは色を付けても分かり、色を出すために本文を変えない | [REQ-VIEW-06](requirements-spec.ja.md#view) | 機能 | IT 6、ST 4 | ✅ 実装済 |
| <a id="spec-view-027"></a>**[SPEC-VIEW-027](traceability-matrix.ja.md#spec-view-027)** | 使う色は、16 進数、CSS の色の名前、transparent、none だけにする。url()・var()・currentColor などの値は、図に当てることも読みに行くこともせず、その前の指定を残す。使えない値、3 つの色のほかの指定、矢印の見た目の指定は、図に出ないことを知らせる | [REQ-VIEW-06](requirements-spec.ja.md#view) | 機能 | IT 2、ST 2 | ✅ 実装済 |
| <a id="spec-view-052"></a>**[SPEC-VIEW-052](traceability-matrix.ja.md#spec-view-052)** | コードに色の指定がなければ、どの図でも、箱はすべて同じ標準の色、同じ種類の枠も同じ色で描く。要素の順番や種類では色を変えない。画面・SVG・PNG で同じ。ガントチャートの done や crit のように、コードに書いた状態だけは、色で見分ける | [REQ-VIEW-06](requirements-spec.ja.md#view) | 機能 | IT 2、ST 1 | ✅ 実装済 |
| <a id="spec-view-028"></a>**[SPEC-VIEW-028](traceability-matrix.ja.md#spec-view-028)** | 右下のミニマップに、図全体の形と線、今見えている範囲を縮めて出す。どの図種でも出し、ズーム・移動・図の変更に追従する。図の外を見ているときは、両方が入るようにする | [REQ-VIEW-07](requirements-spec.ja.md#view) | 機能 | UT 1、ST 3 | ✅ 実装済 |
| <a id="spec-view-029"></a>**[SPEC-VIEW-029](traceability-matrix.ja.md#spec-view-029)** | ミニマップを押すか引くと、その場所を図の中央に出す。拡大率・選択・本文は変えない | [REQ-VIEW-07](requirements-spec.ja.md#view) | 機能 | UT 1、ST 2 | ✅ 実装済 |
| <a id="spec-view-030"></a>**[SPEC-VIEW-030](traceability-matrix.ja.md#spec-view-030)** | ズームのボタンに並ぶボタンで、ミニマップを開閉する。はじめは閉じておき、閉じている間は図に何も重ねない。SVG と PNG には含めない | [REQ-VIEW-07](requirements-spec.ja.md#view) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-view-031"></a>**[SPEC-VIEW-031](traceability-matrix.ja.md#spec-view-031)** | 図の上の欄は、図に足す操作と、図全体への操作に分けて出す。選択を変えても、上の欄のボタンは増減せず、位置も動かない | [REQ-VIEW-08](requirements-spec.ja.md#view) | 機能 | ST 5 | ✅ 実装済 |
| <a id="spec-view-032"></a>**[SPEC-VIEW-032](traceability-matrix.ja.md#spec-view-032)** | 要素を選ぶと、選んだものの名前と、それへの操作をまとめた欄が、すぐ近くに出る。いくつも選ぶと数を出す。出たことは読み上げでも伝える。動かす間、線を引く間、文字を入れる間は隠し、選択を外すと消える | [REQ-VIEW-08](requirements-spec.ja.md#view) | 機能 | IT 1、ST 6 | ✅ 実装済 |
| <a id="spec-view-033"></a>**[SPEC-VIEW-033](traceability-matrix.ja.md#spec-view-033)** | 選んだものへの操作の欄は、ほかの要素をいちばん隠さない側に出し、図の欄からはみ出さず、上の欄にも重ならない。図の欄が狭いときは、下の端に出す。Shift か Ctrl を押している間は、欄の下の要素も選べる。Escape で選択を外せる | [REQ-VIEW-08](requirements-spec.ja.md#view) | 機能 | UT 1、ST 5 | ✅ 実装済 |
| <a id="spec-view-053"></a>**[SPEC-VIEW-053](traceability-matrix.ja.md#spec-view-053)** | 図の欄はスクロールしない。操作の欄のボタンなど、中のものを見える所へ寄せようとしても、図と操作の欄はずれない | [REQ-VIEW-08](requirements-spec.ja.md#view) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-view-034"></a>**[SPEC-VIEW-034](traceability-matrix.ja.md#spec-view-034)** | フローチャートのノードを足すボタン、ノードの形、矢印の種類は、形や線の見本の絵を付けて選べる。今のものには印を付ける | [REQ-VIEW-08](requirements-spec.ja.md#view) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-view-035"></a>**[SPEC-VIEW-035](traceability-matrix.ja.md#spec-view-035)** | 上の欄と、選んだものへの操作の欄のボタンにマウスを重ねるか、キーボードで移ると、何をするかの短い説明が出る | [REQ-VIEW-08](requirements-spec.ja.md#view) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-view-036"></a>**[SPEC-VIEW-036](traceability-matrix.ja.md#spec-view-036)** | 何もない所から Shift を押しながら引くと、範囲に少しでもかかったノードを、すべて選択に足す。枠と矢印は含めない。そのまま枠で囲んだり、消したりできる | [REQ-VIEW-09](requirements-spec.ja.md#view) | 機能 | ST 7 | ✅ 実装済 |
| <a id="spec-view-037"></a>**[SPEC-VIEW-037](traceability-matrix.ja.md#spec-view-037)** | 引いている間は範囲が見え、Escape でやめると、前の選択が残る。本文と変更履歴は変わらない。Shift を押さずに引くと、これまでどおり画面が動く | [REQ-VIEW-09](requirements-spec.ja.md#view) | 機能 | ST 4 | ✅ 実装済 |
| <a id="spec-view-043"></a>**[SPEC-VIEW-043](traceability-matrix.ja.md#spec-view-043)** | 枠で囲めるノードを 1 つだけ選び、図にほかのノードもあるとき、操作の欄に、Shift を押しながらドラッグするとまとめて選べることを出す。一度でもそうして選ぶと、開き直しても出さない。「枠で囲む」の説明には、いつも出す。本文と変更履歴は変わらない | [REQ-VIEW-09](requirements-spec.ja.md#view) | 機能 | ST 5 | ✅ 実装済 |
| <a id="spec-view-038"></a>**[SPEC-VIEW-038](traceability-matrix.ja.md#spec-view-038)** | 分岐を角に揃えると、フローチャートのひし形と状態遷移図の choice で、線が角に付く。下向きの図では、上から入り、先へ進む出口のうち先に書いたものが下、もう 1 本が右から出て、戻り線は左に入る。ほかの向きでは流れに合わせて回し、横向きの図のもう 1 本の出口は、上と下の近いほうを使う。3 本目の出口は、残った角を使う。出口が 1 本か 4 本以上のもの、自分に戻る線のあるもの、戻り線の角が残らないものは、もとの描き方のままにする | [REQ-VIEW-10](requirements-spec.ja.md#view) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-view-039"></a>**[SPEC-VIEW-039](traceability-matrix.ja.md#spec-view-039)** | 分岐を角に揃えると、まっすぐ進む出口の行き先を、場所があれば、ひし形の真下（横向きなら真横）に置く。ノードは重ならず、手で位置を決めたノードは動かない。線は、ノードを横切らないように引き直す。そう引けない分岐は、もとの線のままにする | [REQ-VIEW-10](requirements-spec.ja.md#view) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-view-040"></a>**[SPEC-VIEW-040](traceability-matrix.ja.md#spec-view-040)** | ブラウザ版では「分岐を角に揃える」で切り替える。はじめはオフで、選んだほうは開き直しても残る。本文と変更履歴は変わらない。SVG と PNG には、画面と同じ線が出る | [REQ-VIEW-10](requirements-spec.ja.md#view) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-view-041"></a>**[SPEC-VIEW-041](traceability-matrix.ja.md#spec-view-041)** | 流れに揃えると、フローチャートと状態遷移図で、処理には上からだけ入り、下からだけ出る線にする。前へ戻る線と、自分に戻る線も同じにする。ほかの向きでは、流れに合わせて回す。分岐と枠には、どの側からも付けられる。線はほかのノードをよけ、手で位置を決めたノードは動かない。同じ側に集まる線は、場所があれば、曲がる高さをずらして重ねない。ノードどうしが近すぎて通り道がないときだけは、ほかの側に付くことがある | [REQ-VIEW-11](requirements-spec.ja.md#view) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-view-042"></a>**[SPEC-VIEW-042](traceability-matrix.ja.md#spec-view-042)** | 「流れに揃える」で切り替える。「分岐を角に揃える」とは別に選べ、両方をオンにもできる。はじめはオフで、選んだほうは開き直しても残る。本文と変更履歴は変わらない | [REQ-VIEW-11](requirements-spec.ja.md#view) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-view-044"></a>**[SPEC-VIEW-044](traceability-matrix.ja.md#spec-view-044)** | 図の上の「プレゼン」で、プレゼンモードに入る。要素を押すと強調し、別の要素を押すと強調が移り、何もない所を押すと消える。選んだものへの操作の欄、「足す」と「図全体」の欄、線を引く点、矢印の端のつまみは出さない | [REQ-VIEW-12](requirements-spec.ja.md#view) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-view-045"></a>**[SPEC-VIEW-045](traceability-matrix.ja.md#spec-view-045)** | プレゼンモードでは、どの図種でも、図からの操作で本文が変わらない。ドラッグ、ダブルクリック、Delete、線を引く操作、図での元に戻す・やり直すも含む | [REQ-VIEW-12](requirements-spec.ja.md#view) | 機能 | ST 10 | ✅ 実装済 |
| <a id="spec-view-046"></a>**[SPEC-VIEW-046](traceability-matrix.ja.md#spec-view-046)** | プレゼンモードでも、拡大・縮小、画面の移動、文字の検索が使える。入るときに、見えている所は動かない。Escape か「終わる」で、編集できる状態に戻る。その間にコードを変えて図が収め直されていても、戻ってきた上の欄は図を隠さない。検索の欄の Escape は、検索だけを閉じる | [REQ-VIEW-12](requirements-spec.ja.md#view) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-view-047"></a>**[SPEC-VIEW-047](traceability-matrix.ja.md#spec-view-047)** | プレゼンモードでも、コードを書き換えると図に反映する。モードは覚えず、開き直すと、いつも編集できる状態で開く | [REQ-VIEW-12](requirements-spec.ja.md#view) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-view-048"></a>**[SPEC-VIEW-048](traceability-matrix.ja.md#spec-view-048)** | 線のジャンプをオンにすると、交わる 2 本の線の片方が、円弧で相手を飛び越える。横に近いほうの線が飛び越え、同じなら後に書いた線が飛び越える。曲がり角や矢印の先に近くて場所がなければ、円弧を小さくするか、相手が飛び越える。近くに並ぶ線は、1 つの円弧でまとめて飛び越える。どちらにも場所がなければ、そのまま交わらせる | [REQ-VIEW-13](requirements-spec.ja.md#view) | 機能 | UT 1、ST 1 | ✅ 実装済 |
| <a id="spec-view-049"></a>**[SPEC-VIEW-049](traceability-matrix.ja.md#spec-view-049)** | 「線のジャンプ」で切り替える。はじめはオフで、選んだほうは開き直しても残る。ノードを 2 本以上の線でつなぐ図で出し、シーケンス図とマインドマップでは出さない。本文は変わらず、SVG と PNG にも、画面と同じ円弧が出る | [REQ-VIEW-13](requirements-spec.ja.md#view) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-view-050"></a>**[SPEC-VIEW-050](traceability-matrix.ja.md#spec-view-050)** | ノード・マインドマップの枝・メモの文字に http か https の URL があると、右上に、URL ごとの印を出す。前後の文や句読点は URL に含めず、ほかの種類のアドレスには印を出さない | [REQ-VIEW-14](requirements-spec.ja.md#view) | 機能 | UT 1、ST 2 | ✅ 実装済 |
| <a id="spec-view-051"></a>**[SPEC-VIEW-051](traceability-matrix.ja.md#spec-view-051)** | 印を押すと、ブラウザ版では別のタブで、VS Code では Web ブラウザで開く。選択と本文は変わらない。文字の所は、これまでどおり、押すと選び、ダブルクリックで書き換える | [REQ-VIEW-14](requirements-spec.ja.md#view) | 機能 | ST 3 | ✅ 実装済 |

## EDIT — 図からの編集

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-edit-001"></a>**[SPEC-EDIT-001](traceability-matrix.ja.md#spec-edit-001)** | ノードをダブルクリックしてラベルを変えると、そのラベルの範囲だけを書き換える | [REQ-EDIT-01-01](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-edit-002"></a>**[SPEC-EDIT-002](traceability-matrix.ja.md#spec-edit-002)** | Enter か欄の外のクリックで確定し、Shift+Enter で改行し、Escape で取りやめる | [REQ-EDIT-01-01](requirements-spec.ja.md#edit) | 機能 | ST 4 | ✅ 実装済 |
| <a id="spec-edit-003"></a>**[SPEC-EDIT-003](traceability-matrix.ja.md#spec-edit-003)** | 日本語入力の変換中の Enter では、確定しない | [REQ-EDIT-01-01](requirements-spec.ja.md#edit) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-edit-004"></a>**[SPEC-EDIT-004](traceability-matrix.ja.md#spec-edit-004)** | 矢印をダブルクリックして、文字を足す・変える・消す | [REQ-EDIT-01-01](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 4 | ✅ 実装済 |
| <a id="spec-edit-005"></a>**[SPEC-EDIT-005](traceability-matrix.ja.md#spec-edit-005)** | 四角・角丸・ひし形・丸・円柱のノードを足し、続けてラベルを入力できる | [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | 機能 | IT 2、ST 1 | ✅ 実装済 |
| <a id="spec-edit-006"></a>**[SPEC-EDIT-006](traceability-matrix.ja.md#spec-edit-006)** | 足すノードの ID は、本文のどこにも現れないものにする | [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-edit-007"></a>**[SPEC-EDIT-007](traceability-matrix.ja.md#spec-edit-007)** | ノードの端から線を引き、別のノードの上で離すと矢印でつなぐ | [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | 機能 | IT 2、ST 4 | ✅ 実装済 |
| <a id="spec-edit-008"></a>**[SPEC-EDIT-008](traceability-matrix.ja.md#spec-edit-008)** | 何もない場所や、引き始めたノードの上で離したときは、何もしない | [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-edit-025"></a>**[SPEC-EDIT-025](traceability-matrix.ja.md#spec-edit-025)** | 図の向きに関係なく、ノードと枠の上下左右のどこからでも線を引け、どこから引いても書くコードは同じになる。シーケンス図の参加者は除く | [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | 機能 | ST 4 | ✅ 実装済 |
| <a id="spec-edit-026"></a>**[SPEC-EDIT-026](traceability-matrix.ja.md#spec-edit-026)** | フローチャートの何もない所をダブルクリックすると、そこに文字の欄が出る。文字を確定すると、その場所を中心に四角のノードを足し、位置を本文に書く。位置を書けない図種は除く | [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 7 | ✅ 実装済 |
| <a id="spec-edit-027"></a>**[SPEC-EDIT-027](traceability-matrix.ja.md#spec-edit-027)** | 枠の中の何もない所をダブルクリックすると、その場所のいちばん内側の枠に入るノードを足す | [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-edit-028"></a>**[SPEC-EDIT-028](traceability-matrix.ja.md#spec-edit-028)** | ノードと位置は 1 回で書き、1 回の「元に戻す」で一緒に消える。Escape を押すか、文字を入れずに確定したときは、本文も履歴も変えない | [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-edit-029"></a>**[SPEC-EDIT-029](traceability-matrix.ja.md#spec-edit-029)** | ダブルクリックで足しても、表示の位置と拡大率を変えず、続けて次を書ける | [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | 機能 | ST 4 | ✅ 実装済 |
| <a id="spec-edit-030"></a>**[SPEC-EDIT-030](traceability-matrix.ja.md#spec-edit-030)** | フローチャートで選んだノードを一つでも複数でもコピーして貼り付け、または複製できる。新しい ID を付け、名前と形、選択内の矢印だけを保ってまとめてずらす。1 回で取り消せ、コード欄のキー操作は保つ。安全に書けなければ理由を示して断る | [REQ-EDIT-01-02](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-edit-009"></a>**[SPEC-EDIT-009](traceability-matrix.ja.md#spec-edit-009)** | 選んだノードと矢印を、Delete・Backspace・ボタンで消す。Ctrl か Shift を押しながら選ぶと、まとめて消せる | [REQ-EDIT-01-03](requirements-spec.ja.md#edit) | 機能 | ST 6 | ✅ 実装済 |
| <a id="spec-edit-010"></a>**[SPEC-EDIT-010](traceability-matrix.ja.md#spec-edit-010)** | ノードを消すと、つながる矢印と、それを指す書式なども消す。矢印を消しても、両端のノードは残す | [REQ-EDIT-01-03](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-edit-011"></a>**[SPEC-EDIT-011](traceability-matrix.ja.md#spec-edit-011)** | 文字を入力している間の Delete と Backspace では、図から消さない | [REQ-EDIT-01-03](requirements-spec.ja.md#edit) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-edit-014"></a>**[SPEC-EDIT-014](traceability-matrix.ja.md#spec-edit-014)** | フローチャートとスイムレーン図で矢印を 1 本選ぶと、両端に丸が出る。丸を別のノードへ引いて離すと、その端のつなぎ先が変わり、矢印は選ばれたままになる | [REQ-EDIT-01-04](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-edit-015"></a>**[SPEC-EDIT-015](traceability-matrix.ja.md#spec-edit-015)** | 矢印の種類と文字、ほかの矢印、ノードの定義と入っている枠、矢印の順番と linkStyle の対象を保つ | [REQ-EDIT-01-04](requirements-spec.ja.md#edit) | 機能 | IT 3、ST 2 | ✅ 実装済 |
| <a id="spec-edit-016"></a>**[SPEC-EDIT-016](traceability-matrix.ja.md#spec-edit-016)** | 何もない所か同じノードの上で離すか、Escape を押すと、何も変えない。安全に付け替えられないときは、理由を出して断る | [REQ-EDIT-01-04](requirements-spec.ja.md#edit) | 機能 | IT 2、ST 1 | ✅ 実装済 |
| <a id="spec-edit-017"></a>**[SPEC-EDIT-017](traceability-matrix.ja.md#spec-edit-017)** | 実線の矢印（-->）、点線の矢印（-.->）、太線の矢印（==>）、矢印なしの線（---、-.-、===）を、図と SVG・PNG で描き分ける | [REQ-EDIT-01-05](requirements-spec.ja.md#edit) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-edit-018"></a>**[SPEC-EDIT-018](traceability-matrix.ja.md#spec-edit-018)** | フローチャートとスイムレーン図で矢印を 1 本選ぶと、実線・点線・太線の矢印と、矢印なしの線を選べる。両端、文字とその書き方、長さ、矢印の順番、linkStyle の対象を保つ | [REQ-EDIT-01-05](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-edit-019"></a>**[SPEC-EDIT-019](traceability-matrix.ja.md#spec-edit-019)** | 同じ 2 点間の複数の矢印、つながった書き方、& でまとめた書き方でも、選んだ 1 本だけを変える。安全に変えられないときは、理由を出して断る | [REQ-EDIT-01-05](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-edit-020"></a>**[SPEC-EDIT-020](traceability-matrix.ja.md#spec-edit-020)** | フローチャートとスイムレーン図でノードを 1 つ選ぶと、四角・角丸・ひし形・丸・円柱を選べる。ID・ラベル・矢印・位置・スタイルを保ち、矢印は新しい形の輪郭につなぎ直す | [REQ-EDIT-01-06](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 5 | ✅ 実装済 |
| <a id="spec-edit-021"></a>**[SPEC-EDIT-021](traceability-matrix.ja.md#spec-edit-021)** | 同じノードを何か所に書いてあっても、形を決めている 1 か所だけを変える。新しい括弧の中で読めなくなるラベルは、引用符で囲む。形やラベルを @{ } で書いたノードは、理由を出して断る | [REQ-EDIT-01-06](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-edit-022"></a>**[SPEC-EDIT-022](traceability-matrix.ja.md#spec-edit-022)** | フローチャートとスイムレーン図では、図の上に、今の向きを示し、TB・TD・BT・LR・RL を選べる欄が出る。選ぶと、画面と SVG・PNG のノードが新しい向きに並ぶ | [REQ-EDIT-01-07](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 5 | ✅ 実装済 |
| <a id="spec-edit-023"></a>**[SPEC-EDIT-023](traceability-matrix.ja.md#spec-edit-023)** | 見出しの向きだけを書き換える。graph や flowchart の書き方、サブグラフの中の向き、そのほかの本文を保つ。見出しに向きがなければ、書き足す | [REQ-EDIT-01-07](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-edit-024"></a>**[SPEC-EDIT-024](traceability-matrix.ja.md#spec-edit-024)** | 向きを変えても、手で決めた位置は消さない。そのノードを動かしていないことと、すべてを並べ直す方法を知らせる | [REQ-EDIT-01-07](requirements-spec.ja.md#edit) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-edit-012"></a>**[SPEC-EDIT-012](traceability-matrix.ja.md#spec-edit-012)** | 本文に誤りがある間は、図からの編集を断り、理由を出す | [REQ-EDIT-02](requirements-spec.ja.md#edit) | 機能 | IT 1、ST 4 | ✅ 実装済 |
| <a id="spec-edit-013"></a>**[SPEC-EDIT-013](traceability-matrix.ja.md#spec-edit-013)** | 安全に書き換えられない書き方なら、断って理由を出す | [REQ-EDIT-02](requirements-spec.ja.md#edit) | 機能 | IT 2、ST 3 | ✅ 実装済 |

## MOVE — 配置の調整

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-move-001"></a>**[SPEC-MOVE-001](traceability-matrix.ja.md#spec-move-001)** | ノードをドラッグして離すと、その位置を本文に書く。ほかのノードは動かさない。別の枠へ移すときは SPEC-GROUP-012 に従う | [REQ-MOVE-01](requirements-spec.ja.md#move) | 機能 | IT 1、ST 6 | ✅ 実装済 |
| <a id="spec-move-002"></a>**[SPEC-MOVE-002](traceability-matrix.ja.md#spec-move-002)** | 本文に位置が書かれたノードは、その位置に表示する | [REQ-MOVE-01](requirements-spec.ja.md#move) | 機能 | UT 1、IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-move-003"></a>**[SPEC-MOVE-003](traceability-matrix.ja.md#spec-move-003)** | 動かしている間も、つながる矢印を付いてこさせる | [REQ-MOVE-01](requirements-spec.ja.md#move) | 機能 | UT 1、ST 1 | ✅ 実装済 |
| <a id="spec-move-004"></a>**[SPEC-MOVE-004](traceability-matrix.ja.md#spec-move-004)** | `min_drag`（5 px）より短い移動では、位置を書かない | [REQ-MOVE-01](requirements-spec.ja.md#move) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-move-007"></a>**[SPEC-MOVE-007](traceability-matrix.ja.md#spec-move-007)** | ノードを押している間に図が並び直すか表示の位置が変わっても、ポインターの画面上での動きが `min_drag`（5 px）より短ければ、クリックとみなす。そのノードを選び、本文は変えない | [REQ-MOVE-01](requirements-spec.ja.md#move) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-move-005"></a>**[SPEC-MOVE-005](traceability-matrix.ja.md#spec-move-005)** | 決めた位置をすべて消して、自動の配置に戻せる | [REQ-MOVE-01](requirements-spec.ja.md#move) | 機能 | IT 2、ST 1 | ✅ 実装済 |
| <a id="spec-move-006"></a>**[SPEC-MOVE-006](traceability-matrix.ja.md#spec-move-006)** | ラベルを変えても位置を残し、ノードを消すと位置も消す | [REQ-MOVE-01](requirements-spec.ja.md#move) | 機能 | IT 1、ST 2 | ✅ 実装済 |

## HIST — 元に戻す

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-hist-001"></a>**[SPEC-HIST-001](traceability-matrix.ja.md#spec-hist-001)** | コードの編集と図の操作を、行った順に 1 つずつ元に戻し、やり直す。どちらの側からでも同じ | [REQ-HIST-01](requirements-spec.ja.md#hist) | 機能 | ST 12 | ✅ 実装済 |
| <a id="spec-hist-002"></a>**[SPEC-HIST-002](traceability-matrix.ja.md#spec-hist-002)** | 図の文字を編集している間は、その欄の中だけで戻す | [REQ-HIST-01](requirements-spec.ja.md#hist) | 機能 | ST 1 | ✅ 実装済 |

## FILE — ファイルと下書き

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-file-001"></a>**[SPEC-FILE-001](traceability-matrix.ja.md#spec-file-001)** | ファイルを開いて上書き保存する。新しい図は、保存先を選んで保存する | [REQ-FILE-01](requirements-spec.ja.md#file) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-file-002"></a>**[SPEC-FILE-002](traceability-matrix.ja.md#spec-file-002)** | 触っていない行は、改行コードと BOM を含めて元と同じまま保存する | [REQ-FILE-01](requirements-spec.ja.md#file) | 機能 | UT 1、ST 1 | ✅ 実装済 |
| <a id="spec-file-003"></a>**[SPEC-FILE-003](traceability-matrix.ja.md#spec-file-003)** | ファイルを直接扱えないブラウザでは、ダウンロードで保存する | [REQ-FILE-01](requirements-spec.ja.md#file) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-file-004"></a>**[SPEC-FILE-004](traceability-matrix.ja.md#spec-file-004)** | 保存していない変更は、確かめてから捨てる | [REQ-FILE-02](requirements-spec.ja.md#file) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-file-005"></a>**[SPEC-FILE-005](traceability-matrix.ja.md#spec-file-005)** | 開いた後にほかで書き換えられたファイルは、確かめてから上書きする | [REQ-FILE-02](requirements-spec.ja.md#file) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-file-006"></a>**[SPEC-FILE-006](traceability-matrix.ja.md#spec-file-006)** | UTF-8 でないファイルは、壊さないように開くのを断る | [REQ-FILE-02](requirements-spec.ja.md#file) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-file-007"></a>**[SPEC-FILE-007](traceability-matrix.ja.md#spec-file-007)** | 別のファイルを開いたら、前の図と履歴を残さない | [REQ-FILE-02](requirements-spec.ja.md#file) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-file-008"></a>**[SPEC-FILE-008](traceability-matrix.ja.md#spec-file-008)** | 書きかけの本文は、再読み込みしても残す。下書きが壊れていても起動する | [REQ-FILE-02](requirements-spec.ja.md#file) | 機能 | ST 2 | ✅ 実装済 |

## EXPORT — 画像と、Mermaid での確認

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-export-001"></a>**[SPEC-EXPORT-001](traceability-matrix.ja.md#spec-export-001)** | 今の本文の図を、見えている配置のまま SVG に書き出す。拡大や選択の状態は入れない | [REQ-EXPORT-01](requirements-spec.ja.md#export) | 機能 | UT 2、ST 7 | ✅ 実装済 |
| <a id="spec-export-002"></a>**[SPEC-EXPORT-002](traceability-matrix.ja.md#spec-export-002)** | PNG は、SVG の `png_scale`（2 倍）の細かさで書き出す | [REQ-EXPORT-01](requirements-spec.ja.md#export) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-export-003"></a>**[SPEC-EXPORT-003](traceability-matrix.ja.md#spec-export-003)** | 書き出せないときは、理由を出す | [REQ-EXPORT-01](requirements-spec.ja.md#export) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-export-009"></a>**[SPEC-EXPORT-009](traceability-matrix.ja.md#spec-export-009)** | 図全体を、PNG の書き出しと同じ画像として、ファイルに保存せずにクリップボードへコピーできる。コピーしたことを知らせる | [REQ-EXPORT-01](requirements-spec.ja.md#export) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-export-010"></a>**[SPEC-EXPORT-010](traceability-matrix.ja.md#spec-export-010)** | 許可がない、対応していないなどでコピーできないときは、理由と、代わりに PNG で保存できることを出す | [REQ-EXPORT-01](requirements-spec.ja.md#export) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-export-004"></a>**[SPEC-EXPORT-004](traceability-matrix.ja.md#spec-export-004)** | 今の本文を、本物の Mermaid で描いて表示する | [REQ-EXPORT-02](requirements-spec.ja.md#export) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-export-005"></a>**[SPEC-EXPORT-005](traceability-matrix.ja.md#spec-export-005)** | その図を、SVG と PNG に書き出す | [REQ-EXPORT-02](requirements-spec.ja.md#export) | 機能 | UT 1、ST 1 | ✅ 実装済 |
| <a id="spec-export-006"></a>**[SPEC-EXPORT-006](traceability-matrix.ja.md#spec-export-006)** | 動かした位置が反映されないときは、そのことを知らせる | [REQ-EXPORT-02](requirements-spec.ja.md#export) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-export-007"></a>**[SPEC-EXPORT-007](traceability-matrix.ja.md#spec-export-007)** | 本文に誤りがあれば、開かずに理由を出す | [REQ-EXPORT-02](requirements-spec.ja.md#export) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-export-008"></a>**[SPEC-EXPORT-008](traceability-matrix.ja.md#spec-export-008)** | 確認の画面を開いている間のキー操作は、後ろの図に効かせない | [REQ-EXPORT-02](requirements-spec.ja.md#export) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-export-011"></a>**[SPEC-EXPORT-011](traceability-matrix.ja.md#spec-export-011)** | Mermaid での確認画面とそこから書き出す画像は、白黒とグレーを基本とし、本文で指定した色やテーマを残す。本文と編集画面の配色は変えない | [REQ-EXPORT-02](requirements-spec.ja.md#export) | 機能 | IT 2、ST 1 | ✅ 実装済 |

## VSC — VS Code の拡張機能

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-vsc-001"></a>**[SPEC-VSC-001](traceability-matrix.ja.md#spec-vsc-001)** | .mmd か .mermaid を開くと、コードの右の列に図も開く。入力の位置はコードに残す | [REQ-VSC-01](requirements-spec.ja.md#vsc) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-vsc-013"></a>**[SPEC-VSC-013](traceability-matrix.ja.md#spec-vsc-013)** | 図のタブには「図エディタ」とファイル名を出し、コードのタブと見分けられるようにする | [REQ-VSC-01](requirements-spec.ja.md#vsc) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-vsc-002"></a>**[SPEC-VSC-002](traceability-matrix.ja.md#spec-vsc-002)** | 別のファイルやタブを選んだときも、コードは左、図は右の列に出す | [REQ-VSC-01](requirements-spec.ja.md#vsc) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-vsc-003"></a>**[SPEC-VSC-003](traceability-matrix.ja.md#spec-vsc-003)** | 自動で開かない設定と、ボタンで図を開く方法を用意する。閉じた図は、そのコードに切り替えるまで開き直さない | [REQ-VSC-01](requirements-spec.ja.md#vsc) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-vsc-025"></a>**[SPEC-VSC-025](traceability-matrix.ja.md#spec-vsc-025)** | Shift を押しながらのドラッグで選んだことを VS Code に残し、後から開いた図では案内しない | [REQ-VSC-01](requirements-spec.ja.md#vsc) | 機能 | UT 1、ST 1 | ✅ 実装済 |
| <a id="spec-vsc-004"></a>**[SPEC-VSC-004](traceability-matrix.ja.md#spec-vsc-004)** | コードを変えると、図に反映する | [REQ-VSC-01](requirements-spec.ja.md#vsc) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-vsc-005"></a>**[SPEC-VSC-005](traceability-matrix.ja.md#spec-vsc-005)** | 図を操作すると、本文の該当箇所だけを書き換える。改行コードは変えない | [REQ-VSC-01](requirements-spec.ja.md#vsc) | 機能 | ST 27 | ✅ 実装済 |
| <a id="spec-vsc-006"></a>**[SPEC-VSC-006](traceability-matrix.ja.md#spec-vsc-006)** | 図の操作を、図の画面からも 1 回ずつ元に戻し、やり直せる | [REQ-VSC-01](requirements-spec.ja.md#vsc) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-vsc-007"></a>**[SPEC-VSC-007](traceability-matrix.ja.md#spec-vsc-007)** | 図の文字を入力している途中の Ctrl+S では、その文字も入れて保存する | [REQ-VSC-01](requirements-spec.ja.md#vsc) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-vsc-008"></a>**[SPEC-VSC-008](traceability-matrix.ja.md#spec-vsc-008)** | 図の操作と本文の変更が行き違ったときは、古い位置で書き換えずに断り、今の本文の図に戻す | [REQ-VSC-01](requirements-spec.ja.md#vsc) | 機能 | UT 1 | ✅ 実装済 |
| <a id="spec-vsc-009"></a>**[SPEC-VSC-009](traceability-matrix.ja.md#spec-vsc-009)** | 見えている配置のまま、SVG と PNG を選んだ場所に保存する | [REQ-VSC-02](requirements-spec.ja.md#vsc) | 機能 | UT 1、ST 2 | ✅ 実装済 |
| <a id="spec-vsc-010"></a>**[SPEC-VSC-010](traceability-matrix.ja.md#spec-vsc-010)** | 本物の Mermaid で描いた図を表示し、SVG と PNG で保存する | [REQ-VSC-02](requirements-spec.ja.md#vsc) | 機能 | UT 1、ST 1 | ✅ 実装済 |
| <a id="spec-vsc-011"></a>**[SPEC-VSC-011](traceability-matrix.ja.md#spec-vsc-011)** | 誤りのある場所に波線を引き、「問題」の一覧に理由を出す。直すか閉じると消す。図を開いていなくても働く | [REQ-VSC-03](requirements-spec.ja.md#vsc) | 機能 | UT 1、ST 2 | ✅ 実装済 |
| <a id="spec-vsc-012"></a>**[SPEC-VSC-012](traceability-matrix.ja.md#spec-vsc-012)** | 図にできない種類の本文は、誤りとはせず、情報として 1 つだけ知らせる。何も書いていない本文には何も出さない | [REQ-VSC-03](requirements-spec.ja.md#vsc) | 機能 | UT 1 | ✅ 実装済 |
| <a id="spec-vsc-014"></a>**[SPEC-VSC-014](traceability-matrix.ja.md#spec-vsc-014)** | Markdown の mermaid のブロックの上に「図エディタで開く」を出し、押すとそのブロックの図を右に開く | [REQ-VSC-04](requirements-spec.ja.md#vsc) | 機能 | UT 1、ST 1 | ✅ 実装済 |
| <a id="spec-vsc-015"></a>**[SPEC-VSC-015](traceability-matrix.ja.md#spec-vsc-015)** | 図を変えると、そのブロックの中だけを、字下げを保って書き換える。前後の文章やほかのブロックは変わらない | [REQ-VSC-04](requirements-spec.ja.md#vsc) | 機能 | UT 2、ST 1 | ✅ 実装済 |
| <a id="spec-vsc-016"></a>**[SPEC-VSC-016](traceability-matrix.ja.md#spec-vsc-016)** | 前に行が増えても、同じブロックを追いかける。ブロックが消えたら、書き換えずに理由を出す | [REQ-VSC-04](requirements-spec.ja.md#vsc) | 機能 | UT 2、ST 2 | ✅ 実装済 |
| <a id="spec-vsc-017"></a>**[SPEC-VSC-017](traceability-matrix.ja.md#spec-vsc-017)** | 元に戻す・保存は、Markdown の文書のものを使う | [REQ-VSC-04](requirements-spec.ja.md#vsc) | 機能 | UT 1、ST 2 | ✅ 実装済 |
| <a id="spec-vsc-018"></a>**[SPEC-VSC-018](traceability-matrix.ja.md#spec-vsc-018)** | 図で選ぶと、VS Code のエディタでコードを強調する。Markdown では、選んだブロックの中だけに付ける。図を閉じるか、開き直すと消す | [REQ-VSC-05](requirements-spec.ja.md#vsc) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-vsc-019"></a>**[SPEC-VSC-019](traceability-matrix.ja.md#spec-vsc-019)** | VS Code のエディタでカーソルを動かすと、その所の要素を図で示す。Markdown では、開いているブロックの中にカーソルがあるときだけにする。図からの書き換えで動いたカーソルは、数えない | [REQ-VSC-05](requirements-spec.ja.md#vsc) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-vsc-020"></a>**[SPEC-VSC-020](traceability-matrix.ja.md#spec-vsc-020)** | コマンド「新しいブレストの面」で、flowchart TD だけの新しい文書を図で開く。ファイルは作らない。コマンドの名前は表示言語に合わせる。開き終わったら、クリックしなくても図でキーが効く | [REQ-VSC-06](requirements-spec.ja.md#vsc) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-vsc-021"></a>**[SPEC-VSC-021](traceability-matrix.ja.md#spec-vsc-021)** | 面を保存すると保存先を選べ、やめても書いたものは残る。.mmd で保存した後は、コードと図を並べて出し、古いタブを残さない | [REQ-VSC-06](requirements-spec.ja.md#vsc) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-vsc-022"></a>**[SPEC-VSC-022](traceability-matrix.ja.md#spec-vsc-022)** | 設定 canvextMermaid.alignDecisions をオンにすると、分岐の線を角に揃える。はじめはオフ。変えると、開いている図にもすぐ反映する | [REQ-VSC-07](requirements-spec.ja.md#vsc) | 機能 | UT 1、ST 2 | ✅ 実装済 |
| <a id="spec-vsc-023"></a>**[SPEC-VSC-023](traceability-matrix.ja.md#spec-vsc-023)** | 図の上の「分岐を角に揃える」で、設定 canvextMermaid.alignDecisions を切り替える。ワークスペースに設定があればそれを、なければ利用者の設定を書き換える。書けなければ理由を出し、図をもとに戻す | [REQ-VSC-07](requirements-spec.ja.md#vsc) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-vsc-024"></a>**[SPEC-VSC-024](traceability-matrix.ja.md#spec-vsc-024)** | 設定 canvextMermaid.alignToFlow をオンにすると、線を流れに揃える。はじめはオフ。分岐の設定と同じく、図の上の「流れに揃える」でも切り替えられる | [REQ-VSC-07](requirements-spec.ja.md#vsc) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-vsc-026"></a>**[SPEC-VSC-026](traceability-matrix.ja.md#spec-vsc-026)** | 設定 canvextMermaid.lineJumps をオンにすると、交わる線を飛び越えさせる。はじめはオフ。分岐の設定と同じく、図の上の「線のジャンプ」でも切り替えられる | [REQ-VSC-07](requirements-spec.ja.md#vsc) | 機能 | ST 1 | ✅ 実装済 |

## STATE — 状態遷移図

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-state-001"></a>**[SPEC-STATE-001](traceability-matrix.ja.md#spec-state-001)** | stateDiagram か stateDiagram-v2 で始まる本文から、状態と矢印と、矢印の文字を読み取る | [REQ-STATE-01](requirements-spec.ja.md#state) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-state-002"></a>**[SPEC-STATE-002](traceability-matrix.ja.md#spec-state-002)** | 開始・終了・分岐（choice）・分割と合流（fork・join）を、それぞれの形で表示する | [REQ-STATE-01](requirements-spec.ja.md#state) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-state-003"></a>**[SPEC-STATE-003](traceability-matrix.ja.md#spec-state-003)** | 図から状態を足し、つなぎ、状態と矢印の文字を変えられる | [REQ-STATE-01](requirements-spec.ja.md#state) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-state-004"></a>**[SPEC-STATE-004](traceability-matrix.ja.md#spec-state-004)** | 選んだ状態を、ボタンで開始と終了につなげる | [REQ-STATE-01](requirements-spec.ja.md#state) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-state-009"></a>**[SPEC-STATE-009](traceability-matrix.ja.md#spec-state-009)** | 枠の中の状態を選ぶと、その枠の開始と終了にもボタンでつなげる。矢印は枠の中に書く | [REQ-STATE-01](requirements-spec.ja.md#state) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-state-005"></a>**[SPEC-STATE-005](traceability-matrix.ja.md#spec-state-005)** | 状態を消すと、つながる矢印とメモも消す。矢印を消しても、両端の状態は残す | [REQ-STATE-01](requirements-spec.ja.md#state) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-state-008"></a>**[SPEC-STATE-008](traceability-matrix.ja.md#spec-state-008)** | 本物の Mermaid で描いて確かめられる | [REQ-STATE-01](requirements-spec.ja.md#state) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-state-006"></a>**[SPEC-STATE-006](traceability-matrix.ja.md#spec-state-006)** | 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [REQ-STATE-02](requirements-spec.ja.md#state) | 機能 | IT 3、ST 1 | ✅ 実装済 |
| <a id="spec-state-007"></a>**[SPEC-STATE-007](traceability-matrix.ja.md#spec-state-007)** | 履歴の状態など、まだ表示できないものがあれば知らせる | [REQ-STATE-02](requirements-spec.ja.md#state) | 機能 | ST 1 | ✅ 実装済 |

## SEQ — シーケンス図

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-seq-001"></a>**[SPEC-SEQ-001](traceability-matrix.ja.md#spec-seq-001)** | sequenceDiagram で始まる本文から、参加者とメッセージを、枠の中も含めて本文の順に読み取る | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-seq-002"></a>**[SPEC-SEQ-002](traceability-matrix.ja.md#spec-seq-002)** | 参加者を左から、メッセージを上から順に、文字が重ならないように並べて表示する | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | UT 1、IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-seq-003"></a>**[SPEC-SEQ-003](traceability-matrix.ja.md#spec-seq-003)** | 図から参加者とメッセージを足し、名前と文字を変えられる | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-seq-004"></a>**[SPEC-SEQ-004](traceability-matrix.ja.md#spec-seq-004)** | 図からメッセージの上下の順番と、参加者の左右の順番を変えられる | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-seq-005"></a>**[SPEC-SEQ-005](traceability-matrix.ja.md#spec-seq-005)** | 参加者を消すと、そのメッセージも消す。メッセージを消しても、参加者とその並びは残す | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-seq-008"></a>**[SPEC-SEQ-008](traceability-matrix.ja.md#spec-seq-008)** | 本物の Mermaid で描いて確かめられる | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-seq-009"></a>**[SPEC-SEQ-009](traceability-matrix.ja.md#spec-seq-009)** | autonumber で付けたメッセージの番号を、Mermaid と同じ数え方で、線の始まりに表示する | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | UT 1、IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-seq-010"></a>**[SPEC-SEQ-010](traceability-matrix.ja.md#spec-seq-010)** | 活性を、縦の線の上の帯として、Mermaid と同じ重ね方で表示し、矢印を帯の縁につなぐ | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | UT 1、IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-seq-011"></a>**[SPEC-SEQ-011](traceability-matrix.ja.md#spec-seq-011)** | 図からメッセージに、活性の始まりと終わりを付け外しできる。始まりを外すと、組になる終わりも、`-` でも `deactivate` の行でも、1 回の操作で外す。始まる前に終わる活性ができるなら、理由を出す | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-seq-012"></a>**[SPEC-SEQ-012](traceability-matrix.ja.md#spec-seq-012)** | alt や loop などの枠を、中のメッセージと関係する参加者を囲み、種類・条件・区切りを付けて表示する。入れ子の内側ほど小さくし、rect は背景の色で表示する | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | UT 1、IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-seq-013"></a>**[SPEC-SEQ-013](traceability-matrix.ja.md#spec-seq-013)** | 図で選んだメッセージを alt・opt・loop で囲める。区切りを足し、条件の文字を変え、中身を残して枠や区切りだけを外せる | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-seq-014"></a>**[SPEC-SEQ-014](traceability-matrix.ja.md#spec-seq-014)** | 参加者の箱・人・データベースと活性の帯を、画面・SVG・PNG で、すべて同じ標準の色にする。並べ替えや入れ子でも変えない。Mermaid には、参加者の色の書き方がない | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | UT 1、IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-seq-015"></a>**[SPEC-SEQ-015](traceability-matrix.ja.md#spec-seq-015)** | 実線と破線、->>・-x・-) の先と、先のない線を、図と SVG・PNG で描き分ける。自分へのメッセージも同じ | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-seq-016"></a>**[SPEC-SEQ-016](traceability-matrix.ja.md#spec-seq-016)** | メッセージを 1 つ選ぶと、今の種類を示す欄が出て、->>、-->>、->、-->、-x、--x、-)、--) に変えられる。送り手と受け手、文字、順番、活性の + と -、番号、枠を保つ | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | ST 3 | ✅ 実装済 |
| <a id="spec-seq-017"></a>**[SPEC-SEQ-017](traceability-matrix.ja.md#spec-seq-017)** | 題を図の上に表示する。box は、はじめの参加者から終わりの参加者までを囲み、見出しと色を付けて表示する。SVG・PNG も同じ | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | UT 1、IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-seq-018"></a>**[SPEC-SEQ-018](traceability-matrix.ja.md#spec-seq-018)** | 題を足し、ダブルクリックで変え、消せる | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-seq-019"></a>**[SPEC-SEQ-019](traceability-matrix.ja.md#spec-seq-019)** | となり合った参加者を選んで box で囲める。見出しを変えられ、参加者・メッセージ・活性・メモを残して、囲みだけを外せる | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-seq-020"></a>**[SPEC-SEQ-020](traceability-matrix.ja.md#spec-seq-020)** | 途中で現れる参加者を囲みに入れる、離れた参加者やすでに囲まれた参加者を囲むなど、囲みの境目を壊す編集は、理由を出して断る | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-seq-021"></a>**[SPEC-SEQ-021](traceability-matrix.ja.md#spec-seq-021)** | ライフラインのどの高さからでも、別の参加者のライフラインか箱まで引いて、メッセージを足せる。引いている間は、その高さに横の線が出て、受け取る参加者に印が付く。Escape を押すか何もない所で離すと、何も変えない。ライフラインに重なるメッセージ・文字・メモは、そのまま選べる | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | ST 4 | ✅ 実装済 |
| <a id="spec-seq-022"></a>**[SPEC-SEQ-022](traceability-matrix.ja.md#spec-seq-022)** | ライフラインから引いたメッセージは、枠の中も含めて、引き始めた高さに合う順番に足す。参加者の並び、ほかのメッセージ、枠、メモ、活性を保つ。保てないときは理由を出す | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | UT 1、IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-seq-023"></a>**[SPEC-SEQ-023](traceability-matrix.ja.md#spec-seq-023)** | 参加者をドラッグして、囲みの中で入れ替え、囲みに入れ、外へ出し、別の囲みへ移し、囲みを越えて動かせる。離すと入る囲みに印を出し、Escape でやめられる。ボタンでも、境目を 1 段ずつ越えられる。ほかの参加者・囲み・メッセージは変わらない | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | IT 1、ST 5 | ✅ 実装済 |
| <a id="spec-seq-024"></a>**[SPEC-SEQ-024](traceability-matrix.ja.md#spec-seq-024)** | 同じライフラインの上を引くと、上の高さに、自分へのメッセージと、間のメッセージを囲んで下の高さで終わる活性を、1 回の操作で足す。そこがその参加者の活性の途中なら、その上に重ねる。引いている間は、足されるものが見える。短く動かしただけのときと Escape では、何も変えない。別の活性と途中で重なるか、枠の境目をまたぐなら、理由を出す | [REQ-SEQ-01](requirements-spec.ja.md#seq) | 機能 | UT 1、IT 1、ST 4 | ✅ 実装済 |
| <a id="spec-seq-006"></a>**[SPEC-SEQ-006](traceability-matrix.ja.md#spec-seq-006)** | 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [REQ-SEQ-02](requirements-spec.ja.md#seq) | 機能 | IT 9、ST 1 | ✅ 実装済 |
| <a id="spec-seq-007"></a>**[SPEC-SEQ-007](traceability-matrix.ja.md#spec-seq-007)** | 途中で現れる参加者など、そのまま表示できないものがあれば知らせる | [REQ-SEQ-02](requirements-spec.ja.md#seq) | 機能 | ST 1 | ✅ 実装済 |

## CLASS — クラス図

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-class-001"></a>**[SPEC-CLASS-001](traceability-matrix.ja.md#spec-class-001)** | クラスの名前・種類・型引数・属性・操作を、区切りのある箱に並べて表示する | [REQ-CLASS-01](requirements-spec.ja.md#class) | 機能 | UT 1、IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-class-002"></a>**[SPEC-CLASS-002](traceability-matrix.ja.md#spec-class-002)** | 線を、種類ごとの先の形・多重度・文字と一緒に表示し、namespace を枠で表示する | [REQ-CLASS-01](requirements-spec.ja.md#class) | 機能 | UT 1、IT 2、ST 1 | ✅ 実装済 |
| <a id="spec-class-003"></a>**[SPEC-CLASS-003](traceability-matrix.ja.md#spec-class-003)** | 図からクラスを足し、つなぎ、表示名を変えられる | [REQ-CLASS-01](requirements-spec.ja.md#class) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-class-004"></a>**[SPEC-CLASS-004](traceability-matrix.ja.md#spec-class-004)** | 線の文字・種類・向きを変えられる | [REQ-CLASS-01](requirements-spec.ja.md#class) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-class-005"></a>**[SPEC-CLASS-005](traceability-matrix.ja.md#spec-class-005)** | クラスを消すと、つながる線とメモ、空になった namespace も消す。線を消しても、両端のクラスは残す | [REQ-CLASS-01](requirements-spec.ja.md#class) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-class-008"></a>**[SPEC-CLASS-008](traceability-matrix.ja.md#spec-class-008)** | 画像に書き出せ、本物の Mermaid で描いて確かめられる | [REQ-CLASS-01](requirements-spec.ja.md#class) | 機能 | UT 1、ST 2 | ✅ 実装済 |
| <a id="spec-class-009"></a>**[SPEC-CLASS-009](traceability-matrix.ja.md#spec-class-009)** | 属性と操作を、図から足し、変え、消せる。書いてある場所（class A { … } の中か A : …）で直す | [REQ-CLASS-01](requirements-spec.ja.md#class) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-class-010"></a>**[SPEC-CLASS-010](traceability-matrix.ja.md#spec-class-010)** | 属性と操作の公開範囲（+・-・#・~）、抽象（*）、静的（$）と、同じ種類の中の並び順を変えられる | [REQ-CLASS-01](requirements-spec.ja.md#class) | 機能 | UT 1、ST 1 | ✅ 実装済 |
| <a id="spec-class-011"></a>**[SPEC-CLASS-011](traceability-matrix.ja.md#spec-class-011)** | クラスの種類（<<interface>>）と型引数（A~T~）、線の両端の多重度を、図から付け、変え、外せる | [REQ-CLASS-01](requirements-spec.ja.md#class) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-class-012"></a>**[SPEC-CLASS-012](traceability-matrix.ja.md#spec-class-012)** | 選んだクラスを新しい namespace で囲め、今ある namespace へ入れ、外へ出せる。namespace の中にクラスを足せる。線・メモ・属性と操作は残る | [REQ-CLASS-01](requirements-spec.ja.md#class) | 機能 | IT 1、ST 4 | ✅ 実装済 |
| <a id="spec-class-013"></a>**[SPEC-CLASS-013](traceability-matrix.ja.md#spec-class-013)** | namespace の表示名を変えられ、クラス・線・メモを残して枠だけを外せる | [REQ-CLASS-01](requirements-spec.ja.md#class) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-class-014"></a>**[SPEC-CLASS-014](traceability-matrix.ja.md#spec-class-014)** | 中の namespace がほかと同じ名前になるときと、中のクラスがほかの namespace にも書いてあるときは、枠を外さずに理由を出す | [REQ-CLASS-01](requirements-spec.ja.md#class) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-class-006"></a>**[SPEC-CLASS-006](traceability-matrix.ja.md#spec-class-006)** | 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [REQ-CLASS-02](requirements-spec.ja.md#class) | 機能 | IT 2、ST 1 | ✅ 実装済 |
| <a id="spec-class-007"></a>**[SPEC-CLASS-007](traceability-matrix.ja.md#spec-class-007)** | () で書いたインターフェースなど、まだ表示できないものがあれば知らせる | [REQ-CLASS-02](requirements-spec.ja.md#class) | 機能 | IT 1 | ✅ 実装済 |

## ER — ER 図

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-er-001"></a>**[SPEC-ER-001](traceability-matrix.ja.md#spec-er-001)** | エンティティを、属性の表（型・名前・キー・説明）と一緒に表示する | [REQ-ER-01](requirements-spec.ja.md#er) | 機能 | UT 2、IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-er-002"></a>**[SPEC-ER-002](traceability-matrix.ja.md#spec-er-002)** | 関係の線を、両端の数の記号・実線か点線・文字と一緒に表示し、subgraph を枠で表示する | [REQ-ER-01](requirements-spec.ja.md#er) | 機能 | UT 1、IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-er-003"></a>**[SPEC-ER-003](traceability-matrix.ja.md#spec-er-003)** | 図からエンティティを足し、つなぎ、表示名を変えられる | [REQ-ER-01](requirements-spec.ja.md#er) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-er-004"></a>**[SPEC-ER-004](traceability-matrix.ja.md#spec-er-004)** | 関係の文字・両端の数・実線か点線かを変えられる | [REQ-ER-01](requirements-spec.ja.md#er) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-er-005"></a>**[SPEC-ER-005](traceability-matrix.ja.md#spec-er-005)** | エンティティを消すと、つながる線と、空になった subgraph も消す。線を消しても、両端のエンティティは残す | [REQ-ER-01](requirements-spec.ja.md#er) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-er-009"></a>**[SPEC-ER-009](traceability-matrix.ja.md#spec-er-009)** | エンティティに属性を足し、行をダブルクリックして型・名前・キー・説明を変えられる | [REQ-ER-01](requirements-spec.ja.md#er) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-er-010"></a>**[SPEC-ER-010](traceability-matrix.ja.md#spec-er-010)** | エンティティ・コメント・関係を保ったまま、属性行を並べ替えたり選んだ行を消したりできる | [REQ-ER-01](requirements-spec.ja.md#er) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-er-008"></a>**[SPEC-ER-008](traceability-matrix.ja.md#spec-er-008)** | 画像に書き出せ、本物の Mermaid で描いて確かめられる | [REQ-ER-01](requirements-spec.ja.md#er) | 機能 | UT 1、ST 1 | ✅ 実装済 |
| <a id="spec-er-006"></a>**[SPEC-ER-006](traceability-matrix.ja.md#spec-er-006)** | 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [REQ-ER-02](requirements-spec.ja.md#er) | 機能 | IT 3、ST 3 | ✅ 実装済 |
| <a id="spec-er-007"></a>**[SPEC-ER-007](traceability-matrix.ja.md#spec-er-007)** | まだ表示できないものがあれば知らせる | [REQ-ER-02](requirements-spec.ja.md#er) | 機能 | IT 1 | ✅ 実装済 |

## MIND — マインドマップ

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-mind-001"></a>**[SPEC-MIND-001](traceability-matrix.ja.md#spec-mind-001)** | 根と枝を、本物の Mermaid と同じく根を真ん中に両側へ広げて、形（四角・角丸・丸）と一緒に表示する | [REQ-MIND-01](requirements-spec.ja.md#mind) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-mind-002"></a>**[SPEC-MIND-002](traceability-matrix.ja.md#spec-mind-002)** | 選んだ枝の下に子を、同じ段にとなりの枝を足せる。何もなければ、根を足せる | [REQ-MIND-01](requirements-spec.ja.md#mind) | 機能 | IT 2、ST 3 | ✅ 実装済 |
| <a id="spec-mind-003"></a>**[SPEC-MIND-003](traceability-matrix.ja.md#spec-mind-003)** | 枝の文字を変えられる | [REQ-MIND-01](requirements-spec.ja.md#mind) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-mind-004"></a>**[SPEC-MIND-004](traceability-matrix.ja.md#spec-mind-004)** | 枝を、別の枝の上で離すか、その枝から線を引くと、下の枝と一緒にその下へ移せる。根は移せず、自分の下へも移せない | [REQ-MIND-01](requirements-spec.ja.md#mind) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-mind-009"></a>**[SPEC-MIND-009](traceability-matrix.ja.md#spec-mind-009)** | 枝から線を引いて何もない所で離すと、その枝の最後の子として新しい枝を足し、すぐ名前を入力できる | [REQ-MIND-01](requirements-spec.ja.md#mind) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-mind-010"></a>**[SPEC-MIND-010](traceability-matrix.ja.md#spec-mind-010)** | 線を引いている間、離すと枝が足される所では、線の先に新しい枝の形を出す。わずかに引いただけのとき、Escape でやめたとき、もとの枝やボタンの上で離したときは、何も足さず、何も移さない | [REQ-MIND-01](requirements-spec.ja.md#mind) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-mind-011"></a>**[SPEC-MIND-011](traceability-matrix.ja.md#spec-mind-011)** | 親と子など、選んだ 2 つの枝の場所を入れ替えられる。文字・形・アイコン・クラスは枝と一緒に移り、下の枝はもとの場所に残る。入れ替えた後も、2 つを選んだままにする | [REQ-MIND-01](requirements-spec.ja.md#mind) | 機能 | IT 1、ST 4 | ✅ 実装済 |
| <a id="spec-mind-005"></a>**[SPEC-MIND-005](traceability-matrix.ja.md#spec-mind-005)** | 枝を消すと、下の枝も消える。根は消せない | [REQ-MIND-01](requirements-spec.ja.md#mind) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-mind-008"></a>**[SPEC-MIND-008](traceability-matrix.ja.md#spec-mind-008)** | 画像に書き出せ、本物の Mermaid で描いて確かめられる | [REQ-MIND-01](requirements-spec.ja.md#mind) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-mind-006"></a>**[SPEC-MIND-006](traceability-matrix.ja.md#spec-mind-006)** | 書いてある字下げの幅と文字を保つ。書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [REQ-MIND-02](requirements-spec.ja.md#mind) | 機能 | IT 6、ST 2 | ✅ 実装済 |
| <a id="spec-mind-007"></a>**[SPEC-MIND-007](traceability-matrix.ja.md#spec-mind-007)** | アイコンや、雲・爆発・六角形の形など、まだ表示できないものがあれば知らせる | [REQ-MIND-02](requirements-spec.ja.md#mind) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-mind-012"></a>**[SPEC-MIND-012](traceability-matrix.ja.md#spec-mind-012)** | 下に枝のある枝のボタンで、下の枝をすべて隠し、もう一度押すと元に戻せる。閉じた枝には隠れている数を出す。残りの枝と表示は動かさない。本文と、元に戻すの履歴は変わらない | [REQ-MIND-03](requirements-spec.ja.md#mind) | 機能 | IT 3、ST 3 | ✅ 実装済 |
| <a id="spec-mind-016"></a>**[SPEC-MIND-016](traceability-matrix.ja.md#spec-mind-016)** | 閉じた枝の下に場所が空いている間は、その場所を詰めて図を中央に寄せるボタンを出す。詰めた枝を開くと、また場所を空ける | [REQ-MIND-03](requirements-spec.ja.md#mind) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-mind-013"></a>**[SPEC-MIND-013](traceability-matrix.ja.md#spec-mind-013)** | 閉じた枝を移す・消すと、隠れている枝も一緒に移る・消える。図から文字を変えても閉じたままで、その下に枝を足すか移すと開く | [REQ-MIND-03](requirements-spec.ja.md#mind) | 機能 | IT 2、ST 4 | ✅ 実装済 |
| <a id="spec-mind-014"></a>**[SPEC-MIND-014](traceability-matrix.ja.md#spec-mind-014)** | 検索では隠れている枝も見つけ、見に行く枝が隠れていれば、その上の枝を開く | [REQ-MIND-03](requirements-spec.ja.md#mind) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-mind-015"></a>**[SPEC-MIND-015](traceability-matrix.ja.md#spec-mind-015)** | 見えている配置の画像は閉じたまま書き出し、本物の Mermaid で描く画像にはすべての枝を出す | [REQ-MIND-03](requirements-spec.ja.md#mind) | 機能 | ST 2 | ✅ 実装済 |

## BLOCK — ブロック図

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-block-001"></a>**[SPEC-BLOCK-001](traceability-matrix.ja.md#spec-block-001)** | 列数・箱の幅・空き（space）の数に従い、箱と入れ子のブロックを記述順に並べる | [REQ-BLOCK-01](requirements-spec.ja.md#block) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-block-002"></a>**[SPEC-BLOCK-002](traceability-matrix.ja.md#spec-block-002)** | 四角・角丸・ひし形・丸・円柱と、実線・点線の矢印や線とその文字を表示する | [REQ-BLOCK-01](requirements-spec.ja.md#block) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-block-003"></a>**[SPEC-BLOCK-003](traceability-matrix.ja.md#spec-block-003)** | 箱を足してつなぎ、箱と線の文字や枠の題を変え、箱や線を消せる | [REQ-BLOCK-01](requirements-spec.ja.md#block) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-block-004"></a>**[SPEC-BLOCK-004](traceability-matrix.ja.md#spec-block-004)** | 箱を隣の箱や空きと入れ替え、幅を列単位で変更できる | [REQ-BLOCK-01](requirements-spec.ja.md#block) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-block-005"></a>**[SPEC-BLOCK-005](traceability-matrix.ja.md#spec-block-005)** | 外側と入れ子の列数を個別に変更できる | [REQ-BLOCK-01](requirements-spec.ja.md#block) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-block-008"></a>**[SPEC-BLOCK-008](traceability-matrix.ja.md#spec-block-008)** | SVG と PNG に書き出し、本物の Mermaid で描いて確かめられる | [REQ-BLOCK-01](requirements-spec.ja.md#block) | 機能 | ST 2 | ✅ 実装済 |
| <a id="spec-block-006"></a>**[SPEC-BLOCK-006](traceability-matrix.ja.md#spec-block-006)** | 操作した箇所だけを書き換えて読み直す。安全に変更できない場合は本文を保ち、理由を示す | [REQ-BLOCK-02](requirements-spec.ja.md#block) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-block-007"></a>**[SPEC-BLOCK-007](traceability-matrix.ja.md#spec-block-007)** | 未対応の形・線・Markdown の装飾があれば知らせる | [REQ-BLOCK-02](requirements-spec.ja.md#block) | 機能 | IT 1、ST 1 | ✅ 実装済 |

## GANTT — ガントチャート

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-gantt-001"></a>**[SPEC-GANTT-001](traceability-matrix.ja.md#spec-gantt-001)** | 日付の目盛り・区分・タスクの棒・区切りの点を、本物の Mermaid と同じ日付で表示する | [REQ-GANTT-01](requirements-spec.ja.md#gantt) | 機能 | IT 2、ST 1 | ✅ 実装済 |
| <a id="spec-gantt-002"></a>**[SPEC-GANTT-002](traceability-matrix.ja.md#spec-gantt-002)** | done・active・crit を付けたタスクを見分けられる | [REQ-GANTT-01](requirements-spec.ja.md#gantt) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-gantt-010"></a>**[SPEC-GANTT-010](traceability-matrix.ja.md#spec-gantt-010)** | タスクを選ぶと done・active・crit が付いているかが分かり、状態ごとに付け外しできる。ほかの印・ID・日付・長さ・依存関係を保ち、同じ印を重ねて書かない | [REQ-GANTT-01](requirements-spec.ja.md#gantt) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-gantt-003"></a>**[SPEC-GANTT-003](traceability-matrix.ja.md#spec-gantt-003)** | タスクを足し、名前を変え、消し、上下に動かせる。ほかのタスクや click が指しているタスクは消せない | [REQ-GANTT-01](requirements-spec.ja.md#gantt) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-gantt-004"></a>**[SPEC-GANTT-004](traceability-matrix.ja.md#spec-gantt-004)** | 棒を引くと始まりが、右の端を引くと長さが変わる。after で決めた始まりと、until で決めた終わりは引けない | [REQ-GANTT-01](requirements-spec.ja.md#gantt) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-gantt-005"></a>**[SPEC-GANTT-005](traceability-matrix.ja.md#spec-gantt-005)** | after で始まりを決めたタスクは、前のタスクに合わせて動く | [REQ-GANTT-01](requirements-spec.ja.md#gantt) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-gantt-009"></a>**[SPEC-GANTT-009](traceability-matrix.ja.md#spec-gantt-009)** | 欄の幅に合わせて並べ、狭い欄でも文字の大きさを保つ。目盛りの文字は重ならず、書き出す画像は欄の幅によらない | [REQ-GANTT-01](requirements-spec.ja.md#gantt) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-gantt-008"></a>**[SPEC-GANTT-008](traceability-matrix.ja.md#spec-gantt-008)** | 画像に書き出せ、本物の Mermaid で描いて確かめられる | [REQ-GANTT-01](requirements-spec.ja.md#gantt) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-gantt-006"></a>**[SPEC-GANTT-006](traceability-matrix.ja.md#spec-gantt-006)** | 書いてある日付の書式と長さの単位を保つ。書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [REQ-GANTT-02](requirements-spec.ja.md#gantt) | 機能 | IT 3、ST 1 | ✅ 実装済 |
| <a id="spec-gantt-007"></a>**[SPEC-GANTT-007](traceability-matrix.ja.md#spec-gantt-007)** | リンクや詰めた表示など、まだ表示できないものがあれば知らせる | [REQ-GANTT-02](requirements-spec.ja.md#gantt) | 機能 | IT 1、ST 1 | ✅ 実装済 |

## LANG — 表示する言語

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-lang-001"></a>**[SPEC-LANG-001](traceability-matrix.ja.md#spec-lang-001)** | 表示言語が日本語なら日本語、それ以外なら英語で、ボタン・知らせ・足す文字を出す。VS Code では VS Code の、ブラウザ版ではブラウザの言語に合わせる | [REQ-LANG-01](requirements-spec.ja.md#lang) | 機能 | UT 1、ST 5 | ✅ 実装済 |
| <a id="spec-lang-002"></a>**[SPEC-LANG-002](traceability-matrix.ja.md#spec-lang-002)** | 読み上げと、吹き出しの文字も、同じ言語で出す | [REQ-LANG-01](requirements-spec.ja.md#lang) | 機能 | ST 1 | ✅ 実装済 |
| <a id="spec-lang-003"></a>**[SPEC-LANG-003](traceability-matrix.ja.md#spec-lang-003)** | 画面に出す文字の片方の言語を書き忘れたら、検査を失敗させる | [REQ-LANG-01](requirements-spec.ja.md#lang) | 制約 | SA 1 | ✅ 実装済 |
| <a id="spec-lang-004"></a>**[SPEC-LANG-004](traceability-matrix.ja.md#spec-lang-004)** | 文書のサイトは英語で開き、どのページにも、もう一方の言語の同じページへのリンクがある | [REQ-LANG-02](requirements-spec.ja.md#lang) | 機能 | UT 1 | ✅ 実装済 |
| <a id="spec-lang-005"></a>**[SPEC-LANG-005](traceability-matrix.ja.md#spec-lang-005)** | 要求・仕様・テストの名前と、手で書く文書の、片方の言語が欠けていたら、つながりの検査を失敗させる | [REQ-LANG-02](requirements-spec.ja.md#lang) | 機能 | UT 1 | ✅ 実装済 |

## C4 — C4 コンテナ図

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-c4-001"></a>**[SPEC-C4-001](traceability-matrix.ja.md#spec-c4-001)** | 人・システム・コンテナ・データベース・キューに名前・種類・技術・説明を表示する | [REQ-C4-01](requirements-spec.ja.md#c4) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-c4-002"></a>**[SPEC-C4-002](traceability-matrix.ja.md#spec-c4-002)** | 境界の枠で所属する要素を囲み、関係（Rel）の線・文字・技術を表示する | [REQ-C4-01](requirements-spec.ja.md#c4) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-c4-003"></a>**[SPEC-C4-003](traceability-matrix.ja.md#spec-c4-003)** | 境界の内外に要素を足し、つなぎ、要素や関係を消せる | [REQ-C4-01](requirements-spec.ja.md#c4) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-c4-004"></a>**[SPEC-C4-004](traceability-matrix.ja.md#spec-c4-004)** | 要素の名前・技術・説明を変え、省かれた技術や説明も足せる | [REQ-C4-01](requirements-spec.ja.md#c4) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-c4-005"></a>**[SPEC-C4-005](traceability-matrix.ja.md#spec-c4-005)** | 関係の技術を保ったまま選んだ線の文字を変えられる | [REQ-C4-01](requirements-spec.ja.md#c4) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-c4-006"></a>**[SPEC-C4-006](traceability-matrix.ja.md#spec-c4-006)** | ほかの引数・空白・コメント・改行を保ち、安全に書き換えられないときは本文を変えず理由を示す | [REQ-C4-01](requirements-spec.ja.md#c4) | 機能 | IT 5、ST 5 | ✅ 実装済 |
| <a id="spec-c4-007"></a>**[SPEC-C4-007](traceability-matrix.ja.md#spec-c4-007)** | 図に反映しない線の色・配置の指定や追加の欄、正確に表示できない関係を知らせる | [REQ-C4-01](requirements-spec.ja.md#c4) | 機能 | IT 2、ST 1 | ✅ 実装済 |
| <a id="spec-c4-008"></a>**[SPEC-C4-008](traceability-matrix.ja.md#spec-c4-008)** | SVG・PNG に書き出し、元の本文を Mermaid で確認できる | [REQ-C4-01](requirements-spec.ja.md#c4) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-c4-009"></a>**[SPEC-C4-009](traceability-matrix.ja.md#spec-c4-009)** | 同じ境界にある要素を選び、新しい境界で囲んで名前を付けられる。境界の名前と種類（Boundary・Enterprise_Boundary・System_Boundary・Container_Boundary）を変えられる | [REQ-C4-01](requirements-spec.ja.md#c4) | 機能 | IT 3、ST 3 | ✅ 実装済 |
| <a id="spec-c4-010"></a>**[SPEC-C4-010](traceability-matrix.ja.md#spec-c4-010)** | 境界だけを外し、中の要素・関係・コメントを残せる。別名がぶつかるときと、境界を指す関係や色の指定があるときは、行を示して断る | [REQ-C4-01](requirements-spec.ja.md#c4) | 機能 | IT 3、ST 2 | ✅ 実装済 |

## GROUP — フローチャートと状態遷移図の枠

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-group-001"></a>**[SPEC-GROUP-001](traceability-matrix.ja.md#spec-group-001)** | 枠を選んでいるときは、ノードや状態をその枠の中に足す | [REQ-GROUP-01](requirements-spec.ja.md#group) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-group-002"></a>**[SPEC-GROUP-002](traceability-matrix.ja.md#spec-group-002)** | 選んだノードや状態を、いくつでも、新しい枠で囲める。枠の中でも同じように囲める | [REQ-GROUP-01](requirements-spec.ja.md#group) | 機能 | IT 1、ST 4 | ✅ 実装済 |
| <a id="spec-group-003"></a>**[SPEC-GROUP-003](traceability-matrix.ja.md#spec-group-003)** | 枠だけを外せる。中身は残る | [REQ-GROUP-01](requirements-spec.ja.md#group) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-group-004"></a>**[SPEC-GROUP-004](traceability-matrix.ja.md#spec-group-004)** | 枠の題を、図から変えられる | [REQ-GROUP-01](requirements-spec.ja.md#group) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-group-009"></a>**[SPEC-GROUP-009](traceability-matrix.ja.md#spec-group-009)** | 状態遷移図で、状態を今ある枠の上へドラッグして離すと、その枠の中に入れる。ドラッグ中は、離すと入るいちばん内側の枠を示し、Escape でやめられる | [REQ-GROUP-01](requirements-spec.ja.md#group) | 機能 | IT 2、ST 3 | ✅ 実装済 |
| <a id="spec-group-010"></a>**[SPEC-GROUP-010](traceability-matrix.ja.md#spec-group-010)** | 状態遷移図で、枠の中の状態を、ドラッグで別の枠へ移し、枠の外へも出せる。文字・矢印・メモ・色は変わらない | [REQ-GROUP-01](requirements-spec.ja.md#group) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-group-011"></a>**[SPEC-GROUP-011](traceability-matrix.ja.md#spec-group-011)** | 状態遷移図で、枠の題をドラッグすると、枠を中身ごと別の枠へ入れ、入っている枠の外へも出せる。自分とその中の枠には入らない | [REQ-GROUP-01](requirements-spec.ja.md#group) | 機能 | UT 1、IT 2、ST 4 | ✅ 実装済 |
| <a id="spec-group-012"></a>**[SPEC-GROUP-012](traceability-matrix.ja.md#spec-group-012)** | フローチャートで、ノードを今ある枠の上へドラッグして離すと、その枠の中に入れ、枠の外で離すと外へ出す。ドラッグ中は入る枠を示し、Escape でやめられる。枠が重なる所では、いちばん内側の枠に入れる。ただし、中心が今の枠から出るまでは、ほかの枠へ移さない。位置を決めてあるノードには、離した位置を書く。ほかは自動で並べる | [REQ-GROUP-01](requirements-spec.ja.md#group) | 機能 | IT 1、ST 8 | ✅ 実装済 |
| <a id="spec-group-013"></a>**[SPEC-GROUP-013](traceability-matrix.ja.md#spec-group-013)** | ノードをほかの枠へ移しても、ID・文字・矢印と、関係のない文の順番は変わらない。別々の 2 つの枠に書かれていて所属を決められないときと、linkStyle の番号が別の矢印を指すようになるときは、理由を示して断る | [REQ-GROUP-01](requirements-spec.ja.md#group) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-group-005"></a>**[SPEC-GROUP-005](traceability-matrix.ja.md#spec-group-005)** | 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [REQ-GROUP-02](requirements-spec.ja.md#group) | 機能 | IT 3、ST 3 | ✅ 実装済 |
| <a id="spec-group-006"></a>**[SPEC-GROUP-006](traceability-matrix.ja.md#spec-group-006)** | フローチャートで、枠の縁から別の枠かノードへ、またはノードから枠へ線を引くと、枠の ID を使った矢印でつなぐ。ID のない枠には、題を変えずに ID を書き足す | [REQ-GROUP-03](requirements-spec.ja.md#group) | 機能 | IT 2、ST 5 | ✅ 実装済 |
| <a id="spec-group-007"></a>**[SPEC-GROUP-007](traceability-matrix.ja.md#spec-group-007)** | 枠につないだ矢印の文字を変え、線だけを消せる。枠と中身は残り、枠の ID だけの要らない行は残さない | [REQ-GROUP-03](requirements-spec.ja.md#group) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-group-008"></a>**[SPEC-GROUP-008](traceability-matrix.ja.md#spec-group-008)** | どの枠を指すか決められないときと、枠とその中にあるものをつなごうとしたときは、書き換えずに理由を出す | [REQ-GROUP-03](requirements-spec.ja.md#group) | 機能 | IT 2、ST 2 | ✅ 実装済 |

## JOURNEY — ユーザージャーニー

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-journey-001"></a>**[SPEC-JOURNEY-001](traceability-matrix.ja.md#spec-journey-001)** | 題・場面・作業・点数・関わる人を記述順に表示する | [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-journey-002"></a>**[SPEC-JOURNEY-002](traceability-matrix.ja.md#spec-journey-002)** | 同名の場面も別の帯に分け、点数が高いほど顔を上に置く | [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-journey-003"></a>**[SPEC-JOURNEY-003](traceability-matrix.ja.md#spec-journey-003)** | 点数 3 の作業を足し、名前の変更・並べ替え・削除ができる | [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-journey-004"></a>**[SPEC-JOURNEY-004](traceability-matrix.ja.md#spec-journey-004)** | 選んだ作業の点数を 0 から 5 の整数に変えられる | [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-journey-005"></a>**[SPEC-JOURNEY-005](traceability-matrix.ja.md#spec-journey-005)** | 関わる人をカンマ区切りで変え、空にすると人の欄を外せる | [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-journey-006"></a>**[SPEC-JOURNEY-006](traceability-matrix.ja.md#spec-journey-006)** | 操作した箇所以外の本文・コメント・改行を保つ。安全に変更できないときは本文を保って理由を示す | [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-journey-007"></a>**[SPEC-JOURNEY-007](traceability-matrix.ja.md#spec-journey-007)** | 不正な点数、区切りが曖昧な欄や図に出ない読み上げ用の説明を知らせる | [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-journey-008"></a>**[SPEC-JOURNEY-008](traceability-matrix.ja.md#spec-journey-008)** | SVG・PNG に書き出し、元の本文を Mermaid で確認できる | [REQ-JOURNEY-01](requirements-spec.ja.md#journey) | 機能 | IT 1、ST 2 | ✅ 実装済 |

## NOTE — メモ

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-note-001"></a>**[SPEC-NOTE-001](traceability-matrix.ja.md#spec-note-001)** | メモを、Mermaid と同じ置き場所と配色で出す。状態遷移図の長いメモは折り返す | [REQ-NOTE-01](requirements-spec.ja.md#note) | 機能 | UT 1、IT 2、ST 3 | ✅ 実装済 |
| <a id="spec-note-002"></a>**[SPEC-NOTE-002](traceability-matrix.ja.md#spec-note-002)** | 選んだ状態・クラス・参加者、選んだメッセージのすぐ下、クラス図の全体に、メモを足せる | [REQ-NOTE-01](requirements-spec.ja.md#note) | 機能 | IT 2、ST 3 | ✅ 実装済 |
| <a id="spec-note-003"></a>**[SPEC-NOTE-003](traceability-matrix.ja.md#spec-note-003)** | メモの文字を、図から変えられる。複数行で書いたメモは、その書き方のまま残す | [REQ-NOTE-01](requirements-spec.ja.md#note) | 機能 | IT 2、ST 1 | ✅ 実装済 |
| <a id="spec-note-004"></a>**[SPEC-NOTE-004](traceability-matrix.ja.md#spec-note-004)** | メモだけを消せる。付いていた状態・クラス・参加者は残る | [REQ-NOTE-01](requirements-spec.ja.md#note) | 機能 | IT 2、ST 1 | ✅ 実装済 |
| <a id="spec-note-006"></a>**[SPEC-NOTE-006](traceability-matrix.ja.md#spec-note-006)** | 書き出す画像にも、メモを出す | [REQ-NOTE-01](requirements-spec.ja.md#note) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-note-005"></a>**[SPEC-NOTE-005](traceability-matrix.ja.md#spec-note-005)** | 書き換えた本文を読み直し、操作したところだけが変わっていなければ、書き換えずに理由を出す | [REQ-NOTE-02](requirements-spec.ja.md#note) | 機能 | IT 2、ST 1 | ✅ 実装済 |

## REQUIREMENT — 要求図

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-requirement-001"></a>**[SPEC-REQUIREMENT-001](traceability-matrix.ja.md#spec-requirement-001)** | 6 種類の要求と要素を区別し、ID・本文・リスク・検証方法・要素の種類・参照先を表示する | [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-requirement-002"></a>**[SPEC-REQUIREMENT-002](traceability-matrix.ja.md#spec-requirement-002)** | 7 種類の関係を、名前と向きを付けて表示する。contains は始まりに丸と十字の付いた実線、ほかは点線の矢印にする | [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-requirement-003"></a>**[SPEC-REQUIREMENT-003](traceability-matrix.ja.md#spec-requirement-003)** | 要求と要素を足し、名前を変え、消せる。名前を変えると、関係や色の指定の名前も変える。使われている名前は断る | [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-requirement-004"></a>**[SPEC-REQUIREMENT-004](traceability-matrix.ja.md#spec-requirement-004)** | 要求の種類を変え、それぞれの項目を書き、消せる | [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-requirement-005"></a>**[SPEC-REQUIREMENT-005](traceability-matrix.ja.md#spec-requirement-005)** | 要求や要素をつなぎ、関係の種類を変え、向きを逆にし、消せる | [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | 機能 | IT 2、ST 2 | ✅ 実装済 |
| <a id="spec-requirement-006"></a>**[SPEC-REQUIREMENT-006](traceability-matrix.ja.md#spec-requirement-006)** | ほかの本文・コメント・改行を保つ。色の指定や、図に出ていない関係、別の定義が残るものを消すときは、対象と行を示して断る | [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | 機能 | IT 4、ST 4 | ✅ 実装済 |
| <a id="spec-requirement-007"></a>**[SPEC-REQUIREMENT-007](traceability-matrix.ja.md#spec-requirement-007)** | Markdown の飾り、読み上げ用の説明など、図に出ない指定を知らせ、本文に残す | [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-requirement-008"></a>**[SPEC-REQUIREMENT-008](traceability-matrix.ja.md#spec-requirement-008)** | SVG・PNG に書き出し、元の本文を Mermaid で確認できる | [REQ-REQUIREMENT-01](requirements-spec.ja.md#requirement) | 機能 | IT 1、ST 1 | ✅ 実装済 |

## SWIMLANE — スイムレーン図

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-swimlane-001"></a>**[SPEC-SWIMLANE-001](traceability-matrix.ja.md#spec-swimlane-001)** | swimlane と swimlane-beta のいちばん外側の subgraph を、空のものも含めて、書いた順に帯状のレーンで並べる。中の subgraph は普通の枠にし、レーンの外のノードは題のないレーンにまとめる | [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | 機能 | IT 2、ST 1 | ✅ 実装済 |
| <a id="spec-swimlane-002"></a>**[SPEC-SWIMLANE-002](traceability-matrix.ja.md#spec-swimlane-002)** | LR・RL ではレーンを横に、TB・TD・BT では縦に伸ばす。どの向きでも、レーンをまたぐ矢印とその文字を編集できる | [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-swimlane-003"></a>**[SPEC-SWIMLANE-003](traceability-matrix.ja.md#spec-swimlane-003)** | レーンを足し、題を変え、中にノードを足せる。レーンを外しても、中のノードと矢印は残す | [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-swimlane-004"></a>**[SPEC-SWIMLANE-004](traceability-matrix.ja.md#spec-swimlane-004)** | レーンを 1 つ前か後ろへ動かせる。ノードの入るレーンや linkStyle の番号が指す矢印が変わるときは、理由を示して断る | [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | 機能 | IT 1、ST 3 | ✅ 実装済 |
| <a id="spec-swimlane-005"></a>**[SPEC-SWIMLANE-005](traceability-matrix.ja.md#spec-swimlane-005)** | ノードをドラッグか選択欄で別のレーンへ移し、レーンの外にも出せる。矢印・文字・ほかのノードのレーンは変えない | [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | 機能 | IT 2、ST 2 | ✅ 実装済 |
| <a id="spec-swimlane-006"></a>**[SPEC-SWIMLANE-006](traceability-matrix.ja.md#spec-swimlane-006)** | 2 つのレーンに書かれたノードは、Mermaid と同じく先のレーンに入れ、そのことを知らせる。位置の指定と subgraph の中の direction は使われないことも知らせる | [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-swimlane-007"></a>**[SPEC-SWIMLANE-007](traceability-matrix.ja.md#spec-swimlane-007)** | ほかの本文・コメント・改行を保つ。結果を確かめられない書き換えは、理由を示して断る | [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | 機能 | IT 3、ST 1 | ✅ 実装済 |
| <a id="spec-swimlane-008"></a>**[SPEC-SWIMLANE-008](traceability-matrix.ja.md#spec-swimlane-008)** | SVG・PNG に書き出し、元の本文を Mermaid のレーンで確認できる | [REQ-SWIMLANE-01](requirements-spec.ja.md#swimlane) | 機能 | IT 1、ST 1 | ✅ 実装済 |

## TIMELINE — タイムライン

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-timeline-001"></a>**[SPEC-TIMELINE-001](traceability-matrix.ja.md#spec-timeline-001)** | 題・区分・時期・出来事を記述順に表示する。続きの行の出来事も直前の時期に含める | [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-timeline-002"></a>**[SPEC-TIMELINE-002](traceability-matrix.ja.md#spec-timeline-002)** | 同名の区分も別々に表示する。時期は標準では左から右へ、TD では上から下へ並べる。出来事は時間軸と直角に並べる | [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-timeline-003"></a>**[SPEC-TIMELINE-003](traceability-matrix.ja.md#spec-timeline-003)** | 末尾か選んだ時期の次に時期を足し、文字を変え、出来事ごと削除できる | [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-timeline-004"></a>**[SPEC-TIMELINE-004](traceability-matrix.ja.md#spec-timeline-004)** | 時期の末尾か選んだ出来事の次に出来事を足し、文字を変え、選んだ出来事を削除できる | [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-timeline-005"></a>**[SPEC-TIMELINE-005](traceability-matrix.ja.md#spec-timeline-005)** | 区分をまたぐ場合も隣の時期と出来事ごと入れ替える。出来事は同じ時期の中で並べ替える | [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-timeline-006"></a>**[SPEC-TIMELINE-006](traceability-matrix.ja.md#spec-timeline-006)** | 操作した箇所以外の文字・空白・コメント・改行を保つ。変更後の本文を読み直し、安全に変更できなければ理由を示して断る | [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | 機能 | IT 2、ST 3 | ✅ 実装済 |
| <a id="spec-timeline-007"></a>**[SPEC-TIMELINE-007](traceability-matrix.ja.md#spec-timeline-007)** | 表示しない読み上げ用の説明・描画設定・重複する題・HTML 書式や曖昧なラベルを知らせる | [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-timeline-008"></a>**[SPEC-TIMELINE-008](traceability-matrix.ja.md#spec-timeline-008)** | 画面の配置で SVG・PNG に書き出し、本文を Mermaid で確認できる | [REQ-TIMELINE-01](requirements-spec.ja.md#timeline) | 機能 | IT 1、ST 1 | ✅ 実装済 |

## USECASE — ユースケース図

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-usecase-001"></a>**[SPEC-USECASE-001](traceability-matrix.ja.md#spec-usecase-001)** | アクター、楕円と四角のユースケース、システムの境界を区別して表示する。宣言のない線の端は、楕円のユースケースにする | [REQ-USECASE-01](requirements-spec.ja.md#usecase) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-usecase-002"></a>**[SPEC-USECASE-002](traceability-matrix.ja.md#spec-usecase-002)** | 関連・包含（include）・拡張（extend）・汎化を、線と先の形と文字で区別して表示する | [REQ-USECASE-01](requirements-spec.ja.md#usecase) | 機能 | IT 1、ST 1 | ✅ 実装済 |
| <a id="spec-usecase-003"></a>**[SPEC-USECASE-003](traceability-matrix.ja.md#spec-usecase-003)** | アクターとユースケースを境界の内外に足し、ID を変えずに名前を変え、つながる線と一緒に消せる | [REQ-USECASE-01](requirements-spec.ja.md#usecase) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-usecase-004"></a>**[SPEC-USECASE-004](traceability-matrix.ja.md#spec-usecase-004)** | 要素をつなぎ、線の種類と文字を変え、消せる。両端の組み合わせで使えない種類は、理由を示して断る | [REQ-USECASE-01](requirements-spec.ja.md#usecase) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-usecase-005"></a>**[SPEC-USECASE-005](traceability-matrix.ja.md#spec-usecase-005)** | 境界を足し、題を変え、要素を出し入れし、枠だけを外せる。境界は 1 段だけにし、中に線を書かない | [REQ-USECASE-01](requirements-spec.ja.md#usecase) | 機能 | IT 1、ST 2 | ✅ 実装済 |
| <a id="spec-usecase-006"></a>**[SPEC-USECASE-006](traceability-matrix.ja.md#spec-usecase-006)** | ほかの本文・コメント・改行を保つ。メモや色などが指しているものを消すときは、対象と行を示して断る | [REQ-USECASE-01](requirements-spec.ja.md#usecase) | 機能 | IT 4、ST 2 | ✅ 実装済 |
| <a id="spec-usecase-007"></a>**[SPEC-USECASE-007](traceability-matrix.ja.md#spec-usecase-007)** | アクターの種類、<<...>>、メモ、JSON ノードなど、図に出ない指定を知らせ、本文に残す | [REQ-USECASE-01](requirements-spec.ja.md#usecase) | 機能 | IT 2、ST 1 | ✅ 実装済 |
| <a id="spec-usecase-008"></a>**[SPEC-USECASE-008](traceability-matrix.ja.md#spec-usecase-008)** | SVG・PNG に書き出し、元の本文を Mermaid で確認できる | [REQ-USECASE-01](requirements-spec.ja.md#usecase) | 機能 | IT 1、ST 1 | ✅ 実装済 |

## ARCH — 構造と開発

| 仕様 | 内容 | 上位の要求 | 種別 | 検証 | 状態 |
|---|---|---|---|---|---|
| <a id="spec-arch-001"></a>**[SPEC-ARCH-001](traceability-matrix.ja.md#spec-arch-001)** | 層の依存は、設計書 6.2 の向きだけにする | [REQ-ARCH-01](requirements-spec.ja.md#arch) | 制約 | SA 1 | ✅ 実装済 |
| <a id="spec-arch-002"></a>**[SPEC-ARCH-002](traceability-matrix.ja.md#spec-arch-002)** | つながりの抜けと食い違いを見つけたら、失敗させる | [REQ-ARCH-02](requirements-spec.ja.md#arch) | 機能 | UT 2 | ✅ 実装済 |
| <a id="spec-arch-003"></a>**[SPEC-ARCH-003](traceability-matrix.ja.md#spec-arch-003)** | 要求仕様書・設計書・テスト仕様書・マトリクス・カバレッジを、1 つのサイトからたどれる | [REQ-ARCH-02](requirements-spec.ja.md#arch) | 機能 | UT 1 | ✅ 実装済 |
| <a id="spec-arch-008"></a>**[SPEC-ARCH-008](traceability-matrix.ja.md#spec-arch-008)** | 仕様とファイルの対応を、要求グループごとの表にする。列は、そのグループに関係するファイルだけにする。サイトでは、表を動かしても、見出しの行と仕様の ID の列が残る | [REQ-ARCH-02](requirements-spec.ja.md#arch) | 機能 | UT 2 | ✅ 実装済 |
| <a id="spec-arch-009"></a>**[SPEC-ARCH-009](traceability-matrix.ja.md#spec-arch-009)** | サイトでは、実装のリンクから宣言の行へ、テストの ID からテスト仕様書の行へ飛べ、Vitest のテストの ID の横に結果が出る | [REQ-ARCH-02](requirements-spec.ja.md#arch) | 機能 | UT 2 | ✅ 実装済 |
| <a id="spec-arch-010"></a>**[SPEC-ARCH-010](traceability-matrix.ja.md#spec-arch-010)** | サイトは概要のページから始まる。エディタが動く様子を見せ、拡張機能・ブラウザ版・すべての文書へ進める | [REQ-ARCH-02](requirements-spec.ja.md#arch) | 機能 | UT 1 | ✅ 実装済 |
| <a id="spec-arch-004"></a>**[SPEC-ARCH-004](traceability-matrix.ja.md#spec-arch-004)** | 拡張機能は MIT ライセンスで公開し、配るファイルに、その文と、同梱したライブラリのライセンスの文を入れる | [REQ-ARCH-03](requirements-spec.ja.md#arch) | 制約 | ST 1、SA 1 | ✅ 実装済 |
| <a id="spec-arch-005"></a>**[SPEC-ARCH-005](traceability-matrix.ja.md#spec-arch-005)** | 説明に、アイコン・画面の画像・探すための語と、今の版の変更履歴をそろえる | [REQ-ARCH-03](requirements-spec.ja.md#arch) | 制約 | SA 1 | ✅ 実装済 |
| <a id="spec-arch-006"></a>**[SPEC-ARCH-006](traceability-matrix.ja.md#spec-arch-006)** | 版のタグを push すると、検査した配布ファイルを Marketplace と GitHub Releases に出す。アクセス用の鍵は預けず、公開できる権限は公開する処理だけに渡す | [REQ-ARCH-04](requirements-spec.ja.md#arch) | 制約 | SA 1 | ✅ 実装済 |
| <a id="spec-arch-007"></a>**[SPEC-ARCH-007](traceability-matrix.ja.md#spec-arch-007)** | タグと版の番号が違う、変更履歴にその版がない、main にないコミットのどれかなら、公開せずに止まる | [REQ-ARCH-04](requirements-spec.ja.md#arch) | 機能 | SA 2 | ✅ 実装済 |
