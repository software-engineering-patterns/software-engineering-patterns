---
title: 共同复用原则
slug: 共同复用原则
category: principles
kind: principle
summary: 不要强迫一个组件的用户依赖于他们不需要的东西；一起被复用的类属于一起，其余的则属于别处。
aliases:
  - CRP
tags:
  - package-design
  - component-design
  - reuse
  - dependencies
related:
  - 接口隔离原则
  - 共同闭包原则
  - 复用发布等价原则
  - 依赖地狱
  - 无环依赖原则
  - 上帝对象
  - 低耦合
---
# 共同复用原则

## 概要

共同复用原则（CRP，Common Reuse Principle）说的是，一个组件应当只包含它的用户倾向于一起使用的东西。如果你为了一个函数而依赖于一个组件，那么你就依赖于它的全部：你会收到它的发布，在它变化时重新构建，引入它的传递性依赖，并继承它的缺陷和漏洞。CRP 要求你把那些不会被一起复用的类分开，使任何消费者都不必为它从不调用的代码付出代价。

## 表述

Robert C. Martin 在 *Clean Architecture* 中的表述是：“不要强迫一个组件的用户依赖于他们不需要的东西。”

他较早在 *Agile Software Development: Principles, Patterns, and Practices* 中的表述说的是正面：一个包中的类是一起被复用的，如果你复用了一个包中的某一个类，你就复用了它们全部。

因此，CRP 既是关于哪些类应当共享一个组件的陈述，同样也是关于哪些类*不*应当共享一个组件的陈述。彼此紧密绑定的类（一个集合及其迭代器、一个聚合及其值类型）属于一起。仅仅共享一个主题的类，例如“工具类”，则不属于一起。

## 起源

Martin 在他 1996 年 *C++ Report* 的专栏文章“Granularity”中引入了 CRP，与之一起的是[复用发布等价原则](../复用发布等价原则/)和[共同闭包原则](../共同闭包原则/)。这三条是组件[内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))原则，被收录在他 2002 年的书中，并在 *Clean Architecture*（2017 年）中针对组件进行了重新表述。

Martin 把 CRP 描述为[接口隔离原则](../接口隔离原则/)（ISP）的通用版本。ISP 说一个客户端不应当依赖于它不使用的方法；CRP 说一个客户端不应当依赖于它不使用的类（或整个模块）。两者都建立在同一个观察之上：对任何东西的依赖都是对它全部的依赖，因为对任何一部分的修改都可能迫使你重新编译、重新测试或重新部署。

## 解释

当你的服务依赖于一个组件时，有三样东西会从那个组件流向你：

- **发布。** 每一个新版本对你来说都是一个决定：升级、测试、部署，或者落后。如果这个组件捆绑了十样不相关的东西，你就会因为你并不使用的九样东西的改动而收到发布。
- **传递性依赖。** 这个组件导入的任何东西，你都会导入。一个紧挨着 PDF 渲染器的小辅助函数，会把渲染器、它的字体以及它的原生绑定拖进你的构建。[依赖地狱](../依赖地狱/)通常就是这样开始的。
- **风险。** 这个组件任何部分中的一个漏洞，都是针对你的服务的一项发现。安全扫描器并不知道你只调用了 `formatMoney`。

在浏览器代码中还有第四样：打包体积。当一个库是为此而编写时，摇树优化会有所帮助，但有副作用的模块、重新导出所有东西的桶文件，以及 CommonJS 包，常常会让它失效。

CRP 的处方是沿着消费者的界线拆分组件。问一问：每一个消费者使用哪些类？如果消费者聚成了使用互不相交部分的若干簇，那么每一簇都暗示着一个组件。

通常的罪魁祸首是“common”、“shared”或“utils”包。它一开始很小，然后通过不断堆积而增长，因为把一个辅助函数加到那里是共享它的最容易的方式。两年之后，它包含了日期格式化、一个 HTTP 客户端包装器、一个特性开关读取器、PDF 生成和一个 S3 上传器，而公司里的每一个服务都依赖于它。它是[上帝对象](../上帝对象/)在组件层面上的近亲。

CRP 倾向于小的组件。这让它与 REP（为了减少开销而偏爱更少、更大的发布单元）和 CCP（偏爱把一起变化的东西组合在一起，而不管谁在使用它们）都存在矛盾。Martin 的建议是，这种平衡会在项目的生命周期中发生变化：在早期，可开发性最重要，CCP 占主导；随着其他团队开始复用这些代码，CRP 的分量就会增加。

## 示例

一家商店的平台团队拥有 `@shop/common`。有六个服务依赖于它。在拆分它之前，团队想要得到关于谁在使用什么的数据，于是他们用 TypeScript 编译器 API 写了一个小分析器，记录每一个消费者从这个包中取用了哪些具名导入。

