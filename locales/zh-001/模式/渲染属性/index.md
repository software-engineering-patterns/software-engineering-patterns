---
title: 渲染属性
slug: 渲染属性
category: user-interface
kind: pattern
summary: 一个组件通过调用一个返回要渲染的标记的函数 prop 来共享它的状态和行为，使调用者决定输出看起来是什么样子。
aliases:
  - 渲染属性函数
  - 作为子元素的函数
  - Render Prop
  - Function as Child
  - Children as a Function
tags:
  - react
  - components
  - composition
  - inversion-of-control
related:
  - 高阶组件
  - 复合组件
  - 容器组件与展示组件
  - 高阶函数
  - 控制反转
  - 模板方法模式
  - 策略模式
  - 闭包
---
# 渲染属性

## 概要

一个渲染属性是一个值为返回 UI 的函数的 prop。一个拥有某种状态或行为（一个计时器、一个鼠标位置、一次获取、一个选择）的组件，用它当前的状态调用那个函数，并渲染返回的任何东西。组件提供逻辑；调用者提供标记。Michael Jackson 在 2017 年普及了这项技术，React 文档后来为它单独开辟了一个页面，而在 hooks 接管了它的大部分用途之前，它一直是高阶组件的主要替代方案。

## 别名

渲染属性（Render Prop）、作为子元素的函数（Function as Child）、作为函数的子元素（Children as a Function）。后两个名称描述的是一种常见的变体，在那里函数作为 `children` 而不是作为一个名为 `render` 的 prop 传递。

## 意图

通过给调用者一个进入渲染过程的函数钩子，在组件之间共享有状态的逻辑，使逻辑得到复用，而调用者保持对输出的完全控制。

## 问题

考虑一个票务网站的结账流程。当一位客户为一场音乐会挑选座位时，座位会被保留十分钟。保留状态出现在三个地方，每一个看起来都不一样。网站页头显示一个小药丸：“座位已保留 8:42”。结账页面显示一个进度条，在少于一分钟时变红，外加一个“需要更多时间？”按钮，可以把保留延长一次。而座位图在保留到期之前什么也不显示，到期时会覆盖一层“你的保留已过期。请重新选择座位。”

这三处都需要同样的逻辑：根据一个由服务器提供的到期时间计算剩余时间，每秒钟走一次，在组件卸载时停止走动，调用延长端点并获取新的到期时间，并且只宣布一次到期。把它写三遍，就会招致三个略有不同的缺陷：一个泄漏了一个定时器，一个因为计算的是走动次数而不是与时钟进行比较而产生漂移，还有一个两次触发了到期回调。

你可以构建一个 `HoldTimer` 组件，为每一种视觉变体提供 props（`variant="pill" | "bar" | "overlay"`），但每一个新的放置位置都意味着又一个变体，以及共享组件内部的又一个分支。你可以编写一个[高阶组件](../高阶组件/) `withHoldTimer`，但那样一来，计时器的值会作为从外部注入的 props 到达，父组件无法轻易地为每个实例传递一个保留 ID，而 `remainingMs` 和 `extend` 这些名称可能会与组件已有的 props 发生冲突。你想要的是共享走动的逻辑，而把每一个像素都留给调用者。

## 背景与制约因素

- **逻辑重复，标记不重复。** 同一个状态机在不同的地方需要非常不同的视觉效果。
- **共享的组件不应当为每一种用途都长出一个变体。** 它内部的每一个新的布局选项都是一个你要永远维护的分支。
- **调用者需要的是值，而不是一个完成的控件。** 他们想要 `remainingMs` 和 `extend` 来构建他们自己的 UI。
- **配置因实例而异。** 每一个保留都有它自己的 ID 和到期时间，它们应当是普通的 props，而不是 HOC 的配置。
- **显式的数据流是有价值的。** 你希望在调用位置就能看到 `remainingMs` 来自哪里。
- **嵌套是有代价的。** 一起使用的好几个渲染属性组件会产生深度缩进的“回调金字塔”式 JSX。

## 解决方案

构建一个拥有逻辑、自己却什么也不渲染的组件。它转而接受一个函数 prop，并用它的状态来调用这个函数。

参与者有：

