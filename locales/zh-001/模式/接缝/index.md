---
title: 接缝
slug: 接缝
category: testing
kind: pattern
summary: 程序中的一个位置，在那里你可以改变一段代码所做的事情而无需编辑那个位置的代码，用于让遗留代码接受测试。
aliases:
  - 测试接缝
  - 遗留接缝
  - Test Seam
  - Legacy Seam
tags:
  - legacy-code
  - testability
  - dependency-breaking
  - unit-testing
related:
  - 测试替身
  - 依赖注入
  - 萌生方法
  - 包装方法
  - 特征测试
  - 抽象分支
  - 谦卑对象
  - 绞杀者无花果应用
---
# 接缝

## 概要

接缝是程序中的一个点，在那里你可以把一种行为换成另一种行为，而无需编辑那个点上的代码。Michael Feathers 在 *Working Effectively with Legacy Code* 中引入了这个思想，把它作为让未经测试的代码进入测试工具的关键：在每一个别扭的依赖（数据库、时钟、支付网关）旁边找到或创建一个接缝，你的测试就可以在那里替换上一些无害的东西。每一个接缝都伴随着一个启用点（enabling point），也就是你决定使用哪一种行为的地方。

## 别名

测试接缝（Test Seam）。Martin Fowler 在把接缝作为一种在现代化改造期间观察和替换旧系统各部分的工具来讨论时，使用的是“遗留接缝”（Legacy Seam）。

## 意图

让一段现有的代码能够被隔离地运行，感知它做了什么，并替换掉那些缓慢的、不确定的或危险的部分，同时尽可能少、尽可能安全地修改生产代码。

## 问题

你接手了一个每月的计费任务。运行它的类有 400 行长，没有任何测试。它的 `run()` 方法用 `new Date()` 读取当前时间，通过一个模块级的单例打开一个数据库连接，用一个来自环境的密钥为支付网关构造一个 HTTP 客户端，并在一笔扣款被拒绝时调用一个导入的 `sendEmail` 函数。财务部门想要一项变更：连续三个月刷卡失败的客户应当被暂停，而不是重试。

你想先写一个测试。你做不到。实例化这个类不会做任何有意思的事情，而调用 `run()` 会在测试碰巧运行的任何一天，使用真实的数据，通过一个真实的网关，对真实的信用卡进行扣款。你可以尝试围绕接口重新组织整个类，但那是对一段没有安全网的代码进行的一次大规模编辑，而这恰恰是你希望测试去消除的风险。

