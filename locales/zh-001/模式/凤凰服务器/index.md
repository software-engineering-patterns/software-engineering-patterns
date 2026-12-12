---
title: 凤凰服务器
slug: 凤凰服务器
category: devops
kind: pattern
summary: 定期地销毁服务器，并根据它们的定义重新构建它们，使偏离被清除，而重新构建的能力被持续地证明。
aliases:
  - 凤凰
  - 服务器回收
  - Phoenix
  - Server Recycling
tags:
  - devops
  - configuration-management
  - reliability
  - security
related:
  - 不可变基础设施
  - 基础设施即代码
  - 雪花服务器
  - 混沌工程
  - 自动扩缩容
  - 滚动部署
  - 健康端点监控
  - 演练日
---
# 凤凰服务器

## 概要

凤凰服务器是这样一种服务器：它会例行地被烧毁，并根据它的源定义从零开始重新构建，而且是按照一个时间表进行的，而不仅仅是在出问题的时候。重新构建会清除自上一次重新构建以来悄悄混进来的每一个未被记录的变化，而经常这样做则证明了你仍然能够重新构建。这个名称来自那只从自己的灰烬中重生的神鸟。

## 别名

凤凰（Phoenix）、服务器回收（server recycling）或实例轮换（instance rotation）。云提供商把它作为一个“最大实例寿命”或“节点自动升级”设置来提供。

## 意图

通过让服务器的销毁和重新创建成为一个频繁的、例行的、自动化的事件，而不是一种罕见的紧急情况，防止配置偏离，并验证可恢复性。

## 问题

一家分析公司运行着一个报表生成服务器集群。它们是在配置管理代码中定义的，并且三年前全部是从它构建出来的。从那以后，代码每周都会被重新应用一次。每个人都相信服务器与代码相匹配。

它们并不匹配。在这三年里，有人手工安装了一个字体包，以修复一个 PDF 渲染的缺陷。一个内核参数在一次事故期间被调整了。一个清理临时文件的 cron 作业被添加到了六台主机中的两台上。配置工具从来没有注意到，因为它只检查它被告知要管理的那些资源；对于其他的一切，它都保持沉默。

然后，一台主机死掉了。团队根据代码构建了一台替代机器，而它在生产环境中失败了：PDF 用错误的字体渲染，而它的磁盘在一天之内就被填满了。没有人知道原因，因为这些知识存在于旧的主机上，并随着它们一起死去了。团队在一次中断期间才了解到，他们的定义是不完整的。一台服务器存活得越久，这样的意外就积累得越多，“代码所说的”与“实际运行的”之间的差距也就越大。

## 背景与制约因素

- **配置工具只能看到它们所管理的东西。** 重新应用配置会纠正被管理的资源中的偏离，而忽略其余的部分，正如 Martin Fowler 在他最初的描述中所指出的那样。
- **重新构建的能力会悄无声息地衰退。** 一条从未被演练过的重新构建路径会在没有任何人注意到的情况下坏掉：一个软件包从一个镜像站点上被移除了，一个基础镜像被弃用了，一个引导脚本依赖于一台已经退役的主机。
- **长期存活的服务器会积累风险。** 内存泄漏、被填满的磁盘、陈旧的证书和没有打补丁的内核都会随着运行时间的增加而变得更糟。
- **攻击者喜欢持久化。** 一台存活了好几年的被入侵的服务器会给入侵者好几年的时间。较短的寿命会缩短这个时间窗口。
- **替换会造成干扰。** 每一次重新构建都会丢弃内存中的缓存和连接，而一个粗心的回收器可能会让容量下降。
- **并不是每一台服务器都可以被廉价地重新构建。** 有状态的系统需要数据在重新构建之后继续存在。

## 解决方案

为每一台服务器设定一个最大年龄，并自动地强制执行它。当一台服务器达到它的年龄上限时，让它停止服务，销毁它，并让资源配置系统根据当前的定义构建一台替代机器。把这些重新构建分散在一段时间里，使在任何时刻都只有一小部分容量正在被替换。