- **渲染属性组件（逻辑的提供者）**：持有状态、运行副作用，并暴露一个由值和动作组成的、小的、有类型的对象。它的渲染方法返回 `props.children(state)` 或 `props.render(state)`。
- **渲染函数（调用者的标记）**：一个从那个状态对象到 UI 的函数。它通常在调用位置内联编写，作为一个捕获了调用者自己的 props 和状态的[闭包](https://en.wikipedia.org/wiki/Closure_(computer_programming))。
- **状态对象**：两者之间的契约。让它保持小而稳定：调用者绘制时需要的值，加上它可以调用的函数。

这是渲染步骤上的[控制反转](https://en.wikipedia.org/wiki/Inversion_of_control)。共享的组件恰好在一个点上回调到调用者的代码中，“现在渲染这个”，很像一个[模板方法模式](../模板方法模式/)把一个步骤推迟给一个子类，只不过被推迟的步骤是一个在运行时传入的函数，这让它更接近于[策略模式](../策略模式/)。

## 结构

```mermaid
sequenceDiagram
    participant Parent as CheckoutPage
    participant Timer as HoldTimer
    participant Fn as Render function
    Parent->>Timer: render with holdId, expiresAt, children
    loop every second
        Timer->>Timer: recompute remainingMs
        Timer->>Fn: children({ remainingMs, expired, extend })
        Fn-->>Timer: progress bar markup
    end
    Fn->>Timer: extend() on button click
    Timer->>Timer: update expiresAt from server
```

父组件用普通的 props 和一个作为子元素的内联函数来渲染 `HoldTimer`。每一秒钟，计时器重新计算它的状态并调用这个函数，后者返回父组件想要的任何标记。当用户点击“需要更多时间？”时，父组件的标记调用由计时器提供的 `extend`；计时器与服务器交谈并更新它自己的状态，而对这个函数的下一次调用会反映新的到期时间。

## 示例

渲染属性组件拥有所有的计时逻辑。

```tsx
import { useEffect, useRef, useState, type ReactNode } from "react";

export interface HoldState {
  remainingMs: number;
  expired: boolean;
  canExtend: boolean;
  extending: boolean;
  extend: () => Promise<void>;
}

interface HoldTimerProps {
  holdId: string;
  expiresAt: Date;
  onExpire?: () => void;
  children: (hold: HoldState) => ReactNode;
}

export function HoldTimer({ holdId, expiresAt: initialExpiry, onExpire, children }: HoldTimerProps) {
  const [expiresAt, setExpiresAt] = useState(initialExpiry);
  const [now, setNow] = useState(() => Date.now());
  const [extended, setExtended] = useState(false);
  const [extending, setExtending] = useState(false);
  const expiredNotified = useRef(false);

  const remainingMs = Math.max(0, expiresAt.getTime() - now);
  const expired = remainingMs === 0;

  useEffect(() => {
    if (expired) return;
    const id = setInterval(() => setNow(Date.now()), 1_000); // compare with the clock, never count ticks
    return () => clearInterval(id);
  }, [expired]);

  useEffect(() => {
    if (expired && !expiredNotified.current) {
      expiredNotified.current = true;
      onExpire?.();
    }
  }, [expired, onExpire]);

  const extend = async () => {
    if (extended || expired) return;
    setExtending(true);
    try {
      const res = await fetch(`/api/holds/${holdId}/extend`, { method: "POST" });
      if (!res.ok) throw new Error(`Extend failed: HTTP ${res.status}`);
      const body = (await res.json()) as { expiresAt: string };
      setExpiresAt(new Date(body.expiresAt));
      setExtended(true);
    } finally {
      setExtending(false);
    }
  };

  return <>{children({ remainingMs, expired, canExtend: !extended && !expired, extending, extend })}</>;
}

export const formatClock = (ms: number) => {
  const total = Math.ceil(ms / 1_000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};
```

三个调用者，三种外观，一个实现。页头的药丸：

```tsx
export function HeaderHoldPill({ hold }: { hold: { id: string; expiresAt: Date } }) {
  return (
    <HoldTimer holdId={hold.id} expiresAt={hold.expiresAt}>
      {({ remainingMs, expired }) =>
        expired ? null : <span className="pill">Seats held {formatClock(remainingMs)}</span>
      }
    </HoldTimer>
  );
}
```

结账页面，带有一个进度条和延长按钮：

```tsx
const HOLD_MS = 10 * 60 * 1_000;

export function CheckoutHoldBanner({ hold, onExpire }: { hold: { id: string; expiresAt: Date }; onExpire: () => void }) {
  return (
    <HoldTimer holdId={hold.id} expiresAt={hold.expiresAt} onExpire={onExpire}>
      {({ remainingMs, expired, canExtend, extending, extend }) => (
        <div className={remainingMs < 60_000 ? "hold hold--urgent" : "hold"}>
          <progress max={HOLD_MS} value={remainingMs} aria-label="Time left to complete checkout" />
          <span>{expired ? "Hold expired" : `${formatClock(remainingMs)} left`}</span>
          {canExtend && (
            <button onClick={() => void extend()} disabled={extending}>
              {extending ? "Extending..." : "Need more time?"}
            </button>
          )}
        </div>
      )}
    </HoldTimer>
  );
}
```

以及座位图的覆盖层，它只关心到期，并捕获了它自己的 `onReset` prop：

```tsx
export function SeatMapHoldGuard({ hold, onReset, children }: {
  hold: { id: string; expiresAt: Date };
  onReset: () => void;
  children: ReactNode;
}) {
  return (
    <HoldTimer holdId={hold.id} expiresAt={hold.expiresAt}>
      {({ expired }) => (
        <div className="seat-map">
          {children}
          {expired && (
            <div role="alertdialog" className="overlay">
              <p>Your hold expired. Choose seats again.</p>
              <button onClick={onReset}>Start over</button>
            </div>
          )}
        </div>
      )}
    </HoldTimer>
  );
}
```

同样逻辑的自定义 hook 版本，`useHold(holdId, expiresAt)` 返回 `HoldState`，会让每一个调用者写 `const hold = useHold(...)`，并跳过嵌套。在新代码中，这通常是更好的选择。当逻辑需要位于树中时，例如为了渲染一个边界、限定一个 context 的范围，或者被无法调用 hooks 的代码使用，渲染属性的形式仍然有用。

## 何时使用

- 好几个地方需要同样的有状态逻辑，却有着完全不同的标记。
- 调用者应当在调用位置就能看到它使用了哪些值，以及它们来自哪里。
- 共享的逻辑必须位于组件树中，例如为了给渲染出的输出提供 context、测量一个 DOM 节点，或者渲染一个传送门（portal）。
- 你正在编写一个必须支持类组件、或者支持无法使用 hooks 的调用者的库。
- 你希望通过普通的 props、而不是 HOC 工厂参数来进行按实例的配置。

## 何时不使用

- 在一个自定义 hook 可以返回同样状态的函数组件中。一个 hook 避免了额外的组件和嵌套的 JSX。
- 当你会嵌套三个或更多的渲染属性组件时。缩进金字塔会损害可读性；把它们合并到一个 hook 或一个复合组件中。
- 当调用者总是渲染同样的东西时。那样的话，一个带有 props 的普通组件更简单。
- 对于一组共享隐式状态的相关子组件，例如标签页或菜单。[复合组件](../复合组件/)能更自然地表达这一点。
- 在热点路径中，在那里内联函数让一个纯子组件的记忆化失效，而额外的渲染是可以测量出来的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 调用者控制输出的每一个像素 | 嵌套的渲染属性会产生深层的、难以阅读的 JSX |
| 数据流在调用位置是显式的，没有隐藏的被注入的 props | 内联函数在每一次渲染时都是新的，这让子组件上的 `React.memo` 失效 |
| 与叠加的 HOC 不同，没有 prop 名称冲突 | 共享的组件无法轻易地在渲染之外使用，例如在一个事件处理器中 |
| 通过普通的 props 进行按实例的配置 | 现在 hooks 以更少的繁文缛节覆盖了大部分同样的领域 |
| 适用于类组件，并且可以位于树中（边界、传送门、context） | 状态对象的形状是一个你必须保持稳定的 API |

核心矛盾在于灵活性与可读性之间。渲染属性给了调用者完全的控制，并让数据流变得可见，这是相对于[高阶组件](../高阶组件/)的一项真正的改进。但每一个渲染属性都会增加一层缩进和一个闭包，而把好几个组合在一起很快就会变成一座金字塔。Hooks 通过让你可以直接调用逻辑，为函数组件解决了其中的大部分问题。把渲染属性留给那些共享的部分确实需要成为树中一个组件的情况。

## 实现要点

- **选择一种约定。** 要么把 `children` 用作一个函数，要么使用一个名为 `render` 的 prop，并在整个代码库中坚持使用它。`children` 在 JSX 中读起来更好；一个有名字的 prop 允许有好几个渲染插槽，例如 `renderItem` 和 `renderEmpty`。
- **严格地为渲染函数定义类型。** `children: (state: HoldState) => ReactNode` 给了调用者完整的自动补全，并防止他们错误地传入普通的元素。
- **让状态对象保持很小。** 暴露值和动作，而不是内部状态的 setter。契约越小，你修改实现的自由就越大。
- **注意 `PureComponent` 和 `React.memo`。** 一个内联定义的渲染属性在每一次渲染时都是一个新的函数，所以一个被记忆化的渲染属性组件无论如何都会重新渲染。如果这很重要，就只定义一次这个函数。
- **使用时钟，而不是走动的次数。** 任何计时器组件都应当根据 `Date.now()` 重新计算，因为定时器会漂移，并且会在后台标签页中暂停。
- **通过渲染函数进行测试。** 用一个捕获它所收到的状态的函数来渲染组件，然后在伪造的定时器下随着时间的推进，对那个状态进行断言。

## 已知应用

- React 16.3 中引入的 React Context API 暴露了 `<Context.Consumer>`，它接受一个函数作为它的子元素。
- React Router 的版本 4 和 5 在 `<Route>` 上支持 `render` 和 `children` 函数 props。
- Formik 的 `<Formik>` 组件接受一个作为子元素的函数，它接收表单状态和处理器。
- Downshift，一个无障碍的自动补全库，在添加 hooks 之前是围绕一个渲染属性构建的。
- React Motion 和 react-virtualized 使用渲染属性，让调用者绘制动画化的或虚拟化的条目。

## 相关模式

- [高阶组件](../高阶组件/)：另一种 hooks 之前的复用技术；它从外部注入 props，而渲染属性让调用者把它们拉进来。
- [复合组件](../复合组件/)：在好几个相互协作的子组件之间共享隐式的状态，而不是把状态传给一个函数。
- [容器组件与展示组件](../容器组件与展示组件/)：一个渲染属性组件是一个其展示部分在每个调用位置进行选择的容器。
- [高阶函数](../高阶函数/)：一个渲染属性组件是一个接受一个函数的组件。
- [控制反转](../控制反转/)：共享的组件调用调用者的代码，而不是反过来。
- [模板方法模式](../模板方法模式/)和[策略模式](../策略模式/)：“把一个步骤推迟给别人”这一思想基于类的前身。
- [闭包](../闭包/)：渲染函数捕获了调用者的 props，这正是让内联使用如此方便的原因。

## 参考文献与延伸阅读

- React 文档（旧版），“Render Props”。<https://legacy.reactjs.org/docs/render-props.html>
- Michael Jackson，“Use a Render Prop!”，React Training 博客，2017 年。
- React 文档，“Reusing Logic with Custom Hooks”。<https://react.dev/learn/reusing-logic-with-custom-hooks>
- React 文档（旧版），“Introducing Hooks”。<https://legacy.reactjs.org/docs/hooks-intro.html>
- Kent C. Dodds，“Inversion of Control”，kentcdodds.com。<https://kentcdodds.com/blog/inversion-of-control>
- Lydia Hallie 和 Addy Osmani，“Render Props Pattern”，载于 *Learning Patterns*，patterns.dev。
- Formik 文档，“<Formik />”。<https://formik.org/docs/api/formik>
- GitHub 上的 Downshift 仓库。<https://github.com/downshift-js/downshift>
- Wikipedia，“Inversion of control”。<https://en.wikipedia.org/wiki/Inversion_of_control>
