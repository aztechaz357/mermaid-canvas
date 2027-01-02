# Test design — Canvext for Mermaid

**English** | [日本語](test-design.ja.md)

## 1. Purpose

Automated tests check repeatedly that the specifications in the [requirements](../../spec/generated/requirements-spec.md) are met. This document decides what is checked where, and how. Each test is listed in the [test cases](../../spec/generated/test-spec.md).

## 2. Test levels and scope

```mermaid
flowchart LR
    SA["Static checks SA<br>layers, both languages"] --> UT["Component tests UT<br>calculations without a screen or outside libraries"]
    UT --> IT["Component integration tests IT<br>with the real Mermaid"]
    IT --> ST["System tests ST<br>use in Chrome and VS Code"]
    ST --> M["Checks by hand<br>what cannot be automated"]
```

| Level | Target | Mistakes to find | Location |
|---|---|---|---|
| Component tests (`UT-`) | `domain`, `application`, and the tools that build the documents | Wrong calculations and state changes | `*.test.ts` in the same folder as the target, `tests/trace/` |
| Component integration tests (`IT-`) | `adapters` combined with the rewriting calculations in `domain` | Shifted positions in the code, changes in meaning after a Mermaid update | `src/adapters/*.test.ts` |
| System tests (`ST-`) | The whole browser version and VS Code extension | Behavior when operated, mismatches between parts of the screen | `tests/e2e/`, `tests/vscode/` |
| Static checks (`SA-`, not a test level) | Source code | Wrong layer dependencies, text missing in English or Japanese | `tests/static/` |

### 2.1 How tests are assigned to levels

- Rewriting the code (`planEdit`) is a calculation in `domain`, but `IT-` checks it, because the rewritten code is read back with the real Mermaid to see that it became the intended diagram.
- Crossed messages with VS Code are checked by `UT-LINK`. The order of arrival has to be controlled freely, which is not possible in the real VS Code.
- Fine visual details such as colors and margins are not compared automatically. Look at the screen after changing them.

### 2.2 What cannot be checked automatically

- "Open" and "Save" through the Windows file dialogs. Saving images in VS Code is also tested with the dialog built into VS Code
- Browsers other than Chrome, and macOS
- How it feels to use. What you notice while trying it becomes an issue

## 3. Test environment and stand-ins

Real parts are used wherever possible. Only what cannot be operated automatically is replaced.

| Target | What is used |
|---|---|
| Mermaid | The real one |
| Browser | The installed Chrome, set to Japanese. Only `ST-LANG` also checks English. The development build of React is used so that its warnings are caught |
| VS Code | A fixed version used only for tests (`.vscode-test`). Settings, extensions and files are created fresh for each test |
| File dialogs | A stand-in that acts as if a file was chosen and passes a real file inside the browser |
| VS Code documents (`UT-LINK` only) | A stand-in that lets the test decide the order in which messages arrive |

## 4. Test techniques

### 4.1 Property-based tests

Examples alone cannot cover every way of writing the code. fast-check generates many diagrams and operations to check what must always hold.

