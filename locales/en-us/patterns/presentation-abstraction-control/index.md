---
title: Presentation-Abstraction-Control
slug: presentation-abstraction-control
category: architecture
kind: pattern
summary: Structure an interactive system as a tree of cooperating agents, each with its own presentation, abstraction, and control, where only the controls talk to each other.
aliases:
  - PAC
  - PAC agents
tags:
  - posa
  - user-interface
  - interactive-systems
  - hierarchy
related:
  - model-view-controller
  - model-view-presenter
  - presentation-model
  - mediator
  - composite
  - micro-frontends
  - separation-of-concerns
  - layered-architecture
---

# Presentation-Abstraction-Control

## Summary

Presentation-Abstraction-Control (PAC) organizes an interactive application as a hierarchy of agents. Each agent owns a small slice of functionality and splits it three ways: a presentation that shows things and takes input, an abstraction that holds the data and rules, and a control that connects the two and talks to the agents above and below it. Agents never reach into each other's presentation or abstraction; all cooperation flows through the controls.

## Also known as

PAC, PAC agents. The hierarchical model-view-controller (HMVC) style, described later for Java applications, arrives at a very similar shape.

## Intent

Break a large interactive system into semi-independent agents that each handle one concern of the user interaction, so that agents can be developed, changed, and replaced without disturbing each other, and so that coordination between them has one explicit home.

## Problem

Imagine the operations console for a company that runs four fulfillment warehouses. The console shows a low-stock panel per warehouse, a queue of pending orders per warehouse, a company-wide summary at the top, and a reorder button that calls the purchasing system. Stock levels arrive as a stream of events from the backend.

The first version was written as one big [Model-View-Controller](../model-view-controller/) triad: one model with every warehouse's data, one controller, many views. It worked for one warehouse. With four, the model became a grab bag of maps keyed by warehouse ID, every view subscribed to every change and filtered out what it did not need, and the controller grew a `switch` over every kind of event. When the team wanted to add a returns panel for one warehouse only, they had to touch the shared model, the shared controller, and three views. Nobody could say which part of the code owned "warehouse B".

The trouble is that the interface is not one thing. It is a set of cooperating parts at different levels: company, warehouse, panel. Each level has its own data, its own display, and its own rules for passing information up and down. A single flat triad cannot express that.

## Context and forces

- **Interactive systems are built from many semi-independent parts.** Each part has its own state and its own view, yet some data and decisions are shared.
- **Parts change at different rates.** A new panel should not force edits to the core data model or to unrelated panels.
- **Coordination needs a home.** When a reorder in one panel must refresh the summary at the top, something has to route that message.
- **Different levels need different views of the same data.** The company summary wants totals; the warehouse panel wants line items.
- **The user interface toolkit changes more often than the domain.** Presentation code should be replaceable without touching data handling.
- **Too much structure costs.** Splitting every widget into three objects and a message protocol can bury a small feature under ceremony.

## Solution

Model the application as a tree of PAC agents. Each agent has three components:

- **Presentation**: the visible behavior of the agent. It renders output and receives user input, and it knows nothing about other agents.
- **Abstraction**: the agent's data model and the operations on it. It knows nothing about the presentation.
- **Control**: the only component that talks to the other two, and the only one that talks to other agents. It translates between the abstraction's data and the presentation's format, and it sends and receives messages to and from its parent and children.

The agents fall into three roles, following the description in *Pattern-Oriented Software Architecture, Volume 1* (POSA1):

- **Top-level agent**: owns the global data model and core functionality. Its presentation is often thin or absent.
- **Intermediate-level agents**: group and coordinate lower agents, often representing a combination of views or a subsystem.
- **Bottom-level agents**: self-contained concepts the user works with directly, such as a panel, a chart, or an editor.

Information flows only along the tree through controls. A bottom-level agent that needs global data asks its parent's control, which may pass the request upward. A change at the top is broadcast downward, and each control decides whether its own abstraction cares. This is the [Mediator](../mediator/) idea applied recursively, and it is a strong form of [separation of concerns](https://en.wikipedia.org/wiki/Separation_of_concerns).

