---
title: 外部化配置
slug: 外部化配置
category: cloud
kind: pattern
summary: 把在环境之间有所不同或者在运行时会改变的设置保持在可部署的工件之外，并让应用程序从它的环境或一个配置存储中读取它们。
aliases:
  - 外部配置存储
  - 配置服务器
  - 集中式配置
  - External Configuration Store
  - Configuration Server
  - Centralized Configuration
tags:
  - configuration
  - deployment
  - microservices
  - operations
related:
  - 十二要素应用
  - 密钥管理
  - 功能开关
  - 一次构建-多次部署
  - 快速失败
  - 组件配置器模式
  - 不可变基础设施
  - 约定优于配置
---
# 外部化配置

## 概要

外部化配置把诸如数据库端点、凭据引用、超时、限制和功能开关之类的设置移出代码，也移出构建工件。应用程序在启动时或者在运行时，从它的环境或者一个专用的配置存储中读取它们。这样，一个工件就可以在开发、预发布和生产环境中原封不动地运行，而运维人员可以在不重新构建的情况下改变行为。

## 别名

外部配置存储（External Configuration Store，Microsoft 的云设计模式中使用的名字）、配置服务器（configuration server）、集中式配置（centralized configuration）。

## 意图

把应用程序做什么，与它在何处以及如何被配置来运行分离开来，使同一个构建可以在各个环境之间被晋级，设置可以在不重新部署代码的情况下被改变和审计，并且许多实例或服务可以共享一个一致的配置来源。

## 问题

一个支付团队在三个环境中运行着一个退款服务。数据库 URL、支付提供商端点、重试限制以及无需经理批准的最大退款金额，都存在于一个被打包进容器镜像的 `config.production.json` 文件中。预发布环境有它自己的文件，而每一位开发者都保存着一个大体上保持同步的本地文件。

问题如期而至。一个提供商轮换了它的端点，而团队必须在一次变更冻结期间重新构建并重新部署每一个与它对话的服务。有人不小心用生产环境的文件构建了预发布环境的镜像，而预发布环境把测试退款发送给了真实的提供商。财务部门希望在一次欺诈激增期间，今天就把审批阈值从 500 降低到 250，却被告知这需要一次发布。而当十二个实例在一个负载均衡器后面运行时，没有简单的办法来确定它们都在使用同一个阈值，因为其中有两个是从一个较旧的镜像启动的。

这些设置并不真正是代码的一部分。它们描述的是代码运行所处的环境，并且它们按照一个不同的时间表、由不同的人决定而改变。

## 背景与制约因素

- **一次构建，多次部署。** 你所测试过的工件，应当就是你在生产环境中所运行的那个工件；按环境重新构建会破坏这一点。参见[一次构建，多次部署](../一次构建-多次部署/)。
- **不同的变化速率。** 代码随着发布而变化；端点、限制和开关随着运维和业务决策而变化。
- **跨实例的一致性。** 许多实例和服务应当在共享的设置上达成一致。
- **安全性。** 一个糟糕的配置值可以像一次糟糕的部署一样确定无疑地拖垮生产环境，而且更快，因为它常常会跳过评审和测试。
- **机密。** 有些设置是凭据，它们需要比普通设置更严格的存储、访问控制和轮换。
- **可用性。** 如果配置来自一个远程存储，这个存储就会成为启动的一个依赖，甚至可能成为每一个请求的一个依赖。
- **可审计性。** 人们想要知道谁改变了哪个值、在什么时候、为什么。

## 解决方案

把配置当作一个由环境提供的输入，而永远不是某种被编译进去的东西。microservices.io 把这描述为外部化所有的配置，使服务在启动时从一个外部来源读取它。Microsoft 的外部配置存储更进一步：它把配置移到一个由好几个应用程序读取的、共享的、集中式的存储中，并带有版本控制和变更通知。

有两种主要的交付模型，而许多系统两者都使用：

