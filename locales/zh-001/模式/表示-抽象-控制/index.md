---
title: 表示-抽象-控制
slug: 表示-抽象-控制
category: architecture
kind: pattern
summary: 把一个交互式系统组织成一棵由协作的智能体构成的树，每一个智能体都有自己的展示、抽象和控制，并且只有控制之间才相互交谈。
aliases:
  - PAC
  - PAC 智能体
  - PAC agents
tags:
  - posa
  - user-interface
  - interactive-systems
  - hierarchy
related:
  - 模型-视图-控制器
  - 模型-视图-展示器
  - 展示模型
  - 中介者模式
  - 组合模式
  - 微前端
  - 关注点分离
  - 分层架构
---
# 表示-抽象-控制

## 概要

展示-抽象-控制（PAC，Presentation-Abstraction-Control）把一个交互式应用程序组织成一个由智能体构成的层次结构。每一个智能体拥有一小块功能，并把它分成三部分：一个展示东西并接收输入的展示，一个持有数据和规则的抽象，以及一个把两者连接起来、并与它上下方的智能体交谈的控制。智能体从不伸手进入彼此的展示或抽象；所有的协作都通过控制进行。

## 别名

PAC、PAC 智能体。后来针对 Java 应用程序描述的分层模型-视图-控制器（HMVC）风格，得出了一个非常相似的形态。

## 意图

把一个大型交互式系统拆分为若干半独立的智能体，每一个都处理用户交互中的一个关注点，使智能体可以被开发、修改和替换而不会相互干扰，并让它们之间的协调有一个明确的归宿。

## 问题

设想一家运营着四个履约仓库的公司的运营控制台。控制台为每个仓库显示一个低库存面板，为每个仓库显示一个待处理订单队列，在顶部显示一个全公司范围的汇总，还有一个调用采购系统的补货按钮。库存水平以一个事件流的形式从后端到达。

第一个版本被写成了一个庞大的[模型-视图-控制器](../模型-视图-控制器/)三元组：一个包含每个仓库数据的模型，一个控制器，许多个视图。对于一个仓库，它运转良好。有了四个仓库，模型就变成了一个以仓库 ID 为键的映射表大杂烩，每一个视图都订阅每一次变化，再过滤掉它不需要的东西，而控制器长出了一个针对每一种事件的 `switch`。当团队想要只为一个仓库增加一个退货面板时，他们不得不触及共享的模型、共享的控制器和三个视图。没有人能说清代码的哪一部分拥有“仓库 B”。

麻烦在于，这个界面不是一个东西。它是一组处于不同层次上的协作部分：公司、仓库、面板。每一个层次都有它自己的数据、自己的显示，以及自己关于向上和向下传递信息的规则。一个单一的扁平三元组无法表达这一点。

## 背景与制约因素

- **交互式系统由许多半独立的部分构建而成。** 每一个部分都有它自己的状态和视图，然而某些数据和决策是共享的。
- **各个部分以不同的速率变化。** 一个新的面板不应当迫使人们编辑核心数据模型或不相关的面板。
- **协调需要一个归宿。** 当一个面板中的一次补货必须刷新顶部的汇总时，必须有某样东西来路由这条消息。
- **不同的层次需要同样数据的不同视图。** 公司汇总想要总数；仓库面板想要明细行。
- **用户界面工具包比领域变化得更频繁。** 展示代码应当可以被替换，而无需触及数据处理。
- **过多的结构是有代价的。** 把每一个小部件都拆成三个对象和一套消息协议，可能会让一个小特性被仪式所掩埋。

## 解决方案

把应用程序建模为一棵由 PAC 智能体构成的树。每一个智能体有三个组件：

- **展示**：智能体可见的行为。它渲染输出并接收用户输入，对其他智能体一无所知。
- **抽象**：智能体的数据模型以及作用于它的操作。它对展示一无所知。
- **控制**：唯一与另外两者交谈的组件，也是唯一与其他智能体交谈的组件。它在抽象的数据与展示的格式之间进行转换，并与它的父智能体和子智能体收发消息。

按照 *Pattern-Oriented Software Architecture, Volume 1*（POSA1）中的描述，智能体分为三种角色：

- **顶层智能体**：拥有全局的数据模型和核心功能。它的展示常常很薄，或者干脆没有。
- **中间层智能体**：对较低的智能体进行分组和协调，常常代表一组视图的组合或一个子系统。
- **底层智能体**：用户直接操作的自包含概念，例如一个面板、一张图表或一个编辑器。

