---
title: 观察者模式
slug: 观察者模式
category: object-oriented-design
kind: pattern
summary: 让一个对象通过订阅接口向任意数量感兴趣的对象宣布它的变化，使宣布者永远不必知道谁在收听，也不必知道它们如何处理这个消息。
aliases:
  - 依赖者
  - 发布-订阅
  - 监听器
  - Dependents
  - Publish-Subscribe
  - Listener
tags:
  - gof
  - behavioral
  - events
  - decoupling
related:
  - 发布-订阅通道
  - 中介者模式
  - 信号
  - 模型-视图-控制器
  - 领域事件
  - 事件驱动架构
  - 命令模式
---
# 观察者模式

## 概要

观察者模式让一个对象（主题）维护一份依赖者（观察者）列表，并在自己的状态发生变化时自动通知它们。主题只知道它的观察者实现了一个小小的通知接口，所以你可以增加、移除或替换对某个变化的反应，而不必触碰引起变化的代码。浏览器中每一次调用 `addEventListener`，都是它的一个实例。

## 别名

依赖者（Dependents）、发布-订阅（Publish-Subscribe）、监听器（Listener）。《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书列出了前两个；“依赖者”来自这个模式所脱胎的 Smalltalk-80 机制。“监听器”是 Java、JavaScript 和大多数用户界面工具包中的日常名称。如今，“发布-订阅”通常指一种更大的东西，即基于代理的消息传递风格，本页下文会对两者加以区分。

## 意图

定义对象间的一种一对多的依赖关系，当一个对象的状态发生改变时，所有依赖于它的对象都得到通知并被自动更新，而发生变化的对象并不与其依赖者的具体类耦合。

## 问题

以一家小型网店的库存台账为例。它记录每一次库存调整：收到的货物、拣出的订单、核销的损坏商品。台账最初编写的时候，每次调整之后只做一件事：保存新的数量。

后来，采购部门要求在某个商品跌破再订货点时发出提醒。店面团队需要清除商品页面的缓存，以免顾客在已经售罄的商品上还看到“有货”。财务部门想要一条审计轨迹。客服部门想要一个实时仪表盘。每一项要求都给 `adjust()` 增加了一行：

```typescript
adjust(sku: string, delta: number, reason: string): void {
  const after = (this.onHand.get(sku) ?? 0) + delta;
  this.onHand.set(sku, after);
  this.purchasing.checkReorderPoint(sku, after);
  this.storefrontCache.invalidate(sku);
  this.auditLog.append({ sku, delta, reason });
  this.dashboardSocket.broadcast({ sku, after });
}
```

台账现在导入了采购、缓存、审计和 WebSocket 的代码。不准备四个伪对象，你就无法测试它。一个出故障的 WebSocket 可能会中止一次已经保存了的库存调整。增加第五个反应，意味着要编辑一个本应只了解库存的类，而每个想要对库存变化做出反应的团队，都不得不与拥有台账的团队进行协商。依赖的箭头指错了方向：底层的簿记代码知道每一项关心它的功能。

## 背景与制约因素

- **一次变化，多个反应。** 一次状态变化对系统的好几个部分都很重要，而且这份列表还在不断增长。
- **来源应当保持无知。** 发生变化的对象不应依赖于做出反应的功能，否则它会变成一个每个团队都要编辑的枢纽。
- **反应在运行时来来去去。** 仪表盘在用户打开它时订阅，并且必须在标签页关闭时停止。
- **一致性很重要。** 观察者需要看到变化之后的状态，而不是变化进行到一半时的状态。
- **故障决不能扩散。** 一个出错的反应不应阻止其他反应，也不应破坏变化本身。
- **隐式的流程难以追踪。** 你解耦得越多，就越难通过阅读代码来回答“库存变化时会发生什么？”。

## 解决方案

给主题提供注册和注销观察者的方式，以及一个由这些观察者实现的单一通知接口。当主题的状态发生变化时，它遍历自己的列表并调用每一个观察者。主题并不关心观察者做什么，观察者之间也互不关心。

参与者包括：

- **主题（Subject）**：知道它的观察者，并提供 `subscribe` 和 `unsubscribe` 操作。在示例中，它就是 `StockLedger`。
- **观察者（Observer）**：通知接口，通常是单个方法，或者在 TypeScript 中是一个函数类型，例如 `(event: StockChanged) => void`。
- **具体主题（Concrete subject）**：持有人们感兴趣的状态，并在它变化时通知观察者。
- **具体观察者（Concrete observers）**：各种反应，例如再订货提醒和缓存失效。每个观察者都保存它与主题保持一致所需的任何状态。

