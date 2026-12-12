---
title: 容器组件与展示组件
slug: 容器组件与展示组件
category: user-interface
kind: pattern
summary: 把 UI 组件拆分为只渲染它们通过 props 接收到的东西的展示组件，以及获取数据、持有状态并把它向下传递的容器组件。
aliases:
  - 聪明组件与笨组件
  - 有状态组件与无状态组件
  - Smart and Dumb Components
  - Stateful and Stateless Components
tags:
  - react
  - components
  - separation-of-concerns
  - front-end
related:
  - 高阶组件
  - 渲染属性
  - 提供者模式
  - flux
  - 被动视图
  - 展示模型
  - 关注点分离
  - 原子设计
---
# 容器组件与展示组件

## 概要

容器与展示的拆分把 UI 组件划分为两个角色。展示组件决定事物看起来是什么样子：它们通过 props 接收数据和回调并渲染标记，对数据来自哪里一无所知。容器组件决定事物如何运作：它们获取数据、订阅存储、持有状态，并把结果传递给展示组件。Dan Abramov 在 2015 年为 React 普及了这种拆分，后来又指出，hooks 让严格的拆分在大多数代码中变得不再必要，尽管其背后的思想仍然有回报。

## 别名

聪明组件与笨组件（Smart and Dumb Components）、有状态组件与无状态组件（Stateful and Stateless Components）、胖组件与瘦组件（Fat and Skinny Components），以及屏幕与组件（Screen and Component）。其背后的思想是在组件边界上应用的[关注点分离](https://en.wikipedia.org/wiki/Separation_of_concerns)。

## 意图

让渲染逻辑不包含数据访问和副作用，使一个 UI 的视觉部分可以被隔离地复用、预览和测试，而数据逻辑可以在不触及标记的情况下改变。

## 问题

考虑一个客户账户区域中的订单历史页面。第一个版本是一个组件。它从路由器中读取用户的 ID，在一个副作用中调用 `fetch("/api/orders?customer=...")`，在状态中保存 `loading`、`error`、`orders` 和 `statusFilter`，通过调用 API 并重新获取来处理一个“取消订单”按钮，并渲染一个带有状态徽标、格式化货币和一个空状态的、可过滤的表格。

这个组件能够工作，然后在同一个冲刺中来了三个请求。支持团队希望在他们的内部管理工具中使用同一个订单表格，但由一个能返回任何客户订单的不同 API 来提供数据。设计团队希望在组件库中看到这个表格的每一种状态（加载中、空、错误、十个订单、一个已取消的订单），以便他们可以进行审查。而 QA 希望在不模拟 `fetch` 和路由器的情况下，为空状态和货币格式化编写测试。

这些都不容易，因为标记与数据访问焊接在一起。要在组件库中显示这个表格，你必须伪造一个网络。要在管理工具中复用它，你必须复制一份，或者添加一个在组件内部切换两个 API 的 `source` prop。每一个关于表格外观的测试，都会拖进数据如何到达的问题。

## 背景与制约因素

- **同一个视觉元素会以不同的数据来源出现。** 客户视图和管理视图、真实数据和模拟数据、真实环境和预览。
- **设计师和开发者希望看到每一种视觉状态。** 诸如 Storybook 之类的组件库最适合通过 props 接收一切的组件。
- **数据逻辑按照它自己的时间表变化。** 从 REST 迁移到 GraphQL，或者添加缓存，不应当需要编辑标记。
- **渲染测试应当很廉价。** 用 props 渲染一个组件快速而且确定；渲染一个会进行获取的组件则两者都不是。
- **拆分是有代价的。** 在一个就够用的地方有了两个组件和一个 props 接口，还有在没有什么可分离的地方进行拆分的诱惑。
- **Hooks 模糊了界线。** 一个自定义 hook 可以把数据逻辑从一个组件中拉出来，而根本不需要创建第二个组件。

## 解决方案

给每一个组件两项工作中的一项。

- **展示组件。** 关心事物看起来是什么样子。只通过 props 接收数据和回调。最多持有仅属于 UI 的状态（一个下拉菜单是否打开、悬停在哪一行上）。不导入存储、API 客户端、路由器，或者携带应用数据的 context。通常被写成一个普通的函数组件。常常包含其他的展示组件，并在许多地方被复用。
- **容器组件。** 关心事物如何运作。获取数据、订阅存储、读取路由参数、持有应用状态，并定义执行副作用的回调。它自己几乎不渲染任何标记，通常只渲染一个填好了 props 的展示组件。

它们之间的契约是展示组件的 props 接口。那个接口是一个小的、有类型的 API，它准确地说明了视图需要什么。任何满足它的东西，无论是一个容器、一个测试还是一个组件库中的故事，都可以驱动这个视图。

这是一个古老思想的 React 时代形式。Martin Fowler 的[被动视图](../被动视图/)也把逻辑从视图中剥离出来，让它由外部来驱动。区别在于，容器本身就是同一棵树中的一个组件，而不是一个单独的展示器对象，并且展示组件接收的是数据，而不是被 setter 调用戳来戳去。

## 结构

```mermaid
flowchart TD
    Router[Route params] --> C[OrderHistoryContainer]
    API[(Orders API)] <--> C
    C -- "orders, status, onCancel" --> P[OrderTable]
    P --> Row[OrderRow]
    P --> Badge[StatusBadge]
    Story[Gallery story or test] -- "fixed props" --> P
    Admin[AdminOrdersContainer] -- "orders, status, onCancel" --> P
```

容器负责与外部世界的对话：路由参数进来，API 调用出去。它把结果转换为 props，并渲染展示性的 `OrderTable`，后者由更小的展示性部件组合而成。一个组件库中的故事、一个测试，或者一个不同的容器（管理工具的容器）可以通过提供同样的 props 来渲染同一个表格。

## 示例

首先是展示的一侧。它知道订单看起来是什么样子，而对它们来自哪里一无所知。

```tsx
export interface OrderSummary {
  id: string;
  placedAt: string; // ISO 8601
  totalCents: number;
  currency: string;
  status: "pending" | "shipped" | "delivered" | "canceled";
}

export type LoadState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; orders: OrderSummary[] };

export interface OrderTableProps {
  state: LoadState;
  statusFilter: OrderSummary["status"] | "all";
  onStatusFilterChange: (status: OrderTableProps["statusFilter"]) => void;
  onCancel?: (orderId: string) => void; // omitted where canceling is not allowed
  cancelingId?: string;
}

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency }).format(cents / 100);

export function OrderTable({ state, statusFilter, onStatusFilterChange, onCancel, cancelingId }: OrderTableProps) {
  if (state.kind === "loading") return <p role="status">Loading orders...</p>;
  if (state.kind === "error") return <p role="alert">Could not load orders: {state.message}</p>;

  const visible = statusFilter === "all" ? state.orders : state.orders.filter((o) => o.status === statusFilter);

  return (
    <section>
      <label>
        Status{" "}
        <select value={statusFilter} onChange={(e) => onStatusFilterChange(e.target.value as OrderTableProps["statusFilter"])}>
          <option value="all">All</option>
          <option value="pending">Pending</option>
          <option value="shipped">Shipped</option>
          <option value="delivered">Delivered</option>
          <option value="canceled">Canceled</option>
        </select>
      </label>
      {visible.length === 0 ? (
        <p>No orders match this filter.</p>
      ) : (
        <table>
          <thead>
            <tr><th>Order</th><th>Placed</th><th>Total</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {visible.map((order) => (
              <tr key={order.id}>
                <td>{order.id}</td>
                <td>{new Date(order.placedAt).toLocaleDateString("en-US")}</td>
                <td>{money(order.totalCents, order.currency)}</td>
                <td><StatusBadge status={order.status} /></td>
                <td>
                  {onCancel && order.status === "pending" && (
                    <button disabled={cancelingId === order.id} onClick={() => onCancel(order.id)}>
                      {cancelingId === order.id ? "Canceling..." : "Cancel"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function StatusBadge({ status }: { status: OrderSummary["status"] }) {
  return <span className={`badge badge--${status}`}>{status}</span>;
}
```

现在是客户账户页面的容器。它读取路由，与 API 交谈，并拥有状态。它除了表格之外什么也不渲染。

```tsx
import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { OrderTable, type LoadState, type OrderTableProps, type OrderSummary } from "./OrderTable";

export function OrderHistoryContainer() {
  const { customerId } = useParams<{ customerId: string }>();
  const [state, setState] = useState<LoadState>({ kind: "loading" });
  const [statusFilter, setStatusFilter] = useState<OrderTableProps["statusFilter"]>("all");
  const [cancelingId, setCancelingId] = useState<string>();

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const res = await fetch(`/api/customers/${customerId}/orders`, { signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setState({ kind: "ready", orders: (await res.json()) as OrderSummary[] });
    } catch (err) {
      if (!signal?.aborted) setState({ kind: "error", message: (err as Error).message });
    }
  }, [customerId]);

  useEffect(() => {
    const controller = new AbortController();
    setState({ kind: "loading" });
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const cancel = async (orderId: string) => {
    setCancelingId(orderId);
    try {
      await fetch(`/api/orders/${orderId}/cancel`, { method: "POST" });
      await load();
    } finally {
      setCancelingId(undefined);
    }
  };

  return (
    <OrderTable
      state={state}
      statusFilter={statusFilter}
      onStatusFilterChange={setStatusFilter}
      onCancel={cancel}
      cancelingId={cancelingId}
    />
  );
}
```

回报体现在另外两个消费者身上。一个组件库中的故事或一个测试用固定的 props、在没有网络的情况下渲染这个表格：

```tsx
import { render, screen } from "@testing-library/react";
import { OrderTable } from "./OrderTable";

test("shows an empty message when the filter matches nothing", () => {
  render(
    <OrderTable
      state={{ kind: "ready", orders: [{ id: "A-1001", placedAt: "2026-03-02T10:00:00Z", totalCents: 4_250, currency: "USD", status: "delivered" }] }}
      statusFilter="pending"
      onStatusFilterChange={() => {}}
    />,
  );
  expect(screen.getByText("No orders match this filter.")).toBeTruthy();
});
```

而管理工具针对一个不同的 API 编写它自己的小容器，省略 `onCancel`，因为客服人员通过另一个工作流来取消订单，并原封不动地复用 `OrderTable`。

使用 hooks 时，你常常可以跳过容器组件，并把它的逻辑移到一个诸如 `useCustomerOrders(customerId)` 之类的自定义 hook 中，它返回 `{ state, cancel, cancelingId }`。然后页面组件调用这个 hook 并渲染 `OrderTable`。分离得以保留；只是那个额外的组件消失了。

## 何时使用

- 一个视觉组件必须渲染来自不止一个来源的数据，例如同一个表格的客户视图和管理视图。
- 你维护着一个组件库或设计系统，需要每一种视觉状态都可以通过 props 重现。
- 渲染测试应当在没有网络模拟、路由器或存储的情况下运行。
- 外观和数据逻辑由不同的人负责，而你希望用一个有类型的 props 接口作为交接。
- 数据层很可能会变化（新的 API、新的缓存、新的存储库），而视觉部分保持不变。

## 何时不使用

- 作为针对每一个组件的一刀切的规则。一个只有单一数据来源的一次性设置面板，从被一分为二中几乎得不到什么好处。
- 当一个自定义 hook 可以承载数据逻辑时。一个 hook 能给你同样的分离，而无需额外的组件。
- 对于都需要同样数据的深层嵌套的消费者。通过许多展示层来传递 props 会造成属性钻取（prop drilling）；在顶部放一个[提供者模式](../提供者模式/)常常更合适。
- 当“容器”只会包含一次单纯的 prop 透传时。那是一个空的层次，而不是一种分离。
- 在服务器组件框架中，在那里服务器组件已经负责获取，而客户端组件已经负责渲染。框架已经替你划好了界线。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 展示组件可以跨越不同的数据来源进行复用 | 每一次拆分都多了一些文件和一个 props 接口 |
| 每一种视觉状态都可以在组件库和测试中通过 props 重现 | 鼓励对那些从不变化的组件进行过早的拆分 |
| 数据逻辑可以在不触及标记的情况下改变 | 容器可能会变成增加间接层的薄透传 |
| Props 接口准确地记录了一个视图需要什么 | 由展示组件组成的深层树会导致属性钻取 |
| 视觉关注点与数据关注点之间有清晰的归属 | Hooks 以更少的结构提供了同样的好处，这让这种拆分显得过时 |

核心矛盾在于分离与繁文缛节之间。一个带有干净 props 接口的展示组件，是你在一个 UI 代码库中所能构建的最可复用的东西之一。但每一次拆分都会增加一个文件和一个接口，而大多数组件始终只有一个数据来源。Abramov 本人在 2019 年写道，他不再默认建议以这种方式拆分组件，因为 hooks 让你可以在没有额外组件的情况下提取逻辑。有用的规则是这个模式背后的那条：在复用或测试能够受益的地方，让渲染代码不包含数据访问，并使用最轻量的那种机制（容器、hook 或[高阶组件](../高阶组件/)）。

## 实现要点

- **在 props 接口处划定界线。** 如果一个组件导入了一个 API 客户端、一个存储或一个路由器 hook，那么无论它的名字怎么说，它都不是展示组件。
- **仅属于 UI 的状态在展示组件中是可以的。** 一个悬停状态或一个打开的菜单并不会让一个组件变得“聪明”。应用数据才会。
- **把加载和错误建模为数据。** 一个诸如 `LoadState` 之类的可辨识联合，让展示组件可以渲染每一种状态，并让故事可以覆盖每一种状态。
- **把可选的能力做成可选的 props。** 省略 `onCancel` 会隐藏取消按钮；这比一个单独的 `canCancel` 标志更干净。
- **当模式是机械性的时候，就生成容器。** React Redux 的 `connect` 是一个[高阶组件](../高阶组件/)，它根据两个映射函数构建一个容器。
- **不要按照角色来命名文件夹。** 把文件分组到 `containers/` 和 `components/` 目录中，会让一个功能散布在整棵树上。把每一个容器放在它所驱动的视图旁边。

## 已知应用

- Dan Abramov 2015 年的文章为 React 命名了这个模式，而它塑造了早期的 Redux 指导原则。
- React Redux 的 `connect` 函数生成容器组件，把存储的状态和派发映射为一个展示组件的 props。
- 诸如 Storybook 之类的组件库依赖于完全通过 props 进行渲染的组件。
- Next.js App Router 和其他 React 服务器组件框架沿着一条类似的界线来划分工作，服务器组件负责获取数据，而客户端组件负责处理交互。

## 相关模式

- [高阶组件](../高阶组件/)：一个生成容器的函数，就像 React Redux 的 `connect` 那样。
- [渲染属性](../渲染属性/)：把一个容器的数据交给任意标记的另一种方式，由调用者选择视图。
- [提供者模式](../提供者模式/)：在树的深处提供共享的数据，减少了容器必须向下传递的 props。
- [Flux](../flux/)：早期的容器所订阅的存储架构。
- [被动视图](../被动视图/)：桌面时代的一个模式，一个没有逻辑的视图由外部驱动。
- [展示模型](../展示模型/)：把视图状态和行为拉到一个单独的模型对象中；容器在组件树内部扮演着类似的角色。
- [关注点分离](../关注点分离/)：这个模式所应用的原则。
- [原子设计](../原子设计/)：一套用于组织展示组件本身的词汇。

## 参考文献与延伸阅读

- Dan Abramov，“Presentational and Container Components”，Medium，2015 年，附有一条 2019 年的更新说明。<https://medium.com/@dan_abramov/smart-and-dumb-components-7ca2f9a7c7d0>
- Lydia Hallie 和 Addy Osmani，“Container/Presentational Pattern”，载于 *Learning Patterns*，patterns.dev。
- React 文档，“Reusing Logic with Custom Hooks”。<https://react.dev/learn/reusing-logic-with-custom-hooks>
- React Redux 文档，“connect()”。<https://react-redux.js.org/api/connect>
- React Redux 文档，“Hooks”。<https://react-redux.js.org/api/hooks>
- Martin Fowler，“GUI Architectures”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/uiArchs.html>
- Wikipedia，“Separation of concerns”。<https://en.wikipedia.org/wiki/Separation_of_concerns>
