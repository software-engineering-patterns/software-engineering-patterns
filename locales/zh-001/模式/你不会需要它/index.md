---
title: 你不会需要它
slug: 你不会需要它
category: principles
kind: principle
summary: 在出现一个真实的、当前的需求之前，不要构建一项能力，因为臆测性的功能现在就要耗费精力，会推迟真正的价值，并加重以后每一次改动的负担。
aliases:
  - YAGNI
  - 你不会需要它
  - You Ain't Gonna Need It
  - You Aren't Going to Need It
tags:
  - extreme-programming
  - agile
  - evolutionary-design
  - simplicity
related:
  - 保持简单
  - 三次法则
  - 夸夸其谈通用性
  - 镀金
  - 加尔定律
  - 开闭原则
  - 行走骨架
  - 抽象分支
---
# 你不会需要它

## 概要

你不会需要它（YAGNI，You Aren't Gonna Need It）告诉你，只构建当前需求所需要的东西，并推迟每一项你仅仅预期会需要的能力。Martin Fowler 把这类预期中的能力称为“臆测性功能”（presumptive features）。它们常常是错的，而即使它们是对的，提前构建它们也会耗费你本可以用来交付真实东西的时间，外加你在等待期间必须维护的额外代码。YAGNI 只有在与保持代码易于修改的实践一起使用时才行得通：自动化测试、重构和持续集成。

## 表述

[极限编程](https://en.wikipedia.org/wiki/Extreme_programming)（XP）的创始人之一 Ron Jeffries，在他 1998 年的文章“You're NOT gonna need it!”中给出了权威的表述：

> 总是在你真正需要某样东西时才去实现它，而绝不在你只是预见到你会需要它时去实现。

这条原则针对的是能力：为一个尚未到来的未来而构建的功能、选项、扩展点和通用性。它并没有让你跳过那些让代码更容易修改的工作。Fowler 在他 2015 年的文章中明确地划出了这条线：YAGNI 反对构建臆测性功能，而支持让代码保持足够干净，使以后再加上它们的代价很低。

## 起源

[YAGNI](https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it) 源自 1990 年代后期的克莱斯勒综合薪酬（C3）项目，XP 就是在那里成形的。据 Fowler 说，这个说法来自 Kent Beck 与 Chet Hendrickson 之间的对话：Hendrickson 会向 Beck 提出一系列系统“很快就会需要”的能力，而 Beck 对每一项的回答都是“你不会需要它的”。

Beck 的 *Extreme Programming Explained*（1999 年）把这个思想融入了简单设计的实践，以及“做可能行得通的最简单的事情”这句格言。第二版（2004 年）把它重新表述为增量设计。Jeffries 的文章让这个首字母缩写流行开来，而波特兰模式库的 wiki（最早的 wiki，c2.com）收集了多年来关于它的争论。

这条原则是对当时占主导地位的建议的一种有意反动，那些建议说，随着项目的推进，变更的代价会呈指数级增长，因此你应当尽可能多地提前预见。XP 的反驳是，拥有良好测试、纪律严明的团队能够让变更的代价保持在低水平，这使得推迟决策成为更好的押注。

## 解释

Fowler 的文章把一个臆测性功能的代价分解为四个部分，值得记住它们的名字：

- **构建成本。** 分析、编程和测试这个功能所付出的努力。如果这个功能最终被证明是不需要的，这部分就完全浪费了。Fowler 引用了 Ron Kohavi 及其在微软的同事所做的研究，表明在精心规划的功能中，只有大约三分之一改善了它们本应改善的指标。
- **延迟成本。** 即使这个功能最终被需要了，花在它上面的时间也没有花在现在就需要的东西上。来自真实功能的收入或认知会更晚到来。
- **持有成本。** 在此期间，臆测性的代码会让其他每一次改动都变得更难。它必须被阅读、编译、测试和绕开。
- **修复成本。** 当需求最终到来时，你通常会比当初猜测时更了解它，于是早期的设计必须被返工以与之相符。

综合起来看，只有当你确信这个功能是需要的、确信你理解它，并且确信以后再加上它会贵得多时，提前构建才会胜出。有了良好的测试和重构的习惯，最后那个条件比它感觉上的要少见得多。

YAGNI 是一条决策规则，而不是一种情绪。当你发现自己在说“我们将会需要……”时，停下来问三个问题。是否存在一个当前的、具体的需求？如果没有，以后再加上它要花多少代价？在那之前持有它又要花多少代价？通常诚实的答案是，以后的代价不大，而持有的代价是真实的。

## 示例

一个订阅服务需要在付款失败时给顾客发送电子邮件。开发者预见到了短信、推送通知、本地化和一个模板引擎，于是从这里开始：

```typescript
// Presumptive: channels, priorities, locales, and pluggable templates, for one email.
interface NotificationChannel {
  readonly name: "email" | "sms" | "push" | "webhook";
  supports(locale: string): boolean;
  send(recipient: Recipient, message: RenderedMessage, priority: Priority): Promise<void>;
}

type Priority = "low" | "normal" | "high" | "critical";

interface TemplateEngine {
  render(templateId: string, locale: string, data: Record<string, unknown>): RenderedMessage;
}

interface Recipient {
  readonly customerId: string;
  readonly email?: string;
  readonly phone?: string;
  readonly deviceTokens?: readonly string[];
  readonly preferredChannels: readonly NotificationChannel["name"][];
  readonly locale: string;
}

interface RenderedMessage {
  readonly subject?: string;
  readonly body: string;
}
```

其他渠道都不存在。只有一种语言区域。然而现在每一个调用者都必须构建一个带有可选字段的 `Recipient`，选择一个没有任何东西读取的 `Priority`，并经过一个只有一个模板的模板引擎。测试必须为那些行为从未被规定过的接口编写桩。

下面是 YAGNI 版本，它恰好只做需要做的事情：

```typescript
interface EmailSender {
  send(message: { to: string; subject: string; text: string }): Promise<void>;
}

interface FailedPayment {
  readonly customerEmail: string;
  readonly customerName: string;
  readonly amountCents: number;
  readonly currency: string;
  readonly retryDate: Date;
}

export class PaymentFailureNotifier {
  constructor(private readonly email: EmailSender) {}

  async notify(payment: FailedPayment): Promise<void> {
    const amount = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: payment.currency,
    }).format(payment.amountCents / 100);

    await this.email.send({
      to: payment.customerEmail,
      subject: "We couldn't process your payment",
      text:
        `Hi ${payment.customerName}, your payment of ${amount} failed. ` +
        `We'll try again on ${payment.retryDate.toDateString()}. ` +
        `You can update your card in your account settings.`,
    });
  }
}

