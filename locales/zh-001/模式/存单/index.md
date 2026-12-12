---
title: 存单
slug: 存单
category: enterprise-integration
kind: pattern
summary: 把一个大的消息负载存储在外部存储中，只通过消息系统发送一个小的引用，并让接收者在需要数据时凭这个引用兑取它。
aliases:
  - 基于引用的消息传递
  - 大消息卸载
  - Reference-Based Messaging
  - Large Message Offloading
tags:
  - messaging
  - message-transformation
  - storage
  - payload-size
related:
  - 内容过滤器
  - 内容扩充器
  - 消息存储
  - 信封包装器
  - 代客密钥
  - 消息过期
  - 可靠投递
---
# 存单

## 概要

存单把一条消息一分为二：庞大的负载进入一个数据存储，而一条携带着对它的引用（即“存单”）的小消息穿行于消息系统之中。接收者在需要负载时，并且只有在需要时，才使用这个引用去获取它。这个思想来自衣帽寄存处：你交出外套，拿着一张编了号的票，之后再凭票取回。

## 别名

基于引用的消息传递（Reference-based messaging）、大消息卸载（Large message offloading）。有些产品把同样的机制描述为一个“数据总线”或“附件”特性。

## 意图

通过把一条消息中沉重的部分移到带外传输，并在它的位置上传递一个引用，让消息保持足够小巧，使消息基础设施可以快速而廉价地处理它们，而又不失去对完整数据的访问。

## 问题

设想一个保险理赔平台。当一位客户提交一个理赔时，受理服务发布一个 `ClaimSubmitted` 事件。这个事件携带着保单号、事故日期、一段简短的描述，以及证据：十几张手机照片和一份扫描的警方报告，总共常常有 20 到 40 MB。

第一个症状是一次硬性失败。大多数代理都会对消息大小设定上限。Amazon SQS 和 Azure Service Bus 标准层允许的消息大小在几百 KB 的量级，而 Apache Kafka 默认的代理上限大约是 1 MB。受理服务开始在每一个带有照片的理赔上遭到拒绝。

提高上限会以一些更隐蔽的方式让情况变得更糟。大的消息会让代理对每个人都变慢，因为它必须复制、持久化并翻阅它们。当一批大消息同时到达时，消费者的内存会激增。重试会重新发送完整的负载。而且大多数消费者甚至都不想要这些照片：反欺诈评分服务读取的是保单号和金额，通知服务读取的是客户 ID，只有理赔员工作台才会打开图像。每一个订阅者都要为只有其中一个才会使用的数据付出带宽和存储的代价。

还有一个安全方面的考量。受损财产的照片和警方报告是敏感的。一旦它们位于消息之中，就会被复制到每一个订阅者的队列、每一次重试、每一个[死信通道](../死信通道/)，以及每一份捕获消息体的审计日志之中。

## 背景与制约因素

- **代理是为许多小消息而构建的。** 吞吐量、延迟和复制都会随着消息大小的增长而下降，而大小上限常常是你无法协商的硬性上限。
- **并不是每一个接收者都需要每一个字节。** 扇出会让负载的成本按订阅者的数量倍增，即使大多数订阅者都会忽略那些沉重的字段。
- **存储更擅长处理大对象。** 对象存储和数据库可以廉价而持久地处理大的二进制数据，并带有它们自己的访问控制和生命周期规则。
- **数据必须保持可达。** 一个什么也没有指向的引用比根本没有消息还要糟糕。存储必须比每一条引用它的消息都活得更久。
- **现在有两个系统需要达成一致。** 写入负载和发送消息是两个可能各自独立失败的操作。
- **敏感数据会扩散。** 一个负载的副本越少，需要保护的地方就越少，需要从中删除它的地方也越少。

## 解决方案

在发送之前，发送者（或者一个中间的转换器）把负载存储在一个持久化的存储中，并得到一个唯一的键。然后它发送一条包含这个键的消息，外加接收者为了路由和决策所需要的任何小字段。一个需要完整数据的接收者把键交给存储并取回它。一个不需要它的接收者则直接忽略这个引用。

参与者有：

