---
title: GitOps
slug: gitops
category: devops
kind: pattern
summary: 把一个系统的声明式期望状态保存在 Git 中，并让软件代理持续地拉取它，使正在运行的系统与之协调一致。
aliases:
  - 通过拉取请求进行运维
  - Operations by Pull Request
tags:
  - devops
  - deployment
  - kubernetes
  - automation
related:
  - 基础设施即代码
  - 策略即代码
  - 不可变基础设施
  - 一次构建-多次部署
  - 部署流水线
  - 持续部署
  - 审计跟踪
  - 基于主干的开发
---
# GitOps

## 概要

GitOps 是一种运作模型，在这种模型中，一个 Git 仓库保存着一个系统完整的、声明式的期望状态，而运行在目标环境之内的代理会持续地拉取这个状态，并让正在运行的系统朝着它进行协调。你通过合并一个提交来修改生产环境，并通过回退一个提交来进行回滚。Git 与现实之间的任何差异都会被检测到，并且在默认情况下会被纠正。

## 别名

通过拉取请求进行运维（operations by pull request），这是 Weaveworks 在 2017 年引入这个术语时使用的短语。工具有时会把这种机制描述为“基于拉取的部署”或“持续协调”。

## 意图

让 Git 成为关于应当运行什么的唯一事实来源，让每一次变化都可以被审查和回退，并让正在运行的系统自动地在那个事实上保持收敛，而无需授予部署流水线对生产环境的直接写入权限。

## 问题

一个平台团队运营着十几个 [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes) 集群。应用团队通过一条在每一次构建的末尾运行 `kubectl apply` 的 CI 流水线进行部署。因此，流水线持有每一个集群的管理员凭据，存储在 CI 系统中。一位在调试一次事故的工程师手工缩减了一个部署的规模，却忘了把它恢复回去。另一位直接给一个 ConfigMap 打了补丁，以测试一个修复。第三位“只是为了试一试”，从一个功能分支针对预发布环境运行了一条流水线。

一周之后，没有人能有把握地说出生产环境中运行的是什么，以及为什么。流水线日志显示了应用过什么，却没有显示从那以后发生了什么变化。把仓库中的清单与集群进行比较，会显示出几十处差异，有些是有意的，有些是意外的。当一个集群在一次失败的升级之后必须被重新构建时，团队意识到，仓库并不是对它的一个可靠描述。

这里有两个相互交织的问题。事实的来源是模糊的，因为仓库、流水线历史和集群三者互不一致。而部署是基于推送的，所以在推送之后，当系统发生偏离时，没有任何东西会注意到。

## 背景与制约因素

- **声明式的平台需要一个声明式的工作流。** 诸如 Kubernetes 之类的编排器已经在让资源朝着一个声明的规格进行协调；这些声明只是需要一个权威的归宿。
- **Git 已经提供了审查、历史和作者信息。** 拉取请求、签名的提交和分支保护是控制变化的成熟工具。
- **CI 中的凭据是一个巨大的攻击面。** 一条可以推送到每一个集群的流水线，如果被攻破，就可以摧毁每一个集群。
- **偏离会发生。** 人和其他工具会修改正在运行的系统；一次性的推送永远不会注意到。
- **回滚必须快速而明确。** 在一次事故中，人们需要一种被充分理解的回退方式。
- **并不是所有东西都属于 Git。** 密钥、生成的值和运行时数据需要单独处理。

## 解决方案

以声明式的方式描述整个期望状态，并把它存储在 Git 中。在每一个目标环境之内或旁边运行一个代理（常常被称为运算符或控制器）。代理从 Git 拉取期望状态，观察实际状态，计算出差异，并应用变化，直到实际状态与期望状态相匹配。它在每一次新的提交时以及按照一个定时器重复这个过程，所以手工的变化会被回退，或者至少会被报告出来。

OpenGitOps 项目（隶属于云原生计算基金会）把这归纳为四条原则：期望状态是**声明式的**；它是**有版本的、不可变的**，带有完整的历史；它由软件代理**自动拉取**；并且它被**持续地协调**，由代理观察实际状态并应用期望状态。

