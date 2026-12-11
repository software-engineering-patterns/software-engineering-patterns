---
title: 消息转换器
slug: 消息转换器
category: enterprise-integration
kind: pattern
summary: 一个位于两个系统之间的过滤器，它把消息从一种数据格式转换为另一种，使拥有不同数据模型的应用程序可以交换这些消息。
aliases:
  - 转换器
  - 翻译器
  - Transformer
  - Translator
tags:
  - messaging
  - transformation
  - integration
  - eip
related:
  - 规范化器
  - 规范数据模型
  - 内容扩充器
  - 内容过滤器
  - 信封包装器
  - 消息映射器
  - 适配器模式
  - 防腐层
---
# 消息转换器

## 概要

消息转换器位于两个应用程序之间，把每一条消息从发送者所产生的格式转换为接收者所期望的格式。任何一个应用程序都不必学习另一个应用程序的数据模型，所以每一方都可以保留它自己的词汇，并按照它自己的日程演进。它是面向对象的[适配器模式](../适配器模式/)在消息传递中的对应物，被应用于传输中的数据，而不是方法调用。

## 别名

转换器（Transformer，Spring Integration 和许多集成平台使用的术语）、翻译器（Translator）。在抽取、转换、加载（ETL）工具中，同样的思想被简单地称为一个转换或映射步骤。

## 意图

通过在使用不同数据格式的系统之间放置一个专门把一种格式翻译为另一种格式的组件，让它们可以通过消息传递进行通信。

## 问题

你的公司运营着一个订单管理系统，它为每一个新订单发布一个 `OrderPlaced` 事件：JSON，驼峰式字段名，金额为以分计的整数，时间戳为带有时区的 ISO 8601，国家代码为 ISO 3166 alpha-2。你刚刚与一家第三方物流服务商签约，它的仓库系统通过一个消息队列接收发货请求。它的文档要求使用蛇形字段名、以带两位小数的字符串表示的十进制金额、`YYYYMMDD` 格式的日期、一个三字母的国家代码，以及一个使用它自己的 SKU 编号的扁平明细行列表。

两条诱人的捷径都会带来伤害。你可以修改订单系统，让它发布物流服务商的格式，但那样订单系统的事件模式就由一家供应商说了算，而下一家供应商又会想要别的东西。或者你可以请供应商消费你的格式，而他们会礼貌地拒绝。第三种选择，在订单系统的发布代码中进行转换，会把你的核心服务与一种外部格式耦合在一起，并意味着更换一家供应商就要迫使你最关键的系统进行一次发布。

你需要让转换住在一个双方都不把它作为自己领域的一部分来拥有的地方，在那里它可以被单独地测试、标注版本和替换。

## 背景与制约因素

- **每一个应用程序都有它自己的模型，并且是有充分理由的。** 格式反映了历史、供应商和领域语言。强迫它们达成一致通常是不可能的，而且常常是不可取的。
- **集成不应当泄漏到领域代码中。** 供应商的字段名和日期格式不属于你的订单聚合。
- **格式同时在好几个层面上存在差异。** Hohpe 和 Woolf 描述了转换的各个层次：传输协议、数据表示（JSON 对 XML 对定宽文本、字符编码、压缩）、数据类型（分对十进制数、日期格式、代码列表），以及数据结构（一个嵌套的订单对扁平的明细行、一对多的关系）。
- **映射会改变。** 供应商会发布新的版本，代码会被增加，而一个上个月正确的转换器今天可能就是错误的。
- **转换可能会失败。** 缺失的字段、未知的代码以及超出范围的值必须被暴露出来，而不是被猜测。
- **多对多的集成会爆炸。** 当 n 个系统各自直接转换到彼此时，你最多需要 n×(n−1) 个转换器。

## 解决方案

