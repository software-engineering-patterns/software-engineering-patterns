---
title: 开放设计
slug: 开放设计
category: security
kind: pattern
summary: 把一个系统设计成即使攻击者确切地知道它如何工作也依然安全，其安全性只依赖于小的、可替换的秘密，例如密钥。
aliases:
  - 柯克霍夫原则
  - 香农箴言
  - 不依赖隐匿实现安全
  - Kerckhoffs's Principle
  - Shannon's Maxim
  - No Security Through Obscurity
tags:
  - security
  - cryptography
  - design
  - saltzer-schroeder
related:
  - 密钥管理
  - 机制经济性
  - 威胁建模
  - 纵深防御
  - 加盐密码哈希
  - 信封加密
  - api-密钥
---
# 开放设计

## 概要

开放设计是说，一个机制的安全性不应当依赖于对它的设计保密。假定攻击者拥有你的源代码、你的协议规范和你的架构图，并确保他们在没有一个秘密密钥、密码或令牌的情况下仍然无法进入。那些秘密很小，易于保护，并且在泄漏时易于替换；而一个秘密的设计不具备其中任何一点。

## 别名

[柯克霍夫原则](https://en.wikipedia.org/wiki/Kerckhoffs%27s_principle)（Kerckhoffs's principle），得名于 Auguste Kerckhoffs，他在 1883 年针对军用密码提出了这条原则。香农箴言（Shannon's maxim），得名于 Claude Shannon 后来的重新表述：敌人了解系统。它的反面通常被称为[通过隐匿实现安全](https://en.wikipedia.org/wiki/Security_through_obscurity)（security through obscurity）。

## 意图

把一个系统的全部安全性放在小的、可以与设计分离的、轮换代价很低的秘密之中，使设计的公开不会带来任何代价，而公开的审查可以加强它。

## 问题

一家票务公司构建了密码重置链接。一位对存储令牌心存顾虑的开发者发明了一个方案：链接包含用户的电子邮件地址和一个过期时间戳，用一个使用了硬编码在代码中的常量的自定义 XOR 例程“加密”，然后进行 base64 编码。服务器解密这个参数，检查时间戳，并让用户设置一个新密码。这个方案没有数据库表，没有密钥管理，而且看起来无法阅读。团队的推理是，没有人会弄清楚这个格式。

有人弄清楚了，而且很快。一位好奇的用户为两个只相差一个字符的地址申请了两个重置链接，并比较了输出。XOR 常量在一个下午就暴露了出来。现在任何人都可以为任何账户铸造一个有效的重置链接，包括管理员的账户。更糟糕的是，修复并不是一次密钥轮换：“密钥”就是算法，它被编译进了每一个已部署的版本，并且在旧的构建、移动应用以及每一台开发者笔记本电脑的 git 历史中都可见。公司不得不重新设计这个机制，使每一个尚未使用的链接失效，并且不知道这个格式已经被人知道了多久。

失败并不在于设计泄漏了；设计总是会泄漏，通过前员工、反编译的二进制文件、开源依赖以及耐心的实验。失败在于设计就是秘密。Saltzer 和 Schroeder 正是出于这个原因把开放设计列入了他们 1975 年的原则之中：要对能够研究系统的潜在攻击者保守一个机制的秘密是不现实的，而一个依赖于这种保密的机制一旦被理解，就会失去所有的保护。

## 背景与制约因素

- **设计会泄漏。** 源代码会被共享，二进制文件会被逆向工程，员工会离开。一个设计的保密性会随着时间的推移而衰减，并且无法被恢复。
- **秘密需要是可替换的。** 当一个秘密暴露时，你需要在几分钟之内更换它。你无法在几分钟之内重新设计一个协议。
- **审查会发现缺陷，而攻击者会免费进行审查。** 一个秘密的设计只被它的作者审查，而有动机的攻击者无论如何都会分析它。
- **隐匿的代价很低，并且让人感觉有保护作用。** 重命名管理端点或者隐藏版本横幅不需要任何代价，而且确实能减缓不够老练的攻击者。
- **公开并不是证明。** 如果没有合格的人去检查，一个公开的设计仍然可能是薄弱的，或者是被故意削弱的。
- **商业压力。** 供应商有时会把安全机制视为专有的差异化因素，并抗拒公开。

## 解决方案

把机制与秘密分离开来，然后以不同的方式对待它们：

- **机制是公开的。** 算法、协议、格式以及实现它们的代码可以被公开，或者被假定为已知。优先选择标准的、经过公开分析的构造（AES、SHA-256、HMAC、TLS、OAuth 2.0），而不是任何内部发明的东西。
- **秘密很小，并且受到管理。** 密钥、密码和随机令牌承载了全部的安全性。它们用一个[密码学安全伪随机数生成器](https://en.wikipedia.org/wiki/Cryptographically_secure_pseudorandom_number_generator)生成，存储在代码之外，受到访问控制，并且可以轮换，通常是通过[密钥管理](../密钥管理/)。
- **轮换被设计在内。** 格式携带一个密钥标识符，使一个新密钥可以在旧令牌仍然被验证的同时被引入，而一个旧密钥可以被淘汰。
- **在完全公开的前提下进行测试。** 一个[威胁建模](../威胁建模/)应当假定攻击者已经读过你的代码。如果一次攻击在有代码时能够成功、只在没有代码时才失败，那么这个设计就依赖于隐匿。

参与者有：

- **公开的机制**：算法、协议或代码，假定为每个人都知道。
- **秘密参数**：密钥或令牌，攻击者绝不能拥有的唯一东西。
- **密钥保管者**：生成、存储、轮换和审计秘密的密钥管理器或密钥管理服务。
- **审查者**：每一个能够检查机制的人，包括外部研究人员，以及不可避免的攻击者。

## 结构

```mermaid
flowchart LR
    subgraph Public["Public: design, code, format"]
        Format["Token format: random 256-bit value, stored as SHA-256 hash"]
        Code["Reset service code"]
    end
    subgraph Secret["Secret: small and rotatable"]
        Token["The random token itself, sent only to the user"]
        Keys["Signing and database keys in a secrets manager"]
    end
    Code --> Format
    Code -->|reads at runtime| Keys
    Code -->|emails once| Token
```

左边的一切都可以出现在一篇公开的博客上。右边的一切都很小，随机生成，并且可以替换。一个知道格式、代码和哈希函数的攻击者仍然必须猜出一个 256 位的随机值，这是不可行的。

## 示例

下面是在开放设计之下重新设计的密码重置机制。它的安全性并不依赖于任何人不知道它是如何工作的：令牌是随机的，服务器只存储它的哈希，令牌会过期并且只能使用一次，而代码可以原封不动地公开。

```typescript
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

interface ResetRecord {
  tokenHash: Buffer;      // SHA-256 of the token; the token itself is never stored
  userId: string;
  expiresAt: Date;
  usedAt: Date | null;
}

interface ResetStore {
  insert(record: ResetRecord): Promise<void>;
  findByHash(tokenHash: Buffer): Promise<ResetRecord | null>;
  markUsed(tokenHash: Buffer, at: Date): Promise<boolean>; // atomic: false if already used
  invalidateAllFor(userId: string): Promise<void>;
}

interface Mailer { sendResetLink(email: string, url: string): Promise<void> }
interface Users {
  findByEmail(email: string): Promise<{ id: string; email: string } | null>;
  setPassword(userId: string, newPassword: string): Promise<void>; // hashes with a slow, salted function
}

const TOKEN_BYTES = 32;                 // 256 bits of entropy
const TOKEN_TTL_MS = 30 * 60_000;

const sha256 = (value: string) => createHash("sha256").update(value).digest();

export class PasswordResetService {
  constructor(
    private readonly users: Users,
    private readonly store: ResetStore,
    private readonly mailer: Mailer,
    private readonly baseUrl: string,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async requestReset(email: string): Promise<void> {
    const user = await this.users.findByEmail(email);
    if (!user) return; // same response either way, so the endpoint does not reveal accounts

    const token = randomBytes(TOKEN_BYTES).toString("base64url");
    await this.store.invalidateAllFor(user.id);
    await this.store.insert({
      tokenHash: sha256(token),
      userId: user.id,
      expiresAt: new Date(this.now().getTime() + TOKEN_TTL_MS),
      usedAt: null,
    });
    await this.mailer.sendResetLink(user.email, `${this.baseUrl}/reset?token=${token}`);
  }

  async completeReset(token: string, newPassword: string): Promise<"ok" | "invalid"> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return "invalid";
    const hash = sha256(token);
    const record = await this.store.findByHash(hash);
    if (!record || !timingSafeEqual(record.tokenHash, hash)) return "invalid";
    if (record.usedAt !== null || record.expiresAt <= this.now()) return "invalid";
    if (!(await this.store.markUsed(hash, this.now()))) return "invalid"; // lost a race with another use

    await this.users.setPassword(record.userId, newPassword);
    await this.store.invalidateAllFor(record.userId);
    return "ok";
  }
}
```

在一个 HTTP 处理器中的用法很普通：

```typescript
declare const resets: PasswordResetService;

export async function postResetRequest(body: { email?: unknown }): Promise<{ status: number }> {
  if (typeof body.email === "string") await resets.requestReset(body.email.trim().toLowerCase());
  return { status: 202 }; // always accepted, whether or not the account exists
}

export async function postResetComplete(body: { token?: unknown; password?: unknown }): Promise<{ status: number }> {
  if (typeof body.token !== "string" || typeof body.password !== "string" || body.password.length < 12) {
    return { status: 400 };
  }
  return (await resets.completeReset(body.token, body.password)) === "ok" ? { status: 204 } : { status: 400 };
}
```

逐步看一看一个攻击者从阅读这段代码中能得到什么：没有任何有帮助的东西。他们得知令牌是 32 个随机字节，只有它们的 SHA-256 哈希被存储，并且令牌在 30 分钟之后过期，只能使用一次。要重置别人的密码，他们仍然需要猜出一个 256 位的值，或者截获受害者的电子邮件。即使是数据库的一份完整副本也只能产出哈希，从中无法恢复出任何可用的令牌。而如果确实出了问题，比如说一个日志缺陷把重置 URL 写入了一个日志文件，那么应对是运维层面的，而不是架构层面的：使尚未使用的令牌失效，并修复日志。机制并不改变。

## 何时使用

- 任何密码学设计：加密、签名、令牌格式、密码存储、密钥交换。
- 身份验证和会话机制，包括重置链接、魔法链接和 API 密钥。
- 将被分发给你无法控制的人的软件：移动应用、桌面客户端、固件、浏览器代码。假定它会被反编译。
- 有许多贡献者的开源项目和内部平台，在那里设计无法保持秘密。
- 采购：在评估一个供应商的安全性时，偏爱有文档记录并经过独立审查的机制。

## 何时不使用

- 不要把它理解为“公开一切”。密钥、凭据、内部主机名和事件细节都是秘密或敏感的运维数据，而开放设计说的是要小心地保护它们。
- 不要用它来拒绝每一种形式的隐匿。隐藏版本横幅、使用非默认的管理路径或者让检测规则保持私密，可以作为[纵深防御](../纵深防御/)的一层增加摩擦。规则只是说，这样的措施绝不能成为安全性所依赖的东西。
- 不要把公开当作验证。一个公开但未经审查、或者只被它的作者审查过的设计收获甚微。使用标准的、经过广泛分析的构造，而不是公开你自己的构造并寄希望于有人会去检查它。
- 欺诈和滥用检测是一个部分的例外：公开确切的阈值和信号会帮助对手调整他们的行为。让评分细节保持私密，同时确保底层的访问控制并不依赖于它们。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 设计的公开不会带来任何代价 | 需要真正的密钥管理，这需要付出努力 |
| 通过轮换一个秘密而不是重新设计来修复攻陷 | 公开的设计让攻击者在分析上抢先一步 |
| 受益于外部的审查和标准的原语 | 没有称职审查的公开会带来虚假的安慰 |
| 鼓励小的、定义明确的、可以被审计的秘密 | 一些防御（欺诈规则、蜜罐）在被公开时会失去价值 |
| 适用于将会被逆向工程的分发软件 | 供应商失去了一种被感知到的专有优势 |

核心矛盾在于公开给了攻击者什么与它给了防御者什么之间。一个公开的设计让攻击者可以从容地研究它，但他们无论如何都会通过逆向工程和实验去研究它。公开所增加的是防御者的审查，以及通过轮换一个密钥来恢复的能力。解决办法是让机制公开、让秘密私密，使用许多专家已经攻击过的构造，并只把隐匿保留为一个可以随时丢弃的额外层，失去它你几乎不会注意到。

## 实现要点

- **使用标准原语。** 优先选择经过审查的库和构造，而不是自定义的密码或编码。Base64 和 XOR 是编码，而不是加密。
- **正确地生成秘密。** 使用 `crypto.randomBytes` 或 Web Crypto API，绝不要使用 `Math.random`、时间戳或用户数据。
- **存储验证器，而不是秘密。** 存储令牌和 API 密钥的哈希，以及密码的慢速加盐哈希（参见[加盐密码哈希](../加盐密码哈希/)和[API 密钥](../api-密钥/)）。
- **为你的密钥设定版本。** 在令牌和密文中包含一个密钥标识符，使你可以在不停机的情况下进行轮换。[信封加密](../信封加密/)让轮换数据密钥变得切实可行。
- **进行公开测试。** 在设计审查中问一问：“如果这个仓库明天就公开了，我们需要改变什么？”除了“什么也不需要”之外的任何答案都指向了一个隐藏在设计中的秘密。
- **记住机制经济性。** 小的设计更容易被公开和审查；参见[机制经济性](../机制经济性/)。
- **邀请审查。** 带有一个披露联系方式的安全策略以及[漏洞赏金计划](https://en.wikipedia.org/wiki/Bug_bounty_program)，会把外部的关注转化为修复。

## 已知应用

- 高级加密标准是 NIST 通过一次公开竞赛选出的，候选算法由密码学界公开地进行分析；SHA-3 也是以同样的方式选出的。
- TLS、SSH 和 OAuth 2.0 在公开的 IETF 文档中被规定，并在开源库中被实现，而它们的安全性依赖于密钥和凭据。
- Signal 协议有公开的文档，并且一直是已发表的学术分析的对象。
- DVD 的[内容扰乱系统](https://en.wikipedia.org/wiki/Content_Scramble_System)、GSM 密码 A5/1 以及 MIFARE Classic 卡中的 [Crypto-1](https://en.wikipedia.org/wiki/Crypto-1) 密码都被保密，并且都在被逆向工程之后被攻破了，这是支持开放设计的经典论据。
- [Dual_EC_DRBG](https://en.wikipedia.org/wiki/Dual_EC_DRBG) 随机数生成器被公开并被标准化，却被广泛怀疑含有一个后门，这提醒我们开放设计需要真正的、带着怀疑的审查。

## 相关模式

- [密钥管理](../密钥管理/)：保护并轮换开放设计所依赖的那些小的秘密。
- [机制经济性](../机制经济性/)：小而简单的机制更容易被公开和验证。
- [威胁建模](../威胁建模/)：应当假定攻击者了解设计。
- [纵深防御](../纵深防御/)：隐匿可以作为一个额外层出现的地方，但绝不能作为唯一的一层。
- [加盐密码哈希](../加盐密码哈希/)：一个公开的、标准的机制，它的安全性依赖于密码和每个用户的盐。
- [信封加密](../信封加密/)：组织密钥的结构，使它们可以在不触及公开设计的情况下被轮换。
- [API 密钥](../api-密钥/)：一种秘密凭据，它的格式和验证方式可以是公开的。

## 参考文献与延伸阅读

- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，63(9)，1975 年。<https://doi.org/10.1109/PROC.1975.9939>
- Auguste Kerckhoffs，“La cryptographie militaire”，*Journal des sciences militaires*，1883 年。Fabien Petitcolas 维护着扫描件和一份转录。<https://www.petitcolas.net/kerckhoffs/>
- Claude E. Shannon，“Communication Theory of Secrecy Systems”，*Bell System Technical Journal*，28(4)，1949 年。
- Bruce Schneier，“Secrecy, Security, and Obscurity”，*Crypto-Gram*，2002 年 5 月 15 日。<https://www.schneier.com/crypto-gram/archives/2002/0515.html>
- James Nechvatal 等，“Report on the Development of the Advanced Encryption Standard (AES)”，National Institute of Standards and Technology，2000 年。<https://www.nist.gov/publications/report-development-advanced-encryption-standard-aes>
- MITRE，“CWE-656: Reliance on Security Through Obscurity”。<https://cwe.mitre.org/data/definitions/656.html>
- Ross Anderson，*Security Engineering: A Guide to Building Dependable Distributed Systems*，第 3 版，Wiley，2020 年。<https://www.cl.cam.ac.uk/~rja14/book.html>
- Eric S. Raymond，*The Cathedral and the Bazaar*，O'Reilly，1999 年。
- Wikipedia，“Kerckhoffs's principle”。<https://en.wikipedia.org/wiki/Kerckhoffs%27s_principle>
