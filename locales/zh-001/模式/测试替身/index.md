---
title: 测试替身
slug: 测试替身
category: testing
kind: pattern
summary: 用一个为测试而构建的替身对象替换被测代码的一个真实协作者，使你可以控制它的输入、观察它的输出，并让测试保持快速和确定。
aliases:
  - 测试替代品
  - 冒名者
  - Test stand-in
  - Imposter
tags:
  - unit-testing
  - isolation
  - xunit
  - dependency-injection
related:
  - 哑对象
  - 测试桩
  - 测试间谍
  - 模拟对象
  - 伪对象
  - 依赖注入
  - 接缝
  - 服务虚拟化
---
# 测试替身

## 概要

测试替身是在一个测试期间代替一个真实依赖项的任何对象，就像一位特技替身代替一位演员一样。Gerard Meszaros 创造了这个术语，把它作为五种更具体类型的总称：[哑对象](../哑对象/)、[测试桩](../测试桩/)、[测试间谍](../测试间谍/)、[模拟对象](../模拟对象/)和[伪对象](../伪对象/)。知道你需要的是哪一种并说出来，会让测试更清晰，并制止把一切都称为“mock”的常见习惯。

## 别名

测试替代品（test stand-in）、冒名者（imposter）。在随意的言谈中，许多开发者把每一种替身都称为“mock”，而许多库不管替身做什么，都把它们创建替身的函数命名为 `mock`。这种宽松的用法正是这个模式的词汇被创造出来所要纠正的混乱。

## 意图

在一个测试期间，用你完全控制的对象替代那些缓慢的、不确定的、不可用的、难以进入某个给定状态的，或者具有你无法检查的副作用的协作者，从而把被测系统（SUT）与它们隔离开来。

## 问题

一个商店的密码重置服务通过电子邮件查找一个用户，创建一个一次性令牌，保存它，通过电子邮件发送一个重置链接，并写入一条审计条目。在生产环境中，用户查找会访问一个数据库，电子邮件通过一个第三方提供商发送，审计日志流向一个安全系统，而令牌的过期时间取决于当前时间。

试着用真实的协作者对它进行单元测试。每一个测试都需要一个填充了数据的数据库。每一次运行都会发送真实的电子邮件，这要花钱，还会惹恼测试收件箱的负责人。过期时间的断言是不稳定的，因为时钟在调用和检查之间会走动。你无法在不让提供商宕机的情况下测试“电子邮件提供商宕机了”。而当你想知道一封电子邮件是否被发送了时，没有任何东西可以询问：真实的邮件发送器返回 `void`，而消息已经发走了。

你需要的是一种在那些协作者所在的位置放置替身的方法：它们回答你所选择的问题，记住它们被问了什么，并在几微秒之内运行完毕。

## 背景与制约因素

- **真实的依赖项缓慢或不可用。** 数据库、网络和第三方 API 让测试变得缓慢、不稳定并依赖于环境。
- **有些结果是不可见的。** 一个发送电子邮件或发布一个事件的方法不会在 SUT 中留下任何可以断言的东西；效果发生在一个协作者之中。
- **有些输入难以产生。** 错误响应、超时和边界情况的数据很难按需从一个真实系统中诱导出来。
- **替身可能会撒谎。** 一个行为与真实事物不同的替身会产生在生产环境失败时仍然通过的测试。
- **与实现耦合是有害的。** 检查每一个内部调用的替身会让测试在无害的重构中失败；参见[脆弱测试](../脆弱测试/)。
- **SUT 必须接受一个替代品。** 只有当代码给了你一个替换协作者的地方时，你才能替换它。

## 解决方案

从外部给 SUT 它的协作者，通过一个构造函数参数、一个函数参数或者另一个[接缝](../接缝/)，并在测试中传入实现了同一个接口、但为测试而构建的对象。[依赖注入](../依赖注入/)是创建那个接缝的常用方式。

然后根据测试需要从协作者那里得到什么来选择替身的类型：

- **哑对象**：只是为了满足一个参数列表而被传入；从未被实际使用。如果它被使用了，测试就应当失败。
- **测试桩**：为 SUT 的调用提供预设的答案，以控制它的*间接输入*（它从协作者那里接收到的值）。
- **测试间谍**：记录它接收到的调用，使测试可以在事后检查 SUT 的*间接输出*（它对协作者进行的调用）。
- **模拟对象**：预先配置了它应当接收的调用，并自行验证它们，在出现一个意料之外的或缺失的调用时让测试失败。
- **伪对象**：一个可以工作的、简化的实现，例如一个内存仓储，它的行为与真实事物一样，却没有真实事物的代价。

