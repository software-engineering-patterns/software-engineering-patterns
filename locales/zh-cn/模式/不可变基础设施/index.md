---
title: 不可变基础设施
slug: 不可变基础设施
category: devops
kind: pattern
summary: 永远不要修改一台正在运行的服务器；为每一次变化构建一个新的、经过测试的镜像，并用由它启动的服务器替换旧的服务器。
aliases:
  - 不可变服务器
  - 不可变部署
  - Immutable Server
  - Immutable Deployment
tags:
  - devops
  - deployment
  - cloud
  - reliability
related:
  - 基础设施即代码
  - 凤凰服务器
  - 一次构建-多次部署
  - 蓝绿部署
  - 滚动部署
  - 雪花服务器
  - 不可变对象
  - gitops
---
# 不可变基础设施

## 概要

使用不可变基础设施时，一台服务器在启动之后永远不会被修改。每一次变化，无论是一个新的应用版本、一个操作系统补丁，还是一次配置调整，都会产生一个新的机器镜像，它经过测试，然后通过启动全新的服务器并销毁旧的服务器的方式推出。一台正在运行的服务器的内容，在它的整个生命周期中都恰恰就是它的镜像所说的那样。

## 别名

不可变服务器（Immutable Server），这是 Kief Morris 在 2013 年在 martinfowler.com 上使用的名称（他把创造这个名称的功劳归于 Ben Butler-Cole）。也称为不可变部署，而在容器环境中，简单地说就是“重新构建镜像，重新部署 pod”。

## 意图

通过让服务器镜像成为变化的单元，消除配置偏离和未经测试的原地变化，使在生产环境中运行的恰恰就是被构建和测试过的东西。

## 问题

一个支付团队在一个负载均衡器之后运行着二十台虚拟机。部署使用一个配置管理工具，它连接到每一台机器，升级软件包，复制新的应用构建，然后重启服务。大多数日子里，这都能正常工作。

然后，在某一个星期二，软件包镜像站点在运行到一半时超时了。十二台机器有了新的 OpenSSL 库，八台还是旧的。这十二台中有三台未能重启服务，因为一个依赖的安装后脚本提示需要输入。工具报告部分成功。在接下来的一个小时里，机群是一个没有任何测试环境曾经运行过的版本混合体，而顾客看到了只在某些主机上才会出现的、间歇性的 TLS 握手错误。

即使是在好的日子里，每一台机器也都有着细微的差别。每一台都运行过一个不同的更新序列，在 `/tmp` 中有一组不同的遗留文件，并且有一个大小不同的日志目录。一位工程师曾经通过在两台主机上删除文件、在一台主机上调整一个内核参数，修复了一次磁盘已满的事故。这些都不在配置代码中。几个月下来，机群逐渐偏离成一组[雪花服务器](../雪花服务器/)，而原地更新变得更加冒险，恰恰是因为没有人知道它们所应用的起始状态。

## 背景与制约因素

- **原地变化从一个未知的状态开始。** 一个更新脚本在一台干净的机器上经过测试，然后在一台有着几个月历史的机器上运行。
- **部分失败是困难的情况。** 一次在中途失败的更新会让一台机器处于一种既不是旧的、也不是新的状态。
- **资源配置既廉价又快速。** 在云平台和容器编排器上，启动一个新的实例需要几秒钟到几分钟。
- **回滚应当是微不足道的。** 撤销一次原地变化意味着运行另一次原地变化；撤销一次替换则意味着指向上一个镜像。
- **有些东西必须持久保存。** 数据库、上传的文件和日志的寿命比任何一台服务器都长。
- **调试的习惯会产生抵触。** 工程师们习惯于登录进去并实时地修复问题，而凌晨 3 点的一次中断会让这种做法变得很有诱惑力。

## 解决方案

把服务器镜像当作一个构建产物。当一台服务器的任何方面需要改变时，修改它的定义，从零开始构建一个新的镜像，测试那个镜像，并通过启动新的实例和让旧的实例退役来部署它。正在运行的服务器不接收任何软件包升级、配置推送和手工编辑。如果有什么不对，你就修复定义，然后推出另一个镜像。

