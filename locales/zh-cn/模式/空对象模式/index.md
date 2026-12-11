---
title: 空对象模式
slug: 空对象模式
category: object-oriented-design
kind: pattern
summary: 用一个实现了预期接口、却什么也不做的对象来表示某个协作者的缺失，使调用者永远不必检查 null。
aliases:
  - 主动的虚无
  - 桩（非正式）
  - Active Nothing
  - Stub (informal)
tags:
  - polymorphism
  - null-safety
  - behavioral
  - simplification
related:
  - 特例
  - 引入空对象
  - 策略模式
  - 选项类型
  - 单例模式
  - 回退
  - 依赖注入
  - 以多态取代条件表达式
---
# 空对象模式

## 概要

空对象是某个接口的一种实现，它的方法什么也不做，或者返回中性的值，因此它可以在任何缺少真实协作者的地方充当替身。你不必保存 `null` 并把每一次使用都包在 `if (x)` 中，而是保存一个 `NoDiscount` 或 `SilentLogger`，并像调用任何其他实现一样调用它。条件判断消失了，因为[多态](https://en.wikipedia.org/wiki/Polymorphism_(computer_science))替你回答了“有没有？”这个问题。

## 别名

主动的虚无（Active Nothing），这个名字出现在一些模式文献中，指的是同一个思想。人们有时把空对象称为“桩”（stub），但在测试术语中，[测试替身](../测试替身/)是一个不同的概念。

## 意图

为一个缺失的对象提供一个替身，它具有相同的接口和有意设计的中性行为，使客户端可以统一地对待“缺失”和“存在”。

## 问题

你的结账功能根据一个购物车、一个可选的促销、一个可选的会员积分账户和一个可选的审计日志来计算总额。访客没有会员积分账户，大多数购物车没有促销，而审计日志只对部分商户启用。每一个这样的“可选”协作者，在缺失时都是 `null`：

```typescript
function total(cart: Cart, promo: Promotion | null, loyalty: LoyaltyAccount | null, audit: AuditLog | null): number {
  let amount = cart.subtotalCents;
  if (promo) amount -= promo.discountFor(cart);
  if (loyalty && loyalty.tier !== "none") amount -= loyalty.redeemablePoints() / 10;
  if (audit) audit.record("total", { amount });
  if (loyalty) loyalty.accruePoints(amount);
  return amount;
}
```

八行代码中有五处检查，而同样的检查还在收据渲染器、订单确认邮件和退款流程中重复出现。上个月有人漏掉了一处：一次访客退款对 `null` 调用了 `loyalty.reversePoints()`，在生产环境中抛出了异常。Tony Hoare 把空引用称为他的“十亿美元错误”；这就是它的一笔小小分期付款。“没有促销就没有折扣”是一条业务规则，而它却以 `null` 检查的形式散落在每一个调用处。

## 背景与制约因素

- **协作者合理地是可选的。** 访客没有会员积分账户。这是一种正常状态，而不是错误。
- **“缺失”有一个显而易见的中性行为。** 没有促销就意味着零折扣；没有审计日志就意味着什么都不记录。
- **许多调用处都使用这个协作者。** 它们每一个都在重复同样的检查，而其中任何一个都可能忘记它。
- **客户端不应需要知道。** 结账流程关心的是折扣金额，而不是某个促销对象是否存在。
- **有些缺失是真正的错误。** 缺少支付方式并不是一个“什么都不做”的情形；把它隐藏起来，就会谁也不扣款却照样发货。
- **静默的行为可能掩盖缺陷。** 如果装配时忘了提供真实的日志记录器，一个空日志记录器会悄无声息地吞掉一切。

## 解决方案

定义客户端所使用的接口。再增加一个实现，即空对象，它的方法做的是中性的事情：返回零、空列表、`false`、原样返回输入，或者什么都不做。在协作者本会是 `null` 的每一个地方，改为提供空对象。客户端无条件地调用方法。

参与者包括：

- **抽象对象（Abstract object）**：接口，例如 `Promotion`。
- **真实对象（Real objects）**：有意义的实现，例如 `PercentOff`。
- **空对象（Null object）**：什么也不做的实现，例如 `NoPromotion`。它是无状态的，所以一个共享实例就够了（常常是一个[单例模式](../单例模式/)对象或一个模块常量）。
- **客户端（Client）**：使用接口、而不检查缺失的代码。

这个模式是对[以多态取代条件表达式](../以多态取代条件表达式/)的一种有针对性的运用，而引入它的重构手法是[引入空对象](../引入空对象/)。

空对象是 Martin Fowler 的[特例](../特例/)模式的一个特例。特例对象用它自己的行为来表示任何一种例外情形：一个显示名称为“住户”的 `UnknownCustomer`，或者一个会阻止发货的 `MissingAddress`。空对象是其中最窄的一种，它的特殊行为就是“什么也不做”。如果你的替身需要非中性的行为，那么你写的就是一个特例。

## 结构

```mermaid
classDiagram
    class Checkout {
        +total(cart, promotion, loyalty, audit) Receipt
    }
    class Promotion {
        <<interface>>
        +discountFor(cart) number
        +describe() string
    }
    class PercentOff {
        +discountFor(cart) number
        +describe() string
    }
    class NoPromotion {
        +discountFor(cart) number
        +describe() string
    }
    Checkout --> Promotion
    Promotion <|.. PercentOff
    Promotion <|.. NoPromotion
```

`Checkout` 只依赖于 `Promotion`。当购物者输入了优惠码时，它收到的是一个 `PercentOff`；当购物者没有输入时，它收到的是 `NoPromotion`，后者返回零折扣和一段空的描述。`Checkout` 从不询问自己拿到的是哪一个。同样的形态在会员积分账户和审计日志上重复出现。

## 示例

在定义接口时就考虑到中性的结果，然后为每个接口编写一个空实现。

```typescript
interface Cart { id: string; subtotalCents: number; customerId?: string }

interface Promotion {
  discountFor(cart: Cart): number;
  describe(): string;
}

interface LoyaltyAccount {
  redeemableCents(): number;
  accrue(spentCents: number): Promise<void>;
  reverse(refundedCents: number): Promise<void>;
}

interface AuditLog {
  record(event: string, data: Record<string, unknown>): void;
}

// Real implementations
class PercentOff implements Promotion {
  constructor(private readonly code: string, private readonly percent: number, private readonly capCents: number) {}
  discountFor(cart: Cart): number {
    return Math.min(Math.round(cart.subtotalCents * this.percent / 100), this.capCents);
  }
  describe(): string { return `${this.code}: ${this.percent}% off`; }
}

// Null objects: neutral behavior, no state, one shared instance each.
export const NoPromotion: Promotion = Object.freeze({
  discountFor: () => 0,
  describe: () => "",
});

export const NoLoyalty: LoyaltyAccount = Object.freeze({
  redeemableCents: () => 0,
  accrue: async () => {},
  reverse: async () => {},
});

export const NoAudit: AuditLog = Object.freeze({ record: () => {} });
```

客户端没有任何 `null` 检查。它读起来就是它所实现的那条业务规则：

```typescript
interface Receipt { lines: string[]; totalCents: number }

class Checkout {
  constructor(private readonly audit: AuditLog = NoAudit) {}

  async total(cart: Cart, promotion: Promotion, loyalty: LoyaltyAccount): Promise<Receipt> {
    const discount = promotion.discountFor(cart);
    const redeemed = Math.min(loyalty.redeemableCents(), cart.subtotalCents - discount);
    const totalCents = cart.subtotalCents - discount - redeemed;

    await loyalty.accrue(totalCents);
    this.audit.record("checkout.total", { cartId: cart.id, discount, redeemed, totalCents });

    const lines = [promotion.describe(), redeemed > 0 ? `Points: -${redeemed}` : ""].filter(Boolean);
    return { lines, totalCents };
  }
}
```

关于缺失的决定被移到了加载数据的边缘。那是唯一一个知道是否输入了促销码、或者购物者是否为访客的地方：

```typescript
interface PromotionStore { byCode(code: string): Promise<Promotion | undefined> }
interface LoyaltyStore { forCustomer(customerId: string): Promise<LoyaltyAccount | undefined> }

async function resolvePromotion(store: PromotionStore, code: string | undefined): Promise<Promotion> {
  if (!code) return NoPromotion;
  return (await store.byCode(code)) ?? NoPromotion;
}

async function resolveLoyalty(store: LoyaltyStore, customerId: string | undefined): Promise<LoyaltyAccount> {
  if (!customerId) return NoLoyalty;
  return (await store.forCustomer(customerId)) ?? NoLoyalty;
}

declare const promotions: PromotionStore;
declare const loyaltyAccounts: LoyaltyStore;

const guestCart: Cart = { id: "c-981", subtotalCents: 8_400 };
const receipt = await new Checkout().total(
  guestCart,
  await resolvePromotion(promotions, undefined),
  await resolveLoyalty(loyaltyAccounts, guestCart.customerId),
);
console.log(receipt); // { lines: [], totalCents: 8400 }
```

那个曾经崩溃的退款流程现在无条件地调用 `loyalty.reverse(amount)`，而对于访客，它什么也不做。注意 `resolvePromotion` 把一个未知的优惠码映射为 `NoPromotion`。这是一个产品决策：如果应当告诉购物者他们的优惠码无效，那么空对象在那里就是错误的工具，这个函数应当返回一个界面可以据此采取行动的结果。

## 何时使用

- 一个协作者在正常运行中是可选的，而“缺失”有一个显而易见的中性行为（无折扣、不记日志、不发通知、空列表）。
- 针对同一个协作者的同样的 `null` 检查，在许多调用处重复出现。
- 你需要一个带有安全默认值的可选构造函数依赖，例如一个默认什么也不做的日志记录器或指标接收器。
- 一个[策略模式](../策略模式/)需要一个“什么也不做”的变体（不压缩、不重试、不限流）。
- 你在一棵树或一条链中组合对象，需要一个能安全地终止递归的终结者（一个空节点、一个链尾处理器）。

## 何时不使用

- 缺失是一个调用者必须处理的错误。缺少支付方式或缺少必需的配置值，都应当大声地失败；参见[快速失败](../快速失败/)。
- 调用者需要知道真实的东西是否存在，并据此采取不同的行为。如果你发现到处都散落着 `if (promo === NoPromotion)`，你就以更多的步骤重新引入了那个检查。应使用[选项类型](../选项类型/)，让类型系统强制进行显式的处理。
- 接口中有一些返回数据的方法，而这些数据没有有意义的中性值（`customerName()`、`shippingAddress()`）。任何伪造的值都是一个最终会抵达用户的谎言。一个带有显式行为的[特例](../特例/)，或者一个显式的缺失类型，会更好。
- 你需要一个在真实服务失败时做些有用事情的后备方案，例如提供缓存的数据。那是[回退](../回退/)，而不是空对象。
- 语言本身已经为你提供了简洁的、经过检查的可选性，而且只有一两个调用处。在单个调用处写 `promo?.discountFor(cart) ?? 0` 就很好。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了重复的 `null` 检查，以及因遗忘检查而导致的崩溃 | 可能隐藏真正的错误，比如一个本应装配却没有装配的依赖 |
| 客户端代码读起来就是业务规则，没有防御性的分支 | 每个接口多一个类，而且必须随着接口的增长保持同步 |
| 中性行为只定义一次，就在接口旁边 | “中性”并不总是显而易见的；一个错误的默认值会悄无声息地扩散 |
| 无状态的空对象可以作为单例自由地共享 | 除非泄漏抽象，否则调用者无法再区分缺失与存在 |
| 非常适合作为可选依赖的默认值 | 当什么都没发生、也什么都没失败时，调试可能会令人困惑 |

核心矛盾在于简单性与可见性之间。空对象让常见的“无事可做”路径从客户端中消失，当缺失是正常且无害的时候，这恰恰是正确的。而当缺失意味着一个错误时，同样的消失就很危险，因为程序会继续运行，却什么也不做。对于真正可选、并且具有无可争议的中性行为的协作者使用空对象，而在调用者必须注意到缺失的任何地方，使用显式的缺失类型或异常。

## 实现要点

- **让空对象无状态并且共享。** 每个接口一个冻结的实例就够了。把它作为常量导出，而不是构造新的实例。
- **把空对象放在接口旁边。** 当有人向 `Promotion` 增加一个方法时，编译器会在同一个文件中标出 `NoPromotion`，作者就会有意识地决定它的中性行为。
- **在边界上解决缺失的问题。** 在数据进入领域的那个点上，把数据库查找或可选输入得到的 `undefined` 转换为空对象。不要让 `null` 和空对象在同一个字段中共存。
- **返回中性的值，而不是伪造的值。** 零、空集合和空操作是中性的。在一个数据字段中放上“N/A”之类的占位字符串，那是一个[特例](../特例/)，应当作为特例来命名和测试。
- **如果一定要记日志，就要节制。** 一个每次调用都记日志的空对象，违背了它的初衷。如果你担心装配上的错误被悄悄掩盖，就在组合根中断言生产环境的装配没有使用空实现。
- **不要滥用标识检查。** 通过与空对象进行比较来做分支，是调用者需要知道缺失与否的迹象；应改用[选项类型](../选项类型/)或者一个更丰富的特例。
- **测试中性行为。** 为每个空对象写一个小测试，证明它确实什么也不做，并返回文档所说明的中性值。

## 已知应用

- .NET 的 `Microsoft.Extensions.Logging.Abstractions` 包提供了 `NullLogger` 和 `NullLoggerFactory`，在没有配置日志时用作默认值。
- Java 11 增加了 `OutputStream.nullOutputStream()`、`InputStream.nullInputStream()` 和 `Writer.nullWriter()`。
- Go 的 `io.Discard` 是一个所有写入都会成功、却什么也不做的写入器。
- Java 的 `Collections.emptyList()` 以及类似的空集合，是集合的空对象：对它们进行迭代时，什么也不会发生。
- SLF4J 自带一个无操作的日志记录器绑定，当没有真正的绑定时，它会丢弃所有日志输出。
- Unix 的 `/dev/null` 是同一思想在文件系统中的版本。

## 相关模式

- [特例](../特例/)：更一般的模式；空对象是行为为“什么也不做”的特例。
- [引入空对象](../引入空对象/)：用这个模式取代重复的 null 检查的重构手法。
- [策略模式](../策略模式/)：空对象常常就是那个“无操作”的策略。
- [选项类型](../选项类型/)：相反的做法；它让缺失变得显式，并强制调用者处理它。
- [单例模式](../单例模式/)：无状态的空对象天然就是共享的单一实例。
- [回退](../回退/)：在故障时替换为有用的替代行为，而不是为缺失提供中性行为。
- [依赖注入](../依赖注入/)：空对象非常适合作为可选的注入依赖的默认值。
- [以多态取代条件表达式](../以多态取代条件表达式/)：这个模式应用于 null 检查时所采用的通用技术。

## 参考文献与延伸阅读

- Bobby Woolf，“Null Object”，收录于 Robert C. Martin、Dirk Riehle 和 Frank Buschmann（编），*Pattern Languages of Program Design 3*，Addison-Wesley，1998 年。这个模式最初的描述。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，“Special Case”。<https://martinfowler.com/eaaCatalog/specialCase.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。参见“Introduce Special Case”（在第一版中名为“Introduce Null Object”）。<https://refactoring.com/catalog/introduceSpecialCase.html>
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。参见“Introduce Null Object”。
- Tony Hoare，“Null References: The Billion Dollar Mistake”，QCon London 演讲，2009 年。<https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。其中有一章讲解空对象。
- Wikipedia，“Null object pattern”。<https://en.wikipedia.org/wiki/Null_object_pattern>
- Refactoring.Guru，“Introduce Null Object”。<https://refactoring.guru/introduce-null-object>
