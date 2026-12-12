---
title: 归约器
slug: 归约器
category: functional
kind: pattern
summary: 把一份数据的下一个状态计算为一个关于当前状态和一个动作的纯函数，使每一次变更都是显式的、可重放的，并且易于测试。
aliases:
  - 归约函数
  - 更新函数
  - 状态转换函数
  - Reducer function
  - Update function
  - State transition function
tags:
  - functional-programming
  - state-management
  - immutability
  - redux
related:
  - 折叠
  - flux
  - 模型-视图-更新
  - 事件溯源
  - 纯函数
  - 有限状态机
  - 代数数据类型
  - 不可变对象
---
# 归约器

## 概要

一个归约器是一个形如 `(state, action) => nextState` 的函数。它接受当前的状态以及对发生了的某件事的一个描述，并返回一个新的状态，而不修改旧的状态，也不触及外部世界。因为它是纯粹的，你可以让一个由动作组成的列表重放经过它，用普通的值测试它，并在一个地方推理每一次状态变更。

## 别名

归约函数（reducer function）、更新函数（update function，Elm 架构所使用的名字）、状态转换函数（state transition function）。在事件溯源的系统中，同一个函数常常被称为 `apply`、`evolve` 或 `when`。

## 意图

把对一份状态的每一次变更集中到一个单一的[纯函数](../纯函数/)之中，它把旧的状态和一个动作映射为新的状态，使状态变更是显式的、有序的、确定性的、可重放的。

## 问题

想象一个仓库管理工具的订单界面。一个订单可以添加和删除商品行、应用一个折扣码、设置一个配送地址，然后它会经历 `draft`、`submitted`、`picking`、`shipped` 和 `canceled`。第一个版本把订单保存在一个可变对象中，而每一个按钮处理器、WebSocket 监听器和重试回调都直接修改它：

```typescript
order.lines.push(line);
order.totalCents += line.unitPriceCents * line.quantity;
if (socketMessage.type === "picked") order.status = "picking";
```

六个月之后，缺陷很难被定位。一个 WebSocket 更新在一个用户编辑一个商品行的时候到达，而总额不再与商品行相符。一个订单显示为 `shipped`，却带有一个挂起的折扣变更。支持人员问“这个订单是怎么进入这个状态的？”，而没有人能说清楚，因为变更分散在十五个文件之中，并且它们都没有留下任何痕迹。测试需要一个假的 DOM、一个假的套接字以及小心的时序控制，因为决定下一个状态的逻辑与对事件做出反应的代码纠缠在一起。

你想要的是一个回答“给定这个订单和这个事件，订单现在是什么？”这个问题的地方，没有隐藏的输入，也没有副作用。

## 背景与制约因素

- **状态变更来自许多来源。** 用户输入、服务器推送、定时器和重试都想要修改同一份数据。
- **顺序很重要。** 在“添加商品行”之前应用“删除商品行”与相反的顺序会给出不同的结果，所以变更必须被排序。
- **你需要解释当前的状态。** 调试、审计和支持都会因为知道是哪些变更产生了它而受益。
- **不变量跨越多个字段。** 总额必须与商品行相符；一个已发货的订单不能接受新的商品行。分散的修改会打破跨字段的规则。
- **测试应当是廉价的。** 改变状态的规则是最值得测试的逻辑，并且不应当需要基础设施。
- **副作用在某个地方是不可避免的。** 你仍然必须调用 API、写入存储并更新界面。
- **复制数据是有代价的。** 返回新的状态而不是修改它，会带来分配以及一些额外的代码。

## 解决方案

把每一次变更描述为一个**动作**：一个普通的数据值，通常是一个带有一个 `type` 字段和一个载荷的对象，例如 `{ type: "lineAdded", line }`。编写一个**归约器**，它接受当前的状态和一个动作，并返回下一个状态。归约器必须是纯粹的：没有 I/O，没有随机性，不读取时钟，不修改它的参数。它所需要的任何东西，例如一个时间戳或一个生成的 ID，都放在动作之中到达。