CI 流水线的角色缩小了。它构建和测试产物，然后向配置仓库提议一个变化，通常是更新一个镜像摘要。合并那个变化就是部署。流水线从不触碰集群。

参与者有：

- **配置仓库**：保存清单、Helm 值、Kustomize 覆盖层或其他声明的 Git 仓库，通常每一个环境一个目录。
- **协调代理**：运行在环境之中，拉取期望状态，计算差异，进行应用，并报告状态。Argo CD 和 Flux 是常见的例子。
- **目标系统**：暴露当前状态并接受声明式更新的集群或平台。
- **CI 流水线**：构建和发布产物，并开立拉取请求来更新配置仓库。
- **审查者和策略**：在合并之前批准变化的人和自动化检查，例如[策略即代码](../策略即代码/)。

## 结构

```mermaid
flowchart LR
    Dev[Engineer] -->|pull request| Config[(Config repo in Git)]
    CI[CI pipeline] -->|PR: bump image digest| Config
    CI --> Registry[(Artifact registry)]
    subgraph Cluster[Target environment]
        Agent[Reconciliation agent] -->|apply diff| Live[Running resources]
        Live -->|actual state| Agent
    end
    Agent -->|pull desired state| Config
    Live -->|pull images| Registry
    Agent -->|sync status| Config
```

注意指向集群的箭头的方向：外部没有任何东西推送进来。代理从 Git 拉取，而运行时从仓库拉取镜像。CI 只写入 Git 和镜像仓库。这种反转就是 GitOps 在安全方面的论据：修改生产环境的凭据位于生产环境之内，由一个唯一的指令是“与这个提交相匹配”的代理持有。

## 示例

下面的 TypeScript 是一个刻意写得很小的协调代理，用来展示诸如 Argo CD 和 Flux 之类的工具以深入得多的方式实现的那种机制。它按照一个时间间隔运行，解析出环境分支上的最新提交，通过内容哈希比较期望的资源和正在运行的资源，应用差异，修剪那些已经从 Git 中移除的资源，并报告偏离。

```typescript
import { createHash } from "node:crypto";

export interface Resource {
  kind: string;
  name: string;
  spec: Record<string, unknown>;
}

export interface DesiredStateSource {
  headCommit(branch: string): Promise<string>;
  resourcesAt(commit: string, path: string): Promise<Resource[]>;
}

export interface Cluster {
  list(managedBy: string): Promise<Resource[]>;
  apply(resource: Resource, managedBy: string): Promise<void>;
  remove(resource: Resource): Promise<void>;
}

export interface SyncReport {
  commit: string;
  applied: string[];
  pruned: string[];
  driftCorrected: string[];
  inSync: boolean;
}

const keyOf = (r: Resource) => `${r.kind}/${r.name}`;

// Stable hash: sort keys so field order in YAML does not count as drift.
function digest(spec: unknown): string {
  const canonical = JSON.stringify(spec, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
  return createHash("sha256").update(canonical).digest("hex");
}

export class Reconciler {
  private lastSyncedCommit?: string;

  constructor(
    private readonly source: DesiredStateSource,
    private readonly cluster: Cluster,
    private readonly opts: { branch: string; path: string; appName: string; prune: boolean },
  ) {}

  async reconcile(): Promise<SyncReport> {
    const commit = await this.source.headCommit(this.opts.branch);
    const desired = new Map((await this.source.resourcesAt(commit, this.opts.path)).map((r) => [keyOf(r), r]));
    const live = new Map((await this.cluster.list(this.opts.appName)).map((r) => [keyOf(r), r]));

    const applied: string[] = [];
    const driftCorrected: string[] = [];
    for (const [key, want] of desired) {
      const have = live.get(key);
      if (have && digest(have.spec) === digest(want.spec)) continue;
      await this.cluster.apply(want, this.opts.appName);
      // A difference with no new commit means someone changed the live system.
      (have && commit === this.lastSyncedCommit ? driftCorrected : applied).push(key);
    }

    const pruned: string[] = [];
    if (this.opts.prune) {
      for (const [key, have] of live) {
        if (!desired.has(key)) {
          await this.cluster.remove(have);
          pruned.push(key);
        }
      }
    }

    this.lastSyncedCommit = commit;
    return { commit, applied, pruned, driftCorrected, inSync: true };
  }
}
```

