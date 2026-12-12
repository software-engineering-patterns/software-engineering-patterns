---
title: 共享夹具
slug: 共享夹具
category: testing
kind: pattern
summary: 一次性地构建一个代价高昂的测试夹具，并在许多测试之间复用它，接受测试可能相互影响的风险，以换取一个更快的测试套件。
aliases:
  - 共享上下文
  - 复用夹具
  - Shared Context
  - Reused Fixture
tags:
  - test-fixtures
  - xunit-patterns
  - test-performance
  - integration-testing
related:
  - 新鲜夹具
  - 四阶段测试
  - 对象母亲
  - 不可变对象
  - 延迟初始化
  - 封闭测试
  - 不稳定测试
  - 伪对象
---
# 共享夹具

## 概要

共享夹具只设置一次，然后被好几个测试使用，有时被整个测试套件使用，而不是为每一个测试重新构建。它的存在只有一个原因：有些夹具为每一个测试构建起来太慢了。代价是耦合，因为任何改变了夹具的测试都可能改变在它之后运行的每一个测试的结果。有意识地使用它，尽可能让共享的部分保持不可变，并在其上叠加新鲜的、按测试的数据。

## 别名

共享上下文（shared context）、复用夹具（reused fixture）。在 *xUnit Test Patterns* 中描述了这个模式的 Gerard Meszaros 还列出了一些暗示其风险的、不那么讨喜的名称：残留夹具（Leftover Fixture）和陈旧夹具（Stale Fixture）。

## 意图