- **推送（由环境提供）。** 部署平台以[环境变量](https://en.wikipedia.org/wiki/Environment_variable)、被挂载的文件或命令行参数的形式注入设置。[十二要素应用](../十二要素应用/)方法论推荐使用环境变量。Kubernetes 的 ConfigMap 和 Secret 就是以这种方式工作的。
- **拉取（配置服务）。** 应用程序在启动时从一个配置服务器或存储中获取设置，并且可以选择性地轮询或订阅变更。Spring Cloud Config、Azure App Configuration、AWS AppConfig、Consul 的键值存储和 etcd 都是例子。

参与者有：

- **应用程序**：把它所需要的设置声明为一个有类型的模式，并通过一个配置组件读取它们，而从不临时地从环境中读取。
- **配置来源**：代码中的默认值、环境变量或文件，以及一个远程存储，按一个规定的优先级分层。
- **配置存储**：一个外部的、带版本的、受访问控制的设置存储，常常带有按环境划分的标签和变更历史。
- **机密存储**：一个用于凭据的单独系统；配置只持有对机密的引用。参见[密钥管理](../密钥管理/)。
- **加载器和校验器**：合并来源，校验结果，并在配置无效时拒绝启动，正如[快速失败](../快速失败/)那样。
- **变更监听器**（可选）：在不重启的情况下应用安全的运行时变更，并在存储无法访问时保留最后已知良好的值。

外部化配置关乎的是*设置存在于何处*。[功能开关](../功能开关/)是对配置的一种用法，用来切换代码路径，常常通过同一个存储来交付。[约定优于配置](../约定优于配置/)关乎的是从一开始就需要更少的设置。

## 结构

```mermaid
flowchart LR
    subgraph Build
        IMG["One container image"]
    end
    subgraph Environments
        DEV["Dev env vars"]
        PROD["Prod env vars"]
    end
    STORE[("Configuration store (versioned, labeled)")]
    SECRETS[("Secret store")]
    IMG --> APP1["Instance in staging"]
    IMG --> APP2["Instances in production"]
    DEV --> APP1
    PROD --> APP2
    STORE -->|"startup load + change polling"| APP2
    STORE --> APP1
    SECRETS -->|"resolved references"| APP2
```

同一个镜像在所有地方运行。每一个环境注入一小组引导值（读取哪个存储、哪个标签、实例的身份）。应用程序使用那个身份从存储中加载它的完整配置，从机密存储中解析机密引用，校验所有东西，然后启动。在生产环境中，它会轮询存储，查看那些被标记为可以在运行时安全改变的设置是否有变更。

## 示例

这个加载器对默认值、环境变量和一个远程存储进行分层；把结果校验为一个有类型的、被冻结的对象；在启动时快速失败；并在后台刷新动态设置，同时保留最后已知良好的快照。

```typescript
interface RefundServiceConfig {
  databaseUrl: string;
  provider: { baseUrl: string; timeoutMs: number; maxRetries: number };
  refunds: { approvalThresholdCents: number; dailyLimitCents: number };
  features: { instantRefunds: boolean };
}

type FlatConfig = Record<string, string>;

class ConfigError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid configuration:\n  ${problems.join("\n  ")}`);
    this.name = "ConfigError";
  }
}

const defaults: FlatConfig = {
  "provider.timeoutMs": "2000",
  "provider.maxRetries": "2",
  "features.instantRefunds": "false",
};

// REFUNDS__PROVIDER__TIMEOUT_MS=3000 becomes "provider.timeoutMs".
function fromEnvironment(env: Record<string, string | undefined>, prefix = "REFUNDS__"): FlatConfig {
  const result: FlatConfig = {};
  for (const [name, value] of Object.entries(env)) {
    if (!name.startsWith(prefix) || value === undefined) continue;
    const key = name
      .slice(prefix.length)
      .split("__")
      .map((part) => part.toLowerCase().replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()))
      .join(".");
    result[key] = value;
  }
  return result;
}

function parse(flat: FlatConfig): RefundServiceConfig {
  const problems: string[] = [];
  const str = (key: string): string => {
    const v = flat[key];
    if (!v) problems.push(`${key} is required`);
    return v ?? "";
  };
  const int = (key: string, min: number, max: number): number => {
    const n = Number(flat[key]);
    if (!Number.isInteger(n) || n < min || n > max) problems.push(`${key} must be an integer in [${min}, ${max}], got "${flat[key]}"`);
    return n;
  };
  const bool = (key: string): boolean => {
    if (!["true", "false"].includes(flat[key] ?? "")) problems.push(`${key} must be true or false`);
    return flat[key] === "true";
  };

  const config: RefundServiceConfig = {
    databaseUrl: str("databaseUrl"),
    provider: { baseUrl: str("provider.baseUrl"), timeoutMs: int("provider.timeoutMs", 100, 30_000), maxRetries: int("provider.maxRetries", 0, 5) },
    refunds: {
      approvalThresholdCents: int("refunds.approvalThresholdCents", 0, 10_000_000),
      dailyLimitCents: int("refunds.dailyLimitCents", 0, 1_000_000_000),
    },
    features: { instantRefunds: bool("features.instantRefunds") },
  };
  if (config.refunds.approvalThresholdCents > config.refunds.dailyLimitCents) {
    problems.push("refunds.approvalThresholdCents cannot exceed refunds.dailyLimitCents");
  }
  if (problems.length > 0) throw new ConfigError(problems);
  return Object.freeze(config);
}

interface ConfigStoreClient {
  // Returns undefined when nothing changed since the given ETag.
  fetch(label: string, etag?: string): Promise<{ values: FlatConfig; etag: string } | undefined>;
}

