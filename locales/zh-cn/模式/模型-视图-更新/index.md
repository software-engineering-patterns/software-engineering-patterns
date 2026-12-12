---
title: 模型-视图-更新
slug: 模型-视图-更新
category: user-interface
kind: pattern
summary: 把一个界面描述为不可变的状态、一个渲染它的纯视图函数，以及一个把消息转换为下一个状态的纯更新函数，并把副作用作为数据返回。
aliases:
  - MVU
  - Elm 架构
  - The Elm Architecture
  - TEA
tags:
  - user-interface
  - unidirectional-data-flow
  - functional-programming
  - state-management
related:
  - 模型-视图-控制器
  - 模型-视图-视图模型
  - flux
  - 归约器
  - 纯函数
  - 代数数据类型
  - 函数式核心-命令式外壳
  - 事件溯源
---
# 模型-视图-更新

## 概要

模型-视图-更新（MVU）用三个部分来构建一个界面。模型是一个持有所有状态的单一不可变值。视图是一个从那个模型到对屏幕的描述的[纯函数](https://en.wikipedia.org/wiki/Pure_function)。更新函数接受当前的模型和一条消息（发生了的某件事），并返回下一个模型，以及任何要运行的、以数据形式描述的副作用。一个小的运行时把它们连接成一个循环，所以数据只朝一个方向流动。

## 别名

MVU、Elm 架构（The Elm Architecture），或者 TEA，得名于它所诞生的 [Elm 编程语言](https://en.wikipedia.org/wiki/Elm_(programming_language))。其他生态系统中的库（F# 的 Elmish、Go 的 Bubble Tea、Rust 的 Iced）使用同样的名称。

## 意图

让一个界面中的每一次状态变化都是显式的、集中的和可重现的，使屏幕始终是一个值的可预测的函数，并使逻辑可以在不渲染任何东西的情况下进行测试。

## 问题

考虑一个购物车页面。它从一个 API 加载产品，让用户添加商品、修改数量和移除行，并接受一个必须由服务器检查的优惠码。小计、折扣和“免运费”横幅取决于所有这些东西。

用可变对象和观察者来构建，页面一开始能够工作。然后缺陷接踵而至。优惠码检查在用户已经清空了购物车之后才返回，于是折扣出现在了一个空的购物车上。修改一个数量更新了行合计，却没有更新横幅，因为横幅订阅的是一个不同的事件。一份缺陷报告说“做了几件事之后，总额就错了”，而没有人能重现它，因为状态分布在十几个对象之中，每一个都因为响应其他对象而发生了变化。

根本原因在于状态是分散的，而变化从许多方向到来。要回答“现在的状态是什么，它是怎么变成这样的？”，你必须在脑海中重放一张回调之网。

## 背景与制约因素

- **单一事实来源。** 派生的值（小计、折扣、横幅）绝不能彼此不一致。
- **可重现性。** 你希望从一系列用户动作中重现一个缺陷，最好能在一个测试中重放它。
- **异步结果会晚到。** 服务器的响应可能会在用户已经继续操作之后才到达，必须对它们进行有意的处理。
- **副作用很难测试。** 在计算的同时进行获取、存储或记录日志的代码处处都需要模拟对象。
- **从头渲染一切听起来很慢。** 一种朴素的“在每一次变化时重建屏幕”的做法，需要一个高效的渲染器（虚拟 DOM 差异比对、细粒度更新）才能变得实用。
- **繁文缛节随着应用而增长。** 每一次交互都需要一个消息类型，以及更新函数中的一个分支。

## 解决方案

把界面变成一个围绕一个值的循环：

1. 运行时持有当前的**模型**。
2. 它调用 **view(model)** 并渲染结果。视图是纯的：没有状态、不进行获取，只是对要显示什么、以及每一次交互应当产生哪一条**消息**的描述。
3. 当用户进行交互时，运行时派发那条消息。
4. 它调用 **update(message, model)**，后者返回一个新的模型和一个**命令**列表（对副作用的描述，例如“获取产品”或“验证优惠码 SUMMER10”）。
5. 运行时存储新的模型，再次渲染，并执行命令。每一个命令最终都会产生另一条消息，它在第 3 步重新进入循环。

参与者有：

- **模型**：屏幕所需要的一切的一个不可变记录。优先使用能让无效状态无法被表示的类型（一个远程资源是 `loading`、`loaded` 或 `failed`，永远不会是“正在加载并且失败了”）。
- **消息**：屏幕所理解的每一个事件的一个[带标签联合](https://en.wikipedia.org/wiki/Tagged_union)，包括用户动作和副作用的结果。
- **更新**：一个纯函数 `(msg, model) => [model, commands]`。所有的状态转换都位于这里。
- **视图**：一个从模型到界面的虚拟描述的纯函数，交互上附带着消息。
- **命令**：描述一个副作用的数据。更新函数从不执行副作用；它请求运行时去执行。
- **运行时**：负责渲染、派发和运行命令的小型命令式外壳。在 Elm 中，它内置于语言之中；在其他地方，它是一个库或几十行代码。

把它与[模型-视图-视图模型](../模型-视图-视图模型/)进行比较，在那里视图模型是一个带有可观察属性和双向绑定的可变对象。在 MVU 中，没有任何双向的东西：视图只发出消息，而只有更新会产生状态。这与[函数式核心，命令式外壳](../函数式核心-命令式外壳/)是同样的纪律，只是应用于一个用户界面。

## 结构

```mermaid
flowchart LR
    Model[(Model)] -- view --> Html[Virtual view]
    Html -- user interaction --> Msg[Message]
    Msg -- update --> Model
    Msg -- update --> Cmd[Commands]
    Cmd -- runtime performs effect --> Msg
```

箭头只沿着循环朝一个方向前进。视图无法改变模型，而更新函数无法接触屏幕或网络。运行时是唯一进行输入和输出的部分，而这正是让其他一切都可以保持纯粹的原因。

## 示例

购物车的模型、消息和命令。注意优惠码的结果携带了它被检查时所用的那个码，使一个过时的答复可以被识别出来。

```typescript
export interface Product { sku: string; name: string; priceCents: number }
export interface CartLine { sku: string; quantity: number }

type Remote<T> = { status: "loading" } | { status: "loaded"; data: T } | { status: "failed"; error: string };
type Coupon = { code: string; state: "editing" | "checking" } | { code: string; state: "valid"; percentOff: number } | { code: string; state: "invalid" };

export interface Model {
  readonly products: Remote<readonly Product[]>;
  readonly lines: readonly CartLine[];
  readonly coupon: Coupon;
}

export type Msg =
  | { type: "ProductsLoaded"; products: Product[] }
  | { type: "ProductsFailed"; error: string }
  | { type: "AddToCart"; sku: string }
  | { type: "SetQuantity"; sku: string; quantity: number }
  | { type: "CouponTyped"; code: string }
  | { type: "ApplyCoupon" }
  | { type: "CouponChecked"; code: string; percentOff: number | null };

export type Cmd =
  | { type: "FetchProducts" }
  | { type: "CheckCoupon"; code: string };

export const init: [Model, Cmd[]] = [
  { products: { status: "loading" }, lines: [], coupon: { code: "", state: "editing" } },
  [{ type: "FetchProducts" }],
];
```

更新函数就是页面的全部行为。它是纯的，所以每一个用例都是一个一行的测试。

```typescript
export function update(msg: Msg, model: Model): [Model, Cmd[]] {
  switch (msg.type) {
    case "ProductsLoaded":
      return [{ ...model, products: { status: "loaded", data: msg.products } }, []];
    case "ProductsFailed":
      return [{ ...model, products: { status: "failed", error: msg.error } }, []];
    case "AddToCart": {
      const existing = model.lines.find((l) => l.sku === msg.sku);
      const lines = existing
        ? model.lines.map((l) => (l.sku === msg.sku ? { ...l, quantity: l.quantity + 1 } : l))
        : [...model.lines, { sku: msg.sku, quantity: 1 }];
      return [{ ...model, lines }, []];
    }
    case "SetQuantity": {
      const lines = model.lines
        .map((l) => (l.sku === msg.sku ? { ...l, quantity: Math.max(0, Math.floor(msg.quantity)) } : l))
        .filter((l) => l.quantity > 0);
      return [{ ...model, lines }, []];
    }
    case "CouponTyped":
      return [{ ...model, coupon: { code: msg.code.toUpperCase(), state: "editing" } }, []];
    case "ApplyCoupon":
      if (model.coupon.code === "" || model.lines.length === 0) return [model, []];
      return [{ ...model, coupon: { code: model.coupon.code, state: "checking" } }, [{ type: "CheckCoupon", code: model.coupon.code }]];
    case "CouponChecked":
      if (msg.code !== model.coupon.code || model.coupon.state !== "checking") return [model, []]; // stale reply
      return [
        { ...model, coupon: msg.percentOff === null ? { code: msg.code, state: "invalid" } : { code: msg.code, state: "valid", percentOff: msg.percentOff } },
        [],
      ];
  }
}

export function totals(model: Model): { subtotalCents: number; discountCents: number; freeShipping: boolean } {
  const catalog = model.products.status === "loaded" ? model.products.data : [];
  const subtotalCents = model.lines.reduce((sum, line) => {
    const product = catalog.find((p) => p.sku === line.sku);
    return sum + (product ? product.priceCents * line.quantity : 0);
  }, 0);
  const discountCents = model.coupon.state === "valid" ? Math.round((subtotalCents * model.coupon.percentOff) / 100) : 0;
  return { subtotalCents, discountCents, freeShipping: subtotalCents - discountCents >= 50_00 };
}
```

视图把屏幕描述为数据，事件上附带着消息。一个最小的 `h` 辅助函数和运行时代替了 Elm 的虚拟 DOM；一个真实的项目会使用一个高效的差异比对渲染器。

```typescript
type VNode = { tag: string; text?: string; attrs?: Record<string, string>; on?: Partial<Record<"click" | "input", (value: string) => Msg>>; children?: VNode[] };
const h = (tag: string, props: Omit<VNode, "tag" | "children"> = {}, children: VNode[] = []): VNode => ({ tag, ...props, children });
const usd = (cents: number) => (cents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });

export function view(model: Model): VNode {
  if (model.products.status === "loading") return h("p", { text: "Loading products..." });
  if (model.products.status === "failed") return h("p", { text: `Could not load products: ${model.products.error}` });

  const t = totals(model);
  return h("main", {}, [
    h("ul", {}, model.products.data.map((p) =>
      h("li", {}, [h("span", { text: `${p.name} ${usd(p.priceCents)}` }), h("button", { text: "Add", on: { click: () => ({ type: "AddToCart", sku: p.sku }) } })]))),
    h("ul", {}, model.lines.map((line) =>
      h("li", {}, [
        h("span", { text: line.sku }),
        h("input", { attrs: { type: "number", value: String(line.quantity) }, on: { input: (v) => ({ type: "SetQuantity", sku: line.sku, quantity: Number(v) }) } }),
      ]))),
    h("input", { attrs: { value: model.coupon.code, placeholder: "Coupon" }, on: { input: (v) => ({ type: "CouponTyped", code: v }) } }),
    h("button", { text: model.coupon.state === "checking" ? "Checking..." : "Apply", on: { click: () => ({ type: "ApplyCoupon" }) } }),
    ...(model.coupon.state === "invalid" ? [h("p", { text: "That coupon is not valid." })] : []),
    h("p", { text: `Subtotal ${usd(t.subtotalCents)}, discount ${usd(t.discountCents)}` }),
    ...(t.freeShipping ? [h("p", { text: "You qualify for free shipping." })] : []),
  ]);
}
```

运行时是唯一不纯的部分：它渲染、派发，并把命令变成真实的请求。

```typescript
function render(node: VNode, dispatch: (msg: Msg) => void): HTMLElement {
  const el = document.createElement(node.tag);
  if (node.text !== undefined) el.textContent = node.text;
  for (const [name, value] of Object.entries(node.attrs ?? {})) el.setAttribute(name, value);
  if (node.on?.click) { const toMsg = node.on.click; el.addEventListener("click", () => dispatch(toMsg(""))); }
  if (node.on?.input) { const toMsg = node.on.input; el.addEventListener("change", () => dispatch(toMsg((el as HTMLInputElement).value))); }
  for (const child of node.children ?? []) el.append(render(child, dispatch));
  return el;
}

async function perform(cmd: Cmd): Promise<Msg> {
  switch (cmd.type) {
    case "FetchProducts":
      try {
        const res = await fetch("/api/products");
        if (!res.ok) return { type: "ProductsFailed", error: `HTTP ${res.status}` };
        return { type: "ProductsLoaded", products: (await res.json()) as Product[] };
      } catch (e) {
        return { type: "ProductsFailed", error: String(e) };
      }
    case "CheckCoupon": {
      const res = await fetch(`/api/coupons/${encodeURIComponent(cmd.code)}`).catch(() => null);
      const body = res?.ok ? ((await res.json()) as { percentOff: number }) : null;
      return { type: "CouponChecked", code: cmd.code, percentOff: body?.percentOff ?? null };
    }
  }
}

export function start(root: HTMLElement): void {
  let [model, initialCmds] = init;
  const dispatch = (msg: Msg): void => {
    const [next, cmds] = update(msg, model);
    model = next;
    root.replaceChildren(render(view(model), dispatch));
    for (const cmd of cmds) void perform(cmd).then(dispatch);
  };
  root.replaceChildren(render(view(model), dispatch));
  for (const cmd of initialCmds) void perform(cmd).then(dispatch);
}

start(document.getElementById("cart")!);
```

问题陈述中的那个竞争现在成了 `update` 中的一条一行规则：一条针对一个不再处于检查中的码的 `CouponChecked` 消息会被忽略。而它在没有浏览器的情况下就得到了测试：

```typescript
const [checking] = update({ type: "ApplyCoupon" }, { ...init[0], lines: [{ sku: "TEA-01", quantity: 1 }], coupon: { code: "SUMMER10", state: "editing" } });
const [retyped] = update({ type: "CouponTyped", code: "WINTER5" }, checking);
const [after] = update({ type: "CouponChecked", code: "SUMMER10", percentOff: 10 }, retyped);
console.assert(after.coupon.state === "editing" && after.coupon.code === "WINTER5");
```

## 何时使用

- 状态在一个屏幕的许多部分之间共享，而派生的值绝不能彼此不一致。
- 你需要可重现的行为：记录消息、重放会话，或者时间旅行调试。
- 异步结果可能会与用户动作发生竞争，而你希望在一个可见的地方处理这些竞争。
- 你的语言对带标签联合和穷尽匹配有良好的支持（Elm、F#、Rust、TypeScript、Swift）。
- 你的渲染层能够高效地根据状态重新渲染（一个虚拟 DOM、一个差异比对的终端渲染器、一个即时模式的 GUI）。

## 何时不使用

- 你的平台的渲染器是保留模式的、命令式的，并且没有差异比对。在每一条消息时重建控件会很慢，并且会丢失焦点和滚动位置；[模型-视图-视图模型](../模型-视图-视图模型/)或[模型-视图-展示器](../模型-视图-展示器/)更合适。
- 界面大部分是静态的，只有少数几个孤立的交互式控件。局部的组件状态更简单。
- 高频率的更新（拖动手柄、每秒 60 帧的动画），在那里把每一次像素的变化都路由经过一个全局的更新函数是一种浪费。把它们保留在局部状态中。
- 你的团队不熟悉不可变数据和带标签联合，而应用又很小；学习曲线会占据主导。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 单一事实来源；派生的值不可能不一致 | 每一次交互都需要一个消息类型和一个更新分支 |
| 更新和视图是纯的，测试起来轻而易举 | 从头渲染需要一个高效的渲染器 |
| 消息日志让缺陷变得可重现、可调试 | 大型应用需要对模型和消息进行有意的分解 |
| 副作用是显式的，以返回的数据的形式出现 | 局部的、短暂的状态（悬停、焦点）很难进行全局路由 |
| 竞争在一个可见的函数中得到处理 | 如果没有辅助工具，对深层结构进行不可变更新会很冗长 |

核心矛盾在于集中与局部之间。把一切都路由经过一个更新函数，正是让行为变得可预测、可重放的原因，而这也正是让一个大型应用感觉像是一个巨大的 switch 语句的原因。通过嵌套来解决它：按照功能拆分模型和消息，给每一个功能它自己的更新和视图，然后在一个父级中把它们组合起来，同时把真正局部的、短暂的状态（一个打开的下拉菜单）留在渲染层中。

## 实现要点

- **把远程数据建模为一个联合类型。** `loading | loaded | failed` 胜过三个可能相互矛盾的布尔值。
- **让消息成为过去时态的事实或清晰的意图。** `CouponChecked` 和 `AddToCart` 在日志中读起来很好；`SetState` 什么也没告诉你。
- **给异步结果打上标签**，使用任何能标识请求的东西（上面的优惠码，或者一个请求计数器），使过时的答复可以被丢弃。
- **让命令保持为数据。** 一旦更新函数直接调用 `fetch`，你就失去了纯粹性和可测试性。
- **订阅**（定时器、WebSocket 消息、窗口大小变化）是 Elm 中的第三类输入；把它们建模为由运行时注册的消息来源。
- **把更新当作一张表格来测试。** 给定一个模型和一条消息，断言下一个模型和命令。不需要任何模拟对象。
- **使用穷尽的 switch。** 在 TypeScript 的严格模式下，加上一个联合类型的返回值，缺失的用例就是一个编译错误。

## 已知应用

- Elm，这个模式起源的地方，并且由运行时强制执行它。
- Redux，它在文档中把 Elm 列为一个影响来源；一个 Redux 的 reducer 就是一个没有内置命令的更新函数。
- F# 的 Elmish，以及把它应用于移动和桌面应用的 Fabulous。
- Bubble Tea，一个基于 Elm 架构的、用于终端用户界面的 Go 框架。
- Iced，一个受 Elm 启发的 Rust GUI 库。
- Swift 的 The Composable Architecture，它借鉴了 Elm 和 Redux。

## 相关模式

- [归约器](../归约器/)：位于 MVU 的更新函数核心的那个纯的 `(state, action) => state` 函数。
- [Flux](../flux/)：Facebook 带有一个派发器和若干存储的单向架构；MVU 只有一个存储，并且没有单独的派发器。
- [模型-视图-控制器](../模型-视图-控制器/)：带有观察者的可变模型，而不是不可变的状态和消息。
- [模型-视图-视图模型](../模型-视图-视图模型/)：带有双向绑定的可变视图模型；MVU 是严格单向的。
- [函数式核心，命令式外壳](../函数式核心-命令式外壳/)：MVU 所应用的通用设计，以运行时作为外壳。
- [纯函数](../纯函数/)：视图和更新必须是的样子。
- [代数数据类型](../代数数据类型/)：为消息和模型状态定义类型的自然方式。
- [事件溯源](../事件溯源/)：MVU 中的一份消息日志是一个事件存储的小型内存版近亲。

## 参考文献与延伸阅读

- Evan Czaplicki 和贡献者们，“The Elm Architecture”，*An Introduction to Elm*。<https://guide.elm-lang.org/architecture/>
- “Commands and Subscriptions”，*An Introduction to Elm*。<https://guide.elm-lang.org/effects/>
- Evan Czaplicki，“A Farewell to FRP”，elm-lang.org，2016 年。<https://elm-lang.org/news/farewell-to-frp>
- Redux 文档，“Prior Art”。<https://redux.js.org/understanding/history-and-design/prior-art>
- Redux 文档，“Three Principles”。<https://redux.js.org/understanding/thinking-in-redux/three-principles>
- Elmish 文档。<https://elmish.github.io/elmish/>
- Bubble Tea，Charm。<https://github.com/charmbracelet/bubbletea>
- Point-Free，“The Composable Architecture”。<https://github.com/pointfreeco/swift-composable-architecture>
- Wikipedia，“Elm (programming language)”。<https://en.wikipedia.org/wiki/Elm_(programming_language)>