通过在许多测试之间分摊一个代价高昂的[测试夹具](https://en.wikipedia.org/wiki/Test_fixture)的代价，让一个测试套件运行得更快，同时遏制那些测试之间的相互影响。

## 问题

一个定价团队在测试一个报价引擎，它对购物车应用折扣、税收规则和货币换算。逼真的测试需要真实的产品目录：40,000 个带有类别、税收类别和捆绑定义的 SKU，从一个快照文件中加载并建立索引以供查找。加载和建立索引需要四秒钟。测试套件有 600 个测试。

使用[新鲜夹具](../新鲜夹具/)，测试套件会花 40 分钟什么也不做，只是重新加载同一个目录。开发者会停止在本地运行它，而 CI 会成为唯一一个任何人能发现回归的地方。

显而易见的修复，在一个顶层钩子中只加载一次目录，效果非常好，直到有一天有人编写了一个把某个产品标记为已停产的测试，以检查它无法被报价。那个测试通过了。测试套件的下一次运行也通过了，但现在另外三个对那个产品进行报价的测试失败了，不过只有当它们在停产测试之后运行时才会失败，并且只在顺序不同的 CI 上失败。团队用缓慢的测试换来了不稳定的测试。

挑战在于保住速度，同时去掉不稳定的行为。

## 背景与制约因素

- **有些设置确实代价高昂。** 加载大型参考数据、启动一个数据库或浏览器、启动一个应用程序、编译或训练一个模型。
- **缓慢的测试套件不会被运行。** 需要好几分钟的反馈会让开发者的行为变得更糟。
- **共享的可变状态会让测试相互耦合。** 一个测试的写入会成为另一个测试的前置条件。
- **测试顺序是没有保证的。** 运行器可能会打乱、过滤或并行化测试。
- **共享夹具会让测试变得晦涩。** 当一个测试所依赖的数据是在别处构建的时候，读者无法看出预期的值为什么是那样的。
- **通用的夹具会增长。** 一个被设计为服务许多测试的夹具会为所有测试积累数据，并在变更面前变得脆弱。

## 解决方案

在比单个测试更宽的作用域中（每个文件、每个测试套件、每个工作进程，甚至在测试运行之前）创建一次夹具，并让测试可以访问它。然后用纪律来管理风险：

1. **只共享代价高昂的东西。** 目录、数据库服务器、浏览器进程。让廉价的、特定于测试的数据保持新鲜。
2. **让共享的部分不可变**，或者按照惯例把它视为只读并强制执行这个惯例。Meszaros 称之为不可变共享夹具（Immutable Shared Fixture），它消除了大部分危险。
3. **隔离写入。** 当测试必须写入时，就写入只有它们拥有的数据：唯一的 ID、一个按测试的事务、一份按测试的副本。
4. **让访问揭示意图。** 使用像 `catalog.aStandardRatedProduct()` 这样的查找辅助函数，而不是硬编码的 SKU，使测试说明它需要哪一种数据。

Meszaros 描述了设置夹具的几种方式：

- **预构建的夹具**：在测试运行之前创建，例如一个已填充数据的数据库镜像。
- **延迟设置**：第一个需要夹具的测试创建它，后面的测试复用它。
- **套件夹具设置**：一个诸如 `beforeAll`、`@BeforeAll` 或 `setUpClass` 之类的框架钩子为每一组构建一次。
- **设置装饰器**：一个包裹在测试套件外面的包装器，在之前进行设置，在之后进行拆卸。
- **链式测试**：每一个测试使用前一个测试留下的状态。这是风险最大的变体，很少是一个好主意。

参与者有共享夹具本身、创建它的钩子或延迟访问器、读取它的测试，以及在更安全的设计中，一个用于任何可变东西的新鲜的按测试层。

## 结构

```mermaid
flowchart TB
    subgraph Suite["Test file or suite"]
        BA["beforeAll: load catalog once"] --> SF[("Shared fixture: frozen catalog")]
        subgraph T1["Test 1"]
            F1["fresh cart and promo"] --> E1["quote(cart)"]
        end
        subgraph T2["Test 2"]
            F2["fresh cart"] --> E2["quote(cart)"]
        end
        SF -.read only.-> E1
        SF -.read only.-> E2
    end
```

代价高昂的目录在一个套件级别的钩子中被构建一次并被冻结。每一个测试构建它自己的小的、廉价的对象（一个购物车、一个促销活动），并把它们传给引擎，引擎读取共享的目录，但无法改变它。一个需要修改过的目录的测试会派生出一份私有副本，而不是编辑共享的那一份。

## 示例

被测引擎和一个加载代价高昂的目录：

```typescript
import { readFile } from "node:fs/promises";

export interface Product {
  readonly sku: string;
  readonly priceCents: number;
  readonly taxClass: "standard" | "reduced" | "zero";
  readonly discontinued: boolean;
}

export class Catalog {
  private constructor(private readonly bySku: ReadonlyMap<string, Product>) {}

  static async load(path: string): Promise<Catalog> {
    const raw = JSON.parse(await readFile(path, "utf8")) as Product[];
    const index = new Map(raw.map((p) => [p.sku, Object.freeze({ ...p })]));
    return new Catalog(index);
  }

  get(sku: string): Product {
    const product = this.bySku.get(sku);
    if (!product) throw new Error(`Unknown SKU ${sku}`);
    return product;
  }

  find(predicate: (p: Product) => boolean): Product {
    for (const product of this.bySku.values()) if (predicate(product)) return product;
    throw new Error("No product matches the requested criteria");
  }

  // Returns a new catalog; the original is untouched.
  with(product: Product): Catalog {
    return new Catalog(new Map([...this.bySku, [product.sku, Object.freeze({ ...product })]]));
  }
}

const TAX_RATES = { standard: 0.2, reduced: 0.05, zero: 0 } as const;

export class QuoteEngine {
  constructor(private readonly catalog: Catalog) {}

  quote(lines: ReadonlyArray<{ sku: string; quantity: number }>, percentOff = 0): { netCents: number; taxCents: number } {
    let netCents = 0;
    let taxCents = 0;
    for (const { sku, quantity } of lines) {
      const product = this.catalog.get(sku);
      if (product.discontinued) throw new Error(`${sku} is discontinued`);
      const lineNet = Math.round(product.priceCents * quantity * (1 - percentOff / 100));
      netCents += lineNet;
      taxCents += Math.round(lineNet * TAX_RATES[product.taxClass]);
    }
    return { netCents, taxCents };
  }
}
```

测试共享一个目录，它被延迟加载，并且每个工作进程只加载一次。每一个测试构建它自己的引擎和购物车，并使用查找辅助函数，使它不依赖于可能在下一个快照中发生变化的特定 SKU。

```typescript
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";

let catalogPromise: Promise<Catalog> | undefined;
function sharedCatalog(): Promise<Catalog> {
  // Lazy setup: the first caller pays the four seconds; everyone else reuses the result.
  catalogPromise ??= Catalog.load(new URL("./fixtures/catalog-snapshot.json", import.meta.url).pathname);
  return catalogPromise;
}

describe("QuoteEngine", () => {
  let catalog: Catalog;

  before(async () => {
    catalog = await sharedCatalog();
  });

  const anActive = (taxClass: Product["taxClass"]) => (p: Product) => !p.discontinued && p.taxClass === taxClass;

  test("standard-rated items carry 20 percent tax", () => {
    const product = catalog.find(anActive("standard"));
    const { netCents, taxCents } = new QuoteEngine(catalog).quote([{ sku: product.sku, quantity: 2 }]);

    assert.equal(netCents, product.priceCents * 2);
    assert.equal(taxCents, Math.round(netCents * 0.2));
  });

  test("a percentage discount reduces net before tax", () => {
    const product = catalog.find(anActive("reduced"));
    const { netCents, taxCents } = new QuoteEngine(catalog).quote([{ sku: product.sku, quantity: 1 }], 10);

    assert.equal(netCents, Math.round(product.priceCents * 0.9));
    assert.equal(taxCents, Math.round(netCents * 0.05));
  });

  test("discontinued products cannot be quoted", () => {
    // Derive a private catalog instead of mutating the shared one.
    const product = catalog.find(anActive("standard"));
    const privateCatalog = catalog.with({ ...product, discontinued: true });

    assert.throws(() => new QuoteEngine(privateCatalog).quote([{ sku: product.sku, quantity: 1 }]), /discontinued/);
    assert.equal(catalog.get(product.sku).discontinued, false); // the shared fixture is unchanged
  });
});
```

有三个选择让这个共享夹具变得安全。产品用 `Object.freeze` 冻结，所以一次意外的 `product.discontinued = true` 会在严格模式的代码中抛出一个 `TypeError`，而不是悄无声息地破坏后面的测试。目录没有暴露任何修改方法；`with` 返回一份副本，这是[不可变对象](../不可变对象/)模式的一种应用。而测试按含义（“一个在售的、标准税率的产品”）而不是按硬编码的 SKU 来查找数据，所以它们能够自我解释，并能在目录更新之后存活下来。

同样的结构也适用于基础设施。一个测试套件可以在一个全局设置步骤中启动一个数据库容器，并在所有测试文件之间共享它，同时每一个测试在它自己生成的租户或客户 ID 之下插入行，或者在一个会被回滚的事务之内运行。服务器是共享的；数据是新鲜的。

## 何时使用

- 夹具创建起来代价高昂，并且被读取的次数远多于被写入的次数：参考数据、配置、大型查找表、已编译的产物。
- 代价高昂的部分是基础设施（一个数据库服务器、一个消息代理、一个浏览器），而你可以在其中隔离每一个测试的数据。
- 经过测量，设置时间主导了测试套件，而这种缓慢正在改变开发者运行测试的频率。
- 验收测试或端到端测试套件，在那里为每一个测试启动一次被测系统是不切实际的。
- 夹具可以被设置为不可变的，或者可以廉价地给测试提供私有副本。

## 何时不使用

- 夹具是廉价的。为每一个测试构建少量的内存对象只需要几微秒；共享它们什么也换不来，却要冒很大的风险。使用一个[新鲜夹具](../新鲜夹具/)。
- 测试需要修改夹具，而你无法给它们提供私有副本或隔离的键。
- 动机是为了避免编写设置代码，而不是为了节省时间。改为使用像[对象母亲](../对象母亲/)这样的辅助工具；共享设置代码是没有问题的，共享状态才是风险所在。
- 测试并行运行，而夹具是可变的。并发的写入者会把偶尔的失败变成持续的失败。
- 你正在考虑链式测试，其中每一个测试都依赖于前一个测试的残留物。改为编写一个更长的场景测试。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 当设置代价高昂时，测试套件快得多 | 测试可能通过共享状态相互影响，导致不稳定的失败 |
| 逼真的、丰富的数据，为每一个测试构建它们会很乏味 | 测试变得更难阅读，因为它们的前置条件位于别处 |
| 只需在一个地方维护沉重的设置 | 通用的夹具会增长，并在变更面前变得脆弱 |
| 与诸如容器和浏览器之类的基础设施配合良好 | 顺序依赖会隐藏缺陷，并让单个测试的运行变得不可靠 |
| 不可变的变体几乎和新鲜夹具一样安全 | 对共享资源的拆卸很容易被遗忘或出错 |

核心矛盾在于速度与独立性之间。每一个共享一个夹具的测试都放弃了它的一部分隔离，以换取时间。解决办法是尽可能少地、尽可能不可变地共享：共享代价高昂的、稳定的基础（一个服务器、一个被冻结的目录），并让一个测试所改变的一切都保持新鲜和私有。把任何可变的共享状态都视为一个迟早会发生的缺陷，并在 CI 上以随机顺序运行测试套件，使隐藏的依赖尽早浮现出来，而不是在糟糕的一周里才暴露。

## 实现要点

- **冻结它。** 在 TypeScript 中，`readonly` 类型在编译时捕获修改，而 `Object.freeze` 在运行时捕获它们。对共享夹具两者都使用。
- **随机化顺序。** 许多运行器可以打乱测试的顺序。定期这样做可以暴露共享夹具所引入的顺序依赖。
- **诚实地指明作用域。** 一个文件中的 `beforeAll` 在那个文件之内共享；全局设置在整个运行之内共享；一个预构建的数据库在多次运行之间共享。作用域越宽，不可变性的纪律就必须越强。
- **使用查找方法。** Meszaros 建议使用名称揭示意图的查找方法，以减轻那些数据在别处构建的测试的晦涩程度。
- **定期运行单个测试。** 一个单独运行时失败、却在测试套件中通过的测试（一个孤独的测试）依赖于它自己没有执行的设置。
- **按键隔离写入。** 当许多测试写入一个共享数据库时，给每一个测试唯一的标识符，使限定于那些标识符的查询只能看到它自己的行。
- **只清理一次共享资源。** 让每一个 `beforeAll` 都与一个 `afterAll` 配对，并让拆卸能够容忍一次部分失败的设置。

## 已知应用

- JUnit 5 的 `@BeforeAll` 和 `@AfterAll` 为每一个测试类设置和拆卸一次夹具。
- 带有 `scope="module"` 或 `scope="session"` 的 pytest 夹具在一个模块或整个运行之内共享。
- Jest 的 `globalSetup` 和 `globalTeardown` 选项在每次测试运行中运行一次，通常用于启动共享的数据库或服务器。
- Ruby on Rails 的夹具把 YAML 数据加载到测试数据库中，并依赖于按测试的事务来防止写入泄漏。
- Testcontainers 的文档描述了在测试类之间共享一个容器，以避免重复的启动代价。

## 相关模式

- [新鲜夹具](../新鲜夹具/)：相反的策略；除非设置的代价迫使你进行共享，否则优先使用它。
- [四阶段测试](../四阶段测试/)：一个共享夹具把设置阶段的一部分移出了单个测试。
- [对象母亲](../对象母亲/)：共享设置代码而不共享状态，常常是对重复问题的一个更好的回答。
- [不可变对象](../不可变对象/)：让一个共享夹具变得安全的技术。
- [延迟初始化](../延迟初始化/)：共享夹具的延迟设置背后的机制。
- [封闭测试](../封闭测试/)：除非数据被隔离，否则共享的外部资源会威胁封闭性。
- [不稳定测试](../不稳定测试/)：可变的共享夹具是不稳定的一个主要原因。
- [伪对象](../伪对象/)：一个快速的伪对象可以让一个新鲜夹具变得足够廉价，使共享变得不再必要。

## 参考文献与延伸阅读

- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。<https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros，“Shared Fixture”，xunitpatterns.com。<http://xunitpatterns.com/Shared%20Fixture.html>
- Gerard Meszaros，“Erratic Test”，xunitpatterns.com。<http://xunitpatterns.com/Erratic%20Test.html>
- Martin Fowler，“Eradicating Non-Determinism in Tests”，martinfowler.com，2011 年。<https://martinfowler.com/articles/nonDeterminism.html>
- pytest 文档，“How to use fixtures”。<https://docs.pytest.org/en/stable/how-to/fixtures.html>
- Jest 文档，“Setup and Teardown”。<https://jestjs.io/docs/setup-teardown>
- JUnit 5 用户指南。<https://junit.org/junit5/docs/current/user-guide/>
- Testcontainers。<https://testcontainers.com/>
- Wikipedia，“Test fixture”。<https://en.wikipedia.org/wiki/Test_fixture>
