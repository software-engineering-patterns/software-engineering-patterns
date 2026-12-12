---
title: 异曲同工的类
slug: 异曲同工的类
category: code-smells
kind: code-smell
summary: 两个类做着同样的工作，却暴露了不同的方法名和签名，所以调用方无法用一个替换另一个，而必须对每一个进行特殊处理。
aliases:
  - 异曲同工的类
  - 接口不同的替代类
  - Alternative Classes with Different Interfaces
tags:
  - polymorphism
  - interfaces
  - refactoring
  - code-quality
related:
  - 重复代码
  - 适配器模式
  - 改变函数声明
  - 提炼超类
  - 搬移函数
  - 重复的-switch
  - 里氏替换原则
  - 策略模式
---
# 异曲同工的类

## 概要

当系统中的两个（或更多）类扮演着同样的角色，却各自说着自己的方言时，就会出现这种异味：一个有 `getRate(parcel)`，另一个有 `quote(weightKg, dims)`；一个返回分，另一个返回一个十进制字符串。因为接口不同，调用方无法互换地对待这些类，而类的一大好处，即[替换](https://en.wikipedia.org/wiki/Polymorphism_(computer_science))，就丧失了。Fowler 和 Beck 在 *Refactoring* 中列出了它，并给出了一个简单的疗法：让方法名和签名保持一致，移动行为直到协议相匹配，如果仍然存在重复，就提取一个共享的父类或接口。

## 症状

- 两个职责相似的类，其名称常常暗示了这一点：`CardBilling` 和 `InvoiceBilling`，`ObjectStorageUploader` 和 `LocalDiskStore`，`EmailNotifier` 和 `SmsSender`。
- 调用方根据它们拿到的是哪一个来进行分支：`if (carrier === "fast") ... else ...`，同样的步骤用不同的方法名写了两遍。
- 同一个概念使用不同的名称（`send` 与 `dispatch`，`fetch` 与 `load`），或者使用不同的单位（分与十进制数，毫秒与秒）。
- 对于逻辑上相同的操作，参数的顺序或形态不同。
- 添加第三个实现意味着要编辑每一个调用方，而不是编写一个新的类。
- 调用方的测试有两套几乎相同的测试套件，每个实现一套。

## 危害

拥有两个做着同样工作的类，其全部意义在于，系统的其余部分不应该关心它正在与哪一个交谈。当它们的接口不同时，这种差异就会泄漏到每一个调用方之中。每一个调用方都必须了解两者的怪癖，于是你得到了散布在整个代码库中的、针对实现类型的[重复的 switch](../重复的-switch/)。

这带来了那些熟悉的代价。添加第三个实现会触及每一个 switch。缺陷在一个分支中被修复，而在另一个分支中没有。读者必须在同一个概念的两套词汇之间进行翻译，这更慢，也招来错误：这里的 `rate.amount` 是以分还是以美元为单位？

还有一种更微妙的代价。同一个角色有两个接口，通常意味着没有人决定过这个角色是什么。它的契约（失败时会发生什么，它使用什么单位，它是否是同步的）是由两个不同的类隐式地定义的，而它们很可能在边界情况上意见不一。在你写出一个接口之前，你无法写出一套每一个实现都必须通过的测试。

## 成因

- **独立的作者。** 两位开发者或两个团队在不同的时间解决了同一个问题，却没有看到彼此的工作。
- **被包装的第三方 API。** 每一个供应商的 SDK 都有它自己的命名，而薄薄的包装器保留了供应商的词汇，而不是你所在领域的词汇。
- **第二个实现来得很晚。** 第一个类是作为一次性的东西编写的，没有考虑任何接口；当第二个服务商到来时，有人照搬了它的 SDK 的形态，而不是第一个类的形态。
- **不愿意修改一个能工作的类。** 重命名一个有着许多调用方的类上的方法让人感觉有风险，所以新的类得到了它自己的名称，以避免触碰旧的类。

## 示例

一个电子商务后端支持两家快递承运商。每一家都有一个由不同的开发者编写的客户端类。

```typescript
interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
interface Address { name: string; line1: string; city: string; postalCode: string; country: string }

class ParcelFastClient {
  async getRate(parcel: Parcel, to: Address): Promise<{ priceCents: number; days: number }> {
    const res = await fetch("https://api.parcelfast.example/rates", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    return (await res.json()) as { priceCents: number; days: number };
  }

  async createLabel(parcel: Parcel, to: Address): Promise<string> {
    const res = await fetch("https://api.parcelfast.example/labels", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    const body = (await res.json()) as { trackingNumber: string };
    return body.trackingNumber;
  }
}

class SwiftShipApi {
  async quote(weightKg: number, dims: [number, number, number], postalCode: string, country: string) {
    const res = await fetch(`https://swiftship.example/v2/quote?w=${weightKg}&d=${dims.join("x")}&pc=${postalCode}&c=${country}`);
    return (await res.json()) as { total: string; transitDays: number }; // total like "12.40"
  }

  async ship(to: Address, weightKg: number, dims: [number, number, number]) {
    const res = await fetch("https://swiftship.example/v2/shipments", {
      method: "POST",
      body: JSON.stringify({ to, weightKg, dims }),
    });
    return (await res.json()) as { tracking: { id: string } };
  }
}

