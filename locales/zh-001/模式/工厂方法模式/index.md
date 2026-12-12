---
title: 工厂方法模式
slug: 工厂方法模式
category: object-oriented-design
kind: pattern
summary: 定义一个用于创建对象的方法，由子类或调用者决定它返回哪个具体类，使外围代码只依赖于一个接口。
aliases:
  - 虚构造器
  - Virtual Constructor
tags:
  - gof
  - creational
  - polymorphism
  - inheritance
related:
  - 抽象工厂模式
  - 模板方法模式
  - 原型模式
  - 生成器模式
  - 以工厂函数取代构造函数
  - 智能构造器
  - 依赖注入
  - 开闭原则
---
# 工厂方法模式

## 概要

工厂方法把可复用代码中直接调用 `new ConcreteClass()` 的地方，替换为对一个方法的调用，这个方法的职责就是创建对象。子类重写这个方法来提供自己的产品，于是可复用代码始终只与一个接口打交道，永远不会知道具体的类。这个名字也被宽泛地用来指代任何创建对象的具名函数；本页同时讲解这两种用法，并把它们区分开来。

## 别名

虚构造器（Virtual Constructor），这是《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书给出的别名：它的行为就像一个可以被子类重写的构造函数，而大多数语言并不允许重写真正的构造函数。

## 意图

定义一个用于创建对象的接口，让子类决定实例化哪一个类。工厂方法使一个类的实例化延迟到其子类。在实践中，重要的是：一个通用的工作流程需要创建一个辅助对象，而辅助对象的种类正是唯一会变化的东西。

## 问题

你的仓储系统每晚从供应商那里导入库存水平。导入的工作流程总是一样的：打开数据源，逐条读取记录，校验 SKU 和数量，以每批 500 条的方式进行 upsert，最后生成一份包含计数和被拒绝行的摘要。这个工作流程已经发展出对部分失败、指标和幂等性的细致处理，并且经过了充分的测试。

第一家供应商发送的是 CSV 文件，所以导入类直接创建了一个 CSV 读取器：

```typescript
class InventoryImport {
  async run(path: string) {
    const reader = new CsvRecordReader(path, { delimiter: "," }); // hard-wired
    for await (const record of reader) { /* validate, batch, upsert */ }
  }
}
```

后来第二家供应商发送的是 JSON Lines，第三家则希望通过分页的 HTTP API 来轮询。诱人的修复方式是加一个 `format` 参数，并在 `run()` 中写一个 `switch`。几个月后，这个 `switch` 有了五个分支，每个分支都有自己的构造参数，导入类导入了每一个解析库，而批处理逻辑的测试需要 CSV 夹具，因为没有真实的读取器就无法运行这个工作流程。工作流程和读取器的选择纠缠在一起，每接入一家新供应商，都要修改那个本应最稳定的类。

## 背景与制约因素

- **稳定的工作流程需要一个可变的协作者。** 算法是固定的；它所创建和使用的对象则不是。
- **创建者不应知道具体类。** 导入每一种可能的实现，会把核心代码与所有这些实现耦合在一起。
- **各个变体带有自己的构造细节。** 每个读取器都需要不同的选项、凭据或文件。
- **子类本来就是变化的单位。** 在许多框架中，你通过扩展基类来定制行为，所以再多重写一个方法是很自然的。
- **测试需要一个接缝。** 你希望用一个内存中的产品来运行工作流程。
- **继承带来紧密耦合。** 每个变体一个子类，比传递一个函数更重，而且深层的继承体系会随着时间变得难以维护。

## 解决方案

在掌管工作流程的类（创建者）内部，把直接的构造替换为对一个方法（即工厂方法）的调用，这个方法返回产品接口。把它声明为抽象的，或者给它一个合理的默认实现。每个子类重写它，返回自己的具体产品。创建者的其余部分只调用产品接口。

参与者包括：

- **产品（Product）**：被创建对象的接口，例如 `RecordReader`。
- **具体产品（Concrete products）**：`CsvRecordReader`、`JsonLinesRecordReader`。
- **创建者（Creator）**：声明工厂方法，并包含使用其结果的工作流程，例如带有 `createReader()` 的 `InventoryImport`。
- **具体创建者（Concrete creators）**：重写工厂方法，例如 `CsvInventoryImport`。