因为替代机器是从定义开始的，所以任何没有被记录在代码中的东西都会消失。最初的几次回收可能会暴露出一些空白：这正是要点所在。每一个空白都在定义中而不是在服务器上被修复，而下一代会继承这个修复。过了一段时间之后，定义就变得完整了，因为不完整的定义会不断地被发现。

参与者有：

- **服务器定义**：完整地描述一台服务器的镜像、模板或配置代码。通常用[基础设施即代码](../基础设施即代码/)来管理。
- **资源配置器**：一个自动扩缩容组、实例组或编排器，它通过根据定义构建新的服务器，保持期望数量的服务器在运行。
- **回收器**：一个定时作业或者内置的平台功能，它选择超过年龄上限的服务器并让它们退役。
- **中断预算**：一条规则，它限制一次可以让多少容量退役，并在服务不健康时暂停回收。
- **外部状态**：位于服务器之外的数据、会话和日志，使它们能在服务器被销毁之后继续存在。

## 结构

```mermaid
sequenceDiagram
    participant Sched as Scheduler
    participant Rec as Recycler
    participant LB as Load balancer
    participant Old as Old server
    participant Prov as Provisioner
    participant New as New server
    Sched->>Rec: hourly tick
    Rec->>Rec: find servers older than max age, check budget
    Rec->>LB: deregister old server
    LB-->>Old: drain connections
    Rec->>Old: terminate
    Prov->>New: build from current definition
    New->>LB: register after passing health checks
```

在每一个时钟周期，回收器都会寻找超过它们最大年龄的服务器。它检查中断预算：服务是否健康，是否已经有足够的容量在提供服务？如果是这样，它就注销最老的那台服务器，让它排空，然后终止它。资源配置器看到了缺失的容量，并根据当前的定义构建一台新的服务器，这台服务器一旦通过[健康端点监控](../健康端点监控/)就会进行注册。然后，回收器就可以处理下一台了。

## 示例

大多数平台都提供了构建模块（一个替换被终止的实例的自动扩缩容组、一个带有排空功能的负载均衡器），所以你要编写的部分是回收器的策略。这个 TypeScript 回收器按照一个时间表运行。它在每一次运行中每个组最多让一台服务器退役，在组的容量不足或者不健康时从不让服务器退役，并记录每一台服务器被回收的原因。

```typescript
export interface Server {
  id: string;
  group: string;
  launchedAt: Date;
  healthy: boolean;
}

export interface ServerGroup {
  name: string;
  desiredCapacity: number;
  maxAgeMs: number;
}

export interface Platform {
  listGroups(): Promise<ServerGroup[]>;
  listServers(group: string): Promise<Server[]>;
  deregister(server: Server): Promise<void>;          // removes from load balancer, waits for draining
  terminate(server: Server): Promise<void>;           // provisioner builds the replacement
}

export interface RecycleDecision {
  group: string;
  serverId?: string;
  action: "recycled" | "skipped";
  reason: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class PhoenixRecycler {
  constructor(
    private readonly platform: Platform,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async runOnce(): Promise<RecycleDecision[]> {
    const decisions: RecycleDecision[] = [];
    for (const group of await this.platform.listGroups()) {
      decisions.push(await this.recycleOne(group));
    }
    return decisions;
  }

  private async recycleOne(group: ServerGroup): Promise<RecycleDecision> {
    const servers = await this.platform.listServers(group.name);
    const healthy = servers.filter((s) => s.healthy);

    // Disruption budget: only recycle from a full, healthy group, one server at a time.
    if (healthy.length < group.desiredCapacity) {
      return { group: group.name, action: "skipped", reason: `${healthy.length}/${group.desiredCapacity} healthy` };
    }

    const now = this.now().getTime();
    const expired = servers
      .filter((s) => now - s.launchedAt.getTime() > group.maxAgeMs)
      .sort((a, b) => a.launchedAt.getTime() - b.launchedAt.getTime());

    const oldest = expired[0];
    if (!oldest) return { group: group.name, action: "skipped", reason: "no server past max age" };

    await this.platform.deregister(oldest);
    await this.platform.terminate(oldest);
    const ageDays = ((now - oldest.launchedAt.getTime()) / DAY_MS).toFixed(1);
    return { group: group.name, serverId: oldest.id, action: "recycled", reason: `age ${ageDays} days` };
  }
}
```

