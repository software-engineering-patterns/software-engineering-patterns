---
title: 模型-视图-展示器
slug: 模型-视图-展示器
category: user-interface
kind: pattern
summary: 把展示逻辑从视图中移到一个展示器中，展示器响应视图事件、与模型协作，并通过一个接口告诉视图要显示什么。
aliases:
  - MVP
tags:
  - user-interface
  - presentation
  - testability
  - separation-of-concerns
related:
  - 模型-视图-控制器
  - 被动视图
  - 展示模型
  - 模型-视图-视图模型
  - 谦卑对象
  - 观察者模式
  - 测试替身
---
# 模型-视图-展示器

## 概要

模型-视图-展示器（MVP）把一个界面拆分为一个持有领域数据和规则的模型、一个拥有控件的视图，以及一个持有展示逻辑的展示器。视图把用户事件转发给展示器；展示器与模型交谈，然后通过一个由视图实现的接口告诉视图要显示什么。因为展示器只知道那个接口，所以你可以用一个伪造的视图来测试几乎所有的界面行为。

## 别名

MVP。Martin Fowler 在 2006 年把这个模式拆分为两个有名字的变体：[被动视图](../被动视图/)，在那里视图完全没有逻辑；以及监督控制器（Supervising Controller），在那里视图处理简单的数据绑定，而展示器处理其他一切。

## 意图

通过把界面的行为（当用户点击时会发生什么、什么会被启用、什么错误会出现在哪里）从控件代码中移到一个通过狭窄接口驱动视图的普通对象中，让它变得可测试并且独立于工具包。

## 问题

考虑一个后台应用中的订单搜索界面。用户输入一个客户电子邮件或一个订单号，选择一个状态过滤器，然后按下“搜索”。在搜索运行期间，按钮被禁用，并显示一个加载指示器。结果出现在一个带有格式化总额的网格中；一个空的结果显示“没有匹配的订单”；一次网络失败显示一条重试消息。如果用户输入了一个格式错误的订单号，界面会显示一个内联的验证错误，而不调用服务器。

在第一个实现中，所有这一切都位于 GUI 设计器生成的窗体类中。搜索按钮的点击处理器有 80 行长。要测试“一个格式错误的订单号会显示一个验证错误，并且永远不会调用服务器”，你需要实例化真实的窗体，这需要一个真实的窗口环境，然后再模拟一次点击。测试缓慢、不稳定并且数量很少。当团队后来构建同一个界面的 Web 版本时，他们重写了每一条规则，因为没有任何一条是与控件分离开来的。

[模型-视图-控制器](../模型-视图-控制器/)并不能完全解决这个问题。它把领域规则移到了模型中，但这个示例中的逻辑并不是领域逻辑；“在搜索时禁用按钮”是展示逻辑。在经典的 MVC 中，这种逻辑留在视图中，在那里它仍然难以测试。现代的工具包也会自己处理低层次的输入，所以一个用于原始鼠标事件的单独控制器已经没有多少事情可做了。

## 背景与制约因素

- **展示逻辑是真正的逻辑。** 启用、禁用、格式化、验证以及对调用进行排序都会有缺陷，值得拥有测试。
- **控件测试起来代价高昂。** 任何需要一个在线的窗口、浏览器或设备的东西都很缓慢，而许多测试运行器根本无法承载它。
- **工具包会变化。** 同一个界面在它的生命周期中可能需要一个桌面、Web 或移动端的前端。
- **视图仍然必须感觉是原生的。** 你不能把每一次按键都推过一个远程抽象，而不损害响应性。
- **间接层是有代价的。** 每一个界面都多了一个接口和第二个类，而小的界面很少能收回这个代价。

## 解决方案

为每一个界面（或一个界面中的重要部分）引入一个展示器，并给视图一个用界面的术语、而不是控件的术语来表达的接口。

参与者有：