传递消息有两种方式。在**推模型**中，主题发送变化的细节（哪个商品、变化前后的数量）。在**拉模型**中，它只发送“有东西变了”，由观察者向主题查询自己需要的东西。推模型更高效，并且让观察者不依赖于主题的查询接口；拉模型让通知保持很小，并让每个观察者只读取它确切需要的内容。大多数现代代码推送一个有类型的事件对象。

观察者模式是[依赖倒置原则](../依赖倒置原则/)的一种应用：台账依赖于一个由它自己拥有的抽象（监听器类型），而各项功能依赖于台账，绝不会反过来。

## 结构

```mermaid
classDiagram
    class Observable~E~ {
        <<interface>>
        +subscribe(listener, options) Subscription
    }
    class Subject~E~ {
        -listeners: Set~Listener~
        +subscribe(listener, options) Subscription
        +emit(event)
    }
    class StockLedger {
        -onHand: Map
        +stockChanged: Observable~StockChanged~
        +adjust(sku, delta, reason)
    }
    class ReorderAlert
    class CacheInvalidator
    class AuditTrail
    Observable <|.. Subject
    StockLedger *-- Subject : owns
    Subject o--> "0..*" ReorderAlert : notifies
    Subject o--> "0..*" CacheInvalidator : notifies
    Subject o--> "0..*" AuditTrail : notifies
```

台账拥有一个 `Subject`，并且只以 `Observable` 的形式把它暴露给外部世界，所以调用者可以订阅，却无法伪造一次库存变化。每次调整之后，台账都会发出一个 `StockChanged` 事件。主题依次调用每一个已注册的监听器。监听器之间从不相互调用，台账也永远不会知道它们的具体类型。

## 示例

首先是一个小小的、可复用的主题。它返回一个订阅句柄，而不是要求调用者保留对自己函数的引用；它支持通过 `AbortSignal` 取消订阅；它遍历一份快照，使监听器可以在通知期间取消订阅；它还隔离故障，使一个出错的监听器不会饿死其余的监听器。

```typescript
type Listener<E> = (event: E) => void;

interface Subscription {
  unsubscribe(): void;
}

interface Observable<E> {
  subscribe(listener: Listener<E>, options?: { signal?: AbortSignal }): Subscription;
}

class Subject<E> implements Observable<E> {
  private readonly listeners = new Set<Listener<E>>();

  constructor(private readonly onListenerError: (error: unknown) => void = console.error) {}

  subscribe(listener: Listener<E>, options: { signal?: AbortSignal } = {}): Subscription {
    // Wrap so the same function can be subscribed twice and removed independently.
    const entry: Listener<E> = (event) => listener(event);
    this.listeners.add(entry);
    const unsubscribe = (): void => {
      this.listeners.delete(entry);
    };
    options.signal?.addEventListener("abort", unsubscribe, { once: true });
    return { unsubscribe };
  }

  emit(event: E): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(event);
      } catch (error) {
        this.onListenerError(error);
      }
    }
  }

  get size(): number {
    return this.listeners.size;
  }
}
```

台账拥有这个主题，并在自身状态一致之后发布一个有类型的、不可变的事件：

```typescript
interface StockChanged {
  readonly sku: string;
  readonly before: number;
  readonly after: number;
  readonly reason: string;
  readonly at: Date;
}

class StockLedger {
  private readonly onHand = new Map<string, number>();
  private readonly changes = new Subject<StockChanged>();
  readonly stockChanged: Observable<StockChanged> = this.changes;

  quantity(sku: string): number {
    return this.onHand.get(sku) ?? 0;
  }

  adjust(sku: string, delta: number, reason: string): void {
    const before = this.quantity(sku);
    const after = before + delta;
    if (after < 0) throw new RangeError(`Cannot remove ${-delta} of ${sku}; only ${before} on hand`);
    this.onHand.set(sku, after);
    // Notify last, once the ledger is consistent.
    this.changes.emit({ sku, before, after, reason, at: new Date() });
  }
}
```

每个团队各自连接自己的反应，而不必编辑台账：

