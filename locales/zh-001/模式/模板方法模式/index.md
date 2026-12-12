---
title: 模板方法模式
slug: 模板方法模式
category: object-oriented-design
kind: pattern
summary: 在基类中一次性定义算法的骨架，由子类填充具体的步骤，使整体顺序保持固定，而细节可以变化。
aliases: []
tags:
  - gof
  - behavioral
  - inheritance
  - frameworks
related:
  - 策略模式
  - 工厂方法模式
  - 好莱坞原则
  - 组合优于继承
  - 提炼超类
  - 被拒绝的遗赠
  - 溜溜球问题
  - 里氏替换原则
---
# 模板方法模式

## 概要

模板方法模式把算法的固定轮廓放在基类的一个方法中，并把其中一些步骤留成抽象的，或者带有默认实现、可以被覆盖的，由子类提供。基类控制顺序和不变式；子类只负责填空。大多数“扩展这个类并覆盖这些方法”的框架背后都是这个模式，它也是[继承](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming))至今仍然站得住脚的主要用途。

## 意图

定义一个操作中的算法的骨架，而将一些步骤延迟到子类中，使得子类可以不改变一个算法的结构即可重定义该算法的某些特定步骤。这与《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书的措辞很接近。

## 问题

一家网店每天夜里从好几个来源导入商品数据。一家供应商把一个 CSV 文件放在某个 URL 上。一个平台合作伙伴暴露了一个 JSON API。第三个来源将在下个季度加入，它会发送 XML。

每个导入程序都由不同的开发者编写，每一个都长出了同样步骤的各自版本：获取原始数据，把它解析成商品记录，校验每一条记录，把合格的记录写入商品目录，并报告发生了什么。随着时间推移，这些副本逐渐走样。CSV 导入会拒绝负价格；JSON 导入却忘了这一点。JSON 导入一次批量写入；CSV 导入逐行写入，慢了十倍。只有其中一个会报告被跳过的行，所以运维仪表盘上显示的数字无法相互比较。当商品目录团队要求每个导入都记录自己的耗时时，必须修改三个文件，而其中一个被漏掉了。

真正不同的步骤很少：如何获取，以及如何解析。它们周围的一切（校验、写入、报告、计时）都应当完全相同，而且只写一次。你需要一种方式，在一个地方固定顺序和共享的步骤，同时让每个来源提供它自己的获取和解析。

## 背景与制约因素

- **稳定的顺序，可变的步骤。** 每个变体的操作顺序都是一样的；只有某些步骤不同。
- **不变式必须对所有变体成立。** 新的子类不能跳过校验、错误处理和报告。
- **重复已经造成了走样。** 同一工作流程的各个副本，以没人有意为之的方式出现了分歧。
- **扩展者应当只做最少的工作。** 增加一个来源，应当意味着编写两个方法，而不是重新实现整个工作流程。
- **继承耦合得很紧。** 子类依赖于基类的内部实现和调用顺序，基类的变化会层层向下传导。
- **语言可能帮不上忙。** TypeScript 没有 `final` 关键字，所以没有什么能阻止子类覆盖模板方法本身。

## 解决方案

在一个抽象基类中，把算法作为一个方法写一次：这就是模板方法。让它按顺序调用一组步骤方法。把每个子类都必须提供的步骤标记为抽象的。给可选的步骤提供一个默认实现，子类可以覆盖它们；这些被称为钩子方法。子类实现抽象步骤，覆盖它们关心的钩子，并且永远不覆盖模板方法本身。

参与者包括：

- **抽象类（Abstract class）**：定义模板方法（下文中的 `run`），并声明它所调用的原语操作。
- **原语操作（Primitive operations）**：子类必须实现的抽象步骤，例如 `fetchRaw` 和 `parse`。
- **钩子（Hooks）**：带有合理默认实现（通常为空）的步骤，子类可以覆盖它们，例如 `shouldSkip` 和 `afterImport`。
- **具体类（Concrete classes）**：实现原语操作以及任何钩子，例如 `SupplierCsvImport` 和 `PartnerApiImport`。

