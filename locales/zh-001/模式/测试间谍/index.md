---
title: 测试间谍
slug: 测试间谍
category: testing
kind: pattern
summary: 代替一个依赖项，记录被测代码对它进行的每一次调用，并让测试在事后检查这些调用。
aliases:
  - Spy
  - 录制替身
  - Recording double
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - behavior-verification
related:
  - 测试替身
  - 模拟对象
  - 测试桩
  - 伪对象
  - 哑对象
  - 准备-执行-断言
  - 自定义断言
  - 观察者模式
---
# 测试间谍

## 概要

测试间谍替换被测代码的一个依赖项，并悄悄地记录它是如何被调用的：哪些方法，带有哪些参数，多少次，以什么顺序。在代码运行之后，测试读取这份记录，并用普通的断言对它进行断言。测试间谍是检查那些在返回值中不留痕迹的副作用的最直接的方式，例如一封被发送的电子邮件、一个被发布的事件或者一个被发出的指标。

## 别名

Spy、录制替身（recording double）。Gerard Meszaros 在 *xUnit Test Patterns* 中把它命名为五种[测试替身](https://en.wikipedia.org/wiki/Test_double)之一。模拟库让词汇变得模糊：Jest 的 `jest.fn()` 和 Vitest 的 `vi.fn()` 创建的是测试间谍，Sinon 明确地称它们为 spy，而 Mockito 的 `verify` 风格是类似测试间谍的，尽管那些对象被称为 mock。

## 意图

捕获被测系统（SUT）的间接输出，即它对其他组件进行的调用，使测试可以在事后、在断言阶段、用它对其他一切所使用的同样的工具来验证它们。

## 问题

一个退款服务在一笔退款被批准时做三件事：它请求支付网关退还款项，它通过电子邮件告知客户，并且它写入一条审计记录。这个方法只返回退款的 ID。

第一个测试检查返回值并且通过了。一个月之后，一次重构把电子邮件调用移到了一个只在部分退款时才运行的分支之内，于是全额退款不再通知客户了。每一个测试仍然是绿色的，因为没有测试能看到电子邮件。需求“通知客户”从来就没有被测试过：Meszaros 把这称为一个未经测试的需求。

你可以对一个真实的电子邮件收件箱进行断言，但那很慢并且很脆弱。你可以使用一个在执行步骤之前就设置了期望的[模拟对象](../模拟对象/)，但那样测试读起来就是倒过来的：断言在前，而当模拟对象失败时，它会在 SUT 深处失败，给出一条关于“意料之外的调用”的消息，而不是一个清晰的差异。而且有些细节是无法事先知道的。电子邮件包含由 SUT 生成的退款 ID，所以一个预先设定的期望无法列出确切的参数。

## 背景与制约因素

- **副作用很重要。** 许多需求关注的是一个单元在别处引起了什么，而不是它返回了什么。
- **测试以准备、执行、断言的方式读起来最好。** 验证属于行动之后，与其他断言放在一起。
- **有些参数是不可预测的。** 生成的 ID、时间戳和计算出的总额，更容易在事后进行检查，方法是提取它们并与 SUT 的其他输出进行比较。
- **过度验证会让测试变得脆弱。** 你断言的每一个被记录的调用都是一个关于实现的声明。断言得太多，重构就会破坏测试。
- **失败应当是可读的。** 一个显示“期望向 `ana@example.com` 发送一封电子邮件，实际为零封”的测试失败，远比一个来自 SUT 内部的堆栈跟踪更有价值。
- **SUT 可能会吞掉异常。** 如果 SUT 捕获了来自它的依赖项的错误，一个在意料之外的调用上抛出异常的模拟对象可能永远不会让失败浮现出来。

## 解决方案

构建一个替身，它实现依赖项的接口，把每一次调用记录到一个测试可以读取的列表中，并返回某个无害的东西（或者，与一个[测试桩](../测试桩/)结合时，返回某个配置好的东西）。把它安装到 SUT 中，运行行动，然后查询记录并对它进行断言。

参与者有：

- **被测系统**：你想要验证其外发调用的代码。
- **被依赖组件（DOC）**：SUT 所调用的接口，例如 `CustomerNotifier`。
- **测试间谍**：DOC 的一个记录调用的实现。Meszaros 把暴露记录的访问器称为一个检索接口。
- **测试方法**：准备测试间谍，演练 SUT，并对被记录的调用进行断言。

与一个模拟对象的区别在于验证在何时、在何处发生。一个模拟对象事先被告知要期望什么，并在运行期间或在最后进行检查，常常是从 SUT 内部抛出异常。一个测试间谍什么也不期望；它是一个被动的观察点，而所有的评判都由测试在事后完成。

## 结构

```mermaid
sequenceDiagram
    participant T as Test
    participant S as RefundService (SUT)
    participant N as NotifierSpy
    T->>N: create spy
    T->>S: construct with spy
    T->>S: approveRefund(request)
    S->>N: refundIssued(email, refundId, amount)
    N-->>N: record call
    S-->>T: refundId
    T->>N: read recorded calls
    T->>T: assert on calls and return value
```

测试拥有测试间谍，并把它交给 SUT。在执行步骤中，SUT 像调用真实的通知器一样调用测试间谍，而测试间谍把每一次调用写入它的日志。在断言步骤中，测试读取日志，并把它与期望的内容进行比较，常常还会交叉核对 SUT 返回的值（这里是退款 ID）。

## 示例

SUT 及其依赖项：

```typescript
export interface PaymentGateway {
  refund(paymentId: string, amountCents: number): Promise<{ refundId: string }>;
}

export interface CustomerNotifier {
  refundIssued(email: string, details: { refundId: string; amountCents: number; currency: string }): Promise<void>;
}

export interface AuditLog {
  record(event: { type: string; actor: string; subjectId: string; at: Date }): void;
}

export interface RefundRequest {
  paymentId: string;
  customerEmail: string;
  amountCents: number;
  currency: string;
  approvedBy: string;
}

export class RefundService {
  constructor(
    private readonly gateway: PaymentGateway,
    private readonly notifier: CustomerNotifier,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async approveRefund(request: RefundRequest): Promise<string> {
    const { refundId } = await this.gateway.refund(request.paymentId, request.amountCents);
    await this.notifier.refundIssued(request.customerEmail, {
      refundId,
      amountCents: request.amountCents,
      currency: request.currency,
    });
    this.audit.record({ type: "refund.approved", actor: request.approvedBy, subjectId: refundId, at: this.now() });
    return refundId;
  }
}
```

一个手写的测试间谍是一个小类。它常常是最清晰的选择，因为它的检索接口可以说领域的语言。

```typescript
export class NotifierSpy implements CustomerNotifier {
  readonly refundNotices: Array<{ email: string; refundId: string; amountCents: number; currency: string }> = [];

  async refundIssued(email: string, details: { refundId: string; amountCents: number; currency: string }): Promise<void> {
    this.refundNotices.push({ email, ...details });
  }
}
```

对于一次性的函数，一个通用的、有类型的测试间谍函数可以避免样板代码。这大致就是 `jest.fn()` 和 `vi.fn()` 所做的事情，只是少了它们的许多附加功能。

```typescript
export interface SpyFn<A extends unknown[], R> {
  (...args: A): R;
  readonly calls: ReadonlyArray<A>;
}

export function createSpy<A extends unknown[], R>(impl: (...args: A) => R): SpyFn<A, R> {
  const calls: A[] = [];
  const spy = (...args: A): R => {
    calls.push(args);
    return impl(...args);
  };
  return Object.assign(spy, { calls });
}
```

测试。网关是一个测试桩（它提供一个间接输入，即退款 ID）；通知器和审计日志是测试间谍（它们捕获间接输出）。

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const request: RefundRequest = {
  paymentId: "pay_9001",
  customerEmail: "ana@example.com",
  amountCents: 4_500,
  currency: "EUR",
  approvedBy: "agent_17",
};

function setUp() {
  const gateway: PaymentGateway = { refund: async () => ({ refundId: `re_${Math.random().toString(36).slice(2)}` }) };
  const notifier = new NotifierSpy();
  const record = createSpy((_event: Parameters<AuditLog["record"]>[0]) => {});
  const service = new RefundService(gateway, notifier, { record }, () => new Date("2026-05-01T09:30:00Z"));
  return { service, notifier, record };
}

test("approving a refund tells the customer exactly once, with the refund ID", async () => {
  const { service, notifier } = setUp();

  const refundId = await service.approveRefund(request);

  assert.deepEqual(notifier.refundNotices, [
    { email: "ana@example.com", refundId, amountCents: 4_500, currency: "EUR" },
  ]);
});

test("approving a refund writes an audit record naming the approver", async () => {
  const { service, record } = setUp();

  const refundId = await service.approveRefund(request);

  assert.equal(record.calls.length, 1);
  const [event] = record.calls[0];
  assert.equal(event.type, "refund.approved");
  assert.equal(event.actor, "agent_17");
  assert.equal(event.subjectId, refundId);
});
```

注意第一个测试如何处理不可预测的退款 ID：它拿到 SUT 返回的值，并在期望的通知中使用它。一个在执行步骤之前配置的模拟对象，如果没有参数匹配器，是无法做到这一点的。

## 何时使用

- 一项需求关注的是一个副作用：一条被发送的消息、一个被发布的事件、一条被写入的日志或指标、一个被失效的缓存。
- 你希望断言出现在执行步骤之后，按照读者所期望的顺序。
- 参数包含只有在 SUT 运行之后你才知道的值，例如生成的 ID 或时间戳。
- SUT 捕获了来自它的依赖项的异常，所以一个在意料之外的调用上抛出异常的模拟对象会被压制。
- 调用发生在另一个线程上、一个回调中或者一个框架之内，在那里从替身内部快速失败无法到达测试运行器。
- 你需要像检查“被调用了”一样清晰地检查“没有被调用”：一份空的记录很容易进行断言。

## 何时不使用

- 结果在 SUT 的返回值或状态中是可见的。改为对那个进行断言；它把测试与实现耦合得少得多。
- 依赖项是一个把数据送入 SUT 的查询。使用一个[测试桩](../测试桩/)；断言一次读取发生了，几乎总是过度规定。
- SUT 与依赖项进行着一场有状态的对话。一个[伪对象](../伪对象/)让你可以对最终的状态而不是对调用进行断言。
- 协议本身就是需求，并且许多调用的顺序严格重要。一个带有有序期望的[模拟对象](../模拟对象/)，或者一个专门的协议测试，可能会表达得更直接。
- 被测试的路径上没有使用这个依赖项。传入一个[哑对象](../哑对象/)。
- 你想去监视 SUT 本身的私有方法。那测试的是实现，而不是行为；改为重新组织结构。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让不可见的副作用变得可以测试 | 每一个被断言的调用都把测试与 SUT 的构建方式耦合在一起 |
| 让验证保持在断言阶段，所以测试可以从上到下阅读 | 很容易过度验证：对每一个调用进行断言会让测试变得脆弱 |
| 通过事后检查来处理不可预测的参数 | 失败浮现得较晚，在 SUT 运行之后，而不是在出错的调用处 |
| 在 SUT 吞掉异常或异步运行代码时也能工作 | 除非你在类型上投入，否则通用的测试间谍记录的是类型松散的调用 |
| 手写的测试间谍提供了一个可读的、特定于领域的检索接口 | 对部分真实的对象进行监视，会令人困惑地混合真实的行为和被记录的行为 |

核心矛盾在于可见性与耦合之间。一个测试间谍让你看到 SUT 对它的邻居所说的一切，而诱惑在于检查所有这一切。只检查那些属于单元与外部世界之间契约的外发调用，即一位产品负责人会认作需求的那些（“客户得到了通知”），而不对附带的调用进行断言。Freeman 和 Pryce 在 *Growing Object-Oriented Software, Guided by Tests* 中的准则“允许查询；期望命令”同样适用于测试间谍：让读取自由地发生，只验证那些改变世界的调用。

## 实现要点

- **优先使用领域形状的检索。** `notifier.refundNotices` 比 `notifier.calls[0][1].details` 读起来更好。当同样的检查反复出现时，把通用的测试间谍包裹在一个[自定义断言](../自定义断言/)中。
- **当调用列表很小时，对整个列表进行断言。** 针对一个只有一个元素的数组使用 `deepEqual`，可以同时捕获“被调用了两次”和“参数错误”。
- **有意识地与提供桩相结合。** 一个测试间谍也可以返回配置好的值，这让它成为一个录制测试桩。这没有问题，但要在测试的措辞中让两种角色保持清晰。
- **自分流（Self Shunt）。** Meszaros 和其他人描述了一种变体，其中测试类本身实现依赖项接口，并把 `this` 传给 SUT。在 TypeScript 中，测试之内的一个对象字面量通常能更干净地达到同样的目的。
- **监视真实的对象。** `jest.spyOn` 和 `vi.spyOn` 包裹一个真实的方法，并在仍然调用原方法的同时记录调用。谨慎地使用它；之后要恢复原来的方法（`mockRestore`），否则测试间谍会泄漏到后面的测试中。
- **在测试之间进行重置。** 一个在模块级别创建的测试间谍会在测试之间累积调用。在每一个测试之内创建测试间谍，或者在一个 `beforeEach` 钩子中重置它们，这与[新鲜夹具](../新鲜夹具/)一致。

## 已知应用

- Jest 的 `jest.fn()` 和 `jest.spyOn()` 把调用记录在 `mock.calls` 和 `mock.results` 中，以供之后断言。
- Vitest 的 `vi.fn()` 和 `vi.spyOn()` 提供了同样的模型。
- Sinon.JS 为 JavaScript 提供了独立的测试间谍，以及诸如 `calledWith` 之类的调用检查方法。
- Java 的 Mockito 支持在执行步骤之后用 `verify` 进行测试间谍风格的验证，并用 `ArgumentCaptor` 提取参数。
- Python 的 `unittest.mock.Mock` 记录 `call_args_list`，以供事后断言。

## 相关模式

- [测试替身](../测试替身/)：总称；测试间谍是记录外发调用的那种替身。
- [模拟对象](../模拟对象/)：也验证外发调用，但依据的是在执行步骤之前设置的期望。
- [测试桩](../测试桩/)：控制间接输入；测试间谍观察间接输出，而一个替身常常两者都做。
- [伪对象](../伪对象/)：一个可以工作的实现；测试对它的状态而不是对被记录的调用进行断言。
- [哑对象](../哑对象/)：从不被调用；如果一个哑对象开始接收调用，你可能需要的是一个测试间谍或测试桩。
- [准备-执行-断言](../准备-执行-断言/)：测试间谍自然支持的测试形状。
- [自定义断言](../自定义断言/)：把对一个测试间谍的记录进行的重复检查打包起来。
- [观察者模式](../观察者模式/)：一个测试间谍常常只是一个订阅了 SUT 事件的测试观察者。

## 参考文献与延伸阅读

- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。<https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros，“Test Spy”，xunitpatterns.com。<http://xunitpatterns.com/Test%20Spy.html>
- Martin Fowler，“Mocks Aren't Stubs”，martinfowler.com，2007 年。<https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler，“TestDouble”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/TestDouble.html>
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。<http://www.growing-object-oriented-software.com/>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google*，O'Reilly，2020 年，第 13 章，“Test Doubles”。<https://abseil.io/resources/swe-book/html/ch13.html>
- Jest 文档，“Mock Functions”。<https://jestjs.io/docs/mock-function-api>
- Vitest 文档，“Vi”。<https://vitest.dev/api/vi.html>
- Wikipedia，“Test double”。<https://en.wikipedia.org/wiki/Test_double>
