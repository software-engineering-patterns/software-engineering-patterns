---
title: 无状态服务函数
slug: 无状态服务函数
category: ai-and-ml
kind: pattern
summary: 把一个训练好的模型导出为一个把请求映射为预测、不保留任何请求级状态的函数，并把它放在一个可以自由横向扩展的 Web 端点之后提供服务。
aliases:
  - 在线预测端点
  - 模型即服务
  - Online prediction endpoint
  - Model-as-a-service
tags:
  - machine-learning
  - model-serving
  - inference
  - scalability
related:
  - 批量服务
  - 两阶段预测
  - 模型版本控制
  - 转换
  - 特征存储
  - 自动扩缩容
  - 无服务器架构
  - 健康端点监控
---
# 无状态服务函数

## 概要

无状态服务函数把一个训练好的模型变成一个从输入特征到预测的纯函数，以一种与语言无关的格式导出，并托管在一个 HTTP 或 gRPC 端点之后。模型权重只加载一次，在服务期间永远不会改变，并且没有任何请求依赖于之前的请求。这让你可以按照流量的需要运行任意多个完全相同的副本，把它们放在一个负载均衡器之后，并从任何语言调用这个模型。

## 别名

在线预测端点（online prediction endpoint）、实时推理端点（real-time inference endpoint）、模型即服务（model-as-a-service）。诸如 TensorFlow Serving、TorchServe 和 KServe 之类的服务系统把它实现为一个产品。

## 意图

