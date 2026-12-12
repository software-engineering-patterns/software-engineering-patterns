---
title: 骨架屏
slug: 骨架屏
category: user-interface
kind: pattern
summary: 在内容加载期间，显示即将出现的页面的一个灰色的、具有内容形状的轮廓，而不是一个加载指示器，然后把真正的内容换入同样的布局中。
aliases:
  - 骨架加载器
  - 内容占位符
  - 幽灵元素
  - Skeleton Loader
  - Content Placeholder
  - Ghost Elements
tags:
  - perceived-performance
  - loading-states
  - ux
  - frontend
related:
  - 应用外壳
  - 乐观界面
  - 延迟加载
  - 服务端渲染
  - 渐进增强
  - 虚拟化列表
  - 优雅降级
---
# 骨架屏

## 概要

骨架屏是一种加载状态，它看起来像即将出现的页面的一个空白版本：文字将要出现的地方是灰色的条，图片将要出现的地方是方框，所有这些都位于最终的布局中。它用结构的预览取代了加载指示器，使用户看到朝着某个具体事物的进展，并且页面不会在数据到达时跳动。它改变了等待的感觉，而如果做得仔细，它还能消除布局偏移；它并不会让任何东西加载得更快。

## 别名

骨架加载器（skeleton loader）、内容占位符（content placeholder）、幽灵元素（ghost elements）、微光（shimmer，得名于许多实现在占位符上扫过的动画高光）。

## 意图

通过立即显示结果的形状，让等待内容的过程感觉更短、更可预测，在真正的内容替换占位符时保持布局稳定，并把注意力集中在即将到来的东西上，而不是集中在某个东西很慢这一事实上。

## 问题

设想一个订单管理仪表盘。你点击“订单”，应用从一个通常在 300 毫秒内响应、有时需要三秒钟的 API 中获取最近的 50 个订单。第一个版本在一个空页面上显示一个居中的加载指示器。然后列表一下子全部出现，把页脚往下推，让过滤栏发生偏移，并把“导出”按钮从一直在等着点击它的用户的光标下移走了。