// The caller has to know both dialects.
async function cheapestQuote(parcel: Parcel, to: Address, fast: ParcelFastClient, swift: SwiftShipApi) {
  const a = await fast.getRate(parcel, to);
  const b = await swift.quote(
    parcel.weightGrams / 1000,
    [parcel.lengthCm, parcel.widthCm, parcel.heightCm],
    to.postalCode,
    to.country,
  );
  const bCents = Math.round(Number(b.total) * 100);
  return a.priceCents <= bCents
    ? { carrier: "parcelfast", priceCents: a.priceCents, days: a.days }
    : { carrier: "swiftship", priceCents: bCents, days: b.transitDays };
}
```

每一个购买运单的地方都重复着同样的单位转换和同样的分支。当第三家承运商到来时，`cheapestQuote` 和它的兄弟们都需要第三个分支。

修复从用你所在领域的术语决定这个角色是什么开始，并把它写成一个接口。然后你使用[改变函数声明](../改变函数声明/)重命名并重塑每一个类以与之匹配，并用[搬移函数](../搬移函数/)把单位转换从调用方移进这些类之中。

```typescript
interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
interface Address { name: string; line1: string; city: string; postalCode: string; country: string }

export interface RateQuote { carrier: string; priceCents: number; transitDays: number }

export interface Carrier {
  readonly name: string;
  quote(parcel: Parcel, to: Address): Promise<RateQuote>;
  createLabel(parcel: Parcel, to: Address): Promise<{ trackingNumber: string }>;
}

class ParcelFastCarrier implements Carrier {
  readonly name = "parcelfast";

  async quote(parcel: Parcel, to: Address): Promise<RateQuote> {
    const res = await fetch("https://api.parcelfast.example/rates", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    const body = (await res.json()) as { priceCents: number; days: number };
    return { carrier: this.name, priceCents: body.priceCents, transitDays: body.days };
  }

  async createLabel(parcel: Parcel, to: Address) {
    const res = await fetch("https://api.parcelfast.example/labels", {
      method: "POST",
      body: JSON.stringify({ parcel, destination: to }),
    });
    return (await res.json()) as { trackingNumber: string };
  }
}

class SwiftShipCarrier implements Carrier {
  readonly name = "swiftship";

  async quote(parcel: Parcel, to: Address): Promise<RateQuote> {
    const params = new URLSearchParams({
      w: String(parcel.weightGrams / 1000),
      d: SwiftShipCarrier.dims(parcel).join("x"),
      pc: to.postalCode,
      c: to.country,
    });
    const res = await fetch(`https://swiftship.example/v2/quote?${params}`);
    const body = (await res.json()) as { total: string; transitDays: number };
    return { carrier: this.name, priceCents: Math.round(Number(body.total) * 100), transitDays: body.transitDays };
  }

  async createLabel(parcel: Parcel, to: Address) {
    const res = await fetch("https://swiftship.example/v2/shipments", {
      method: "POST",
      body: JSON.stringify({ to, weightKg: parcel.weightGrams / 1000, dims: SwiftShipCarrier.dims(parcel) }),
    });
    const body = (await res.json()) as { tracking: { id: string } };
    return { trackingNumber: body.tracking.id };
  }

