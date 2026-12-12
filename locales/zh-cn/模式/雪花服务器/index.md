---
title: 雪花服务器
slug: 雪花服务器
category: anti-patterns
kind: anti-pattern
summary: 一台随着时间推移被手工调整配置、直到没有人能够重现它的服务器，因此它脆弱、独一无二，并且让人害怕去修改。
aliases:
  - 雪花服务器
  - 宠物服务器
  - 脆弱制品
  - Snowflake
  - Pet server
  - Fragile artifact
tags:
  - infrastructure
  - operations
  - configuration-management
  - devops
related:
  - 凤凰服务器
  - 不可变基础设施
  - 基础设施即代码
  - gitops
  - 外部化配置
  - 一次构建-多次部署
  - 部署流水线
  - 英雄开发者
---
# 雪花服务器

## 概要

雪花服务器是一台其状态是多年手工修改之总和的机器：手工安装的软件包，通过 [SSH（安全外壳协议）](https://en.wikipedia.org/wiki/Secure_Shell)编辑的配置文件，某人在一次事故中添加的一个 cron 作业，为一次早已被遗忘的负载测试而调整的一个内核参数。像一片雪花一样，它是独一无二的；也像一片雪花一样，它是脆弱的。它能工作，但没有人能确切地说出为什么，没有人能再构建出另一台，而每个人都害怕碰它。Martin Fowler 在 2012 年为这个模式命名；解药是用代码来定义服务器，并经常重建它们。

## 别名

雪花（snowflake）、宠物服务器（pet server，来自“宠物与牲畜”的类比，宠物有名字，生病了会被悉心照料直到康复，而牲畜被编号，坏了就被替换），或者“脆弱制品”（fragile artifact），这是 *The Visible Ops Handbook* 用来指那些最常出故障、人们害怕去修改的基础设施的术语。其背后的过程常常被称为配置漂移。

## 症状

- **服务器有一个名字和一种性格。** 人们会说“`billing-prod-01` 在重启时有点古怪”，就像在描述一位同事一样。
- **没有人知道它是怎样构建的。** 没有任何能产生一台完全相同的机器的脚本、镜像或配方，或者现有的那个已经过时好几年了。
- **预发布环境与生产环境不一致。** 缺陷只出现在生产环境中，因为两个环境已经发生了漂移。
- **修改是通过 SSH 进行的。** 事故期间的修复被直接应用在机器上，并且从未被写回到任何地方。
- **升级被无限期地推迟。** 操作系统落后了好几个版本，因为没有人敢给它打补丁。
- **灾难恢复只停留在理论上。** 数据的备份是存在的，但没有人测试过从零开始重建这台机器。
- **一个人是这台服务器的看守者。** 修改要等待那位“了解那台机器”的工程师，这是一条直通[英雄开发者](../英雄开发者/)问题的路径。

## 成因

- **把手工运维作为默认做法。** 当修复某样东西最快的方式是登录进去编辑一个文件时，事情就会这样发生，尤其是在凌晨 3 点。
- **长期存在的机器。** 一台服务器存活得越久，它积累的一次性修改就越多。Fowler 观察到，即使是由一个脚本构建的服务器，除非它们被重建或被持续地同步，否则也会发生漂移。
- **没有唯一的事实来源。** 配置存在于机器上，而不是在版本控制之中，所以没有任何东西可以拿来比较。
- **对停机的恐惧。** 重建让人感觉有风险，所以人们就地打补丁，而这又让重建的风险变得更大。
- **工具上的缺口。** 那些为新服务器采用了自动化的团队，常常对最老、最关键的服务器不加理会。

## 后果

- **缓慢而有风险的恢复。** 当一台雪花服务器挂掉时，重建它意味着要进行考古：阅读 shell 历史，与其他机器进行比较，然后进行猜测。
- **无法重现的缺陷。** 行为依赖于只存在于那台机器上的状态，所以问题无法在测试环境中被重现。
- **安全暴露。** 未打补丁的软件包和被遗忘的服务不断累积，因为升级令人生畏。
- **扩展受阻。** 如果你无法再次构建出第一个实例，你就无法在一个负载均衡器后面添加第二个实例。
- **审计无法通过。** 没有人能说明安装了什么以及为什么，而这对于那些要求变更控制的合规制度来说很重要。

## 示例

脆弱性不仅仅存在于操作系统之中。部署到雪花服务器上的应用程序会悄悄地开始依赖于它们的怪癖。下面是一个已经在同一台虚拟机上运行了五年的开票服务的一部分：

```typescript
import { readFileSync, existsSync } from "node:fs";
import { execSync } from "node:child_process";

// Added during the 2021 tax change. The file was copied onto the box by hand.
const taxOverrides = existsSync("/opt/invoicing/tax-overrides.json")
  ? JSON.parse(readFileSync("/opt/invoicing/tax-overrides.json", "utf8"))
  : {};

export function renderInvoicePdf(invoiceId: string, html: string): Buffer {
  // wkhtmltopdf 0.12.4 was installed manually; 0.12.6 changes page margins.
  return execSync(`wkhtmltopdf --quiet - /tmp/${invoiceId}.pdf && cat /tmp/${invoiceId}.pdf`, { input: html });
}

export function smtpHost(): string {
  // /etc/hosts on this machine maps "mailrelay" to the old relay's private IP address.
  return "mailrelay";
}

export function taxRateFor(region: string): number {
  return taxOverrides[region] ?? defaultRates[region] ?? 0;
}

const defaultRates: Record<string, number> = { "US-CA": 0.0725, "US-NY": 0.04 };
```

这里的任何东西在当前的机器上都不会失败。如果迁移到一台全新的机器上，这个服务会悄无声息地丢失它的税费覆盖设置，用不同的页边距渲染发票，并且无法发送电子邮件。这些依赖都没有出现在代码仓库、部署流水线或文档之中，所以迁移“能够工作”，直到顾客收到错误的发票为止。

## 重构后的方案

修复分为两半：让服务器可以从代码中重现，并让应用程序声明它所需要的东西。

1. **捕获当前的状态。** 盘点雪花服务器上的软件包、文件、用户、cron 条目和网络设置。把意外的发现当作结论，而不是琐事。
2. **把它表达为代码。** 使用[基础设施即代码](../基础设施即代码/)来描述这台机器，或者更好的是，描述一个包含了服务所需的一切的容器或机器镜像。
3. **把应用程序的依赖移到应用程序之中。** 配置属于部署，通过[外部化配置](../外部化配置/)来提供，而二进制文件属于镜像。
4. **经常重建。** 一台[凤凰服务器](../凤凰服务器/)会定期从零开始重建，使漂移无法累积。更进一步，[不可变基础设施](../不可变基础设施/)根本就不会修改一台正在运行的服务器；修改以一个新镜像的形式发布。
5. **检测漂移。** 如果仍然保留着一些长期存在的机器，就持续地把它们的实际状态与声明的状态进行比较，Fowler 把这种方法称为配置同步，而[GitOps](../gitops/)为集群把它自动化了。

在应用程序这一侧，开票服务现在会在启动时验证它的环境，而不是依赖于那些碰巧存在的文件：

```typescript
import { readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

const run = promisify(execFile);

interface InvoicingConfig {
  smtpHost: string;
  taxOverridesPath: string;
  pdfRendererVersion: string;
}

function loadConfig(env: NodeJS.ProcessEnv): InvoicingConfig {
  const missing = ["SMTP_HOST", "TAX_OVERRIDES_PATH", "PDF_RENDERER_VERSION"].filter((k) => !env[k]);
  if (missing.length) throw new Error(`Missing required configuration: ${missing.join(", ")}`);
  return {
    smtpHost: env.SMTP_HOST!,
    taxOverridesPath: env.TAX_OVERRIDES_PATH!,
    pdfRendererVersion: env.PDF_RENDERER_VERSION!,
  };
}

async function verifyEnvironment(config: InvoicingConfig): Promise<Record<string, number>> {
  const { stdout } = await run("wkhtmltopdf", ["--version"]);
  if (!stdout.includes(config.pdfRendererVersion)) {
    throw new Error(`Expected wkhtmltopdf ${config.pdfRendererVersion}, found: ${stdout.trim()}`);
  }
  // Tax overrides ship in the image from version control, never copied by hand.
  return JSON.parse(await readFile(config.taxOverridesPath, "utf8")) as Record<string, number>;
}

// Usage at startup: fail fast on a machine that does not match the declared environment.
const config = loadConfig(process.env);
const taxOverrides = await verifyEnvironment(config);
console.log(`Invoicing ready: smtp=${config.smtpHost}, ${Object.keys(taxOverrides).length} tax overrides`);
```

镜像定义固定了渲染器的版本，并从代码仓库中复制 `tax-overrides.json`；部署设置了三个环境变量；而邮件中继是一个在代码中管理的真实的 DNS（域名系统）名称，而不是一个 `/etc/hosts` 条目。同一个镜像在预发布环境和生产环境中运行，遵循[一次构建，多次部署](../一次构建-多次部署/)，所以环境之间的差异被缩小到了声明的配置。如果缺少了任何东西，服务就会拒绝启动，这远远好过运行起来却产生错误的发票。

最终的测试很简单：在一个测试环境中销毁这台服务器，并在没有任何人工步骤的情况下重建它。如果这行得通，它就不再是一台雪花服务器了。按计划重复这样做，能让它保持这种状态。

## 何时使用

在以下情况下，一台手工配置的服务器可以是一个合理的、有意为之的选择：

- **它是一个短期的实验**，例如一次评估某个数据库的探针，它将在几天之内被删除，并且不为任何用户提供服务。
- **硬件或许可证确实是独一无二的**，例如一台连接着专用设备的实验室机器，而自动化的成本会超过它所节省的成本。即使在那时，也要在版本控制中记录每一次修改。
- **你在学习。** 手工配置一次服务器，是理解你的自动化之后将会做什么的一种好方法。

## 何时不使用

- **当服务器为生产流量提供服务时**，或者保存着业务所依赖的数据时。
- **当你需要不止一台时**，用于扩展、冗余或者独立的环境。
- **当系统有关于变更控制和审计跟踪的合规要求时。**
- **当团队发生变化时。** 一台只有一个人能够维护的服务器，既是一种技术风险，也是一种人员配置风险。
- **当操作系统或运行时需要定期打补丁时**，而这几乎总是如此。

## 相关模式

- [凤凰服务器](../凤凰服务器/)：直接的补救措施；服务器会定期从零开始重建，使它们无法漂移。
- [不可变基础设施](../不可变基础设施/)：更进一步，从不修改一台正在运行的服务器；每一次修改都是一个新镜像。
- [基础设施即代码](../基础设施即代码/)：让服务器可以从受版本控制的定义中重现的实践。
- [GitOps](../gitops/)：持续地让正在运行的系统与代码仓库中声明的状态保持一致，自动地捕捉漂移。
- [外部化配置](../外部化配置/)：把设置从机器中移出，放进明确的、带版本的配置之中。
- [一次构建，多次部署](../一次构建-多次部署/)：在各个环境中使用同一个制品，消除了漂移的一个主要来源。
- [部署流水线](../部署流水线/)：让自动化的路径成为通往生产环境的唯一路径。
- [英雄开发者](../英雄开发者/)：人的对应物；一台雪花服务器通常只有一位看守者。

## 参考文献与延伸阅读

- Martin Fowler，“SnowflakeServer”，martinfowler.com，2012 年。<https://martinfowler.com/bliki/SnowflakeServer.html>
- Martin Fowler，“PhoenixServer”，martinfowler.com，2012 年。<https://martinfowler.com/bliki/PhoenixServer.html>
- Kief Morris，“ImmutableServer”，martinfowler.com，2013 年。<https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler，“ConfigurationSynchronization”，martinfowler.com，2012 年。<https://martinfowler.com/bliki/ConfigurationSynchronization.html>
- Kief Morris，*Infrastructure as Code: Dynamic Systems for the Cloud Age*，第 2 版，O'Reilly Media，2020 年。
- Kevin Behr、Gene Kim 和 George Spafford，*The Visible Ops Handbook*，IT Process Institute，2004 年。介绍了“脆弱制品”以及针对它们的变更控制。
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。关于把基础设施和环境作为代码来管理。
- Wikipedia，“Infrastructure as code”。<https://en.wikipedia.org/wiki/Infrastructure_as_code>
