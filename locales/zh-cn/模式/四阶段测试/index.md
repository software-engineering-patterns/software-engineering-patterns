---
title: 四阶段测试
slug: 四阶段测试
category: testing
kind: pattern
summary: 把每一个测试组织为设置、演练、验证和拆卸，使夹具被有意识地构建和销毁，而每一个测试都让世界恢复到它发现时的样子。
aliases:
  - 设置-演练-验证-拆卸
  - Setup-Exercise-Verify-Teardown
tags:
  - unit-testing
  - xunit
  - test-structure
  - test-fixture
related:
  - 准备-执行-断言
  - 假定-当-那么
  - 新鲜夹具
  - 共享夹具
  - 封闭测试
  - 不稳定测试
  - 测试替身
---
# 四阶段测试

## 概要

一个四阶段测试分四个不同的阶段运行：**设置**构建[测试夹具](https://en.wikipedia.org/wiki/Test_fixture)（测试所需要的一切），**演练**与被测系统进行交互，**验证**检查结果，而**拆卸**把世界恢复到它原来的样子。Gerard Meszaros 在 *xUnit Test Patterns* 中把它命名为 xUnit 家族中每一个测试的基本形状。与[准备-执行-断言](../准备-执行-断言/)相比，它独特的贡献在于清理是一个一等的阶段，而不是事后才想到的东西。

## 别名

设置-演练-验证-拆卸（Setup-Exercise-Verify-Teardown）。在日常对话中，人们常常称它为准备-执行-断言，后者涵盖了前三个阶段。

## 意图

通过给每一个测试一个清晰的生命周期，让它成为独立的、可重复的：恰好构建测试所需要的夹具，使用它一次，检查结果，并释放夹具所获取的每一项资源，无论测试是通过还是失败。

## 问题

一个订单服务有一个每晚运行的作业，它把前一天的订单写入一个 CSV 文件，供财务团队使用。它的测试会写入真实的文件，因为有意思的缺陷都在文件处理中：部分写入、错误的名称、过时的临时文件。最初的测试是很快写出来的。每一个测试都写入 `./tmp/exports`，把文件读回来，然后进行断言。

不到一个月，测试套件就出了问题。一个检查“对于一个没有订单的日子不会写入任何文件”的测试，在一位开发者的机器上失败，在另一位开发者的机器上通过，因为一次更早的测试运行留下的一个文件仍然躺在这个目录中。两个写入 `orders-2026-03-01.csv` 的测试单独运行时通过，而当运行器并行执行文件时就失败了。一个中途失败的测试留下了一个 `.tmp` 文件，于是下一次运行中关于目录内容的断言也失败了，所以一个真正的缺陷表现为三个红色的测试。CI 代理机慢慢地被垃圾填满了。

这些测试有设置、一个行动和断言。它们缺少的是第四个阶段：没有人负责清理，所以每一个测试都把状态泄漏给了下一个测试。这些都是[不稳定测试](../不稳定测试/)，而其原因是结构性的。

## 背景与制约因素

- **测试必须是独立的。** 一个测试的结果不应当取决于在它之前运行了哪些测试，或者与它并行运行了哪些测试。
- **有些夹具的寿命比测试更长。** 文件、数据库行、打开的套接字、子进程、计时器和环境变量在测试函数返回时不会被垃圾回收。
- **失败会打断流程。** 一个失败的断言会抛出异常，所以放在它之后的清理代码永远不会运行，除非它受到保护。
- **设置是代价高昂的。** 为每一个测试创建一个数据库或启动一个服务器很慢，这诱使人们共享夹具并跳过清理。
- **读者想要的是测试的要点。** 混杂在一个测试中间的清理代码会隐藏被测试的行为。
- **纯内存的测试不需要拆卸。** 在没有任何东西需要释放的地方强制使用这个阶段只会增加噪声。

## 解决方案

给每一个测试四个阶段，按照这个顺序：

1. **设置。** 构建夹具：被测系统（SUT）、它的协作者（真实对象或一个[测试替身](../测试替身/)）、输入数据以及任何外部资源。在获取每一项资源之后，立即登记它将如何被释放。
2. **演练。** 与 SUT 进行交互以触发被测试的行为，通常是通过一次调用。
3. **验证。** 检查结果：返回值、新的状态、对资源的副作用，或者对协作者的调用。
4. **拆卸。** 释放设置所获取的东西：删除文件和目录、回滚事务、关闭连接、停止服务器、恢复全局变量和时钟。无论验证是通过还是失败，拆卸都会运行。

Meszaros 列举了实现设置和拆卸的几种方式。设置可以是*内联的*（在测试主体中）、*委托的*（委托给测试所调用的创建辅助函数），或者*隐式的*（在一个诸如 `beforeEach` 之类的框架钩子中）。拆卸可以是*由垃圾回收完成的*（什么也不用做，这是内存对象的默认情况）、*内联的*（测试中的一个 `try`/`finally`）、*隐式的*（一个 `afterEach` 钩子），或者*自动化的*（一个释放测试期间所创建的每一项资源的登记表）。这个模式并不规定使用哪一种；它规定的是每一个阶段都存在并且被清晰地分开。

参与者有：

- **测试方法**：拥有四个阶段及其顺序。
- **夹具**：设置所创建的一切，包括外部资源。
- **被测系统**：其行为被检查的对象或组件。
- **测试运行器**：调用钩子，捕获失败，并保证拆卸钩子会运行。

## 结构

```mermaid
sequenceDiagram
    participant Runner as Test runner
    participant Test as Test method
    participant Fixture as Fixture (files, DB, server)
    participant SUT as System under test
    Runner->>Test: run
    Test->>Fixture: setup: create resources, register cleanup
    Test->>SUT: exercise: invoke behavior
    SUT->>Fixture: reads and writes
    Test->>SUT: verify: inspect result and state
    Test->>Fixture: verify: inspect side effects
    Runner->>Fixture: teardown: release resources (always, even on failure)
```

运行器负责最后一个箭头。这是关键的结构性要点：拆卸绝不能依赖于测试主体到达它的最后一行，所以它属于一个 `finally` 块，或者一个无论发生了什么运行器都会调用的钩子。

## 示例

下面是导出作业。它写入一个临时文件然后重命名它，所以读者永远不会看到一个写了一半的 CSV。

```typescript
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export interface Order {
  id: string;
  placedAt: Date;
  customerEmail: string;
  totalCents: number;
}

export class DailyOrderExport {
  constructor(private readonly outputDir: string) {}

  async export(day: string, orders: readonly Order[]): Promise<string | undefined> {
    const rows = orders
      .filter((o) => o.placedAt.toISOString().startsWith(day))
      .map((o) => [o.id, o.placedAt.toISOString(), o.customerEmail, (o.totalCents / 100).toFixed(2)].join(","));
    if (rows.length === 0) return undefined;

    await mkdir(this.outputDir, { recursive: true });
    const target = path.join(this.outputDir, `orders-${day}.csv`);
    const temp = `${target}.tmp`;
    await writeFile(temp, ["id,placed_at,email,total", ...rows].join("\n") + "\n", "utf8");
    await rename(temp, target);
    return target;
  }
}
```

测试为每一个用例提供它自己的临时目录，并在创建它的那一刻登记它的移除。Node 的测试运行器在测试结束时，无论通过还是失败，都会调用 `t.after` 回调：

```typescript
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { DailyOrderExport, type Order } from "./daily-order-export.js";

// Delegated setup with automated teardown: whoever creates the directory schedules its removal.
async function tempExportDir(t: TestContext): Promise<string> {
  const dir = await mkdtemp(path.join(tmpdir(), "order-export-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return dir;
}

const order = (id: string, placedAt: string, totalCents: number): Order => ({
  id,
  placedAt: new Date(placedAt),
  customerEmail: `${id}@example.com`,
  totalCents,
});

test("exports only the requested day's orders", async (t) => {
  // Setup
  const dir = await tempExportDir(t);
  const exporter = new DailyOrderExport(dir);
  const orders = [
    order("ord-1", "2026-03-01T09:15:00Z", 4_999),
    order("ord-2", "2026-03-02T00:05:00Z", 1_250),
    order("ord-3", "2026-03-01T23:59:00Z", 300),
  ];

  // Exercise
  const file = await exporter.export("2026-03-01", orders);

  // Verify
  assert.ok(file);
  const lines = (await readFile(file, "utf8")).trimEnd().split("\n");
  assert.deepEqual(lines, [
    "id,placed_at,email,total",
    "ord-1,2026-03-01T09:15:00.000Z,ord-1@example.com,49.99",
    "ord-3,2026-03-01T23:59:00.000Z,ord-3@example.com,3.00",
  ]);
  assert.deepEqual(await readdir(dir), ["orders-2026-03-01.csv"]); // no stray .tmp file

  // Teardown: handled by t.after, registered during setup
});

test("writes nothing for a day with no orders", async (t) => {
  const dir = await tempExportDir(t);
  const exporter = new DailyOrderExport(dir);

  const file = await exporter.export("2026-03-05", [order("ord-1", "2026-03-01T09:15:00Z", 4_999)]);

  assert.equal(file, undefined);
  assert.deepEqual(await readdir(dir), []);
});
```

第二个测试就是之前那个不稳定的测试。现在它在每一台机器上、以任何顺序都能通过，因为它的目录是新的、空的，并且在之后会被移除。阶段注释只出现在第一个测试中；在第二个测试中，空行承载了结构。

当没有可用的框架钩子时，或者当一个测试拥有一项不寻常的资源时，用 `try`/`finally` 进行内联拆卸是一个朴素的替代方案：

```typescript
test("export can be re-run for the same day", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "order-export-"));
  try {
    const exporter = new DailyOrderExport(dir);
    const orders = [order("ord-1", "2026-03-01T09:15:00Z", 4_999)];
    await exporter.export("2026-03-01", orders);

    const file = await exporter.export("2026-03-01", orders);

    assert.ok(file);
    assert.equal((await readFile(file, "utf8")).split("\n").length, 3); // header, one row, trailing newline
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
```

这个测试在设置中有一步调用了 SUT（第一次导出）。这是有意为之的：第一次运行是上下文的一部分，第二次运行才是被测试的行为。让这样的设置调用清晰地位于开始演练阶段的那个空行之上。

## 何时使用

- 接触进程堆之外任何东西的测试：文件、数据库、队列、端口、环境变量、全局单例、伪造的计时器。
- 针对真实基础设施的集成测试，在那里一个泄漏的行或容器会影响后面的测试。
- 并行运行或以随机顺序运行的测试套件，在那里独立性是一项要求而不是一种锦上添花。
- 任何 xUnit 风格的测试套件，作为讨论设置和清理代码应当放在哪里的共享词汇。
- 正在与根本原因是残留状态的[不稳定测试](../不稳定测试/)作斗争的团队。

## 何时不使用

- 纯内存的单元测试。拆卸阶段就是垃圾回收；把它写出来不会增加任何东西。[准备-执行-断言](../准备-执行-断言/)就是去掉了这个空阶段的同一个模式。
- 面向业务的场景。[假定-当-那么](../假定-当-那么/)说的是读者的语言；清理属于步骤背后的钩子。
- 当整个环境都是一次性的时候，例如每个测试作业一个容器，之后就被销毁。按测试的拆卸可能仍然有助于独立性，但按运行的清理是免费的。
- 当一个[共享夹具](../共享夹具/)不可避免地代价高昂（比如一个已填充数据的参考数据库），并且被设计为只读时。为每一个测试拆卸它会违背它的初衷；每个测试套件拆卸一次即可。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 测试是独立的，并且能以任何顺序重复执行 | 拆卸代码是需要编写、审查并做对的额外代码 |
| 失败不会把状态泄漏给后面的测试 | 按测试设置和拆卸外部资源可能很慢 |
| 关于每一类代码应当放在哪里的清晰词汇 | 钩子中隐式的设置和拆卸会向读者隐藏上下文 |
| CI 机器上的资源泄漏消失了 | 本身失败的拆卸可能会掩盖原始的测试失败 |
| 适合每一个 xUnit 框架及其生命周期钩子 | 被过度应用于内存测试时，会增加繁文缛节 |

核心矛盾在于隔离与速度之间。一个为每一个测试构建和销毁的[新鲜夹具](../新鲜夹具/)提供了最强的隔离，而对于文件或内存中的伪造对象，它的代价很低。对于数据库和服务器，它可能会主导测试套件的运行时间，这会把团队推向共享夹具，而共享夹具又重新引入了测试之间的耦合。一条好的中间道路是共享代价高昂的、不可变的部分（一个数据库服务器），并给每一个测试它的一个新的、廉价的切片（一个在拆卸中回滚的事务，或者一个唯一的模式或键前缀）。

## 实现要点

- **在获取时登记清理。** 安排拆卸最安全的地方就是紧接在资源被创建之后的那一行，就像 `tempExportDir` 所做的那样。它不会被忘记，并且即使后面的某个设置步骤抛出了异常，它也会运行。
- **按相反的顺序拆卸。** 资源常常相互依赖（一个服务器使用一个数据库）。按后进先出的顺序释放它们。许多框架会替你按与登记相反的顺序运行 `after` 回调；检查一下你的框架。
- **让拆卸变得健壮。** 使用 `force: true` 以及类似的选项，使对一项从未被完全创建的资源的清理不会抛出异常并隐藏真正的失败。
- **恢复全局状态。** 环境变量、系统时钟、模块级单例和伪造的计时器也是外部资源。在拆卸中恢复它们，或者更好的是，注入它们，使没有任何全局的东西需要恢复。
- **对数据库优先使用事务。** 在设置中启动一个事务，并在拆卸中回滚它。这很快，并且不会留下任何东西，但要注意，自己提交事务的代码会让这种方法失效。
- **让设置保持可见。** `beforeEach` 中的隐式设置节省了行数，却付出了可读性的代价。委托设置（一个测试所调用的有名字的辅助函数）通常是更好的折中。
- **在可以的地方让测试保持封闭。** 一个[封闭测试](../封闭测试/)不依赖于它自己的夹具之外的任何东西，这让拆卸阶段变得小而可靠。

## 已知应用

- Gerard Meszaros 在 *xUnit Test Patterns*（2007 年）中把四阶段测试命名为 xUnit 测试的规范结构。
- JUnit 的 `@BeforeEach` 和 `@AfterEach`、NUnit 的 `[SetUp]` 和 `[TearDown]` 以及 Python `unittest` 的 `setUp` 和 `tearDown` 方法，给了设置和拆卸阶段一个专门的位置。
- 带有 `yield` 的 pytest 夹具把设置放在 `yield` 之前，把拆卸放在它之后，并且即使测试失败也会运行拆卸。
- Node 内置的测试运行器提供了 `before`、`beforeEach`、`after` 和 `afterEach` 钩子，以及按测试的 `t.after`；Jest 和 Vitest 提供了同样名称的钩子。

## 相关模式

- [准备-执行-断言](../准备-执行-断言/)：三阶段的版本；四阶段测试增加了明确的拆卸。
- [假定-当-那么](../假定-当-那么/)：为业务读者表述的同一个流程，拆卸放在钩子中。
- [新鲜夹具](../新鲜夹具/)：一种为每一个测试构建一个新夹具的设置策略，这让拆卸变得简单。
- [共享夹具](../共享夹具/)：一种在测试之间复用一个夹具的设置策略，这让拆卸和隔离变得更难。
- [封闭测试](../封闭测试/)：让夹具保持自包含，使设置和拆卸完全处于测试的控制之下。
- [测试替身](../测试替身/)：常常在设置中创建，用来替换那些原本需要真正拆卸的协作者。
- [不稳定测试](../不稳定测试/)：缺失的或不可靠的拆卸经常导致的反模式。

## 参考文献与延伸阅读

- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。<http://xunitpatterns.com/>
- Gerard Meszaros，“Four Phase Test”，xunitpatterns.com。<http://xunitpatterns.com/Four%20Phase%20Test.html>
- Kent Beck，*Test-Driven Development: By Example*，Addison-Wesley，2002 年。
- Vladimir Khorikov，*Unit Testing Principles, Practices, and Patterns*，Manning，2020 年。<https://www.manning.com/books/unit-testing>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google: Lessons Learned from Programming Over Time*，O'Reilly，2020 年。参见关于测试的章节。
- Node.js 文档，“Test runner”。<https://nodejs.org/api/test.html>
- Wikipedia，“Test fixture”。<https://en.wikipedia.org/wiki/Test_fixture>
- Wikipedia，“xUnit”。<https://en.wikipedia.org/wiki/XUnit>
