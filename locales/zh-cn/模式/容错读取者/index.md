---
title: 容错读取者
slug: 容错读取者
category: microservices
kind: pattern
summary: 只读取一条消息或一个响应中你真正需要的部分，忽略其他一切，并对它的结构作尽可能少的假设，使提供者可以在不破坏你的情况下演进。
aliases: []
tags:
  - api-evolution
  - integration
  - serialization
  - microservices
  - compatibility
related:
  - 稳健性原则
  - 消费者驱动契约
  - 数据传输对象
  - api-版本控制
  - 扩展与收缩
  - 防腐层
  - 发布语言
  - 事件携带状态转移
---
# 容错读取者

## 概要

容错读取者是一个服务或消息的消费者，它只提取它需要的字段，忽略它不认识的字段，容忍缺失的可选数据，并避免依赖于诸如字段顺序或嵌套深度之类的偶然结构。这样，提供者可以添加字段、添加枚举值，以及重新组织负载中无关的部分，而无需与每一个消费者协调发布。所有的容错都存在于一小段代码中，所以消费者的其余部分处理的是干净的、有类型的对象。

## 意图

把一个消费者与一个提供者接口中它不使用的部分解耦，使提供者为了其他消费者或者出于它自己的原因所作的变更不会破坏它。

## 问题

你的仓库服务订阅了来自目录服务的 `ProductUpdated` 事件。仓库关心四件事：SKU、重量、尺寸，以及这件商品是否属于危险品。目录事件有四十个字段，因为营销、搜索和定价也都在消费它。

仓库团队根据目录的 JSON Schema 生成了 TypeScript 类型，并根据那个模式校验每一个传入的事件，拒绝任何不完全匹配的东西。这感觉很严谨。然后，目录团队为营销网站添加了一个 `sustainabilityRating` 字段。仓库中被配置为拒绝未知属性的模式校验器开始让每一个事件都失败。商品在仓库中停止了更新，而拣货单带着陈旧的重量发出了六个小时。一周之后，目录团队添加了一个新的 `category` 值 `"refurbished"`，而仓库对类别进行的穷举式 `switch` 在每一件翻新商品上都抛出了异常，尽管仓库从来没有把类别用于任何重要的事情。

这两次变更从任何合理的意义上说都不是破坏性的变更。仓库之所以出问题，是因为它读取了远远超过它所需要的负载内容，并且读取得远比它自己的逻辑所要求的更严格。那种严格把仓库耦合到了目录团队所作的每一个决策上，包括那些为其他消费者所作的决策。

## 背景与制约因素

- **提供者服务于许多消费者。** 每一个消费者使用接口的一个不同子集，而提供者会改变接口以满足所有消费者的需要。
- **协调的发布代价很高。** 如果每一次添加都需要每一个消费者先升级，那么独立部署这个微服务的核心承诺就不复存在了。
- **严格能捕捉到真正的错误。** 一个缺失的必需字段或一个格式错误的金额是一个真正的问题，你希望检测到它，而不是掩盖它。
- **生成的绑定很方便。** 根据一个模式生成代码能省去打字，但它往往会把你绑定到整个模式上。
- **悄无声息的误读是危险的。** 容忍一切可能会把一个提供者的缺陷变成你的系统中被损坏的数据。
- **未知的值将会出现。** 枚举会增长。如果你的代码无法表示“一个我没见过的值”，它会在这样一个值到来时崩溃。

## 解决方案

编写消费者的读取代码，使它尽可能少地依赖于负载，并把这些代码集中在一个地方。

- **只读取你使用的东西。** 提取你的逻辑所需要的特定字段。毫无怨言地忽略其余的字段，并且不要校验你从不读取的字段。
- **忽略未知的字段。** 额外的属性绝不能导致失败。
- **作最少的结构性假设。** 不要依赖于字段顺序、数组位置或者一条你不需要的嵌套路径。Martin Fowler 最初的例子更偏好一个像 `//order` 这样的 XPath 搜索，而不是一条像 `/order-history/order-list/order` 这样的完整路径。
- **为可选项提供默认值。** 当一个可选字段缺失时，使用一个由消费者选择的合理的默认值。
- **为未知建模。** 把无法识别的枚举值映射到一个显式的 `"unknown"` 或 `"other"` 分支，由你的逻辑有意识地处理它。
- **对你所依赖的东西保持严格。** 如果一个你的逻辑所需要的字段缺失或格式错误，就让那条消息响亮地失败。容错适用于你不需要的东西，而不适用于你确实需要的被损坏的数据。
- **把它包装在一个地方。** 把读取者放在一个[数据传输对象](../数据传输对象/)或一个小的映射函数后面，使代码的其余部分看到的是一个干净的领域类型，并且永远不会触及原始的负载。

