---
title: 测试消息
slug: 测试消息
category: enterprise-integration
kind: pattern
summary: 把带有特殊标记、预期结果已知的消息注入一个实时的消息流中，然后把结果分离出来并进行检查，以证明一个组件仍然在正确地处理消息。
aliases:
  - 探测消息
  - 心跳消息
  - Probe Message
  - Heartbeat Message
tags:
  - messaging
  - system-management
  - monitoring
  - testing
related:
  - 合成监控
  - 健康端点监控
  - 冒烟测试
  - 基于内容的路由器
  - 控制总线
  - 通道清除器
  - 消息过滤器
  - 返回地址
---
# 测试消息

## 概要

测试消息是你有意发送到一个正在运行的集成之中的消息，它的输入是你选择的，而它的答案你已经知道。它像任何其他消息一样经过组件，带有标记以便与真实流量区分开来，并被从输出流中取出，与预期的结果进行比较。如果答案是错误的或者从未到达，你就知道组件已经坏了，即使它看起来仍然活着。

## 别名

探测消息（Probe Message）。有些团队称之为心跳消息（Heartbeat Message），尽管一个真正的心跳只能证明存活，而一条测试消息会检查结果。

## 意图

通过用已知的输入调用组件真实的处理路径并验证输出，在生产环境中持续地检测那些正在运行却产生错误结果的组件。

## 问题

考虑一家在线零售商，它的订单流程中包含一个税费计算组件。订单到达 `orders.priced`，税费组件消费它们，调用一个外部的税率提供商，加上税费行，然后发布到 `orders.taxed`。监控显示进程在运行，CPU 正常，队列深度接近于零，而健康端点返回 `200 OK`。

然后财务部门注意到，在过去的九个小时里，每一个发往科罗拉多州的订单的税费都是零。提供商为一个州修改了它的响应格式，而组件悄无声息地把这个未知的字段当作“免税”处理。没有异常，没有崩溃，没有积压。每一个运维信号都说系统是健康的。

存活检查无法捕获这种故障。一个进程可以是活着的、已连接的、正在排空它的队列的，同时又是错误的。你可以在组件内部加上断言，但你无法预先知道错误是什么样子的，而组件也可能没有评判它自己输出所需的信息。你需要的是一个外部的观察者，它向组件提出一个答案已知的问题，并检查回复。

## 背景与制约因素

- **健康不只是存活。** “进程在运行吗？”和“它计算出正确的结果了吗？”是不同的问题，而那些要紧的故障常常对它们给出不同的答案。
- **必须调用真实的路径。** 在一个预发布环境中测试组件的一个副本，并不能证明带着它真实的配置和真实的依赖的生产实例是正确的。
- **测试流量绝不能泄漏。** 一个到达了仓库、开票系统或客户电子邮件服务的测试订单会造成真正的损害。
- **标记需要配合。** 用一个消息头把测试消息与真实消息区分开来很容易，而如果你必须把标记编码在业务字段中，就很困难了。
- **预期结果必须是稳定的。** 如果正确的答案每周都在变化（税率、价格、汇率），验证者就需要知道这一点，否则它会发出误报。
- **频率是要花钱的。** 更多的测试消息可以更快地检测到问题，但会增加负载，可能还有第三方服务的费用，以及业务报告中的噪声。

## 解决方案

Hohpe 和 Woolf 描述了四个相互协作的部分：

- **测试数据生成器。** 创建测试输入。它们可以是固定的、从一个文件中读取的或者生成的，只要每一个输入的预期结果都是已知的。
- **测试消息注入器。** 把测试消息插入到通往组件的常规流中，并给它们打上标签，理想情况下是用一个诸如 `x-test-message: true` 之类的消息头，使它们在之后可以被识别出来。如果你无法增加消息头，你可以使用一个保留的业务值（一个特殊的客户 ID），但这会让一个业务字段承担额外的含义，应当是最后的手段。
- **测试消息分离器。** 把测试结果从组件的输出流中取出来，通常是用一个[基于内容的路由器](../基于内容的路由器/)，并把它们发送到一个测试输出通道，使它们永远不会到达真正的消费者。如果组件支持一个[返回地址](../返回地址/)，注入器就可以直接指定测试输出通道，而跳过分离器。
- **测试数据验证器。** 把每一个结果与预期的结果进行比较，标记出不匹配和缺失的回复，并通过[控制总线](../控制总线/)或者你的告警系统进行报告。

