---
title: 无服务器架构
slug: 无服务器架构
category: architecture
kind: pattern
summary: 用短命的、由事件触发的函数以及全托管的服务来构建应用程序，由云服务商按使用量来运行、扩展基础设施并计费。
aliases:
  - 无服务器
  - 函数即服务
  - Serverless
  - Function as a Service
  - FaaS
tags:
  - architecture-style
  - cloud
  - event-driven
  - managed-services
  - autoscaling
related:
  - 事件驱动架构
  - 微服务架构
  - 无状态服务函数
  - 基于队列的负载均衡
  - 幂等接收者
  - 供应商锁定
  - 自动扩缩容
  - 异步请求-应答
---
# 无服务器架构

## 概要

无服务器架构用只在有事件触发时才运行的函数来构建一个应用程序，并结合用于存储、消息传递、身份认证和 API 的全托管服务。你编写业务逻辑；服务商负责供应、扩展（包括缩减到零）、打补丁，并按实际使用量计费。服务器仍然存在，但它们不再需要由你来确定规模或运维，这同时改变了你的成本和你的设计约束。

## 别名

无服务器（Serverless）、函数即服务（FaaS）。Mike Roberts 在 martinfowler.com 上的文章区分了两种相互重叠的含义：[函数即服务](https://en.wikipedia.org/wiki/Function_as_a_service)，即你的代码运行在短命的、由事件触发的容器中；以及“后端即服务”（BaaS），即你用第三方托管服务（例如托管的数据库和身份认证）来取代服务器端的组件。大多数无服务器系统同时结合了两者。

## 意图

通过把应用程序表达为对事件的无状态反应再加上托管服务，把服务器管理和容量规划从应用团队的工作中移除，只为实际使用的计算付费，并随着需求自动地扩展。

## 问题

一个小团队为一款会计产品运行着一项文档处理功能。客户上传收据；系统用一个光学字符识别（OCR）服务提取金额，对它们进行分类，并存储结果。使用量是突发性的：夜间和周末很安静，然后在每个月的最后三天，当客户赶着结账时，会有成千上万次上传。

如今，这项功能运行在一组按月末峰值确定规模的虚拟机上。每个月有 27 天，它们几乎处于闲置状态，而仍然有人要给它们的操作系统打补丁，轮换它们的证书，并在一块磁盘写满时被呼叫。到了月末，这组机器有时仍然太小，团队要手忙脚乱地手动增加容量。团队有四名工程师。他们宁愿把时间花在分类的准确性上，而不是花在容量规划和服务器维护上。

## 背景与制约因素

- **突发的或不可预测的负载。** 按峰值供应会浪费金钱；按平均值供应会丢弃请求。
- **小团队。** 运维工作与产品工作直接竞争。
- **事件形态的工作。** 许多工作天然地由某样东西触发：一次上传、一条消息、一个 HTTP 请求、一个定时计划。
- **成本模型。** 按使用量付费在低量或突发量时很便宜，而在大量而稳定时可能会变得很昂贵。
- **平台约束。** 函数有执行时间的限制、内存的上限、有限的本地磁盘，并且在两次调用之间不保证保留任何状态。
- **延迟。** 一个最近没有运行过的函数可能需要一次[冷启动](https://en.wikipedia.org/wiki/Cold_start_(computing))，这会给第一个请求增加延迟。
- **锁定。** 触发器、权限和托管服务都是特定于服务商的。

## 解决方案

把应用程序分解为函数，每一个函数都是针对一种事件的小型无状态处理器，并把其他一切都委托给托管服务：对象存储、托管的队列和事件路由器、托管的数据库、API 网关以及身份提供者。平台按需创建函数实例，根据负载的要求并行运行任意多个实例（直到所配置的上限），并在闲置时移除它们。

参与者有：

- **事件源**：通过一个托管 API 网关到达的 HTTP 请求、对象存储通知、队列消息、数据库变更流以及定时计划。
- **函数**：短命的、无状态的处理器。每一次调用都接收一个事件，完成它的工作，然后返回。任何必须保留下来的状态都住在别处。
- **托管服务（BaaS）**：作为服务、而不是作为服务器来使用的数据库、对象存储、队列、身份认证和搜索。
- **平台**：处理扩展、并发、异步触发器的重试、日志记录和计费的 FaaS 运行时。
- **配置和权限**：每个函数的环境设置以及范围狭窄的访问策略，通常用[基础设施即代码](../基础设施即代码/)来定义。

无服务器与其说是一种分解策略，不如说是一种部署和运维模型，所以它与其他风格相结合，而不是取代它们。它天然地是一种[事件驱动架构](../事件驱动架构/)，因为函数只会在响应事件时运行。它与[微服务架构](../微服务架构/)有所重叠：一个微服务可以实现为少数几个函数，但一个函数通常本身并不是一个服务，而把每一个操作都拆分成它自己的函数会招致[纳米服务](../纳米服务/)。[无状态服务函数](../无状态服务函数/)是一个用于提供模型预测服务的更窄的模式，常常部署在无服务器平台上。

## 结构

```mermaid
flowchart LR
    Client[Customer app] -- POST /receipts --> GW[Managed API gateway]
    GW --> F1[Function: create upload]
    F1 -- presigned URL --> Client
    Client -- upload file --> S3[(Object storage)]
    S3 -- object created --> Q[[Managed queue]]
    Q --> F2[Function: process receipt]
    F2 --> OCR[Managed OCR service]
    F2 --> DB[(Managed key-value database)]
    Q -. after max retries .-> DLQ[[Dead-letter queue]]
```

客户端向第一个函数请求一个上传 URL，然后直接上传到对象存储，所以大文件从不经过函数。存储把一个“对象已创建”事件发送到一个队列中。平台随着队列深度扩展处理函数，每一次调用处理一小批。结果落入一个托管数据库。反复失败的消息会被移到一个[死信通道](../死信通道/)以供检查。图中没有任何一个组件是团队需要运维的服务器。

## 示例

下面的处理器是形状类似于 AWS Lambda 处理器的 TypeScript，事件类型被精简为示例所用到的部分。同样的结构也适用于 Azure Functions 或 Google Cloud Run functions，只是事件的形态不同。

```typescript
// types.ts: minimal versions of the provider's event types
export interface HttpEvent {
  body?: string;
  requestContext: { authorizer?: { jwt?: { claims: Record<string, string> } } };
}
export interface HttpResult { statusCode: number; headers?: Record<string, string>; body: string }

export interface QueueRecord { messageId: string; body: string; attributes: { ApproximateReceiveCount: string } }
export interface QueueEvent { Records: QueueRecord[] }
// Reporting partial failures lets the platform retry only the failed messages.
export interface QueueBatchResult { batchItemFailures: { itemIdentifier: string }[] }
```

第一个函数创建一个短期有效的上传 URL。客户端在模块作用域中、在处理器之外创建，使热调用可以复用连接。

```typescript
// create-upload.ts
import { randomUUID } from "node:crypto";
import type { HttpEvent, HttpResult } from "./types.js";
import { createStorageClient } from "./clients.js";

const BUCKET = requiredEnv("RECEIPTS_BUCKET");
const storage = createStorageClient(); // initialized once per function instance

export async function handler(event: HttpEvent): Promise<HttpResult> {
  const customerId = event.requestContext.authorizer?.jwt?.claims["sub"];
  if (!customerId) return { statusCode: 401, body: "" };

  const { contentType } = JSON.parse(event.body ?? "{}") as { contentType?: string };
  if (contentType !== "image/jpeg" && contentType !== "application/pdf") {
    return { statusCode: 400, body: JSON.stringify({ error: "Only JPEG and PDF receipts are accepted" }) };
  }

  const receiptId = randomUUID();
  const key = `incoming/${customerId}/${receiptId}`;
  const uploadUrl = await storage.presignPut(BUCKET, key, { contentType, expiresInSeconds: 300 });

  return {
    statusCode: 201,
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ receiptId, uploadUrl }),
  };
}

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}
```

第二个函数处理排队的存储通知。队列以至少一次的方式进行投递，所以它在做昂贵的工作之前，先用一次条件写入认领每一张收据，使它成为一个[幂等接收者](../幂等接收者/)。

```typescript
// process-receipt.ts
import type { QueueEvent, QueueBatchResult } from "./types.js";
import { createStorageClient, createOcrClient, createTable } from "./clients.js";

const storage = createStorageClient();
const ocr = createOcrClient();
const receipts = createTable<{
  pk: string;
  status: "processing" | "done";
  totalCents?: number;
  merchant?: string;
  category?: string;
}>(process.env.RECEIPTS_TABLE ?? "receipts");

interface StorageNotification { bucket: string; key: string }

export async function handler(event: QueueEvent): Promise<QueueBatchResult> {
  const failures: { itemIdentifier: string }[] = [];

  await Promise.all(
    event.Records.map(async (record) => {
      try {
        const { bucket, key } = JSON.parse(record.body) as StorageNotification;
        const [, customerId, receiptId] = key.split("/");
        const pk = `${customerId}#${receiptId}`;

        // Conditional put: only one invocation may claim this receipt.
        const claimed = await receipts.putIfAbsent({ pk, status: "processing" });
        if (!claimed) return; // duplicate delivery or already processed

        const file = await storage.getBytes(bucket, key);
        const { merchant, totalCents } = await ocr.extractReceipt(file);
        await receipts.update(pk, { status: "done", merchant, totalCents, category: categorize(merchant) });
      } catch (error) {
        console.error(JSON.stringify({ messageId: record.messageId, error: String(error) }));
        failures.push({ itemIdentifier: record.messageId });
      }
    }),
  );

  return { batchItemFailures: failures };
}