```typescript
// tools/import-usage.ts
import { readFile } from "node:fs/promises";
import ts from "typescript";

export async function namedImportsFrom(files: readonly string[], packageName: string): Promise<Set<string>> {
  const used = new Set<string>();
  for (const file of files) {
    const source = ts.createSourceFile(file, await readFile(file, "utf8"), ts.ScriptTarget.ES2022, true);
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
      const specifier = statement.moduleSpecifier.text;
      if (specifier !== packageName && !specifier.startsWith(`${packageName}/`)) continue;
      const bindings = statement.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) used.add((element.propertyName ?? element.name).text);
      } else if (bindings && ts.isNamespaceImport(bindings)) {
        used.add("*"); // namespace import: cannot tell, assume everything
      }
    }
  }
  return used;
}

export interface UsageReport { consumer: string; used: string[]; unusedShare: number }

export function report(exported: readonly string[], usage: ReadonlyMap<string, Set<string>>): UsageReport[] {
  return [...usage].map(([consumer, used]) => {
    const names = used.has("*") ? [...exported] : exported.filter((e) => used.has(e));
    return { consumer, used: names, unusedShare: 1 - names.length / exported.length };
  });
}
```

在六个服务上运行它，得出了一幅清晰的图景：

```typescript
const exported = ["Money", "formatMoney", "parseMoney", "renderInvoicePdf", "uploadToBucket", "isFeatureEnabled", "retry"];

const usage = new Map<string, Set<string>>([
  ["checkout", new Set(["Money", "formatMoney", "retry", "isFeatureEnabled"])],
  ["catalog", new Set(["Money", "formatMoney"])],
  ["invoicing", new Set(["Money", "formatMoney", "renderInvoicePdf", "uploadToBucket"])],
  ["search", new Set(["isFeatureEnabled", "retry"])],
]);

for (const r of report(exported, usage)) {
  console.log(`${r.consumer}: uses ${r.used.length} of ${exported.length} (${Math.round(r.unusedShare * 100)}% unused)`);
}
// checkout: uses 4 of 7 (43% unused)
// catalog: uses 2 of 7 (71% unused)
// invoicing: uses 4 of 7 (43% unused)
// search: uses 2 of 7 (71% unused)
```

商品目录服务只使用货币类型，却在它的容器镜像中带上了 PDF 渲染器及其原生字体依赖，并且在上个季度因为发票版式的修复而被重新部署了三次。簇是显而易见的：货币（几乎所有人都在用）、弹性和开关（后端服务在用），以及文档（只有开票在用）。团队据此进行了拆分。

```typescript
// @shop/money: tiny, stable, used everywhere
export interface Money { readonly amountMinor: number; readonly currency: string }

export function formatMoney(money: Money, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: money.currency }).format(money.amountMinor / 100);
}

// @shop/documents: heavy dependencies, used by invoicing only
import type { Money } from "@shop/money";
import { formatMoney } from "@shop/money";

export interface InvoiceLine { description: string; quantity: number; unitPrice: Money }

export async function renderInvoicePdf(invoiceNumber: string, lines: readonly InvoiceLine[]): Promise<Uint8Array> {
  const rows = lines.map((l) => `${l.quantity} x ${l.description} @ ${formatMoney(l.unitPrice)}`);
  return renderPdf({ title: `Invoice ${invoiceNumber}`, rows }); // wraps the PDF engine
}

declare function renderPdf(doc: { title: string; rows: string[] }): Promise<Uint8Array>;

// catalog service: now depends on @shop/money only
import { formatMoney } from "@shop/money";

export function priceLabel(amountMinor: number): string {
  return formatMoney({ amountMinor, currency: "USD" });
}
```

商品目录服务现在只有一个很少变化的小依赖。发票版式的修复只会发布 `@shop/documents`，而不会触及任何其他人。`Money` 类型和它的格式化留在了一起，因为每一个使用其中之一的消费者都会使用另一个。

## 何时使用

- 一个共享的包被好几个团队或服务所消费，而它们各自使用它的不同切片。
- 消费者抱怨由他们并不关心的改动所触发的升级、重新构建或重新部署。
- 一个轻量级的消费者通过一个共享的包引入了沉重的传递性依赖（原生模块、大型 SDK）。
- 安全扫描标记出了一个依赖中那些服务从未调用的部分里的漏洞。
- 你向外部用户发布一个库，而他们看重小而聚焦的依赖和小的打包体积。

## 何时不使用

