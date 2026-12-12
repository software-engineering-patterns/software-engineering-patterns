---
title: 结构化输出
slug: 结构化输出
category: ai-and-ml
kind: pattern
summary: 让一个语言模型返回符合一个已声明模式的数据，然后解析并验证它，使代码能够像使用一个 API 响应那样可靠地使用模型输出。
aliases:
  - JSON 模式
  - 约束解码
  - 模式引导生成
  - JSON Mode
  - Constrained Decoding
  - Schema-Guided Generation
tags:
  - llm
  - json-schema
  - data-extraction
  - validation
related:
  - 工具使用
  - 护栏
  - 解析-而非验证
  - 少样本提示
  - 思维链提示
  - 容错读取者
  - 输入验证
  - 契约式设计
---
# 结构化输出

## 概要

结构化输出让一个[大语言模型](https://en.wikipedia.org/wiki/Large_language_model)（LLM）产生符合你所声明的一个模式的机器可读数据，通常是 [JSON](https://en.wikipedia.org/wiki/JSON)。现代的模型 API 可以在生成过程中强制执行这个模式；你仍然需要把结果解析为有类型的值，并检查一个模式所无法表达的业务规则。模型变成了一个带有契约的组件，而不是一个你必须从中抓取信息的文本来源。

## 别名

JSON 模式（JSON Mode）、约束解码（Constrained Decoding）、模式引导生成（Schema-Guided Generation）。供应商们使用诸如“结构化输出”、“响应格式”和“JSON schema 模式”之类的名称。工具调用（函数调用）是一种密切相关的机制，它同样会产生符合模式形态的参数。

## 意图

把自由形式的模型输出转化为下游代码无需脆弱的文本解析就能使用的有类型数据，并让这些数据的形态成为一份经过评审、带有版本的契约。

## 问题

你的应付账款团队以 PDF 和电子邮件的形式收到供应商的发票。你希望用一个模型提取出供应商、发票号、日期、币种、明细项目和总额，使这些数据能够流入付款系统。

第一个版本要求模型“以 JSON 形式返回这些字段”。它大体上是有效的。然后失败就开始了。有时 JSON 被包裹在一个 Markdown 代码块中。有时模型会在它前面加上一句友好的话。一个响应使用了 `invoice_no` 而不是 `invoiceNumber`。另一个把总额写成了 `"1,250.00 EUR"` 而不是一个数字。一张很长的发票因为达到了令牌上限而在数组的中间被截断，留下了无效的 JSON。每一次修复都是又一个正则表达式或者提示中的又一句话，而每一次模型升级都会弄坏一些不同的东西。

更糟糕的是那些能够正常解析却是错误的输出：一个早于开票日期的到期日，加起来不等于总额的明细项目，一个并不存在的币种代码。看起来像数据的文本并不是数据，除非有什么东西检查过它。

## 背景与制约因素

- **代码需要精确的形态。** 一个付款系统无法接受“大约是一个大致带有这些键的对象”。
- **模型被训练成以散文的方式提供帮助。** 没有约束时，它们会添加评论、格式以及命名上的变化。
- **模式是一种人们熟悉的契约。** [JSON Schema](https://json-schema.org/) 和类型定义本来就是服务之间相互描述数据的方式。
- **约束可能会损害质量。** Tam 及其同事（2024 年）报告说，严格的格式限制在某些任务上可能会降低推理表现。
- **一个模式无法涵盖所有规则。** 跨字段的约束（总额与明细项目相符、日期顺序正确）需要代码来检查。
- **对模式的支持各不相同。** 不同的提供商支持 JSON Schema 的不同子集，而受约束的模式在诸如递归或某些关键字之类的功能上有它们自己的限制。

## 解决方案

在代码中一次性地声明输出的形态，并在三个地方使用它：告诉模型要产生什么，在 API 支持的地方约束生成过程，以及验证返回的内容。

强制执行的级别，从最弱到最强：

1. **通过提示规定格式**：在提示中描述模式，也许还配上[少样本提示](../少样本提示/)示例。聊胜于无；没有任何保证。
2. **JSON 模式**：API 保证语法上有效的 JSON，但不保证符合你的模式。
3. **受模式约束的解码**：API 接受一个 JSON Schema，并限制令牌的采样，使输出必须符合它。在底层，模式被编译为一个文法或状态机，在每一步，那些会违反它的令牌都会被屏蔽掉（Willard 和 Louf，2023 年，描述了一种基于[正则表达式](https://en.wikipedia.org/wiki/Regular_expression)和[上下文无关文法](https://en.wikipedia.org/wiki/Context-free_grammar)的此类方法）。
4. **工具调用**：定义一个其输入模式就是你的输出形态的工具，并要求模型调用它。参数会作为结构化的数据返回。

无论是哪一个级别，最后总要进行一个解析步骤：解码为有类型的值，应用语义检查，并拒绝或修复无效的结果。这就是应用于模型输出的[解析，而非验证](../解析-而非验证/)：一旦数据越过了边界，你的其余代码处理的就是一个精确的类型，永远不会看到原始的文本。

参与者有：

- **模式**：唯一的事实来源，用一个模式库或者以 JSON Schema 的形式编写，并带有版本。
- **模型调用**：发送提示，并在支持的地方发送用于约束解码的模式。
- **解析器**：把响应转化为一个有类型的值，或者一份精确的错误列表。
- **语义验证器**：检查跨越多个字段的业务规则。
- **修复策略**：在失败时，把错误反馈给模型并重试，回退到由一个人处理，或者拒绝。

## 结构

```mermaid
flowchart LR
    S[Schema in code] --> JS[JSON Schema]
    JS --> C[Model call with response format]
    D[Document] --> C
    C --> R[Raw JSON]
    R --> P[Parse into typed value]
    S --> P
    P -- invalid --> RP{Repair policy}
    P -- valid --> V[Semantic checks]
    V -- fail --> RP
    V -- pass --> O[Typed result to downstream system]
    RP -- retry with errors --> C
    RP -- give up --> H[Manual review queue]
```

一个模式既产生发送给模型的 JSON Schema，也驱动解析器，所以两者不可能相互偏离。响应被解析之后，再根据模式所无法表达的规则进行检查。失败会交给一个修复策略，它可以在提示中附上具体的错误并重试一次，或者把文档交给一个人处理。

## 示例

一个发票提取器，使用 Zod 4 定义模式，将其转换为供模型 API 使用的 JSON Schema，并验证响应。模型客户端是一个薄接口，所以这个模式并不依赖于某一个供应商。

```typescript
import { z } from "zod";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "expected YYYY-MM-DD");

const LineItem = z.object({
  description: z.string().min(1),
  quantity: z.number().positive(),
  unitPriceMinor: z.number().int().describe("Unit price in minor units, for example cents"),
  amountMinor: z.number().int(),
});

const Invoice = z.object({
  supplierName: z.string().min(1),
  invoiceNumber: z.string().min(1),
  issueDate: isoDate,
  dueDate: isoDate.nullable().describe("null if the invoice states no due date"),
  currency: z.enum(["EUR", "USD", "GBP", "CHF"]),
  lineItems: z.array(LineItem).min(1),
  totalMinor: z.number().int().describe("Grand total including tax, in minor units"),
  taxMinor: z.number().int(),
});
type Invoice = z.infer<typeof Invoice>;

interface StructuredModel {
  // Sends a JSON Schema as the required response format; returns the raw JSON text.
  generate(args: { system: string; user: string; schemaName: string; schema: object }): Promise<{ text: string; stopReason: "end" | "max_tokens" }>;
}

type ExtractionResult = { ok: true; invoice: Invoice } | { ok: false; errors: string[] };

function semanticErrors(inv: Invoice): string[] {
  const errors: string[] = [];
  const lineSum = inv.lineItems.reduce((sum, li) => sum + li.amountMinor, 0);
  if (lineSum + inv.taxMinor !== inv.totalMinor) {
    errors.push(`line items (${lineSum}) plus tax (${inv.taxMinor}) do not equal total (${inv.totalMinor})`);
  }
  inv.lineItems.forEach((li, i) => {
    if (Math.round(li.quantity * li.unitPriceMinor) !== li.amountMinor) errors.push(`lineItems[${i}]: quantity times unit price does not equal amount`);
  });
  if (inv.dueDate && inv.dueDate < inv.issueDate) errors.push("dueDate is before issueDate");
  return errors;
}

function parseInvoice(text: string): ExtractionResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["response is not valid JSON"] };
  }
  const parsed = Invoice.safeParse(json);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`) };
  }
  const errors = semanticErrors(parsed.data);
  return errors.length ? { ok: false, errors } : { ok: true, invoice: parsed.data };
}

