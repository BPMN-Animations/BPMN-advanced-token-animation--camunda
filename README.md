# Advanced Token Animations

Advanced Token Animations brings static BPMN models to life through interactive token simulation in Camunda Desktop Modeler.

It helps process analysts, modelers, business stakeholders, educators and students understand, communicate and validate the intended behavior of BPMN models.

By following tokens through a process, users can explore alternative scenarios, identify unexpected behavior and discuss whether a model accurately represents the intended business process.

## Features

- Interactive standard loops
- Sequential and parallel multi-instance activities
- Animated task and subprocess repetitions
- Execution counters and progress indicators
- Independent loop control panels
- Interactive message reception
- Buffered message flows between pools
- Visualization of messages in transit

## Requirements

[Camunda Desktop Modeler](https://docs.camunda.io/downloads/#desktop-modeler) must be installed.

The complete installation package includes both plugins:

- Camunda Modeler Token Simulation
- Advanced Token Animations

No additional plugins, Git, Node.js or programming knowledge are required.

## Download

**[Download the complete installation package – v0.1.0-beta](https://github.com/BPMN-Animations/BPMN-advanced-token-animation--camunda/releases/download/v0.1.0-beta/Advanced-Token-Animations-v0.1.0-beta-full.zip)**

The ZIP includes both plugins, example BPMN diagrams and installation instructions.

Please use the download link above. GitHub's "Code → Download ZIP" only contains the extension source files and examples.

## Installation

### Windows — Validation required

Windows compatibility has not yet been independently verified.

1. Close Camunda Modeler.
2. Download the complete installation package.
3. Right-click the ZIP file and select **Extract All**.
4. Press **Windows + R**.
5. Enter the following path and press Enter.

   `%APPDATA%\camunda-modeler\resources\plugins`

6. Create any missing folders if necessary.
7. Copy both extracted plugin folders directly into the plugins directory.
8. Restart Camunda Modeler.

### macOS — Tested

1. Quit Camunda Modeler.
2. Download and extract the complete installation package.
3. Open Finder and press **Command + Shift + G**.
4. Enter the following path.

   `~/Library/Application Support/camunda-modeler/resources/plugins`

5. Create any missing folders if necessary.
6. Copy both extracted plugin folders directly into the plugins directory.
7. Restart Camunda Modeler.

### Important

If you already have the original Token Simulation plugin or an earlier version of Advanced Token Animations installed, move those existing plugin folders outside the plugins directory as a backup before installing the new versions.

Avoid duplicate installations.

Your plugins directory should contain these two folders:

    plugins/
    ├── Advanced-Token-Animations/
    │   └── index.js
    └── camunda-modeler-token-simulation-plugin/
        └── index.js

Additional files inside these folders should be retained.

## Getting started

1. Open Camunda Desktop Modeler.
2. Open an existing BPMN model or one of the included examples.
3. Click the diagram canvas.
4. Press **T** to activate Token Simulation.
5. Start the process by clicking the play button.
6. Follow the tokens and interact with the simulation controls.

## Understanding and validating BPMN behavior

Explore questions such as:

- What happens when an activity needs to be repeated?
- Which activities can execute concurrently?
- When does a multi-instance activity complete?
- What happens if a message arrives before the receiving process is ready?
- How do different participants coordinate their activities?
- Can a particular execution scenario lead to a deadlock?

The simulator supports interactive, scenario-based validation. It does not provide formal verification of all possible execution paths or evaluate business rule expressions.