| Target | What always holds | Runs | ID |
|---|---|---:|---|
| Changing labels | Any text can be read back, and nothing else changes | 1000 | IT-RENAME, IT-EDGE |
| Adding and connecting | The original diagram is unchanged and only the added part appears | 1000 | IT-APPEND |
| Moving | Only the position of the moved node changes | 1000 | IT-MOVE |
| Deleting | Everything except what was deleted stays the same, including colors and frames | 2000 | IT-DELETE |
| Moving an end of an arrow | Nothing but that end changes, including colors and frames. The check rarely refuses | 2000 | IT-RECONNECTALL |
| Changing the kind of an arrow | Nothing but the kind of that arrow changes, including colors and frames | 2000 | IT-ARROWKINDONE |
| Changing the shape of a node | Nothing but the shape of that node changes, including colors and frames | 2000 | IT-SHAPESAFE |
| Changing the direction | Nothing but the direction in the header changes, including colors and the directions inside frames | 2000 | IT-DIRECTIONSAFE |
| Operating state diagrams | The diagram read back matches the one the operation should produce. Mismatches are rare | 2000 | IT-STANY |
| Operating sequence diagrams | The diagram read back matches the one the operation should produce. Mismatches happen only when one side of an activation is moved or deleted alone | 2000 | IT-SQANY |
| Boxes in sequence diagrams | Wrapping, removing, moving and relabeling change nothing else. At most 5% are refused only after reading back, such as participants declared after they are used | 2000 | IT-SQBOXEDGE |
| Operating frames | The diagram read back matches the one the operation should produce. Mismatches happen only when a frame is removed whose states are also written elsewhere | 2000 | IT-GROUPNO |
| Moving states between frames | Only the frame of the moved state changes. At most 5% are refused after reading back | 2000 | IT-FRAMEPLACENO |
| Moving frames between frames | Only where the moved frame belongs changes. At most 10% are refused after reading back | 2000 | IT-FRAMENESTNO |
| Operating notes | The diagram read back matches the one the operation should produce. Mismatches happen only when a note is deleted that alone puts its state in a frame | 2000 | IT-NOTEPBT |
| Operating class diagrams (including adding, rewriting, deleting and reordering attributes and methods, and changing annotations, type parameters and multiplicities) | The diagram read back matches the one the operation should produce. Mismatches are rare | 2000 | IT-CLANY |
| Namespaces in class diagrams | Wrapping, moving, removing and relabeling change nothing else. At most 5% are refused only after reading back, such as when a `style` written before the class would work differently | 2000 | IT-CLNSNAME |
| Line endings | Without changes, the result is exactly the original | 1000 | UT-EOL |
| Crossed messages with VS Code | However they overlap, both sides end with the same code and changes go only where intended | 200 | UT-LINK |

A failure shows the smallest example that causes it. That example is also kept as an ordinary test.

### 4.2 State changes

| Current state | Event | Next state | ID |
|---|---|---|---|
| Valid diagram shown | The code changes and stays valid | New diagram shown | UT-VIEW, ST-VIEW-02 |
| Valid diagram shown | An error appears in the code | Last diagram shown dimmed, editing refused | UT-VIEW, ST-VIEW-04, ST-RENAME-06 |
| Last diagram shown dimmed | The error is fixed | New diagram shown | UT-VIEW, ST-VIEW-04 |
| Diagram shown | Japanese input is being converted | No change | ST-VIEW-08 |

### 4.3 Conditions for refusing

Refusing an operation that cannot be rewritten safely is also part of the specification. The tests check not only what can be written but also that the operation is refused and that the code does not change then (ST-RENAME-07, ST-EDGE-05, ST-DELETE-07).

### 4.4 Block diagrams

`IT-BLOCKREAD` compares positions and frame boundaries for spans, spaces and nested boxes under both headers. `IT-BLOCKEDIT` checks the exact edited source and the diagram obtained by parsing it again. A deliberately unrelated change checks that the comparison rejects it.

`ST-BLOCK-01` through `ST-BLOCK-05` exercise Chrome and check positions after changing columns, connections, a refused deletion, undo, SVG text, the PNG signature and the preview image.

### 4.5 User journeys

- IT-JOURNEYREAD, IT-JOURNEYVIEW and IT-JOURNEYEDIT cover duplicate names, score heights, whitespace, character references, comments and line endings. They check reasons for declining unsafe edits and detect unintended changes in another section.
- ST-JOURNEY-01 through 05 cover updates from the code, editing and undo, unchanged source after a refusal, SVG and PNG exports and Mermaid preview.
- ST-VSCODE-28 renames a task and changes its score, saves the file and compares its entire contents including comments and CRLF.

### 4.6 C4 container diagrams

- IT-CONTAINERREAD and IT-CONTAINEREDIT cover five element types, nested boundaries, parallel relations, positional and named arguments, quotes and line endings. They verify that hidden references prevent deletion and endpoint colors alone do not prevent removing a relation.
- ST-CONTAINER-01 through 05 cover individual field edits, adding and connecting inside a boundary, deletion and undo, style notices, SVG and PNG export and Mermaid preview.
- ST-VSCODE-29 changes only the technology, saves the file and compares its full contents including named arguments, comments and CRLF.
- IT-CONTAINERWRAP, IT-CONTAINERNAME and IT-CONTAINERUNWRAP compare the full code after wrapping, renaming, changing the kind and removing boundaries, and the reasons for refusals. IT-CONTAINERALL tries every boundary operation on four differently written sources, each with LF and CRLF. ST-CONTAINER-06 and 07 and ST-VSCODE-49 cover the canvas and saving.