通过把一个训练好的模型打包为一个位于网络接口之后的[无状态](https://en.wikipedia.org/wiki/Stateless_protocol)函数，让它能够被使用任何语言的许多客户端以低延迟、可横向扩展的方式调用。

## 问题

一个数据科学团队用 Python 训练了一个客户流失模型。它存在于一个笔记本中：加载一个被 pickle 序列化的对象，在一个 dataframe 上调用 `predict`，得到概率。现在有三个使用者想要使用它。客户支持 Web 应用（TypeScript）希望在一位客服打开一个账户时得到一个流失分数。挽留邮件服务（Go）希望在发送优惠之前得到它。而移动后端希望用它来决定是否显示一个折扣横幅。

第一次尝试是把 Python 模型嵌入到每一个服务之中。这立即就失败了：有两个服务不是 Python 的，模型的依赖与 Web 应用的依赖相冲突，而每一次模型更新现在都需要重新部署三个服务。第二次尝试是一位数据科学家编写的一个小型 Flask 应用，它“为了调试”保存着一个记录最近请求的全局 dataframe，在第一个请求时才惰性地加载模型，并且在每秒 50 个请求时就崩溃了，因为每一个进程一次只能处理一个调用。

你需要的是作为一项服务的模型：一个制品，由一个专为推理而设计的进程提供服务，独立于它的调用方进行扩展，并且在更新时无需触碰它们。

## 背景与制约因素

- **训练和服务有不同的需求。** 训练需要笔记本、大型机器和灵活的库。服务需要低延迟、小的镜像和可预测的行为。
- **使用者使用多种语言。** 用许多种语言编写的客户端需要同样的预测；一次网络调用是它们的公分母。
- **流量是变化的。** 请求随着营业时间和营销活动而激增；你希望能自由地添加和移除副本。
- **推理必须是可重现的。** 同样的输入应当产生同样的输出，无论是哪一个副本处理了它，也无论之前发生了什么。
- **预处理必须与训练一致。** 如果服务计算特征的方式与训练不同，准确率就会悄无声息地崩溃。这就是训练-服务偏差。
- **模型会变化。** 你会经常重新训练和重新部署，而客户端不应当因此而需要改变。
- **加载是昂贵的。** 加载模型权重可能需要几秒钟甚至几分钟，所以你在每个进程中只加载一次，而不是在每个请求中加载。

## 解决方案

把模型连同它的预处理一起导出为一个带有已声明的输入和输出签名的单一函数。把这个函数托管在一个服务进程中，它在启动时加载函数，通过 HTTP 或 gRPC 暴露它，并且在请求之间不保留任何可变的状态。在一个负载均衡器之后运行几个完全相同的副本，并根据需求对它们进行扩缩。

“无状态”指的是处理请求的状态。进程确实持有状态：模型权重以及任何查找表。但是这些状态在启动之后是只读的，在各个副本之间是相同的，并且只有通过部署一个新版本才会被替换。一个请求所做的任何事情都不会影响下一个请求。正是这一属性让副本可以互换，并让服务易于扩展、缓存、重试和回滚。

参与者有：

- **导出的模型制品**：以一种可移植的格式（TensorFlow SavedModel、ONNX、TorchScript）存储的训练好的模型，带有一个已声明的签名：命名的输入、类型、形状和输出。
- **预处理**：特征转换，最好是导出在制品之内，或者与训练代码共享，就像在[转换](../转换/)模式中那样。
- **服务函数**：验证一个请求、把它转换为张量、调用模型并格式化响应的代码。
- **服务运行时和端点**：HTTP 或 gRPC 服务器，带有健康检查和指标，打包为一个容器或部署到一个无服务器平台上。
- **负载均衡器和自动扩缩器**：分发请求，并调整副本的数量。
- **客户端**：任何发送特征并接收预测的服务。

两个配套的想法让这个模式变得完整。客户端应当能够在一个请求中发送一批实例，因为模型在批量数据上的效率要高得多。而响应应当包含模型版本，使每一次预测都能被追溯到产生它的那个制品。

## 结构

```mermaid
flowchart LR
    subgraph Training
        Train[Training job] --> Export[Export model plus preprocessing with signature]
    end
    Export --> Registry[(Model registry)]
    Registry --> R1[Replica 1: serving function]
    Registry --> R2[Replica 2: serving function]
    Registry --> R3[Replica N: serving function]
    ClientA[Support web app] --> LB[Load balancer]
    ClientB[Email service] --> LB
    ClientC[Mobile backend] --> LB
    LB --> R1
    LB --> R2
    LB --> R3
```

训练产生一个带有固定签名的制品，并把它发布到一个注册表中。每一个服务副本在启动时加载这个制品，并在加载完成时进入就绪状态。客户端只知道端点的 URL 和请求的模式。因为每一个副本都是完全相同的、无状态的，负载均衡器可以把任何请求发送到任何地方，而自动扩缩器可以随时添加或移除副本。

## 示例

这个 TypeScript 服务使用 `onnxruntime-node` 包和 Node 内置的 HTTP 服务器，为导出为 ONNX 的客户流失模型提供服务。预处理位于一个模块之中，训练流水线也使用这个模块来构建它的特征向量，所以两侧计算特征的方式是一样的。

```typescript
// features.ts: shared by the training pipeline and the serving function.
export const PLANS = ["basic", "plus", "pro"] as const;
export type Plan = (typeof PLANS)[number];

export interface CustomerFeatures {
  tenureMonths: number;
  monthlySpendUsd: number;
  supportTickets90d: number;
  daysSinceLastLogin: number;
  plan: Plan;
}

export const FEATURE_WIDTH = 4 + PLANS.length;

export function parseFeatures(value: unknown): CustomerFeatures {
  if (typeof value !== "object" || value === null) throw new TypeError("instance must be an object");
  const v = value as Record<string, unknown>;
  const num = (key: string): number => {
    const n = v[key];
    if (typeof n !== "number" || !Number.isFinite(n) || n < 0) throw new TypeError(`${key} must be a non-negative number`);
    return n;
  };
  if (!PLANS.includes(v.plan as Plan)) throw new TypeError(`plan must be one of ${PLANS.join(", ")}`);
  return {
    tenureMonths: num("tenureMonths"),
    monthlySpendUsd: num("monthlySpendUsd"),
    supportTickets90d: num("supportTickets90d"),
    daysSinceLastLogin: num("daysSinceLastLogin"),
    plan: v.plan as Plan,
  };
}

export function toVector(f: CustomerFeatures): number[] {
  return [
    Math.min(f.tenureMonths, 120) / 120,
    Math.log1p(f.monthlySpendUsd),
    Math.min(f.supportTickets90d, 20),
    Math.min(f.daysSinceLastLogin, 365) / 365,
    ...PLANS.map((p) => (p === f.plan ? 1 : 0)),
  ];
}
```

```typescript
// server.ts: the stateless serving function.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import * as ort from "onnxruntime-node";
import { FEATURE_WIDTH, parseFeatures, toVector, type CustomerFeatures } from "./features.js";

const MAX_INSTANCES = 256;
const MAX_BODY_BYTES = 1_000_000;

class ChurnModel {
  private constructor(
    private readonly session: ort.InferenceSession,
    readonly version: string,
  ) {}

  static async load(path: string, version: string): Promise<ChurnModel> {
    return new ChurnModel(await ort.InferenceSession.create(path), version);
  }

  async predict(instances: readonly CustomerFeatures[]): Promise<number[]> {
    const data = new Float32Array(instances.length * FEATURE_WIDTH);
    instances.forEach((instance, row) => data.set(toVector(instance), row * FEATURE_WIDTH));
    const input = new ort.Tensor("float32", data, [instances.length, FEATURE_WIDTH]);
    const outputs = await this.session.run({ [this.session.inputNames[0]!]: input });
    const probabilities = outputs[this.session.outputNames[0]!]!.data as Float32Array;
    return Array.from(probabilities, (p) => Math.round(p * 10_000) / 10_000);
  }
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > MAX_BODY_BYTES) throw new RangeError("request body too large");
    chunks.push(chunk as Buffer);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
}

// Loaded once per process; read-only afterward.
const model = await ChurnModel.load(
  process.env.MODEL_PATH ?? "/models/churn/model.onnx",
  process.env.MODEL_VERSION ?? "churn-2026-11-28",
);

const server = createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/healthz") return send(res, 200, { status: "ok", modelVersion: model.version });
  if (req.method !== "POST" || req.url !== "/v1/models/churn:predict") return send(res, 404, { error: "not found" });

  let instances: CustomerFeatures[];
  try {
    const body = (await readJson(req)) as { instances?: unknown };
    if (!Array.isArray(body.instances) || body.instances.length === 0 || body.instances.length > MAX_INSTANCES) {
      return send(res, 400, { error: `instances must be an array of 1 to ${MAX_INSTANCES} items` });
    }
    instances = body.instances.map(parseFeatures);
  } catch (error) {
    return send(res, 400, { error: error instanceof Error ? error.message : "invalid request" });
  }

  try {
    const probabilities = await model.predict(instances);
    send(res, 200, {
      modelVersion: model.version,
      predictions: probabilities.map((churnProbability) => ({ churnProbability })),
    });
  } catch (error) {
    console.error("inference failed", error);
    send(res, 500, { error: "inference failed" });
  }
});

server.listen(Number(process.env.PORT ?? 8080));
process.on("SIGTERM", () => server.close(() => process.exit(0)));
```

现在，任何客户端都可以用任何语言调用这个模型：

```typescript
const response = await fetch("https://ml.internal.example.com/v1/models/churn:predict", {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    instances: [
      { tenureMonths: 7, monthlySpendUsd: 49, supportTickets90d: 3, daysSinceLastLogin: 21, plan: "plus" },
    ],
  }),
  signal: AbortSignal.timeout(500),
});
const { modelVersion, predictions } = (await response.json()) as {
  modelVersion: string;
  predictions: { churnProbability: number }[];
};
console.log(modelVersion, predictions[0]?.churnProbability);
```

这个服务不保留任何请求历史，在开始监听之前就加载好模型，严格地验证输入（糟糕的输入会得到一个 400，而不是一个奇怪的预测），限制批量的大小，并在每一个响应中报告模型版本。带有一个 `instances` 数组的输入格式，沿用了 TensorFlow Serving 的 REST API 和 KServe 的 V1 协议所使用的惯例，这让客户端可以在不同的服务技术栈之间移植。

## 何时使用

- 好几个应用程序（可能使用不同的语言）需要来自同一个模型的预测。
- 预测需要同步地获得，在一次用户交互或一条请求路径之内，通常是在几十到几百毫秒之内。
- 流量的变化足够大，以至于你希望独立于调用服务对副本进行扩缩。
- 你经常重新训练和重新部署模型，并希望客户端不受这些部署的影响。
- 预测所需的输入在请求时是可以获得的，要么在请求之中，要么来自一个低延迟的[特征存储](../特征存储/)。

## 何时不使用

- 你需要按计划为数百万条记录生成预测，而没有人在等待其中的任何一个。[批量服务](../批量服务/)要便宜得多。
- 模型必须在没有可靠网络的地方运行，例如在一台设备上。把它嵌入在那里，也许作为[两阶段预测](../两阶段预测/)的第一阶段。
- 预测依赖于一个会话所累积的状态，例如一个在事件之间携带隐藏状态的流式模型。把状态保存在客户端或者一个外部存储中并传进来，或者使用一个有状态的流处理器。
- 一个小模型被同一种语言的一个服务以非常高的频率调用。一次进程内的库调用可能比一次网络跳转更简单、更快。
- 输入非常大（长视频、大型文档），而一次同步调用会超时。改为使用一个异步作业 API。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个客户端都能通过一个稳定的 API 进行与语言无关的访问 | 给每一次预测都增加了一次网络跳转和序列化的成本 |
| 副本可以互换，所以扩展、重试和回滚都很简单 | 当大模型必须在提供服务之前加载时，冷启动很慢 |
| 模型的部署独立于客户端的部署 | 输入验证和模式版本管理变成了一份需要维护的公共契约 |
| 带有预处理的导出签名减少了训练-服务偏差 | 需要外部数据（聚合、历史）的预处理无法放进函数之中 |
| 适合标准的基础设施：容器、负载均衡器、自动扩缩器、无服务器 | 空闲的副本，尤其是带有 GPU 的副本，即使在流量很低时也要花钱 |

核心矛盾在于简单性与模型真正需要的状态之间。一个从请求到预测的纯函数易于扩展，也易于推理，但有用的特征常常依赖于请求中不包含的历史（一位顾客最近 30 天的活动）。把这些状态推进函数之中会破坏无状态性；让客户端去计算它，又会把特征逻辑分散到各个服务之中。通常的解决办法是让服务函数保持无状态，并从一个共享的、为读取而优化的存储中获取基于历史的特征，使所有的客户端和训练流水线看到同样的值。

## 实现要点

- **在监听之前加载。** 只有在模型加载完毕、并且运行了一次预热推理之后才报告就绪，并把这一点接入[健康端点监控](../健康端点监控/)，使负载均衡器永远不会把请求路由到一个冷的副本。
- **尽可能把预处理放在导出的制品之内。** 否则就在训练和服务之间共享一个预处理模块，就像示例中那样，并测试两者对于同样的输入会产生完全相同的向量。
- **接受批量请求，并启用服务器端的批处理。** 许多运行时能把并发的请求组合成一个张量批次，以在加速器上获得更好的吞吐量，代价是很小的延迟。
- **对一切进行版本管理。** 在每一个响应中返回模型版本，让旧版本保持可部署，并在发布期间按版本进行路由；参见[模型版本控制](../模型版本控制/)。
- **选择正确的扩缩信号。** 对于受 GPU 限制的推理，CPU 利用率是一个糟糕的代理指标。用[自动扩缩容](../自动扩缩容/)按照请求并发度或延迟进行扩缩，并保持一个最小副本数，以避免[冷启动](https://en.wikipedia.org/wiki/Cold_start_(computing))。
- **无服务器适合小模型。** [无服务器架构](../无服务器架构/)对于一两秒钟就能加载完毕、流量突发的模型效果很好；大模型则更适合始终在线的副本。
- **透传客户端的键。** 让客户端给每一个实例附加一个标识符，并把它原样返回，使它们即使在顺序发生变化或者请求被重试时，也能把结果与输入匹配起来。
- **记录输入和输出。** 以一个标识符为键的请求和预测样本，正是之后让你能够为[持续模型评估](../持续模型评估/)把预测与真实结果连接起来的东西。

## 已知应用

- TensorFlow Serving 加载 SavedModel 制品，并通过 REST 和 gRPC API 暴露它们，其中有一个接受 `instances` 数组的 `:predict` 端点。
- KServe 为 Kubernetes 上的模型提供了一种标准的推理协议以及自动扩缩（包括缩容到零）。
- 诸如 Azure Machine Learning 在线端点、Amazon SageMaker 实时端点和 Google Cloud Vertex AI 端点之类的托管端点，把导出的模型作为可扩展的无状态服务来托管。
- ONNX Runtime 和 NVIDIA Triton Inference Server 是在这类端点之后被广泛使用的运行时。
- Clipper 是来自加州大学伯克利分校的一个研究系统，它探索了建立在无状态模型容器之上的自适应批处理和模型选择。

## 相关模式

- [批量服务](../批量服务/)：离线的对应物，按计划为大型数据集打分，而不是逐个回答请求。
- [两阶段预测](../两阶段预测/)：通常使用一个无状态服务函数作为它的云端阶段。
- [模型版本控制](../模型版本控制/)：让函数的几个版本并行运行，以进行发布并保持兼容性。
- [转换](../转换/)：通过把预处理与模型打包在一起，让它在训练与服务之间保持一致。
- [特征存储](../特征存储/)：在请求时提供基于历史的特征，使函数本身能够保持无状态。
- [自动扩缩容](../自动扩缩容/)：调整副本的数量，而无状态性让这样做变得安全。
- [无服务器架构](../无服务器架构/)：轻量级服务函数的一种托管选择。
- [健康端点监控](../健康端点监控/)：只有在模型加载完毕之后才报告就绪。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年，第 5 章“Stateless Serving Function”。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Christopher Olston 及其同事，“TensorFlow-Serving: Flexible, High-Performance ML Serving”，2017 年。<https://arxiv.org/abs/1712.06139>
- Daniel Crankshaw 及其同事，“Clipper: A Low-Latency Online Prediction Serving System”，USENIX NSDI 2017。<https://www.usenix.org/conference/nsdi17/technical-sessions/presentation/crankshaw>
- TensorFlow，“Serving models”（TFX 指南）。<https://www.tensorflow.org/tfx/guide/serving>
- KServe 文档。<https://kserve.github.io/website/>
- ONNX Runtime 文档。<https://onnxruntime.ai/>
- Microsoft，“Online endpoints for real-time inference”，Azure Machine Learning 文档。<https://learn.microsoft.com/en-us/azure/machine-learning/concept-endpoints-online>
- Chip Huyen，*Designing Machine Learning Systems*，O'Reilly Media，2022 年。<https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
