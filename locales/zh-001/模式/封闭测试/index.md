---
title: 封闭测试
slug: 封闭测试
category: testing
kind: pattern
summary: 让每一个测试携带它所依赖的一切，使它在任何机器上、任何时间、以任何顺序运行都给出相同的结果。
aliases:
  - 封闭式测试
  - 自包含测试
  - Hermetic Testing
  - Self-Contained Test
tags:
  - determinism
  - isolation
  - reliability
  - continuous-integration
related:
  - 不稳定测试
  - 测试替身
  - 伪对象
  - 新鲜夹具
  - 服务虚拟化
  - 测试金字塔
  - 依赖注入
  - 共享夹具
---
# 封闭测试

## 概要

一个封闭测试与它没有明确设置的一切都隔绝开来：共享的数据库、在线的第三方服务、墙上时钟、机器的时区、网络端口、之前的运行留下的文件，以及其他的测试。它所需要的一切，都由它自己创建、控制并拆卸。结果是一个因为代码而不是因为天气而通过或失败的测试。

## 别名

封闭式测试（hermetic testing）；自包含测试（self-contained test）。普及了这个术语的 Google 在每一种规模上都应用它，从单个单元测试，到为一个大型测试在一台机器上启动的“封闭服务器”（hermetic server）栈。

## 意图

让测试的结果只依赖于代码和测试本身，使每一次失败都值得调查，每一次通过都可以信任。

## 问题

一个计费团队有一个任务，在一张发票到期的前一天给客户发送电子邮件。它的集成测试针对共享的预发布数据库运行，调用预发布环境中真实的客户偏好服务，用 `new Date()` 读取当前时间，把一个审计文件写入 `/tmp/reminders.csv`，并在 8080 端口上启动一个桩 HTTP 服务器。

