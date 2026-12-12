---
title: 批准测试
slug: 批准测试
category: testing
kind: pattern
summary: 将一整个输出与一份存储在测试旁边、之前已被批准的副本进行比对，并让人通过审查一份差异而不是编写断言来批准变更。
aliases:
  - 黄金母版测试
  - 快照测试
  - Golden Master Testing
  - Snapshot Testing
tags:
  - regression-testing
  - legacy-code
  - test-oracle
  - unit-testing
related:
  - 特征测试
  - 自定义断言
  - 参数化测试
  - 基于属性的测试
  - 谦卑对象
  - 测试驱动开发
  - 变异测试
---
# 批准测试

## 概要

在一个批准测试中，你不会把预期值写进测试里。测试把结果转换为文本（或一张图片），把它保存为一个“已接收”（received）文件，并与一个保存在版本控制中的“已批准”（approved）文件进行比较。如果两者一致，测试就通过。如果两者不同，工具会给你显示一份差异，然后你要么修复代码，要么通过提升已接收文件来批准新的输出。Llewellyn Falco 的 ApprovalTests 库普及了这种方法；Jest 和 Vitest 中的快照测试是它的近亲。

## 别名

黄金母版测试（Golden Master Testing），尤其是当已批准文件捕获的是一个遗留系统的输出时。快照测试（Snapshot Testing），这是大多数 JavaScript 开发者所熟悉的名称，尽管快照工具在下文所述的一个重要细节上有所不同。

## 意图

让一个人对一个渲染出的结果判断一次，存储这个判断，再让机器把以后的每一次运行都与它进行比较，从而让检查复杂的、结构化的输出变得廉价。

## 问题

你的物流服务会打印装箱单。一张装箱单有一个包含仓库和订单的页眉、一张按库位分组并列有数量和重量的商品表格、针对电池和气雾剂的危险品提示、一个针对国际订单的海关部分，以及合计。你需要修改分组逻辑，并且想要测试。

为此编写断言是一件苦差事。一个彻底的测试要检查几十个事实：第二行有订单号、电池那一行后面跟着正确的提示、合计行四舍五入到一位小数。每一个断言只挑出一个片段，所以测试很长，对错误的东西（确切的行号）很脆弱，并且对它没有提到的一切都视而不见。一行意外重复的内容也能通过。更糟糕的是，当格式被有意修改时，你必须手工重写每一个片段断言。

与此同时，你真正关心的问题，“这张装箱单看起来对吗？”，是一个人看一眼就能在几秒钟内回答的问题。

## 背景与制约因素

- **输出又大又结构化。** 报告、文档、渲染出的 HTML、序列化的 API 响应和日志记录，很难用少数几个相等性检查来描述。
- **人类很擅长用眼睛判断正确性。** 看到整个输出能揭示片段断言遗漏的错误。
- **输入预期值很乏味。** 把一份 60 行的报告复制到一个测试字面量中既缓慢又容易出错。
- **有意的修改必须是廉价的。** 当格式被有意修改时，更新预期应当只需要一个动作，而不是一个下午。
- **无意的修改必须是响亮的。** 输出中任何变动的东西都应当让测试失败，并给出一份可读的差异。
- **有些输出是不稳定的。** 时间戳、生成的 ID 和无序集合在每次运行之间都会变化，必须对它们进行规范化。

## 解决方案

把测试分成三个部分：产生输出、比较输出和批准输出。