信息只通过控制沿着树流动。一个需要全局数据的底层智能体会询问它父智能体的控制，后者可能会把请求继续向上传递。顶部的一次变化会被向下广播，而每一个控制会决定它自己的抽象是否关心这次变化。这就是被递归应用的[中介者模式](../中介者模式/)思想，也是[关注点分离](https://en.wikipedia.org/wiki/Separation_of_concerns)的一种强有力的形式。

## 结构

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

智能体之间的每一个箭头连接的都是控制。顶层智能体接收后端事件，并把它们向下广播。仓库智能体把它们过滤为属于自己仓库的事件，并继续转发。每一个底层智能体更新它的抽象，并要求它的展示重绘。当用户在一个面板中点击“补货”时，请求会经过仓库的控制向上传到顶层的控制，后者拥有与采购系统的连接。

## 示例

这个示例在不使用 UI 框架的情况下构建仓库控制台。一个 `Display` 接口代表着任何渲染输出的东西，所以同样的智能体可以在浏览器、终端或测试中工作。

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

连接这棵树并向它输入事件，看起来是这样的：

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

现在，给仓库 A 增加一个退货面板，只需要一个新的底层智能体和一次 `addChild` 调用。控制台、另一个仓库以及其他面板都不会改变。

## 何时使用

- 界面天然地分解为一个层次结构：工作区、文档、面板；或者公司、区域、站点。
- 界面的不同部分由不同的人或团队构建，需要清晰的接缝。
- 好几个部分共享数据，而你需要一个明确的地方来进行这种共享和协调。
- 你预期会经常增加、移除或替换界面的整个特性。
- 系统的某些部分可能运行在不同的进程或不同的机器上，而你希望消息边界已经存在。

## 何时不使用

- 界面只是基于一个数据模型的几个表单。一个单一的[模型-视图-控制器](../模型-视图-控制器/)或[模型-视图-展示器](../模型-视图-展示器/)三元组更简单。
- 你的 UI 框架已经给了你一棵具有清晰数据流的组件树（例如，一种带有中心存储的单向数据流架构）。在它之上再叠加 PAC 会让管道代码翻倍。
- 各部分之间的延迟很重要，而每一次按键的消息都需要跨越好几个层次。
- 团队无法就一套消息词汇达成一致。没有它，智能体最终会绕过它们的控制，结构也会随之衰败。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 清晰的所有权：每一个智能体拥有它那一块数据和显示 | 许多小对象和一套消息协议增加了仪式 |
| 智能体可以被增加或替换，而无需编辑兄弟智能体 | 跨越好几个层次的消息更难追踪和调试 |
| 协调逻辑在控制中有一个明确的归宿 | 中间层的控制可能会变成路由总机 |
| 展示和抽象相互独立，所以工具包可以更换 | 当许多消息上上下下地传递时，性能可能会受损 |
| 很好地对应于分布式或多团队的界面 | 第一次就为智能体选对合适的粒度很难 |

核心矛盾在于独立与间接之间。你拆分出来的每一个智能体，单独修改起来都更容易，而你拆分出来的每一个智能体，也都给信息的传递增加了一跳。解决办法是让智能体对应于用户能认出的概念（一个仓库、一个面板），而不是对应于单个的小部件，并让这棵树保持浅层。

## 实现要点

- **先定义消息词汇。** 一个可辨识联合，就像示例中那样，能让编译器检查每一个处理器。
- **让控制保持轻薄。** 一个控制负责转换和路由。业务规则属于抽象；格式化属于展示。
- **不要让智能体持有对彼此内部的引用。** 如果一个面板需要另一个面板的数据，请求就要经过它们共同的父智能体。
- **考虑在以后可能变成远程的智能体之间使用异步消息传递**，使代码不会假定会立即得到应答。
- **单独测试智能体。** 向一个底层智能体输入消息，并对一个伪造的 `Display` 进行断言；向顶层智能体输入一条子智能体消息，并对一个伪造的后端客户端进行断言。
- **仔细地与 MVC 进行比较。** 在 MVC 中，视图通常直接观察模型。在 PAC 中，展示和抽象从不交谈；控制位于它们之间，这让 PAC 更接近于以树的形式应用的[模型-视图-展示器](../模型-视图-展示器/)。

## 已知应用

- Joëlle Coutaz 在 1987 年提出了 PAC，作为交互式系统中对话设计的一种模型，它塑造了后来人机交互领域的研究工作。
- Laurence Nigay 和 Joëlle Coutaz 的 PAC-Amodeus，把 PAC 智能体与 Arch 模型结合起来，用于组织多模态的交互式系统。
- 分层模型-视图-控制器（HMVC）方法于 2000 年发表在 JavaWorld 上，后来被一些 PHP 框架采用，它使用一棵由控制器所拥有的三元组构成的树，与 PAC 非常相似。

## 相关模式

- [模型-视图-控制器](../模型-视图-控制器/)：扁平的、三部分的祖先；PAC 用一个居间协调的控制取代了视图对模型的直接观察，并增加了层次结构。
- [模型-视图-展示器](../模型-视图-展示器/)：一个 PAC 智能体看起来很像一个 MVP 三元组，由展示器扮演控制的角色。
- [展示模型](../展示模型/)：为单个智能体的显示状态构建抽象的一种方式。
- [中介者模式](../中介者模式/)：每一个控制都在它的展示、它的抽象以及相邻的智能体之间进行居间协调。
- [组合模式](../组合模式/)：智能体树是一个组合，消息在这个结构中传播。
- [微前端](../微前端/)：一种现代的、以团队为导向的把界面拆分为独立部分的方式，常常由一个外壳扮演顶层的角色。
- [分层架构](../分层架构/)：POSA1 中分离关注点的另一种方式，按照技术层次、而不是按照交互概念进行切分。

## 参考文献与延伸阅读

- Frank Buschmann、Regine Meunier、Hans Rohnert、Peter Sommerlad 和 Michael Stal，*Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*，Wiley，1996 年。关于交互式系统的一章把 PAC 与 MVC 并列描述。<https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Joëlle Coutaz，“PAC, an Object Oriented Model for Dialog Design”，载于 *Human-Computer Interaction: INTERACT '87*，North-Holland，1987 年。
- Laurence Nigay 和 Joëlle Coutaz，“Building User Interfaces: Organizing Software Agents”，ESPRIT '91 Conference Proceedings，1991 年。
- Jason Cai、Ranjit Kapila 和 Gaurav Pal，“HMVC: The layered pattern for developing strong client tiers”，JavaWorld，2000 年。
- Wikipedia，“Presentation–abstraction–control”。<https://en.wikipedia.org/wiki/Presentation%E2%80%93abstraction%E2%80%93control>
- Wikipedia，“Hierarchical model–view–controller”。<https://en.wikipedia.org/wiki/Hierarchical_model%E2%80%93view%E2%80%93controller>
- Wikipedia，“Pattern-Oriented Software Architecture”。<https://en.wikipedia.org/wiki/Pattern-Oriented_Software_Architecture>
