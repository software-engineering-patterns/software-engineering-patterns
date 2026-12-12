---
title: 测试桩
slug: 测试桩
category: testing
kind: pattern
summary: 用一个返回预设答案的对象替换一个协作者，使一个测试可以让被测代码进入任何情境，包括错误，而不必接触真实的依赖项。
aliases:
  - Stub
  - 响应者
  - 破坏者
  - Responder
  - Saboteur
tags:
  - unit-testing
  - test-doubles
  - isolation
  - state-verification
related:
  - 测试替身
  - 模拟对象
  - 测试间谍
  - 伪对象
  - 哑对象
  - 服务虚拟化
  - 依赖注入
  - 命令查询分离
---
# 测试桩

## 概要

测试桩是一个[测试替身](../测试替身/)，它用测试所选择的值来回答被测系统（SUT）所进行的调用。它控制 SUT 的*间接输入*：SUT 从它的协作者那里而不是从它自己的参数那里接收到的数据和错误。测试桩本身什么也不检查；测试对 SUT 用这些答案做了什么进行断言。它们是最简单的替身，并且在大多数测试套件中也是最常见的。

## 别名

Stub。Meszaros 指出了两种变体：一个**响应者**（responder）返回有效的值（一个成功的价格、一位被找到的客户），而一个**破坏者**（saboteur）返回错误或抛出异常，以驱动 SUT 走上它的失败路径。不要把测试桩与[方法桩](https://en.wikipedia.org/wiki/Method_stub)混淆，后者是你在真实实现尚未完成时在生产代码中编写的占位实现。

## 意图

通过用测试完全控制其响应的对象替换协作者，让 SUT 在一组给定的协作者响应之下的行为变得可以测试并且可以重复。

## 问题

一个结账页面显示在承诺的送达时间窗口内到达的最便宜的配送选项。在它背后，一个配送服务通过三家承运商的 HTTP API 向它们询价，并挑选出最好的一个。规则陈述起来很简单，却充满了边界情况：一家宕机的承运商必须被跳过，比时间窗口更慢的报价必须被忽略，平局需要一个确定的胜者，而如果没有任何承运商能够按时送达，结账就必须显示一个清晰的错误，而不是一个为零的价格。

针对真实的承运商测试这些规则是没有希望的。它们的沙箱 API 随意返回价格，会在没有通知的情况下变化，并且从来不会在你需要测试“承运商宕机”分支时恰好宕机。你无法让两家承运商返回同样的价格来测试一次平局。而且每一个测试都要花费好几秒的网络时间。

你想要测试的逻辑完全位于配送服务之中。它需要从承运商那里得到的只是输入：一个价格和一个运输时间，或者一个错误。你想要支配那个输入。

## 背景与制约因素

- **SUT 的行为取决于协作者返回了什么。** 找到或没找到、便宜或昂贵、成功或失败的分支，都是由间接输入驱动的。
- **真实的协作者难以操控。** 让一个远程服务按需返回一个特定的错误、空结果或边界情况的值，常常是不可能的。
- **失败路径最重要，却被测试得最少。** 超时、中断和格式错误的数据正是生产事故的来源。
- **测试应当对结果而不是对达到结果的方式进行断言。** 检查 SUT 进行了哪些查询，会把测试与实现细节耦合在一起。
- **测试桩只知道你告诉它们的东西。** 一个返回了真实协作者从不产生的形状的测试桩，会产生一个什么也证明不了的测试。

## 解决方案

让 SUT 依赖于协作者的一个接口，并在测试中传入一个通过返回预先准备好的值来实现那个接口的对象。然后测试：

1. **配置测试桩**，给出场景所需要的响应，要么硬编码在一个小的测试桩类中，要么通过一个可配置的测试桩来设置。
2. **演练 SUT**，它调用测试桩，并接收预设的响应，就好像它们来自真实的协作者一样。
3. **验证 SUT 的结果或状态。** 测试桩在验证中不起任何作用。

参与者有：

- **被测系统**：其逻辑依赖于协作者的答案的代码。
- **协作者接口**：SUT 所查询的角色，例如 `CarrierRates`。
- **测试桩**：实现这个接口，并返回测试所选择的值或错误。一个响应者返回值；一个破坏者则失败。
- **测试**：配置测试桩，演练 SUT，并对结果进行断言。

与相邻的替身之间的区别在于方向。一个测试桩把数据*送入* SUT。一个[测试间谍](../测试间谍/)和一个[模拟对象](../模拟对象/)监视从 SUT *发出*的调用。一个[伪对象](../伪对象/)也把数据送入，但它是通过一个具有真实状态的可以工作的实现（一个你写入和读取的内存存储），而一个测试桩只是返回它被告知的东西。测试桩与[命令查询分离](../命令查询分离/)天然地配合：为查询提供桩，并用一个测试间谍或模拟对象来验证命令。

## 结构

```mermaid
sequenceDiagram
    participant Test
    participant SUT as Shipping service
    participant A as Stub carrier A (responder)
    participant B as Stub carrier B (saboteur)
    Test->>A: configure: 899 cents, 2 days
    Test->>B: configure: throw "carrier down"
    Test->>SUT: choose(parcel)
    SUT->>A: quote(parcel)
    A-->>SUT: 899 cents, 2 days
    SUT->>B: quote(parcel)
    B-->>SUT: error
    SUT-->>Test: carrier A at 899 cents
    Test->>Test: assert on the returned choice
```

在演练期间指向测试桩的箭头是 SUT 所进行的调用；测试从不检查它们。唯一的断言针对的是 SUT 返回了什么，这正是一个基于测试桩的测试的要点：测试桩控制输入，而 SUT 自己的输出告诉你它的逻辑是否正确。

## 示例

配送服务并行地查询每一家承运商，忽略失败的和缓慢的报价，并挑选出最便宜的那一个。它先按运输时间、再按承运商名称来打破平局，所以结果是确定的。

```typescript
// cheapest-shipping.ts
export interface Parcel { weightGrams: number; destinationPostcode: string }
export interface CarrierQuote { carrier: string; amountCents: number; transitDays: number }

export interface CarrierRates {
  readonly carrier: string;
  quote(parcel: Parcel): Promise<CarrierQuote>;
}

export class NoCarrierAvailableError extends Error {
  constructor(readonly maxDays: number, readonly failures: readonly string[]) {
    super(`No carrier can deliver within ${maxDays} days`);
    this.name = "NoCarrierAvailableError";
  }
}

export class CheapestShipping {
  constructor(private readonly carriers: readonly CarrierRates[], private readonly maxDays: number) {}

  async choose(parcel: Parcel): Promise<CarrierQuote> {
    const results = await Promise.allSettled(this.carriers.map((c) => c.quote(parcel)));
    const failures: string[] = [];
    const eligible: CarrierQuote[] = [];
    results.forEach((result, i) => {
      if (result.status === "rejected") failures.push(this.carriers[i]!.carrier);
      else if (result.value.transitDays <= this.maxDays) eligible.push(result.value);
    });
    if (eligible.length === 0) throw new NoCarrierAvailableError(this.maxDays, failures);
    return eligible.toSorted(
      (a, b) => a.amountCents - b.amountCents || a.transitDays - b.transitDays || a.carrier.localeCompare(b.carrier),
    )[0]!;
  }
}
```

测试桩是一些很小的函数。一个生成响应者，一个生成破坏者，还有一个生成可配置的测试桩，它的答案取决于输入：

```typescript
// carrier-stubs.ts
import type { CarrierQuote, CarrierRates, Parcel } from "./cheapest-shipping.js";

export const responder = (carrier: string, amountCents: number, transitDays = 2): CarrierRates => ({
  carrier,
  quote: async () => ({ carrier, amountCents, transitDays }),
});

export const saboteur = (carrier: string, error: Error = new Error(`${carrier} unavailable`)): CarrierRates => ({
  carrier,
  quote: async () => {
    throw error;
  },
});

// Configurable stub: price by weight band, like a real rate card.
export const rateCard = (carrier: string, bands: Array<[maxGrams: number, cents: number]>, transitDays = 3): CarrierRates => ({
  carrier,
  quote: async (parcel: Parcel): Promise<CarrierQuote> => {
    const band = bands.find(([maxGrams]) => parcel.weightGrams <= maxGrams);
    if (!band) throw new Error(`${carrier} does not take parcels over ${bands.at(-1)?.[0]} g`);
    return { carrier, amountCents: band[1], transitDays };
  },
});
```

每一个测试读起来都像一张小小的承运商行为表，后面跟着一个关于选择结果的期望：

```typescript
// cheapest-shipping.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { CheapestShipping, NoCarrierAvailableError, type Parcel } from "./cheapest-shipping.js";
import { rateCard, responder, saboteur } from "./carrier-stubs.js";

const parcel: Parcel = { weightGrams: 1_200, destinationPostcode: "97201" };

test("picks the cheapest carrier", async () => {
  const shipping = new CheapestShipping([responder("parcelco", 1_099), responder("swiftship", 899)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "swiftship");
});

test("skips a carrier that is down", async () => {
  const shipping = new CheapestShipping([saboteur("swiftship"), responder("parcelco", 1_099)], 5);

  const choice = await shipping.choose(parcel);

  assert.deepEqual(choice, { carrier: "parcelco", amountCents: 1_099, transitDays: 2 });
});

test("ignores quotes slower than the delivery window", async () => {
  const shipping = new CheapestShipping([responder("slowpost", 499, 7), responder("parcelco", 1_099, 3)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "parcelco");
});

test("breaks a price tie by speed", async () => {
  const shipping = new CheapestShipping([responder("parcelco", 899, 4), responder("swiftship", 899, 1)], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.carrier, "swiftship");
});

test("uses the carrier's weight band", async () => {
  const shipping = new CheapestShipping([rateCard("parcelco", [[1_000, 699], [5_000, 1_299]])], 5);

  const choice = await shipping.choose(parcel);

  assert.equal(choice.amountCents, 1_299);
});

test("reports which carriers failed when none can deliver", async () => {
  const shipping = new CheapestShipping([saboteur("swiftship"), responder("slowpost", 499, 9)], 5);

  await assert.rejects(shipping.choose(parcel), (error: unknown) => {
    assert.ok(error instanceof NoCarrierAvailableError);
    assert.deepEqual(error.failures, ["swiftship"]);
    return true;
  });
});
```

注意这些测试没有做什么：它们都没有询问 `quote` 是否被调用了，或者被调用了多少次。如果配送服务后来缓存了报价，或者以不同的顺序调用承运商，每一个测试仍然会通过，因为每一个测试只检查结果。这就是对于回答问题的协作者，优先使用测试桩而不是模拟对象的主要原因。

## 何时使用

- SUT 的逻辑根据一个协作者返回的内容产生分支，而你需要演练每一个分支。
- 你需要真实的协作者无法按需产生的失败输入（错误、超时、空结果、格式错误的数据）。破坏者是测试错误处理最廉价的方式。
- 协作者是不确定的，例如一个时钟、一个随机数源或者一个实时价格源，而测试需要一个固定的值。
- 协作者缓慢、远程或尚未构建，而对于被测试的逻辑来说，只有它的答案是重要的。
- 在[命令查询分离](../命令查询分离/)的意义上，协作者是一个查询，所以没有需要验证的副作用。

## 何时不使用

- 你所关心的结果是 SUT 进行的一次调用，例如发送一条消息或对一张卡扣款。一个测试桩无法观察到它；使用一个[测试间谍](../测试间谍/)或一个[模拟对象](../模拟对象/)。
- 协作者在多次调用之间有有意义的状态，例如一个 SUT 先写入、之后再读取的仓储。为每一次调用提供桩会变得乏味而脆弱；一个[伪对象](../伪对象/)能更好地对它建模。
- 真实的协作者快速而确定，就像一个值对象或一个纯计算。使用它。
- 测试的目的是检查集成本身：HTTP 请求格式、SQL、响应解析。一个测试桩恰恰替换了你需要测试的代码。使用真实的依赖项，或者一个网络层面的桩服务器（[服务虚拟化](../服务虚拟化/)）。
- SUT 在这个测试中从不调用协作者。传入一个[哑对象](../哑对象/)，它能更清晰地表达这个意图。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 按需让 SUT 进入任何情境，包括罕见的失败 | 预设的答案可能会与真实的协作者返回的内容不一致 |
| 测试快速而确定 | 即使与真实协作者的集成已经损坏，测试仍然会通过 |
| 断言针对的是结果，所以测试能在重构中存活下来 | 带有复杂逻辑的测试桩会成为需要维护的第二个实现 |
| 最容易编写和阅读的一种替身 | 为深层调用链提供桩表明了一个耦合过多的设计，也可能隐藏它 |
| 无论是手写还是使用任何替身库都可以 | 每个测试中有许多被提供了桩的调用，会让人难以看出哪一个输入才是重要的 |

核心矛盾在于控制与真实之间。一个测试桩让你完全控制 SUT 所看到的东西，这正是让边界情况变得可以测试的原因；而它也完全是虚构的，这就是为什么它无法发现对真实协作者的一次误解。让虚构保持诚实的办法是：用真实适配器返回的同样的类型来构建测试桩的响应，让测试桩保持简单（除了选择一个答案之外没有任何逻辑），并用一组较小的集成测试或契约测试来覆盖真实的适配器。

## 实现要点

- **让测试桩保持简单。** 一个测试桩应当选择一个答案，而不是计算一个答案。当一个测试桩长出了真正的逻辑时，你就拥有了一个[伪对象](../伪对象/)；有意地把它做成一个伪对象，并测试它。
- **不要对测试桩进行断言。** 验证一个被提供了桩的查询被调用了，与对结果的断言是重复的，并把测试与实现耦合在一起。如果你觉得有这个需要，那么这个调用很可能是一个命令，而你想要的是一个测试间谍。
- **给响应者和破坏者命名。** 像 `responder` 和 `saboteur` 这样的辅助函数让每一个测试的场景用一行就能读懂。
- **在你自己的边界处提供桩。** 为你的 `CarrierRates` 接口提供桩，而不是为适配器内部的 HTTP 客户端提供桩。为一个第三方库的方法提供桩，是把关于它行为方式的猜测编码进去。
- **使用逼真的值。** 看起来真实的价格、ID 和日期让失败更容易理解，并避免与诸如 `0` 或空字符串之类的默认值意外匹配。
- **在源头为时间和随机性提供桩。** 注入一个时钟和一个 ID 生成器，并在测试中传入固定的那些，而不是修补全局变量。
- **库生成的测试桩也很好。** Jest 和 Vitest 的 `fn().mockResolvedValue(...)`、Sinon 的 `stub().resolves(...)`、Mockito 的 `when(...).thenReturn(...)` 以及 Moq 的 `Setup(...).Returns(...)` 都会创建测试桩。当手写的测试桩同样简短时，优先使用它们，因为它们经过完整的类型检查，并且阅读它们不需要任何框架知识。

## 已知应用

- Gerard Meszaros 的 *xUnit Test Patterns* 定义了测试桩及其响应者和破坏者变体，以及可配置的和硬编码的形式。
- Sinon.JS 提供了带有 `returns`、`resolves`、`throws` 和 `rejects` 的 `sinon.stub()`，用于响应者和破坏者测试桩。
- Mockito 的 `when(...).thenReturn(...)` 和 `thenThrow(...)` 是在 Java 中提供桩的标准方式。
- WireMock 和类似的工具在网络层面为整个 HTTP 服务提供桩，这是把同样的思想应用在进程边界上。
- Microsoft 的 .NET 单元测试最佳实践把测试桩与模拟对象区分开来，并建议按角色命名测试替身。

## 相关模式

- [测试替身](../测试替身/)：总类别；测试桩是提供输入的那种替身。
- [模拟对象](../模拟对象/)：验证外发的调用；在一个测试桩无法观察到结果的地方使用它。
- [测试间谍](../测试间谍/)：记录外发的调用以供之后断言；常常与针对查询的测试桩搭配使用。
- [伪对象](../伪对象/)：一个可以工作的轻量级实现，当协作者有状态时比测试桩更好。
- [哑对象](../哑对象/)：填充一个从未被使用的参数，在那里即使一个测试桩也太多了。
- [服务虚拟化](../服务虚拟化/)：在网络层面为整个远程服务提供桩。
- [依赖注入](../依赖注入/)：测试桩进入 SUT 的方式。
- [命令查询分离](../命令查询分离/)：为查询提供桩，验证命令。

## 参考文献与延伸阅读

- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。参见“Test Stub”。<http://xunitpatterns.com/Test%20Stub.html>
- Martin Fowler，“Mocks Aren't Stubs”，martinfowler.com。<https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler，“TestDouble”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/TestDouble.html>
- Vladimir Khorikov，*Unit Testing Principles, Practices, and Patterns*，Manning，2020 年。区分了测试桩（传入的交互）与模拟对象（外发的交互）。<https://www.manning.com/books/unit-testing>
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。<http://www.growing-object-oriented-software.com/>
- Microsoft，“Best practices for writing unit tests”，.NET 文档。<https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- Roy Osherove，*The Art of Unit Testing*，第 2 版，Manning，2013 年。
- Wikipedia，“Test double”。<https://en.wikipedia.org/wiki/Test_double>