被测试的组件并不知道它正在被测试，而这正是要点：测试证明的是生产环境的行为，而不是一种测试模式。

这不同于[合成监控](../合成监控/)，后者从系统外部模拟一个用户，通常是通过公共的 HTTP 端点，来检查一个用户旅程是否端到端地正常工作。一条测试消息从集成内部针对一个消息组件，检查的是一项具体的计算。它也不同于[健康端点监控](../健康端点监控/)，在那里由一个组件报告它自己的情况；还不同于一个[冒烟测试](../冒烟测试/)，后者在一次部署之后运行一次，而不是持续运行。

## 结构

```mermaid
flowchart LR
    Gen[Test data generator] --> Inj[Test message injector]
    App[Order pricing] --> Inj
    Inj --> In[(orders.priced)]
    In --> Tax[Tax component]
    Tax --> Out[(orders.taxed raw)]
    Out --> Sep{Test message separator}
    Sep -->|real| Down[Fulfillment]
    Sep -->|test| TOut[(tests.tax.results)]
    TOut --> Ver[Test data verifier]
    Gen -. expected results .-> Ver
    Ver --> Alert[Alerts via control bus]
```

真实的订单和测试订单共享同一个输入通道和同一个组件。分离器按照测试标签拆分输出。验证器接收测试结果以及来自生成器的预期结果，并对不匹配或者从未回来的测试消息发出告警。

## 示例

税费组件保持不变。生成器、注入器、分离器和验证器是由运维团队拥有的应用程序一侧的代码。

```typescript
export interface OrderMessage {
  messageId: string;
  headers: Record<string, string>;
  body: {
    orderId: string;
    shipToState: string;
    lines: { sku: string; amountCents: number }[];
    taxCents?: number;
  };
}

export interface Broker {
  send(channel: string, message: OrderMessage): Promise<void>;
  subscribe(channel: string, handler: (message: OrderMessage) => Promise<void>): void;
}

export const TEST_HEADER = "x-test-message";

interface TestCase {
  name: string;
  shipToState: string;
  lines: { sku: string; amountCents: number }[];
  expectedTaxCents: number;
}

// Kept in version control and reviewed when tax rates change.
const TAX_TEST_CASES: TestCase[] = [
  { name: "colorado-basic", shipToState: "CO", lines: [{ sku: "TEST-BOOK", amountCents: 10_000 }], expectedTaxCents: 290 },
  { name: "oregon-no-sales-tax", shipToState: "OR", lines: [{ sku: "TEST-BOOK", amountCents: 10_000 }], expectedTaxCents: 0 },
  { name: "texas-two-lines", shipToState: "TX", lines: [
    { sku: "TEST-LAMP", amountCents: 4_000 },
    { sku: "TEST-BULB", amountCents: 1_000 },
  ], expectedTaxCents: 313 },
];
```

注入器和验证器共享一张未完成测试的表，使验证器可以同时报告错误的答案和缺失的答案。