class ConfigProvider {
  private current!: RefundServiceConfig;
  private etag?: string;
  private remote: FlatConfig = {};
  private readonly listeners: ((next: RefundServiceConfig, prev: RefundServiceConfig) => void)[] = [];

  constructor(
    private readonly store: ConfigStoreClient,
    private readonly label: string,
    private readonly env: Record<string, string | undefined>,
  ) {}

  // Precedence: defaults < remote store < environment (so operators can override in an emergency).
  private build(): RefundServiceConfig {
    return parse({ ...defaults, ...this.remote, ...fromEnvironment(this.env) });
  }

  async load(): Promise<RefundServiceConfig> {
    const result = await this.store.fetch(this.label);
    if (!result) throw new Error(`Configuration label "${this.label}" not found`);
    this.remote = result.values;
    this.etag = result.etag;
    this.current = this.build(); // throws ConfigError: the process should exit
    return this.current;
  }

  get(): RefundServiceConfig {
    return this.current;
  }

  onChange(listener: (next: RefundServiceConfig, prev: RefundServiceConfig) => void): void {
    this.listeners.push(listener);
  }

  startPolling(intervalMs: number): () => void {
    const timer = setInterval(async () => {
      try {
        const result = await this.store.fetch(this.label, this.etag);
        if (!result) return;
        const previousRemote = this.remote;
        this.remote = result.values;
        let next: RefundServiceConfig;
        try {
          next = this.build();
        } catch (error) {
          this.remote = previousRemote; // keep last known good
          console.error("Rejected configuration update", (error as ConfigError).problems);
          return;
        }
        const prev = this.current;
        this.current = next;
        this.etag = result.etag;
        this.listeners.forEach((l) => l(next, prev));
      } catch (error) {
        console.warn("Configuration store unreachable; keeping current values", error);
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }
}
```

用法是在每一次做出决策时都通过提供者读取配置，使运行时的变更无需重启就能生效。那些无法在运行时安全改变的设置，例如数据库 URL，只读取一次。

```typescript
declare const storeClient: ConfigStoreClient;
declare function connectDatabase(url: string): Promise<unknown>;
declare const env: Record<string, string | undefined>; // process.env in Node

const config = new ConfigProvider(storeClient, env.CONFIG_LABEL ?? "production", env);

try {
  const initial = await config.load();
  await connectDatabase(initial.databaseUrl); // startup-only setting
} catch (error) {
  console.error(error instanceof ConfigError ? error.message : error);
  throw error; // let the orchestrator restart us; never run on half-valid configuration
}

config.onChange((next, prev) => {
  if (next.databaseUrl !== prev.databaseUrl) {
    console.warn("databaseUrl changed in the store; it takes effect on the next restart");
  }
});
const stopPolling = config.startPolling(30_000);

function requiresApproval(amountCents: number): boolean {
  return amountCents > config.get().refunds.approvalThresholdCents; // dynamic setting
}
```

当财务部门在配置存储中把阈值降低到 25,000 美分时，每一个实例都会在三十秒之内拾取到它。如果有人错误地输入了“25k”，这次更新就会被拒绝，一条错误会被记录下来，而实例会保留之前的值，而不是崩溃或批准所有东西。

## 何时使用

- 同一个构建在好几个只在设置上有所不同的环境、区域或租户中运行。
- 设置按照一个与代码不同的时间表变化，或者由与代码不同的人拥有。
- 许多实例或服务必须共享一致的设置，例如端点或限制。
- 你想要一条审计轨迹以及对配置变更的回滚。
- 运维人员需要在不进行发布的情况下快速调整行为（节流、阈值、终止开关）。
- 你运行着容器或无服务器函数，在那里把设置烘焙进镜像或软件包会与平台的模型相抵触。

## 何时不使用

- 对于那些真正是程序逻辑的一部分、只应当随着代码评审和测试而改变的值，例如算法常量或者无论如何都需要代码变更的业务规则。把它们外部化会让变更躲过评审。
- 对于存储在普通配置中的机密。把凭据保存在一个专用的机密存储中，并引用它们；参见[密钥管理](../密钥管理/)。
- 对于一个小工具或一个单一环境的脚本，在那里一个本地文件更简单，而一个远程存储是一个新的依赖。
- 当存储上没有校验或变更控制时。一个未经校验的中央存储会让一个笔误同时破坏每一个服务。
- 对于每个请求的业务数据。配置是用于设置的，而不是用于属于一个数据库的租户记录或价格表的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一个工件在所有环境之间被晋级 | 配置变成了一个可能破坏生产环境的可部署的东西 |
| 无需重新构建或重新部署就能改变设置 | 一个远程存储是启动和可用性的又一个依赖 |
| 跨实例和服务的一致的值 | 运行时的变更比代码变更更难测试 |
| 集中的审计、版本控制和回滚 | 行为现在依赖于在源代码中不可见的值 |
| 代码与环境的清晰分离 | 动态重新加载带来了并发和一致性的问题 |
| 支持紧急的运维控制 | 蔓延：几百个没有人敢移除的设置 |

核心矛盾在于灵活性与安全性之间。你外部化的每一个设置都是一个你可以快速转动的控制，同时也是一种在没有代码评审、测试和分阶段推出的保护下快速破坏东西的方式。以与对待代码同样的纪律来对待配置变更：有类型的模式、加载时的校验、对生产环境变更的评审、对有风险的值的分阶段推出，以及一种快速回到之前版本的方式。

## 实现要点

- **在边缘进行校验。** 一次性地把配置解析为一个有类型的对象，拒绝无效的值，并在启动时失败，而不是在第一个使用了一个糟糕的值的请求时失败。
- **把机密分离出来。** 在配置中存储机密引用（一个保险库路径或机密名称），并通过一个有着它自己的访问策略和轮换机制的机密存储来解析它们。
- **决定哪些设置是动态的。** 把设置标记为仅限启动时或可重新加载的。在实时流量之下重新加载一个连接字符串，与改变一个阈值是一种截然不同的操作。
- **保留最后已知良好的值。** 如果存储无法访问或者返回了无效的数据，就用当前的值继续运行。在本地缓存最后一份良好的快照，使实例可以在一次存储中断期间重启。
- **显式地定义优先级。** 一个常见的顺序是默认值，然后是共享存储，然后是特定于环境的存储，然后是环境变量。记录下它，并在启动时记录每一个值的来源（但不要记录机密的值）。
- **进行版本控制和打标签。** 按环境和按应用程序使用标签或命名空间，保留历史，并在发布与配置版本必须一起改变时把它们联系在一起。
- **逐步推出有风险的变更。** 有些存储支持配置的分阶段部署，并在告警时自动回滚；AWS AppConfig 就是一个例子。
- **测试配置。** 在流水线中针对每一个环境的配置运行同样的校验，使一个糟糕的值在到达存储之前就被捕获。

## 已知应用

- 十二要素应用方法论规定把配置存储在环境中，与代码分离。
- Kubernetes 的 ConfigMap 和 Secret 以环境变量或被挂载的文件的形式把设置注入到 Pod 中。
- Spring Cloud Config 提供了一个以 Git 或其他存储为后端、带有客户端刷新功能的配置服务器。
- Azure App Configuration 和 AWS AppConfig 是带有标签、历史和功能标志的托管配置存储。
- HashiCorp Consul 的键值存储和 etcd 经常被用作带有监视支持的配置后端。

## 相关模式

- [十二要素应用](../十二要素应用/)：它的第三个要素“配置”是对这个模式被引用得最广泛的表述。
- [密钥管理](../密钥管理/)：处理配置中必须被保密和轮换的那个子集。
- [功能开关](../功能开关/)：使用外部化的设置在运行时切换行为。
- [一次构建，多次部署](../一次构建-多次部署/)：依赖于配置位于工件之外。
- [快速失败](../快速失败/)：在配置无效时拒绝启动。
- [组件配置器模式](../组件配置器模式/)：在运行时重新配置组件，是动态配置的一个更古老的、对象层面的近亲。
- [不可变基础设施](../不可变基础设施/)：固定工件和服务器，这把所有可变的东西都推进了配置之中。
- [约定优于配置](../约定优于配置/)：减少你所需要的配置的总量。

## 参考文献与延伸阅读

- Microsoft，“External Configuration Store pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/external-configuration-store>
- Chris Richardson，“Pattern: Externalized configuration”，microservices.io。<https://microservices.io/patterns/externalized-configuration.html>
- Chris Richardson，*Microservices Patterns*，Manning，2018 年，第 11 章“Developing production-ready services”。<https://www.manning.com/books/microservices-patterns>
- Adam Wiggins，“The Twelve-Factor App: III. Config”。<https://12factor.net/config>
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年，第 2 章“Configuration Management”。
- Microsoft，“What is Azure App Configuration?”。<https://learn.microsoft.com/en-us/azure/azure-app-configuration/overview>
- AWS，“What is AWS AppConfig?”，AWS AppConfig 用户指南。<https://docs.aws.amazon.com/appconfig/latest/userguide/what-is-appconfig.html>
- Spring，“Spring Cloud Config”参考文档。<https://docs.spring.io/spring-cloud-config/reference/>
- Kubernetes 文档，“ConfigMaps”。<https://kubernetes.io/docs/concepts/configuration/configmap/>
