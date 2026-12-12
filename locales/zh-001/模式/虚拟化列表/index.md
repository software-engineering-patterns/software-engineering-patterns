---
title: 虚拟化列表
slug: 虚拟化列表
category: user-interface
kind: pattern
summary: 只渲染一个长列表中位于视口之内或附近的行，并在用户滚动时回收复用它们，使列表的成本取决于窗口的大小，而不是条目的数量。
aliases:
  - 列表虚拟化
  - 窗口化
  - 虚拟滚动
  - List Virtualization
  - Windowing
  - Virtual Scrolling
tags:
  - performance
  - rendering
  - dom
  - frontend
related:
  - 分页
  - 延迟加载
  - 享元模式
  - 对象池模式
  - 骨架屏
  - 防抖与节流
  - 记忆化
---
# 虚拟化列表

## 概要

一个虚拟化列表把完整的数据集保存在内存中，但只为用户当前能看到的那一小部分行、外加一个小的缓冲区创建界面元素。一个间隔元素给滚动容器它的完整高度，所以滚动条的行为就像每一行都存在一样，而在用户滚动时，同样的几个行元素会被重新定位，并用新的数据重新填充。一个有 100,000 个条目的列表，渲染的成本大约与一个有 30 个条目的列表一样多。

## 别名

列表虚拟化（list virtualization）、窗口化（windowing，react-window 库所使用的术语）、虚拟滚动（virtual scrolling），以及在原生工具包中的单元格复用或回收（如 Android 的 `RecyclerView` 和 iOS 的 `UITableView` 中那样）。

## 意图

让一个长的、可滚动的集合的渲染成本与可见的部分成正比，而不是与集合的大小成正比，从而保持滚动流畅、内存有界，并让首次渲染很快。

## 问题

一个仓库团队使用一个 Web 应用来浏览其库存：48,000 个库存单位（SKU），每一个都是一行，带有一个代码、一个名称、一个货位和一个现有数量。第一个版本获取整个目录（几兆字节的 JSON，在办公网络上可以接受），并为每一个 SKU 渲染一个表格行。

页面需要八秒钟才能变得可用。滚动时会卡顿。在过滤框中输入时，每一次按键都会让标签页冻结一秒钟，因为每一次变化都会重建 48,000 行。在仓库现场使用的低端平板电脑上，内存占用超过 1 GB，而那些平板电脑偶尔会让标签页崩溃。

