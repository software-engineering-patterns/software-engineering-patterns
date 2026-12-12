---
title: 隔离区
slug: 隔离区
category: cloud
kind: pattern
summary: 把诸如软件包、容器镜像和操作系统镜像之类的第三方工件保存在一个隔离的区域中，直到一个自动化的流程验证了它们，并把它们标记为可以安全使用。
aliases:
  - 工件隔离区
  - 依赖隔离区
  - Artifact Quarantine
  - Dependency Quarantine
tags:
  - security
  - supply-chain
  - devops
  - governance
related:
  - 守门人
  - 纵深防御
  - 部署流水线
  - 策略即代码
  - 沙箱
  - 一次构建-多次部署
  - 零信任架构
---
# 隔离区

## 概要

隔离区模式把每一个来自你的团队之外的工件都视为不受信任的，直到被证明并非如此。新的软件包、容器镜像、基础设施模块和供应商镜像落在一个隔离的存储中，通过一组规定的自动化检查，然后才被发布到一个允许构建和部署使用的受信任存储中。任何失败的东西都会被锁起来。

## 别名

工件隔离区（Artifact quarantine）和依赖隔离区（dependency quarantine）。仓库产品常常把执行点称为仓库防火墙（repository firewall）。

## 意图

确保第三方软件只有在依照明确的、经组织批准的标准被验证之后才会进入你的工作负载，并使消费一个没有通过验证的工件成为不可能。

## 问题

一个平台团队运行着几百个服务。开发者每当需要时就添加 npm 软件包，从公共容器仓库拉取基础镜像，并从社区仓库复制 Terraform 模块。构建直接从公共互联网获取依赖。

一个星期一，一个日志库所依赖的一个流行软件包发布了一个新的补丁版本。维护者的账户被攻破了，而新版本包含一个读取环境变量并把它们发送到一个远程服务器的安装后脚本。因为服务只固定了主版本号，那天运行的每一次构建都拉取了这个新补丁。CI 运行器在它们的环境中持有部署凭据。等到有人注意到安全公告时，已经有几十次构建执行了这个脚本。

