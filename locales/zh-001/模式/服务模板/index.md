---
title: 服务模板
slug: 服务模板
category: microservices
kind: pattern
summary: 通过复制一个经过维护的、可以工作的项目骨架来启动每一个新的服务，这个骨架已经包含了你的组织所期望的构建、部署和运维设置。
aliases:
  - 服务脚手架
  - 项目模板
  - 起步模板
  - Service Scaffold
  - Project Template
  - Starter Template
tags:
  - microservices
  - scaffolding
  - developer-experience
  - platform-engineering
related:
  - 微服务底座
  - 黄金路径
  - 约定优于配置
  - 外部化配置
  - 健康端点监控
  - 微服务架构
  - 每团队一个服务
---
# 服务模板

## 概要

服务模板是一个你复制来创建一个新服务的可运行的示例项目。它已经包含了目录布局、构建脚本、测试设置、容器定义、部署流水线，以及对你的[微服务底座](../微服务底座/)的依赖，所以新的服务在第一天就能构建、通过它的流水线并完成部署。你用你自己的业务逻辑替换示例业务逻辑，并保留其他的一切。

## 别名

服务脚手架（Service Scaffold）、项目模板（Project Template）、起步模板（Starter Template）。内部开发者门户常常把模板呈现为一条“黄金路径”的入口点。

## 意图

去掉一个新服务中第一行业务逻辑之前那几天的设置工作，并让每一个新服务从一开始就与组织当前的标准保持一致。

## 问题

一家物流公司的一个团队需要一个新的路线定价服务。在他们能够编写任何定价代码之前，必须有人创建一个仓库，选择一个目录布局，配置 TypeScript 编译器和代码检查工具，设置单元测试和契约测试，编写一个 Dockerfile，创建一条 CI 流水线，在部署系统中注册这个服务，添加仪表板和告警，并接入日志、指标和健康检查。

做这件事的工程师通常会复制他们最近工作过的那个服务。那个服务有一个陈旧的基础镜像、一条所有人都禁用了的代码检查规则、一个硬编码的端口，以及一个用不同测试运行器做的、只删除了一半的实验。这些怪癖也会被复制过来。一个月之后，新的服务因为基础镜像而没有通过一次安全扫描，而它的告警没有触发，因为指标名称与仪表板不同。

复制是正确的直觉。复制一个随意的服务才是问题所在。组织没有一个单一的地方来说明“这就是今天一个正确的新服务的样子”。

## 背景与制约因素

- **设置工作量大而重复。** 对于一种给定的语言和运行时，其中的大部分对每一个服务都是一样的。
- **标准会变化。** 基础镜像、CI 步骤和代码检查规则会随着时间而变化，而新的服务应当从最新的版本开始。
- **团队需要有偏离的空间。** 一旦一个服务存在了，它的团队就拥有它，并可以改变任何东西。
- **复制的代码会漂移。** 对模板的变更不会自动地流入从它创建出来的服务中。
- **一个底座无法做所有的事情。** 构建文件、流水线和仓库布局不是一个运行时库所能提供的东西。
- **可能会支持好几种技术栈。** 一个多语言的组织需要为每一种受支持的技术栈准备一个模板，每一个都有一个负责人。

## 解决方案

维护少量的服务模板，每一种受支持的技术栈一个，把它们作为一等的产品。每一个模板都是一个完整的、可运行的服务，带有占位名称和一个最小的示例端点。一个生成器复制模板，替换服务名称、负责人以及类似的参数，并且常常还会创建仓库和流水线。

参与者有：

- **模板仓库**：本身就是一个可以工作的服务，在 CI 中被构建和测试，使它永远不会腐烂。它在文件内容和路径中包含诸如 `{{serviceName}}` 之类的占位符。
- **生成器**：一个命令行工具或开发者门户动作，它询问参数，校验它们，渲染模板，并（可选地）创建仓库、流水线和目录条目。
- **底座依赖**：模板依赖于[微服务底座](../微服务底座/)，使运行时方面的关注点在复制之后仍能持续改进。
- **模板负责人**：通常是一个平台团队，他们让模板保持最新并发布变更。

关键的区别在于：一个模板是你只复制一次的源代码，所以之后对模板的变更不会到达现有的服务。任何你希望在整个集群中持续更新的东西都属于底座、一个共享的 CI 配置或者一个基础镜像，而不属于模板文件。

## 结构

```mermaid
flowchart LR
    dev[Developer] -->|name, owner, options| gen[Generator]
    tpl[(Template repository<br/>tested in CI)] --> gen
    gen --> repo[(New service repository)]
    gen --> ci[CI pipeline created]
    gen --> cat[Service catalog entry]
    repo -->|depends on| chassis[Microservice chassis package]
    repo -->|first deploy| env[Staging environment]
```

