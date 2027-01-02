# Canvext for Mermaid

**English** | [日本語](https://github.com/aztechaz357/canvext-for-mermaid/blob/main/extension/README.ja.md)

Edit Mermaid flowcharts, state diagrams, sequence diagrams, class diagrams, ER diagrams, mind maps, Gantt charts, block diagrams, user journeys, timelines, C4 container diagrams, use case diagrams, requirement diagrams and swimlane diagrams in the code and in the diagram at the same time.

Formerly [Mermaid Canvas](https://marketplace.visualstudio.com/items?itemName=aztechaz357.mermaid-canvas). If you used it, install this extension and then uninstall Mermaid Canvas. If you keep both, each of them opens a diagram.

![Typing a line of code adds a box to the diagram. Renaming a box and drawing a line in the diagram update the code](https://raw.githubusercontent.com/aztechaz357/canvext-for-mermaid/main/docs/images/guide.gif)

For a ` ```mermaid ` block in Markdown, click **Open in Diagram Editor** above the block to open its diagram on the right. Changing the diagram rewrites only the inside of that block, keeping its indentation. A Markdown file can have several diagrams, so they are not opened automatically.

![Clicking Open in Diagram Editor above a mermaid block in Markdown opens its diagram on the right, and editing the diagram changes only that block](https://raw.githubusercontent.com/aztechaz357/canvext-for-mermaid/main/docs/images/markdown.gif)

Open a `.mmd` or `.mermaid` file and the diagram appears on the right. Change the code and the diagram follows. Change the diagram and only the matching part of the code is rewritten. Save and undo work as they do for any other file.

## Brainstorming

Scatter notes, sort them into frames, and you end up with a **structured text file**. Notes are flowchart nodes and groups are `subgraph`s, so you never have to write the code yourself.

![Five notes are written on a blank board, wrapped in two frames and sorted again. After saving, the groups are in the code as subgraphs](https://raw.githubusercontent.com/aztechaz357/canvext-for-mermaid/main/docs/images/brainstorm.gif)

1. Run **Canvext for Mermaid: New Brainstorming Board** from the Command Palette. A blank board opens without making a file
2. Double-click empty space and write whatever comes to mind. Enter finishes a note, and double-clicking somewhere else starts the next one
3. Hold **Shift** and drag from empty space to select several notes, click **Wrap in a frame** and name the group
4. Drag a note to another frame to sort it again. Drop it outside the frames to take it out of its group
5. Press Ctrl+S and choose where to save. Save it as `.mmd`, and the code and the diagram are shown side by side

It is plain text, so you can diff it in Git, search it, paste it into Markdown or hand it to an AI to take the ideas further.

## What you can do in the diagram

| To | Do this in the diagram |
|---|---|
| Add a node | Click **+ Rectangle**, **+ Rounded**, **+ Diamond**, **+ Circle** or **+ Cylinder** |
| Duplicate nodes | Select flowchart nodes and choose **Copy** then **Paste**, or **Duplicate**. Hold Shift to select several nodes and include arrows between them. In the diagram, you can also use Ctrl+C, Ctrl+V and Ctrl+D (⌘ on Mac). |
| Jot down nodes like sticky notes | In a flowchart, double-click empty space and type. Double-click somewhere else to write the next one. Inside a frame, the node goes into that frame. Escape cancels |
| Change the shape of a node | In a flowchart or swimlane diagram, select the node and choose a rectangle, rounded rectangle, diamond, circle or cylinder under **Shape** |
| Change the direction | In a flowchart or swimlane diagram, choose `TB`, `TD`, `BT`, `LR` or `RL` under **Direction** at the top. Nodes you moved stay where they are; click **Reset layout** to arrange them too |
| Add a state (state diagrams) | Click **+ State**. Select a state and click **Connect from start** or **Connect to end**. For a state in a frame, **Connect from frame start** and **Connect to frame end** also appear |
| Make a subgraph or nested state | Select nodes (**Shift**+click for more) and click **Wrap in a frame**. Click the title of a frame to add nodes inside it or click **Remove frame only** |
| Move a node or state in or out of a frame | In a flowchart or state diagram, drag the node or state onto a frame. The frame it will go into is marked. Drop it outside the frames to take it out. Escape cancels |
| Move a frame with everything inside | In a state diagram, drag the title of the frame onto another frame. Drop it outside the frames to take it out |
| Connect subgraphs | In a flowchart, click the title of a frame and drag the dot on its edge onto another frame or node. You can also drag from a node onto a frame |
| Select several nodes at once | Hold **Shift** and drag from empty space. Every node the area touches is added to the selection. Escape cancels |
| Change what is selected | Select a node, arrow, frame or other element, and its actions appear next to it. While you hold **Shift**, elements under the panel can be selected too. Press Escape to close it. Point at a button for a short description |
| Add a note | Select a state, class, participant or message and click **+ Note here** or **+ Note below**. In a class diagram, **+ Note** at the top adds one for the whole diagram |
| Edit a sequence diagram | Click **+ Participant** or **+ Actor**. Select a message and click **Move up** or **Move down**; drag a participant sideways to reorder |
| Add a message to a sequence diagram | Drag from any height of a participant's lifeline to another participant. The message goes in at that height. Dragging from the dot on the participant itself adds it at the end. Escape cancels |
| Add a message to self with an activation | Drag down along a participant's own lifeline. The activation ends where you release, and is nested if you start inside a bar. For only the message, select the participant and click **Message to self** |
| Remove an activation | Select the message that starts it and click **Remove activation**. Its start and end are removed together and the message stays |
| Change the arrow of a message | Select the message and choose a solid or dotted line and its head (arrow, none, cross or async) under **Arrow** |
| Add conditions and loops to a sequence diagram | Select messages (**Shift**+click for more) and click **Wrap in alt**, **opt** or **loop**. Double-click the condition to change it |
| Group participants in a sequence diagram | Select participants next to each other (**Shift**+click) and click **Wrap in box**. Double-click the label to change it. Drag a participant into or out of a box. Click **Add a title** at the top for a title |
| Edit a class diagram | Click **+ Class**. Select a line and click **Inheritance**, **Aggregation** and so on to change its kind. Select a class and click **+ Attribute** or **+ Method** to add one. Select a row to change its visibility, abstract, static and order. Annotations, type parameters and multiplicities also have buttons. Double-click the «…» row to change the annotation |
| Group classes in a namespace | Select classes (**Shift**+click for more) and click **Wrap in a frame**, or choose a frame under **Namespace** to move them in or out. Double-click the name of the frame to change it |
| Edit an ER diagram | Click **+ Entity**. Select a line and click **Start 0..1**, **End 1..\*** and so on to change the cardinality at each end, or **Dotted** to switch between a solid and a dotted line |
| Edit ER attributes | Select an entity name and click **+ Attribute**. Double-click a row and enter e.g. `int id PK "Number"`. Select a row to move it up or down or press Delete to remove it |
| Edit a mind map | Select a branch and click **+ Child** or **+ Sibling** (**+ Root** in an empty mind map). You can also drag from the dot on its edge to an empty place. Drop a branch on another branch to move it there with the branches below it. Select two with **Shift**+click and click **Swap** to swap just those two |
| Collapse branches of a mind map | Click **−** at the top left of a branch to hide the branches below it. **+3** shows how many are hidden; click it to show them. The other branches stay where they are. Click **Re-center** to close the gaps and center the diagram. The code does not change, and all branches are open when you reopen the file |
| Edit a Gantt chart | Click **+ Task**. Drag a bar to change its start and its right edge to change its length. Select a task to mark it **Done**, **Active** or **Critical**, or click **Move up** or **Move down** to reorder |
| Edit a block diagram | Select a box and click **Earlier** or **Later**. Use − and + by **Width** or **Columns**. Select a box in a nested grid to change its column count |
| Edit a user journey | Click **Add task**. Select a task to move it left or right, choose a score from 0 to 5 or click **Actors** to edit comma-separated names |
| Edit a timeline | Click **+ Period**, then select a period and click **+ Event**. Double-click a label to edit it. Use the direction buttons to reorder. Moving or deleting a period includes all its events. |
| Edit a C4 container diagram | Select a boundary title to add an element inside. Drag from any side of it to connect. Select **Technology** or **Description** to edit a field. Double-click a name or relation label to change it. Click **Wrap in a frame** to add a boundary, and select its title to change its kind or remove only the frame |
| Edit a use case diagram | Click **+ Actor**, **+ Use case** or **+ Boundary**. Select a line to choose its kind under **Line**. Select an element to choose where it belongs under **Boundary** |
| Edit a requirement diagram | Click **+ Requirement** or **+ Element**, and drag to connect them. Select a box to change its kind, ID, text, risk and verification method. Select a line to choose its **Relation** or reverse it |
| Edit a swimlane diagram | Click **+ Lane**. Drag a node to another lane, or choose it under **Lane**. Select the title of a lane to move it with **Move lane earlier** and **Move lane later** |
| Connect nodes | Drag from the dot on any side of a node and drop on another node |
| Move an arrow to another node | In a flowchart or swimlane diagram, select the arrow and drag the dot at either end onto another node. Its text and line stay. Escape cancels |
| Change the kind of an arrow | In a flowchart or swimlane diagram, select the arrow and choose a solid, dotted or thick arrow, or no arrowhead, under **Line** |
| Change the text | Double-click a node or an arrow |
| Move a node | Drag it. The position is saved in the code. In state, class and ER diagrams nodes cannot be moved |
| Align the lines of decisions | Click **Align decisions** above the diagram, or change `canvextMermaid.alignDecisions` in the settings. Lines come into diamonds and `<<choice>>` at the top and leave at the bottom and the right. The code does not change |
| Align lines to the flow | Click **Align to flow** above the diagram, or change `canvextMermaid.alignToFlow` in the settings. Lines come into each step only at the top and leave only at the bottom (left and right in a sideways diagram). The code does not change |
| Make crossing lines jump | Click **Line jumps** above the diagram, or change `canvextMermaid.lineJumps` in the settings. Where lines cross, one of them becomes an arc. The code does not change |
| Go back to automatic layout | Click **Reset layout** |
| Delete | Select and press Delete |
| Color nodes and frames | Boxes have the same standard color in every diagram. To change it, write `style A fill:#fdd,stroke:red` or a `classDef` in the code (`UpdateElementStyle` in C4). Diagrams for which Mermaid has no such syntax, such as sequence diagrams, cannot be colored. The colors appear in the diagram and in SVG and PNG files |
| See the code of an element | Select a node, an arrow or a frame. Its code is highlighted in the same color and scrolled into view |
| See the element of the code | Put the cursor on its code. The element is marked in the diagram and moved into view |
| Look over a large diagram | Click the minimap button at the lower left. The whole diagram and the part on screen appear at the lower right. Click or drag there to move |
| Find a node or an arrow | Click **Find** or press Ctrl+F in the diagram and type part of its text. **Next** (Enter) and **Previous** (Shift+Enter) go through the matches, and Escape closes the search |
| Explain a diagram to others | Click **Present** above the diagram. Only what you click is highlighted, and nothing can be edited from the diagram. You can still zoom, move and find text. Press Escape or click **End** to go back |
| Open a URL in the diagram | Write `https://…` in a node, a mind map branch or a note, and click the **↗** at its upper right to open it in your web browser |
| Export an image | Click **↓ SVG** or **↓ PNG**. The layout stays as you see it |
| Paste the diagram somewhere | Click **Copy image**. The same image as **↓ PNG** goes to the clipboard, ready to paste into a document or a chat |
| See how Mermaid itself draws it | **Preview in Mermaid** and SVG and PNG files exported from the preview now use grayscale by default. Colors and themes set in the code are preserved. Node positions you set are not used there |

To stop the diagram from opening by itself, turn off `canvextMermaid.openAutomatically` in the settings. You can then open it with the **Open Diagram Editor to the Side** button at the top right of the editor.

Errors are underlined in the code and listed in **Problems**, even when the diagram is closed.

Buttons and messages follow the display language of VS Code: Japanese when it is Japanese, English otherwise.

Flowcharts, state diagrams, sequence diagrams, class diagrams, ER diagrams, mind maps, Gantt charts, block diagrams, user journeys, timelines, C4 container diagrams, use case diagrams, requirement diagrams and swimlane diagrams are supported, and data flow diagrams can be drawn as flowcharts. See the [full list](https://github.com/aztechaz357/canvext-for-mermaid/blob/main/README.md#supported-diagrams).

## Privacy and licenses

The extension works without a network connection and sends nothing outside. It is released under the [MIT License](https://github.com/aztechaz357/canvext-for-mermaid/blob/main/LICENSE). The licenses of the libraries it includes are in `dist/licenses.md` of the extension.

Report problems and requests in [Issues](https://github.com/aztechaz357/canvext-for-mermaid/issues). Changes are in the [changelog](https://github.com/aztechaz357/canvext-for-mermaid/blob/main/extension/CHANGELOG.md).
