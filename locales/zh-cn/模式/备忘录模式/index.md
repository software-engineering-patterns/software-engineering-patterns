---
title: 备忘录模式
slug: 备忘录模式
category: object-oriented-design
kind: pattern
summary: 把一个对象的内部状态捕获到一个不透明的快照中，由另一个对象保存并在之后交还，从而在不破坏封装的前提下恢复状态。
aliases:
  - 标记
  - 快照
  - Token
  - Snapshot
tags:
  - gof
  - behavioral
  - undo
  - encapsulation
related:
  - 命令模式
  - 迭代器模式
  - 原型模式
  - 不可变对象
  - 写时复制
  - 快照
  - 事件溯源
  - 乐观界面
---
# 备忘录模式

## 概要

备忘录模式让一个对象（原发器）把它的状态打包成一个只有它自己知道如何读取的快照。另一个对象（负责人）保存这些快照，并在需要回滚时交还其中一个，但它既不能查看快照的内部，也不能修改它们。你由此获得了撤销、检查点和“假如”实验，而不必把原发器的字段暴露给程序的其余部分。

## 别名

标记（Token），这是《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书列出的别名。在日常使用中，人们会说快照（snapshot）或检查点（checkpoint）。

## 意图

在不破坏[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))性的前提下，捕获一个对象的内部状态，并在该对象之外保存这个状态。这样以后就可将该对象恢复到原先保存的状态。这句话的两半是相互拉扯的，而这个模式的存在就是为了同时满足两者：状态离开了对象，但除了对象本身，谁也读不了它。

## 问题

设想一个 B2B 销售团队用来为企业客户的办公家具报价的报价构建工具。一份报价包含若干明细行、数量、一个协商好的折扣、一个到期日，以及一组业务规则：折扣不得超过 40%，数量必须为正，并且在报价可以发出之前，总额必须保持在利润底线之上。

销售代表提出了三项要求：

- **撤销**，要能撤销好几步，因为他们会一边与客户通电话一边做各种尝试。
- **假设情景**：“告诉我在标价上涨 5%、折扣为 15% 时的总额，如果它低于底线，就把一切恢复原样。”
- **安全的批量操作**：对每一行重新定价，要么完全成功，要么让报价保持原样。

快速的解决方案是让历史组件复制报价的字段：`history.push({ lines: quote.lines, discount: quote.discount, ... })`。这迫使 `Quote` 类为每个字段都暴露公开的 getter 和 setter，以便历史组件读写它们。几周之内，其他代码就开始直接使用这些 setter，绕过了折扣校验，于是一份带有 55% 折扣的报价被发到了客户手中。当团队增加了一个 `validUntil` 字段时，历史组件并没有复制它，所以撤销悄无声息地留下了被修改过的到期日。而且由于 `quote.lines` 是一个在报价与历史记录之间共享的可变数组，编辑一个数量时，“已保存”的副本也跟着变了。

根本的问题在于：回滚需要对象之外的某个东西来保存它的状态，而做到这一点的显而易见的方式，却破坏了对象保护其自身不变式的能力。

## 背景与制约因素

- **状态必须存放在对象之外。** 撤销栈、检查点和草稿存放在其他组件中，有着不同的生命周期。
- **对象必须保持对其不变式的控制。** 为了能保存和恢复而开放所有字段，会招致滥用。
- **保存的状态必须完整且一致。** 一个遗漏了字段、或者共享了可变引用的快照，比没有快照还糟糕。
- **快照可能代价高昂。** 为每一次按键都复制一个庞大的对象图，会耗费内存和时间。
- **保存者不应依赖于格式。** 如果历史组件知道报价的字段，那么每一次字段变化都会波及它。

## 解决方案

让原发器自己创建快照。它返回一个备忘录对象，其内容只对原发器可见。负责人接收备忘录，以它喜欢的任何方式保存它们，之后再把其中一个交还给原发器的 `restore` 方法。负责人只能看到一个窄接口（也许是一个标签和一个时间戳）；原发器则能看到完整的状态。

参与者包括：

- **原发器（Originator）**：其状态被保存的对象，例如 `Quote`。它为自己当前的状态创建备忘录，并从备忘录中恢复自己。
- **备忘录（Memento）**：快照。它向其他所有对象暴露一个窄接口，向原发器暴露一个宽接口。
- **负责人（Caretaker）**：保管备忘录，但不检查也不修改它们，例如带有撤销栈和重做栈的 `QuoteHistory`。

C++ 用 `friend` 类来实现“对原发器是宽接口，对其他所有对象是窄接口”的划分。TypeScript 没有友元，但一个从备忘录映射到状态的模块级 `WeakMap` 可以达到同样的效果：负责人持有的对象只带有一个标签，只有原发器所在模块中的代码才能查到它背后的状态。