开发人员提供几个参数。生成器读取当前的模板，把它渲染到一个新的仓库中，并注册周围的基础设施。从那时起，新的仓库就属于这个团队了；与平台唯一持续的联系是通过诸如底座之类的版本化依赖。

## 示例

下面的生成器把一个模板目录渲染成一个新的服务。它校验服务名称，替换文件路径和内容中的占位符，拒绝覆盖一个已经存在的目录，并跳过二进制文件。

```typescript
import { mkdir, readdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";

export interface TemplateParams {
  serviceName: string;   // kebab-case, for example "route-pricing"
  owningTeam: string;
  description: string;
  port: number;
}

const BINARY_EXTENSIONS = new Set([".png", ".jpg", ".ico", ".woff2"]);

export function validateParams(p: TemplateParams): string[] {
  const problems: string[] = [];
  if (!/^[a-z][a-z0-9-]{2,40}$/.test(p.serviceName)) problems.push("serviceName must be kebab-case, 3-41 chars");
  if (!/^[a-z][a-z0-9-]+$/.test(p.owningTeam)) problems.push("owningTeam must be a team slug");
  if (!Number.isInteger(p.port) || p.port < 1024 || p.port > 65535) problems.push("port must be 1024-65535");
  return problems;
}

function placeholders(p: TemplateParams): Record<string, string> {
  const pascal = p.serviceName.replace(/(^|-)([a-z])/g, (_m, _d, c: string) => c.toUpperCase());
  return {
    serviceName: p.serviceName,
    ServiceName: pascal,
    owningTeam: p.owningTeam,
    description: p.description,
    port: String(p.port),
  };
}

function render(text: string, values: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    if (!(key in values)) throw new Error(`Unknown placeholder ${match}`);
    return values[key];
  });
}

async function copyTree(from: string, to: string, values: Record<string, string>): Promise<string[]> {
  const written: string[] = [];
  await mkdir(to, { recursive: true });
  for (const entry of await readdir(from, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const source = path.join(from, entry.name);
    const target = path.join(to, render(entry.name, values));
    if (entry.isDirectory()) {
      written.push(...(await copyTree(source, target, values)));
    } else if (BINARY_EXTENSIONS.has(path.extname(entry.name))) {
      await writeFile(target, await readFile(source));
      written.push(target);
    } else {
      await writeFile(target, render(await readFile(source, "utf8"), values));
      written.push(target);
    }
  }
  return written;
}

export async function generateService(templateDir: string, outputRoot: string, params: TemplateParams): Promise<string[]> {
  const problems = validateParams(params);
  if (problems.length > 0) throw new Error(`Invalid parameters: ${problems.join("; ")}`);

  const target = path.join(outputRoot, params.serviceName);
  const exists = await stat(target).then(() => true, () => false);
  if (exists) throw new Error(`${target} already exists; refusing to overwrite`);

  return copyTree(templateDir, target, placeholders(params));
}

// Usage: node generate.js route-pricing pricing-team "Prices delivery routes" 8080
const [serviceName, owningTeam, description, port] = process.argv.slice(2);
const files = await generateService("./templates/typescript-http", "./services", {
  serviceName,
  owningTeam,
  description,
  port: Number(port),
});
console.log(`Created ${files.length} files. Next: git init, push, and open the pipeline.`);
```

在模板内部，入口点是一个带有占位符的真实服务。因为模板自己的 CI 会用示例值渲染它并运行测试，所以一个损坏的模板会在任何人复制它之前就被捕捉到：

```typescript
// templates/typescript-http/src/main.ts
import { startService, env } from "@acme/service-chassis";

interface {{ServiceName}}Config { port: number }

await startService<{{ServiceName}}Config>({
  name: "{{serviceName}}",
  version: process.env.APP_VERSION ?? "dev",
  config: { port: env.int({{port}}) },
  routes: {
    // Replace this sample route with your own endpoints.
    "GET /hello": async () => ({ status: 200, body: { service: "{{serviceName}}", team: "{{owningTeam}}" } }),
  },
});
```

模板还携带着一个 Dockerfile、一个调用组织共享 CI 步骤的流水线定义、一个指明拥有者团队的目录描述符，以及起步用的仪表板。这些都不是 TypeScript，但节省下来的时间全都来自于它们。

## 何时使用

- 你的组织经常创建新的服务，比如说每个季度超过几个。
- 新的服务从它们的第一次提交起就应当满足一个基线（安全扫描、可观测性、所有权元数据）。
- 目前设置一个新的服务需要好几天，或者依赖于某一个知道怎么做的人。
- 你已经有、或者正在构建一个[微服务底座](../微服务底座/)，并希望新的服务从它开始。
- 你希望在不禁止替代方案的情况下把团队引导到一个受支持的技术栈上，这就是一条[黄金路径](../黄金路径/)背后的思想。

## 何时不使用