## Structure

```mermaid
flowchart TD
    subgraph Top["Top-level agent: console"]
        TC[Control] --- TA[Abstraction: backend client]
        TC --- TP[Presentation: summary bar]
    end
    subgraph WA["Intermediate agent: warehouse A"]
        WC[Control] --- WAbs[Abstraction: warehouse state]
    end
    subgraph LS["Bottom agent: low-stock panel"]
        LC[Control] --- LA[Abstraction]
        LC --- LP[Presentation]
    end
    subgraph OQ["Bottom agent: order queue"]
        OC[Control] --- OA[Abstraction]
        OC --- OP[Presentation]
    end
    TC <--> WC
    WC <--> LC
    WC <--> OC
```

Every arrow between agents connects controls. The top agent receives backend events and broadcasts them down. The warehouse agent filters them to its own warehouse and forwards them. Each bottom agent updates its abstraction and asks its presentation to redraw. When the user clicks "reorder" in a panel, the request travels up through the warehouse control to the top control, which owns the connection to the purchasing system.

## Example

The example builds the warehouse console without a UI framework. A `Display` interface stands in for whatever renders output, so the same agents work in a browser, a terminal, or a test.

```typescript
type AgentMessage =
  | { type: "inventory-changed"; warehouseId: string; sku: string; onHand: number }
  | { type: "order-queued"; warehouseId: string; orderId: string }
  | { type: "order-shipped"; warehouseId: string; orderId: string }
  | { type: "reorder-requested"; warehouseId: string; sku: string };

interface Display {
  render(region: string, lines: string[]): void;
}

// The base class is the "control" plumbing every agent shares.
abstract class PacAgent {
  private parent?: PacAgent;
  private readonly children: PacAgent[] = [];

  addChild(child: PacAgent): this {
    child.parent = this;
    this.children.push(child);
    return this;
  }

  protected sendUp(message: AgentMessage): void {
    this.parent?.onChildMessage(message);
  }

  protected sendDown(message: AgentMessage): void {
    for (const child of this.children) child.onParentMessage(message);
  }

  onChildMessage(message: AgentMessage): void {
    this.sendUp(message); // default: let the parent decide
  }

  onParentMessage(message: AgentMessage): void {
    this.sendDown(message); // default: pass through to children
  }
}

// Bottom-level agent: low-stock panel.
class LowStockAbstraction {
  private readonly levels = new Map<string, number>();
  constructor(private readonly threshold: number) {}

  update(sku: string, onHand: number): void {
    this.levels.set(sku, onHand);
  }

  lowItems(): Array<[sku: string, onHand: number]> {
    return [...this.levels].filter(([, n]) => n < this.threshold).sort((a, b) => a[1] - b[1]);
  }
}

class LowStockPresentation {
  constructor(private readonly display: Display, private readonly region: string) {}

  show(items: Array<[string, number]>): void {
    const lines = items.length === 0 ? ["All stock healthy"] : items.map(([sku, n]) => `${sku}: ${n} left [reorder]`);
    this.display.render(this.region, lines);
  }
}

class LowStockAgent extends PacAgent {
  private readonly abstraction = new LowStockAbstraction(10);
  private readonly presentation: LowStockPresentation;

  constructor(private readonly warehouseId: string, display: Display) {
    super();
    this.presentation = new LowStockPresentation(display, `low-stock:${warehouseId}`);
  }

  override onParentMessage(message: AgentMessage): void {
    if (message.type !== "inventory-changed") return;
    this.abstraction.update(message.sku, message.onHand);
    this.presentation.show(this.abstraction.lowItems());
  }

  // Wired to the "[reorder]" button by the UI layer.
  reorderClicked(sku: string): void {
    this.sendUp({ type: "reorder-requested", warehouseId: this.warehouseId, sku });
  }
}

// Bottom-level agent: pending order queue.
class OrderQueueAgent extends PacAgent {
  private readonly pending = new Set<string>();

  constructor(private readonly warehouseId: string, private readonly display: Display) {
    super();
  }

  override onParentMessage(message: AgentMessage): void {
    if (message.type === "order-queued") this.pending.add(message.orderId);
    else if (message.type === "order-shipped") this.pending.delete(message.orderId);
    else return;
    this.display.render(`orders:${this.warehouseId}`, [`${this.pending.size} orders waiting`]);
  }
}

// Intermediate agent: one per warehouse, filters traffic for its subtree.
class WarehouseAgent extends PacAgent {
  constructor(readonly warehouseId: string) {
    super();
  }

  override onParentMessage(message: AgentMessage): void {
    if (message.warehouseId === this.warehouseId) this.sendDown(message);
  }
}

// Top-level agent: owns the connection to the backend.
interface PurchasingClient {
  createReorder(warehouseId: string, sku: string): Promise<{ purchaseOrderId: string }>;
}

class ConsoleAgent extends PacAgent {
  private readonly reorders: string[] = [];

  constructor(private readonly purchasing: PurchasingClient, private readonly display: Display) {
    super();
  }

  // Entry point for the backend event stream.
  receiveBackendEvent(message: AgentMessage): void {
    this.sendDown(message);
  }

  override onChildMessage(message: AgentMessage): void {
    if (message.type !== "reorder-requested") return;
    void this.purchasing.createReorder(message.warehouseId, message.sku).then(({ purchaseOrderId }) => {
      this.reorders.push(`${purchaseOrderId} (${message.warehouseId}/${message.sku})`);
      this.display.render("summary", [`Open reorders: ${this.reorders.length}`, ...this.reorders]);
    });
  }
}
```

