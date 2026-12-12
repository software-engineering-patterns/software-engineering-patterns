---
title: 防腐层
slug: 防腐层
category: microservices
kind: pattern
summary: 在你的模型与一个外来的或遗留的系统之间放置一个转换层，使另一个系统的概念、代码和怪癖止步于边界，而不是泄漏到你的设计中。
aliases:
  - ACL
  - Anticorruption Layer
tags:
  - domain-driven-design
  - integration
  - legacy-modernization
  - microservices
  - bounded-context
related:
  - 限界上下文
  - 上下文映射
  - 遵奉者
  - 开放主机服务
  - 发布语言
  - 适配器模式
  - 外观模式
  - 绞杀者无花果应用
---
# 防腐层

## 概要

防腐层（ACL）是一个边界组件，它在你的模型与另一个你必须与之集成的系统的模型之间进行转换，那个系统通常是一个遗留应用程序或一个第三方平台。你的代码用你自己的术语与这个层通信；这个层用另一个系统的术语与它通信，并在两个方向上进行转换。当另一个系统发生变化或被替换时，损害被控制在一个地方。

## 别名

ACL。Eric Evans 的 *Domain-Driven Design* 把它拼写为“Anticorruption Layer”。不要把这个缩写与访问控制列表（access control list）相混淆。

## 意图

把一个[限界上下文](../限界上下文/)与它所依赖的一个系统的模型隔离开来，使你即使在另一个系统的模型笨拙、过时或者不在你的控制之下时，也能干净地设计你自己的模型。

## 问题