代理运行在集群之内，其凭据的范围仅限于它自己的命名空间。CI 永远看不到它们。

```typescript
const reconciler = new Reconciler(gitSource, inClusterApi, {
  branch: "main",
  path: "environments/production/checkout",
  appName: "checkout",
  prune: true,
});

async function loop(): Promise<never> {
  for (;;) {
    try {
      const report = await reconciler.reconcile();
      if (report.driftCorrected.length > 0) {
        await alert(`checkout: reverted manual changes to ${report.driftCorrected.join(", ")}`);
      }
      console.info(JSON.stringify({ event: "gitops.sync", ...report }));
    } catch (error) {
      console.error(JSON.stringify({ event: "gitops.sync_failed", error: String(error) }));
    }
    await new Promise((resolve) => setTimeout(resolve, 60_000));
  }
}

void loop();

declare const gitSource: DesiredStateSource;
declare const inClusterApi: Cluster;
declare function alert(message: string): Promise<void>;
```

现在，一次发布看起来是这样的：CI 构建 `checkout` 并推送镜像，然后开立一个拉取请求，把 `environments/staging/checkout/deployment.yaml` 修改为新的镜像摘要。在审查并合并之后，预发布环境的代理会在一分钟之内应用它。推进到生产环境是第二个拉取请求，它把同一个摘要复制到生产目录中。回滚就是 `git revert`。

## 何时使用

- 你的平台接受声明式的配置并报告当前状态，就像 Kubernetes 和大多数云控制平面那样。
- 你希望有一份单一的、可审查的、可回退的记录，说明每一个环境中运行着什么。
- 你管理着许多个集群或环境，并且需要它们在没有针对每一个目标的流水线的情况下收敛。
- 你希望从 CI 系统中移除生产环境的凭据。
- 由手工变化造成的偏离曾经引发过事故，而你希望它被自动地检测和纠正。

## 何时不使用

- 当目标系统只能以命令式的方式操作，无法读取当前状态或以声明式的方式应用时；你最终会编写一个脆弱的转换层。
- 对于必须在运行时计算或者不断变化的东西（自动扩缩容器的副本数量、生成的密码）。把这些字段排除在协调之外，或者在别处管理它们。
- 对于数据库模式迁移和其他有顺序的、单向的操作。协调循环假定变化是幂等的、收敛的；迁移需要一个有顺序的工具，常常结合[扩展与收缩](../扩展与收缩/)。
- 当你的团队还无法让 Git 保持健康时：长期存在的分支、未经审查的合并以及历史中的密钥都会破坏整个模型。
- 对于一台主机上的一个小型服务，在那里代理和仓库布局的成本超过了它们所节省的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| Git 历史是每一次变化的一份完整的、可归属的记录 | Git 中的期望状态只和它周围的审查流程一样好 |
| 回滚就是 `git revert` | 密钥需要额外的机制（密封的或外部的密钥） |
| 偏离会被持续地检测和纠正 | 自动纠正可能会与合理的紧急变化相冲突 |
| CI 不再需要生产环境的凭据 | 跨越许多个环境的仓库结构会变得复杂 |
| 同一个机制可以管理任意数量的集群 | 反馈是异步的；“已合并”并不等同于“健康” |

核心矛盾在于控制与即时性之间。GitOps 坚持每一个变化都要经过 Git，这给了你审查、历史和收敛，却会拖慢那个想在一次事故中立即修改一个值的工程师。大多数团队的处理方式是允许一条有文档记载的紧急通道：为一个应用暂停协调，进行紧急变化，然后把它提交到 Git 并恢复协调。如果紧急通道变成了常规做法，你就又回到了一个模糊的事实来源。

## 实现要点

