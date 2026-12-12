---
title: 冗赘的元素
slug: 冗赘的元素
category: code-smells
kind: code-smell
summary: 一个函数、类或层次结构中的一层，它做得太少，不足以证明它所增加的名称、文件和间接层是合理的。
aliases:
  - 冗赘的元素
  - 冗赘类
  - 懒惰类
  - Lazy Class
tags:
  - refactoring
  - simplicity
  - dispensables
  - indirection
related:
  - 内联函数
  - 内联类
  - 折叠继承体系
  - 夸夸其谈通用性
  - 中间人
  - 死代码
  - 保持简单
  - 间接
---
# 冗赘的元素

## 概要

冗赘的元素是一个不再尽其本分的程序元素（一个函数、一个类、一个模块，或者继承层次结构中的一层）。它的主体和它的名称差不多一样简单，所以它为读者增加了一次跳转，却没有增加任何含义。Martin Fowler 和 Kent Beck 在 *Refactoring* 第 1 版（1999 年）中以“Lazy Class”的名称列出了这种异味；第 2 版（2018 年）把它扩展为“Lazy Element”，因为函数和层次结构也可能是冗赘的。解药通常是把这个元素内联到它的调用方之中，然后删除它。

## 症状

- 一个只有一个简短方法、没有任何自己的状态的类，或者其状态只会被那一个方法读回。
- 一个函数，其主体是一个单一的表达式，读起来和它的名称一样清晰：`getZone(order)` 返回 `order.zone`。
- 一个恰好只有一个子类的抽象基类，基类没有增加任何行为，而子类重写了一切。
- 一个只包含一个微不足道的导出、并且只在一个地方被导入的文件或模块。
- 你打开定义去理解一次调用，却发现如果把函数体内联地写出来，调用点会更清晰。
- 诸如“为什么它要单独成为一个类？”之类的代码评审意见，而没有人能回答。

注意什么*不是*症状：小。一个名为 `isEligibleForFreeShipping`、包装了一个复合条件的两行函数是在做真正的工作，因为它的名称解释了函数体没有解释的意图。Fowler 是微小函数的坚定倡导者；检验的标准是名称是否比函数体说出了更多的东西，而不是有多少行。

## 危害