每小时运行它的作业很简短。记录每一个决定会给你一份关于重新构建的[审计跟踪](../审计跟踪/)，而关于每个组中最老的服务器的年龄的一个指标会告诉你回收是否跟得上。

```typescript
const recycler = new PhoenixRecycler(cloudPlatform);

const decisions = await recycler.runOnce();
for (const d of decisions) {
  console.info(JSON.stringify({ event: "phoenix.decision", ...d }));
}

const recycled = decisions.filter((d) => d.action === "recycled").length;
metrics.gauge("phoenix.recycled_per_run", recycled);

declare const cloudPlatform: Platform;
declare const metrics: { gauge(name: string, value: number): void };
```

在最大年龄为七天、每小时运行一次、每次运行每个组一台服务器的情况下，一个由二十台服务器组成的组每周都会被完全重新构建一次，而因为回收而退出轮换的服务器从来不会超过一台。如果新的服务器没有通过健康检查，组的容量就会低于要求，而回收器会自行停止，直到有人修复了定义为止。

## 何时使用

- 服务器是长期存活的，并通过重新应用配置来进行维护，而你怀疑它们已经不再与它们的定义相匹配了。
- 你希望在一次中断替你进行检验之前，就持续地证明每一台服务器都可以根据代码重新构建。
- 安全策略要求定期打补丁，而从一个刚打过补丁的基础镜像重新构建要比原地打补丁更容易。
- 你希望限制一个入侵者能在一台被入侵的主机上持久存在多长时间。
- 你正在走向[不可变基础设施](../不可变基础设施/)，并且需要一块能与现有的配置工具一起工作的垫脚石。

## 何时不使用

- 对于有状态的单实例系统，在那里重新构建意味着恢复数据。用复制和有计划的故障转移来处理它们，而不是用一个回收定时器。
- 当重新构建需要的时间长到回收会明显地减少容量，而你又负担不起额外的余量时。
- 当工作负载持有无法被排空或恢复的长时间运行的作业或连接时；先解决这个问题，否则回收会变成错误的一个来源。
- 如果已知你的定义是不完整的，而服务又很脆弱。先回收一个预发布环境，找到其中的空白，然后再在生产环境中打开它。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 清除偏离，包括被管理的资源之外的变化 | 每一次重新构建都会丢弃缓存、连接和预热的状态 |
| 持续地证明服务器可以根据代码重新构建 | 需要备用容量和一条健壮的资源配置路径 |
| 无需手工工作就能获得基础镜像的补丁 | 可能会以生产事故的形式暴露出定义中的空白 |
| 缩短任何一次入侵的寿命 | 增加了一个需要运维和监控的调度器和预算逻辑 |
| 控制住与运行时间相关的衰退（泄漏、磁盘已满） | 并不能防止两次重新构建之间的偏离，只是限制了它的存在时间 |

核心矛盾在于稳定与新鲜之间。一台从未被碰过的服务器让人感觉很稳定，直到它被替换的那一天，结果却发现它是无法重现的。一台每周都被重新构建的服务器会持续地抖落问题，代价是持续不断的小干扰。凤凰的赌注是，频繁的小干扰比罕见的大干扰更便宜。通过问自己能够容忍多长时间的未知偏离来选择最大年龄，并让回收足够温和，使团队之外的任何人都注意不到它。

## 实现要点

