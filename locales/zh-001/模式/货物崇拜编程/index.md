---
title: 货物崇拜编程
slug: 货物崇拜编程
category: anti-patterns
kind: anti-pattern
summary: 代码、工具或流程因为它们的外在形式而被复制，却没有理解它们在原来的地方为什么有效，于是它们毫无用处，甚至造成危害。
aliases:
  - 货物崇拜编程
  - 货物崇拜软件工程
  - 碰巧编程
  - Cargo Cult Software Engineering
  - Programming by Coincidence
tags:
  - craftsmanship
  - understanding
  - code-quality
  - process
  - technical-debt
related:
  - 复制粘贴编程
  - 金锤子
  - 熔岩流
  - 死代码
  - 特征测试
  - 探针
  - 保持简单
  - 纳米服务
---
# 货物崇拜编程

## 概要

货物崇拜编程是指以仪式化的方式纳入一些代码、配置、工具或流程步骤，而它们在被使用的地方并没有任何真正的用途。作者复制它们，是因为它们出现在一个能工作的系统、一篇流行的博客文章或者一位资深同事的代码中，并以为这种形式会带来结果。因为没有人理解这个仪式为什么在那里，所以没有人敢移除它，于是代码库里充满了一些往好里说是噪声、往坏里说是缺陷的代码行。

## 别名

Steve McConnell 在“Cargo Cult Software Engineering”（2000 年）中把这个想法应用于整个组织。Andrew Hunt 和 David Thomas 在 *The Pragmatic Programmer* 中把个人的这种习惯描述为“碰巧编程”（programming by coincidence）：代码出于作者所不知道的原因而能够工作，所以它也可能出于作者无法理解的原因而停止工作。有些团队会说“巫毒代码”（voodoo code）或“魔法咒语”（magic incantations）。

## 症状

