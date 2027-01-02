# Changelog

**English** | [日本語](https://github.com/aztechaz357/canvext-for-mermaid/blob/main/extension/CHANGELOG.ja.md)

## 0.65.4

- Fixed a problem where, after opening a new brainstorming board, keys such as F1 could do nothing until you clicked somewhere. It happened most often right after starting VS Code

## 0.65.3

- Fixed a problem where bringing something in the diagram into view, such as a button, could shift the diagram area for a moment and make a click miss

## 0.65.2

- Fixed a problem where, with decisions aligned, lines from a step to itself and lines moved together with the steps after a decision could cross a neighboring node

## 0.65.1

- Fixed a problem where clicking a node while the diagram was being laid out again could write a position for a node you had not moved, or change the order of participants in a sequence diagram. If the pointer does not move, the click selects the node. A click that moves slightly also selects it

## 0.65.0

- The name changed from Mermaid Canvas to **Canvext for Mermaid**, and it is now a separate extension (`aztechaz357.canvext-for-mermaid`). If you used Mermaid Canvas, uninstall it after installing this one. Your Mermaid files, including the positions you set by dragging, work as before
- Settings and commands start with `canvextMermaid.` instead of `mermaidCanvas.`. If you changed a setting or assigned a keyboard shortcut, please set it again
- The [browser version](https://aztechaz357.github.io/canvext-for-mermaid/app/index.html) and the [GitHub repository](https://github.com/aztechaz357/canvext-for-mermaid) have moved

## 0.64.0

- You can now copy, paste and duplicate flowchart nodes.

## 0.63.1

- **Preview in Mermaid** and SVG and PNG files exported from the preview now use grayscale by default. Colors and themes set in the code are preserved

## 0.63.0

- Diagrams without color settings are no longer colorful. Boxes and frames have the same standard color in every diagram. This changes class, ER, sequence and requirement diagrams, user journeys and timelines, which used a different color by order or kind, and frames such as subgraphs and lanes. SVG and PNG files are the same
- Colors set in the code now also appear in class, ER, state, requirement, block, use case and C4 container diagrams. Write them with `style` or `classDef` as in flowcharts, or with `UpdateElementStyle` in C4

## 0.62.0

- When a node, a mind map branch or a note contains a URL such as `https://…`, a **↗** now appears at its upper right. Click it to open the page in your web browser

## 0.61.0

- Added **Line jumps**: where lines cross, one of them jumps over the other in an arc. Click the button above the diagram, or change `mermaidCanvas.lineJumps` in the settings. It is not used in sequence diagrams, mindmaps and diagrams without connecting lines. SVG and PNG files show the arcs too. It is off at first and does not change the code
- With **Align to flow**, lines into the same box overlap less often. With **Align decisions**, a line from a corner goes straight down without an extra bend if its target is close
- Fixed: after changing the code in presentation mode on a short screen, the buttons above covered part of the diagram when you went back to editing

## 0.60.0

- Added a presentation mode for explaining a diagram to others. Click **Present** above the diagram, and what you click is only highlighted in orange: no panel appears, and nothing can be edited from the diagram. Zooming, moving the view and finding text still work, and changes to the code still appear. Press Escape or click **End** to go back to editing

## 0.59.0

- When you select one node, the panel next to it now tells you that you can hold **Shift** and drag to select several at once. It goes away for good once you have done so. The description of **Wrap in a frame** also says it

## 0.58.0

- In flowcharts and state diagrams, lines can now come into each step only at the top and leave only at the bottom. Lines that lead back also leave at the bottom, go around and come in at the top. In a sideways diagram they come in at the left and leave at the right. Click **Align to flow** above the diagram, or change `mermaidCanvas.alignToFlow` in the settings. It can be used together with **Align decisions**. It is off at first and does not change the code

## 0.57.0

- **Align decisions** above the diagram now turns the corner-to-corner lines of decisions on and off. It changes the setting `mermaidCanvas.alignDecisions`, so other diagrams are drawn the same way
- Diagrams with the lines of decisions aligned are faster. With about 300 nodes, both the layout and dragging are roughly 5 to 10 times as fast as before

## 0.56.0

- The lines of diamonds in flowcharts and of `<<choice>>` in state diagrams can now be drawn from corner to corner. As in the figures of the UML specification, they come in at the top and leave at the bottom and the right, and lines coming back enter at the left. The node straight ahead goes right below where there is room. To use it, turn on `mermaidCanvas.alignDecisions` in the settings. It is off at first and does not change the code, and GitHub and other places show the diagram as before

## 0.55.1

- Adding a branch to a mind map now always lets you type the text of the branch just added, even if another branch has the same name. Until now another **New branch** further down could be edited instead
- In mind maps with branches of the same name, adding, moving, deleting or renaming a branch no longer passes the selection or the collapsed state to another branch. A renamed branch stays selected
- Drawing a line from a collapsed branch to move another branch under it now also opens the collapsed branch
- In class diagrams, adding an attribute or method no longer edits an identical one written as `A : +attribute` instead of the one just added

## 0.55.0

- In sequence diagrams, dragging down along a participant's own lifeline now adds an activation with the message to self also where there is no activation bar. Until now only the message was added. Releasing below the last message works too. For only the message, select the participant and click **Message to self**
- **Remove activation start** is now **Remove activation** and removes the start and the end in one step, whether the end is a `deactivate` line or the `-` of another message

## 0.54.0

- Collapsing or expanding a branch of a mind map no longer moves the other branches or the view. To close the gaps and center the diagram, click the new **Re-center** button at the top, shown while there is a gap to close

## 0.53.1

- The editor title buttons that open the diagram or the code to the side now have colored icons that match the extension's icon, so they are easier to tell from other buttons. They suit both light and dark themes

## 0.53.0

- In sequence diagrams, drag down along a participant's own lifeline to add a message to self. From inside an activation bar, a nested activation is added with it and ends where you release, around the messages between. What will be added is shown while you drag, one undo removes it all, and Escape cancels

## 0.52.0

- New command **New Brainstorming Board**: start writing notes without making a file first. Run it from the Command Palette, double-click empty space and type. Choose where to save it when you press Ctrl+S, and the code and the diagram are then shown side by side

## 0.51.0

- Move a flowchart node to another frame by dragging it. The frame it will go into is marked, and dropping it outside takes it out. Its text and arrows stay, and Escape cancels. If the node is written in two separate frames, nothing changes and the reason is shown
- Dragging a node past the edge of its frame now takes it out, instead of making the frame larger

## 0.50.0

- Select several nodes at once: hold **Shift** and drag from empty space. Every node the area touches is added to the selection, ready to be wrapped in a frame or deleted. Escape cancels. Dragging without Shift still moves the view

## 0.49.0

- In flowcharts, double-click empty space to write a node right there, like a sticky note. Double-click somewhere else to go on with the next one. Inside a frame, the node goes into that frame. The view stays where it is, one undo removes the node and its position, and Escape leaves nothing behind

## 0.48.0

- In state diagrams, a state in a frame can be connected to the start and end of that frame. Select the state and click **Connect from frame start** or **Connect to frame end**. You can also drag a line from the start inside a frame to a state in the same frame

## 0.47.0

- Lines can be dragged from all four sides of a node or frame to connect it. Before, only the side set by the direction of the diagram worked. The code written is the same whichever side you use. Participants in sequence diagrams work as before

## 0.46.0

- In sequence diagrams, drag a participant into a box, out of it or to another box. You can also move it past a box. The box it will go into is marked while you drag. Escape cancels. **Move left** and **Move right** also cross the edge of a box

## 0.45.1

- In sequence diagrams, participants that are declared more than once, or used by a message between the declarations, could sometimes not be reordered. They can now

## 0.45.0

- The diagram can be copied as an image without saving a file. Click **Copy image** above the diagram to put the same image as **↓ PNG** on the clipboard, ready to paste into a document or a chat

## 0.44.1

- The message for a kind of diagram that cannot be shown now lists every kind that can. It used to name only four of them

## 0.44.0

- In sequence diagrams, drag from anywhere on a participant's lifeline to draw a message. It goes in at the height where you started, also inside frames such as `alt`. Escape cancels

## 0.43.0

- In mind maps, branches can be collapsed. Click **−** at the top left of a branch to hide the branches below it, and **+3** (the number of hidden branches) to show them again. Only the display changes, not the code. Finding text opens the branches it needs to, and SVG and PNG images are exported as shown. All branches are open when you reopen the file

## 0.42.0

- In state diagrams, drag a frame (nested state) by its title to move it with everything inside into another frame, or out of its frame. The states, arrows, notes and colors inside stay. Escape cancels

## 0.41.0

- In state diagrams, drag a state onto an existing frame (nested state) to put it inside. The frame it will go into is marked while you drag. You can also move it to another frame or out of all frames. Its text, arrows and notes stay. Escape cancels

## 0.40.1

- Fixed the button that fits the diagram to the view making small diagrams too large and putting them under the buttons at the top
- Fixed the panel for the selection sometimes slightly covering the buttons at the top

## 0.40.0

- It is easier to see what you can do. Select a node, arrow, frame or other element, and its name and actions appear next to it. Press Escape to close them
- The buttons at the top are separated into **Add** and **Diagram**, and no longer move when the selection changes. **Direction** can be changed at any time
- Shapes and lines in flowcharts are chosen from pictures. Point at a button, or move to it with the keyboard, for a short description
- Fixed the buttons at the top sometimes covering the diagram when fitting it to the view

## 0.39.0

- In mind maps, two branches can be swapped. Select them with **Shift**+click and click **Swap**. It works for a parent and its child as well as for branches far apart. The branches below stay where they were

## 0.38.0

- In mind maps, drag a line from the dot on the edge of a branch to an empty place to add a new branch and name it at once. **+ Child** appears at the end of the line where a branch will be added. Releasing on another branch still moves that branch. Escape cancels

## 0.37.0

- The direction of a flowchart or swimlane diagram can be changed under **Direction** above the diagram, shown when nothing is selected. Only the direction in the header changes. Directions inside subgraphs are kept
- Nodes you placed by hand stay where they are, and a message says so. Click **Reset layout** to arrange all nodes in the new direction

## 0.36.0

- Added a minimap that shows the whole diagram and the part on screen. Open and close it with the button next to the zoom buttons at the lower left. Click or drag in it to move there. It works for every type of diagram and is not included in SVG or PNG files

## 0.35.0

- In flowcharts and swimlane diagrams, the fill, border and text colors set with `style`, `classDef`, `class` and `:::` now appear in the diagram and in SVG and PNG files. Where they overlap, the priority is the same as in Mermaid
- Hex colors such as `#abc` and color names such as `red` can be used. A message lists other values, styles such as `stroke-width`, and `linkStyle`, which are not shown

## 0.34.1

- Fixed Ctrl+Z and Ctrl+Y sometimes doing nothing in the diagram after moving quickly between the code and the diagram

## 0.34.0

- In flowcharts, subgraphs can be connected from the diagram. Select the title of a frame and drag the dot on its edge onto another frame or node. You can also drag from a node onto a frame
- A frame without an ID gets one, and its title stays the same. A frame whose ID is written in two places, and a frame and something inside it, are refused with the reason
- Deleting an arrow attached to a frame no longer leaves a line with only the ID of the frame

## 0.33.0

- In Gantt charts, select a task to see whether it is **Done**, **Active** or **Critical**, and click to add or remove each state. The ID, dates, length and dependencies stay as written
- A task that is both `done` and `active` is now shown in the color of `active`, as in Mermaid

## 0.32.0

- In C4 container diagrams, select elements and click **Wrap in a frame** to put them in a new boundary. Elements inside a boundary get a nested one
- Double-click the name of a boundary to rename it, or select it to choose its **Boundary kind** or remove only the frame. Elements, relations and comments stay
- Removing a boundary that a relation or a style refers to is refused with the line to look at

## 0.31.0

- Requirement diagrams (`requirementDiagram`) are supported: requirements of six kinds, elements and the seven kinds of relations
- Add, rename, connect and delete on the canvas, and change the kind, ID, text, risk, verification method, type and document reference. Renaming also changes the name in relations and styles
- A name that is already used, and a deletion that would leave a reference, are refused with the line to look at

## 0.30.0

- In class diagrams, select classes and click **Wrap in a frame** to put them in a new `namespace`, or choose one under **Namespace** to move them in or out
- Select the name of a namespace to add a class inside, double-click it to change its label, or remove only the frame. Classes, lines and notes stay
- Removing a frame is refused with a reason when names would clash

## 0.29.0

- Sequence diagrams now show `box` with its label and color, and the `title`, also in SVG and PNG images
- Select participants next to each other and click **Wrap in box**. Double-click the label to change it, or remove only the box. Participants, messages, activations and notes stay
- Click **Add a title** to add a title. Double-click it to change it

## 0.28.0

- Sequence diagrams now draw `-x`, `--x`, `-)` and `--)` as they are written, also in SVG and PNG images
- Select a message and choose its kind under **Arrow**. Its text, order, activation `+` and `-`, numbers and frames stay

## 0.27.0

- Select a node in a flowchart or swimlane diagram and choose its shape under **Shape**: rectangle, rounded, diamond, circle or cylinder. Its ID, label, arrows, position and styles stay

## 0.26.0

- Flowcharts and swimlane diagrams now draw dotted arrows, thick arrows and lines without an arrowhead as they are written, also in SVG and PNG images
- Select an arrow and choose its kind under **Line**: solid, dotted or thick arrow, or no arrowhead. Its text, length, order and `linkStyle` stay

## 0.25.0

- In flowcharts and swimlane diagrams, select an arrow and drag the dot at either end to move it to another node. Its text, line, order and `linkStyle` stay
- Fixed: deleting an arrow was refused when an arrow with an ID came before it in the same line

## 0.24.0

- Added swimlane diagrams (`swimlane`, `swimlane-beta`). Add, rename and reorder lanes, and move nodes to another lane by dragging or with a select box. Export SVG and PNG images or preview the source in Mermaid with its lanes

## 0.23.1

- Editing in the diagram no longer sometimes brings back the mark for the cursor in the code
- Going from the diagram to the code no longer sometimes leaves the mark in the diagram where it was

## 0.23.0

- Added use case diagrams (`usecase`). Add, rename, connect and delete actors and use cases, change the kind of a line, add system boundaries and move elements in and out of them. Export SVG and PNG images or preview the source in Mermaid

## 0.22.0

- Put the cursor on the code of a node, an arrow, a frame or a class member and it is marked in the diagram in the same color, and moved into view. Works in Markdown too
- Moving the cursor or typing in the code now deselects in the diagram

## 0.21.0

- Select a node, an arrow or a frame in the diagram and its code is highlighted in the same color and scrolled into view. The cursor and the file do not change. Works in Markdown too
- Everything selected in the diagram is now orange. The current search match is now magenta, so that the two are not confused

## 0.20.0

- Find nodes and arrows by their text. Click **Find** or press Ctrl+F in the diagram, then use **Next** and **Previous** to go through the matches. Works in every supported diagram

## 0.19.1

- Text in Gantt charts no longer becomes tiny in a narrow pane. The chart is laid out to the width of the pane, and axis labels no longer overlap

## 0.19.0

- Added timeline diagrams (`timeline`, `timeline LR`, `timeline TD`). Add, rename, reorder and delete periods and events on the canvas. Export SVG and PNG images or preview the source in Mermaid.

## 0.18.1

- Fixed sequence diagram colors on the canvas and in SVG and PNG exports. Participant boxes, actors and databases now follow Mermaid 13's default palette. Activation bars match their participant.

## 0.18.0

- Edit ER attributes on the canvas. Add a row, double-click it to change its type, name, keys or comment, move it up or down, or delete selected rows.

## 0.17.0

- Added C4 container diagrams (`C4Container`). Add, connect and delete elements inside and outside boundaries. Edit names, technologies, descriptions and relation labels, export SVG and PNG images and preview the source in Mermaid.

## 0.16.0

- Added user journeys (`journey`). Add, rename, reorder and delete tasks, change scores and participants, export SVG or PNG images and preview the source in Mermaid.

## 0.15.0

- Added `block` and `block-beta` diagrams. Add, connect, reorder and delete boxes, edit labels, widths and column counts, export SVG and PNG images and preview the diagram in Mermaid.

## 0.14.0

- Gantt charts (`gantt`) can be edited from the diagram: drag a bar to change its start, drag its right edge to change its length, and add, rename, reorder and delete tasks. Tasks written with `after` follow the task before them. Dates keep the format in the code

## 0.13.0

- Mind maps (`mindmap`) can be edited from the diagram: add a child or a sibling, change the text, move a branch by dropping it on another, and delete a branch with the branches below it. The layout follows Mermaid, with the root in the middle

## 0.12.3

- Annotations written inside `class A { … }` with spaces, such as `<<struct / 01_app>>`, can be edited from the diagram. Closing the field without a change no longer shows an error

## 0.12.2

- When editing the text of an arrow inside a subgraph, the line no longer covers the text box

## 0.12.1

- Double-click the «…» row of a class to change its annotation. Double-clicking the name still changes the name

## 0.12.0

- ER diagrams (`erDiagram`) can be edited. Entities are shown with a table of their attributes, and relationships with crow's foot marks at both ends
- Add entities, connect them and change their names and the text of relationships from the diagram. Select a relationship to change the cardinality at each end and whether it is dotted

## 0.11.0

- ` ```mermaid ` blocks in Markdown can be edited in the Diagram Editor. Click **Open in Diagram Editor** above a block. Changing the diagram rewrites only the inside of that block, keeping its indentation

## 0.10.0

- Annotations (`<<interface>>`) and type parameters (`A~T~`) of classes, and multiplicities at both ends of lines, can be added, changed and removed from the diagram

## 0.9.0

- Attributes and methods of class diagrams can be added, rewritten and deleted from the diagram, where they are written: inside `class A { … }` or in `A : +x`
- Select an attribute or method to change its visibility (`+`, `-`, `#`, `~`), abstract, static and order with buttons

## 0.8.0

- Notes of state, sequence and class diagrams are shown in the same places and colors as in Mermaid, and in exported images
- Select a state, class, participant or message to add a note. Change its text with a double-click, or delete only the note

## 0.7.0

- Subgraphs and nested states can be made from the diagram: select nodes or states and click **Wrap in a frame**
- Select a frame by its title to add nodes inside it, change its title with a double-click, or remove only the frame

## 0.6.0

- Sequence diagrams show frames such as `alt`, `opt`, `loop` and `par`, with their conditions and dividers, and the background color of `rect`
- Selected messages can be wrapped in `alt`, `opt` or `loop`. Dividers such as `else` can be added, conditions changed, and only the frame removed, from the diagram

## 0.5.0

- Sequence diagrams show activation bars (`activate`, `+`, `-`)
- The start and end of an activation can be added to and removed from the selected message in the diagram

## 0.4.0

- Class diagrams (`classDiagram`) are supported, with attributes and methods, kinds of lines, multiplicities and namespace frames
- Classes can be added and connected, and the kind and direction of lines changed, from the diagram
- Sequence diagrams show the numbers of `autonumber`

## 0.3.0

- The diagram looks much closer to Mermaid itself: the order of nodes, the routes of arrows and the colors are almost the same as where the code is pasted
- Frames of subgraphs and nested states are shown, with the arrows connected to them
- Frames follow their contents when a node is moved
- Switching code tabs brings the diagram on the right along, and reopens it if it was closed
- The tab of the diagram is now named "Diagram Editor: file name"

## 0.2.0

- Errors are underlined in the code and listed in Problems, even when the diagram is not open
- Code for a kind of diagram that cannot be shown is reported as information

## 0.1.0

The first release.

- Open a `.mmd` or `.mermaid` file and its diagram opens on the right. Changes go both ways
- Edit flowcharts, state diagrams and sequence diagrams from the diagram: add, connect, move, rename and delete
- Export the diagram as SVG or PNG with the layout on the screen
- Preview how Mermaid itself draws the diagram
- English and Japanese, following the display language of VS Code
