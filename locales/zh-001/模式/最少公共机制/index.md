---
title: 最少公共机制
slug: 最少公共机制
category: security
kind: pattern
summary: 把多个用户共享并且全都依赖的机制减到最少，因为每一个共享的机制都是一条信息泄漏的路径，也是一个每一个用户都必须信任的单点。
aliases:
  - 最小化共享机制
  - Minimize shared mechanism
tags:
  - saltzer-schroeder
  - isolation
  - multi-tenancy
  - side-channels
related:
  - 舱壁
  - 吵闹的邻居
  - 无共享架构
  - 沙箱
  - 基于单元的架构
  - 机制经济性
  - 最小权限原则
  - 纵深防御
---
# 最少公共机制

## 概要

最少公共机制告诉你，要把不止一个用户共享、并且每一个用户都依赖的机制减到最少。共享的缓存、共享的缓冲区、共享的临时目录、共享的工作者池和共享的凭据，都是一个用户可以借以观察或影响另一个用户的通道。在可以的地方，给每一个用户、租户或信任域它自己的机制实例，并极其仔细地设计那些必须保持共享的东西。

## 别名

最小化共享机制（minimize shared mechanism）。在现代基础设施中，同样的思想表现为租户隔离、缓存分区以及每站点一个进程的隔离。

## 意图

减少一个主体可以借以读取、推断或干扰另一个主体的信息的路径数量，并减少每一个主体都必须同时信任的组件数量。

## 问题

Saltzer 和 Schroeder 在 1975 年的措辞直截了当：“把不止一个用户共有、并被所有用户依赖的机制数量减到最少。”他们给出了两个理由。“每一个共享的机制（尤其是涉及共享变量的机制）都代表了用户之间的一条潜在的信息路径。”而且“任何服务于所有用户的机制都必须被认证到让每一个用户都满意的程度。”

下面是这在今天的表现。一个商业智能产品从一个 Node.js 服务为数百家公司提供服务。渲染报告很慢，于是有人添加了一个进程范围的缓存：

```typescript
const renderCache = new Map<string, RenderedReport>(); // shared by every tenant

async function renderReport(reportId: string): Promise<RenderedReport> {
  const hit = renderCache.get(reportId);
  if (hit) return hit;
  const report = await renderUncached(reportId);
  renderCache.set(reportId, report);
  return report;
}

declare function renderUncached(reportId: string): Promise<RenderedReport>;
```