这个比喻来自 Richard Feynman 在 1974 年加州理工学院毕业典礼上的演讲“Cargo Cult Science”。Feynman 描述了南太平洋的[货物崇拜](https://en.wikipedia.org/wiki/Cargo_cult)，在第二次世界大战之后，他们建造了模仿的跑道和控制塔，希望货运飞机会再次降落。一切看起来都是对的；飞机却没有来。在代码中，与之对等的东西看起来是这样的：

- **没有人能解释的代码行。** 问一问“这为什么在这里？”，答案是“示例里有”、“它曾经修复过某个问题”或者“别碰那个”。
- **防御性的仪式。** 在一个类型已经保证了值存在之后进行多余的空值检查，捕获并重新抛出同一个错误的 `try`/`catch` 代码块，对没有人修改的数据进行深拷贝。
- **把休眠和重试当作修复。** 一个“解决了竞态条件”的 `sleep(500)`，或者包裹在一个确定性失败的操作周围的重试。
- **没有问题的模式。** 为一个只有一个实现、而且永远只会有一个实现的类创建一个工厂，在一个 400 行的服务内部放一条事件总线，一个包装着另一个仓储的仓储。
- **被整体复制的配置。** 从另一个项目粘贴过来的构建设置、编译器标志或 Kubernetes 清单，包括这个项目并不使用的功能的选项。
- **流程表演。** 没有人在听的站会，没有人用来作决定的故事点，因为一家知名公司这样做了而进行的微服务拆分。McConnell 的观点是，模仿成功组织的可见实践而没有其背后的纪律，只会产生形式，而没有任何结果。
- **评审中的迷信。** 评审者要求使用某个结构，“因为这是最佳实践”，却说不出它在这里防止的是什么问题。

## 成因

- **时间压力。** 复制一段能工作的代码片段比理解它更快。在截止日期之前，“它能工作”就足以合并了。
- **从没有解释的示例中学习。** 教程、问答网站上的答案以及生成的代码展示的是要输入什么，而不是为什么。让这段代码片段正确的那个背景是不可见的。
- **权威与模仿。** “Google 是这么做的”、“框架的示例应用是这么做的”或者“我们的首席工程师总是这样写”，代替了推理。
- **害怕弄坏东西。** 在一个没有测试的代码库中，没有人会移除一行奇怪的代码，以防它很重要。这个仪式会无限期地存活下去，并成为[熔岩流](../熔岩流/)。
- **通过排列组合进行调试。** 一位开发者不断改变一些东西，直到症状消失，然后保留了每一处改动，包括那些没有任何效果的改动。
- **过时的建议。** 有些仪式曾经是正确的：针对旧浏览器缺陷的变通方法，针对一个早已升级了的库版本的变通方法，或者针对当时还不存在的语言特性的变通方法。原因过期了；代码却没有。

## 后果

- **隐藏的缺陷。** 仪式并不是中性的。被用作深拷贝的 JSON 往返转换会悄悄地把 `Date` 对象变成字符串。包裹在一个非幂等的支付调用周围的重试可能会向一位顾客扣款两次。
- **被掩盖的根本原因。** 一个隐藏了竞态条件的 `sleep` 只是让它变得更罕见，而不是消失。它会在生产环境中、在负载之下重新出现，而那正是最难诊断的地方。
- **阅读成本。** 读者必须评估然后忽略的每一行代码，都是对理解的一种税负。仪式还会训练读者去略读，于是真正的逻辑会被遗漏。
- **蔓延的迷信。** 货物崇拜的代码本身也会被复制。一个模板中一处没有解释的变通方法，会变成一批服务中的四十处。
- **昂贵的架构。** 在系统层面上，在没有微服务、事件溯源或服务网格所解决的问题的情况下采用它们，会增加运维成本而没有任何好处；极端的情况就是[纳米服务](../纳米服务/)。
- **停滞的学习。** 一个只复制而不理解的团队，不会建立起当复制来的答案不再适用时所需要的判断力。

## 示例

下面是一个支付 webhook 处理程序，它是在两年的时间里由教程、一个供应商示例以及几次深夜的事故修复拼凑起来的。每一行在添加它的人看来都是合理的。

```typescript
"use strict"; // copied from an old script; ES modules are already strict

interface PaymentEvent {
  id: string;
  type: "payment.succeeded" | "payment.failed";
  orderId: string;
  amountCents: number;
  occurredAt: Date;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class PaymentWebhookHandler {
  constructor(private readonly orders: OrderStore, private readonly mailer: Mailer) {}

  async handle(raw: unknown): Promise<void> {
    const self = this; // "for callbacks"; arrow functions already bind this
    try {
      const event = JSON.parse(JSON.stringify(raw)) as PaymentEvent; // "defensive copy"
      if (event !== null && event !== undefined && typeof event === "object" && event) {
        await sleep(500); // fixed the duplicate-email bug in March

        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            if (event.type === "payment.succeeded") {
              await self.orders.markPaid(event.orderId, event.amountCents);
              await self.mailer.sendReceipt(event.orderId);
            }
            break;
          } catch (err) {
            if (attempt === 2) throw err;
          }
        }
      }
    } catch (e) {
      throw e; // "always handle errors"
    }
  }
}

declare interface OrderStore { markPaid(orderId: string, cents: number): Promise<void> }
declare interface Mailer { sendReceipt(orderId: string): Promise<void> }
```

逐行看一遍。JSON 往返转换是一次类型强制转换，而不是验证：`raw` 可以是任何形态，而类型断言假装并非如此，同时如果 `occurredAt` 曾经是一个 `Date`，它就会变成一个字符串。四段式的空值检查在重复它自己。外层的 `try`/`catch` 什么都没做。`sleep(500)`“修复”了重复的收据，是因为支付提供商会很快地重试 webhook，而这个延迟让两次投递不太可能重叠，所以真正的问题，即一个不是幂等的处理程序，仍然存在。重试循环让情况变得更糟：如果 `sendReceipt` 在 `markPaid` 成功之后失败了，这个循环会再次把订单标记为已支付，并再次发送收据。而且没有任何东西验证这个请求确实来自支付提供商。

## 重构后的方案

治疗的方法是理解，逐行地应用。对于每一个结构，问一问它在今天的这段代码中解决的是什么问题。保留那些有答案的，替换那些糟糕地解决了一个真实问题的，并删除其余的。当你不知道时，就用一次实验或一个[特征测试](../特征测试/)来弄清楚，而不是“以防万一”地把那一行留下来。一次简短的[探针](../探针/)常常是了解一个库或平台实际需要什么的最便宜的方式。

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

type PaymentEvent =
  | { id: string; type: "payment.succeeded"; orderId: string; amountCents: number }
  | { id: string; type: "payment.failed"; orderId: string; reason: string };

// Parse once at the boundary; after this, the type is true.
function parsePaymentEvent(body: string): PaymentEvent {
  const data: unknown = JSON.parse(body);
  if (typeof data !== "object" || data === null) throw new Error("Event must be an object");
  const { id, type, orderId, amountCents, reason } = data as Record<string, unknown>;
  if (typeof id !== "string" || typeof orderId !== "string") throw new Error("Missing ids");
  if (type === "payment.succeeded" && typeof amountCents === "number" && Number.isInteger(amountCents)) {
    return { id, type, orderId, amountCents };
  }
  if (type === "payment.failed" && typeof reason === "string") {
    return { id, type, orderId, reason };
  }
  throw new Error(`Unsupported event: ${String(type)}`);
}

export class PaymentWebhookHandler {
  constructor(
    private readonly secret: string,
    private readonly processed: ProcessedEventStore,
    private readonly orders: OrderStore,
    private readonly mailer: Mailer,
  ) {}

  async handle(body: string, signatureHex: string): Promise<"processed" | "duplicate"> {
    this.verifySignature(body, signatureHex);
    const event = parsePaymentEvent(body);

    // Idempotency replaces the sleep: a redelivered event is a no-op.
    const firstTime = await this.processed.claim(event.id);
    if (!firstTime) return "duplicate";

    if (event.type === "payment.succeeded") {
      await this.orders.markPaid(event.orderId, event.amountCents);
      await this.mailer.sendReceipt(event.orderId);
    } else {
      await this.orders.markPaymentFailed(event.orderId, event.reason);
    }
    return "processed";
  }

  private verifySignature(body: string, signatureHex: string): void {
    const expected = createHmac("sha256", this.secret).update(body).digest();
    const given = Buffer.from(signatureHex, "hex");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new Error("Invalid webhook signature");
    }
  }
}