快照的代价取决于状态的表示方式。如果原发器的状态是可变的，备忘录就必须保存一份深拷贝。如果状态是一个在每次变化时都被替换的[不可变对象](../不可变对象/)，那么快照只是一个引用，而相继的快照会共享它们的大部分结构。这一思想与[写时复制](../写时复制/)很接近，正是它让现代状态库中的撤销变得廉价。

## 结构

```mermaid
classDiagram
    class Quote {
        -state: QuoteState
        +addLine(line)
        +applyDiscount(percent)
        +save(label) QuoteMemento
        +restore(memento)
    }
    class QuoteMemento {
        +label: string
        +takenAt: Date
    }
    class QuoteState {
        <<private to Quote module>>
        lines
        discountPercent
        validUntil
    }
    class QuoteHistory {
        -undoStack: QuoteMemento[]
        -redoStack: QuoteMemento[]
        +record(label, change)
        +undo()
        +redo()
    }
    Quote ..> QuoteMemento : creates
    Quote ..> QuoteState : reads behind memento
    QuoteHistory o--> QuoteMemento : stores, never inspects
    QuoteHistory --> Quote : save and restore
```

`QuoteHistory` 在每次变化之前要求 `Quote` 保存自己，并把得到的备忘录压入它的撤销栈。撤销时，它把一个备忘录交还给 `Quote.restore`。备忘录的公开形态只携带一个标签和一个时间戳；完整的 `QuoteState` 位于它的背后，存放在只有报价所在模块才能读取的存储中。

## 示例

原发器把它的状态保存为一个不可变值，并在每次变化时替换它。这让快照成为常数时间操作，并保证没有人能够修改已保存的状态：

```typescript
// quote.ts
export interface QuoteLine {
  readonly sku: string;
  readonly description: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface QuoteState {
  readonly customerId: string;
  readonly lines: readonly QuoteLine[];
  readonly discountPercent: number;
  readonly validUntil: string;
}

// The narrow interface everyone else sees.
export interface QuoteMemento {
  readonly label: string;
  readonly takenAt: Date;
}

// The wide interface: only this module can read what a memento holds.
const snapshots = new WeakMap<QuoteMemento, { owner: Quote; state: QuoteState }>();

export class Quote {
  private state: QuoteState;

  constructor(customerId: string, validUntil: string) {
    this.state = { customerId, lines: [], discountPercent: 0, validUntil };
  }

  addLine(line: QuoteLine): void {
    if (line.quantity <= 0) throw new RangeError("quantity must be positive");
    this.state = { ...this.state, lines: [...this.state.lines, Object.freeze({ ...line })] };
  }

  applyDiscount(percent: number): void {
    if (percent < 0 || percent > 40) throw new RangeError("discount must be between 0 and 40 percent");
    this.state = { ...this.state, discountPercent: percent };
  }

  repriceAll(factor: number): void {
    const lines = this.state.lines.map((l) => ({ ...l, unitPriceCents: Math.round(l.unitPriceCents * factor) }));
    this.state = { ...this.state, lines };
  }

  extend(validUntil: string): void {
    this.state = { ...this.state, validUntil };
  }

  get totalCents(): number {
    const gross = this.state.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    return Math.round(gross * (1 - this.state.discountPercent / 100));
  }

  save(label: string): QuoteMemento {
    const memento: QuoteMemento = Object.freeze({ label, takenAt: new Date() });
    snapshots.set(memento, { owner: this, state: this.state }); // immutable, so no copy needed
    return memento;
  }

  restore(memento: QuoteMemento): void {
    const entry = snapshots.get(memento);
    if (!entry || entry.owner !== this) throw new Error("memento does not belong to this quote");
    this.state = entry.state;
  }
}
```

负责人管理历史记录。它从来看不到任何一条明细行或一个折扣：

```typescript
// quote-history.ts
import type { Quote, QuoteMemento } from "./quote";

export class QuoteHistory {
  private readonly undoStack: QuoteMemento[] = [];
  private readonly redoStack: QuoteMemento[] = [];

  constructor(private readonly quote: Quote, private readonly limit = 100) {}

  record<T>(label: string, change: () => T): T {
    const before = this.quote.save(label);
    try {
      const result = change();
      this.undoStack.push(before);
      if (this.undoStack.length > this.limit) this.undoStack.shift();
      this.redoStack.length = 0;
      return result;
    } catch (error) {
      this.quote.restore(before); // a failed change leaves no trace
      throw error;
    }
  }

  undo(): string | undefined {
    const memento = this.undoStack.pop();
    if (!memento) return undefined;
    this.redoStack.push(this.quote.save(memento.label));
    this.quote.restore(memento);
    return memento.label;
  }

  redo(): string | undefined {
    const memento = this.redoStack.pop();
    if (!memento) return undefined;
    this.undoStack.push(this.quote.save(memento.label));
    this.quote.restore(memento);
    return memento.label;
  }

  get entries(): string[] {
    return this.undoStack.map((m) => `${m.takenAt.toISOString()}  ${m.label}`);
  }
}
```

