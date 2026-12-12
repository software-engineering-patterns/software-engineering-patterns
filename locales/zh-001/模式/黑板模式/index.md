---
title: 黑板模式
slug: 黑板模式
category: architecture
kind: pattern
summary: 让几个相互独立的专家组件，在一个控制组件的指挥下，通过在一个共享的数据存储上读取和完善部分结果，协作解决一个没有已知确定性解法的问题。
aliases:
  - 黑板系统
  - 黑板架构
  - Blackboard system
  - Blackboard architecture
tags:
  - architecture-style
  - artificial-intelligence
  - problem-solving
  - shared-data
related:
  - 中介者模式
  - 观察者模式
  - 规则引擎
  - 管道与过滤器
  - 共享数据库
  - 策略模式
  - 事件驱动架构
  - 发布-订阅通道
---
# 黑板模式

## 概要

黑板模式通过让一组相互独立的专家（知识源）在一个共享的数据结构（黑板）上工作，来解决那些没有固定算法的问题。每一个专家都关注着黑板，在它能够做出贡献时贡献一个部分的解，并在别人张贴的东西的基础上继续构建。一个控制组件决定下一个由哪个专家行动。解决方案一步一步地、见机行事地从许多部分的贡献中浮现出来。

## 别名

[黑板系统](https://en.wikipedia.org/wiki/Blackboard_system)、黑板架构。

## 意图

把几个相互独立的、专门化的组件的知识结合起来，为一个解决策略事先未知的问题构建一个近似的或尽力而为的解，在这种问题中，处理步骤的顺序取决于数据和中间结果。

## 问题

一个应付账款团队每个月会收到 40,000 张扫描的供应商发票。光学字符识别（OCR）把每一张扫描件转换为带有位置信息的文本，但版式千差万别：数以千计的供应商、几十种语言、手写的批注、盖在总额上的印章、被旋转过的页面。

团队的第一次尝试是一条固定的管线：先找到供应商，然后是发票编号，然后是日期，然后是明细行，然后是总额。它不断地失败，因为正确的顺序取决于文档本身。有时供应商的名字难以辨认，但银行账号可以唯一地识别出供应商，而知道了供应商，就能知道它的模板把发票编号放在了哪里。有时总额被弄脏了，但把明细行加起来就能恢复它，而恢复出来的总额又能确认两个候选采购订单中的哪一个是匹配的。有时两个提取器对日期有分歧，只有采购订单（PO）的匹配才能解决它。

没有任何单一的算法知道如何读懂每一张发票。然而，存在许多零碎的专业知识，每一种在它的细分领域内都很可靠：一个银行账号匹配器、一个模板定位器、一个日期解析器、一个明细行表格读取器、一个算术检查器、一个 PO 匹配器。问题在于，当没有人能事先说出谁应该先行，并且每一个专家的输出都可能解锁或者否定另一个专家的输出时，如何让它们协作。

## 背景与制约因素

- **不存在确定性的解决策略。** 步骤的顺序取决于数据在过程中所揭示的东西。
- **专业知识多种多样而又零碎。** 每一个专家都只知道一点；没有一个专家单凭自己就知道得足够多。
- **中间结果是不确定的。** 假设带有置信度，并且可能会被修正或否定。
- **专家应当相互独立。** 你希望下个月能增加一个新的提取器，而无需编辑其他的提取器。
- **计算资源是有限的。** 你不能永远在每一个假设上运行每一个专家；你需要把努力集中在有回报的地方。
- **“足够好”是可以接受的。** 你希望在一个预算之内得到最好的可用答案，再加上一个表明何时必须由人来查看的信号。

## 解决方案

正如 *Pattern-Oriented Software Architecture*（POSA1）以及 H. Penny Nii 对黑板系统的综述中所描述的那样，把求解问题的系统划分为三类组件：

- **黑板**：一个中心的、结构化的数据存储，持有解的当前状态：原始输入、处于若干抽象层次上的假设（对于一张发票来说：文本词元、字段、明细行、一个匹配上的供应商、一份核对过的单据），以及它们的置信度值。它是组件之间进行通信的唯一途径。
- **知识源**：相互独立的专家。每一个都有一个条件部分（根据黑板上的内容，我什么时候可以做出贡献？）和一个动作部分（读取某些条目，张贴新的或修正后的假设）。知识源从不相互调用，也不知道还存在哪些其他的知识源。
- **控制组件**：运行循环。它关注着黑板，找出其条件当前成立的知识源，根据一种策略（预期收益最高、代价最低者优先、聚焦于最弱的字段）选择下一个运行哪一个，并决定何时停止：一个置信度足够高的解、没有可以应用的知识源，或者预算已经耗尽。

关键的思想是**见机行事的推理**：下一步是在运行时根据当前的状态选择的，而不是在代码中固定下来的。这种架构起源于 1970 年代卡内基梅隆大学的 Hearsay-II 语音理解系统，在那里，负责声学、音素、音节、单词和语法的知识源在一个共享的假设结构上协作。

它与相似的模式有何不同：

- 在[管道与过滤器](../管道与过滤器/)中，步骤的顺序是固定的，数据单向流动。在黑板上，顺序是从数据中浮现出来的。
- 一个[中介者模式](../中介者模式/)在知道自己目标的同事之间路由交互。黑板的控制组件调度的是只了解共享状态的专家。
- 使用[观察者模式](../观察者模式/)或[发布-订阅通道](../发布-订阅通道/)时，每一个订阅者都会对每一个相关的事件作出反应。在黑板上，控制组件会选择在可以应用的专家中实际运行哪一个，这正是让搜索保持聚焦的原因。
- [规则引擎](../规则引擎/)是一个近亲：它的规则类似于细粒度的知识源，它的议程类似于控制组件。黑板的知识源通常更粗粒度，是任意的程序（一个机器学习模型、一次数据库查询），而黑板持有的是结构化的、多层次的假设。
- [共享数据库](../共享数据库/)是应用程序之间用于集成的共享存储，没有控制循环，也没有假设的概念。

## 结构

```mermaid
flowchart TB
    C[Control component<br/>select, run, stop] -->|activates| KS1
    C -->|activates| KS2
    C -->|activates| KS3
    C -->|activates| KS4
    C -. inspects .-> BB
    subgraph KSs [Knowledge sources]
      KS1[Bank account matcher]
      KS2[Template locator]
      KS3[Line item reader]
      KS4[Total reconciler]
    end
    KS1 <-->|read / post hypotheses| BB[(Blackboard<br/>tokens, fields,<br/>line items, supplier)]
    KS2 <--> BB
    KS3 <--> BB
    KS4 <--> BB
```

控制组件反复地检查黑板，询问每一个知识源是否能够做出贡献，对候选者进行排序，并运行最好的那一个。这个知识源读取它所需要的条目，并张贴新的假设，这些假设可能会让其他知识源变得可以应用。当解足够好、或者再也无事可做时，循环就会结束。知识源只会接触黑板；所有的协调都通过控制组件进行。

## 示例

这个 TypeScript 版本读取供应商发票。黑板持有带有置信度值的字段假设；知识源声明它们何时适用以及它们张贴什么；控制器运行最有希望的那一个，直到发票被解析完毕或者预算耗尽为止。

```typescript
type FieldName = "supplierId" | "invoiceNumber" | "invoiceDate" | "total" | "poNumber";

interface Hypothesis<T = string | number> {
  value: T;
  confidence: number; // 0..1
  source: string;
}

export class InvoiceBlackboard {
  readonly fields = new Map<FieldName, Hypothesis>();
  lineItems: { description: string; amountCents: number }[] | undefined;
  private version = 0;

  constructor(readonly ocrText: string) {}

  get revision(): number { return this.version; }

  /** Post a hypothesis; keep it only if it beats what is already there. */
  post(field: FieldName, hypothesis: Hypothesis): boolean {
    const current = this.fields.get(field);
    if (current && current.confidence >= hypothesis.confidence) return false;
    this.fields.set(field, hypothesis);
    this.version++;
    return true;
  }

  setLineItems(items: { description: string; amountCents: number }[]): void {
    this.lineItems = items;
    this.version++;
  }

  confidenceOf(field: FieldName): number {
    return this.fields.get(field)?.confidence ?? 0;
  }
}

export interface KnowledgeSource {
  readonly name: string;
  /** Can I add something now? Return an estimated benefit (0 = not applicable). */
  canContribute(bb: InvoiceBlackboard): number;
  contribute(bb: InvoiceBlackboard): Promise<void>;
}

const REQUIRED: FieldName[] = ["supplierId", "invoiceNumber", "invoiceDate", "total"];

export class InvoiceController {
  constructor(private readonly sources: KnowledgeSource[], private readonly maxSteps = 25) {}

  async solve(bb: InvoiceBlackboard): Promise<{ resolved: boolean; steps: string[] }> {
    const steps: string[] = [];
    const lastRunAt = new Map<string, number>(); // revision at which each source last ran

    for (let i = 0; i < this.maxSteps; i++) {
      if (REQUIRED.every((f) => bb.confidenceOf(f) >= 0.9)) return { resolved: true, steps };

      // Skip sources that already ran against the current state: they would add nothing new.
      const candidates = this.sources
        .filter((ks) => lastRunAt.get(ks.name) !== bb.revision)
        .map((ks) => ({ ks, benefit: ks.canContribute(bb) }))
        .filter((c) => c.benefit > 0)
        .sort((a, b) => b.benefit - a.benefit);

      const next = candidates[0];
      if (!next) break; // nothing applicable: stop and hand over to a human
      lastRunAt.set(next.ks.name, bb.revision);
      await next.ks.contribute(bb);
      steps.push(next.ks.name);
    }
    return { resolved: REQUIRED.every((f) => bb.confidenceOf(f) >= 0.9), steps };
  }
}
```

四个知识源，每一个都只知道一件事。没有一个会调用另一个；每一个都只是读取和张贴。

```typescript
interface SupplierDirectory {
  byIban(iban: string): Promise<{ id: string; invoiceNumberPattern: RegExp } | undefined>;
}
interface PurchaseOrders {
  openOrdersFor(supplierId: string): Promise<{ poNumber: string; totalCents: number }[]>;
}

const bankAccountMatcher = (directory: SupplierDirectory): KnowledgeSource => ({
  name: "bank-account-matcher",
  canContribute: (bb) => (bb.confidenceOf("supplierId") < 0.9 && /IBAN/i.test(bb.ocrText) ? 0.8 : 0),
  async contribute(bb) {
    const iban = bb.ocrText.match(/IBAN[:\s]*([A-Z]{2}\d{2}[A-Z0-9 ]{10,30})/i)?.[1]?.replace(/\s/g, "");
    const supplier = iban ? await directory.byIban(iban) : undefined;
    if (supplier) bb.post("supplierId", { value: supplier.id, confidence: 0.97, source: this.name });
  },
});

const templateLocator = (directory: SupplierDirectory, ibanOf: (text: string) => string | undefined): KnowledgeSource => ({
  name: "template-locator",
  // Only useful once we know the supplier: its template says where the invoice number is.
  canContribute: (bb) => (bb.confidenceOf("supplierId") >= 0.9 && bb.confidenceOf("invoiceNumber") < 0.9 ? 0.7 : 0),
  async contribute(bb) {
    const iban = ibanOf(bb.ocrText);
    const supplier = iban ? await directory.byIban(iban) : undefined;
    const match = supplier ? bb.ocrText.match(supplier.invoiceNumberPattern) : null;
    if (match?.[0]) bb.post("invoiceNumber", { value: match[0], confidence: 0.95, source: this.name });
  },
});

const genericDateParser: KnowledgeSource = {
  name: "generic-date-parser",
  canContribute: (bb) => (bb.confidenceOf("invoiceDate") < 0.6 ? 0.4 : 0),
  async contribute(bb) {
    const iso = bb.ocrText.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
    if (iso) bb.post("invoiceDate", { value: iso[0], confidence: 0.92, source: this.name });
  },
};

const totalReconciler = (orders: PurchaseOrders): KnowledgeSource => ({
  name: "total-reconciler",
  // Recover or confirm the total from line items, then use it to pick the matching PO.
  canContribute: (bb) =>
    bb.lineItems && bb.confidenceOf("supplierId") >= 0.9 && bb.confidenceOf("total") < 0.9 ? 0.9 : 0,
  async contribute(bb) {
    const sum = bb.lineItems!.reduce((s, li) => s + li.amountCents, 0);
    const candidates = await orders.openOrdersFor(String(bb.fields.get("supplierId")!.value));
    const po = candidates.find((c) => c.totalCents === sum);
    bb.post("total", { value: sum, confidence: po ? 0.98 : 0.75, source: this.name });
    if (po) bb.post("poNumber", { value: po.poNumber, confidence: 0.98, source: this.name });
  },
});
```

连接和使用。一个明细行读取器（没有展示出来）会以同样的方式张贴 `lineItems`。

```typescript
declare const directory: SupplierDirectory;
declare const purchaseOrders: PurchaseOrders;
declare const lineItemReader: KnowledgeSource;
declare function ocr(scanPath: string): Promise<string>;

const ibanOf = (text: string) =>
  text.match(/IBAN[:\s]*([A-Z]{2}\d{2}[A-Z0-9 ]{10,30})/i)?.[1]?.replace(/\s/g, "");

const controller = new InvoiceController([
  bankAccountMatcher(directory),
  templateLocator(directory, ibanOf),
  genericDateParser,
  lineItemReader,
  totalReconciler(purchaseOrders),
]);

const board = new InvoiceBlackboard(await ocr("/scans/2026-12/inv-88213.pdf"));
const { resolved, steps } = await controller.solve(board);

console.log(steps.join(" -> "));
if (resolved) console.log("auto-posted:", Object.fromEntries(board.fields));
else console.log("sent to review queue with partial fields:", Object.fromEntries(board.fields));
```

执行的顺序没有写在任何地方。在一张发票上，银行账号匹配器首先运行，这使得模板定位器可以运行；在另一张发票上，明细行先出来，而核对器既恢复了总额，又匹配上了 PO。增加一个新的专家，比如一个增值税号匹配器，意味着编写一个对象并把它加到列表中。

## 何时使用

- 没有已知的算法能直接解决这个问题，而最佳的步骤序列取决于中间结果。
- 好几个专门化的、独立开发的组件（启发式方法、模型、查询）各自贡献一部分知识。
- 中间结果是不确定的，可能会被完善、组合或推翻。
- 一个带有置信度的近似答案是可以接受的，并且你需要决定何时交给人来处理。
- 你预期会不断地增加或替换专家，它们可能由不同的团队或使用不同的技术构建。
- 例子：信号解释、传感器融合、文档理解、诊断、规划，以及共享一块工作记忆的多智能体 AI 系统。

## 何时不使用

- 存在一个确定性的算法。把它写出来；它会更快、更简单，也更容易验证。
- 步骤总是以同样的顺序运行。使用[管道与过滤器](../管道与过滤器/)。
- 你只需要组件独立地对事件作出反应，而不需要中心的调度；使用[事件驱动架构](../事件驱动架构/)。
- 结果必须能够精确地重现，并且可以逐步审计，而你无法容忍依赖于数据的控制流。
- 知识是一组针对事实的扁平的条件-动作规则；一个[规则引擎](../规则引擎/)可以用更少的定制代码给你这些。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 能够处理没有固定解决策略的问题 | 难以测试：执行顺序随数据而变化 |
| 知识源相互独立，容易增加 | 控制策略难以设计和调优 |
| 支持部分的、不确定的和相互竞争的假设 | 保证很弱：可能在没有找到一个好的解的情况下停止 |
| 不同的专家可以使用不同的技术 | 在并发情况下，中心数据存储会成为一个争用点 |
| 产生一份关于结果是如何得出的追踪记录 | 黑板的模式把每一个知识源都与它耦合在一起 |
| 支持优雅地在“足够好”时停止 | 对于同一个问题，常常比一个专用的算法更慢 |

核心矛盾在于灵活性与可预测性之间。见机行事的控制正是让系统能够解决那些没有人能事先编写脚本的问题的原因，也正是让行为难以预测、测试和解释的原因。你可以通过一个经过深思熟虑的控制策略、一个步数预算，以及一份关于哪个知识源张贴了什么的完整追踪记录，来换回一些可预测性。如果你发现自己编写的控制策略总是挑选同样的顺序，那么你得到的就是一条伪装起来的管线。

## 实现要点

- **仔细地设计黑板的模式。** 它是共享的契约。按照抽象层次（原始输入、特征、字段、解）来组织它，并在每一个条目上包含置信度和来源。
- **让知识源成为纯粹的读取者和张贴者。** 在两次激活之间没有隐藏的状态，也不相互调用。这让它们保持可测试：建立一块黑板，运行一个知识源，然后对它所张贴的东西进行断言。
- **让控制策略保持显式、可替换。** 按照估计的收益、按照代价，或者按照最弱的字段进行排序，是不同的[策略模式](../策略模式/)对象；对它们进行试验。
- **防止循环。** 追踪哪些知识源针对哪一个修订版本运行过，就像示例所做的那样，否则一个什么也不张贴的知识源会永远被选中。
- **设定预算并停止。** 为步数或时间设置上限，并为每一个字段定义“足够好”意味着什么。
- **有意识地处理并发。** 并行地运行知识源，需要带版本的条目或乐观的检查，使两个知识源不会盲目地覆盖彼此的工作。
- **记录一切。** 激活和张贴的序列就是对一个结果的解释，也是你将拥有的最有用的调试工具。

## 已知应用

- Hearsay-II 是 1970 年代在卡内基梅隆大学开发的语音理解系统，它引入了这种架构。
- Nii 所描述的 HASP/SIAP，使用一块由假设组成的黑板来解释声纳信号，以追踪海洋中的船只。
- BB1 以及类似的框架，为规划和其他 AI 任务推广了黑板控制。
- POSA1 把一个语音识别系统作为这个模式的完整示例。
- 诸如 Linda 和 JavaSpaces 之类的元组空间，应用了一种相关的共享内存协调模型，但没有中心的控制组件。

## 相关模式

- [管道与过滤器](../管道与过滤器/)：针对那些处理顺序已知的问题的固定顺序替代方案。
- [中介者模式](../中介者模式/)：把组件之间的交互集中起来，但它路由的是调用，而不是在共享状态之上调度专家。
- [观察者模式](../观察者模式/)：知识源常常以这种方式关注黑板，但由控制组件决定实际运行哪一个反应。
- [发布-订阅通道](../发布-订阅通道/)：对事件的解耦反应，没有中心的调度，也没有共享的假设。
- [规则引擎](../规则引擎/)：带有一个议程的细粒度条件-动作规则；同一思想的一种专门化形式。
- [策略模式](../策略模式/)：让控制组件的选择策略可以替换的一种干净的方式。
- [共享数据库](../共享数据库/)：用于集成的共享存储，没有控制循环。
- [事件驱动架构](../事件驱动架构/)：组件独立地对事件作出反应，没有中心的调度器。

## 参考文献与延伸阅读

- Frank Buschmann、Regine Meunier、Hans Rohnert、Peter Sommerlad 和 Michael Stal，*Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*，Wiley，1996 年。“Blackboard”模式。<https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Lee D. Erman、Frederick Hayes-Roth、Victor R. Lesser 和 D. Raj Reddy，“The Hearsay-II Speech-Understanding System: Integrating Knowledge to Resolve Uncertainty”，*ACM Computing Surveys* 12(2)，1980 年。<https://doi.org/10.1145/356810.356816>
- H. Penny Nii，“Blackboard Systems, Part One: The Blackboard Model of Problem Solving and the Evolution of Blackboard Architectures”，*AI Magazine* 7(2)，1986 年。
- Robert Engelmore 和 Tony Morgan（编），*Blackboard Systems*，Addison-Wesley，1988 年。
- David Garlan 和 Mary Shaw，“An Introduction to Software Architecture”，卡内基梅隆大学技术报告 CMU-CS-94-166，1994 年。把仓库和黑板作为一种架构风格进行了讨论。<https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- Wikipedia，“Blackboard (design pattern)”。<https://en.wikipedia.org/wiki/Blackboard_(design_pattern)>
- Wikipedia，“Blackboard system”。<https://en.wikipedia.org/wiki/Blackboard_system>
