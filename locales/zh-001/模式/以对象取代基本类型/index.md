---
title: 以对象取代基本类型
slug: 以对象取代基本类型
category: refactorings
kind: refactoring
summary: 把一个承载着领域含义的基本类型值，例如一个优先级、一个电子邮件地址或一个金额，包装在一个属于它自己的小类之中，使针对这个值的规则和行为有一个家。
aliases:
  - 以对象取代基本类型
  - 以对象取代数据值
  - 以类取代类型码
  - Replace Data Value with Object
  - Replace Type Code with Class
tags:
  - refactoring
  - encapsulation
  - value-objects
  - domain-modeling
related:
  - 基本类型偏执
  - 值对象
  - 将引用对象改为值对象
  - 将值对象改为引用对象
  - 以子类取代类型码
  - 引入参数对象
  - 封装变量
  - 品牌类型
---
# 以对象取代基本类型

## 概要

以对象取代基本类型取出一个代码以裸露的字符串或数字形式存储的值，例如一个工单优先级、一个电话号码或一个温度，并把它包装在一个小类之中。这个类成为这个值被验证、比较、格式化和转换的唯一地方。它是治疗[基本类型偏执](../基本类型偏执/)的标准疗法，也是一个代码库长出它的第一批[值对象](https://en.wikipedia.org/wiki/Value_object)的常见方式。在 Martin Fowler 的 *Refactoring* 第 1 版中，同样的手法表现为两个条目，Replace Data Value with Object（以对象取代数据值）和 Replace Type Code with Class（以类取代类型码）；第 2 版把它们合并到了这个名称之下。

## 动机

在一个项目的早期，一个基本类型常常是诚实的选择。一张支持工单有一个优先级，而优先级是一个字符串：`"low"`、`"normal"`、`"high"`、`"urgent"`。一位客户有一个电话号码，而电话号码是一个字符串。没有人想为如此简单的东西写一个类。

然后代码增长了。有人需要按优先级对工单排序，于是出现了一个把字符串映射为数字的辅助函数。另一个人需要“这至少是高优先级吗？”，于是在升级模块中写了第二个略有不同的映射。报表页面以首字母大写的形式显示优先级，邮件模板以全大写的形式显示它们，而 API 在一个端点中拒绝未知的值，在另一个端点中却不拒绝。每一段关于优先级的逻辑都住在需要它的那个人旁边，而没有一段住在优先级本身那里。

这就是 Fowler 所说的简单的值很少会一直保持简单的意思。数据一开始是一个基本类型，因为那就是它所需要的全部。随着时间的推移，它吸引了行为，而那些行为四处散落，因为一个字符串没有地方安放它们。症状是很熟悉的：

- 同样的验证或解析出现在好几个地方，每一处都略有不同（[重复代码](../重复代码/)）。
- 函数连续接收三个字符串，而没有任何东西能阻止一个调用方以错误的顺序传递它们。
- 对这个值的比较使用的是魔法数字，或者定义在远离这个值被创建之处的查找表。
- 对这个值的格式化的一次缺陷修复，需要触及许多文件（[霰弹式修改](../霰弹式修改/)）。

把基本类型包装在一个类之中，给了行为一个家。一旦这个类存在了，你就会注意到属于那里的新行为，而把它移进去的成本很低。Fowler 把这描述为工具箱中最有价值的重构之一，正是因为回报会不断累积：这个类的第一个版本可能只持有值和一个 `toString`，但它会成为下一条规则显而易见的去处。

还有第二个更不引人注目的好处：类型系统开始为你工作。在 TypeScript 中，一个 `string` 参数接受任何字符串。一个 `Priority` 参数只接受一个优先级，所以一次在需要优先级的地方传入客户 ID 的调用会无法编译。这与[品牌类型](../品牌类型/)以更少的运行时机制所追求的目标相同；这项重构走得更远，它给了这个值行为和身份。

## 做法

1. **如果字段还没有被封装，就封装它。** 应用[封装变量](../封装变量/)，使对这个基本类型的所有读取和写入都经过访问器。这给了你一个改变表示方式的单一位置。
2. **为这份数据创建一个简单的值类。** 它的构造函数接收现有的基本类型并存储它。给它一个返回基本类型的 getter。如果领域有规则，就在构造函数中进行验证，但一开始让被接受的值与现在保持相同，使没有任何东西会坏掉。
3. **运行静态检查。** 在 TypeScript 中，在启用 `strict` 的情况下进行编译。
4. **修改 setter，让它创建新类的一个实例**并把它存储在字段之中，然后修改字段所声明的类型。
5. **修改 getter，通过解包新对象来返回基本类型**（`this._priority.value`）。调用方仍然看到的是基本类型，所以类之外暂时还没有任何变化。
6. **测试。**
7. **考虑用[改变函数声明](../改变函数声明/)重命名访问器**，使旧的 getter 明显是返回基本类型的那一个（`priorityString`），而一个新的 getter 返回对象。
8. **一次一件地把行为移进新类之中。** 调用方对基本类型执行的每一次比较、每一个格式化函数或每一条验证规则，都变成这个类上的一个方法。使用[搬移函数](../搬移函数/)，并在每一次移动之后运行测试。
9. **决定这个类是一个值还是一个引用。** 它几乎总是应该是一个不可变的值，其相等性基于它的内容；参见[将引用对象改为值对象](../将引用对象改为值对象/)。如果许多对象必须共享并更新同一个实例，你想要的就是[将值对象改为引用对象](../将值对象改为引用对象/)。

第 4 步和第 5 步是让这项重构在一个大型代码库中保持安全的诀窍：这个类先在内部出现，而调用方逐步迁移过去。你永远不需要一次性的大爆炸式修改。

## 示例

一个服务台应用把工单优先级存储为一个字符串。下面是重构之前的代码，包括解释这个字符串的其中两个地方。

```typescript
// tickets.ts
export class Ticket {
  constructor(
    readonly id: string,
    readonly subject: string,
    private _priority: string,
  ) {}

  get priority(): string {
    return this._priority;
  }

  set priority(value: string) {
    this._priority = value;
  }
}

// escalation.ts
const RANK: Record<string, number> = { low: 0, normal: 1, high: 2, urgent: 3 };

export function needsPager(ticket: Ticket): boolean {
  return (RANK[ticket.priority] ?? 0) >= 2;
}

// queue.ts
export function sortForAgents(tickets: Ticket[]): Ticket[] {
  const order = ["urgent", "high", "normal", "low"];
  return [...tickets].sort(
    (a, b) => order.indexOf(a.priority) - order.indexOf(b.priority),
  );
}
```

对同样的四个值有两种独立的排序，而一个诸如 `"hgih"` 之类的未知字符串，在一个地方被悄无声息地排为低优先级，在另一个地方却排在最前面（`indexOf` 返回 -1）。没有任何东西验证输入。

**第 1 步和第 2 步：创建值类。** 它持有字符串，验证它，并且是不可变的。

```typescript
// priority.ts
const LEVELS = ["low", "normal", "high", "urgent"] as const;
export type PriorityName = (typeof LEVELS)[number];

export class Priority {
  readonly #index: number;

  constructor(value: string) {
    const index = LEVELS.indexOf(value as PriorityName);
    if (index < 0) {
      throw new RangeError(`Unknown priority: "${value}"`);
    }
    this.#index = index;
  }

  get value(): PriorityName {
    return LEVELS[this.#index];
  }

  toString(): string {
    return this.value;
  }
}
```

**第 4 步和第 5 步：在 Ticket 内部使用这个类，保持外部不变。** getter 仍然返回一个字符串，所以 `escalation.ts` 和 `queue.ts` 能像以前一样编译和运行，只是无效的优先级现在会在门口就被拒绝。

```typescript
export class Ticket {
  #priority: Priority;

  constructor(
    readonly id: string,
    readonly subject: string,
    priority: string,
  ) {
    this.#priority = new Priority(priority);
  }

  get priorityString(): string {
    return this.#priority.value;
  }

  get priority(): Priority {
    return this.#priority;
  }

  set priority(value: Priority) {
    this.#priority = value;
  }
}
```

这里第 7 步已经完成了：`priorityString` 是旧的字符串视图，而 `priority` 现在返回对象。在一个真实的代码库中，你会先进行改名，用你的编辑器的改名工具更新字符串 getter 的调用方，然后再添加对象 getter。

**第 8 步：把行为移进来。** 原来住在两个模块中的排序逻辑变成了 `Priority` 上的方法。因为 `LEVELS` 是有序的，所以索引就是等级。

```typescript
export class Priority {
  // ...constructor, value, and toString as before

  static readonly URGENT = new Priority("urgent");
  static readonly HIGH = new Priority("high");

  equals(other: Priority): boolean {
    return this.#index === other.#index;
  }

  higherThan(other: Priority): boolean {
    return this.#index > other.#index;
  }

  atLeast(other: Priority): boolean {
    return this.#index >= other.#index;
  }

  static compareDescending(a: Priority, b: Priority): number {
    return b.#index - a.#index;
  }
}
```

**之后。** 现在调用方读起来就像它们所实现的业务规则，而且只有一种排序。

```typescript
// escalation.ts
export function needsPager(ticket: Ticket): boolean {
  return ticket.priority.atLeast(Priority.HIGH);
}

// queue.ts
export function sortForAgents(tickets: Ticket[]): Ticket[] {
  return [...tickets].sort((a, b) =>
    Priority.compareDescending(a.priority, b.priority),
  );
}

// usage
const tickets = [
  new Ticket("T-101", "Password reset", "low"),
  new Ticket("T-102", "Checkout returns 500", "urgent"),
  new Ticket("T-103", "Invoice PDF misaligned", "normal"),
];

for (const t of sortForAgents(tickets)) {
  console.log(t.id, t.priority.toString(), needsPager(t));
}
// T-102 urgent true
// T-103 normal false
// T-101 low false

new Ticket("T-104", "Typo", "hgih"); // throws RangeError: Unknown priority: "hgih"
```

注意这个类不需要什么：没有框架，没有继承，没有 setter。它只是寥寥几行代码，却把一个漂浮不定的字符串变成了一个带有规则的概念。下一个需求，比如说“超过一小时的紧急工单要呼叫值班负责人”，它的前一半有了一个显而易见的去处。

关于 JavaScript 相等性的一点说明：由 `"high"` 创建的两个 `Priority` 实例是不同的对象，所以 `===` 比较的是引用，并返回 `false`。这就是为什么这个类有一个 `equals` 方法，也是为什么过去用 `===` 比较字符串的代码必须作为第 8 步的一部分进行更新。如果你想让 `===` 继续工作，就为每一个级别缓存一个实例（一个小小的[享元模式](../享元模式/)），并把构造函数设为私有，放在一个 `Priority.of(name)` 工厂之后。

## 何时使用

- **当针对一个值的同样的解析、验证或格式化出现在不止一个地方时。** 这个类给了那段逻辑一个单一的家，并消除了重复。
- **当一个基本类型有着类型所没有表达出来的规则时。** 一个电子邮件地址不是任意的字符串，一个百分比不是任意的数字，一个数量不能是负数。一个强制执行规则的构造函数，让无效的状态在构造之后无法被表示。
- **当好几个同一基本类型的值一起出现、并且很容易被调换时。** 接收 `(customerId: string, orderId: string, sku: string)` 的函数是一场等待发生的事故。不同的类（或者至少是不同的类型）会让编译器捕捉到被调换的实参。
- **当一个数字带有单位时。** 带有货币的金额、时长、距离和重量都应当属于对象，使你无法把米和英尺相加。Fowler 的[货币](../货币/)和 Quantity（数量）模式是经典的例子。
- **当一个类型码在几个地方驱动着行为时。** 把类型码包装在一个类之中是第一步；如果行为成长为 `switch` 语句，就继续使用[以子类取代类型码](../以子类取代类型码/)或[以多态取代条件表达式](../以多态取代条件表达式/)。

## 何时不使用

- **当这个值真的没有行为、也没有规则时。** 一个订单上的自由文本备注就是一个字符串。包装它会增加一个类和一次转换，却没有任何成果，这会滑向[夸夸其谈通用性](../夸夸其谈通用性/)。
- **当一个类型别名或联合类型就足够时。** 如果你所需要的只是把一个字符串限制在一个固定的集合之中，而围绕它的逻辑又微不足道，那么 `type PriorityName = "low" | "normal" | "high" | "urgent"` 就能以零运行时成本提供编译时的安全。当行为出现时，再求助于一个类。
- **在序列化边界上。** JSON、数据库行和消息载荷携带的是基本类型。在数据进入你的领域代码时把它转换为对象，在它离开时再转换回去，而不是试图让值类穿过每一个 DTO。参见[数据传输对象](../数据传输对象/)。
- **在遍历大型数组的非常热的循环之中。** 在 JavaScript 引擎中，数以百万计的小对象会耗费分配和垃圾回收的时间。在数值计算的核心中保留类型化数组或基本类型，并在它的边缘包装值。在作出决定之前先进行测量。
- **当团队无法更新调用方时。** 如果这个基本类型是一个已发布的库 API 的一部分，改变它的类型就是一次破坏性的修改。在内部引入对象，并在边界上保留基本类型，直到一个主版本。

## 逆向重构

在 Fowler 的目录中，它没有一个具名的逆操作。当一个包装类最终被证明并没有持有任何行为时，[内联类](../内联类/)会把它合并回它的拥有者之中，而字段会恢复为一个基本类型。这在实践中很少见；值类往往会吸引行为，而不是失去行为。

## 相关模式

- [基本类型偏执](../基本类型偏执/)：这项重构所治疗的代码异味。
- [值对象](../值对象/)：新类通常会变成的设计模式，不可变，并按值进行比较。
- [将引用对象改为值对象](../将引用对象改为值对象/)：让新类成为带有值相等性的不可变类的后续步骤。
- [将值对象改为引用对象](../将值对象改为引用对象/)：相反的选择，用于需要一个共享的、可更新的实例的情况。
- [以子类取代类型码](../以子类取代类型码/)：当一个被包装的类型码开始选择不同的行为时的下一步。
- [引入参数对象](../引入参数对象/)：针对总是一起出现的好几个基本类型（[数据泥团](../数据泥团/)）的兄弟重构。
- [品牌类型](../品牌类型/)：TypeScript 中一种只在编译时起作用的替代方案，它无需包装就能区分值。
- [货币](../货币/)：最广为人知的具体应用，一个与它的货币配对的金额。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 7 章“Encapsulation”介绍了以对象取代基本类型。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Primitive with Object”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Replace Data Value with Object 和 Replace Type Code with Class 条目。
- Martin Fowler，“ValueObject”，martinfowler.com。为什么按值进行比较的小型不可变对象是值得拥有的。<https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。第 5 章把值对象作为领域模型的一个构建块进行了介绍。
- Martin Fowler，*Analysis Patterns: Reusable Object Models*，Addison-Wesley，1996 年。Quantity 和 Range 模式是支持用单位包装数字的早期而详尽的论证。
- Ward Cunningham，“The CHECKS Pattern Language of Information Integrity”，载于 *Pattern Languages of Program Design*，Addison-Wesley，1995 年。引入了 Whole Value（完整值），即领域中的数量值得拥有它们自己的类型这一思想。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。关于基本类型偏执以及治愈它的重构手法的练习。
- Wikipedia，“Value object”。<https://en.wikipedia.org/wiki/Value_object>
