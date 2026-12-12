---
title: 合成监控
slug: 合成监控
category: devops
kind: pattern
summary: 按照一个时间表、从外部针对你的生产系统运行脚本化的事务，使你在真实用户告诉你之前就知道一个用户旅程坏掉了。
aliases:
  - 合成事务监控
  - 主动监控
  - 前摄式监控
  - Synthetic Transaction Monitoring
  - Active Monitoring
  - Proactive Monitoring
tags:
  - observability
  - monitoring
  - availability
  - production
related:
  - 健康端点监控
  - 服务等级目标
  - 黄金信号
  - 应用指标
  - 金丝雀发布
  - 运行手册
  - 异常跟踪
  - 混沌工程
---
# 合成监控

## 概要

合成监控以固定的时间间隔、从好几个地点针对一个正在运行的系统运行脚本化的、由机器人驱动的事务，并在它们失败或变慢时发出警报。这些脚本模仿真实用户所做的事情（登录、搜索、加入购物车、支付），并以一个用户的方式检查结果。因为这些流量是人为的、稳定的，所以即使在凌晨 3 点没有人购物的时候，你也能得到一个信号，而且这个信号来自你自己的基础设施之外。

## 别名

合成事务监控（Synthetic Transaction Monitoring）、主动监控（Active Monitoring）和前摄式监控（Proactive Monitoring）。有些厂商把单个的脚本称为“金丝雀”或“在线检查”。这个金丝雀的名称与[金丝雀发布](../金丝雀发布/)无关，后者是一种部署技术。

## 意图

持续地、独立于真实流量地、从用户那一侧的网络检测出坏掉的或性能下降的用户旅程，使你第一个发现问题，并且即使在没有人使用系统的时候也能度量可用性。

## 问题

一家票务公司销售音乐会座位。它的内部仪表盘非常全面：请求速率、错误率、CPU、数据库延迟，全都是绿色的。一天晚上，内容分发网络边缘上一个证书过期了，它只对应一个主机名，而这个主机名负责提供结账的 JavaScript 包。服务器没有问题，它们的指标也是这么说的，因为对这个包的请求从来没有到达过它们。浏览器拒绝了连接，结账按钮毫无反应，而在值班工程师睡觉的时候，欧洲的销售额降到了零。

团队在早上 8 点才从社交媒体上得知此事。他们的监控是从内部观察系统的，而失败位于系统之外：在 DNS、CDN、一个证书、一个第三方脚本、浏览器之中。即使是在系统之内，对于基于流量的指标来说，一段安静的时期看起来也和一次中断一样。如果在凌晨 2 点到 6 点之间没有人买票，一个根据真实请求计算出来的错误率就无法说明结账是否可以工作。

一个[健康端点监控](../健康端点监控/)检查也帮不上忙。每一台服务器都用 `200 OK` 回答了 `/healthz`。服务器是健康的；旅程却是坏掉的。

## 背景与制约因素

- **用户体验的是旅程，而不是服务。** 一次购买会触及 DNS、一个 CDN、一个负载均衡器、好几个服务、一个支付提供商以及浏览器。其中的每一个都可能在其他部分看起来都没问题的时候坏掉。
- **真实的流量是不均匀的。** 低流量的时段、新的地区以及很少被使用的功能产生的请求太少，无法让基于流量的警报变得可靠。
- **你希望在用户之前就知道。** 从一次失败到检测到它之间的每一分钟，都意味着收入和信任的损失。
- **合成流量并不是免费的。** 脚本必须登录、创建数据，有时还要支付。这些数据必须被隔离、清理，并被排除在业务报告之外。
- **脚本是会腐烂的代码。** 结账页面的一次重新设计会让脚本坏掉，即使结账可以正常工作，这会产生误报。
- **单一的探测地点会撒谎。** 一个探测点与你的系统之间的一次网络问题，看起来和一次中断完全一样。

## 解决方案

编写端到端地执行最重要的用户旅程的脚本，按照一个时间表从你的基础设施之外的好几个地理位置运行它们，并把结果当作监控数据来对待：成功或失败、每一个步骤的持续时间，以及任何失败的细节。

参与者有：

