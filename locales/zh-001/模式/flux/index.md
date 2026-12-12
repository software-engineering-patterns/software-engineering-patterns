---
title: Flux
slug: flux
category: user-interface
kind: pattern
summary: 把对客户端状态的每一次修改都作为一个普通的动作对象，路由经过一个单一的派发器，使数据从动作到存储再到视图，朝一个方向流动。
aliases:
  - Flux 架构
  - 单向数据流
  - Flux Architecture
  - Unidirectional Data Flow
tags:
  - react
  - state-management
  - unidirectional-data-flow
  - front-end
related:
  - 模型-视图-控制器
  - 模型-视图-更新
  - 归约器
  - 观察者模式
  - 命令模式
  - 中介者模式
  - 事件溯源
  - 提供者模式
---
# Flux

## 概要

Flux 是一种面向客户端用户界面的应用架构，在其中状态变化只朝一个方向传递：一个视图或一个服务器响应创建一个动作，一个单一的派发器把这个动作交给每一个存储，存储更新自己，然后视图根据存储重新渲染。视图从不直接写入存储，而存储也从不调用彼此的 setter。Facebook 在 2014 年与 React 一同引入了它，它塑造了此后几乎每一个状态库，其中最明显的是 Redux。

## 别名

Flux 架构（Flux Architecture）。许多人把“[单向数据流](https://en.wikipedia.org/wiki/Unidirectional_data_flow)”用作一个宽泛的同义词，尽管这个说法也涵盖了诸如[模型-视图-更新](../模型-视图-更新/)和 Redux 之类的相关设计。

## 意图

通过把每一次变化都作为对发生了什么的一个普通数据描述，以一个方向、经由一个地方进行汇集，让客户端状态的变化方式变得可预测、可追踪。

## 问题

设想一个网上商店的 Web 客户端。页头中的一个购物车徽标显示商品数量。产品页面显示“仅剩 3 件”。一个迷你购物车抽屉列出带有价格的明细项。一个促销横幅在小计超过 75 美元时显示“已解锁免运费”。

在第一个版本中，每一个控件拥有一个小的模型对象，而模型之间彼此交谈。当你点击“加入购物车”时，产品视图调用 `cartModel.add(item)`。购物车模型更新自己并通知页头。它还调用 `inventoryModel.reserve(sku)`，后者通知产品页面。促销模型监听购物车模型并重新计算横幅，而这有时会回调到购物车中以应用一个折扣行，这又会再次通知页头。

这是大规模的经典双向[模型-视图-控制器](../模型-视图-控制器/)连线方式，它以熟悉的方式出问题。一份缺陷报告说，徽标有时显示 2，而抽屉显示 3。要找出原因，你必须追踪跨越四个模型的一张[观察者](https://en.wikipedia.org/wiki/Observer_pattern)回调之网，而这些回调的顺序取决于谁先订阅。一个触发了一次购物车更新、又触发了另一次促销检查的促销可能会造成循环。没有人能回答“什么变了，以及为什么？”这个简单的问题，因为变化没有名字：它们只是散布在代码中的方法调用。

Facebook 描述的正是它的未读消息计数上的这类麻烦，这个计数在用户已经阅读了他们的消息之后还会不断地重新出现。修复方法并不是一个更聪明的模型。它是一条关于变化可以如何流动的规则。

## 背景与制约因素

- **许多视图依赖于相互重叠的数据。** 购物车数量、小计和库存水平同时出现在好几个地方，并且必须保持一致。
- **变化来自好几个来源。** 用户点击、服务器响应、WebSocket 推送和定时器都会修改状态。
- **级联更新很难推理。** 当模型更新其他模型时，最终的状态取决于回调的顺序。
- **调试需要一段叙述。** 你想要一份由有名字的事件组成的日志，它能解释屏幕是如何到达它当前的状态的。
- **有些状态依赖于其他状态。** 运费取决于购物车小计，所以它的存储必须在购物车存储之后更新。
- **繁文缛节是有代价的。** 现在每一次变化都需要一个动作类型、一次派发和一个处理器。对于一个小表单，这是回报甚微的额外开销。

## 解决方案

把“描述一次变化”与“应用一次变化”分离开来，并迫使每一次变化都经过一个单一的咽喉要道。

参与者有：

- **动作**：一个带有一个 `type` 和一个载荷的普通对象，例如 `{ type: "cart/item-added", sku: "TEE-RED-M", quantity: 1 }`。一个动作描述发生了的某件事。它不持有任何行为。构建动作的辅助函数被称为动作创建器（action creator）。
- **派发器**：单一的枢纽。它接收每一个动作，并以同步的方式、一次一个动作地把它投递给每一个已注册的存储回调。它拒绝在一次派发进行期间开始一次新的派发，这就排除了级联。它还提供了 `waitFor`，使一个存储可以说“在我之前先应用购物车存储的更新”。
- **存储**：持有一个领域（购物车、库存、运费）的状态和逻辑。它向派发器注册一个回调，响应它所关心的动作来更新它自己的状态，并发出一个变化事件。存储只暴露 getter；没有公共的 setter。
- **视图**：根据存储的状态进行渲染，并订阅变化事件。用 Flux 的术语来说，一个顶层的“控制器-视图”从存储中读取数据，并把数据向下传递给子组件。视图响应用户输入来创建动作，但从不直接接触存储。

把它们联系在一起的规则是：数据按照动作、派发器、存储、视图的顺序流动，然后回到动作。没有任何东西向后流动。一个存储不能在它的处理器内部进行派发，而一个视图不能修改一个存储。派发器是一个带有狭窄契约的[中介者模式](../中介者模式/)，而每一个动作都接近于一个[命令模式](../命令模式/)对象，只不过它携带的是一个事实，而不是一条指令。

## 结构

```mermaid
flowchart LR
    V[View] -- user input --> AC[Action creator]
    API[Server response] --> AC
    AC -- action --> D[Dispatcher]
    D -- every action --> S1[CartStore]
    D -- every action --> S2[InventoryStore]
    D -- every action --> S3[ShippingStore]
    S3 -. waitFor .-> S1
    S1 -- change event --> V
    S2 -- change event --> V
    S3 -- change event --> V
```

视图中的一次点击调用一个动作创建器，后者构建一个动作并派发它。派发器用这个动作调用每一个存储注册的回调。运费存储需要新的小计，所以它在计算之前对购物车存储的令牌调用 `waitFor`。每一个发生了变化的存储都会发出一个变化事件，而视图重新读取存储并重新渲染。服务器响应以同样的方式作为动作进入，所以它们与用户输入遵循同样的路径。

## 示例

下面的派发器遵循最初的 Facebook `Dispatcher` 的形态：`register`、`dispatch`、`waitFor`，以及一个防止嵌套派发的保护。

```typescript
type DispatchToken = string;

export class Dispatcher<A> {
  private callbacks = new Map<DispatchToken, (action: A) => void>();
  private pending = new Set<DispatchToken>();
  private handled = new Set<DispatchToken>();
  private current: A | null = null;
  private dispatching = false;
  private nextId = 1;

  register(callback: (action: A) => void): DispatchToken {
    const token = `store_${this.nextId++}`;
    this.callbacks.set(token, callback);
    return token;
  }

  waitFor(tokens: DispatchToken[]): void {
    if (!this.dispatching) throw new Error("waitFor must be called while dispatching");
    for (const token of tokens) {
      if (this.pending.has(token)) {
        if (!this.handled.has(token)) throw new Error(`Circular waitFor on ${token}`);
        continue;
      }
      this.invoke(token);
    }
  }

  dispatch(action: A): void {
    if (this.dispatching) throw new Error("Cannot dispatch in the middle of a dispatch");
    this.dispatching = true;
    this.current = action;
    this.pending.clear();
    this.handled.clear();
    try {
      for (const token of this.callbacks.keys()) {
        if (!this.pending.has(token)) this.invoke(token);
      }
    } finally {
      this.dispatching = false;
      this.current = null;
    }
  }

  private invoke(token: DispatchToken): void {
    this.pending.add(token);
    this.callbacks.get(token)!(this.current as A);
    this.handled.add(token);
  }
}
```

动作是一个可辨识联合，所以每一个存储的 `switch` 都会由编译器进行检查。

```typescript
export type ShopAction =
  | { type: "cart/item-added"; sku: string; unitPriceCents: number; quantity: number }
  | { type: "cart/item-removed"; sku: string }
  | { type: "inventory/loaded"; stock: Record<string, number> }
  | { type: "checkout/completed"; orderId: string };

export const dispatcher = new Dispatcher<ShopAction>();

export const cartActions = {
  addItem(sku: string, unitPriceCents: number, quantity = 1) {
    dispatcher.dispatch({ type: "cart/item-added", sku, unitPriceCents, quantity });
  },
  removeItem(sku: string) {
    dispatcher.dispatch({ type: "cart/item-removed", sku });
  },
};

export async function loadInventory(): Promise<void> {
  const response = await fetch("/api/inventory");
  const stock = (await response.json()) as Record<string, number>;
  dispatcher.dispatch({ type: "inventory/loaded", stock }); // server data enters as an action too
}
```

存储共享一个用于变化通知的小基类。每一个存储都暴露 getter，并注册一个回调。

```typescript
abstract class Store {
  private listeners = new Set<() => void>();
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  protected emitChange(): void {
    for (const listener of this.listeners) listener();
  }
}

interface LineItem { sku: string; unitPriceCents: number; quantity: number }

class CartStore extends Store {
  private items: ReadonlyArray<LineItem> = [];
  readonly token = dispatcher.register((action) => {
    switch (action.type) {
      case "cart/item-added": {
        const existing = this.items.find((i) => i.sku === action.sku);
        this.items = existing
          ? this.items.map((i) => (i.sku === action.sku ? { ...i, quantity: i.quantity + action.quantity } : i))
          : [...this.items, { sku: action.sku, unitPriceCents: action.unitPriceCents, quantity: action.quantity }];
        this.emitChange();
        break;
      }
      case "cart/item-removed":
        this.items = this.items.filter((i) => i.sku !== action.sku);
        this.emitChange();
        break;
      case "checkout/completed":
        this.items = [];
        this.emitChange();
        break;
    }
  });

  getItems = (): ReadonlyArray<LineItem> => this.items;
  getSubtotalCents = (): number => this.items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
}

export const cartStore = new CartStore();

class ShippingStore extends Store {
  private feeCents = 599;
  readonly token = dispatcher.register((action) => {
    if (action.type.startsWith("cart/") || action.type === "checkout/completed") {
      dispatcher.waitFor([cartStore.token]); // read the subtotal only after the cart has updated
      const next = cartStore.getSubtotalCents() >= 7_500 ? 0 : 599;
      if (next !== this.feeCents) {
        this.feeCents = next;
        this.emitChange();
      }
    }
  });

  getFeeCents = (): number => this.feeCents;
}

export const shippingStore = new ShippingStore();
```

一个 React 视图通过 `useSyncExternalStore` 读取存储，它会进行订阅，并在变化时重新渲染。视图只读取状态并调用动作创建器。

```tsx
import { useSyncExternalStore } from "react";

export function MiniCart() {
  const items = useSyncExternalStore(cartStore.subscribe, cartStore.getItems);
  const subtotal = useSyncExternalStore(cartStore.subscribe, cartStore.getSubtotalCents);
  const shipping = useSyncExternalStore(shippingStore.subscribe, shippingStore.getFeeCents);

  return (
    <aside aria-label="Cart">
      <ul>
        {items.map((item) => (
          <li key={item.sku}>
            {item.sku} x {item.quantity}
            <button onClick={() => cartActions.removeItem(item.sku)}>Remove</button>
          </li>
        ))}
      </ul>
      <p>Subtotal: ${(subtotal / 100).toFixed(2)}</p>
      <p>{shipping === 0 ? "Free shipping unlocked" : `Shipping: $${(shipping / 100).toFixed(2)}`}</p>
    </aside>
  );
}
```

注意你从这些繁文缛节中得到了什么。每一次变化都有一个你可以记录的名字。运费永远不可能根据一个过时的小计来计算，因为 `waitFor` 显式地对存储进行了排序，而不是依赖于订阅的顺序。而如果一个存储试图在它的处理器内部进行派发，派发器会立即抛出异常，而不是让一次级联开始。

## 何时使用

- 好几个视图显示相互重叠、必须保持一致的数据，例如计数、总额和状态标志。
- 状态变化来自许多来源（用户输入、服务器推送、轮询），而你希望它们都遵循一条路径。
- 你需要根据一份由有名字的事件组成的日志来回答“屏幕是如何进入这个状态的？”。
- 一个领域中的派生状态依赖于另一个领域，而你希望这种顺序是显式的，而不是偶然的。
- 一个大型团队在同一个客户端上工作，而一种统一的、平淡无奇的变化形态，比局部的巧妙更有价值。

## 何时不使用

- 大部分状态是一个组件局部的，例如一个表单字段或一个打开/关闭的开关。组件状态更简单、更清晰。
- 应用主要是你获取、缓存并显示的服务器数据。一个数据获取缓存库比手写的存储更适合这项工作。
- 你今天正在用 React 从头开始。一个单一存储的[归约器](../归约器/)设计（Redux，或者搭配 context 的 `useReducer`）以更少的机制提供了同样的单向流，而 Facebook 自己的 Flux 库已经被归档了。
- 更新是细粒度的、对性能敏感的，而一个诸如[信号](../信号/)之类的响应式模型会替你追踪依赖。
- 团队很小，界面数量也很少。动作的样板代码会超过调试上的好处。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一次变化都是一个有名字的、可记录的动作 | 样板代码：每一次变化都需要动作类型、创建器和存储处理器 |
| 单一的流动方向消除了更新级联和顺序缺陷 | 间接层让简单的变化需要跨越好几个文件才能理解 |
| `waitFor` 让存储之间的依赖变得显式 | 多个存储仍然需要手工协调；`waitFor` 链可能会变得纠缠不清 |
| 视图成为存储状态的简单函数 | 存储是可变的单例，这让测试和服务器渲染变得复杂 |
| 服务器响应和用户输入遵循同样的路径 | 异步工作流没有标准的归宿；团队会发明他们自己的约定 |

核心矛盾在于可追踪性与直接性之间。Flux 让每一次变化都经过同一道门，使你可以看到它并为它排序，而代价是即使是微不足道的变化也要绕远路。一旦“我不知道这个数字为什么是错的”的代价超过了为每一次变化编写一个动作的代价，这个模式就会产生回报。Redux 收紧了这种权衡，它把许多存储合并为一个，并用一个[纯函数](../纯函数/) reducer 取代了对存储的修改，这消除了对 `waitFor` 的需要，并让时间旅行调试变得实用。

## 实现要点

- **让动作保持为事实。** 用过去时态来命名它们（`item-added`、`checkout-completed`），使它们描述发生了什么。好几个存储可以对一个事实作出反应；一个命令式的“设置购物车数量”动作会把视图与一个存储的内部耦合在一起。
- **在动作创建器中而不是在存储中进行异步工作。** 在创建器中进行获取，然后派发成功或失败的动作。存储保持同步，并且易于测试。
- **永远不要从一个存储处理器中进行派发。** 派发器的保护是有原因的。如果一个存储需要触发后续的工作，就在第一次派发返回之后，在动作创建器中进行。
- **从 getter 返回不可变的快照。** `useSyncExternalStore` 按引用进行比较，所以一个就地修改它的数组的存储不会让视图重新渲染。
- **通过派发来测试存储。** 每个测试创建一个新的派发器，注册存储，派发一系列动作，然后对 getter 进行断言。
- **在派发器上记录日志。** `dispatch` 中的一行代码就能给你一份完整的动作日志，这正是后来 Redux DevTools 产品化的大部分内容。
- **考虑更少的存储。** 许多 Flux 代码库逐渐走向每个界面一个存储或总共只有一个存储，而 Redux 正是这样诞生的。

## 已知应用

- Facebook 在它的 Web 聊天和通知功能中使用了 Flux，并发布了 `flux` 包，其中包含这个示例中所使用的 `Dispatcher`；这个仓库现在已经被归档了。
- Redux 把自己描述为 Flux 的一种演进，并把它列为先前的技术。
- Vuex，Vue 早期的官方状态库，明确地受到了 Flux、Redux 和 Elm 架构的启发。
- NgRx 把一个 Redux 风格的、源自 Flux 的存储带到了 Angular 应用中。

## 相关模式

- [模型-视图-控制器](../模型-视图-控制器/)：Flux 所针对的那个架构；Flux 用单向流取代了双向的模型-视图链接。
- [模型-视图-更新](../模型-视图-更新/)：Elm 架构对单向流的诠释，带有一个单一的模型和一个纯的更新函数。
- [归约器](../归约器/)：Redux 用来代替可变的 Flux 存储的纯函数。
- [观察者模式](../观察者模式/)：存储通知视图发生了变化的方式。
- [中介者模式](../中介者模式/)：派发器是所有存储都通过它来交谈的一个中介者。
- [命令模式](../命令模式/)：动作类似于命令对象，但描述的是事件而不是指令。
- [事件溯源](../事件溯源/)：服务器端的近亲，在那里一份事件日志就是事实来源。
- [提供者模式](../提供者模式/)：在不通过 props 传递的情况下，让存储对一棵 React 树可用的通常方式。

## 参考文献与延伸阅读

- Facebook，“Flux: An Application Architecture for React”，React 博客，2014 年 5 月。<https://legacy.reactjs.org/blog/2014/05/06/flux.html>
- Facebook，Flux 文档，“In-Depth Overview”。<https://facebookarchive.github.io/flux/docs/in-depth-overview>
- Facebook，GitHub 上的 `flux` 仓库（已归档）。<https://github.com/facebookarchive/flux>
- Jing Chen 和 Tom Occhino，“Hacker Way: Rethinking Web App Development at Facebook”，F8 演讲，2014 年。公开介绍 Flux 的那场演讲。
- Redux 文档，“Prior Art”。<https://redux.js.org/understanding/history-and-design/prior-art>
- Redux 文档，“Three Principles”。<https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Evan Czaplicki 和贡献者们，“The Elm Architecture”，An Introduction to Elm。<https://guide.elm-lang.org/architecture/>
- React 文档，“useSyncExternalStore”。<https://react.dev/reference/react/useSyncExternalStore>
- Martin Fowler，“GUI Architectures”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/uiArchs.html>
