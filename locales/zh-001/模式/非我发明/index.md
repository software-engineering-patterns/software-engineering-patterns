---
title: 非我发明
slug: 非我发明
category: anti-patterns
kind: anti-pattern
summary: 一个团队因为外部的产品、库或想法来自外部而拒绝它们，转而构建或保留自己的版本，并为此付出额外的成本和风险。
aliases:
  - 非我发明
  - 非我发明综合征
  - NIH Syndrome
  - Not-Invented-Here Syndrome
tags:
  - organizational-culture
  - reuse
  - build-versus-buy
  - dependencies
  - security
related:
  - 重新发明轮子
  - 内部平台效应
  - 供应商锁定
  - 烟囱系统
  - 金锤子
  - 内部开源
  - 防腐层
  - 通用子域
---
# 非我发明

## 概要

非我发明（Not Invented Here，NIH）是一种针对源自别处的东西的组织偏见：第三方库、开放标准、商业服务、其他团队的代码，甚至其他团队的想法。在非我发明的影响下，外部的解决方案被以比内部方案更严格的标准来评判，而“我们自己就能构建那个”终结了大多数讨论。结果是一组自制的组件，它们重复了整个行业的工作，吸走了工程时间，并且通常落后于团队所拒绝的那些东西。

## 别名

NIH 综合征（NIH syndrome）或非我发明综合征（not-invented-here syndrome）。这个术语来自研发管理领域；Ralph Katz 和 Thomas J. Allen 在 1982 年对研发项目小组所作的研究，是关于它的经典实证研究。[非我发明](https://en.wikipedia.org/wiki/Not_invented_here)也适用于一家公司内部，即当一个团队拒绝使用另一个团队构建的平台或库时。

## 症状

- **商品化工具的内部版本。** 一个定制的日志框架、一个定制的 HTTP 客户端、一个内部的消息队列、一个自制的身份验证服务，每一个都大致对应于一个知名的开源或托管选项。
- **不对称的审查。** 外部的库必须通过一次关于许可证、安全性和维护情况的漫长评审，而规模相近的内部代码在没有任何这些评审的情况下就发布了。
- **轻蔑的言辞。** “他们的 API 很丑”、“我们得改动太多东西”、“我们不信任它”、“我们能做得更好”。具体的反对意见很少见；笼统的反对意见很常见。
- **还没开始就已经结束的评估。** 构建的决定在任何人比较各种选项之前就已经作出了，而比较（如果有的话）是事后为了证明它的合理性而写的。
- **拒绝其他团队的平台。** 一个产品团队构建了它自己的部署工具，而不是使用平台团队的，于是公司最终每样东西都有好几个。
- **过时的分叉。** 一个库曾经被采用过，然后被分叉并修改得如此之多，以至于它再也无法接收上游的修复。实际上，它被吸收了，成了“我们的”。
- **抵制外部的想法。** 来自其他公司或社区的实践被拒绝，理由是“我们不一样”，却没有说明哪里不一样。

## 成因

- **身份认同与自尊。** 工程师通过他们所构建的东西来定义自己。采用别人的成果可能会让人感觉像是承认自己做不到，而构建自己的版本是更有趣的工作。
- **奖励构建的激励机制。** 晋升、绩效评估和会议演讲更青睐于推出新系统，而不是集成现有的系统。没有人会因为选好了一个库而得到晋升。
- **过去真实的痛苦。** 一家供应商倒闭了，一个开源项目被弃置了，或者一个依赖引发了一次安全事件。这个教训被泛化成了“永远不要依赖任何人”。
- **控制权。** 拥有代码就意味着拥有路线图、缺陷修复和发布时间表。这对于核心能力是有价值的，对于其他一切则是代价高昂的。
- **群体的任期。** Katz 和 Allen 发现，随着研发项目小组在一起的时间越来越长，他们与外部同事和信息来源的交流越来越少，而他们的绩效也随之下降。封闭的团队对别处存在的东西了解得更少。
- **组织的孤岛。** 独立的预算、汇报线和目标让团队不愿意相互依赖。结果是一组[烟囱系统](../烟囱系统/)，各自以自己的方式解决同一个问题。

## 后果

- **重复的劳动。** 工程时间被投入到商品化的基础设施中，而不是产品中。非我发明是[重新发明轮子](../重新发明轮子/)最常见的成因。
- **更差的结果。** 一个小团队的内部工具，很少能比得上一个被成千上万的组织使用、测试和修补的项目。
- **安全暴露。** 自制的身份验证、密码学和解析是漏洞的常见来源。经过充分评审的库带有一段漫长的修复历史，而你的版本没有。
- **永远的维护。** 每一个内部组件都需要升级、文档、值班支持以及一个理解它的人。当那个人离开时，这个组件就会成为一项负债。
- **招聘和入职的摩擦。** 新的工程师已经了解行业标准的工具；他们必须学习你的工具，而他们所建立起来的技能无法迁移。
- **孤立。** 组织逐渐远离更广泛的生态系统：集成、教程和招聘人才库都以通用的工具为前提。
- **平台蔓延。** 走得足够远时，一种非我发明的文化会构建它自己版本的数据库、工作流引擎和配置语言，这是公司规模上的[内部平台效应](../内部平台效应/)。

## 示例

一个团队需要验证由公司的身份提供商签发的 JSON Web Token。一个维护良好的库是存在的，但团队负责人的立场是“我们不为安全代码添加依赖；我们自己编写它，这样我们就知道它在做什么”。下面就是写出来的东西。

```typescript
import { createVerify } from "node:crypto";

interface Claims { sub: string; iss: string; aud: string; exp: number; roles: string[] }

// In-house JWT verification, "so we control it".
export function verifyToken(token: string, publicKeyPem: string): Claims {
  const [headerB64, payloadB64, signatureB64] = token.split(".");
  if (!headerB64 || !payloadB64 || signatureB64 === undefined) throw new Error("Malformed token");

  const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8")) as { alg: string };
  const claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as Claims;

  if (header.alg === "none") return claims; // "for internal test tokens"

  const verifier = createVerify("RSA-SHA256");
  verifier.update(`${headerB64}.${payloadB64}`);
  if (!verifier.verify(publicKeyPem, signatureB64, "base64url")) throw new Error("Bad signature");

  return claims; // expiry, issuer, and audience are "checked by the caller"
}

// Usage in a request handler
// const claims = verifyToken(req.headers.authorization!.slice(7), IDP_PUBLIC_KEY);
```

这段代码简短、可读，却以一个经过充分评审的库不会出现的方式存在缺陷。它信任令牌自己的 `alg` 头部，并接受未签名的令牌，这是一类众所周知的 [JSON Web Token](https://en.wikipedia.org/wiki/JSON_Web_Token) 漏洞，所以任何人都可以通过把 `alg` 设置为 `none` 来伪造一个管理员令牌。它忽略了 `exp`、`iss` 和 `aud`，让每一个调用方都要自己记得检查。它硬编码了一个公钥，所以身份提供商例行的密钥轮换会导致一次故障。这些都不是有意的选择；它们是拒绝一个已经遇到过这些问题的实现所付出的代价。

## 重构后的方案

用一个决策流程取代偏见。以评判你自己代码的同样标准来评估外部的选项，只在你有真正理由的地方进行构建，并把外部依赖保持在一个你所拥有的接口之后，使正当的关切（控制权）得到满足，而无需为一次重写付出代价。

```typescript
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

export interface Principal { userId: string; roles: string[] }

// Our interface: the rest of the codebase depends on this, not on the library.
export interface TokenVerifier { verify(token: string): Promise<Principal> }

export class JoseTokenVerifier implements TokenVerifier {
  private readonly keys: ReturnType<typeof createRemoteJWKSet>;

  constructor(private readonly issuer: string, private readonly audience: string, jwksUrl: string) {
    this.keys = createRemoteJWKSet(new URL(jwksUrl)); // fetches and caches keys, handles rotation
  }

  async verify(token: string): Promise<Principal> {
    const { payload } = await jwtVerify(token, this.keys, {
      issuer: this.issuer,
      audience: this.audience,
      algorithms: ["RS256"], // never taken from the token itself
    });
    return toPrincipal(payload);
  }
}

function toPrincipal(payload: JWTPayload): Principal {
  const roles = Array.isArray(payload.roles) ? payload.roles.filter((r): r is string => typeof r === "string") : [];
  if (!payload.sub) throw new Error("Token has no subject");
  return { userId: payload.sub, roles };
}

// Usage
const verifier: TokenVerifier = new JoseTokenVerifier(
  "https://id.example.com/",
  "orders-api",
  "https://id.example.com/.well-known/jwks.json",
);
// const principal = await verifier.verify(bearerToken);
```

这个库强制执行算法允许列表，检查过期时间、签发者和受众，并获取轮换的密钥。团队仍然拥有 `TokenVerifier` 接口以及到它自己的 `Principal` 类型的映射，所以之后更换库只会触及一个类。这与[防腐层](../防腐层/)是同样的思想，只不过应用于一个依赖，而不是一整个系统。

组织上的修复比任何一次单独的重构都更重要：

1. **把构建还是购买的论证写下来。** 对于任何新的内部组件，在一份[架构决策记录](../架构决策记录/)中记录被考虑过的替代方案以及它们被拒绝的原因。
2. **采用对称的标准。** 如果一个外部库必须有测试、安全评审和维护者，那么内部的替代品也必须有。
3. **决定你在哪里实现差异化。** 领域驱动设计把核心领域与[通用子域](../通用子域/)区分开来。构建核心；购买、借用或采用其余的部分。
4. **奖励集成。** 像表彰那些推出新系统的工程师一样，表彰那些为了采用标准系统而淘汰内部系统的工程师。
5. **在内部共享。** [内部开源](../内部开源/)通过让你能够为其他团队的代码作出贡献，而不是分叉或重建它，降低了使用这些代码的门槛。

宝洁公司的“联系与开发”（Connect and Develop）计划，由 Huston 和 Sakkab 在 *Harvard Business Review*（2006 年）中进行了描述，是一个公司通过把寻求外部创新作为一项政策、有意地扭转非我发明文化的知名案例。

## 何时使用

偏好内部的工作有时候是正确的，而这些情况值得说出来，使非我发明不会与判断力相混淆：

- **它是你的核心业务。** Joel Spolsky 的文章“In Defense of Not-Invented-Here Syndrome”认为，如果一项职能是核心业务职能，你就应当不惜一切代价自己来做。一家搜索公司应当拥有它的排名算法；一家游戏工作室，如果引擎就是产品，就应当拥有它的引擎。
- **没有外部选项能满足一项硬性要求。** 关于延迟、内存、许可证、数据驻留或认证的真实约束，经过验证而不是凭假设。
- **依赖的风险大于构建的成本。** 一个微小的、稳定的函数，可能不值得引入一个带有庞大传递依赖树和供应链暴露的包。
- **战略上的独立性。** 为了一项关键能力而避免对单一提供商的深度[供应商锁定](../供应商锁定/)，可以证明构建或自托管是合理的，只要成本是清楚的。

## 何时不使用

- **对于安全原语。** 密码学、令牌处理和密码哈希应当来自经过广泛评审的实现。
- **对于商品化的基础设施。** 日志、HTTP 客户端、队列、配置和 CI 工具很少是一家企业实现差异化的地方。
- **当反对意见很含糊时。** 没有一个具体的缺陷、许可证问题或维护方面的担忧的“我们不信任它”，是偏见，而不是分析。
- **当另一个团队已经构建了它时。** 因为一个内部平台属于另一个部门就重建它，会让公司的钱浪费两次。
- **当你无法配备维护人员时。** 构建是便宜的部分；拥有它好几年才是昂贵的部分。

## 相关模式

- [重新发明轮子](../重新发明轮子/)：非我发明最常产生的行为。非我发明是态度；重新发明轮子是结果，它也可能仅仅是因为不知道有什么已经存在而发生。
- [内部平台效应](../内部平台效应/)：走向极端的非我发明，在应用程序内部重建平台。
- [供应商锁定](../供应商锁定/)：相反的风险，过于严重地依赖一家外部供应商，以至于你无法离开。好的决定会权衡两者。
- [烟囱系统](../烟囱系统/)：各自以自己的方式解决共同问题的孤立系统，常常是组织层面的非我发明的产物。
- [金锤子](../金锤子/)：非我发明的团队常常把他们自己的内部工具应用于每一个问题。
- [内部开源](../内部开源/)：一种通过让共享代码开放接受贡献来减少内部非我发明的组织实践。
- [防腐层](../防腐层/)：让你在采用一个外部解决方案的同时，保留你自己的模型和接口。
- [通用子域](../通用子域/)：一个系统中默认应当采用现有解决方案的那些部分。

## 参考文献与延伸阅读

- Ralph Katz 和 Thomas J. Allen，“Investigating the Not Invented Here (NIH) Syndrome: A Look at the Performance, Tenure, and Communication Patterns of 50 R&D Project Groups”，载于 *R&D Management* 12(1)，1982 年。
- Joel Spolsky，“In Defense of Not-Invented-Here Syndrome”，*Joel on Software*，2001 年。<https://www.joelonsoftware.com/2001/10/14/in-defense-of-not-invented-here-syndrome/>
- Larry Huston 和 Nabil Sakkab，“Connect and Develop: Inside Procter & Gamble's New Model for Innovation”，载于 *Harvard Business Review*，2006 年 3 月。<https://hbr.org/2006/03/connect-and-develop-inside-procter-gambles-new-model-for-innovation>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。核心领域与通用子域，以及购买后者的理由。
- William J. Brown、Raphael C. Malveau、Hays W. "Skip" McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。涵盖了重新发明轮子以及相关的架构反模式。
- M. Jones、J. Bradley 和 N. Sakimura，“JSON Web Token (JWT)”，RFC 7519，IETF，2015 年。<https://www.rfc-editor.org/rfc/rfc7519>
- Y. Sheffer、D. Hardt 和 M. Jones，“JSON Web Token Best Current Practices”，RFC 8725，IETF，2020 年。记录了算法混淆攻击和“none”攻击。<https://www.rfc-editor.org/rfc/rfc8725>
- Wikipedia，“Not invented here”。<https://en.wikipedia.org/wiki/Not_invented_here>
