---
title: 两阶段预测
slug: 两阶段预测
category: ai-and-ml
kind: pattern
summary: 把一次预测拆分为两部分：一个在设备上运行、判断是否发生了值得关注的事情的小而快的模型，以及一个只在第一个模型说“是”时才在云端运行的更大的模型。
aliases:
  - 边缘-云端拆分推理
  - 两阶段推理
  - Edge-cloud split inference
  - Two-stage inference
tags:
  - machine-learning
  - edge-computing
  - model-serving
  - mobile
related:
  - 级联
  - 无状态服务函数
  - 批量服务
  - 回退
  - 优雅降级
  - 持续模型评估
  - 模型版本控制
---
# 两阶段预测

## 概要

两阶段预测把一项预测任务拆分到两个地方的两个模型上。设备上（一部手机、一台摄像头、一个传感器）的一个紧凑模型处理频繁出现的简单问题，例如“这一帧中有人吗？”，并且以离线的、低成本的方式进行。只有当它回答“是”时，设备才会把输入发送给云端一个更大、更准确的模型，去回答那个细节问题。你得到了设备上推理的响应速度和隐私性，以及一个大模型的准确性，而无需为每一个输入都支付云端的成本。

## 别名

边缘-云端拆分推理（edge-cloud split inference）、两阶段推理（two-stage inference）、设备端分流（on-device triage）。关键词检测之后接着进行云端语音识别，是最为人熟知的实例。

## 意图

在资源受限的环境中提供预测服务，方法是在边缘运行一个小模型来作出粗略的决定，并只针对需要的输入，把昂贵的、细致的预测推迟给一个更大的模型。

## 问题

你正在构建一个智能可视门铃。顾客们想要一条能说明发生了什么的通知：“包裹已送达”、“Alex 在门口”、“陌生人”。能够区分这些情况的模型有几百兆字节，需要一个 GPU 才能在一秒钟之内运行完毕，并且随着新的面孔和包裹类型被标注，每隔几周就要重新训练一次。

门铃有一个低功耗的 ARM 处理器、有限的内存，以及一个时不时会掉线的家庭 Wi-Fi 连接。它整天每秒都要捕获好几帧画面。把每一帧都流式传输到云端，会在带宽和推理上花费一大笔钱，引发显而易见的隐私担忧，并且每当 Wi-Fi 闪断时仍然会失败。在设备上运行大模型是不可能的。把它缩小到能放进设备，又会在那个细粒度的问题上损失太多的准确率。

大多数画面里只有一个空荡荡的门廊。只有在真的有人在那里的一小部分画面上，那个昂贵的问题才需要回答。

## 背景与制约因素

- **边缘设备是受限的。** 内存、计算、电池和散热的限制排除了大模型。
- **连接是断断续续的。** 当设备无法连接到云端时，它必须继续工作，至少是部分地工作。
- **大多数输入都是无关紧要的。** 唤醒词一天只会被说出几次；麦克风却一直在听到声音。在本地进行过滤消除了大部分流量。
- **有些问题需要一个大模型。** 细粒度的分类、开放词汇的识别以及个性化的结果，都受益于模型的规模以及只有云端才有的新鲜数据。
- **隐私有利于本地处理。** 只发送重要的画面或片段，减少了离开家庭的数据。
- **对于第一反应，延迟很重要。** 一盏灯亮起或者一声门铃响起，不应当等待一次网络往返。
- **两个模型会渐行渐远。** 边缘模型随固件一起发布，更新得很慢；云端模型则可能每周都在变化。

## 解决方案

把问题划分为一个粗略的问题和一个细致的问题，并把每一个都放在适合它的地方。

