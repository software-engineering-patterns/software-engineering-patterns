---
title: 一次构建，多次部署
slug: 一次构建-多次部署
category: devops
kind: pattern
summary: 把每一个版本只构建一次，形成一个单一的不可变产物，然后在每一个环境中推进同一个产物，并以运行时配置的形式提供环境之间的差异。
aliases:
  - 二进制文件只构建一次
  - 产物推进
  - Only Build Your Binaries Once
  - Artifact Promotion
tags:
  - devops
  - continuous-delivery
  - deployment
  - supply-chain
related:
  - 部署流水线
  - 持续交付
  - 外部化配置
  - 不可变基础设施
  - gitops
  - 语义化版本
  - 快速失败
  - 密钥管理
---
# 一次构建，多次部署

## 概要

一次构建，多次部署意味着把一个给定的提交编译并打包成一个产物，以不可变的方式标识它（通过一个内容摘要或唯一的版本），并把那个确切的产物部署到测试、预发布和生产环境中。没有任何东西会针对每一个环境重新构建。环境之间的任何差异，例如数据库 URL 或功能设置，都在部署时或运行时提供，永远不会被固化到构建中。

## 别名

“二进制文件只构建一次”（Only build your binaries once），这是 Jez Humble 和 David Farley 在 *Continuous Delivery* 中为这种实践使用的名称。也称为产物推进（artifact promotion），或者“推进，而不是重新构建”。

## 意图

保证在生产环境中运行的产物与通过了之前每一个测试阶段的那个产物逐字节相同，使测试结果真正适用于你所发布的东西。

## 问题

一个开票团队有一条带有三个分支的流水线：`develop`、`release` 和 `main`。每一个分支在发生变化时都会构建它自己的 Docker 镜像，并用环境名称打上标签：`invoicing:staging`、`invoicing:prod`。预发布构建设置了 `NODE_ENV=staging`，并打包了一个预发布配置文件；生产构建则打包了一个生产配置文件。

一次发布在预发布环境中通过了一周的测试。在发布的那一天，团队合并到 `main`，生产构建运行，而部署成功了。在一个小时之内，PDF 生成对每一个客户都失败了。调查显示，在预发布构建和生产构建之间，一个传递依赖发布了一个带有破坏性变化的新的次版本，而生产构建拾取了它，因为在那个构建步骤中锁文件没有得到遵守。生产环境中的镜像从来没有被测试过。生产配置文件也没有被测试过，而其中有一个队列名称的拼写错误。

团队测试的是一样东西，交付的却是另一样东西。每一次重新构建都是一个机会，让一个不同的编译器、基础镜像、依赖解析或构建标志改变输出，而每一个特定于环境的构建都会固化只在那个环境中才会被用到的配置。

## 背景与制约因素