- 在一个作为一个单元被构建和发布的可部署单元内部，在那里对一个你不使用的模块的依赖，在发布时不会带来任何代价。
- 当拆分会把那些总是一起变化的类分开时；在代码还年轻、主要是在被修改的时候，[共同闭包原则](../共同闭包原则/)通常应当胜出。
- 当许多小包的发布开销超过了不需要的代码的代价时（例如，一个还无法把发布自动化的团队）。
- 当摇树优化和子路径导出已经给了消费者所需要的隔离，而无需单独的发布单元时。有时，更廉价的修复办法是在一个包中增加 `"exports"` 条目，而不是拆成五个包。

## 应用该原则

1. **收集使用数据。** 像示例中那样扫描消费者的导入，或者使用你的构建工具的模块图。记录每一个消费者使用了哪些部分。
2. **找出簇。** 把那些几乎总是被一起使用的导出归为一组。被一个消费者使用、而其他消费者从不触碰的导出，是移出去的候选。
3. **看一看传递性的分量。** 即使是一个大小相当的簇，如果它带来了沉重的依赖，也值得拥有它自己的组件。
4. **进行拆分，并让旧的包暂时作为一个外观保留下来。** 在旧的包中重新导出新包中的东西，并把它标记为弃用，使消费者可以按照自己的时间表进行迁移。这尊重了[复用发布等价原则](../复用发布等价原则/)。
5. **检查依赖图。** 新的组件不得形成环（参见[无环依赖原则](../无环依赖原则/)）。共享的类型通常放进最稳定、最小的包中，而更重的包依赖于它。
6. **停止往“common”里添加东西。** 把新的共享代码放进一个以它所做的事情命名的组件中。像 `money` 或 `documents` 这样的名字，比 `utils` 更能抵抗堆积。

## 误用与局限

走到极端，CRP 会产生一个函数一个包的局面。2016 年的 left-pad 事件，即移除一个只有十一行的 npm 包就破坏了整个 JavaScript 生态系统中的构建，展示了一张由非常小的部分组成的依赖图的代价：每一个包都是一次发布、一位维护者和一项供应链风险。小是好的；微小到显微镜级别则不然。

CRP 也看不到未来。一个今天只使用货币类型的消费者，下个季度可能就需要文档。这没有问题：依赖于两个组件很容易。错误在于“以防万一”而把所有东西都放在一起。

最后，“一起被使用”并不等同于“相关”。两个辅助函数可能都与日期有关，却拥有完全不同的消费者。CRP 关心的是使用，而不是主题，这就是为什么像“date-utils”这样以主题命名的大杂烩仍然可能违反它。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消费者只会收到影响他们的发布 | 更多的组件，每一个都有发布和维护的开销 |
| 更小的传递性依赖树、镜像和打包体积 | 单个特性可能需要在好几个小组件中进行修改 |
| 更小的攻击面，更少无关的漏洞发现 | 需要使用数据，并需要定期重新审视 |
| 更清晰的组件名称和用途 | 做过头时，会导致一张由微小的包组成的脆弱的依赖图 |

核心矛盾同样在于复用一个组件的人与修改它的人之间。CRP 保护消费者免受他们不使用的代码的影响；共同闭包原则保护维护者，使一次改动不会被分散到许多地方。一条好的组件边界是两个群体都能接受的边界，而它所在的位置会随着消费者数量的增长而移动。

## 相关模式

- [接口隔离原则](../接口隔离原则/)：针对一个接口上的方法的同一个思想；CRP 把它应用于整个组件。
- [共同闭包原则](../共同闭包原则/)：相对立的力量，把一起变化的代码拉进一个组件。
- [复用发布等价原则](../复用发布等价原则/)：第三条内聚原则，它让每一个组件都成为一个标注版本的发布单元。
- [依赖地狱](../依赖地狱/)：忽视 CRP（臃肿的传递性依赖树）以及过度应用它（太多微小的包）的常见结果。
- [无环依赖原则](../无环依赖原则/)：拆分组件不得造成环。
- [上帝对象](../上帝对象/)：一个不断增长的“common”包在类层面上的类比。
- [低耦合](../低耦合/)：CRP 在组件层面上所服务的更宽泛的目标。

## 参考文献与延伸阅读

- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年，第 13 章“Component Cohesion”。<https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。<https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin，“Granularity”，*C++ Report*，1996 年 11-12 月。
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google*，O'Reilly，2020 年，第 21 章“Dependency Management”。
- TypeScript 文档，“Using the Compiler API”。<https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API>
- Node.js 文档，“Modules: Packages”，关于 `exports` 字段。<https://nodejs.org/api/packages.html>
- Wikipedia，“Package principles”。<https://en.wikipedia.org/wiki/Package_principles>
- Wikipedia，“npm left-pad incident”。<https://en.wikipedia.org/wiki/Npm_left-pad_incident>