参与者有：

- **提供者**：服务或事件发布者，它拥有接口并对它进行演进。
- **负载**：响应体或消息，它包含的内容可能远远超过任何一个消费者所需要的。
- **容错读取者**：消费者的单一映射层，它提取、默认化并校验这个消费者所使用的字段。
- **消费者模型**：消费者的其余部分所处理的那个小的、有类型的结构。

容错读取者是[稳健性原则](../稳健性原则/)（“对你所接受的东西要宽容”）在消费者一侧的应用，范围被缩小了，也变得更安全：对你所忽略的东西要宽容，对你所使用的东西要严格。它与[防腐层](../防腐层/)相关，但又有所不同。一个防腐层把一个外来的模型转换为你自己的概念，并保护你的设计；一个容错读取者通过不在意你不使用的字段的变化来保护你的可部署性。一个好的防腐层通常是由容错读取者构建而成的。

## 结构

```mermaid
flowchart LR
    P[Catalog service] -->|ProductUpdated, 40 fields| R
    subgraph Warehouse service
        R[Tolerant reader] -->|4 fields, typed| M[WarehouseProduct]
        M --> L[Slotting and pick logic]
    end
    R -.->|ignores| X[marketing, search, pricing fields]
```

提供者发布一个大的负载。仓库的容错读取者是唯一触及它的代码。它挑出四个字段，应用默认值，映射未知的值，只有在这四个字段中的某一个不可用时才拒绝消息，并把一个小的有类型对象交给领域逻辑。为其他消费者添加的字段从它旁边流过，不受影响。

## 示例

下面的读取者使用几个小的辅助函数而不是一个模式库，使容错规则是可见的。它处理一次正在进行中的字段重命名（提供者正在从 `weightGrams` 迁移到 `shipping.weightGrams`）、未知的危险品类别以及缺失的可选尺寸。

```typescript
// warehouse/catalog/product-reader.ts
export type HazardClass = "none" | "flammable" | "lithium-battery" | "aerosol" | "unknown";

export interface WarehouseProduct {
  sku: string;
  weightGrams: number;
  dimensionsMm: { length: number; width: number; height: number } | null;
  hazard: HazardClass;
}

export class UnreadableMessageError extends Error {
  constructor(public readonly field: string, detail: string) {
    super(`cannot read ${field}: ${detail}`);
    this.name = "UnreadableMessageError";
  }
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Follow a path; return undefined if any step is missing.
function at(source: unknown, ...path: string[]): unknown {
  let current: unknown = source;
  for (const key of path) {
    if (!isObject(current)) return undefined;
    current = current[key];
  }
  return current;
}

function firstPresent(...candidates: unknown[]): unknown {
  return candidates.find((c) => c !== undefined && c !== null);
}

function positiveNumber(value: unknown): number | undefined {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : undefined;
}

const KNOWN_HAZARDS = new Set<HazardClass>(["none", "flammable", "lithium-battery", "aerosol"]);

export function readProductUpdated(message: unknown): WarehouseProduct {
  // Required: without these the warehouse cannot act, so fail this message loudly.
  const sku = at(message, "sku");
  if (typeof sku !== "string" || sku.trim() === "") {
    throw new UnreadableMessageError("sku", "missing or empty");
  }

  // Accept both the old and the new location while the provider migrates.
  const weightGrams = positiveNumber(
    firstPresent(at(message, "shipping", "weightGrams"), at(message, "weightGrams")),
  );
  if (weightGrams === undefined) {
    throw new UnreadableMessageError("weightGrams", `unusable for ${sku}`);
  }

  // Optional: absent or partial dimensions mean "unknown", not an error.
  const dims = firstPresent(at(message, "shipping", "dimensionsMm"), at(message, "dimensionsMm"));
  const length = positiveNumber(at(dims, "length"));
  const width = positiveNumber(at(dims, "width"));
  const height = positiveNumber(at(dims, "height"));
  const dimensionsMm =
    length !== undefined && width !== undefined && height !== undefined ? { length, width, height } : null;

  // Enums grow. An unrecognized value becomes "unknown", which slotting treats conservatively.
  const rawHazard = at(message, "hazard", "class") ?? "none";
  const hazard: HazardClass =
    typeof rawHazard === "string" && KNOWN_HAZARDS.has(rawHazard as HazardClass)
      ? (rawHazard as HazardClass)
      : "unknown";

  return { sku: sku.trim(), weightGrams, dimensionsMm, hazard };
}
```