在使用中，每一次编辑都经过负责人，而一次假设实验就是一个检查点加上一次有条件的恢复：

```typescript
import { Quote } from "./quote";
import { QuoteHistory } from "./quote-history";

const quote = new Quote("acme-corp", "2027-01-15");
const history = new QuoteHistory(quote);

history.record("Add standing desks", () =>
  quote.addLine({ sku: "DESK-STD", description: "Standing desk", quantity: 20, unitPriceCents: 48_000 }));
history.record("Add chairs", () =>
  quote.addLine({ sku: "CHAIR-ERG", description: "Ergonomic chair", quantity: 20, unitPriceCents: 32_000 }));
history.record("Volume discount", () => quote.applyDiscount(12));
quote.totalCents; // 1_408_000

history.undo();   // "Volume discount"
quote.totalCents; // 1_600_000
history.redo();

try {
  history.record("Manager override", () => quote.applyDiscount(55));
} catch {
  quote.totalCents; // still 1_408_000; the failed change was rolled back
}

// What-if: raise list prices 5% and offer 15% off; keep it only above the margin floor.
const checkpoint = quote.save("before what-if");
quote.repriceAll(1.05);
quote.applyDiscount(15);
if (quote.totalCents < 1_450_000) quote.restore(checkpoint);
quote.totalCents; // 1_408_000: the scenario came to 1_428_000, below the floor, so it was rolled back
```

注意负责人做不到的事情：它无法通过写入一个字段来设置 55% 的折扣，它不会忘记 `validUntil` 字段，它也无法通过修改一个数组来破坏已保存的状态。向 `QuoteState` 增加一个新字段，不需要对 `QuoteHistory` 做任何修改。

## 何时使用

- 你需要撤销和重做，而手工逆转每一个操作会很复杂或容易出错。
- 你需要检查点：尝试一个操作或一个情景，如果结果无法接受就回滚。
- 一个多步骤的操作必须要么全部完成，要么什么都不做，而这个对象没有内置的事务支持。
- 必须由另一个组件保存一个对象过去的状态，但它不能读取或修改这个状态。
- 你在用户界面中展示乐观的修改，需要在服务器拒绝修改时撤回它们。
- 状态本来就是不可变的，所以快照几乎没有代价，这个模式的成本也很低。

## 何时不使用

- 状态庞大且可变，而快照又会很频繁。每次变化都对庞大的对象图做深拷贝既慢又耗内存；应改用[命令模式](../命令模式/)保存可逆的操作。
- 每个操作都有一个简单而精确的逆操作（“加 5”可以用“减 5”撤销）。一个带有 `undo` 方法的命令比一份完整的快照更轻量。
- 你需要一份持久的、可审计的记录，记下每一次变化及其原因。快照告诉你状态曾经是什么，而不是发生了什么；那是[事件溯源](../事件溯源/)。
- 状态包含外部资源：打开的连接、已发送的邮件、已完成的付款。备忘录恢复的是内存，而不是现实世界。
- 这个对象没有值得保护的不变式。如果它只是一条普通的数据记录，用 `structuredClone` 复制它就很好，正式的模式不会带来任何好处。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 保持封装：只有原发器能读取自己的状态 | 对可变状态做快照需要深拷贝，会耗费时间和内存 |
| 简化了原发器；它不必管理自己的历史记录 | 负责人不知道备忘录有多大，可能会囤积内存 |
| 回滚精确而完整，包括后来新增的字段 | 没有友元访问机制的语言需要变通办法才能让备忘录保持不透明 |
| 适用于任意的变化，而不只是那些有已知逆操作的变化 | 恢复状态会跳过通常产生该状态的领域逻辑，因此副作用和派生数据可能会失去同步 |
| 借助不可变状态和结构共享，代价很低 | 持久化的备忘录需要稳定的、带版本的格式，这又重新引入了耦合 |

核心矛盾在于保存状态与保存操作之间。备忘录记录的是你曾经在哪里，这让回滚变得简单而精确，但可能代价高昂，而且对于你是如何走到那里的只字不提。命令记录的是你做了什么，它紧凑且可解释，但需要为每一个操作提供一个正确的逆操作。许多编辑器两者兼用：用命令来保存历史，而在那些逆操作难以计算的命令内部使用备忘录。