创建者的工作流程通常是一个[模板方法模式](../模板方法模式/)，而工厂方法是它的钩子之一。两者侧重点的区别在于：工厂方法关心的是创建哪个对象，而模板方法关心的是算法的哪些步骤可以定制。

这个名字还有两种更宽泛的用法，值得区分开来。*静态工厂方法*（例如 `Temperature.fromCelsius(21)`）是构造函数的一种具名替代品；它隐藏了构造过程，可以返回缓存的实例或子类型的实例，但不涉及子类重写。Joshua Bloch 在 *Effective Java* 中推荐了它，而[以工厂函数取代构造函数](../以工厂函数取代构造函数/)就是引入它的重构手法。*参数化工厂方法*接收一个指明产品种类的参数，并返回若干个类中的一个。两者都很有用；但单独来看，都不是 GoF 意义上的这个模式。

## 结构

```mermaid
classDiagram
    class InventoryImport {
        <<abstract>>
        +run(source) Promise~ImportSummary~
        #createReader(source)* RecordReader
    }
    class CsvInventoryImport {
        #createReader(source) RecordReader
    }
    class JsonLinesInventoryImport {
        #createReader(source) RecordReader
    }
    class RecordReader {
        <<interface>>
        +records() AsyncIterable~RawRecord~
    }
    class CsvRecordReader
    class JsonLinesRecordReader
    InventoryImport <|-- CsvInventoryImport
    InventoryImport <|-- JsonLinesInventoryImport
    InventoryImport --> RecordReader : uses
    RecordReader <|.. CsvRecordReader
    RecordReader <|.. JsonLinesRecordReader
    CsvInventoryImport ..> CsvRecordReader : creates
    JsonLinesInventoryImport ..> JsonLinesRecordReader : creates
```

`InventoryImport.run()` 调用 `createReader()`，然后只与 `RecordReader` 打交道。每个具体创建者只重写这一个方法。两个继承体系平行展开：每个产品类对应一个创建者子类。这种平行结构既是该模式的长处（每一组配对都是显式的），也是它的主要代价。

## 示例

产品接口和两个具体的读取器。无论文件格式如何，它们都产出相同形状的原始记录。

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

interface RawRecord { sku: string; quantity: string; warehouse: string }

interface RecordReader { records(): AsyncIterable<RawRecord> }

async function* linesOf(path: string): AsyncGenerator<string> {
  const rl = createInterface({ input: createReadStream(path, "utf8"), crlfDelay: Infinity });
  for await (const line of rl) if (line.trim() !== "") yield line;
}

class CsvRecordReader implements RecordReader {
  constructor(private readonly path: string, private readonly delimiter = ",") {}

  async *records(): AsyncGenerator<RawRecord> {
    let header: string[] | undefined;
    for await (const line of linesOf(this.path)) {
      const cells = line.split(this.delimiter).map((c) => c.trim()); // no quoted fields in this feed
      if (!header) { header = cells; continue; }
      const row = Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ""]));
      yield { sku: row.sku ?? "", quantity: row.qty ?? "", warehouse: row.warehouse ?? "" };
    }
  }
}

class JsonLinesRecordReader implements RecordReader {
  constructor(private readonly path: string) {}

  async *records(): AsyncGenerator<RawRecord> {
    for await (const line of linesOf(this.path)) {
      const obj = JSON.parse(line) as { item: string; onHand: number; site: string };
      yield { sku: obj.item, quantity: String(obj.onHand), warehouse: obj.site };
    }
  }
}
```

创建者持有工作流程，这才是有价值的部分，并留出一个决定不做：

```typescript
interface StockLevel { sku: string; quantity: number; warehouse: string }
interface StockStore { upsertMany(levels: StockLevel[]): Promise<void> }
interface ImportSummary { imported: number; rejected: Array<{ record: RawRecord; reason: string }> }

abstract class InventoryImport {
  constructor(private readonly store: StockStore, private readonly batchSize = 500) {}

  protected abstract createReader(source: string): RecordReader;