**每一个元素都要耗费注意力。** 每一个类或函数都是读者必须找到、打开、理解并记住的东西。当它承载着含义时，这份成本换来的是[抽象](https://en.wikipedia.org/wiki/Abstraction_(computer_science))。当它不承载任何含义时，这份成本就是纯粹的开销。那句常被称为[软件工程基本定理](https://en.wikipedia.org/wiki/Fundamental_theorem_of_software_engineering)的格言说，任何问题都可以通过再加一层[间接](../间接/)来解决，而它通常的推论警告说，层次太多本身就会变成一个问题。

**它暗示了一个并不存在的设计。** 一个 `ZoneRateLookup` 类暗示查找费率这件事有些有趣之处：缓存、一个远程数据源、版本管理。读者会去寻找那种复杂性，而当它并不存在时就浪费了时间。更糟糕的是，他们可能会开始往这个类里添加东西，因为它的存在暗示了这类逻辑就应该放在那里。

**它把简单的逻辑打散了。** 散布在三个文件中的三个冗赘的元素，把一个十行的计算变成了一场寻宝游戏。John Ousterhout 把这些称为“浅模块”：它们的接口几乎和它们的实现一样复杂，所以它们什么也没有隐藏。

**它让修改变得更慢。** 每一个多余的元素，都是数据形态变化时又一个需要更新的地方，又一个需要接线的构造函数，测试中又一个模拟对象。

## 成因

- **重构之后的萎缩。** 这个类曾经做过很多事情；行为被移到了别处，而外壳留了下来。这是最常见的原因，也是一个无辜的原因。
- **计划中却从未发生的增长。** 有人创建了这个元素，期望它会增长。当这种增长是被明确预期的时候，这种异味与[夸夸其谈通用性](../夸夸其谈通用性/)有所重叠。
- **教条地遵守规则。** 不加判断地应用“每一个概念都有它自己的类”或者“每一个函数都必须少于五行”。
- **框架的繁文缛节。** 一个分层的模板坚持要为每一个实体都配备一个服务、一个管理器和一个辅助类，即使其中一个无事可做。
- **害怕删除。** 移除一个类让人感觉比保留它更有风险，所以冗赘的元素不断累积。

## 示例

一个配送模块计算寄送一个订单的成本，并通知顾客。随着时间的推移，它的逻辑被简化了，但结构没有。

```typescript
interface Order {
  id: string;
  customerEmail: string;
  weightGrams: number;
  destinationZone: "domestic" | "international";
}

interface Mailer {
  deliver(message: { to: string; subject: string; text: string }): Promise<void>;
}

const ZONE_RATES_CENTS_PER_KG = { domestic: 450, international: 1_800 } as const;

// Once fetched rates from a carrier API; now just reads a constant.
class ZoneRateLookup {
  rateFor(zone: Order["destinationZone"]): number {
    return ZONE_RATES_CENTS_PER_KG[zone];
  }
}

function getZone(order: Order): Order["destinationZone"] {
  return order.destinationZone;
}

class ShippingCostCalculator {
  private readonly rates = new ZoneRateLookup();

  calculate(order: Order): number {
    return Math.ceil(order.weightGrams / 1000) * this.rates.rateFor(getZone(order));
  }
}

abstract class BaseNotifier {
  protected formatSubject(subject: string): string {
    return subject;
  }
  abstract send(to: string, subject: string, body: string): Promise<void>;
}

class EmailNotifier extends BaseNotifier {
  constructor(private readonly mailer: Mailer) {
    super();
  }

  async send(to: string, subject: string, body: string): Promise<void> {
    await this.mailer.deliver({ to, subject: this.formatSubject(subject), text: body });
  }
}
```

这里有四个元素是冗赘的。`ZoneRateLookup` 包装了一次对象查找。`getZone` 包装了一次属性读取。`ShippingCostCalculator` 是一个没有任何值得拥有的状态的类，只容纳了一个计算。`BaseNotifier` 只有一个子类，而它唯一的具体方法原封不动地返回它的实参。

应用[内联类](../内联类/)、[内联函数](../内联函数/)和[折叠继承体系](../折叠继承体系/)，让逻辑留在一个可读的地方。有一个新的函数是被有意引入的，因为它的名称说出了算术没有说出的东西：

```typescript
const billableKilograms = (weightGrams: number): number => Math.ceil(weightGrams / 1000);

export function shippingCostCents(order: Order): number {
  return billableKilograms(order.weightGrams) * ZONE_RATES_CENTS_PER_KG[order.destinationZone];
}

export class EmailNotifier {
  constructor(private readonly mailer: Mailer) {}

  async send(to: string, subject: string, body: string): Promise<void> {
    await this.mailer.deliver({ to, subject, text: body });
  }
}
```

还有使用方的代码，它作为一个附带效果变得更简单了，因为调用方不再需要构造一个计算器对象：

```typescript
export async function confirmShipment(order: Order, notifier: Pick<EmailNotifier, "send">): Promise<void> {
  const cost = shippingCostCents(order);
  await notifier.send(
    order.customerEmail,
    `Order ${order.id} has shipped`,
    `Shipping charged: $${(cost / 100).toFixed(2)}`,
  );
}
```

参数类型 `Pick<EmailNotifier, "send">` 意味着测试可以传入任何带有一个匹配的 `send` 方法的对象。在 TypeScript 中，[结构类型](https://en.wikipedia.org/wiki/Structural_type_system)使得替换不再需要一个基类，这也是为什么在这门语言中只有一个子类的层次结构常常是冗赘的原因之一。

## 有效的重构手法

- [内联函数](../内联函数/)：替换对一个其函数体与名称一样清晰的函数的调用，然后删除它。
- [内联类](../内联类/)：把一个做得太少的类的特性移进使用它的类之中，然后删除它。这是[提炼类](../提炼类/)的逆操作。
- [折叠继承体系](../折叠继承体系/)：合并一个不再有足够差异、不需要分开的超类和子类。
- [移除死代码](../移除死代码/)：当内联表明这个元素根本没有被使用时，直接删除它。
- [移除中间人](../移除中间人/)：当这个元素之所以冗赘，是因为它只是把调用转发给另一个对象时。

## 何时使用

在以下情况下，容忍一个冗赘的元素是合理的：

- 它是一个已发布的接口（一个被导出的库 API、一个插件契约、一个其他团队所依赖的模块边界），移除它会破坏使用方，而对他们没有任何好处。
- 它是一个你正在积极使用的接缝：一个围绕时钟、文件系统或第三方 SDK 的小包装器，它让测试可以替换成一个伪造对象。
- 它命名了一个团队会讨论的领域概念，实现在今天很简单，但这个名称是[通用语言](https://martinfowler.com/bliki/UbiquitousLanguage.html)的一部分。
- 它隔离了一个你预计很快会因为一个具体的、已排期的原因（而不是一个假设的原因）而替换掉的依赖。
- 这个元素确实很小，但它的名称比它的主体更好地解释了意图，那它根本就不是一个冗赘的元素。

## 何时不使用

在以下情况下，内联这个元素，而不是容忍它：

- 读者反复打开它，没有发现任何有趣的东西，然后回到调用方。
- 新的逻辑之所以被添加到它里面，仅仅是因为它存在，于是长出了一项放错了地方的职责。
- 它是相互叠加的好几个冗赘层次之一，所以一次简单的调用要穿过三个文件。
- 它的存在只是因为“我们以后可能会需要它”，而以后还没有到来；把它当作[夸夸其谈通用性](../夸夸其谈通用性/)对待，并移除它。
- 它迫使你进行额外的接线，例如依赖注入的注册或模拟对象的设置，其成本超过了这个元素的价值。

## 相关模式

- [夸夸其谈通用性](../夸夸其谈通用性/)：一个为想象中的未来而构建的元素，出于一个特定的原因而冗赘；冗赘的元素涵盖了出于任何原因而单薄的元素，常常是在萎缩之后。
- [中间人](../中间人/)：一个其方法大多转发给另一个对象的类；一种关于委托的特定的冗赘。
- [死代码](../死代码/)：从不运行的代码；一个冗赘的元素是被使用的，但没有增加任何东西。
- [内联函数](../内联函数/)、[内联类](../内联类/)、[折叠继承体系](../折叠继承体系/)：消除这种异味的重构手法。
- [保持简单](../保持简单/)：这种异味所违反的原则。
- [间接](../间接/)：每一个元素都会增加间接层；这种异味就是已经不再物有所值的间接层。
- [过大的类](../过大的类/)：相反的失败；从一个过大的类中进行提取可能会做过头，产生冗赘的片段。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版，Addison-Wesley，1999 年，这种异味在其中以“Lazy Class”的名称出现。
- Martin Fowler，“Inline Class”，Refactoring 目录。<https://refactoring.com/catalog/inlineClass.html>
- Martin Fowler，“Inline Function”，Refactoring 目录。<https://refactoring.com/catalog/inlineFunction.html>
- Martin Fowler，“Collapse Hierarchy”，Refactoring 目录。<https://refactoring.com/catalog/collapseHierarchy.html>
- John Ousterhout，*A Philosophy of Software Design*，Yaknyam Press，2018 年，第 4 章“Modules Should Be Deep”。
- Mika Mäntylä、Jari Vanhanen 和 Casper Lassenius，“A Taxonomy and an Initial Empirical Study of Bad Smells in Code”，载于 Proceedings of the International Conference on Software Maintenance (ICSM)，IEEE，2003 年。把 Lazy Class 与“可有可无”的异味归为一组。
- Martin Fowler，“CodeSmell”，martinfowler.com。<https://martinfowler.com/bliki/CodeSmell.html>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