- **把应用代码与配置分离开来。** 一个专门的配置仓库，或者一个清晰分离的目录，能让部署历史保持可读，并让你可以授予不同的权限。
- **按摘要锁定。** 按照不可变的摘要而不是诸如 `latest` 之类可变的标签来引用容器镜像，使提交能够完全决定运行的是什么。这与[一次构建-多次部署](../一次构建-多次部署/)自然地搭配在一起。
- **通过拉取请求进行推进。** 把环境建模为目录或覆盖层，并通过把一个版本从一个环境复制到下一个环境来进行推进。避免长期存在的每个环境一个的分支，它们会相互偏离；[基于主干的开发](../基于主干的开发/)也适用于配置。
- **单独处理密钥。** 在 Git 中存储加密的密钥，或者引用一个外部存储；参见[密钥管理](../密钥管理/)。
- **报告健康状况，而不仅仅是同步状态。** 一个资源可能与 Git 相匹配，却仍然处于崩溃循环之中。好的代理会同时报告同步状态和健康状况。
- **忽略由其他方拥有的字段。** 自动扩缩容器、准入 webhook 和控制器也会写入字段；配置代理去忽略它们，否则它会来回摆动。
- **在合并之前进行验证。** 在拉取请求中运行模式验证、策略检查和渲染后的差异比较，因为合并就是部署。
- **了解 GitOps 所处的位置。** [基础设施即代码](../基础设施即代码/)是用代码定义基础设施这一更广泛的思想；GitOps 是它的一种运作模型，由“Git 作为事实来源”和“基于拉取的持续协调”来定义。一条在合并时运行 `terraform apply` 的流水线是带有 Git 工作流的 IaC，但没有持续协调，它就不符合 OpenGitOps 的原则。

## 已知应用

- Argo CD，一个 CNCF 毕业项目，从 Git 协调 Kubernetes 应用，并显示同步状态和健康状况。
- Flux，同样是一个 CNCF 毕业项目，为 Kubernetes 提供 GitOps 控制器，起源于 Weaveworks。
- Weaveworks 在 2017 年创造了这个术语，用来描述它如何运营自己基于 Kubernetes 的服务。
- Kubernetes 控制器本身就在单个资源的层面上遵循同样的“观察、比较差异、行动”循环。

## 相关模式

- [基础设施即代码](../基础设施即代码/)：基础；GitOps 增加了 Git 作为权威，以及基于拉取的持续协调。
- [策略即代码](../策略即代码/)：针对拉取请求的自动化检查和准入控制，把糟糕的变化挡在 Git 和集群之外。
- [不可变基础设施](../不可变基础设施/)：GitOps 声明应当运行哪一个不可变的产物；平台进行替换，而不是编辑。
- [一次构建-多次部署](../一次构建-多次部署/)：通过拉取请求进行的推进让一个产物摘要在各个环境之间移动。
- [部署流水线](../部署流水线/)：在 GitOps 中，流水线终止于一个提交，而不是一条部署命令。
- [持续部署](../持续部署/)：GitOps 是让最后一步自动化的一种方式。
- [审计跟踪](../审计跟踪/)：Git 历史为运维变化提供了一份审计跟踪。

## 参考文献与延伸阅读

- OpenGitOps，“GitOps Principles v1.0.0”，Cloud Native Computing Foundation。<https://opengitops.dev/>
- Alexis Richardson，“GitOps: Operations by Pull Request”，Weaveworks 博客，2017 年。引入这个术语的那篇文章。
- Billy Yuen、Alexander Matyushentsev、Todd Ekenstam 和 Jesse Suen，*GitOps and Kubernetes: Continuous Deployment with Argo CD, Jenkins X, and Flux*，Manning，2021 年。<https://www.manning.com/books/gitops-and-kubernetes>
- Argo CD 文档。<https://argo-cd.readthedocs.io/en/stable/>
- Flux 文档。<https://fluxcd.io/>
- Kubernetes 文档，“Controllers”。<https://kubernetes.io/docs/concepts/architecture/controller/>
- Kief Morris，*Infrastructure as Code: Dynamic Systems for the Cloud Age*，第 2 版，O'Reilly Media，2020 年。
- Wikipedia，“GitOps”。<https://en.wikipedia.org/wiki/GitOps>
