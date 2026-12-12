---
title: 基本类型偏执
slug: 基本类型偏执
category: code-smells
kind: code-smell
summary: 诸如金额、标识符、电子邮件地址和单位之类的领域概念，是用裸露的字符串和数字来表示的，而不是用属于它们自己的类型。
aliases:
  - 基本类型偏执
  - 字符串类型化的代码
  - Stringly Typed Code
tags:
  - refactoring
  - type-safety
  - domain-modeling
  - value-objects
related:
  - 值对象
  - 品牌类型
  - 解析-而非验证
  - 以对象取代基本类型
  - 数据泥团
  - 货币
  - 魔法数字
  - 重复的-switch
---
# 基本类型偏执

## 概要

基本类型偏执是用语言的内置类型来表示领域思想的习惯：用一个 `number` 表示价格，用一个 `string` 表示客户 ID，用一个 `string` 表示电子邮件地址，用一个 `string` 表示订单状态，用一个 `number` 表示距离，而单位住在一条注释之中。代码能够编译，但类型几乎什么也没说，所以关于这些值的规则（有效的格式、允许的操作、单位、货币）最终要么散落各处，要么缺失了。解药是给每一个概念一个属于它自己的小类型，并让它承载自己的规则。

## 症状

- 满是 `string` 和 `number` 的函数签名，所有的解释工作都由参数名来完成：`transfer(fromAccountId: string, toAccountId: string, amount: number, currency: string)`。
- 对同一种格式（电子邮件、邮政编码、SKU、电话号码）的验证在许多入口点被重复，常常使用略有不同的正则表达式。
- 用注释或命名约定代替类型：`timeoutMs`、`priceCents`、`weightKg`、`// ISO 4217 code`。
- 忽略含义的算术：把不同货币的金额相加，把以秒为单位的时长与以毫秒为单位的时长进行比较，用浮点数对金额进行舍入。
- 保存在字符串或数字中的类型代码（`status: "pending" | "paid"` 好一些，但普通的 `string` 很常见），并在许多地方根据它们进行切换。参见[重复的 switch](../重复的-switch/)。
- 两种不同类别的标识符被调换的缺陷：在期望一个客户 ID 的地方传入了一个订单 ID。编译器无法捕捉到它，因为两者都是 `string`。
- 名为 `stringUtils` 或 `moneyHelpers` 之类的工具模块，其中保存的行为本应属于一个领域类型。

## 危害

类型是你所能拥有的最廉价的文档和最廉价的测试。基本类型偏执把两者都放弃了。

- **无效的值自由流动。** 一个 `string` 可以容纳任何东西，所以每一个接收电子邮件地址的函数，要么重新验证它，要么相信有人已经验证过了。在实践中，一些路径会忘记，而格式错误的数据会到达数据库或支付服务商。
- **混淆也能通过编译。** 当 ID、金额和单位共享一个基本类型时，调换它们就是一个无声的缺陷。单位混淆最著名的例子，是 NASA 在 1999 年失去的[火星气候探测者号](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter)，当时一个软件以磅力秒为单位产生冲量值，而另一个软件把它们作为牛顿秒来使用。你面临的风险要低一些，但机制是一样的。
- **行为没有家。** 金额需要舍入规则、货币检查和格式化。一个 `number` 无法容纳这些，所以它们散布到各个服务和辅助函数之中，而每一份副本的舍入方式都略有不同。当一条规则发生变化时，这种散布会导致[霰弹式修改](../霰弹式修改/)。
- **精度和表示方式泄漏出去。** 用浮点型的 `number` 表示金额，会招来像 `0.1 + 0.2 !== 0.3` 这样的错误。一旦表示方式在每一个地方都是一个裸露的基本类型，修改它（改为整数的最小货币单位，或者改为 `bigint`）就意味着要触及每一处使用。
- **代码隐藏了领域。** 一位读者看到 `(string, string, number, string)` 什么也学不到。一位读者看到 `(AccountId, AccountId, Money)` 就学到了领域。