这里有三件事是错的。第一，加载指示器只说了“等待”；它没有给出任何关于即将到来的东西或者进展到了哪里的提示，所以每一秒都感觉很长。第二，从空页面到完整列表的切换很突兀，而因为布局没有被预留，内容会在用户的眼睛和手底下移动。那种移动可以被测量为[累积布局偏移](https://web.dev/articles/optimize-cls)（Cumulative Layout Shift，CLS），它是 Core Web Vitals 之一。第三，在快速的响应中，加载指示器会闪现几分之一秒，看起来像是一个故障，而不是一个加载状态。

Luke Wroblewski 在 2013 年构建 Polar 移动应用时描述了这个核心观察。在团队添加了加载指示器之后，用户抱怨这个应用涉及太多的等待。他的结论是，进度指示器会让人们盯着时钟：它们把注意力引向了等待本身。显示一个页面的空白版本，并逐步地把信息加载到其中，则会把注意力转移到内容上。

## 背景与制约因素

- **感知到的时间与测量到的时间不同。** [感知性能](https://en.wikipedia.org/wiki/Perceived_performance)取决于反馈、可预测性以及注意力的去向，而不仅仅是毫秒数。
- **用户在大约十分之一秒之后就需要反馈。** Jakob Nielsen 经典的响应时间界限把“感觉是即时的”定在大约 0.1 秒，而把“思路不被打断”定在大约 1 秒。超过那个时间，用户就需要看到有某件事情正在发生。
- **布局稳定性很重要。** 在出现之后还会移动的内容会导致误点击，并让人丢失阅读位置。
- **闪现比什么都没有更糟。** 一个出现 50 毫秒就消失的占位符是视觉噪音。
- **骨架必须与现实相符。** 一个形状像三列网格、最后却变成一个单列列表的骨架，是一个被打破的承诺。
- **无障碍性。** 屏幕阅读器用户从灰色的方框中什么也得不到，而动画化的微光可能会让对动态效果敏感的人感到不适。
- **维护。** 每一个骨架都是一个组件布局的第二个版本，当真正的布局变化时，它也必须随之变化。

## 解决方案

立即渲染目标视图的一个占位版本，使用与真正的内容相同的布局容器和大致的尺寸，但用中性的块来代替文字、图片和控件。当数据到达时，就地替换占位符。因为这些方框已经占据了正确的空间，所以它们周围的东西都不会移动。

两条时间规则会让结果感觉很精致。把骨架的出现稍微延迟一下（大约 100 到 200 毫秒），使快速的响应直接进入内容，而不会有闪现。一旦骨架可见，就让它保持一个最短的持续时间（大约 300 到 500 毫秒），使它不会在出现之后的一瞬间就消失。

参与者有：

- **骨架视图**：组件的一个精简渲染，带有固定尺寸的占位块，并被标记为对辅助技术隐藏。
- **内容视图**：真正的组件，与骨架共享布局容器。
- **加载控制器**：追踪请求，决定何时显示骨架，强制执行最短显示时间，并处理错误和取消。
- **实时区域或忙碌状态**：告诉辅助技术这个区域正在加载（例如使用 [aria-busy](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy)），以及它何时就绪。

骨架屏位于两个相邻的模式之间。一个加载指示器或进度条是通用的反馈，不带布局信息。[乐观界面](../乐观界面/)在服务器确认之前显示用户自己的动作的预测结果。一个骨架只为客户端尚未拥有的数据显示结构。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Pending: request starts
    Pending --> Content: data arrives before delay
    Pending --> Skeleton: delay elapses
    Skeleton --> Content: data arrives and minimum time met
    Skeleton --> Error: request fails
    Pending --> Error: request fails
    Content --> [*]
    Error --> Pending: retry
```

一次加载从“待处理”状态开始，在那里屏幕仍然显示它之前所显示的东西。如果数据在延迟之内到达，视图会直接进入“内容”状态，而骨架永远不会出现。否则，骨架会被渲染出来，并至少保持最短的持续时间，在那之后内容会在同样的布局位置中替换它。失败会转入一个“错误”状态，它用一条消息和一个重试动作替换骨架；一个在失败之后永远闪烁着微光的骨架，是一个常见而又令人困惑的缺陷。

## 示例

下面的控制器不依赖于框架。它接受一个加载器和一个渲染函数，应用延迟和最短显示规则，并通过一个 `AbortSignal` 支持取消，使导航离开时不会渲染过时的结果。

```typescript
export type LoadState<T> =
  | { kind: "pending" }
  | { kind: "skeleton" }
  | { kind: "ready"; data: T }
  | { kind: "error"; message: string };

export interface SkeletonTiming {
  showAfterMs: number;   // do not show a skeleton for fast responses
  minVisibleMs: number;  // once shown, keep it this long to avoid flicker
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function loadWithSkeleton<T>(
  load: (signal: AbortSignal) => Promise<T>,
  render: (state: LoadState<T>) => void,
  signal: AbortSignal,
  timing: SkeletonTiming = { showAfterMs: 150, minVisibleMs: 400 },
): Promise<void> {
  let shownAt = -1;
  render({ kind: "pending" });
  const timer = setTimeout(() => {
    shownAt = performance.now();
    render({ kind: "skeleton" });
  }, timing.showAfterMs);

  try {
    const data = await load(signal);
    clearTimeout(timer);
    if (shownAt >= 0) {
      const remaining = timing.minVisibleMs - (performance.now() - shownAt);
      if (remaining > 0) await wait(remaining);
    }
    if (!signal.aborted) render({ kind: "ready", data });
  } catch (error) {
    clearTimeout(timer);
    if (signal.aborted) return; // the user navigated away; render nothing
    render({ kind: "error", message: error instanceof Error ? error.message : "Unknown error" });
  }
}
```

下面是这个控制器渲染一个订单列表。骨架行使用与真正的行相同的行容器和固定高度，所以替换不会造成布局偏移。真正的数据通过 `textContent` 写入，永远不会作为 HTML 写入。

```typescript
interface OrderSummary {
  id: string;
  customer: string;
  totalCents: number;
  placedAt: string; // ISO 8601
}

const found = document.querySelector<HTMLUListElement>("#orders");
if (!found) throw new Error("missing #orders");
const list: HTMLUListElement = found;

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dates = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

function skeletonRow(): HTMLLIElement {
  const row = document.createElement("li");
  row.className = "order-row order-row--skeleton";
  row.setAttribute("aria-hidden", "true");
  for (const width of ["wide", "medium", "narrow"]) {
    const bar = document.createElement("span");
    bar.className = `sk-bar sk-bar--${width}`;
    row.append(bar);
  }
  return row;
}

function orderRow(order: OrderSummary): HTMLLIElement {
  const row = document.createElement("li");
  row.className = "order-row";
  const cells = [
    `#${order.id} · ${order.customer}`,
    dates.format(new Date(order.placedAt)),
    money.format(order.totalCents / 100),
  ];
  for (const text of cells) {
    const cell = document.createElement("span");
    cell.textContent = text;
    row.append(cell);
  }
  return row;
}

function renderOrders(target: HTMLUListElement, state: LoadState<OrderSummary[]>): void {
  target.setAttribute("aria-busy", String(state.kind === "pending" || state.kind === "skeleton"));
  switch (state.kind) {
    case "pending":
      return; // keep the previous content during the short delay
    case "skeleton":
      target.replaceChildren(...Array.from({ length: 8 }, skeletonRow));
      return;
    case "ready":
      target.replaceChildren(...state.data.map(orderRow));
      return;
    case "error": {
      const row = document.createElement("li");
      row.className = "order-row order-row--error";
      row.textContent = `Could not load orders: ${state.message}`;
      target.replaceChildren(row);
      return;
    }
  }
}

let current: AbortController | undefined;

export function showOrders(status: "open" | "shipped"): Promise<void> {
  current?.abort();
  const controller = new AbortController();
  current = controller;
  return loadWithSkeleton<OrderSummary[]>(
    async (signal) => {
      const response = await fetch(`/api/orders?status=${status}&limit=50`, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as OrderSummary[];
    },
    (state) => renderOrders(list, state),
    controller.signal,
  );
}

void showOrders("open");
```

CSS（未展示）给 `.order-row` 一个固定的高度，给每一个 `.sk-bar` 一个浅灰色的背景和圆角，并添加一个柔和的微光动画，它在 [prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion) 媒体查询下被关闭。八个骨架行是对典型的第一屏的一个估计；超过一个视口的数量不会增加任何东西。

## 何时使用

- 在数据加载时，一个视图会空着足够长的时间而被注意到（大约 300 毫秒到几秒钟）。
- 内容的形状是预先已知的：列表、卡片、个人资料、信息流、仪表盘、文章页面。
- 加载时的布局偏移是一个真实的问题，无论是被测量到的还是被报告的。
- 你正在用内容填充一个[应用外壳](../应用外壳/)，而外壳已经在屏幕上了。
- 不同的区域独立地加载，而你希望每一个区域都各自完成，而不阻塞其他区域。

## 何时不使用

- 响应几乎总是比大约 150 毫秒更快。直接显示内容。
- 等待很长（几十秒），或者工作是一项具有可测量进度的作业，例如一次上传或一次报表导出。使用一个带有估计时间的进度条。
- 结果的布局是不可预测的：可能是一项也可能是一千项的搜索结果、一个结构取决于数据的文档。一个错误的骨架比一个中性的加载指示器更糟。
- 这个动作是一次由用户发起的写入，例如保存一个表单。显示按钮状态，或者使用[乐观界面](../乐观界面/)。
- 页面可以通过[服务端渲染](../服务端渲染/)足够快地从服务器完整地交付，以至于不需要任何客户端的加载状态。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 等待感觉更短、更可预测 | 并不减少实际的加载时间；可能会掩盖一个缓慢的后端 |
| 预留了空间，所以内容到达时没有布局偏移 | 重复了布局知识；骨架会与真正的组件逐渐偏离 |
| 用户可以在内容到达之前确定方位 | 一个不相符的骨架会先误导人，然后再让人吃一惊 |
| 让各个区域独立地加载和完成 | 许多区域同时闪烁着微光，看起来很忙乱，并可能让人分心 |
| 与流式传输和增量渲染配合得很好 | 需要为屏幕阅读器和减少动态效果做额外的工作 |

核心矛盾在于安抚与诚实之间。一个骨架承诺“这个内容即将出现，看起来大致是这个样子”。当这个承诺很快被兑现时，用户会觉得应用很灵敏。当等待拖得很长时，同样的骨架就变成了一种掩盖缓慢系统的礼貌方式，而用户会知道灰色方框意味着“去做点别的事情吧”。把骨架留给那些你已经努力缩短过的等待，并测量真实的加载时间，而不是相信骨架给人的感觉。

## 实现要点

- **从真正的组件派生出骨架。** 最持久的方法是每一个组件都有一个 `loading` 变体，它渲染同样的容器，并带有占位子元素。单独手绘的骨架组件会逐渐偏离。
- **固定尺寸。** 为行、卡片和图片预留高度（一个图片的 `aspect-ratio` 是理想的）。消除布局偏移的好处就来自这里。
- **使用一个延迟和一个最短显示时间。** 示例中的 150 毫秒和 400 毫秒是合理的起点；根据真实的延迟百分位数来调整它们。
- **不要使用繁重的动画。** 一个缓慢的、低对比度的微光就足够了。在减少动态效果的偏好设置下禁用它。有些团队完全跳过动画，仍然能获得大部分好处。
- **向辅助技术宣告状态。** 用 `aria-hidden` 隐藏占位符，在加载时在区域上设置 `aria-busy`，并确保加载后的内容或错误会被宣告或者可以获得焦点。
- **始终处理失败和取消。** 用一个错误和一个重试动作替换骨架，并忽略来自用户已经放弃的请求的结果。
- **在可能的时候进行流式传输。** 借助服务器渲染和流式传输，服务器可以把骨架作为一个区域的后备内容发送出去，并把真正的内容流式传输到其中，所以不需要任何客户端请求。React 的 `Suspense` 后备内容是这种做法的一种被广泛使用的形式。
- **测试缓慢的路径。** 在浏览器开发者工具中限制网络速度，并在开发中添加人为的延迟，否则骨架状态会在无人察觉的情况下腐烂。

## 已知应用

- Luke Wroblewski 的 Polar 应用使用了骨架式的渐进加载，而他 2013 年的文章命名并普及了这个思想。
- 大型社交和职业网络（其中包括 Facebook 和 LinkedIn）在帖子加载时，在信息流中显示灰色的、具有内容形状的占位符。
- YouTube 的 Web 应用在缩略图和标题到达之前显示占位视频卡片。
- 组件库会交付骨架组件，例如 MUI 的 `Skeleton` 和 Ant Design 的 `Skeleton`。

## 相关模式

- [应用外壳](../应用外壳/)：缓存一个应用的静态外框；骨架屏在数据加载时填充外壳内部的内容区域。
- [乐观界面](../乐观界面/)：立即显示用户自己的动作的预期结果；一个骨架只为你尚未拥有的数据显示结构。
- [延迟加载](../延迟加载/)：推迟获取屏幕之外的内容；骨架是那些被推迟的区域通常使用的占位符。
- [服务端渲染](../服务端渲染/)：可以消除对骨架的需要，或者为缓慢的区域把一个骨架作为后备内容流式传输出去。
- [渐进增强](../渐进增强/)：从在没有脚本的情况下也能工作的内容出发，然后把加载状态作为一项增强添加上去。
- [虚拟化列表](../虚拟化列表/)：长列表常常为数据尚未被获取的条目显示骨架行。
- [优雅降级](../优雅降级/)：当加载失败时，视图所做的事情，而不是永远闪烁着微光。

## 参考文献与延伸阅读

- Luke Wroblewski，“Mobile Design Details: Avoid The Spinner”，LukeW Ideation + Design，2013 年 9 月。命名了骨架屏的那篇文章。<https://www.lukew.com/ff/entry.asp?1797>
- Samhita Tankala，“Skeleton Screens 101”，Nielsen Norman Group，2023 年。<https://www.nngroup.com/articles/skeleton-screens/>
- Jakob Nielsen，“Response Times: The 3 Important Limits”，Nielsen Norman Group（最初出自 *Usability Engineering*，1993 年）。<https://www.nngroup.com/articles/response-times-3-important-limits/>
- Jakob Nielsen，*Usability Engineering*，Academic Press，1993 年。
- web.dev，“Optimize Cumulative Layout Shift”。<https://web.dev/articles/optimize-cls>
- MDN Web Docs，“aria-busy”。<https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy>
- MDN Web Docs，“prefers-reduced-motion”。<https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion>
- React 文档，“Suspense”。<https://react.dev/reference/react/Suspense>
- Wikipedia，“Perceived performance”。<https://en.wikipedia.org/wiki/Perceived_performance>