这迫使你把一台服务器*是*什么与它*持有*什么清晰地分离开来。任何必须在替换之后继续存在的东西（应用数据、用户上传的文件、日志、指标）都流向外部服务：托管数据库、对象存储、日志聚合。任何因环境而异的东西都在启动时通过[外部化配置](../外部化配置/)注入，使同一个镜像可以在每一个地方运行，正如[一次构建，多次部署](../一次构建-多次部署/)所要求的那样。服务器本身变成了一次性的。

参与者有：

- **镜像定义**：描述如何构建镜像的代码（一个 Packer 模板、一个 Dockerfile、一个镜像构建器配方），保存在版本控制中。
- **镜像构建器**：产生一个有版本的、具有唯一标识的镜像（一个机器镜像 ID 或一个容器镜像摘要）。
- **镜像仓库**：存储镜像以及它们的测试结果，使部署可以拒绝任何未经测试的东西。
- **机群管理器**：一个自动扩缩容组、一个托管实例组，或者一个从给定的镜像启动实例的容器编排器。
- **推出控制器**：启动新的实例，等待它们变得健康，转移流量，并终止旧的实例。
- **外部状态存储**：寿命比实例更长的数据库、对象存储和日志流水线。

## 结构

```mermaid
flowchart LR
    Def[Image definition in Git] --> Build[Image builder]
    Build --> Img[Image v42]
    Img --> Test[Automated tests]
    Test -->|passed| Reg[(Image registry)]
    Reg --> Roll[Rollout controller]
    Roll -->|start| New[Instances from v42]
    Roll -->|drain and terminate| Old[Instances from v41]
    LB[Load balancer] --> New
    New --> Data[(External data stores)]
    Old --> Data
```

对镜像定义的一次修改会触发一次构建。产生的镜像经过测试，并被记录在仓库中。推出控制器从新的镜像启动实例，等待它们通过健康检查，把流量转移到它们上面，然后排空并终止来自旧镜像的实例。数据位于实例之外，所以哪一代实例都不拥有它。回滚意味着用上一个镜像 ID 运行同样的推出过程。

## 示例

基础设施本身（镜像构建、自动扩缩容组）是用诸如 Packer 之类的工具以及一个[基础设施即代码](../基础设施即代码/)定义来配置的。下面的 TypeScript 是一个部署作业所运行的推出控制器。它拒绝未经测试的镜像，在不修改任何正在运行的实例的情况下替换一个机群，并通过干脆不完成切换来进行回滚。

```typescript
export interface ImageRecord {
  imageId: string;          // for example "ami-0a1b2c3d" or "sha256:..."
  sourceCommit: string;
  builtAt: Date;
  testsPassed: boolean;
}

export interface InstanceGroup {
  groupId: string;
  imageId: string;
  instanceIds: string[];
}

export interface ImageRegistry {
  find(imageId: string): Promise<ImageRecord | undefined>;
}

export interface Fleet {
  current(service: string): Promise<InstanceGroup | undefined>;
  launchGroup(service: string, imageId: string, size: number): Promise<InstanceGroup>;
  waitUntilHealthy(group: InstanceGroup, timeoutMs: number): Promise<boolean>;
  routeTraffic(service: string, groupId: string): Promise<void>;
  drainAndTerminate(group: InstanceGroup): Promise<void>;
}

export class UntestedImageError extends Error {
  constructor(imageId: string) {
    super(`Image ${imageId} has no passing test record; refusing to deploy`);
    this.name = "UntestedImageError";
  }
}

export type RolloutResult =
  | { outcome: "replaced"; previousImageId?: string; newGroupId: string }
  | { outcome: "unchanged"; reason: string }
  | { outcome: "aborted"; reason: string };

export async function rollOut(
  service: string,
  imageId: string,
  size: number,
  deps: { registry: ImageRegistry; fleet: Fleet; log: (msg: string) => void },
): Promise<RolloutResult> {
  const { registry, fleet, log } = deps;

  const image = await registry.find(imageId);
  if (!image?.testsPassed) throw new UntestedImageError(imageId);

  const old = await fleet.current(service);
  if (old?.imageId === imageId) return { outcome: "unchanged", reason: "already running this image" };

  // Never touch the old instances: build a complete new generation beside them.
  const next = await fleet.launchGroup(service, imageId, size);
  log(`${service}: launched ${next.instanceIds.length} instances from ${imageId}`);

  const healthy = await fleet.waitUntilHealthy(next, 10 * 60_000);
  if (!healthy) {
    // The old generation is still serving; discarding the new one is the rollback.
    await fleet.drainAndTerminate(next);
    return { outcome: "aborted", reason: `${imageId} failed health checks` };
  }

  await fleet.routeTraffic(service, next.groupId);
  log(`${service}: traffic now on ${next.groupId}`);

  if (old) await fleet.drainAndTerminate(old);
  return { outcome: "replaced", previousImageId: old?.imageId, newGroupId: next.groupId };
}
```