- **构建并不能可靠地重现。** 浮动的依赖版本、基础镜像的更新、时间戳以及构建机器之间的差异都会改变输出。[可重现构建](https://en.wikipedia.org/wiki/Reproducible_builds)是可能的，但需要刻意的努力。
- **测试是关于一个特定产物的证据。** 一次通过的测试，对于之后从同一个提交构建出来的一个不同的二进制文件什么也说明不了。
- **环境之间存在合理的差异。** 主机名、凭据、容量设置和第三方端点在预发布和生产环境中是不相同的。
- **速度很重要。** 为每一个环境重新构建会浪费流水线的时间，有时每一个阶段要浪费好几分钟。
- **可追溯性是必需的。** 事故响应人员和审计人员需要从一个正在运行的进程追溯到产生它的那个确切的提交和构建。
- **密钥不能存在于产物中。** 任何被固化到一个镜像中的东西，都可以被任何能够拉取它的人读取。

## 解决方案

把交付过程拆分为三个不同的步骤，就像[十二要素应用](https://12factor.net/build-release-run)方法论所称的那样：构建、发布和运行。构建步骤把一个提交一次性地变成一个产物。发布步骤把那个产物与一个环境的配置结合起来。运行步骤执行这个发布。

构建发生在[部署流水线](../部署流水线/)的开始处，紧接在[持续集成](../持续集成/)检查之后。产物被发布到一个仓库中，并以不可变的方式被标识：一个诸如 `sha256:3f1c...` 之类的容器镜像摘要，或者一个仓库拒绝覆盖的版本号。之后的每一个阶段，从集成测试到生产环境，都会拉取那个标识符。阶段之间的推进意味着记录这个产物通过了一个阶段，并允许下一个阶段部署它；它永远不意味着重新构建。

应用被编写为在启动时通过[外部化配置](../外部化配置/)读取特定于环境的值，验证它们，并在它们有误时拒绝启动。密钥在运行时来自一个密钥存储。

参与者有：

- **构建阶段**：每一个提交编译、打包并标记产物一次。
- **产物仓库**：以不可变的方式存储产物；例子包括容器镜像仓库和[二进制仓库管理器](https://en.wikipedia.org/wiki/Binary_repository_manager)。
- **产物标识符**：一个内容摘要或唯一的版本，与源提交和构建元数据一起被记录下来。
- **推进记录**：一个给定的产物通过了一个给定阶段的证据，常常是一份签名的证明。
- **环境配置**：在部署时或运行时提供的、每一个环境各自的值。
- **部署阶段**：每一个阶段都按照标识符拉取同一个产物，并把它与自己的配置结合起来。

## 结构

```mermaid
flowchart LR
    Commit[Commit abc123] --> Build[Build once]
    Build --> Repo[(Artifact repository: digest sha256:3f1c)]
    Repo --> Test[Test env]
    Repo --> Stage[Staging]
    Repo --> Prod[Production]
    CfgT[Test config] --> Test
    CfgS[Staging config] --> Stage
    CfgP[Production config and secrets] --> Prod
    Test -->|attest: passed| Repo
    Stage -->|attest: passed| Repo
```

一个提交产生一个产物。每一个环境都拉取同一个摘要，并提供它自己的配置。每一个通过的阶段都会针对这个摘要记录一份证明，而下一个阶段在部署之前会检查那些证明。因此，生产环境运行的恰恰就是测试和预发布环境所验证过的那些字节，再结合上作为唯一预期差异的配置。

## 示例

有两段 TypeScript 让这一切得以运转。首先，应用在启动时加载所有特定于环境的设置，并在任何东西缺失或格式错误时快速失败，使一个配置错误在发布开始时就被捕获，而不是在生成第一张发票时。

```typescript
export interface InvoicingConfig {
  environment: "test" | "staging" | "production";
  databaseUrl: URL;
  invoiceQueueName: string;
  pdfServiceUrl: URL;
  maxInvoiceLines: number;
}

export class ConfigError extends Error {
  constructor(problems: string[]) {
    super(`Invalid configuration:\n  - ${problems.join("\n  - ")}`);
    this.name = "ConfigError";
  }
}

export function loadConfig(env: Record<string, string | undefined>): InvoicingConfig {
  const problems: string[] = [];

  const required = (key: string): string => {
    const value = env[key]?.trim();
    if (!value) problems.push(`${key} is required`);
    return value ?? "";
  };
  const url = (key: string): URL => {
    const raw = required(key);
    try {
      return new URL(raw);
    } catch {
      if (raw) problems.push(`${key} is not a valid URL`);
      return new URL("http://invalid.local");
    }
  };

  const environment = required("APP_ENV");
  if (environment && !["test", "staging", "production"].includes(environment)) {
    problems.push(`APP_ENV must be test, staging, or production, got "${environment}"`);
  }

  const maxLines = Number(env["MAX_INVOICE_LINES"] ?? "500");
  if (!Number.isInteger(maxLines) || maxLines <= 0) problems.push("MAX_INVOICE_LINES must be a positive integer");

  const config: InvoicingConfig = {
    environment: environment as InvoicingConfig["environment"],
    databaseUrl: url("DATABASE_URL"),
    invoiceQueueName: required("INVOICE_QUEUE_NAME"),
    pdfServiceUrl: url("PDF_SERVICE_URL"),
    maxInvoiceLines: maxLines,
  };

  if (problems.length > 0) throw new ConfigError(problems);
  return config;
}

// At startup: the same image reads different values in each environment.
const config = loadConfig(process.env);
console.info(JSON.stringify({ event: "startup", environment: config.environment, build: process.env.BUILD_DIGEST }));
```

其次，流水线中的推进步骤按照摘要进行部署，并拒绝任何没有通过之前阶段的产物。它根本没有构建步骤。

```typescript
export type Stage = "test" | "staging" | "production";

const prerequisites: Record<Stage, Stage[]> = {
  test: [],
  staging: ["test"],
  production: ["test", "staging"],
};

export interface Attestation {
  digest: string;
  stage: Stage;
  passed: boolean;
  pipelineRunId: string;
}

export interface ArtifactRepository {
  exists(image: string, digest: string): Promise<boolean>;
  attestations(digest: string): Promise<Attestation[]>;
  attest(attestation: Attestation): Promise<void>;
}

export interface Deployer {
  deploy(stage: Stage, imageRef: string): Promise<void>;
  smokeTest(stage: Stage): Promise<boolean>;
}

export async function promote(
  image: string,
  digest: string,
  target: Stage,
  runId: string,
  repo: ArtifactRepository,
  deployer: Deployer,
): Promise<void> {
  if (!/^sha256:[0-9a-f]{64}$/.test(digest)) {
    throw new Error(`Refusing mutable reference "${digest}"; promote by content digest`);
  }
  if (!(await repo.exists(image, digest))) throw new Error(`${image}@${digest} is not in the repository`);

  const passed = new Set((await repo.attestations(digest)).filter((a) => a.passed).map((a) => a.stage));
  const missing = prerequisites[target].filter((s) => !passed.has(s));
  if (missing.length > 0) {
    throw new Error(`${digest} has not passed: ${missing.join(", ")}`);
  }

  await deployer.deploy(target, `${image}@${digest}`);
  const healthy = await deployer.smokeTest(target);
  await repo.attest({ digest, stage: target, passed: healthy, pipelineRunId: runId });
  if (!healthy) throw new Error(`Smoke tests failed in ${target} for ${digest}`);
}

// Pipeline usage: the digest came from the single build stage earlier in this run.
await promote(
  "registry.example.com/invoicing",
  "sha256:3f1c9a0e7b6d5c4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f",
  "production",
  "run-8812",
  artifactRepo,
  kubernetesDeployer,
);

declare const artifactRepo: ArtifactRepository;
declare const kubernetesDeployer: Deployer;
```

有了这些，问题中那次发布日的失败就不可能发生了。生产部署使用的是通过了预发布环境的那个摘要，所以依赖就是经过测试的那一个。队列名称的拼写错误位于配置中，而快速失败的加载器会在新版本启动的那一刻报告它，通常是在一次[滚动部署](../滚动部署/)或[金丝雀发布](../金丝雀发布/)期间，它会在任何客户受到影响之前停下来。

## 何时使用

- 在一个提交与生产环境之间有不止一个环境，而较早的环境中的测试结果本来就是为了证明发布的合理性。
- 你的构建并不是完全可重现的，除非你在这方面投入了大量的精力，否则几乎总是如此。
- 你需要从一个正在运行的产物追溯到它的提交、构建和测试证据。
- 流水线很慢，而在每一个阶段都重新构建会浪费时间。
- 你正在采用[持续交付](../持续交付/)，在那里每一个提交都应当是一个发布候选。

## 何时不使用

- 当目标平台确实需要不同的二进制文件时（例如，为不同的处理器架构或操作系统分别进行的构建）。为每一个目标构建一次，然后推进那些产物中的每一个。
- 对于应用商店会重新签名或重新打包构建的移动应用商店发布；在提交到商店之前遵循这个原则，并接受商店的那一步。
- 当配置确实必须被编译进去时，例如某些嵌入式固件。如果硬件允许，优先使用一个带有配置分区的单一构建；否则，单独测试每一个变体。
- 如果特定于环境的行为是以分散在代码中的 `if (env === "production")` 分支来实现的。先修复这一点；否则，同一个产物会以测试从未见过的方式表现出不同的行为。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 生产环境运行的恰恰就是经过测试的东西 | 需要纪律来让配置远离构建 |
| 更快的流水线：一次构建，多次部署 | 应用必须在运行时加载并验证配置 |
| 从摘要到提交和证据的清晰可追溯性 | 产物仓库需要保留策略和访问控制 |
| 回滚就是重新部署一个已知的、较早的摘要 | 内联了环境值的前端包需要额外的工作 |
| 使签名和供应链证明成为可能 | 配置本身变成了一样需要测试和版本控制的新东西 |

核心矛盾在于构建时的便利与发布时的信心之间。把配置固化到构建中很方便：一个文件、一个地方、无需在运行时加载。但这意味着每一个环境都会得到一个不同的产物，而测试证据就不再能传递过去。一次构建，多次部署把环境之间的差异移到了系统的边缘，在那里它们是显式的、很小的。代价是多一点运行时的管道工作；收获是“它通过了预发布环境”终于对生产环境有了意义。

## 实现要点

- **按摘要推进，而不是按标签。** 诸如 `latest` 或 `staging` 之类的标签是可变的指针。记录并部署内容摘要；只把标签用作对人友好的标识。
- **让仓库成为不可变的。** 配置镜像仓库或软件包仓库，使其拒绝覆盖一个已有的版本。
- **记录构建元数据。** 嵌入或附加提交 SHA、构建时间和流水线运行 ID。通过一个版本端点和日志把它们暴露出来。
- **签名并证明。** 诸如 SLSA（软件产物供应链级别）之类的供应链框架和诸如 Sigstore 之类的工具让你可以对产物进行签名并记录来源，使部署可以验证一个产物来自何处。
- **处理前端构建。** 单页应用常常在构建时内联环境值。改为提供一个小的运行时配置文件，或者在部署时把值注入到 HTML 中。
- **单独对配置进行版本控制。** 配置的变化也是变化。把它们保存在版本控制中，审查它们，并让它们经过同样的阶段进行部署，常常使用 [GitOps](../gitops/)。
- **让密钥远离产物。** 在运行时从一个密钥存储中加载它们；参见[密钥管理](../密钥管理/)。
- **与不可变基础设施的关系。** [不可变基础设施](../不可变基础设施/)把同样的规则应用于整个服务器镜像：构建一次，测试，然后进行替换而不是修改。一次构建，多次部署关注的是应用产物以及它在各个环境之间的旅程。
- **版本号是给人看的。** [语义化版本](../语义化版本/)传达的是兼容性，但保证同一性的是摘要。

## 已知应用

- 诸如 Docker Hub、Amazon ECR 和 Azure Container Registry 之类的容器镜像仓库按照内容摘要来定位镜像，并支持标签不可变的设置。
- 诸如 JFrog Artifactory 和 Sonatype Nexus 之类的二进制仓库管理器支持在仓库之间推进产物，而无需重新构建。
- Kubernetes 部署可以按照摘要引用镜像（`image@sha256:...`），使清单锁定确切的字节。
- SLSA 框架定义了让被推进的产物变得可验证的来源要求。

## 相关模式

- [部署流水线](../部署流水线/)：其第一个阶段构建产物、后面的阶段推进它的那条流水线。
- [持续交付](../持续交付/)：依赖于这种实践，使每一个候选都以它被发布的样子接受测试。
- [外部化配置](../外部化配置/)：应用这一侧的使能手段，让环境值远离产物。
- [不可变基础设施](../不可变基础设施/)：应用于服务器镜像的、同样的一次构建纪律。
- [GitOps](../gitops/)：通过拉取请求进行的推进，把一个摘要从一个环境的声明移到下一个环境的声明中。
- [快速失败](../快速失败/)：在启动时验证配置，使错误在部署时就浮现出来。
- [语义化版本](../语义化版本/)：位于不可变标识符之上的、人类可读的版本。
- [密钥管理](../密钥管理/)：凭据的来源，而不是产物。

## 参考文献与延伸阅读

- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。第 5 章，“Anatomy of the Deployment Pipeline”，描述了“Only Build Your Binaries Once”。<https://martinfowler.com/books/continuousDelivery.html>
- Adam Wiggins，*The Twelve-Factor App*，“V. Build, release, run”。<https://12factor.net/build-release-run>
- Adam Wiggins，*The Twelve-Factor App*，“III. Config”。<https://12factor.net/config>
- Jez Humble，continuousdelivery.com。<https://continuousdelivery.com/>
- Nicole Forsgren、Jez Humble 和 Gene Kim，*Accelerate: The Science of Lean Software and DevOps*，IT Revolution，2018 年。<https://itrevolution.com/product/accelerate/>
- SLSA，“Supply-chain Levels for Software Artifacts”规范。<https://slsa.dev/spec/v1.0/>
- Sigstore 文档。<https://docs.sigstore.dev/>
- Kief Morris，“ImmutableServer”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/ImmutableServer.html>
