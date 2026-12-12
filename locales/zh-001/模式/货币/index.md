---
title: 货币
slug: 货币
category: enterprise-application
kind: pattern
summary: 把一笔货币金额表示为一个值对象，它把一个精确的金额与其币种配对，并拥有关于它的算术、舍入、分配和格式化规则。
aliases:
  - 货币金额
  - Monetary Amount
tags:
  - poeaa
  - value-object
  - finance
  - precision
related:
  - 值对象
  - 不可变对象
  - 基本类型偏执
  - 嵌入值
  - 以对象取代基本类型
  - 品牌类型
  - 幺半群
---
# 货币

## 概要

货币是一个[值对象](../值对象/)，它把一个精确的金额与其币种放在一起，并且知道如何对自身进行加、减、乘、舍入、拆分和格式化。它取代了导致大多数金钱缺陷的浮点数和松散的币种字符串。不同币种的两笔金额拒绝相加，一次拆分永远不会丢失一分钱，而舍入是有意为之的，在一个地方，按照一条具名的规则进行。

## 别名

货币金额（Monetary Amount），这是 Java 货币 API（JSR 354）所使用的名称。

## 意图

通过给货币金额一个属于它们自己的、带有正确操作的不可变类型，让人们无法对金钱做那些常见的错误的事情（混用币种、丢失精度、不一致地舍入、在拆分中丢掉零头）。

## 问题

设想一家在美国、欧元区和日本销售的网上商店。价格是 `number` 字段，而币种住在订单上一个单独的 `currency` 字段中，前提是有人记得设置它。

这些缺陷在一年之内就进入了生产环境：

