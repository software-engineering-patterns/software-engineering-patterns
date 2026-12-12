---
title: 命令模式
slug: 命令模式
category: object-oriented-design
kind: pattern
summary: 把一个请求变成一个对象，它携带执行这个请求所需的一切，使你可以像对待任何其他数据一样对它进行排队、记录、重试或撤销。
aliases:
  - 动作
  - 事务
  - Action
  - Transaction
tags:
  - gof
  - behavioral
  - undo
  - decoupling
related:
  - 备忘录模式
  - 组合模式
  - 责任链模式
  - 策略模式
  - 命令消息
  - 命令查询职责分离
  - 以命令取代函数
  - 事件溯源
---
# 命令模式

## 概要

命令模式把一个请求，例如“把 12 件 SKU A-100 从 3 号通道移到 7 号通道”，包装进一个具有统一接口的对象中，这个接口通常是 `execute()`，往往还有 `undo()`。触发请求的代码（按钮、调度器、消息消费者）只持有这个接口，而知道如何执行请求的代码则住在命令内部。由于请求现在成了一个值，你可以存储它、传递它、把它放进队列、写进日志、重放它，或者撤销它。

## 别名

动作（Action）和事务（Transaction），两者都列在《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书中。许多用户界面工具包用“动作”来指代绑定到菜单和按钮上的命令。当命令经过一个后台[作业队列](https://en.wikipedia.org/wiki/Job_queue)时，常用的名字是作业（job）和任务（task）。

## 意图

将一个请求封装为一个对象，从而使你可用不同的请求对客户进行参数化；对请求排队或记录请求日志，以及支持可撤销的操作。这几乎一字不差就是 GoF 的意图，而它的三个分句各自指出了使用这个模式的一个独立理由。

## 问题

设想一个仓库团队用来修正库存的后台工具。员工接收托盘、在库位之间调拨库存、核销损坏的商品。每个动作都只是几行调用库存模型的代码，而第一个版本把它们直接连到了界面的事件处理器上。

然后，需求接踵而至：

- 员工会手滑输错数量，所以他们想要多步的**撤销**和**重做**。
- 审计人员想要一份每次调整的**日志**，按顺序记录，包括是谁做的、为什么做。
- 一次循环盘点可能产生两百次调整，它们应当**作为一个批次应用**，并且如果其中一个失败，就一起回滚。
- 大规模的调拨应当**排队**，由一个工作进程在夜间运行，而不是在浏览器会话中运行。
- 同一个“调拨”操作必须能从按钮、键盘快捷键、条码扫描器和导入脚本中触发。

逻辑放在事件处理器中，这些需求中的每一项都意味着一次单独的重写。撤销需要记住每个处理器做了什么，这意味着每个处理器都要长出自己的簿记逻辑。审计日志散落在各个处理器中，并逐渐失去同步。排队要求工作进程调用界面代码，而它做不到。问题在于，请求只以一次函数调用的形式存在，调用发生之后就消失了；没有任何东西可以抓住。

## 背景与制约因素

- **谁触发一个动作与谁执行它应当相互独立。** 工具栏按钮不应知道库位的存在。
- **动作必须比请求它的那一刻存在得更久。** 它们会被排队、调度、重试，或者在崩溃之后被重放。
- **有些动作必须是可逆的。** 撤销需要动作运行时为真的那些信息。
- **动作可以组合。** 一批调整应当表现得像一个动作。
- **统一性有助于基础设施。** 当每个动作都具有相同的形状时，日志、指标、权限检查和重试都更容易实现。
- **繁文缛节是有代价的。** 当一次普通的函数调用就能解决问题时，每个动作一个类就是大量的代码。

## 解决方案

定义一个带有 `execute` 方法的接口（当你需要撤销时再加上 `undo`）。为每一种请求编写一个具体命令类，它的构造函数捕获接收者（真正完成工作的对象）和参数。`execute` 调用接收者；`undo` 则利用在构造时或执行期间捕获的状态，反向调用接收者。触发动作的代码持有的是命令，而不是接收者。

参与者包括：

- **命令（Command）**：接口，例如带有 `execute()`、`undo()` 和描述信息的 `InventoryCommand`。
- **具体命令（Concrete command）**：把一个接收者与一个动作及其参数绑定在一起，例如 `TransferStock`。
- **接收者（Receiver）**：知道如何完成工作的领域对象，例如 `Inventory`。
- **调用者（Invoker）**：要求命令运行，并可能把它保存起来以备后用，例如支持撤销和重做的 `CommandHistory`，或者一个队列工作进程。
- **客户端（Client）**：创建具体命令，并把它们交给调用者。

命令很接近于一个多了些结构的[回调](https://en.wikipedia.org/wiki/Callback_(computer_programming))。在拥有一等函数的语言中，一个[闭包](../闭包/)就可以扮演简单命令的角色。当请求需要的不只是“稍后调用我”时，这个模式才物有所值：一个名字、一个逆操作、一种序列化形式，或者在历史记录中的一个位置。

## 结构

```mermaid
classDiagram
    class Client
    class CommandHistory {
        -done: InventoryCommand[]
        -undone: InventoryCommand[]
        +run(command)
        +undo() boolean
        +redo() boolean
    }
    class InventoryCommand {
        <<interface>>
        +description: string
        +execute()
        +undo()
    }
    class ReceiveStock
    class TransferStock
    class MacroCommand {
        -steps: InventoryCommand[]
    }
    class Inventory {
        +quantity(sku, location) number
        +adjust(sku, location, delta)
    }
    Client ..> ReceiveStock : creates
    Client ..> TransferStock : creates
    Client --> CommandHistory : submits
    CommandHistory o--> InventoryCommand
    InventoryCommand <|.. ReceiveStock
    InventoryCommand <|.. TransferStock
    InventoryCommand <|.. MacroCommand
    MacroCommand o--> InventoryCommand : steps
    ReceiveStock --> Inventory : receiver
    TransferStock --> Inventory : receiver
```

客户端创建绑定到 `Inventory` 接收者上的命令，并把它们交给调用者 `CommandHistory`。调用者运行每个命令，并把它保存在撤销栈中，却不知道命令做了什么。`MacroCommand` 是由命令构成的[组合模式](../组合模式/)结构，所以一个批次可以一步撤销。

## 示例

接收者是普通的领域代码。它并不知道命令的存在：

```typescript
type Sku = string;
type Location = string;

class Inventory {
  private readonly onHand = new Map<string, number>();

  quantity(sku: Sku, location: Location): number {
    return this.onHand.get(`${sku}@${location}`) ?? 0;
  }

  adjust(sku: Sku, location: Location, delta: number): void {
    const next = this.quantity(sku, location) + delta;
    if (next < 0) throw new Error(`insufficient stock for ${sku} at ${location}`);
    this.onHand.set(`${sku}@${location}`, next);
  }
}
```

命令捕获接收者和它们的参数，并且知道如何撤销自己：

```typescript
interface InventoryCommand {
  readonly description: string;
  execute(): void;
  undo(): void;
}

class ReceiveStock implements InventoryCommand {
  constructor(
    private readonly inventory: Inventory,
    private readonly sku: Sku,
    private readonly location: Location,
    private readonly quantity: number,
  ) {}

  get description(): string {
    return `Receive ${this.quantity} x ${this.sku} at ${this.location}`;
  }
  execute(): void { this.inventory.adjust(this.sku, this.location, this.quantity); }
  undo(): void { this.inventory.adjust(this.sku, this.location, -this.quantity); }
}

class TransferStock implements InventoryCommand {
  constructor(
    private readonly inventory: Inventory,
    private readonly sku: Sku,
    private readonly from: Location,
    private readonly to: Location,
    private readonly quantity: number,
  ) {}

  get description(): string {
    return `Transfer ${this.quantity} x ${this.sku} from ${this.from} to ${this.to}`;
  }
  execute(): void {
    this.inventory.adjust(this.sku, this.from, -this.quantity);
    this.inventory.adjust(this.sku, this.to, this.quantity);
  }
  undo(): void {
    this.inventory.adjust(this.sku, this.to, -this.quantity);
    this.inventory.adjust(this.sku, this.from, this.quantity);
  }
}

class MacroCommand implements InventoryCommand {
  constructor(readonly description: string, private readonly steps: readonly InventoryCommand[]) {}

  execute(): void {
    const done: InventoryCommand[] = [];
    try {
      for (const step of this.steps) {
        step.execute();
        done.push(step);
      }
    } catch (error) {
      for (const step of done.reverse()) step.undo(); // all or nothing
      throw error;
    }
  }

  undo(): void {
    for (const step of [...this.steps].reverse()) step.undo();
  }
}
```

调用者掌管历史记录和审计轨迹。它以同样的方式对待每一个命令：

```typescript
class CommandHistory {
  private readonly done: InventoryCommand[] = [];
  private readonly undone: InventoryCommand[] = [];

  constructor(private readonly audit: (entry: string) => void) {}

  run(command: InventoryCommand): void {
    command.execute();
    this.done.push(command);
    this.undone.length = 0; // a new action invalidates the redo stack
    this.audit(`do: ${command.description}`);
  }

  undo(): boolean {
    const command = this.done.pop();
    if (!command) return false;
    command.undo();
    this.undone.push(command);
    this.audit(`undo: ${command.description}`);
    return true;
  }

  redo(): boolean {
    const command = this.undone.pop();
    if (!command) return false;
    command.execute();
    this.done.push(command);
    this.audit(`redo: ${command.description}`);
    return true;
  }
}
```

用法读起来就像是一份仓库管理员所做事情的脚本：

```typescript
const inventory = new Inventory();
const history = new CommandHistory((entry) => console.log(new Date().toISOString(), entry));

history.run(new ReceiveStock(inventory, "A-100", "dock", 40));
history.run(new TransferStock(inventory, "A-100", "dock", "aisle-3", 12));
inventory.quantity("A-100", "aisle-3"); // 12

history.undo(); // the transfer is reversed
inventory.quantity("A-100", "dock");    // 40

history.run(new MacroCommand("Cycle count 2026-12-01", [
  new TransferStock(inventory, "A-100", "dock", "aisle-3", 10),
  new TransferStock(inventory, "A-100", "dock", "aisle-7", 10),
]));
history.undo(); // both transfers reversed in one step
```

要把一个命令排队交给工作进程，你不能发送一个持有对 `Inventory` 的活引用的类实例。相反，应当发送命令的纯数据形式，并在另一端重建它。一个可辨识联合让两端都保持诚实：

```typescript
type InventoryCommandData =
  | { type: "receive"; sku: Sku; location: Location; quantity: number }
  | { type: "transfer"; sku: Sku; from: Location; to: Location; quantity: number };

function hydrate(data: InventoryCommandData, inventory: Inventory): InventoryCommand {
  switch (data.type) {
    case "receive":
      return new ReceiveStock(inventory, data.sku, data.location, data.quantity);
    case "transfer":
      return new TransferStock(inventory, data.sku, data.from, data.to, data.quantity);
  }
}

// Producer: JSON.stringify({ type: "transfer", sku: "A-100", from: "dock", to: "aisle-9", quantity: 300 })
// Worker:   history.run(hydrate(JSON.parse(body) as InventoryCommandData, inventory));
```

当一个命令不需要撤销、不需要名字、也不需要序列化时，一个函数就足够了。`setTimeout(() => sendReminder(orderId), 60_000)` 就是命令模式最小的形式。

## 何时使用

- 你需要撤销和重做，而动作能够描述它们自己的逆操作（或者捕获恢复所需的东西，也许借助[备忘录模式](../备忘录模式/)）。
- 请求必须被排队、调度、重试，或者由不同于创建它们的那个进程来执行。
- 你需要一份审计日志，或者一份可以重放的、记录每一个改变状态的动作的记录。
- 同一个动作从许多地方触发（菜单、快捷键、命令面板、API），而你希望只有一个定义和一套权限检查。
- 几个动作必须作为一个单元运行，并且其中一个失败时要回滚（宏或批处理）。
- 一个带有许多局部变量的长函数很难拆开；把它变成一个命令对象，就给了你可以在多个较小方法之间共享的字段，正如[以命令取代函数](../以命令取代函数/)中那样。

## 何时不使用

- 这个动作只是一次直接调用，不需要延迟、记录或撤销它。直接调用方法更加清晰。
- 你想在多个计算答案的算法之间做选择。那是[策略模式](../策略模式/)；命令执行一个动作，策略计算一种变体。
- 你需要记录的是关于发生了什么的事实，而不是要做什么的指令。事实是事件；参见[事件溯源](../事件溯源/)和领域事件。
- 撤销需要逆转你无法控制的效果，比如已经发出的邮件或已经扣款的银行卡。在那里，一个天真的 `undo()` 是在撒谎；你需要补偿动作和不同的设计。
- 团队最终会为每个按钮写一个类，却没有任何从中受益的共享基础设施。没有回报的繁文缛节就是[夸夸其谈通用性](../夸夸其谈通用性/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 把触发者（按钮、调度器、消费者）与工作解耦 | 每个动作一个类（或工厂），会增加许多小类型 |
| 请求变成了数据：可存储、可记录、可排队、可重放 | 撤销逻辑很容易出现隐蔽的错误，尤其是对于不可逆的效果 |
| 撤销和重做通过一个简单的栈就能实现 | 持有活引用的命令无法被序列化；你需要一个单独的数据形式 |
| 统一的接口让横切关注点只需添加一次 | 间接把一个按钮实际做的事情隐藏在重建器或注册表之后 |
| 批处理自然地组合成宏命令 | 历史栈持有引用，可能把庞大的对象图钉在内存中 |

核心矛盾在于把一个动作当作一次调用，还是当作一个东西。调用直接而廉价；东西可以被存储、检查和撤销，但现在每个动作都需要一个类、一个名字，有时还需要一个逆操作，并且常常还需要一种序列化形式。只在至少确实需要其中一项能力的地方使用命令模式，其余地方都保持普通的调用。

## 实现要点

- **决定撤销如何工作。** 要么命令计算出它的逆操作（反向应用增量），要么在执行之前捕获接收者先前的状态并在撤销时恢复它。前者廉价而精确；后者对于复杂的变化更简单，这也是备忘录模式发挥作用的地方。
- **在执行时捕获撤销所需的东西。** 一个“设置价格”的命令必须在运行时记住旧价格，而不是在创建时，因为在这之间可能有其他命令已经运行过了。
- **在执行新动作时清空重做栈。** 忘记这一点，会让重做把一个命令应用到一个它从未打算应用的状态上。
- **限制历史记录的长度。** 给撤销栈设置上限，或者丢弃旧的条目；否则在长时间的会话中，它会无限增长。
- **把数据形式与行为分开。** 对纯数据进行排队和持久化，然后在消费端重建命令。为数据格式加上版本，因为排队中的命令会比部署活得更久。
- **让排队的命令具有幂等性。** 工作进程会重试。一个带有 ID、并对照已处理 ID 存储进行检查的命令，运行两次也是安全的（参见[幂等接收者](../幂等接收者/)）。
- **不要与命令查询分离相混淆。** [命令查询分离](../命令查询分离/)是一条关于方法的原则：方法要么改变状态，要么返回数据。它与这个模式共用一个词，此外几乎没有共同之处。[CQRS](../命令查询职责分离/) 建立在那条原则之上，而它的“命令”常常用这个模式来实现。

## 已知应用

- Java Swing 为菜单和工具栏命令定义了一个 `Action` 接口，它的 `javax.swing.undo` 包则为撤销栈提供了 `UndoableEdit` 和 `UndoManager`。
- Visual Studio Code 几乎把每一项功能都暴露为一个具名命令，通过 `commands.registerCommand` 注册，并可以从命令面板、快捷键或其他扩展中调用。
- 提交给 `ExecutorService` 的 Java `Runnable` 和 `Callable`，就是由线程池执行的命令。
- Sidekiq（Ruby）和 Celery（Python）等后台作业系统，把作业的类型和参数存储在队列中，并在工作进程中重建作业，这就是上面所展示的序列化命令形式。
- GNU Emacs 把每个按键都绑定到一个具名的交互式命令上，并保存一份可以重复执行的复杂命令历史。
- 《设计模式》一书引用了 InterViews 和 ET++ 工具包中的菜单项，以及 Unidraw 绘图框架中的可撤销命令。

## 相关模式

- [备忘录模式](../备忘录模式/)：命令可以在执行前保存接收者状态的备忘录，然后在撤销时恢复它。
- [组合模式](../组合模式/)：宏命令是由命令构成的组合，可以作为一个整体执行或撤销。
- [责任链模式](../责任链模式/)：命令对象是沿着处理者链传递的天然负载。
- [策略模式](../策略模式/)：同样把行为包装进一个对象，但目的是选择某件事如何计算，而不是表示一个行动请求。
- [命令消息](../命令消息/)：命令的消息形式，通过通道发送，以调用另一个系统中的行为。
- [CQRS](../命令查询职责分离/)：把写入端的命令与读取端的查询分离开来，常常借助命令对象和处理器来实现。
- [以命令取代函数](../以命令取代函数/)：把一个函数变成一个命令对象的重构手法。
- [事件溯源](../事件溯源/)：把命令所产生的事件（而不是命令本身）存储下来，作为变化的记录。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。命令模式最初的目录条目。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。第 6 章用命令构建了一个带有撤销功能的遥控器。
- Frank Buschmann、Regine Meunier、Hans Rohnert、Peter Sommerlad 和 Michael Stal，*Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*，Wiley，1996 年。命令处理器（Command Processor）模式增加了一个管理命令对象、历史记录和撤销的组件。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。参见“Replace Function with Command”及其逆向重构。<https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。参见“Replace Conditional Dispatcher with Command”。
- Robert Nystrom，*Game Programming Patterns*，Genever Benning，2014 年。“Command”一章讲解了输入映射、撤销和重放。<https://gameprogrammingpatterns.com/command.html>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。参见“Command Message”。<https://www.enterpriseintegrationpatterns.com/>
- Refactoring.Guru，“Command”。<https://refactoring.guru/design-patterns/command>
- Wikipedia，“Command pattern”。<https://en.wikipedia.org/wiki/Command_pattern>