控制从基类流向子类，而不是反过来。子类并不调用框架；而是框架在时机成熟时调用子类。这种反转被称为[好莱坞原则](../好莱坞原则/)（“不要给我们打电话，我们会打给你”），它是[控制反转](https://en.wikipedia.org/wiki/Inversion_of_control)的一种小规模形式。

## 结构

```mermaid
classDiagram
    class CatalogImport {
        <<abstract>>
        +run() Promise~ImportSummary~
        #fetchRaw()* Promise~string~
        #parse(raw)* ProductRecord[]
        #shouldSkip(record) boolean
        #afterImport(summary) Promise~void~
    }
    class SupplierCsvImport {
        #fetchRaw() Promise~string~
        #parse(raw) ProductRecord[]
        #shouldSkip(record) boolean
    }
    class PartnerApiImport {
        #fetchRaw() Promise~string~
        #parse(raw) ProductRecord[]
        #afterImport(summary) Promise~void~
    }
    CatalogImport <|-- SupplierCsvImport
    CatalogImport <|-- PartnerApiImport
```

调用者在任意一个导入程序上调用 `run()`。`run()` 只存在于 `CatalogImport` 中：它调用 `fetchRaw`，然后调用 `parse`，然后对每一条记录调用 `shouldSkip` 和共享的校验，然后写入，最后调用 `afterImport`。带星号的方法是抽象的，每个子类都必须提供它们；其他的是带有默认实现的钩子。子类从来看不到这个顺序，只能看到它们自己的步骤。

## 示例

基类掌管着工作流程、校验规则、计时和报告。子类一个都不会忘记。

```typescript
interface ProductRecord {
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
}

interface ImportSummary {
  source: string;
  imported: number;
  skipped: number;
  rejected: { row: number; reason: string }[];
  durationMs: number;
}

interface ProductRepository {
  upsertMany(records: readonly ProductRecord[]): Promise<void>;
}

function validationProblem(r: ProductRecord): string | undefined {
  if (!/^[A-Z0-9-]{3,32}$/.test(r.sku)) return `invalid SKU "${r.sku}"`;
  if (!Number.isInteger(r.priceCents) || r.priceCents < 0) return "price must be a non-negative integer";
  if (!Number.isInteger(r.stock) || r.stock < 0) return "stock must be a non-negative integer";
  return undefined;
}

abstract class CatalogImport {
  protected abstract readonly source: string;

  constructor(private readonly repository: ProductRepository) {}

  // The template method. Subclasses must not override it.
  async run(): Promise<ImportSummary> {
    const started = Date.now();
    const records = this.parse(await this.fetchRaw());

    const accepted: ProductRecord[] = [];
    const rejected: ImportSummary["rejected"] = [];
    let skipped = 0;

    records.forEach((record, index) => {
      if (this.shouldSkip(record)) {
        skipped++;
        return;
      }
      const problem = validationProblem(record);
      if (problem) rejected.push({ row: index + 1, reason: problem });
      else accepted.push(record);
    });

    await this.repository.upsertMany(accepted);

    const summary: ImportSummary = {
      source: this.source,
      imported: accepted.length,
      skipped,
      rejected,
      durationMs: Date.now() - started,
    };
    await this.afterImport(summary);
    return summary;
  }

  // Primitive operations: every import must supply these.
  protected abstract fetchRaw(): Promise<string>;
  protected abstract parse(raw: string): ProductRecord[];

  // Hooks: sensible defaults, override when needed.
  protected shouldSkip(_record: ProductRecord): boolean {
    return false;
  }
  protected async afterImport(_summary: ImportSummary): Promise<void> {}
}
```

每个具体的导入程序都很小，只说明它的来源有什么不同：

```typescript
class SupplierCsvImport extends CatalogImport {
  protected readonly source = "acme-supplier-csv";

  constructor(repository: ProductRepository, private readonly feedUrl: string) {
    super(repository);
  }

  protected async fetchRaw(): Promise<string> {
    const response = await fetch(this.feedUrl, { signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`feed download failed: ${response.status}`);
    return response.text();
  }

  // Header: sku,name,price,stock. The supplier never quotes fields.
  protected parse(raw: string): ProductRecord[] {
    return raw
      .trim()
      .split("\n")
      .slice(1)
      .map((line) => {
        const [sku = "", name = "", price = "", stock = ""] = line.split(",");
        return { sku, name, priceCents: Math.round(Number(price) * 100), stock: Number(stock) };
      });
  }

  // The supplier includes sample rows for its own testing.
  protected shouldSkip(record: ProductRecord): boolean {
    return record.sku.startsWith("SAMPLE-");
  }
}

class PartnerApiImport extends CatalogImport {
  protected readonly source = "marketplace-partner-api";

  constructor(
    repository: ProductRepository,
    private readonly baseUrl: string,
    private readonly token: string,
    private readonly notify: (message: string) => Promise<void>,
  ) {
    super(repository);
  }

  protected async fetchRaw(): Promise<string> {
    const response = await fetch(new URL("/v1/products?status=active", this.baseUrl), {
      headers: { authorization: `Bearer ${this.token}` },
    });
    if (!response.ok) throw new Error(`partner API failed: ${response.status}`);
    return response.text();
  }

  protected parse(raw: string): ProductRecord[] {
    const body = JSON.parse(raw) as { items: { id: string; title: string; price_cents: number; qty: number }[] };
    return body.items.map((i) => ({ sku: i.id, name: i.title, priceCents: i.price_cents, stock: i.qty }));
  }

  // The partner wants to hear about rejected rows so they can fix their data.
  protected async afterImport(summary: ImportSummary): Promise<void> {
    if (summary.rejected.length > 0) {
      await this.notify(`${summary.rejected.length} products rejected in tonight's import`);
    }
  }
}
```

调度器以同样的方式对待每一个导入程序：

```typescript
class InMemoryProducts implements ProductRepository {
  readonly bySku = new Map<string, ProductRecord>();
  async upsertMany(records: readonly ProductRecord[]): Promise<void> {
    for (const r of records) this.bySku.set(r.sku, r);
  }
}