```typescript
const ledger = new StockLedger();

const reorderPoints = new Map([["KETTLE-01", 5], ["MUG-02", 20]]);
const reorderQueue: string[] = [];
ledger.stockChanged.subscribe(({ sku, before, after }) => {
  const point = reorderPoints.get(sku);
  // Fire only when crossing the threshold, not on every sale below it.
  if (point !== undefined && before > point && after <= point) reorderQueue.push(sku);
});

const productPageCache = new Map<string, string>([["KETTLE-01", "<html>...</html>"]]);
ledger.stockChanged.subscribe(({ sku }) => productPageCache.delete(sku));

const auditTrail: string[] = [];
ledger.stockChanged.subscribe((e) =>
  auditTrail.push(`${e.at.toISOString()} ${e.sku} ${e.before} -> ${e.after} (${e.reason})`),
);

// A support dashboard listens only while it is open.
const dashboard = new AbortController();
ledger.stockChanged.subscribe((e) => console.log("live:", e.sku, e.after), { signal: dashboard.signal });

ledger.adjust("KETTLE-01", 8, "received PO-7731");
ledger.adjust("KETTLE-01", -4, "order 1042");
dashboard.abort(); // the tab closed; no more live updates
ledger.adjust("KETTLE-01", -1, "order 1043");

console.log(reorderQueue);          // ["KETTLE-01"]
console.log(productPageCache.size); // 0
console.log(auditTrail.length);     // 3
```

台账现在没有任何来自采购、缓存或审计的导入。它的测试检查数量，如果在意的话，还可以订阅一个把事件记录到数组中的监听器。

## 何时使用

- 一个对象的变化必须触发其他对象的反应，而你不希望发生变化的对象知道这些反应是什么。
- 感兴趣的各方在运行时会变化：视图打开又关闭，插件被加载，会话开始又结束。
- 几个独立的功能对同一个进程内事件做出反应，并且由不同的人负责。
- 你在构建一个视图必须与模型保持同步的用户界面，这正是这个模式在[模型-视图-控制器](../模型-视图-控制器/)中的发源地。
- 下层需要通知上层，却不依赖于上层，例如一个领域对象向应用代码报告一个[领域事件](../领域事件/)。

## 何时不使用

- 只有一个反应，而且它属于同一个用例。直接调用方法更清晰，也更容易调试。
- 只有反应成功，这次变化才算数（先扣款，再把订单标记为已支付）。把一个必需的步骤藏在通知之后，会让故障很容易被忽视；应当显式调用它，或者使用事务。
- 监听器位于其他进程中，或者必须在重启之后继续存在。应使用带有代理的[发布-订阅通道](../发布-订阅通道/)，它增加了内存中的列表无法提供的持久性、重试和投递保证。
- 许多对象需要以复杂的方式相互协调。大量相互观察的观察者会变成一张隐藏调用的网；而[中介者模式](../中介者模式/)则把这些逻辑集中起来。
- 你在用户界面中从其他值派生出新的值。[信号](../信号/)和类似的响应式原语会自动追踪依赖关系，避免多余的重新计算，而手写的观察者做不到这一点。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 主题与具体观察者解耦；依赖关系从功能指向核心 | 控制流是隐式的；“这个变化时会发生什么？”需要借助调试器或搜索，而不是阅读 |
| 增加新的反应不必编辑主题 | 被遗忘的订阅会让对象一直存活并持续运行（失效监听器问题） |
| 观察者可以在运行时增加和移除 | 通知顺序通常是未指定的，悄悄依赖于它的代码迟早会出问题 |
| 每个反应都很小，可以单独测试 | 一个廉价的变化可能引发一连串代价高昂的更新，包括更新循环 |
| 广播很自然：一次发出就能抵达每一个感兴趣的一方 | 错误处理很别扭：一个主题从未知晓的监听器出了故障，该由谁来得知？ |

核心矛盾在于解耦与可追溯性之间。观察者模式让主题对它的依赖者一无所知，这正是它的全部意义所在，而同样的无知也让系统的行为更难看清。直接调用可以用“转到定义”来追踪；通知则不行。在那些来源确实不应知道反应的真正边界上使用观察者模式，让事件类型保持明确且数量少，并给每个观察者一项清晰的职责，使那张隐藏的图小到足以装进你的脑子里。

## 实现要点