在纽约一位开发者的笔记本电脑上，这个测试通常能通过。在以 UTC 运行的[持续集成](https://en.wikipedia.org/wiki/Continuous_integration)（CI）中，它每天晚上在当地时间 7 点之后都会失败，因为在 UTC 中“明天”已经开始了。每当另一个团队重新加载预发布数据时，每当偏好服务正在部署时，以及每当两个 CI 任务落在同一台机器上并争抢 8080 端口时，它都会失败。有时它会失败，是因为昨天的审计文件仍然在 `/tmp` 中，而断言读到了过时的行。每一次失败看起来都和上一次一样：一个红色的构建、一次重新运行、一个绿色的构建。

一个月之后，团队已经学会了忽略这个测试，而这比没有测试还要糟糕，因为在它因为一个真正的原因而失败的那一天，没有人会去看。这就是[不稳定测试](../不稳定测试/)反模式，而非封闭的依赖是它最常见的成因。

## 背景与制约因素

- **共享的状态很方便。** 一个预发布数据库已经有了数据，而一个在线服务已经能够工作。构建受控的替代品需要付出努力。
- **时间、随机性和环境是隐藏的输入。** 调用 `Date.now()`、`Math.random()` 或读取 `process.env` 的代码，接收了测试看不到的输入。
- **并行会让干扰成倍增加。** 共享端口、文件或数据行的测试，一旦你并发地运行它们，就会发生冲突。
- **保真度很重要。** 用一个内存中的映射来替换一个真实的数据库可能会隐藏 SQL 中的缺陷；用一个容器中的真实数据库来替换它则要花费几秒钟。
- **开发者会重新运行红色的构建。** 一旦一个测试套件被认为是不稳定的，真正的失败就会被重新运行成绿色，然后被发布出去。
- **确定性让失败变得廉价。** 一个每次都以同样方式失败的测试可以在一台笔记本电脑上调试；一个每五十次运行才失败一次的测试通常不行。

## 解决方案

把一个测试的每一项输入都当作测试必须声明和控制的东西。*Software Engineering at Google* 直白地说明了这一点：“所有的测试都应当力求封闭：一个测试应当包含设置、执行和拆卸它的环境所需要的全部信息。”

在实践中，这意味着要控制五类依赖：

- **时间和时区。** 注入一个时钟，并显式地传递时区。永远不要让被测代码直接读取系统时钟。
- **随机性和标识符。** 注入一个设定了种子的生成器或一个 ID 工厂，使生成的值可以预先知道。
- **数据存储。** 给每一个测试它自己的数据：一个内存中的[伪对象](../伪对象/)、一个新的模式，或者一个一次性容器中的数据库。永远不要依赖于别人加载的数据。这是应用于基础设施的[新鲜夹具](../新鲜夹具/)。
- **网络服务。** 用一个[测试替身](../测试替身/)、一个本地桩服务器，或者在测试自己的环境中运行的[服务虚拟化](../服务虚拟化/)来替换第三方服务和兄弟服务。绑定到一个由操作系统选择的临时端口。
- **文件系统和进程状态。** 写入一个新的临时目录，显式地设置环境变量，并恢复你接触过的任何全局变量。

参与者有：

- **测试**：声明每一项输入，并创建它自己的环境。
- **被测系统**：通过构造函数或参数（参见[依赖注入](../依赖注入/)）接收它的依赖，而不是去获取全局变量。
- **受控的替代品**：固定的时钟、设定了种子的生成器、伪造实现、本地桩、容器。
- **拆卸**：释放端口、删除临时文件并停止容器，即使在测试失败时也是如此。

## 结构

```mermaid
flowchart LR
    subgraph Sealed[Test environment, created and destroyed per test]
        Test[Test] --> SUT[System under test]
        SUT --> Clock[Fixed clock]
        SUT --> Store[Fake or containerized store]
        SUT --> Stub[Local stub on ephemeral port]
        SUT --> Tmp[Fresh temp directory]
    end
    SUT -. no access .-> Shared[(Shared staging database)]
    SUT -. no access .-> Live[Live third-party APIs]
    SUT -. no access .-> Wall[System clock and time zone]
```

方框之内的一切都由测试创建，并随测试一同消亡。虚线是一个封闭测试拒绝拥有的那些依赖。方框之外的任何东西都无法改变结果，所以同样的代码在一台笔记本电脑上、在 CI 中，以及与一千个其他测试并行运行时，都会产生相同的结果。

## 示例

修复从生产代码开始。提醒任务以参数的形式接收它的时钟、时区、数据访问、邮件发送器、服务 URL 和输出目录，而不是自己去找到它们。

```typescript
// src/reminders.ts
import { writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface Clock { now(): Date }

export interface Invoice {
  id: string;
  customerId: string;
  email: string;
  amountCents: number;
  dueDate: string; // YYYY-MM-DD in the business time zone
}

export interface InvoiceRepository {
  findUnpaidDueOn(date: string): Promise<Invoice[]>;
}

export interface Mailer {
  send(message: { to: string; subject: string; body: string }): Promise<void>;
}

export interface ReminderDeps {
  clock: Clock;
  timeZone: string;
  invoices: InvoiceRepository;
  mailer: Mailer;
  preferencesBaseUrl: string;
  auditDir: string;
}

function localDate(instant: Date, timeZone: string): string {
  // The en-CA locale formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit",
  }).format(instant);
}

function nextDay(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

export async function sendDueTomorrowReminders(deps: ReminderDeps): Promise<string[]> {
  const tomorrow = nextDay(localDate(deps.clock.now(), deps.timeZone));
  const sent: string[] = [];

  for (const invoice of await deps.invoices.findUnpaidDueOn(tomorrow)) {
    const url = new URL(`/customers/${invoice.customerId}/preferences`, deps.preferencesBaseUrl);
    const response = await fetch(url, { signal: AbortSignal.timeout(2_000) });
    if (!response.ok) throw new Error(`preferences lookup failed: HTTP ${response.status}`);
    const preferences = (await response.json()) as { emailReminders: boolean };
    if (!preferences.emailReminders) continue;

    await deps.mailer.send({
      to: invoice.email,
      subject: `Invoice ${invoice.id} is due tomorrow`,
      body: `Amount due: $${(invoice.amountCents / 100).toFixed(2)}`,
    });
    sent.push(invoice.id);
  }

  await writeFile(join(deps.auditDir, `reminders-${tomorrow}.csv`), sent.map((id) => `${id}\n`).join(""));
  return sent;
}
```

然后测试构建了一个密封的环境：一个被选定为恰好位于 UTC 日期边界上的固定时刻、一个显式的时区、一个内存中的仓储、一个记录式的邮件发送器、一个位于由操作系统挑选的端口上的本地偏好桩，以及一个私有的临时目录。清理工作用 `t.after` 注册，所以即使一个断言失败了，它也会运行。

```typescript
// test/reminders.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sendDueTomorrowReminders, type Invoice, type Mailer } from "../src/reminders.js";

class RecordingMailer implements Mailer {
  readonly sent: { to: string; subject: string; body: string }[] = [];
  async send(message: { to: string; subject: string; body: string }) {
    this.sent.push(message);
  }
}

async function startPreferencesStub(optedOut: ReadonlySet<string>) {
  const server = createServer((request, response) => {
    const match = request.url?.match(/^\/customers\/([^/]+)\/preferences$/);
    if (!match) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ emailReminders: !optedOut.has(match[1]!) }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

const invoice = (id: string, customerId: string, dueDate: string): Invoice => ({
  id, customerId, dueDate, email: `${customerId}@example.com`, amountCents: 12_500,
});

test("reminds opted-in customers whose invoices are due tomorrow in the business time zone", async (t) => {
  const invoices = [
    invoice("INV-1001", "cus-ana", "2026-03-31"),
    invoice("INV-1002", "cus-ben", "2026-03-31"), // opted out of reminders
    invoice("INV-1003", "cus-cara", "2026-04-01"), // due the day after tomorrow
  ];
  const mailer = new RecordingMailer();
  const preferences = await startPreferencesStub(new Set(["cus-ben"]));
  const auditDir = await mkdtemp(join(tmpdir(), "reminders-"));
  t.after(async () => {
    await preferences.close();
    await rm(auditDir, { recursive: true, force: true });
  });

  const sent = await sendDueTomorrowReminders({
    // 23:30 UTC is still 19:30 on March 30 in New York, so "tomorrow" is March 31.
    clock: { now: () => new Date("2026-03-30T23:30:00Z") },
    timeZone: "America/New_York",
    invoices: { findUnpaidDueOn: async (date) => invoices.filter((i) => i.dueDate === date) },
    mailer,
    preferencesBaseUrl: preferences.baseUrl,
    auditDir,
  });

  assert.deepEqual(sent, ["INV-1001"]);
  assert.deepEqual(mailer.sent, [{
    to: "cus-ana@example.com",
    subject: "Invoice INV-1001 is due tomorrow",
    body: "Amount due: $125.00",
  }]);
  assert.equal(await readFile(join(auditDir, "reminders-2026-03-31.csv"), "utf8"), "INV-1001\n");
});
```

这个测试在任何机器上、任何时区中、任何时刻，以及无论有多少个副本在并行运行，都会给出相同的答案。所选定的时刻还把原来那个间歇性的失败变成了一项确定性的检查：一个使用 UTC 日期的任务版本会计算出 4 月 1 日，并且每次都会失败，而不只是在晚上。

这里的仓储是一个内存中的伪造实现，这对于一个快速测试任务逻辑的测试来说是正确的。真实的 `findUnpaidDueOn` 背后的 SQL 值得拥有它自己的封闭集成测试，针对一个为那次测试运行而在容器中启动的数据库，这在不放弃隔离的情况下保持了保真度。

## 何时使用

- 在一个于持续集成中运行的测试套件中的每一个自动化测试，作为一项默认的期望。
- 接触时间、日期、时区、随机性或生成的标识符的测试。
- 需要一个数据库、消息代理或 HTTP 依赖的集成测试；给每一次运行它自己的实例。
- 你想要并行运行或在机器之间分片运行的测试套件。
- 任何曾经通过重新运行而被“修复”的测试。

## 何时不使用

- 其全部意义就在于演练真实环境的部署后检查，例如一个[冒烟测试](../冒烟测试/)或合成监控。让它们保持少量，并让它们远离合并关卡。
- 针对一个共享的预发布环境进行的探索性测试或手工测试，在那里逼真性就是目标。
- 针对一个提供方真实部署进行的契约验证，当你有意想要知道一个合作伙伴 API 今天的版本是否仍然符合你的期望时；按计划运行它，而不是在每一次提交时运行。
- 当完全隔离的代价远远超过风险时，例如为了一项已经由一个经过良好测试的伪造实现充分覆盖的检查而启动一个重量级的依赖。封闭性是一个要去逼近的目标，而[测试金字塔](../测试金字塔/)指出了在哪里投入保真度。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 确定性：失败在任何机器上都能重现 | 设置受控的依赖需要付出努力和代码 |
| 可以安全地并行运行，并以任何顺序运行 | 伪造实现和桩可能会偏离它们所模仿的真实服务 |
| 失败指向代码变更，而不是环境噪音 | 容器和每个测试独有的数据库会增加几秒钟的启动时间 |
| 不依赖于其他人可能会破坏的共享环境 | 可能会遗漏只在真实基础设施上才会出现的集成问题 |
| 迫使依赖变得显式，这改进了设计 | 要求生产代码接受注入的时钟、URL 和路径 |

核心矛盾在于隔离与保真度之间。你密封在外的真实世界越多，测试就变得越确定，而它对真实世界所证明的东西就越少。解决方法是在不同的地方做到封闭和逼真：使用真实的数据库引擎，但使用你自己的实例；使用真实的 HTTP 栈，但使用你自己的桩服务器；使用真实的时区规则，但使用一个固定的时刻。再用消费者驱动的契约测试，以及部署之后少量有意设计为非封闭的检查来作为后盾。

## 实现要点

- **在代码评审中禁止隐藏的输入。** 在业务逻辑深处对 `new Date()`、`Date.now()`、`Math.random()` 和 `process.env` 的调用，都是等待发生的封闭性缺陷。
- **谨慎地使用伪造定时器。** Jest 和 Vitest 可以替换全局的时钟和定时器；这对遗留代码有帮助，但一个注入的时钟更加显式，并且能在重构中存活下来。
- **无论如何都要在 CI 中固定时区**（例如 `TZ=UTC`）作为一道后备防线，同时让代码显式地传递时区。
- **绑定到端口 0**，然后读回被分配的端口；永远不要在测试中硬编码端口。
- **创建，而不是清理。** 优先为每个测试使用一个新的临时目录或模式，而不是清理一个共享的目录或模式，因为当清理失败时，后者会泄漏状态。比较[新鲜夹具](../新鲜夹具/)和[共享夹具](../共享夹具/)。
- **在单元测试中阻断网络。** 有些团队在一个没有出站网络访问的沙箱或容器中运行测试，使一次意外的在线调用会响亮地失败，而不是间歇性地失败。
- **检测顺序依赖。** 定期以随机的顺序并行地运行测试套件；只在那时才出现的失败揭示了被泄漏的状态。
- **了解相关的概念。** 封闭构建，就像在 Bazel 中那样，把同样的思想应用于编译：构建声明所有的输入，并在任何地方都得到相同的输出。

## 已知应用

- *Software Engineering at Google* 中的 Google 指导原则要求所有测试都力求封闭，而它的持续测试平台在历史上只接纳封闭的测试。
- Google 的“封闭服务器”方法在一台机器上运行一整个服务器栈，并使用伪造的后端来进行端到端测试。
- Bazel 强制执行封闭构建和沙箱化的测试执行。
- Testcontainers 为包括 Node.js 在内的许多语言提供每次测试运行独有的、用完即弃的数据库、代理和其他服务。
- Jest、Vitest 和 Sinon 提供了用于在 JavaScript 测试中控制时间的伪造定时器和时钟。

## 相关模式

- [不稳定测试](../不稳定测试/)：封闭测试所预防的反模式。
- [测试替身](../测试替身/)：替换一个依赖的通用工具；封闭性是常常需要用到它的那个目标。
- [伪对象](../伪对象/)：一个可工作的轻量级实现，例如示例中的内存仓储。
- [新鲜夹具](../新鲜夹具/)：测试之内测试数据的隔离；封闭性把这个思想扩展到了时间、网络和环境。
- [共享夹具](../共享夹具/)：相反的选择，以隔离换取设置速度。
- [服务虚拟化](../服务虚拟化/)：模拟的网络依赖；当每一个测试环境运行它自己的实例时是封闭的，而当团队共享一个实例时则不是。
- [依赖注入](../依赖注入/)：让时钟、存储和服务变得可替换的设计技术。
- [测试金字塔](../测试金字塔/)：每一层的封闭测试让整个金字塔保持可信。

## 参考文献与延伸阅读

- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google*，O'Reilly，2020 年，第 11 章“Testing Overview”，Adam Bender 著。<https://abseil.io/resources/swe-book/html/ch11.html>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google*，O'Reilly，2020 年，第 14 章“Larger Testing”，Joseph Graves 著。<https://abseil.io/resources/swe-book/html/ch14.html>
- Chaitali Narla 和 Diego Salas，“Hermetic Servers”，Google Testing Blog，2012 年。<https://testing.googleblog.com/2012/10/hermetic-servers.html>
- Simon Stewart，“Test Sizes”，Google Testing Blog，2010 年。<https://testing.googleblog.com/2010/12/test-sizes.html>
- Martin Fowler，“Eradicating Non-Determinism in Tests”，martinfowler.com，2011 年。<https://martinfowler.com/articles/nonDeterminism.html>
- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。
- Bazel 文档，“Hermeticity”。<https://bazel.build/basics/hermeticity>
- Testcontainers。<https://testcontainers.com/>