Wiring the tree and feeding it events looks like this:

```typescript
const display: Display = { render: (region, lines) => console.log(`[${region}]`, lines.join(" | ")) };
const purchasing: PurchasingClient = {
  createReorder: async (warehouseId, sku) => ({ purchaseOrderId: `PO-${warehouseId}-${sku}-${Date.now()}` }),
};

const consoleAgent = new ConsoleAgent(purchasing, display);
const lowStockA = new LowStockAgent("A", display);

consoleAgent
  .addChild(new WarehouseAgent("A").addChild(lowStockA).addChild(new OrderQueueAgent("A", display)))
  .addChild(new WarehouseAgent("B").addChild(new LowStockAgent("B", display)).addChild(new OrderQueueAgent("B", display)));

consoleAgent.receiveBackendEvent({ type: "inventory-changed", warehouseId: "A", sku: "MUG-RED", onHand: 4 });
consoleAgent.receiveBackendEvent({ type: "order-queued", warehouseId: "B", orderId: "ord_1042" });
lowStockA.reorderClicked("MUG-RED");
```

Adding a returns panel to warehouse A is now one new bottom-level agent and one `addChild` call. The console, the other warehouse, and the other panels do not change.

## When to use

- The interface naturally decomposes into a hierarchy: workspace, document, panel; or company, region, site.
- Different parts of the interface are built by different people or teams and need clear seams.
- Several parts share data, and you need an explicit place where that sharing and coordination happens.
- You expect to add, remove, or replace whole features of the interface often.
- Parts of the system may run in different processes or on different machines, and you want the message boundary to already exist.

## When to not use