你正在构建一个为客户追踪货运的新履约服务。公司的订单和仓库运营仍然运行在一个有着二十年历史的[企业资源计划](https://en.wikipedia.org/wiki/Enterprise_resource_planning)（ERP）系统上，而在接下来的两年里，履约服务必须从它那里读取货运状态。

ERP 的集成 API 返回像这样的记录：

```json
{ "ORDNO": "0000481516", "STAT": "03", "WHSE": "W2", "SHPDT": "00000000",
  "CARR": "UPSG", "TRKNO": "", "LINES": [{ "ITMNO": "TOOL-0042", "QTY": "0005", "UOM": "EA" }] }
```

状态 `"03"` 的意思是“已拣货”，除非仓库是 `W9`，在那里出于历史原因它的意思是“已退回库存”。一个 `"00000000"` 的发货日期意味着“尚未发货”。数量是用零填充的字符串。承运商代码是一个四个字母的助记符，来自一张由 ERP 团队在一个电子表格中维护的表。

最快的集成方式是直接使用这些记录：到处传递 `STAT`，在客户通知代码中把它与 `"03"` 进行比较，在追踪页面中解析 `SHPDT`，并在三个不同的地方查找承运商。不到一年，新服务就充满了 ERP 代码。你的领域专家谈论的是“正在运输中的货运”，但代码谈论的是“STAT 04 并且 SHPDT 非零”。新服务已经悄无声息地变成了旧服务的一个延伸。当 ERP 最终被替换时，所有这些地方都必须修改，而没有人记得为什么 `W9` 是特殊的。

## 背景与制约因素

- **你无法改变另一个系统。** 它属于另一个团队、一个供应商或者过去。
- **你仍然需要它的数据和行为。** 集成不是可选的。
- **你的模型应当反映你的领域。** 履约有它自己的[通用语言](../通用语言/)，而映射 ERP 的语言的代码会侵蚀它。
- **另一个系统将会变化或消失。** 现代化工作通常旨在让遗留系统退役，所以集成应当易于切换。
- **转换要耗费精力和延迟。** 一层映射代码是更多需要编写、测试和运行的代码。
- **语义是微妙的。** 最难的部分不是重命名字段，而是调和不同的含义（什么算作“已发货”，哪个仓库拥有一次退货）。

## 解决方案

创建一个属于你的限界上下文、位于它与外部系统之间的层。在你的上下文之内，一切都用你的模型来表达。这个层的工作是提供你的模型的接口，通过调用外部系统并进行转换来实现它们。

Evans 把这个层描述为通常由三种部件构建而成，它们对应于以下参与者：

- **面向领域的接口（端口）**：一个用你的模型的术语定义的接口，例如 `ShipmentTracking`。你的应用程序代码只依赖于它。
- **外观**：一个外部系统的简化客户端，它隐藏了外部系统的协议、认证、分页和错误格式。它仍然使用外部模型。参见[外观模式](../外观模式/)。
- **转换器**：把外部记录和代码转换为你的领域对象、并把你的命令转换为外部请求的纯函数。语义上的决策就存在于这里。
- **适配器**：通过组合外观和转换器来实现你的端口的类。参见[适配器模式](../适配器模式/)。
- **外部系统**：遗留的或第三方的系统，保持不变。

这个层可以在你的服务之内运行，这是只有一个消费者时的常见情况；或者当好几个新服务需要同样的转换时，作为一个单独的服务运行。Microsoft 的 Azure 架构中心描述了这两种选择，并指出一个单独的服务会增加一个网络跳，以及又一个需要扩展和运维的东西。

ACL 是一个[上下文映射](../上下文映射/)上的关系之一，而通过对比最容易理解它。一个[遵奉者](../遵奉者/)下游团队会放弃抵抗，并原样采用上游的模型：很廉价，并且在上游模型很好时没有问题。一个带有[发布语言](../发布语言/)的[开放主机服务](../开放主机服务/)是上游一方让自己易于被消费的方式。ACL 则是当上游模型不太合适、而上游又不会改变时，下游团队的防御性选择。它也不仅仅是一个[适配器模式](../适配器模式/)：一个适配器把一个接口转换为另一个接口，而一个 ACL 把一个模型转换为另一个模型，常常跨越许多接口，并带有真正的语义决策。它也不仅仅是一个[容错读取者](../容错读取者/)，后者只是让解析对变化具有弹性；一个 ACL 改变的是数据在你的术语中的含义。

## 结构

```mermaid
flowchart LR
    subgraph Fulfillment context
        APP[Notification and tracking code] --> PORT[ShipmentTracking port]
        subgraph Anti-corruption layer
            AD[ErpShipmentTracking adapter] --> TR[ErpShipmentTranslator]
            AD --> FA[ErpClient facade]
        end
        PORT -.implemented by.-> AD
    end
    FA -->|ERP records and codes| ERP[(Legacy ERP)]
```

应用程序代码调用 `ShipmentTracking` 端口，并接收带有像 `"in-transit"` 这样的状态的 `Shipment` 对象。适配器通过外观获取原始记录，并把它们交给转换器。每一个 ERP 代码、填充的字符串和仓库例外都在虚线边界之内被处理。在这个层左侧的任何东西都不会导入一个 ERP 类型。

## 示例

履约上下文自己的模型很小，并用它自己的语言表达：

```typescript
// fulfillment/domain/shipment.ts
export type ShipmentStatus = "awaiting-pick" | "picked" | "in-transit" | "returned" | "canceled" | "on-hold";

export interface Shipment {
  orderId: string;
  status: ShipmentStatus;
  shippedOn: Date | null;
  carrier: { name: string; trackingUrl: string | null } | null;
  items: Array<{ sku: string; quantity: number }>;
}

export interface ShipmentTracking {
  forOrder(orderId: string): Promise<Shipment | null>;
  requestCancellation(orderId: string, reason: "customer-request" | "fraud"): Promise<void>;
}
```

外观知道 ERP 的协议，但不试图解释它的数据：

```typescript
// fulfillment/erp-acl/erp-client.ts
export interface ErpOrderRecord {
  ORDNO: string;
  STAT: string;
  WHSE: string;
  SHPDT: string;
  CARR: string;
  TRKNO: string;
  LINES: Array<{ ITMNO: string; QTY: string; UOM: string }>;
}

export class ErpClient {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async getOrder(erpOrderNumber: string): Promise<ErpOrderRecord | null> {
    const response = await fetch(`${this.baseUrl}/api/ord/${erpOrderNumber}`, {
      headers: { "x-api-key": this.apiKey },
      signal: AbortSignal.timeout(3_000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`ERP returned ${response.status}`);
    return (await response.json()) as ErpOrderRecord;
  }

  async submitHold(erpOrderNumber: string, holdCode: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/ord/${erpOrderNumber}/hold`, {
      method: "POST",
      headers: { "x-api-key": this.apiKey, "content-type": "application/json" },
      body: JSON.stringify({ HOLDCD: holdCode }),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`ERP hold failed with ${response.status}`);
  }
}
```

转换器在易于测试的纯函数中持有关于 ERP 的每一个语义决策：

```typescript
// fulfillment/erp-acl/erp-shipment-translator.ts
import type { Shipment, ShipmentStatus } from "../domain/shipment.js";
import type { ErpOrderRecord } from "./erp-client.js";

