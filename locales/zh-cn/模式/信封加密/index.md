---
title: 信封加密
slug: 信封加密
category: security
kind: pattern
summary: 用一个新的数据密钥加密数据，用一个永远不会离开密钥管理服务的主密钥加密那个数据密钥，并把被包裹的密钥存储在密文旁边。
aliases:
  - 密钥包裹
  - 两层密钥层次结构
  - DEK 与 KEK
  - Key Wrapping
  - Two-Tier Key Hierarchy
  - DEK and KEK
tags:
  - cryptography
  - key-management
  - data-protection
  - encryption-at-rest
related:
  - 密钥管理
  - 令牌化
  - 加盐密码哈希
  - 纵深防御
  - 最小权限原则
  - 审计跟踪
  - 双向-tls
---
# 信封加密

## 概要

信封加密使用两层密钥。每一份数据都用它自己的数据加密密钥（DEK）在本地加密，然后那个 DEK 再被一个保存在密钥管理服务（KMS）或硬件安全模块中的密钥加密密钥（KEK）加密（“包裹”）。你把被包裹的 DEK 存储在密文旁边，就像一封装在密封信封中的信，并且只为了解开小的密钥才调用 KMS，永远不会用它来处理批量数据。

## 别名

密钥包裹（key wrapping）、两层（或多层）密钥层次结构、DEK/KEK 加密。云提供商在他们的 KMS 文档中使用“信封加密”这个术语；底层的原语被称为[密钥包裹](https://en.wikipedia.org/wiki/Key_Wrap)（key wrap）。

## 意图

高效地在本地加密大型的或大量的数据项，同时把根密钥材料保存在一个经过加固、受到审计的服务之内，使密钥可以被轮换，访问可以被集中地控制和记录，并且可以通过销毁单个密钥让数据变得不可读。

## 问题

你的医疗预约平台在一个文档数据库和对象存储中为 300 家诊所存储临床笔记。一个监管机构和你最大的客户要求使用他们可以审计的密钥进行静态加密，而对于有些客户，还要求使用他们控制并可以撤销的密钥。

显而易见的方法都很痛苦。用一个存储在应用程序配置中的密钥加密一切，意味着任何读到配置和一份数据库备份的人都能读到一切，而轮换那个密钥意味着要重新加密数 TB 的数据。把每一条笔记都发送给 KMS 的加密 API 能保证密钥的安全，但 KMS 调用有大小限制（通常是几 KB），会给每一次读取和写入增加网络延迟，每个请求都要花钱，并且会被限流。为所有租户使用单个密钥也意味着一个客户无法在不影响所有人的情况下撤销对他们自己数据的访问。

你需要对任意数量的数据进行本地的、快速的加密，而实际的根密钥永远不离开一个经过加固的服务，还需要按租户的控制，以及不意味着要重写每一个字节的轮换。

## 背景与制约因素

- **批量加密必须在本地进行。** 数据量和延迟排除了把载荷发送到一个远程服务的可能。
- **根密钥必须受到保护。** 应用程序内存和配置中的密钥会暴露给任何攻陷了应用程序主机或其备份的人。一个[硬件安全模块](https://en.wikipedia.org/wiki/Hardware_security_module)（HSM）或云 KMS 让它们无法被导出。
- **每一次密钥使用都应当经过授权和审计。** 你想知道哪一个服务解密了哪一个租户的数据，并集中地撤销那种能力。
- **密钥必须轮换。** 诸如 NIST SP 800-57 之类的策略和标准定义了密码周期；每次都重新加密所有数据是不切实际的。
- **每一项一个密钥限制了影响范围。** 如果一个数据密钥泄漏，只有一项会被暴露。
- **KMS 调用要耗费延迟和金钱。** 对每一项进行解包可能会成为热读取路径上的一个瓶颈。

## 解决方案

构建一个至少有两层的密钥层次结构：

1. **密钥加密密钥（KEK）。** 存在于 KMS 或 HSM 之内，永远不离开它。你通过标识符引用它。访问由 KMS 策略管控，而每一次使用都会被记录。通常每个租户、每种数据分类或每个服务一个。
2. **数据加密密钥（DEK）。** 一个为每一个对象、文件或记录生成的随机对称密钥（例如 256 位的 AES）。它用一种[认证加密](https://en.wikipedia.org/wiki/Authenticated_encryption)模式，例如 AES-GCM，在本地加密数据。

要加密时，请求 KMS 在一个 KEK 之下生成一个 DEK。KMS 会把 DEK 返回两次：一次是明文的，一次是被 KEK 包裹的。用明文 DEK 加密数据，从内存中擦除明文 DEK，并把密文连同被包裹的 DEK、KEK 标识符、随机数和认证标签一起存储。

要解密时，把被包裹的 DEK 发送给 KMS，它会检查策略，用 KEK 解包它，记录这次调用，并返回明文 DEK。在本地解密数据。

把上下文绑定到两层之上。一个传递给 KMS 的**加密上下文**（例如 `{tenantId, recordType}`）会在密码学上被绑定到被包裹的 DEK 上，而把同一个上下文用作数据加密的附加认证数据（AAD），可以阻止攻击者把一个密文从一个租户的行移动到另一个租户的行。

参与者有 **KMS**（持有 KEK，进行包裹和解包）、**加密器**（进行本地加密的应用程序库）、**信封**（密文加上元数据的存储记录），以及**密钥策略**（谁可以针对哪个上下文使用哪个 KEK）。

轮换变得代价低廉。轮换一个 KEK 意味着在新的 KEK 版本之下重新包裹每一个小的 DEK，或者干脆让新数据使用新版本，而 KMS 保留旧版本用于解密。批量数据永远不会改变。而且[加密粉碎](https://en.wikipedia.org/wiki/Crypto-shredding)成为可能：安排删除一个租户的 KEK，他们所有的 DEK，以及因此他们所有的数据，都会变得无法恢复，包括在备份中的。

## 结构

```mermaid
flowchart TB
    subgraph KMS["Key management service (HSM-backed)"]
        KEK["KEK: tenant-42 (non-exportable)"]
    end
    subgraph App["Application"]
        GEN["GenerateDataKey(tenant-42, context)"]
        ENC["AES-256-GCM encrypt (AAD = context)"]
    end
    subgraph Store["Database or object storage"]
        ENV["envelope: kekId, wrappedDek, iv, tag, ciphertext"]
    end
    GEN -->|request| KEK
    KEK -->|plaintext DEK + wrapped DEK| GEN
    GEN -->|plaintext DEK, then discard| ENC
    ENC --> ENV
    GEN -->|wrapped DEK| ENV
```

应用程序请求 KMS 在租户的 KEK 之下生成一个数据密钥。它把明文 DEK 用于一次本地认证加密，然后丢弃它。存储的信封携带着以后解密所需的一切，除了 KEK，它永远不离开 KMS。解密则逆转这个流程：把被包裹的 DEK 和上下文发送给 KMS，取回 DEK，并在本地打开信封。

## 示例

代码依赖于一个小的 `KeyManagementService` 接口，所以同一个加密器在生产环境中可以与一个云 KMS 配合工作，在测试中可以与一个内存实现配合工作。数据用 AES-256-GCM 加密，而加密上下文被绑定在两层之上。

```typescript
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export type EncryptionContext = Readonly<Record<string, string>>;

export interface KeyManagementService {
  generateDataKey(kekId: string, context: EncryptionContext): Promise<{ plaintext: Buffer; wrapped: Buffer; kekId: string }>;
  unwrap(kekId: string, wrapped: Buffer, context: EncryptionContext): Promise<Buffer>;
  rewrap(kekId: string, wrapped: Buffer, context: EncryptionContext, newKekId: string): Promise<Buffer>;
}

export interface Envelope {
  version: 1;
  kekId: string;
  wrappedDek: string; // base64
  iv: string;         // base64, 12 bytes
  tag: string;        // base64, 16 bytes
  ciphertext: string; // base64
}

// Canonical form so the same context always yields the same AAD bytes.
const aad = (context: EncryptionContext): Buffer =>
  Buffer.from(JSON.stringify(Object.entries(context).sort(([a], [b]) => a.localeCompare(b))));

export class EnvelopeEncryptor {
  constructor(private readonly kms: KeyManagementService) {}

  async encrypt(kekId: string, plaintext: Buffer, context: EncryptionContext): Promise<Envelope> {
    const dek = await this.kms.generateDataKey(kekId, context);
    try {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", dek.plaintext, iv);
      cipher.setAAD(aad(context));
      const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
      return {
        version: 1,
        kekId: dek.kekId,
        wrappedDek: dek.wrapped.toString("base64"),
        iv: iv.toString("base64"),
        tag: cipher.getAuthTag().toString("base64"),
        ciphertext: ciphertext.toString("base64"),
      };
    } finally {
      dek.plaintext.fill(0); // best effort: do not keep the DEK around
    }
  }

  async decrypt(envelope: Envelope, context: EncryptionContext): Promise<Buffer> {
    const dek = await this.kms.unwrap(envelope.kekId, Buffer.from(envelope.wrappedDek, "base64"), context);
    try {
      const decipher = createDecipheriv("aes-256-gcm", dek, Buffer.from(envelope.iv, "base64"));
      decipher.setAAD(aad(context));
      decipher.setAuthTag(Buffer.from(envelope.tag, "base64"));
      // final() throws if the ciphertext, tag, or context was tampered with.
      return Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext, "base64")), decipher.final()]);
    } finally {
      dek.fill(0);
    }
  }

  // KEK rotation: only the small wrapped key changes; the ciphertext is untouched.
  async rotate(envelope: Envelope, context: EncryptionContext, newKekId: string): Promise<Envelope> {
    const wrapped = await this.kms.rewrap(
      envelope.kekId, Buffer.from(envelope.wrappedDek, "base64"), context, newKekId,
    );
    return { ...envelope, kekId: newKekId, wrappedDek: wrapped.toString("base64") };
  }
}
```

对于测试和本地开发，一个内存 KMS 在它自己持有的 KEK 之下用 AES-GCM 包裹 DEK。在生产环境中，你会用一个围绕你的云提供商的 KMS SDK 的适配器替换它，那个 SDK 的生成数据密钥和解密操作的行为方式是一样的。

```typescript
export class InMemoryKms implements KeyManagementService {
  private readonly keks = new Map<string, Buffer>();

  createKey(kekId: string): void {
    this.keks.set(kekId, randomBytes(32));
  }

  async generateDataKey(kekId: string, context: EncryptionContext) {
    const plaintext = randomBytes(32);
    return { plaintext: Buffer.from(plaintext), wrapped: this.wrap(kekId, plaintext, context), kekId };
  }

  async unwrap(kekId: string, wrapped: Buffer, context: EncryptionContext): Promise<Buffer> {
    const kek = this.kek(kekId);
    const decipher = createDecipheriv("aes-256-gcm", kek, wrapped.subarray(0, 12));
    decipher.setAAD(aad(context));
    decipher.setAuthTag(wrapped.subarray(12, 28));
    return Buffer.concat([decipher.update(wrapped.subarray(28)), decipher.final()]);
  }

  async rewrap(kekId: string, wrapped: Buffer, context: EncryptionContext, newKekId: string) {
    const dek = await this.unwrap(kekId, wrapped, context);
    try {
      return this.wrap(newKekId, dek, context);
    } finally {
      dek.fill(0);
    }
  }

  private wrap(kekId: string, dek: Buffer, context: EncryptionContext): Buffer {
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.kek(kekId), iv);
    cipher.setAAD(aad(context));
    const body = Buffer.concat([cipher.update(dek), cipher.final()]);
    return Buffer.concat([iv, cipher.getAuthTag(), body]);
  }

  private kek(kekId: string): Buffer {
    const key = this.keks.get(kekId);
    if (!key) throw new Error(`unknown or deleted KEK ${kekId}`);
    return key;
  }
}

// Usage: per-tenant KEKs for clinical notes.
const kms = new InMemoryKms();
kms.createKey("tenant-42/v1");
const encryptor = new EnvelopeEncryptor(kms);

const context = { tenantId: "42", recordType: "clinical-note" };
const envelope = await encryptor.encrypt("tenant-42/v1", Buffer.from("Patient reports improvement."), context);
// Persist JSON.stringify(envelope) in the notes table or as object metadata.

const note = await encryptor.decrypt(envelope, context);
console.log(note.toString("utf8"));

kms.createKey("tenant-42/v2");
const rotated = await encryptor.rotate(envelope, context, "tenant-42/v2");
```

上下文和密钥一样重要。如果有人把租户 42 的信封复制到租户 7 的行中，用租户 7 的上下文进行解密会在 KMS 处失败（被包裹的密钥的上下文错误），并在 GCM 处再次失败（AAD 错误），而不是悄无声息地返回另一家诊所的笔记。为每一次加密使用一个新的 12 字节随机 IV 在这里是安全的，因为每一个 DEK 恰好加密一条消息；如果你为许多消息复用一个 DEK，就要跟踪数量，以便远远保持在 [Galois/计数器模式](https://en.wikipedia.org/wiki/Galois/Counter_Mode)的限制之内。

## 何时使用

- 用受 KMS 或 HSM 保护的密钥对静态的应用程序数据（记录、文件、备份、消息载荷）进行加密。
- 每一个客户都需要一个单独的密钥、独立的撤销或者客户管理的密钥的多租户系统。
- 超过 KMS 请求大小限制的大型对象，或者对每一项进行远程加密会太慢或太贵的高流量路径。
- 当你需要在不重新加密所有存储数据的情况下进行密钥轮换时。
- 当你需要加密粉碎时：通过销毁一个密钥，让数据在任何地方，包括备份中，都变得无法恢复。

## 何时不使用

- 用于存储用户密码。密码应当被验证，永远不要被解密；使用[加盐密码哈希](../加盐密码哈希/)。
- 当平台已经提供了满足你的要求的透明静态加密时（托管磁盘或数据库加密，它们通常在内部使用信封加密）。不要在没有一个它所应对的威胁的情况下添加一个应用层。
- 对于微小的秘密，例如你的服务需要读取的一个 API 密钥或一个密码。把它们存储在[密钥管理](../密钥管理/)中，并让它处理加密。
- 当你需要在下游系统中使用敏感值而不暴露它们时，例如分析中的卡号。[令牌化](../令牌化/)用一个无意义的令牌替换这个值，而不是加密它。
- 当你无法运营 KMS 密钥的密钥策略、审计和备份时。一个被删除的或无法访问的 KEK 意味着永久的数据丢失。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 批量数据在本地以全速加密，无论大小 | 更多的活动部件：密钥层次结构、信封格式、KMS 集成 |
| 根密钥永远不离开 KMS 或 HSM | 每一次解密都需要一次 KMS 调用，除非你缓存 DEK，而那会削弱隔离 |
| 对每一次密钥使用进行集中的策略和审计 | KMS 的可用性成为读取的一个依赖项 |
| 通过重新包裹小的密钥实现低成本的 KEK 轮换 | 丢失或删除一个 KEK 会不可逆转地销毁数据 |
| 按租户的 KEK 使单独的撤销和加密粉碎成为可能 | 加密的字段无法被数据库索引、搜索或排序 |

核心矛盾在于隔离与代价之间。最纯粹的设计为每一项使用一个新的 DEK，并为每一次解密进行一次 KMS 调用，这以最高的延迟和价格提供了最细粒度的审计和最小的影响范围。在短时间内缓存解包后的 DEK，或者为一批项目复用一个 DEK，会让读取变得便宜，但会扩大一次内存攻陷所暴露的东西，并让 KMS 日志变得不那么精确。有意识地选择缓存生命周期和复用限制，把它们写下来，并让它们可以按数据分类进行配置。

## 实现要点

- **尽可能使用一个经过审查的库。** AWS Encryption SDK 和 Google Tink 正确地实现了信封加密、密钥承诺和数据密钥缓存。只为薄薄的适配器层编写你自己的代码。
- **为信封格式加上版本。** 包含一个版本字段、KEK 标识符和算法细节，使你以后可以更改算法，而不必猜测旧的记录是如何写入的。
- **绑定上下文，并让它规范化。** 使用稳定的、非秘密的标识符（租户、表、记录类型、记录 ID），并确定性地序列化它们，就像 `aad` 辅助函数所做的那样。
- **永远不要存储明文 DEK。** 不要存储在日志、磁盘上的缓存或错误消息中。在使用之后把缓冲区清零，并接受垃圾回收的运行时让这只能尽力而为。
- **防范 KEK 被删除。** 在 KMS 中启用删除窗口或软删除，限制谁可以安排删除密钥，并对此发出告警。
- **按计划轮换 KEK。** 大多数 KMS 产品可以通过添加一个新的密钥版本、同时保留旧版本用于解密的方式自动轮换。如果策略要求，就在后台重新包裹旧的 DEK。
- **限制 KMS 权限。** 遵循[最小权限原则](../最小权限原则/)，只在每一个服务需要的 KEK 和上下文上授予它解密权限，并把 KMS 日志发送到你的[审计跟踪](../审计跟踪/)。
- **测试篡改。** 单元测试应当表明，密文、标签、被包裹的密钥或上下文中的一个被更改的字节会让解密失败。

## 已知应用

- AWS KMS 公开了用于信封加密的 `GenerateDataKey` 和 `Decrypt`，而诸如 Amazon S3 和 Amazon EBS 之类的服务把它用于服务器端加密。
- Google Cloud KMS 把信封加密记录为它推荐的方法，而 Google Cloud 服务把它用于客户管理的加密密钥。
- Azure Storage 客户端加密用一个来自 Azure Key Vault 的密钥加密密钥包裹一个按 blob 的内容加密密钥。
- HashiCorp Vault 的传输秘密引擎可以为信封加密生成数据密钥。
- Kubernetes 可以使用一个遵循同样的 DEK 和 KEK 模型的 KMS 提供者插件，对 etcd 中静态的 Secret 进行加密。

## 相关模式

- [密钥管理](../密钥管理/)：存储小的秘密，并常常在内部用信封加密保护它们。
- [令牌化](../令牌化/)：用替代值替换敏感值，而不是原地加密它们。
- [加盐密码哈希](../加盐密码哈希/)：对于你只需要验证的值的单向替代方案。
- [纵深防御](../纵深防御/)：应用层的信封加密在磁盘和数据库加密之下增加了一层。
- [最小权限原则](../最小权限原则/)：限定哪些服务可以解包哪些租户的密钥。
- [审计跟踪](../审计跟踪/)：KMS 日志显示了每一次解包、由谁进行以及针对哪个上下文。
- [双向 TLS](../双向-tls/)：保护传输中的数据，而信封加密保护的是静态的数据。

## 参考文献与延伸阅读

- Amazon Web Services，“AWS KMS cryptography essentials”（信封加密），AWS Key Management Service 开发者指南。<https://docs.aws.amazon.com/kms/latest/developerguide/kms-cryptography.html>
- Amazon Web Services，“Encryption context”，AWS Key Management Service 开发者指南。<https://docs.aws.amazon.com/kms/latest/developerguide/encrypt_context.html>
- Google Cloud，“Envelope encryption”，Cloud KMS 文档。<https://cloud.google.com/kms/docs/envelope-encryption>
- Microsoft，“Client-side encryption for blobs”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/storage/common/storage-client-side-encryption>
- Elaine Barker，*Recommendation for Key Management: Part 1, General*，NIST SP 800-57 Part 1 第 5 修订版，2020 年。<https://doi.org/10.6028/NIST.SP.800-57pt1r5>
- Morris Dworkin，*Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM) and GMAC*，NIST SP 800-38D，2007 年。<https://doi.org/10.6028/NIST.SP.800-38D>
- J. Schaad 和 R. Housley，“Advanced Encryption Standard (AES) Key Wrap Algorithm”，RFC 3394，IETF，2002 年。<https://www.rfc-editor.org/rfc/rfc3394>
- OWASP Cheat Sheet Series，“Cryptographic Storage Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html>
- Amazon Web Services，“What is the AWS Encryption SDK?”。<https://docs.aws.amazon.com/encryption-sdk/latest/developer-guide/introduction.html>
- Google，Tink 密码学库文档。<https://developers.google.com/tink>