- **在状态一致之后再通知。** 在修改方法的末尾发出通知。如果观察者能看到一个更新到一半的主题，它们就会读到错误的值；如果它们回调主题，还可能破坏它。
- **始终提供退出的途径。** 返回一个取消订阅的函数或一个可释放的句柄，或者接受一个 `AbortSignal`。[失效监听器问题](https://en.wikipedia.org/wiki/Lapsed_listener_problem)，即主题让一个已经死去的视图继续存活，是长时间运行的应用中最常见的观察者缺陷。在某些语言中，弱引用会有所帮助，但会让投递取决于垃圾回收的时机。
- **遍历一份快照。** 观察者经常在通知期间取消订阅，或者为别人订阅。先复制列表可以避免调用被跳过或重复。
- **防范重入和循环。** 如果一个观察者修改了主题，主题就会在仍在发出通知的时候再次发出通知。要么禁止这样做，要么把嵌套的通知排队，直到当前这一轮结束，要么让更新具有幂等性，使循环自行消亡。
- **决定同步投递还是异步投递。** 同步投递是可预测的，并能让异常浮现出来；异步投递（借助 `queueMicrotask` 或队列）让主题保持快速，但会失去顺序和栈跟踪。Node.js 的 `EventEmitter` 在设计上就是同步的。
- **对频繁变化的主题进行批处理。** 一次修改一万行的批量导入，不应发送一万条通知。合并变化，每批只发出一次。
- **为事件加上类型。** 一个可辨识联合，或者每种事件类型一个主题，可以给观察者带来编译时检查。以字符串作为事件名，正是监听器拼写错误藏身的地方。
- **把观察者当作普通函数来测试。** 给它们一个事件，并对结果进行断言。测试主题时，订阅一个间谍对象，并检查它收到了什么。

## 已知应用

- 浏览器 DOM：`EventTarget.addEventListener`，还有 `MutationObserver`、`IntersectionObserver` 和 `ResizeObserver`，它们的名字中就带着这个模式。
- Node.js 的 `EventEmitter`，它是流、HTTP 服务器以及标准库中许多部分的基础。
- Java 的 `java.util.Observable` 和 `Observer`，它们在 Java 9 中被弃用，而 JavaBeans 的 `PropertyChangeListener` 在实践中取代了它们。
- .NET 的事件，以及基础类库中的 `IObservable<T>` 和 `IObserver<T>` 接口。
- RxJS 和其他 ReactiveX 库，它们用完成、错误和可组合的操作符扩展了观察者模式。
- 最初的模型-视图-控制器背后的 Smalltalk-80 依赖者机制。

## 相关模式

- [发布-订阅通道](../发布-订阅通道/)：消息领域的近亲；一个代理位于发布者和订阅者之间，常常跨越进程，并具有持久性。观察者模式是进程内的、直接的。
- [中介者模式](../中介者模式/)：把许多对象之间的交互集中起来；观察者模式则分散反应，并让来源保持无知。中介者常常用观察者来实现。
- [信号](../信号/)：会自动追踪自身依赖关系的响应式值，是观察者模式针对派生的用户界面状态的一种改良。
- [模型-视图-控制器](../模型-视图-控制器/)：在这种架构中，观察者模式让视图与模型保持同步。
- [领域事件](../领域事件/)：为已经发生的业务事实命名；观察者模式是在进程内传递它的一种方式。
- [事件驱动架构](../事件驱动架构/)：在系统规模上应用同样的思想，事件会跨越服务边界。
- [命令模式](../命令模式/)：把一个请求变成一个对象；观察者常常接收命令或把命令放入队列，而不是直接采取行动。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。观察者模式最初的目录条目。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。第 2 章用观察者模式构建了一个气象站。
- Robert Nystrom，*Game Programming Patterns*，Genever Benning，2014 年，“Observer”。<https://gameprogrammingpatterns.com/observer.html>
- Martin Fowler，“GUI Architectures”，martinfowler.com，2006 年。解释了模型-视图-控制器及其后继者中的观察者同步（Observer Synchronization）。<https://martinfowler.com/eaaDev/uiArchs.html>
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。其中有一章一步步推导出了观察者模式。
- Node.js 文档，“Events”。<https://nodejs.org/api/events.html>
- MDN Web Docs，“EventTarget”。<https://developer.mozilla.org/en-US/docs/Web/API/EventTarget>
- ReactiveX，项目网站与简介。<https://reactivex.io/>
- Wikipedia，“Observer pattern”。<https://en.wikipedia.org/wiki/Observer_pattern>