简而言之，基本类型偏执恰恰在你的业务规则所在的地方放弃了[类型安全](https://en.wikipedia.org/wiki/Type_safety)。

## 成因

- **基本类型总是唾手可得。** 写下 `string` 不花任何成本；写一个类要花几分钟，还要起一个名称。在压力之下，基本类型每次都会胜出。
- **边界是基本类型的。** HTTP、JSON、SQL 和环境变量说的都是字符串和数字。读取它们的代码会保留基本类型，除非有人有意地进行转换。
- **认为小的类型是一种开销。** 一些开发者把只有一个字段的类视为繁文缛节，或者担心性能。在 TypeScript 中，一个品牌类型在运行时没有任何成本。
- **增量式的需求。** 在一家单一货币的商店中，价格一开始是一个 `number`。两年之后，这家商店也开始以欧元销售，而 `number` 已经无处不在。
- **用类型代码代替类型。** 把变体表示为一个字符串或整数代码，而不是表示为不同的类型或一个[标签联合](https://en.wikipedia.org/wiki/Tagged_union)，是这种异味的一种经典形式。

## 示例

一个市场平台的支付模块向卖家付款。一切都是基本类型。

```typescript
interface Payout {
  sellerId: string;
  orderId: string;
  amount: number;   // dollars, or is it cents?
  currency: string; // "USD", "EUR", ...
  email: string;
}

function platformFee(amount: number): number {
  return Math.round(amount * 0.12 * 100) / 100; // 12%, rounded to cents
}

function createPayout(orderId: string, sellerId: string, gross: number, currency: string, email: string): Payout {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error("Invalid email");
  return { sellerId, orderId, amount: gross - platformFee(gross), currency, email };
}

function totalPaidOut(payouts: Payout[]): number {
  return payouts.reduce((sum, p) => sum + p.amount, 0); // adds USD to EUR without complaint
}

// Arguments swapped: sellerId and orderId are both strings, so this compiles.
const p = createPayout("seller_81", "ord_1042", 199.99, "USD", "shop@example.com");
```

这段简短的代码中隐藏着四个问题。`orderId` 和 `sellerId` 在调用点被调换了，而没有任何东西注意到。`amount` 是浮点数形式的美元，所以费用可能会偏差一分钱。`totalPaidOut` 乐呵呵地把美元和欧元加在一起。而电子邮件的正则表达式是代码库中好几个正则表达式之一；卖家注册模块使用的是另一个。

这次重构对金额和电子邮件应用了[以对象取代基本类型](../以对象取代基本类型/)，并对标识符使用了一个[品牌类型](../品牌类型/)，它在运行时没有任何成本。

```typescript
// Identifiers: zero-cost nominal types.
declare const brand: unique symbol;
type Brand<T, B extends string> = T & { readonly [brand]: B };
export type SellerId = Brand<string, "SellerId">;
export type OrderId = Brand<string, "OrderId">;

export const SellerId = (raw: string): SellerId => {
  if (!raw.startsWith("seller_")) throw new Error(`Not a seller id: ${raw}`);
  return raw as SellerId;
};
export const OrderId = (raw: string): OrderId => {
  if (!raw.startsWith("ord_")) throw new Error(`Not an order id: ${raw}`);
  return raw as OrderId;
};

// Money: integer minor units plus a currency, with the rules inside.
export type Currency = "USD" | "EUR" | "GBP";

export class Money {
  private constructor(readonly minorUnits: number, readonly currency: Currency) {}

  static of(minorUnits: number, currency: Currency): Money {
    if (!Number.isSafeInteger(minorUnits)) throw new Error("Money must be a whole number of minor units");
    return new Money(minorUnits, currency);
  }

  static zero(currency: Currency): Money {
    return new Money(0, currency);
  }

  plus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minorUnits + other.minorUnits, this.currency);
  }

  minus(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.minorUnits - other.minorUnits, this.currency);
  }

  percent(rate: number): Money {
    return new Money(Math.round((this.minorUnits * rate) / 100), this.currency);
  }

  format(locale = "en-US"): string {
    return new Intl.NumberFormat(locale, { style: "currency", currency: this.currency }).format(this.minorUnits / 100);
  }

  private assertSameCurrency(other: Money): void {
    if (other.currency !== this.currency) throw new Error(`Cannot combine ${this.currency} with ${other.currency}`);
  }
}

// Email: parsed once, trusted afterwards.
export class EmailAddress {
  private constructor(readonly value: string) {}

  static parse(raw: string): EmailAddress {
    const trimmed = raw.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) throw new Error(`Invalid email: ${raw}`);
    return new EmailAddress(trimmed);
  }

  toString(): string {
    return this.value;
  }
}

interface Payout { sellerId: SellerId; orderId: OrderId; net: Money; email: EmailAddress }

const PLATFORM_FEE_PERCENT = 12;

function createPayout(orderId: OrderId, sellerId: SellerId, gross: Money, email: EmailAddress): Payout {
  return { sellerId, orderId, net: gross.minus(gross.percent(PLATFORM_FEE_PERCENT)), email };
}

function totalPaidOut(payouts: Payout[], currency: Currency): Money {
  return payouts.reduce((sum, p) => sum.plus(p.net), Money.zero(currency)); // throws on mixed currencies
}

// Usage: raw input is converted once, at the edge.
const payout = createPayout(
  OrderId("ord_1042"),
  SellerId("seller_81"),
  Money.of(19_999, "USD"),
  EmailAddress.parse("Shop@Example.com"),
);
console.log(payout.net.format()); // "$175.99"

// createPayout(SellerId("seller_81"), OrderId("ord_1042"), ...) is now a compile error.
```

现在，每一个概念都承载了它自己的规则。调换的 ID 会在编译时失败。金额是以分为单位的整数，所以 199.99 美元的 12% 只在一个地方舍入一次，得到 24.00 美元，而净额是 175.99 美元。混合货币会抛出异常，而不是产生一个毫无意义的总和。电子邮件只在边缘处被规范化和验证一次，这正是[解析，而非验证](../解析-而非验证/)背后的核心思想：一旦你持有了一个 `EmailAddress`，你就再也不需要检查它了。

你并不需要为每一样东西都创建一个类。当一个概念除了标识之外没有任何行为时（大多数 ID），使用一个品牌类型。当它有规则和操作时（金额、电子邮件、日期范围），使用一个类，或者一个带有函数的不可变对象。对于一小组封闭的代码，使用一个字符串字面量的联合类型，并在行为开始随代码而变化时，把它提升为多态的类型。

## 有效的重构手法

- [以对象取代基本类型](../以对象取代基本类型/)：主要的解药。把基本类型包装在一个小类之中，然后把使用它的行为移进这个类。在 *Refactoring* 的第 1 版中，它以 Replace Data Value with Object 的名称出现。
- [以子类取代类型码](../以子类取代类型码/)：当一个基本类型的类型代码驱动着不同的行为时，把这些代码变成类型。
- [以多态取代条件表达式](../以多态取代条件表达式/)：一旦类型代码变成了类型，这就是自然而然的后续步骤。
- [提炼类](../提炼类/)和[引入参数对象](../引入参数对象/)：当好几个基本类型结伴而行时（例如金额和货币），它们同时也是一个[数据泥团](../数据泥团/)，应当变成一个对象。
- [以字面常量取代魔法值](../以字面常量取代魔法值/)：给那些基本类型容易招来的字面量值起名称，例如 `0.12` 或 `"USD"`。

## 何时使用

以下是容忍这种异味是一个合理选择的情况。

- 在系统边界处，基本类型是正确的表示方式。JSON 载荷、数据库的行、URL 参数和日志字段应当保持为基本类型；在数据进入你的代码时就尽快把它们转换为领域类型，并尽可能晚地转换回去。
- 这个值没有规则，也没有行为，并且只出现在一两个地方。一个显示用的标签或一段自由文本的备注就是一个 `string`，包装它不会增加任何东西。
- 对性能至关重要的数值代码（几何、信号处理、游戏物理），在那里于一个紧密的循环中分配对象有着经过测量的成本。TypeScript 的品牌类型避免了这种成本，同时保留了一定的安全性。
- 生命周期很短的脚本和原型，在缺乏类型能够造成伤害之前，代码就会被扔掉。

## 何时不使用

以下是你应当修复这种异味、而不是与之共存的情况。

- 金额、带有单位的数量以及时长。这些在处理不当时会造成代价高昂的缺陷，而规则（舍入、货币、换算）足够微妙，值得拥有一个家。
- 流经同样一些函数的不同实体的标识符。一个被调换的 ID 可能会向错误的客户收费，或者在租户之间泄漏数据。
- 有着经过验证的格式（电子邮件、电话号码、IBAN、SKU）、并且通过不止一条路径进入系统的值。
- 好几个模块都会根据它进行切换的类型代码。
- 任何你目前要用一个后缀（`Ms`、`Cents`、`Kg`）或一条注释来解释其含义的基本类型。

## 相关模式

- [值对象](../值对象/)：治愈这种异味的设计模式：一个由它的值所定义、并承载着自己规则的小型不可变类型。
- [品牌类型](../品牌类型/)：一种在运行时零成本地实现名义类型的 TypeScript 技术，非常适合标识符。
- [解析，而非验证](../解析-而非验证/)：在边界处一次性地把原始输入转换为一个精确的类型，使代码的其余部分可以依赖于它。
- [货币](../货币/)：用于金额的经典值对象，出自 Fowler 的 *Patterns of Enterprise Application Architecture*。
- [数据泥团](../数据泥团/)：几个属于一体的值。基本类型偏执是一个想要一个类型的值；数据泥团是一组想要一个类型的值。
- [魔法数字](../魔法数字/)：一个未经解释的字面量。之所以相关，是因为基本类型会招来字面量，但一个具名的常量仍然没有解决类型的问题。
- [重复的 switch](../重复的-switch/)：把类型代码保持为基本类型的常见后果。

## 参考文献与延伸阅读

- Martin Fowler，Kent Beck 参与撰写，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Primitive with Object”，重构目录。<https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Martin Fowler，“ValueObject”，martinfowler.com。<https://martinfowler.com/bliki/ValueObject.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，“Money”。<https://martinfowler.com/eaaCatalog/money.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。
- Ward Cunningham，“The CHECKS Pattern Language of Information Integrity”，1994 年，包括 Whole Value 模式。<https://c2.com/ppr/checks.html>
- Alexis King，“Parse, don't validate”，2019 年。<https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。<https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia，“Mars Climate Orbiter”。<https://en.wikipedia.org/wiki/Mars_Climate_Orbiter>
