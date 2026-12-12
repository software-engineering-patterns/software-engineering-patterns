---
title: 防抖与节流
slug: 防抖与节流
category: user-interface
kind: pattern
summary: 通过在一阵突发事件结束之后运行一次处理器（防抖），或者在它持续期间每个时间间隔最多运行一次处理器（节流），来驯服突发的事件。
aliases:
  - 防抖
  - 客户端节流
  - 限制事件处理器的频率
  - Debouncing
  - Throttling (client-side)
  - Rate-limiting event handlers
tags:
  - events
  - performance
  - input-handling
  - frontend
related:
  - 节流
  - 限流
  - 背压
  - 虚拟化列表
  - 事件循环
  - 观察者模式
  - 乐观界面
---
# 防抖与节流

## 概要

用户界面以突发的方式接收事件：每 80 毫秒一次按键，每秒钟几十个滚动事件，窗口每被拖动一个像素就有一个尺寸变化事件。防抖会等待，直到这阵突发停顿了一段设定的时间，然后用最新的输入运行一次处理器。节流则在突发持续期间，每个时间间隔最多运行一次处理器。两者都把洪水般的事件变成受控的涓涓细流般的工作；它们的区别在于，用户是在突发期间就能看到结果，还是只能在它之后看到。

## 别名

防抖（debouncing）；客户端节流（throttling，client-side）；限制事件处理器的频率（rate-limiting event handlers）。“防抖”（debounce）一词来自电子学，在那里一个机械[开关](https://en.wikipedia.org/wiki/Switch#Contact_bounce)在被按下时会在断开和闭合之间弹跳几毫秒，而电路或固件会忽略这些弹跳，使一次按下只算作一次。

## 意图

把事件到达的频率与昂贵的工作运行的频率解耦，使界面保持灵敏，后端不被淹没，同时仍然对用户的真实意图作出反应：一个搜索框的最终值、当前的滚动位置、一个窗口稳定下来之后的尺寸。

## 问题

一个网上商店有一个带有实时建议的产品搜索框。第一个实现监听 `input` 事件，并在每一次按键时调用搜索 API。一位以正常速度输入“wireless headphones”的客户，在不到两秒钟内触发了 19 个请求。其中有十七个是针对没有人想要的前缀的（“w”、“wi”、“wir”……）。建议列表在每一组结果之间闪烁。更糟的是，响应会乱序到达：“wireless head”的回复在“wireless headphones”的回复之后到达，并覆盖了它，所以客户看到的是针对他们已经输入完毕的文本的过时建议。

在同一个网站上，产品页面会保存一个“最近浏览”的滚动位置，并根据滚动深度延迟加载评价。滚动处理器在每一个滚动事件上都运行读取布局的代码，这在一部手机上意味着每秒钟几十次，而滚动变得一顿一顿的。与此同时，订单备注字段在每一次按键时都自动保存，而 API 团队在问，为什么一位客户在十分钟内产生了 600 个 PATCH 请求。

每一种情况都有同样的形态：事件到达的速度远远快于它们所触发的工作值得去做的速度。

## 背景与制约因素

- **事件产生起来很廉价，处理起来却很昂贵。** 一次按键不花任何成本；一次网络请求、对一个长列表的重新渲染或者一次布局读取则可能代价高昂。
- **用户关心的是意图，而不是每一个中间状态。** 最终的搜索词比每一个前缀都更重要。
- **有些反馈必须保持连续。** 一个只在滚动停止时才更新的粘性页头或进度指示器，会让人感觉是坏的。
- **延迟是可见的。** 在行动之前的每一毫秒延迟，都是用户能够感觉到的延迟。很长的防抖等待会让一个界面感觉很迟钝。
- **工作绝不能丢失。** 一次在用户关闭标签页时仍在等待的自动保存会丢失数据。
- **异步的结果可能会发生竞争。** 减少调用的频率本身并不能阻止一个旧的响应覆盖一个较新的响应。

## 解决方案

把处理器包裹在一个函数中，它为每一次传入的调用决定是现在运行处理器、稍后运行，还是根本不运行。有两种策略。

**防抖**把处理器推迟到在 `wait` 毫秒之内没有新的调用到达为止。每一次新的调用都会重新启动计时器。处理器在突发的后沿上、用最近的参数运行一次。一种前沿的变体在第一次调用时立即运行，然后忽略突发中的其余调用，这适合于绝不能被重复提交的按钮。

**节流**每 `interval` 毫秒最多运行一次处理器。第一次调用立即运行；在间隔期间的调用会被合并为一次带有最新参数的后沿调用，它在间隔结束时运行。因此，在一阵连续的突发期间，处理器会以一个稳定的速率运行。

选择的经验法则：如果只有最终的值才重要（搜索词、表单验证、窗口尺寸变化之后的布局），就使用防抖。如果用户需要在突发期间看到进展（与滚动关联的效果、拖动预览、进度报告、定期的自动保存），就使用节流。对于与滚动或指针移动绑定的视觉更新，使用 [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) 节流到显示器的帧率，而不是一个固定的间隔。

参与者有：

- **事件源**：产生事件的输入框、滚动容器、窗口或套接字。
- **包装器**：防抖或节流后的函数，持有一个计时器、最新的参数以及上一次运行的时间。
- **处理器**：昂贵的工作。
- **控制方法**：`cancel` 用于丢弃待处理的工作（例如在一个组件卸载时），`flush` 用于立即运行待处理的工作（例如在页面卸载之前）。

不要把这个模式与它在服务器端的同名模式混淆。云架构中的[节流](../节流/)是一个服务限制一个租户或一项操作可以消耗的资源，而[限流](../限流/)拒绝超出一个配额的请求。那些模式保护一个共享的服务免受它的客户端的影响。防抖和节流在客户端内部运行，并从一开始就决定客户端产生工作的频率；它们减少负载，却不强制执行任何东西。

## 结构

```mermaid
sequenceDiagram
    participant U as User events
    participant D as Debounced (wait 250 ms)
    participant T as Throttled (interval 250 ms)
    U->>D: event at 0 ms
    U->>T: event at 0 ms
    T-->>T: run now (leading)
    U->>D: event at 100 ms (timer restarts)
    U->>T: event at 100 ms (saved for trailing)
    U->>D: event at 200 ms (timer restarts)
    U->>T: event at 200 ms (replaces saved)
    T-->>T: run at 250 ms with 200 ms args
    D-->>D: quiet for 250 ms, run at 450 ms with 200 ms args
```

三个事件以 100 毫秒的间隔到达。节流后的包装器在第一个事件上运行，并在它的间隔结束时用最新的参数再运行一次，所以它在突发期间产生有规律的输出。防抖后的包装器不断地推迟；它在最后一个事件之后 250 毫秒、用最终的参数运行一次。

## 示例

下面的两个包装器都以处理器的参数进行泛型类型定义，把调用合并为最新的参数，并暴露 `cancel` 和 `flush`。时钟可以为测试而注入。

```typescript
export interface Controlled<A extends unknown[]> {
  (...args: A): void;
  cancel(): void;
  flush(): void;
}

type Timer = ReturnType<typeof setTimeout>;

export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  waitMs: number,
  { leading = false, trailing = true }: { leading?: boolean; trailing?: boolean } = {},
): Controlled<A> {
  let timer: Timer | undefined;
  let pendingArgs: A | undefined;

  const invokePending = (): void => {
    const args = pendingArgs;
    pendingArgs = undefined;
    if (args) fn(...args);
  };

  const debounced = (...args: A): void => {
    const startingBurst = timer === undefined;
    if (timer !== undefined) clearTimeout(timer);
    if (leading && startingBurst) fn(...args);
    else pendingArgs = args;
    timer = setTimeout(() => {
      timer = undefined;
      if (trailing) invokePending();
      else pendingArgs = undefined;
    }, waitMs);
  };

  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pendingArgs = undefined;
  };

  const flush = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    invokePending();
  };

  return Object.assign(debounced, { cancel, flush });
}

export function throttle<A extends unknown[]>(
  fn: (...args: A) => void,
  intervalMs: number,
  now: () => number = () => performance.now(),
): Controlled<A> {
  let lastRun = Number.NEGATIVE_INFINITY;
  let timer: Timer | undefined;
  let pendingArgs: A | undefined;

  const run = (args: A): void => {
    lastRun = now();
    fn(...args);
  };

  const runPending = (): void => {
    timer = undefined;
    const args = pendingArgs;
    pendingArgs = undefined;
    if (args) run(args);
  };

  const throttled = (...args: A): void => {
    const remaining = intervalMs - (now() - lastRun);
    if (remaining <= 0 && timer === undefined) {
      run(args); // leading edge
      return;
    }
    pendingArgs = args; // keep only the latest call for the trailing edge
    timer ??= setTimeout(runPending, Math.max(remaining, 0));
  };

  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pendingArgs = undefined;
  };

  const flush = (): void => {
    if (timer === undefined) return;
    clearTimeout(timer);
    runPending();
  };

  return Object.assign(throttled, { cancel, flush });
}
```

搜索框对请求进行防抖，并且还用一个 `AbortController` 取消前一个请求，因为防抖减少了请求的数量，却无法阻止一个较旧的请求最后才完成。

```typescript
interface Suggestion {
  sku: string;
  name: string;
}

const searchInput = document.querySelector<HTMLInputElement>("#product-search");
const suggestionList = document.querySelector<HTMLUListElement>("#suggestions");
if (!searchInput || !suggestionList) throw new Error("search markup missing");

let inFlight: AbortController | undefined;

function showSuggestions(items: Suggestion[]): void {
  suggestionList!.replaceChildren(
    ...items.map((item) => {
      const li = document.createElement("li");
      li.textContent = item.name;
      li.dataset.sku = item.sku;
      return li;
    }),
  );
}

const fetchSuggestions = debounce(async (query: string) => {
  inFlight?.abort();
  if (query.length < 2) {
    showSuggestions([]);
    return;
  }
  const controller = new AbortController();
  inFlight = controller;
  try {
    const url = `/api/products/suggest?q=${encodeURIComponent(query)}`;
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    showSuggestions((await response.json()) as Suggestion[]);
  } catch (error) {
    if (!controller.signal.aborted) console.warn("suggestions failed", error);
  }
}, 250);

searchInput.addEventListener("input", () => fetchSuggestions(searchInput.value.trim()));
```

订单备注字段用节流进行自动保存，所以一次很长的输入过程会每五秒钟保存一次，而不是永远不保存（就像防抖在用户持续输入时那样），也不是在每一次按键时都保存。当页面被隐藏时，待处理的工作会被刷新，所以最后一次编辑不会丢失。

```typescript
const notes = document.querySelector<HTMLTextAreaElement>("#order-notes");
if (!notes) throw new Error("notes markup missing");
const orderId = notes.dataset.orderId ?? "";

const saveNotes = throttle((text: string) => {
  void fetch(`/api/orders/${orderId}/notes`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
    keepalive: true, // lets the request finish if the page is closing
  });
}, 5_000);

notes.addEventListener("input", () => saveNotes(notes.value));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") saveNotes.flush();
});
```

## 何时使用

- 调用一个服务器的边输入边搜索、自动补全和实时验证：防抖。
- 在一个窗口或面板的尺寸变化之后重新计算布局或图表：防抖。
- 由滚动或指针驱动的效果，例如粘性页头、视差、拖动预览以及“加载更多”检查：节流，理想情况下节流到动画帧。
- 在连续活动期间的定期自动保存、分析心跳或进度报告：节流。
- 防止重复提交一个按钮或表单：前沿防抖（更好的做法是在请求运行时禁用这个控件）。
- 在重新渲染之前，合并来自一个 WebSocket 或一个[观察者模式](../观察者模式/)订阅的突发消息。

## 何时不使用

- 当每一个事件都很重要时，例如一个文本编辑器撤销历史中的按键，或者金融订单的录入。丢弃或合并事件会改变含义。
- 当处理器很廉价时。对一个只需要几微秒的函数进行防抖只会增加延迟。
- 作为对一个服务器的保护。客户端可能会被修改，或者存在缺陷；在服务器上用[限流](../限流/)或[节流](../节流/)来强制执行限制。
- 当一种原生机制已经解决了这个问题时：用于“这个元素是否可见”的 `IntersectionObserver`、用于元素尺寸的 `ResizeObserver`、用于与滚动关联的样式的 CSS，以及用于滚动性能的 `passive` 监听器。
- 当生产者可以被告知放慢速度时。在你所控制的组件之间，[背压](../背压/)比丢弃中间的事件更精确。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 大幅减少冗余的工作、请求和重新渲染 | 增加了延迟：防抖后的结果只在用户停顿之后才出现 |
| 让主线程保持空闲，用于输入和动画 | 中间状态被丢弃，当它们很重要时这是错误的 |
| 很小、没有依赖、容易在一个处理器的边缘应用 | 计时器让代码在没有伪造时钟的情况下更难测试 |
| 节流在连续输入期间保持反馈的流动 | 如果没有 `flush`，待处理的工作可能会在卸载时丢失 |
| 与取消组合使用，以驯服相互竞争的请求 | 本身并不能防止乱序的异步结果 |

核心矛盾在于响应性与效率之间。更长的防抖等待意味着更少的请求和一个感觉更慢的界面；更短的等待感觉很灵敏，却会做更多的工作。节流通过它的间隔以同样的方式进行权衡。首先从用户的角度选择数字（对大多数人来说，打字时 150 到 300 毫秒感觉很自然），然后检查由此产生的负载是否可以接受，而不是选择一个很长的延迟来保护一个本应保护它自己的后端。

## 实现要点

- **保留一个包装器实例。** 在每一次渲染时都创建一个新的防抖函数（这是组件框架中的一个常见错误），会给每一次调用一个它自己的计时器，于是什么都没有被防抖。只创建一次，并把它保存在一个稳定的引用中。
- **进行清理。** 在一个组件卸载或者一个对话框关闭时调用 `cancel`，使过时的处理器不会针对已被移除的元素运行。
- **在退出时刷新。** 对于保存操作，在 `visibilitychange` 或 `pagehide` 时进行刷新，并使用 `keepalive` 或 `navigator.sendBeacon`，使请求在页面关闭之后仍能存活。
- **单独处理竞争。** 把防抖后的获取与 `AbortController` 搭配使用，或者用一个请求计数器标记响应并忽略较旧的响应。
- **在需要时添加一个最长等待时间。** 一个没有上限的防抖在事件不断到来时永远不会触发。Lodash 的 `debounce` 为此提供了一个 `maxWait` 选项；它的 `throttle` 被实现为一个 `maxWait` 等于等待时间的防抖。
- **基于帧的节流。** 对于视觉工作，一次最多安排一个 `requestAnimationFrame` 回调，并在其中读取最新的状态；参见[虚拟化列表](../虚拟化列表/)中的滚动处理。
- **用伪造的计时器进行测试。** 大多数测试运行器都可以替换 `setTimeout` 并推进时间；`now` 参数也让节流变得确定。
- **尊重事件循环。** 计时器回调作为任务在[事件循环](../事件循环/)上运行；一个繁忙的主线程会推迟它们，所以要把等待时间看作一个最小值，而不是一个精确的时间。

## 已知应用

- Lodash 和 Underscore 提供了 `debounce` 和 `throttle`，它们是 JavaScript 中事实上的参考实现。
- RxJS 为流提供了 `debounceTime`、`throttleTime` 和 `auditTime` 操作符。
- 浏览器会在后台标签页中对计时器进行节流，并在内部把输入事件合并到帧率上。
- 键盘固件和微控制器代码会对机械开关进行防抖，这正是这个术语的起源。

## 相关模式

- [节流](../节流/)：用于限制租户或操作的资源使用的服务器端模式；相似的词，不同的位置和目的。
- [限流](../限流/)：在服务器或网关处拒绝超出一个配额的请求；这是客户端节流无法提供的强制执行。
- [背压](../背压/)：让一个消费者向一个生产者发出放慢速度的信号，而不是由消费者悄无声息地丢弃事件。
- [虚拟化列表](../虚拟化列表/)：依赖于按帧节流的滚动处理，并常常使用一个防抖的过滤器。
- [事件循环](../事件循环/)：运行这些包装器所依赖的计时器的调度模型。
- [观察者模式](../观察者模式/)：事件订阅是那些被驯服的突发的通常来源。
- [乐观界面](../乐观界面/)：与防抖后的保存搭配，使界面在服务器赶上来的同时立即显示变化。

## 参考文献与延伸阅读

- Lodash 文档，“_.debounce”和“_.throttle”。<https://lodash.com/docs/#debounce>
- David Corbacho，“Debouncing and Throttling Explained Through Examples”，CSS-Tricks，2016 年。<https://css-tricks.com/debouncing-throttling-explained-examples/>
- MDN Web Docs，“Debounce”（术语表）。<https://developer.mozilla.org/en-US/docs/Glossary/Debounce>
- MDN Web Docs，“Throttle”（术语表）。<https://developer.mozilla.org/en-US/docs/Glossary/Throttle>
- MDN Web Docs，“Window: requestAnimationFrame() method”。<https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame>
- MDN Web Docs，“AbortController”。<https://developer.mozilla.org/en-US/docs/Web/API/AbortController>
- web.dev，“Optimize Interaction to Next Paint”。<https://web.dev/articles/optimize-inp>
- Wikipedia，“Switch”，“Contact bounce”一节。<https://en.wikipedia.org/wiki/Switch#Contact_bounce>