### 4.7 ER attributes

- IT-ERATTR covers named entities, entities mentioned only in relationships and duplicate attribute names across tables. Check unaffected rows, comments, indentation, colors and relationships.
- ST-ER-07 and ST-ER-08 cover adding, editing, reordering, deletion, undo, cancellation and unchanged source after invalid input. ST-ER-05 checks SVG, PNG and Mermaid preview.
- ST-VSCODE-30 adds a key and comment and compares the saved file including relationships, comments and CRLF.

### 4.8 Sequence diagram colors

- UT-SQCOLOR checks that boxes, an actor, a database and nested activation bars have the same standard color in the exported SVG.
- ST-SEQ-10 moves a participant and checks that the colors on the canvas stay the same. ST-VSCODE-31 checks an actor, a box and an activation bar in the extension.
- IT-SQBOXMOVE compares the full code after moving participants into, out of, between and past boxes, and the reasons for refusals. ST-SEQ-22 to 24 cover the mark on the target box, undo, Escape and the buttons. ST-VSCODE-63 saves the file and compares its full contents.
- ST-EXPORT-08 compares the SVG fills and the RGB values of PNG pixels inside both boxes and the activation bar.

### 4.8.1 Messages drawn from lifelines

- UT-SQPLACE checks the place worked out from a height, with messages, notes, frames, sections and `rect`. IT-SQINSERT checks the rewrite, and IT-SQANY also adds a message at every kind of place and reads the code back.
- ST-SEQ-19 to 21 check adding, undoing and cancelling, and that text and notes over a lifeline can be selected. ST-VSCODE-61 checks that comments and CRLF are kept when saving.
- For drags along the same lifeline, UT-SQSELF checks the range and the depth of activations, IT-SQSELF the whole code after the edit and the reasons for refusing, and UT-SQACT that bars stack as in the real Mermaid. IT-SQANY also tries different starts and ends. ST-SEQ-25 to 27 check the preview, undo, dragging up, cancelling and refusing, and ST-VSCODE-72 compares the whole saved file.
- For removing an activation as a pair, IT-SQACT covers an end written as a `deactivate` line or as `-`, and the inner and outer one of nested activations. ST-SEQ-26 and ST-VSCODE-72 remove an activation from the screen after adding one.

### 4.9 Timelines

- IT-TIMEREAD checks repeated section names, continuation lines, LR and TD layout, SVG escaping and Mermaid rendering. IT-TIMEEDIT checks exact source edits including all 15 nonempty selections on a four-event continuation line.
- IT-TIMESAFE checks omitted settings, refusals and detection of changes to unrelated events, sections or direction. ST-TIMELINE-01 through 04 cover both orientations, editing, undo, warnings, both export formats and preview.
- ST-VSCODE-32 saves a renamed event and compares the entire file, including CRLF, spacing, the neighboring event and a comment.

### 4.10 Use case diagrams

- IT-USECASEREAD covers shapes, membership, kinds of lines, undeclared endpoints and notices about hidden settings. IT-USECASEEDIT, IT-USECASELINE and IT-USECASEBOUNDARY compare the full code after each operation.
- IT-USECASEALL tries every operation on seven differently written sources, each with LF and CRLF. Each one must either give the expected diagram or be refused with a reason, and comments and line endings must stay.
- ST-USECASE-01 through 05 cover display, adding, connecting, changing the kind, deletion and undo, moving in and out of boundaries, notices and refusals, SVG and PNG export and Mermaid preview. ST-VSCODE-39 compares the whole saved file.

### 4.11 Swimlane diagrams