- **浮点漂移。** 在 JavaScript 中，`0.1 + 0.2` 等于 `0.30000000000000004`。大多数十进制小数无法用二进制[浮点运算](https://en.wikipedia.org/wiki/Floating-point_arithmetic)精确地存储，所以对许多明细行计算出的总额偶尔会与支付服务商相差一分钱，而对账程序会标记这个订单。
- **混合的币种。** 一个购物车里包含一张以欧元购买的礼品卡和以美元标价的商品，它把这两个数字加在一起。客户为 50 美元和 20 欧元被收取了 70 “美元”。
- **错误的辅币单位。** 代码假设每一种货币都有“分”。日元没有辅币单位，所以 ¥1,500 被作为 150,000 发送给支付服务商；而科威特第纳尔有三位小数，所以它的价格被过早地舍入了。
- **丢失的零头。** 一次 100.00 美元的促销被平均拆分到三个订单明细行上：每一行得到 33.33 美元，而 0.01 美元从账目中消失了。
- **不一致的舍入。** 税费在购物车中按四舍五入舍入，在发票中按四舍六入五成双舍入，在退款服务中则被截断，所以同一个订单有三个总额。

每一次修复都是局部的，而缺陷不断地卷土重来，因为数字类型根本不知道它是钱。这是代价最高昂的[基本类型偏执](../基本类型偏执/)。

## 背景与制约因素

- **金钱必须是精确的。** 会计和支付系统对账到最小的货币单位，而审计人员会注意到缺失的一分钱。
- **每一笔金额都有一个币种。** 没有币种的金额是没有意义的，而不同币种的金额在没有一个显式汇率的情况下无法合并。
- **货币的精度各不相同。** [ISO 4217](https://en.wikipedia.org/wiki/ISO_4217) 为每一种货币分配了辅币单位的位数：美元和欧元为两位，日元为零位，科威特第纳尔为三位。
- **有些操作必须舍入。** 应用一个 15% 的折扣或一个税率会产生不足一分的零头，而舍入规则是一项业务或监管上的决定。
- **拆分必须加总一致。** 把一笔金额分配到各个明细行、各期分期付款或各个参与方，必须精确地保持总额。
- **开发者会顺手使用数字。** 普通的数字很方便，并且在所有地方都受到支持：JSON、数据库、图表。

## 解决方案

创建一个不可变的 `Money` 类型，它有两个字段：一个精确的金额和一个币种。给它领域所需要的操作，并让每一个操作都是正确的：

- **精确的表示。** 把金额存储为辅币单位（分、便士、日元）的整数计数，或者存储为一个任意精度的十进制数。永远不要存储为一个二进制浮点数。
- **币种安全的算术。** 加法、减法和比较会检查两个操作数是否共享同一个币种，如果不是就抛出异常。
- **显式的舍入。** 乘以一个系数（一个税率、一个折扣、一个汇率）时要接受一个[舍入](https://en.wikipedia.org/wiki/Rounding)模式，并带有一个合理的默认值，例如“四舍六入五成双”（银行家舍入法）。
- **分配。** 按比例拆分时会分发剩余的辅币单位，使各部分之和总是等于整体。
- **在边缘进行格式化。** 感知区域设置的显示是一个方法，与所存储的金额分开。

Fowler 在 *Patterns of Enterprise Application Architecture*（PoEAA）中把货币作为基础模式之一来介绍，而他的论述强调了同样的几点：让币种与金额待在一起，小心对待舍入，并提供一个不会丢失零头的分配方法。货币是值对象最广为使用的例子，所以那个条目中的一切（不可变性、值相等性、在构造时进行校验）在这里也同样适用。

参与者有：

- **货币**：带有金额、币种和操作的不可变值。
- **币种**：ISO 4217 代码及其辅币单位位数。
- **舍入模式**：传递给那些可能产生零头的操作的一条具名规则。
- **汇率来源**（可选）：一个在币种之间进行显式转换的外部服务；货币本身从不进行隐式转换。

## 结构

```mermaid
classDiagram
    class Money {
        <<value object>>
        +minor: bigint
        +currency: Currency
        +of(amount, currency)$ Money
        +plus(other) Money
        +minus(other) Money
        +times(factor, rounding) Money
        +allocate(ratios) Money[]
        +equals(other) boolean
        +format(locale) string
    }
    class Currency {
        <<ISO 4217 code>>
        minor unit digits
    }
    class RoundingMode {
        <<enumeration>>
        half-even
        half-up
        floor
        ceiling
    }
    Money --> Currency
    Money ..> RoundingMode : uses when multiplying
```

一个 `Money` 值把一个以 `bigint` 表示的辅币单位计数与一个 `Currency` 配对。合并两个值的操作首先检查币种。可能产生不足一个辅币单位的零头的操作接受一个 `RoundingMode`。分配和格式化是值上的方法，所以调用者永远不会接触原始的整数。

## 示例

这个实现把辅币单位存储在一个 `bigint` 中，所以它对于任何金额都是精确的，并以字符串的形式接受十进制系数，使 `"0.0825"` 永远不会被变成一个不精确的二进制小数。

```typescript
const MINOR_DIGITS = { USD: 2, EUR: 2, GBP: 2, JPY: 0, KWD: 3 } as const;
export type Currency = keyof typeof MINOR_DIGITS;
export type RoundingMode = "half-even" | "half-up" | "floor" | "ceiling";

export class CurrencyMismatchError extends Error {
  constructor(a: Currency, b: Currency) {
    super(`Cannot combine ${a} with ${b}`);
    this.name = "CurrencyMismatchError";
  }
}

// Parse a decimal string such as "0.0825" into an exact ratio [numerator, denominator].
function toRatio(value: string): [bigint, bigint] {
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(value.trim());
  if (!match) throw new RangeError(`Not a decimal number: "${value}"`);
  const [, minus, whole = "0", fraction = ""] = match;
  const numerator = BigInt(whole + fraction) * (minus ? -1n : 1n);
  return [numerator, 10n ** BigInt(fraction.length)];
}

// Integer division with an explicit rounding rule. "half-up" rounds ties away from zero.
function divide(n: bigint, d: bigint, mode: RoundingMode): bigint {
  if (d < 0n) [n, d] = [-n, -d];
  const q = n / d; // truncates toward zero
  const r = n % d;
  if (r === 0n) return q;
  const sign = n < 0n ? -1n : 1n;
  const twiceRemainder = (r < 0n ? -r : r) * 2n;
  switch (mode) {
    case "floor": return sign < 0n ? q - 1n : q;
    case "ceiling": return sign > 0n ? q + 1n : q;
    case "half-up": return twiceRemainder >= d ? q + sign : q;
    case "half-even":
      if (twiceRemainder !== d) return twiceRemainder > d ? q + sign : q;
      return q % 2n === 0n ? q : q + sign;
  }
}

export class Money {
  private constructor(readonly minor: bigint, readonly currency: Currency) {
    Object.freeze(this);
  }

  static of(amount: string, currency: Currency): Money {
    const [n, d] = toRatio(amount);
    const scaled = n * 10n ** BigInt(MINOR_DIGITS[currency]);
    if (scaled % d !== 0n) throw new RangeError(`${amount} is more precise than ${currency} allows`);
    return new Money(scaled / d, currency);
  }

  static ofMinor(minor: bigint, currency: Currency): Money {
    return new Money(minor, currency);
  }

  static zero(currency: Currency): Money {
    return new Money(0n, currency);
  }

  plus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minor + other.minor, this.currency);
  }

  minus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minor - other.minor, this.currency);
  }

  times(factor: string, rounding: RoundingMode = "half-even"): Money {
    const [n, d] = toRatio(factor);
    return new Money(divide(this.minor * n, d, rounding), this.currency);
  }

  // Split by integer ratios; leftover minor units go to the first parts, so the sum is exact.
  allocate(ratios: readonly number[]): Money[] {
    if (ratios.length === 0 || ratios.some((r) => !Number.isInteger(r) || r < 0)) {
      throw new RangeError("Ratios must be non-negative integers");
    }
    const total = ratios.reduce((sum, r) => sum + BigInt(r), 0n);
    if (total === 0n) throw new RangeError("Ratios must not all be zero");

    const parts = ratios.map((r) => (this.minor * BigInt(r)) / total);
    let remainder = this.minor - parts.reduce((sum, p) => sum + p, 0n);
    const step = remainder < 0n ? -1n : 1n;
    for (let i = 0; remainder !== 0n; i = (i + 1) % parts.length) {
      if (ratios[i] === 0) continue;
      parts[i] = (parts[i] ?? 0n) + step;
      remainder -= step;
    }
    return parts.map((p) => new Money(p, this.currency));
  }

  equals(other: Money): boolean {
    return this.currency === other.currency && this.minor === other.minor;
  }

  compareTo(other: Money): -1 | 0 | 1 {
    this.assertSameCurrency(other);
    return this.minor < other.minor ? -1 : this.minor > other.minor ? 1 : 0;
  }

  get isNegative(): boolean { return this.minor < 0n; }

  toDecimal(): string {
    const digits = MINOR_DIGITS[this.currency];
    const abs = (this.minor < 0n ? -this.minor : this.minor).toString().padStart(digits + 1, "0");
    const whole = digits ? abs.slice(0, -digits) : abs;
    const fraction = digits ? "." + abs.slice(-digits) : "";
    return (this.minor < 0n ? "-" : "") + whole + fraction;
  }

  // Display only: Number() is exact enough for formatting realistic amounts, never for arithmetic.
  format(locale = "en-US"): string {
    const digits = MINOR_DIGITS[this.currency];
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: this.currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(Number(this.toDecimal()));
  }

  toString(): string { return `${this.toDecimal()} ${this.currency}`; }
  toJSON(): { amount: string; currency: Currency } { return { amount: this.toDecimal(), currency: this.currency }; }

  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new CurrencyMismatchError(this.currency, other.currency);
  }
}
```

现在，逐一来看本条目开头的那些问题：

```typescript
// Exact sums: no floating-point drift.
const lines = [Money.of("0.10", "USD"), Money.of("0.20", "USD")];
const sum = lines.reduce((acc, m) => acc.plus(m), Money.zero("USD"));
console.log(sum.toString()); // "0.30 USD"

// Discounts and tax round once, by a named rule.
const subtotal = Money.of("19.99", "USD").times("3");       // 59.97 USD
const discount = subtotal.times("0.15");                      // 8.9955 -> 9.00 USD (half-even)
const taxed = subtotal.minus(discount).times("1.0825");       // 50.97 * 1.0825 = 55.175025 -> 55.18 USD
console.log(discount.toString(), taxed.format());             // "9.00 USD" "$55.18"

// Currencies with different minor units.
console.log(Money.of("1500", "JPY").minor);                   // 1500n, not 150000n
console.log(Money.of("12.345", "KWD").format("en-US"));       // "KWD 12.345"
// Money.of("12.345", "USD") throws: more precise than USD allows

// Splits never lose a cent.
const promo = Money.of("100.00", "USD").allocate([1, 1, 1]);
console.log(promo.map(String));                               // ["33.34 USD", "33.33 USD", "33.33 USD"]
const commission = Money.of("0.05", "USD").allocate([70, 30]);
console.log(commission.map(String));                          // ["0.04 USD", "0.01 USD"]

// Mixing currencies is an error, not a silent wrong total.
try {
  Money.of("50.00", "USD").plus(Money.of("20.00", "EUR"));
} catch (error) {
  console.log((error as Error).message);                      // "Cannot combine USD with EUR"
}
```

货币兑换有意地不作为 `Money` 上一个获取汇率的方法。它是一个显式接受汇率的单独服务，使汇率的来源和时间戳可以被记录下来：

```typescript
interface ExchangeRate { from: Currency; to: Currency; rate: string; asOf: Date }

// Lives in the same module as Money, so it can reuse toRatio and divide.
function convert(amount: Money, rate: ExchangeRate, rounding: RoundingMode = "half-even"): Money {
  if (amount.currency !== rate.from) throw new CurrencyMismatchError(amount.currency, rate.from);
  const [n, d] = toRatio(rate.rate);
  const digitsDelta = MINOR_DIGITS[rate.to] - MINOR_DIGITS[rate.from];
  const numerator = amount.minor * n * 10n ** BigInt(Math.max(digitsDelta, 0));
  const denominator = d * 10n ** BigInt(Math.max(-digitsDelta, 0));
  return Money.ofMinor(divide(numerator, denominator, rounding), rate.to); // one rounding step
}

const yen = convert(Money.of("25.00", "USD"), { from: "USD", to: "JPY", rate: "151.37", asOf: new Date() });
console.log(yen.toString()); // "3784 JPY" (25 * 151.37 = 3784.25, rounded)
```

## 何时使用

- 你的系统存储、计算或显示货币金额：价格、发票、付款、工资、分类账、预算。
- 不止一种币种的金额可能出现在系统中的任何地方，即使很少见。
- 你会应用产生不足一个辅币单位的零头的百分比、税率、折扣或汇率。
- 你会把金额拆分到各个明细行、各期分期付款、各个合作伙伴或各个账户，并且必须保持总额不变。
- 与一个支付服务商、银行或会计系统的对账必须精确到分。

## 何时不使用

- 对于有着它们自己规则的非货币量（重量、时长、百分比）。为每一种量使用一个专门的值对象，例如一个带有单位的数量类型。
- 对于大批量的数值分析（风险模拟、价格预测），在那里近似的浮点结果是可以接受的，而分配对象又太慢。当结果变成有人将要支付的金额时，再转换为货币。
- 对于低于该币种辅币单位的小数价格，例如按单位计费的云服务定价或精确到十分之一分的燃油价格。为这些使用一个任意精度的十进制“费率”类型，只在你计算出一笔应付金额时才产生货币。
- 作为隐藏货币兑换的一种方式。如果代码需要比较不同币种的金额，就让它显式地调用一个兑换服务。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 精确的算术；没有浮点漂移 | 每一次算术操作都会分配一个新的对象 |
| 币种不匹配会大声地失败，而不是产生错误的总额 | 序列化、持久化和 API 契约需要显式的映射 |
| 舍入是显式的、具名的并且一致的 | 开发者必须学会不为了方便而把它拆包成 `number` |
| 分配精确地保持总额 | 币种元数据（辅币位数）必须得到维护，并偶尔需要更新 |
| 一个实现格式化和解析的地方 | `bigint` 和十进制值无法与现有的数值代码和库自由地混用 |

核心矛盾在于正确性与便利性之间。普通的数字毫无阻碍地流向各处，并且悄无声息地失败，每次一分钱。一个货币类型在每一条边界（JSON、数据库列、图表库）上都增加了摩擦，而作为交换，它让代价最高昂的几类缺陷变得不可能发生。当你在边缘进行转换时，即在解析一个请求时和写出一个响应时，并且在两者之间的所有地方都只使用货币，摩擦是最小的。

## 实现要点

- **选择表示方式。** 整数辅币单位（如示例所示）简单而快速；一个任意精度的十进制数（Java 中的 `BigDecimal`、C# 中的 `decimal`、Python 中的 `decimal.Decimal`）对于中间精度更加灵活。避免用 JavaScript 的 `number` 来存储：它只对不超过 2^53 − 1 的整数是精确的，而对大多数十进制小数则根本不精确。
- **存储两个列。** 持久化一个金额列（一个辅币单位的整数或一个 `DECIMAL` 类型）和一个币种列，用[嵌入值](../嵌入值/)进行映射。永远不要把金钱存储在一个二进制浮点列中。
- **在网络上传输字符串。** 在 JSON 中把金额表示为十进制字符串或者整数辅币单位，并带上一个显式的币种代码，同时在文档中说明是哪一种。许多支付 API 使用整数辅币单位；查看每一家服务商关于零小数位货币的规则。
- **与业务方一起决定舍入。** 税务机关和会计政策规定了舍入规则，有时按明细行，有时按发票。让模式成为一个参数，而不是一个隐藏的常量。
- **晚一些舍入。** 让中间结果保持不舍入（或者使用一个更高精度的类型），并在金额变为应付的那一刻舍入一次，使反复的舍入不会累积。
- **分配的顺序很重要。** 示例把剩余的单位给了前面的部分。如果在多次运行中公平性很重要，就轮换起始位置，或者把剩余部分给比例最大的那些部分。
- **把币种元数据当作数据。** 辅币单位位数来自 ISO 4217，并且偶尔会改变；从一个有人维护的来源加载它们，而不是把常量散落各处。
- **考虑为网络传输格式使用品牌类型。** 一个诸如 `MinorUnits` 之类的[品牌类型](../品牌类型/)可以在原始整数变成货币之前，防止它们在边界上被弄混。
- **在加法下，货币对于每一种币种构成一个幺半群。** 零是单位元，而加法满足结合律，这让对集合求和以及并行聚合都是安全的。参见[幺半群](../幺半群/)。

## 已知应用

- Java 货币 API，即 JSR 354，定义了 `MonetaryAmount` 和 `CurrencyUnit`；Moneta 是它的参考实现。
- Joda-Money 为 Java 提供了不可变的 `Money` 和 `BigMoney` 类。
- Dinero.js 是一个用于创建、计算和格式化不可变货币对象的 JavaScript 和 TypeScript 库。
- Ruby 的 Money gem 在 Rails 应用程序中被广泛使用，它把一个以辅币单位表示的整数金额与一个币种配对，并支持分配。
- 诸如 Stripe 之类的支付 API 以该币种最小单位的整数来接收金额，并单独说明零小数位货币，这就是系统边界上的货币表示。

## 相关模式

- [值对象](../值对象/)：货币是典型的值对象；不可变性、值相等性和校验全都来自那里。
- [不可变对象](../不可变对象/)：货币值从不被修改，这使它们可以安全地被共享和缓存。
- [基本类型偏执](../基本类型偏执/)：货币所治愈的坏味道，通常是其代价最高昂的形式。
- [以对象取代基本类型](../以对象取代基本类型/)：引入货币以取代数字的重构手法。
- [嵌入值](../嵌入值/)：把金额和币种存储为所属数据行的列。
- [品牌类型](../品牌类型/)：一种更轻量的、仅在编译时生效的防护，用于边界上的原始金额。
- [幺半群](../幺半群/)：同币种加法所形成的代数结构，对聚合很有用。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。最初的目录条目，“Money”，包括分配。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Money”，martinfowler.com 上的目录摘要。<https://martinfowler.com/eaaCatalog/money.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。值对象，而货币是其标准的例子。
- Kent Beck，*Test-Driven Development: By Example*，Addison-Wesley，2002 年。第一部分一个测试接一个测试地开发了一个多币种的 Money 类。
- JSR 354，“Money and Currency API”，Java Community Process。<https://jcp.org/en/jsr/detail?id=354>
- Joda-Money 项目文档。<https://www.joda.org/joda-money/>
- Python 文档，“decimal: Decimal fixed-point and floating-point arithmetic”。<https://docs.python.org/3/library/decimal.html>
- Stripe 文档，“Supported currencies”，包括零小数位货币。<https://docs.stripe.com/currencies>
- MDN Web Docs，“Intl.NumberFormat”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/NumberFormat>
- Wikipedia，“ISO 4217”。<https://en.wikipedia.org/wiki/ISO_4217>
