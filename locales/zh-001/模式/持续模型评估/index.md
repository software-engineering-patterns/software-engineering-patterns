---
title: 持续模型评估
slug: 持续模型评估
category: ai-and-ml
kind: pattern
summary: 根据新鲜的真实结果和当前的输入数据持续度量一个已部署的模型，使你能够发现它何时不再足够好，并知道何时应当重新训练。
aliases:
  - 持续评估
  - 模型监控
  - Continuous evaluation
  - Model monitoring
tags:
  - machine-learning
  - monitoring
  - concept-drift
  - mlops
related:
  - 机器学习流水线
  - 模型版本控制
  - 批量服务
  - 无状态服务函数
  - a-b-测试
  - 金丝雀发布
  - 应用指标
  - 再平衡
---
# 持续模型评估

## 概要

一个模型在测试集上的分数描述的是收集数据时的世界。持续模型评估在发布之后继续度量已部署的模型：它记录每一次预测，在真实结果到达时把这些预测与之连接起来，计算与训练时相同的质量指标，并在此期间观察输入和输出分布的漂移。当质量下降到一个商定的阈值以下时，系统会发出警报并触发重新训练，而不是等待一位顾客或一位高管注意到问题。

## 别名

持续评估（continuous evaluation）、模型监控（model monitoring）、模型性能监控（model performance monitoring）、漂移监控（drift monitoring）。

## 意图

