# Glossary

**English** | [日本語](GLOSSARY.ja.md)

The terms used in the documents of this repository. When you start using a new term, add it here in the same change.

## Diagrams and code

| Term | Meaning |
|---|---|
| Mermaid | A tool that draws diagrams from definitions written as text |
| Code | The Mermaid definition the user writes: the contents of a `.mmd` file |
| Flowchart | A diagram that shows a flow with boxes and arrows. In Mermaid it starts with `flowchart` |
| Node | A box in a diagram |
| Subgraph | A group that encloses several nodes |
| Lane | A band in a swimlane diagram for one person or team. Written as an outermost subgraph |
| Requirement and element | In a requirement diagram, a requirement is something the system must meet. An element is a design or a test that is related to it |
| Graph model | The data for nodes and arrows made by parsing the code. It also holds their positions in the code |
| Parser | A program that reads the code and turns it into the data behind the graph model |
| Front matter | Settings written between `---` lines at the top of the code |
| `TD` / `LR` | The direction of a diagram: top to bottom / left to right |

## Design and development

| Term | Meaning |
|---|---|
| GUI | A way of working by directly operating parts of the screen, for example with a mouse |
| Edit plan | The result of turning a GUI operation into what to rewrite in the code, and where |
| Port | An interface that lets an outside library be replaced |
| VS Code / extension | An editor for writing code / a program that adds features to it |
| Webview | A place inside VS Code that shows a screen the way a browser does |
| CSP | A mechanism that limits which programs a page may run and where it may load from |
| `.vsix` | The file used to distribute a VS Code extension |
| CRLF | The line ending used on Windows (`\r\n`) |
| API | An agreed way to call features from a program |
| ID | A name that identifies an element |
| TDD | Writing a failing test first, then the code that makes it pass |
| Issue / parent issue | A unit of work / an issue that groups several others (labelled `epic`) |
| PR | A request on GitHub to review a change before it is merged |
| CI | Running the checks and tests automatically on every change |
| State diagram | A diagram of the states of a device or screen and what moves it to the next state. `stateDiagram-v2` in Mermaid |
| Sequence diagram | A diagram of the exchanges between people or devices, in order of time from the top. `sequenceDiagram` in Mermaid |
| Class diagram | A diagram of the attributes and methods of the parts of a program (classes) and how they relate. `classDiagram` in Mermaid |
| Multiplicity | The number written at the end of a line in a class diagram, such as `1` or `0..*` |
| Participant | A person or device that sends and receives messages in a sequence diagram |
| Activation | The time during which a participant is working in a sequence diagram. Written in Mermaid with `activate`, or `+` and `-` on arrows |
| DFD | Data flow diagram. Shows where data comes from, how it is processed and where it is stored |
| USDM | A way of writing requirements as a hierarchy with their reasons and specifications |
| Requirement / specification | Something a user can do / a behavior that fulfils it and can be checked |
| XDDP | A process for changing existing software that uses a table of specifications and modules to find what a change affects |
| Traceability | Being able to follow the links between requirements, specifications, code and tests in either direction |
| Coverage | How much of the code actually runs during the tests |
| GitHub Pages | A GitHub feature that publishes a website from a repository |
| SVG / PNG | Image formats: one that stays sharp when enlarged / one made of dots |
| YAML | A text format for settings and data |
| MIT / Apache-2.0 | Software licenses that allow free use, including commercial use |