const catalog = new InMemoryProducts();
const imports: CatalogImport[] = [
  new SupplierCsvImport(catalog, "https://feeds.acme-supplies.example/products.csv"),
  new PartnerApiImport(catalog, "https://api.partner.example", "token-from-vault", async (m) => console.warn(m)),
];

for (const job of imports) {
  const s = await job.run();
  console.log(`${s.source}: ${s.imported} imported, ${s.skipped} skipped, ${s.rejected.length} rejected in ${s.durationMs} ms`);
}
```

下一次商品目录团队提出一条新规则时，比如拒绝名称为空的商品，修改只发生在一个函数中，而每个导入程序都会自动获得它。

作为对比，下面是用组合而不是继承实现的同一思想。骨架变成了一个函数，而各个步骤变成了一个由函数组成的对象，这就是把[策略模式](../策略模式/)应用到每一个步骤上：

```typescript
interface ImportSteps {
  source: string;
  fetchRaw(): Promise<string>;
  parse(raw: string): ProductRecord[];
  shouldSkip?(record: ProductRecord): boolean;
}

async function runImport(steps: ImportSteps, repository: ProductRepository): Promise<number> {
  const records = steps.parse(await steps.fetchRaw()).filter((r) => !steps.shouldSkip?.(r));
  const valid = records.filter((r) => validationProblem(r) === undefined);
  await repository.upsertMany(valid);
  return valid.length;
}
```

两个版本都在一个地方固定了顺序。类的版本给你提供了受保护的访问，以及一个安放共享辅助方法的天然场所；函数的版本更易于测试、组合，以及在运行时重新配置。

## 何时使用

- 好几个类以细微的差别实现了同一个算法，而其中重复的部分已经开始走样。
- 你在编写一个框架或库，希望提供扩展点，同时保证初始化、清理、错误处理或日志始终会运行。
- 步骤的顺序是一个你必须保护的不变式，例如“先校验再写入”或“始终释放锁”。
- 各个变体天然就是一族已经共享同一个基类的类型。
- 你希望提供带有合理默认值的可选扩展点（钩子），使大多数子类什么都不必覆盖。
- 在每个测试前后执行初始化和清理的测试框架，或者把请求分派给按 HTTP 方法划分的处理器的请求处理程序。

## 何时不使用

- 各个变体需要在运行时改变或者相互组合。继承在构造时就固定了选择；[策略模式](../策略模式/)让你可以替换或组合步骤。
- 有许多独立的步骤会变化。五个钩子、每个有两三种实现，就需要为每一种组合写一个子类；应改为把这些步骤作为独立的对象传入。
- 语言或代码库更偏爱函数。把一个回调传给一个函数，就是用更少的机制实现的同一个模式；参见[组合优于继承](../组合优于继承/)。
- 子类需要覆盖大部分步骤。那样就没有共享的骨架，只有一个共享的名字，你得到的是[被拒绝的遗赠](../被拒绝的遗赠/)。
- 层次结构已经很深了。每一层增加或覆盖步骤，都会让流程更难追踪，这就是[溜溜球问题](../溜溜球问题/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 算法及其不变式只写一次 | 子类与基类及其调用顺序紧密耦合 |
| 子类只实现不同的部分 | 流程被拆分到多个类中；你必须在层次结构中上下翻阅 |
| 钩子提供了带有默认值的可选扩展点 | 修改基类可能以出人意料的方式破坏子类（脆弱的基类问题） |
| 框架可以保证初始化和清理 | 变体在对象创建时就被固定下来，无法在运行时改变 |
| 大多数开发者都很熟悉；几乎不需要额外的机制 | 在 TypeScript 中，没有什么能阻止子类覆盖模板方法本身 |

核心矛盾在于继承与组合之间。模板方法是继承最干净的正当用途：基类保持控制，子类提供小而明确的部件。它仍然继承了继承的代价：紧密耦合、[脆弱的基类](https://en.wikipedia.org/wiki/Fragile_base_class)，以及在构造时就被冻结的选择。当变体族稳定、并且基类是为扩展而设计的时候使用它。当变体沿着好几条轴线成倍增加，或者你需要在运行时改变行为时，就把这些步骤移到你传入的对象中。

## 实现要点

- **保护模板方法。** TypeScript 缺少 `final`。在文档中说明这一点，并考虑使用一条 lint 规则，或者把骨架放在一个调用子类的独立函数中，使覆盖它成为不可能。
- **尽量减少原语操作。** 每一个抽象步骤都是每一个子类的负担。优先选择少数几个抽象步骤和少数几个钩子，而不是许多细小的步骤。
- **按角色为步骤命名。** 原语操作使用 `do` 前缀（例如 `doGet`），钩子使用 `before` 和 `after` 前缀，这能告诉子类的作者哪些必须覆盖、哪些可以覆盖。
- **让钩子可以安全地忽略。** 钩子的默认实现应当是空操作或者常见的行为。覆盖钩子的子类不应需要调用 `super`；如果必须这样做，就很容易忘记。
- **让步骤保持受保护。** 步骤不属于公开接口。调用者使用模板方法；子类实现步骤。这也让子类遵守[里氏替换原则](../里氏替换原则/)，因为每个子类都呈现出相同的公开契约。
- **与工厂方法结合。** 一个创建对象的步骤就是一个[工厂方法模式](../工厂方法模式/)，它是这个模式在创建型方面的特例。
- **用一个最小的子类测试骨架。** 一个 `fetchRaw` 和 `parse` 返回固定结果的测试子类，可以在不访问网络的情况下检验共享逻辑。同时也要直接测试每一个具体步骤。
- **通过重构抵达。** 当两个类有相似的方法时，先进行[提炼超类](../提炼超类/)，再把共享的顺序上移成一个模板方法，把差异留作步骤。

## 已知应用

- Java 的 `java.util.AbstractList` 要求子类提供 `get` 和 `size`，并在此基础上构建迭代、查找和相等性判断。
- Java 的 `java.io.InputStream` 基于抽象的单字节 `read()` 来实现它的批量 `read(byte[], int, int)`。
- Jakarta（前身为 Java）Servlet API 的 `HttpServlet.service` 把请求分派给可以被覆盖的 `doGet`、`doPost` 及相关方法。
- JUnit 3 的 `TestCase` 按固定顺序运行 `setUp`、测试和 `tearDown`；Python 的 `unittest.TestCase` 遵循同样的形态。
- React 类组件，由框架调用子类所覆盖的生命周期方法，例如 `componentDidMount` 和 `render`。

## 相关模式

- [策略模式](../策略模式/)：通过组合改变整个算法或某个步骤；模板方法通过继承改变步骤。
- [工厂方法模式](../工厂方法模式/)：一个职责是创建对象的模板方法步骤。
- [好莱坞原则](../好莱坞原则/)：由基类调用子类，而不是反过来。
- [组合优于继承](../组合优于继承/)：当变体成倍增加时，主张采用基于函数的替代方案的原则。
- [提炼超类](../提炼超类/)：在形成模板方法之前，通常先进行的重构。
- [被拒绝的遗赠](../被拒绝的遗赠/)：当子类覆盖了大部分步骤时出现的坏味道。
- [溜溜球问题](../溜溜球问题/)：当模板方法分布在一个很深的层次结构中时会发生的情况。
- [里氏替换原则](../里氏替换原则/)：模板的每个子类都必须遵守的契约。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。模板方法模式最初的目录条目。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。在介绍模板方法的同时引入了好莱坞原则。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，Addison-Wesley，1999 年。第一版中的“Form Template Method”重构。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。参见“Form Template Method”。
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。其中一章把模板方法和策略作为同一问题的继承解法和委托解法进行了比较。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 18 条“Favor composition over inheritance”，以及第 19 条“Design and document for inheritance or else prohibit it”。
- Refactoring.Guru，“Template Method”。<https://refactoring.guru/design-patterns/template-method>
- Wikipedia，“Template method pattern”。<https://en.wikipedia.org/wiki/Template_method_pattern>
