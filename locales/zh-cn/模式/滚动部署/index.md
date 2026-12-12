---
title: 滚动部署
slug: 滚动部署
category: devops
kind: pattern
summary: 每次替换一个服务的少数几个实例为新版本，在整个过程中让服务保持在线，并在新实例的健康检查失败时立即停止推出。
aliases:
  - 滚动更新
  - 滚动升级
  - Rolling Update
  - Rolling Upgrade
tags:
  - deployment
  - release-engineering
  - zero-downtime
  - kubernetes
related:
  - 蓝绿部署
  - 金丝雀发布
  - 健康端点监控
  - 不可变基础设施
  - 自动扩缩容
  - 部署流水线
  - 凤凰服务器
  - 功能开关
---
# 滚动部署

## 概要

滚动部署以小的批次升级一组完全相同的实例：从负载均衡器中取出几个，把它们替换为新版本，等待它们变得健康，把它们放回去，然后转到下一个批次。服务在整个过程中都保持可用，只需要很少的额外容量，甚至不需要。它是 Kubernetes 和大多数云实例组中默认的更新策略，这就是为什么许多团队从未选择过它，却在使用它。

## 别名

滚动更新（Rolling Update，Kubernetes 的术语）、滚动升级（Rolling Upgrade）。不要把它与[滚动发行](https://en.wikipedia.org/wiki/Rolling_release)相混淆，后者是一种软件分发模型，其中一个操作系统接收持续的更新，而不是有版本号的发行版本。

## 意图

在没有停机、也没有第二个完整环境的情况下部署一个新版本，方法是在替换数量有限的实例的同时，让大部分容量保持服务状态，并在新实例没有变得健康时自动地停下来。

## 问题

一家票务公司在一个负载均衡器之后的 40 个实例上运行它的预订 API。部署过去是这样进行的：停止所有的实例，安装新的构建，然后再次启动它们：一次五分钟的中断，团队把它安排在每个星期三的凌晨 3 点。随着业务扩展到其他时区，再也没有一个安静的时段了。团队考虑过[蓝绿部署](../蓝绿部署/)，但每一次发布（一天好几次）都把 40 个实例翻倍，超出了预算所能承受的范围，而他们所运行的平台已经知道如何一次替换一个批次的实例。

还有一个更隐蔽的问题。当旧的部署脚本在中途出错时（一个错误的配置值、一个缺失的环境变量），它会让每一个实例都处于停止状态。团队想要的是这样一个过程：它在少数几个实例上尝试新版本，注意到它们何时启动失败，然后停在那里，让 36 个旧实例仍然为预订提供服务。

## 背景与制约因素

- **可用性必须是连续的。** 没有维护窗口。
- **备用容量是有限的。** 你在一次部署期间负担得起几个额外的实例，而负担不起整个第二组机群。
- **混合的版本是不可避免的。** 在推出期间，旧的实例和新的实例并排为流量提供服务，所以它们必须彼此兼容、与客户端兼容，并且与共享的数据兼容。
- **正在处理中的工作很重要。** 一个正在被移除的实例可能正处于请求、长轮询或后台作业的中途。
- **失败应当让推出尽早停止。** 一个在启动时就崩溃的新版本绝不应当替换整个机群。
- **回滚是另一次推出。** 回退意味着把旧版本滚动覆盖到新版本之上，这需要的时间和原来的部署一样长。

## 解决方案

把机群看作负载均衡器之后的一组可以互换的实例，并增量地替换它。有两个参数决定了推出的形态：

- **最大不可用数**：一次可以有多少个实例停止服务。越低意味着在部署期间有越多的容量，推出也越慢。
- **最大超额数**：可以在期望数量之上额外创建多少个实例。超额让你可以在移除旧的实例之前添加新的实例，使容量保持在 100% 或更高，代价是一点额外的基础设施。

对于每一个批次，编排器启动新版本的实例（或者停止并升级旧的实例），等待它们通过它们的就绪检查，把它们添加到负载均衡器中，然后排空并移除旧的实例。如果新的实例没有在一个截止时间之内变为就绪，推出就会暂停或者反转，让大部分机群保留在旧版本上。

参与者有：

- **机群**：服务的完全相同的实例。
- **负载均衡器**：只把流量路由到已经注册并且就绪的实例。
- **编排器**：一个 Kubernetes Deployment 控制器、一个云实例组更新器，或者一个逐批次进行的流水线脚本。
- **就绪检查**：告诉负载均衡器和编排器一个实例何时可以接收流量（参见[健康端点监控](../健康端点监控/)）。
- **优雅关闭**：让一个即将离开的实例在退出之前完成正在处理中的工作。

与相邻的模式相比：[蓝绿部署](../蓝绿部署/)构建一个完整的第二环境，并一次性地进行切换，所以它需要更多的容量，却能即时回滚。[金丝雀发布](../金丝雀发布/)在新版本与旧版本进行对比评判期间，让一小部分流量保持在新版本上，所以节奏由证据决定。滚动部署的节奏只由实例的健康状况决定；它证明的是新版本能够启动并回应就绪探针，而不是它在负载之下行为正确。许多团队会在第一个批次之后添加一次暂停，把一次滚动更新变成一个粗糙的金丝雀。

## 结构

```mermaid
flowchart TB
    LB[Load balancer] --> O1[v1]
    LB --> O2[v1]
    LB --> O3[v1]
    LB --> N1[v2 ready]
    N2[v2 starting] -. readiness pending .-> LB
    O4[v1 draining] -. deregistered .-> LB
    Orchestrator[Orchestrator] -- start next batch --> N2
    Orchestrator -- drain and stop --> O4
```

这张图定格了推出过程中的一个时刻。三个旧的实例和一个新的实例在为流量提供服务。另一个新的实例正在启动，一旦它报告就绪，就会加入负载均衡器。一个旧的实例已经被注销，正在完成它正在处理中的请求，然后才会停止。编排器重复这个过程，直到没有旧的实例剩下，并在一个新的实例始终没有变为就绪时停下来。

## 示例

滚动部署的大部分内容都是在平台中配置的：在 Kubernetes 中，是一个带有 `strategy.type: RollingUpdate`、`maxSurge: 25%`、`maxUnavailable: 0`、一个就绪探针、`minReadySeconds` 和 `progressDeadlineSeconds` 的 Deployment。平台做不到的是让你的应用进行配合。下面的服务如实地报告就绪状态，并优雅地关闭，这正是把一次滚动更新从“大体上没问题”变成零丢弃请求的东西。

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

type Phase = "starting" | "ready" | "draining";
let phase: Phase = "starting";
let inFlight = 0;

async function initialize(): Promise<void> {
  await connectToDatabase();
  await loadVenueSeatMaps(); // large cache; serving before this is loaded means slow requests
  phase = "ready";
}

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  if (req.url === "/healthz/live") {
    res.writeHead(200).end("ok"); // process is alive; do not restart it
    return;
  }
  if (req.url === "/healthz/ready") {
    res.writeHead(phase === "ready" ? 200 : 503).end(phase);
    return;
  }
  inFlight++;
  try {
    await handleBookingRequest(req, res);
  } finally {
    inFlight--;
  }
});