function categorize(merchant: string): string {
  const m = merchant.toLowerCase();
  if (/(airline|air|rail|taxi|uber|lyft)/.test(m)) return "travel";
  if (/(cafe|coffee|restaurant|grill|pizza)/.test(m)) return "meals";
  return "uncategorized";
}
```

基础设施用文字来描述，因为它住在应用代码之外：一条带有 JWT 授权器的 API 网关路由调用 `create-upload`；存储桶把 `incoming/` 前缀下的“对象已创建”通知发送到一个队列；队列以 10 的批大小触发 `process-receipt`，并报告部分批次的失败；在五次接收失败之后，消息被移到一个死信队列，并对其深度设置告警。每一个函数都有一个角色，只允许访问它所需要的存储桶、数据表和服务调用（[最小权限原则](../最小权限原则/)）。在月末，平台并行运行数百个 `process-receipt` 实例；在夜间，它一个也不运行，也不花一分钱。有一点需要注意：一个真实的实现需要处理在认领之后、`done` 之前发生的崩溃，例如让一个 `processing` 认领过期，使一次重试可以接手它。

## 何时使用

- 负载是突发性的、季节性的或不可预测的，并且在大部分时间里需求接近于零。
- 工作是事件形态的：文件上传、消息、Webhook、定时作业、数据管道的各个步骤。
- 一个小团队希望交付产品特性，而不是运行服务器。
- 单个任务很短（几秒钟到几分钟），并且可以做成无状态和幂等的。
- 你想要托管服务之间的胶水：对存储事件作出反应、转换数据或发送通知。
- 你在做原型，或者在发布一个你还无法预测其流量的产品。

## 何时不使用

- 负载高而稳定。在持续的利用率下，按调用计价通常比预留的容器或虚拟机更贵。
- 延迟预算很紧，冷启动是不可接受的，除非你为预先供应的容量付费。
- 工作是长时间运行的，需要大量的本地状态，或者持有长期存在的连接（没有托管网关的 WebSocket、流式处理、大型的内存缓存）。
- 跨服务商的可移植性是一项硬性要求。触发器、权限和托管服务会把你绑定在一个平台上；参见[供应商锁定](../供应商锁定/)。
- 应用程序需要对运行时环境进行精细的控制，例如特定的内核、按需使用的 GPU 或自定义的网络。
- 你的团队缺乏可观测性工具，无法调试许多短命的、分布式的调用。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需供应服务器、打补丁或确定规模 | 冷启动会给不常使用的函数增加延迟 |
| 自动扩展，包括缩减到零 | 执行时间、内存和载荷的限制约束了设计 |
| 按使用量付费；在低量或突发量时非常便宜 | 与预留容量相比，在高而持续的负载下很昂贵 |
| 小而专注的可部署单元，发布周期很快 | 与服务商的触发器、服务和权限强耦合 |
| 内置的高可用性以及异步触发器的重试 | 本地测试和端到端调试更加困难 |
| 鼓励无状态的、事件驱动的、幂等的设计 | 并发的峰值可能会压垮下游的数据库和 API |

核心矛盾在于运维杠杆与控制之间。无服务器把你的扩展、打补丁和可用性交给了服务商，这对于一个小团队或一个突发性的工作负载来说是一笔巨大的节省。作为交换，你接受了服务商的限制、计价模型和抽象，并失去了在发生异常情况时你会去调节的那些旋钮。Roberts 的文章把这表述为用控制权换取更低的运维成本。在杠杆占主导的地方（突发性的、事件形态的、胶水性质的工作）使用无服务器，把核心业务逻辑保留在不依赖于处理器签名的普通模块中，并在账单表明需要时，准备好把一个热门而稳定的工作负载迁移到容器上，正如 Amazon Prime Video 的监控团队在 2023 年公开所做的那样。

## 实现要点

- **让处理器保持轻薄。** 解析事件，调用普通的领域函数，并映射结果。这让业务逻辑在没有平台的情况下也可以测试，并在你迁移时保持可移植。
- **为至少一次而设计。** 异步触发器会重试。让每一个处理器都是幂等的，并对毒消息使用死信队列和告警。
- **保护下游系统。** 一个函数可以在几秒钟之内扩展到数百个并发实例，这可能会耗尽一个关系数据库的连接。限制并发，使用一个连接代理，或者在前面放一个队列（[基于队列的负载均衡](../基于队列的负载均衡/)）。
- **在处理器之外进行初始化。** 在模块作用域中创建客户端并加载配置，使热调用可以复用它们，并让部署包保持小巧以缩短冷启动。
- **避免函数链。** 一个函数同步地调用另一个函数，会让成本和延迟翻倍。使用队列、事件路由器或一个托管的工作流服务来进行编排，或者对 HTTP 背后的长时间工作使用[异步请求-应答](../异步请求-应答/)模式。
- **观察一切。** 使用[结构化日志](../结构化日志/)、关联标识符和[分布式追踪](../分布式追踪/)。监控限流、错误、持续时间和队列积压时间，而不仅仅是调用次数。
- **把配置作为代码来管理。** 用基础设施即代码工具来定义函数、触发器和权限，并把机密保存在一个托管的机密存储中，而不是以明文形式放在环境变量里（[密钥管理](../密钥管理/)）。

## 已知应用

- AWS Lambda（于 2014 年推出）、Azure Functions、Google Cloud Run functions 和 Cloudflare Workers 是被广泛使用的函数平台。
- 诸如 Amazon DynamoDB、Amazon S3、Azure Cosmos DB serverless 和 Firebase 之类的托管服务，是常见的“后端即服务”构建块。
- 诸如 Knative 和 OpenFaaS 之类的开源平台，在 Kubernetes 上提供了无服务器风格的扩展。
- Amazon Prime Video 在 2023 年关于其音视频监控服务的文章中，描述了把一个工作负载从无服务器组件迁移到一个单一的容器化进程以降低成本，这是展示这种风格局限性的一个著名例子。

## 相关模式

- [事件驱动架构](../事件驱动架构/)：更广泛的风格；无服务器函数通常是事件的消费者。
- [微服务架构](../微服务架构/)：服务可以由函数构建而成；无服务器改变的是它们如何运行，而不是边界划在哪里。
- [无状态服务函数](../无状态服务函数/)：一个用于提供机器学习模型服务的更窄的模式，常常部署在无服务器平台上。
- [基于队列的负载均衡](../基于队列的负载均衡/)：平滑突发，使函数及其下游依赖不会被压垮。
- [幂等接收者](../幂等接收者/)：之所以必需，是因为异步触发器以至少一次的方式进行投递。
- [自动扩缩容](../自动扩缩容/)：无服务器平台自动提供的一般能力。
- [异步请求-应答](../异步请求-应答/)：把长时间运行的工作暴露在一次简短的 HTTP 调用之后。
- [供应商锁定](../供应商锁定/)：把业务逻辑绑定到一个服务商的服务上的反模式风险。

## 参考文献与延伸阅读

- Mike Roberts，“Serverless Architectures”，martinfowler.com，2018 年。<https://martinfowler.com/articles/serverless.html>
- Eric Jonas、Johann Schleier-Smith、Vikram Sreekanti 等，“Cloud Programming Simplified: A Berkeley View on Serverless Computing”，加州大学伯克利分校，2019 年。<https://arxiv.org/abs/1902.03383>
- Joseph M. Hellerstein、Jose Faleiro、Joseph E. Gonzalez 等，“Serverless Computing: One Step Forward, Two Steps Back”，CIDR 2019。<https://arxiv.org/abs/1812.03651>
- Microsoft，“Azure Functions overview”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/azure-functions/functions-overview>
- Amazon Web Services，“What is AWS Lambda?”，AWS Lambda Developer Guide。<https://docs.aws.amazon.com/lambda/latest/dg/welcome.html>
- Microsoft，“Event-driven architecture style”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/event-driven>
- Marcin Kolny，“Scaling up the Prime Video audio/video monitoring service and reducing costs by 90%”，Prime Video Tech blog，2023 年。
- Wikipedia，“Serverless computing”。<https://en.wikipedia.org/wiki/Serverless_computing>