- The interface is a few forms over one data model. A single [Model-View-Controller](../model-view-controller/) or [Model-View-Presenter](../model-view-presenter/) triad is simpler.
- Your UI framework already gives you a component tree with clear data flow (for example, a one-way data flow architecture with a central store). Layering PAC on top doubles the plumbing.
- Latency between parts matters and messages would need to hop through several levels for every keystroke.
- The team cannot agree on a message vocabulary. Without one, agents end up reaching around their controls and the structure decays.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Clear ownership: each agent owns its slice of data and display | Many small objects and a message protocol add ceremony |
| Agents can be added or replaced without editing siblings | Messages that cross several levels are harder to trace and debug |
| Coordination logic has an explicit home in the controls | Intermediate controls can turn into routing switchboards |
| Presentation and abstraction are independent, so toolkits can change | Performance can suffer when many messages travel up and down |
| Maps well to distributed or multi-team interfaces | Choosing the right granularity for agents is hard to get right first time |

The central tension is between independence and indirection. Every agent you split out is easier to change on its own, and every agent you split out adds one more hop for information to travel. Resolve it by making agents correspond to concepts users recognize (a warehouse, a panel) rather than to individual widgets, and by keeping the tree shallow.

## Implementation notes

- **Define the message vocabulary first.** A discriminated union, as in the example, lets the compiler check every handler.
- **Keep controls thin.** A control translates and routes. Business rules belong in the abstraction; formatting belongs in the presentation.
- **Do not let agents hold references to each other's internals.** If a panel needs another panel's data, the request goes through the common parent.
- **Consider asynchronous messaging** between agents that may become remote later, so the code does not assume an instant reply.
- **Test agents in isolation.** Feed a bottom-level agent messages and assert on a fake `Display`; feed the top agent a child message and assert on a fake backend client.
- **Compare with MVC carefully.** In MVC, the view usually observes the model directly. In PAC, presentation and abstraction never talk; the control sits between them, which makes PAC closer to [Model-View-Presenter](../model-view-presenter/) applied as a tree.

## Known uses

- Joëlle Coutaz introduced PAC in 1987 as a model for dialog design in interactive systems, and it shaped later work in human-computer interaction.
- PAC-Amodeus, by Laurence Nigay and Joëlle Coutaz, combined PAC agents with the Arch model to structure multimodal interactive systems.
- The hierarchical model-view-controller (HMVC) approach, published in JavaWorld in 2000 and later adopted by some PHP frameworks, uses a tree of controller-owned triads that closely resembles PAC.

## Related patterns

- [Model-View-Controller](../model-view-controller/): the flat, three-part ancestor; PAC replaces direct view-model observation with a mediating control and adds hierarchy.
- [Model-View-Presenter](../model-view-presenter/): one PAC agent looks much like an MVP triad, with the presenter in the control role.
- [Presentation Model](../presentation-model/): a way to build the abstraction for a single agent's display state.
- [Mediator](../mediator/): each control mediates between its presentation, its abstraction, and neighboring agents.
- [Composite](../composite/): the agent tree is a composite where messages propagate through the structure.
- [Micro-Frontends](../micro-frontends/): a modern, team-oriented way to split an interface into independent parts, often with a shell playing the top-level role.
- [Layered Architecture](../layered-architecture/): the other POSA1 way to separate concerns, slicing by technical level rather than by interactive concept.

## References and further reading

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, and Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. The chapter on interactive systems describes PAC alongside MVC. <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Joëlle Coutaz, "PAC, an Object Oriented Model for Dialog Design", in *Human-Computer Interaction: INTERACT '87*, North-Holland, 1987.
- Laurence Nigay and Joëlle Coutaz, "Building User Interfaces: Organizing Software Agents", ESPRIT '91 Conference Proceedings, 1991.
- Jason Cai, Ranjit Kapila, and Gaurav Pal, "HMVC: The layered pattern for developing strong client tiers", JavaWorld, 2000.
- Wikipedia, "Presentation–abstraction–control". <https://en.wikipedia.org/wiki/Presentation%E2%80%93abstraction%E2%80%93control>
- Wikipedia, "Hierarchical model–view–controller". <https://en.wikipedia.org/wiki/Hierarchical_model%E2%80%93view%E2%80%93controller>
- Wikipedia, "Pattern-Oriented Software Architecture". <https://en.wikipedia.org/wiki/Pattern-Oriented_Software_Architecture>
