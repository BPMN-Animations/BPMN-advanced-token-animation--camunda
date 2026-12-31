Advanced Token Animations

**Read a static BPMN diagram by following the process step by step.** Advanced Token Animations extends Token Simulation in Camunda Desktop Modeler so you can walk through a scenario and check whether the model behaves as intended.

During a model review, agree on what should happen, then follow the tokens to see where the process moves forward, repeats or waits.

- **Loops** — If a document is rejected twice, which steps run three times?
- **Multi-instance activities** — Which reviews can run in parallel? When can the process continue?
- **Messages between pools** — What happens if a message arrives before the receiving process is ready?

Try the same scenario with a different decision or start order and compare the results. This works for a walkthrough with process owners, a design review with colleagues or a classroom exercise.

You choose the paths and loop decisions. The simulation helps you validate the scenarios you explore. It does not evaluate business rules or prove that every possible path is correct.

## Installation

**[Download the full ZIP for v0.1.0-beta](https://github.com/BPMN-Animations/BPMN-advanced-token-animation--camunda/releases/download/v0.1.0-beta/Advanced-Token-Animations-v0.1.0-beta-full.zip)**

**One download includes both plugins** — Advanced Token Animations and Camunda Modeler Token Simulation 0.24.0, plus example diagrams and `INSTALL.txt`. The only prerequisite is Camunda Desktop Modeler. No separate simulator download, Git or Node.js is required. GitHub’s **Code → Download ZIP** omits the simulator.

### Windows — validation required

This beta has not yet been tested on Windows. Please run the installation check below.

1. Close Camunda Modeler. Right-click the full ZIP in File Explorer and choose **Extract All**.
2. Press **Windows + R**, enter `%APPDATA%\camunda-modeler\resources\plugins` and press **Enter**. If the folder is missing, open `%APPDATA%` and create the missing folders in that path.
3. Move any existing copies of either plugin, including `loop-monitor`, outside the plugins folder as a backup.
4. From the extracted ZIP, copy **both** `Advanced-Token-Animations` and `camunda-modeler-token-simulation-plugin` directly into `plugins`. Each folder should contain its own `index.js`.

### macOS

1. Quit Camunda Modeler and double-click the full ZIP to extract it.
2. In Finder, press **Command + Shift + G** and enter `~/Library/Application Support/camunda-modeler/resources/plugins`. Create any missing folders.
3. Move any existing copies of either plugin, including `loop-monitor`, outside the plugins folder as a backup.
4. Copy **both** `Advanced-Token-Animations` and `camunda-modeler-token-simulation-plugin` directly into `plugins`. Each folder should contain its own `index.js`.

### Check your installation

Reopen Camunda Modeler and open `Advanced-Token-Animations/examples/SubprocesLoop.bpmn` from the plugins folder. Click the diagram, press **T** and start the process. Follow the exercise below to check that **Loop Control** appears and counts each iteration.

## Try a loop

Choose a route at the gateway. The token waits at the inner end event. Choose **Repeat** to watch it travel back, then **Finish** after the second round. The panel should show two completed iterations and one repeat. Each active loop has its own panel with a dashed connector to its activity. Finishing closes that panel and clears its counters. Reset clears all panels.

## Compare multi-instance modes

Open [MultiInstance.bpmn](examples/MultiInstance.bpmn) and start simulation. Use either start event independently. The left starts sequential preparation and the right starts parallel review. Each has its own execution count. Multi-instance subprocesses wait at the inner start. Choose **Complete one** to release one execution, or **Complete all** to release all waiting parallel executions. The counter updates automatically when each execution finishes all internal paths. For tasks, parallel mode shows the concurrent active count. Choose **Complete all** to finish together, **Complete ready** for a ready subset, or **Complete one** to finish individually. The popup stays the same size for any count. Only the last completion releases the outgoing token.

Confirm or edit the number of executions before each activity. A literal cardinality from 0 to 100 sets the default. Use the visible minus and plus buttons or type a count. A counter and progress bar above the activity track completed executions. For collections, expressions or larger values, enter a simulation count in that range. Zero skips the activity. Advanced Token Animations does not evaluate completion conditions or create item variables. If the underlying simulator pauses at a task, use its normal controls to advance to the completion choice.

## Scope and limitations

- You decide whether to repeat. The extension displays the condition without evaluating expressions or assigning process variables. Both end events offer the same choice.
- A before-test loop offers **Start** or **Skip** before the first round. A configured iteration limit ends the loop automatically.
- For a [single task](examples/StandardLoop.bpmn), Repeat animates the token from right to left around the task. The path normally runs above the task and can move below it to avoid the panel. For subprocesses, the return animation needs an expanded subprocess with one plain start event. Its temporary path may cross diagram elements. It does not change the BPMN file.
- This is a simulation aid with no changes to workflow engine execution.

## Compatibility and tests

Developed with Camunda Modeler 5.55.0 and Token Simulation 0.24.0. Internal simulator APIs may change. The Node.js tests use the installed simulator with a mock canvas. Pass a trusted local copy of its JavaScript bundle, which the tests execute.

```sh
node test-loop.cjs ../camunda-modeler-token-simulation-plugin/client/client.bundle.js
```

## Credits

Built to work with [Camunda Modeler Token Simulation](https://github.com/camunda/camunda-modeler-token-simulation-plugin) and [bpmn-js-token-simulation](https://github.com/bpmn-io/bpmn-js-token-simulation). Both are separate dependencies and retain their own licenses. This community project is independent of Camunda and bpmn.io.

## Message reception

When the simulator offers a message trigger, the envelope button **Receive message** simulates its arrival. This includes receive tasks and message-catching events, including the message start of an event subprocess. No external message is sent. Other event triggers keep their normal controls.

## Buffered messages

The B (Buffered) or O (Original) switch appears in the simulation toolbar during simulation when a message flow targets a receive task or a message-catching start, boundary or intermediate event. Buffered mode is the default. Linked receivers show **Waiting for message** and cannot be triggered manually. The envelope on the message flow shows **In transit** during delivery and **In buffer** while waiting. Unlinked receivers still accept simulated manual messages. Start the sender first and look for the envelope and pending count on the message flow. Start the receiving pool manually if it has a plain start event. As soon as the target is listening, the waiting message travels to it automatically. If the receiver is already listening, the simulator delivers normally.

Choose Original to use unmodified delivery. Deliver or reset pending messages before switching. Reset and leaving simulation discard all waiting messages. Queues exist only in this simulation and count messages by flow. They do not correlate business keys or persist payloads.

A receive task with a standard loop consumes one message per iteration. Choose **Repeat** to wait for the next arrival or take one queued message. **Finish** leaves the receive task. A reply sent before the other pool reaches its receive task remains buffered until that receiver is ready.

While waiting after a repeat, choose **Finish** to continue directly from the last completed receive. **Repeat** stays visible and is disabled until the next message arrives. Only completed receives count.