在发送者的通道和接收者的通道之间放置一个转换器，即[管道与过滤器](../管道与过滤器/)链中的一个过滤器。它消费一条源格式的消息，产生一条等价的目标格式的消息，然后发布它。它唯一的工作就是[数据转换](https://en.wikipedia.org/wiki/Data_transformation_(computing))：它不决定消息去往何处（那是一个[消息路由器](../消息路由器/)），也不持有业务规则。

参与者有：

- **源通道和源格式**：发送者所产生的消息。
- **转换器**：解析源消息，校验它所需要的东西，映射字段，转换类型和代码，重塑结构，然后序列化结果。
- **目标通道和目标格式**：接收者所期望的消息。
- **参考数据**（可选）：映射所需要的代码表，例如国家代码或 SKU 交叉引用。
- **错误通道**：无法被转换的消息去往的地方，通常是一个[无效消息通道](../无效消息通道/)。

让转换器保持狭窄，并把它们组合起来。一连串小的转换器，每一个处理一个层次（解码、映射类型、重塑），比一个大的转换器更容易测试。有几种特化形式有它们自己的目录条目：一个[信封包装器](../信封包装器/)添加和移除传输包装，一个[内容扩充器](../内容扩充器/)添加源消息所缺少的数据，一个[内容过滤器](../内容过滤器/)移除目标不应当看到的数据，而一个[规范化器](../规范化器/)把好几种传入的格式路由到相应的转换器，使它们全都以一种格式离开。

为了避免 n×(n−1) 的问题，把转换器与一个[规范数据模型](../规范数据模型/)配对：每一个系统都转换到一种共享的格式以及从它转换回来，所以 n 个系统大约需要 2n 个转换器。

## 结构

```mermaid
flowchart LR
    OMS[Order management] -->|OrderPlaced v3 JSON| A[(orders.events)]
    A --> T[Message Translator]
    REF[(SKU and country<br/>reference data)] -.-> T
    T -->|shipment_request| B[(3pl.shipment-requests)]
    T -->|untranslatable| E[(3pl.invalid)]
    B --> WMS[Logistics provider WMS]
```

订单系统把它自己的事件发布到它自己的通道，并且完全不知道有一家物流服务商存在。转换器订阅它，查找参考数据，然后以服务商的格式发布一个发货请求。它无法转换的消息会附带原因被送往一个错误通道。更换物流服务商意味着替换一个转换器，而不必触及订单系统。

## 示例

这里是作为 TypeScript 类型的两种格式。源格式属于你的领域；目标格式是从供应商的文档中复制过来的。

```typescript
// Source: our domain event.
interface OrderPlacedV3 {
  type: "OrderPlaced";
  version: 3;
  orderId: string;
  placedAt: string; // ISO 8601, e.g. "2026-03-14T09:26:53-05:00"
  customer: { name: string; email: string };
  shipTo: { line1: string; line2?: string; city: string; postalCode: string; country: string }; // alpha-2
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
  currency: "USD" | "EUR" | "GBP";
}

// Target: the logistics provider's shipment request.
interface ShipmentRequest {
  client_ref: string;
  order_date: string; // YYYYMMDD
  consignee: { name: string; address: string[]; zip: string; city: string; country_iso3: string };
  items: { item_no: string; qty: number; declared_value: string }[];
  currency: string;
}
```

转换器是一个纯函数，加上它所需要的参考数据。它返回一个结果而不是抛出异常，使调用者可以把失败连同一个精确的原因发送到错误通道。

```typescript
type TranslationResult<T> =
  | { ok: true; value: T }
  | { ok: false; reason: string };

interface ReferenceData {
  iso3For(alpha2: string): string | undefined;
  vendorItemFor(sku: string): string | undefined;
}

const formatCents = (cents: number): string => (cents / 100).toFixed(2);

function toVendorDate(iso: string): string | undefined {
  // Keep the calendar date as the customer saw it, not the UTC date.
  const match = /^(\d{4})-(\d{2})-(\d{2})T/.exec(iso);
  return match ? match[1] + match[2] + match[3] : undefined;
}

export function translateOrder(
  event: OrderPlacedV3,
  ref: ReferenceData,
): TranslationResult<ShipmentRequest> {
  const country = ref.iso3For(event.shipTo.country);
  if (!country) return { ok: false, reason: "unknown country " + event.shipTo.country };

  const orderDate = toVendorDate(event.placedAt);
  if (!orderDate) return { ok: false, reason: "unparseable placedAt " + event.placedAt };

  const items: ShipmentRequest["items"] = [];
  for (const line of event.lines) {
    const itemNo = ref.vendorItemFor(line.sku);
    if (!itemNo) return { ok: false, reason: "no vendor item for SKU " + line.sku };
    items.push({ item_no: itemNo, qty: line.quantity, declared_value: formatCents(line.unitPriceCents * line.quantity) });
  }

  const { line1, line2, city, postalCode } = event.shipTo;
  return {
    ok: true,
    value: {
      client_ref: event.orderId,
      order_date: orderDate,
      consignee: {
        name: event.customer.name,
        address: line2 ? [line1, line2] : [line1],
        zip: postalCode,
        city,
        country_iso3: country,
      },
      items,
      currency: event.currency,
    },
  };
}
```

注意转换器省略了什么：客户的电子邮件。供应商不需要它，所以一个转换器是一个应用数据最小化的天然场所。（当移除数据是主要工作时，那就是一个[内容过滤器](../内容过滤器/)。）

围绕这个纯函数的消息外壳很薄。它进行解码、转换，然后要么发布，要么拒绝：

```typescript
interface Envelope { id: string; headers: Record<string, string>; body: string }

interface Channel {
  publish(envelope: Envelope): Promise<void>;
}

export function makeTranslatorHandler(ref: ReferenceData, out: Channel, invalid: Channel) {
  return async (incoming: Envelope): Promise<void> => {
    const event = JSON.parse(incoming.body) as OrderPlacedV3;
    if (event.type !== "OrderPlaced" || event.version !== 3) {
      await invalid.publish({ ...incoming, headers: { ...incoming.headers, "x-error": "unsupported type or version" } });
      return;
    }

    const result = translateOrder(event, ref);
    if (!result.ok) {
      await invalid.publish({ ...incoming, headers: { ...incoming.headers, "x-error": result.reason } });
      return;
    }

    await out.publish({
      id: incoming.id,
      headers: { "content-type": "application/json", "correlation-id": event.orderId },
      body: JSON.stringify(result.value),
    });
  };
}
```

测试正是这种结构获得回报的地方。`translateOrder` 是一个纯函数，所以你可以把从生产环境中捕获的测试数据（清除了个人数据）喂给它，并与期望的供应商负载进行比较，而无需代理，也无需网络。

## 何时使用

- 两个应用程序必须通过消息传递交换数据，并且使用不同的格式、字段名、类型或代码列表。
- 你在集成一个你无法修改其格式的第三方系统或遗留系统。
- 你想把供应商或遗留系统的格式挡在你的领域模型和你的核心服务之外。
- 好几个系统需要相互交谈，而你正在引入一个[规范数据模型](../规范数据模型/)，以使映射的数量保持在可管理的范围内。
- 你需要在数据离开一条信任边界时剥离或重塑它。

## 何时不使用

- 双方已经共享一种格式，或者其中一方可以低成本地采用另一方的格式。一个一对一地复制字段的转换器纯粹是开销。
- 接收者可以用一个忽略它不需要的东西的[容错读取者](../容错读取者/)直接读取发送者的格式。
- 转换需要业务决策、工作流程状态，或者对许多服务的调用。那属于一个服务或[流程管理器](../流程管理器/)，而不是一个转换器。
- 真正的问题在于两个模型的含义不同，而不是它们的拼写不同。保护一个领域不受一个外来模型的概念的影响，是一个[防腐层](../防腐层/)的工作，它可能包含转换器，但它是一条设计边界，而不是一个管道组件。
- 你在一个应用程序内部的领域对象与消息之间进行映射。那是一个[消息映射器](../消息映射器/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 发送者和接收者保留各自的格式，并独立地演进 | 又一个需要部署、监控和标注版本的组件 |
| 供应商和遗留系统的格式被挡在领域代码之外 | 当任何一方修改其模式时，映射会悄无声息地发生偏离 |
| 纯粹的转换函数很容易用测试数据进行测试 | 有损的转换可能会丢掉某人以后需要的数据 |
| 可组合：小的转换器可以串联成更大的转换 | 长链会增加延迟，并让调试变得更难 |
| 一个进行数据最小化和格式校验的天然场所 | 参考数据（代码表）成为一个有着它自己的新鲜度问题的依赖 |

核心矛盾在于独立性与偏离之间。一个转换器让两个系统可以永远在格式上存在分歧，而这恰恰是当你无法或不应该让它们达成一致时你所想要的。代价是转换器编码了关于两个模式的知识，而当任何一方发生变化时，转换器也必须随之改变，而且常常没有人会告诉你。让转换器保持小巧和纯粹，为它们所依赖的模式标注版本，针对双方运行契约测试（参见[消费者驱动契约](../消费者驱动契约/)），并把失败送往某个响亮的地方。

## 实现要点

- **把解析与映射分开。** 先把字节解码为一个有类型的结构，再把有类型的结构映射为有类型的结构。大多数缺陷都住在映射中，而当它是纯粹的时候，它最容易测试。
- **校验你所依赖的输入。** 在 TypeScript 中，在 `JSON.parse` 之后进行的一次类型转换只是一个承诺，而不是一次检查。在边界处使用一个诸如 JSON Schema 之类的模式校验器或一个运行时类型库。
- **大声地、具体地失败。** 把无法转换的消息连同一个原因消息头路由到一个错误通道。永远不要为缺失的必需数据填入默认值。
- **保持身份。** 在转换中携带消息标识符和关联标识符，使你可以把一个供应商的发货请求追溯到你的订单（参见[关联标识符](../关联标识符/)）。
- **显式地标注版本。** 在消息中包含一个类型和版本，或者一个[格式指示符](../格式指示符/)，使转换器知道适用哪一个映射，并在迁移期间让新旧映射并行运行。
- **留意数值类型。** 浮点数表示的金钱以及时区转换是经典的转换缺陷。把金钱保持为整数辅币单位，直到最后一步，并有意识地决定一个时间戳映射到哪一个日历日期。
- **对于简单的情况，偏爱声明式的映射。** XSLT、JSONata 或者一张映射表，对于非开发人员来说可能更容易审阅。当映射带有逻辑时，再退回到代码。

## 已知应用

- Apache Camel 通过处理器、bean 以及针对 JSON、XML、CSV 等的数据格式来实现消息转换器。
- Spring Integration 的转换器在对象、JSON、XML 和映射之间转换负载。
- XSLT 被设计用来转换 XML 文档，几十年来一直是基于 XML 的集成的主力。
- 集成平台和企业服务总线（MuleSoft、Azure Logic Apps、Boomi）把它们的工具集中在可视化数据映射器上，而这些映射器就是消息转换器。
- 电子数据交换（EDI）网关在 X12 或 EDIFACT 文档与内部格式之间进行转换。

## 相关模式

- [规范化器](../规范化器/)：把许多种传入的格式路由到正确的转换器，使它们全都以一种格式出现。
- [规范数据模型](../规范数据模型/)：一种共享的格式，它让转换器的数量与系统的数量保持线性关系。
- [内容扩充器](../内容扩充器/)：一个添加源消息未包含的数据的转换器。
- [内容过滤器](../内容过滤器/)：一个移除或扁平化数据的转换器。
- [信封包装器](../信封包装器/)：在一条消息周围包装和解开传输层面的消息头和加密。
- [消息映射器](../消息映射器/)：在一个端点内部的领域对象与消息之间进行映射，而不是在传输中的两种消息格式之间。
- [适配器模式](../适配器模式/)：把一个接口转换为另一个接口的面向对象对应物。
- [防腐层](../防腐层/)：常常使用转换器来把一个外来模型挡在外面的领域驱动设计边界。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 3 章介绍了消息转换器；第 8 章“Message Transformation”讲述了它的各种变体。
- Gregor Hohpe 和 Bobby Woolf，“Message Translator”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- Spring Integration 参考文档，“Transformer”。<https://docs.spring.io/spring-integration/reference/transformer.html>
- Apache Camel 文档，“Enterprise Integration Patterns”。<https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。第 14 章描述了防腐层及其对转换器的使用。
- Martin Fowler，“TolerantReader”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/TolerantReader.html>
- JSON Schema。<https://json-schema.org/>
- Wikipedia，“Data transformation (computing)”。<https://en.wikipedia.org/wiki/Data_transformation_(computing)>
- Wikipedia，“Data mapping”。<https://en.wikipedia.org/wiki/Data_mapping>