server.keepAliveTimeout = 5_000;

async function shutdown(): Promise<void> {
  phase = "draining"; // readiness now fails, so the load balancer stops sending new requests
  // Endpoint removal propagates asynchronously; keep serving while it does.
  await new Promise((resolve) => setTimeout(resolve, 10_000));
  server.close(); // stop accepting connections
  server.closeIdleConnections();
  const deadline = Date.now() + 20_000;
  while (inFlight > 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await closeDatabase();
  process.exit(inFlight === 0 ? 0 : 1);
}

process.once("SIGTERM", () => void shutdown());
server.listen(8080, () => void initialize());

declare function connectToDatabase(): Promise<void>;
declare function closeDatabase(): Promise<void>;
declare function loadVenueSeatMaps(): Promise<void>;
declare function handleBookingRequest(req: IncomingMessage, res: ServerResponse): Promise<void>;
```

关闭之前的 10 秒等待是有意为之的。当 Kubernetes 终止一个 pod 时，它会大约同时发送 `SIGTERM` 并把 pod 从 Service 的端点中移除，但这次移除需要一点时间才能到达每一个负载均衡器和代理。一个立即停止接受连接的实例会丢弃那些已经在路上的请求。

在没有平台为你进行滚动的地方，例如一组虚拟机，编排器就是一个简短的程序。这个程序分批次地替换实例，从不低于最小健康数量，并在第一个失败的批次上停下来。

```typescript
interface Instance { id: string; version: string }

interface Fleet {
  list(): Promise<Instance[]>;
  launch(version: string, count: number): Promise<Instance[]>;
  terminate(id: string): Promise<void>;
}

interface LoadBalancer {
  register(id: string): Promise<void>;
  deregister(id: string, drainSeconds: number): Promise<void>; // resolves after draining
}

interface RolloutOptions {
  version: string;
  batchSize: number;          // acts as max surge: new instances launched before old ones go
  readyTimeoutMs: number;
  drainSeconds: number;
  pauseAfterFirstBatchMs: number;
  isReady: (instance: Instance) => Promise<boolean>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitUntilReady(instances: Instance[], opts: RolloutOptions): Promise<boolean> {
  const deadline = Date.now() + opts.readyTimeoutMs;
  while (Date.now() < deadline) {
    const states = await Promise.all(instances.map(opts.isReady));
    if (states.every(Boolean)) return true;
    await sleep(2_000);
  }
  return false;
}

export async function rollingDeploy(fleet: Fleet, lb: LoadBalancer, opts: RolloutOptions): Promise<void> {
  const old = (await fleet.list()).filter((i) => i.version !== opts.version);
  let batchNumber = 0;

  while (old.length > 0) {
    const batch = old.splice(0, opts.batchSize);
    const fresh = await fleet.launch(opts.version, batch.length);

    if (!(await waitUntilReady(fresh, opts))) {
      await Promise.all(fresh.map((i) => fleet.terminate(i.id)));
      throw new Error(`batch ${batchNumber + 1} never became ready; ${old.length + batch.length} old instances untouched`);
    }

    await Promise.all(fresh.map((i) => lb.register(i.id)));
    await Promise.all(batch.map((i) => lb.deregister(i.id, opts.drainSeconds)));
    await Promise.all(batch.map((i) => fleet.terminate(i.id)));

    batchNumber++;
    console.info(`batch ${batchNumber}: replaced ${batch.map((i) => i.id).join(", ")}`);
    if (batchNumber === 1 && opts.pauseAfterFirstBatchMs > 0) await sleep(opts.pauseAfterFirstBatchMs);
  }
}

// Usage
declare const vmFleet: Fleet;
declare const albTargets: LoadBalancer;

await rollingDeploy(vmFleet, albTargets, {
  version: "booking-api:7.3.0",
  batchSize: 4,
  readyTimeoutMs: 180_000,
  drainSeconds: 30,
  pauseAfterFirstBatchMs: 300_000, // five minutes to look at the first batch before continuing
  isReady: async (instance) => {
    const res = await fetch(`http://${instance.id}.internal:8080/healthz/ready`).catch(() => undefined);
    return res?.ok ?? false;
  },
});
```

在移除旧的实例之前启动新的实例，意味着容量永远不会降到 100% 以下，代价是在部署期间多出 `batchSize` 个额外的实例。启动全新的实例而不是原地升级旧的实例，遵循的是[不可变基础设施](../不可变基础设施/)：没有任何实例会处于升级只应用了一半的状态。

## 何时使用

- 你在一个负载均衡器之后运行着好几个完全相同的、无状态的实例，并且希望部署没有停机时间。
- 你负担不起为每一次发布准备一个第二完整环境。
- 旧版本和新版本可以安全地同时为流量提供服务。
- 你的平台已经提供了滚动更新，就像 Kubernetes Deployment 和云实例组那样。
- 你想要捕获的主要风险是启动失败：错误的配置、缺失的密钥、崩溃循环。

## 何时不使用

- 当两个版本无法共存时，例如对一个共享数据库模式或一种消息格式进行的、没有兼容期的破坏性修改。先进行扩展与收缩式的修改，或者使用一个带有协调切换的[蓝绿部署](../蓝绿部署/)。
- 当你需要即时回滚时。反转一次滚动部署就是另一次完整的推出。
- 当你需要根据经过度量的行为、而不仅仅是启动时的健康状况来限制暴露时。[金丝雀发布](../金丝雀发布/)在扩大范围之前会把新版本与旧版本进行对比评判。
- 对于一个实例或者少数几个实例，在那里任何一个批次都占容量的很大一部分。
- 对于集群中的有状态成员（数据库副本、共识节点），如果没有一个尊重法定人数和数据复制的流程。这些需要一种有顺序的、感知集群的升级。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有停机时间，只需要很少的额外容量，甚至不需要 | 在整个推出过程中，旧版本和新版本一起为流量提供服务 |
| 内置于常见的平台中；常常无需任何设置 | 回滚很慢：是另一次反向的滚动部署 |
| 当新的实例就绪检查失败时自动停止 | 就绪检查捕获的是启动失败，而不是细微的行为回归 |
| 批次的大小可以在速度与风险之间进行调节 | 用户可能会在会话中途在两个版本之间来回跳动 |
| 与不可变的实例和自动扩缩容自然地配合 | 在大型机群上推出时间很长；缓慢的启动会让这一点成倍放大 |

核心矛盾在于经济性与控制之间。滚动部署是在没有停机的情况下进行部署的最廉价的方式，但这种廉价来自于把生产机群重新用作试验场，这意味着混合的版本、缓慢的回滚，以及一个只知道实例是否启动了的健康信号。对于无状态服务的常规变化，接受它；而当发布带有更多风险时，在第一个批次之后添加一个暂停并验证的步骤，或者转向金丝雀。

## 实现要点

- **让就绪状态保持诚实。** 一个实例应当只在缓存已经预热、连接已经打开之后才报告就绪。不要让就绪状态依赖于下游服务；否则一个缓慢的依赖就会让每一次推出都停滞不前，并把健康的实例从服务中移除。
- **把存活性与就绪状态分离开来。** 存活性回答的是“这个进程应当被重启吗？”；就绪状态回答的是“它应当接收流量吗？”。混淆它们会在缓慢的启动过程中造成重启循环。
- **设定一个进度截止时间。** 在 Kubernetes 中，`progressDeadlineSeconds` 会把一次卡住的推出标记为失败，使流水线可以发出警报或撤销它。
- **在容量紧张时使用 `maxUnavailable: 0`。** 与超额结合使用，它能在整个过程中保持完整的容量。
- **尊重中断预算。** 一个 PodDisruptionBudget 会限制在推出期间发生的自愿驱逐，例如节点排空。
- **为混合的版本做好规划。** 每一个 API、模式和消息的变化都必须在 N 和 N-1 同时运行的情况下工作。把新的字段作为可选字段交付，读取旧的和新的格式，并在之后移除旧的路径（参见[功能开关](../功能开关/)，以把行为的变化与部署分离开来）。
- **在推出期间注意[自动扩缩容](../自动扩缩容/)。** 一次在部署中途发生的扩容事件可能会启动任何一个版本的实例，这取决于平台；要知道是哪一个。

## 已知应用

- Kubernetes Deployment 默认使用 RollingUpdate 策略，由 `maxSurge` 和 `maxUnavailable` 控制。
- Google Cloud 托管实例组和 AWS Auto Scaling 的实例刷新会对虚拟机进行滚动替换。
- AWS Elastic Beanstalk 提供了滚动部署策略和带额外批次的滚动部署策略。
- AWS CodeDeploy 的原地部署使用诸如一次一个和一次一半之类的配置。

## 相关模式

- [蓝绿部署](../蓝绿部署/)：一个完整的第二环境和一次即时的切换，以容量换取快速的回滚。
- [金丝雀发布](../金丝雀发布/)：暴露经过度量的一部分流量，并根据指标比较进行推进。
- [健康端点监控](../健康端点监控/)：提供决定推出节奏的就绪信号。
- [不可变基础设施](../不可变基础设施/)：替换实例，而不是原地升级它们。
- [凤凰服务器](../凤凰服务器/)：定期从零开始重建服务器，而滚动替换让这件事变成了例行公事。
- [自动扩缩容](../自动扩缩容/)：共享同样的实例组机制，并与推出过程相互作用。
- [部署流水线](../部署流水线/)：触发并监控推出过程。
- [功能开关](../功能开关/)：把行为的变化与推出过程解耦，使混合的版本表现得一致。

## 参考文献与延伸阅读

- Kubernetes 文档，“Deployments”，包括滚动更新策略、`maxSurge` 和 `maxUnavailable`。<https://kubernetes.io/docs/concepts/workloads/controllers/deployment/>
- Kubernetes 文档，“Performing a Rolling Update”。<https://kubernetes.io/docs/tutorials/kubernetes-basics/update/update-intro/>
- Kubernetes 文档，“Configure Liveness, Readiness and Startup Probes”。<https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Kubernetes 文档，“Disruptions”。<https://kubernetes.io/docs/concepts/workloads/pods/disruptions/>
- Google Cloud 文档，“Automatically apply VM configuration updates in a MIG”。<https://cloud.google.com/compute/docs/instance-groups/rolling-out-updates-to-managed-instance-groups>
- AWS Elastic Beanstalk 文档，“Deployment policies and settings”。<https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/using-features.rolling-version-deploy.html>
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。<https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Kief Morris，*Infrastructure as Code*，第 2 版，O'Reilly，2020 年。涵盖了替换服务器以及零停机变更的模式。