## 实现要点

- **如果可以，就让状态不可变。** 在每次变化时替换一个冻结的状态对象，会把快照变成引用复制，并杜绝意外修改已保存状态的可能。Immer 等库让这一点对于嵌套数据也变得切实可行。
- **否则，就有意识地进行深拷贝。** `structuredClone` 能处理普通数据、映射、集合和日期，但不能处理带有行为的类实例或函数。当状态包含这类对象时，编写一个显式的快照方法。
- **限制负责人的规模。** 按数量或估算的大小为撤销历史设置上限。无限增长的栈是长时间编辑会话中常见的内存泄漏。
- **把备忘录与它的原发器绑定在一起。** 把一个备忘录恢复到错误的对象中是一个隐蔽的缺陷；示例中检查了所有权。
- **当快照很大时，保存增量备忘录。** GoF 一书指出，当变化按照可预测的顺序发生时（例如在撤销栈中），备忘录可以只记录自上一个备忘录以来的变化。
- **持久化备忘录会改变约定。** 为了“继续编辑你的草稿”而保存到磁盘或本地存储中的备忘录，需要一种可序列化的、带版本的格式。把它当作一个模式来对待并进行迁移，就像[快照事件溯源](../快照/)对待它的快照那样。
- **把克隆用作备忘录。** 当原发器已经支持复制自身时，用[原型模式](../原型模式/)式的克隆来产生备忘录是很常见的做法。
- **与迭代结合使用。** 一个[迭代器模式](../迭代器模式/)对象可以把它的位置暴露为一个备忘录，使遍历可以在别处暂停和恢复。
- **把它用于乐观更新。** 在应用一个[乐观 UI](../乐观界面/) 修改之前先取一个备忘录；如果服务器拒绝了，就恢复它。

## 已知应用

- Java Swing 的 `javax.swing.undo` 包中包含 `StateEdit` 和 `StateEditable` 接口，对象在一次编辑之前和之后保存自己的状态，从而可以通过恢复状态来撤销这次编辑。
- Redux 关于实现撤销历史的文档保存了状态树过去和未来的快照，而 Redux DevTools 使用记录下来的状态进行时间旅行调试。
- Immer 产生不可变的、结构共享的状态快照，许多应用把它们用作撤销所需的廉价备忘录。
- SQL 保存点（`SAVEPOINT` 和 `ROLLBACK TO SAVEPOINT`）让一个事务可以回到更早的某个点，这是在数据库内部实现的同一思想。
- 虚拟机和文件系统的[快照](https://en.wikipedia.org/wiki/Snapshot_(computer_storage))捕获系统的状态，以便之后可以恢复，而用户无需知道其内部格式。
- 电子游戏的存档和检查点捕获游戏世界，使玩家可以回到那里。

## 相关模式

- [命令模式](../命令模式/)：命令可以在执行之前保存一个备忘录，并在撤销时恢复它；两者是撤销系统的标准组成部分。
- [迭代器模式](../迭代器模式/)：迭代器的位置可以被捕获为一个备忘录，以便暂停和恢复遍历。
- [原型模式](../原型模式/)：克隆是原发器产生备忘录的一种便捷方式。
- [不可变对象](../不可变对象/)：不可变的状态让备忘录既廉价又安全，因为快照只是一个引用。
- [写时复制](../写时复制/)：在各个版本之间共享未改变的结构，使大量快照仍然负担得起。
- [快照事件溯源](../快照/)：周期性地持久化聚合状态的快照，以加快从事件重建它的速度。
- [事件溯源](../事件溯源/)：保存的是变化而不是状态，因此任何过去的状态都可以被重建和解释。
- [乐观 UI](../乐观界面/)：当服务器拒绝一个乐观的修改时，回退到一个已保存的状态。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。备忘录模式最初的目录条目。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。在介绍其余模式的附录中讲解了备忘录。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 50 条“Make defensive copies when needed”解释了天真的快照所遭受的别名缺陷。
- Chris Okasaki，*Purely Functional Data Structures*，Cambridge University Press，1998 年。持久化数据结构的基础，正是它们让大量快照变得廉价。
- Redux，“Implementing Undo History”。<https://redux.js.org/usage/implementing-undo-history>
- Immer 文档。<https://immerjs.github.io/immer/>
- Refactoring.Guru，“Memento”。<https://refactoring.guru/design-patterns/memento>
- Wikipedia，“Memento pattern”。<https://en.wikipedia.org/wiki/Memento_pattern>