- IT-SWIMREAD covers lanes and inner frames, nodes written in two lanes and notices about unused settings. IT-SWIMLAYOUT checks in five directions that the lanes stand in source order without gaps and hold their contents.
- IT-SWIMLANE and IT-SWIMPLACE compare the full code after reordering and moving, and the reasons for refusals. IT-SWIMALL tries every operation on five differently written sources, each with LF and CRLF.
- IT-SWIMRENDER checks that Mermaid itself draws lanes. The renderer uses an internal entry, so this also guards version updates.
- ST-SWIMLANE-01 through 05 cover directions, adding and reordering lanes, moving with the select box and by dragging, notices and refusals, and export. ST-VSCODE-41 compares the whole saved file.

### 4.12 Requirement diagrams

- IT-REQREAD covers kinds, fields, relations, duplicate names and notices. IT-REQNAME, IT-REQFIELD and IT-REQLINE compare the full code after each operation, and the reasons for refusals.
- IT-REQALL tries every operation on five differently written sources, each with LF and CRLF. IT-REQRENDER checks that Mermaid itself draws a design that satisfies a requirement and a test that verifies it.
- ST-REQ-01 through 05 cover display, adding, connecting, changing and undo, fields, refusals and notices, and SVG and PNG export and Mermaid preview. ST-VSCODE-48 compares the whole saved file.

### 4.13 Gantt task states

- IT-GASTATE compares the full code after adding or removing `done`, `active` and `crit`, with other tags, repeated tags, no ID, `after` and two tasks on one line. It also checks that a rewrite changing another state is detected. IT-GAPROP includes these operations among its generated charts.
- ST-GANTT-11 and 12 cover the buttons, the color on the canvas, in the SVG and after a reload, and undo and redo. ST-VSCODE-50 saves the file and compares its full contents.

### 4.14 Arrows of subgraph frames

- IT-FRAMECONNECT, IT-FRAMELINE and IT-FRAMEREFUSE compare the full code after connecting, changing the text and deleting only the line, and the reasons for refusals. They include equal titles, nesting, titles without an ID and an ID written twice.
- IT-FRAMEALL connects every pair of frames and nodes in four differently written files, with LF and CRLF, and checks that the original lines stay.
- ST-GROUP-04 to 06 cover dragging on the canvas, lines reaching the borders, the SVG, undo and the reasons. ST-VSCODE-51 saves the file and compares its full contents.
- IT-FRAMEPLACE compares the full code after moving states into, between and out of frames, and IT-FRAMEPLACENO the reasons for refusals. ST-GROUP-07 to 09 cover the mark on the target frame, undo and redo, frames left empty and Escape. ST-VSCODE-58 saves the file and compares its full contents.
- IT-FRAMENEST compares the full code after moving frames with their contents into, between and out of frames, and IT-FRAMENESTNO the reasons for refusals. UT-LIFTFRAME covers what shifts while dragging. ST-GROUP-10 to 12 cover the mark on the target frame, undo and redo, selecting and editing the title, and Escape. ST-VSCODE-59 saves the file and compares its full contents.

### 4.15 Undo in VS Code

- ST-VSCODE-52 puts VS Code in the state where the keys reach the diagram while the code column is active, and checks that undo and redo work.

### 4.16 Colors of nodes and frames

- IT-COLOR and IT-COLORNOTE compare the colors for each way of writing, the priority, the values that are not used and the messages.
- IT-COLORSAME compares with the colors in the SVG drawn by the real Mermaid, for 300 random mixes of kinds, orders and overlaps of settings.
- IT-COLORPLAIN checks that 14 diagrams without color settings only use the standard colors. IT-COLORKINDS compares the colors of every diagram that has a syntax for them with the real Mermaid. ST-COLOR-05 checks the canvas.
- In ER and use case diagrams, Mermaid does not change the text color on a dark fill, but the editor makes it readable. The editor also shows the text color of a C4 boundary, which Mermaid ignores.
- IT-COLORSVG and ST-COLOR-01 to 04 cover the colors of every shape and frame, the mark for the selection, SVG and PNG, and that nothing is loaded from outside. ST-VSCODE-53 saves the file and compares its full contents.

### 4.17 Minimap

- UT-MINIMAP covers the visible area, the area to fit and the place that was clicked. The area to fit is also checked with random values.
- ST-MINIMAP-01 to 06 cover following the zoom and position, clicking and dragging, using the canvas after closing, SVG and PNG files that are identical to the byte whether it is open or closed, and other types of diagram. ST-VSCODE-54 covers VS Code.

