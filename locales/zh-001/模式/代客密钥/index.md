---
title: 代客密钥
slug: 代客密钥
category: cloud
kind: pattern
summary: 给一个客户端一个短期有效的、范围狭窄的令牌或签名 URL，使它可以直接读取或写入一个存储服务中的一个特定资源，而无需你的应用程序中转数据。
aliases:
  - 预签名 URL
  - 签名 URL
  - 共享访问签名
  - Presigned URL
  - Signed URL
  - Shared Access Signature
tags:
  - cloud
  - security
  - storage
  - performance
  - authorization
related:
  - 静态内容托管
  - 访问令牌
  - 守门人
  - 联合身份
  - 密钥管理
  - 异步请求-应答
  - 网关卸载
---
# 代客密钥

## 概要

代客密钥是一个令牌，它让一个客户端可以在一段很短的时间内，以特定的权限，直接在持有一个特定资源的存储或消息服务上访问这个资源。你的应用程序检查用户是谁以及他们可以做什么，然后签发一个密钥并退到一旁；大量的字节在客户端与存储服务之间流动。这个名字来自你交给一位代客泊车员的车钥匙：它能启动汽车，但打不开后备箱。

## 别名

预签名 URL（Presigned URL，Amazon S3）、签名 URL（Signed URL，Google Cloud Storage 以及大多数 CDN）、共享访问签名（Shared Access Signature，即 SAS，Azure Storage）。一般性的思想是一种[能力](https://en.wikipedia.org/wiki/Capability-based_security)：持有令牌就意味着拥有权限。

## 意图

把数据传输从应用程序卸载到一个为之而构建的服务上，同时让授权决策保留在应用程序中，并限制一个被泄露或被滥用的令牌所能做的事情。

## 问题

一个理赔处理应用让保险客户上传车辆损坏的照片和视频。文件从 3 MB 的照片到 400 MB 的手机视频不等。第一个版本通过 API 流式传输上传：浏览器提交一个多部分表单，一个 Node.js 服务缓冲它、校验它，并把它写入对象存储。

它在测试中是有效的。在生产环境中，一场冰雹袭击了一座城市，而成千上万的客户同时上传。在缓慢的移动连接上，每一次上传都会占用一个 API 实例的内存和网络好几分钟。负载均衡器上的请求超时会在 60 秒时切断长视频。API 根据 CPU 进行自动扩缩容，而 CPU 保持在很低的水平，因为实例大部分时间都在等待套接字，所以新的实例永远不会到来。与此同时，普通的请求（查看理赔状态、与理赔员聊天）排在上传后面。你在以计算资源的价格充当一个缓慢的、脆弱的代理。

显而易见的替代方案，即把存储账户的访问密钥交给浏览器，是不可能的：那个密钥可以读取和删除每一位客户的文件。

## 背景与制约因素

- **带宽属于存储。** 对象存储是为以低成本进行大规模并行传输而设计的；应用实例则不是。
- **授权属于应用程序。** 只有你的代码知道客户 4411 可以向理赔 C-982 添加文件，但不能向其他任何人的理赔添加。
- **凭据必须保密。** 账户密钥和服务凭据不能离开服务器。
- **最小权限。** 一个令牌应当只允许对一个资源进行一种操作，并且时间尽可能地短。
- **撤销是困难的。** 自包含的签名令牌在过期之前一直有效，除非签名密钥或一个存储的策略被改变。
- **校验仍然很重要。** 应用程序在传输过程中不再能看到字节，所以它必须在事后检查它们。

## 解决方案

客户端向应用程序请求对一个资源执行一个操作的许可。应用程序对用户进行认证，根据它自己的规则对请求进行授权，然后请求存储服务（或者在本地使用它的凭据）生成一个令牌，这个令牌编码了资源、允许的操作、过期时间，以及可选的约束，例如内容类型、最大大小或客户端 IP 范围。令牌是被签名的，通常使用一个 [HMAC](https://en.wikipedia.org/wiki/HMAC)，所以存储服务可以在无需回调应用程序的情况下验证它。客户端直接针对存储使用这个令牌。最后，应用程序得知已完成的操作，要么通过客户端的确认，要么通过一个存储事件，并对结果进行校验。

参与者：

- **客户端**：请求一个密钥，然后直接与存储服务传输数据。
- **应用程序（密钥签发者）**：进行认证、授权，选择范围，并签发密钥。持有真正的凭据。
- **存储服务**：验证签名，强制执行范围和过期时间，并执行操作。
- **完成处理器**：验证并记录客户端实际做了什么。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant A as Application
    participant S as Storage service
    C->>A: Request upload slot for claim C-982 (authenticated)
    A->>A: Authorize user against claim
    A->>A: Sign key: PUT one object, image/jpeg, 10 minutes
    A-->>C: Signed URL and object key
    C->>S: PUT file using signed URL
    S->>S: Verify signature, scope, expiry
    S-->>C: 200 OK
    S-)A: Object-created event
    A->>A: Validate file, attach to claim
```

应用程序出现了两次，而文件经过它零次。第一次调用很廉价（几百字节的 JSON）；昂贵的传输发生在客户端与存储之间，而存储在处理重试、可恢复的上传和并行性方面远远优于一个代理。最后的事件闭合了这个循环，使应用程序可以扫描、校验并记录这个文件。

## 示例

这个 TypeScript 服务为理赔附件签发上传和下载密钥。签名使用了 AWS SDK for JavaScript，但使用 Azure SAS 或 Google Cloud 签名 URL 时，形态是一样的。授权保留在应用程序中；签名 URL 只是编码了结果。

```typescript
import { S3Client, PutObjectCommand, GetObjectCommand, HeadObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/heic", "video/mp4", "video/quicktime"]);
const UPLOAD_TTL_SECONDS = 10 * 60;
const DOWNLOAD_TTL_SECONDS = 5 * 60;
const MAX_BYTES = 500 * 1024 * 1024;

export class ForbiddenError extends Error {}
export class ValidationError extends Error {}

export interface ClaimsRepository {
  canAddEvidence(userId: string, claimId: string): Promise<boolean>;
  canViewEvidence(userId: string, claimId: string): Promise<boolean>;
  findAttachment(claimId: string, attachmentId: string): Promise<{ objectKey: string; fileName: string } | undefined>;
  recordAttachment(claimId: string, attachment: { id: string; objectKey: string; contentType: string; sizeBytes: number }): Promise<void>;
}

export interface UploadSlot {
  attachmentId: string;
  uploadUrl: string;
  requiredHeaders: Record<string, string>;
  expiresAt: string;
}

export class EvidenceKeyIssuer {
  constructor(
    private readonly s3: S3Client,
    private readonly bucket: string,
    private readonly claims: ClaimsRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async issueUploadKey(userId: string, claimId: string, contentType: string): Promise<UploadSlot> {
    if (!(await this.claims.canAddEvidence(userId, claimId))) throw new ForbiddenError("Not your claim");
    if (!ALLOWED_TYPES.has(contentType)) throw new ValidationError(`Unsupported type ${contentType}`);

    // The server chooses the key; the client never names its own object.
    const attachmentId = randomUUID();
    const objectKey = `incoming/claims/${claimId}/${attachmentId}`;
    const command = new PutObjectCommand({ Bucket: this.bucket, Key: objectKey, ContentType: contentType });
    const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn: UPLOAD_TTL_SECONDS });

    return {
      attachmentId,
      uploadUrl,
      requiredHeaders: { "Content-Type": contentType },
      expiresAt: new Date(this.now().getTime() + UPLOAD_TTL_SECONDS * 1000).toISOString(),
    };
  }

  async issueDownloadKey(userId: string, claimId: string, attachmentId: string): Promise<string> {
    if (!(await this.claims.canViewEvidence(userId, claimId))) throw new ForbiddenError("Not your claim");
    const attachment = await this.claims.findAttachment(claimId, attachmentId);
    if (!attachment) throw new ValidationError("No such attachment");

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: attachment.objectKey,
      ResponseContentDisposition: `attachment; filename="${attachment.fileName.replace(/"/g, "")}"`,
    });
    return getSignedUrl(this.s3, command, { expiresIn: DOWNLOAD_TTL_SECONDS });
  }

  // Called from a storage event or from the client's "upload finished" call. Never trust the client's word alone.
  async confirmUpload(claimId: string, attachmentId: string): Promise<void> {
    const objectKey = `incoming/claims/${claimId}/${attachmentId}`;
    const head = await this.s3.send(new HeadObjectCommand({ Bucket: this.bucket, Key: objectKey }));
    const size = head.ContentLength ?? 0;
    const type = head.ContentType ?? "";

    if (size === 0 || size > MAX_BYTES) throw new ValidationError(`Rejected size ${size}`);
    if (!ALLOWED_TYPES.has(type)) throw new ValidationError(`Rejected type ${type}`);

    await this.claims.recordAttachment(claimId, { id: attachmentId, objectKey, contentType: type, sizeBytes: size });
  }
}
```

浏览器请求一个槽位，直接上传，然后告诉 API 它已经完成了。API 从不触碰文件的字节。

```typescript
export async function uploadEvidence(apiBase: string, claimId: string, file: File, authToken: string): Promise<string> {
  const slotResponse = await fetch(`${apiBase}/claims/${claimId}/evidence/upload-slots`, {
    method: "POST",
    headers: { Authorization: `Bearer ${authToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ contentType: file.type }),
  });
  if (!slotResponse.ok) throw new Error(`Could not get upload slot: HTTP ${slotResponse.status}`);
  const slot = (await slotResponse.json()) as { attachmentId: string; uploadUrl: string; requiredHeaders: Record<string, string> };

  const put = await fetch(slot.uploadUrl, { method: "PUT", headers: slot.requiredHeaders, body: file });
  if (!put.ok) throw new Error(`Upload rejected by storage: HTTP ${put.status}`);

  const confirm = await fetch(`${apiBase}/claims/${claimId}/evidence/${slot.attachmentId}/complete`, {
    method: "POST",
    headers: { Authorization: `Bearer ${authToken}` },
  });
  if (!confirm.ok) throw new Error(`Upload not accepted: HTTP ${confirm.status}`);
  return slot.attachmentId;
}
```

一个预签名的 `PUT` 本身无法强制执行一个最大大小，所以示例在事后检查大小；在服务支持的地方，一个带有 `content-length-range` 条件的预签名 `POST` 策略会在门口就拒绝过大的上传。在基础设施方面，存储桶阻止所有的公共访问，有一条允许来自你的 Web 源的 `PUT` 的 CORS 规则，并把对象创建事件发送到一个队列，由它触发 `confirmUpload` 以及在文件移出 `incoming/` 之前进行的一次恶意软件扫描。

## 何时使用

- 客户端上传或下载大文件（媒体、备份、导出、数据集），而代理它们会占用应用程序的容量。
- 你需要临时地与某人共享一个私有文件，例如一封电子邮件中一天后过期的下载链接。
- 一个第三方（一个合作伙伴、一个处理服务）需要短暂地访问一个对象或一个队列，而不接收账户凭据。
- 处于不可靠网络上的移动客户端会从存储服务的可恢复或分段上传支持中获益。
- 私有文件与[静态内容托管](../静态内容托管/)中的公共资源放在一起，并且绝不能变成公开的。

## 何时不使用

- 每一次读取都需要存储服务无法评估的细粒度的、按请求的检查（行级过滤、水印、内容编辑）；让应用程序或一个[守门人](../守门人/)留在数据路径中。
- 你必须能够立即为个别用户撤销访问权限；自包含的签名 URL 在过期之前一直有效。
- 文件又小又少，所以代理它们几乎没有代价，并且能保留一条更简单的代码路径。
- 数据必须在传输过程中被检查或转换（使用客户端绝不能看到的密钥进行加密、格式转换），然后才能落到任何地方。
- 你需要每一次单独读取的带有用户身份的审计记录，而存储服务只记录令牌，而不记录令牌背后的用户。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 应用程序不再中转字节，所以容量和成本大幅下降 | 任何持有 URL 的人都可以在它过期之前使用它 |
| 利用存储服务的规模、并行性和可恢复的传输 | 撤销是粗粒度的：轮换签名密钥或一个存储的访问策略 |
| 账户凭据永远不会离开服务器 | 校验被移到了事后，所以你需要一个隔离步骤 |
| 范围和生命期限制了一个被泄露的令牌所造成的损害 | 需要正确处理两步的客户端流程和 CORS 配置 |
| 适用于在不创建账户的情况下与第三方共享 | 签名 URL 会通过日志、浏览器历史和 `Referer` 头泄露 |

核心矛盾在于便利与控制之间。一个长期有效的、范围宽泛的密钥对客户端来说很方便，也很容易被滥用；一个只在一个对象上有效一分钟的密钥是安全的，但会迫使客户端频繁地回来，并在缓慢的上传中失败。挑选与一个用户动作相匹配的最窄的范围，以及一个能够覆盖在糟糕的网络上进行一次现实的传输再加上一些余量的生命期。然后，为令牌无论如何都会泄露做好设计：由服务器选择的对象名称、一个隔离区域，以及在完成时进行的校验，意味着一个被盗的上传 URL 只能让攻击者在几分钟之内把一个文件放在一个被隔离的地方，这只是一个麻烦，而不是一次入侵。

## 实现要点

- **让服务器选择对象名称。** 永远不要对一个由客户端提供的路径进行签名；那正是用户相互覆盖对方文件的方式。
- **约束服务所允许的一切。** 操作、单一对象、内容类型、过期时间，以及在支持的地方的大小范围、IP 范围和仅限 HTTPS。
- **隔离上传。** 写入一个 `incoming/` 前缀，然后扫描、校验并移动。处理服务应当只从经过校验的区域读取。
- **让 URL 远离日志。** 签名 URL 在查询字符串中携带着它们的签名。在应用程序日志中对它们进行编辑，并在链接到它们的页面上设置 `Referrer-Policy`。
- **为撤销做好规划。** Azure 支持存储的访问策略，你可以改变它们来使 SAS 令牌失效；S3 预签名 URL 会在签名凭据过期或被撤销时停止工作，所以用短期的角色凭据进行签名可以限制它们的生命期。在一次事故之前就了解你的服务的机制。
- **短的生命期，同步的时钟。** 过期时间由存储服务的时钟检查；允许一点偏差，但不要太多。
- **不仅仅是存储。** 同样的思想也适用于队列和事件中心，在那里一个有范围的令牌让一台设备只能向一个队列发送。
- **用过期的和被篡改的 URL 进行测试。** 断言改变密钥、方法或内容类型会让存储拒绝请求。

## 已知应用

- Amazon S3 预签名 URL 和预签名 `POST` 策略。
- Azure Storage 共享访问签名（服务、账户和用户委托 SAS）。
- Google Cloud Storage 签名 URL 和签名策略文档。
- 用于付费或私有视频的 CDN 签名 URL 和签名 cookie（例如在 Amazon CloudFront 上）。
- 分发会过期的下载链接的上传组件和文件共享产品。

## 相关模式

- [静态内容托管](../静态内容托管/)：从存储提供公共文件；代客密钥处理同一个地方的私有文件。
- [访问令牌](../访问令牌/)：向你的服务证明一个调用者是谁；一个代客密钥证明的是一个动作被允许，与身份无关。
- [守门人](../守门人/)：相反的选择，在数据路径中保留一个代理来检查每一个请求。
- [联合身份](../联合身份/)：在应用程序决定是否签发一个密钥之前对用户进行认证。
- [密钥管理](../密钥管理/)：存储并轮换签发代客密钥的账户密钥。
- [异步请求-应答](../异步请求-应答/)：当上传触发了客户端要轮询的长时间处理时的一个天然的伙伴。
- [网关卸载](../网关卸载/)：把横切的工作移到基础设施上；代客密钥则把数据传输本身移走了。

## 参考文献与延伸阅读

- Microsoft，“Valet Key pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/valet-key>
- Microsoft，“Grant limited access to data with shared access signatures (SAS)”，Azure 文档。<https://learn.microsoft.com/en-us/azure/storage/common/storage-sas-overview>
- Amazon Web Services，“Sharing objects with presigned URLs”，Amazon S3 用户指南。<https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html>
- Amazon Web Services，“Uploading objects with presigned URLs”，Amazon S3 用户指南。<https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html>
- Google Cloud，“Signed URLs”，Cloud Storage 文档。<https://cloud.google.com/storage/docs/access-control/signed-urls>
- Alex Homer、John Sharp、Larry Brader、Masashi Narumoto 和 Trent Swanson，*Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*，Microsoft patterns & practices，2014 年。
- Wikipedia，“Capability-based security”。<https://en.wikipedia.org/wiki/Capability-based_security>