```typescript
export interface TestReporter {
  passed(testName: string, latencyMs: number): void;
  failed(testName: string, reason: string): void;
}

export class TaxTestMessageMonitor {
  private readonly outstanding = new Map<string, { testCase: TestCase; sentAt: number }>();

  constructor(
    private readonly broker: Broker,
    private readonly reporter: TestReporter,
    private readonly timeoutMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  // Injector: tag the message and remember what we expect.
  async injectAll(): Promise<void> {
    for (const testCase of TAX_TEST_CASES) {
      const orderId = `test-${testCase.name}-${crypto.randomUUID()}`;
      this.outstanding.set(orderId, { testCase, sentAt: this.now() });
      await this.broker.send("orders.priced", {
        messageId: crypto.randomUUID(),
        headers: { [TEST_HEADER]: "true", "x-test-case": testCase.name },
        body: { orderId, shipToState: testCase.shipToState, lines: testCase.lines },
      });
    }
  }

  // Verifier: called for each message on the test output channel.
  async verify(result: OrderMessage): Promise<void> {
    const entry = this.outstanding.get(result.body.orderId);
    if (!entry) return; // a result from an earlier run that already timed out
    this.outstanding.delete(result.body.orderId);

    const { testCase, sentAt } = entry;
    if (result.body.taxCents === testCase.expectedTaxCents) {
      this.reporter.passed(testCase.name, this.now() - sentAt);
    } else {
      this.reporter.failed(
        testCase.name,
        `expected tax ${testCase.expectedTaxCents}, got ${result.body.taxCents ?? "none"}`,
      );
    }
  }

  // Missing results are failures too.
  sweepTimeouts(): void {
    for (const [orderId, { testCase, sentAt }] of this.outstanding) {
      if (this.now() - sentAt > this.timeoutMs) {
        this.outstanding.delete(orderId);
        this.reporter.failed(testCase.name, `no result within ${this.timeoutMs} ms`);
      }
    }
  }
}

// Separator: a content-based router on the component's output.
export function startSeparator(broker: Broker): void {
  broker.subscribe("orders.taxed.raw", async (message) => {
    const target = message.headers[TEST_HEADER] === "true" ? "tests.tax.results" : "orders.taxed";
    await broker.send(target, message);
  });
}
```

使用方式是每五分钟运行一次探测，并在失败时发出告警。

```typescript
declare const broker: Broker;
declare function pageOnCall(summary: string): void;

const monitor = new TaxTestMessageMonitor(
  broker,
  {
    passed: (name, ms) => console.info(`tax probe ${name} ok in ${ms} ms`),
    failed: (name, reason) => pageOnCall(`Tax component probe ${name} failed: ${reason}`),
  },
  60_000,
);

startSeparator(broker);
broker.subscribe("tests.tax.results", (message) => monitor.verify(message));

setInterval(() => {
  monitor.sweepTimeouts();
  void monitor.injectAll();
}, 5 * 60_000);
```

有了这些，问题一节中的科罗拉多故障会在几分钟之内就呼叫到某个人，而不是在九个小时之后才被财务部门发现。测试 SKU 以 `TEST-` 开头，这在一条测试消息万一溜过了分离器时，给了下游系统第二道防线。

## 何时使用

- 一个组件可能在保持运行、已连接并且快速的同时，因产生错误的输出而失败。
- 组件依赖于那些其行为可能在你不知情的情况下改变的外部服务或参考数据，例如费率表或合作伙伴的 API。
- 你需要对生产实例本身有信心，包括它的配置和凭据。
- 真实的流量很稀疏，所以如果你等待一条真实的消息，一次故障可能会在几个小时之内都无人察觉。
- 你想要一个客观的、持续的正确性度量，以便根据一个服务水平目标进行报告。

## 何时不使用

- 你无法可靠地让测试结果远离真实的消费者。一个被发货的测试订单比没有测试更糟糕。
- 组件有无法被抑制或撤销的副作用，例如对一张银行卡扣款或者提交一份监管报告，而对于测试数据又没有沙箱模式。
- 预期结果无法预先知道，或者变化得如此频繁，以至于验证器报告的大多会是它自己的过时。
- 一个存活信号就足够了，例如一个唯一的故障模式就是“宕机”的无状态中继。
- 每一次探测都有一个真实的成本，例如一次付费的第三方调用，而风险并不足以证明它是合理的。降低探测的频率，或者使用一种更廉价的检查。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 检测到健康检查所遗漏的无声的正确性故障 | 如果分离失败，测试流量可能会泄漏到业务系统中 |
| 调用真实的生产路径和依赖 | 需要维护跟随业务规则变化的预期结果 |
| 无需修改被测试的组件就能工作 | 增加了负载，可能还有第三方的成本 |
| 作为副产品提供了延迟数据 | 除非报告排除测试数据，否则会污染业务指标 |
| 检测时间受探测频率的限制，而不受真实流量的限制 | 需要一个在组件的处理中能够保留下来的消息头或标记 |

