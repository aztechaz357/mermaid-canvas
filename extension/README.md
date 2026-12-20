# Mermaid Canvas

**English** | [日本語](https://github.com/aztechaz357/mermaid-canvas/blob/main/extension/README.ja.md)

Edit Mermaid flowcharts, state diagrams and sequence diagrams in the code and in the diagram at the same time.

Open a `.mmd` or `.mermaid` file and the diagram appears on the right. Change the code and the diagram follows. Change the diagram and only the matching part of the code is rewritten. Save and undo work as they do for any other file.

> Buttons and messages are in Japanese for now. The table below shows what each button says.

| To | Do this in the diagram |
|---|---|
| Add a node | Click **+ 四角** (rectangle), **+ 角丸** (rounded), **+ ひし形** (diamond), **+ 丸** (circle) or **+ 円柱** (cylinder) |
| Add a state (state diagrams) | Click **+ 状態**. Select a state and click **開始からつなぐ** (from start) or **終了へつなぐ** (to end) |
| Edit a sequence diagram | Click **+ 参加者** (participant) or **+ 人** (actor). Select a message and click **上へ** (up) or **下へ** (down); drag a participant sideways to reorder |
| Connect nodes | Drag from the dot on the edge of a node and drop on another node |
| Change the text | Double-click a node or an arrow |
| Move a node | Drag it. The position is saved in the code. In state diagrams nodes cannot be moved |
| Go back to automatic layout | Click **自動配置に戻す** |
| Delete | Select and press Delete |
| Export an image | Click **↓ SVG** or **↓ PNG**. The layout stays as you see it |
| See how Mermaid itself draws it | Click **Mermaid で確認**. Node positions you set are not used there |

To stop the diagram from opening by itself, turn off `mermaidCanvas.openAutomatically` in the settings. You can then open it with the button at the top right of the editor.

Flowcharts, state diagrams and sequence diagrams are supported, and data flow diagrams can be drawn as flowcharts. See the [full list](https://github.com/aztechaz357/mermaid-canvas/blob/main/README.md#supported-diagrams).