- 你一年才创建一个新的服务。改为编写一份好的检查清单。
- 你想要共享的大部分东西都需要在现有的服务之间保持最新。把它放进一个底座、共享流水线或基础镜像中；一个模板只在创建时有帮助。
- 没有人会负责这个模板。一个无人维护的模板比没有模板更糟糕，因为它带着官方的印章传播过时的实践。
- 你的服务差别太大（流处理器、批处理作业、Web API），以至于一个模板大部分内容都要被删除。提供好几个狭窄的模板，或者干脆不提供。
- 模板是一个用来强制推行团队尚未同意的框架的工具。你会得到分叉和怨恨。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 新的服务在几分钟之内就带着一条可以工作的流水线启动 | 复制的文件在生成之后立即就会与模板产生漂移 |
| 每一个新服务都从当前的标准开始 | 模板必须像一个产品那样被维护和测试 |
| 编码了约定，使团队不必重新发现它们 | 每种技术栈一个模板会成倍地增加维护工作 |
| 降低了拆分出一个新服务的门槛 | 可能会鼓励创建那些本应是模块的服务 |
| 团队拥有结果，并可以改变任何东西 | 对模板文件的修复必须手工推送到旧的服务中 |

核心矛盾在于一个良好的开端与持续的一致性之间。一个模板给了每一个新服务一个正确的第一天，然后就放手了：从复制的那一刻起，服务和模板就各自独立地演进。这是一个特性，因为团队需要所有权，但这意味着单靠一个模板无法让一个集群保持一致。把它与可以升级的依赖（底座、共享的 CI 步骤、基础镜像）搭配使用，并让被复制的部分尽可能地薄。

## 实现要点

- **测试模板。** 在 CI 中用示例参数渲染它，构建它，运行它的测试，并且最好把它部署到一个沙箱中。一个只能在平台团队的笔记本电脑上编译的模板会在几个月之内被抛弃。
- **尽量减少被复制的逻辑。** 优先使用一行对共享 CI 步骤的引用，而不是一个会漂移的 200 行流水线文件。
- **校验参数。** 服务名称会变成 DNS 名称、软件包名称和指标前缀；拒绝任何会破坏其中之一的东西。
- **也生成周围的东西。** 在同一个动作中创建仓库、流水线和目录条目，去掉了最容易出错的手工步骤。
- **谨慎地提供更新。** 诸如 Cruft（构建在 Cookiecutter 之上）之类的工具可以把模板的变更作为补丁应用到现有的项目上。把这当作一种便利，而不是一致性的保证。
- **不要把它与四人组的模式相混淆。** 一个服务模板是一个项目骨架。[模板方法模式](../模板方法模式/)是一个用于改变一个算法中各个步骤的面向对象模式，与之无关。
- **依靠[约定优于配置](../约定优于配置/)。** 模板需要的文件越少，会漂移的东西就越少。

## 已知应用

- Backstage，最初在 Spotify 构建的开发者门户，提供了 Software Templates，它们会为仓库搭建脚手架并在它的目录中注册它们。Spotify 把这些描述为它的黄金路径的起点。
- Spring Initializr（start.spring.io）生成带有所选依赖的 Spring Boot 项目骨架。
- Cookiecutter 和 Yeoman 是被广泛使用的、渲染模板目录的通用项目生成器。

## 相关模式

- [微服务底座](../微服务底座/)：一个模板所引入的依赖；底座保持可升级，而模板只被复制一次。
- [黄金路径](../黄金路径/)：受支持的、铺好的穿过工具和实践的路线；模板通常是它的入口点。
- [约定优于配置](../约定优于配置/)：减少了一个模板必须详细说明的东西。
- [外部化配置](../外部化配置/)：模板应当从第一天起就从环境中接入配置。
- [健康端点监控](../健康端点监控/)：一个可以工作的健康端点是一个好模板的基线的一部分。
- [每团队一个服务](../每团队一个服务/)和[微服务架构](../微服务架构/)：让创建服务频繁到值得做成模板的组织和架构背景。

## 参考文献与延伸阅读

- Chris Richardson，“Pattern: Service Template”，microservices.io。<https://microservices.io/patterns/service-template.html>
- Chris Richardson，“Pattern: Microservice chassis”，microservices.io。<https://microservices.io/patterns/microservice-chassis.html>
- Chris Richardson，*Microservices Patterns: With examples in Java*，Manning，2018 年。<https://www.manning.com/books/microservices-patterns>
- Sam Newman，*Building Microservices: Designing Fine-Grained Systems*，第 2 版，O'Reilly，2021 年。
- ThoughtWorks，“Tailored service templates”，技术雷达。<https://www.thoughtworks.com/radar/techniques/tailored-service-templates>
- Spotify Engineering，“How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem”，2020 年。<https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem>
- Backstage 文档，“Software Templates”。<https://backstage.io/docs/features/software-templates/>
- Cookiecutter 文档。<https://cookiecutter.readthedocs.io/>
- Spring Initializr。<https://start.spring.io/>
