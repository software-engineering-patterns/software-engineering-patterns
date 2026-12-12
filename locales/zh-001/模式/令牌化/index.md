---
title: 令牌化
slug: 令牌化
category: security
kind: pattern
summary: 用一个无意义的替代令牌替换一个敏感值，例如一个卡号，并把真实值保存在一个只有少数调用者可以查询的、受到严密守护的保险库中。
aliases:
  - 数据令牌化
  - 令牌保险库
  - Data Tokenization
  - Token Vault
tags:
  - data-protection
  - pci-dss
  - privacy
  - compliance
related:
  - 信封加密
  - 密钥管理
  - 最小权限原则
  - 纵深防御
  - 审计跟踪
  - 完全仲裁
  - 零信任架构
---
# 令牌化

## 概要

令牌化把一个敏感值（一个卡号、一个国民身份证号、一个银行账户）换成一个被称为令牌的随机替代值。令牌在你的数据库、日志、队列和分析中流转，而真实值只存在于一个小的、受到严密保护的令牌保险库中。只持有令牌的系统不持有任何值得窃取的东西，这同时缩小了你的风险和你的合规范围。

## 别名

数据令牌化（data tokenization）、令牌保险库（token vault）。不要把它与编译器或自然语言处理中的令牌化（把文本切分为词法单元）混淆，也不要与用于身份验证的不记名令牌混淆，后者在本目录中归于[访问令牌](../访问令牌/)之下。

## 意图

通过用一个没有可利用意义的值替换敏感数据，把它从尽可能多的系统中移除，同时为少数真正需要原始值的流程保留一条受控的、经过审计的返回路径。

## 问题

