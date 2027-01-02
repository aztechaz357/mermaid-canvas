# Canvext for Mermaid

**English** | [日本語](README.ja.md)

An editor for Mermaid diagrams that lets you work in the code and in the diagram at the same time. It runs as a VS Code extension and [in the browser](https://aztechaz357.github.io/canvext-for-mermaid/app/index.html).

**This is a work in progress.** Buttons and messages appear in Japanese when your browser or VS Code is set to Japanese, and in English otherwise. See the [issues](https://github.com/aztechaz357/canvext-for-mermaid/issues) for what is next.

- Change the code and the diagram follows. Change the diagram and only the matching part of the code is rewritten, so comments and `style` lines stay
- Add, connect, move, rename and delete nodes, and move either end of an arrow to another node, in the diagram
- Export what you see to SVG or PNG, copy it as an image to paste elsewhere, or check how Mermaid itself draws it
- **Preview in Mermaid** and SVG and PNG files exported from the preview now use grayscale by default. Colors and themes set in the code are preserved
- Your diagrams are never sent anywhere

![Typing a line of code adds a box to the diagram. Renaming a box and drawing a line in the diagram update the code](docs/images/guide.gif)

## Brainstorming

Scatter notes, sort them into frames, and you end up with a **structured text file**. Notes are flowchart nodes and groups are `subgraph`s, so you never have to write the code yourself.

![Five notes are written on a blank board, wrapped in two frames and sorted again. After saving, the groups are in the code as subgraphs](docs/images/brainstorm.gif)

1. Run **Canvext for Mermaid: New Brainstorming Board** from the Command Palette. A blank board opens without making a file
2. Double-click empty space and write whatever comes to mind. Enter finishes a note, and double-clicking somewhere else starts the next one
3. Hold **Shift** and drag from empty space to select several notes, click **Wrap in a frame** and name the group
4. Drag a note to another frame to sort it again. Drop it outside the frames to take it out of its group
5. Press Ctrl+S and choose where to save. Save it as `.mmd`, and the code and the diagram are shown side by side

This is what the file contains.

```mermaid
flowchart TD
  N1[Search is slow]
  N2[Dark theme]
  N3[Text is too small]
  N4[Share as image]
  N5[Too many alerts]
  subgraph N6[Problems]
    N1
    N3
    N5
  end
  subgraph N7[Wishes]
    N2
    N4
  end
```

It is plain text, so you can diff it in Git, search it, paste it into Markdown or hand it to an AI to take the ideas further. The position of each note is kept in a line such as `N1@{ x: 712, y: 740 }`. **Reset layout** removes those lines but keeps the groups, as in the example above.

## Supported diagrams

| Diagram | Status |
|---|---|
| Flowchart (`flowchart`, `graph`) | ✅ Supported |
| Data flow diagram (DFD) | ✅ Written as a flowchart ([example](#data-flow-diagrams)) |
| State diagram (`stateDiagram-v2`) | ✅ Supported ([details](#state-diagram-syntax)) |
| Sequence diagram (`sequenceDiagram`) | ✅ Supported ([details](#sequence-diagram-syntax)) |
| Class diagram (`classDiagram`) | ✅ Supported ([details](#class-diagram-syntax)) |
| ER diagram (`erDiagram`) | ✅ Supported ([details](#er-diagram-syntax)) |
| Mind map (`mindmap`) | ✅ Supported ([details](#mind-map-syntax)) |
| Gantt chart (`gantt`) | ✅ Supported ([details](#gantt-chart-syntax)) |
| Block diagram (`block`, `block-beta`) | ✅ Supported ([details](#block-diagram-syntax)) |
| User journey (`journey`) | ✅ Supported ([details](#user-journey-syntax)) |
| C4 container diagram (`C4Container`) | ✅ Supported ([details](#c4-container-syntax)) |
| Timeline (`timeline`) | ✅ Supported ([details](#timeline-syntax)) |
| Use case diagram (`usecase`) | ✅ Supported ([details](#use-case-syntax)) |
| Requirement diagram (`requirementDiagram`) | ✅ Supported ([details](#requirement-diagram-syntax)) |
| Swimlane diagram (`swimlane`, `swimlane-beta`) | ✅ Supported ([details](#swimlane-syntax)) |
| Pie, Git graph, other C4 diagrams, Sankey and all other diagrams | ❌ Not supported |

Opening an unsupported diagram shows an error and leaves the file unchanged.

### Flowchart syntax

Select flowchart nodes and choose **Copy** then **Paste**, or **Duplicate**. Hold Shift to select several nodes and include arrows between them. In the diagram, you can also use Ctrl+C, Ctrl+V and Ctrl+D (⌘ on Mac).

| Syntax | Shown in the diagram | Edited from the diagram |
|---|---|---|
| Rectangle `[ ]`, rounded `( )`, diamond `{ }`, circle `(( ))`, cylinder `[( )]` | ✅ **Align decisions** attaches lines to the corners of diamonds, as in UML | ✅ Double-click empty space to add a rectangle there. Select one and choose its shape under **Shape** |
| Other shapes, such as `([ ])` and `{{ }}` | ⚠️ As a dashed rectangle | ✅ Can be changed to one of the five above under **Shape**, but not added |
| Arrows `-->`, `-.->`, `==>`, `---` and their text | ✅ | ✅ Select one and choose its kind under **Line**, or drag the dot at either end to move that end to another node. New arrows are `-->` |
| `-.-`, `===` | ✅ | ✅ Can be changed to one of the four above under **Line** |
| Other lines, such as `--o`, `--x` and `<-->` | ⚠️ As a dashed arrow | ✅ Can be changed to one of the four above under **Line** |
| Direction (`TB`, `TD`, `BT`, `LR`, `RL`) | ✅ **Align to flow** makes lines come into each step only at the top and leave only at the bottom. **Line jumps** draws an arc where lines cross | ✅ Change it under **Direction** at the top. A `direction` inside a subgraph is kept |
| Subgraphs | ✅ | ✅ Wrapping nodes, adding nodes inside, changing the title and removing only the frame. Drag a node to put it in an existing frame or take it out. Select the title of a frame and drag the dot on its edge to connect it to another frame or node |
| Colors of nodes and frames (`fill`, `stroke` and `color` in `style`, `classDef`, `class`, `:::`) | ✅ Hex colors such as `#abc` and color names such as `red`, with the same priority as Mermaid. If only the fill is set, the text gets a readable color | ❌ Kept in the code |
| Other styles such as `stroke-width`, and `linkStyle` | ❌ A message says they are not shown | ❌ Kept in the code |
| Markdown and HTML labels | ⚠️ As plain text | ❌ Change them in the code |
| Comments (`%%`) | — | Kept in the code |

### State diagram syntax

| Syntax | Shown in the diagram | Edited from the diagram |
|---|---|---|
| States `A`, `A : text`, `state "text" as A` | ✅ | ✅ |
| Start and end `[*]` | ✅ | ✅ Select a state and use the buttons, also for the start and end inside a frame |
| Transition `-->` and its text | ✅ | ✅ |
| `<<choice>>`, `<<fork>>`, `<<join>>` | ✅ The lines of `<<choice>>` can be aligned to its corners too | ✅ Except adding one |
| Nested states | ✅ | ✅ Wrapping states, adding states inside, changing the title and removing only the frame. Drag a state or a frame to put it in an existing frame or take it out. Frames split with `--` only in the code |
| Notes `note left of`, `note right of` | ✅ | ✅ Adding to the selected state, changing the text and deleting. Moving to the other side only in the code |
| Node positions | — | ❌ Mermaid has no syntax for them in state diagrams |
| Colors (`style`, `classDef`, `class`, `:::`) | ✅ Same as in flowcharts | ❌ Kept in the code |

### Sequence diagram syntax

| Syntax | Shown in the diagram | Edited from the diagram |
|---|---|---|
| `participant`, `actor`, and `as` names | ✅ | ✅ Including the left-to-right order |
| Messages `->>`, `-->>`, `->`, `-->`, `-x`, `--x`, `-)`, `--)` | ✅ | ✅ Select one and choose its kind under **Arrow**. The top-to-bottom order can be changed too. Drag from a participant or its lifeline to add one; from a lifeline, it goes in at that height. Drag along the same lifeline for a message to self with an activation. New messages are `->>` |
| Other arrows, such as `<<->>` and `-\|\`, and circles `()` on lifelines | ⚠️ As a similar arrow | ✅ Can be changed to one of the eight above under **Arrow**. Circles stay |
| `loop`, `alt`, `opt`, `par`, `critical`, `break` | ✅ With conditions and dividers (`else`, `and`, `option`) | ✅ Wrapping messages in `alt`, `opt` or `loop`, adding dividers, changing conditions and removing only the frame. Other kinds of frames are added in the code |
| `rect` | ✅ | ⚠️ The messages inside. The color and the `rect` itself only in the code |
| Activation (`activate`, `+`, `-`) | ✅ Activations with no end are not shown, as in Mermaid | ✅ Starts and ends can be added to and removed from messages. Removing a start also removes its end. Drag along the same lifeline to add a message to self with an activation, nested if one is open there. Edits that would break a pair are refused |
| Participant colors | ✅ All in the same standard color. Mermaid has no syntax for the color of a participant | |
| Numbers (`autonumber`, `autonumber 10 5`, `autonumber off`) | ✅ | ⚠️ Renumbered when messages move. How they are numbered is changed in the code |
| Notes `Note over`, `Note left of`, `Note right of` | ✅ | ✅ Adding below the selected message or to a participant, changing the text and deleting. Changing the place only in the code |
| `box` | ✅ With its label and color. Boxes with no participants, or only ones that appear earlier, are not shown, as in Mermaid | ✅ Select participants next to each other and click **Wrap in box**. Double-click the label to change it. **Remove frame only** keeps what is inside. Drag a participant into, out of or between boxes. The color only in the code |
| `title` | ✅ | ✅ Adding with **Add a title**, changing and deleting |

### Class diagram syntax

| Syntax | Shown in the diagram | Edited from the diagram |
|---|---|---|
| Classes `class A`, `class A["text"]` | ✅ | ✅ |
| Attributes and methods `{ +x int }`, `A : +x` | ✅ | ✅ Select a class to add them. Select a row to change its visibility, abstract, static and order, or double-click to rewrite it |
| Annotations `<<interface>>` and type parameters `A~T~` | ✅ | ✅ Select a class and click **Annotation** or **Type parameter**, or double-click the «…» row. Leave it empty to remove it. Spaces can be used only inside `class A { … }` |
| Lines `<\|--`, `..\|>`, `*--`, `o--`, `-->`, `..>`, `--` and their text | ✅ | ✅ Select a line and use the buttons to change its kind and direction |
| Multiplicities `"1" --> "*"` | ✅ | ✅ Select a line and click **Start multiplicity** or **End multiplicity**. Leave it empty to remove it |
| `namespace` | ✅ | ✅ Select classes and click **Wrap in a frame**, or choose a frame under **Namespace** to move them. Select the name of a frame to add a class inside. Double-click it to change the label. **Remove frame only** keeps what is inside, and is refused if names would clash. The name itself, such as `P.Q`, only in the code |
| Interfaces written with `()--` | ⚠️ As a dashed rectangle | ⚠️ Can only be deleted |
| Notes `note for`, `note` | ✅ | ✅ Adding to the selected class or the whole diagram, changing the text and deleting |
| Node positions | — | ❌ Mermaid has no syntax for them in class diagrams |
| Colors (`style`, `classDef`, `cssClass`, `:::`) | ✅ Same as in flowcharts | ❌ Kept in the code |

### ER diagram syntax

| Syntax | Shown in the diagram | Edited from the diagram |
|---|---|---|
| Entities `A`, `A["text"]` | ✅ | ✅ |
| Attributes `A { int id PK "comment" }` | ✅ As a table of type, name, keys and comment | ✅ Add, edit, reorder and delete rows |
| Relationships `\|\|--o{`, `}\|..\|{`, `one or more to only one` and their text | ✅ With the crow's foot marks at both ends | ✅ Select a line and use the buttons to change the cardinality at each end and whether it is dotted. Written words become signs |
| `subgraph` | ✅ | ⚠️ The entities inside can be edited. The frame itself only in the code |
| Relationships to a `subgraph` | ❌ | ❌ Kept in the code |
| Node positions | — | ❌ Mermaid has no syntax for them in ER diagrams |
| Colors (`style`, `classDef`, `class`, `:::`) | ✅ Same as in flowcharts | ❌ Kept in the code |

Click the entity name and choose **+ Attribute** to append `string attribute` and open the editor. Double-click an existing row to edit it. Enter one attribute per line, such as `int customer_id PK, FK "Customer number"`. Press Enter to save or Escape to cancel typing. Use Undo to reverse the addition itself.

Select a row and click **Move up** or **Move down** to reorder it. Delete removes only the selected rows. Edit attributes that span multiple lines in the code.

### Block diagram syntax

```mermaid
block-beta
  columns 3
  A["Intake"]:2 B(("Done"))
  space
  block:work:2
    columns 2
    C("Process") D{"Check"}
  end
  A -- "Send" --> B
```

- `A["Intake"]:2` spans two columns. Select a box and click **Earlier** or **Later** to swap it with a neighbor, including a space. Use − and + by **Width** to change its span. `space:2` leaves two cells empty.
- Use − and + by **Columns** to change the column count. Select a box inside a frame to change just that grid. Select the top of a frame and click a shape button to add a box inside.
- Drag from the right edge of a box to another box to connect them. Double-click a box, link or named frame title to edit its text. Select a box or link and press Delete to remove it.
- The canvas shows rectangles, rounded rectangles, circles, diamonds, cylinders and solid or dotted links. It uses dashed outlines for other shapes and links and omits Markdown formatting. Set colors with `style` and `classDef` as in flowcharts. Use **Preview in Mermaid** to check the original rendering.
- Add frames and spaces in the code. Also use the code to resize or reorder boxes declared in a link. The editor explains when an edit is unsafe, such as deleting a box referenced by a style.

### Timeline syntax

```mermaid
timeline
  title Product plan
  section Preparation
    Spring : Research : Design
           : Prototype
    Summer : Testing
  section Delivery
    Autumn : Launch
```

- Edit the title and sections in the code. Periods run from left to right by default. Use `timeline TD` to run from top to bottom.
- Click **+ Period** to append a period, or select a period first to insert one after it. Select a period and click **+ Event** to append an event. Select an event first to insert one immediately after it.
- Double-click a name to edit it. Use the direction buttons to swap neighbors or press Delete to remove the selection. **Moving or deleting a period also moves or deletes its events.** You can reorder individual events within a period.
- Follow each colon with a space. Events can share a line or continue on separate lines. If an edit could disturb other text, such as a comment between a period and its events, the editor explains why it cannot proceed.
- Accessibility descriptions and rendering settings stay in the code. Preview the source in Mermaid or export the canvas layout as SVG or PNG.

### C4 container syntax

```mermaid
C4Container
  Person(u, "Customer")
  System_Boundary(shop, "Store") {
    Container(web, "Orders", "TypeScript", "Accepts orders")
    ContainerDb(db, "Stock", $techn="SQL", $descr="Stores item counts")
    ContainerQueue(q, "Notifications", "AMQP")
  }
  System_Ext(pay, "Payments")
  Rel(u, web, "Orders", "HTTPS")
  Rel(web, db, "Checks stock", "SQL")
  Rel(web, q, "Sends notifications")
  Rel(web, pay, "Charges customer", "HTTPS")
```

- Use **+ Person**, **+ System**, **+ Container**, **+ Database** or **+ Queue**. Select a boundary title first to add an element inside it.
- Double-click an element name or relation label to edit it. Select an element and choose **Technology** or **Description** to edit just that field. Missing fields are added as named arguments.
- Drag from the right edge of an element to another element to create a `Rel`. Press Delete on a relation to remove it, or on an element to remove it and its relations.
- Select elements and click **Wrap in a frame** to put them in a new boundary (`System_Boundary`). Only elements of the same boundary can be wrapped together. Double-click a boundary title to rename it, or select it to choose its **Boundary kind** (`Boundary`, `Enterprise_Boundary`, `System_Boundary` or `Container_Boundary`). Deployment nodes such as `Deployment_Node` and `Node` can only be renamed.
- Select a boundary title and click **Remove frame only** to keep its elements, relations and comments. If a relation or `UpdateElementStyle` refers to the boundary, the change is refused and the line is shown.
- Edit relation technologies, and move elements to another boundary, in the code. If duplicate definitions, references or comments make an edit unsafe, the editor explains why and keeps the source intact.
- The canvas uses automatic layout and shows the colors of `UpdateElementStyle`. It omits line styles, layout settings, the diagram title and relations to boundaries. Directional and bidirectional relations appear as ordinary arrows. Preview the source in Mermaid or export the canvas to SVG or PNG.

### Use case syntax

`usecase` needs Mermaid 13. Places that use an older version, which may include GitHub, cannot draw it.

```text
usecase
  actor User("Customer")
  actor Admin("Manager")
  systemBoundary shop["Online store"]
    Buy("Buy an item")
    Pay("Pay")
    Report["See sales"]
  end
  User --> Buy
  Admin -- "daily" --> Report
  Buy ..> : include Pay
  Coupon("Use a coupon") ..> : extend Buy
  Admin --|> User
```

| Syntax | Shown in the diagram | Edited from the diagram |
|---|---|---|
| `actor A("name")` | ✅ | ✅ Add with **+ Actor**. Double-click to rename. The ID stays the same |
| `A("name")`, `A["name"]`, `A` | ✅ Ellipse, rectangle, ellipse. An endpoint without a declaration is an ellipse too | ✅ Add with **+ Use case** or **+ Rectangular use case**. Renaming a name without a declaration adds one |
| `systemBoundary s["title"]` … `end` | ✅ | ✅ Add with **+ Boundary**, or select elements and click **Wrap in a frame**. Select an element and choose its **Boundary** to move it in or out. **Remove frame only** keeps what is inside |
| `-->`, `<--`, `--`, `--o`, `o--`, `--x`, `x--` | ✅ | ✅ Drag to connect. Select a line and choose its kind under **Line**. Double-click to change its text |
| `..> : include`, `..> : extend` | ✅ Dotted line with a label | ✅ Only between use cases, and without text of your own |
| `--\|>` | ✅ White triangle | ✅ Only between two actors or two use cases |
| `@{ type: … }`, `@{ business: true }`, `<<name>>`, `note for`, `json` | ❌ The editor tells you what is not shown | ❌ Stays in the code |

Elements that a note, a style, a JSON node or another statement refers to cannot be deleted until you change that line in the code. The message names the line. Positions are always automatic.

### Requirement diagram syntax

```text
requirementDiagram
  functionalRequirement Login {
    id: "1.1"
    text: "Sign in with a password"
    risk: high
    verifymethod: test
  }
  element auth {
    type: "design"
    docref: "src/auth"
  }
  element loginTest {
    type: "test case"
  }
  auth - satisfies -> Login
  loginTest - verifies -> Login
```

| Syntax | On the canvas | Editing on the canvas |
|---|---|---|
| `requirement name { … }` and the other five kinds such as `functionalRequirement` | ✅ A box with the kind, name and fields | ✅ Add with **+ Requirement**. Select it and choose its **Kind**. Double-click to rename |
| `element name { … }` | ✅ A box like that of a requirement | ✅ Add with **+ Element** |
| `id`, `text`, `type`, `docref` | ✅ | ✅ Select the box and click **ID**, **Text**, **Type** or **Document reference**, or double-click the line in the box. Empty text removes the field |
| `risk`, `verifymethod` | ✅ | ✅ Select the box and choose **Risk** or **Verification** |
| `a - satisfies -> b`, `b <- satisfies - a`, and `contains`, `copies`, `derives`, `verifies`, `refines`, `traces` | ✅ `contains` is a solid line with a circled plus, the others are dotted arrows | ✅ Drag to connect, then choose the **Relation** or click **Reverse**. A line from an element to a requirement starts as `satisfies`, others as `traces` |
| Markdown text | ⚠️ Shown as plain text | ❌ Change it in the code |
| Colors (`style`, `classDef`, `class`, `:::`) | ✅ Same as in flowcharts | ❌ Kept in the code |
| Titles and accessibility descriptions | ❌ A notice tells you | ❌ Kept in the code |

In requirement diagrams the name is also the identifier. Renaming changes the name in every relation and style too, and a name that is already used is refused. Deleting a requirement or an element also deletes its relations. If a style or a relation that is not on the canvas still uses it, the deletion is refused and the line is shown. Positions are always automatic. Only `requirementDiagram` is supported, not `.sysml` files of SysML v2.

### Swimlane syntax

The syntax is the same as for flowcharts, and each outermost `subgraph` becomes a lane. `swimlane` needs Mermaid 13. Places that use an older version, which may include GitHub, cannot draw it.

```text
swimlane LR
  subgraph sales["Sales"]
    order["Take order"] --> stock{"In stock?"}
  end
  subgraph store["Warehouse"]
    ship["Ship"]
  end
  subgraph account["Accounting"]
    bill["Send invoice"]
  end
  customer["Customer"] --> order
  stock -->|Yes| ship
  ship --> bill
```

| Syntax | Shown in the diagram | Editing from the diagram |
|---|---|---|
| Outermost `subgraph s["title"]` … `end` | ✅ A lane: a row for `LR` and `RL`, a column for `TB`, `TD` and `BT`. Empty lanes are shown too | ✅ Add with **+ Lane**. Select the title and use **Move lane earlier** and **Move lane later**, or double-click it to rename. **Remove frame only** keeps the contents |
| `subgraph` inside a lane | ✅ An ordinary frame | ✅ Same as in flowcharts |
| Node in a lane | ✅ | ✅ Drag it to another lane, or select it and choose the lane under **Lane**. Its arrows stay |
| Node outside every lane | ✅ In a lane with no title | ✅ Move it in and out in the same way |
| Node written in two lanes | ✅ In the first lane, with a message | ✅ After a move it is written only in the new lane |
| Arrows and their text | ✅ Same as in flowcharts | ✅ Same as in flowcharts |
| Colors | ✅ Same as in flowcharts | ❌ Kept in the code |
| `@{ x: …, y: … }`, `direction` inside a `subgraph` | ❌ A message says that it is not used | ❌ Kept in the code |

When you move a node that is written in a line with an arrow, that line is moved to just after the lane and only the membership is rewritten. The move is refused with a reason when it would change the order of the arrows and shift the numbers in `linkStyle`. A `flowchart` with `layout: swimlane` is shown with ordinary frames.

### User journey syntax

```mermaid
journey
  title Shopping
  section Store
    Find an item: 2: Customer, Assistant
    Choose: 4: Customer
  section Home
    Use the item: 5: Customer
```

- Edit the title and sections in the code. Tasks run from left to right. Higher faces indicate higher satisfaction.
- **Add task** appends a task. Select a task and click **Add next task** to insert one after it. New tasks start at 3. Double-click to rename, use **Move left** or **Move right** to reorder across sections, or press Delete to remove a task.
- Select a task and choose a score from 0 to 5. Click **Actors** to enter comma-separated names. Clear the field to remove the list.
- A question mark indicates an invalid score. Check accessibility descriptions and extra fields in the code. If an edit could alter comments or unrelated fields, the editor explains why and leaves the source unchanged.
- Export SVG or PNG images or preview the source in Mermaid.

### Gantt chart syntax

| Syntax | Shown in the diagram | Edited from the diagram |
|---|---|---|
| Tasks and `section` | ✅ One bar per row, on the same dates as Mermaid | ✅ Click **+ Task** to add one below the selected task, double-click to rename, and use **Move up** and **Move down** to reorder. Sections are changed in the code |
| Start date | ✅ | ✅ Drag the bar. The length is kept |
| `after` | ✅ | ✅ The task follows the task before it. Its own start is changed in the code |
| Length such as `3d`, or an end date | ✅ | ✅ Drag the right edge. The way it is written is kept |
| `until` | ✅ | ❌ Change it in the code |
| `done`, `active`, `crit` | ✅ By color and border. With both `done` and `active`, the color is that of `active`, as in Mermaid | ✅ Select the task and click **Done**, **Active** or **Critical** to add or remove each one |
| `milestone`, `vert` | ✅ | ✅ Can be moved |
| `dateFormat` | ✅ | ✅ Dates are written in the same format. Formats with ordinals, weekdays or week numbers, such as `Do`, can only be changed in the code |
| `excludes`, `includes`, `weekend`, `inclusiveEndDates` | ✅ Days off are shaded | ✅ Days off are not counted in the length |
| `title`, `axisFormat`, `tickInterval`, `topAxis`, `todayMarker off` | ✅ | ❌ Kept in the code |
| `click`, the style of `todayMarker`, `displayMode: compact` | ❌ | ❌ Kept in the code |

A task that another task or a `click` refers to cannot be removed until that is changed in the code.

### Mind map syntax

| Syntax | Shown in the diagram | Edited from the diagram |
|---|---|---|
| The root and branches, nested by indentation | ✅ The root in the middle and branches to the left and right, as in Mermaid | ✅ Select a branch and click **+ Child** or **+ Sibling**, or drag from the dot on its edge to an empty place to add a child. In an empty mind map, click **+ Root**. The new line uses the indentation already in the code |
| Text of a branch `A`, `id[text]`, `id(text)`, `id((text))` | ✅ As a rectangle, rounded box or circle. Long text wraps as in Mermaid | ✅ Double-click to change the text |
| Moving a branch | — | ✅ Drop it on another branch. The branches below it move with it |
| Swapping two branches | — | ✅ Select both with **Shift**+click and click **Swap**. They can be a parent and its child. The branches below stay where they were |
| Collapsing branches | ✅ Click **−** at the top left of a branch to hide the branches below it, and **+** with their number to show them. The other branches stay where they are; click **Re-center** to close the gaps and center the diagram. Only the display changes, and all branches are open when the file is reopened | — Nothing is written in the code |
| Removing a branch | — | ✅ The branches below it are removed with it. The root cannot be removed |
| `))text((`, `)text(`, `{{text}}` | ⚠️ As a rounded box | ✅ The text can be changed |
| `::icon()`, `:::class`, Markdown text | ❌ | ❌ Kept in the code |

When an edit cannot be written back safely, the editor refuses it and tells you why.

## Data flow diagrams

Mermaid has no dedicated syntax for DFDs, but a flowchart can express one: rectangles for external entities, circles for processes and cylinders for data stores.

```mermaid
flowchart LR
  C[Customer] -->|order| P1((1<br>Take order))
  P1 -->|order data| D1[(Orders)]
  D1 -->|open orders| P2((2<br>Ship))
  P2 -->|goods| C
```

## Use it in VS Code

Install [Canvext for Mermaid from the Marketplace](https://marketplace.visualstudio.com/items?itemName=aztechaz357.canvext-for-mermaid), or search for "Canvext for Mermaid" in the Extensions view of VS Code.

```powershell
code --install-extension aztechaz357.canvext-for-mermaid
```

It was formerly called [Mermaid Canvas](https://marketplace.visualstudio.com/items?itemName=aztechaz357.mermaid-canvas). The Marketplace treats them as separate extensions, so if you used the old one, uninstall it after installing the new one.

Open a `.mmd` file and the diagram appears on the right. To start without a file, run **Canvext for Mermaid: New Brainstorming Board** from the Command Palette ([how to use it](#brainstorming)). For ` ```mermaid ` in Markdown, click **Open in Diagram Editor** above the block.

![Clicking Open in Diagram Editor above a mermaid block in Markdown opens its diagram on the right, and editing the diagram changes only that block](docs/images/markdown.gif)

The [extension guide](extension/README.md) explains what you can do there.

## Documents

The documents are also published [as a site](https://aztechaz357.github.io/canvext-for-mermaid/), together with test coverage. Every page has a link to its Japanese version.

- [Requirements](spec/generated/requirements-spec.md)
- [Specification](spec/generated/specification.md)
- [Architecture](docs/design/architecture-design.md)
- [Test design](docs/design/test-design.md)
- [Test cases](spec/generated/test-spec.md)
- [Traceability matrix](spec/generated/traceability-matrix.md)
- [Releasing the extension](docs/release.md)
- [Protecting main and managing keys](docs/branch-protection.md)
- [Glossary](GLOSSARY.md)

## Development

You need Node.js 24 or later, [just](https://github.com/casey/just) and Chrome.

```powershell
npm ci
```

```powershell
just all
```

| Command | What it does |
|---|---|
| `just all` | Lint, type check, tests, build, browser tests, and the check that specifications and tests match |
| `just e2e-vscode` | Tests in a real VS Code. The first run downloads a separate copy for testing (about 340 MB) |
| `just package` | Builds the extension package |
| `just trace` | Regenerates the requirements, specification, test case and traceability documents |
| `just site` | Builds the site with the documents, coverage and browser version (`dist-site/index.html`) |
| `just fix` | Formats the code and applies automatic fixes |
| `just dev` | Starts the development server (`npm run dev` without `just`) |

Each issue is one change that can be verified, and a failing test comes first. Put `Closes #number` in the pull request.

Develop on a feature branch (`feat/…`) created from the latest `main`. Do not write directly to `main` or to a branch used for other work. When working on several things at once, also separate the working folders with `git worktree`.

## License

[MIT](LICENSE)
