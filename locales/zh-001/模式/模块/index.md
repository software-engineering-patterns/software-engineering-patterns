---
title: 模块
slug: 模块
category: domain-driven-design
kind: pattern
summary: 一个限界上下文之内由紧密相关的领域概念组成的命名分组，其选择方式使它的边界讲述了模型故事的一部分，并让分组之间的耦合保持很低。
aliases:
  - 包
  - Package
tags:
  - domain-driven-design
  - modularity
  - cohesion
  - code-organization
related:
  - 限界上下文
  - 通用语言
  - 聚合
  - 模块模式
  - 模块化单体
  - 高内聚
  - 低耦合
  - 无环依赖原则
---
# 模块

## 概要

在领域驱动设计中，模块把模型中在概念上属于一起的部分组合在一起，例如“开票”的聚合、值对象和服务，并给这个分组一个来自通用语言的名字。模块把一个单一的限界上下文划分为读者可以一次理解一个的章节。它们的边界是设计的一部分，所以它们应当得到与类同样的关注和重构。

## 别名

包（Package），这个名字来自 Eric Evans 当时所想到的 Java 结构。在 TypeScript 中，这个单位通常是一个带有 `index.ts` 入口点的目录，或者一个工作区包。这个条目讨论的是 DDD 的建模模式。面向对象的[模块模式](../模块模式/)条目讨论的是把状态和函数隐藏在一个小的导出 API 之后的代码层面惯用法，它起源于一种 JavaScript 闭包技巧；DDD 模块通常使用那种机制，但它们的目的是按照含义来划分一个模型。

## 意图

以比类更粗的粒度讲述模型的故事，使人们可以分块地理解一个大型模型，并使代码的物理结构遵循领域的概念结构，每一个模块内部高度内聚，而模块之间耦合很低。

## 问题

一个计费上下文从小处开始，每个技术角色一个文件夹：`entities/`、`services/`、`repositories/`、`events/`。两年之后，`entities/` 中有六十个文件。发票、贷项通知单、付款计划、催款函、税务规则和价目表按字母顺序并排放在一起。一位处理催款的开发者要打开五个文件夹才能跟踪一个概念。布局中没有任何东西说明催款依赖于开票，而反过来则不然，所以有人把一个催款辅助函数导入到了发票聚合之中，而现在这两者已经无法被单独理解或修改了。当团队想把收款拆分为它自己的服务时，没有人能说出接缝在哪里。

领域专家从来不按照“实体”和“服务”来组织他们的思考。他们谈论的是开票、收款和定价。代码已经丢失了他们用来描述全局的词汇。

## 背景与制约因素

- **认知的局限。** 人们一次只能在脑子里装下少数几个概念。一个由数百个类组成的模型需要一个更高层次的结构。
- **通用语言也有大词。** 专家为他们工作的各个领域命名，而那些名字应当出现在代码之中，如[通用语言](../通用语言/)中所述。
- **内聚与耦合。** [内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))关注的是一起变化的东西放在一起；[耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))关注的是一个部分需要了解另一个部分多少。好的模块会提高前者并降低后者。
- **技术分层也是真实存在的。** 持久化代码和领域代码应当保持分离，而这种压力会把人拉向按层进行组织。
- **边界会变得坚硬。** 一旦一条模块边界存在了，导入和团队习惯就会围绕着它积累起来。之后再重命名或拆分模块的代价很高，所以许多团队从来不这样做。
- **工具的默认设置。** 框架和生成器常常按技术类型搭建脚手架，这把团队推向了错误的方向。

## 解决方案

把一个限界上下文的领域层组织为以领域概念命名的模块。像选择类的边界一样选择模块的边界：围绕着那些内聚的、一起变化的、被专家一起讨论的概念。然后让每一个模块的接口都是经过深思熟虑的：