这个名字来自[折叠](https://en.wikipedia.org/wiki/Fold_(higher-order_function))，许多语言把它称为 `reduce`。归约器恰好就是你会传给 `Array.prototype.reduce` 的那个步骤函数：用归约器在一个初始状态之上折叠一个由动作组成的列表，就会得到最终的状态。这个等同关系是这个模式大部分力量的来源。重放历史、根据一个事件日志重建状态以及时间旅行调试，都是同一个 `reduce` 调用。

参与者有：

- **状态**：一个不可变的值（参见[不可变对象](../不可变对象/)），持有归约器所掌管的一切。
- **动作**：对发生了什么的一个描述，最好被建模为一个[代数数据类型](../代数数据类型/)（在 TypeScript 中是一个可辨识联合），使编译器知道每一种情况。
- **归约器**：纯函数 `(state, action) => state`。通常是一个根据动作类型进行的 `switch`，并委托给小的辅助函数。
- **存储或运行器**（可选）：不纯的外壳，它持有当前的状态，接受被分派的动作，运行归约器，并通知订阅者。在事件溯源的代码中，运行器是一个在被存储的事件之上的循环。
- **效果处理器**（在归约器之外）：与网络、存储或界面打交道的代码，它们对状态变更做出反应，或者分派新的动作。

这种划分是[函数式核心-命令式外壳](../函数式核心-命令式外壳/)的一个小实例：归约器是核心，存储和效果处理器是外壳。

## 结构

```mermaid
flowchart LR
    UI[UI events] --> D[dispatch action]
    WS[Server push] --> D
    T[Timers] --> D
    D --> R["reducer(state, action)"]
    S[(Current state)] --> R
    R --> N[(Next state)]
    N --> S
    N --> V[Subscribers: view, persistence, effects]
    V -.->|may dispatch| D
```

每一个变更的来源都产生一个动作并分派它。运行器把当前的状态和动作传给归约器，把返回的值存储为新的当前状态，并通知订阅者。订阅者进行渲染、持久化或者启动副作用，而它们产生的任何结果都会作为另一个动作返回。因此变更沿着一个方向流动，而归约器是决定状态形态的唯一地方。

## 示例

领域是问题中的那个订单。动作是一个可辨识联合，而状态对状态值使用了一个联合，使归约器可以拒绝非法的状态转换。

```typescript
type OrderStatus = "draft" | "submitted" | "picking" | "shipped" | "canceled";

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface OrderState {
  readonly id: string;
  readonly status: OrderStatus;
  readonly lines: readonly OrderLine[];
  readonly discountPercent: number;
  readonly submittedAt: string | null;
  readonly trackingNumber: string | null;
}

type OrderAction =
  | { type: "lineAdded"; line: OrderLine }
  | { type: "lineRemoved"; sku: string }
  | { type: "discountApplied"; code: string; percent: number }
  | { type: "submitted"; at: string }
  | { type: "pickingStarted" }
  | { type: "shipped"; trackingNumber: string }
  | { type: "canceled"; reason: string };

export const initialOrder = (id: string): OrderState => ({
  id,
  status: "draft",
  lines: [],
  discountPercent: 0,
  submittedAt: null,
  trackingNumber: null,
});

function assertNever(value: never): never {
  throw new Error(`Unhandled action: ${JSON.stringify(value)}`);
}

export function orderReducer(state: OrderState, action: OrderAction): OrderState {
  switch (action.type) {
    case "lineAdded": {
      if (state.status !== "draft") return state;
      const existing = state.lines.find((l) => l.sku === action.line.sku);
      const lines = existing
        ? state.lines.map((l) =>
            l.sku === action.line.sku ? { ...l, quantity: l.quantity + action.line.quantity } : l,
          )
        : [...state.lines, action.line];
      return { ...state, lines };
    }
    case "lineRemoved":
      if (state.status !== "draft") return state;
      return { ...state, lines: state.lines.filter((l) => l.sku !== action.sku) };
    case "discountApplied":
      if (state.status !== "draft") return state;
      return { ...state, discountPercent: Math.min(Math.max(action.percent, 0), 50) };
    case "submitted":
      if (state.status !== "draft" || state.lines.length === 0) return state;
      return { ...state, status: "submitted", submittedAt: action.at };
    case "pickingStarted":
      return state.status === "submitted" ? { ...state, status: "picking" } : state;
    case "shipped":
      return state.status === "picking"
        ? { ...state, status: "shipped", trackingNumber: action.trackingNumber }
        : state;
    case "canceled":
      return state.status === "shipped" ? state : { ...state, status: "canceled" };
    default:
      return assertNever(action);
  }
}

// Derived data is computed from state, never stored beside it.
export const orderTotalCents = (order: OrderState): number => {
  const gross = order.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return Math.round(gross * (1 - order.discountPercent / 100));
};
```

有几个细节很重要。当一个动作不适用时，归约器返回同一个 `state` 引用，这让订阅者可以通过一次廉价的同一性检查跳过工作。`submitted` 的时间戳在动作之中到达，所以归约器从不调用 `Date.now()`。`default` 分支把动作传给 `assertNever`，所以添加一个新的动作类型而不处理它会是一个编译错误。总额是派生出来的，这完全消除了“总额与商品行不符”这一类缺陷。

因为归约器是一个折叠步骤，根据一份被存储的历史重建一个订单只需要一行：

```typescript
const history: OrderAction[] = [
  { type: "lineAdded", line: { sku: "MUG-RED", quantity: 2, unitPriceCents: 1_250 } },
  { type: "lineAdded", line: { sku: "TEA-EARL", quantity: 1, unitPriceCents: 899 } },
  { type: "discountApplied", code: "SPRING10", percent: 10 },
  { type: "submitted", at: "2026-03-14T09:30:00Z" },
  { type: "pickingStarted" },
];

const order = history.reduce(orderReducer, initialOrder("ord-1042"));
console.log(order.status, orderTotalCents(order)); // "picking" 3059
```

对于一个运行中的应用程序，一个小的存储持有当前的值，并在每一次分派时运行归约器。这是不纯的外壳；它大约有二十行，其中没有任何业务规则。

```typescript
type Listener<S> = (state: S, previous: S) => void;

export function createStore<S, A>(reducer: (state: S, action: A) => S, initial: S) {
  let state = initial;
  const listeners = new Set<Listener<S>>();

  return {
    getState: (): S => state,
    dispatch(action: A): void {
      const previous = state;
      state = reducer(state, action);
      if (state !== previous) listeners.forEach((listen) => listen(state, previous));
    },
    subscribe(listener: Listener<S>): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const store = createStore(orderReducer, initialOrder("ord-2001"));

store.subscribe((next, prev) => {
  if (next.status === "submitted" && prev.status === "draft") {
    // Side effect lives outside the reducer.
    void fetch(`/api/orders/${next.id}/submit`, { method: "POST" });
  }
});

store.dispatch({ type: "lineAdded", line: { sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 } });
store.dispatch({ type: "submitted", at: new Date().toISOString() });
store.dispatch({ type: "lineAdded", line: { sku: "MUG-RED", quantity: 1, unitPriceCents: 1_250 } }); // ignored
```

测试规则不需要存储、不需要网络，也不需要时钟：

```typescript
import assert from "node:assert/strict";

const shipped = [
  { type: "lineAdded", line: { sku: "A", quantity: 1, unitPriceCents: 100 } },
  { type: "submitted", at: "2026-01-01T00:00:00Z" },
  { type: "pickingStarted" },
  { type: "shipped", trackingNumber: "1Z999" },
] satisfies OrderAction[];

const finalState = shipped.reduce(orderReducer, initialOrder("t-1"));
assert.equal(finalState.status, "shipped");
assert.equal(orderReducer(finalState, { type: "canceled", reason: "late" }), finalState);
```

随着状态的增长，拆分它。每一个切片得到它自己的归约器，而一个父归约器进行委托，这正是 Redux 的 `combineReducers` 所做的事情：

```typescript
interface WarehouseState { readonly orders: Readonly<Record<string, OrderState>> }
type WarehouseAction = { type: "order"; orderId: string; action: OrderAction };

function warehouseReducer(state: WarehouseState, wa: WarehouseAction): WarehouseState {
  const current = state.orders[wa.orderId] ?? initialOrder(wa.orderId);
  const next = orderReducer(current, wa.action);
  return next === current ? state : { ...state, orders: { ...state.orders, [wa.orderId]: next } };
}
```

## 何时使用

- 好几个来源（用户输入、服务器推送、定时器）修改同一份状态，而你需要一个权威的地方来存放规则。
- 你需要解释、审计或重放状态是如何达到的，例如根据一份被记录下来的动作日志重现一个缺陷。
- 状态有着跨越多个字段的不变量，或者有着一个带有合法与非法状态转换的生命周期。
- 你使用[事件溯源](../事件溯源/)，并需要根据一个聚合或一个投影的事件重建它。
- 你构建一个带有单向数据流的用户界面，例如 [Flux](../flux/)、Redux、React 的 `useReducer` 或者[模型-视图-更新](../模型-视图-更新/)。
- 你希望最重要的逻辑被在普通值上运行的、快速的、确定性的单元测试所覆盖。

## 何时不使用

- 状态是局部的并且微不足道，例如一个单一的开关或者一个文本字段。一个普通的变量或者 `useState` 比一个动作类型和一个 switch 更清晰。
- 大部分工作是副作用（调用 API、流式传输文件），而状态逻辑很少。一个归约器会是一个空洞的直通，而真正的复杂性会存在于别处。
- 状态非常大，并且以高频率变化，例如一个物理模拟或一个大型的可编辑网格，在那里每一次变更都进行复制，可以测量出来是太慢的，而结构共享库也无法弥补这个差距。
- 团队会把每一次微不足道的变更都通过全局动作来传递，产生样板代码以及一个状态的[上帝对象](../上帝对象/)。让归约器的范围限定在确实需要集中规则的数据上。
- 你需要随着对象身份而变化的行为以及被封装的可变状态，这是面向对象的[状态模式](../状态模式/)的主场。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 所有的状态转换都存在于一个纯函数之中，易于阅读和审查 | 每一次变更都需要一个动作类型、一个情况，常常还需要一个辅助函数：比直接修改有更多的繁文缛节 |
| 是确定性的，并且可以很容易地用普通的值进行单元测试 | 没有辅助函数时，对深层结构的不可变更新很冗长 |
| 动作日志使重放、时间旅行调试和审计成为可能 | 复制状态会带来分配；大型的状态需要结构共享 |
| 非法的状态转换可以被集中拒绝，而穷尽性由编译器检查 | 副作用必须被单独设计（中间件、效果、订阅者），这会增加概念 |
| 可组合：切片归约器可以合并成更大的归约器 | 一个单一的全局存储可能会变成一个堆放无关状态的垃圾场 |

核心矛盾在于显式性与直接性之间。编写 `order.lines.push(line)` 比分派一个动作并在一个 switch 中处理它更简短、更直观。只有当改变状态的规则数量众多、在多个来源之间共享，或者需要在事后被解释时，归约器才会带来回报。在这些条件成立的地方使用它，让每一个归约器保持小巧并专注于状态的一个切片，而让简单的局部状态保持为简单的局部状态。

## 实现要点

- **让归约器保持纯粹。** 没有 `fetch`，没有 `Date.now()`，没有 `Math.random()`，没有起作用的日志记录。在动作中传入时间戳和 ID。一个把同一个动作运行两次却得到不同结果的测试，意味着归约器有一个隐藏的输入。
- **永远不要修改。** 为每一条被改变的路径返回新的对象，并为未被改变的路径重用引用。修改传入的状态会破坏同一性检查、被记忆化的选择器以及重放。像 Immer 这样的库让你可以编写看起来像是在修改、却产生不可变结果的代码。
- **把动作命名为事实。** `lineAdded` 和 `submitted` 描述的是发生了什么；由归约器决定那意味着什么。诸如 `addLine` 之类的命令属于归约器之前的地方，在那里进行验证和效果（参见[命令模式](../命令模式/)）。在事件溯源的代码中，这种区分是强制性的：事件是已经发生了的事实，所以归约器不能拒绝它们。
- **决定如何处理无效的动作。** 在一个 UI 存储中，忽略一个不适用的动作（返回 `state`）通常是正确的。在一个领域模型中，在把命令变成事件之前对它们进行验证，并让事件归约器保持为全函数。
- **把状态值建模为一个联合。** 归约器可以自然地与[有限状态机](../有限状态机/)以及[让非法状态无法表示](../让非法状态无法表示/)结合：一个带标签的状态类型让非法的状态转换更难以被表达。
- **派生，而不是重复。** 存储最小的状态，并用选择器函数计算总额、计数和过滤后的列表，如果它们很昂贵，就对它们进行记忆化。
- **在外部处理效果。** 常见的形式有对状态变更做出反应的订阅者（就像示例中那样）、拦截动作的中间件（Redux 的 thunk 和 saga），以及返回 `[state, effects]` 对以供一个运行时执行的归约器（Elm 的 `Cmd`）。最后一种在把效果变成可测试的数据的同时，让归约器保持纯粹。
- **为长长的历史创建快照。** 在每一次加载时重放数千个事件是很慢的。定期保存折叠后的状态，并只重放尾部，就像[快照](../快照/)中所描述的那样。
- **为状态的形态设置版本。** 如果状态或动作日志被持久化，就要规划迁移，因为一份旧的日志经过一个新的归约器重放时，可能会产生意外。

## 已知应用

- Redux，那个 JavaScript 状态容器，是围绕着归约器构建的，并在它的风格指南中记录了纯粹性和不可变性的规则。
- React 为由一个归约器管理的组件状态提供了 `useReducer` 钩子。
- Elm 架构使用一个把一条消息和一个模型映射为一个新模型（以及命令）的 `update` 函数，这是同一个模式，只是效果以数据的形式返回。
- NgRx（用于 Angular）以及 Vuex 的 mutation 遵循同样的模型，而 Redux Toolkit 的 `createSlice` 用 Immer 生成归约器。
- 事件溯源框架通过折叠事件来重建聚合：Axon Framework 使用事件溯源处理器，而在 F# 社区中流行起来的“decider”风格定义了一个恰好具有归约器形态的 `evolve` 函数。
- JavaScript 中的 `Array.prototype.reduce`、Haskell 中的 `foldl` 以及 Rust 中的 `Iterator::fold`，都接受一个归约器作为它们的步骤函数。

## 相关模式

- [折叠](../折叠/)：一般的递归方案；一个归约器是你交给一个折叠的步骤函数，随着时间而不是在一个列表之上被应用。
- [Flux](../flux/)：单向的架构，Redux 把它的存储重新构想为一个单一的归约器，而没有一个单独的分派器。
- [模型-视图-更新](../模型-视图-更新/)：Elm 架构，其中更新函数是一个也可以返回效果的归约器。
- [事件溯源](../事件溯源/)：存储事件而不是状态；当前的状态是在事件流之上被折叠的归约器。
- [纯函数](../纯函数/)：让一个归约器可重放并可测试的那种性质。
- [有限状态机](../有限状态机/)：一个在带标签的状态值之上的归约器就是一个状态转换函数；状态机的视角帮助你列举合法的状态转换。
- [状态模式](../状态模式/)：面向对象的替代方案，其中一个对象通过替换状态对象来改变它自己的行为，而不是由一个函数计算下一个值。
- [命令模式](../命令模式/)：命令请求一次变更，并且可能会被拒绝；归约器应用由此产生的事实。
- [代数数据类型](../代数数据类型/)：为动作和状态标注类型、使编译器检查每一种情况的自然方式。

## 参考文献与延伸阅读

- Redux 文档，“Redux Fundamentals, Part 3: State, Actions, and Reducers”。<https://redux.js.org/tutorials/fundamentals/part-3-state-actions-reducers>
- Redux 文档，“Redux Style Guide”。<https://redux.js.org/style-guide/>
- React 文档，“useReducer”。<https://react.dev/reference/react/useReducer>
- Evan Czaplicki 及贡献者，“The Elm Architecture”，载于 An Introduction to Elm。<https://guide.elm-lang.org/architecture/>
- Graham Hutton，“A tutorial on the universality and expressiveness of fold”，*Journal of Functional Programming*，第 9 卷第 4 期，1999 年。
- Martin Fowler，“Event Sourcing”，martinfowler.com，2005 年。<https://martinfowler.com/eaaDev/EventSourcing.html>
- MDN Web Docs，“Array.prototype.reduce()”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce>
- Gary Bernhardt，“Boundaries”，演讲，2012 年。介绍了归约器所体现的函数式核心、命令式外壳的划分。<https://www.destroyallsoftware.com/talks/boundaries>
- Wikipedia，“Fold (higher-order function)”。<https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
