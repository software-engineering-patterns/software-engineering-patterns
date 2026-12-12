---
title: 提供者模式
slug: 提供者模式
category: user-interface
kind: pattern
summary: 把一个值放在一棵组件子树的顶部，使任何后代都可以直接读取它，而无需经过中间的每一个组件来传递它。
aliases:
  - 上下文提供者
  - 提供者模式
  - Context Provider
  - Provider Pattern
tags:
  - react
  - state-management
  - dependency-injection
  - front-end
related:
  - 依赖注入
  - 服务定位器模式
  - 全局数据
  - 复合组件
  - flux
  - 观察者模式
  - 线程局部存储
  - 高阶组件
---
# 提供者模式

## 概要

提供者模式让一个值对一棵组件树的整个子树可用。一个提供者组件位于靠近顶部的位置并持有这个值；任何深度的任何后代都可以通过请求它来读取它，而无需中间的组件把它作为 props 传递下去。React 的 Context API 是最著名的实现，而同样的思想也出现在 Vue 的 `provide`/`inject`、Svelte 的 context、Angular 的层次化注入器，以及 Flutter 的 `provider` 包中。它是通过 UI 树进行的、有范围限定的[依赖注入](https://en.wikipedia.org/wiki/Dependency_injection)。

## 别名

上下文提供者（Context Provider）、提供者模式（Provider Pattern）。消费的一侧常常被称为一个“消费者”，而它所解决的问题通常被称为“属性钻取”（prop drilling）。

## 意图

与一棵子树中的许多组件共享数据或服务，而无需让它们穿过中间每一个组件的 props，同时让值的范围限定在那棵子树内，并且可以为测试而替换。

## 问题

考虑一个网店的店面。购物车在许多地方都被需要：页头徽标显示商品数量，产品卡片显示“已在购物车中”和一个添加按钮，迷你购物车抽屉列出商品，结账页面显示总额，而一个位于产品页面深处的推荐轮播会隐藏已经在购物车中的商品。

购物车状态位于 `App` 组件中，而每一个消费者都在下面好几层。于是 `App` 把 `cart` 和 `addToCart` 传给 `Layout`，后者把它们传给 `Header` 和 `Page`。`Page` 把它们传给 `ProductPage`，后者把它们传给 `ProductDetails` 和 `RecommendationsSection`，后者再把它们传给 `Carousel`，后者又把它们传给每一个 `ProductCard`。这些组件中的大多数从不使用购物车。它们转发它，只是因为它们下面的某个东西要用。

这种属性钻取在三个方面造成伤害。每一个中间组件的 props 接口都提到了购物车，所以添加一个新的购物车动作意味着要编辑六个签名。本应可复用的组件（`Carousel`、`Layout`）现在与购物车类型耦合在一起。而把 `RecommendationsSection` 移到另一个页面会让它坏掉，直到有人在新的路径上重建 props 链。

一个模块级的变量，`export const cart = ...`，可以避免这条链，但那样一来每一个测试都共享一个购物车，一个同时渲染两个请求的服务器会把它们的购物车混在一起，而你也无法用一个伪造的购物车来渲染一个预览。你想要的是这样一种东西：对于需要它的组件，它的行为像一个全局变量，却又像一个 prop 那样有范围限定并且可以被替换。

## 背景与制约因素

- **有些数据被广泛而深入地需要。** 当前用户、主题、区域设置、货币、功能开关、购物车、一个数据获取客户端。
- **中间组件不应当关心。** 布局和列表组件应当保持通用，不转发它们从不使用的数据。
- **范围很重要。** 一个测试、一个故事书预览、一个以不同主题渲染的模态框，或者一个服务器请求，都需要它自己的值。
- **全局变量很诱人，也很危险。** 一个模块级的单例很容易触及，却无法按子树进行覆盖。参见[全局数据](../全局数据/)。
- **依赖仍然应当是可见的。** 隐藏的输入让组件更难理解和复用。
- **更新是有代价的。** 当一个被提供的值发生变化时，每一个读取它的组件都会重新渲染。

## 解决方案

创建一个 context 对象，在树中的较高位置渲染一个带有这个值的提供者组件，然后在任何后代中通过一次查找来读取这个值。查找会沿着树向上走，并返回来自最近的提供者的值。

参与者有：

- **Context**：一个有类型的键，它标识一种被提供的值，例如 `CartContext`。它可以为不存在提供者的情况定义一个默认值，但缺少提供者通常是一个缺陷。
- **提供者组件**：拥有或接收这个值，并在它的子元素周围渲染 `<CartContext.Provider value={...}>`。它决定范围：它下面的一切都看到这个值。
- **消费者**：任何读取这个值的后代，在 React 中通过 `useContext`，通常包裹在一个诸如 `useCart()` 之类的自定义 hook 中，后者添加了一项缺少提供者的检查。
- **嵌套的提供者**（可选）：树中较低位置的一个提供者，它为它的子树覆盖这个值，例如一个浅色页面中的一个深色主题区域。

它与本目录中相邻模式的重要区别：

- 与[依赖注入](../依赖注入/)相比，提供者是这样一种依赖注入：“容器”是组件树，而范围是一棵子树。消费者仍然按键来请求依赖，所以消费的一侧看起来更像一次查找，而不是构造函数注入。
- 与[服务定位器模式](../服务定位器模式/)相比，查找不是全局的。它针对最近的祖先进行解析，而这正是让按子树覆盖和隔离的测试成为可能的原因。
- 与[全局数据](../全局数据/)相比，值有一个所有者和一个范围，而你可以通过渲染另一个提供者来替换它。
- 与[线程局部存储](../线程局部存储/)相比，范围是 UI 树中的一个位置，而不是一个执行线程，但动机是相同的：无需逐层传递参数的环境上下文。

## 结构

```mermaid
flowchart TD
    App --> CP["CartProvider (value: cart, actions)"]
    CP --> Layout
    Layout --> Header
    Header --> Badge["CartBadge: useCart()"]
    Layout --> Page
    Page --> ProductPage
    ProductPage --> Recs[RecommendationsSection]
    Recs --> Carousel
    Carousel --> Card["ProductCard: useCart(), useCartActions()"]
    Page --> Checkout["CheckoutSummary: useCart()"]
```

`CartProvider` 把应用包裹一次。`Layout`、`Page`、`ProductPage`、`RecommendationsSection` 和 `Carousel` 对购物车一无所知。三个消费者用 hooks 直接读取它，而当被提供的值发生变化时，React 会重新渲染它们。

## 示例

购物车逻辑是一个[归约器](../归约器/)，所以状态变化是纯的，并且易于测试。提供者拥有这个 reducer，与服务器进行同步，并把状态和动作拆分到两个 context 中，使只进行派发的组件不会在购物车内容变化时重新渲染。

```tsx
import { createContext, useContext, useEffect, useMemo, useReducer, type ReactNode } from "react";

export interface CartLine { sku: string; name: string; unitPriceCents: number; quantity: number }
export interface CartState {
  lines: CartLine[];
  status: "idle" | "syncing" | "error";
  revision: number; // bumped by local edits only, so loading never triggers a save
}

type CartAction =
  | { type: "added"; line: Omit<CartLine, "quantity">; quantity: number }
  | { type: "removed"; sku: string }
  | { type: "loaded"; lines: CartLine[] }
  | { type: "sync-started" }
  | { type: "sync-succeeded" }
  | { type: "sync-failed" };

function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case "added": {
      const existing = state.lines.find((l) => l.sku === action.line.sku);
      const lines = existing
        ? state.lines.map((l) => (l.sku === action.line.sku ? { ...l, quantity: l.quantity + action.quantity } : l))
        : [...state.lines, { ...action.line, quantity: action.quantity }];
      return { ...state, lines, revision: state.revision + 1 };
    }
    case "removed":
      return { ...state, lines: state.lines.filter((l) => l.sku !== action.sku), revision: state.revision + 1 };
    case "loaded":
      return { ...state, lines: action.lines, status: "idle" };
    case "sync-started":
      return { ...state, status: "syncing" };
    case "sync-succeeded":
      return { ...state, status: "idle" };
    case "sync-failed":
      return { ...state, status: "error" };
  }
}

export interface CartActions {
  add: (line: Omit<CartLine, "quantity">, quantity?: number) => void;
  remove: (sku: string) => void;
}

export interface CartApi {
  load(): Promise<CartLine[]>;
  save(lines: CartLine[]): Promise<void>;
}

const CartStateContext = createContext<CartState | null>(null);
const CartActionsContext = createContext<CartActions | null>(null);
```

提供者本身。注意被注入的 `api`，它让提供者很容易在测试和预览中与一个伪造实现一起渲染。

```tsx
export function CartProvider({ api, initial, children }: { api: CartApi; initial?: CartLine[]; children: ReactNode }) {
  const [state, dispatch] = useReducer(cartReducer, { lines: initial ?? [], status: "idle", revision: 0 });

  useEffect(() => {
    if (initial) return;
    let canceled = false;
    api.load().then((lines) => {
      if (!canceled) dispatch({ type: "loaded", lines });
    });
    return () => {
      canceled = true;
    };
  }, [api, initial]);

  useEffect(() => {
    if (state.revision === 0) return; // nothing edited locally yet
    const timer = setTimeout(() => {
      dispatch({ type: "sync-started" });
      api.save(state.lines).then(
        () => dispatch({ type: "sync-succeeded" }),
        () => dispatch({ type: "sync-failed" }),
      );
    }, 500); // debounce rapid clicks into one save
    return () => clearTimeout(timer);
  }, [api, state.revision, state.lines]);

  // dispatch is stable, so this object is created once and consumers of actions never re-render.
  const actions = useMemo<CartActions>(
    () => ({
      add: (line, quantity = 1) => dispatch({ type: "added", line, quantity }),
      remove: (sku) => dispatch({ type: "removed", sku }),
    }),
    [],
  );

  return (
    <CartActionsContext.Provider value={actions}>
      <CartStateContext.Provider value={state}>{children}</CartStateContext.Provider>
    </CartActionsContext.Provider>
  );
}

export function useCart(): CartState & { itemCount: number; subtotalCents: number } {
  const state = useContext(CartStateContext);
  if (!state) throw new Error("useCart must be used inside <CartProvider>");
  const itemCount = state.lines.reduce((n, l) => n + l.quantity, 0);
  const subtotalCents = state.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  return { ...state, itemCount, subtotalCents };
}

export function useCartActions(): CartActions {
  const actions = useContext(CartActionsContext);
  if (!actions) throw new Error("useCartActions must be used inside <CartProvider>");
  return actions;
}
```

树中任何地方的消费者。在 `App` 和这些组件之间，没有任何东西提到购物车。

```tsx
export function CartBadge() {
  const { itemCount, status } = useCart();
  return (
    <a href="/cart" aria-label={`Cart, ${itemCount} items`}>
      Cart ({itemCount}){status === "error" && " - not saved"}
    </a>
  );
}

export function ProductCard({ product }: { product: { sku: string; name: string; priceCents: number } }) {
  const { lines } = useCart();
  const { add } = useCartActions();
  const inCart = lines.some((l) => l.sku === product.sku);
  return (
    <article>
      <h3>{product.name}</h3>
      <button disabled={inCart} onClick={() => add({ sku: product.sku, name: product.name, unitPriceCents: product.priceCents })}>
        {inCart ? "In cart" : "Add to cart"}
      </button>
    </article>
  );
}

const httpCartApi: CartApi = {
  load: async () => (await (await fetch("/api/cart")).json()) as CartLine[],
  save: async (lines) => {
    const res = await fetch("/api/cart", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(lines) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  },
};

export function App({ children }: { children: ReactNode }) {
  return <CartProvider api={httpCartApi}>{children}</CartProvider>;
}
```

而一个测试在它自己的提供者之下渲染同一个消费者，使用一个伪造的 API 和一个已知的购物车。没有模块模拟，测试之间也没有共享的全局状态。

```tsx
import { render, screen } from "@testing-library/react";

test("badge shows the item count from the nearest provider", () => {
  const fakeApi: CartApi = { load: async () => [], save: async () => {} };
  render(
    <CartProvider api={fakeApi} initial={[{ sku: "MUG-01", name: "Mug", unitPriceCents: 1_200, quantity: 3 }]}>
      <CartBadge />
    </CartProvider>,
  );
  expect(screen.getByRole("link", { name: "Cart, 3 items" })).toBeTruthy();
});
```

## 何时使用

- 许多位于不同深度的组件需要同一个值：已登录的用户、主题、区域设置、货币、功能开关，或者一个客户端对象。
- 中间组件是通用的（布局、列表、轮播），不应当转发它们不使用的数据。
- 值必须有范围限定：每个测试、每个预览、每个服务器请求，或者每棵带有嵌套覆盖的子树。
- 你想要把一个服务（一个 API 客户端、一个分析客户端）注入组件中，而不导入一个模块级的单例。
- 你正在构建[复合组件](../复合组件/)，它们的部件通过一个私有的提供者共享状态。

## 何时不使用

- 数据只在下面一两层被需要。普通的 props 更清晰，并让依赖可见。
- 值变化得非常频繁（指针位置、滚动偏移、每一次按键时的一个文本字段），而许多组件读取它。每一次变化都会重新渲染每一个消费者；使用一个带有基于选择器的订阅的存储，或者[信号](../信号/)。
- 你很想把整个应用状态放在一个提供者中。那会以更差的更新性能重新创造一个全局变量；按照关注点进行拆分，或者使用一个专门的存储库。
- 值是真正的常量，没有任何理由按子树或测试而有所不同，例如一个纯的格式化函数。导入它就好。
- 组件组合可以解决钻取问题：从拥有数据的组件中把深层嵌套的元素作为 `children` 传递，中间的组件就永远看不到它。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了穿过不使用数据的组件的属性钻取 | 依赖变得隐式；一个组件的 props 不再列出它所需要的一切 |
| 有范围限定：测试、预览和子树可以提供它们自己的值 | 当值变化时，每一个消费者都会重新渲染，除非你拆分 context 或进行记忆化 |
| 支持嵌套的覆盖，例如在一个区域中使用不同的主题 | 缺少提供者会在运行时而不是编译时失败 |
| 让中间组件保持通用和可复用 | 很容易被过度使用为一个全局状态桶 |
| 注入的服务和复合组件状态的天然归宿 | 根部深层的提供者嵌套（“提供者地狱”）会模糊应用的结构 |

核心矛盾在于便利与显式之间。Props 让每一个依赖都在一个组件的签名中可见，这有助于复用和阅读，但它们迫使每一层都携带它不使用的数据。一个提供者通过让依赖成为环境性的来消除这个负担，而这恰恰是它方便的原因，也恰恰是它容易隐藏太多东西的原因。把提供者用于那些真正横切、并且能从范围限定中受益的值，而对其他一切继续使用 props。

## 实现要点

- **把 `useContext` 包裹在一个自定义 hook 中。** `useCart()` 给出了一个更好的名字、一个在缺少提供者时的清晰错误，以及一个添加派生值的地方。
- **默认为 `null` 并抛出异常。** 一个伪造的默认值会让缺少提供者的情况悄无声息地以错误的数据“工作”。
- **把状态与动作分离开来。** 只进行派发的组件应当订阅一个稳定的动作 context，使它们在状态变化时跳过重新渲染。
- **对值进行记忆化。** 传递 `value={{ state, add }}` 会在提供者的每一次渲染时创建一个新的对象，这会重新渲染每一个消费者，即使什么都没有变化。
- **通过提供者注入服务。** 像 `CartProvider` 那样把 `api` 作为一个 prop 接收，正是让提供者变得可测试的原因。这是位于树的边缘的[依赖注入](../依赖注入/)。
- **组合根部的提供者。** 一个嵌套了主题、认证、查询客户端和购物车提供者的小 `AppProviders` 组件，能让 `App` 保持可读。
- **优先尝试组合。** React 自己的指导原则是，在求助于 context 之前，先尝试把组件作为 `children` 传递，因为这能让数据流保持显式。

## 已知应用

- React 的 Context API（`createContext`、`useContext` 以及提供者组件）是参考实现。
- React Redux 的 `<Provider store={store}>` 和 TanStack Query 的 `QueryClientProvider` 让一个存储或客户端对整棵树可用。
- MUI、Emotion 和 styled-components 中的主题提供者向它们下面的每一个样式化组件提供设计令牌。
- Vue 的 `provide` 和 `inject`、Svelte 的 `setContext` 和 `getContext`，以及 Angular 的层次化依赖注入实现了同样的思想。
- Flutter 的 `provider` 包包裹了 `InheritedWidget`，是 Flutter 应用中状态管理的一个常见选择。

## 相关模式

- [依赖注入](../依赖注入/)：提供者是由组件树来限定范围的依赖注入。
- [服务定位器模式](../服务定位器模式/)：消费者按键进行查找，但提供者针对最近的祖先进行解析，而不是一个全局的注册表。
- [全局数据](../全局数据/)：提供者用一个有范围限定的、可替换的值所取代的那种坏味道，而一个被过度使用的提供者可能会重新创造它。
- [线程局部存储](../线程局部存储/)：范围限定在一个线程而不是一棵子树上的环境上下文。
- [复合组件](../复合组件/)：使用一个私有的提供者在它们的部件之间共享状态。
- [Flux](../flux/)：存储通常通过一个提供者交给树。
- [观察者模式](../观察者模式/)：当被提供的值发生变化时，消费者得到通知的方式。
- [高阶组件](../高阶组件/)：一种读取一个 context 并把它作为 props 注入的较旧方式。

## 参考文献与延伸阅读

- React 文档，“Passing Data Deeply with Context”。<https://react.dev/learn/passing-data-deeply-with-context>
- React 文档，“createContext”。<https://react.dev/reference/react/createContext>
- React 文档，“useContext”。<https://react.dev/reference/react/useContext>
- React 文档，“Scaling Up with Reducer and Context”。<https://react.dev/learn/scaling-up-with-reducer-and-context>
- Lydia Hallie 和 Addy Osmani，“Provider Pattern”，载于 *Learning Patterns*，patterns.dev。
- Kent C. Dodds，“How to use React Context effectively”，kentcdodds.com。<https://kentcdodds.com/blog/how-to-use-react-context-effectively>
- Vue 文档，“Provide / Inject”。<https://vuejs.org/guide/components/provide-inject.html>
- Angular 文档，“Dependency injection”。<https://angular.dev/guide/di>
- Flutter 的 `provider` 包，pub.dev。<https://pub.dev/packages/provider>
- Martin Fowler，“Inversion of Control Containers and the Dependency Injection pattern”，martinfowler.com，2004 年。<https://martinfowler.com/articles/injection.html>