一个粗略的指南：测试桩和伪对象为 SUT 提供输入；测试间谍和模拟对象监视它。一个手写的替身可以扮演好几种角色，而许多库所说的“mock”实际上是也能提供桩的测试间谍。重要的是测试的意图是清晰的。

## 结构

```mermaid
classDiagram
    class PasswordResetService {
        +requestReset(email) Promise~void~
    }
    class Mailer {
        <<interface>>
        +send(message) Promise~void~
    }
    class SmtpMailer {
        +send(message) Promise~void~
    }
    class SpyMailer {
        +sent: EmailMessage[]
        +send(message) Promise~void~
    }
    PasswordResetService --> Mailer : depends on
    Mailer <|.. SmtpMailer : production
    Mailer <|.. SpyMailer : test double
```

SUT 依赖于一个接口，而不是依赖于一个具体的协作者。生产环境的装配传入真实的实现；测试则传入一个替身。因为替身满足同一个类型，SUT 无法分辨出区别，而这正是关键所在。图中显示了一个依赖项；在实践中，SUT 的每一个依赖项都会得到测试所需要的那一种替身。

## 示例

密码重置服务依赖于五个协作者，它们都通过构造函数传入：

```typescript
// password-reset.ts
export interface User { id: string; email: string }
export interface ResetToken { value: string; userId: string; expiresAt: Date }
export interface EmailMessage { to: string; subject: string; body: string }

export interface UserDirectory { findByEmail(email: string): Promise<User | undefined> }
export interface TokenStore {
  save(token: ResetToken): Promise<void>;
  find(value: string): Promise<ResetToken | undefined>;
}
export interface Mailer { send(message: EmailMessage): Promise<void> }
export interface AuditLog { record(event: string, details: Record<string, string>): void }
export interface Clock { now(): Date }

export class PasswordResetService {
  constructor(
    private readonly users: UserDirectory,
    private readonly tokens: TokenStore,
    private readonly mailer: Mailer,
    private readonly audit: AuditLog,
    private readonly clock: Clock,
    private readonly newTokenValue: () => string = () => crypto.randomUUID(),
  ) {}

  async requestReset(email: string): Promise<void> {
    const user = await this.users.findByEmail(email.trim().toLowerCase());
    if (!user) return; // never reveal whether an account exists

    const token: ResetToken = {
      value: this.newTokenValue(),
      userId: user.id,
      expiresAt: new Date(this.clock.now().getTime() + 30 * 60_000),
    };
    await this.tokens.save(token);
    await this.mailer.send({
      to: user.email,
      subject: "Reset your password",
      body: `Use this link within 30 minutes: https://shop.example.com/reset?token=${token.value}`,
    });
    this.audit.record("password-reset-requested", { userId: user.id });
  }
}
```

下面是每一种替身各一个，用手工编写，使它们之间的区别清晰可见：

```typescript
// doubles.ts
import assert from "node:assert/strict";
import type { AuditLog, Clock, EmailMessage, Mailer, ResetToken, TokenStore, User, UserDirectory } from "./password-reset.js";

// Dummy: fails loudly if the SUT touches it at all.
export function dummy<T extends object>(name: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
      throw new Error(`Dummy ${name} was used (accessed "${String(property)}")`);
    },
  });
}

// Stubs: canned answers that control the SUT's indirect inputs.
export const stubDirectory = (...users: User[]): UserDirectory => ({
  findByEmail: async (email) => users.find((u) => u.email === email),
});
export const fixedClock = (iso: string): Clock => ({ now: () => new Date(iso) });

// Spy: records what the SUT sent, for assertions afterward.
export class SpyMailer implements Mailer {
  readonly sent: EmailMessage[] = [];
  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
  }
}

// Mock: knows what it expects and verifies itself.
type AuditCall = { event: string; details: Record<string, string> };

export class MockAuditLog implements AuditLog {
  private readonly expected: AuditCall[] = [];
  private readonly actual: AuditCall[] = [];
  expect(event: string, details: Record<string, string>): this {
    this.expected.push({ event, details });
    return this;
  }
  record(event: string, details: Record<string, string>): void {
    this.actual.push({ event, details });
  }
  verify(): void {
    assert.deepEqual(this.actual, this.expected, "audit log calls did not match expectations");
  }
}