消息处理器使用这个读取者，而没有任何其他东西触及原始的事件：

```typescript
// warehouse/catalog/product-updated-handler.ts
import { readProductUpdated, UnreadableMessageError, type WarehouseProduct } from "./product-reader.js";

export class ProductUpdatedHandler {
  constructor(
    private readonly products: { upsert(product: WarehouseProduct): Promise<void> },
    private readonly deadLetters: { send(raw: unknown, reason: string): Promise<void> },
    private readonly log: { warn(message: string, data?: unknown): void },
  ) {}

  async handle(raw: unknown): Promise<void> {
    let product: WarehouseProduct;
    try {
      product = readProductUpdated(raw);
    } catch (error) {
      if (error instanceof UnreadableMessageError) {
        await this.deadLetters.send(raw, error.message); // one bad message, not a stalled stream
        return;
      }
      throw error;
    }
    if (product.hazard === "unknown") {
      this.log.warn("unrecognized hazard class; slotting as restricted", { sku: product.sku });
    }
    await this.products.upsert(product);
  }
}

// Both of these are read successfully. The second has new fields and the new weight location.
const before = { sku: "TOOL-0042", weightGrams: 1200, category: "tools", hazard: { class: "none" } };
const after = {
  sku: "TOOL-0042",
  category: "refurbished",
  sustainabilityRating: "B",
  shipping: { weightGrams: 1200, dimensionsMm: { length: 300, width: 120, height: 80 } },
  hazard: { class: "magnetized" },
};
console.log(readProductUpdated(before), readProductUpdated(after));
```

第二个负载包含一个新的类别、一个新的营销字段、一个被移动了位置的重量，以及一个仓库从未听说过的危险品类别。这些都不会破坏读取者。未知的危险品被作为一个有意的 `"unknown"` 分支呈现出来，并配以一条保守的业务规则，而不是一次崩溃或者一个悄无声息的 `"none"`。

## 何时使用

- 你消费一个由另一个团队拥有的、按它自己的时间表演进的服务或事件流。
- 负载比你所使用的要大得多，因为提供者服务于许多消费者。
- 你独立地部署，并且无法为每一次添加性的变更都在消费者之间协调发布。
- 你读取的枚举很可能会增长（状态、类别、事件类型）。
- 一个提供者正处于一次[扩展与收缩](../扩展与收缩/)变更的过程中，并在短时间内以两种形状发送数据。

## 何时不使用

- 数据是来自一个不受信任方的、与安全相关的输入，在那里意外的字段可能表明一次攻击，而严格的拒绝是更安全的默认选择。
- 你是校验请求的提供者。提供者通常应当清晰地拒绝格式错误的输入，而不是去猜测它的含义；RFC 9413 认为，过度的容错会让缺陷扩散并变成永久性的。
- 悄无声息地丢弃数据会造成伤害，例如当一个未知的字段可能是一个你的系统必须遵守的新的法律或财务属性时。优先使用一个带有显式“必须理解”语义和版本控制的模式。
- 双方是从一个代码库中一起部署的，所以负载的变更和读取者的变更总是同时交付。
- 格式是二进制的、按位置排列的（固定宽度的记录、无帧的结构体），所以没有一个有版本的格式就不可能忽略未知的部分。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 提供者可以在不破坏消费者的情况下添加字段和值 | 未知的数据会被悄无声息地忽略，这可能会隐藏有意义的变化 |
| 消费者独立于提供者的发布进行部署 | 手写的读取者比生成的绑定需要更多的精力 |
| 所有的负载处理都存在于一个小的、可测试的地方 | 如果选择得草率，默认值可能会掩盖提供者的缺陷 |
| 未知的枚举值被有意识地处理，而不是导致崩溃 | 如果没有人移除旧的形状，接受好几种形状会延长迁移 |
| 适用于任何格式：JSON、XML、Protocol Buffers、CSV | 提供者失去了对消费者真正使用哪些字段的了解 |

核心矛盾在于弹性与警觉之间。忽略你不需要的东西让你对变化保持稳健，而同样的习惯也可能让你对那些本应很重要的变化视而不见。解决这个矛盾的方法是对边界保持精确：容忍你不使用的字段中的添加和重塑，对你确实使用的字段保持严格并大声报错，并给提供者一种了解你依赖于什么的方式。[消费者驱动契约](../消费者驱动契约/)通过确切地告诉提供者每一个消费者读取哪些字段，弥补了最后那一处缺口。