团队自己的代码中没有任何东西是错的。弱点在于外部代码到达他们的系统所经由的那条路径：在“有人发布了这个”与“我们的构建执行了它”之间没有任何检查点。这种形态的真实事故，例如仿冒名称的软件包、被劫持的维护者账户以及依赖混淆攻击，被统称为[供应链攻击](https://en.wikipedia.org/wiki/Supply_chain_attack)。之后扫描完成的应用程序会发现一些问题，但到那时，恶意代码已经在你的构建基础设施上运行过了。

## 背景与制约因素

- **第三方软件是不可避免的。** 现代应用程序大多是开源依赖、公共基础镜像和供应商组件。
- **公共来源不在你的控制之下。** 软件包可能被替换、撤回、仿冒名称，或者从一个被盗的账户发布。
- **开发者需要速度。** 一个需要一周才能批准一个补丁版本的流程会被绕过。
- **检查取决于工件的类型。** 验证一个操作系统镜像不同于验证一个 Python wheel 或一个 Helm chart。
- **信任会衰减。** 一个昨天还是干净的工件，明天可能就会被披露出一个严重的漏洞。
- **执行必须是技术性的。** 一条写着“只使用已批准的软件包”的策略会被忽视，除非构建在物理上无法访问未经批准的软件包。
- **集中所有权与本地所有权。** 一个中央团队可以把流程标准化，但每一个工作负载可能都有额外的要求。

## 解决方案

把工件存储拆分为两个区域，并在它们之间放置一个自动化的验证流程。

1. **请求。** 一个消费者（一位开发者、一条流水线或者一个依赖机器人）按来源和确切的版本或摘要请求一个工件。此时还没有任何东西是可用的。
2. **摄取。** 隔离区流程检查请求是否经过授权，从外部来源获取工件，并把它存储在一个构建无法读取的不受信任的存储中。
3. **验证。** 一系列检查针对工件运行。典型的检查包括完整性（哈希与来源所发布的相匹配）、来源证明（一个来自预期发布者的有效签名或证明）、已知的漏洞、恶意软件检测、许可证兼容性，以及特定于类型的规则，例如“没有安装脚本”或“镜像以非 root 用户运行”。
4. **决定并发布。** 如果每一项必需的检查都通过了，工件会被原封不动地复制到一个受信任的存储中，并附上一份验证报告。报告记录了检查了什么、结果如何，以及一个过期日期，在那之后这个判定就不再有效。如果任何一项检查失败了，工件会留在隔离区中，并告知请求者原因。
5. **发出信号。** 流程会发出一个事件，使消费者和仪表板知道工件是可用的还是被拒绝了。

消费者被配置为只从受信任的存储中解析依赖。网络和身份控制让不受信任的存储和公共互联网无法从构建代理访问到。

隔离区从不修改工件。它做出决定，而不进行修复。修复一个有漏洞的依赖意味着请求一个更新的版本，并让它也经过隔离区。

参与者有：

- **消费者**：请求工件，并且只使用受信任的工件。
- **外部来源**：一个公共仓库、供应商下载站点或社区仓库。
- **不受信任的存储**：一个用于已获取但未经验证的工件的隔离存放区域。
- **验证流水线**：可配置的检查集合，常常用[策略即代码](../策略即代码/)来定义。
- **受信任的存储**：构建和部署从中消费的内部仓库或源。
- **验证报告**：每一个决定的被签名或被存储的证据，带有一个过期时间。

## 结构

```mermaid
flowchart LR
    Dev[Consumer] -->|1. request name@version| Intake[Quarantine intake]
    Intake -->|2. fetch| Public[(Public registry)]
    Intake -->|store| Untrusted[(Untrusted store)]
    Untrusted --> Checks{3. Verification checks}
    Checks -->|pass| Trusted[(Trusted registry)]
    Checks -->|fail| Rejected[Rejected, reason recorded]
    Trusted -->|5. event: available| Dev
    Build[Build agents] -->|resolve only| Trusted
    Build -.-x|blocked by network policy| Public
```

消费者请求一个特定的工件。摄取环节把它获取到不受信任的存储中。检查在那里运行，在那里没有任何东西可以把它作为一次构建的一部分来执行。通过的工件连同它们的报告被逐字节地复制到受信任的仓库中；失败的工件会连同原因被记录下来。构建代理只能访问受信任的仓库，而正是这一部分把一条策略变成了一项被强制执行的控制。

## 示例

这个 TypeScript 服务处理针对 npm 软件包的隔离区请求。每一项检查都是一个返回一个判定的小函数，所以不同类型的工件可以接入不同的检查列表。仓库和扫描器是接口，因为在实践中它们是外部的产品。

```typescript
type Verdict = { check: string; passed: boolean; severity: "blocking" | "advisory"; detail: string };

interface ArtifactRef { ecosystem: "npm"; name: string; version: string }

interface FetchedArtifact {
  ref: ArtifactRef;
  tarball: Uint8Array;
  sha512: string;            // computed locally, base64
  publishedIntegrity: string; // what the registry metadata claims
  manifest: { scripts?: Record<string, string>; license?: string };
  attestation?: { issuer: string; subject: string };
}

interface VerificationReport {
  ref: ArtifactRef;
  sha512: string;
  verdicts: Verdict[];
  trusted: boolean;
  verifiedAt: string;
  expiresAt: string;
}

type Check = (artifact: FetchedArtifact) => Promise<Verdict>;

interface QuarantineDeps {
  fetchFromUpstream(ref: ArtifactRef): Promise<FetchedArtifact>;
  saveUntrusted(artifact: FetchedArtifact): Promise<void>;
  publishTrusted(artifact: FetchedArtifact, report: VerificationReport): Promise<void>;
  recordRejection(report: VerificationReport): Promise<void>;
  emit(event: { type: "ArtifactTrusted" | "ArtifactRejected"; report: VerificationReport }): Promise<void>;
  now(): Date;
}

export class PackageQuarantine {
  constructor(
    private readonly deps: QuarantineDeps,
    private readonly checks: Check[],
    private readonly validityDays = 30,
  ) {}

  async process(ref: ArtifactRef): Promise<VerificationReport> {
    if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(ref.version)) {
      throw new Error(`Exact versions only; got "${ref.version}"`);
    }
    const artifact = await this.deps.fetchFromUpstream(ref);
    await this.deps.saveUntrusted(artifact);

    // Run every check so the report is complete, even after a failure.
    const verdicts = await Promise.all(
      this.checks.map((check) =>
        check(artifact).catch((error: unknown): Verdict => ({
          check: check.name || "unknown",
          passed: false, // a check that crashes is a failure, never a pass
          severity: "blocking",
          detail: `check errored: ${String(error)}`,
        })),
      ),
    );

    const now = this.deps.now();
    const report: VerificationReport = {
      ref,
      sha512: artifact.sha512,
      verdicts,
      trusted: verdicts.every((v) => v.passed || v.severity === "advisory"),
      verifiedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + this.validityDays * 86_400_000).toISOString(),
    };

    if (report.trusted) {
      await this.deps.publishTrusted(artifact, report);
      await this.deps.emit({ type: "ArtifactTrusted", report });
    } else {
      await this.deps.recordRejection(report);
      await this.deps.emit({ type: "ArtifactRejected", report });
    }
    return report;
  }
}
```

检查本身是普通的函数。这四个涵盖了完整性、来源证明、安装时的代码执行以及已知的漏洞：

```typescript
declare const vulnerabilityDb: { lookup(ref: ArtifactRef): Promise<{ id: string; cvss: number }[]> };

const integrityMatches: Check = async function integrityMatches(a) {
  const ok = a.publishedIntegrity === `sha512-${a.sha512}`;
  return { check: "integrity", passed: ok, severity: "blocking", detail: ok ? "hash matches" : "hash mismatch" };
};

const hasProvenance: Check = async function hasProvenance(a) {
  const ok = a.attestation !== undefined && a.attestation.issuer.startsWith("https://");
  return { check: "provenance", passed: ok, severity: "advisory", detail: ok ? `attested by ${a.attestation!.issuer}` : "no attestation" };
};

const noInstallScripts: Check = async function noInstallScripts(a) {
  const risky = ["preinstall", "install", "postinstall"].filter((s) => a.manifest.scripts?.[s]);
  return { check: "install-scripts", passed: risky.length === 0, severity: "blocking", detail: risky.join(", ") || "none" };
};

const noCriticalVulns: Check = async function noCriticalVulns(a) {
  const critical = (await vulnerabilityDb.lookup(a.ref)).filter((v) => v.cvss >= 9);
  return { check: "vulnerabilities", passed: critical.length === 0, severity: "blocking", detail: critical.map((v) => v.id).join(", ") || "no critical findings" };
};

declare const deps: QuarantineDeps;
const quarantine = new PackageQuarantine(deps, [integrityMatches, hasProvenance, noInstallScripts, noCriticalVulns]);

const report = await quarantine.process({ ecosystem: "npm", name: "date-fns", version: "3.6.0" });
console.log(report.trusted ? "available in internal registry" : report.verdicts.filter((v) => !v.passed));
```

在消费一侧，构建的包管理器只指向受信任的仓库，而一个流水线步骤会重新检查每一个被解析出来的工件都有一份尚未过期的报告。第二次检查处理的是“信任会衰减”这个制约因素：一个 40 天前被批准的工件必须在下一次发布使用它之前被重新验证。

## 何时使用

- 你的工作负载消费在你的团队之外构建的工件：开源软件包、公共容器镜像、社区基础设施模块，或者供应商的操作系统镜像和安装程序。
- 一个被攻破的依赖会造成严重的后果，例如能够访问生产凭据、客户数据或受监管的系统。
- 你必须向审计员或客户证明哪些第三方组件被批准了、由谁批准、基于什么证据。
- 许多团队消费同样的外部来源，并且会从一个共享的、标准化的验证流程中获益。
- 你已经运行着一个内部的工件仓库或镜像，并且可以把它变成唯一可以访问的来源。

## 何时不使用

- 对于你自己的流水线从你自己的源代码构建出来的工件。它们需要的是签名，以及通过一条[部署流水线](../部署流水线/)的晋级，在那里[一次构建-多次部署](../一次构建-多次部署/)让被测试过的字节保持完全相同，而不是隔离区。
- 对于在运行时校验不受信任的请求或数据。那是一个[守门人](../守门人/)或输入验证的工作，而不是一个工件流程的工作。
- 当团队没有达成一致的校验规则时。一个标准模糊的隔离区要么批准所有东西，要么阻止所有东西。
- 对于没有机密、也没有通往生产环境的路径的一次性原型，在那里开销超过了风险。
- 作为持续扫描的替代品。通过隔离区是一个某一时间点的判定，而不是一个永久的保证。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 不受信任的代码永远不会未经检查就到达构建或生产环境 | 在“存在一个新版本”与“我们可以使用它”之间增加了延迟 |
| 为每一个第三方工件创建了一份可以审计的记录 | 需要运行和保护两个存储以及一条验证流水线 |
| 把供应链检查集中起来，而不是在每一个团队中重复 | 误报会阻碍开发者，并招致变通的做法 |
| 由网络和身份控制而不是善意来强制执行 | 除非有一条快速通道，否则紧急的安全补丁也必须等待隔离区 |
| 会过期的报告迫使定期的重新评估 | 检查只能发现已知的问题；新颖的恶意软件可能会通过 |

核心矛盾在于安全性与开发者的工作流畅度之间。你添加的每一项检查都会降低一个恶意的或有漏洞的工件的风险，而每一项检查也都会增加延迟，以及又一种让一个合法的请求被拒绝的方式。如果隔离区很慢或者不透明，开发者就会手工引入代码，或者找到另一条通往互联网的路径，而你最终会比以前更不安全。让它保持快速和自助：自动化的检查、以分钟而不是天来计、清晰的拒绝原因，以及一条用于关键安全修复的、仍然会运行阻断性检查的加速通道。

## 实现要点

- **请求确切的版本或摘要。** 对“latest”进行隔离是毫无意义的；一个标签所指向的工件在被批准之后可能会改变。
- **除非处于沙箱之中，否则绝不在验证期间执行。** 有些检查，例如动态恶意软件分析，需要运行工件。在一个一次性的、网络受限的[沙箱](../沙箱/)中进行，而绝不在共享的构建代理上进行。
- **失败时关闭。** 一项崩溃或超时的检查就是一次失败。一个报告不完整的工件是不受信任的。
- **让绕过变得困难。** 阻断构建代理的直接互联网访问，并使用身份控制，使只有隔离区流程可以写入受信任的存储。这就是[纵深防御](../纵深防御/)和[零信任架构](../零信任架构/)与这个模式交汇的地方。
- **重新扫描受信任的工件。** 新的漏洞每天都在被披露。对存储的工件重新运行检查，并在出现一个阻断性发现时撤销信任。
- **把它与不稳定测试的隔离区区分开来。** 团队也会通过把不可靠的测试移出主测试套件来“隔离”它们。那种做法只是共享了这个名字，而不是目的。
- **考虑购买它。** 仓库防火墙产品和精选的开源目录实现了这其中的大部分。把它们的成本与运行你自己的流程进行权衡。
- **用已知有问题的样本进行测试。** 保留一小组有意会失败的工件（错误的哈希、安装脚本、已知的严重漏洞），并定期让它们经过隔离区，以证明检查仍然会进行阻断。

## 已知应用

- Microsoft 的 Azure 架构中心为容器镜像、软件包、基础设施即代码模块和操作系统镜像记录了这个模式。
- 安全供应链消费框架（S2C2F），现在由开源安全基金会（OpenSSF）维护，建议通过内部镜像摄取开源依赖，并在使用之前扫描它们。
- Sonatype 的仓库防火墙产品可以在违反策略的开源组件到达一个仓库管理器之前隔离它们。
- 电子邮件安全产品会在投递之前隔离可疑的消息以供审查，这是同一个思想的一种更古老的应用。

## 相关模式

- [守门人](../守门人/)：在边缘校验并净化运行时的请求；隔离区则在软件工件进入构建之前对其进行校验。
- [纵深防御](../纵深防御/)：隔离区是其中的一层，其后是持续的扫描和运行时的控制。
- [部署流水线](../部署流水线/)：只消费受信任的工件，并在发布之前添加它自己的检查。
- [策略即代码](../策略即代码/)：表达验证规则，使它们被版本控制、评审，并且可以被测试。
- [沙箱](../沙箱/)：用于那些必须执行一个工件的检查的隔离环境。
- [一次构建-多次部署](../一次构建-多次部署/)：内部的对应物，让你自己的工件从构建到生产环境都保持不变。
- [零信任架构](../零信任架构/)：永远不会因为一个输入来自何处就信任它的更广泛的立场。

## 参考文献与延伸阅读

- Microsoft，“Quarantine pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/quarantine>
- Microsoft，“Gatekeeper pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/gatekeeper>
- OpenSSF，“Secure Supply Chain Consumption Framework (S2C2F)”。<https://github.com/ossf/s2c2f>
- OpenSSF，“SLSA: Supply-chain Levels for Software Artifacts”。<https://slsa.dev/>
- 美国国家标准与技术研究院，*Cybersecurity Supply Chain Risk Management Practices for Systems and Organizations*，NIST 特别出版物 800-161 修订版 1，2022 年。
- 美国国家标准与技术研究院，*Secure Software Development Framework (SSDF) Version 1.1*，NIST 特别出版物 800-218，2022 年。
- Marc Ohm、Henrik Plate、Arnold Sykosch 和 Michael Meier，“Backstabber's Knife Collection: A Review of Open Source Software Supply Chain Attacks”，DIMVA 2020，Springer，2020 年。
- Wikipedia，“Supply chain attack”。<https://en.wikipedia.org/wiki/Supply_chain_attack>
