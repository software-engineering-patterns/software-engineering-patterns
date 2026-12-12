---
title: 信号
slug: 信号
category: user-interface
kind: pattern
summary: 把状态保存在会记录谁读取了它们的响应式单元中，使派生值和副作用自动地重新计算，并且只在真正有东西发生变化的地方重新计算。
aliases:
  - 细粒度响应式
  - 响应式原语
  - 可观察对象（Knockout、MobX）
  - Fine-Grained Reactivity
  - Reactive Primitives
  - Observables (Knockout
  - MobX)
tags:
  - reactivity
  - state-management
  - frontend
  - dependency-tracking
related:
  - 观察者模式
  - 记忆化
  - 惰性求值
  - 模型-视图-视图模型
  - flux
  - 模型-视图-更新
  - 提供者模式
---
# 信号

## 概要

一个信号是一个知道谁依赖于它的值容器。在一次计算中读取一个信号，会自动地让那次计算订阅它；写入这个信号，会把每一个依赖者标记为过时。派生值（computed）在被读取时惰性地重新计算，而副作用（effect）在变化之后重新运行，每一个都只触及依赖于发生变化的状态的东西。其结果是单个值粒度上的[响应式编程](https://en.wikipedia.org/wiki/Reactive_programming)：修改一个购物车数量，恰好只有小计、总额以及显示它们的三个文本节点会更新，而不需要对页面的其余部分进行比对。

## 别名

细粒度响应式（fine-grained reactivity）；响应式原语（reactive primitives）；可观察对象和计算可观察对象（Knockout、MobX）；ref 和 computed（Vue）；runes（Svelte 5）。“信号”这个名称由 S.js 和 Solid 普及，随后被 Preact、Angular、Qwik 以及 TC39 提案所采用。

## 意图

让你只需声明一次状态以及从它派生出来的值，然后在状态变化时，由系统让一切保持一致并进行最少的更新，而无需手工地订阅、取消订阅或者决定要重新渲染什么。

## 问题

一个结账页面显示一个购物车：带有数量步进器的商品行、一个小计、一个来自优惠码的折扣、在 75 美元以上免费的运费、基于收货州的税费，以及一个总额。它还只在购物车不为空并且地址有效时才启用“下单”按钮。

第一个实现把状态保存在普通的变量中，并在每一次变化之后调用 `renderCart()`，它重新计算一切并重写整个摘要面板。它能够工作，直到面板变大：现在修改一个数量会重新渲染四十个商品行，重置优惠码字段中的焦点，并重新开始运费横幅上的一个 CSS 过渡。团队转向手工更新：每一个处理器只更新它所影响的东西。两个月之后，收货州的处理器忘记了刷新免运费横幅，优惠码处理器把税费计算了两次，而一次数量变化会短暂地显示一个由新的小计和旧的折扣计算出来的总额。每一个缺陷都很小；这些缺陷的模式却是结构性的。

手工更新要求每一个写入者都知道每一个读取者。整个面板的重新渲染避免了这种知识，代价是做了比所需要的多得多的工作。你想要的是让每一个值都知道它自己的读取者，使系统可以只更新它们。

## 背景与制约因素

- **派生状态无处不在。** 总额、验证、过滤后的列表以及启用标志都是其他状态的函数。
- **一致性很重要。** 界面的任何部分都绝不应当显示一个由更新了一半的输入计算出来的总额（一个“毛刺”，glitch）。
- **更新的成本应当与变化的大小相匹配。** 修改一个值不应当重新渲染一切。
- **依赖是动态的。** 税费是否依赖于收货州，可能取决于订单到底是否需要发货；静态的订阅列表会把这一点搞错。
- **写入者不应当知道读取者。** 添加一个新的总额显示，不应当需要编辑每一个修改购物车的处理器。
- **可调试性。** 隐式的、自动的依赖追踪很方便，而当某个东西意外地更新或者没能更新时，它可能很难追溯。

## 解决方案

把状态建模为一个带有三种节点的图：

- **信号**（源）：持有一个值。在一个追踪上下文中读取 `.value` 会记录一个依赖；写入它则会在值确实发生变化时通知依赖者。
- **Computed**（派生值）：信号和其他 computed 的一个纯函数。它们缓存自己的结果，追踪它们在计算时读取的任何东西，并在一个依赖发生变化时被标记为过时。它们只有在过时状态下被读取时才会重新计算，所以未被使用的派生不需要任何成本。
- **Effect**（汇）：诸如更新 DOM、记录日志或保存之类的副作用。它们追踪自己读取的东西，并在它们的依赖发生变化之后重新运行。

依赖追踪通过一个全局的“当前观察者”来工作。当一个 computed 或 effect 运行时，它把自己设置为当前观察者；在那次运行期间被读取的每一个信号都会把这个观察者加入它的订阅者集合中。在每一次重新运行之前，观察者会丢弃它旧的订阅，所以依赖总是上一次真正被读取的那些，这能正确地处理条件逻辑。

更新使用一种推拉结合的方法。一次写入会把一个“过时”标记推送到整个图中，并把受影响的 effect 排入队列。然后 effect 运行并拉取新鲜的值，而每一个过时的 computed 最多重新计算一次。因为 effect 只在标记完成之后才运行，所以它们永远不会看到新旧值的混合；信号库就是这样实现无毛刺更新的。生产环境的库会添加版本号或相等性检查，使一个结果没有变化的 computed 不会唤醒它的依赖者，并且它们会按照图的[拓扑顺序](https://en.wikipedia.org/wiki/Topological_sorting)对重新计算进行排序。

信号是对[观察者模式](../观察者模式/)的一种改进，有两个重要的区别：订阅是自动的（读取即订阅），而派生值是一等的、被缓存的、惰性求值的，这就是带有自动失效的[记忆化](../记忆化/)。它们不同于诸如 RxJS 之类的流库，后者对随时间变化的事件序列进行建模，而一个信号总是只有一个当前值。它们也不同于[Flux](../flux/)和[模型-视图-更新](../模型-视图-更新/)，后者让每一次变化都经过一个中央派发器或更新函数，并根据新的状态重新渲染；信号让变化通过图在局部进行传播。

## 结构

```mermaid
flowchart LR
    items["signal: items"] --> subtotal["computed: subtotal"]
    coupon["signal: coupon"] --> discount["computed: discount"]
    subtotal --> discount
    subtotal --> shipping["computed: shipping"]
    subtotal --> total["computed: total"]
    discount --> total
    shipping --> total
    total --> totalText["effect: render total"]
    shipping --> banner["effect: free-shipping banner"]
    items --> button["effect: enable Place order"]
```

信号位于左边，computed 位于中间，effect 位于右边。修改 `items` 会把 `subtotal`、`discount`、`shipping` 和 `total` 标记为过时，并把依赖于它们的三个 effect 排入队列。当这些 effect 运行时，`total` 只拉取一次 `subtotal`，尽管它通过两条路径到达它（图中的“菱形”），而不依赖于 `items` 的 effect 则永远不会运行。

## 示例

一个大约 100 行的紧凑信号实现，后面是构建在它之上的结账购物车。它支持信号、惰性的 computed、带有清理的 effect 以及批处理。真正的库会添加相等性截断、循环检测和更好的调度，但核心机制就是这些。

```typescript
interface Source { observers: Set<Observer> }
interface Observer { sources: Set<Source>; markStale(): void }

let currentObserver: Observer | null = null;
let batchDepth = 0;
let flushing = false;
const queuedEffects = new Set<EffectNode>();

function track(source: Source): void {
  if (!currentObserver) return;
  source.observers.add(currentObserver);
  currentObserver.sources.add(source);
}

function notify(source: Source): void {
  for (const observer of [...source.observers]) observer.markStale();
}

function untrackAll(observer: Observer): void {
  for (const source of observer.sources) source.observers.delete(observer);
  observer.sources.clear();
}

function runTracked<T>(observer: Observer, fn: () => T): T {
  untrackAll(observer); // dependencies are re-discovered on every run
  const previous = currentObserver;
  currentObserver = observer;
  try {
    return fn();
  } finally {
    currentObserver = previous;
  }
}

export interface ReadonlySignal<T> { readonly value: T; peek(): T }
export interface Signal<T> extends ReadonlySignal<T> { value: T }

class SignalNode<T> implements Source, Signal<T> {
  readonly observers = new Set<Observer>();
  constructor(private current: T) {}
  get value(): T { track(this); return this.current; }
  set value(next: T) {
    if (Object.is(next, this.current)) return;
    this.current = next;
    batch(() => notify(this));
  }
  peek(): T { return this.current; }
}

class ComputedNode<T> implements Source, Observer, ReadonlySignal<T> {
  readonly observers = new Set<Observer>();
  readonly sources = new Set<Source>();
  private stale = true;
  private cached: T | undefined;
  constructor(private readonly compute: () => T) {}
  markStale(): void {
    if (this.stale) return;
    this.stale = true;
    notify(this);
  }
  get value(): T { track(this); return this.peek(); }
  peek(): T {
    if (this.stale) {
      this.cached = runTracked(this, this.compute);
      this.stale = false;
    }
    return this.cached as T;
  }
}

class EffectNode implements Observer {
  readonly sources = new Set<Source>();
  private cleanup: (() => void) | undefined;
  private disposed = false;
  constructor(private readonly fn: () => void | (() => void)) {}
  markStale(): void { if (!this.disposed) queuedEffects.add(this); }
  run(): void {
    if (this.disposed) return;
    this.cleanup?.();
    const result = runTracked(this, this.fn);
    this.cleanup = typeof result === "function" ? result : undefined;
  }
  dispose(): void {
    this.disposed = true;
    this.cleanup?.();
    untrackAll(this);
    queuedEffects.delete(this);
  }
}

function flushEffects(): void {
  if (flushing) return; // the outer loop will pick up newly queued effects
  flushing = true;
  try {
    while (queuedEffects.size > 0) {
      const effects = [...queuedEffects];
      queuedEffects.clear();
      for (const effect of effects) effect.run();
    }
  } finally {
    flushing = false;
  }
}

export function batch<T>(fn: () => T): T {
  batchDepth++;
  try {
    return fn();
  } finally {
    if (--batchDepth === 0) flushEffects();
  }
}

export function signal<T>(initial: T): Signal<T> {
  return new SignalNode(initial);
}

export function computed<T>(fn: () => T): ReadonlySignal<T> {
  return new ComputedNode(fn);
}

export function effect(fn: () => void | (() => void)): () => void {
  const node = new EffectNode(fn);
  node.run();
  return () => node.dispose();
}
```

购物车只声明一次它的状态和派生。Effect 把单个的值绑定到单个的 DOM 节点上，所以一次数量变化只会触及显示一个变化了的数字的文本。

```typescript
interface LineItem { sku: string; name: string; unitCents: number; quantity: number }
interface Coupon { code: string; percentOff: number }

const FREE_SHIPPING_CENTS = 7_500;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

const items = signal<readonly LineItem[]>([
  { sku: "TENT-2P", name: "Two-person tent", unitCents: 18_900, quantity: 1 },
  { sku: "MUG-TI", name: "Titanium mug", unitCents: 2_400, quantity: 2 },
]);
const coupon = signal<Coupon | null>(null);
const addressValid = signal(false);

const subtotal = computed(() => items.value.reduce((sum, i) => sum + i.unitCents * i.quantity, 0));
const discount = computed(() => {
  const c = coupon.value;
  return c ? Math.round((subtotal.value * c.percentOff) / 100) : 0;
});
const shipping = computed(() => (subtotal.value - discount.value >= FREE_SHIPPING_CENTS ? 0 : 899));
const total = computed(() => subtotal.value - discount.value + shipping.value);
const canPlaceOrder = computed(() => items.value.length > 0 && addressValid.value);

function bindText(selector: string, source: ReadonlySignal<number>): () => void {
  const node = document.querySelector(selector);
  if (!node) throw new Error(`missing ${selector}`);
  return effect(() => {
    node.textContent = usd.format(source.value / 100);
  });
}

bindText("#subtotal", subtotal);
bindText("#discount", discount);
bindText("#total", total);

effect(() => {
  const banner = document.querySelector<HTMLElement>("#free-shipping");
  if (banner) banner.hidden = shipping.value !== 0;
});

effect(() => {
  const button = document.querySelector<HTMLButtonElement>("#place-order");
  if (button) button.disabled = !canPlaceOrder.value;
});

export function setQuantity(sku: string, quantity: number): void {
  items.value = items.value
    .map((i) => (i.sku === sku ? { ...i, quantity } : i))
    .filter((i) => i.quantity > 0);
}

export function applyCouponAndAddress(code: string, percentOff: number): void {
  // One batch: effects run once, after both writes, and never see half the change.
  batch(() => {
    coupon.value = { code, percentOff };
    addressValid.value = true;
  });
}

setQuantity("MUG-TI", 3);
```

注意 `items` 被替换为一个新的数组，而不是被就地修改。信号用 `Object.is` 进行比较，所以就地修改不会被注意到；不可变的更新（或者一个深度响应式的存储）是契约的一部分。

## 何时使用

- 有大量派生状态的界面：带有验证的表单、购物车与定价、仪表盘、编辑器、电子表格。
- 频繁的、小的更新，在那里重新渲染整棵组件树的成本太高，例如实时数据、拖动交互，以及由状态驱动的动画。
- 你希望组件和模块在没有一个中央派发器、也没有手工订阅和取消订阅代码的情况下共享状态。
- 你的框架是构建在信号之上的（Solid、Preact Signals、Angular、Vue、Svelte 5、Qwik）；使用它的原语，而不是在其上再叠加另一个状态系统。
- 你需要派生值的一致性保证：没有由应用了一半的变化计算出来的可见状态。

## 何时不使用

- 几乎没有共享状态或派生状态的简单屏幕，在那里局部的组件状态和重新渲染已经足够快了。
- 当团队看重一份显式的、可重放的、记录每一次状态变化的日志时（时间旅行调试、对用户动作的审计）。[Flux](../flux/)或[模型-视图-更新](../模型-视图-更新/)让每一次变化都成为一条显式的消息。
- 对带有时间语义的事件流进行建模（防抖、窗口化、合并多个来源）。一个信号持有的是一个当前值；对于时间维度，使用一个流库或[防抖与节流](../防抖与节流/)。
- 在一个其渲染模型不是为此构建的框架内部。把信号硬加到一个基于重新渲染的框架上，可能会造成两个相互竞争的事实来源。
- 当代码严重依赖于就地修改嵌套的对象、而你又无法采用不可变的更新或一个深度响应式的存储时。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 更新只触及依赖于变化的东西 | 隐式的依赖比显式的订阅更难追溯 |
| 派生值自动地保持一致，没有毛刺 | 在一个追踪上下文之外进行读取会悄无声息地不进行订阅 |
| 惰性的 computed 在有东西读取它们之前不需要任何成本 | 写入信号的 effect 可能会造成循环和更新的连锁反应 |
| 写入者永远不需要知道读取者 | 相等性语义会让人感到意外（修改不会被注意到） |
| 动态的依赖能正确地处理条件逻辑 | 如果 effect 没有随它们的所有者一起被释放，就会发生内存泄漏 |

核心矛盾在于自动与显式之间。信号通过替你追踪依赖，消除了一整类缺陷（被遗忘的更新、重复的重新计算、不一致的派生状态），而作为交换，数据的流动只在运行时才可见。当某个东西意外地更新时，你调试的是这个图，而不是从上到下地阅读代码。让图保持浅层并且命名良好，把副作用保持在少数几个归属清晰的 effect 中，并优先使用 computed，而不是写入其他信号的 effect。

## 实现要点

- **优先使用 computed 而不是 effect。** 用 `computed` 派生值；把 effect 留给与外部世界（DOM、存储、网络）的边界。一个写入信号的 effect 是循环的一个常见来源。
- **拥有并释放 effect。** 把每一个 effect 绑定到一个会释放它的组件或作用域上，否则订阅会比它们所更新的元素存活得更久。框架通过所有权树来做到这一点。
- **使用 `peek` 进行不被追踪的读取。** 在不订阅的情况下进行读取，在事件处理器中以及对于不应当触发重新运行的值都很有用。
- **对相关的写入进行批处理。** 把属于一起的写入分组，使 effect 只运行一次，并看到一个一致的状态。
- **相等性截断。** 当一个 computed 的新值等于旧值时，生产环境的实现会停止传播；在把上面那个玩具实现用于任何真实的用途之前，先添加这一点。
- **异步数据。** 信号是同步的。把获取操作包裹在一个资源抽象中，它把加载中、错误和值作为信号暴露出来，并取消过时的请求。
- **测试图，而不是 DOM。** Computed 是信号的纯函数：设置输入，读取输出，不需要渲染。

## 已知应用

- Knockout（2010 年）在一个[模型-视图-视图模型](../模型-视图-视图模型/)的环境中，把带有自动依赖追踪的可观察对象和计算可观察对象引入了主流的 Web 开发。
- MobX 把同样的模型应用于应用状态，通常与 React 一起使用。
- S.js 和 Solid 让“信号”成为一个专门的术语，并构建了一个直接根据信号更新 DOM 节点的渲染器，没有虚拟 DOM。
- Vue 的 `ref` 和 `computed`、Preact Signals、Angular signals、Svelte 5 runes 以及 Qwik 都构建在信号式的响应式之上。
- 一个为 JavaScript 添加信号的 TC39 提案在 2024 年进入了 Stage 1，旨在为各个框架提供一个共享的、可互操作的核心。

## 相关模式

- [观察者模式](../观察者模式/)：底层的订阅思想；信号让订阅变得自动，并增加了被缓存的派生。
- [记忆化](../记忆化/)：computed 是缓存由依赖追踪来使其失效的记忆化函数。
- [惰性求值](../惰性求值/)：computed 只在被读取时求值，所以未被使用的派生不需要任何成本。
- [模型-视图-视图模型](../模型-视图-视图模型/)：由可观察对象构建的视图模型是信号式响应式的第一次广泛应用。
- [Flux](../flux/)：通过一个派发器和存储来集中处理变化；信号则通过一个图来分散地传播变化。
- [模型-视图-更新](../模型-视图-更新/)：在每一条消息之后根据单一的状态重新计算视图；信号只更新受影响的部分。
- [提供者模式](../提供者模式/)：把共享的信号交给一棵组件子树的一种常见方式。

## 参考文献与延伸阅读

- TC39，“Signals”提案仓库（Stage 1）。<https://github.com/tc39/proposal-signals>
- Solid 文档，“Reactivity”。<https://docs.solidjs.com/concepts/reactivity>
- Ryan Carniato，“A Hands-on Introduction to Fine-Grained Reactivity”，DEV Community。<https://dev.to/ryansolid/a-hands-on-introduction-to-fine-grained-reactivity-3ndf>
- Angular 文档，“Signals”。<https://angular.dev/guide/signals>
- Preact 文档，“Signals”。<https://preactjs.com/guide/v10/signals/>
- Vue.js 文档，“Reactivity in Depth”。<https://vuejs.org/guide/extras/reactivity-in-depth.html>
- Knockout 文档，“Observables”。<https://knockoutjs.com/documentation/observables.html>
- Adam Haile，S.js 仓库。<https://github.com/adamhaile/S>
- MobX 文档。<https://mobx.js.org/README.html>
- Wikipedia，“Reactive programming”。<https://en.wikipedia.org/wiki/Reactive_programming>