1. **产生。** 测试调用代码，并把结果转换为一种稳定的、人类可读的形式：纯文本、美化打印的 JSON，或者一张图片。为审查而设计这种渲染，因为人们会在差异中阅读它。
2. **清洗。** 用占位符替换不稳定的值（时间戳、UUID、临时路径），使输出具有确定性。
3. **比较。** 把输出写入一个 `*.received.*` 文件，并与存储在测试旁边的 `*.approved.*` 文件进行比较。相等意味着通过；已接收文件会被删除。
4. **报告。** 当不匹配时，让测试失败，并在终端或一个差异工具中打开已接收文件与已批准文件之间的一份[差异](https://en.wikipedia.org/wiki/Diff)。
5. **批准。** 如果新的输出是正确的，开发者就重命名已接收文件或把它复制到已批准文件之上，然后提交它。已批准文件现在记录了新的预期，而代码评审会把这个变化视为一份可读的差异。

参与者有：

- **被测系统**：产生输出的代码。
- **打印器**：把结果渲染为稳定的、可审查的文本。
- **清洗器**：替换不确定的值。
- **批准器**：比较已接收文件和已批准文件。
- **报告器**：向一个人展示差异。
- **已批准文件**：存储在版本控制中的[测试预言](https://en.wikipedia.org/wiki/Test_oracle)。

**批准测试与快照测试。** 机制是相同的，但默认行为不同。ApprovalTests 在一个测试第一次运行时会失败，因为不存在已批准文件：必须有人查看输出并批准它。Jest 和 Vitest 的快照测试在第一次运行时会自动写入快照并通过。这种默认行为既方便又危险，因为没有任何东西强迫任何人去阅读被记录下来的东西。无论你使用哪种工具，都要采用批准的纪律：像审查代码一样仔细地审查每一个新的或被修改的快照。

**批准测试与特征测试。** 一个[特征测试](../特征测试/)是一种目的：记录遗留代码今天在做什么。批准测试是一种机制，它也适用于新代码，在那里第一次批准是一次真正的判断行为。批准工具恰好是为大型输出编写特征测试的一种绝佳方式。

## 结构

```mermaid
flowchart LR
    SUT["System under test"] --> Printer["Printer and scrubber"]
    Printer --> Received["slip.received.txt"]
    Approved["slip.approved.txt (in git)"] --> Compare{"Equal?"}
    Received --> Compare
    Compare -->|yes| Pass["Pass, delete received"]
    Compare -->|no| Reporter["Fail and show diff"]
    Reporter --> Human["Developer reviews"]
    Human -->|"output is right"| Approve["Copy received over approved, commit"]
    Human -->|"output is wrong"| Fix["Fix the code"]
```

已批准文件是唯一的预期。一个人通过批准把它写下一次，而从此以后由机器来强制执行它。已接收文件是暂时的：它只在一个测试失败时存在，并且通常会被版本控制忽略。

## 示例

一个最小的批准辅助工具展示了其中的机制。诸如 ApprovalTests for Node.js 之类的库增加了差异工具报告器、组合辅助工具和约定，但核心是很短的。

```typescript
// approvals.ts
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { expect } from "vitest";

export type Scrubber = (text: string) => string;

export const scrubIsoTimestamps: Scrubber = (text) =>
  text.replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g, "<timestamp>");

export const scrubUuids: Scrubber = (text) => {
  const seen = new Map<string, string>();
  return text.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, (id) => {
    if (!seen.has(id)) seen.set(id, `<uuid_${seen.size + 1}>`);
    return seen.get(id)!;
  });
};

export function verify(testDir: string, name: string, output: string, scrubbers: Scrubber[] = []): void {
  const dir = path.join(testDir, "approved");
  mkdirSync(dir, { recursive: true });
  const approvedPath = path.join(dir, `${name}.approved.txt`);
  const receivedPath = path.join(dir, `${name}.received.txt`);
  const received = scrubbers.reduce((text, scrub) => scrub(text), output).replace(/\r\n/g, "\n");
  const approved = existsSync(approvedPath) ? readFileSync(approvedPath, "utf8") : "";

  if (received === approved) {
    rmSync(receivedPath, { force: true });
    return;
  }
  writeFileSync(receivedPath, received);
  // Shows a line diff in the test output. To approve: mv the .received.txt file over the .approved.txt file.
  expect(received, `Not approved. Review ${receivedPath}`).toBe(approved);
}
```

打印器把领域结果转换为为审查而设计的文本。这里的装箱单渲染器已经产生了文本；对于一个 JSON API，使用排好序的键进行美化打印扮演着同样的角色。

```typescript
// packing-slip.approval.test.ts
import { describe, it } from "vitest";
import { verify, scrubIsoTimestamps, scrubUuids } from "./approvals.js";
import { renderPackingSlip, type Shipment } from "./packing-slip.js";

const here = import.meta.dirname;

const shipment: Shipment = {
  shipmentId: "3f2b8c1e-9a4d-4f7e-8b21-0c5d7e9f1a23",
  orderNumber: "SO-20931",
  warehouse: "Reno NV-2",
  printedAt: new Date(),
  destination: { country: "CA", postalCode: "M5V 2T6" },
  items: [
    { sku: "LAMP-OAK", description: "Oak desk lamp", bin: "C-14", quantity: 1, unitWeightKg: 2.35, hazard: null },
    { sku: "BATT-AA8", description: "AA batteries, 8 pack", bin: "A-02", quantity: 3, unitWeightKg: 0.19, hazard: "lithium" },
    { sku: "BULB-E26", description: "LED bulb E26", bin: "A-02", quantity: 2, unitWeightKg: 0.06, hazard: null },
  ],
};

describe("renderPackingSlip", () => {
  it("prints an international slip with hazard and customs sections", () => {
    verify(here, "international-slip", renderPackingSlip(shipment), [scrubIsoTimestamps, scrubUuids]);
  });
});
```

第一次运行会失败，因为 `international-slip.approved.txt` 不存在。你打开已接收文件，并像一位仓库拣货员那样阅读它。

```text
PACKING SLIP  SO-20931
Shipment <uuid_1>  printed <timestamp>
From: Reno NV-2   To: CA M5V 2T6

BIN A-02
  BATT-AA8  AA batteries, 8 pack     x3   0.57 kg  [LITHIUM]
  BULB-E26  LED bulb E26             x2   0.12 kg
BIN C-14
  LAMP-OAK  Oak desk lamp            x1   2.35 kg

Total weight: 3.0 kg
Hazard notice: contains lithium batteries. Do not ship by air without UN3481 label.
Customs: 3 lines, commercial invoice required.
```

它看起来是对的，所以你把它重命名为 `.approved.txt` 并提交。以后，当有人修改了库位分组时，测试会失败，并给出一份恰好显示了哪些行发生了移动的差异。如果这个修改是有意的，批准它只需要一次重命名，而评审者会在拉取请求中看到新的装箱单。

**组合批准**把这一点推得更远。不是只用一个输入，而是把几个输入值的每一种组合（国内和国际、有和没有危险品、一件商品和许多件商品）的输出表格渲染到一个单独的已批准文件中。ApprovalTests 为此提供了辅助工具；用上面的 `verify` 加上一对嵌套循环也能做到同样的事情。这样一个文件就记录了几十个用例，这是对遗留代码的输入空间进行特征描述的一种廉价方式。

## 何时使用

- 输出又大、又是文本的或视觉上的：报告、文档、电子邮件、渲染出的组件、序列化的 API 载荷、生成的代码。
- 一个人通过查看输出来判断正确性，比列出关于它的事实更容易。
- 你正在对遗留代码进行特征描述，并想快速捕获许多输出。
- 输出格式会时不时地被有意修改，而手工更新预期的代价会很高。
- 评审者能够从在拉取请求中看到实际输出的差异而受益。

## 何时不使用

- 结果是一个单独的数字或一个很小的值。一个普通的断言更清晰。
- 输出不是确定的，并且无法被清洗成一种稳定的形式。
- 团队不阅读就批准修改。那样一来，已批准文件就变成了一枚橡皮图章，而测试什么也证明不了。在第一次运行时自动记录的快照工具让这种失败特别容易发生。
- 你关心的是一条具体的规则，而不是一整个渲染结果（例如，“总额等于各行之和”）。用一个[自定义断言](../自定义断言/)或一个[基于属性的测试](../基于属性的测试/)来陈述这条规则。
- 输出非常大，并且随着每一项功能而变化。大到无法审查的差异会训练人们盲目地批准；把打印器的范围缩小到被测试的那一部分。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 检查整个输出，能捕获任何片段断言都无法捕获的变化 | 对输出的每一次有意修改都意味着要重新批准文件 |
| 测试很短；预期位于一个可读的文件中 | 批准的质量完全取决于评审者的注意力 |
| 更新预期只需一次重命名，并作为一份差异接受评审 | 不稳定的值需要清洗器，而漏掉一个就会导致不稳定的测试 |
| 非常适合快速地对遗留输出进行特征描述 | 一个失败的测试说的是“有东西变了”，而不是哪一条规则被打破了 |
| 已批准文件兼作真实输出的文档 | 已批准文件可能会膨胀成没有人阅读的几千行 |

核心矛盾在于广度与意图之间。一个批准测试一次检查所有东西，这就是它能捕获意外的原因；它也没有断言任何具体的东西，这就是它的失败需要人来解读、并且它可能会把错误锁定下来的原因。让打印器聚焦于测试所关注的东西，让已批准文件小到可以阅读，并为最重要的那些规则，把批准测试与少数几个揭示意图的断言搭配使用。

## 实现要点

- **为差异而设计打印器。** 每行一个事实、稳定的顺序、对齐的列，并且没有偶然的噪音。一个好的打印器能让一份失败的差异不言自明。
- **一致地进行清洗。** 把每一个不同的 ID 映射到一个带编号的占位符，就像 `scrubUuids` 所做的那样，使 ID 之间的关系保持可见。
- **在 git 中忽略已接收文件。** 把 `*.received.*` 添加到 `.gitignore` 中，使它们永远不会被意外提交。
- **规范化行尾和编码。** 否则 Windows 和 Unix 机器会在完全相同的输出上产生分歧。
- **优先为每一个场景使用一个已批准文件。** 更小的文件会产生更清晰的差异，并让你一眼就能看出是哪一个场景发生了变化。
- **把批准当作代码评审。** 拉取请求中的快照更新值得像代码一样受到仔细审查；诸如 `vitest -u` 或 `jest -u` 之类的工具会一次性接受所有东西，所以只在阅读了差异之后才使用它们。
- **把渲染与逻辑分离开来。** 一个[谦卑对象](../谦卑对象/)边界把格式化保持在一个易于批准的地方，而业务规则则获得常规的测试。

## 已知应用

- 由 Llewellyn Falco 创建的 ApprovalTests 可用于 Java、C#、Python、C++、Node.js 以及其他平台。
- Verify 是一个 .NET 快照库，它以同样的风格使用已接收文件和已验证文件。
- Jest 和 Vitest 的快照测试（`toMatchSnapshot`、`toMatchInlineSnapshot` 以及 Vitest 的 `toMatchFileSnapshot`）把这个思想应用于 JavaScript 和 TypeScript，并带有自动记录功能。
- Insta 为 Rust 提供了快照测试，并带有一个交互式的审查命令。
- TextTest 为验收测试把程序的文本输出和日志与被接受的版本进行比较。

## 相关模式

- [特征测试](../特征测试/)：批准测试在遗留代码中最常服务的那个目的。
- [自定义断言](../自定义断言/)：陈述一条具体的规则；是检查整个输出的批准测试的补充。
- [参数化测试](../参数化测试/)：一张输入表格；组合批准把所有的输出放在一个文件中。
- [基于属性的测试](../基于属性的测试/)：在生成的输入上检查普遍规则，而不是具体的、被记录的输出。
- [谦卑对象](../谦卑对象/)：隔离展示部分，使它可以与逻辑分开进行批准。
- [测试驱动开发](../测试驱动开发/)：批准测试也可以驱动设计，通过批准第一个正确的输出。
- [变异测试](../变异测试/)：检查已批准的输出是否对你所关心的逻辑敏感。

## 参考文献与延伸阅读

- ApprovalTests 项目网站，包括 Llewellyn Falco 和贡献者们的文档和资源。<https://approvaltests.com/>
- ApprovalTests for Node.js。<https://github.com/approvals/Approvals.NodeJS>
- Jest 文档，“Snapshot Testing”。<https://jestjs.io/docs/snapshot-testing>
- Vitest 文档，“Snapshot”。<https://vitest.dev/guide/snapshot>
- Verify（.NET 快照测试）。<https://github.com/VerifyTests/Verify>
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。<https://www.informit.com/store/working-effectively-with-legacy-code-9780131177055>
- Emily Bache，Gilded Rose Refactoring Kata，其中包含若干种语言的批准测试起点。<https://github.com/emilybache/GildedRose-Refactoring-Kata>
- TextTest。<https://texttest.org/>
- Wikipedia，“Test oracle”。<https://en.wikipedia.org/wiki/Test_oracle>
