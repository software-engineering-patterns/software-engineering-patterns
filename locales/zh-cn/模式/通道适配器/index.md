---
title: 通道适配器
slug: 通道适配器
category: enterprise-integration
kind: pattern
summary: 通过在一个对消息传递一无所知的应用程序与一个消息系统之间放置一个适配器，把它们连接起来，这个适配器把应用程序的数据和事件转换为消息，并把消息转换为对应用程序的调用。
aliases:
  - 连接器
  - 源连接器和汇连接器
  - Connector
  - Source and sink connector
tags:
  - messaging
  - integration
  - legacy-systems
  - adapters
related:
  - 消息桥
  - 消息网关
  - 消息转换器
  - 服务激活器
  - 适配器模式
  - 防腐层
  - 轮询消费者
  - 消息端点
---
# 通道适配器

## 概要

通道适配器位于一个从未为消息传递而构建的应用程序旁边，并把它连接到一个消息系统。在向外的方向上，它观察这个应用程序（它的数据库、它的 API、它的文件、它的用户界面），并把它所看到的东西作为消息发布出去。在向内的方向上，它消费消息，并通过应用程序已经提供的任何接口来调用它。应用程序保持不变；适配器会说两种语言。

## 别名

连接器（Connector）。Kafka Connect 及类似的工具把出站适配器称为“源连接器”，把入站适配器称为“汇连接器”。Spring Integration 和 Apache Camel 直接使用通道适配器这一术语。

## 意图

通过在应用程序自身的接口与消息系统的通道之间放置一个专门的组件，让一个应用程序在不被修改的情况下参与消息传递。

## 问题