检测一个已部署模型的预测质量何时下降，区分原因（数据漂移、[概念漂移](https://en.wikipedia.org/wiki/Concept_drift)或者坏掉的流水线），并根据证据而不是日历来决定何时重新训练或回滚。

## 问题

一家订阅制公司在三月部署了一个客户流失模型。在工作阈值上，它的验证精确率是 0.71：在它标记出来的顾客中，有 71% 确实在 30 天之内取消了订阅。挽留团队围绕着这些标记安排了他们的电话日程。

九月，公司推出了一个更便宜的年度套餐，并修改了它的取消流程。使用新套餐的顾客行为不同，而旧的取消流程已经不复存在，所以模型最强的特征之一（访问取消页面）现在意味着别的东西。没有人碰过这个模型。服务端点很健康，延迟正常，错误率为零。到了十一月，精确率已经下降到 0.38，而挽留客服把大部分电话都打给了那些根本不打算离开的顾客。这个问题在一次季度评审中以“挽留计划不起作用”的形式浮出了水面。

在十月就发现这个问题所需的一切信息都是存在的：预测已经作出，而 30 天之后，系统就知道了谁真的取消了。只是没有人把两者联系起来。

## 背景与制约因素

- **世界在变化。** 顾客行为、产品供给、欺诈手法和季节性都在变化。一个在过去的数据上训练出来的模型，会慢慢地不再能描述现在。
- **基础设施监控对模型质量视而不见。** 一个自信地返回胡言乱语的模型，有着完美的正常运行时间和延迟。[应用指标](../应用指标/)告诉你服务是健康的，而不是它的答案是正确的。
- **真实结果到达得很晚。** 一位顾客是否流失要 30 天之后才知道；一笔贷款是否违约要几个月之后；一条推荐是否被点击则是几秒钟之后。评估必须在这种延迟之下进行。
- **真实结果可能是不完整的或有偏差的。** 只有当有人去调查时，你才能知道一笔被拦截的交易是不是欺诈；模型自己的行动改变了你所能看到的结果。
- **代理指标来得更早。** 输入分布和预测分布是立即可以获得的，并且常常在质量明显下降之前就发生了偏移，但一次偏移并不总是意味着损害。
- **重新训练要花钱，也带有风险。** 按固定的计划重新训练，在什么都没有变化时会浪费计算，而在某些东西突然发生变化时又太慢了。
- **警报必须值得信赖。** 在小窗口上有噪声的指标会产生误报，而团队会学会忽视它们。

## 解决方案

以与延迟和错误率同样的严谨程度，把模型质量当作一个生产信号。核心循环是：

1. **记录带有标识符的预测。** 对于每一次预测，记录一个预测 ID、实体 ID、模型版本、时间戳、分数或类别，最好还有所用的特征。批量服务和在线服务都要进行记录。
2. **收集真实结果。** 在结果变得可知时捕获它们：取消订阅、拒付、人工评审的决定、用户点击。以能够与预测连接起来的键存储它们。
3. **按计划进行连接和评估。** 一旦一个预测窗口的标签延迟已经过去，就把它们与结果连接起来，并计算与离线评估中相同的指标（精确率、召回率、校准、误差），按模型版本和重要的细分群体进行切分。
4. **持续地监控领先指标。** 在标签到达之间，使用诸如群体稳定性指数（PSI）或统计检验之类的度量，把输入和预测的分布与训练时的基线进行比较。把漂移当作一个警告，而不是质量下降的证据。
5. **作出决定。** 把指标与和业务部门商定的阈值进行比较。在容差之内：什么也不做。质量下降：发出警报，并触发[机器学习流水线](../机器学习流水线/)在最近的数据上重新训练。严重下降或出现故障：用[模型版本控制](../模型版本控制/)回滚到之前的一个版本。
6. **在提升候选模型之前对它进行评估。** 一个重新训练的模型必须在最近的预留数据上胜过当前的模型，才能取代它。

参与者有：

- **预测记录器**：把每一次预测及其上下文写入持久的存储。
- **真实结果收集器**：从业务系统或人工标注中摄取结果。
- **评估器**：把预测与结果连接起来，并按窗口、版本和细分群体计算指标。
- **漂移检测器**：把当前的输入和预测分布与一个基线进行比较。
- **策略**：把指标转化为行动（不采取行动、发出警报、重新训练、回滚）的阈值和规则。
- **重新训练触发器**：启动训练流水线，并把它的候选模型反馈到评估之中。

## 结构

```mermaid
flowchart LR
    Serving[Serving: online or batch] --> Log[(Prediction log)]
    Business[Business systems: cancellations, chargebacks] --> Truth[(Ground truth)]
    Log --> Drift[Drift detector vs training baseline]
    Log --> Evaluator[Evaluator: join after label delay]
    Truth --> Evaluator
    Evaluator --> Metrics[(Metrics by window, version, segment)]
    Drift --> Metrics
    Metrics --> Policy{Policy}
    Policy -->|within tolerance| Nothing[No action]
    Policy -->|degraded| Retrain[Trigger retraining pipeline]
    Policy -->|broken| Rollback[Roll back model version]
    Retrain --> Candidate[Candidate model evaluated on recent data]
    Candidate --> Serving
```

服务写入预测日志。漂移检测立即读取日志，并把它与训练基线进行比较。评估器等待标签延迟过去，把预测与结果连接起来，并写入指标。一项策略把指标转化为一个决定，而一个重新训练的候选模型只有在胜过现有模型之后才会进入服务。

## 示例

这个 TypeScript 模块作为客户流失模型的一个每日作业运行。它根据实际的取消情况评估 30 天或更早之前作出的预测，计算精确率、召回率和 Brier 分数（一种对校准敏感的误差），用 PSI 度量今天的预测分布中的漂移，并把结果转化为一个决定。

```typescript
export interface PredictionRecord {
  predictionId: string;
  customerId: string;
  modelVersion: string;
  predictedAt: Date;
  churnProbability: number;
}

export interface Outcome {
  customerId: string;
  canceledAt?: Date; // absent means still subscribed
}

export interface WindowMetrics {
  modelVersion: string;
  evaluated: number;
  positives: number;
  precision: number;
  recall: number;
  brierScore: number;
}

const LABEL_WINDOW_DAYS = 30;
const DAY_MS = 86_400_000;

export function evaluateWindow(
  predictions: readonly PredictionRecord[],
  outcomes: ReadonlyMap<string, Outcome>,
  threshold: number,
  now: Date,
): WindowMetrics[] {
  const byVersion = new Map<string, { tp: number; fp: number; fn: number; n: number; positives: number; squaredError: number }>();

  for (const p of predictions) {
    const labelKnownAt = p.predictedAt.getTime() + LABEL_WINDOW_DAYS * DAY_MS;
    if (labelKnownAt > now.getTime()) continue; // label not mature yet

    const canceledAt = outcomes.get(p.customerId)?.canceledAt;
    const churned = canceledAt !== undefined && canceledAt.getTime() <= labelKnownAt && canceledAt >= p.predictedAt;
    const flagged = p.churnProbability >= threshold;

    const s = byVersion.get(p.modelVersion) ?? { tp: 0, fp: 0, fn: 0, n: 0, positives: 0, squaredError: 0 };
    s.n++;
    if (churned) s.positives++;
    if (flagged && churned) s.tp++;
    else if (flagged) s.fp++;
    else if (churned) s.fn++;
    s.squaredError += (p.churnProbability - (churned ? 1 : 0)) ** 2;
    byVersion.set(p.modelVersion, s);
  }

  return [...byVersion].map(([modelVersion, s]) => ({
    modelVersion,
    evaluated: s.n,
    positives: s.positives,
    precision: s.tp + s.fp === 0 ? Number.NaN : s.tp / (s.tp + s.fp),
    recall: s.tp + s.fn === 0 ? Number.NaN : s.tp / (s.tp + s.fn),
    brierScore: s.squaredError / s.n,
  }));
}

// Population stability index between a baseline and a current sample of scores.
export function populationStabilityIndex(baseline: readonly number[], current: readonly number[], bins = 10): number {
  const sorted = [...baseline].sort((a, b) => a - b);
  const edges = Array.from({ length: bins - 1 }, (_, i) => sorted[Math.floor(((i + 1) * sorted.length) / bins)]!);
  const share = (values: readonly number[]): number[] => {
    const counts = new Array<number>(bins).fill(0);
    for (const v of values) {
      const bin = edges.findIndex((edge) => v < edge);
      counts[bin === -1 ? bins - 1 : bin]!++;
    }
    return counts.map((c) => Math.max(c / values.length, 1e-4)); // avoid log(0)
  };
  const expected = share(baseline);
  const actual = share(current);
  return expected.reduce((psi, e, i) => psi + (actual[i]! - e) * Math.log(actual[i]! / e), 0);
}

export interface EvaluationPolicy {
  minPrecision: number;
  minRecall: number;
  rollbackPrecision: number;
  maxPsi: number;
  minSamples: number;
}

export type Decision =
  | { action: "none" }
  | { action: "alert"; reason: string }
  | { action: "retrain"; reason: string }
  | { action: "rollback"; reason: string };

export function decide(metrics: WindowMetrics, psi: number, policy: EvaluationPolicy): Decision {
  if (metrics.evaluated < policy.minSamples) return { action: "none" }; // too few labels to judge
  if (metrics.precision < policy.rollbackPrecision) {
    return { action: "rollback", reason: `precision ${metrics.precision.toFixed(2)} below rollback floor` };
  }
  if (metrics.precision < policy.minPrecision || metrics.recall < policy.minRecall) {
    return {
      action: "retrain",
      reason: `precision ${metrics.precision.toFixed(2)}, recall ${metrics.recall.toFixed(2)} below target`,
    };
  }
  if (psi > policy.maxPsi) return { action: "alert", reason: `prediction drift PSI ${psi.toFixed(3)}` };
  return { action: "none" };
}
```

每日作业把这些部件与存储、流水线和警报连接起来：

```typescript
declare function loadPredictions(from: Date, to: Date): Promise<PredictionRecord[]>;
declare function loadOutcomes(customerIds: readonly string[]): Promise<Map<string, Outcome>>;
declare function loadTrainingBaselineScores(modelVersion: string): Promise<number[]>;
declare function recordMetrics(metrics: WindowMetrics, psi: number): Promise<void>;
declare function triggerRetraining(reason: string): Promise<void>;
declare function rollBackTo(previousVersion: string, reason: string): Promise<void>;
declare function notifyOnCall(message: string): Promise<void>;
declare const deployment: { currentVersion: string; previousVersion: string; threshold: number };

const now = new Date();
const matured = await loadPredictions(new Date(now.getTime() - 37 * DAY_MS), new Date(now.getTime() - 30 * DAY_MS));
const recent = await loadPredictions(new Date(now.getTime() - DAY_MS), now);
const outcomes = await loadOutcomes(matured.map((p) => p.customerId));

const psi = populationStabilityIndex(
  await loadTrainingBaselineScores(deployment.currentVersion),
  recent.filter((p) => p.modelVersion === deployment.currentVersion).map((p) => p.churnProbability),
);

const policy: EvaluationPolicy = { minPrecision: 0.6, minRecall: 0.5, rollbackPrecision: 0.3, maxPsi: 0.2, minSamples: 2_000 };

for (const metrics of evaluateWindow(matured, outcomes, deployment.threshold, now)) {
  await recordMetrics(metrics, psi);
  if (metrics.modelVersion !== deployment.currentVersion) continue;

  const decision = decide(metrics, psi, policy);
  switch (decision.action) {
    case "retrain":
      await triggerRetraining(decision.reason);
      await notifyOnCall(`Churn model degraded: ${decision.reason}; retraining started`);
      break;
    case "rollback":
      await rollBackTo(deployment.previousVersion, decision.reason);
      await notifyOnCall(`Churn model rolled back: ${decision.reason}`);
      break;
    case "alert":
      await notifyOnCall(`Churn model input drift: ${decision.reason}`);
      break;
    case "none":
      break;
  }
}
```

这里的几个选择是有意为之的。指标是按模型版本计算的，所以发布期间混合了多个版本的一周不会被误读。评估器只使用 30 天窗口已经关闭的预测；更早地进行评估会把将来的取消算作没有流失，让召回率看起来比实际更差。漂移只会发出一个警报，因为分数的偏移可能是顾客的一次真实变化，而模型对它处理得很正确。而且有一个最小样本量，使安静的一周不会因为噪声而触发一次重新训练。

## 何时使用

- 模型已经投入生产，而它的决定足够重要，以至于悄无声息的质量下降会损失金钱、信任或安全。
- 环境会随着时间而变化：用户行为、对手、产品、季节、上游数据源。
- 真实结果最终会变得可以获得，即使有延迟，或者只针对一个样本。
- 你希望根据证据而不是一个固定的日历来重新训练，或者验证按计划进行的重新训练确实有帮助。
- 好几个模型版本同时运行（金丝雀、区域性变体），而你需要在实时数据上比较它们。

## 何时不使用

- 模型是一次性的分析，不会被用于持续的决定。
- 被建模的关系在构造上就是稳定的，例如一个近似于一个固定物理模拟的模型；抽查可能就足够了。
- 真实结果永远不会到来，也不存在合理的代理指标。单独进行漂移监控仍然是值得的，但完整的持续评估是不可能的；首先在抽样和人工标注上进行投入。
- 你想在业务结果上比较两个候选模型。那是[A/B 测试](../a-b-测试/)，它可以使用同样的日志记录，但回答的是一个不同的问题。
- 你只需要知道服务基础设施是否在运行。[健康端点监控](../健康端点监控/)和应用指标能以更低的成本覆盖这一点。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 捕捉到基础设施监控所看不到的、悄无声息的质量损失 | 需要持久的预测日志记录以及可靠的真实结果流水线 |
| 在需要时才重新训练，而不是凭猜测 | 标签延迟意味着质量下降在开始几周之后才会被发现 |
| 按版本、按细分群体的指标显示了模型在哪里以及为什么会失败 | 反馈循环：模型自己的行动让你所观察到的结果产生偏差 |
| 漂移信号在标签到达之前就给出了早期警告 | 漂移警报噪声很大，并且不能证明存在损害 |
| 创建了一份关于模型质量随时间变化的可审计记录 | 记录特征和预测会增加存储成本和隐私义务 |

核心矛盾在于速度与确定性之间。基于真实结果的指标值得信赖，却来得很晚；漂移指标来得很早，却含糊不清。等待标签意味着顾客要在一整个标签窗口之内忍受一个质量下降的模型；只根据漂移采取行动，则意味着在什么都没有出错时进行重新训练。两者都使用，但赋予它们不同的后果：漂移发出一个需要人工审查的警报，而一次经过度量的真实结果质量下降会触发自动的重新训练或回滚。

## 实现要点

- **在发布之前设计日志记录。** 在一次事故之后，再把预测 ID 和模型版本补充到日志中是很痛苦的。让服务函数，无论是一个[无状态服务函数](../无状态服务函数/)还是[批量服务](../批量服务/)，从第一天起就把它们写下来。
- **注意反馈循环。** 如果挽留团队给每一位被标记的顾客都打了电话，而其中有些人因为这个电话而留了下来，那么模型在它正确的时候看起来却是错误的。保留一小部分不接受任何干预的随机预留群体，以度量真实的质量。
- **对指标进行切分。** 总体精确率可能保持稳定，而某一个区域或套餐却已经崩溃。跟踪对业务重要的细分群体的指标。
- **观察类别平衡。** 如果正例所占的比例发生了变化，在[再平衡](../再平衡/)期间选择的阈值可能就不再能给出预期的精确率。
- **用评估为发布把关。** 与一次[金丝雀发布](../金丝雀发布/)结合起来：把少量流量发送给新版本，并在提升它之前把它的指标与现有版本进行比较。
- **挑选适合数据的漂移度量。** PSI 以及类似的散度度量常用于分数和分箱后的数值特征。在高维输入上进行统计检验时，需要小心处理多重比较问题。
- **对策略进行版本管理。** 阈值和样本量都是决定；把它们与模型一起存储，并在业务发生变化时重新审视它们。

## 已知应用

- Amazon SageMaker Model Monitor 捕获端点数据，把它与一个基线进行比较，并且可以合并真实标签以计算模型质量指标。
- Google Cloud 的 Vertex AI Model Monitoring 检测已部署模型的特征和预测分布中的偏差和漂移。
- Azure Machine Learning 模型监控针对已部署的模型，跟踪数据漂移、预测漂移以及相对于真实结果的模型性能。
- 被 TFX Evaluator 组件所使用的 TensorFlow Model Analysis，计算切分后的指标，并在推送候选模型之前根据一个基线对它们进行验证。
- 诸如 Evidently 之类的开源库提供了漂移和质量报告，团队可以在自己的流水线中运行它们。

## 相关模式

- [机器学习流水线](../机器学习流水线/)：由持续评估所触发的重新训练工作流，也是候选模型接受验证的地方。
- [模型版本控制](../模型版本控制/)：使按版本的指标以及快速回滚成为可能。
- [批量服务](../批量服务/)和[无状态服务函数](../无状态服务函数/)：其日志为评估器提供数据的服务模式。
- [A/B 测试](../a-b-测试/)：在业务结果上比较各个变体；持续评估则观察一个模型的预测质量随时间的变化。
- [金丝雀发布](../金丝雀发布/)：在一个新版本的实时指标不断积累的同时，限制它的影响范围。
- [应用指标](../应用指标/)：作为模型质量信号补充的运维信号（延迟、错误）。
- [再平衡](../再平衡/)：它的阈值和类别假设，正是持续评估应当随着时间推移去验证的东西。

## 参考文献与延伸阅读

- Valliappa Lakshmanan、Sara Robinson 和 Michael Munn，*Machine Learning Design Patterns*，O'Reilly Media，2020 年，第 5 章“Continued Model Evaluation”。<https://www.oreilly.com/library/view/machine-learning-design/9781098115777/>
- D. Sculley 及其同事，“Hidden Technical Debt in Machine Learning Systems”，NeurIPS 2015。<https://papers.nips.cc/paper/2015/hash/86df7dcfd896fcaf2674f757a2463eba-Abstract.html>
- Eric Breck、Shanqing Cai、Eric Nielsen、Michael Salib 和 D. Sculley，“The ML Test Score: A Rubric for ML Production Readiness and Technical Debt Reduction”，IEEE International Conference on Big Data，2017 年。<https://research.google/pubs/the-ml-test-score-a-rubric-for-ml-production-readiness-and-technical-debt-reduction/>
- João Gama、Indrė Žliobaitė、Albert Bifet、Mykola Pechenizkiy 和 Abdelhamid Bouchachia，“A Survey on Concept Drift Adaptation”，载于 *ACM Computing Surveys* 46(4)，2014 年。<https://doi.org/10.1145/2523813>
- Stephan Rabanser、Stephan Günnemann 和 Zachary C. Lipton，“Failing Loudly: An Empirical Study of Methods for Detecting Dataset Shift”，NeurIPS 2019。<https://arxiv.org/abs/1810.11953>
- Danilo Sato、Arif Wider 和 Christoph Windheuser，“Continuous Delivery for Machine Learning”，martinfowler.com，2019 年。<https://martinfowler.com/articles/cd4ml.html>
- Martin Zinkevich，“Rules of Machine Learning: Best Practices for ML Engineering”，Google for Developers。<https://developers.google.com/machine-learning/guides/rules-of-ml>
- Chip Huyen，*Designing Machine Learning Systems*，O'Reilly Media，2022 年，第 8 章“Data Distribution Shifts and Monitoring”。<https://www.oreilly.com/library/view/designing-machine-learning/9781098107956/>
- Microsoft，“Model monitoring in production”，Azure Machine Learning 文档。<https://learn.microsoft.com/en-us/azure/machine-learning/concept-model-monitoring>
- Amazon Web Services，“Data and model quality monitoring with Amazon SageMaker Model Monitor”。<https://docs.aws.amazon.com/sagemaker/latest/dg/model-monitor.html>