- **模型**：领域对象和服务，例如一个订单搜索服务。它对界面一无所知。
- **视图**：拥有控件的、特定于工具包的类。它实现一个视图接口（`showOrders`、`setSearching`、`showValidationError`），并在用户做了某件事时调用一个展示器方法（`search`）。它不做任何决策。
- **视图接口**：展示器与视图之间的契约。它正是让展示器变得可测试的东西，因为测试会用一个伪造实现来实现它。这是应用于界面的[分离接口](../分离接口/)。
- **展示器**：从视图接收意图、验证输入、调用模型、决定要显示什么，并通过接口把结果推送给视图。它不持有任何控件引用。

流向是一个经过展示器的循环：视图事件、展示器决策、模型调用、展示器决策、视图更新。与 MVC 形成对比，在 MVC 中模型直接通知视图。在 MVP 中，展示器通常位于两者之间，尽管在监督控制器变体中，视图仍然可以自己把简单的字段绑定到模型上。

Mike Potel 在 1996 年为 Taligent 的 C++ 和 Java 编程模型描述了 MVP。Andy Bower 和 Blair McGlashan 在 2000 年为 Dolphin Smalltalk 采用并简化了它，而后来的大多数描述都沿用了那种形式。

## 结构

```mermaid
flowchart LR
    User((User)) -- clicks, types --> View
    View -- forwards intent --> Presenter
    Presenter -- queries, commands --> Model
    Model -- results --> Presenter
    Presenter -- updates through view interface --> IView[[View interface]]
    View -. implements .-> IView
```

视图实现视图接口，并持有对它的展示器的一个引用。展示器持有对接口的一个引用，而从不持有对具体视图的引用。在测试中，接口的一个伪造实现完全替换了真实的视图，所以展示器可以用普通的函数调用来演练。

## 示例

模型这一侧是一个搜索订单的服务。展示器通过一个接口依赖于它，使测试可以替换它。

```typescript
export type OrderStatus = "pending" | "shipped" | "canceled";

export interface OrderSummary {
  orderNumber: string;
  customerEmail: string;
  status: OrderStatus;
  totalCents: number;
  placedAt: Date;
}

export interface OrderSearchService {
  search(query: { text: string; status?: OrderStatus }, signal: AbortSignal): Promise<OrderSummary[]>;
}

export interface OrderRow {
  orderNumber: string;
  customer: string;
  status: string;
  total: string;
  placed: string;
}

export interface OrderSearchView {
  setSearching(searching: boolean): void;
  showValidationError(message: string | null): void;
  showOrders(rows: OrderRow[]): void;
  showEmptyMessage(message: string): void;
  showFailure(message: string): void;
}
```

展示器包含了界面所做的每一个决策。它还会在一次新的搜索开始时取消一次过时的搜索，而这个细节通过真实的控件来测试会非常痛苦。

```typescript
const ORDER_NUMBER = /^ORD-\d{6}$/;
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dates = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export class OrderSearchPresenter {
  private inFlight: AbortController | null = null;

  constructor(private readonly view: OrderSearchView, private readonly service: OrderSearchService) {}

  async search(text: string, status: OrderStatus | "any"): Promise<void> {
    const trimmed = text.trim();
    const looksLikeOrder = trimmed.toUpperCase().startsWith("ORD");
    if (trimmed.length === 0 || (looksLikeOrder && !ORDER_NUMBER.test(trimmed.toUpperCase()))) {
      this.view.showValidationError("Enter a customer email or an order number like ORD-123456.");
      return;
    }
    this.view.showValidationError(null);

    this.inFlight?.abort();
    const controller = new AbortController();
    this.inFlight = controller;
    this.view.setSearching(true);

    try {
      const orders = await this.service.search(
        { text: trimmed, status: status === "any" ? undefined : status },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (orders.length === 0) this.view.showEmptyMessage("No orders match.");
      else this.view.showOrders(orders.map(toRow));
    } catch {
      if (controller.signal.aborted) return;
      this.view.showFailure("Search failed. Check your connection and try again.");
    } finally {
      if (this.inFlight === controller) {
        this.inFlight = null;
        this.view.setSearching(false);
      }
    }
  }
}

function toRow(order: OrderSummary): OrderRow {
  return {
    orderNumber: order.orderNumber,
    customer: order.customerEmail,
    status: order.status[0].toUpperCase() + order.status.slice(1),
    total: currency.format(order.totalCents / 100),
    placed: dates.format(order.placedAt),
  };
}
```

