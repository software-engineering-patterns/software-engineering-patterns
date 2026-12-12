---
title: 保持简单
slug: 保持简单
category: principles
kind: principle
summary: 优先选择能完整解决今天问题的最简单的设计，因为每一个多余的活动部件，都会在系统的余生中耗费理解、测试和维护的成本。
aliases:
  - KISS
  - 保持简单傻瓜
  - 保持简短
  - Keep It Simple
  - Stupid
  - Keep It Short and Simple
tags:
  - simplicity
  - design
  - maintainability
  - complexity
related:
  - 你不会需要它
  - 更差即更好
  - 加尔定律
  - 最小惊讶原则
  - 夸夸其谈通用性
  - 内部平台效应
  - 第二系统效应
  - 三次法则
---
# 保持简单

## 概要

保持简单（KISS）说的是，简单本身就是一个设计目标，应当避免不必要的复杂性。在两个都满足需求的设计之间，选择概念更少、层次更少、出错方式更少的那一个。简单的代码更容易阅读，更容易测试，更容易修改，也更容易在凌晨三点进行调试。

## 表述

通常的表述就是这个首字母缩写本身：“保持简单，傻瓜”（Keep it simple, stupid）。在软件中，一个可用的表述是：

> 在满足实际需求的各种设计之中，优先选择一位称职的同事能够以最少的努力理解、验证和修改的那一个。

这个表述中有两个词很重要。“实际”排除了你想象中以后可能会有的需求，那是[你不会需要它](../你不会需要它/)的领地。“称职的同事”确定了受众：简单并不意味着天真，也不意味着为从未编过程的人而写。它意味着设计中没有任何东西要求比问题本身更多的知识。

C. A. R. Hoare 在他 1980 年的图灵奖演讲“The Emperor's Old Clothes”中，令人难忘地点出了其中的利害：

> 构造一个软件设计有两种方法：一种是让它简单到明显没有缺陷，另一种是让它复杂到没有明显的缺陷。

## 起源