问题不在数据；48,000 个小对象是很廉价的。问题在于[文档对象模型](https://en.wikipedia.org/wiki/Document_Object_Model)（DOM）。每一行都是几个元素，每一个元素都要消耗内存、样式计算和布局，而浏览器在每一次变化时都必须考虑所有这些元素。页面审计工具 Lighthouse 会对超过大约 1,400 个元素的页面发出警告；这个页面大约有 250,000 个。然而平板电脑的屏幕一次只显示 20 行。

## 背景与制约因素

- **数据集很大，而且必须让人感觉是连续的。** 用户滚动、浏览和跳转；他们不想点击“下一页”480 次。
- **DOM 节点很昂贵。** 创建、样式、布局、绘制和内存都随节点数量而增长。
- **滚动必须保持流畅。** 在滚动处理器中完成的工作会与一个 60 Hz 显示器的 16 毫秒帧预算相竞争。
- **浏览器的原生功能假定元素是真实存在的。** 页内查找、跨行的文本选择、锚点链接和屏幕阅读器导航只能看到 DOM 中的东西。
- **行高可能会变化。** 固定的高度让算术变得很简单；可变的高度则需要测量和估计。
- **无障碍性。** 辅助技术需要知道列表的真实大小和每一行的位置，尽管大多数行并不存在。

## 解决方案

把可见区域看作一个在数据上滑动的窗口。在每一次滚动或尺寸变化时，计算哪些条目索引与视口相交，在上方和下方添加几行预渲染（overscan）以覆盖快速滚动，并且只渲染那些行。滚动容器内部的一个很高的、空的间隔元素被设置为所有行的总高度，所以滚动条的长度和位置保持真实。被渲染的行被绝对定位（通常使用一个 CSS `transform`）在如果每一行都存在时它们所在的偏移位置上。

参与者有：

- **滚动容器**：一个可以滚动的固定高度元素；它的 `scrollTop` 和高度定义了窗口。
- **间隔元素**：一个具有列表总高度的空元素，使容器滚动正确的距离。
- **范围计算器**：把滚动偏移和视口高度映射为一个起始索引和一个结束索引。对于固定的行高，它是除法；对于可变的行高，它使用缓存的测量值以及在累积偏移上进行的[二分查找](https://en.wikipedia.org/wiki/Binary_search)。
- **行池**：一小组被复用于范围之内任何条目的行元素，与[对象池模式](../对象池模式/)的精神一致。
- **行渲染器**：用一个条目的数据填充一个行元素。

这与[分页](../分页/)不同，后者把数据拆分为用户逐页浏览的页面；也与无限滚动不同，后者是[延迟加载](../延迟加载/)的一种形式，它在你接近末尾时追加更多的条目，但把每一个已加载的条目都保留在 DOM 中。两者可以很好地结合起来：延迟地获取页面，虚拟地渲染它们。

## 结构

```mermaid
flowchart TB
    Data["Items in memory (48,000)"] --> Range
    Scroll["scroll / resize events"] --> Frame["requestAnimationFrame"]
    Frame --> Range["Range calculator: start..end + overscan"]
    Range --> Pool["Row pool (about 30 elements)"]
    Pool --> Render["Row renderer fills and positions rows"]
    Render --> Container
    subgraph Container["Scroll container (fixed height)"]
        Spacer["Spacer: height = count x rowHeight"]
    end
```

滚动和尺寸变化事件被合并为每一个动画帧最多一次更新。范围计算器把滚动偏移转换为一段索引。只有当窗口需要的行比它拥有的更多时，池才会增长，而这只在启动时或尺寸变化时发生一次。渲染器在让滚动几何保持真实的间隔元素之内，给每一个池中的行分配一个条目和一个垂直偏移。

## 示例

这个不依赖于框架的实现处理固定高度的行，这覆盖了表格、日志和大多数管理列表。它用 [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) 合并滚动事件，用一个 `ResizeObserver` 监视容器的尺寸，复用行元素，并向辅助技术暴露列表的真实大小。

```typescript
export interface VirtualListOptions<T> {
  container: HTMLElement; // must have a fixed height set in CSS
  items: readonly T[];
  rowHeight: number;
  overscan?: number;
  label: string;
  renderRow: (row: HTMLElement, item: T, index: number) => void;
}

export class VirtualList<T> {
  private readonly spacer = document.createElement("div");
  private readonly pool: HTMLElement[] = [];
  private readonly resizeObserver: ResizeObserver;
  private readonly overscan: number;
  private items: readonly T[] = [];
  private viewportHeight: number;
  private frame = 0;

  constructor(private readonly options: VirtualListOptions<T>) {
    const { container } = options;
    this.overscan = options.overscan ?? 6;
    this.viewportHeight = container.clientHeight;

    container.style.overflowY = "auto";
    container.setAttribute("role", "list");
    container.setAttribute("aria-label", options.label);
    this.spacer.style.position = "relative";
    container.replaceChildren(this.spacer);

    container.addEventListener("scroll", this.schedule, { passive: true });
    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      this.viewportHeight = entry.contentRect.height;
      this.schedule();
    });
    this.resizeObserver.observe(container);
    this.setItems(options.items);
  }

  setItems(items: readonly T[]): void {
    this.items = items;
    this.spacer.style.height = `${items.length * this.options.rowHeight}px`;
    for (const row of this.pool) delete row.dataset.index; // force refill
    this.render();
  }

  scrollToIndex(index: number): void {
    this.options.container.scrollTop = index * this.options.rowHeight;
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.options.container.removeEventListener("scroll", this.schedule);
    this.resizeObserver.disconnect();
  }

  private readonly schedule = (): void => {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  };

  private range(): { start: number; end: number } {
    const { rowHeight } = this.options;
    const scrollTop = this.options.container.scrollTop;
    const first = Math.floor(scrollTop / rowHeight);
    const visible = Math.ceil(this.viewportHeight / rowHeight);
    return {
      start: Math.max(0, first - this.overscan),
      end: Math.min(this.items.length, first + visible + this.overscan),
    };
  }

  private render(): void {
    const { start, end } = this.range();
    const { rowHeight, renderRow } = this.options;

    while (this.pool.length < end - start) {
      const row = document.createElement("div");
      row.setAttribute("role", "listitem");
      row.style.cssText = `position:absolute;left:0;right:0;height:${rowHeight}px;`;
      this.spacer.append(row);
      this.pool.push(row);
    }

    this.pool.forEach((row, slot) => {
      const index = start + slot;
      if (index >= end) {
        row.hidden = true;
        delete row.dataset.index;
        return;
      }
      row.hidden = false;
      row.style.transform = `translateY(${index * rowHeight}px)`;
      row.setAttribute("aria-posinset", String(index + 1));
      row.setAttribute("aria-setsize", String(this.items.length));
      if (row.dataset.index !== String(index)) {
        renderRow(row, this.items[index] as T, index);
        row.dataset.index = String(index);
      }
    });
  }
}
```

下面是它在库存屏幕中的使用。过滤器重新计算匹配的条目（很廉价，因为那只是普通的数据），并把它们交给列表，后者只重新渲染可见的行。过滤输入经过了防抖处理，使快速的输入不会在每一次按键时都重新过滤。

```typescript
interface Sku {
  code: string;
  name: string;
  bin: string;
  onHand: number;
}

function renderSkuRow(row: HTMLElement, sku: Sku): void {
  row.className = sku.onHand === 0 ? "sku-row sku-row--empty" : "sku-row";
  row.replaceChildren(
    ...[sku.code, sku.name, sku.bin, String(sku.onHand)].map((text) => {
      const cell = document.createElement("span");
      cell.textContent = text;
      return cell;
    }),
  );
}

async function mountInventory(): Promise<void> {
  const container = document.querySelector<HTMLElement>("#inventory");
  const filter = document.querySelector<HTMLInputElement>("#sku-filter");
  if (!container || !filter) throw new Error("inventory markup missing");

  const response = await fetch("/api/inventory/skus");
  const all = (await response.json()) as Sku[];

  const list = new VirtualList<Sku>({
    container,
    items: all,
    rowHeight: 36,
    label: "Inventory",
    renderRow: renderSkuRow,
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  filter.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const query = filter.value.trim().toLowerCase();
      const matches = query
        ? all.filter((s) => s.code.toLowerCase().includes(query) || s.name.toLowerCase().includes(query))
        : all;
      list.setItems(matches);
      list.scrollToIndex(0);
    }, 200);
  });
}

void mountInventory();
```

在一个 720 像素的视口和 36 像素的行高下，无论有 48,000 个匹配项还是 12 个，列表都保持大约 32 个行元素存活（20 个可见，外加每一侧 6 个预渲染）。

## 何时使用

- 一个可滚动的列表、表格、网格或日志有数百到数百万个条目，而渲染所有这些条目明显地很慢或者很耗内存。
- 用户需要连续的滚动和快速的跳转，而不是离散的页面。
- 行是统一的，或者它们的高度可以被很好地估计：表格、聊天记录、文件浏览器、日志、电子表格。
- 你的目标是低端设备，在那里 DOM 的大小直接限制了什么是可用的。
- 列表频繁地更新（实时价格、流式日志），所以在每一次变化时重新渲染一切是不可行的。

## 何时不使用

- 列表很短（几百个简单的行）。现代浏览器可以很好地处理它，而虚拟化只会增加复杂性。
- 用户依赖于页内查找、打印，或者在整个列表中选择文本。屏幕之外的行并不存在，所以浏览器无法查找、打印或选择它们。
- 内容主要是静态的散文，或者是一份必须被搜索引擎索引的文档。使用[分页](../分页/)或服务器渲染的页面。
- 行的高度变化极大、依赖于内容并且无法被估计，而滚动位置的准确性又很重要。首先考虑 CSS `content-visibility: auto`，它在把屏幕之外的内容保留在 DOM 中的同时跳过对它们的渲染工作。
- 真正的瓶颈在于获取数据，而不是渲染数据。改为用分页或[延迟加载](../延迟加载/)来修复数据加载。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 渲染和更新的成本取决于视口的大小，而不是条目的数量 | 页内查找、打印和跨行的文本选择会失效 |
| 快速的首次渲染和有界的内存 | 可变的行高需要测量、估计和滚动校正 |
| 在非常大的数据集中流畅地滚动 | 快速滚动可能会在行被渲染之前短暂地显示空白区域 |
| 适用于实时的、频繁变化的数据 | 无障碍性需要显式的工作（集合大小、位置、焦点管理） |
| 自然地与延迟的数据获取搭配 | 当行被回收时，行的状态（焦点、输入值、动画）会丢失 |

核心矛盾在于渲染成本与浏览器的内置行为之间。只要每一个元素都存在，浏览器就会免费地给你查找、选择、无障碍性、焦点和锚点链接。虚拟化通过移除大部分元素来换取性能，而每一个依赖于它们的内置行为现在都必须被重建或者被放弃。当数字迫使你这样做时再进行虚拟化，而当你这样做时，要显式地决定你将重新实现其中哪些行为（至少是键盘导航和屏幕阅读器的位置），以及你将接受失去哪些。

## 实现要点

- **把滚动工作合并到动画帧中。** 每一帧读取一次 `scrollTop` 并写入一次 transform 能保持滚动流畅；在每一个滚动事件上都这样做会浪费工作。这是按帧进行的节流，如[防抖与节流](../防抖与节流/)中所描述的那样。
- **可变的高度。** 估计一个默认的高度，在行被渲染之后测量它们（每一行一个 `ResizeObserver` 就可以），存储测量出的高度，并维护累积偏移，使你可以用二分查找找到第一个可见的索引。当视口上方的一个测量值与估计值不同时，调整 `scrollTop`，以防止可见的内容发生跳动。
- **预渲染。** 上方和下方的几行可以在快速滚动时隐藏空白的闪现。太多则会抵消好处。
- **稳定的键和被回收的状态。** 一个被回收的行绝不能保留前一个条目的焦点、输入文本、复选框状态或展开状态。把那些状态保存在你的数据模型中，以条目的身份作为键，并在渲染这一行时恢复它。
- **无障碍性。** 暴露真实的数量和每一行的位置（对于列表使用 `aria-setsize` 和 `aria-posinset`，对于网格使用 `aria-rowcount` 和 `aria-rowindex`），让键盘焦点保持在一个被渲染的行上，并在用户用方向键越过边缘时把获得焦点的条目滚动到范围之内。
- **网格与二维。** 电子表格同时虚拟化行和列；在每一个轴上，算术都是相同的。
- **首先考虑 `content-visibility`。** 对于中等长度的页面，CSS `content-visibility: auto` 搭配 `contain-intrinsic-size` 能让浏览器跳过对屏幕之外区域的渲染，同时让它们保持可查找、可访问。
- **在规模上进行测试。** 在开发中生成 100,000 个伪造的行，并在你所支持的最慢的设备上进行性能分析。

## 已知应用

- 用于 React 的 react-window 和 react-virtualized（由 Brian Vaughn 开发），以及 TanStack Virtual，一个用于 React、Solid、Vue、Svelte 和普通 JavaScript 的无头库。
- Android 的 `RecyclerView` 以及 iOS 的 `UITableView` 和 `UICollectionView`，它们在用户滚动时复用单元格。
- Windows Presentation Foundation 的 `VirtualizingStackPanel`，列表控件默认使用它。
- 诸如 Visual Studio Code（通过 Monaco 编辑器）之类的代码编辑器只渲染非常大的文件中的可见行。
- 诸如 AG Grid 之类的数据网格组件同时虚拟化行和列。

## 相关模式

- [分页](../分页/)：把数据拆分为离散的页面；虚拟化在限制渲染成本的同时保持连续的滚动，而对于非常大的服务器端数据集，两者可以结合使用。
- [延迟加载](../延迟加载/)：把数据或资源的获取推迟到需要时；虚拟化推迟的是渲染。无限滚动是没有虚拟化的延迟加载。
- [享元模式](../享元模式/)：共享对象以节省内存；虚拟化的行是一个类似的思想，少数几个重量级对象代表许多条目。
- [对象池模式](../对象池模式/)：行池复用昂贵的元素，而不是创建并丢弃它们。
- [骨架屏](../骨架屏/)：为数据仍在加载的条目提供的占位行。
- [防抖与节流](../防抖与节流/)：滚动处理被节流到动画帧，而过滤输入通常会经过防抖处理。
- [记忆化](../记忆化/)：按条目的键缓存被渲染的行或测量出的高度，可以避免重复的工作。

## 参考文献与延伸阅读

- patterns.dev（Lydia Hallie 和 Addy Osmani），“List Virtualization”，载于 Performance Patterns 部分。
- web.dev，“Virtualize large lists with react-window”。<https://web.dev/articles/virtualize-long-lists-react-window>
- web.dev，“How large DOM sizes affect interactivity, and what you can do about it”。<https://web.dev/articles/dom-size-and-interactivity>
- web.dev，“content-visibility: the new CSS property that boosts your rendering performance”。<https://web.dev/articles/content-visibility>
- Brian Vaughn，react-window 仓库和文档。<https://github.com/bvaughn/react-window>
- TanStack Virtual 文档。<https://tanstack.com/virtual/latest>
- MDN Web Docs，“Window: requestAnimationFrame() method”。<https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame>
- MDN Web Docs，“content-visibility”。<https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/content-visibility>
- W3C Web 无障碍倡议，“Feed Pattern”，ARIA 创作实践指南。<https://www.w3.org/WAI/ARIA/apg/patterns/feed/>