- **第一阶段（边缘）** 以高召回率回答一个简单的、通常是二元的问题：是否是唤醒词，是否有人，是否异常。用一个小型的架构构建它，用[量化](https://en.wikipedia.org/wiki/Quantization_(signal_processing))、剪枝或[知识蒸馏](https://en.wikipedia.org/wiki/Knowledge_distillation)缩小它，并用一个设备上的运行时来运行它。调整它的阈值，使它很少漏掉正例；假阳性只会花费一次云端调用。
- **第二阶段（云端）** 为第一阶段放行的输入回答那个细致的问题。它是一个位于在线端点之后的全尺寸模型，通常是一个[无状态服务函数](../无状态服务函数/)，并且可以独立地重新训练和重新部署。
- **设备** 决定何时调用第二阶段，对这些调用进行限速，处理超时，并在无法连接到云端时回退到一个只有第一阶段的结果。

一种变体是在设备上运行两个阶段，第二个模型只在需要时才被加载，或者用一个离线模型取代云端模型，它之后通过[批量服务](../批量服务/)处理上传的数据。

参与者有：

- **边缘模型**：在设备上运行的小而快的高召回率检测器。
- **关卡**：决定哪些输入进入第二阶段的阈值和限速逻辑。
- **云端模型**：通过网络提供细致预测的大而准确的模型。
- **回退处理器**：在第二阶段不可用时产生一个有用的、降级的结果。
- **遥测**：记录第一阶段的分数和第二阶段的结果，使两个模型都能被评估和重新训练。

这与[级联](../级联/)不同，后者在一个服务环境之内串联起一起训练的模型，以路由不寻常的情况。在两阶段预测中，拆分是由模型能够在哪里运行所驱动的，而两个阶段通常是分别进行训练、部署和版本管理的。

## 结构

```mermaid
sequenceDiagram
    participant Camera
    participant Edge as Edge model (device)
    participant Gate
    participant Cloud as Cloud model (endpoint)
    participant App as User notification
    Camera->>Edge: frame
    Edge->>Gate: person score
    alt score below threshold
        Gate-->>Camera: discard frame
    else score above threshold and not rate-limited
        Gate->>Cloud: frame (JPEG) with edge model version
        alt cloud answers in time
            Cloud-->>Gate: detailed label and confidence
            Gate->>App: "Package delivered"
        else timeout or offline
            Gate->>App: "Someone is at your door" (fallback)
        end
    end
```

每一帧都要经过廉价的第一阶段。关卡丢弃了其中的大部分。偶尔通过的那一帧会被发送到第二阶段，同时附带诸如边缘模型版本之类的元数据。如果第二阶段作出了回答，用户就会得到一条精确的通知；如果没有，用户仍然会得到一条粗略的通知，因为边缘模型已经知道发生了什么事情。

## 示例

这段 TypeScript 代码运行在门铃的应用处理器上。边缘模型隐藏在一个接口之后；在实践中，它包装了一个诸如 LiteRT（原 TensorFlow Lite）或 ONNX Runtime 之类的设备上运行时，以及一个经过量化的模型。云端调用使用带有超时的 `fetch`。

```typescript
export interface Frame {
  capturedAt: Date;
  jpeg: ArrayBuffer;
}

export interface EdgeDetector {
  readonly version: string;
  personScore(frame: Frame): Promise<number>; // 0..1, high recall by design
}

export type DoorEvent = "package_delivery" | "known_visitor" | "unknown_person" | "no_person";

export interface CloudPrediction {
  event: DoorEvent;
  visitorName?: string;
  confidence: number;
  modelVersion: string;
}

export interface Notifier {
  send(message: string, frame: Frame): Promise<void>;
}

export class CloudClassifier {
  constructor(
    private readonly endpoint: string,
    private readonly deviceToken: string,
  ) {}

  async classify(frame: Frame, edgeVersion: string, timeoutMs: number): Promise<CloudPrediction> {
    const response = await fetch(this.endpoint, {
      method: "POST",
      headers: {
        "content-type": "image/jpeg",
        authorization: `Bearer ${this.deviceToken}`,
        "x-edge-model-version": edgeVersion,
        "x-captured-at": frame.capturedAt.toISOString(),
      },
      body: frame.jpeg,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`Cloud classifier returned ${response.status}`);
    return (await response.json()) as CloudPrediction;
  }
}

export interface TwoPhaseOptions {
  triggerThreshold: number; // low on purpose: phase 1 must not miss people
  cooldownMs: number;       // at most one cloud call per visit
  cloudTimeoutMs: number;
  now?: () => number;
}

export type FrameOutcome =
  | { phase: 1; action: "ignored" | "suppressed"; score: number }
  | { phase: 2; action: "notified"; prediction: CloudPrediction }
  | { phase: 2; action: "fallback"; reason: string };

export class TwoPhaseDoorbell {
  private lastCloudCallAt = Number.NEGATIVE_INFINITY;
  private readonly now: () => number;

  constructor(
    private readonly edge: EdgeDetector,
    private readonly cloud: CloudClassifier,
    private readonly notifier: Notifier,
    private readonly options: TwoPhaseOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  async onFrame(frame: Frame): Promise<FrameOutcome> {
    const score = await this.edge.personScore(frame);
    if (score < this.options.triggerThreshold) return { phase: 1, action: "ignored", score };
    if (this.now() - this.lastCloudCallAt < this.options.cooldownMs) {
      return { phase: 1, action: "suppressed", score };
    }
    this.lastCloudCallAt = this.now();

    try {
      const prediction = await this.cloud.classify(frame, this.edge.version, this.options.cloudTimeoutMs);
      if (prediction.event !== "no_person") {
        await this.notifier.send(describe(prediction), frame);
      }
      return { phase: 2, action: "notified", prediction };
    } catch (error) {
      // Phase 1 already knows someone is there; say so rather than say nothing.
      await this.notifier.send("Someone is at your door", frame);
      return { phase: 2, action: "fallback", reason: error instanceof Error ? error.message : String(error) };
    }
  }
}

function describe(prediction: CloudPrediction): string {
  switch (prediction.event) {
    case "package_delivery":
      return "A package was delivered";
    case "known_visitor":
      return `${prediction.visitorName ?? "A familiar visitor"} is at your door`;
    case "unknown_person":
      return "Someone you don't know is at your door";
    case "no_person":
      return "";
  }
}
```

在设备上把它们组装起来：

```typescript
declare function loadQuantizedDetector(path: string): Promise<EdgeDetector>;
declare function frames(): AsyncIterable<Frame>;
declare const pushNotifier: Notifier;
declare function recordTelemetry(outcome: FrameOutcome): void;

const doorbell = new TwoPhaseDoorbell(
  await loadQuantizedDetector("/opt/models/person-detector-int8.tflite"),
  new CloudClassifier("https://inference.example.com/v1/doorbell:classify", "device-token-from-provisioning"),
  pushNotifier,
  { triggerThreshold: 0.35, cooldownMs: 60_000, cloudTimeoutMs: 3_000 },
);

for await (const frame of frames()) {
  const outcome = await doorbell.onFrame(frame);
  if (outcome.phase === 2) recordTelemetry(outcome); // feeds evaluation of both models
}
```

请注意每一个阶段是针对什么进行优化的。边缘阈值 0.35 是有意设得很低的，用额外的云端调用换取几乎不漏掉任何访客。冷却时间让一次来访不会产生几十次上传。云端模型的响应包含了它的版本，使之后的分析能够正确地归因错误，而回退保证了在 Wi-Fi 中断期间，顾客仍然能得知有访客来过。

## 何时使用

- 输入源源不断地到达一个受限的设备，而只有一小部分需要一个细致的预测。
- 细致的预测需要一个对设备来说太大的模型，或者需要只有服务器才有的数据（用户档案、最近的标注）。
- 设备在离线时必须仍然部分可用。
- 带宽、云端推理成本或隐私使得把每一个输入都发送到服务器是不可接受的。
- 第一反应（门铃声、灯光、唤醒提示音）必须在几毫秒之内发生，而细致的回答可以花上一秒钟。

## 何时不使用

- 设备上的一个紧凑的单一模型已经达到了你的准确率目标。一个模型的构建、测试和更新都更简单。
- 设备总是在线，带宽充裕，而输入并不频繁。把一切都发送给一个单一的服务器端模型。
- 第一阶段无法以低廉的成本达到高召回率。如果边缘模型漏掉了许多正例，第二阶段永远不会看到它们，而云端再高的准确率也无法挽回它们。
- 严格的法规禁止把任何原始输入发送到设备之外。那样的话，两个阶段都必须在本地运行，或者你需要一种不同的设计，例如联邦学习。
- 粗略的问题和细致的问题实际上是同一个问题；拆分只是增加了第二个模型，却没有过滤掉任何东西。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 通过在设备上过滤掉大部分输入，削减了带宽和云端推理的成本 | 需要训练、版本管理、部署和监控两个模型，而不是一个 |
| 快速的本地反应以及部分的离线运行 | 第一阶段的漏报对第二阶段是不可见的，并且很难度量 |
| 在准确率至关重要的地方使用一个经常重新训练的大模型 | 边缘模型的更新依赖于固件的发布周期，会滞后 |
| 离开设备的原始数据更少 | 边缘模型与云端模型之间的版本偏差可能会产生奇怪的组合 |
| 每一个阶段都可以针对它的环境独立地进行优化 | 细致结果的端到端延迟包含了一次网络往返 |

核心矛盾在于第一阶段的召回率与成本之间。降低边缘阈值能捕捉到更多真实的事件，同时也会把更多的假阳性发送到云端；提高它能节省开支，却会悄悄地丢掉一些永远没有人会看到的事件。因为第二阶段无法评估它从未收到过的东西，你需要有意识地度量第一阶段的漏报：抽取一小部分被拒绝的输入（在征得用户同意的情况下）进行标注，或者定期用录制的数据进行离线审计。

## 实现要点

- **为召回率而不是准确率来设计第一阶段。** 根据有代表性的设备数据上的精确率-召回率曲线来挑选它的阈值，并设定一个召回率目标，例如 99%。
- **随有效载荷一起发送上下文。** 包含边缘模型版本、第一阶段的分数以及捕获时间，使第二阶段能够记录它们，而评估能够按边缘版本进行切分。
- **让第二阶段独立于第一阶段的版本。** 一个悄悄地假定了某个特定边缘预处理步骤的云端模型，在旧设备仍在使用时就会出问题。对契约进行版本管理，并针对每一个仍在使用中的边缘版本进行测试；参见[模型版本控制](../模型版本控制/)。
- **为离线路径做好规划。** 决定当第二阶段无法访问时用户会得到什么：一个粗略的结果，一次排队等待之后进行的上传，或者两者都有。明确地运用[回退](../回退/)和[优雅降级](../优雅降级/)的思路。
- **谨慎地缩小模型。** 量化和蒸馏会减小大小和延迟，但会改变分数的分布，所以在每一次转换之后都要重新校准阈值，并在目标硬件上进行测试。
- **在生产环境中度量两个阶段。** 把第二阶段的“无事件”比率作为第一阶段假阳性的代理指标进行跟踪，并对被丢弃的输入进行抽样，以估计第一阶段的漏报。[持续模型评估](../持续模型评估/)适用于两个模型。
- **在边缘进行限速。** 一个行为异常的第一阶段（例如，一根在风中摇晃的树枝）可能会让云端不堪重负。冷却时间和每台设备的配额，能防止单台设备变成一次负载测试。

## 已知应用

- 语音助手用一个小型的设备上[关键词检测](https://en.wikipedia.org/wiki/Keyword_spotting)模型检测它们的唤醒词，只有在那之后才把音频流式传输到云端的语音识别。
- 许多消费级安防摄像头在设备上进行运动或人体检测，并把片段发送到云服务以进行更丰富的分类。
- Lakshmanan、Robinson 和 Munn 用一个检测某一类声音的设备上模型以及一个对它们进行细致分类的云端模型来展示这个模式。
- 诸如 LiteRT（原 TensorFlow Lite）、Core ML 和 ONNX Runtime Mobile 之类的设备上运行时，在很大程度上就是为了运行这类系统中第一阶段的那一侧而存在的。

## 相关模式

- [级联](../级联/)：同样串联模型，但是在一个环境之内，并且通常是为了处理罕见情况而联合训练的；两阶段预测则按照部署位置和资源限制进行拆分。
- [无状态服务函数](../无状态服务函数/)：托管第二阶段云端模型的常用方式。
- [批量服务](../批量服务/)：当细致的结果可以等待一次离线运行时，第二阶段的一种替代方案。
- [回退](../回退/)：当第二阶段超时或者网络中断时设备所做的事情。
- [优雅降级](../优雅降级/)：只有第一阶段的结果所实践的、更广泛的设计立场。
- [持续模型评估](../持续模型评估/)：度量两个阶段，包括第二阶段永远看不到的漏报。
- [模型版本控制](../模型版本控制/)：在边缘模型和云端模型按照不同的计划进行更新时，保持它们的兼容性。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年，第 5 章“Two-Phase Predictions”。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- Andrew G. Howard 及其同事，“MobileNets: Efficient Convolutional Neural Networks for Mobile Vision Applications”，2017 年。<https://arxiv.org/abs/1704.04861>
- Geoffrey Hinton、Oriol Vinyals 和 Jeff Dean，“Distilling the Knowledge in a Neural Network”，2015 年。<https://arxiv.org/abs/1503.02531>
- Benoit Jacob 及其同事，“Quantization and Training of Neural Networks for Efficient Integer-Arithmetic-Only Inference”，CVPR 2018。<https://arxiv.org/abs/1712.05877>
- Google AI Edge，“LiteRT”文档。<https://ai.google.dev/edge/litert>
- ONNX Runtime 文档。<https://onnxruntime.ai/>
- Wikipedia，“Edge computing”。<https://en.wikipedia.org/wiki/Edge_computing>
- Wikipedia，“Keyword spotting”。<https://en.wikipedia.org/wiki/Keyword_spotting>