interface ProcessedEventStore { claim(eventId: string): Promise<boolean> } // atomic insert-if-absent
interface OrderStore {
  markPaid(orderId: string, cents: number): Promise<void>;
  markPaymentFailed(orderId: string, reason: string): Promise<void>;
}
interface Mailer { sendReceipt(orderId: string): Promise<void> }

// Usage in an HTTP route:
// const result = await handler.handle(rawBody, request.headers["x-signature"]);
```

剩下的每一行都有一个你可以说出来的理由。签名检查之所以存在，是因为 webhook 来自公共互联网。在边界处进行解析取代了假的拷贝和空值检查。幂等的 `claim` 取代了休眠，因为真正的问题是重复投递。重试循环消失了；提供商已经会重试失败的 webhook，所以处理程序应当大声地失败，让提供商去重试。（一个生产版本还会记录收据是否已经发送，使得在两次调用之间发生的一次崩溃可以被恢复；参见[幂等键](../幂等键/)。）

同样的方法也适用于流程和架构。在采用一种实践之前，写下它所解决的问题，以及你将如何知道它在起作用。如果一个每日站会、一个微服务边界或者一份代码评审检查清单无法回答这个问题，它就是一个仪式。本着[保持简单](../保持简单/)的精神，优先选择能解决你实际存在的问题的最简单的方案。

## 何时使用

在没有完全理解的情况下进行复制，有时候是一个合理的、临时性的选择，只要你知道自己在做什么：

- **严格遵循一家供应商有文档记录的集成方式。** 对于诸如 OAuth 流程或 TLS 配置之类的安全敏感的设置，复制官方的方案常常比即兴发挥更安全。把它标记为这样，并链接到来源。
- **让一个原型运行起来。** 在一次用完即弃的[探针](../探针/)中，粘贴一个能工作的示例来看看一种方法是否可行是没有问题的。这个仪式绝不能存活到生产代码中。
- **试行一种实践。** 把另一个团队的流程“照原样”试用一段固定的时间，然后评估它是否有帮助，这是一次实验，而不是一种崇拜。
- **在你还无法测试的遗留代码中保留行为。** 在一个特征测试证明可以安全地移除它之前，把一行奇怪的代码留在原处是一种审慎。留下一条注释说明这一点。

## 何时不使用

- **当代码将会被维护时。** 每一行没有解释的代码都会成为别人的谜团，并最终成为[死代码](../死代码/)或熔岩流。
- **当被复制的结构会改变行为时。** 重试、休眠、拷贝和兜底处理程序都会改变语义；在不知道它们在这里做什么的情况下，永远不要添加它们。
- **当它是对一个症状的修复时。** 如果一次休眠、一次重试或一个缓存“让缺陷消失了”，那么你并没有找到缺陷。
- **当选择架构时。** 因为一种大公司的架构对他们有效就采用它，这是一种货物崇拜，除非你们有着同样的问题。团队就是这样最终得到一把他们甚至都没有选择过的[金锤子](../金锤子/)的。
- **当评审者无法解释规则时。** 没有说明理由的“最佳实践”应当在评审中受到质疑，要礼貌地，并且每一次都要。

## 相关模式

- [复制粘贴编程](../复制粘贴编程/)：关乎的是重复；货物崇拜编程关乎的是缺失的理解。被粘贴的代码是货物崇拜仪式的一个常见载体。
- [金锤子](../金锤子/)：因为你了解一个熟悉的工具就把它应用于所有地方；货物崇拜则是因为别人用过而应用一个不熟悉的工具。
- [熔岩流](../熔岩流/)：一旦没有人记得它、而每个人都害怕删除它，货物崇拜的代码就会变成熔岩流。
- [死代码](../死代码/)：许多仪式根本什么都不做，应当被直接移除。
- [特征测试](../特征测试/)：弄清楚一行神秘的代码是否重要的安全方式。
- [探针](../探针/)：一次有时间限制的实验，用来建立货物崇拜的代码所缺少的理解。
- [保持简单](../保持简单/)：让每一行代码都要证明其存在的合理性的原则。
- [纳米服务](../纳米服务/)：一种架构上的货物崇拜，因为拆分很时髦而拆分服务。

## 参考文献与延伸阅读

- Richard P. Feynman，“Cargo Cult Science”，加州理工学院毕业典礼演讲，1974 年，发表于 *Engineering and Science* 37(7)，1974 年 6 月。重印于 *"Surely You're Joking, Mr. Feynman!"*，W. W. Norton，1985 年。<https://calteches.library.caltech.edu/51/2/CargoCult.htm>
- Steve McConnell，“Cargo Cult Software Engineering”，载于 *IEEE Software* 17(2)，2000 年 3/4 月。把这个比喻应用于那些复制成功团队可见实践的组织。
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer: From Journeyman to Master*，Addison-Wesley，1999 年；20 周年纪念版，2019 年。参见“Programming by Coincidence”这一主题。
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。特征测试以及了解现有代码实际在做什么的其他方式。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。安全地移除死代码和夸夸其谈的通用性。<https://refactoring.com/>
- Wikipedia，“Cargo cult programming”。<https://en.wikipedia.org/wiki/Cargo_cult_programming>
- Wikipedia，“Cargo cult science”。<https://en.wikipedia.org/wiki/Cargo_cult_science>
- Wikipedia，“Cargo cult”。<https://en.wikipedia.org/wiki/Cargo_cult>
