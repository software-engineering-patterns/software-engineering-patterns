---
title: 夸夸其谈通用性
slug: 夸夸其谈通用性
category: code-smells
kind: code-smell
summary: 为了某天可能出现的需求而添加的钩子、抽象、参数和扩展点，它们让今天的代码更难阅读和修改。
aliases:
  - 夸夸其谈通用性
  - 投机性泛化
  - Speculative Generality
tags:
  - refactoring
  - simplicity
  - yagni
  - dispensables
related:
  - 你不会需要它
  - 冗赘的元素
  - 死代码
  - 折叠继承体系
  - 内联函数
  - 改变函数声明
  - 内部平台效应
  - 三次法则
---
# 夸夸其谈通用性

## 概要

夸夸其谈通用性是为一个尚未到来的未来而构建的灵活性：一个只有一个实现的抽象类，一个只有一个插件的插件注册表，一个没有人传递其选项的选项对象，一个总是同一个类型的类型参数。Martin Fowler 和 Kent Beck 在 *Refactoring*（1999 年）中为这种异味命名，并通过这样一句话来识别它：“哦，我想我们总有一天会需要做这类事情的能力。”这种泛化在今天有着真实的成本，而只有一种假设的收益，所以通常的解药是移除它，等到以后某个具体的需求告诉你它应该是什么形态时，再添加灵活性。

## 症状

- 一个恰好只有一个实现的接口或抽象类，而且看不到任何测试替身或第二个实现。
- 总是解析到同一个对象的工厂、注册表和策略查找。
- 每一个调用方都传递同样的值，或者从不传递的参数、选项或配置键。
- 只用一组类型进行实例化的类型参数（`Exporter<TRecord, TOutput>`）。
- 默认实现什么也不做、也没有任何子类重写的“钩子”方法（`beforeSave`、`afterExport`）。
- 只有单元测试会调用的函数或分支。Fowler 特别指出了这一点：当一段代码唯一的使用者是它的测试用例时，就把测试和代码一起删除。
- 为那些只处理、管理或加工一种具体事物的东西起诸如 `GenericHandler`、`BaseManager`、`AbstractProcessorFactory` 之类的名称。

## 危害

**它让简单的情况变得难以看清。** 读者必须穿过一层层的抽象，才能发现在实践中只有一条路径。真正的行为隐藏在那些为了支持并不存在的行为而设计的机制背后。

**你在每一次修改时都要为它付出代价。** 每一个未使用的选项都是一个需要保持正确的分支。每一个扩展点都是一个需要保持稳定的接口。当需求朝着一个没有人预料到的方向变化时（这在大多数时候都是如此），投机性的结构必须先被绕过或拆除，然后才能进行真正的修改。

**它猜测未来，而且通常猜错了。** 你为之做好准备的变化轴（比如说新的导出格式），很少是真正到来的那一个（一个监管机构想要一种不同的日期格式和恰当的转义）。来自极限编程的[你不会需要它](../你不会需要它/)原则正是对此的回应：Fowler 关于 [YAGNI](https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it) 的文章列出了构建这个功能的成本、延误那些现在就很重要的功能的成本，以及携带这些代码的成本，并指出即使是一次正确的猜测，以后再构建也常常更便宜。

**它在领域上误导人。** 一个导出器注册表告诉新人，这个系统支持许多格式。最终会有人相信它，并在一条从未有人走过的路径上进行构建。

**它可能会成长为一个平台。** 走得足够远，投机性的可配置性就会变成[内部平台效应](../内部平台效应/)：一个对你已经拥有的语言或框架的、自制的、更糟糕的复制品。

## 成因

- **良好的意图和设计训练。** 被教导要“面向接口编程”或“为扩展而设计”的开发者，在第二种情况出现之前就应用了这些规则。
- **害怕变化。** 如果修改代码的代价很高（没有测试、部署缓慢、一个惩罚频繁变动的评审流程），人们就会试图把每一次未来的修改都预先构建进去。良好的测试和快速的交付会降低这种诱惑。
- **模糊的需求。** 计划会议上的一句“我们可能会支持其他格式”变成了一个抽象，即使从来没有人为第二种格式排期。
- **羡慕框架。** 应用代码模仿它所使用的库的可扩展性，即使一个应用只有一组已知的调用方。
- **被放弃的计划。** 第二个实现确实曾经被计划过，然后被取消了；脚手架留了下来。