[KISS 原则](https://en.wikipedia.org/wiki/KISS_principle)来自工程领域，而不是计算机领域。这个说法与 Kelly Johnson 联系在一起，他是洛克希德公司臭鼬工厂（Skunk Works）的首席工程师，这个团队制造了 U-2 和 SR-71 飞机。关于它流传的故事是，Johnson 交给他的设计师们一小套工具，并要求这架喷气式飞机必须能够由一名普通的机械师在战场上、在作战条件下，只用这些工具进行修理。“傻瓜”从来不是对工程师的侮辱；它描述的是一个系统的复杂程度，与在压力下修理它的人员和工具的复杂程度之间的差距。美国海军在 1960 年前后记录了这个说法，到了 1970 年代它已被广泛使用。

这个思想比这个缩写要古老得多。[奥卡姆剃刀](https://en.wikipedia.org/wiki/Occam%27s_razor)要求你如无必要，勿增实体，而安托万·德·圣-埃克苏佩里写道，完美不是在没有东西可以添加的时候达到的，而是在没有东西可以去掉的时候达到的。

在软件领域，这个主题贯穿了这一领域的经典文献。Fred Brooks 在“No Silver Bullet”（1986 年）中区分了来自问题本身的本质复杂性，与我们通过工具和选择所增加的偶然复杂性。KISS 在很大程度上就是要求停止增加偶然的那一种。Kent Beck 的极限编程把这个思想变成了一种实践，“做可能行得通的最简单的事情”，并把简单列为 XP 的核心价值之一。Rich Hickey 的演讲“Simple Made Easy”（2011 年）让词汇变得更加锋利：“简单”（simple）意味着只有一个角色、不与其他东西交织在一起，而“容易”（easy）意味着熟悉或者近在手边。两者常常被混淆，而这种混淆产生了许多容易上手、却很难与之共处的设计。

## 解释

复杂性之所以昂贵，是因为它会复利式地增长。每一个抽象、配置选项、扩展点和间接层，都是下一位读者必须记在脑子里的东西。它让一个测试必须覆盖的路径成倍增加，扩大了缺陷可以藏身的状态空间，并给下一次改动提供了更多会出错的地方。一个系统的复杂性大致是其各部分之间相互作用的乘积，而不是它们的总和。

代码中的简单表现为几项具体的性质：

- **概念很少。** 读者学会少数几个思想，就能预测其余的部分。
- **路径直接。** 一个请求只穿过问题所要求的那么多层。你可以用“转到定义”而不是调试器来跟踪它。
- **显式胜过巧妙。** 普通的条件判断和循环，胜过一个以隐式方式做同样事情的、由反射驱动的注册表。
- **局部推理。** 你通过阅读一个函数及其直接的协作者就能理解它，而不需要阅读整个程序。
- **明显的失败模式。** 当它出错时，它出错的方式会指向原因。

这些都不意味着“短”。一行由三个嵌套的三元表达式构成的高阶函数调用链，紧凑却复杂。十行名字起得好的直白代码可能更简单。简单也不意味着“第一个想到的东西”。找到简单的设计往往是一项艰苦的工作：你必须足够好地理解问题，才能看出哪些部分是本质的。正如那句常被归于布莱兹·帕斯卡的话所说，这封信写得很长，是因为没有时间把它写短。

KISS 还关乎整个系统，而不是孤立的每一部分。增加一个消息队列来解耦两个服务，可能会让每个服务更简单，却让系统更难运维。在人们必须对其进行推理的那个层面上评判简单性。

## 示例

一家网店需要计算运费。今天的规则是：国内订单满 75 美元免运费；否则，标准配送收费 5.99 美元外加每件 0.50 美元，加急配送统一收费 14.99 美元。国际订单统一收费 24.99 美元，并且永远不免运费。

下面是一个预见到了没有人要求过的“灵活规则引擎”的设计：

```typescript
// Over-engineered: a plugin registry, a priority system, and a rule DSL for four rules.
interface ShippingRule {
  readonly id: string;
  readonly priority: number;
  matches(ctx: ShippingContext): boolean;
  apply(ctx: ShippingContext, current: number): number;
}

interface ShippingContext {
  readonly order: Order;
  readonly metadata: Map<string, unknown>;
}

class ShippingRuleRegistry {
  private static instance?: ShippingRuleRegistry;
  private readonly rules = new Map<string, ShippingRule>();

  static get(): ShippingRuleRegistry {
    return (this.instance ??= new ShippingRuleRegistry());
  }

  register(rule: ShippingRule): void {
    this.rules.set(rule.id, rule);
  }

  evaluate(ctx: ShippingContext): number {
    return [...this.rules.values()]
      .sort((a, b) => b.priority - a.priority)
      .reduce((cost, rule) => (rule.matches(ctx) ? rule.apply(ctx, cost) : cost), 0);
  }
}

// Rules registered at import time from four separate files...
```

要想知道一个国际加急订单要花多少钱，你必须找出每一个注册了规则的文件，在脑子里按优先级对这些规则进行排序，并记住每一条规则看到的是它之前那些规则的累计总额。单例隐藏了全局状态，所以测试之间会相互泄漏。`metadata` 映射表是一个等着被滥用的无类型逃生舱口。

下面是简单的版本：

```typescript
type ShippingMethod = "standard" | "express";

interface Order {
  readonly subtotalCents: number;
  readonly itemCount: number;
  readonly destinationCountry: string;
  readonly method: ShippingMethod;
}

const HOME_COUNTRY = "US";
const FREE_SHIPPING_THRESHOLD_CENTS = 75_00;

export function shippingCostCents(order: Order): number {
  if (order.destinationCountry !== HOME_COUNTRY) {
    return 24_99; // international flat rate, never free
  }
  if (order.subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) {
    return 0;
  }
  switch (order.method) {
    case "standard":
      return 5_99 + 50 * order.itemCount;
    case "express":
      return 14_99;
  }
}

// Usage
const cost = shippingCostCents({
  subtotalCents: 42_50,
  itemCount: 3,
  destinationCountry: "US",
  method: "standard",
});
console.log(`Shipping: $${(cost / 100).toFixed(2)}`); // Shipping: $7.49
```

整个策略可以放在一个屏幕上，读起来就像业务规则一样。对联合类型的 `switch` 是穷尽的，所以如果有人增加了一个 `"overnight"` 方式，编译器会标出缺失的分支。测试就是一张输入和期望输出的表格。如果规则确实增长成由一个非工程团队维护的几十种特定于国家的资费，那才是引入一张数据驱动的表格或一个[策略模式](../策略模式/)对象的时机，而从这个起点开始的重构工作量很小。

注意，简单的版本并不草率。它使用整数美分来避免浮点数舍入，为常量命名，并依靠类型系统。简单是没有不需要的部分，而不是没有匠心。

## 何时使用

- 在几个都满足当前真实需求的设计之间进行选择时。
- 在增加一个层次、框架或抽象时，用来检查它是否物有所值。
- 在代码评审中，当一个改动引入了问题并不明显需要的新概念时。
- 当代码将由作者以外的人维护，或者由六个月后的作者自己维护时。
- 在运维路径中（部署、事故响应、恢复），在那里相关人员压力很大、时间很紧。
- 当调试很困难，因为一个系统的间接层比行为还多时。

## 何时不使用

- 作为忽视本质复杂性的理由。时区、货币、并发和安全都有其内在的难度，一个假装它们不存在的“简单”设计是错误的。
- 作为对任何抽象的一票否决。一个选择得当的抽象，即使增加了一个概念，也常常能让整个系统更简单。
- 当一个已知的、几乎确定的需求，使一个稍微丰富一点的设计现在做比以后做便宜得多时，例如一个一旦客户端依赖于它、修改起来就会代价高昂的公开 API 或数据格式。
- 作为“熟悉”的同义词。一个团队可能会觉得一团乱麻的全局状态很容易，因为那是他们写的；但那并不让它变得简单。
- 用来为跳过必要的质量工作辩护，例如校验、错误处理或测试。

## 应用该原则

- **从需求出发，而不是从解决方案出发。** 写下代码今天必须做什么。任何不在这份清单上的东西都需要单独的理由。
- **数一数概念。** 对于一个提议的设计，列出一个新人必须学习的新类型、新层次和新配置选项。按照这个数字比较各种备选方案。
- **优先使用标准库和乏味的技术。** 每一个依赖和每一个新奇的工具，都会增加需要学习、升级和调试的东西。
- **先内联，再抽象。** 先编写具体的代码。当你看到同样的形态反复出现时，再提取一个抽象，正如[三次法则](../三次法则/)所建议的那样。
- **大刀阔斧地删除。** 删除死代码、未使用的选项和被废弃的特性开关。更少的代码就是最简单的代码。
- **让简单的路径成为默认。** 如果需要可配置性，就给它合理的默认值，使常见的情况完全不需要配置。
- **问一问“能否解释”的问题。** 如果你无法用几句话解释一个组件是如何工作的，那么在寻找更好的文档之前，先寻找一个更简单的设计。

## 误用与局限

最常见的误用是把简陋误认为简单。删除错误处理会让代码更短，却让系统更复杂，因为现在失败会在令人困惑的地方出现。同样，把五个分离良好的模块压缩成一个大函数，减少了文件的数量，却增加了读者必须同时记在脑子里的东西。

另一个陷阱是以牺牲整体为代价来优化某一部分的简单性。把复杂性从你的服务中推出去，推给它的调用者、数据库或运维团队，并没有消除它；只是把它挪到了一个不那么显眼的地方。Richard Gabriel 关于[更差即更好](../更差即更好/)的文章很好地描述了这种矛盾：新泽西风格即使牺牲接口也要保持实现的简单，而 MIT 风格即使牺牲实现也要保持接口的简单。两者都不是免费的。

最后，简单是相对于受众和领域而言的。编译器工程师眼中的简单，并不是前端开发者眼中的简单。为那些真正要维护代码的人而写，并接受有些领域确实需要专业知识。

[加尔定律](../加尔定律/)补充了一个历史性的注脚：能够运作的复杂系统，往往是从能够运作的简单系统演化而来的。一个简单的第一版更容易构建，而且它也是通往一个至少能够运作的复杂系统的最可靠的路径。相反的失败是[第二系统效应](../第二系统效应/)，即一个团队的第二个设计收罗了他们第一次时克制住的每一个功能。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 更容易阅读、评审，也更容易让新人上手 | 当需求确实增长时，可能需要重新组织结构 |
| 需要测试的路径更少，缺陷可以藏身的地方更少 | “简单”是主观的，可能会成为设计争论中的修辞武器 |
| 修改起来更快，因为改动触及的部分更少 | 可能会与忽视真实复杂性的简陋设计混为一谈 |
| 在压力下更容易运维和调试 | 找到简单的设计需要时间和深入的理解 |
| 需要升级和保障安全的依赖更少 | 对于喜欢构建框架的工程师来说，可能显得缺乏雄心 |

核心矛盾在于现在的简单与以后的灵活之间。你跳过的每一个扩展点，都是你以后可能不得不加上的；而你加上的每一个扩展点，都是你必须背负的。KISS 押注的是，有了良好的测试和重构的习惯，以后再增加结构，比背负你不需要的结构更便宜。这个押注通常会获得回报，但并非总是如此：数据格式、公开 API 以及其他团队所依赖的任何东西，修改起来都代价高昂，值得比内部代码进行更多的前期思考。

## 相关模式

- [你不会需要它](../你不会需要它/)：一条更窄的规则，关于不要提前构建功能；KISS 关乎你如何构建你确实需要的功能。
- [更差即更好](../更差即更好/)：一个论点，认为在实践中实现上的简单可以胜过接口上的完备。
- [加尔定律](../加尔定律/)：能够运作的复杂系统，是从能够运作的简单系统成长起来的。
- [最小惊讶原则](../最小惊讶原则/)：简单的设计会按照读者所期望的方式行事。
- [三次法则](../三次法则/)：在抽象之前等待重复出现，这能让早期的代码保持简单。
- [夸夸其谈通用性](../夸夸其谈通用性/)：忽视 KISS 时留下的代码坏味道。
- [内部平台效应](../内部平台效应/)：在普通代码就能胜任的地方构建一个可配置的微型平台的反模式。
- [第二系统效应](../第二系统效应/)：给一个后继系统塞满功能的倾向。

## 参考文献与延伸阅读

- C. A. R. Hoare，“The Emperor's Old Clothes”，1980 年 ACM 图灵奖演讲，*Communications of the ACM* 24(2)，1981 年。
- Frederick P. Brooks Jr.，“No Silver Bullet: Essence and Accidents of Software Engineering”，*IEEE Computer* 20(4)，1987 年；重印于 *The Mythical Man-Month* 纪念版，Addison-Wesley，1995 年。<https://en.wikipedia.org/wiki/No_Silver_Bullet>
- Kent Beck 和 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。<https://www.informit.com/store/extreme-programming-explained-embrace-change-9780321278654>
- Rich Hickey，“Simple Made Easy”，Strange Loop，2011 年。<https://www.infoq.com/presentations/Simple-Made-Easy/>
- John Ousterhout，*A Philosophy of Software Design*，Yaknyam Press，2018 年。<https://web.stanford.edu/~ouster/cgi-bin/book.php>
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer*，二十周年纪念版，Addison-Wesley，2019 年。<https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Martin Fowler，“Is Design Dead?”，martinfowler.com，2004 年。<https://martinfowler.com/articles/designDead.html>
- John Gall，*Systemantics: How Systems Work and Especially How They Fail*，Quadrangle/The New York Times Book Company，1977 年。
- Wikipedia，“KISS principle”。<https://en.wikipedia.org/wiki/KISS_principle>