- **发送者**：产生原始消息。
- **寄存步骤**：一个剥离负载、把它写入存储，并用一张存单替换它的转换器。它可以存在于发送者内部，也可以是管道中的一个单独的过滤器。
- **数据存储**：用于负载的持久化存储，常见的是诸如 Amazon S3 或 Azure Blob Storage 之类的对象存储，有时是一张数据库表。
- **存单**：引用，通常是一个键或 URI，常常带有一个内容哈希、大小和内容类型，使接收者可以校验它所获取的东西。
- **取回步骤**：接收一侧的一个转换器，它兑取存单并恢复负载，要么对每一条消息都急切地进行，要么在第一次访问时懒惰地进行。
- **接收者**：消费精简的消息，并在需要时消费恢复后的负载。

在 Hohpe 和 Woolf 的目录中，存单位于[内容过滤器](../内容过滤器/)和[内容扩充器](../内容扩充器/)旁边。它是两者的组合：一个内容过滤器在进入时移除数据，而一个内容扩充器在离开时把它放回去，中间是一个存储。

## 结构

```mermaid
sequenceDiagram
    participant S as Sender
    participant CI as Check-in
    participant DS as Data store
    participant Q as Message channel
    participant CO as Check-out
    participant R as Receiver
    S->>CI: full message (metadata + payload)
    CI->>DS: put(payload)
    DS-->>CI: key
    CI->>Q: slim message (metadata + claim check)
    Q->>CO: slim message
    CO->>DS: get(key)
    DS-->>CO: payload
    CO->>R: full message
```

发送者的完整消息从不接触通道。只有精简的消息穿行于代理之中，所以代理的大小限制和性能特性都保持在舒适的范围内。取回步骤对每一个接收者来说都是可选的：一个路由或评分服务可以只凭元数据采取行动，而从不调用存储。

## 示例

这个 TypeScript 示例把任何超过一个阈值的负载卸载到一个对象存储。键是从内容的一个 SHA-256 哈希派生出来的，所以两次写入同一个负载是无害的，而接收者可以在下载之后验证完整性。

```typescript
import { createHash } from "node:crypto";

export interface BlobStore {
  put(key: string, body: Uint8Array, contentType: string): Promise<void>;
  get(key: string): Promise<Uint8Array>;
}

export interface MessagePublisher {
  publish(topic: string, body: string, headers: Record<string, string>): Promise<void>;
}

export interface ClaimCheck {
  store: "claims-evidence";
  key: string;
  sha256: string;
  sizeBytes: number;
  contentType: string;
}

export type Payload =
  | { kind: "inline"; contentType: string; base64: string }
  | { kind: "claim-check"; ticket: ClaimCheck };

const INLINE_LIMIT_BYTES = 64 * 1024;

export class ClaimCheckIn {
  constructor(private readonly blobs: BlobStore) {}

  async checkIn(body: Uint8Array, contentType: string): Promise<Payload> {
    if (body.byteLength <= INLINE_LIMIT_BYTES) {
      return { kind: "inline", contentType, base64: Buffer.from(body).toString("base64") };
    }
    const sha256 = createHash("sha256").update(body).digest("hex");
    const key = `evidence/${sha256}`;
    await this.blobs.put(key, body, contentType); // write before publishing
    return {
      kind: "claim-check",
      ticket: { store: "claims-evidence", key, sha256, sizeBytes: body.byteLength, contentType },
    };
  }
}

export class ClaimCheckOut {
  constructor(private readonly blobs: BlobStore) {}

  async redeem(payload: Payload): Promise<Uint8Array> {
    if (payload.kind === "inline") return Buffer.from(payload.base64, "base64");
    const body = await this.blobs.get(payload.ticket.key);
    const actual = createHash("sha256").update(body).digest("hex");
    if (actual !== payload.ticket.sha256) {
      throw new Error(`Claim check ${payload.ticket.key} failed integrity check`);
    }
    return body;
  }
}
```

发送者把与路由相关的字段保留在消息中，并让每一份证据都经过寄存步骤：