- **用通用语言为模块命名。** `invoicing`、`collections`、`pricing`，永远不要用 `utils` 或 `models`。
- **把一个聚合以及它所拥有的一切放在同一个模块中。** 把一个[聚合](../聚合/)拆分到多个模块中会隐藏它的一致性边界。
- **暴露一个小的公共表面。** 每一个模块都有一个入口点，它导出其他模块可以使用的东西。其他的一切都是内部的。
- **让依赖保持单向。** 安排模块，使依赖构成一个有向无环图，遵循[无环依赖原则](../无环依赖原则/)。如果两个模块需要彼此，边界很可能是错误的，或者应当用一个[领域事件](../领域事件/)来取代反向的调用。
- **在模块之内分层，而不是跨越模块分层。** 把一个概念的领域代码放在它的模块中；基础设施适配器可以存在于一个平行的结构中，或者模块的一个 `infrastructure` 子文件夹中，只要领域代码不依赖于它们。
- **随着模型的深化重构模块。** Evans 特别指出，模块往往会被冻结，而类则在演进。把一个误导性的模块名称或边界视为一个模型问题，并修复它。

参与者有**模块**本身、它们的**公共接口**、它们之间的**依赖**，以及让那些依赖保持诚实的**检查**（编译器设置、lint 规则、架构测试）。

一个模块不是一个[限界上下文](../限界上下文/)。一个限界上下文中的所有模块共享一个模型和一门通用语言；一个术语在这个上下文的每一个模块中都意味着同样的东西。当一个词开始在不同的模块中意味着不同的东西时，你找到的是一条限界上下文的边界，而不是一条模块边界。

## 结构

```mermaid
flowchart TB
    subgraph Billing["Billing bounded context"]
        Pricing["pricing<br/>PriceList, TaxRule"]
        Invoicing["invoicing<br/>Invoice, CreditNote"]
        Collections["collections<br/>PaymentPlan, DunningLetter"]
    end
    Invoicing --> Pricing
    Collections --> Invoicing
    Collections -.->|subscribes to InvoiceOverdue| Invoicing
```

计费上下文包含三个模块。`pricing` 是最稳定的，并且不依赖于任何其他东西。`invoicing` 使用定价来计算总额。`collections` 依赖于开票的公共接口，并对它的事件做出反应，但开票对收款一无所知。每一个箭头都只经过一个模块的公共入口点。

## 示例

计费上下文的文件布局，按领域概念组织：

```text
src/billing/
  pricing/
    index.ts            // public: PriceList, Money, TaxRule
    price-list.ts
    tax-rule.ts
  invoicing/
    index.ts            // public: Invoice, InvoiceId, InvoiceOverdue, InvoiceRepository
    invoice.ts
    invoice-number-sequence.ts   // internal
  collections/
    index.ts            // public: DunningPolicy, startDunning
    payment-plan.ts
    dunning-letter.ts
    dunning-policy.ts
```

`invoicing` 的入口点只导出其他模块应当使用的东西。它内部的编号序列没有被导出。

```typescript
// src/billing/invoicing/index.ts
export { Invoice, type InvoiceId } from "./invoice.js";
export type { InvoiceOverdue } from "./invoice.js";
export type { InvoiceRepository } from "./invoice.js";

// src/billing/invoicing/invoice.ts
import { type Money, addMoney } from "../pricing/index.js";
import { nextInvoiceNumber } from "./invoice-number-sequence.js";

export type InvoiceId = string & { readonly __brand: "InvoiceId" };

export interface InvoiceOverdue {
  type: "InvoiceOverdue";
  invoiceId: InvoiceId;
  customerId: string;
  amountDue: Money;
  daysOverdue: number;
}

export interface InvoiceRepository {
  findOverdue(asOf: Date): Promise<Invoice[]>;
}

export class Invoice {
  private constructor(
    readonly id: InvoiceId,
    readonly number: string,
    readonly customerId: string,
    readonly dueDate: Date,
    private readonly lineTotals: readonly Money[],
  ) {}

  static issue(id: InvoiceId, customerId: string, dueDate: Date, lineTotals: Money[]): Invoice {
    if (lineTotals.length === 0) throw new Error("An invoice needs at least one line");
    return new Invoice(id, nextInvoiceNumber(dueDate), customerId, dueDate, lineTotals);
  }

  get total(): Money {
    return this.lineTotals.reduce(addMoney);
  }

  overdueEvent(asOf: Date): InvoiceOverdue | undefined {
    const days = Math.floor((asOf.getTime() - this.dueDate.getTime()) / 86_400_000);
    if (days <= 0) return undefined;
    return { type: "InvoiceOverdue", invoiceId: this.id, customerId: this.customerId, amountDue: this.total, daysOverdue: days };
  }
}
```

