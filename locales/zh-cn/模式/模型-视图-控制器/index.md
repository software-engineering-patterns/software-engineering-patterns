---
title: 模型-视图-控制器
slug: 模型-视图-控制器
category: user-interface
kind: pattern
summary: 把一个交互式应用拆分为一个持有数据和规则的模型、显示它的视图，以及把用户输入转换为对模型的操作的控制器。
aliases:
  - MVC
tags:
  - user-interface
  - separation-of-concerns
  - presentation
  - smalltalk
related:
  - 模型-视图-展示器
  - 模型-视图-视图模型
  - 模型-视图-更新
  - 观察者模式
  - 前端控制器
  - 页面控制器
  - 表示-抽象-控制
  - 关注点分离
---
# 模型-视图-控制器

## 概要

模型-视图-控制器（MVC）把一个交互式程序划分为三个角色。模型持有领域数据和规则，对屏幕一无所知。视图渲染模型，并在它变化时刷新。控制器接收用户输入，并把它转换为对模型的操作。结果是，你可以改变某个东西的外观，或者增加第二种查看它的方式，而无需触及底层的规则。

## 别名

MVC。在服务器端，处理请求的变体常常被称为“Web MVC”或“Model 2”，得名于普及了它的第二种 JavaServer Pages 架构。

## 意图

让领域逻辑独立于展示，使好几个视图能够一致地显示同样的数据，用户界面可以在不重写规则的情况下改变，而规则可以在没有屏幕的情况下进行测试。

## 问题

设想一个仓库库存工具。一个库存界面显示每一种产品的现有数量，当任何东西低于它的再订货点时就会出现一个低库存横幅，而一个侧边栏显示仓库的总价值。一位库管员可以通过在一个字段中输入或者扫描一个条形码来调整数量。

第一个版本把一切都放在每个界面一个的类中。“调整”按钮的点击处理器解析文本框，检查结果不是负数，更新一个数组，重新计算总额，决定是否显示横幅，然后重写页面的三个部分。条形码处理器复制了这部分逻辑的一半，只是略有不同。当有人添加了第二个以图表形式显示同样产品的窗口时，它有它自己的数组副本，而在第一次调整之后，两个窗口就不一致了。

三个问题纠缠在一起。规则（数量不能变为负数，低库存意味着低于再订货点）位于事件处理器之中，所以你无法在不模拟点击的情况下测试它们。每一个显示同样数据的界面都拥有它自己的副本，所以界面之间会逐渐偏离。而输入处理与渲染焊接在一起，所以添加一种新的输入方式（条形码扫描器）意味着要接触显示代码。

## 背景与制约因素

- **领域规则比界面活得更久。** 再订货逻辑会在库存页面的三次重新设计中存活下来。它不应该在每一次都被重写。
- **同样的数据同时出现在好几个地方。** 一个表格、一个图表和一份摘要必须在每一次变化之后保持一致，而无需手工同步。
- **输入以多种形式到达。** 键盘、鼠标、扫描器和键盘快捷键都表达了同一个意图（“把数量设置为 12”）。
- **展示代码很难测试。** 任何需要一个真实的窗口或浏览器才能运行的东西，测试起来都既缓慢又脆弱，所以你希望那里的逻辑越少越好。
- **三个角色比一个的代价更高。** 对于一个单独的小对话框，拆分为模型、视图和控制器会增加文件和间接层，而回报甚微。

## 解决方案

沿着两条线来分离程序。第一条、也是最重要的一条线，位于模型与一切展示性的东西之间：这是应用于用户界面的[关注点分离](../关注点分离/)，Martin Fowler 称之为分离展示（Separated Presentation）。第二条线位于输出（视图）与输入（控制器）之间。

参与者有：

- **模型**：领域对象及其规则。它暴露操作（`adjustQuantity`）和查询（`lowStockItems`），并使用[观察者模式](../观察者模式/)向任何订阅者宣布变化。它没有对任何视图或控制器类型的引用。
- **视图**：渲染模型的某个部分。它订阅模型，并在收到通知时重绘自己，直接从模型中读取它所需要的任何东西。好几个视图可以观察同一个模型。
- **控制器**：为一个视图接收用户手势，解释它们，并调用模型的操作。它不重绘任何东西；变化通知会处理这一点。