- **凤凰并不是不可变性。** 一台凤凰服务器在它的生命周期中仍然可能会接收配置更新；它只是活得不久而已。[不可变基础设施](../不可变基础设施/)禁止在启动之后进行任何变化。Kief Morris 把不可变服务器描述为凤凰服务器在逻辑上的必然结论。两者都使用：带有最大年龄的不可变服务器。
- **在平台功能存在的地方使用它们。** 许多自动扩缩容服务都提供了一个最大实例寿命，而托管的 Kubernetes 服务提供了替换节点的节点自动升级。只为它们所缺少的东西编写你自己的回收器。
- **尊重一个中断预算。** 永远不要在组的容量不足时进行回收，并在错误率上升时完全停止。Kubernetes 的 PodDisruptionBudget 为 pod 编码了同样的思想。
- **优雅地排空。** 在终止之前从负载均衡器中注销，并等待正在处理中的请求；给工作进程一个信号，让它们完成作业或为作业设置检查点。
- **监控最老的年龄。** 当任何一台服务器超过它的最大年龄一定幅度时发出警报。这意味着回收卡住了，常常是因为新的服务器无法启动。
- **把它与混沌工程区分开来。** [混沌工程](../混沌工程/)随机地杀死服务器以测试韧性；凤凰回收则按照一个时间表杀死它们，以测试和刷新定义。两者从不同的方向建立起同样的信心。
- **从非生产环境开始。** 对一个长期存在的环境进行的第一次回收会揭示出没有文档记载的手工编辑；你希望在预发布环境中发现它们。

## 已知应用

- Amazon EC2 Auto Scaling 支持一个最大实例寿命，它会在一个配置好的时长之后替换实例。
- Google Kubernetes Engine 的节点自动升级会用从一个更新后的镜像构建的新节点来替换集群节点。
- Netflix 的 Chaos Monkey 随机地终止生产实例；Martin Fowler 最初的描述把它作为一种相关的实践提了出来。
- 这个术语来自 Thoughtworks：Fowler 把创造它的功劳归于他的同事 Kornelis Sietsma，后者在一个内部讨论列表上提出了它。

## 相关模式

- [不可变基础设施](../不可变基础设施/)：更强的保证；凤凰服务器限制了偏离的存在时间，不可变服务器则禁止偏离。
- [基础设施即代码](../基础设施即代码/)：提供每一次重新构建所依据的定义。
- [雪花服务器](../雪花服务器/)：凤凰服务器所烧掉的那种反模式。
- [混沌工程](../混沌工程/)：随机的而不是按计划的销毁，目标是韧性而不是偏离。
- [自动扩缩容](../自动扩缩容/)：在每一次回收之后重新建立容量的资源配置机制。
- [滚动部署](../滚动部署/)：同样的一次一台的替换，由一次发布而不是年龄触发。
- [健康端点监控](../健康端点监控/)：告诉回收器一台新的服务器何时准备就绪，以及何时应当停止。
- [演练日](../演练日/)：一次有意测试恢复能力的有计划的演练，而凤凰回收则持续地测试它。

## 参考文献与延伸阅读

- Martin Fowler，“PhoenixServer”，martinfowler.com，2012 年。最初的描述。<https://martinfowler.com/bliki/PhoenixServer.html>
- Martin Fowler，“SnowflakeServer”，martinfowler.com，2012 年。<https://martinfowler.com/bliki/SnowflakeServer.html>
- Kief Morris，“ImmutableServer”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler，“ConfigurationSynchronization”，martinfowler.com，2012 年。<https://martinfowler.com/bliki/ConfigurationSynchronization.html>
- Kief Morris，*Infrastructure as Code: Dynamic Systems for the Cloud Age*，第 2 版，O'Reilly Media，2020 年。
- AWS，“Replace Auto Scaling instances based on maximum instance lifetime”，Amazon EC2 Auto Scaling User Guide。<https://docs.aws.amazon.com/autoscaling/ec2/userguide/asg-max-instance-lifetime.html>
- Netflix，Chaos Monkey 文档。<https://netflix.github.io/chaosmonkey/>
- Jez Humble 和 David Farley，*Continuous Delivery*，Addison-Wesley，2010 年。<https://martinfowler.com/books/continuousDelivery.html>