`collections` 模块依赖于开票的公共接口，仅此而已。它自己的规则（何时发送哪一封信）保留在它的内部。

```typescript
// src/billing/collections/dunning-policy.ts
import type { InvoiceOverdue } from "../invoicing/index.js";

export type DunningStage = "friendly-reminder" | "formal-notice" | "final-demand";

export class DunningPolicy {
  constructor(private readonly thresholds = { formal: 14, final: 30 }) {}

  stageFor(event: InvoiceOverdue): DunningStage {
    if (event.daysOverdue >= this.thresholds.final) return "final-demand";
    if (event.daysOverdue >= this.thresholds.formal) return "formal-notice";
    return "friendly-reminder";
  }
}

// src/billing/collections/index.ts
export { DunningPolicy, type DunningStage } from "./dunning-policy.js";
```

除非有东西检查它们，否则约定会衰退。一个简短的架构测试与套件的其余部分一起运行，当一个模块导入了另一个模块的内部，或者一个依赖指向了错误的方向时，它就会失败。

```typescript
// test/architecture.test.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import assert from "node:assert/strict";
import { test } from "node:test";

const root = "src/billing";
const allowed: Record<string, string[]> = {
  pricing: [],
  invoicing: ["pricing"],
  collections: ["invoicing", "pricing"],
};

function* sourceFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* sourceFiles(path);
    else if (path.endsWith(".ts")) yield path;
  }
}

test("billing modules respect their boundaries", () => {
  const violations: string[] = [];
  for (const file of sourceFiles(root)) {
    const owner = relative(root, file).split(sep)[0]!;
    const source = readFileSync(file, "utf8");
    for (const [, target] of source.matchAll(/from\s+["']\.\.\/([^"']+)["']/g)) {
      const [module, ...rest] = target!.split("/");
      if (!module || module === owner) continue;
      if (!allowed[owner]?.includes(module)) violations.push(`${file}: ${owner} may not depend on ${module}`);
      if (rest.join("/") !== "index.js") violations.push(`${file}: import ${module} through its index.js only`);
    }
  }
  assert.deepEqual(violations, []);
});
```

这个测试有意地保持简单：它处理向上一层的相对导入，这正是模块之间互相引用的方式。拥有更大代码库的团队通常会改为求助于一个专门的工具。

## 何时使用

- 一个限界上下文已经增长到超出了一个人在一个单一的文件夹列表中能够浏览的范围，大约是几十个领域类型。
- 领域专家已经把他们的工作划分为命名的领域，而你希望代码反映那套词汇。
- 你正在为以后拆分一个系统做准备，并希望现在就让接缝变得可见并被强制执行，就像在一个[模块化单体](../模块化单体/)中那样。
- 好几位开发者或结对在同一个上下文中工作，并且不断地在同样的文件中发生冲突。
- 你希望新的团队成员按照概念而不是按照技术类型找到方向。

## 何时不使用

- 在一个只有少数几个类型的小上下文中。一个单一的文件夹比三个各有两个文件的文件夹更清晰。
- 作为一个限界上下文的替代品。如果同一个词在两个“模块”中意味着不同的东西，它们需要的是单独的模型，而不是单独的文件夹。
- 当分组纯粹是技术性的时候（所有的仓储放在一起，所有的 DTO 放在一起）。那是按层进行组织，这是一个与建模不同的关注点。
- 当你还无法为概念命名时。基于猜测的过早的模块边界会很快变得坚硬；等到模型稍微稳定下来再说。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 大型模型以命名的块的形式变得可以理解 | 过早选择的边界移动起来代价高昂 |
| 代码结构说的是通用语言 | 横切的变更会触及好几个模块 |
| 被强制执行的公共接口减少了意外的耦合 | 需要工具或测试来保持诚实 |
| 清晰的接缝让以后抽取为服务变得更容易 | 可能会被误认为是限界上下文，模糊了一条更重要的边界 |
| 当模块有负责者时，并行工作更容易 | 额外的入口点文件以及导入的纪律 |