设想一家每月向客户收费的订阅业务。计费代码的第一个版本把[主账号](https://en.wikipedia.org/wiki/Payment_card_number)（PAN）存储在 `customers` 表中，使续订作业可以对它扣款。然后客户支持想要查看存档的卡，于是 PAN 进入了支持工具的只读副本。数据仓库每晚复制这张表。一次调试会话把请求体添加到了日志中，于是现在卡号也躺在日志索引中了。

这些系统中的每一个现在都处于[支付卡行业数据安全标准](https://en.wikipedia.org/wiki/Payment_Card_Industry_Data_Security_Standard)（PCI DSS）的范围之内。每一个都需要网络分段、访问审查、静态加密、季度扫描以及一位审计师的关注。更糟糕的是，它们之中任何一个的泄露（一个泄漏的仓库凭据、一个配置错误的日志存储桶）都会暴露真实的卡。

加密这一列会有帮助，但只有一点点。每一个读取这一列的服务都需要密钥，所以密钥会像数据曾经那样广泛地扩散，而一个攻陷了这些服务之一的攻击者会同时得到两者。

## 背景与制约因素

- **大多数系统需要的是一个引用，而不是值。** 计费需要“客户 42 的卡”，分析需要“同一张卡被使用了两次”，支持需要“尾号 4242 的 Visa 卡”。几乎没有什么东西需要完整的 PAN。
- **合规范围跟随数据。** 在 PCI DSS 之下，任何存储、处理或传输持卡人数据，或者可能影响其安全性的系统，都在范围之内。接触 PAN 的系统越少，审计就越小、越便宜。
- **格式已经被固化了。** 遗留的模式、验证规则和合作伙伴文件期望一个 16 位的数字。把每一列都改为一个不透明的二进制大对象是昂贵的。
- **有些流程必须恢复原始值。** 对一张卡扣款、发放一笔退款或者满足一个法律要求，都需要真实值。
- **连接和去重很重要。** 分析师想知道两个订单是否使用了同一张卡，而不需要看到它。
- **保险库成为一个目标。** 把所有秘密集中在一个地方，会让那个地方成为你所运行的最有价值的系统。

## 解决方案

在一个保险库前面放置一个令牌化服务。当敏感数据进入你的系统时，把它直接发送给这个服务，它会（以加密的形式）存储它并返回一个令牌。下游的一切都存储和传递令牌。只有一份简短的授权调用者名单可以进行反令牌化，而每一次反令牌化都会被记录。

令牌与原始值之间没有任何数学关系。这正是令牌化与加密的区别所在：一个密文可以被任何获得了密钥的人解密，而一个随机令牌只能通过询问保险库来解析。有些产品使用[保留格式加密](https://en.wikipedia.org/wiki/Format-preserving_encryption)来在没有查找表的情况下产生令牌（“无保险库令牌化”）；那些令牌实际上是密文，它们的安全性取决于密钥，所以要以你对待加密数据的那种谨慎来对待它们。

参与者有：

- **采集点**：敏感值最初到达的表单、终端或 API 端点。理想情况下，它把值直接发送给令牌化服务（例如，一个支付提供商的托管字段），使你自己的服务器永远看不到它。
- **令牌化服务**：签发令牌，强制规定谁可以进行反令牌化，并把每一个请求记录在一个[审计跟踪](../审计跟踪/)中。
- **保险库**：把令牌映射到加密的原始值的存储，外加一个用于去重的带密钥指纹索引。
- **令牌消费者**：其他所有系统。它们存储和比较令牌，并且永远看不到原始值。
- **反令牌化调用者**：拥有解析令牌的明确权限的少数流程（比如支付网关连接器）。

## 结构

```mermaid
flowchart LR
    Browser[Checkout form] -- PAN --> TS[Tokenization service]
    TS -- encrypted PAN --> V[(Vault)]
    TS -- token --> Browser
    Browser -- token --> Orders[Order service]
    Orders -- token --> DB[(Orders DB)]
    Orders -- token --> WH[(Warehouse)]
    Billing[Billing job] -- token --> PG[Payment connector]
    PG -- detokenize token --> TS
    PG -- PAN --> Acquirer[Card network]
```

卡号只走一条短路径：从浏览器到令牌化服务，之后从保险库经过支付连接器到卡组织网络。订单服务、它的数据库、数据仓库和计费作业只看到令牌。只有令牌化服务、保险库和支付连接器位于持卡人数据环境之内；其余的可以被论证为在范围之外，但需要得到你的评估方的同意。

## 示例

这个 TypeScript 令牌化服务签发随机的、保留格式的令牌，令牌保留最后四位数字用于显示，用 AES-256-GCM 加密原始值，用一个带密钥的指纹进行去重，并按调用者限制反令牌化。

```typescript
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt } from "node:crypto";

export interface VaultRecord {
  token: string;
  fingerprint: string;   // HMAC of the PAN, for dedup and joins
  ciphertext: Buffer;
  iv: Buffer;
  authTag: Buffer;
  createdAt: Date;
}

export interface VaultStore {
  findByFingerprint(fingerprint: string): Promise<VaultRecord | undefined>;
  findByToken(token: string): Promise<VaultRecord | undefined>;
  insert(record: VaultRecord): Promise<void>; // must fail on duplicate token
}

export interface AuditLog {
  record(event: { action: "tokenize" | "detokenize" | "denied"; caller: string; token: string; at: Date }): Promise<void>;
}

export class DetokenizeDeniedError extends Error {
  constructor(caller: string) {
    super(`Caller "${caller}" may not detokenize`);
    this.name = "DetokenizeDeniedError";
  }
}

function luhnValid(digits: string): boolean {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let d = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 1) { d *= 2; if (d > 9) d -= 9; }
    sum += d;
  }
  return sum % 10 === 0;
}

export class CardTokenizer {
  constructor(
    private readonly store: VaultStore,
    private readonly audit: AuditLog,
    private readonly dataKey: Buffer,        // 32 bytes, from a KMS, never from config files
    private readonly fingerprintKey: Buffer, // separate key for the HMAC index
    private readonly detokenizers: ReadonlySet<string>,
  ) {}

  async tokenize(pan: string, caller: string): Promise<string> {
    const digits = pan.replace(/[\s-]/g, "");
    if (!/^\d{13,19}$/.test(digits) || !luhnValid(digits)) throw new Error("Not a valid card number");

    const fingerprint = createHmac("sha256", this.fingerprintKey).update(digits).digest("hex");
    const existing = await this.store.findByFingerprint(fingerprint);
    if (existing) return existing.token; // same card, same token

    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.dataKey, iv);
    const ciphertext = Buffer.concat([cipher.update(digits, "utf8"), cipher.final()]);
    const record: VaultRecord = {
      token: this.newToken(digits),
      fingerprint, ciphertext, iv, authTag: cipher.getAuthTag(), createdAt: new Date(),
    };
    await this.store.insert(record);
    await this.audit.record({ action: "tokenize", caller, token: record.token, at: new Date() });
    return record.token;
  }

  async detokenize(token: string, caller: string): Promise<string> {
    if (!this.detokenizers.has(caller)) {
      await this.audit.record({ action: "denied", caller, token, at: new Date() });
      throw new DetokenizeDeniedError(caller);
    }
    const record = await this.store.findByToken(token);
    if (!record) throw new Error("Unknown token");
    const decipher = createDecipheriv("aes-256-gcm", this.dataKey, record.iv);
    decipher.setAuthTag(record.authTag);
    const pan = Buffer.concat([decipher.update(record.ciphertext), decipher.final()]).toString("utf8");
    await this.audit.record({ action: "detokenize", caller, token, at: new Date() });
    return pan;
  }

  // Same length, same last four, random middle, and deliberately Luhn-invalid
  // so a token can never be mistaken for (or charged as) a real card.
  private newToken(pan: string): string {
    for (;;) {
      const lastFour = pan.slice(-4);
      let middle = "";
      for (let i = 0; i < pan.length - 4; i++) middle += String(randomInt(10));
      const candidate = middle + lastFour;
      if (!luhnValid(candidate)) return candidate;
    }
  }
}
```

令牌保留最后四位数字，因为收据和支持界面需要它们，而 PCI DSS 允许显示它们。让令牌无法通过 [Luhn 校验](https://en.wikipedia.org/wiki/Luhn_algorithm)是一种常见的保障措施，使一个泄漏到卡号字段中的令牌会被拒绝而不是被扣款。一个生产环境的保险库还会在令牌冲突时进行重试，冲突由存储的唯一约束报告。

下面是系统的其余部分如何使用它。订单服务在第一次调用之后就再也不持有卡号了，而只有支付连接器在反令牌化名单上。

```typescript
declare const tokenizer: CardTokenizer;
declare const orders: { save(order: { id: string; customerId: string; cardToken: string; amountCents: number }): Promise<void> };
declare const acquirer: { charge(pan: string, amountCents: number, reference: string): Promise<{ approved: boolean }> };

// Order service: receives the PAN once, keeps only the token.
async function placeOrder(customerId: string, pan: string, amountCents: number): Promise<string> {
  const cardToken = await tokenizer.tokenize(pan, "order-service");
  const id = crypto.randomUUID();
  await orders.save({ id, customerId, cardToken, amountCents });
  return id;
}

// Payment connector: the one place allowed to turn a token back into a PAN.
async function chargeOrder(orderId: string, cardToken: string, amountCents: number): Promise<boolean> {
  const pan = await tokenizer.detokenize(cardToken, "payment-connector");
  const { approved } = await acquirer.charge(pan, amountCents, orderId);
  return approved;
}

// Analytics: repeat-card detection works on tokens alone.
function repeatCards(rows: { cardToken: string }[]): Set<string> {
  const seen = new Set<string>();
  const repeats = new Set<string>();
  for (const { cardToken } of rows) (seen.has(cardToken) ? repeats : seen).add(cardToken);
  return repeats;
}

// Construction: three callers, one allowed to detokenize.
// new CardTokenizer(store, audit, dataKey, fingerprintKey, new Set(["payment-connector"]));
```

比这个设计更好的是根本不接收 PAN。大多数支付提供商都提供托管字段或客户端库，它们把卡直接从浏览器发送给提供商，并把一个令牌交给你的页面。这样就由提供商运行保险库，而你的服务器完全处于持卡人数据路径之外。

## 何时使用

- 你处理支付卡数据，并且希望把 PCI DSS 的范围缩小到尽可能少的系统。
- 敏感标识符（社会保障号、银行账户、健康记录编号）需要在许多系统之间以部分形式被存储、连接和显示，但只有少数系统需要完整的值。
- 数据必须流入分析、测试环境或者永远不应当看到原始值的第三方处理方。
- 现有的模式和合作伙伴格式要求看起来像原始值的值，所以保留格式的令牌可以避免一次代价高昂的迁移。
- 你需要一个单一的咽喉点，来审计和撤销对一类敏感数据的访问。

## 何时不使用

- 只有一个系统会接触这些数据，并且它在大多数操作中都需要明文。像[信封加密](../信封加密/)中那样用一个管理良好的密钥加密这个字段要更简单。
- 你需要在值本身上进行计算（对薪资进行范围查询，对姓名进行模糊匹配）。随机令牌会破坏那种结构。
- 数据是你自己的软件所使用的一个秘密，例如一个 API 密钥或数据库密码。那是[密钥管理](../密钥管理/)。
- 密码。用[加盐密码哈希](../加盐密码哈希/)存储它们；你永远都不应该能够恢复它们。
- 你无法运营一个高可用的、防御良好的保险库。那时一个第三方令牌化提供商是比一个自制的保险库更好的选择。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 大多数系统不持有任何敏感的东西，所以那里的一次泄露只会暴露令牌 | 保险库集中了风险，必须是你所运行的防御最好的系统 |
| 可以大幅缩小合规范围和审计成本 | 每一次反令牌化都增加了一次网络调用以及对保险库可用性的依赖 |
| 保留格式的令牌适合现有的模式、验证器和文件 | 保留格式会泄漏一些信息（长度、最后四位，有时还有发卡机构前缀） |
| 反令牌化是集中的，所以访问很容易被审计和撤销 | 确定性的令牌使连接成为可能，也随之使频率分析成为可能 |
| 令牌可以按商户、按环境或按合作伙伴限定范围 | 从一个提供商的令牌迁移出去意味着一次协调一致的批量导出 |

核心矛盾在于减少暴露与保持数据有用之间。你在令牌中保留的每一个属性（格式、最后四位数字、用于连接的确定性）都让它更易于使用，同时也让攻击者多了一点可以利用的东西。按数据类别决定下游系统真正需要哪些属性，把其余的排除在令牌之外，并把你的防御预算花在保险库及其反令牌化路径上，因为那正是攻击者会去的地方。

## 实现要点

- **在边缘进行令牌化。** 一个值越早变成一个令牌，看到它的系统就越少。在请求日志被写入之前就从中剥离敏感字段。
- **按用途分离密钥。** 用一个密钥加密原始值，用另一个密钥计算指纹 HMAC，并把两者都保存在一个密钥管理服务或[硬件安全模块](https://en.wikipedia.org/wiki/Hardware_security_module)（HSM）中。一个卡号的普通 SHA-256 不是一个安全的指纹：有效 PAN 的空间小到足以被暴力破解。
- **有意识地选择确定性。** 确定性的令牌（同样的输入，同样的令牌）支持连接和去重。当不需要连接时，每次使用都生成随机令牌更安全。有些系统两者都签发。
- **严格地限定反令牌化的范围。** 用比一个共享秘密更强的东西对调用者进行身份验证，例如[双向 TLS](../双向-tls/)，并在每一个请求上检查权限（[完全仲裁](../完全仲裁/)）。
- **留意反令牌化的异常。** 一个调用者解析了数千个它以前从未解析过的令牌，就是一次正在进行中的泄露。对此进行限流并发出告警。
- **为可用性做好规划。** 如果结账依赖于保险库，保险库就需要和你的数据库一样的冗余。考虑在反令牌化降级期间令牌化能否继续进行。
- **用令牌而不是真实数据进行测试。** 把生产环境的令牌复制到预发布环境中，并让预发布环境指向一个持有虚假卡的测试保险库，使测试环境永远不会包含真实值。

## 已知应用

- 诸如 Stripe、Braintree 和 Adyen 之类的支付提供商为存储的卡返回令牌或支付方式 ID，使商户永远不存储 PAN。
- 卡组织通过诸如 Visa Token Service 和 Mastercard Digital Enablement Service 之类的服务签发网络令牌；像 Apple Pay 和 Google Pay 这样的移动钱包依赖于它们。
- HashiCorp Vault Enterprise 提供了一个带有令牌化和保留格式加密模式的 Transform 秘密引擎。
- Google Cloud Sensitive Data Protection 支持用于对数据集进行去标识化的假名化转换，包括保留格式加密和密码学哈希。

## 相关模式

- [信封加密](../信封加密/)：在数据被存储的地方保护它；令牌化则把它从大多数地方移除。一个保险库通常在内部使用信封加密。
- [密钥管理](../密钥管理/)：存储保险库所依赖的密钥；它保护你的凭据，而令牌化保护你的客户的数据。
- [最小权限原则](../最小权限原则/)：把反令牌化限制在少数调用者身上背后的理由。
- [纵深防御](../纵深防御/)：令牌化是一层；围绕保险库的网络分段、访问控制和监控是其他层。
- [审计跟踪](../审计跟踪/)：每一次反令牌化都应当留下一条记录。
- [完全仲裁](../完全仲裁/)：在每一次反令牌化调用上检查调用者的权限，而不是每个会话检查一次。
- [零信任架构](../零信任架构/)：在每一个请求都经过身份验证和授权之前，把保险库的调用者视为不受信任的。

## 参考文献与延伸阅读

- PCI Security Standards Council，*Information Supplement: PCI DSS Tokenization Guidelines*，2011 年。<https://www.pcisecuritystandards.org/documents/Tokenization_Guidelines_Info_Supplement.pdf>
- PCI Security Standards Council，*Payment Card Industry Data Security Standard*，4.0 版，2022 年。<https://www.pcisecuritystandards.org/document_library/>
- Morris Dworkin，*Recommendation for Block Cipher Modes of Operation: Methods for Format-Preserving Encryption*，NIST Special Publication 800-38G，National Institute of Standards and Technology，2016 年。
- Ross Anderson，*Security Engineering: A Guide to Building Dependable Distributed Systems*，第 3 版，Wiley，2020 年。参见关于银行业务和簿记的章节。
- Wikipedia，“Tokenization (data security)”。<https://en.wikipedia.org/wiki/Tokenization_(data_security)>
- Wikipedia，“Format-preserving encryption”。<https://en.wikipedia.org/wiki/Format-preserving_encryption>
- Wikipedia，“Payment Card Industry Data Security Standard”。<https://en.wikipedia.org/wiki/Payment_Card_Industry_Data_Security_Standard>
