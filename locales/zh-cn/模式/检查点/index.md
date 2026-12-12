---
title: 检查点
slug: 检查点
category: ai-and-ml
kind: pattern
summary: 定期保存一个模型完整的训练状态，使训练能够在一次失败之后恢复，并使中间的模型能够被评估、比较和复用。
aliases:
  - 训练检查点
  - 模型检查点
  - Training Checkpoints
  - Model Checkpointing
tags:
  - machine-learning
  - model-training
  - fault-tolerance
  - reproducibility
related:
  - 模型版本控制
  - 迁移学习
  - 机器学习流水线
  - 快照
  - 备忘录模式
  - 持续模型评估
---
# 检查点

## 概要

一个检查点是继续训练所需的一切的快照，能让训练准确地从它停下的地方继续：模型权重、优化器状态、步数和轮次计数器、学习率调度，以及随机数生成器的状态。定期保存检查点，能把一次在训练了 40 个小时之后发生的崩溃，变成只损失几分钟，让你可以从训练过程中的任何一个时间点挑选出最好的模型，而不仅仅是最后一个，并为微调和实验提供起点。

## 别名

训练检查点（training checkpoints）、模型检查点（model checkpointing）。在机器学习之外，这种通用技术叫作[应用程序检查点](https://en.wikipedia.org/wiki/Application_checkpointing)。

## 意图

让长时间的训练运行能够抵御中断，并让一个模型的中间状态变得持久、可以寻址，使你能够从中恢复、回滚、选择以及开出分支。

## 问题

你的团队在一个由打折的、可抢占的 GPU 机器组成的集群上，为 2,000 家门店训练一个需求预测模型。一次完整的运行需要三天时间。在第二天晚上，云提供商收回了两台机器，作业终止了，而唯一的制品就是训练脚本在结束时写下的东西，也就是什么都没有。运行从头开始。在重新开始后的第二天，这种情况又发生了一次。

与此同时，在那些确实完成了的运行中，又出现了第二个问题。验证损失在第 14 轮左右达到了最低点，然后随着模型开始[过拟合](https://en.wikipedia.org/wiki/Overfitting)而慢慢上升。脚本保存的是第 30 轮的权重，那是后期轮次中最差的一个。为了得到第 14 轮的模型，你将不得不重新训练并在正确的时刻停下来，而这一点你只有事后才能知道。

第三个团队想为一个新的区域微调这个预测模型。他们需要一个训练有素的起点，而不是原始的架构。而当有人问“上个月的模型与这一个之间有什么变化？”时，唯一可以比较的是两个最终的权重文件，它们之间没有任何历史。

这三个问题有一个共同的根源：训练状态只存在于内存之中，而内存无法存续。

## 背景与制约因素

- **训练漫长而昂贵。** 几个小时到几个星期的计算；失去它会花掉真金白银和日历上的时间。
- **在大规模时，失败是家常便饭。** 可抢占的机器、硬件故障、内存不足错误以及会重启节点的部署，都会中断作业。
- **最好的模型很少是最后一个。** 过拟合、不稳定的学习率以及有噪声的验证曲线意味着，最优点常常位于训练的中途。
- **仅有权重不足以恢复。** 诸如 Adam 之类的自适应优化器保存着每个参数的状态；调度依赖于步数；洗牌依赖于随机种子。只恢复权重所继续的是一次略有不同的运行。
- **检查点很大。** 一个大型模型的完整状态可能是它的权重大小的好几倍，所以存储和写入时间都是真实的成本。
- **写入也可能被中断。** 一个在保存中途被终止的作业，可能会留下一个看起来有效、实则已经损坏的文件。

## 解决方案

确定完整的训练状态，定期把它序列化到持久的存储中，并让训练脚本在启动时从最新的有效检查点恢复。

训练状态包括：

- 模型参数（权重和偏置）。
- 优化器状态（动量缓冲区、自适应矩估计）。
- 计数器：全局步数、轮次以及在轮次之内的位置。
- 学习率调度器的状态。
- 用于洗牌、丢弃（dropout）和数据增强的随机数生成器状态。
- 保存时的指标，尤其是验证损失，使你之后可以在各个检查点之间进行选择。

按计划（每 N 步或每隔若干分钟）保存，也按需保存，例如当平台发送一个抢占信号时。先写入一个临时位置，然后进行原子性的重命名，使一次不完整的写入永远不会成为“最新的”。保留有限数量的最近检查点，外加按验证指标计最好的那一个，并删除其余的。

参与者：

- **训练器**：更新模型并决定何时保存检查点的循环。
- **训练状态**：上面列出的那一整套可以序列化的值。
- **检查点存储**：带有原子性写入、列举和保留策略的持久存储。
- **选择器**：挑选要从中恢复的检查点（最新的），或者要导出的检查点（最好的）。

## 结构

```mermaid
sequenceDiagram
  participant J as Training job
  participant S as Checkpoint store
  J->>S: latest()
  S-->>J: checkpoint at step 4,000 (or none)
  J->>J: restore weights, optimizer, RNG, step
  loop every 500 steps
    J->>J: train
    J->>J: evaluate on validation set
    J->>S: save(state, metrics) via temp file and rename
    S->>S: keep last 3 and best
  end
  Note over J: preempted at step 5,320
  J->>S: latest()
  S-->>J: checkpoint at step 5,000
```

在每一次启动时，作业都会向存储询问最新的检查点，如果存在一个，就从它恢复。在训练期间，它会定期保存；存储会强制执行保留策略。在一次抢占之后，最多会损失 500 步的工作。在结束时，选择器导出最好的检查点，而不一定是最后一个。

## 示例

下面的训练器用带动量的[随机梯度下降](https://en.wikipedia.org/wiki/Stochastic_gradient_descent)拟合一个[逻辑回归](https://en.wikipedia.org/wiki/Logistic_regression)客户流失模型。它为完整的状态保存检查点，其中包括带有种子的随机数生成器，所以一次恢复的运行会产生与一次没有中断的运行相同的结果。存储是一个接口；内存中的版本代替了对象存储。

```typescript
type TrainingState = {
  step: number;
  epoch: number;
  weights: number[];
  velocity: number[]; // momentum optimizer state
  rngState: number;
  learningRate: number;
};

type Checkpoint = {
  id: string;
  state: TrainingState;
  validationLoss: number;
  savedAt: string;
};

interface CheckpointStore {
  save(checkpoint: Checkpoint): Promise<void>;
  latest(): Promise<Checkpoint | undefined>;
  best(): Promise<Checkpoint | undefined>;
}

class InMemoryCheckpointStore implements CheckpointStore {
  private readonly checkpoints: Checkpoint[] = [];
  constructor(private readonly keepLast = 3) {}

  async save(checkpoint: Checkpoint): Promise<void> {
    // Deep copy emulates serialization; a real store writes a temp object, then renames.
    this.checkpoints.push(structuredClone(checkpoint));
    const best = await this.best();
    const recent = this.checkpoints.slice(-this.keepLast);
    const keep = new Set([...recent, ...(best ? [best] : [])]);
    this.checkpoints.splice(0, this.checkpoints.length, ...this.checkpoints.filter((c) => keep.has(c)));
  }
  async latest() {
    return this.checkpoints.at(-1);
  }
  async best() {
    return [...this.checkpoints].sort((a, b) => a.validationLoss - b.validationLoss)[0];
  }
}

// Mulberry32: tiny seeded PRNG whose whole state is one integer.
function nextRandom(state: number): [value: number, nextState: number] {
  const s = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
}

type Example = { features: number[]; churned: 0 | 1 };

const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));
const dot = (a: number[], b: number[]) => a.reduce((sum, v, i) => sum + v * b[i], 0);

function logLoss(weights: number[], data: readonly Example[]): number {
  const total = data.reduce((sum, ex) => {
    const p = Math.min(Math.max(sigmoid(dot(weights, ex.features)), 1e-7), 1 - 1e-7);
    return sum - (ex.churned * Math.log(p) + (1 - ex.churned) * Math.log(1 - p));
  }, 0);
  return total / data.length;
}

async function train(
  store: CheckpointStore,
  trainSet: readonly Example[],
  validationSet: readonly Example[],
  options: { epochs: number; checkpointEvery: number; stopAtStep?: number },
): Promise<TrainingState> {
  const dims = trainSet[0].features.length;
  const resumed = await store.latest();
  const state: TrainingState = resumed
    ? structuredClone(resumed.state)
    : { step: 0, epoch: 0, weights: Array(dims).fill(0), velocity: Array(dims).fill(0), rngState: 42, learningRate: 0.1 };
  if (resumed) console.log(`resuming from ${resumed.id}`);

  const stepsPerEpoch = trainSet.length;
  const totalSteps = options.epochs * stepsPerEpoch;
  while (state.step < totalSteps) {
    const [r, next] = nextRandom(state.rngState);
    state.rngState = next;
    const ex = trainSet[Math.floor(r * trainSet.length)];

    const error = sigmoid(dot(state.weights, ex.features)) - ex.churned;
    for (let d = 0; d < dims; d++) {
      state.velocity[d] = 0.9 * state.velocity[d] + error * ex.features[d];
      state.weights[d] -= state.learningRate * state.velocity[d];
    }
    state.step++;
    if (state.step % stepsPerEpoch === 0) {
      state.epoch++;
      state.learningRate *= 0.95; // schedule state lives in the checkpoint too
    }

    if (state.step % options.checkpointEvery === 0) {
      await store.save({
        id: `step-${state.step}`,
        state: structuredClone(state),
        validationLoss: logLoss(state.weights, validationSet),
        savedAt: new Date().toISOString(),
      });
    }
    if (state.step === options.stopAtStep) throw new Error('preempted');
  }
  return state;
}

// Usage: simulate a preemption, then resume and export the best checkpoint.
const customers: Example[] = Array.from({ length: 200 }, (_, i) => {
  const tenureYears = (i % 10) / 2;
  const supportTickets = (i * 7) % 5;
  return { features: [1, tenureYears, supportTickets], churned: supportTickets > tenureYears ? 1 : 0 };
});
const store = new InMemoryCheckpointStore();

try {
  await train(store, customers.slice(0, 160), customers.slice(160), { epochs: 5, checkpointEvery: 100, stopAtStep: 430 });
} catch (err) {
  console.log((err as Error).message, 'at step 430');
}
await train(store, customers.slice(0, 160), customers.slice(160), { epochs: 5, checkpointEvery: 100 });

const best = await store.best();
console.log('export', best?.id, 'validation loss', best?.validationLoss.toFixed(4));
```

有三个细节让这一切得以运作。检查点保存了优化器的 `velocity`、学习率以及随机数生成器的状态，所以一次恢复的运行继续的是同一条轨迹，而不是一条相似的轨迹。即使最好的检查点已经落到了“最近三个”的窗口之外，存储仍然会保留它，正是这一点让你能够导出“问题”一节中那个第 14 轮的模型。而恢复逻辑在启动时无条件地运行，所以同一条命令既能启动作业，也能重新启动作业，这正是编排器所期望的。

## 何时使用

- 训练运行的时长超过了你愿意损失的程度，在实践中，这意味着在共享的或可抢占的基础设施上任何超过几分钟的运行。
- 你希望进行[提前停止](https://en.wikipedia.org/wiki/Early_stopping)，而又不必事先猜测何时停止：越过最优点继续训练，然后选择最好的检查点。
- 你在竞价实例或可抢占实例上运行以节省开支。
- 其他工作将从这个模型开始：微调、[迁移学习](../迁移学习/)、蒸馏，或者用新数据对一次重新训练进行热启动。
- 你需要调试训练的动态，例如第 80,000 步时的一次损失尖峰，方法是重新加载恰好在它之前的状态。

## 何时不使用

- 训练在一台笔记本电脑上只需要几秒钟或几分钟，而重新运行它比编写保存和恢复的逻辑更便宜。
- 你只需要用于服务的最终模型；发布它属于[模型版本控制](../模型版本控制/)，而不是检查点，并且不需要优化器状态。
- 检查点无法被安全地存储，例如当模型权重记住了敏感的训练数据、而存储会违反数据处理规则时。
- 检查点的写入会主导运行时间（非常频繁地保存非常大的模型），而失败率又很低；改为降低保存的频率，或者异步地保存。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 失败只损失几分钟，而不是几天 | 存储成本随着模型大小和保留数量而增长 |
| 使更便宜的可抢占计算成为可能 | 除非异步进行，否则保存的时间会暂停训练 |
| 在事后选择最好的模型 | 恢复逻辑很容易出现细微的错误（缺少随机数生成器或优化器的状态） |
| 为微调和实验提供起点 | 在代码或库发生变化之后，旧的检查点可能无法加载 |
| 为调试训练动态提供历史 | 检查点可能包含被模型记住的敏感数据 |

核心矛盾在于检查点的频率与开销之间。保存得越频繁，损失的工作就越少，对最佳模型的选择也就越精细，但要付出存储、I/O 带宽和训练吞吐量。一个有用的估算方法是：选择这样一个间隔，使每一次失败预期损失的工作（大约是间隔的一半）与两次失败之间花在保存上的累计时间大致相当。异步检查点（在训练继续进行的同时，在后台写入状态的一份副本）会显著地改变大型模型的这种平衡。

## 实现要点

- **保存整个状态。** 仅有权重对于推理和[迁移学习](../迁移学习/)是足够的；恢复训练还需要优化器、调度器、计数器以及随机数生成器。
- **原子性地写入。** 写入一个临时路径，进行验证，然后重命名或更新一个“最新”指针。永远不要原地覆盖唯一一个良好的检查点。
- **处理抢占信号。** 许多平台在收回一台机器之前会发送一个终止通知。捕获它并立即保存。
- **有意识地保留。** 保留最近的几个、按验证指标计最好的几个，或许还有每一轮一个用于分析。自动删除其余的。
- **记录上下文。** 在每一个检查点旁边存储代码版本、数据快照 ID 和超参数，使你之后能够重现或解释它。
- **测试恢复的等价性。** 一项很有价值的测试：不间断地训练 N 步；训练 N/2 步，恢复，再训练 N/2 步；断言最终的权重是一致的（或者在非确定性的硬件上，在容差之内一致）。
- **分布式训练。** 每一个工作节点可能持有状态的一个分片。协调保存操作，使所有分片都来自同一步，并优先使用框架的分片检查点支持，而不是自己定制一个。
- **与事件溯源的快照不同。** 事件溯源中的一个[快照](../快照/)缓存的是可以从一个事件日志中推导出来的状态。一个训练检查点则是那些不重新运行训练就无法重新计算出来的状态的唯一记录。[备忘录模式](../备忘录模式/)是同一思想在对象层面的版本。

## 已知应用

- PyTorch 的文档介绍了保存一个包含 `model.state_dict()`、`optimizer.state_dict()`、轮次和损失的字典以便恢复训练的做法。
- TensorFlow 的 `tf.train.Checkpoint` 和 `tf.train.CheckpointManager` 保存对象图并管理保留策略。
- Keras 提供了 `ModelCheckpoint` 回调，并带有一个只按某个被监控指标保存最好模型的选项。
- Hugging Face Transformers 的 `Trainer` 按照可配置的步数间隔保存检查点，并接受 `resume_from_checkpoint`。
- 诸如 Amazon SageMaker 之类的云端训练服务，在文档中把检查点列为托管竞价训练的一项要求。

## 相关模式

- [模型版本控制](../模型版本控制/)：把选定的检查点发布为命名的、可部署的模型版本。
- [迁移学习](../迁移学习/)：从一个在相关任务上训练的模型的检查点开始一项新任务。
- [机器学习流水线](../机器学习流水线/)：编排训练步骤，并记录之后的每一个步骤使用了哪一个检查点。
- [持续模型评估](../持续模型评估/)：随着时间的推移评估已部署的模型；检查点让你可以与更早的状态进行比较。
- [快照](../快照/)：针对事件溯源聚合的一种类似的保存与恢复思想，其中的状态是可以推导出来的，而不是独一无二的。
- [备忘录模式](../备忘录模式/)：捕获一个对象的内部状态以便之后恢复，这是进程内的对应物。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年。在修改模型训练的模式中描述了检查点。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- PyTorch，“Saving and Loading Models”，PyTorch Tutorials。<https://pytorch.org/tutorials/beginner/saving_loading_models.html>
- TensorFlow，“Training checkpoints”，TensorFlow Core 指南。<https://www.tensorflow.org/guide/checkpoint>
- Lutz Prechelt，“Early Stopping - But When?”，载于 *Neural Networks: Tricks of the Trade*，Springer，1998 年。
- Ian Goodfellow、Yoshua Bengio 和 Aaron Courville，*Deep Learning*，MIT Press，2016 年，关于提前停止的第 7.8 节。<https://www.deeplearningbook.org/>
- Wikipedia，“Application checkpointing”。<https://en.wikipedia.org/wiki/Application_checkpointing>
- Wikipedia，“Early stopping”。<https://en.wikipedia.org/wiki/Early_stopping>