```typescript
interface ClaimSubmitted {
  type: "ClaimSubmitted";
  claimId: string;
  policyNumber: string;
  incidentDate: string;
  estimatedAmountCents: number;
  evidence: Payload[];
}

async function submitClaim(
  publisher: MessagePublisher,
  checkIn: ClaimCheckIn,
  claim: Omit<ClaimSubmitted, "type" | "evidence">,
  files: { body: Uint8Array; contentType: string }[],
): Promise<void> {
  const evidence = await Promise.all(files.map((f) => checkIn.checkIn(f.body, f.contentType)));
  const event: ClaimSubmitted = { type: "ClaimSubmitted", ...claim, evidence };
  await publisher.publish("claims.submitted", JSON.stringify(event), {
    "content-type": "application/json",
    "message-type": "ClaimSubmitted",
  });
}

// Fraud scoring never redeems the claim checks; it only reads metadata.
function scoreClaim(event: ClaimSubmitted): number {
  return event.estimatedAmountCents > 1_000_000 ? 0.8 : 0.1;
}

// The adjuster workbench redeems them lazily, when an adjuster opens the claim.
async function loadEvidence(checkOut: ClaimCheckOut, event: ClaimSubmitted): Promise<Uint8Array[]> {
  return Promise.all(event.evidence.map((p) => checkOut.redeem(p)));
}
```

