---
title: 哑对象
slug: 哑对象
category: testing
kind: pattern
summary: 传入一个被测代码从不使用的占位对象，只是为了满足一个参数列表或构造函数，使测试保持简短，并直白地说明什么是无关紧要的。
aliases:
  - Dummy
  - 哑参数
  - 哑值
  - 占位符
  - Dummy parameter
  - Dummy value
  - Placeholder
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - test-readability
related:
  - 测试替身
  - 测试桩
  - 伪对象
  - 测试间谍
  - 空对象模式
  - 对象母亲
  - 测试数据生成器
  - 接口隔离原则
---
# 哑对象

## 概要

哑对象是一个你只是因为一个签名要求才传入的参数。被测代码存储它或忽略它，但在测试所演练的路径上从不调用它。使用一个哑对象可以让无关的设置远离测试，并让读者一眼就明白“这个参数在被检查的东西中不起任何作用”。一个好的哑对象在有任何东西接触它时都会大声地失败。

## 别名

Dummy、哑参数（dummy parameter）、哑值（dummy value）、占位符（placeholder）。Gerard Meszaros 在 *xUnit Test Patterns* 中列出了这些名称，在那里哑对象是五种[测试替身](https://en.wikipedia.org/wiki/Test_double)中最简单的一种。他把它与值模式归为一组，因为它是因其无关性而不是因为任何行为而被选择的。

## 意图

当一个值与被测试的行为无关时，用尽可能廉价的替身满足一个必需的参数、字段或构造函数参数，并让这种无关性变得明确。

## 问题

你想测试一张发票是否正确地把它的明细项加总起来。`Invoice` 构造函数接受一个 `Customer`，因为发票最终会打印一个账单地址并查找一个付款条件。构建一位真实的客户意味着要构建一个 `Address`、一个 `PaymentTerms` 对象和一个 `CreditProfile`，而后者又需要一个征信机构客户端。这一切都不会影响你来测试的那个算术。

于是测试长出了十行与它的要点毫无关系的设置。更糟糕的是，那些行说的是错误的东西：一位读者看到一位位于里斯本、付款条件为 30 天净额、信用额度为 5,000 欧元的客户，会合理地以为这些细节对小计很重要。当后来有人给 `Customer` 添加了一个必需的字段时，这个测试也会破裂，尽管它从来不关心客户。Meszaros 把这类普遍的问题称为一个晦涩的测试：测试的本质细节被埋在了附带的细节之下。

同样的事情也发生在服务上。一个 `ParcelPlanner` 在它的构造函数中接受一个日志器、一个指标客户端和一个告警客户端，而你正在测试一个把商品拆分成包裹的纯方法。为方法从不接触的对象构造真实的协作者或者精心配置的模拟对象，是浪费精力，也是误导性的噪声。

## 背景与制约因素

- **签名是由生产需求决定的。** 构造函数和方法要求一些特定代码路径可能不会使用的参数。
- **测试就是文档。** 测试中的每一个值都在暗示它很重要。无关的细节会误导读者。
- **设置的代价应当与相关性相匹配。** 为未使用的参数构建复杂的对象会拖慢编写和维护。
- **悄无声息的误用是危险的。** 如果一个“哑对象”暗中被使用了，测试可能会因为错误的原因而通过。
- **类型系统会抵制占位符。** 在 TypeScript 中，`null` 或 `{}` 通常需要一个类型转换，而一个撒谎的类型转换可能会隐藏一个真实的依赖。

## 解决方案

传入一个符合所需类型、不携带任何有意义的状态并且什么也不做的对象。给它起一个让读者知道它是占位符的名字（`dummyCustomer`、`unusedLogger`）。理想情况下，让它在任何成员被访问时都抛出一个描述性的错误，使得在 SUT 开始依赖它的那一天，测试会立即失败并指出原因。

参与者有：

- **被测系统（SUT）**：其签名要求这个参数的代码。
- **所需的协作者类型**：参数被声明为的那个接口或类。
- **哑对象**：一个从未被有意义地使用的、属于那个类型的替身。
- **测试**：传入哑对象，并只对不涉及它的行为进行断言。

一个哑对象与其他替身的区别在于对它的期望。一个[测试桩](../测试桩/)必须返回有用的值，一个[测试间谍](../测试间谍/)必须记录调用，而一个[伪对象](../伪对象/)必须能够工作。一个哑对象只需要存在。

## 结构

```mermaid
flowchart LR
    T[Test] -->|creates| D["dummy Customer"]
    T -->|"new Invoice(dummy, taxPolicy)"| S[Invoice SUT]
    T -->|"addLine, subtotalCents"| S
    S -.->|"holds reference, never calls"| D
    D -.->|"throws if touched"| X[Descriptive error]
```

测试创建一个哑对象，并把它连同那些重要的协作者一起交给 SUT。SUT 保存了对哑对象的一个引用，但在测试所演练的路径上，从不读取它，也从不调用它。如果未来的某次变更确实接触了它，哑对象就会抛出一个错误，指明它自己以及被访问的那个成员。

## 示例

生产代码：一张需要一位客户用于渲染、需要一个税收策略用于计算总额的发票。

```typescript
export interface Customer {
  readonly id: string;
  readonly billingAddress: { line1: string; city: string; country: string };
  paymentTermsDays(): number;
}

export interface TaxPolicy {
  rateFor(sku: string): number; // for example 0.23 for 23 percent
}

export class Invoice {
  private readonly lines: Array<{ sku: string; unitPriceCents: number; quantity: number }> = [];

  constructor(private readonly customer: Customer, private readonly taxPolicy: TaxPolicy) {}

  addLine(sku: string, unitPriceCents: number, quantity: number): void {
    if (quantity <= 0) throw new RangeError("quantity must be positive");
    this.lines.push({ sku, unitPriceCents, quantity });
  }

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  }

  taxCents(): number {
    return this.lines.reduce(
      (sum, l) => sum + Math.round(l.unitPriceCents * l.quantity * this.taxPolicy.rateFor(l.sku)),
      0,
    );
  }

  dueDate(issuedOn: Date): Date {
    const due = new Date(issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays());
    return due;
  }
}
```

一个可复用的哑对象工厂。它使用一个 `Proxy`，使任何属性访问都会抛出异常，但对运行时和断言库在检查或等待一个值时所进行的少数符号查找和 `then` 查找例外。

```typescript
export function dummy<T extends object>(name: string): T {
  return new Proxy({} as T, {
    get(_target, property) {
      if (typeof property === "symbol" || property === "then") return undefined;
      throw new Error(`Dummy ${name} was used: tried to access "${property}". Pass a real object, stub, or fake instead.`);
    },
  });
}
```

测试。算术测试传入一个哑客户，而确实需要客户的到期日测试则改用一个最小的测试桩。

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const flatTax: TaxPolicy = { rateFor: () => 0.2 };

test("subtotal sums unit price times quantity across lines", () => {
  const invoice = new Invoice(dummy<Customer>("customer"), flatTax);
  invoice.addLine("MUG-01", 1_250, 2);
  invoice.addLine("TEA-02", 899, 1);

  assert.equal(invoice.subtotalCents(), 3_399);
});

test("tax is computed per line and rounded to the cent", () => {
  const invoice = new Invoice(dummy<Customer>("customer"), flatTax);
  invoice.addLine("MUG-01", 1_249, 1);

  assert.equal(invoice.taxCents(), 250);
});

test("due date follows the customer's payment terms", () => {
  const net30: Customer = { ...dummy<Customer>("customer"), paymentTermsDays: () => 30 };
  const invoice = new Invoice(net30, dummy<TaxPolicy>("taxPolicy"));

  assert.deepEqual(invoice.dueDate(new Date("2026-04-01T00:00:00Z")), new Date("2026-05-01T00:00:00Z"));
});
```

最后一个测试中有一个值得说清楚的陷阱：展开一个代理只会复制它自己的可枚举属性，而这个代理没有任何属性，所以 `net30` 是一个只有一个方法的普通对象。如果 `dueDate` 后来读取了 `customer.billingAddress`，它得到的是 `undefined` 而不是一个错误。对于一个测试桩来说这是可以接受的，但它说明了为什么一个哑对象应当按原样传入，而永远不要被部分地“填充”。当一个测试需要某些行为时，编写一个正式的[测试桩](../测试桩/)。

下面是同一个思想应用在服务构造函数上，那是哑对象最常见的地方：

```typescript
interface Logger { info(message: string, fields?: Record<string, unknown>): void }
interface Alerting { page(summary: string): Promise<void> }

export class ParcelPlanner {
  constructor(
    private readonly maxParcelGrams: number,
    private readonly logger: Logger,
    private readonly alerting: Alerting,
  ) {}

  split(items: ReadonlyArray<{ sku: string; grams: number }>): Array<Array<{ sku: string; grams: number }>> {
    const parcels: Array<Array<{ sku: string; grams: number }>> = [];
    let current: Array<{ sku: string; grams: number }> = [];
    let weight = 0;
    for (const item of [...items].sort((a, b) => b.grams - a.grams)) {
      if (item.grams > this.maxParcelGrams) throw new RangeError(`${item.sku} exceeds parcel limit`);
      if (weight + item.grams > this.maxParcelGrams) {
        parcels.push(current);
        current = [];
        weight = 0;
      }
      current.push(item);
      weight += item.grams;
    }
    if (current.length > 0) parcels.push(current);
    return parcels;
  }
}

test("items are packed heaviest first into parcels under the limit", () => {
  const planner = new ParcelPlanner(5_000, dummy<Logger>("logger"), dummy<Alerting>("alerting"));

  const parcels = planner.split([
    { sku: "KETTLE", grams: 1_800 },
    { sku: "CAST-IRON-PAN", grams: 3_900 },
    { sku: "MUG-01", grams: 400 },
  ]);

  assert.deepEqual(parcels.map((p) => p.map((i) => i.sku)), [["CAST-IRON-PAN"], ["KETTLE", "MUG-01"]]);
});
```

## 何时使用

- 一个构造函数或方法需要一个被测试的路径从不接触的协作者。
- 构建这个参数的一个真实实例代价高昂、涉及无关的依赖，或者会招来无关的细节。
- 你希望测试传达出一个参数是无关的，而不仅仅是让读者去猜。
- 你希望在一个本应无关的依赖变得相关时得到一个早期警告。
- 你正在设置一个夹具对象（例如一个订单），它的必需字段包括测试并不关心的对象。

## 何时不使用

- SUT 从参数中读取数据。使用一个[测试桩](../测试桩/)，或者一个用[测试数据生成器](../测试数据生成器/)构建的真实值对象。
- 测试需要验证对参数的一次调用。使用一个[测试间谍](../测试间谍/)或[模拟对象](../模拟对象/)。
- 参数是一个简单的值类型，例如一个字符串或一个小的记录。一个像 `"irrelevant-sku"` 这样的字面值比一个代理更清晰。
- 生产代码本身需要一个无害的、什么也不做的协作者，例如一个丢弃输出的日志器。那是一个[空对象模式](../空对象模式/)，一个具有安全行为的生产设计选择，而不是一个会抛出异常的测试占位符。
- 你发现自己要给一个类的每一个测试都传入三四个哑对象。那表明有一个做得太多的构造函数；考虑拆分这个类，或者应用[接口隔离原则](../接口隔离原则/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 从测试中移除了无关的设置 | 在静态类型语言中需要类型转换或代理 |
| 明确地说明了哪些输入无关紧要 | 一个不会抛出异常的哑对象（例如 `{} as Customer`）可能会隐藏真实的使用 |
| 创建它几乎没有任何代价 | 频繁使用哑对象可能会掩盖 SUT 中的一个设计问题 |
| 一个会抛出异常的哑对象能发现新的、意料之外的依赖 | 会抛出异常的代理可能会绊倒检查对象的调试器和美化打印工具 |
| 让测试不受无关类型变更的影响 | 如果 SUT 的路径发生了变化，测试覆盖的内容可能会悄无声息地少于预期 |

核心矛盾在于简短与安全之间。最短的哑对象是 `null` 或 `{} as Customer`：一个记号，零繁文缛节，而如果 SUT 开始使用它，则没有任何保护，那时测试会以一个晦涩的 `TypeError` 失败，或者更糟，通过读取 `undefined` 而通过。一个会抛出异常的哑对象只需要一次性地编写一个辅助函数，之后就能把每一次误用都变成一个清晰的、有名字的错误。在 TypeScript 中，每个代码库只需编写一次那个辅助函数，并在各处使用它。

## 实现要点

- **优先选择抛出异常而不是悄无声息。** `null as unknown as Customer` 能够编译通过，但一次误用会在远离原因的地方浮现出来。上面的代理指明了哑对象和成员。
- **让运行时的探查通过。** 测试运行器、`util.inspect` 和 `await` 会检查符号和一个 `then` 属性。对这些返回 `undefined` 可以避免虚假的失败。
- **按意图给哑对象命名。** `dummy<Customer>("customer")` 或者一个名为 `anyCustomer` 的变量，比 `customer` 告诉读者的更多。
- **可选参数胜过哑对象。** 如果生产代码确实可以在没有某个协作者的情况下工作，就考虑让它成为可选的，而不是强迫每一个调用者（和测试）都提供一个。
- **还有哑值。** 对于基本类型的参数，Meszaros 建议使用明显无意义的字面值。像 `"unused-order-id"` 或 `-1` 这样的值和一个哑对象一样清晰地表明了无关性。
- **模拟库。** 一个没有任何期望的严格模拟对象的行为就像一个会抛出异常的哑对象：任何调用都会让测试失败。一个宽松的模拟对象的行为则像一个悄无声息的哑对象，并继承了它的风险。

## 已知应用

- Meszaros 的典型示例在测试明细项时把一个 `DummyCustomer` 传给一个 `Invoice` 构造函数，这与上面示例的场景相同。
- Mockito 的 `mock(Customer.class)` 经常在 Java 测试中被用作一个哑对象：一个在被调用时返回默认值的占位符。
- Jest 和 Vitest 的用户通常为测试不演练的协作者传入 `{} as Logger` 或 `jest.fn()` 占位符。
- Python 的 `unittest.mock` 文档提供了 `sentinel` 对象，即测试传递穿过代码并按身份进行比较的唯一占位符，这是哑值的一个近亲。

## 相关模式

- [测试替身](../测试替身/)：总称；哑对象是完全没有行为的那种替身。
- [测试桩](../测试桩/)：当 SUT 确实从协作者那里读取数据时使用。
- [测试间谍](../测试间谍/)：当测试必须检查对协作者的调用时使用。
- [伪对象](../伪对象/)：当 SUT 需要协作者能够工作时使用。
- [空对象模式](../空对象模式/)：一个具有安全的、什么也不做的行为的生产对象；哑对象则是一个永远不应当被使用的测试占位符。
- [对象母亲](../对象母亲/)：当值确实重要时，提供逼真的、有名字的测试对象。
- [测试数据生成器](../测试数据生成器/)：用合理的默认值构建对象，对于值对象来说，常常是比哑对象更好的选择。
- [接口隔离原则](../接口隔离原则/)：每个测试有许多哑对象，常常表明一个接口太宽了。

## 参考文献与延伸阅读

- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。<https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros，“Dummy Object”，xunitpatterns.com。<http://xunitpatterns.com/Dummy%20Object.html>
- Martin Fowler，“Mocks Aren't Stubs”，martinfowler.com，2007 年。<https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler，“TestDouble”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/TestDouble.html>
- Google Testing Blog，“Testing on the Toilet: Know Your Test Doubles”，2013 年。<https://testing.googleblog.com/2013/07/testing-on-toilet-know-your-test-doubles.html>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google*，O'Reilly，2020 年，第 13 章，“Test Doubles”。<https://abseil.io/resources/swe-book/html/ch13.html>
- Microsoft，“Unit testing best practices for .NET”，Microsoft Learn。<https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- MDN Web Docs，“Proxy”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