// Usage
const notifier = new PaymentFailureNotifier({
  async send(message) {
    console.log(`to=${message.to} subject="${message.subject}"`);
  },
});

await notifier.notify({
  customerEmail: "ana@example.com",
  customerName: "Ana",
  amountCents: 19_00,
  currency: "USD",
  retryDate: new Date("2026-12-14"),
});
```

注意，YAGNI 并没有禁止良好的结构。`EmailSender` 接口之所以存在，是因为通知器今天就需要一个测试替身，而不是因为一个未来的短信渠道。它也恰好让未来的改动变得容易。

六个月后，产品部门要求为选择接收的顾客提供短信。现在你知道了真实的需求：只有短信、需要用户选择接收、160 个字符的限制，并且没有主题行。这次改动只是一次小小的重构：

```typescript
interface SmsSender {
  send(message: { to: string; text: string }): Promise<void>;
}

interface FailedPaymentWithContact extends FailedPayment {
  readonly smsOptInPhone?: string;
}

export class PaymentFailureNotifierV2 {
  constructor(
    private readonly email: EmailSender,
    private readonly sms: SmsSender,
  ) {}

  async notify(payment: FailedPaymentWithContact): Promise<void> {
    await new PaymentFailureNotifier(this.email).notify(payment);
    if (payment.smsOptInPhone) {
      await this.sms.send({
        to: payment.smsOptInPhone,
        text: "Your payment failed. Update your card in the app to keep your plan.",
      });
    }
  }
}
```

真实的短信需求与臆测出来的 `NotificationChannel` 毫无相似之处：没有优先级，没有按渠道的语言区域支持，也没有回退顺序。如果团队先构建了那个通用的设计，他们就要为构建它付出代价，为持有它六个月付出代价，然后再为把它扭曲成业务方实际想要的形态而付出代价。

## 何时使用

- 在规划或编码时，当你听到“我们可能会需要……”或者“既然我们都在这儿了……”时。
- 在增加没有任何当前调用者使用的配置选项、插件点或泛型类型参数时。
- 当一个功能的需求不确定、有争议，或者取决于市场反馈时。
- 在拥有良好的自动化测试和重构习惯的代码库中，在那里以后再加东西的代价很低。
- 当团队在交付用户要求的功能方面已经落后时。
- 在你端到端拥有的内部代码中，在那里每一个调用者都可以在同一次改动中被更新。

## 何时不使用

- 对于代价高昂或无法撤销的决策：公开 API 的形态、传输格式、持久化的数据模式以及安全模型。对这些要有前瞻性的思考。
- 对于让代码更容易修改的工作：重构、测试、清晰的命名以及适度的解耦。YAGNI 从不反对这些。
- 对于已知的、已排期的、近期的、极有可能发布的需求，当一起构建它们显然更便宜时。
- 对于你肯定需要的非功能性基线，例如日志记录、输入校验和基本的可观测性。
- 在一个没有测试、也没有重构纪律的代码库中。在那里，“以后再加”确实很昂贵，而解决办法是恢复那些支撑性的实践，而不是臆测性地进行构建。

## 应用该原则

- **把每一项能力与一个用户故事绑定。** 如果你说不出一段代码服务于哪一个当前的需求，它就是删除的候选。
- **进行重构的思想实验。** 想象你以后为了加上这个功能而会做的改动。Fowler 指出，这通常会表明以后再加上它并不会难多少。
- **让接缝保持廉价。** 在真实的边界（I/O、第三方服务）上的小接口，可以让未来的改动变得容易，而无需臆测改动会是什么。
- **等待第三个案例。** [三次法则](../三次法则/)就是应用于抽象的 YAGNI：一个案例是具体的，两个是巧合，三个才显示出真实的模式。
- **删除你发现的臆测性代码。** 未使用的参数、从未被调用的方法，以及总是被设置为默认值的配置，都是没有回报的持有成本。
- **以薄切片的方式发布。** 一副[行走骨架](../行走骨架/)能及早交付一条端到端的路径，并让真实的需求从使用中浮现出来。

## 误用与局限

YAGNI 很容易被误读为“永远不要设计”。那些丢掉了支撑性实践（测试、重构、集成）、只保留了口号的团队，最终得到的是难以修改的代码，于是每一个新需求确实都很昂贵。那是对这条原则的误用，而不是它的后果。Jeffries 和 Beck 总是把 YAGNI 作为一组实践中的一部分来介绍的。

它也会被误用于质量属性。因为“我们不会需要它”而跳过输入校验、错误处理或安全检查，是把功能与正确性混为一谈。

在变更代价高昂的地方，YAGNI 的力量最弱。一旦一个移动应用发布了一个 API 客户端，你就无法更新每一个已安装的副本。一旦一个数据库容纳了十亿行数据，一次模式变更就是一个项目。在这些地方，适度的前瞻（版本管理、可扩展的格式、可选字段）是一份廉价的保险，而[开闭原则](../开闭原则/)的思维会带来回报。即便如此，YAGNI 也会推动你加上能保留选择余地的最小钩子，而不是完整的臆测性功能。

最后，YAGNI 并不意味着忽视你所知道的东西。如果一份合同已经签了，而第二位客户将在下一个迭代上线，那么这个需求就是真实的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 避免在永远不会发布的功能上浪费精力 | 以后的某些改动，比提前做的代价更高 |
| 把精力花在当前的需要上，从而更早地交付真正的价值 | 依赖于测试和重构的纪律，才能保持低代价 |
| 让代码库保持更小，所以每一次改动都更容易 | 可能被用作完全跳过设计思考的借口 |
| 设计与从使用中了解到的真实需求相符，而不是基于猜测 | 很难应用于公开 API 和数据格式之类不可撤销的决策 |
| 降低了测试、构建和新人上手方面的持有成本 | 利益相关者可能会把推迟视为缺乏规划 |

核心矛盾在于以后变更的代价与现在臆测的代价之间。YAGNI 押注的是，纪律严明的团队能够让以后变更的代价保持在低水平，所以臆测很少会有回报。在这个押注成立的地方（内部代码、良好的测试、自己拥有的调用者），大胆地推迟。在它不成立的地方（已发布的接口、已存储的数据、受监管的流程），投资于前瞻，但只投资于保留选择余地所需要的最小限度。

## 相关模式

- [保持简单](../保持简单/)：对更少活动部件的更宽泛的偏好；YAGNI 是它在没有人要求过的功能上的具体应用。
- [三次法则](../三次法则/)：在抽象之前等待重复出现的证据。
- [夸夸其谈通用性](../夸夸其谈通用性/)：忽视 YAGNI 所产生的代码坏味道。
- [镀金](../镀金/)：增加没有人要求的功能和修饰的项目层面的反模式。
- [加尔定律](../加尔定律/)：能够运作的复杂系统，是从能够运作的简单系统演化而来的。
- [开闭原则](../开闭原则/)：与之相对的、为扩展而设计的压力；在稳定的、经过验证的变化点上使用它。
- [行走骨架](../行走骨架/)：一条让真实需求浮现出来的端到端薄切片。
- [抽象分支](../抽象分支/)：在真正需要一项新能力时，以增量方式引入它的一种方式。

## 参考文献与延伸阅读

- Ron Jeffries，“You're NOT gonna need it!”，ronjeffries.com，1998 年。<https://ronjeffries.com/xprog/articles/practices/pracnotneed/>
- Martin Fowler，“Yagni”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/Yagni.html>
- Kent Beck，*Extreme Programming Explained: Embrace Change*，Addison-Wesley，1999 年。
- Kent Beck 和 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。<https://www.informit.com/store/extreme-programming-explained-embrace-change-9780321278654>
- Ron Jeffries、Ann Anderson 和 Chet Hendrickson，*Extreme Programming Installed*，Addison-Wesley，2000 年。
- Martin Fowler，“Is Design Dead?”，martinfowler.com，2004 年。<https://martinfowler.com/articles/designDead.html>
- Martin Fowler，“Design Stamina Hypothesis”，martinfowler.com，2007 年。<https://martinfowler.com/bliki/DesignStaminaHypothesis.html>
- 波特兰模式库，“You Arent Gonna Need It”，wiki.c2.com。<https://wiki.c2.com/?YouArentGonnaNeedIt>
- Wikipedia，“You aren't gonna need it”。<https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it>
