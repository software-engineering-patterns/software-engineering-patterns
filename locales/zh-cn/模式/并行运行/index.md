---
title: 并行运行
slug: 并行运行
category: microservices
kind: pattern
summary: 在真实的生产请求上并排运行旧的和新的实现，继续提供旧的结果，并比较两者，以便在切换之前证明新的实现是正确的。
aliases:
  - 影子比较
  - Scientist 实验
  - Shadow Comparison
  - Scientist Experiment
tags:
  - migration
  - testing-in-production
  - verification
  - microservices
  - refactoring
related:
  - 抽象分支
  - 绞杀者无花果应用
  - 流量镜像
  - 暗发布
  - 金丝雀发布
  - 功能开关
  - 特征测试
  - a-b-测试
---
# 并行运行

## 概要

一次并行运行把同样的真实输入同时发送给现有的实现和它的替代品，把现有实现的答案返回给调用方，并记录两个答案是否一致。你在真实的生产流量上（带着它所有的古怪数据和边缘情况）了解新代码的表现，而用户完全看不到任何变化。一旦不再出现不匹配，你就带着证据而不是希望进行切换。

## 别名

影子比较（Shadow comparison）。GitHub 的 Scientist 库把一次并行运行称为一个“实验”（experiment），把旧的代码称为“对照”（control），把新的代码称为“候选”（candidate），而这套词汇已经广泛传播开来。这个思想远比微服务古老：会计师和信息系统团队在替换工资或账本系统时，长期以来一直在实践[并行运行](https://en.wikipedia.org/wiki/Parallel_running)。

## 意图

在任何用户依赖于新的实现之前，在真实的生产条件下验证它产生的结果与它所替代的实现相同（或者其差异是可以接受的）。

## 问题

你的开票逻辑存在于一个十年历史的单体中。它计算行合计、折扣、周期中途变更套餐时的按比例计费、抵扣以及舍入。你正在把它移到一个新的计费服务中。新的代码有很好的单元测试，而这些测试都通过了。你仍然不信任它。

原因在于，旧的代码编码了十年来没有人写下来的决策。一个区域的客户会得到一条来自 2017 年一次缺陷修复的舍入规则。从一家被收购的公司迁移过来的账户带着一种新服务从未见过的格式的折扣码。闰日的按比例计费以一种财务团队所依赖的方式表现。你的测试套件覆盖的是你想到的情况；生产环境中存在的是你没有想到的情况。正如 GitHub 的工程师在重写他们的权限系统时所说的那样，有缺陷的软件随着时间的推移会产生有缺陷的数据，而建立在干净的测试夹具之上的测试不会触及它们。

像一次[金丝雀发布](../金丝雀发布/)那样为一小部分客户启用新服务，意味着在你发现问题之前，有些真实的发票就已经是错误的了。对于发票来说，一个错误的答案就是一张支持工单、一次退款或者一个合规问题。你需要在没有任何人收到它们的情况下，看到新服务在真实数据上的答案。

## 背景与制约因素

- **正确性比推出速度更重要。** 金钱、权限和合规方面的计算不能只是“大致正确”。
- **测试无法覆盖现实。** 遗留的行为就是事实上的规范，而没有人能把它全部列举出来。
- **生产数据是混乱的。** 真实的输入包含着没有任何测试夹具能够复现的历史异常。
- **用户绝不能察觉。** 在验证期间，来自新代码的延迟、错误和副作用绝不能到达用户。
- **把所有东西运行两次会耗费容量。** 让每一个请求的工作量都翻倍可能是负担不起的。
- **有些差异是预期之中的。** 时间戳、生成的标识符以及已修复的缺陷会有所不同，而比较必须容忍它们，同时不隐藏真正的缺陷。

## 解决方案

为同一个输入调用两个实现。把旧的实现当作事实来源：它的结果就是你返回的结果，它的错误就是你抛出的错误。在一旁运行新的实现，捕获它抛出的一切，给它一个严格的时间预算，并把它的结果与旧的结果进行比较。发布结果（匹配、不匹配、候选错误、候选超时），连同足够用于调查的上下文。

参与者有：

- **调用方**：需要一个结果的代码。它只看到对照的结果。
- **对照**：现有的、受信任的实现。
- **候选**：正在被评估的新实现。它的结果永远不会被返回，它的失败也永远不会传播出去。
- **比较器**：决定两个结果是否等价。它会规范化或忽略那些预期会不同的字段，并在它们不匹配时精确地报告有什么不同。
- **报告器**：记录结果、耗时和不匹配的细节，通常是指标加上采样的日志。
- **采样器**：决定哪些请求会被并行运行，使额外的负载保持在预算之内。

大多数并行运行都位于一个[抽象分支](../抽象分支/)接缝后面：抽象已经给了你一个可以调用两个实现的地方，而并行运行是同一个接口的第三个实现，它包装了另外两个实现。Newman 把这种组合称为“验证式抽象分支”。

并行运行常常与目录中的相邻模式相混淆。[流量镜像](../流量镜像/)在基础设施层面把请求复制到第二个部署，并丢弃其响应；它可以为一个候选提供输入，但它本身不做任何比较。一次[暗发布](../暗发布/)在生产环境中运行新的功能，同时对用户隐藏它，通常是为了测试负载，而不是为了证明与一个旧实现的等价性。一次[金丝雀发布](../金丝雀发布/)把新版本的真实答案提供给一部分用户。[a-b-测试](../a-b-测试/)刻意地提供不同的行为来比较业务结果。并行运行是那个目的在于比较两个实现对同样输入的答案、而用户只看到旧答案的模式。

## 结构

```mermaid
sequenceDiagram
    participant Caller
    participant Run as ParallelRun
    participant Control as Legacy invoicing
    participant Candidate as Billing service
    participant Reporter
    Caller->>Run: calculateInvoice(account, period)
    par
        Run->>Control: calculate
        Control-->>Run: control result
    and
        Run->>Candidate: calculate (with timeout)
        Candidate-->>Run: candidate result or error
    end
    Run-->>Caller: control result
    Run->>Reporter: match, mismatch, error, or timeout
```

调用方请求一张发票。并行运行同时启动两个实现，所以候选不会增加延迟，除非它是两者中较慢的那个，而即使如此，对照的结果也会在它准备好时立即返回。比较和报告发生在调用方的路径之外。调用方无法察觉发生过一次实验。

## 示例

下面的通用实验运行器把对照当作权威，把候选隔离在一个超时和一个 `try`/`catch` 后面，对流量进行采样，并异步地进行报告。

```typescript
// experiments/parallel-run.ts
export type Outcome =
  | { kind: "match" }
  | { kind: "mismatch"; differences: string[] }
  | { kind: "candidate-error"; message: string }
  | { kind: "candidate-timeout" }
  | { kind: "control-error" };

export interface ExperimentReport {
  experiment: string;
  outcome: Outcome;
  controlMs: number;
  candidateMs: number | null;
  context: Record<string, string>;
}

export interface ParallelRunOptions<TInput, TResult> {
  name: string;
  control: (input: TInput) => Promise<TResult>;
  candidate: (input: TInput, signal: AbortSignal) => Promise<TResult>;
  compare: (control: TResult, candidate: TResult) => string[]; // empty means equivalent
  context: (input: TInput) => Record<string, string>;
  report: (report: ExperimentReport) => void;
  sampleRate: number;        // 0..1
  candidateTimeoutMs: number;
  random?: () => number;     // injectable for tests
}

type CandidateResult<T> =
  | { ok: true; value: T; ms: number }
  | { ok: false; timedOut: boolean; message: string; ms: number };

export class ParallelRun<TInput, TResult> {
  constructor(private readonly options: ParallelRunOptions<TInput, TResult>) {}

  async run(input: TInput): Promise<TResult> {
    const random = this.options.random ?? Math.random;
    if (random() >= this.options.sampleRate) return this.options.control(input);

    const candidate = this.runCandidate(input); // never rejects
    const started = performance.now();
    try {
      const controlResult = await this.options.control(input);
      const controlMs = performance.now() - started;
      void candidate.then((c) => this.publish(input, controlResult, controlMs, c));
      return controlResult;
    } catch (error) {
      void candidate.then((c) =>
        this.send(input, { kind: "control-error" }, performance.now() - started, c.ms),
      );
      throw error; // the control's failure is the caller's failure, exactly as before
    }
  }

  private async runCandidate(input: TInput): Promise<CandidateResult<TResult>> {
    const started = performance.now();
    const signal = AbortSignal.timeout(this.options.candidateTimeoutMs);
    try {
      const value = await this.options.candidate(input, signal);
      return { ok: true, value, ms: performance.now() - started };
    } catch (error) {
      return {
        ok: false,
        timedOut: signal.aborted,
        message: error instanceof Error ? error.message : String(error),
        ms: performance.now() - started,
      };
    }
  }

  private publish(input: TInput, control: TResult, controlMs: number, c: CandidateResult<TResult>): void {
    let outcome: Outcome;
    if (!c.ok) {
      outcome = c.timedOut ? { kind: "candidate-timeout" } : { kind: "candidate-error", message: c.message };
    } else {
      try {
        const differences = this.options.compare(control, c.value);
        outcome = differences.length === 0 ? { kind: "match" } : { kind: "mismatch", differences };
      } catch (error) {
        outcome = { kind: "candidate-error", message: `comparator failed: ${String(error)}` };
      }
    }
    this.send(input, outcome, controlMs, c.ms);
  }

  private send(input: TInput, outcome: Outcome, controlMs: number, candidateMs: number | null): void {
    try {
      this.options.report({
        experiment: this.options.name,
        outcome,
        controlMs,
        candidateMs,
        context: this.options.context(input),
      });
    } catch {
      // Reporting must never affect the caller.
    }
  }
}
```

下面是把它接入开票流程的方式。比较器忽略那些预期会不同的字段（生成的发票 ID、时间戳），并以整数分为单位比较金额，使浮点数的噪声无法产生虚假的不匹配。

```typescript
// billing/invoice-experiment.ts
import { ParallelRun } from "../experiments/parallel-run.js";

interface InvoiceRequest { accountId: string; periodStart: string; periodEnd: string }
interface InvoiceLine { code: string; description: string; amountCents: number }
interface Invoice {
  invoiceId: string;
  generatedAt: string;
  currency: string;
  lines: InvoiceLine[];
  totalCents: number;
}

function compareInvoices(control: Invoice, candidate: Invoice): string[] {
  const differences: string[] = [];
  if (control.currency !== candidate.currency) {
    differences.push(`currency: ${control.currency} vs ${candidate.currency}`);
  }
  if (control.totalCents !== candidate.totalCents) {
    differences.push(`totalCents: ${control.totalCents} vs ${candidate.totalCents}`);
  }
  const byCode = new Map(candidate.lines.map((l) => [l.code, l]));
  for (const line of control.lines) {
    const other = byCode.get(line.code);
    if (!other) differences.push(`line ${line.code}: missing in candidate`);
    else if (other.amountCents !== line.amountCents) {
      differences.push(`line ${line.code}: ${line.amountCents} vs ${other.amountCents}`);
    }
    byCode.delete(line.code);
  }
  for (const extra of byCode.keys()) differences.push(`line ${extra}: only in candidate`);
  return differences; // invoiceId, generatedAt, and descriptions are deliberately ignored
}

const invoiceExperiment = new ParallelRun<InvoiceRequest, Invoice>({
  name: "invoice-calculation-v2",
  control: (req) => legacyInvoicing.calculate(req),
  candidate: async (req, signal) => {
    const response = await fetch("http://billing.internal/v1/invoices/preview", {
      method: "POST", // a preview endpoint: computes, persists nothing
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
      signal,
    });
    if (!response.ok) throw new Error(`billing preview returned ${response.status}`);
    return (await response.json()) as Invoice;
  },
  compare: compareInvoices,
  context: (req) => ({ accountId: req.accountId, period: `${req.periodStart}..${req.periodEnd}` }),
  report: (r) => {
    metrics.increment(`experiment.${r.experiment}.${r.outcome.kind}`);
    if (r.outcome.kind !== "match") logger.warn("invoice experiment", r);
  },
  sampleRate: 0.25,
  candidateTimeoutMs: 800,
});

export async function calculateInvoice(req: InvoiceRequest): Promise<Invoice> {
  return invoiceExperiment.run(req);
}

declare const legacyInvoicing: { calculate(req: InvoiceRequest): Promise<Invoice> };
declare const metrics: { increment(name: string): void };
declare const logger: { warn(message: string, data: unknown): void };
```

候选调用一个计算发票但不保存它的预览端点。这是这里唯一最重要的设计决策：如果候选写入了发票或对卡片进行了扣款，这个实验就会向客户重复计费。当不匹配率保持为零足够长的时间之后（比如说，两个完整的计费周期，使月度和年度套餐都能出现），你把 `invoiceExperiment.run` 替换为对计费服务的直接调用，并把遗留路径保留在一个[功能开关](../功能开关/)后面，以便快速回滚。

## 何时使用

- 你正在替换其输出可以被直接比较的逻辑：计算、定价、权限、搜索排序、数据转换、查询结果。
- 遗留的行为才是真正的规范，并且没有被很好地记录下来。
- 生产环境中的一个错误答案代价足够高，以至于你希望在任何用户看到新的结果之前就得到证明。
- 你可以让候选没有副作用，或者把它的副作用指向一个无害的目的地。
- 你有能力把一部分请求样本运行两次。

## 何时不使用

- 这个操作主要是一个副作用（发送一封电子邮件、对一张卡片进行扣款、发布一个订单），而你无法为候选打桩或重定向那个副作用。
- 新的实现本来就打算表现得不同，例如一个重新设计的推荐算法。改为使用[a-b-测试](../a-b-测试/)来比较结果。
- 结果天生就是不确定的（随机采样、每毫秒都在变化的实时价格），而你无法为比较而规范化它们。
- 额外的负载会伤害一个共享的依赖，例如一个被两个实现都大量读取的数据库。
- 变更很小，并且被测试很好地覆盖了，所以实验的代价会超过它所揭示的东西。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在真实的生产数据和真实的边缘情况上验证新代码 | 把工作运行两次，增加了负载和成本 |
| 在验证期间用户看不到行为上的任何变化 | 如果没有被隔离，候选中的副作用可能会造成真正的损害 |
| 为切换决策产生可度量的证据（不匹配率、延迟） | 比较器需要真正的精力，并且如果忽略得太多可能会隐藏缺陷 |
| 揭示了测试所遗漏的、未被记录的遗留行为 | 被记录的不匹配可能包含需要保护的敏感数据 |
| 在真实负载下度量候选的性能 | 在关键路径上增加了本身必须是健壮的代码 |

核心矛盾在于保真度与安全性之间。候选越接近真实的生产路径（真实的数据、真实的依赖、真实的写入）运行，你学到的就越多，它可能造成的伤害也越大。解决这个矛盾的方法是：让候选保持只读或者指向影子资源，进行采样，并让实验包装器防御性强到候选中的任何异常、超时或报告失败都永远无法到达调用方。

## 实现要点

- **在验证期间永远不要返回候选的结果。** 一旦你这样做了，你运行的就是一次金丝雀，而不是一次并行运行。
- **隔离副作用。** 使用预览或演练端点，写入影子表，或者为诸如电子邮件之类的出站副作用注入一个记录用的桩。Newman 建议使用间谍（spy）来检查候选本来会产生正确的副作用，而不真正执行它。
- **为候选设定预算。** 给它一个比你的服务自身的延迟目标更短的超时，并对一部分请求而不是全部请求进行采样。
- **仔细地编写比较器。** 规范化预期会不同的东西（标识符、时间戳、无序集合的顺序），并精确地比较其他一切。报告哪些字段不同，而不仅仅是它们不同。
- **按类别对不匹配进行分类处理。** 按差异类型对它们进行分组。常常一个根本原因就能解释数千个不匹配；有时，出错的是旧系统，而由财务或产品负责人决定保留哪种行为。
- **注意隐私。** 不匹配日志包含生产数据。对个人字段进行编辑或令牌化，并应用与源数据相同的保留规则。
- **运行足够长的时间以看到各种周期。** 月度作业、季度末以及夏令时变化只有在实验跨越它们时才会出现。
- **存在离线的变体。** 对于批处理系统，你可以在昨天的输入上运行新的流水线并对输出进行差异比较，这完全避免了延迟方面的顾虑。

## 已知应用

- GitHub 构建了 Scientist（一个 Ruby 库）来重写它的仓库权限代码，并在 2016 年把它开源。它后来在“Move Fast and Fix Things”中描述了使用 Scientist 把合并提交的创建迁移到 libgit2。
- Scientist 已经被移植到其他语言，包括用于 .NET 的 Scientist.NET。
- Twitter 发布了 Diffy，一个把同一个请求发送给一个候选和主实现的两个实例的工具，使它可以在报告差异之前过滤掉不确定性的噪声。它现在作为 Open Diffy 项目进行维护。
- 几十年来，财务和工资系统的转换一直使用并行运行，在停用旧系统之前并排运营新旧系统并核对输出。

## 相关模式

- [抽象分支](../抽象分支/)：提供了一次并行运行通常所在的接缝，以及执行最终切换的开关。
- [绞杀者无花果应用](../绞杀者无花果应用/)：一块一块地迁移功能；一次并行运行在每一块被切换之前验证它。
- [流量镜像](../流量镜像/)：在网络层复制请求并丢弃副本的响应；对于为一个候选提供输入很有用，但对正确性不发一言。
- [暗发布](../暗发布/)：在生产环境中运行隐藏的功能，通常是为了测试容量而不是等价性。
- [金丝雀发布](../金丝雀发布/)：一次并行运行之后的那一步，此时一部分用户开始接收新的答案。
- [功能开关](../功能开关/)：开启和关闭实验，并执行最终的切换。
- [特征测试](../特征测试/)：在离线状态下用记录下来的示例固定遗留行为；一次并行运行针对实时流量做同样的事情。
- [a-b-测试](../a-b-测试/)：按业务结果比较刻意不同的行为，这是相反的目标。

## 参考文献与延伸阅读

- Sam Newman，*Monolith to Microservices*，O'Reilly Media，2019 年，第 3 章（并行运行模式，以及“验证式抽象分支”变体）。<https://samnewman.io/books/monolith-to-microservices/>
- Jesse Toth，“Scientist: Measure Twice, Cut Once”，The GitHub Blog，2016 年。<https://github.blog/2016-02-03-scientist/>
- Vicent Martí，“Move Fast and Fix Things”，The GitHub Blog，2015 年。<https://github.blog/2015-12-15-move-fast/>
- GitHub，Scientist 源代码仓库及文档。<https://github.com/github/scientist>
- Scientist.NET 源代码仓库。<https://github.com/scientistproject/Scientist.net>
- Open Diffy 源代码仓库。<https://github.com/opendiffy/diffy>
- Martin Fowler，“BranchByAbstraction”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/BranchByAbstraction.html>
- Microsoft，“Strangler Fig pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>
- Wikipedia，“Parallel running”。<https://en.wikipedia.org/wiki/Parallel_running>