const CARRIERS: Record<string, { name: string; tracking: (n: string) => string }> = {
  UPSG: { name: "UPS Ground", tracking: (n) => `https://www.ups.com/track?tracknum=${n}` },
  FDXE: { name: "FedEx Express", tracking: (n) => `https://www.fedex.com/fedextrack/?trknbr=${n}` },
  LTL1: { name: "Regional freight", tracking: () => "" },
};

export class UntranslatableRecordError extends Error {}

export const erpOrderNumber = (orderId: string): string => orderId.replace(/^ORD-/, "").padStart(10, "0");
export const orderIdFromErp = (ordno: string): string => `ORD-${ordno.replace(/^0+/, "")}`;

function status(record: ErpOrderRecord): ShipmentStatus {
  // W9 is the returns warehouse; there, "03" historically means back in stock.
  if (record.WHSE === "W9" && record.STAT === "03") return "returned";
  switch (record.STAT) {
    case "01":
    case "02": return "awaiting-pick";
    case "03": return "picked";
    case "04": return "in-transit";
    case "09": return "canceled";
    case "99": return "on-hold";
    default: throw new UntranslatableRecordError(`unknown ERP status ${record.STAT} on ${record.ORDNO}`);
  }
}

function date(yyyymmdd: string): Date | null {
  if (!/^\d{8}$/.test(yyyymmdd) || yyyymmdd === "00000000") return null;
  const [y, m, d] = [yyyymmdd.slice(0, 4), yyyymmdd.slice(4, 6), yyyymmdd.slice(6, 8)];
  return new Date(`${y}-${m}-${d}T00:00:00Z`);
}

export function toShipment(record: ErpOrderRecord): Shipment {
  const carrier = CARRIERS[record.CARR.trim()];
  const trackingNumber = record.TRKNO.trim();
  return {
    orderId: orderIdFromErp(record.ORDNO),
    status: status(record),
    shippedOn: date(record.SHPDT),
    carrier: carrier
      ? { name: carrier.name, trackingUrl: trackingNumber ? carrier.tracking(trackingNumber) || null : null }
      : null,
    items: record.LINES.filter((l) => l.UOM === "EA").map((l) => ({
      sku: l.ITMNO.trim(),
      quantity: Number.parseInt(l.QTY, 10),
    })),
  };
}

export function toHoldCode(reason: "customer-request" | "fraud"): string {
  return reason === "fraud" ? "FR" : "CX";
}
```

适配器通过组合这两者来实现领域的端口：

```typescript
// fulfillment/erp-acl/erp-shipment-tracking.ts
import type { Shipment, ShipmentTracking } from "../domain/shipment.js";
import { ErpClient } from "./erp-client.js";
import { erpOrderNumber, toHoldCode, toShipment } from "./erp-shipment-translator.js";