  private static dims(p: Parcel): [number, number, number] {
    return [p.lengthCm, p.widthCm, p.heightCm];
  }
}

// Callers now work with any number of carriers.
export async function cheapestQuote(parcel: Parcel, to: Address, carriers: readonly Carrier[]): Promise<RateQuote> {
  const quotes = await Promise.all(carriers.map((c) => c.quote(parcel, to)));
  return quotes.reduce((best, q) => (q.priceCents < best.priceCents ? q : best));
}

const carriers: Carrier[] = [new ParcelFastCarrier(), new SwiftShipCarrier()];
const best = await cheapestQuote(
  { weightGrams: 1200, lengthCm: 30, widthCm: 20, heightCm: 10 },
  { name: "Ada Lovelace", line1: "12 St James's Sq", city: "London", postalCode: "SW1Y 4JH", country: "GB" },
  carriers,
);
console.log(`Cheapest: ${best.carrier} at ${best.priceCents} cents`);
```

有三件事情发生了变化。方法名保持一致（`quote`、`createLabel`）。单位保持一致（分、天、克），而每一个类都进行它自己的转换。并且有了一个声明的 `Carrier` 接口，所以类型检查器会强制保证这种一致，而第三家承运商只是一个新的类。如果供应商的客户端来自你无法编辑的 SDK，那么把每一个 SDK 包装在一个[适配器模式](../适配器模式/)之中也能得到同样的结果；上面的类实际上就是适配器。

TypeScript 的[结构类型](https://en.wikipedia.org/wiki/Structural_type_system)在这里很有帮助：一旦形态相匹配，这些类即使在你添加 `implements Carrier` 之前就是可替换的。无论如何都要添加 `implements` 子句，这样将来对一个类的修改如果破坏了共享的形态，就会在这个类那里失败，而不是在某个遥远的调用方那里失败。

## 有效的重构手法

- [改变函数声明](../改变函数声明/)：重命名方法，并重新排列或重塑参数，直到签名相匹配。
- [搬移函数](../搬移函数/)：把行为（单位转换、响应映射）从调用方移进这些类之中，直到协议相同。
- [提炼超类](../提炼超类/)：一旦接口一致，就把真正共享的代码拉进一个共同的父类之中，或者如果只有契约是共同的，就提取一个共享的接口。
- [以多态取代条件表达式](../以多态取代条件表达式/)：一旦这些类可以替换，就移除调用方一侧的分支。
- [引入参数对象](../引入参数对象/)：当一个类接收零散的值、而另一个类接收一个对象时，统一使用对象。

## 何时使用

在以下情况下，容忍不同的接口是合理的：

- 这些类只是看起来很像。一个 `PaymentRefund` 和一个 `StoreCredit` 都是“把钱退回去”，但有着不同的规则、时间线和失败模式。强行使用一个接口会产生一个满是可选参数和“不支持”错误的契约。
- 每一个类都恰好只被一个调用方在一个地方使用，并且没有替换它们的现实可能。
- 它们住在不同的[限界上下文](../限界上下文/)之中，在那里每一个名称都有意地遵循它自己的上下文的语言。
- 其中一个即将被删除，例如在从一个旧的服务商迁移到一个新的服务商期间。

## 何时不使用

在以下情况下，统一这些接口：

- 调用方根据它们拿到的是哪一个实现来进行分支，或者同样的分支出现在不止一个地方。
- 你预计会添加另一个实现（另一家承运商、支付服务商、存储后端）。
- 你想针对一个伪造对象测试调用方，或者针对每一个实现运行一套契约测试。
- 这些类之间不同的单位或约定已经导致了一个缺陷。

## 相关模式

- [重复代码](../重复代码/)：做着同样工作的两个类通常也会重复逻辑；统一接口是让你能够消除它的那一步。
- [适配器模式](../适配器模式/)：当你无法修改一个现有的类本身时，给它一个客户端所期望的接口的设计模式。
- [策略模式](../策略模式/)：当调用方在运行时选择其中一个时，统一后的类所变成的东西。
- [重复的 switch](../重复的-switch/)：这种异味在调用方一侧的症状。
- [里氏替换原则](../里氏替换原则/)：一旦这些类共享一个接口，每一个都必须遵守它的契约，而不仅仅是它的签名。
- [被拒绝的遗赠](../被拒绝的遗赠/)：相反的失败，类共享了一个它们并不真正适合的接口。
- [接口隔离原则](../接口隔离原则/)：让共享的接口保持在这个角色所需要的那么小。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，在线重构目录，“Change Function Declaration”。<https://refactoring.com/catalog/changeFunctionDeclaration.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。Adapter 和 Strategy。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。包括“Unify Interfaces with Adapter”。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。
- Barbara Liskov 和 Jeannette Wing，“A Behavioral Notion of Subtyping”，载于 *ACM Transactions on Programming Languages and Systems*，16(6)，1994 年。<https://doi.org/10.1145/197320.197383>
- TypeScript Handbook，“Type Compatibility”。<https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