有三个选择值得照搬。小的负载保持内联，所以常见的情况避免了一次到存储的往返。负载在消息被发布之前写入，所以一个接收者永远不可能持有一张对应于尚不存在的数据的票据。而把内容哈希作为键让写入变成[幂等的](https://en.wikipedia.org/wiki/Idempotence)：如果发送者在存储之后、发布之前崩溃，然后进行重试，它会用完全相同的字节覆盖那个对象。

## 何时使用

- 消息负载超出了，或者接近于，代理的大小上限。
- 一条消息扇出给许多订阅者，而其中只有少数几个需要庞大的那部分。
- 大的二进制内容（文档、图像、视频、数据导出）必须伴随一个事件。
- 敏感数据应当存在于一个有访问控制的存储中，而不是被复制到每一个队列、每一次重试和每一份日志之中。
- 消息要经过好几个只需要消息头和小字段的中间步骤（路由器、过滤器、转换器）。

## 何时不使用

- 负载很小，并且舒适地处于上限之内。额外的存储、额外的网络跳转以及额外的故障模式不会带来任何好处。
- 接收者位于一条无法访问你的存储的信任边界之外，而你又无法授予它们访问权限。
- 每一个消费者总是立即需要完整的负载，而延迟比代理的负载更重要。先考虑一个具有更大上限的代理或层级。
- 数据在消息被发送之后会发生变化，而接收者需要的是发送时的版本，但你的存储会就地覆盖。使用不可变的键，或者不要使用存单。
- 你需要消息为了长期的重放而完全自我描述，例如一个事件溯源的日志，而你无法保证存储保留负载的时间与日志保留事件的时间一样长。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让消息保持小巧、快速，并处于代理的上限之内 | 增加了第二个系统，它必须可用，接收者才能完成它们的工作 |
| 避免了为那些忽略负载的订阅者付出负载的成本 | 引入了一个先写入后发布的一致性缺口以及孤儿对象 |
| 把敏感数据集中在一个有访问控制的存储中 | 需要一项与消息生命期相匹配的保留策略 |
| 让接收者可以懒惰地获取负载，或者根本不获取 | 为那些确实需要负载的接收者增加了延迟 |
| 适用于任何代理，无需供应商的特性 | 由于消息不再是自包含的，让重放、归档和调试变得复杂 |

核心矛盾在于一个精简的消息流与一条自包含的消息之间。一条负载内联的消息很容易推理：它要么到达了，要么没有。一张存单则把一条逻辑消息分散到两个在持久性、访问控制和保留方面各不相同的系统之中。当负载很大或者被广泛地扇出时，这是正确的交易；当它们很小时，这就是一笔糟糕的交易。设定一个大小阈值，让小的负载保持内联，并把存储当作你的消息基础设施的一部分，在可用性和监控方面给予同样的关注。

## 实现要点

- **先写入，再发布。** 绝不要在负载持久化之前就发布一张票据。相反的失败（负载已写入，消息从未发送）会留下一个孤儿，而清理它既廉价又容易。
- **为清理做好计划。** 使用存储的生命周期规则，在最长的合理消息生命期之后让负载过期，包括在死信中的停留时间以及重放窗口。只有当每一条消息都恰好由一个接收者消费时，在消费时删除才行得通。关于同一个问题在消息一方的那一半，参见[消息过期](../消息过期/)。
- **偏爱不可变的键。** 内容哈希键或唯一 ID 意味着一张票据总是指向同样的字节。绝不要为不同的内容复用一个键。
- **控制访问。** 接收者需要对存储的读取权限。你可以不使用宽泛的凭据，而是在票据中放入一个短期有效的签名 URL，这就是[代客密钥](../代客密钥/)模式。让 URL 的有效期长于预期的队列延迟，或者让接收者请求新的 URL。
- **让路由数据保持内联。** 任何由路由器、过滤器或[消息过滤器](../消息过滤器/)谓词检查的东西，都必须保留在精简的消息或它的消息头中。
- **当心相反的问题。** 如果每一个接收者都立即兑取每一张票据，你只是把负载从代理转移到了存储，而并没有消除它。
- **测试不顺利的路径。** 模拟一个缺失的对象、一次哈希不匹配以及一次存储停机。决定这样的消息是去往一个重试队列，还是去往[无效消息通道](../无效消息通道/)。

## 已知应用

- Amazon SQS Extended Client Library for Java 把负载存储在 Amazon S3 中，并通过 SQS 发送一个引用；Amazon SNS 也有一个类似的扩展客户端。
- 微软的 Azure 架构中心把 Claim-Check 记录为一个云设计模式，包括在一个对象被写入时由 Azure Event Grid 驱动的自动变体。
- Apache Camel 提供了一个 Claim Check EIP，带有针对一个存储库的 push、pop、get 和 set 操作。
- Spring Integration 提供了由一个消息存储支撑的 claim check 入站和出站转换器。
- NServiceBus 长期以来一直提供一个数据总线特性，它把大的消息属性写入共享存储，并发送一个引用。

## 相关模式

- [内容过滤器](../内容过滤器/)：从一条消息中移除数据；存单的寄存那一半是一个会保存它所移除的东西的内容过滤器。
- [内容扩充器](../内容扩充器/)：向一条消息添加数据；取回那一半是一个按键查找负载的内容扩充器。
- [消息存储](../消息存储/)：为了审计和分析而存储消息的副本；存单存储负载，使消息本身可以保持小巧。
- [信封包装器](../信封包装器/)：用基础设施消息头包裹一条消息；存单元数据常常存在于信封之中。
- [代客密钥](../代客密钥/)：授予对一个存储对象的有范围的、有时间限制的访问；这是让接收者兑取票据的一种天然方式。
- [消息过期](../消息过期/)：限制一条消息的有效时长；负载的保留必须至少覆盖那个窗口。
- [可靠投递](../可靠投递/)：让消息持久化；存储必须至少同样持久，票据才有用。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 8 章“Message Transformation”介绍了 Claim Check。
- Gregor Hohpe 和 Bobby Woolf，“Claim Check”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/StoreInLibrary.html>
- Microsoft，“Claim-Check pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- Amazon Web Services，“Managing large Amazon SQS messages using Java and Amazon S3”，Amazon SQS 开发人员指南。<https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-s3-messages.html>
- Amazon Web Services，Amazon SQS Extended Client Library for Java，GitHub。<https://github.com/awslabs/amazon-sqs-java-extended-client-lib>
- Amazon Web Services，“Publishing large messages with Amazon SNS”，Amazon SNS 开发人员指南。<https://docs.aws.amazon.com/sns/latest/dg/large-message-payloads.html>
- Apache Camel 文档，“Claim Check”。<https://camel.apache.org/components/latest/eips/claimCheck-eip.html>
- Spring Integration 参考文档，“Claim Check”。<https://docs.spring.io/spring-integration/reference/claim-check.html>
- Microsoft，“Azure Blob Storage lifecycle management overview”，Azure Blob Storage 文档。<https://learn.microsoft.com/en-us/azure/storage/blobs/lifecycle-management-overview>