export class ErpShipmentTracking implements ShipmentTracking {
  constructor(private readonly erp: ErpClient) {}

  async forOrder(orderId: string): Promise<Shipment | null> {
    const record = await this.erp.getOrder(erpOrderNumber(orderId));
    return record ? toShipment(record) : null;
  }

  async requestCancellation(orderId: string, reason: "customer-request" | "fraud"): Promise<void> {
    // In the ERP, a cancellation request is a hold with a reason code; fulfillment staff release or cancel it.
    await this.erp.submitHold(erpOrderNumber(orderId), toHoldCode(reason));
  }
}
```

应用程序代码读起来就像领域本身，没有 ERP 的任何痕迹：

```typescript
// fulfillment/app/notify-shipment.ts
import type { ShipmentTracking } from "../domain/shipment.js";

export async function shipmentNotice(tracking: ShipmentTracking, orderId: string): Promise<string> {
  const shipment = await tracking.forOrder(orderId);
  if (!shipment) return "We could not find that order.";
  if (shipment.status !== "in-transit") return `Your order is ${shipment.status.replace("-", " ")}.`;
  const where = shipment.carrier?.trackingUrl ? ` Track it at ${shipment.carrier.trackingUrl}` : "";
  return `Your order shipped on ${shipment.shippedOn?.toDateString() ?? "an unknown date"} via ${shipment.carrier?.name ?? "our carrier"}.${where}`;
}