这就是 Feathers 所描述的[遗留代码](https://en.wikipedia.org/wiki/Legacy_code)困境：要安全地修改代码，你需要测试，而要把测试安置到位，你常常不得不修改代码。接缝就是你用尽可能小、尽可能机械的编辑来打破这个循环的方法。

## 背景与制约因素

- **测试需要控制。** 一个有用的测试会固定输入（包括时间和随机性），并观察输出（包括诸如电子邮件和扣款之类的副作用）。
- **遗留代码把它的协作者硬连接在一起。** 对象在方法内部用 `new` 创建，全局变量被直接读取，而模块按照固定的路径导入。
- **没有测试的编辑是有风险的。** 你为了让测试到位而做的每一处修改本身都是不受保护的，所以这些修改必须很小，并且接近于机械性的。
- **生产行为绝不能改变。** 在你添加接缝之后，代码在生产环境中的行为应当完全相同。
- **接缝会损失清晰性。** 每一个新增的参数、重写钩子或模块间接层，都是下一位读者必须理解的东西。
- **有些接缝比另一些更廉价。** 一种语言和工具链提供了不同的干预位置，它们在明确程度和脆弱程度上各不相同。

## 解决方案

寻找一个可以替换行为的位置，以及它的启用点。Feathers 直白地给出了定义：“接缝是你可以在程序中改变行为、而无需在那个位置进行编辑的地方。”他描述了三种接缝，每一种在 TypeScript 中都有一个直接的对应物。

- **对象接缝。** 一次调用通过一个具体类型可以变化的引用进行。启用点就是对象被创建或传入的任何地方。在 TypeScript 中，这意味着构造函数或函数参数（普通的[依赖注入](https://en.wikipedia.org/wiki/Dependency_injection)），或者一个由测试子类重写的受保护方法。对象接缝是最明确的，通常也是最好的选择。
- **链接接缝。** 调用在链接或加载时被解析，所以你改变的是被链接的东西。Feathers 的例子是 C 和 Java 的类路径；TypeScript 中的类似物是模块系统。诸如 Vitest 和 Jest 之类的测试运行器可以在它们的注册表中替换一个模块（`vi.mock`、`jest.mock`），使一个 `import { sendEmail }` 被解析为一个伪造的实现。启用点是测试配置，位于代码之外。
- **预处理接缝。** 一个预处理器或构建步骤在代码运行之前重写它。在 C 中，这是一个宏；在一个 TypeScript 构建中，这是一个打包工具的 `define`，或者一个在构建时被替换的环境标志。这些是最不可见的接缝，最好留给其他两种无法触及的情况。

参与者有：

- **被测代码**：你想演练的遗留方法。
- **依赖**：让代码难以测试的协作者（时钟、数据库、网关、邮件发送器）。
- **接缝**：通过某种可替换的东西触及依赖的调用位置。
- **启用点**：做出行为选择的地方（一个构造函数参数、一个子类、一个模块模拟、一个构建标志）。
- **替代品**：在测试期间顶替的[测试替身](../测试替身/)。

Feathers 目录中的若干依赖破除技术主要就是为了创建对象接缝而存在的：参数化构造函数（Parameterize Constructor）、提取并重写调用（Extract and Override Call）、提取并重写工厂方法（Extract and Override Factory Method）、提取接口（Extract Interface）。每一种都是一个小的、近乎机械的编辑，能让生产行为保持不变。

## 结构

```mermaid
flowchart LR
    Caller["Code under test"] --> Seam{{"Seam: call through a replaceable reference"}}
    Seam -->|"production wiring"| Real["Real dependency (gateway, clock, mailer)"]
    Seam -->|"test wiring"| Double["Test double"]
    Enabling["Enabling point (constructor, subclass, module mock)"] -.decides.-> Seam
```

被测代码在生产运行和测试运行之间从不改变。它总是通过接缝进行调用。不同的是在启用点上做出的决定：生产环境的连接传入真实的协作者，而一个测试传入一个替身。如果你说不出启用点在哪里，你就还没有找到一个接缝，只是找到了一次调用。

## 示例

这是你发现时的计费任务，精简到了重要的部分。

```typescript
// monthly-billing-run.ts (before)
import { sendEmail } from "./mailer.js";
import { PaymentGatewayClient } from "./payment-gateway.js";
import { subscriptions } from "./db.js";

export class MonthlyBillingRun {
  async run(): Promise<number> {
    const today = new Date();
    const gateway = new PaymentGatewayClient(process.env.GATEWAY_KEY ?? "");
    const due = await subscriptions.findDue(today);
    let charged = 0;
    for (const sub of due) {
      const result = await gateway.charge(sub.customerId, sub.priceCents, `${sub.id}:${today.toISOString().slice(0, 7)}`);
      if (result.ok) {
        await subscriptions.markBilled(sub.id, today);
        charged++;
      } else {
        await sendEmail(sub.email, "Payment declined", `We could not charge your card (${result.declineCode}).`);
      }
    }
    return charged;
  }
}
```

三处编辑在不改变行为的情况下创建了对象接缝。参数化构造函数把硬连接的协作者移到构造函数参数中，这些参数的默认值恰好就是原来的值，所以每一个现有的调用者都能继续工作。邮件发送器保持为一个导入；你将改为通过一个链接接缝来触及它。

```typescript
// monthly-billing-run.ts (after)
import { sendEmail } from "./mailer.js";
import { PaymentGatewayClient } from "./payment-gateway.js";
import { subscriptions } from "./db.js";

export interface Subscription { id: string; customerId: string; email: string; priceCents: number }
export interface ChargeResult { ok: boolean; declineCode?: string }
export interface ChargeGateway {
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<ChargeResult>;
}
export interface SubscriptionStore {
  findDue(asOf: Date): Promise<Subscription[]>;
  markBilled(id: string, billedAt: Date): Promise<void>;
}
export interface Clock { now(): Date }

const systemClock: Clock = { now: () => new Date() };

export class MonthlyBillingRun {
  constructor(
    private readonly store: SubscriptionStore = subscriptions,
    private readonly gateway: ChargeGateway = new PaymentGatewayClient(process.env.GATEWAY_KEY ?? ""),
    private readonly clock: Clock = systemClock,
  ) {}

  async run(): Promise<number> {
    const today = this.clock.now();
    const due = await this.store.findDue(today);
    let charged = 0;
    for (const sub of due) {
      const period = today.toISOString().slice(0, 7);
      const result = await this.gateway.charge(sub.customerId, sub.priceCents, `${sub.id}:${period}`);
      if (result.ok) {
        await this.store.markBilled(sub.id, today);
        charged++;
      } else {
        await sendEmail(sub.email, "Payment declined", `We could not charge your card (${result.declineCode}).`);
      }
    }
    return charged;
  }
}
```

现在一个测试可以固定时钟，通过对象接缝伪造存储和网关，并通过链接接缝替换邮件发送器。Vitest 会把 `vi.mock` 提升到导入之上，所以 `monthly-billing-run.ts` 会收到伪造的 `sendEmail`。

```typescript
// monthly-billing-run.test.ts
import { describe, it, expect, vi } from "vitest";
import { sendEmail } from "./mailer.js";
import { MonthlyBillingRun, type ChargeGateway, type Subscription, type SubscriptionStore } from "./monthly-billing-run.js";

vi.mock("./mailer.js", () => ({ sendEmail: vi.fn(async () => undefined) }));
vi.mock("./db.js", () => ({ subscriptions: {} })); // keep the real database out of the test process

const alice: Subscription = { id: "sub_1", customerId: "cus_1", email: "alice@example.com", priceCents: 1_900 };
const bob: Subscription = { id: "sub_2", customerId: "cus_2", email: "bob@example.com", priceCents: 4_900 };

describe("MonthlyBillingRun", () => {
  it("charges due subscriptions and emails customers whose card is declined", async () => {
    const billed: string[] = [];
    const store: SubscriptionStore = {
      findDue: async () => [alice, bob],
      markBilled: async (id) => { billed.push(id); },
    };
    const gateway: ChargeGateway = {
      charge: async (customerId) => (customerId === "cus_1" ? { ok: true } : { ok: false, declineCode: "insufficient_funds" }),
    };
    const clock = { now: () => new Date("2026-03-01T06:00:00Z") };

    const charged = await new MonthlyBillingRun(store, gateway, clock).run();

    expect(charged).toBe(1);
    expect(billed).toEqual(["sub_1"]);
    expect(sendEmail).toHaveBeenCalledWith("bob@example.com", "Payment declined", expect.stringContaining("insufficient_funds"));
  });
});
```

在这个测试通过之后，你就可以添加暂停规则，并为它编写一个自己的测试。注意你所做的权衡：对象接缝现在是这个类的公共形状的一部分，这是一项持久的设计改进，而模块模拟是一个仅供测试使用的技巧，它把测试与一个文件路径耦合在一起。

## 何时使用

- 你需要修改一段没有测试、并且按照现状无法在测试工具中被实例化或运行的代码。
- 一个方法直接触及一个缓慢的、不确定的或危险的依赖：系统时钟、随机数、网络调用、文件系统、一个生产数据库。
- 你想观察一个代码从不返回给它的调用者的副作用（一封发出的电子邮件、一笔进行的扣款）。
- 你正在为一次更大的重组做准备，例如[抽象分支](../抽象分支/)或一个[绞杀者无花果应用](../绞杀者无花果应用/)，并需要一个重定向调用的位置。
- 因为代码有风险并且变更窗口很短，你必须让编辑保持很小。

## 何时不使用

- 在你现在正在设计的新代码中。从一开始就用[依赖注入](../依赖注入/)显式地传递依赖；接缝是一种事后改造。
- 当你所关心的逻辑可以被提取为一个完全没有依赖的纯函数时。直接测试这个函数，跳过替换。
- 当一个模块模拟会是唯一的接缝，而它需要伪造半个程序时。这是测试处在错误层次上的一个信号；考虑一个针对真实但本地的依赖的集成测试。
- 作为预处理接缝或没有人记得的全局模拟的永久归宿。隐藏的启用点让生产行为难以推理。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 用小的、低风险的编辑让不可测试的代码接受测试 | 增加了读者必须理解的参数、重写钩子或间接层 |
| 当默认值与原来的连接相匹配时，生产行为保持不变 | 默认参数可能会隐藏一个类真正使用了哪些协作者 |
| 对象接缝通常会让设计变得比以前更好 | 链接接缝（模块模拟）把测试与文件路径和加载顺序耦合在一起 |
| 让测试能够控制时间、随机性和副作用 | 太多的替身会产生验证模拟对象而不是代码的测试 |
| 给以后的重构一个重定向行为的位置 | 如果被重写的方法被重命名或内联，子类与重写式的接缝就会破裂 |

核心矛盾在于快速让测试到位与保持设计的诚实之间。最快的接缝（一个模块模拟或一个被重写的受保护方法）对生产代码几乎没有任何要求，但它让真实的依赖结构保持隐藏。最干净的接缝（一个由一个小接口定义类型的显式构造函数参数）需要多一点编辑，并让依赖变得可见。优先使用对象接缝，用链接接缝获得一个立足点，并把每一个链接接缝都当作一条备忘：一旦测试能保护你，就回来让依赖变得显式。

## 实现要点

- **让默认值与原来的连接完全相同。** 只有当默认值恰好是代码以前所创建的东西时，参数化构造函数才是安全的。仔细审查这一行：它是这次编辑中风险最大的部分。
- **提取并重写是一个很好的第一步。** 当你无法修改构造函数时（因为是一个框架创建了这个对象），把依赖调用移到一个 `protected` 方法中，并在一个测试子类中重写它。
- **引入小的接口。** 上面的 `ChargeGateway` 只声明了计费任务所需要的那一个方法。一个狭窄的接口让替身写起来轻而易举，并遵循了[接口隔离原则](../接口隔离原则/)。
- **注意导入的副作用。** 导入一个在加载时就打开一个连接的模块，会让一个对象接缝失效；你可能也需要为那个模块准备一个链接接缝，就像示例对 `db.js` 所做的那样。
- **接缝也适用于生产环境。** Fowler 指出，同样的位置可以让你插入用于可观测性的探针，并在遗留系统替换期间重定向程序流程。
- **一旦接缝存在，接下来的步骤就会变得更容易。** [萌生方法](../萌生方法/)和[包装方法](../包装方法/)在旧代码旁边添加新的行为；[特征测试](../特征测试/)通过你所创建的接缝记录旧代码做了什么。

## 已知应用

- Vitest 的 `vi.mock` 和 Jest 的 `jest.mock` 在运行器的注册表中替换模块，这是 JavaScript 和 TypeScript 的一种链接接缝。
- Python 的 `unittest.mock.patch` 在运行时替换属性，这是一种建立在[猴子补丁](https://en.wikipedia.org/wiki/Monkey_patch)之上的接缝。
- C 和 C++ 测试套件通常通过链接测试对象来代替生产库，从而使用链接接缝。
- Fowler 的“Legacy Seam”笔记把接缝描述为遗留系统现代化改造工作中的一种标准技术。

## 相关模式

- [测试替身](../测试替身/)：接缝让你能够插入的替代品。
- [依赖注入](../依赖注入/)：让对象接缝成为默认设计而不是事后改造的设计。
- [萌生方法](../萌生方法/)和[包装方法](../包装方法/)：向遗留代码添加行为的方法，通常是在你打开一个接缝之后立即使用。
- [特征测试](../特征测试/)：一旦接缝让代码能在测试工具中运行，你通常会编写的测试。
- [谦卑对象](../谦卑对象/)：把逻辑从一个难以测试的边界移走，使那里需要的接缝更少。
- [抽象分支](../抽象分支/)：把一个接缝发展成一个完整的抽象，让你能够逐步替换一个实现。
- [绞杀者无花果应用](../绞杀者无花果应用/)：一部分一部分地替换一个系统，常常通过接缝来路由调用。

## 参考文献与延伸阅读

- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。第 4 章“The Seam Model”，以及依赖破除技术目录。<https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Martin Fowler，“Legacy Seam”，martinfowler.com，2024 年。<https://martinfowler.com/bliki/LegacySeam.html>
- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。<http://xunitpatterns.com/>
- Martin Fowler，“Mocks Aren't Stubs”，martinfowler.com，2007 年。<https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。<https://martinfowler.com/books/refactoring.html>
- Vitest 文档，“Mocking”。<https://vitest.dev/guide/mocking>
- Wikipedia，“Legacy code”。<https://en.wikipedia.org/wiki/Legacy_code>