核心矛盾在于稳定性与忠实性之间。一个模块结构只有在人们信任它时才有用，这主张让它保持稳定。但模型会随着时间而深化，而一个反映了去年的理解的模块布局现在会误导人。Evans 警告说，模块常常被视为固定的，而其中的类却在自由地演进。把模块重构视为正常的模型重构：小的、频繁的、由洞察驱动的，并且有检查在位，使一次重命名不会悄无声息地破坏边界。

## 实现要点

- **模块、限界上下文还是服务？** 模块划分一个模型。一个[限界上下文](../限界上下文/)是模型之间的一条边界。一个服务是一个部署单元。一个限界上下文常常包含好几个模块；一个[模块化单体](../模块化单体/)常常包含好几个限界上下文，每一个都由模块组成。
- **按功能打包，而不是按层打包。** 按领域概念分组常常被称为“按功能打包”。在一个模块之内，你仍然可以把领域、应用和基础设施代码分离开来。
- **使用语言的可见性特性。** TypeScript 没有包级私有的可见性，所以要依靠入口点文件、工作区包的 `package.json` 中的 `exports` 字段，以及 lint 或架构检查。Java 有包级私有的可见性以及 Java 平台模块系统；.NET 有 `internal` 和单独的程序集。
- **注意包原则。** Robert C. Martin 的[共同闭包原则](../共同闭包原则/)（把一起变化的东西组合在一起）和[稳定依赖原则](../稳定依赖原则/)（朝着稳定的方向依赖）为在哪里划线以及箭头应当指向哪个方向提供了具体的指导。
- **用事件处理反向依赖。** 当一个上游模块必须触发下游的某件事时，发布一个下游模块订阅的[领域事件](../领域事件/)，而不是导入下游的代码。
- **共享的类型。** 诸如 `Money` 之类真正共享的值类型属于最稳定的模块（这里是 `pricing`），或者属于一个不依赖于任何东西的小的共享模块。

## 已知应用

- Spring Modulith 把应用程序主包的每一个直接子包都视为一个应用模块，验证模块只使用彼此的公共 API，并记录模块结构。
- ArchUnit 让 Java 团队可以把模块和层的依赖规则表达为单元测试。
- Nx 构建系统提供了一条 `enforce-module-boundaries` lint 规则，而 dependency-cruiser 在 JavaScript 和 TypeScript 代码库中验证导入规则。
- 在 Java 9 中引入的 Java 平台模块系统让一个模块可以声明它导出哪些包，以及它需要哪些模块。

## 相关模式

- [限界上下文](../限界上下文/)：模型之间更大的边界；模块细分一个上下文。
- [通用语言](../通用语言/)：模块名称的来源。
- [聚合](../聚合/)：永远不应当被拆分到多个模块中的单位。
- [模块模式](../模块模式/)：同名的代码层面封装惯用法；DDD 模块使用它，但按照领域含义选择它们的边界。
- [模块化单体](../模块化单体/)：一种在整个应用程序的规模上应用模块化边界的架构。
- [高内聚](../高内聚/)和[低耦合](../低耦合/)：好的模块边界所最大化和最小化的品质。
- [无环依赖原则](../无环依赖原则/)：让模块依赖图保持无环。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 5 章“A Model Expressed in Software”，“Modules (a.k.a. Packages)”一节。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference: Definitions and Pattern Summaries*，Dog Ear Publishing，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年，第 9 章“Modules”。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年。介绍了组件的内聚和耦合原则。<https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- David L. Parnas，“On the Criteria to Be Used in Decomposing Systems into Modules”，*Communications of the ACM*，15(12)，1972 年。<https://doi.org/10.1145/361598.361623>
- Spring Modulith 参考文档。<https://docs.spring.io/spring-modulith/reference/>
- Wikipedia，“Modular programming”。<https://en.wikipedia.org/wiki/Modular_programming>
- Wikipedia，“Package principles”。<https://en.wikipedia.org/wiki/Package_principles>
