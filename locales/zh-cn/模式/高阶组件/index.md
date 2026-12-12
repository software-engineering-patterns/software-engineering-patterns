---
title: 高阶组件
slug: 高阶组件
category: user-interface
kind: pattern
summary: 一个接受一个组件并返回一个包裹它的新组件的函数，在不改变原组件的情况下添加数据、行为或检查。
aliases:
  - HOC
  - 组件增强器
  - Component Enhancer
tags:
  - react
  - components
  - composition
  - code-reuse
related:
  - 高阶函数
  - 装饰器模式
  - 渲染属性
  - 容器组件与展示组件
  - 提供者模式
  - 混入
  - 函数组合
---
# 高阶组件

## 概要

高阶组件（HOC）是一个接受一个组件并返回一个新组件的函数。返回的组件渲染原来的组件，通常会注入额外的 props，并且可以在它周围添加行为：读取共享的数据、检查权限、追踪分析数据，或者捕获错误。这个思想是应用于 UI 组件的[高阶函数](https://en.wikipedia.org/wiki/Higher-order_function)。从 2015 年到 2019 年 hooks 出现之前，HOC 是在 React 类组件之间共享逻辑的主要方式，而你仍然会在库和较旧的代码库中遇到它们。

## 别名

HOC、组件增强器（Component Enhancer）、包装组件（Wrapper Component）。有些库把一个经过配置的 HOC 工厂称为一个“增强器”（enhancer）或一个“连接器”（connector）。

## 意图

通过把组件包裹在一个函数中来复用横切的组件逻辑，使逻辑位于一个地方，而被包裹的组件对它们额外的 props 是如何获得的一无所知。

## 问题

考虑一个网上商店的内部支持工具。客服人员可以看到十几个面板：订单查询、发放退款、地址更正、账户备注、欺诈标记。每一个面板都需要同样的三样东西。它需要已登录的客服人员。除非客服人员拥有一项特定的权限，例如 `refunds:issue`，否则它必须隐藏自己，或者显示一条“你没有访问权限”的消息。而且它必须在挂载时发送一个“面板已查看”的分析事件，并以面板名称作为标签。

在第一个版本中，每一个面板都自己做这些事情。每一个都读取会话，用略有不同的代码检查权限，并在它自己的副作用中触发分析事件。然后安全部门要求记录权限拒绝。产品部门要求每一个分析事件上的面板名称遵循一个新的命名方案。十二个面板需要同样的修改，而其中两个改错了。

在类组件时代，没有干净的方式来共享这些东西。React 早期的 `createClass` 混入让好几个来源写入同一个组件的状态和生命周期方法，这造成了名称冲突和隐藏的依赖；React 团队最终发表了“Mixins Considered Harmful”，引导人们远离它。从一个共享的基础面板类继承则把每一个面板都绑定到了一个层次结构上。你想要的是一种方式，能够以声明式的方式只说一次“这个面板需要 `refunds:issue`”，然后让检查、日志记录和会话连接在它周围发生。

## 背景与制约因素

- **同样的关注点出现在许多组件中。** 认证、权限、分析、功能开关和数据订阅横切了各个功能。
- **组件应当保持聚焦。** 一个退款表单应当关于退款，而不是关于会话管道。
- **组合胜过继承。** React 有意地没有提供组件继承的方案，而[混入](https://en.wikipedia.org/wiki/Mixin)被证明是脆弱的。
- **类型安全很重要。** 被注入的 props 必须从外层组件的 prop 类型中消失，否则调用者会被要求提供他们无法提供的 props。
- **包装器在调用位置是不可见的。** HOC 所做的任何事情对渲染这个组件的代码都是隐藏的，这既有帮助，也有坏处。
- **现在有了 hooks。** 在函数组件中，一个自定义 hook 通常能以更少的间接层解决同样的问题。

## 解决方案

编写一个接收一个组件并返回一个新组件的函数。

```text
enhance: (Wrapped: Component<P>) => Component<P minus injected props>
```

参与者有：

- **被包裹的组件**：原来的组件。它声明它所需要的 props，包括 HOC 将会注入的那些，并且对 HOC 一无所知。
- **高阶组件**：这个函数。它定义并返回一个内部组件，后者获取额外的数据（从 context、一个存储或一个订阅中），决定是否以及如何渲染，并用它自己的 props 加上被注入的 props 来渲染被包裹的组件。
- **增强后的组件**：返回的组件。调用者像渲染任何其他组件一样渲染它，只传入 HOC 不提供的那些 props。
- **HOC 工厂**（可选）：一个接受配置并返回一个 HOC 的函数，例如 `withPermission("refunds:issue")`。这让 HOC 可以被配置，然后再被组合。

让 HOC 保持合理的规则直接来自 React 文档：不要修改被包裹的组件、透传无关的 props、为调试设置一个显示名称，并在渲染之外应用 HOC，使组件的身份保持稳定。

HOC 是[装饰器模式](../装饰器模式/)的 UI 形式：它保留接口（一个组件），包裹它的一个实例，并在委托之前或之后添加行为。

## 结构

```mermaid
flowchart LR
    Caller["Caller renders SecureRefundPanel with orderId"] --> U[withCurrentAgent]
    U --> A[withPermission]
    A --> T[withPanelTracking]
    T --> W[RefundPanel]
    Ctx[(Session context)] -.-> U
    Analytics[(Analytics client)] -.-> T
```

每一个 HOC 都在组件周围添加一层。调用者渲染最外层的增强组件，并且只传入 `orderId`。`withCurrentAgent` 读取会话并注入 `agent`。`withPermission` 检查客服人员的权限，并在需要时渲染一条拒绝信息而不是面板。`withPanelTracking` 触发分析事件，而因为它位于权限检查之内，所以它只统计被允许的查看。最内层的 `RefundPanel` 接收 `orderId` 和 `agent` 并渲染表单。

## 示例

会话和分析部分被假定存在于应用的其他地方。

```tsx
import { createContext, useContext, useEffect, type ComponentType } from "react";

export interface Agent {
  id: string;
  name: string;
  permissions: ReadonlySet<string>;
}

export const SessionContext = createContext<Agent | null>(null);
declare const analytics: { track(event: string, properties: Record<string, string>): void };
declare const auditLog: { permissionDenied(agentId: string, permission: string): void };

const nameOf = (c: { displayName?: string; name: string }) => c.displayName || c.name || "Component";
```

第一个 HOC 注入已登录的客服人员。它的输出类型从 props 中移除了 `agent`，所以调用者永远不会被要求提供它。

```tsx
export interface WithAgentProps {
  agent: Agent;
}

export function withCurrentAgent<P extends WithAgentProps>(Wrapped: ComponentType<P>) {
  function WithCurrentAgent(props: Omit<P, keyof WithAgentProps>) {
    const agent = useContext(SessionContext);
    if (!agent) return <p role="alert">Your session has expired. Please sign in again.</p>;
    // TypeScript cannot prove Omit<P, "agent"> & { agent } is P for a generic P, so assert it.
    const full = { ...props, agent } as unknown as P;
    return <Wrapped {...full} />;
  }
  WithCurrentAgent.displayName = `withCurrentAgent(${nameOf(Wrapped)})`;
  return WithCurrentAgent;
}
```

第二个是一个工厂：用一项权限配置它，然后得到一个 HOC。它需要来自它外面那一层的 `agent`，所以它在自己的 props 中保留了 `agent`。

```tsx
export function withPermission(permission: string) {
  return function <P extends WithAgentProps>(Wrapped: ComponentType<P>) {
    function WithPermission(props: P) {
      const allowed = props.agent.permissions.has(permission);
      useEffect(() => {
        if (!allowed) auditLog.permissionDenied(props.agent.id, permission);
      }, [allowed, props.agent.id]);

      if (!allowed) return <p>You need the "{permission}" permission to use this panel.</p>;
      return <Wrapped {...props} />;
    }
    WithPermission.displayName = `withPermission(${permission})(${nameOf(Wrapped)})`;
    return WithPermission;
  };
}

export function withPanelTracking(panelName: string) {
  return function <P extends object>(Wrapped: ComponentType<P>) {
    function WithPanelTracking(props: P) {
      useEffect(() => {
        analytics.track("support_panel_viewed", { panel: panelName });
      }, []);
      return <Wrapped {...props} />;
    }
    WithPanelTracking.displayName = `withPanelTracking(${nameOf(Wrapped)})`;
    return WithPanelTracking;
  };
}
```

被包裹的组件很普通。它声明它所需要的东西，并完成它的那一项工作。

```tsx
interface RefundPanelProps extends WithAgentProps {
  orderId: string;
}

function RefundPanel({ orderId, agent }: RefundPanelProps) {
  const issueRefund = async (form: FormData) => {
    await fetch(`/api/orders/${orderId}/refunds`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        amountCents: Math.round(Number(form.get("amount")) * 100),
        reason: form.get("reason"),
        issuedBy: agent.id,
      }),
    });
  };

  return (
    <form action={issueRefund}>
      <h2>Refund order {orderId}</h2>
      <label>Amount (USD) <input name="amount" type="number" step="0.01" min="0.01" required /></label>
      <label>Reason <textarea name="reason" required /></label>
      <button type="submit">Issue refund as {agent.name}</button>
    </form>
  );
}

// Compose once, at module level, never inside render.
export const SecureRefundPanel = withCurrentAgent(
  withPermission("refunds:issue")(withPanelTracking("refunds")(RefundPanel)),
);

// Usage: the caller supplies only what the HOCs do not.
export function OrderPage({ orderId }: { orderId: string }) {
  return <SecureRefundPanel orderId={orderId} />;
}
```

现在每一个其他的面板都用一行代码就能得到同样的处理，而对权限日志记录的修改只发生在一个函数中。

作为比较，在一个以 hooks 为先的代码库中，同样的行为看起来是这样的。它更短，也更容易定义类型，这就是为什么新代码通常更喜欢它。

```tsx
function useRequiredPermission(permission: string, panelName: string) {
  const agent = useContext(SessionContext);
  const allowed = agent?.permissions.has(permission) ?? false;
  useEffect(() => analytics.track("support_panel_viewed", { panel: panelName }), [panelName]);
  useEffect(() => {
    if (agent && !allowed) auditLog.permissionDenied(agent.id, permission);
  }, [agent, allowed, permission]);
  return { agent, allowed };
}
```

hook 做不到的是从外部决定组件根本不应当渲染。组件必须调用这个 hook，并自己根据 `allowed` 进行分支。这种包裹渲染、而不是向其中输入数据的能力，正是 HOC 仍然有其价值的地方。

## 何时使用

- 你需要包裹渲染本身：在一项权限或功能开关之后保护一个组件、添加一个错误边界，或者换入一个后备内容。
- 你正在处理类组件，它们无法调用 hooks。
- 一个库需要增强它并不拥有的组件，例如通过把它们连接到一个存储，或者注入翻译。
- 同一个经过配置的增强适用于许多组件，而把它表达为 `export default withX(Component)` 读起来很清晰。
- 你希望被包裹的组件保持为 props 的一个纯函数以便于测试，而只在导出时应用增强。

## 何时不使用

- 在新的函数组件代码中，当一个自定义 hook 能提供同样的数据时。Hooks 避免了包装层，并且更容易定义类型。
- 当调用者应当选择用共享的数据渲染什么时。[渲染属性](../渲染属性/)或一个 hook 能给调用者那种控制权；一个 HOC 则替他们做了决定。
- 当你会叠加超过两三个 HOC 时。prop 名称冲突以及组件树中的“包装器地狱”会超过好处。
- 当被注入的 prop 名称可能与组件已经使用的 props 冲突时。HOC 会悄无声息地合并 props。
- 对于许多后代都需要的数据。一个[提供者模式](../提供者模式/)只需共享一次，而不是包裹每一个消费者。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 横切逻辑位于一个函数中 | 被注入的 props 在调用位置是不可见的，所以数据看起来“凭空出现” |
| 同样适用于类组件和函数组件 | 来自不同 HOC 的 props 可能会悄无声息地冲突并相互覆盖 |
| 可以包裹渲染：保护、替换或装饰输出 | 每一个 HOC 都会给组件树和堆栈跟踪增加一层 |
| 被包裹的组件保持简单，可以在没有 HOC 的情况下进行测试 | 在 TypeScript 中正确地为泛型 HOC 定义类型需要 `Omit` 和类型转换 |
| 可以通过工厂进行配置，并通过嵌套进行组合 | 静态方法和 ref 需要额外的工作才能透传 |

核心矛盾在于封装与可见性之间。一个 HOC 完全隐藏了它的机制，而这恰恰是它吸引人的原因：被包裹的组件永远看不到会话或分析客户端。但同样的隐藏让人很难分辨一个 prop 来自哪里，而当三个 HOC 各自注入 props 时，冲突是悄无声息的。Hooks 在 2019 年通过让共享的逻辑在使用之处变得显式，移动了这个平衡。在今天，当你需要控制一个组件是否以及如何渲染、而不仅仅是给它数据时，再求助于 HOC。

## 实现要点

- **永远不要在渲染中调用一个 HOC。** 在一个渲染函数内部写 `const Enhanced = withX(Component)`，会在每一次渲染时创建一个新的组件类型，所以 React 会卸载并重新挂载这棵子树，它的状态就丢失了。
- **不要修改输入。** 给 `Wrapped.prototype` 或它的生命周期方法打补丁，会在两个 HOC 给同一个方法打补丁时出问题。改为进行包裹。
- **设置 `displayName`。** 在 React DevTools 中，`withPermission(refunds:issue)(RefundPanel)` 比一排匿名的包装器容易调试得多。
- **在需要时转发 ref。** 增强组件上的一个 ref 指向的是包装器，而不是内部组件。在较旧的 React 中使用 `forwardRef`，或者在 React 19 中把 `ref` 作为一个普通的 prop 传递。
- **有意识地提升静态成员。** 一个类组件的静态成员不会被复制到包装器上。`hoist-non-react-statics` 包就是为此而存在的。
- **顺序很重要。** HOC 从内向外组合。一个需要 `agent` 的权限检查，必须在注入 `agent` 的那个 HOC 之内应用。一个小的 `compose` 辅助函数（参见[函数组合](../函数组合/)）让顺序变得显式。
- **分别测试各个部分。** 用普通的 props 测试被包裹的组件，并通过包裹一个渲染其 props 的简单组件来测试每一个 HOC。

## 已知应用

- React Redux 的 `connect` 是最著名的 HOC：`connect(mapState, mapDispatch)(Component)` 返回一个订阅了存储的组件。
- 版本 5 及之前的 React Router 提供了 `withRouter` 来注入路由 props。
- 在 hooks 之前的 API 中，Relay 的 `createFragmentContainer` 用组件的数据需求来包裹它们。
- React 自己的 `React.memo` 接受一个组件并返回一个记忆化的组件，它具有 HOC 的形态。
- 许多国际化、主题和分析库在提供 hooks 的同时，也提供了 `withTranslation`、`withTheme` 或 `withTracking` 包装器。

## 相关模式

- [高阶函数](../高阶函数/)：HOC 应用于组件的那个函数式编程思想。
- [装饰器模式](../装饰器模式/)：HOC 所对应的面向对象模式：同样的接口，被包裹的行为。
- [渲染属性](../渲染属性/)：一种替代方案，由调用者提供一个渲染函数，并保持对输出的控制。
- [容器组件与展示组件](../容器组件与展示组件/)：诸如 `connect` 之类的 HOC 会自动生成容器。
- [提供者模式](../提供者模式/)：HOC 常常从一个提供者的 context 中读取，并把值作为 props 注入。
- [混入](../混入/)：React 为了 HOC 而放弃的那种方法。
- [函数组合](../函数组合/)：好几个 HOC 组合成一个增强器的方式。

## 参考文献与延伸阅读

- React 文档（旧版），“Higher-Order Components”。<https://legacy.reactjs.org/docs/higher-order-components.html>
- Dan Abramov，“Mixins Considered Harmful”，React 博客，2016 年 7 月。<https://legacy.reactjs.org/blog/2016/07/13/mixins-considered-harmful.html>
- Sebastian Markbåge，“Higher-order Components”，GitHub Gist。这个思想的一个早期草图。<https://gist.github.com/sebmarkbage/ef0bf1f338a7182b6775>
- React 文档（旧版），“Introducing Hooks”。<https://legacy.reactjs.org/docs/hooks-intro.html>
- React 文档，“Reusing Logic with Custom Hooks”。<https://react.dev/learn/reusing-logic-with-custom-hooks>
- React Redux 文档，“connect()”。<https://react-redux.js.org/api/connect>
- Lydia Hallie 和 Addy Osmani，“HOC Pattern”，载于 *Learning Patterns*，patterns.dev。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。Decorator 模式。
- Wikipedia，“Higher-order function”。<https://en.wikipedia.org/wiki/Higher-order_function>