核心矛盾在于真实性与安全性之间。一条测试消息看起来越像真实的流量，它能证明的东西就越多，也就越有可能在下游的某个地方造成真实的影响。把分离器尽可能地靠近组件，使用一个消息头而不是一个业务字段，使用明显是伪造的数据（保留的 SKU、测试客户账户），并把在一个业务系统中看到的任何测试消息都当作一次生产事故来处理。

## 实现要点

- **确保标签能保留下来。** 许多组件会构建一条新的输出消息，而不是修改输入。确认它们会复制消息头，或者通过一个它们确实会传递下去的字段打标签。
- **为预期结果标注版本。** 把测试用例与它们所检查的规则一起保存在版本控制中，并在更新规则的同一次变更中更新它们。
- **在报告中排除测试数据。** 在分析、计费和[消息存储](../消息存储/)中按照标签或保留的标识符进行过滤。
- **在失败之后进行清理。** 如果分离器失败了，测试消息可能会在错误的通道上堆积起来。下游一侧的一个[通道清除器](../通道清除器/)或者一个[消息过滤器](../消息过滤器/)可以清除或阻止它们。
- **把缺失与不匹配分开报告。** “没有回复”指向一个卡住或崩溃的组件；“错误的回复”指向逻辑或数据。
- **测试测试者。** 在一次预发布运行中注入一个故意错误的预期结果，以确认告警确实会触发。

## 已知应用

- 在 *Enterprise Integration Patterns* 中，系统管理案例研究定期向第三方征信机构发送测试消息，以验证它仍然在正确地运行。
- Amazon CloudWatch Synthetics 的金丝雀按照一个时间表运行脚本来探测端点和 API；团队使用同样的调度和告警模型来驱动消息探测，尽管这个产品本身针对的是 HTTP 端点。

## 相关模式

- [合成监控](../合成监控/)：由外向内的、针对用户旅程的对应物；测试消息从内部探测单个的消息组件。
- [健康端点监控](../健康端点监控/)：自我报告的健康状况，适用于存活检测，但对错误的答案视而不见。
- [冒烟测试](../冒烟测试/)：在部署之后进行的一次性检查，而测试消息是持续运行的。
- [基于内容的路由器](../基于内容的路由器/)：测试消息分离器的常见实现。
- [控制总线](../控制总线/)：报告验证器结果和告警的地方。
- [返回地址](../返回地址/)：让注入器把测试回复直接路由到验证器。
- [通道清除器](../通道清除器/)：清理游离的测试消息。
- [消息过滤器](../消息过滤器/)：一个在敏感的消费者之前丢弃测试消息的守卫。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Test Message”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/TestMessage.html>
- Gregor Hohpe 和 Bobby Woolf，“Loan Broker System Management”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementExample.html>
- Microsoft，“Health Endpoint Monitoring pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Amazon Web Services，“Synthetic monitoring (canaries)”，Amazon CloudWatch 用户指南。<https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Synthetics_Canaries.html>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 6 章“Monitoring Distributed Systems”。<https://sre.google/sre-book/monitoring-distributed-systems/>
- Ham Vocke，“The Practical Test Pyramid”，martinfowler.com，2018 年。<https://martinfowler.com/articles/practical-test-pyramid.html>
- Wikipedia，“Synthetic monitoring”。<https://en.wikipedia.org/wiki/Synthetic_monitoring>