关键的特性在于流向。输入进入控制器，控制器改变模型，模型通知每一个视图，而每一个视图拉取新的数据。没有任何视图更新另一个视图，也没有任何控制器为了“保持同步”而去戳一个视图的控件。这就是为什么两个显示同样产品的窗口永远不会不一致：它们都没有持有自己的副本。

这个模式起源于 1979 年 Trygve Reenskaug 在施乐帕洛阿尔托研究中心（Xerox PARC）从事 [Smalltalk](https://en.wikipedia.org/wiki/Smalltalk) 相关工作期间，并由 Glenn Krasner 和 Stephen Pope 在 1988 年针对 Smalltalk-80 进行了详细描述。在那个最初的形式中，每一个视图都有它自己的控制器，而控制器处理低层次的鼠标和键盘事件。现代的控件工具包自己处理低层次的事件，这就是为什么后来的模式，例如[模型-视图-展示器](../模型-视图-展示器/)，重塑了控制器的角色。

## 结构

```mermaid
flowchart LR
    User((User)) -- gestures --> Controller
    Controller -- calls operations --> Model
    Model -- change notification --> View
    Model -- change notification --> ChartView[Second view]
    View -- reads state --> Model
    ChartView -- reads state --> Model
    View -- renders for --> User
```

用户作用于一个视图；工具包把手势路由给那个视图的控制器。控制器调用模型上的一个操作。模型更新自己并通知它的观察者。每一个视图，包括控制器从未听说过的视图，都会重新读取模型并重新渲染。依赖指向内部：视图和控制器知道模型，而模型只知道一个抽象的监听者列表。

## 示例

模型拥有库存水平，强制执行规则，并通知监听者。它对浏览器的存在一无所知。

```typescript
export interface StockItem {
  readonly sku: string;
  readonly name: string;
  readonly quantity: number;
  readonly reorderPoint: number;
  readonly unitCostCents: number;
}

type Listener = () => void;

export class InventoryModel {
  private readonly items = new Map<string, StockItem>();
  private readonly listeners = new Set<Listener>();

  constructor(initial: StockItem[]) {
    for (const item of initial) this.items.set(item.sku, item);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  all(): StockItem[] {
    return [...this.items.values()];
  }

  lowStockItems(): StockItem[] {
    return this.all().filter((item) => item.quantity < item.reorderPoint);
  }

  totalValueCents(): number {
    return this.all().reduce((sum, item) => sum + item.quantity * item.unitCostCents, 0);
  }

  adjustQuantity(sku: string, delta: number): void {
    const item = this.items.get(sku);
    if (!item) throw new Error(`Unknown SKU ${sku}`);
    const quantity = item.quantity + delta;
    if (quantity < 0) throw new RangeError(`${item.name} cannot go below zero`);
    this.items.set(sku, { ...item, quantity });
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}
```

两个独立的视图观察同一个模型。每一个都在收到通知时拉取它所需要的东西。

```typescript
const formatMoney = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

export class StockTableView {
  constructor(private readonly root: HTMLElement, private readonly model: InventoryModel) {
    model.subscribe(() => this.render());
    this.render();
  }

  render(): void {
    const rows = this.model.all().map((item) => {
      const low = item.quantity < item.reorderPoint ? " class=\"low\"" : "";
      return `<tr${low} data-sku="${item.sku}"><td>${item.name}</td><td>${item.quantity}</td>` +
        `<td><button data-delta="-1">-</button><button data-delta="1">+</button></td></tr>`;
    });
    this.root.innerHTML = `<table><tbody>${rows.join("")}</tbody></table>`;
  }
}

export class StockSummaryView {
  constructor(private readonly root: HTMLElement, private readonly model: InventoryModel) {
    model.subscribe(() => this.render());
    this.render();
  }

  render(): void {
    const low = this.model.lowStockItems();
    const banner = low.length > 0 ? `<p class="warning">${low.length} item(s) below reorder point</p>` : "";
    this.root.innerHTML = `${banner}<p>Total value: ${formatMoney(this.model.totalValueCents())}</p>`;
  }
}
```

控制器解释手势（按钮点击和条形码扫描）并调用模型。它从不进行渲染。

```typescript
export class StockController {
  constructor(
    private readonly model: InventoryModel,
    private readonly reportError: (message: string) => void,
  ) {}

  attachTo(tableRoot: HTMLElement): void {
    tableRoot.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-delta]");
      const row = button?.closest<HTMLTableRowElement>("tr[data-sku]");
      if (!button || !row) return;
      this.adjust(row.dataset.sku!, Number(button.dataset.delta));
    });
  }

  onBarcodeScanned(sku: string, receivedCount: number): void {
    this.adjust(sku, receivedCount);
  }

  private adjust(sku: string, delta: number): void {
    try {
      this.model.adjustQuantity(sku, delta);
    } catch (error) {
      this.reportError(error instanceof Error ? error.message : String(error));
    }
  }
}

// Wiring it together
declare const scanner: { on(event: "scan", handler: (e: { sku: string; count: number }) => void): void };

const model = new InventoryModel([
  { sku: "WID-100", name: "Widget", quantity: 14, reorderPoint: 10, unitCostCents: 250 },
  { sku: "GAD-200", name: "Gadget", quantity: 3, reorderPoint: 5, unitCostCents: 1_800 },
]);
const table = document.querySelector<HTMLElement>("#stock-table")!;
new StockTableView(table, model);
new StockSummaryView(document.querySelector<HTMLElement>("#stock-summary")!, model);

const controller = new StockController(model, (message) => alert(message));
controller.attachTo(table);
scanner.on("scan", ({ sku, count }) => controller.onBarcodeScanned(sku, count));
```

注意缺少了什么。条形码路径从未提到表格或摘要，然而两者都刷新了。规则位于 `InventoryModel` 中，你可以用普通的函数调用来测试它。而第三个视图，一个图表，只需要一个进行订阅的新类；现有的东西都不会改变。

## 何时使用

- 好几个视图必须显示同样的数据并保持一致（一个数据集的表格、图表和摘要）。
- 领域规则足够丰富，以至于你希望在没有用户界面的情况下测试它们。
- 你预计展示会比规则变化得更频繁，或者需要支持不止一种展示（例如桌面和 Web）。
- 同一个意图可以通过好几个输入渠道到达（指针、键盘、扫描器、语音）。
- 你正在构建一个服务器端的 Web 应用，在那里 Web MVC 能自然地映射到请求、控制器动作、模型和渲染出的模板上。

## 何时不使用

- 一个小的、只有单个视图的对话框或脚本，在那里三个角色中的每一个都只会包含几行代码。一个组织良好的组件更清晰。
- 你的视图逻辑很丰富，而你需要测试它：最初的 MVC 把格式化以及诸如“这个按钮是否启用”之类的状态留在了视图之中，而视图很难测试。优先使用[模型-视图-展示器](../模型-视图-展示器/)、[被动视图](../被动视图/)或[展示模型](../展示模型/)。
- 你的框架已经提供了数据绑定或一个根据状态进行渲染的模型。与它对抗以强加经典的控制器会增加繁文缛节；改为遵循[模型-视图-视图模型](../模型-视图-视图模型/)或[模型-视图-更新](../模型-视图-更新/)。
- 模型变化得非常频繁，而视图重绘的代价很高。朴素的“通知一切、重绘一切”可能会很慢；你将需要更细粒度的通知或一种不同的更新策略。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 领域规则可以在没有屏幕的情况下进行测试 | 视图仍然持有难以测试的展示逻辑 |
| 多个视图自动保持一致 | 基于观察者的链条让追踪一个视图为什么重绘变得更难 |
| 新的视图或输入渠道不需要对模型做任何修改 | 对于简单的界面，三个角色增加了间接层 |
| 展示可以在不触及规则的情况下重新设计 | 这个术语被过度使用了；“MVC”在 Smalltalk、Cocoa 和 Web 框架中意味着不同的东西 |
| 为开发者之间的分工提供了清晰的词汇 | 级联的通知可能会导致冗余的或乱序的重绘 |

核心矛盾在于解耦与可追踪性之间。基于观察者的更新正是让好几个视图免费保持同步的原因，而它们也正是让回答“为什么会发生这次重绘，以及按照什么顺序？”变得困难的原因。让模型的通知保持粗粒度和可预测，避免模型在它自己的通知过程中又发出通知，并把复杂的、特定于视图的状态推到一个单独的展示对象中，而不是放进视图里。

## 实现要点

- **知道你说的是哪一种 MVC。** 在 Smalltalk MVC 中，视图直接观察模型。在 Apple 的 Cocoa MVC 中，控制器在模型和视图之间进行协调，而视图不观察模型。在 Web MVC 中，“视图”是一个每个请求渲染一次的模板，所以根本没有观察；控制器为每一个请求挑选一个模型和一个视图，常常位于一个[前端控制器](../前端控制器/)或[页面控制器](../页面控制器/)之后。在设计讨论中说明你使用的是哪一种变体。
- **让模型保持无知。** 如果模型导入了一个视图类型、一个 DOM 类型或一个格式化库，分离就已经泄漏了。
- **取消订阅。** 观察一个长期存在的模型的视图，在它们被销毁时必须移除它们的监听者，否则你就会泄漏内存，并重绘看不见的视图。
- **不要让控制器进行渲染。** 一旦一个控制器在调用模型之后又写入一个控件，你就有了两条更新路径，而它们将会不一致。
- **批量发送通知**，当一个操作改变了许多项时，使视图每个用户动作只重绘一次，而不是每一项都重绘一次。
- **测试。** 用普通的单元测试来测试模型。用一个真实的模型和一个伪造的输入源来测试控制器。让视图保持足够薄，使少数几个端到端测试就能覆盖它们。

## 已知应用

- 施乐帕洛阿尔托研究中心的 Smalltalk-80，这个模式最初被应用的地方，以及它的后代，例如 VisualWorks。
- Apple 的 Cocoa 和 Cocoa Touch 框架，它们记录了自己的、由控制器进行协调的 MVC 变体。
- 服务器端的 Web 框架：Ruby on Rails、ASP.NET Core MVC 和 Spring Web MVC。Django 遵循同样的分离，但把它的变体称为“MTV”（模型、模板、视图）。

## 相关模式

- [观察者模式](../观察者模式/)：视图得知模型发生了变化的机制。
- [模型-视图-展示器](../模型-视图-展示器/)：用一个也处理展示逻辑、并通过一个接口与视图交谈的展示器取代控制器。
- [模型-视图-视图模型](../模型-视图-视图模型/)：对于带有数据绑定的框架，用一个可绑定的视图模型取代控制器和视图逻辑。
- [模型-视图-更新](../模型-视图-更新/)：用不可变的状态、消息和一个纯的更新函数取代可变的模型和观察者。
- [表示-抽象-控制](../表示-抽象-控制/)：把一个界面组织为一个由相互协作的代理组成的层次结构，每一个代理都有它自己的表示和控制。
- [前端控制器](../前端控制器/)和[页面控制器](../页面控制器/)：Web MVC 背后的输入控制器模式。
- [模板视图](../模板视图/)：渲染一个 Web MVC 视图的通常方式。
- [关注点分离](../关注点分离/)：MVC 应用于交互式软件的原则。

## 参考文献与延伸阅读

- Trygve Reenskaug，“Thing-Model-View-Editor: an Example from a planningsystem”和“Models-Views-Controllers”，Xerox PARC 技术备忘录，1979 年。最初的描述。
- Glenn E. Krasner 和 Stephen T. Pope，“A Cookbook for Using the Model-View-Controller User Interface Paradigm in Smalltalk-80”，*Journal of Object-Oriented Programming*，1(3)，1988 年。
- Frank Buschmann、Regine Meunier、Hans Rohnert、Peter Sommerlad 和 Michael Stal，*Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*，Wiley，1996 年。<https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1+A+System+of+Patterns-p-9780471958697>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。第 1.2 节用 MVC 来引出 Observer、Composite 和 Strategy。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。<https://martinfowler.com/eaaCatalog/modelViewController.html>
- Martin Fowler，“GUI Architectures”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/uiArchs.html>
- Apple，“Model-View-Controller”，Cocoa Core Competencies（已归档）。<https://developer.apple.com/library/archive/documentation/General/Conceptual/DevPedia-CocoaCore/MVC.html>
- Microsoft，“Overview of ASP.NET Core MVC”，Microsoft Learn。<https://learn.microsoft.com/en-us/aspnet/core/mvc/overview>
- Wikipedia，“Model–view–controller”。<https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93controller>