const SYSTEM = `Extract the invoice into the provided schema.
Use amounts in minor units (cents). Use null for fields the document does not state.
Never guess an invoice number or a date that is not printed on the document.`;

export async function extractInvoice(model: StructuredModel, documentText: string, maxAttempts = 2): Promise<ExtractionResult> {
  const schema = z.toJSONSchema(Invoice);
  let user = `<document>\n${documentText}\n</document>`;
  let last: ExtractionResult = { ok: false, errors: ["not attempted"] };

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const response = await model.generate({ system: SYSTEM, user, schemaName: "invoice_v3", schema });
    if (response.stopReason === "max_tokens") {
      return { ok: false, errors: ["response truncated; split the document or raise the token limit"] };
    }
    last = parseInvoice(response.text);
    if (last.ok) return last;
    // Feed the specific problems back once, then give up.
    user += `\n\nYour previous extraction had these problems:\n- ${last.errors.join("\n- ")}\nRe-read the document and correct them.`;
  }
  return last;
}

// Usage
declare const model: StructuredModel;
declare function sendToManualReview(documentId: string, errors: string[]): Promise<void>;
declare function createPayable(invoice: Invoice): Promise<void>;

const documentId = "inv-2026-11-0457";
const result = await extractInvoice(model, "ACME Industrial GmbH\nInvoice 2026-1183\nDate: 2026-11-28 ...");
if (result.ok) await createPayable(result.invoice);
else await sendToManualReview(documentId, result.errors);
```

Zod 模式就是契约：同一个对象生成 JSON Schema，验证响应，并提供 TypeScript 类型。金额使用整数形式的最小货币单位，避免了浮点数的舍入问题以及像 `"1,250.00 EUR"` 这样的字符串格式。缺失的值是显式的 `null`，而不是被省略的键，这适合那些要求每一个属性都存在的严格约束模式。语义检查能捕捉到任何模式都无法捕捉的东西：加起来不相符的总额。而截断是根据停止原因检测出来的，而不是作为一个 JSON 解析错误才被发现的。

## 何时使用

- 模型输出会馈入代码：一次数据库插入、一次 API 调用、一个工作流决定、一个渲染字段的用户界面。
- 你从文档、电子邮件、文字记录或网页中提取数据。
- 你进行分类或评分，并且需要把标签和置信度作为单独的、有类型的字段。
- 一个评估者必须返回机器可读的判定，例如在[大语言模型评审](../大语言模型评审/)中。
- 一个智能体的行动是用参数来描述的，这是[工具使用](../工具使用/)的核心。

## 何时不使用

- 输出是供人阅读的散文，例如一封电子邮件草稿或者一段解释。把它强行塞进 JSON 只会带来转义问题，而没有任何价值。
- 需要大量的推理，而模式会把推理挤掉。让模型先进行推理，然后在第二步或者一个专门的字段中产生结构化输出（参见[思维链提示](../思维链提示/)）。
- 你所需要的只是一个标签，而 API 不提供模式支持。一个根据允许列表进行验证的简短枚举答案更简单。
- 作为一种安全控制措施。一个模式保证的是形态，而不是真实性或恰当性；内容策略属于[护栏](../护栏/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了脆弱的文本抓取以及大部分格式错误 | 约束解码只支持 JSON Schema 的一个子集，并且因提供商而异 |
| 一个模式同时充当提示、约束、解析器和类型 | 严格的格式可能会降低推理密集型任务上的质量 |
| 有类型的结果能与普通的代码和测试集成 | 有效的形态可能掩盖错误的内容；仍然需要语义检查 |
| 模式的版本让输出的变化可以被评审 | 庞大或深度嵌套的模式会花费令牌，并可能拖慢首次响应 |
| 显式的 null 和枚举减少了编造的值 | 为了修复而进行的重试会增加成本和延迟 |

核心矛盾在于控制与表达能力之间。模式越严格，代码就越能可靠地使用结果，而模型表达不确定性、进行解释或者处理一个你没有预料到的情况的空间就越小。留出一些受控的逃生出口：用于“未说明”的可空字段，用于不适合的情况的一个 `unreadable` 枚举值或一个 `notes` 字段，以及在下游代码能够据此采取行动时的一个置信度字段。然后验证一切，并把失败的东西路由给一个人。

## 实现要点

- **在代码中定义模式，生成其余的东西。** 保持唯一的事实来源，并从它派生出供 API 使用的 JSON Schema、验证器和类型。
- **优先使用显式的 null，而不是可选字段。** 严格模式常常要求每一个属性都存在，而 `null` 迫使模型作出“未说明”的决定，而不是悄悄地丢掉一个键。
- **深思熟虑地安排字段的顺序。** 模型是按顺序生成字段的。如果你希望决定是在推理的基础上作出的，就把一个 `reasoning` 字段放在一个 `decision` 字段之前。
- **使用枚举和整数单位。** 枚举防止了编造出来的类别，而整数形式的最小货币单位避免了格式和舍入问题。
- **描述字段。** 模式中的 `description` 文本是提示的一部分；用它来说明单位、格式和边界情况的规则。
- **对模式进行版本管理。** 给它命名（`invoice_v3`），把版本与每一个结果一起存储，并像对待 API 变更那样对待模式的变更。下游的使用者会从[容错读取者](../容错读取者/)的习惯中获益。
- **用刁钻的输入进行测试。** 包括缺少字段的文档、多种币种、旋转了的扫描件，以及试图改变输出格式的对抗性文本。

## 已知应用

- OpenAI 的 Structured Outputs 功能接受一个 JSON Schema，并在严格模式下保证响应符合它。
- Anthropic 的 Claude API 提供了使用 JSON Schema 的结构化输出，以及带有输入模式的工具使用。
- 诸如 Outlines 之类的开源库为本地托管的模型实现了约束生成。
- 诸如 Instructor（Python）和 Vercel AI SDK（TypeScript）之类的库，用基于模式的解析和验证包装了模型调用。
- 诸如 llama.cpp 之类的推理服务器支持受文法约束的采样。

## 相关模式

- [工具使用](../工具使用/)：工具参数是面向一个行动、而不是一条数据记录的结构化输出。
- [护栏](../护栏/)：结构化输出保证形态；护栏检查内容和策略。
- [解析，而非验证](../解析-而非验证/)：在边界处把原始的模型文本转化为一个精确类型背后的原则。
- [少样本提示](../少样本提示/)：当 API 无法强制执行一种格式时，示例可以鼓励它。
- [思维链提示](../思维链提示/)：把推理放在答案之前，放在一个单独的字段或一个单独的步骤中。
- [容错读取者](../容错读取者/)：帮助使用者应对模式的演进。
- [输入验证](../输入验证/)：模型输出是下一个组件的不受信任输入，理应得到同样的对待。
- [契约式设计](../契约式设计/)：模式和语义检查构成了模型调用的后置条件。

## 参考文献与延伸阅读

- JSON Schema 规范与文档。<https://json-schema.org/>
- Tim Bray（编），“The JavaScript Object Notation (JSON) Data Interchange Format”，RFC 8259，IETF，2017 年。<https://www.rfc-editor.org/rfc/rfc8259>
- OpenAI，“Structured Outputs”，API 文档。<https://platform.openai.com/docs/guides/structured-outputs>
- OpenAI，“Introducing Structured Outputs in the API”，2024 年。<https://openai.com/index/introducing-structured-outputs-in-the-api/>
- Anthropic，“Structured outputs”，Claude 文档。<https://platform.claude.com/docs/en/build-with-claude/structured-outputs>
- Brandon T. Willard 和 Rémi Louf，“Efficient Guided Generation for Large Language Models”，2023 年。<https://arxiv.org/abs/2307.09702>
- Zhi Rui Tam 等，“Let Me Speak Freely? A Study on the Impact of Format Restrictions on Performance of Large Language Models”，2024 年。<https://arxiv.org/abs/2408.02442>
- Alexis King，“Parse, don't validate”，2019 年。<https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Zod 文档。<https://zod.dev/>