真实的视图是控件与接口之间的一个薄适配器。它转发点击，并渲染它被告知要渲染的东西。

```typescript
export class DomOrderSearchView implements OrderSearchView {
  private readonly presenter: OrderSearchPresenter;

  constructor(private readonly form: HTMLFormElement, service: OrderSearchService) {
    this.presenter = new OrderSearchPresenter(this, service);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(form);
      void this.presenter.search(String(data.get("query") ?? ""), data.get("status") as OrderStatus | "any");
    });
  }

  setSearching(searching: boolean): void {
    this.form.querySelector<HTMLButtonElement>("button[type=submit]")!.disabled = searching;
    this.form.classList.toggle("busy", searching);
  }

  showValidationError(message: string | null): void {
    this.form.querySelector<HTMLElement>(".validation")!.textContent = message ?? "";
  }

  showOrders(rows: OrderRow[]): void {
    const body = this.form.querySelector<HTMLTableSectionElement>("tbody")!;
    body.replaceChildren(
      ...rows.map((row) => {
        const tr = document.createElement("tr");
        for (const value of [row.orderNumber, row.customer, row.status, row.total, row.placed]) {
          tr.append(Object.assign(document.createElement("td"), { textContent: value }));
        }
        return tr;
      }),
    );
  }

  showEmptyMessage(message: string): void {
    this.showOrders([]);
    this.form.querySelector<HTMLElement>(".notice")!.textContent = message;
  }

  showFailure(message: string): void {
    this.form.querySelector<HTMLElement>(".notice")!.textContent = message;
  }
}
```

而这就是回报：一个在几毫秒之内运行完毕、不需要浏览器的测试。

```typescript
class FakeView implements OrderSearchView {
  calls: string[] = [];
  setSearching(searching: boolean) { this.calls.push(`searching:${searching}`); }
  showValidationError(message: string | null) { this.calls.push(`validation:${message ?? ""}`); }
  showOrders(rows: OrderRow[]) { this.calls.push(`orders:${rows.map((r) => r.total).join(",")}`); }
  showEmptyMessage(message: string) { this.calls.push(`empty:${message}`); }
  showFailure(message: string) { this.calls.push(`failure:${message}`); }
}

const neverCalled: OrderSearchService = {
  search: () => { throw new Error("service must not be called"); },
};

const view = new FakeView();
await new OrderSearchPresenter(view, neverCalled).search("ORD-12", "any");
console.assert(view.calls.length === 1 && view.calls[0].startsWith("validation:Enter"));
```

## 何时使用

- 一个界面有有意义的展示逻辑（验证、启用规则、异步调用的排序），而你希望用快速的单元测试来覆盖它。
- 你的工具包没有健壮的数据绑定，或者你不想依赖它（Windows Forms、普通的 DOM、较旧的 Android 视图、许多游戏和嵌入式用户界面）。
- 你可能需要为同样的界面行为支持不止一个前端。
- 不同的人分别负责视觉设计和行为，而一个视图接口能给他们一个干净的接缝。

## 何时不使用

- 你的框架提供了扎实的声明式数据绑定；[模型-视图-视图模型](../模型-视图-视图模型/)需要的胶水代码更少。
- 你的框架根据状态进行渲染（React、Elm、SwiftUI）；[模型-视图-更新](../模型-视图-更新/)或普通的组件比一个命令式的视图接口更自然。
- 界面微不足道（一个确认对话框、一个静态的设置页面）。接口和展示器会比它们所持有的逻辑还要重。
- 你无法抵制让视图接口长出控件形状的方法（`setButton3Color`）的诱惑。到那时，展示器就与布局耦合在一起了，而测试验证的是像素层面的琐事。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 展示逻辑可以用一个伪造的视图来测试 | 每个界面多了一个接口和一个类 |
| 视图变得很薄，特定于工具包的代码被隔离开来 | 命令式的“推送”更新意味着比数据绑定更多的代码 |
| 展示器逻辑可以在不同的工具包之间复用 | 复杂界面的展示器可能会变得很庞大 |
| 从事件到更新的流向清晰而明确 | 很容易模糊展示器逻辑与模型逻辑之间的界线 |
| 适用于任何工具包，无论有没有绑定 | 两种变体（被动视图、监督控制器）会造成命名上的混乱 |