// Fake: a real, working implementation that is simply in memory.
export class InMemoryTokenStore implements TokenStore {
  private readonly tokens = new Map<string, ResetToken>();
  async save(token: ResetToken): Promise<void> {
    this.tokens.set(token.value, token);
  }
  async find(value: string): Promise<ResetToken | undefined> {
    return this.tokens.get(value);
  }
}
```

以及使用它们的测试。每一个测试都通过类型指明每一个替身所扮演的角色：

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { PasswordResetService, type User } from "./password-reset.js";
import { dummy, fixedClock, InMemoryTokenStore, MockAuditLog, SpyMailer, stubDirectory } from "./doubles.js";

const alice: User = { id: "usr_1", email: "alice@example.com" };

test("a reset request stores a token that expires in 30 minutes", async () => {
  const tokens = new InMemoryTokenStore();
  const service = new PasswordResetService(
    stubDirectory(alice), tokens, new SpyMailer(), { record: () => {} },
    fixedClock("2026-05-04T12:00:00Z"), () => "tok_abc",
  );

  await service.requestReset("Alice@Example.com ");

  const stored = await tokens.find("tok_abc");
  assert.equal(stored?.userId, "usr_1");
  assert.deepEqual(stored?.expiresAt, new Date("2026-05-04T12:30:00Z"));
});

test("a reset request emails the link to the user", async () => {
  const mailer = new SpyMailer();
  const service = new PasswordResetService(
    stubDirectory(alice), new InMemoryTokenStore(), mailer, { record: () => {} },
    fixedClock("2026-05-04T12:00:00Z"), () => "tok_abc",
  );

  await service.requestReset("alice@example.com");

  assert.equal(mailer.sent.length, 1);
  assert.equal(mailer.sent[0]?.to, "alice@example.com");
  assert.match(mailer.sent[0]?.body ?? "", /token=tok_abc/);
});

test("a reset request is audited", async () => {
  const audit = new MockAuditLog().expect("password-reset-requested", { userId: "usr_1" });
  const service = new PasswordResetService(
    stubDirectory(alice), new InMemoryTokenStore(), new SpyMailer(), audit, fixedClock("2026-05-04T12:00:00Z"),
  );

  await service.requestReset("alice@example.com");

  audit.verify();
});

test("an unknown email does nothing at all", async () => {
  const service = new PasswordResetService(
    stubDirectory(), dummy<TokenStore>("tokens"), dummy<Mailer>("mailer"),
    dummy<AuditLog>("audit"), dummy<Clock>("clock"),
  );

  await service.requestReset("mallory@example.com");
});
```

最后一个测试没有断言，也不需要断言：如果发生了目录查找之外的任何事情，哑对象就会抛出异常，所以“什么也不做”是通过构造来检查的。前两个测试中内联的 `{ record: () => {} }` 审计日志是最简单的测试桩，一个空操作；那些测试并不关心审计。

## 何时使用

- 真实的协作者缓慢、不确定（时钟、随机数、网络）或代价高昂（付费 API、电子邮件、短信）。
- 你需要真实的协作者很少产生的输入：错误、超时、空结果、不寻常的数据。
- 被测试的行为是与一个协作者的一次交互，例如发送一条消息，而没有其他方法可以观察到它。
- 真实的协作者还不存在，或者属于另一个团队，而你想要针对它的接口进行开发。
- 你想要在几毫秒之内、在任何环境中运行的单元测试，作为一个[测试金字塔](../测试金字塔/)的基础。

## 何时不使用