- **合成脚本**：一系列像用户那样行动、并对用户会看到的东西进行断言的步骤。它可以在 API 层面上工作（HTTP 请求和响应检查），也可以驱动一个真实的[无头浏览器](https://en.wikipedia.org/wiki/Headless_browser)来捕获前端的失败。
- **测试身份和测试数据**：一个专门的账户、一个测试商品和一种沙箱支付方式，都被打上标记，使订单被排除在报告、履约和欺诈评分之外。
- **调度器和探测地点**：从好几个地区和网络每隔一到十五分钟运行一次每一个脚本。
- **结果存储**：以时间序列的形式记录每一次运行、每一个步骤和每一个地点的结果和计时。
- **警报规则**：只在失败得到确认时才进行呼叫，例如来自至少两个地点的连续两次失败。
- **产物**：在失败时捕获的截图、网络日志和响应正文，使响应人员可以看到机器人所看到的东西。

合成监控是对[真实用户监控](https://en.wikipedia.org/wiki/Real_user_monitoring)的补充，后者度量的是实际用户所体验到的东西。真实用户的数据是关于用户感受如何的基准事实；合成数据则是稳定的、可比较的，并且在任何人出现之前就可以获得。

## 结构

```mermaid
sequenceDiagram
    participant S as Scheduler
    participant P as Probe (eu-west)
    participant E as CDN and edge
    participant A as Ticketing API
    participant R as Result store
    participant L as Alerting
    S->>P: run "buy ticket" every 5 min
    P->>E: GET checkout page and assets
    E-->>P: 200, bundle loaded
    P->>A: log in, reserve seat, pay with test card
    A-->>P: order confirmed (test order)
    P->>A: cancel test order
    P->>R: success, step timings, location
    R->>L: evaluate rules across locations
    L-->>L: page if 2 locations fail twice in a row
```

调度器从好几个探测点触发同一个脚本。每一个探测点都经过一位顾客所使用的同一条公共路径，包括 DNS、CDN 和 TLS。它记录结果和每一个步骤的持续时间，自行进行清理，然后进行报告。警报会综合考察各个地点和各次运行，所以一个不稳定的探测点不会把任何人叫醒。

## 示例

这个 TypeScript 脚本在 API 层面上检查“购买一张票”的旅程。它为每一个步骤计时，强制执行每一个步骤的超时和延迟预算，始终会取消测试订单，并返回一个结构化的结果，供一个调度器发送给一个指标后端。

```typescript
interface StepResult { name: string; ok: boolean; durationMs: number; error?: string }
interface RunResult { check: string; location: string; ok: boolean; startedAt: string; steps: StepResult[] }

class StepFailed extends Error {}

class SyntheticRun {
  readonly steps: StepResult[] = [];

  async step<T>(name: string, budgetMs: number, action: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const started = performance.now();
    try {
      const value = await action(AbortSignal.timeout(budgetMs * 3));
      const durationMs = Math.round(performance.now() - started);
      const ok = durationMs <= budgetMs;
      this.steps.push({ name, ok, durationMs, error: ok ? undefined : `slow: ${durationMs} ms > ${budgetMs} ms` });
      return value;
    } catch (error) {
      const durationMs = Math.round(performance.now() - started);
      this.steps.push({ name, ok: false, durationMs, error: String(error) });
      throw new StepFailed(name);
    }
  }
}

async function expectJson<T>(response: Response, status: number): Promise<T> {
  if (response.status !== status) throw new Error(`expected ${status}, got ${response.status}`);
  return (await response.json()) as T;
}

export async function buyTicketCheck(baseUrl: string, location: string): Promise<RunResult> {
  const run = new SyntheticRun();
  const startedAt = new Date().toISOString();
  const headers = { "content-type": "application/json", "x-synthetic-check": "buy-ticket" };
  let token = "";
  let orderId: string | undefined;

  try {
    await run.step("load checkout page", 1_500, async (signal) => {
      const page = await fetch(new URL("/checkout", baseUrl), { signal });
      const html = await page.text();
      if (!page.ok || !html.includes('id="checkout-root"')) throw new Error("checkout page incomplete");
    });

    token = await run.step("log in", 800, async (signal) => {
      const res = await fetch(new URL("/api/sessions", baseUrl), {
        method: "POST", headers, signal,
        body: JSON.stringify({ email: "synthetic+eu@tickets.example", password: process.env.SYNTHETIC_PASSWORD }),
      });
      return (await expectJson<{ token: string }>(res, 201)).token;
    });

    const auth = { ...headers, authorization: `Bearer ${token}` };

    const hold = await run.step("reserve seat", 1_000, async (signal) => {
      const res = await fetch(new URL("/api/events/SYNTHETIC-SHOW/holds", baseUrl), {
        method: "POST", headers: auth, signal, body: JSON.stringify({ section: "TEST", quantity: 1 }),
      });
      return expectJson<{ holdId: string }>(res, 201);
    });

    orderId = await run.step("pay", 2_500, async (signal) => {
      const res = await fetch(new URL("/api/orders", baseUrl), {
        method: "POST", headers: auth, signal,
        body: JSON.stringify({ holdId: hold.holdId, paymentMethod: "test_visa_success" }),
      });
      const order = await expectJson<{ orderId: string; status: string }>(res, 201);
      if (order.status !== "confirmed") throw new Error(`order status ${order.status}`);
      return order.orderId;
    });
  } catch (error) {
    if (!(error instanceof StepFailed)) throw error;
  } finally {
    if (orderId) {
      // Cleanup is best effort and does not affect the check's verdict.
      await fetch(new URL(`/api/orders/${orderId}`, baseUrl), {
        method: "DELETE", headers: { ...headers, authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5_000),
      }).catch(() => undefined);
    }
  }

  return { check: "buy-ticket", location, ok: run.steps.length === 4 && run.steps.every((s) => s.ok), startedAt, steps: run.steps };
}
```

一个小的运行器执行这个检查，并把结果转换为指标。警报的决定位于监控系统中，而不是在脚本中，使它可以合并来自每一个地点的结果。

```typescript
declare function emitGauge(name: string, value: number, tags: Record<string, string>): void;

async function runAndReport(): Promise<void> {
  const location = process.env.PROBE_LOCATION ?? "unknown";
  const result = await buyTicketCheck("https://tickets.example", location);
  const tags = { check: result.check, location };
  emitGauge("synthetic.success", result.ok ? 1 : 0, tags);
  for (const step of result.steps) {
    emitGauge("synthetic.step.duration_ms", step.durationMs, { ...tags, step: step.name });
  }
  if (!result.ok) console.error(JSON.stringify(result)); // shipped to logs with the failing step
}

await runAndReport();
```

在监控系统中定义的警报规则可能是这样的：当 `buy-ticket` 的 `synthetic.success` 在至少两个地点连续两次运行都为 0 时进行呼叫。用诸如 Playwright 之类的工具编写的同一个脚本的基于浏览器的版本，也本可以捕获资源主机名上过期的证书，因为浏览器会无法加载那个包。

## 何时使用

- 你有少数几个关键的旅程（注册、登录、搜索、结账、支付），它们的失败会立即造成金钱或信任方面的损失。
- 流量很低或者不均匀，所以在某些时段或某些地区，真实用户的错误率充满了噪声，无法据此发出警报。
- 交付路径中有很大一部分位于你的服务器之外：DNS、CDN、TLS 证书、第三方脚本、身份提供商。
- 你需要在一次发布或一次故障转移发生之后、在顾客到来之前，立即在生产环境中验证它。
- 你有对外的可用性承诺，并希望从顾客那一侧获得一个独立的度量。

## 何时不使用

- 作为用户体验的唯一度量。少数几条从数据中心出发的脚本化路径无法代表真实设备、网络和数据的多样性；把它与真实用户监控以及一个基于真实流量的[服务等级目标](../服务等级目标/)搭配在一起。
- 对于带有你无法隔离的、不可逆转的副作用的旅程：真实的资金流动、发给真实客户的电子邮件、实物运送。先解决隔离问题。
- 作为流水线中自动化测试的替代品。合成检查捕获的是在生产环境中坏掉的东西；它们不是发现逻辑缺陷的好地方。
- 为一个负载均衡器检查一个实例的内部健康状况。那是[健康端点监控](../健康端点监控/)。
- 当团队不会维护脚本时。一个在每一次重新设计之后都会失败的检查，会教会人们忽略它。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在用户报告之前就检测到失败，包括在安静的时段 | 当界面或 API 变化时脚本会坏掉，从而产生误报 |
| 演练完整的外部路径：DNS、CDN、TLS、第三方 | 只覆盖你编写了脚本的路径，并且只使用你所选择的数据 |
| 按地区提供稳定的、可比较的延迟和可用性基线 | 测试账户和订单必须与业务数据和欺诈系统隔离开来 |
| 立即验证发布和故障转移 | 探测地点是数据中心，而不是真实用户的网络或设备 |
| 独立于你自己的遥测流水线，所以当那条流水线失败时它仍然能够工作 | 每一次运行都会增加成本，尤其是高频率的基于浏览器的检查 |

核心矛盾在于真实性与信号的可靠性之间。一个走完整个结账流程的浏览器脚本是你能编写的最真实的检查，也是最脆弱的。一个简单的 API 请求既稳定又廉价，却会漏掉前端的失败。大多数团队最终采用一组分层的检查：用频繁的、廉价的 API 检查来检测可用性，用不那么频繁的浏览器旅程来检查少数几个最重要的流程，并让警报在呼叫任何人之前要求各个地点之间达成一致。

## 实现要点

- **从外部进行探测。** 从你无法控制的网络运行探测，或者至少从一个与生产环境不同的云地区和提供商运行，使你自己的中断不会让你的监控沉默。
- **在呼叫之前要求达成一致。** 来自两个或更多地点的连续两次失败是一条常见的规则。单一地点的失败更适合作为工单或仪表盘注释。
- **标记合成流量。** 发送一个请求头或者使用已知的账户，使分析、计费、欺诈评分和履约忽略它，并使日志可以过滤掉它。
- **在 `finally` 中进行清理。** 即使检查失败了，也要取消订单、释放座位并删除创建的数据，否则测试数据会堆积起来并改变行为。
- **让密钥远离脚本。** 从一个密钥存储中加载测试凭据，并给合成账户尽可能窄的权限。
- **在失败时捕获产物。** 截图、HAR 文件和响应正文能为响应人员节省好几分钟。把失败的检查链接到相关的[运行手册](../运行手册/)。
- **让脚本与应用一起进行版本控制。** 当结账页面发生变化时，修改它的那个拉取请求应当同时更新检查。有些团队把同样的旅程脚本既作为流水线中的端到端测试运行，又作为生产环境中的合成检查运行。
- **也要观察延迟的趋势。** 一个在一个月里从 400 毫秒慢慢增长到 900 毫秒的步骤，是一个通过/失败警报不会给出的警告。
- **注意负载。** 从十个地点每分钟一次的检查就是每天 14,400 次运行。确保诸如支付沙箱之类的依赖允许这样的量。

## 已知应用

- Amazon CloudWatch Synthetics 运行用 Node.js 或 Python 编写的脚本化“金丝雀”，包括基于浏览器的检查。
- Azure Monitor Application Insights 提供从多个 Azure 地区探测 URL 的可用性测试。
- Google Cloud Monitoring 为 HTTP、HTTPS 和 TCP 端点提供来自好几个地点的在线检查。
- Datadog Synthetic Monitoring、Checkly 和 Grafana Cloud Synthetic Monitoring 运行 API 检查和浏览器检查；Checkly 的浏览器检查建立在 Playwright 之上。
- 诸如 Pingdom 和 UptimeRobot 之类的网站监控服务让简单的外部在线检查流行开来。

## 相关模式

- [健康端点监控](../健康端点监控/)：检查一个实例是否声称自己是健康的；合成监控检查一个用户是否能够完成一个旅程。
- [服务等级目标](../服务等级目标/)：合成检查的成功率可以充当一个可用性指标，尤其是对于低流量的服务。
- [黄金信号](../黄金信号/)：延迟、流量、错误和饱和度的内部视图；合成检查是外部视图。
- [应用指标](../应用指标/)：合成检查的结果会像任何其他指标一样被记录并据以发出警报。
- [金丝雀发布](../金丝雀发布/)：尽管使用了相同的词汇，但两者并无关联；不过，针对金丝雀组进行的合成检查是一道很好的发布关卡。
- [异常跟踪](../异常跟踪/)：当一个合成检查失败时，跟踪器中常常存有解释它的那个服务端异常。
- [运行手册](../运行手册/)：每一个会进行呼叫的合成检查都应当链接到一份运行手册。
- [混沌工程](../混沌工程/)：合成检查是实验中一个方便的稳态信号。

## 参考文献与延伸阅读

- Wikipedia，“Synthetic monitoring”。<https://en.wikipedia.org/wiki/Synthetic_monitoring>
- Wikipedia，“Website monitoring”。<https://en.wikipedia.org/wiki/Website_monitoring>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 6 章，“Monitoring Distributed Systems”，其中对比了黑盒监控与白盒监控。<https://sre.google/sre-book/monitoring-distributed-systems/>
- Betsy Beyer、Niall Richard Murphy、David K. Rensin、Kent Kawahara 和 Stephen Thorne（编），*The Site Reliability Workbook*，O'Reilly，2018 年，“Monitoring”一章。<https://sre.google/workbook/monitoring/>
- Amazon Web Services，“Synthetic monitoring (canaries)”，Amazon CloudWatch User Guide。<https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Synthetics_Canaries.html>
- Microsoft，“Application Insights availability tests”，Azure Monitor 文档。<https://learn.microsoft.com/en-us/azure/azure-monitor/app/availability-overview>
- Google Cloud，Cloud Monitoring 关于在线检查的文档。<https://cloud.google.com/monitoring/uptime-checks>
- Datadog，“Synthetic Monitoring”文档。<https://docs.datadoghq.com/synthetics/>
- Wikipedia，“Real user monitoring”。<https://en.wikipedia.org/wiki/Real_user_monitoring>