一家零售商运营着一个十五年前购买的仓库管理系统（WMS）。它能正常工作，仓库员工熟悉它，而且没有人能修改它的代码。它暴露了一个 SQL 数据库以及一个用于创建库存预留的小型 HTTP API。公司中的其他一切都已经转向了[面向消息的中间件](https://en.wikipedia.org/wiki/Message-oriented_middleware)：订单服务发布 `OrderPlaced`，客户通知服务等待 `ShipmentDispatched` 以便通过电子邮件发送追踪号码。

WMS 无法发布任何东西。当一位打包员扫描一个包裹时，发货记录会作为数据行出现在它的 `shipments` 数据表中。它也无法消费任何东西：预留库存的唯一方式就是调用它的 API。

显而易见的变通办法都很糟糕。教会订单服务直接调用 WMS 的 API，会把它与一个遗留接口以及 WMS 的可用性耦合在一起。让通知服务轮询 WMS 数据库，会把关于一个专有模式的知识扩散到一个现代服务中，而下一个需要发货数据的消费者又会再去轮询它。修改 WMS 则根本不在考虑之列。

## 背景与制约因素

- **应用程序无法或不应当被修改。** 它是一个供应商产品、一个遗留系统，或者一个由另一个有着其他优先事项的团队所拥有的系统。
- **应用程序有某种接口。** 一个数据库、一个 API、文件、一个命令行工具，甚至是一个可以抓取的屏幕。总有某样东西可以被观察或调用。
- **消费者想要的是消息，而不是那个接口。** 它们想要通道上定义良好的事件和命令，与应用程序的内部无关。
- **应用程序的数据模型会泄漏。** 如果没有一条边界，专有的数据表和字段名就会扩散到每一个消费者中。
- **观察是不完美的。** 轮询会错过中间状态并增加延迟；触发器和变更日志需要数据库权限；API 可能没有暴露你所需要的东西。
- **两边都会失败。** 适配器必须应对应用程序停机、消息系统停机，以及在读取和发布之间发生的崩溃。

## 解决方案

构建一个单独的组件，即通道适配器，它既了解应用程序的接口，又了解消息系统的 API。一个出站（源）适配器检测应用程序中相关的变化，并把它们作为消息发布出去。一个入站（汇）适配器从一个通道接收消息，并把它们转换为对应用程序的调用。应用程序永远看不到一条消息。

Hohpe 和 Woolf 描述了位于不同层次的适配器：用户界面（屏幕抓取，最后的手段）、业务逻辑（调用应用程序的 API），以及数据（直接读写它的数据库）。偏爱能给你所需之物的最高层次，因为它尊重应用程序自身的规则，只有在 API 没有暴露相关信息时，才下降到数据层。

参与者有：

- **应用程序**：对消息传递一无所知。提供一个 API、数据库、文件或屏幕。
- **通道适配器**：一个同时持有两端连接的进程（或者一个配置好的连接器）。
- **变化检测器**（出站）：一个带有检查点的轮询器、一个使用[变更数据捕获](https://en.wikipedia.org/wiki/Change_data_capture)的数据库变更日志读取器、一个文件监视器，或者一个 Webhook 接收器。
- **消息转换器**：在应用程序的模型与通道的消息格式之间进行映射。常常嵌入在适配器之中，有时是下游一个单独的[消息转换器](../消息转换器/)。
- **通道**：适配器发布到的出站通道以及它从中消费的入站通道。
- **检查点存储**：记住出站适配器已经读到了哪里，使重启既不会跳过也不会泛滥。

它与它的邻居有何不同？一个[消息网关](../消息网关/)住在一个你所控制的应用程序*内部*，并对那个应用程序的其余代码隐藏消息 API。一个通道适配器位于一个你无法修改的应用程序*外部*。一个[消息桥](../消息桥/)把两个消息系统相互连接起来，而一个通道适配器把一个消息系统连接到一个应用程序。而对象层面的[适配器模式](../适配器模式/)在一个程序内部把一个类接口转换为另一个；通道适配器在整个系统的规模上应用了同样的思想。

## 结构

```mermaid
flowchart LR
    subgraph WMS[Warehouse management system]
        DB[(shipments table)]
        API[Reservation HTTP API]
    end
    subgraph Adapter[WMS channel adapter]
        OUT[Outbound poller + translator]
        IN[Inbound consumer + translator]
        CP[(checkpoint)]
    end
    DB --> OUT
    OUT --> CP
    OUT --> T1[(warehouse.shipments.dispatched)]
    T2[(warehouse.reservations.requested)] --> IN
    IN --> API
    T1 --> N[Notification service]
    O[Order service] --> T2
```

出站的那一半轮询发货数据表中自它的检查点以来发生了变化的数据行，把每一行转换为一条 `ShipmentDispatched` 消息，发布它，然后推进检查点。入站的那一半消费预留命令，把它们转换为 WMS API 的请求格式，调用 API，然后进行确认。订单服务和通知服务都不知道存在一个 WMS、一个 SQL 数据表或一个遗留 API。

## 示例

下面的出站适配器使用一个复合检查点（时间戳加标识符）进行轮询，使共享同一个时间戳的数据行不会被跳过，并在推进检查点之前进行发布，使一次崩溃导致的是重新发送，而不是一个缺口。

```typescript
interface WmsShipmentRow {
  SHIP_ID: number;
  ORD_REF: string;
  CARRIER_CD: string;
  TRACK_NO: string | null;
  STATUS_CD: "PK" | "DS" | "CN"; // packed, dispatched, canceled
  UPD_TS: Date;
}

interface WmsDatabase {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface Checkpoint { updatedAt: string; shipId: number }
interface CheckpointStore {
  load(name: string): Promise<Checkpoint | undefined>;
  save(name: string, checkpoint: Checkpoint): Promise<void>;
}

interface Publisher {
  publish(channel: string, message: { id: string; type: string; body: unknown }): Promise<void>;
}

interface ShipmentDispatched {
  orderId: string;
  shipmentId: string;
  carrier: string;
  trackingNumber: string;
  dispatchedAt: string;
}

const CARRIERS: Record<string, string> = { UP: "ups", FX: "fedex", DH: "dhl" };

function toShipmentDispatched(row: WmsShipmentRow): ShipmentDispatched | undefined {
  if (row.STATUS_CD !== "DS" || row.TRACK_NO === null) return undefined;
  return {
    orderId: row.ORD_REF.trim(),
    shipmentId: `wms-${row.SHIP_ID}`,
    carrier: CARRIERS[row.CARRIER_CD] ?? "other",
    trackingNumber: row.TRACK_NO.trim(),
    dispatchedAt: row.UPD_TS.toISOString(),
  };
}

export class ShipmentSourceAdapter {
  private static readonly NAME = "wms-shipments";

  constructor(
    private readonly wms: WmsDatabase,
    private readonly checkpoints: CheckpointStore,
    private readonly publisher: Publisher,
    private readonly pollIntervalMs = 5_000,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    let checkpoint =
      (await this.checkpoints.load(ShipmentSourceAdapter.NAME)) ?? { updatedAt: new Date(0).toISOString(), shipId: 0 };

    while (!signal.aborted) {
      const rows = await this.wms.query<WmsShipmentRow>(
        `select SHIP_ID, ORD_REF, CARRIER_CD, TRACK_NO, STATUS_CD, UPD_TS
           from SHIPMENTS
          where (UPD_TS > $1) or (UPD_TS = $1 and SHIP_ID > $2)
          order by UPD_TS, SHIP_ID
          fetch first 200 rows only`,
        [new Date(checkpoint.updatedAt), checkpoint.shipId],
      );

      for (const row of rows) {
        const event = toShipmentDispatched(row);
        if (event) {
          await this.publisher.publish("warehouse.shipments.dispatched", {
            id: `${event.shipmentId}:dispatched`, // stable id lets consumers drop resends
            type: "ShipmentDispatched",
            body: event,
          });
        }
        checkpoint = { updatedAt: row.UPD_TS.toISOString(), shipId: row.SHIP_ID };
        await this.checkpoints.save(ShipmentSourceAdapter.NAME, checkpoint);
      }

      if (rows.length < 200) await new Promise((resolve) => setTimeout(resolve, this.pollIntervalMs));
    }
  }
}
```

入站的那一半消费预留命令并调用 WMS 的 API。它也会转换错误：来自 WMS 的一个 409 意味着“已经预留过了”，而对于一个至少一次的消费者来说，这就是成功。

```typescript
interface ReserveStock {
  reservationId: string;
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

interface CommandConsumer<T> {
  subscribe(channel: string, handler: (command: T) => Promise<void>): void;
}

export class ReservationSinkAdapter {
  constructor(private readonly wmsBaseUrl: string, private readonly apiKey: string) {}

  attach(consumer: CommandConsumer<ReserveStock>): void {
    consumer.subscribe("warehouse.reservations.requested", (command) => this.reserve(command));
  }

  private async reserve(command: ReserveStock): Promise<void> {
    const response = await fetch(`${this.wmsBaseUrl}/api/v1/rsv`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": this.apiKey },
      body: JSON.stringify({
        RSV_REF: command.reservationId,
        ORD_REF: command.orderId,
        ITEMS: command.lines.map((l) => ({ ITEM_NO: l.sku, QTY: l.quantity })),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok || response.status === 409) return; // 409: duplicate RSV_REF, already done
    throw new Error(`WMS reservation failed with HTTP ${response.status}`); // broker redelivers
  }
}

// Wiring, in the adapter's own process.
declare const wmsDb: WmsDatabase;
declare const checkpointStore: CheckpointStore;
declare const busPublisher: Publisher;
declare const reservationConsumer: CommandConsumer<ReserveStock>;

const shutdown = new AbortController();
new ReservationSinkAdapter("https://wms.internal.example.com", "wms-api-key-from-vault").attach(reservationConsumer);
void new ShipmentSourceAdapter(wmsDb, checkpointStore, busPublisher).run(shutdown.signal);
```

遗留的名称（`SHIP_ID`、`ORD_REF`、`RSV_REF`）永远不会离开适配器。这是适配器在兼任一个[防腐层](../防腐层/)。

## 何时使用

- 你必须集成一个你无法修改、但拥有一个数据库、API、文件投放点或用户界面的套装应用程序、遗留应用程序或第三方应用程序。
- 好几个消费者需要来自同一个系统的数据，而你希望由一个适配器把它发布一次，而不是每一个消费者都去轮询它。
- 你想把一个外部系统的专有模型挡在你的服务之外。
- 你正在逐步迁移出一个系统，并需要它在此期间发出和接收消息。
- 标准的源和汇（数据库、对象存储、搜索索引、SaaS API）可以用现成的连接器而不是定制代码连接起来。

## 何时不使用

- 当你拥有这个应用程序并且可以修改它时。通过一个[消息网关](../消息网关/)从它内部发布消息，最好配合一个发件箱，而不是从外部对它的数据库进行逆向工程。
- 当你在连接两个消息系统时。那是一个[消息桥](../消息桥/)。
- 当单个消费者只需要一次同步查询时。一次直接的 API 调用可能比一个异步适配器更简单。
- 当直接读取数据库会绕过业务规则或许可条款，而供应商的 API 又无法提供你所需要的东西时。在构建一个你会后悔的数据层适配器之前，先与供应商谈谈。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在不修改应用程序的情况下集成它们 | 又一个需要部署、监控并保持运行的组件 |
| 把专有模型挡在消费者之外 | 当供应商修改模式时，数据层适配器会失效 |
| 一个适配器服务于许多消费者 | 轮询会增加延迟和负载；变更数据捕获需要权限 |
| 常见的系统有现成的连接器 | 适配器只能发布它所能观察到的东西；意图常常会丢失 |
| 把遗留系统的失败与总线隔离开来 | 在崩溃前后可能会出现重复和缺口，必须为此进行设计 |

核心矛盾在于非侵入性与保真度之间。你对应用程序触碰得越少，你对它内部真正发生了什么就知道得越少。一个状态从 `PK` 变为 `DS` 的数据行告诉你的是最终状态，而不是一位打包员在中间更正了一个错误。更高层次的适配器（API、应用事件）承载着更多的含义，但需要更多的配合；更低层次的适配器（数据库、文件）总是可用的，但只能看到数据。选择应用程序所允许的最高层次，并接受一个通道适配器是一条信任边界：校验你所读到的东西，因为应用程序从未向任何人承诺过它对于外部读者来说是一致的。

## 实现要点

- **在发布之后再设置检查点。** 只在消息被确认之后才推进检查点。你偶尔会得到重复，但永远不会出现缺口，而消费者应当是幂等的。
- **使用复合检查点。** 单单一个时间戳会跳过那些跨越轮询边界而共享同一个时间戳的数据行。把它与一个唯一的、递增的键配对。
- **当心时钟和事务可见性。** 一个较晚提交、却带有一个较早时间戳的数据行，可能会溜到检查点之后。使用一个小的重叠窗口、一个数据库序列，或者从事务日志进行变更数据捕获。
- **把转换保留在边缘。** 在适配器内部映射到一个[规范数据模型](../规范数据模型/)，使消费者永远看不到遗留的代码。
- **让入站一方保持幂等。** 把一个稳定的引用（例如上面的 `RSV_REF`）传递给应用程序，使重新投递的命令不会产生重复的效果。
- **尊重应用程序的容量。** 在积压期间，一个入站适配器可能会压垮一个遗留系统。限制并发和速率。
- **暴露健康状况。** 把滞后（自上一次成功轮询以来的时间、检查点的存在时长）作为指标报告出来；一个沉默的适配器看起来和一个平静的营业日没什么两样。

## 已知应用

- Kafka Connect 运行源连接器，把外部系统中的数据读入 Kafka 主题，并运行汇连接器，把主题写入外部系统。
- Debezium 是一组把数据库事务日志转换为变更事件流的源连接器。
- Spring Integration 为文件、JDBC、HTTP、邮件以及许多其他系统提供了入站和出站通道适配器。
- Apache Camel 的组件在路由与数百种外部技术之间充当通道适配器。

## 相关模式

- [消息网关](../消息网关/)：针对你所拥有的代码的应用程序内对应物。
- [消息桥](../消息桥/)：把消息系统连接到消息系统，而适配器把应用程序连接到消息系统。
- [消息转换器](../消息转换器/)：转换格式；通常嵌入在适配器之中。
- [服务激活器](../服务激活器/)：把一个通道连接到一个你所控制的应用程序内部的服务，很像一个入站适配器。
- [适配器模式](../适配器模式/)：同一思想的对象层面的模式。
- [防腐层](../防腐层/)：把遗留模型挡在适配器之后的领域建模动机。
- [轮询消费者](../轮询消费者/)：一个出站适配器常常针对应用程序使用的轮询技术。
- [消息端点](../消息端点/)：一般性的概念；一个通道适配器是为一个没有端点的应用程序提供的端点。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Channel Adapter”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ChannelAdapter.html>
- Apache Kafka 文档，“Kafka Connect”。<https://kafka.apache.org/documentation/#connect>
- Confluent 文档，“Kafka Connect”。<https://docs.confluent.io/platform/current/connect/index.html>
- Debezium 文档。<https://debezium.io/documentation/reference/stable/index.html>
- Spring Integration 参考文档，“Channel Adapter”。<https://docs.spring.io/spring-integration/reference/channel-adapter.html>
- Apache Camel 文档，“Channel Adapter”。<https://camel.apache.org/components/latest/eips/channel-adapter.html>
- Microsoft，“Anti-corruption Layer pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Wikipedia，“Change data capture”。<https://en.wikipedia.org/wiki/Change_data_capture>