## 示例

一个支付平台把每日结算导出为一个 CSV 文件，供财务团队使用。最初的作者预期会有更多的格式和更多的记录类型，所以构建了一个小型框架。

```typescript
interface Settlement {
  id: string;
  merchantId: string;
  amountCents: number;
  currency: string;
  settledAt: Date;
}

interface ExportOptions {
  delimiter?: string;
  encoding?: "utf-8" | "utf-16le"; // never read
  compression?: "none" | "gzip";   // never read
  includeHeader?: boolean;
  dateFormatter?: (date: Date) => string;
}

interface Exporter<TRecord, TOutput> {
  readonly format: string;
  export(records: readonly TRecord[], options: ExportOptions): TOutput;
}

abstract class AbstractExporter<TRecord, TOutput> implements Exporter<TRecord, TOutput> {
  abstract readonly format: string;

  protected beforeExport(records: readonly TRecord[]): readonly TRecord[] {
    return records;
  }

  protected afterExport(output: TOutput): TOutput {
    return output;
  }

  export(records: readonly TRecord[], options: ExportOptions): TOutput {
    return this.afterExport(this.doExport(this.beforeExport(records), options));
  }

  protected abstract doExport(records: readonly TRecord[], options: ExportOptions): TOutput;
}

class SettlementCsvExporter extends AbstractExporter<Settlement, string> {
  readonly format = "csv";

  protected doExport(records: readonly Settlement[], options: ExportOptions): string {
    const delimiter = options.delimiter ?? ",";
    const formatDate = options.dateFormatter ?? ((date: Date) => date.toISOString());
    const header = ["id", "merchant_id", "amount", "currency", "settled_at"].join(delimiter);
    const rows = records.map((s) =>
      [s.id, s.merchantId, (s.amountCents / 100).toFixed(2), s.currency, formatDate(s.settledAt)].join(delimiter),
    );
    return ((options.includeHeader ?? true) ? [header, ...rows] : rows).join("\n");
  }
}

class ExporterRegistry {
  private readonly exporters = new Map<string, Exporter<unknown, unknown>>();

  register(exporter: Exporter<unknown, unknown>): void {
    this.exporters.set(exporter.format, exporter);
  }

  get<TRecord, TOutput>(format: string): Exporter<TRecord, TOutput> {
    const exporter = this.exporters.get(format);
    if (!exporter) throw new Error(`No exporter for format "${format}"`);
    return exporter as Exporter<TRecord, TOutput>;
  }
}

// The only call site in the codebase:
const registry = new ExporterRegistry();
registry.register(new SettlementCsvExporter());
declare const settlements: Settlement[];
const csv = registry.get<Settlement, string>("csv").export(settlements, { encoding: "utf-8", compression: "none" });
```

两年之后，仍然只有一种格式和一种记录类型。钩子从未被重写过，`encoding` 和 `compression` 被传递了却被忽略了，而注册表需要一次未经检查的类型断言才能工作。与此同时，财务团队确实需要的那一个功能，即给包含逗号的字段加上引号，却缺失了，因为没有人能足够清晰地看到那条简单的路径，从而注意到这一点。

用[折叠继承体系](../折叠继承体系/)、[内联类](../内联类/)和[改变函数声明](../改变函数声明/)移除投机性的部分，留下了一个恰好完成这项工作的函数，再加上来自 [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180) 的转义规则：

```typescript
const CSV_HEADER = ["id", "merchant_id", "amount", "currency", "settled_at"];

const escapeCsvField = (value: string): string =>
  /[",\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

export function settlementsToCsv(settlements: readonly Settlement[]): string {
  const rows = settlements.map((s) => [
    s.id,
    s.merchantId,
    (s.amountCents / 100).toFixed(2),
    s.currency,
    s.settledAt.toISOString(),
  ]);
  return [CSV_HEADER, ...rows]
    .map((fields) => fields.map(escapeCsvField).join(","))
    .join("\r\n");
}
```

调用方现在说出了它做的事情：

```typescript
interface SettlementStore {
  listSettledOn(day: string): Promise<Settlement[]>;
}

interface ReportBucket {
  put(key: string, body: string): Promise<void>;
}

export async function publishDailySettlementReport(
  store: SettlementStore,
  bucket: ReportBucket,
  day: string,
): Promise<void> {
  const settlements = await store.listSettledOn(day);
  await bucket.put(`settlements/${day}.csv`, settlementsToCsv(settlements));
}
```