// main.ts
const tracking = new ErpShipmentTracking(new ErpClient("https://erp.internal", process.env.ERP_API_KEY ?? ""));
console.log(await shipmentNotice(tracking, "ORD-481516"));
```

当 ERP 被一个新的订单管理服务所取代时，你编写 `ShipmentTracking` 的第二个实现并把它换进去。领域模型、通知代码以及两者的测试都不受影响。

## 何时使用

- 你必须与一个遗留系统集成，而它的模型令人困惑、不一致，或者充满了会污染你的设计的代码。
- 你依赖于一个第三方平台（一个支付提供商、一个 ERP、一个 CRM），它的模型反映的是它的供应商而不是你对世界的看法。
- 你正在用一个[绞杀者无花果应用](../绞杀者无花果应用/)从一个单体中划分出服务，而新的服务在过渡期间仍然必须读取或写入旧系统的数据。
- 上游团队无法或不愿为你改变它的接口，而它的模型与你的领域有着显著的差异。
- 你预期之后会替换外部系统，并希望替换只触及一个组件。

## 何时不使用

- 上游模型很好，或者与你的模型足够接近。做一个[遵奉者](../遵奉者/)更廉价，而且完全值得尊重。
- 上游已经提供了一个带有干净的、满足你需要的[发布语言](../发布语言/)的[开放主机服务](../开放主机服务/)。
- 集成很小并且是短期的，例如一次性的数据导入。一个简单的映射脚本就足够了。
- 延迟至关重要，而转换会需要你负担不起的额外往返或聚合。
- 你的团队还没有拥有一个独特的模型。转换成一个并不存在的模型，只会产生一层没有任何保护价值的、重命名过的字段。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让你的领域模型和语言保持干净 | 增加了需要维护的代码、测试，可能还有一个服务 |
| 把关于外部系统的知识集中在一个地方 | 转换可能会增加延迟，尤其是作为一个单独的服务时 |
| 让替换外部系统成为一次局部的变更 | 如果外部模型很庞杂，转换器可能会变得很大 |
| 纯的转换器函数易于进行单元测试 | 语义上的不匹配仍然需要人来决策；这个层只是给了它们一个归宿 |
| 限制了上游变更的爆炸半径 | 有些概念在两个方向上都转换得很差，导致有损的往返 |

核心矛盾在于模型的完整性与集成成本之间。ACL 所转换的每一个概念，都是一个你的领域不必为之弯曲的概念，而每一个都是需要有人编写和维护的映射代码。把精力花在外部模型与你的模型最不一致、而你的代码又最依赖于它的地方，并在外部概念已经很合适的地方遵从它们。

## 实现要点

- **从你的领域向内定义端口。** 编写 `ShipmentTracking` 时，就好像 ERP 不存在一样，然后让 ERP 去适应它。如果端口提到了外部代码，这个层就在泄漏。
- **让转换器保持纯粹。** 转换函数中没有 I/O；这让用记录下来的外部记录测试它们变得非常简单。
- **在遇到你所依赖的未知代码时大声地失败**，并把它们路由到监控。一个悄无声息的默认值（把一个未知的状态当作“等待拣货”）会隐藏真正的问题。
- **记录语义上的决策。** 诸如转换器中关于 `W9` 的注释之类的说明，是遗留系统从来没有写下来的组织记忆。
- **在两个方向上进行转换。** 出站的命令（取消、暂扣）值得与入站的数据同样的关注。
- **考虑事件。** 当外部系统可以发布变更，或者你可以用[变更数据捕获](../变更数据捕获/)捕获它们时，ACL 可以把它们转换为你自己的[领域事件](../领域事件/)并维护一个本地的读模型，这去掉了运行时的耦合。
- **只在有理由时才单独部署。** 当好几个服务需要完全相同的转换时，一个共享的 ACL 服务是有意义的；否则就让它留在进程之内，以避免一个额外的网络跳。
- **用真实的样本进行测试。** 收集来自外部系统的匿名化记录，包括奇怪的记录，并把它们用作转换器的测试夹具。

## 已知应用

- Eric Evans 在 *Domain-Driven Design*（2003 年）中引入了这个模式，在书中关于维护限界上下文之间模型完整性的那一部分，并用贯穿全书的货运领域加以说明。
- Microsoft 的 Azure 架构中心为遗留迁移以及集成具有不同语义的系统记录了这个模式。
- Chris Richardson 的 microservices.io 把它列入了从单体迁移到微服务的重构模式之中。
- Sam Newman 的 *Monolith to Microservices* 和 Vaughn Vernon 的 *Implementing Domain-Driven Design* 都把 ACL 作为限界上下文之间标准的防御性集成进行了讨论。

## 相关模式

- [限界上下文](../限界上下文/)：一个 ACL 所保护的边界。
- [上下文映射](../上下文映射/)：你记录一个上下文用一个 ACL 保护自己免受另一个上下文影响的地方。
- [遵奉者](../遵奉者/)：相反的选择，不经转换就采用上游的模型。
- [开放主机服务](../开放主机服务/)：上游让自己易于被消费的方式，这可以让一个 ACL 变得不必要。
- [发布语言](../发布语言/)：一个有良好文档记录的共享模型，下游上下文从它进行转换。
- [适配器模式](../适配器模式/)：把一个接口转换为另一个接口；一个 ACL 使用适配器，但转换的是整个模型。
- [外观模式](../外观模式/)：在这个层之内简化对外部系统的访问。
- [绞杀者无花果应用](../绞杀者无花果应用/)：ACL 让新服务在一次增量迁移期间可以与遗留系统共存。

## 参考文献与延伸阅读

- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年，第 14 章“Maintaining Model Integrity”。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans，*Domain-Driven Design Reference*，Domain Language，2015 年。<https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。<https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft，“Anti-corruption Layer pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Chris Richardson，“Pattern: Anti-corruption layer”，microservices.io。<https://microservices.io/patterns/refactoring/anti-corruption-layer.html>
- Sam Newman，*Monolith to Microservices*，O'Reilly Media，2019 年。<https://samnewman.io/books/monolith-to-microservices/>
- Martin Fowler，“BoundedContext”，martinfowler.com，2014 年。<https://martinfowler.com/bliki/BoundedContext.html>
- Gregor Hohpe 和 Bobby Woolf，“Message Translator”，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- Wikipedia，“Domain-driven design”。<https://en.wikipedia.org/wiki/Domain-driven_design>