报告 ID 在每个租户内部是顺序的，所以租户 A 的报告 42 和租户 B 的报告 42 共享同一个缓存键。一位客户打开自己的报告，却看到了一个竞争对手的营收数字。修复看起来显而易见（把租户 ID 放进键中），它确实阻止了直接的泄漏，但缓存仍然是共享的。一个渲染了数千份报告的租户会驱逐其他所有人的条目。一个好奇的租户可以对响应进行计时，以得知一个给定的报告 ID 最近是否在别处被查看过，这是一个小小的[侧信道攻击](https://en.wikipedia.org/wiki/Side-channel_attack)。而在代码库中任何地方的键构造中的一个单一缺陷，都会同时为每一个租户重新打开这个泄漏。

更深层的问题并不在于缓存键。而在于一个持有所有人的数据、按照所有人的负载来确定大小、并且所有人的请求都能触及的机制位于系统的中央，而每一个租户都必须信任接触它的每一行代码。

## 背景与制约因素

- **共享是高效的。** 一个缓存、一个池、一个进程比数百个使用更少的内存和更少的连接。
- **共享会创造通道。** 共享的状态可能会通过缺陷直接泄漏，也可能通过计时、驱逐、争用和错误消息间接泄漏。它的经典名称是[隐蔽信道](https://en.wikipedia.org/wiki/Covert_channel)。
- **共享的机制必须满足所有人。** 一个被所有租户使用的组件必须像要求最高的租户所要求的那样值得信任，而它的失败会影响所有租户。
- **独立的机制代价更高。** 每租户一个实例会让内存、配置和运维工作成倍增加。
- **有些共享是不可避免的。** 你会共享一个内核、一个网络、一个数据库引擎，或者至少是硬件。问题在于共享多少以及哪些部分。
- **更少、更简单的机制更容易审查。** [机制经济性](../机制经济性/)把人拉向一个经过良好审计的组件，而最少公共机制把人拉向许多相互隔离的副本。

## 解决方案

盘点跨越信任边界的机制：缓存、队列、池、临时存储、后台工作者、全局变量、共享凭据以及共享硬件。对其中每一个，问一问每一个主体是否可以拥有它自己的实例。在可以的地方，给每一个主体一个单独的实例，只持有那个主体的状态，按需创建，并且只能通过那个主体经过身份验证的上下文触及。在不可以的地方，让共享的部分尽可能小、尽可能简单，把秘密排除在它之外，并把它当作一个值得额外审查的受信任组件来对待。

原始论文给出了一个具体的偏好：当你可以把一个功能实现为一个所有用户共享的监管程序，或者实现为一个每个用户各自运行的库程序时，选择库。如今与之对应的是用每租户状态代替全局状态，用每请求对象代替单例，以及用每站点进程代替一个处理一切的进程。

参与者有：

- **主体**：一个用户、租户、站点或信任域，其信息必须保持分离。
- **限定范围的机制**：一个恰好服务于一个主体的缓存、池、限流器或密钥实例。
- **范围注册表**：一个有意保持极小的共享组件，把一个经过身份验证的主体映射到它的限定范围的机制。
- **残留的共享机制**：必须保持公共的东西，保持最少，并被当作可信基的一部分来对待。

把这个模式与它的邻居区分开来。[舱壁](../舱壁/)隔离资源池，使一个部分中的故障无法耗尽其余部分；它的目标是可用性。最少公共机制隔离机制，使信息无法在主体之间流动；它的目标是机密性和完整性，不过你通常会额外得到舱壁式的可用性。[吵闹的邻居](../吵闹的邻居/)是当租户共享了过多的容量时你会看到的反模式。[无共享架构](../无共享架构/)为了可扩展性而避免节点之间的共享，这与用户之间的共享是不同的维度。

## 结构

```mermaid
flowchart LR
    A[Request from tenant A] --> R[Scope registry]
    B[Request from tenant B] --> R
    R --> SA[Scope A: cache, render slots]
    R --> SB[Scope B: cache, render slots]
    SA --> DB[(Report store, queries filtered by tenant)]
    SB --> DB
```

每一个请求都带着一个经过身份验证的租户身份到达。注册表交回那个租户自己的范围，而请求只能触及那个范围中的缓存和并发槽位。没有任何 API 能让一个范围指名另一个范围。报告存储仍然是共享的，所以每一个查询都从经过身份验证的上下文中获取租户 ID，而永远不从用户输入中获取，而这个存储仍然是一个值得仔细审查的残留共享机制。

## 示例

下面的报告服务用每租户范围取代了全局缓存。每一个范围拥有它自己的有界缓存和它自己的并发限制，所以一个租户既不能读取也不能驱逐另一个租户的条目，也不能让对方的渲染饿死。

```typescript
export type TenantId = string & { readonly __brand: "TenantId" };

export interface RenderedReport {
  reportId: string;
  html: string;
  renderedAt: Date;
}

class LruCache<K, V> {
  private readonly entries = new Map<K, V>();

  constructor(private readonly maxEntries: number) {}

  get(key: K): V | undefined {
    const value = this.entries.get(key);
    if (value !== undefined) {
      this.entries.delete(key); // refresh recency
      this.entries.set(key, value);
    }
    return value;
  }

  set(key: K, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, value);
    if (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
  }
}

class Semaphore {
  private active = 0;
  private readonly waiting: Array<() => void> = [];

  constructor(private readonly limit: number) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await task();
    } finally {
      this.release();
    }
  }

  private async acquire(): Promise<void> {
    if (this.active < this.limit) {
      this.active++;
      return;
    }
    await new Promise<void>((resolve) => this.waiting.push(resolve)); // slot is handed over on release
  }

  private release(): void {
    const next = this.waiting.shift();
    if (next) next();
    else this.active--;
  }
}

interface TenantLimits {
  cacheEntries: number;
  concurrentRenders: number;
}

class TenantScope {
  readonly reports: LruCache<string, RenderedReport>;
  readonly renderSlots: Semaphore;

  constructor(readonly tenantId: TenantId, limits: TenantLimits) {
    this.reports = new LruCache(limits.cacheEntries);
    this.renderSlots = new Semaphore(limits.concurrentRenders);
  }
}

// The only shared piece: small enough to review line by line.
export class TenantScopes {
  private readonly scopes = new Map<TenantId, TenantScope>();

  constructor(private readonly limits: TenantLimits) {}

  for(tenantId: TenantId): TenantScope {
    let scope = this.scopes.get(tenantId);
    if (!scope) {
      scope = new TenantScope(tenantId, this.limits);
      this.scopes.set(tenantId, scope);
    }
    return scope;
  }

  discard(tenantId: TenantId): void {
    this.scopes.delete(tenantId); // offboarding drops every cached byte for that tenant
  }
}
```

服务从经过身份验证的会话中获取租户，而永远不从 URL 中获取。缓存键不再需要租户 ID，因为缓存本身就属于一个租户。

```typescript
interface ReportDefinition {
  reportId: string;
  query: string;
}

interface ReportRepository {
  load(tenantId: TenantId, reportId: string): Promise<ReportDefinition>;
}

interface ReportRenderer {
  render(definition: ReportDefinition): Promise<string>;
}

interface AuthenticatedSession {
  userId: string;
  tenantId: TenantId;
}

export class ReportService {
  constructor(
    private readonly scopes: TenantScopes,
    private readonly repository: ReportRepository,
    private readonly renderer: ReportRenderer,
  ) {}

  async render(session: AuthenticatedSession, reportId: string): Promise<RenderedReport> {
    const scope = this.scopes.for(session.tenantId);
    const cached = scope.reports.get(reportId);
    if (cached) return cached;

    return scope.renderSlots.run(async () => {
      const definition = await this.repository.load(session.tenantId, reportId);
      const report: RenderedReport = {
        reportId,
        html: await this.renderer.render(definition),
        renderedAt: new Date(),
      };
      scope.reports.set(reportId, report);
      return report;
    });
  }
}

declare const repository: ReportRepository;
declare const renderer: ReportRenderer;
declare function currentSession(): Promise<AuthenticatedSession>;

const reports = new ReportService(new TenantScopes({ cacheEntries: 200, concurrentRenders: 4 }), repository, renderer);

export async function handleReportRequest(reportId: string): Promise<string> {
  const session = await currentSession();
  const report = await reports.render(session, reportId);
  return report.html;
}
```

进程、渲染器代码和报告存储仍然是共享的。那是一个有意的选择：每租户一个单独的进程代价要高得多。在租户之间携带信息的可变状态现在是分离的，而仍然共享的代码在两次调用之间不持有任何租户数据。对于有着严格隔离要求的租户，你会把边界推得更远，推到一个单独的进程、容器或虚拟机。

## 何时使用

- 多租户服务，在那里租户绝不能看到或推断出彼此的数据。
- 持有特定于用户的数据或凭据的缓存、记忆化和连接池。
- 插件和扩展系统，在那里来自不同作者的代码在同一个宿主中运行。
- 运行来自相互不信任的各方的代码的浏览器、虚拟机管理程序和无服务器平台。
- 任何一个单一的共享组件必须被每一个用户以要求最高的用户的标准来信任的地方。

## 何时不使用

- 真正公开的、完全相同的数据，例如静态资源，或者一个每一位用户看到的都一样的商品目录。共享那个缓存不会泄漏任何东西。
- 单用户或单信任域的系统，在那里每一个用户已经信任其他每一个用户。
- 当每主体一份副本会让复杂的安全代码成倍增加时。一个单一的、经过良好审查的授权库胜过它的一百个分支；复制的是状态，而不是逻辑。
- 当隔离的代价与风险不成比例时，例如一个小服务上的免费爱好者层级，在那里每个用户一个专用进程会耗尽宿主机。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了通过共享状态的直接泄漏路径 | 更多的内存、更多的实例、更多的配置 |
| 缩小了计时和驱逐侧信道 | 缓存效率更低：热数据在每个租户中被重复 |
| 一个租户的缺陷或负载无法触及另一个租户的状态 | 运维开销随着范围的数量而增长 |
| 需要审查和认证的共享基更小 | 隔离是部分的；硬件和内核仍然是共享的 |
| 让下线和数据删除变得更简单 | 如果逻辑被复制，可能会与机制经济性相冲突 |

核心矛盾在于效率与隔离之间，以及最少公共机制与机制经济性之间。共享更廉价，而一个机制比许多机制更容易审查。解决办法是分离状态而共享代码：每一个主体得到它自己的缓存、池和密钥，而管理它们的代码是一个单一的、小的、经过审查的实现。然后根据主体之间互不信任的程度，选择把边界画到多远（对象、进程、容器、虚拟机、单独的硬件）。

## 实现要点

- **从身份验证中推导出范围。** 选择一个范围的租户 ID 必须来自经过验证的会话或令牌，而永远不能来自一个由客户端控制的头部或查询参数。
- **为每一个范围设定界限。** 无界的每租户缓存会变成一个与你的客户数量成正比的内存泄漏。驱逐空闲的范围。
- **留意残留的共享部分。** 日志、指标标签、错误消息和临时文件很容易被遗忘。一个包含了另一个租户的查询的堆栈跟踪，就是一次通过共享机制的泄漏。
- **对共享存储优先使用每主体密钥。** 当数据必须位于一个共享的数据库或存储桶中时，每租户的加密密钥限制了一个跨租户缺陷能够暴露的内容。
- **记住硬件。** CPU 缓存、分支预测器和内存也是共享的机制。[Spectre](https://en.wikipedia.org/wiki/Spectre_(security_vulnerability)) 类攻击表明，仅靠进程边界并不能阻止位于同一位置的代码之间的泄漏。
- **测试泄漏。** 编写运行两个具有相同 ID 的租户的测试，并断言任何一方都看不到另一方的结果，包括在驱逐之后。

## 已知应用

- Chromium 的站点隔离把来自不同站点的页面放在不同的渲染器进程中，这是对 Spectre 的一种回应，减少了站点之间共享的机制。
- Chrome 按顶层站点对它的 HTTP 缓存进行分区，使一个站点无法探测一个资源是否被另一个站点缓存过。
- AWS Firecracker 在轻量级虚拟机中运行无服务器函数，而不是在客户之间共享一个内核。
- Linux 内核页表隔离（KPTI）不再与用户空间共享内核映射，以缓解 Meltdown。
- 许多软件即服务平台为需要更强隔离的客户提供每租户加密密钥和专用的“单租户”部署。

## 相关模式

- [舱壁](../舱壁/)：为了可用性而隔离容量；最少公共机制为了机密性而隔离状态。
- [吵闹的邻居](../吵闹的邻居/)：当租户共享了过多的容量时出现的反模式。
- [无共享架构](../无共享架构/)：为了规模而避免节点之间的共享，而不是为了安全而避免用户之间的共享。
- [沙箱](../沙箱/)：限制不受信任的代码，常常是给予每一个主体它自己的空间的机制。
- [基于单元的架构](../基于单元的架构/)：把同样的思想推广到每一组租户一整套基础设施栈。
- [机制经济性](../机制经济性/)：相互竞争的原则；共享简单的代码，分离状态。
- [最小权限原则](../最小权限原则/)：限制每一个主体能做什么；最少公共机制限制主体共享什么。
- [纵深防御](../纵深防御/)：隔离是在访问检查失败时仍然有效的一层。

## 参考文献与延伸阅读

- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，第 63 卷，第 9 期，1975 年。<https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Wikipedia，“Saltzer and Schroeder's design principles”。<https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
- Matt Bishop，*Computer Security: Art and Science*，第 2 版，Addison-Wesley，2018 年。
- Richard E. Smith，“A Contemporary Look at Saltzer and Schroeder's 1975 Design Principles”，*IEEE Security & Privacy*，第 10 卷，第 6 期，2012 年。
- Charles Reis、Alexander Moshchuk 和 Nasko Oskov，“Site Isolation: Process Separation for Web Sites within the Browser”，第 28 届 USENIX Security Symposium，2019 年。<https://www.usenix.org/conference/usenixsecurity19/presentation/reis>
- Alexandru Agache 等，“Firecracker: Lightweight Virtualization for Serverless Applications”，第 17 届 USENIX Symposium on Networked Systems Design and Implementation（NSDI），2020 年。<https://www.usenix.org/conference/nsdi20/presentation/agache>
- Paul Kocher 等，“Spectre Attacks: Exploiting Speculative Execution”，IEEE Symposium on Security and Privacy，2019 年。<https://spectreattack.com/>
- Thomas Ristenpart、Eran Tromer、Hovav Shacham 和 Stefan Savage，“Hey, You, Get Off of My Cloud: Exploring Information Leakage in Third-Party Compute Clouds”，ACM CCS，2009 年。
- Chrome for Developers，“Gaining security and privacy by partitioning the cache”。<https://developer.chrome.com/blog/http-cache-partitioning>
- Microsoft，“Noisy Neighbor antipattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