如果下个季度有人要求一个 JSON 导出，你会在它旁边编写 `settlementsToJson`。如果第三种格式到来了，[三次法则](../三次法则/)表明那才是寻找一个共享抽象的时机，而到那时你就会知道真正变化的是什么。

## 有效的重构手法

- [折叠继承体系](../折叠继承体系/)：把一个抽象类合并到它唯一的子类之中。
- [内联函数](../内联函数/)和[内联类](../内联类/)：移除那些总是解析到同一个目标的委托、包装器和注册表。
- [改变函数声明](../改变函数声明/)：移除未使用的参数和选项，并去掉从不变化的类型参数。
- [移除死代码](../移除死代码/)：删除没有人重写的钩子和只有测试会调用的函数，连同那些测试一起。
- [引入特例](../引入特例/)在这里*不是*修复办法，尽管它有时会被误认为是；它处理的是一种真实的、反复出现的变化，而那恰恰与投机性的变化相反。

## 何时使用

在以下情况下，容忍一些泛化是一个合理的选择：

- 你正在构建一个库、框架或公共 API，你看不到也无法修改它的调用方。那里的扩展点服务于真实的、未知的用户，而以后移除它们是一个破坏性的修改。
- 第二个实现已经排期并获得了资金，而不仅仅是被想象出来的，例如一次已经在进行中的从一个支付服务商迁移到另一个的工作。
- 这个抽象是一个你今天就在使用的测试接缝，例如一个针对时钟或外部服务的接口，使测试可以提供一个伪造对象。
- 这种泛化是免费的：一个标准库类型或一个阅读起来不花任何成本的语言特性，而不是一个手工构建的框架。
- 以后修改代码的代价确实很高，并且不在你的控制之内，例如随设备发货的固件，或者由好几个组织共享的数据库模式。

## 何时不使用

在以下情况下，移除这种泛化，而不是容忍它：

- 它是只有一组已知调用方的应用代码，而所有的调用方你都可以修改。
- 一个抽象、参数或分支唯一的使用者是它自己的测试。
- 它阻碍了一次你现在就需要进行的修改，或者隐藏了一个缺失的功能（就像上面的 CSV 转义那样）。
- 读者反复问“还有什么在使用它？”，而答案是什么也没有。
- 这种可扩展性需要类型断言、`unknown` 或 `any` 才能通过类型检查，这表明它所建模的变化并不存在。

## 相关模式

- [你不会需要它](../你不会需要它/)：这种异味所违反的原则；关于它的那一页涵盖了推迟功能的经济学。
- [冗赘的元素](../冗赘的元素/)：关于做得太少的元素的更宽泛的异味。夸夸其谈通用性是有着一个特定原因的冗赘，即一种想象中的未来需求。
- [死代码](../死代码/)：从未被执行过的投机性代码已经越界成为了死代码。
- [三次法则](../三次法则/)：一个关于何时进行泛化的实用触发条件：等待第三个具体的情况。
- [内部平台效应](../内部平台效应/)：被推向极端的投机性可配置性。
- [镀金](../镀金/)：项目层面的近亲，添加的是没有人要求的功能，而不是没有人使用的灵活性。
- [保持简单](../保持简单/)：移除不需要的结构背后的一般原则。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Yagni”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/Yagni.html>
- Kent Beck 与 Cynthia Andres，*Extreme Programming Explained: Embrace Change*，第 2 版，Addison-Wesley，2004 年。
- Sandi Metz，“The Wrong Abstraction”，2016 年。<https://sandimetz.com/blog/2016/1/20/the-wrong-abstraction>
- Martin Fowler，“Collapse Hierarchy”，Refactoring 目录。<https://refactoring.com/catalog/collapseHierarchy.html>
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。主张随着需求的出现逐步演化到模式，而不是预先构建它们。
- Mika Mäntylä、Jari Vanhanen 和 Casper Lassenius，“A Taxonomy and an Initial Empirical Study of Bad Smells in Code”，载于 Proceedings of the International Conference on Software Maintenance (ICSM)，IEEE，2003 年。
- Wikipedia，“You aren't gonna need it”。<https://en.wikipedia.org/wiki/You_aren%27t_gonna_need_it>
- Wikipedia，“Rule of three (computer programming)”。<https://en.wikipedia.org/wiki/Rule_of_three_(computer_programming)>