  async run(source: string): Promise<ImportSummary> {
    const summary: ImportSummary = { imported: 0, rejected: [] };
    let batch: StockLevel[] = [];

    for await (const record of this.createReader(source).records()) {
      const quantity = Number(record.quantity);
      if (!/^[A-Z0-9-]{3,32}$/.test(record.sku)) { summary.rejected.push({ record, reason: "bad sku" }); continue; }
      if (!Number.isInteger(quantity) || quantity < 0) { summary.rejected.push({ record, reason: "bad quantity" }); continue; }

      batch.push({ sku: record.sku, quantity, warehouse: record.warehouse });
      if (batch.length === this.batchSize) { await this.store.upsertMany(batch); summary.imported += batch.length; batch = []; }
    }
    if (batch.length > 0) { await this.store.upsertMany(batch); summary.imported += batch.length; }
    return summary;
  }
}

class CsvInventoryImport extends InventoryImport {
  protected createReader(source: string): RecordReader { return new CsvRecordReader(source, ";"); }
}

class JsonLinesInventoryImport extends InventoryImport {
  protected createReader(source: string): RecordReader { return new JsonLinesRecordReader(source); }
}
```

用法：调度器为每家供应商挑选一次具体创建者，而每家供应商都得到同样的校验、批处理和报告。

```typescript
const store: StockStore = { upsertMany: async (levels) => { /* INSERT ... ON CONFLICT DO UPDATE */ } };

const imports: Record<string, InventoryImport> = {
  "acme-tools": new CsvInventoryImport(store),
  "northwind-parts": new JsonLinesInventoryImport(store),
};

const summary = await imports["acme-tools"]!.run("/data/incoming/acme-2026-03-01.csv");
console.log(`imported ${summary.imported}, rejected ${summary.rejected.length}`);
```

测试工作流程完全不需要文件。一个测试子类重写工厂方法，返回一个内存中的读取器：

```typescript
class InMemoryImport extends InventoryImport {
  constructor(store: StockStore, private readonly rows: RawRecord[]) { super(store, 2); }
  protected createReader(): RecordReader {
    const rows = this.rows;
    return { async *records() { yield* rows; } };
  }
}