核心矛盾在于视图可以做多少事情。一个直接绑定到模型的视图（监督控制器）代码更少，但未经测试的行为更多。一个什么也不做的视图（被动视图）是完全可测试的，却需要为每一个字段准备一个设置方法。按界面进行选择：让视图绑定那些微不足道的只读字段，而把任何带有条件、格式或顺序的东西移到展示器中。

## 实现要点

- **用用户的词汇来设计视图接口。** `showOrders(rows)` 能在一次重新设计中存活下来；`setGridDataSource(table)` 则不能。
- **把可以直接显示的值交给视图。** 在展示器中格式化日期和金额，让这部分逻辑变得可测试，并让视图保持简单。
- **决定由谁创建谁。** “视图优先”（视图构造它的展示器，就像示例中那样）在桌面工具包中很常见。“展示器优先”（展示器被创建，然后被交给一个视图）适合依赖注入和导航框架。保持一致。
- **防范过时的异步结果。** 一个忽略取消的展示器会欣然地把一次旧搜索的结果渲染在一次新搜索之上。
- **把领域规则保留在模型中。** 如果展示器开始计算折扣，那些规则现在就被困在了一个界面之中。
- **避免展示器之间形成网状结构。** 对于由好几个展示器组成的界面，通过模型、一个事件总线或一个父展示器来进行协调，而不是让展示器去调用彼此的视图。

## 已知应用

- Taligent 的 CommonPoint 应用框架，Mike Potel 在那里描述了这个模式。
- Dolphin Smalltalk，它的用户界面框架是建立在 MVP 之上的。
- Google Web Toolkit（GWT），它的文档为大型应用推荐 MVP。
- 许多 Windows Forms 和 Jetpack 之前的 Android 代码库，在基于绑定的方法成为这些平台上的标准之前，MVP 是让界面变得可测试的常见方式。

## 相关模式

- [被动视图](../被动视图/)：最严格的 MVP 变体，在那里视图不包含任何逻辑，而展示器设置每一个字段。
- [模型-视图-控制器](../模型-视图-控制器/)：前身；MVP 把展示逻辑从视图中移出，并用一个展示器取代了低层次的控制器。
- [展示模型](../展示模型/)：把同样的逻辑保留在一个独立于视图的对象中，但让视图从它那里拉取状态，而不是由它把状态推送过来。
- [模型-视图-视图模型](../模型-视图-视图模型/)：展示模型加上一个绑定框架；不需要视图接口。
- [谦卑对象](../谦卑对象/)：MVP 背后的测试思想；让难以测试的部分（视图）简单到几乎不需要测试。
- [测试替身](../测试替身/)：用来测试展示器的伪造视图。
- [观察者模式](../观察者模式/)：展示器常常借以得知模型变化的方式。

## 参考文献与延伸阅读

- Mike Potel，“MVP: Model-View-Presenter, The Taligent Programming Model for C++ and Java”，Taligent, Inc.，1996 年。
- Andy Bower 和 Blair McGlashan，“Twisting the Triad: The Evolution of the Dolphin Smalltalk MVP Application Framework”，ESUG，2000 年。
- Martin Fowler，“GUI Architectures”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler，“Supervising Controller”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/SupervisingPresenter.html>
- Martin Fowler，“Passive View”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/PassiveScreen.html>
- Martin Fowler，“Retirement note for Model View Presenter Pattern”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/ModelViewPresenter.html>
- Michael Feathers，“The Humble Dialog Box”，Object Mentor，2002 年。
- GWT 项目，“Large scale application development and MVP”。<https://www.gwtproject.org/articles/mvp-architecture.html>
- Wikipedia，“Model–view–presenter”。<https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93presenter>
