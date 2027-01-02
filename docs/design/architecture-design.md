# Architecture: an editor for operating Mermaid diagrams in a GUI

**English** | [日本語](architecture-design.ja.md)

| Item | Content |
|---|---|
| Status | **Decided (2026-12-20). Built in the order of section 8** |
| Scope | Canvext for Mermaid (browser version and VS Code extension; flowcharts, state diagrams, sequence diagrams, class diagrams, ER diagrams, mind maps, Gantt charts, block diagrams, user journeys, timelines, C4 container diagrams, use case diagrams, requirement diagrams and swimlane diagrams) |
| Related documents | [Requirements](../../spec/generated/requirements-spec.md), [Specification](../../spec/generated/specification.md), [Test design](test-design.md), [Test cases](../../spec/generated/test-spec.md), [Traceability matrix](../../spec/generated/traceability-matrix.md), [Glossary](../../GLOSSARY.md) |

## 1. Purpose

Build an editor that shows Mermaid code and its diagram side by side, where editing either one is reflected in the other.

What it must keep to:

1. Operating the GUI never breaks the comments, formatting or unsupported syntax the user wrote
2. The diagram does not disappear while the code is unfinished or wrong
3. Undo treats code edits and GUI operations as one history

## 2. Decisions

| # | Subject | Decision | Alternative not chosen |
|---|---|---|---|
| 1 | Source of truth | **The Mermaid code.** The diagram is always built from it | Make an intermediate model the source and regenerate all the code (comments and unsupported syntax would be lost) |
| 2 | Parsing the code | **The public parser of Mermaid 13** (`@mermaid-js/diagram-flowchart/language`) | Our own parser (we would have to keep up with the grammar ourselves) |
| 3 | Applying GUI operations | **Rewrite only the matching part of the code** | Generate all the code |
| 4 | Node positions | **Automatic by default. Only moved nodes have their position written in the code as `A@{ x: 400, y: 300 }`** (changed in #17 after feedback from trying it; at first positions were not going to be saved) | Write them in custom comments or another file. The layout would be lost when only the code is passed on, or other tools could not read it |
| 5 | Where it runs | **The browser and VS Code, without a server** (VS Code was added in #27 on request; at first it was the browser only) | A desktop application |

## 3. Changes from the Gemini proposal

React, React Flow, CodeMirror 6 and the split into layers are used as proposed. Four things change.

| Gemini proposal | This design | Reason |
|---|---|---|
| An intermediate model is the only source of truth | The code is the source of truth | The problem the proposal itself raised, losing comments, cannot happen |
| Write our own parser because the Mermaid parser is private and unstable | Use the public parser | This changed with v13, released on 2026-12-16 (section 4) |
| Prevent infinite loops with a `source: 'code' \| 'gui'` marker or a delay | No marker needed | Updates only go from code to diagram, so there is no loop |
| Undo with `zundo` | Use the CodeMirror history | GUI operations are also edits to the code, so one history is enough |

## 4. What was actually checked

Checked on 2026-12-20 with a prototype on Node.js 24. The prototype code was not kept.

| Question | Result |
|---|---|
| Does the parse result include positions in the code? | Yes. Nodes, labels, arrows, subgraphs, `style` and `click` each have a start and an end. Settings at the top (front matter) do not shift them |
| Can only the range of a label be replaced? | Yes. Only one line changed, and comments, `style`, `classDef` and `click` stayed |
| Can unfinished code be parsed? | Yes. It returns the nodes outside the lines with errors, plus the place and reason of each error |
| Speed | About 12 ms for 1000 nodes and 1000 arrows |
| Do React Flow 13 and dagre 3 pass type checking with TypeScript 7? | Yes |
| Can wrong layer dependencies be detected? | Yes, with both Biome and dependency-cruiser |
| Does the syntax for fixing node positions work? | It can be parsed. When drawing, the standard layout, `dagre` and `swimlane` all ignored it and gave the warning `LAYOUT_PIN_IGNORED`. elk, which is installed separately, was not checked |

Not checked: rewriting for deleting or reconnecting arrows.

## 5. Technology

Versions are the latest as of 2026-12-20.

| Role | Choice | Reason |
|---|---|---|
| Language and build | TypeScript 7 / Vite 8 | A standard setup |
| Screen | React 19 | Needed by React Flow |
| Operating the diagram | React Flow 13 (`@xyflow/react`) | Has selection, connection and zoom |
| Automatic layout | The standard layout of Mermaid 13 (`layered` in `@mermaid-js/core/layout`) | Nodes and arrows are arranged as they will be where the code is pasted. dagre 3 was used at first. It was replaced because subgraph frames were not handled and the result looked too different |
| Editing code | CodeMirror 6 | Handles changes as position and text, which fits the approach in section 3. Lighter than Monaco |
| Parsing and export | Mermaid 13 (**fixed version**) | Besides parsing, the real Mermaid is also used to export SVG |
| Screen state | Zustand 5 | Would hold the selected elements. Not added yet, because `useState` in React is enough for now |
| Checks and formatting | Biome 2 | ESLint is not used because typescript-eslint does not support TypeScript 6.1 or later |
| Tests | Vitest 5 / fast-check 5 / Playwright 1 | Unit / properties / browser |
| Running tasks | just | `just all` is the common entry for local use and CI (same as the reference repository) |

Everything used is free and licensed under MIT or Apache-2.0.

## 6. Architecture

### 6.1 Data flow

```mermaid
flowchart LR
    T["Code<br>(held by CodeMirror)"] -->|parse| G["Graph model<br>(with positions in the code)"]
    G -->|automatic layout| C["Diagram<br>(React Flow)"]
    C -->|GUI operation| P["Edit plan"]
    G --> P
    P -->|"position and text to rewrite"| T
    K["Keyboard input"] --> T
```

The code can only be changed through CodeMirror in the browser version, and through the VS Code document in VS Code (6.15). The diagram never changes its own display without changing the code.

### 6.2 Layers

```mermaid
flowchart TD
    UI["ui<br>React screen"] --> APP["application<br>flow of editing, ports"]
    APP --> DOM["domain<br>graph model, edit plans"]
    AD["adapters<br>Mermaid"] --> APP
    AD --> DOM
    MAIN["main, vscode<br>assembly"] --> UI
    MAIN --> AD
```

| Layer | Responsibility | Outside libraries allowed |
|---|---|---|
| `src/domain` | The graph model, and working out what to rewrite for an operation | None |
| `src/application` | Ports for parsing and layout, and the flow of editing | None |
| `src/adapters` | Turning Mermaid parse results into the graph model, layout with Mermaid's own calculation | Mermaid |
| `src/ui` | The code editor and the diagram | React, React Flow, CodeMirror, Zustand |
| `src/main.tsx` | Assembling the browser version | All |
| `src/vscode` | Assembling the VS Code version. `extension.ts` runs on the VS Code side and `view.tsx` on the diagram side | All |

CI fails on dependencies against the arrows. Mermaid types do not leave `adapters`.

### 6.3 Central types

```ts
// domain
type Range = { start: number; end: number };
type TextEdit = { range: Range; insert: string };

type GraphOperation =
  | { kind: 'renameLabel'; nodeId: string; label: string }
  | { kind: 'changeShape'; nodeId: string; shape: NodeShape }
  | { kind: 'addNode'; label: string; shape: NodeShape }
  | { kind: 'connect'; from: string; to: string }
  | { kind: 'deleteEdge'; edgeId: string }
  | { kind: 'deleteNode'; nodeId: string };

type EditPlan =
  | { ok: true; edits: TextEdit[] }
  | { ok: false; reason: Text };

function planEdit(source: string, graph: FlowGraph, op: GraphOperation): EditPlan;

// application (ports)
interface DiagramParser { parse(source: string): ParseOutcome }
interface LayoutEngine { layout(graph: FlowGraph, sizes: NodeSizes): NodePositions }
```

`planEdit` uses neither the screen nor Mermaid, so it can be the center of TDD.

### 6.4 Rules

- While the code has an error, the last valid diagram is shown dimmed and GUI operations stop. The error is underlined.
- An operation that cannot be rewritten safely is refused with a reason. Nothing is rewritten by guesswork.
- While Japanese input is being converted, nothing is parsed or confirmed.

### 6.5 Adjusting the parse result

Some parts of the Mermaid parse result are hard to use as they are. `adapters` adjusts them as follows.

| Mermaid result | Graph model |
|---|---|
| The range of an arrow includes the spaces around it | Spaces are removed |
| A subgraph connected by an arrow also appears in the list of nodes | Removed from the nodes and put in the frames (`frames`) |
| The range of a label includes the quotes | Kept. Rewriting replaces the quotes too |
| Character references such as `#quot;` are returned as `&quot;` | Turned back into the original character |
| `<br>` and `\n` are returned as they are (they become line breaks when drawn) | Turned into line breaks |
| `@{ }`, Markdown and HTML labels cannot be rewritten safely from the range alone | Carry a reason for blocking the rewrite (`locked` in `labelPlace`) |

### 6.6 Display

- The diagram is rebuilt when typing pauses for 150 ms. The layout takes about 100 ms for 100 nodes and about 240 ms for 300 nodes, which is too slow for every character.
- Node sizes are decided first by measuring the text. Measuring after display would move the diagram twice.
- Arrows follow the routes found by the layout, with only the corners rounded. Arrows between the same pair and arrows to the same node do not overlap.
- The padding and spacing given to the layout are the standard values of Mermaid. IT-SAME checks that nodes of the same size are placed where the real Mermaid places them.
- Sizes are measured with the font on the screen, so the diagram can differ from Mermaid by the difference in fonts. Long text is not wrapped.
- Subgraphs and nested states are drawn as frames behind their contents. They all have the same standard color, and only the colors set in the code change it (6.42).
- When a node is moved, frames are fitted again with the same padding as in the automatic layout. The arrows of a moved node go straight to the other end.
- If something cannot be shown exactly yet (other shapes, other lines), a notice appears at the bottom of the screen. Nothing is left out silently.

### 6.7 Rewriting labels

The text that was typed appears in the diagram exactly as typed. It is never interpreted as formatting.

| Case | How it is written |
|---|---|
| Only letters, digits, spaces and some punctuation | As it is. Existing quotes are kept |
| Anything else | In quotes, with `"` `#` `&` `<` `>` `` ` ``, and the first character of `%%` `$` `\n`, as character references |
| Line break | `<br>` |
| A node without a label | `[label]` is added right after the ID |

The diagram lags slightly behind the code. To avoid writing at an outdated position, every operation parses the current code again before deciding what to rewrite.

Arrow text follows the same rules, with these differences.

- If there is no text, `|text|` is added right after the arrow. `-->|text|` and `-- text -->` keep the style they were written in.
- Clearing the field removes the text and keeps the arrow.
- Where one piece of code stands for several arrows, as in `A --> B & C`, one of them cannot be changed alone, so the operation is refused.

### 6.8 Adding and connecting nodes

- A new line always goes after the last statement at the outermost level. Settings such as `linkStyle 0` depend on the order of arrows, so inserting in the middle would change the style of another arrow.
- Indentation follows the last statement and line endings follow the code.
- A new ID is the first of `N1`, `N2` … that appears nowhere in the code. Names used in `style` and similar are avoided too.
- Connecting a node to itself is not accepted, because it is hard to tell from a mistake. It can be written in the code.
- A node added by double-clicking empty space is kept in the screen until its text is confirmed, and then written with its position as one edit. Cancelling therefore leaves nothing in the code or the undo history. The position is computed from the size of the confirmed text, so that the center stays on the spot.
- The new node takes part in the automatic layout like any other, so that dragging a node later does not move the others. In a few diagrams, such as when it is added to a frame next to another frame, nodes without a position can therefore shift, as they do with the buttons.
- The view is not fitted again after such an addition. An empty diagram opens 500 away from the origin, for the same reason as the automatic layout (6.9).

### 6.9 Moving nodes

- Positions are written with the Mermaid 13 syntax `A@{ x: 400, y: 300 }` (top left corner, whole numbers from 0). The standard Mermaid layout ignores it, so GitHub and similar places show the automatic layout.
- An existing position is rewritten; otherwise one line is added at the end. If it is mixed with other settings, as in `@{ shape: diam, x: 1, y: 2 }`, the operation is refused.
- Nodes without a position stay in the automatic layout. A node that was moved once does not move even if the code changes and the automatic layout with it. If nodes overlap, move them again or use "Reset layout".
- Connected arrows keep their shape when both ends moved by the same amount. Otherwise they join the edges of the nodes directly. Arrows between the same pair are bent so that they do not overlap. They do not avoid other nodes.
- Negative coordinates cannot be written, so the automatic layout is placed 500 away from the origin to leave room to move left and up.
- The code does not change while a node is held. It is written once on release. A move of less than 5px on the screen counts as a click.
- Moving a node alone does not change the scroll position or zoom.

#### Aligning the lines of decisions

This runs in two steps, and only when it is on. When it is off, neither step runs.

- **Placing nodes** (`application/decision-layout.ts`): the automatic layout is computed once to choose a corner for each line (`decision-corners.ts`). The corners are then passed as `ports` and the layout is computed again, which puts the targets in the same order as the corners. After that, starting from the lowest decision, nodes are shifted so that the target straight ahead sits right below. A shift that makes nodes or frames overlap is not used.
- **Lines** (`decision-lines.ts`): once positions set by hand are applied, only the lines of decisions are drawn again. Dragging and image export go through the same step. `right-angle-route.ts` tries horizontal and vertical lines from the shortest and picks one that crosses no node.
- Swimlane diagrams are left out, because Mermaid already draws their lines toward the corners.
- The setting is not written in the code. The browser keeps it in `localStorage`, and VS Code sends the value of its setting to the diagram. The button in VS Code changes that setting.
- Lines are drawn again on every frame of a drag. If the boxes and lines around a line are the same as before, the earlier result is reused (`key` of `rightAngleRoute`).
- "Align to flow" goes through the same two steps. For the layout, only the ends of lines that lead back are passed as `ports`, which leaves room to go around. Only lines that are not on the right side of a step are drawn again.
- "Line jumps" finds the crossings after the lines are finished, just before drawing (`lineJumps`). The points of the lines do not change, and `routePath` adds the arcs. The screen and SVG files use the same function. It runs on every step of a drag, so the diagram is divided into cells, and only segments in the same cell are compared.

### 6.10 Images as seen on the screen

- The SVG is built from the graph model and layout rather than copied from the screen (`application/diagram-svg.ts`). Controls do not get in and zoom has no effect. The colors are the same values as in `app.css`, so change both together.
- The PNG is made by drawing that SVG at twice the size in the browser. A diagram beyond the limit of the browser is scaled down until it fits.
- The background is white, so text stays readable on a dark screen.
- What is exported is the diagram of the current code. If the code has an error, it is refused.
- Fonts are not embedded in the SVG. Without the same font, the shape and width of the text change slightly. The PNG does not change.
- Copying hands the same PNG to the Clipboard API of the browser (`ui/copy-image.ts`). The diagram view in VS Code uses it too, without going through the extension host. Some browsers refuse it unless it follows a click directly, so a promise of the image is passed before the image is ready.
- "SVG by the real Mermaid" (6.14) uses the automatic layout and is separate from this.

### 6.11 Files and drafts

- Reading and writing files goes through the port `FileStore`, and drafts through `DraftStore` (`application/files.ts`).
- Chrome and Edge overwrite files with the File System Access API. Browsers without it download the file on every save.
- The editor uses `\n` for line breaks and restores the originals on save. Lines unchanged from the top and from the bottom keep their original line ending, and the lines in between use the most common one in the file. If two distant places are changed in a file with mixed line endings, the lines between them become uniform.
- A file changed elsewhere after it was opened is overwritten only after asking.
- A file that is not UTF-8 would be damaged by saving, so it is not opened.
- Only one draft is kept in the browser. With two tabs open, the one changed last remains.
- A reload forgets which file to overwrite. It is chosen again on the next save.

### 6.12 Deleting

- Only statements that contain what is deleted are rebuilt. Deleting the middle of `A --> B --> C` splits it into two statements. Deleting one arrow of `A --> B & C` writes only the arrows that remain.
- Deleting an arrow keeps the nodes at both ends. A node that appears in no other statement is kept as a statement of its own.
- Deleting a node also deletes its arrows, its ID in `style`, `class` and `click`, and its position line. The nodes before and after it are not reconnected. `classDef` and comments stay.
- The order of the remaining arrows does not change, and the numbers in `linkStyle` are closed up.
- `click` and similar only work on a node written before them. The mention of a node they refer to is left out only when there is another mention earlier.
- The rewritten code is parsed again, and the operation is refused if anything else changed (`application/removal-check.ts`).
- Arrows with an ID, such as `e1@-->`, and arrows with a comment inside them are refused.
- `Diagram` holds the selection. The selection and deletion features of React Flow are not used.

### 6.13 Undo

- The CodeMirror history is the only one. Each diagram operation is added as a separate step, so even when mixed with code edits, they are undone one at a time in the order they were made.
- Ctrl+Z, Ctrl+Y and Ctrl+Shift+Z pressed in the diagram also go to this history. Inside the label field, only the text of that field is undone.
- Opening another file or reloading clears the history.

### 6.14 How the real Mermaid draws it

- Only the parts for the kinds of diagram listed under Scope, which are also used for parsing, are registered with `@mermaid-js/mermaid-base` (`adapters/mermaid-renderer.ts`). The `mermaid` package with every kind of diagram is not used. It is loaded on first use. All Mermaid parts use the same version.
- The resulting SVG is shown as an image, not embedded in the page. Whatever the code contains, it does not affect the page.
- Mermaid warnings, such as moved positions not being used, are shown with it.
- The Mermaid SVG uses recent CSS for colors. Colors may be missing outside browsers, so it can be exported as PNG too.
- GitHub and other places may use a different version of Mermaid, so the result is not always identical.
- While the preview is open, Delete and Ctrl+Z do not affect the diagram behind it.

### 6.15 VS Code extension

The code is edited in the ordinary VS Code editor, with the diagram open beside it. The diagram runs in a webview (a browser inside VS Code) and never touches files or documents directly.

```mermaid
flowchart LR
    subgraph HOST["VS Code side (extension.ts)"]
        D["VS Code document"]
        H["hostEnd<br>handles one at a time"]
    end
    subgraph VIEW["Diagram side (view.tsx)"]
        V["viewEnd<br>copy of the code"]
        U["EmbeddedApp<br>useDiagram, Diagram"]
    end
    D -->|"changed code"| H
    H -->|"text / answer"| V
    V --> U
    U -->|"position and text to rewrite"| V
    V -->|"edit / save / undo / redo / image"| H
    H -->|WorkspaceEdit| D
```

How the work is divided compared with the browser version:

| Role | Browser (`App`) | VS Code (`EmbeddedApp`) |
|---|---|---|
| Editing code, undo | CodeMirror | VS Code |
| Open, save, unsaved mark | `FileBar`, `FileStore` | VS Code |
| Drafts | `DraftStore` | VS Code (unsaved changes survive closing) |
| Showing and operating the diagram | Shared (`ui/use-diagram.ts`, `ui/Diagram.tsx`) | Shared |
| Making images, preview in Mermaid | Shared (`ui/use-images.tsx`) | Shared |
| Saving images | Browser download (`ui/download.ts`) | VS Code save dialog |

Rules:

- Where the code is held is behind the port `SourceDocument` (`application/source-document.ts`). `useDiagram` does not know which one it runs on.
- The two sides run separately, so an operation and a change to the code can cross. Each rewrite carries the code before the change, and is refused if that differs from the current code. The protocol is in `application/document-link.ts` and can be tested without VS Code.
- The diagram side rewrites its own copy without waiting for a reply. Code that arrives while waiting is older than its own change and is not used. The last reply carries the latest code.
- Code is passed with `\n` line breaks, and positions are passed to VS Code as line and column. Positions do not shift in CRLF files, and line endings do not change.
- Opening a `.mmd` or `.mermaid` file also opens the diagram in the column to the right of the code. The cursor stays in the code. The setting `canvextMermaid.openAutomatically` turns this off, and the button at the top right of the editor then opens it. Switching code tabs switches the diagram to that file too. A closed diagram reopens when its code is switched to. If the diagram was moved to the same column as the code, nothing happens, so that the code is not hidden.
- A column added for the diagram is locked, so that the code of other files does not open there. When it opens automatically, an empty column is created and locked first, and the diagram opens after returning to the code. If the diagram receives the cursor even once, it may take it back when it finishes loading, and the cursor never returns to the code. The default of the VS Code setting `workbench.editor.autoLockGroups` is not changed. Adding to it from an extension would replace the whole default and unlock terminals and others.
- The command `canvextMermaid.newBoard` opens an untitled document as a diagram only. It opens empty, and `flowchart TD` is written after that. VS Code opens a code tab by itself for an untitled document with content that no editor shows yet, and the diagram can be slower than that. The diagram loses focus while it loads, so focus moves to it only after its first message (`ready`). Undo in the diagram does not go back past this first line.
- When an untitled document is saved, VS Code replaces the tab in use with the code of the new file, and the diagram disappears. The save event arrives while the old document is still open, so the diagram with the same text is looked up then. After the tabs are replaced, the diagram is opened again next to the code and the old one is closed. The automatic opening skips that file meanwhile, because both together would add columns.
- The undo keys are received in the diagram and passed to the VS Code side. Left alone, they would act on text inside the diagram rather than on the document.
- What undo acts on in VS Code depends on the active column. When the focus moves quickly between the code and the diagram, the keys reach the diagram while the code column stays active, and nothing is undone. The diagram column is therefore made active first.
- The diagram is destroyed when hidden and rebuilt from the current code when shown again. Zoom and selection are not kept.
- Only programs included in the extension can run on the screen (limited by CSP). Nothing is sent outside.
- Images are made on the diagram side, and their contents are passed to the VS Code side to be saved. The save dialog can stay open for a long time, so it is handled separately and does not hold up rewrites.
- The drawing parts of Mermaid are loaded from inside the extension when "Preview in Mermaid" is used.
- The underlines for errors in the code (`src/vscode/problems.ts`) do not come from the diagram side. The VS Code side runs the same parser, so that errors are noticed even when the diagram is closed and only the code is open. This puts the parser in `extension.cjs` too, which makes it about 430 KB.
- Code for a kind of diagram that cannot be shown may still be correct Mermaid, so it is reported once as information, not as an error. A misspelled kind is also noticed this way.
- ` ```mermaid ` blocks in Markdown open in the same diagram editor, attached to the Markdown document. **Open in Diagram Editor** (a CodeLens) above a block decides which block. A Markdown file can have several diagrams, so it is not opened automatically. Because it is attached to the document, undo and save of the Markdown document work as they are.
- Finding blocks, reading their contents and writing changes back is in `application/markdown-block.ts`. Making one block look like a document to the diagram is in `application/markdown-link.ts`. Both are tested without VS Code. New lines get as much indentation as there are characters before ```mermaid. A change that deletes the last line break gets one added, so that the closing ``` does not join the same line.
- The open block is remembered by its ```mermaid line and followed through changes of the text (the range of lines and the number of line breaks added). If that line is no longer the start of a block, nothing is rewritten and the reason is shown. The diagram stays as it was.
- The distributed file is `canvext-for-mermaid.vsix`, made by `npm run package`. The extension is defined in `extension/package.json`, separate from the `package.json` of the browser version.

### 6.16 State diagrams

State diagrams are turned into the same graph model (`FlowGraph`) as flowcharts, and display, layout, image export and operations are shared. Only reading and rewriting differ.

| Part | Flowchart | State diagram |
|---|---|---|
| Reading | `adapters/mermaid-parser.ts` | `adapters/state-parser.ts` (uses the official `@mermaid-js/diagram-state`) |
| Working out the rewrite | `domain/plan-edit.ts`, `remove.ts` | `domain/state-edit.ts` |
| Checking the result | Deletion only (`application/removal-check.ts`) | Every operation (`application/state-edit-check.ts`) |

- Whether `FlowGraph` has `state` tells the two apart. It also decides which buttons the screen shows.
- The frame and color of a state also depend on the order and place of the lines. The rewritten code is read back, and the operation is refused if it does not match the diagram it should produce. Frames and colors are gathered in `traits` and compared. Notes are compared separately (6.20).
- The text of a state is rewritten on its description line if there is one. Otherwise `A : text` is added after the line where the state first appears, so that it stays in the same frame.
- If deleting an arrow would also remove a state, a line with only `A` is kept. A start or end cannot be written without an arrow, so it disappears with its last one.
- `[*]` inside a frame only comes from an arrow written between the `{ }` of that frame. Connecting to the start or end of a frame adds a line there. The other end must be directly inside the same frame, because naming something from elsewhere can change which frame a state belongs to. Frames divided with `--` are refused.
- Mermaid has no syntax for positions in state diagrams, so nodes cannot be moved. Trying to do so shows the reason.
- `<<choice>>` written after the arrows becomes an ordinary state in Mermaid. The result of the parser is followed and not corrected here.

### 6.17 Sequence diagrams

Participants are nodes and messages are arrows in the same graph model (`FlowGraph`). Selecting, changing text, deleting, undo and image export are shared as they are. What only sequence diagrams have is kept in `sequence` of `FlowGraph`.

| Part | File |
|---|---|
| Reading | `adapters/sequence-parser.ts` (uses the official `@mermaid-js/diagram-sequence`) |
| Layout | `application/sequence-layout.ts`. It depends only on the order, so the layout of Mermaid is not used |
| Working out the rewrite | `domain/sequence-edit.ts`, and `domain/sequence-frame.ts` for frames |
| Checking the result | `application/sequence-edit-check.ts`, for every operation |

- Participants are ordered by where they first appear in the code. If deleting or moving a message would change the order, `participant A` is added there to keep it. Otherwise nothing is added.
- When naming a participant that has no declaration, `participant A as name` is added after the line where it first appears. Adding it at the top could change the order.
- Messages move one step at a time within the same frame. If the neighbor is a frame such as `loop`, it is jumped over as a whole. Messages do not move in or out of a frame, because that changes the meaning.
- Reordering participants swaps the declaration lines when all are declared. If any is not, all are declared together at the top.
- The check compares the order of participants, and the order of statements including frames, notes and activations, with what the operation should produce. For activations it also checks that the difference between starts and ends of each participant does not change.
- Participants and activation bars have the same standard color as the boxes of other diagrams (6.42). Nesting only affects position. PNG is rasterized from the SVG.
- Numbers of `autonumber` are worked out while reading, counted as Mermaid does, and kept in `number` of the arrow. Counting goes on while they are hidden. The layout widens the rows so that the circles do not overlap.
- `domain/activation.ts` works out the activation bars by pairing starts and ends in the order of statements. An end closes the activation that started last. Activations with no end are not drawn, and a notice is shown. The layout puts the ends of arrows on the edge of the bars.
- Frames such as `alt` are kept as statements: the word, the text and the range of the header line in `frame`, and the frame around a statement in `parent`. While placing messages from the top, the layout widens every open frame to fit its contents, outer frames by more.
- Wrapping, dividing and removing frames work out the rewrite and the order of statements it should produce in the same place, and the check compares them. Only messages next to each other can be wrapped; if a frame lies between them, all of its messages must be chosen.
- The row of a condition is a node that can be selected. The outline of the frame cannot be clicked, so it does not get in the way of the messages inside.
- The vertical lines are drawn as a node the size of the whole diagram that cannot be clicked. React Flow decides the visible range from nodes alone, so this makes the whole diagram fit.
- The part of a lifeline that can be dragged is a separate node for each participant (`lifeline`), placed behind the arrows so that text and notes over it can still be clicked. Only while a line is being drawn, the receiving area widens to the width of the participant and what lies over it cannot be clicked.
- The layout makes `slots`, pairs of a height and a place, and `messagePlaceAt` turns the height into a place such as "right below this message" or "at the start of this frame". The rewrite knows nothing about heights. The last place adds to the end of the code, the same as dragging from the participant.
- When adding partway, `activate` and `deactivate` right after a message belong to it, so the new message goes after them. If the order of participants would change, `participant A` is added first to keep it.
- When a drag ends on the same lifeline, the release height is also turned into a place with `slots` and passed as `until` of `connect`. The rewrite (`pulledEnd`) works out where the activation ends, and adds `I->>+I` and a `deactivate I` line. If the drag ends below the last message, `deactivate I` goes at the end of the code. The end is not written as `-` on another message, so existing lines stay as they are. It is refused if the starts and ends of that participant between them do not balance, because the ends would then close different activations.
- Removing the start of an activation looks up its paired end with `barsIn` (`endOfStarted`): a `deactivate` line is deleted, and for a message only its `-` is removed. Removing only the start would leave an extra end and always be refused. Removing only the end is still possible, so that the end can be moved to another message.

### 6.18 Class diagrams

Classes are nodes and lines are arrows in the same graph model (`FlowGraph`). What only class diagrams have is kept in `classes`, the contents of a box in `classBox` of the node, and the kind of line and multiplicities in `relation` of the arrow.

| Part | File |
|---|---|
| Reading | `adapters/class-parser.ts` (uses the official `@mermaid-js/diagram-class`) |
| Places of the rows in a box | `application/class-box.ts`, shared by the screen, the size calculation and SVG |
| Marks at the ends of lines | `endMarks` in `application/route-path.ts`, shared by the screen and SVG |
| Working out the rewrite | `domain/class-edit.ts` |
| Checking the result | `application/class-edit-check.ts`, for every operation |

- The layout of Mermaid is used as for other diagrams. It also leaves room for the marks and multiplicities.
- The name shown is written as `["text"]` on the declaration if there is one. For a class that only appears in lines, `class A["text"]` is added at the end.
- Changing the kind of a line keeps its direction. `Animal <|-- Dog` is treated as drawn from Dog.
- If deleting a line would also remove a class, a `class A` line is kept. A `namespace` left without classes is deleted too, because an empty one is an error.
- A class can be written in several places, so its attributes, annotation, colors and frame are gathered in `traits` and checked to be the same before and after.
- A namespace or an interface written with a circle can have the same name as a class. Their IDs start with `namespace ` or `()` to tell them apart.
- Code with only the header is an error in Mermaid but is lowered to a warning here, so that the first class can be added from the diagram.
- Each attribute and method has an ID (`m:A#1`), its text as written and its place. The parser's text has character references decoded, so the text is cut from the code.
- Attributes and methods are rewritten where they are written. A new one goes inside the last `{ … }`. Without a body, `{ … }` is added to `class A`, or `class A { … }` is added at the end. `A : a : b` is an error, so nothing new is written as `A : …`.
- The order is changed by swapping the contents with the next row, so the places they are written stay the same. Visibility, abstract and static are changed by rewriting the marks at the start and end of the row (`domain/class-member.ts`).
- Attributes and methods change with these operations, so they are not part of `traits`. The written rows of each class are compared separately. So are the annotations and the type parameter.
- An annotation can be written in several places, but only the first is shown, so only that one is rewritten. Removing it deletes it everywhere. A class that only appears in `<<x>> A` is kept by rewriting that statement to `class A`.
- The type parameter is decided where it is first written. Changing it rewrites only that place. Removing it deletes every `~…~`.
- A multiplicity is rewritten together with its quotes in the line statement. Annotations, type parameters and lines of an interface written with a circle are changed in the code.

### 6.19 Subgraphs and nested states

`domain/group-edit.ts` works out the rewrite for both, and `application/group-edit-check.ts` checks the result. Where a frame is written is kept in `place` of the frame. Frames split with `--` or written in two places have no `place` and cannot be changed from the diagram.

- Wrapping adds a new frame at the end of the frame the nodes are in, with only their IDs inside. The lines already written are not moved. A node belongs to the subgraph that closes first, and a state to the frame it appears in last, so this is enough in both.
- Removing a frame deletes its first and last lines, its `direction`, its colors and the lines with only an ID that are no longer needed. Wrapping and then removing gives the original code.
- A frame used by an arrow is not removed, because Mermaid would make a node with the same ID.
- The check compares the nesting of frames and what is in each. IDs that Mermaid numbers in order (`subGraph0`) are left out.

States can be dragged into existing frames and out of them (`domain/frame-place.ts`).

- A state belongs to the frame of the last statement inside any frame that mentions it, including arrows and notes. Statements outside all frames do not change the frame.
- A statement with only the state moves to the target as written. Arrows and notes stay if their frame comes before the target. If it comes after, they move to just after the outermost frame. If that would take the other end of the arrow out of its frame, a line with its ID is left.
- `<<choice>>` has no effect after an arrow, so a declaration is not moved behind arrows. A declaration that already has no effect is not moved forward.
- An arrow to `[*]` inside a frame would mean another start or end outside it, so the move is refused. Frames without `place` are refused too.
- While dragging, the frames keep their shape and only the state moves. The target is the innermost frame that contains the center of the state.
- A frame can be dragged by its title with everything inside. The code from its header to `}` moves with its inner indentation kept. If a statement left behind the target would take a state out of the frame, that statement moves outside. If the move would pull in the other end of an inner arrow, it stays in its frame in one of three ways: a line with its ID is left, the frame is written before the outermost frame, or the arrow moves outside.
- The move is refused when the frame refers to a frame around it, or when the target is written inside the frame.
- While dragging a frame, the frame, its contents, inner arrows and notes shift together (`liftFrame` in `application/placement.ts`). The center of the title decides the target. The held frame and the frames inside it are skipped.

Nodes of flowcharts can be dragged into existing frames and out of them too (`domain/node-place.ts`).

- A node belongs to the subgraph that closes first among those it is written in, and statements outside every frame do not matter. So statements with the node are taken out of every frame except the target and the frames around it, and everything else stays as written. This also keeps the node from ending up in two frames.
- A declaration in a frame that the node leaves moves to the target as written. An arrow moves to just after that frame, and nodes that stay get a line with only their ID.
- A node written in two frames, neither inside the other, is refused, because it is not clear where it belongs. The move is also refused when `linkStyle` numbers would shift, or when the node would come after a `click` or `class` line that uses it.
- Only nodes that already have a position get the position where they were dropped. Changing the frame rearranges the automatic layout, so fixing the others there would make them overlap unrelated nodes.
- While dragging, the frames keep the shape they had (`liftNode` in `application/placement.ts`). If they grew with the node, it could never leave its frame.

Frames of flowcharts can also be connected with arrows.

- `domain/frame-connect.ts` decides the IDs written at the ends. A frame without an ID gets a new one in its header, with the title unchanged, and the arrow uses it. `subGraph0` is not used, because it changes when a frame is added.
- A frame without `place` is refused, because it is not clear which one is meant. A frame and something inside it, and lanes and frames of swimlane diagrams, are refused too.
- `application/connect-check.ts` compares before and after with frames as their position in the list. If another statement refers to a frame as `subGraph0` and that frame gets an ID, the target would change, so the operation is refused here.
- Deleting an arrow attached to a frame leaves no line with only the ID of the frame, because the header defines the frame. The line is kept only when writing the ID inside another frame is what nests it.
- On the canvas, the whole frame receives the line while one is being drawn, also over titles and lines. The nodes inside are in front, so dropping on a node connects to the node.

### 6.20 Notes

Notes are kept in the `notes` of the model, separate from nodes. `domain/note-edit.ts` rewrites the text, and each kind of diagram decides how a note is added and deleted.

- In state and class diagrams a note is given to Mermaid's layout as a node, with a line to what it is attached to. The order of nodes and lines follows Mermaid too, because it changes the layout. A note on the left comes before the state in the flow, and one on the right comes after.
- In sequence diagrams a note takes a row between messages. The participants are moved apart so that a long note does not cover the next one.
- Only state diagrams wrap long notes, at the same width as Mermaid. The layout keeps the wrapped text, so the screen and exported images break lines in the same places.
- The place of the text is kept in the `place` of the note. A note written over several lines stays that way. Notes with comments, HTML or Markdown cannot be changed from the diagram.
- `application/note-check.ts` compares the text, target, side and frame of every note. In sequence diagrams the order with the messages is compared as well.

### 6.21 Language

Text shown to the user is written as a pair, `text('English', '日本語')` (`domain/text.ts`). Reasons returned by domain and adapters are also passed on as pairs, not strings, and the language is chosen where they are shown (`useSay`).

- Text and keys are not split into separate files. With both languages side by side where they are used, it is easy to notice that only one was changed. There are only about 120 texts, and no plan to hand over the translation alone.
- The current language is not kept in a global variable. domain does not need to know it, and tests do not depend on their order.
- The language is decided at startup: `vscode.env.language` in VS Code (passed to the diagram as `<html lang>`) and `navigator.language` in the browser. Anything that does not start with `ja` becomes English.
- Commands and setting descriptions follow the VS Code mechanism: `extension/package.nls.json` (English) and `package.nls.ja.json`.
- A static check (SA-TEXT) makes sure that the code has no Japanese outside pairs and that both languages insert the same values.
- Text added to the code, such as "New node", also follows the language of the screen.

### 6.22 Language of the documents

English is the main language of the documents, in `name.md`. Japanese is in `name.ja.md`. On the site, English is at the top level and Japanese has the same names under `ja/`, with links to each other on every page.

- Requirements and specifications hold `en` and `ja` pairs in one YAML file, and the generated documents are written in both languages.
- Test names stay in Japanese in the code. Their English is in `spec/test-names.en.yaml`, keyed by the Japanese name, so renaming a test shows that its translation is needed again.
- Handwritten documents are translated by hand. The check compares the order of headings, tables, lists and diagrams, so a section added to only one language is noticed. Whether the meaning of each sentence matches cannot be checked automatically, so always change both in the same change.

### 6.23 ER diagrams

Entities are nodes (`shape: 'entity'`) and relationships are lines in the same graph model. What only ER diagrams have is kept in `er`, the attributes in `attributes` of the node, and the cardinality at each end in `relation` of the line.

| Part | File |
|---|---|
| Reading | `adapters/er-parser.ts` (uses the official `@mermaid-js/diagram-er`) |
| Places of the name and the attribute table | `application/entity-box.ts`, shared by the screen, the size calculation and SVG |
| Crow's foot marks | `endMarks` in `application/route-path.ts`, as for class diagrams |
| Working out the rewrite | `domain/er-edit.ts` |
| Checking the result | `application/er-edit-check.ts`, for every operation |

- The node ID is the entity name. A subgraph can have the same name as an entity, so its frame ID starts with `subgraph `.
- The name shown is rewritten on the first `["text"]`, or added after the name of the first entity statement. For an entity that only appears in relationships, `A["text"]` is added at the end. `%` and `\` cannot be written in it, so they become character references.
- A relationship is always written with signs (`||--o{`). Lines written in words are rewritten as signs when they are changed. Text that is a keyword, such as `end`, is quoted.
- If deleting a relationship would also remove an entity, a line with only its name is kept. It is kept before a `class` or `style` that names it, because those only apply to entities that appear earlier.
- A subgraph can be written in several places with the same name. They are one frame, and one is deleted only when all of its contents are gone.
- Relationships to a subgraph are not drawn. Their number is kept in `er.hiddenLines` and shown as a notice.
- `attributeRows` holds source text and ranges. The entity name and row index distinguish repeated attribute names across declarations. Class and ER diagrams share row selection, input fields and move buttons.
- New attributes go into the last attribute table. If there is no table, the editor extends an existing declaration or appends a declaration for an entity mentioned only in relationships. Swapping raw attribute text preserves indentation and separate comments.
- The editor parses the new source and compares the ordered attribute text, colors and frame membership (`traits`), and relationships. If an edit produces unexpected changes such as multiple new attributes, it leaves the source intact.

### 6.24 Mind maps

Branches are nodes and the line from a parent to a child is an edge (`kind: 'line'`, with no arrowhead) in the same graph model. What only mind maps have is kept in `mindmap`: for each branch, its parent, the range of its line and of its text, and its indentation, plus the indentation width used in the code.

| Part | File |
|---|---|
| Reading | `adapters/mindmap-parser.ts` (uses the official `@mermaid-js/diagram-mindmap`) |
| Layout | The `tree` engine of `@mermaid-js/core`, as Mermaid uses, with the same spacing. Lines are drawn as curves |
| Wrapping long text | `shownLabel` in `ui/measure.ts`, at the same width as Mermaid (200px). The screen and SVG draw the wrapped text |
| Working out the rewrite | `domain/mindmap-edit.ts` |
| Checking the result | `application/mindmap-edit-check.ts`, for every operation |

- The node ID is the ID Mermaid gives the branch (`n:` and the name). A name used twice gets `@2` and so on.
- Branches are written one per line. Adding, moving and deleting work on whole lines: a branch and the lines under it are one block.
- A new line uses the indentation width found in the code (the first difference between a parent and a child). Moving a branch re-indents the whole block.
- A branch can be dropped on another branch, or a line can be drawn from the new parent. The root cannot be moved, and a branch cannot be moved under itself.
- Swapping two branches exchanges the text from the branch to the end of the lines for its icon and classes. The lines of the branches below are not touched.
- Releasing a drawn line on an empty place adds a child. `useSprouting` in `ui/BranchLine.tsx` decides whether one is added, both for what is shown while drawing and on release. React Flow still reports the end of a line that was canceled, so a cancel by Escape is remembered and that report is ignored.
- Collapsing changes only what is drawn. `useDiagram` keeps the IDs of the collapsed branches, and `domain/mindmap-fold.ts` removes the branches below them from the diagram before it is drawn and exported. The layout still includes them, so the other branches do not move. Only branches packed with **Re-center** (`packed`) are left out of the layout too. A branch that is opened is no longer packed. The view is fitted again only when the layout changes. Edits always read the whole code again, so hidden branches move and are deleted with their parent. IDs come from names and the order among branches of the same name, so after every edit from the diagram, `branchIdsAfter` (`application/mindmap-edit-check.ts`) matches the branches before and after. It finds the added branch and carries the collapsed state and the selection over to the current IDs. Renaming in the code opens the branch.
- URLs in text are found by `domain/links.ts`, and `LinkMarks` in `ui/Diagram.tsx` shows an `<a>` mark for each (also on nodes and notes of other diagrams). VS Code opens a clicked `<a>` when the click reaches the outside of the diagram view, so no message to the extension is needed. The click is therefore not stopped, and selecting ignores the mark instead.
- Finding text looks at the whole diagram. If the match is hidden, the branches above it are opened first, and the view moves there after the new layout, without fitting the whole diagram.
- Icons, `:::` classes and Markdown text are not drawn, and are shown as a notice. Cloud, bang and hexagon shapes are drawn as rounded boxes.

### 6.25 Gantt charts

A task is a node in the same graph model, and there are no edges. What only Gantt charts have is kept in `gantt`: for each task, the ranges of its fields, how its start and end are written, the tasks it refers to and its dates, plus the rows, the days off and the axis ticks.

| Part | File |
|---|---|
| Reading | `adapters/gantt-parser.ts` (uses the official `@mermaid-js/diagram-gantt`) |
| Reading and writing dates | `domain/gantt-date.ts` |
| Layout | `application/gantt-layout.ts`. Positions are proportional to time |
| Colors | `application/gantt-shape.ts`, shared by the screen and SVG |
| Screen | `ui/GanttViews.tsx` |
| Working out the rewrite | `domain/gantt-edit.ts` |
| Checking the result | `application/gantt-edit-check.ts`, for every operation |

- Dates are not worked out here. The layout of the official plugin is called and its start, end and ticks are used, so they are always the same as in Mermaid. Text sizes are not used, so the measuring part is a stub. The plugin therefore loads at startup, which adds about 40 kB (gzip) to the browser version.
- An error in a date is thrown by the official layout, not by the parser. It is turned into an ordinary error with its position.
- On the screen, only the area for the bars is made narrower to fit the pane (`layoutGantt` is called again in `ui/Diagram.tsx` with the width), so text keeps its size. Below 320px the whole chart is scaled down. Exported images always use the standard width (1050px), so they do not depend on the pane.
- Each task keeps the tags as written, with the range up to the next tag or field. Adding a state inserts it before the first field, and removing one deletes only its ranges, including repeated ones.
- Dragging a bar moves in whole days. Only charts that use times of day move in steps of an hour or 15 minutes, depending on their span.
- The start and the length are rewritten in the form already used: a date in `dateFormat`, or a number in the same unit. If the unit does not divide the new length, a smaller one is used. Months and years become days. Days off are not counted.
- A task with no start in the code gets one when it is dragged. A start written with `after` and an end written with `until` are refused with a reason.
- A new task is written with its own ID and start date (`name :N1, 2024-01-04, 1d`). IDs such as `task2` that Mermaid gives by order would shift if a task without an ID were added.
- Reordering and deleting can also shift those IDs. The check follows every reference to the task it pointed to before, and refuses the rewrite if one has changed.

### 6.26 Block diagrams

`adapters/block-parser.ts` reads both headers with `@mermaid-js/diagram-block/language`. It gets boxes, links, frames and grid order from the model and source ranges for spans, columns, labels and references from the syntax tree. The first occurrence of each ID determines its position.

`application/block-layout.ts` measures grids from the inside out, then allocates space from the outside in. A space advances the cell count. Image export shares layout and link routing with the canvas. Preview uses Mermaid's block plugin.

`domain/block-edit.ts` selects the source ranges to edit. For example, deleting a link keeps boxes first declared at its ends. `application/block-edit-check.ts` compares the expected grids, shapes, labels, links and styles with the result of parsing the proposed edit. Only matching changes reach the document.

### 6.27 User journeys

- `journey-parser.ts` reads sections and tasks from the Mermaid syntax tree in source order. It locates scores and names in the original text because decoding character references can change offsets.
- `journey-layout.ts` sizes sections and cards from text measurements and maps scores to face heights. The canvas and SVG export share the layout and drawing functions.
- `journey-edit.ts` replaces the affected ranges. Task IDs change with order, so `journey-edit-check.ts` compares the reparsed sections and tasks in order, including names, scores and participants, and checks the title and settings.

### 6.28 C4 container diagrams

- `c4-parser.ts` handles only the `C4Container` header. It reads boundary membership from the Mermaid model and positional and named argument ranges from the syntax tree. The statement list reveals incomplete relations missing from the tree.
- Nested dashed frames use the existing automatic layout. `c4-caption.ts` builds the text for the canvas and SVG export. The edit field receives only the selected value.
- `c4-edit.ts` replaces a value or appends a missing field by name. It checks references from relations and styles before deletion. `c4-edit-check.ts` compares the reparsed elements, memberships, boundaries, relations and settings with the expected result.
- `c4-boundary-edit.ts` handles boundaries. Elements written one after another are wrapped where they are, with the comments between them. Others are gathered, line by line, at the first one. Each boundary keeps the range from its kind to `{` and the range of the first statement that refers to it, so removing a boundary that is still used is refused. As in Mermaid, a relation goes to the element if one has the same alias.

### 6.29 Timelines

- `timeline-parser.ts` uses Mermaid 13's syntax tree. Each period records its section index and ordered events. The adapter keeps separate source ranges for each statement and its editable label so colons, whitespace and character references remain intact.
- `timeline-layout.ts` measures along the time axis and perpendicular to it. TD exchanges the axes while keeping labels upright. The React canvas and SVG writer share the same boxes, connectors and drawing functions. PNG uses the resulting SVG.
- `timeline-edit.ts` swaps label ranges for events and contiguous blocks for periods. It groups removals by source line, leaving standalone comments in place. `timeline-edit-check.ts` compares the reparsed result with the expected direction, settings, sections, periods and events. The UI uses the new positions to restore selection after IDs change.

### 6.30 Finding text

- `application/find-text.ts` looks for the text in node names and arrow labels, so it works the same for every kind of diagram. Full and half width and upper and lower case are made the same with NFKC. A line break also matches nothing or a space. Titles, frames, notes, and the attributes and methods of classes are not searched.
- `Diagram` holds the search text and the current match, and highlights matches with a class name of the React Flow element. The selection is not used, so Delete cannot remove a match by mistake.
- Ctrl+F opens the search only outside the code editor. The key is caught before VS Code gets it; otherwise the search of the code opens too and takes the cursor. In the browser version, the browser's own search still opens from the code.

### 6.31 Highlighting the code of the selection

- `application/code-ranges.ts` turns what is selected into ranges of the code, using the positions the parsers already keep. When a node is written in several places, the class or entity with a body, the participant statement or the mention with the name comes first, and otherwise the first mention. For a frame it is the heading only.
- The ranges go to the code through `SourceDocument.highlight`, with the code they were worked out from. If it differs from the current code the positions have shifted, so a new selection clears the highlight and the same selection waits for the diagram to be rebuilt (`rangesFor`). Meanwhile the editor moves the marks with the text.
- The browser version uses a CodeMirror decoration, and VS Code an editor decoration (`src/vscode/highlight.ts`). Neither moves the cursor or adds to the undo history. In VS Code a decoration is lost when the code is hidden, so it is added again when the code is shown.
- The color is `--selected` in `app.css` and `COLOR` in `highlight.ts`. Change both together.

### 6.32 The element at the cursor

- `application/code-target.ts` finds the element from the cursor position. The places come from `codeRanges` in 6.31 and from the places with only a name. The shorter one wins when they overlap, and otherwise the nearest one on the line.
- The cursor arrives with the code of that moment. If it differs from the code of the diagram, the old mark stays until the diagram is rebuilt.
- Whichever was used last wins. Moving the cursor clears the selection in the diagram, and selecting in the diagram forgets the cursor (`cursor` in `use-diagram.ts`). Highlighting the code never moves the cursor, so the two sides cannot keep notifying each other.
- Edits from the diagram move the cursor too. The browser version reports it only while the code has the focus, and VS Code never reports it while an edit from the diagram (including undo and redo) is being applied, and always does when the mouse or a key moved it. VS Code may be late in telling which of the two is in use, so that is checked only when nothing else decides (`isMovedInCode`).
- In the diagram the element gets the `pointed` class. It is not a selection, so Delete and other actions do not apply to it.

### 6.33 Use case diagrams

- `usecase-parser.ts` takes elements, boundaries and lines from the Mermaid model, and the places of statements and names from the syntax tree. The same element can be written in many places, so every place (`UsecaseMention`) is kept with its statement. The ranges from Mermaid leave out the word `actor`, so the parser looks at the text before them.
- An ellipse is the existing `circle` with a wide size. Layout and export already treat width and height separately. `point`, `include` and `extend` are arrows, and the other lines use the end marks of `Relation`. `dot` and `cross` were added for this diagram.
- When `usecase-edit.ts` deletes a statement that holds the only mention of another element, it leaves that element on the line. Moving into a boundary moves the declaration line, or adds one inside if the element is only an endpoint. Repeated declarations must agree, so renaming changes all of them.
- Statements that refer to something by name, such as notes, styles and lines to JSON nodes, are kept together as `reference`. Deleting what they refer to is refused with the line number.
- `usecase-edit-check.ts` compares the reparsed elements, memberships, lines, boundaries and hidden settings (`traits` and `settings`) with the expected result. The place of a declaration changes the order of elements, so elements are compared by ID. The order of lines must not change.
- The kind of line and the boundary have many choices, so they are select boxes rather than buttons (`UsecaseTools.tsx`).

### 6.34 Swimlane diagrams

- `mermaid-parser.ts` parses them exactly like flowcharts, and only the presence of `FlowGraph.swimlane` tells them apart. The outermost frames get the kind `lane`. Adding, connecting, renaming and deleting reuse the flowchart operations.
- `@mermaid-js/core/layout/swimlane` does the layout. The lane it makes for nodes outside every lane is not in the code, so it is returned as `looseLane` rather than in `frames`.
- A node belongs to a frame when a statement inside the frame mentions it. `swimlane-edit.ts` moves a statement that holds only the moved node, and lifts a statement with an arrow to just after its lane and rewrites the membership as a line with the ID. The membership of the nodes left behind is kept in the same way.
- Moving statements can change the order of the arrows (the numbers in `linkStyle`), which lane comes first for a node written twice, and `click` and similar statements, which only work on nodes written before them. `swimlane-edit-check.ts` compares these too after parsing the result.
- Mermaid draws lanes only when it is given the part `flowchartLanes`. The public `createMermaid` does not take it, so the renderer uses `createBase` from `@mermaid-js/mermaid-base/internal`, as `mermaid` itself does. It is not a public entry, so check IT-SWIMRENDER when updating Mermaid.

### 6.35 Moving an end of an arrow

- This works in flowcharts and swimlane diagrams. `domain/reconnect.ts` rebuilds only the statement that holds the arrow. The order of the arrows is kept even when the statement is split, so the numbers in `linkStyle` do not change.
- A definition such as `A[Start]` that leaves the end of the arrow is written once in one of the remaining statements, or on a line of its own. `dropNeedless`, shared with deletion (6.12), decides what is needed.
- Writing a node inside a frame puts it in that frame, unless a frame that closes earlier already holds it. When that would happen, only the arrow is written just after or just before the frame. If it is neither the last nor the first arrow in the frame, the order would change, so the edit is refused with a reason.
- `application/one-change-check.ts` compares the diagram after parsing it again. Whether `click` and similar statements refer to a node written before them does not change either.
- `EdgeEnds.tsx` draws the dots instead of the reconnection feature of React Flow. React Flow takes fixed points on the nodes as the ends of a line, while these lines follow the calculated layout. The dots sit slightly back from the tips so that they do not cover the points on the nodes for drawing new lines.
- `PullPoints` puts the points for drawing new lines on all four sides. Mermaid code does not record which side an arrow leaves from, so the side is not used, and the layout decides where the new line runs. The start, end and bar marks are small, so their points sit outside them, and the top point of a frame sits outside its border to stay clear of the title.

### 6.36 Kinds of arrows

- The `EdgeKind` values `arrow`, `dotted`, `thick`, `line`, `dottedLine` and `thickLine` are drawn differently. Only `lineStyle` decides the width, the dashes and the arrowhead, for both the screen and SVG and PNG images. Others such as `--o` and `<-->` stay `other`, drawn as a dashed arrow with a notice.
- The first four can be chosen in the diagram. `domain/arrow-kind.ts` rewrites only the marks and keeps the length and whether the text is written as `-->|text|` or `-- text -->`. Text that would be read as part of the arrow, as in `-. 1.5 .->`, is put in quotes.
- Arrows grouped with `&` are split without changing the order by `domain/split-chain.ts`, shared with 6.35, and `application/one-change-check.ts` checks the result in the same way.

### 6.37 Shape of a node

- The parser puts the place of the brackets that decide the shape in `shapePlace`. When a node is written in several places, the last one with brackets takes effect. `domain/node-shape.ts` rewrites only that place, or adds brackets to the first place if there are none.
- A label with symbols and no quotes is put in quotes, because `(/x/)` turned into `[/x/]` would be read as another shape.
- A node whose shape or label is written with `@{ }`, or that only appears in `style` and the like, is refused. `application/one-change-check.ts` checks that nothing but the shape changed.

### 6.38 Kinds of message arrows

- `-x` and `-)` in sequence diagrams are the `EdgeKind` values `cross` and `open` (`dottedCross` and `dottedOpen` for dotted lines). The heads are written only in `HEAD_PATHS` in `route-path.ts`, shared by the screen and SVG and PNG images.
- Arrows such as `<<->>` are drawn with a similar `kind` and marked with `isOtherArrow`, so the select box shows "Other".
- `domain/message-arrow.ts` keeps `()` and the activation `+` and `-` around the arrow and replaces only the marks between them. `sequence-edit-check.ts` checks the result, including the kinds of the other messages, activations, numbers and frames.

### 6.39 Boxes and the title of sequence diagrams

- A `box` and the title are statements with a `frame`, like `alt`, so selecting them, changing the text and finding them in the code work in the same way. Their participants are kept in `sequence.boxes`. The title drawn has the key `TITLE_KEY`; Mermaid draws the last one written, so deleting it deletes every `title`.
- Participants declared one after another are wrapped where they are. Otherwise `domain/sequence-box.ts` writes the box with its declarations before the first statement that shows them, which keeps the order.
- Mermaid reads a label that begins with a color name as a color, so `transparent` is written before such a label. The names are in `css-colors.ts`.
- With a box in the diagram, moving a participant declares it next to its new place rather than at the top, which would bring it before the box.
- To move a participant into or out of a box, `planBoxMove` moves only its declaration. At the edge of a box the same order can mean inside or outside, so the operation carries `boxKey`, the box to go into. The screen decides it by whether the drop is within the width of a box. **Move left** and **Move right** only enter or leave the box first at its edge (`stepParticipant`).
- A box whose last participant is moved out stays in the code, so its label and color are not lost. Mermaid does not draw empty boxes, so it is not shown. Participants that appear partway or are used above the box are refused, because putting them inside would change the diagram.
- `sequence-edit-check.ts` also compares the participants of every box and the title.

### 6.40 Editing namespaces of class diagrams

- `domain/namespace-edit.ts` handles namespaces, because their rules differ from subgraphs. An empty namespace is an error, blocks with the same name are merged, and `P.Q` or nesting decides the full name. `frameId` of each block keeps that full name.
- Classes declared one after another are wrapped where they are. Otherwise a namespace with their names is added at the end, or inside the namespace they are in. Classes already in a namespace move with their declarations.
- Moving the last class out also removes the lines of the namespace, and keeps the comments in it.
- Removing a frame drops only its part from names such as `P.Q.R`. It is refused if a name would clash with another namespace, or if a class in it is also written in another namespace.
- The label `["text"]` is edited, not the name, so nothing that uses the name breaks.
- `FrameChoice.tsx` is the select box for the frame a node is in, shared by use case diagrams, swimlanes and class diagrams.

### 6.41 Requirement diagrams

- Mermaid has no separate label, so the name is the identifier and also the node ID. An element with the same name as a requirement gets another ID, and relations and styles go to the requirement, as in Mermaid.
- `graph.requirement.statements` keeps every definition, relation and reference with the range of each name, including those that are not drawn. `domain/requirement-edit.ts` uses it to rename everywhere, to find clashes, and to refuse a deletion that would leave a reference.
- Names and values are quoted unless they are one ASCII word that is not a keyword. Changing a field replaces only its value, and changing a relation replaces only the arrow.
- `application/requirement-edit-check.ts` compares by kind of box and name, because IDs change when renaming.
- After renaming or reversing, the item at the same place in the list stays selected.

### 6.42 Colors of nodes and frames

- The standard colors come from `boxColors` and `frameRects` in `application/frame-shape.ts`. Boxes on the canvas use the same values in `app.css`. The palette of Mermaid 13, which changes the color by order, is not used, because colors without a meaning stand out.
- `paintReader` in `adapters/node-paint.ts` is used by the parser of every diagram that has a syntax for colors. It works out the fill, border and text colors from `style`, `classDef`, `class` and `:::`. The classes in the order they were added and then `style` are applied, and the last one wins. What `classDef default` reaches differs by diagram, so each parser follows Mermaid. `UpdateElementStyle` in C4 is turned into the same form first.
- The allowed values are decided here: hex colors, the names in `domain/css-colors.ts`, `transparent` and `none`, all in lower case. `url()` and `var()` do not pass, so they never reach the canvas or the SVG, and nothing is loaded from outside.
- If only the fill is set, the text color is worked out as Mermaid does. If the contrast with the standard text is below 4.5, black or white is used, whichever reads better.
- The result goes into `paint` of `FlowNode` and `Frame`. Nothing is added to a diagram without colors. The canvas and the SVG only replace the standard colors with it. The mark for the selection is drawn separately, around the node or on the border of the frame.
- Settings that cannot be shown are described in `unpainted` of `FlowGraph` and listed with the other notes. The contents of unused classes are not reported.
- `application/edit-check.ts` checks for every operation that the colors of existing nodes and frames stay the same.

### 6.43 Minimap

- `application/minimap.ts` works out the area and the coordinates. `toMinimap` in `ui/Diagram.tsx` takes only the shapes to draw from the nodes and lines on the canvas, and `ui/Minimap.tsx` draws them.
- The `MiniMap` of React Flow is not used. It does not draw lines, so sequence diagrams and others would show almost nothing.
- The scale of the minimap is fixed during a drag. If it followed the visible area, the place under the pointer would keep shifting.
- The contents are not drawn again when only the visible area moves.
- It is closed at first, because the diagram column in VS Code is narrow and would easily be covered. Whether it was open is not remembered.
- SVG and PNG files are made from the diagram, not from the screen, so the minimap is never in them.

### 6.44 Direction of the diagram

- The parser puts the place of the direction in the header in `directionPlace`. `domain/direction.ts` rewrites only that place, or adds a direction at the end of the header if there is none. Signs such as `>` are shown as the direction they stand for.
- `application/one-change-check.ts` checks that nothing but the direction of the diagram changed, including the directions inside frames.
- Positions set by hand are not removed. When a change moves the layout, a message says that some nodes did not move. In VS Code the rewritten code comes back from the editor, so the message is kept together with the code and stays until the code changes.
- The **Direction** box is always shown in the **Diagram** group at the top. Actions for the selection are in a separate panel next to it (6.45).

### 6.45 Panel for the selection

- The top holds only what does not depend on the selection, in the groups **Add** and **Diagram**. Everything that depends on the selection goes in `ui/SelectionBar.tsx`. Mixed into the top, people did not notice new buttons, and the buttons after them moved.
- `application/bar-place.ts` decides where it goes. The candidates are the four sides of the selection and of the other elements, and the one with the smallest sum of hidden shares and distance is used. Shares are compared instead of areas, because small labels would be hidden too easily. The circles for reconnecting an arrow are avoided as strongly as the selection itself.
- If the diagram area is narrower than 520px, any place would hide most of the diagram, so the panel is fixed at the bottom. If there is enough height, room is left for it when fitting the diagram.
- After a button in it is pressed, the panel does not move until the pointer leaves, so that **Move up** and others can be pressed repeatedly.
- It is hidden while dragging, drawing a line or editing text. While Shift or Ctrl is held it turns pale and elements under it can be clicked.
- Dragging with Shift held selects an area (`ui/use-range.ts`). The selection feature of React Flow is not used, because the selection is kept on our side together with arrows and frames. The start of the drag is kept from the part of React Flow that moves the view, and the click that follows the drag is ignored so that it does not clear the selection.
- The panel explains this until it has been used once. That is not a setting, so it is kept apart from the view settings: in `localStorage` in the browser, and in `globalState` of the extension in VS Code, which sends it to the diagram before the code.
- `application/selection-name.ts` names the selection in the words of each type of diagram.
- `NodeToolbar` of React Flow is not used, because it does not work for arrows and frames and does not avoid other elements.
- `ui/Tips.tsx` shows the description from `data-tip` of the button, or else its `aria-label`. `title` is not used, because it does not appear when moving with the keyboard.

### 6.46 Presentation mode

- Every change from the diagram goes through `edit` in `ui/use-diagram.ts`. Presentation mode stops it there, so the code stays the same even if new ways to edit are added later. Editing text and adding nodes are also stopped before they start, in `canEditLabel` and `canAddAt`, so that no text field appears.
- Undo and redo do not go through `edit`. `ui/App.tsx` and `ui/EmbeddedApp.tsx` stop these keys only while the focus is in the diagram. They still work in the code.
- The selection works as usual. Only the highlight is left because the panel and the ends of arrows are not drawn. React Flow uses the points for drawing lines to place the lines, so they are hidden with `visibility` instead of being removed.
- Nodes are passed as not draggable, so dragging on a node moves the view.
- Collapsing branches does not change the code, so it still works in presentation mode.

## 7. Testing

Details are in the [test design](test-design.md).

For each acceptance criterion, write a failing test first, make it pass, then tidy up.

| Prefix | Target | Tool |
|---|---|---|
| `UT-` | `domain`, `application` | Vitest |
| `IT-` | `adapters` with the real Mermaid | Vitest |
| `ST-` | Use in the browser | Playwright |
| `ST-VSCODE-` | Use in the real VS Code, with settings and extensions separate from the ones in daily use | Playwright |
| `SA-` | Layer dependencies (Biome), and text in both languages | Vitest |

Besides tests with examples, `planEdit` is checked for these properties on many generated diagrams.

1. Parsing the rewritten code gives the same result as applying the operation to the graph model
2. Not a single character outside the rewritten range changes
3. Undoing gives exactly the original code

### 7.1 Links between requirements, specifications, code and tests

```mermaid
flowchart LR
    Y["spec/usdm/*.yaml<br>requirements, reasons, specifications"] --> T["spec/tools/generate.ts"]
    C["Tags in the code<br>@trace, @verifies"] --> T
    L["Test lists from<br>Vitest and Playwright"] --> T
    T --> D["Requirements, specification, test cases<br>traceability matrix"]
    T --> K["Check for missing and inconsistent links<br>(fails CI)"]
    D --> S["Site (dist-site)"]
    V["Coverage, browser version"] --> S
```

- Requirements and specifications are written in YAML in `spec/usdm/`, following the USDM format of [embedded-dx-starter](https://github.com/aztechaz357/embedded-dx-starter).
- Write `// @trace SPEC-…` for code and `// @verifies SPEC-…` for tests right before the declaration: per `describe` in Vitest and per `test` in Playwright.
- To add a feature, add its specification to the YAML, write the tests and code with tags, and rebuild the documents with `just trace`. For requirements not built yet, write `status: planned` and the issue number.
- `just trace-check` (part of `just all`) fails on any of these: a specification without a test or code (except planned ones, and the code for `kind: constraint`), a test linked to no specification, a reference to a specification that does not exist, a repeated or malformed ID, text missing in English or Japanese, and documents that have not been rebuilt.
- Coverage only includes `domain`, `application` and `adapters`, which Vitest can measure. `ui` is checked by the browser and VS Code tests and is not in the number. It is not a pass criterion.
- The site opens on an overview page (`spec/tools/overview.ts`). Its recordings are the same GIFs in `docs/images` that the README uses. Colors follow the light or dark setting of the reader.
- Every merge to `main` publishes the site to GitHub Pages (`.github/workflows/pages.yml`).

## 8. Process and planned issues

As in the reference repository, issues sit under a parent issue (`epic`), each being one change that can be verified. Development happens on a feature branch (`feat/…`) created from the latest `main`, never directly on `main` or on a branch used for other work. PRs contain `Closes #number`, and `just all` must pass before merging.

**Parent issue: [Epic] Edit flowcharts from both the code and the GUI**

| Order | Issue | Acceptance criteria |
|---:|---|---|
| 1 | Set up the foundation | `just all` passes locally and in CI / referring to `ui` from `domain` fails |
| 2 | Turn the code into a graph model | Rectangles, rounded boxes, diamonds and `-->` are read with positions / the place and reason of errors are returned / unsupported syntax does not cause a failure |
| 3 | Lay out and show the diagram automatically | Changing the code changes the diagram / `TD` and `LR` change the direction / the last diagram stays during an error |
| 4 | Change labels from the diagram | Not a character outside the label changes / labels with symbols and quotes are written correctly / Enter during conversion does not confirm |
| 5 | Add and connect nodes from the diagram | No collision with existing IDs / the indentation of the added line matches its surroundings |
| 6 | Delete arrows and nodes from the diagram | Part of `A --> B --> C` or `A & B --> C` can be deleted / `style`, `class` and `click` that refer to a deleted node disappear too / forms that cannot be handled are refused with a reason |
| 7 | Undo and redo | Code edits and GUI operations can be undone in order |
| 8 | Save files | Opening and saving a `.mmd` file keeps untouched code identical, including line endings / a reload does not lose it (display and export by the real Mermaid moved to #22) |

2 and 6 are the hard parts. Once 4 is done, editing in both directions basically works.

Candidates after that: reconnecting arrows, editing subgraphs, state diagrams, sequence diagrams. Sequence diagrams are not laid out freely, so they will be designed again as a separate screen.

The YAML for requirements (USDM) and automatic traceability were not planned at first, but were added in #32 on request (7.1). Automatic progress reports will be considered when there are more issues.

The child issues of **parent issue: [Epic] Edit from both the code and the diagram in VS Code (#27)** are #28 (open the diagram beside the code and edit), #29 (image export and preview in Mermaid) and #30 (underline errors in the code).

## 9. Risks and countermeasures

| Risk | Countermeasure |
|---|---|
| Mermaid 13 was released only 4 days ago, and the README of the parser says the API may change between versions | Fix the version. Keep its use inside `adapters`, and detect changes on update with the `IT-` tests |
| The diagram does not look exactly like the real Mermaid | Provide a preview drawn by the real Mermaid, together with export |
| Adding a node moves the whole automatic layout | Nodes with a set position do not move (6.9) |