一个安全补丁使用的路径与一次功能发布完全相同。流水线用打过补丁的基础镜像重新构建镜像，运行测试，然后调用控制器：

```typescript
const result = await rollOut("payments-api", "ami-0f3e9c1d2b7a64e58", 20, {
  registry: imageRegistry,
  fleet: autoscalingFleet,
  log: (msg) => console.info(msg),
});

if (result.outcome === "aborted") {
  await notifyOnCall(`payments-api rollout aborted: ${result.reason}`);
  process.exitCode = 1;
}

declare const imageRegistry: ImageRegistry;
declare const autoscalingFleet: Fleet;
declare function notifyOnCall(message: string): Promise<void>;
```

注意缺少了什么：在任何地方都没有“更新软件包”或“复制文件”的步骤。仅有的动作就是启动、路由和终止。

## 何时使用

- 你的平台可以从镜像快速地启动新的实例：云虚拟机、容器或无服务器函数。
- 你在一个负载均衡器之后运行着由可以互换的、无状态的应用服务器组成的机群。
- 你曾经吃过部分部署、主机之间的版本偏差，或者服务器之间无法解释的差异的苦头。
- 你希望回滚既快速又平淡无奇：重新部署上一个镜像。
- 安全方面要求有一份清晰的清单，准确地列出什么软件在哪里运行。

## 何时不使用