## 实现要点

- **在消费者一侧的模式校验器和反序列化器中关闭“拒绝未知属性”。** 其他语言中的许多 JSON 库默认在遇到未知属性时失败，这会让这个模式失效。
- **优先使用为演进而设计的格式。** Protocol Buffers 在设计上就会保留并跳过未知的字段，而 Avro 会解析读取者和写入者的模式，这把容错内置到了传输格式中。参见[模式演进](https://en.wikipedia.org/wiki/Schema_evolution)。
- **永远不要宽松地强制转换金额或标识符。** 把一个重量接受为 `"1200"` 或 `1200` 是合理的；猜测一个金额的货币则不然。
- **送入死信，而不要停滞。** 当一个必需的字段不可用时，把那一条消息拒绝到一个死信队列中，并继续消费。
- **统计未知项。** 为未知的枚举值和回退路径输出一个指标，使不断增长的 `"unknown"` 占比能够被注意到。
- **在提供者完成它的迁移之后，移除对双形状的支持**，否则读取者会慢慢地积累历史包袱。
- **用变异的负载进行测试。** 给读取者输入带有额外字段、重新排序的字段以及新的枚举值的负载；[基于属性的测试](../基于属性的测试/)在这里很有效。

## 已知应用

- Martin Fowler 2011 年的 bliki 条目为服务集成命名了这个模式，而 Robert Daigneau 的 *Service Design Patterns* 给出了一个完整的目录描述。
- Protocol Buffers 关于更新消息类型的指南依赖于读取者忽略它们不认识的字段，这是内置于格式中的容错读取。
- Web 浏览器的 HTML 解析器是著名的容错读取者：它们会跳过未知的元素和属性，这正是新的 HTML 功能可以在不破坏旧浏览器的情况下发布的方式。
- James Lewis 和 Martin Fowler 的 Microservices 文章推荐把容错读取者作为一种无需版本控制就能演进服务接口的方式。

## 相关模式

- [稳健性原则](../稳健性原则/)：一般性的原则；容错读取者把它宽容的那一半应用于消费者，并加上了限制。
- [消费者驱动契约](../消费者驱动契约/)：让每一个容错读取者真正的依赖对提供者可见，使它知道哪些变更是安全的。
- [数据传输对象](../数据传输对象/)：读取代码的天然归宿，把原始负载与消费者的其余部分隔离开来。
- [API 版本控制](../api-版本控制/)：当一次变更无法做到兼容时提供者所需要的东西；容错读取者减少了这种情况发生的频率。
- [扩展与收缩](../扩展与收缩/)：用于重命名和重塑的提供者一侧的技术，容错读取者能平稳地度过它。
- [防腐层](../防腐层/)：把一个外来的模型转换为你自己的模型；容错读取者是它的一个构建块。
- [发布语言](../发布语言/)：一种被容错读取者消费的、共享的、有文档记录的交换格式。
- [事件携带状态转移](../事件携带状态转移/)：产生被许多消费者部分读取的大事件，这是这个模式的典型场景。

## 参考文献与延伸阅读

- Martin Fowler，“TolerantReader”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/TolerantReader.html>
- Robert Daigneau，*Service Design Patterns: Fundamental Design Solutions for SOAP/WSDL and RESTful Web Services*，Addison-Wesley，2011 年。<https://www.informit.com/store/service-design-patterns-fundamental-design-solutions-9780321544209>
- James Lewis 和 Martin Fowler，“Microservices”，martinfowler.com，2014 年。<https://martinfowler.com/articles/microservices.html>
- Jon Postel（编），RFC 761，“DoD Standard Transmission Control Protocol”，1980 年。<https://www.rfc-editor.org/rfc/rfc761>
- Martin Thomson 和 David Schinazi，RFC 9413，“Maintaining Robust Protocols”，2023 年。<https://www.rfc-editor.org/rfc/rfc9413>
- Ian Robinson，“Consumer-Driven Contracts: A Service Evolution Pattern”，martinfowler.com，2006 年。<https://martinfowler.com/articles/consumerDrivenContracts.html>
- Google，“Proto3 Language Guide”，Protocol Buffers 文档。<https://protobuf.dev/programming-guides/proto3/>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 4 章“Encoding and Evolution”。
- Wikipedia，“Robustness principle”。<https://en.wikipedia.org/wiki/Robustness_principle>