const saved: StockLevel[] = [];
const result = await new InMemoryImport({ upsertMany: async (l) => { saved.push(...l); } }, [
  { sku: "BOLT-10", quantity: "40", warehouse: "SEA" },
  { sku: "bad sku", quantity: "1", warehouse: "SEA" },
  { sku: "NUT-10", quantity: "-3", warehouse: "SEA" },
]).run("ignored");
// result.imported === 1, result.rejected.length === 2
```

如果你不想使用子类，就把这个类做成具体类，并通过构造函数把工厂传进去，例如 `new InventoryImport(store, (source) => new CsvRecordReader(source))`。这是把同一个决定从继承移到了组合，本质上是一个职责为创建对象的[策略模式](../策略模式/)，而在 TypeScript 中，它往往是更好的默认选择。

## 何时使用

- 一个可复用的工作流程或框架类必须创建对象，而这些对象的具体类型只有扩展它的代码才知道（编辑器框架中的文档、导入流水线中的读取器、驱动程序中的连接）。
- 你已经在通过子类化来定制行为，而创建对象正是又一件应当由子类决定的事情。
- 你希望测试能够替换成一个内存中的产品，而不触碰工作流程。
- 平行的类继承体系在你的领域中是自然的：每种导入恰好对应一种读取器。
- 你需要一个钩子，让子类可以返回默认产品的装饰版本或特化版本。

## 何时不使用

- 目前还没有任何东西在变化。在第二种产品出现之前，直接调用构造函数更加清晰。
- 你可以通过构造函数传入产品，或者传入一个创建产品的函数。组合避免了每个变体一个子类，在 TypeScript 中通常更简单。
- 你需要几个必须相互匹配的相关产品。把它们归入一个[抽象工厂模式](../抽象工厂模式/)，而不是使用几个互不相关的工厂方法。
- 你只是想为构造或校验取一个易读的名字。使用静态工厂、[智能构造器](../智能构造器/)，或者[以工厂函数取代构造函数](../以工厂函数取代构造函数/)。
- 对象需要分步骤组装许多可选部件。那是[生成器模式](../生成器模式/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 创建者的工作流程只依赖于产品接口 | 每种产品都需要一个子类，即使这个子类只有一行 |
| 按照[开闭原则](../开闭原则/)，增加新产品无需修改创建者 | 创建者和产品的平行继承体系往往会一起膨胀 |
| 天然的测试接缝：重写方法以返回伪对象 | 继承把子类耦合到基类的内部细节上 |
| 可以有选择地重写默认实现 | 具体类在远离使用处的地方被选定，更难追踪 |
| 契合围绕子类化扩展而构建的框架 | 在基类构造函数中调用可重写的方法，会使它在子类初始化之前运行 |

核心矛盾在于继承与组合之间。工厂方法是为那些通过扩展基类来定制的框架而设计的，在那里它地道而廉价。在偏好[依赖注入](../依赖注入/)和小函数的代码库中，传入一个工厂函数就能实现同样的分离，而不需要每个变体一个类。当子类化本来就是你的框架的扩展方式时，选择子类钩子；否则就注入创建者。

## 实现要点

- **绝不要在基类构造函数中调用工厂方法。** 在 TypeScript 和 Java 中，基类构造函数运行时子类字段尚未初始化，所以读取这些字段的重写方法看到的是 `undefined`。像 `run()` 那样延迟调用它。
- **抽象还是默认。** 当没有合理的默认实现时，把方法声明为抽象的；否则就提供一个默认实现，让子类只在需要时重写。
- **返回接口类型。** 即使在子类中，也把返回类型声明为产品接口，这样调用者就无法开始依赖具体类。
- **参数化的变体需要穷尽性检查。** 如果方法接收一个种类参数，就把它的类型定义为字符串字面量的联合类型，并使用带有 `never` 检查的穷尽式 `switch`，这样新增的种类就不会被遗漏。
- **按意图命名。** `createReader` 或 `newDocument` 比 `factory` 或 `make` 读起来更好。
- **受保护的可见性。** 工厂方法通常是供子类使用的扩展点，而不是公共 API 的一部分。

## 已知应用

- Java 的 `Collection.iterator()` 就是一个工厂方法：每个集合类返回自己的 `Iterator` 实现，而泛型代码只使用这个接口。JavaScript 的 `[Symbol.iterator]()` 扮演着同样的角色。
- Java 的 `java.net.URLStreamHandler` 声明了一个抽象的 `openConnection(URL)`，每个协议处理器都重写它，返回自己的 `URLConnection`。
- 《设计模式》一书中起启发作用的例子是一个应用框架，其中 `Application.createDocument()` 被重写以创建正确类型的文档，就像 MacApp 和 ET++ 中那样。
- 许多测试框架和 Web 框架都暴露可重写的“创建”钩子，例如 Django 的基于类的视图通过重写 `get_queryset()` 来提供通用视图所处理的对象。

## 相关模式

- [抽象工厂模式](../抽象工厂模式/)：一个对象上的一组相关工厂方法，用来创建相互匹配的产品族。
- [模板方法模式](../模板方法模式/)：创建者的工作流程通常是一个模板方法，工厂方法是它的钩子之一。
- [原型模式](../原型模式/)：通过克隆已配置好的实例而不是子类化，避免了平行的创建者继承体系。
- [生成器模式](../生成器模式/)：用于需要分步组装、而不是一次创建调用的产品。
- [以工厂函数取代构造函数](../以工厂函数取代构造函数/)：引入具名工厂来取代构造函数的重构手法。
- [智能构造器](../智能构造器/)：校验输入并只返回有效值的工厂函数。
- [依赖注入](../依赖注入/)：传入产品或工厂是基于组合的替代方案。
- [开闭原则](../开闭原则/)：创建者保持封闭，而新产品对它进行扩展。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。工厂方法模式最初的目录条目。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 1 条，“Consider static factory methods instead of constructors”（用静态工厂方法代替构造器），解释了静态变体以及它与 GoF 模式的区别。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。参见“Replace Constructor with Factory Function”。<https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。参见“Introduce Polymorphic Creation with Factory Method”。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。工厂一章从“简单工厂”逐步推演到工厂方法。
- Refactoring.Guru，“Factory Method”。<https://refactoring.guru/design-patterns/factory-method>
- Wikipedia，“Factory method pattern”。<https://en.wikipedia.org/wiki/Factory_method_pattern>
- Wikipedia，“Factory (object-oriented programming)”。<https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