- 真实的协作者是一个快速的、确定的值对象或纯函数。使用它；一个替身只会增加代码，并且只能更不忠实。
- 你测试的是集成本身，例如 SQL 查询或 HTTP 序列化。替身无法在它们所替换的代码中找到缺陷；使用真实的基础设施、一个容器或[服务虚拟化](../服务虚拟化/)。
- 在细粒度的层面上为你并不拥有的类型（一个数据库驱动程序、一个云 SDK）制作替身。把它们包裹在你自己的接口中并为那个接口制作替身，或者在边界处使用一个伪对象。
- 当一个测试中几乎每一个协作者都是一个替身，并且测试对内部调用进行断言时。这时测试检查的是实现的形状，并且会在每一次重构时破裂；参见[脆弱测试](../脆弱测试/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 快速的、确定的、独立于环境的测试 | 替身可能会偏离真实的行为，于是测试通过而生产环境失败 |
| 对间接输入的精确控制，包括失败 | 需要编写和维护的额外代码（或库配置） |
| 间接输出变得可以观察 | 以交互为主的替身把测试与实现细节耦合在一起 |
| 开发可以在依赖项存在之前进行 | 过度使用会隐藏只有真实的协作者才能揭示的集成缺陷 |
| 推动设计走向明确的依赖和狭窄的接口 | 充满替身的测试可能难以阅读 |

核心矛盾在于隔离与保真之间。你替换得越多，测试就越快、越聚焦，而它告诉你的关于系统真实运行情况的信息就越少。把替身用于真正别扭的东西（时间、随机性、网络、副作用），对其他一切都优先使用真实对象，并用一组较小的集成测试或契约测试来支撑替身，这些测试检查真实的协作者的行为是否如替身所假定的那样。

## 实现要点

- **按角色命名替身。** `stubDirectory`、`SpyMailer` 和 `InMemoryTokenStore` 告诉读者每一个替身是做什么用的。一个名为 `mockMailer`、实际上却是一个测试间谍的变量会产生误导。
- **在可以的时候优先使用状态而不是交互。** 一个你可以查询的伪令牌存储，通常是比一个期望 `save` 以确切的参数被调用的模拟对象更好的测试。把模拟对象留给那些没有状态可以检查的输出。
- **为查询提供桩，验证命令。** 遵循[命令查询分离](../命令查询分离/)，为返回数据的方法提供桩，并且不对它们被调用的次数进行断言；对引起副作用的方法进行监视或模拟。
- **只为你拥有的类型制作替身。** 这是 Freeman 和 Pryce 在 *Growing Object-Oriented Software, Guided by Tests* 中的建议：在第三方 API 前面放置你自己的适配器接口，并为那个接口制作替身。
- **让替身保持诚实。** 针对伪对象和真实实现运行同一套契约测试套件，或者对远程服务使用[消费者驱动契约](../消费者驱动契约/)。
- **手写的或由库生成的。** 手写的替身是明确的并经过类型检查；当替身数量众多时，库（Jest 和 Vitest 的 `fn`、Sinon、Mockito、Moq、NSubstitute）能节省打字。两者都可以；词汇是一样的。
- **注入时间和随机性。** 时钟和 ID 生成器参数，就像示例中那样，几乎不需要任何代价就能消除最常见的不稳定根源。

## 已知应用

- Gerard Meszaros 在 *xUnit Test Patterns*（2007 年）中引入了这个术语和五类划分；Martin Fowler 的 bliki 条目“TestDouble”让它流行起来。
- Jest 和 Vitest 为测试间谍和测试桩提供了 `fn` 和 `spyOn`，并提供了用于替换整个模块的模块模拟。
- Sinon.JS 把它的构造命名为 `spy`、`stub`、`mock` 和 `fake`，紧密地遵循了这套词汇。
- Mockito（Java）、Moq 和 NSubstitute（.NET）以及 `unittest.mock`（Python）是被广泛使用的替身生成库。
- 许多框架都附带了内存中的伪对象，例如测试工具中的内存数据库提供者和伪造的文件系统。

## 相关模式

- [哑对象](../哑对象/)：一个填充参数、却从未被使用的替身。
- [测试桩](../测试桩/)：一个向 SUT 提供预设的间接输入的替身。
- [测试间谍](../测试间谍/)：一个记录间接输出以供之后断言的替身。
- [模拟对象](../模拟对象/)：一个预先加载了期望、并验证它自己的调用的替身。
- [伪对象](../伪对象/)：一个拥有可以工作的、轻量级实现的替身。
- [依赖注入](../依赖注入/)：让一个测试把一个替身传入 SUT 的常用方式。
- [接缝](../接缝/)：一个可以在不编辑那里的代码的情况下改变行为的地方，替身就插入在那里。
- [服务虚拟化](../服务虚拟化/)：网络层面的替身，代替整个远程服务。

## 参考文献与延伸阅读

- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。参见“Test Double”。<http://xunitpatterns.com/Test%20Double.html>
- Martin Fowler，“TestDouble”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler，“Mocks Aren't Stubs”，martinfowler.com。<https://martinfowler.com/articles/mocksArentStubs.html>
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。<http://www.growing-object-oriented-software.com/>
- Vladimir Khorikov，*Unit Testing Principles, Practices, and Patterns*，Manning，2020 年。<https://www.manning.com/books/unit-testing>
- Michael Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。
- Jest 文档，“Mock Functions”。<https://jestjs.io/docs/mock-functions>
- Wikipedia，“Test double”。<https://en.wikipedia.org/wiki/Test_double>
