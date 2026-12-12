---
title: 拆分阶段
slug: 拆分阶段
category: refactorings
kind: refactoring
summary: 把先后做着两件不同事情的代码拆分成由一个明确的中间数据结构连接起来的两个阶段，使每一个阶段都可以被单独地理解和修改。
aliases:
  - 拆分阶段
  - Split Phase
tags:
  - refactoring
  - decomposition
  - separation-of-concerns
  - functions
related:
  - 提炼函数
  - 函数组合成变换
  - 拆分循环
  - 发散式变化
  - 过长函数
  - 关注点分离
  - 管道与过滤器
  - 以命令取代函数
---
# 拆分阶段

## 概要

拆分阶段取出一段先后处理两个不同关注点的代码，例如先解析输入、然后用它进行计算，并把它们分成两个依次进行的阶段。第一阶段产生一个中间数据结构；第二阶段只消费这个结构。然后每一个阶段都可以在不考虑另一个阶段的情况下被阅读、测试和修改。Martin Fowler 在 *Refactoring* 第 2 版中把它加入了目录，而它在重构中的地位，就相当于一个[编译器](https://en.wikipedia.org/wiki/Compiler)的构建方式。

## 动机

当一段代码混合了两个主题时，对其中任何一个主题的每一次修改，都要求你同时理解两者。Fowler 最喜欢的信号是这样的代码：它先把输入加工成一个可用的形态，然后再做真正的工作。解析一个请求并为一个订单定价。读取一个 CSV 文件并对它进行汇总。加载一份配置并应用它。这两半有着不同的变化理由：当一个合作伙伴更新他们的 API 时，输入格式会改变；当定价团队更新他们的规则时，业务逻辑会改变。这种组合就是函数层面上的[发散式变化](../发散式变化/)异味。

最干净的修复是一条硬性的边界。第一阶段把杂乱的、来自外部世界的输入，变成一个干净的、有类型的、经过验证的中间结构。第二阶段只与这个结构打交道，对它从何而来一无所知。编译器一直都是这样构建的：[词法分析](https://en.wikipedia.org/wiki/Lexical_analysis)把文本变成词法单元，语法分析把词法单元变成一棵[抽象语法树](https://en.wikipedia.org/wiki/Abstract_syntax_tree)，而后面的阶段则根据这棵树进行优化并生成代码。每一个阶段都是一个只有单一工作、有着定义良好的输入和输出的小程序。

你并不需要一个编译器规模的问题才能从中获益。即使在小函数中，也会出现三种回报：

- **每一个阶段都可以被单独地测试。** 计算可以用普通对象来测试，而无需构造 JSON 字符串或 HTTP 请求。解析器可以在不了解业务规则的情况下被测试。
- **阶段变得可以替换。** 一旦定价接收的是一个中间结构，第二条输入路径（一次 CSV 批量导入、一条来自队列的消息）就只需要一个新的第一阶段。
- **中间结构记录了契约。** 它的类型准确地说出了第二阶段需要什么，而这常常比原始输入所包含的东西更少，也总是更干净。

这是[提炼函数](../提炼函数/)的大兄弟。提炼函数为一段代码命名；拆分阶段则沿着一条接缝把一个完整的函数分开，而中间数据结构正是让这种分离成为现实的东西。没有它，你会得到两个仍然在彼此之间传递同样原始输入的函数，而第二个会悄悄地依赖于第一个本应隐藏的细节。它也不同于[拆分循环](../拆分循环/)，后者分开的是共享一个循环的两项活动，而不是一个接一个运行的两个阶段。

## 做法

以下步骤遵循 *Refactoring* 第 2 版。每一步之后都运行测试。

1. **用[提炼函数](../提炼函数/)把第二阶段的代码提炼为它自己的函数。** 一开始，它接收它所需要的任何参数，包括原始输入。
2. **引入一个中间数据结构**，并把它作为一个额外的实参添加到被提炼出来的函数之中。它一开始是空的。
3. **检查第二阶段函数的每一个参数。** 如果一个参数是第一阶段计算或推导出来的东西，就把它移进中间结构之中，并让第二阶段从那里读取它。移除这个参数。重复这一过程，直到第二阶段只接收中间结构（以及它自己任何真正的依赖，例如一张费率表）。
4. **留意仍然伸手进入原始输入的第二阶段代码。** 每一处这样的使用，都是一份藏在第二阶段之中的第一阶段工作。把这项计算移进第一阶段，并通过中间结构传递结果。
5. **把第一阶段的代码提炼为它自己的函数**，让它返回中间结构。

在一次更大的拆分中，当第一阶段需要好几个辅助函数和共享状态时，它可以变成一个独立的对象（使用[以命令取代函数](../以命令取代函数/)）。

## 示例

一个物流服务暴露了一个为一组包裹的运费进行报价的 HTTP 端点。处理程序的请求体以 JSON 的形式从许多不同的客户端到来，其中一些客户端把重量作为字符串发送。

```typescript
type Zone = "domestic" | "eu" | "world";

interface RateCard {
  baseCents: Record<Zone, number>;
  perKgCents: Record<Zone, number>;
  remoteSurchargeCents: number;
}

const EU_COUNTRIES = new Set(["AT", "BE", "DE", "DK", "ES", "FI", "FR", "IE", "IT", "NL", "PL", "PT", "SE"]);
const REMOTE_ZIP_PREFIXES = ["995", "996", "967", "968"]; // Alaska and Hawaii

export function quoteShipment(body: unknown, rates: RateCard): { zone: Zone; totalCents: number } {
  if (typeof body !== "object" || body === null) throw new Error("Body must be a JSON object");
  const raw = body as Record<string, unknown>;

  const country = String(raw.destinationCountry ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(country)) throw new Error(`Invalid destinationCountry: ${String(raw.destinationCountry)}`);

  const parcels = Array.isArray(raw.parcels) ? raw.parcels : [];
  if (parcels.length === 0) throw new Error("At least one parcel is required");

  let totalGrams = 0;
  for (const parcel of parcels) {
    const grams = Number((parcel as { weightGrams?: unknown }).weightGrams);
    if (!Number.isFinite(grams) || grams <= 0) throw new Error("Each parcel needs a positive weightGrams");
    totalGrams += grams;
  }

  const zone: Zone = country === "US" ? "domestic" : EU_COUNTRIES.has(country) ? "eu" : "world";
  let totalCents = rates.baseCents[zone] + Math.ceil(totalGrams / 1000) * rates.perKgCents[zone];

  const postcode = String(raw.postcode ?? "").trim();
  if (zone === "domestic" && REMOTE_ZIP_PREFIXES.some((p) => postcode.startsWith(p))) {
    totalCents += rates.remoteSurchargeCents;
  }
  return { zone, totalCents };
}
```

这里有两件事情在进行：解码一个不可信的请求，以及应用定价规则。注意邮政编码：靠近底部的定价逻辑直接读取 `raw.postcode`，所以定价仍然依赖于请求的格式。现在业务部门想要一个每晚运行的批处理作业，为一个 CSV 文件中的货物进行报价。复用这个函数将意味着要把 CSV 行打扮成伪造的 JSON 请求体。

**第 1 步：提炼第二阶段。** 把定价代码抽取到 `priceShipment` 之中。暂时让它接收它所使用的原始值。

**第 2 步和第 3 步：引入中间结构，并把参数移进去。** 定义定价真正需要的东西：一个国家、一个邮政编码和一个总重量。国家、重量和邮政编码被一个一个地移进这个结构之中，每一次移动之后都运行测试。

```typescript
export interface ShipmentRequest {
  readonly destinationCountry: string; // ISO 3166-1 alpha-2, uppercase
  readonly postcode: string;
  readonly totalWeightGrams: number;
}
```

**第 4 步：抓住掉队者。** 邮政编码的查找原来是从 `raw` 中读取的。修剪它并为它提供默认值属于解码工作，所以那一部分被移进第一阶段之中。留在定价中的是关于偏远地区的业务规则。

**第 5 步：提炼第一阶段。** 处理程序中剩下的部分变成了 `parseShipmentRequest`，它返回中间结构。

```typescript
// Phase 1: decode untrusted input into a validated ShipmentRequest.
export function parseShipmentRequest(body: unknown): ShipmentRequest {
  if (typeof body !== "object" || body === null) throw new Error("Body must be a JSON object");
  const raw = body as Record<string, unknown>;

  const destinationCountry = String(raw.destinationCountry ?? "").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(destinationCountry)) {
    throw new Error(`Invalid destinationCountry: ${String(raw.destinationCountry)}`);
  }

  const parcels = Array.isArray(raw.parcels) ? raw.parcels : [];
  if (parcels.length === 0) throw new Error("At least one parcel is required");

  const weights = parcels.map((parcel) => Number((parcel as { weightGrams?: unknown }).weightGrams));
  if (weights.some((g) => !Number.isFinite(g) || g <= 0)) throw new Error("Each parcel needs a positive weightGrams");

  return {
    destinationCountry,
    postcode: String(raw.postcode ?? "").trim(),
    totalWeightGrams: weights.reduce((sum, g) => sum + g, 0),
  };
}

// Phase 2: apply pricing rules to a clean request. No knowledge of JSON or HTTP.
export function priceShipment(request: ShipmentRequest, rates: RateCard): { zone: Zone; totalCents: number } {
  const zone = zoneFor(request.destinationCountry);
  const billableKg = Math.ceil(request.totalWeightGrams / 1000);
  const remote = zone === "domestic" && REMOTE_ZIP_PREFIXES.some((p) => request.postcode.startsWith(p));

  const totalCents =
    rates.baseCents[zone] + billableKg * rates.perKgCents[zone] + (remote ? rates.remoteSurchargeCents : 0);
  return { zone, totalCents };
}

function zoneFor(country: string): Zone {
  if (country === "US") return "domestic";
  return EU_COUNTRIES.has(country) ? "eu" : "world";
}

export function quoteShipment(body: unknown, rates: RateCard): { zone: Zone; totalCents: number } {
  return priceShipment(parseShipmentRequest(body), rates);
}
```

HTTP 处理程序的行为没有改变。新的批处理作业只需要一个它自己的第一阶段：

```typescript
// Phase 1 for a different input format: one CSV row per shipment.
function parseCsvRow(line: string): ShipmentRequest {
  const [country = "", postcode = "", grams = ""] = line.split(",").map((s) => s.trim());
  const totalWeightGrams = Number(grams);
  if (!Number.isFinite(totalWeightGrams) || totalWeightGrams <= 0) throw new Error(`Bad weight in row: ${line}`);
  return { destinationCountry: country.toUpperCase(), postcode, totalWeightGrams };
}

declare const csvText: string;
declare const currentRates: RateCard;

const quotes = csvText
  .split("\n")
  .filter((line) => line.trim() !== "")
  .map((line) => priceShipment(parseCsvRow(line), currentRates));
```

而定价规则可以用普通对象来测试：`priceShipment({ destinationCountry: "US", postcode: "99501", totalWeightGrams: 2_300 }, rates)` 无需构建一个请求体就能检查阿拉斯加的附加费。

## 何时使用

- **当一个函数先准备或解码它的输入、然后用它进行计算时。** 先解析再定价，先加载再验证，先读取再汇总。
- **当这两半因为不同的理由而变化时。** 格式的修改与规则的修改落在同一个函数之中，这就是[发散式变化](../发散式变化/)异味。
- **当你需要第二个输入来源或输出目标时。** 一次拆分让你可以在现有的解析器或渲染器旁边添加一个 CSV 解析器、一个队列消费者或者一个不同的渲染器，并共享另一个阶段。
- **当你想要在不构造原始输入的情况下测试业务规则时。** 中间结构让测试数据变得简短而可读。
- **当一个[过长函数](../过长函数/)有着一个明显的“我们先做这个，然后再做那个”的形态时。** 在每一个阶段内部提炼更小的片段之前，先把阶段拆分开。
- **当把计算与展示分开时。** 计算出一个结果模型，然后在第二阶段把它渲染为文本、HTML 或 PDF。

## 何时不使用

- **当这些“阶段”紧密地交织在一起时。** 如果计算的每一步都以一种无法预先计算的方式需要原始输入的一个不同片段，那么强行引入一个中间结构只会产生原始输入换了一个名称的副本。先寻找一条不同的接缝，或者使用[移动语句](../移动语句/)看看代码能否被重新组合。
- **当对于一个很小的函数，中间结构会既庞大又短暂时。** 一个读取两个字段并把它们相乘的十行函数，并不需要两个阶段和一个新的类型。
- **当内存或流式处理很重要时。** 对于非常大的输入，在第二阶段开始之前就把完整的中间结构实体化可能是错误的。改为让记录一条一条地流经两个阶段，或者使用一种[管道与过滤器](../管道与过滤器/)设计。
- **当输入到达时已经是干净而有类型的时。** 如果一个框架已经为你验证了请求并赋予了类型，那么第一阶段可能已经存在了；再次拆分只会增加一层，而没有好处。
- **当你不确定接缝在哪里时。** 一次错误的拆分会造出一个两个阶段都在争夺的中间结构。先提炼更小的函数，让接缝自己显露出来。

## 相关模式

- [提炼函数](../提炼函数/)：构建块；拆分阶段是由一个中间数据结构连接起来的一系列协调的提炼。
- [函数组合成变换](../函数组合成变换/)：一个产生新结构的变换常常会变成第一阶段。
- [拆分循环](../拆分循环/)：分开共享一个循环的两项活动，而拆分阶段分开的是依次进行的两个阶段。
- [发散式变化](../发散式变化/)：一个单元因为不相关的理由而变化的异味，拆分阶段可以治愈它。
- [过长函数](../过长函数/)：两个等待被分开的阶段的常见宿主。
- [关注点分离](../关注点分离/)：这项重构在函数尺度上所应用的原则。
- [管道与过滤器](../管道与过滤器/)：把许多阶段串联起来的架构模式；拆分阶段是让你从一个阶段走到两个阶段的重构。
- [以命令取代函数](../以命令取代函数/)：把一个复杂的第一阶段变成一个带有它自己的辅助函数和状态的对象。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 6 章介绍了拆分阶段，附有订单定价和一个命令行程序的示例。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Split Phase”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/splitPhase.html>
- Alfred V. Aho、Monica S. Lam、Ravi Sethi 和 Jeffrey D. Ullman，*Compilers: Principles, Techniques, and Tools*，第 2 版，Addison-Wesley，2006 年。对一个被组织为带有中间表示的多个阶段的程序的经典论述。
- Edsger W. Dijkstra，“On the role of scientific thought”，EWD 447，1974 年。引入“关注点分离”这一说法的文章。<https://www.cs.utexas.edu/~EWD/transcriptions/EWD04xx/EWD447.html>
- Frank Buschmann、Regine Meunier、Hans Rohnert、Peter Sommerlad 和 Michael Stal，*Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*，Wiley，1996 年。管道与过滤器模式，多阶段的一般化形式。
- Alexis King，“Parse, don't validate”，2019 年。一个支持在第一阶段把不可信的输入变成精确类型的论证。<https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Wikipedia，“Compiler”。<https://en.wikipedia.org/wiki/Compiler>
