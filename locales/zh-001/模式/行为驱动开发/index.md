---
title: 行为驱动开发
slug: 行为驱动开发
category: testing
kind: pattern
summary: 通过以业务语言编写的具体示例就软件行为达成一致，然后把这些示例自动化为可执行的规约。
aliases:
  - BDD
  - 可执行规约
  - Executable Specifications
tags:
  - collaboration
  - acceptance-testing
  - specification-by-example
  - agile
related:
  - 测试驱动开发
  - 假定-当-那么
  - 通用语言
  - 剧本模式
  - 页面对象
  - 测试金字塔
  - 伪对象
---
# 行为驱动开发

## 概要

行为驱动开发（BDD）是一种让业务人员、测试人员和开发者就一项功能应当做什么达成一致的方式：讨论具体的示例，以一种结构化的、通俗语言的格式记录它们，并把它们自动化，使它们针对真实的代码运行。这些示例同时成为[验收测试](https://en.wikipedia.org/wiki/Acceptance_testing)和活文档。BDD 最初是对测试驱动开发的一种重新表述，后来发展成为一种协作实践。

## 别名

BDD。与实例化需求（specification by example）和验收测试驱动开发（ATDD）密切相关；三者有大量的重叠，而 BDD 把最多的分量放在共享的语言和对话上。

## 意图

通过让具体的示例成为共享的规约，并让这份规约保持可执行，使它无法偏离代码，来弥合业务方的本意与开发者所构建的东西之间的差距。

## 问题

一家酒店预订公司决定“客人可以在抵达前 48 小时之内免费取消”。产品负责人在一张工单中写下了这句话。开发者用一项 `checkIn - now >= 48 hours` 的检查实现了它。测试人员测试了提前一周和提前一小时的取消。功能发布了。

然后问题接踵而至。“抵达”是预订上印着的入住时间（下午 3 点），还是抵达日期的午夜？一位提前 30 小时取消的客人能拿回什么：什么也没有，还是像呼叫中心一直承诺的那样，除了第一晚之外的全部费用？一位在东京预订里斯本酒店的客人呢；以谁的时钟为准？每个人的脑海中都有一个不同的、合理的答案，而它们都没有被写在其他人能看到的地方。现在代码包含了一种解释，帮助中心的文章包含了另一种，而支持团队则持有第三种。

一个带有一行规则的[用户故事](https://en.wikipedia.org/wiki/User_story)是一场对话的占位符。当这场对话从未发生，或者在没有具体示例的情况下发生时，误解就会在发布之后以缺陷的形式浮现，而那是发现它们代价最高的地方。

## 背景与制约因素

- **自然语言的规则是有歧义的。** “抵达前 48 小时之内”听起来很精确，直到你问到时区和边界。
- **示例能快速暴露分歧。** 在一条抽象规则上意见一致的人，常常会在一个具体的用例上产生分歧。
- **业务专家不读代码。** 一份只有他们能读懂的规约对开发者来说毫无用处，反之亦然。
- **文档会腐烂。** 描述行为的 wiki 页面在发布后的第二天就会过时，除非有什么东西来检查它们。
- **自动化的端到端测试代价高昂。** 每一个通过 UI 自动化的示例都会增加运行时间和脆弱性。
- **繁文缛节很诱人。** 团队可能会采用工具和文件格式，却跳过了对话，这保留了全部的代价，却失去了好处。

## 解决方案

以三项实践来工作，Cucumber 的文档把它们命名为发现、表述和自动化：

1. **发现。** 在构建一个故事之前，一个小组（常常是一位产品人员、一位开发者和一位测试人员，昵称为“三剑客”）通过具体的示例来探索它。每一条规则都得到阐明它的示例，而每一处分歧或未知都被记录为一个问题。示例映射（example mapping）用不同颜色的卡片表示故事、规则、示例和问题，是一种流行的轻量级格式。
2. **表述。** 团队以一种结构化的、领域语言的格式编写关键的示例，最常见的是 Gherkin 的[假定-当-那么](../假定-当-那么/)：上下文、事件、预期结果。用词来自业务领域，最好是团队的[通用语言](../通用语言/)。
3. **自动化。** 开发者用*步骤定义*（step definition）把每一个步骤连接到代码，使场景作为测试运行。它们通常在生产代码之前编写，所以它们先失败，并引导开发，这与[测试驱动开发](../测试驱动开发/)完全一样，只不过是在业务行为的层次上。

参与者有：

- **特性文件**：规约，每个人都能读懂，与代码一起放在版本控制中。
- **步骤定义**：薄薄的胶水，把每一个步骤的文本映射为对应用程序的调用。
- **测试上下文（“世界”）**：在步骤之间共享的、每个场景独有的状态，为每一个场景重新构建。
- **应用程序驱动器**：步骤定义触及系统的方式，最好是通过一个领域层或服务层，而不是 UI。
- **运行器和报告**：执行场景，并把结果作为活文档发布。

Dan North 在教授 TDD 时创造了这个术语，因为他注意到“测试”这个词总是把人们引向错误的问题。谈论“行为”并把测试命名为句子（“should refund the full amount when...”）帮助开发者聚焦于代码应当做什么。

## 结构

```mermaid
flowchart LR
    Story[User story] --> Discovery[Discovery: three amigos and examples]
    Discovery --> Questions[Open questions to the business]
    Questions --> Discovery
    Discovery --> Formulation[Formulation: Gherkin scenarios]
    Formulation --> Steps[Step definitions]
    Steps --> App[Application via domain or API layer]
    App --> Report[Results as living documentation]
    Report --> Discovery
```

对于每一个故事，工作从左向右流动，但会不断地往回循环。发现会产生一些问题，它们被交给业务方，并以更多示例的形式返回。被表述的场景通过调用应用程序的步骤定义实现自动化，而结果会报告哪些行为是可行的。当行为在以后发生变化时，对话会从场景重新开始，而那时这些场景已经是对系统现有的最准确的描述。

## 示例

关于取消的发现会议产生了三条规则，每一条都有示例，以及一个得到了回答的问题：截止时间从预订上的入住时间开始计算，使用绝对时间。下面是表述：

```gherkin
Feature: Refunds for canceled bookings
  Guests who cancel get a refund that depends on how close to check-in they cancel.

  Rule: Cancellations 48 hours or more before check-in are refunded in full

    Example: Ana cancels three days ahead
      Given Ana has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ana cancels at "2026-07-07T09:00:00Z"
      Then Ana is refunded 420.00 USD

    Example: Exactly 48 hours ahead still counts as free cancellation
      Given Ana has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ana cancels at "2026-07-08T15:00:00Z"
      Then Ana is refunded 420.00 USD

  Rule: Later cancellations forfeit the first night

    Example: Ben cancels the evening before
      Given Ben has booked 3 nights at 140.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Ben cancels at "2026-07-09T18:00:00Z"
      Then Ben is refunded 280.00 USD

  Rule: Nothing is refunded once check-in time has passed

    Example: Cara cancels after check-in time
      Given Cara has booked 2 nights at 200.00 USD per night, checking in at "2026-07-10T15:00:00Z"
      When Cara cancels at "2026-07-10T16:00:00Z"
      Then Cara is refunded 0.00 USD
```

每一个示例都指明了一个人、一个具体的价格和一个确切的时间，而引发争论的那个边界用例也被写了下来。仅凭第二个示例就能防止最初的那个歧义。

领域代码是普通的 TypeScript。退款规则位于一个纯函数中：

```typescript
// src/cancellation.ts
const HOUR_MS = 3_600_000;
export const FREE_CANCELLATION_HOURS = 48;

export interface Booking {
  id: string;
  guest: string;
  checkIn: Date;
  nights: number;
  nightlyRateCents: number;
  status: "confirmed" | "canceled";
}

export interface PaymentGateway {
  refund(bookingId: string, amountCents: number): Promise<void>;
}

export interface BookingRepository {
  findByGuest(guest: string): Promise<Booking | undefined>;
  save(booking: Booking): Promise<void>;
}

export function refundCents(booking: Booking, canceledAt: Date): number {
  const hoursBeforeCheckIn = (booking.checkIn.getTime() - canceledAt.getTime()) / HOUR_MS;
  if (hoursBeforeCheckIn >= FREE_CANCELLATION_HOURS) return booking.nights * booking.nightlyRateCents;
  if (hoursBeforeCheckIn > 0) return (booking.nights - 1) * booking.nightlyRateCents;
  return 0;
}

export class CancellationService {
  constructor(
    private readonly bookings: BookingRepository,
    private readonly payments: PaymentGateway,
  ) {}

  async cancel(guest: string, canceledAt: Date): Promise<number> {
    const booking = await this.bookings.findByGuest(guest);
    if (!booking || booking.status === "canceled") throw new Error(`No active booking for ${guest}`);
    const refund = refundCents(booking, canceledAt);
    if (refund > 0) await this.payments.refund(booking.id, refund);
    await this.bookings.save({ ...booking, status: "canceled" });
    return refund;
  }
}
```

自动化使用的是 Cucumber.js。一个自定义的世界为每一个场景构建一个新的服务，并连接到内存中的协作者（每一个都是一个[伪对象](../伪对象/)），所以场景在几毫秒之内就能运行完毕，而无需一个数据库或一个支付服务提供商：

```typescript
// features/support/world.ts
import { setWorldConstructor, World, type IWorldOptions } from "@cucumber/cucumber";
import {
  CancellationService,
  type Booking,
  type BookingRepository,
  type PaymentGateway,
} from "../../src/cancellation.js";

class InMemoryBookings implements BookingRepository {
  private readonly byGuest = new Map<string, Booking>();
  async findByGuest(guest: string) { return this.byGuest.get(guest); }
  async save(booking: Booking) { this.byGuest.set(booking.guest, booking); }
}

class RecordingPayments implements PaymentGateway {
  readonly refunds: { bookingId: string; amountCents: number }[] = [];
  async refund(bookingId: string, amountCents: number) { this.refunds.push({ bookingId, amountCents }); }
}

export class BookingWorld extends World {
  readonly bookings = new InMemoryBookings();
  readonly payments = new RecordingPayments();
  readonly cancellations = new CancellationService(this.bookings, this.payments);
  readonly refundedCents = new Map<string, number>();

  constructor(options: IWorldOptions) {
    super(options);
  }
}

setWorldConstructor(BookingWorld);
```

```typescript
// features/step_definitions/cancellation.steps.ts
import assert from "node:assert/strict";
import { Given, Then, When } from "@cucumber/cucumber";
import type { BookingWorld } from "../support/world.js";

const toCents = (amount: number) => Math.round(amount * 100);

Given(
  "{word} has booked {int} nights at {float} USD per night, checking in at {string}",
  async function (this: BookingWorld, guest: string, nights: number, rate: number, checkIn: string) {
    await this.bookings.save({
      id: `bk-${guest.toLowerCase()}`,
      guest,
      checkIn: new Date(checkIn),
      nights,
      nightlyRateCents: toCents(rate),
      status: "confirmed",
    });
  },
);

When("{word} cancels at {string}", async function (this: BookingWorld, guest: string, at: string) {
  this.refundedCents.set(guest, await this.cancellations.cancel(guest, new Date(at)));
});

Then("{word} is refunded {float} USD", function (this: BookingWorld, guest: string, amount: number) {
  assert.equal(this.refundedCents.get(guest), toCents(amount));
});
```

三个步骤定义服务于所有四个示例，而新的示例通常根本不需要新的代码。场景有意绕过了 UI。一组单独的、小得多的浏览器测试检查取消按钮是否调用了这个服务，让测试套件与[测试金字塔](../测试金字塔/)保持一致。

## 何时使用

- 带有人们可能会合理地做出不同解释的业务规则的功能：定价、资格、退款、合规、工作流程。
- 产品、测试和开发由不同的人负责、需要一个共享的、可检查的“完成”定义的团队。
- 带有监管或合同规则的领域，在那里可执行的示例兼作证据和文档。
- 当缺陷一再被证明是误解而不是编码错误时。
- 长期存在的系统，它们的行为必须在人员来来去去的过程中保持有文档记录。

## 何时不使用

- 当没有任何业务干系人会参与发现时。完全由开发者编写、只为开发者服务的 Gherkin，是一种更慢的编写单元测试的方式。
- 对于没有任何业务含义的技术行为，例如重试策略、缓存或解析的边界情况；普通的单元测试或[基于属性的测试](../基于属性的测试/)更合适。
- 对于穷尽式的输入组合。十几个说明性的示例能阐明一条规则；一张表格中的两百行则会掩盖它。
- 当每一个场景都必须通过浏览器运行时。那会把活文档变成一个缓慢、不稳定的[冰淇淋蛋筒](../冰淇淋蛋筒/)。
- 在产品负责人和开发者是同一个人、规则也很简单的小团队中。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在编写代码之前暴露误解 | 需要业务人员定期投入时间 |
| 规约保持准确，因为它们会被执行 | 步骤定义胶水是需要维护的额外代码 |
| 非程序员也能读懂；兼作文档 | 写得不好的场景（UI 点击、技术细节）既脆弱又难以阅读 |
| 鼓励在代码和对话中使用领域语言 | 工具可能会成为目标，取代它本应支持的对话 |
| 给出一个清晰的、共享的完成定义 | 通过 UI 运行的场景缓慢且不稳定 |

核心矛盾在于对话与自动化之间。BDD 的价值主要来自于发现，来自于人们在任何人编写代码之前就一个具体的示例展开的争论。代价则主要来自于自动化：步骤定义、测试环境和测试套件的维护。只自动化而不交谈的团队付出了代价，却错过了价值。只交谈而不自动化的团队获得了一次清晰，然后眼看着示例偏离代码。让场景保持少量、声明式并聚焦于业务，并在 UI 之下把它们自动化。

## 实现要点

- **以声明式的方式编写。** “When Ana cancels at ...”描述的是意图；“When I click the Cancel button”描述的是一个将会改变的 UI。把机制推到步骤定义中，或者推到一个[剧本模式](../剧本模式/)或[页面对象](../页面对象/)层中。
- **每个场景一个行为。** 一个有五个 When 步骤的场景是一个脚本，而不是一份规约。
- **为每个场景重置状态。** Cucumber 为每一个场景创建一个新的世界；保持这样，并避免共享的夹具。
- **使用规则和示例，而不是成堆的表格。** Gherkin 的 `Rule` 关键字把示例归组到它们所阐明的业务规则之下。
- **让胶水保持很薄。** 步骤定义把文字翻译为调用。步骤定义中的逻辑是未经测试的测试代码。
- **区分各个部分。** [假定-当-那么](../假定-当-那么/)是一个示例的格式；BDD 是发现、表述和自动化的整个实践。你可以在不实践 BDD 的情况下编写 Given-When-Then 形式的单元测试，也可以在完全不使用 Gherkin 的情况下进行 BDD 的发现。

## 已知应用

- Dan North 为 Java 构建了第一个 BDD 框架 JBehave。
- Cucumber 最初由 Aslak Hellesøy 用 Ruby 编写，它普及了 Gherkin，现在有了包括 JavaScript 和 Java 在内的多种语言的官方实现。
- behave（Python）、Reqnroll 及其前身 SpecFlow（.NET），以及 Serenity BDD（Java）实现了同样的模型。
- RSpec 和 Jasmine 借用了 BDD 的词汇（`describe`、`it`、`should`），这些词汇在大多数 JavaScript 测试运行器中延续了下来。

## 相关模式

- [测试驱动开发](../测试驱动开发/)：BDD 的前身；TDD 驱动代码设计，BDD 驱动对行为的共识。
- [假定-当-那么](../假定-当-那么/)：大多数 BDD 团队所使用的场景格式。
- [通用语言](../通用语言/)：场景应当用来编写的共享领域词汇。
- [剧本模式](../剧本模式/)：围绕角色和任务来组织自动化层。
- [页面对象](../页面对象/)：当场景必须驱动一个用户界面时，隐藏 UI 的机制。
- [测试金字塔](../测试金字塔/)：让大多数自动化场景位于 UI 之下。
- [伪对象](../伪对象/)：让场景能够快速运行的轻量级可工作实现。

## 参考文献与延伸阅读

- Dan North，“Introducing BDD”，最初发表于 *Better Software* 杂志，2006 年 3 月。<https://dannorth.net/blog/introducing-bdd/>
- Gojko Adzic，*Specification by Example: How Successful Teams Deliver the Right Software*，Manning，2011 年。<https://www.manning.com/books/specification-by-example>
- Matt Wynne 和 Aslak Hellesøy，与 Steve Tooke 合著，*The Cucumber Book: Behaviour-Driven Development for Testers and Developers*，第 2 版，Pragmatic Bookshelf，2017 年。<https://pragprog.com/titles/hwcuc2/the-cucumber-book-second-edition/>
- John Ferguson Smart 和 Jan Molak，*BDD in Action*，第 2 版，Manning，2023 年。<https://www.manning.com/books/bdd-in-action-second-edition>
- Martin Fowler，“GivenWhenThen”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/GivenWhenThen.html>
- Martin Fowler，“SpecificationByExample”，martinfowler.com。<https://martinfowler.com/bliki/SpecificationByExample.html>
- Cucumber，“Behaviour-Driven Development”。<https://cucumber.io/docs/bdd/>
- Cucumber，“Gherkin Reference”。<https://cucumber.io/docs/gherkin/reference/>
- Wikipedia，“Behavior-driven development”。<https://en.wikipedia.org/wiki/Behavior-driven_development>