### 4.18 Direction of the diagram

- IT-DIRECTION covers reading and changing the direction for each way of writing the header. IT-DIRECTIONSAFE covers that nothing else changes, and the cases that are refused.
- ST-DIRECTION-01 to 05 cover the arrangement, undo and redo, the message about positions set by hand, SVG and PNG, swimlane diagrams and other types of diagram. ST-VSCODE-55 covers the saved contents in VS Code and that the message stays.

### 4.19 Drawing a new branch in a mind map

- ST-MIND-08 covers the code after drawing from a branch on the right, on the left and from the root, and undo. ST-MIND-09 covers that releasing on a branch still moves it, and ST-MIND-10 covers the cases where nothing is added and other types of diagram. ST-VSCODE-56 covers the saved contents in VS Code.

### 4.20 Swapping branches of a mind map

- IT-MMSWAP covers swapping a parent and its child, siblings, distant branches, the root and branches with the same name, and the cases that are refused. It is also one of the random operations in IT-MMANY. ST-MIND-11 and 12 cover keeping the selection, undo and redo, an SVG identical to that of a diagram written that way, and when the button is not shown. ST-VSCODE-57 covers the saved contents in VS Code.

### 4.21 Panel for the selection

- UT-BAR covers where the panel goes, and with random boxes that it never leaves the area. IT-SELNAME covers the names in each type of diagram.
- ST-BAR-01 and 08 cover that the top keeps its contents and positions whatever is selected, in other types of diagram too. ST-BAR-02 to 05, 12 and 13 cover where the panel appears, when it closes, several selected elements and a narrow area. ST-BAR-06 and 07 cover the pictures and descriptions, and ST-BAR-09 to 11 that the top does not overlap the diagram or the panel. ST-VSCODE-43 and 44 cover using the panel in VS Code.

### 4.22 Collapsing branches of a mind map

- IT-MMFOLD, IT-MMFOLDNO and IT-MMFOLDOPEN cover which branches are hidden, their number, other types of diagram and opening the branches above. IT-MMFOLDANY checks with random mind maps that no line loses its end and that the numbers add up. ST-MIND-13 to 17 cover the code and undo history staying the same, moving, renaming, deleting, adding, swapping, finding and exporting. IT-MMFOLDPACK, ST-MIND-18 and ST-MIND-20 cover the other branches staying in place and closing the gaps with the button. ST-MIND-19 covers the size of the exported image. ST-VSCODE-60 covers that collapsing leaves the file unchanged in VS Code, and moving a collapsed branch.

### 4.23 Copying the image

- ST-COPY-01 to 04 cover that the image is identical to the exported PNG to the byte, the message, other types of diagram, and the cases where copying is not allowed or not supported or the image cannot be made. A computer has only one clipboard, shared with other tests and with the person running them, so the image is caught just before it is handed over.
- ST-VSCODE-62 covers VS Code. On CI it checks the size of the image in the real clipboard.

### 4.24 Presentation mode

- ST-PRESENT-01 covers that only the highlight is shown and that editing works after it ends. ST-PRESENT-02 to 04 and 08 to 11 cover every supported type of diagram: clicking, deleting, double-clicking, dragging and undoing do not change the code. ST-PRESENT-05 covers dragging from a lifeline in a sequence diagram.
- ST-PRESENT-06 and 07 cover zooming, moving, finding, Escape and changes to the code. ST-VSCODE-77 covers VS Code.

## 5. Pass criteria

- `just all` and `just e2e-vscode` pass in full. CI runs the same commands.
- Every implemented specification has a test (`just trace-check` checks this).
- Coverage is used to look for places that have not been tried. There is no target number.

## 6. Writing tests

- Write a failing test first, see it fail, then write the code.
- The name gives the condition and the expected result, for example "Enter during input conversion does not confirm". Names in the code are in Japanese, with their English in `spec/test-names.en.yaml`.
- Write the specifications a test checks as `// @verifies SPEC-…` right before `describe` (Vitest) or `test` (Playwright).
- Wait for the screen or the code to change, not for a fixed time.