- 对于有状态的单实例系统，例如一个自行管理的数据库主节点，在那里每一次替换都意味着一次数据迁移或故障转移。把不可变性应用于无状态的层，并小心地管理有状态的层。
- 当镜像需要几个小时才能构建和测试完成，而你一天需要许多次紧急修复时；先修复流水线，否则原地打补丁的压力会占上风。
- 在资源配置很慢的物理硬件上，在那里替换一台机器需要好几天。在那里使用[配置同步](https://martinfowler.com/bliki/ConfigurationSynchronization.html)（Configuration Synchronization），并改为定期地进行重建。
- 当应用把重要的状态保存在本地磁盘上，并且还无法把它外部化时。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有偏离：每一个实例都与它的镜像完全匹配 | 每一次变化，无论多么小，都需要一次完整的镜像构建和推出 |
| 部分失败会让旧的那一代继续提供服务 | 需要把所有的状态、日志和配置都外部化 |
| 回滚就是重新部署上一个镜像 | 镜像存储和构建流水线要耗费时间和金钱 |
| 镜像是经过测试的产物，所以生产环境运行的就是经过测试的东西 | 实时调试更难了；你不能简单地登录进去进行修复 |
| 关于什么在哪里运行，有一份清晰的清单和来源记录 | 长期连接和缓存会在每一次替换时丢失 |

核心矛盾在于直接修复的速度与经过测试的替换的安全性之间。在一台正在运行的服务器上编辑一个配置文件只需要一分钟；构建、测试和推出一个镜像则可能需要二十分钟。不可变基础设施押注的是，这条二十分钟的路径每一次都是值得的，因为它消除了一整类“在这台主机上可以工作，在那台上却不行”的失败。只有当镜像流水线既快速又可靠时，这个赌注才会有回报。如果它很慢，人们就会想办法原地打补丁，而你会同时承担两种方法的成本，却得不到任何一种方法的好处。

## 实现要点

- **把门锁上。** 在生产实例上禁用或审计交互式登录。允许在紧急情况下为了诊断而进行访问，并把任何有人登录过的实例视为已被污染：在之后替换它。
- **让镜像构建得很快。** 对它们进行分层：一个带有操作系统和安全加固的基础镜像，每周重新构建；在它之上的一个应用镜像，在每一次提交时重新构建。
- **在启动时注入配置。** 环境变量、一个配置服务或者挂载的文件，让一个镜像对每一个环境都有效。
- **选择一种推出策略。** 示例交换的是整个组，这是一次[蓝绿部署](../蓝绿部署/)。分批次地替换实例则是一次[滚动部署](../滚动部署/)。两者都适合不可变基础设施。
- **把日志送出机器。** 如果一份日志只存在于一个实例上，它就会随着实例一起消失。
- **把旧的镜像保留一段时间。** 保留足够多的之前的镜像以便回滚，并对其余的进行垃圾回收。
- **不要把它与凤凰服务器相混淆。** [凤凰服务器](../凤凰服务器/)按照一个时间表重建服务器，以清除偏离；不可变基础设施则从一开始就禁止偏离。它们可以很好地配合使用：同时也会被定期回收的不可变服务器，可以在不等待应用发布的情况下获得基础镜像的补丁。
- **代码层面的近亲。** [不可变对象](../不可变对象/)把同样的思想应用于程序中的值：替换，而不是修改。

## 已知应用

- 部署在 Kubernetes 上的 Docker 容器默认就遵循这种模型：对一个 pod 的镜像的修改会创建新的 pod，并终止旧的 pod。
- Netflix 为每一次应用发布构建 Amazon 机器镜像，并把它们部署为新的自动扩缩容组，这种方法后来体现在它的 Spinnaker 交付平台中。
- HashiCorp Packer 从一个单一的模板为许多个云构建机器镜像。
- AWS EC2 Auto Scaling 的实例刷新会用从一个更新后的启动模板启动的实例来替换一个组中的实例。
- 诸如 Bottlerocket 和 Flatcar Container Linux 之类的容器优化操作系统作为只读的、基于镜像的系统交付，通过替换整个镜像来进行更新。

## 相关模式

- [基础设施即代码](../基础设施即代码/)：定义镜像和机群；不可变性则决定它们会被替换，而不是被编辑。
- [凤凰服务器](../凤凰服务器/)：定期重建；是对完全不进行修改的补充，也比它更弱。
- [一次构建，多次部署](../一次构建-多次部署/)：应用于应用构建的、同样的产物推进纪律。
- [蓝绿部署](../蓝绿部署/)和[滚动部署](../滚动部署/)：用下一代替换上一代的推出策略。
- [雪花服务器](../雪花服务器/)：它所防止的那种反模式。
- [GitOps](../gitops/)：声明应当运行哪一个镜像版本的一种常见方式。
- [不可变对象](../不可变对象/)：在程序值的层面上的同一个原则。

## 参考文献与延伸阅读

- Kief Morris，“ImmutableServer”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler，“PhoenixServer”，martinfowler.com，2012 年。<https://martinfowler.com/bliki/PhoenixServer.html>
- Martin Fowler，“ConfigurationSynchronization”，martinfowler.com，2012 年。<https://martinfowler.com/bliki/ConfigurationSynchronization.html>
- Kief Morris，*Infrastructure as Code: Dynamic Systems for the Cloud Age*，第 2 版，O'Reilly Media，2020 年。
- Chad Fowler，“Trash Your Servers and Burn Your Code: Immutable Infrastructure and Disposable Components”，博客文章，2013 年。一篇支持这种方法的、早期的、被广泛引用的论述。
- Jez Humble 和 David Farley，*Continuous Delivery*，Addison-Wesley，2010 年。<https://martinfowler.com/books/continuousDelivery.html>
- HashiCorp，Packer 文档。<https://developer.hashicorp.com/packer/docs>
- AWS，“Use an instance refresh to update instances in an Auto Scaling group”，Amazon EC2 Auto Scaling User Guide。<https://docs.aws.amazon.com/autoscaling/ec2/userguide/asg-instance-refresh.html>
