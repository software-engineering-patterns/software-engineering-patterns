---
title: Valet Key
slug: valet-key
category: cloud
kind: pattern
summary: Give a client a short-lived, narrowly scoped token or signed URL so it can read or write a specific resource in a storage service directly, without your application relaying the data.
aliases:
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
  - static-content-hosting
  - access-token
  - gatekeeper
  - federated-identity
  - secrets-management
  - asynchronous-request-reply
  - gateway-offloading
---

# Valet Key

## Summary

A valet key is a token that lets a client access one specific resource, with specific permissions, for a short time, directly at the storage or messaging service that holds it. Your application checks who the user is and what they may do, then signs a key and steps aside; the heavy bytes flow between the client and the storage service. The name comes from the car key you hand a parking valet: it starts the car but does not open the trunk.

## Also known as

Presigned URL (Amazon S3), Signed URL (Google Cloud Storage and most CDNs), Shared Access Signature or SAS (Azure Storage). The general idea is a [capability](https://en.wikipedia.org/wiki/Capability-based_security): possession of the token is the permission.

## Intent

Offload data transfer from the application to a service built for it, while keeping authorization decisions in the application and limiting what a leaked or misused token can do.

## Problem

A claims-processing app lets insurance customers upload photos and videos of vehicle damage. Files range from 3 MB photos to 400 MB phone videos. The first version streams uploads through the API: the browser posts a multipart form, a Node.js service buffers it, validates it, and writes it to object storage.

It works in testing. In production, a hailstorm hits a city and thousands of customers upload at once. Each upload pins an API instance's memory and network for minutes on slow mobile connections. Request timeouts on the load balancer cut off long videos at 60 seconds. The API autoscales on CPU, which stays low because the instances are mostly waiting on sockets, so new instances never arrive. Meanwhile ordinary requests (checking claim status, chatting with an adjuster) queue behind uploads. You are paying compute prices to be a slow, fragile proxy.

The obvious alternative, giving the browser the storage account's access key, is out of the question: that key can read and delete every customer's files.

## Context and forces

- **Bandwidth belongs to storage.** Object stores are designed for massive parallel transfer at low cost; application instances are not.
- **Authorization belongs to the application.** Only your code knows that customer 4411 may add files to claim C-982 but not to anyone else's claim.
- **Credentials must stay secret.** Account keys and service credentials cannot leave the server.
- **Least privilege.** A token should allow one operation on one resource, for as short a time as practical.
- **Revocation is hard.** Self-contained signed tokens are valid until they expire unless the signing key or a stored policy is changed.
- **Validation still matters.** The application no longer sees the bytes in transit, so it must check them after the fact.

## Solution

The client asks the application for permission to perform an operation on a resource. The application authenticates the user, authorizes the request against its own rules, and then asks the storage service (or uses its credentials locally) to produce a token that encodes the resource, allowed operations, expiry, and optional constraints such as content type, maximum size, or client IP range. The token is signed, typically with an [HMAC](https://en.wikipedia.org/wiki/HMAC), so the storage service can verify it without calling back to the application. The client uses the token directly against storage. Finally, the application learns about the completed operation, either through the client confirming it or through a storage event, and validates the result.

Participants:

- **Client**: requests a key, then transfers data directly with the storage service.
- **Application (key issuer)**: authenticates, authorizes, chooses the scope, and signs the key. Holds the real credentials.
- **Storage service**: verifies the signature, enforces scope and expiry, and performs the operation.
- **Completion handler**: verifies and records what the client actually did.

## Structure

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

The application appears twice and the file passes through it zero times. The first call is cheap (a few hundred bytes of JSON); the expensive transfer is between client and storage, which handles retries, resumable uploads, and parallelism far better than a proxy. The final event closes the loop so the application can scan, validate, and record the file.

## Example

This TypeScript service issues upload and download keys for claim attachments. The signing uses the AWS SDK for JavaScript, but the shape is the same with Azure SAS or Google Cloud signed URLs. Authorization stays in the application; the signed URL only encodes the result.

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

The browser asks for a slot, uploads directly, and then tells the API it is done. The API never touches the file bytes.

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

A presigned `PUT` cannot enforce a maximum size by itself, so the example checks size after the fact; where the service supports it, a presigned `POST` policy with a `content-length-range` condition rejects oversized uploads at the door. Infrastructure-wise, the bucket blocks all public access, has a CORS rule that allows `PUT` from your web origin, and sends object-created events to a queue that triggers `confirmUpload` and a malware scan before the file moves out of `incoming/`.

## When to use

- Clients upload or download large files (media, backups, exports, datasets) and proxying them would tie up application capacity.
- You need to share a private file with someone temporarily, such as a download link in an email that expires in a day.
- A third party (a partner, a processing service) needs brief access to one object or one queue without receiving account credentials.
- Mobile clients on unreliable networks benefit from the storage service's resumable or multipart upload support.
- Private files sit next to public assets in [Static Content Hosting](../static-content-hosting/) and must not become public.

## When to not use

- Each read needs fine-grained, per-request checks (row-level filtering, watermarking, redaction) that the storage service cannot evaluate; keep the application or a [Gatekeeper](../gatekeeper/) in the data path.
- You must be able to revoke access instantly for individual users; self-contained signed URLs stay valid until expiry.
- Files are small and few, so proxying them costs almost nothing and keeps one simpler code path.
- The data must be inspected or transformed in flight (encryption with keys the client must not see, format conversion) before it lands anywhere.
- You need audit records of every individual read with user identity, and the storage service only logs the token, not the user behind it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Application no longer relays bytes, so capacity and cost drop sharply | Anyone holding the URL can use it until it expires |
| Uses the storage service's scale, parallelism, and resumable transfers | Revocation is coarse: rotate the signing key or a stored access policy |
| Account credentials never leave the server | Validation moves after the fact, so you need a quarantine step |
| Scope and lifetime limit the damage of a leaked token | Two-step client flow and CORS configuration to get right |
| Works for sharing with third parties without creating accounts | Signed URLs leak through logs, browser history, and `Referer` headers |

The central tension is between convenience and control. A long-lived, broad key is easy for clients and easy to abuse; a key valid for one minute on one object is safe but forces clients to come back often and fails on slow uploads. Pick the narrowest scope that matches one user action, and a lifetime that covers a realistic transfer on a bad network plus a margin. Then design for the token leaking anyway: server-chosen object names, a quarantine area, and validation on completion mean a stolen upload URL lets an attacker put one file in one quarantined place for a few minutes, which is a nuisance and not a breach.

## Implementation notes

- **Let the server choose the object name.** Never sign a client-supplied path; that is how users overwrite each other's files.
- **Constrain everything the service allows.** Operation, single object, content type, expiry, and where supported, size range, IP range, and HTTPS only.
- **Quarantine uploads.** Write to an `incoming/` prefix, then scan, validate, and move. Processing services should read only from the validated area.
- **Keep URLs out of logs.** Signed URLs carry their signature in the query string. Redact them in application logs and set `Referrer-Policy` on pages that link to them.
- **Plan for revocation.** Azure supports stored access policies that you can change to invalidate SAS tokens; S3 presigned URLs stop working when the signing credentials expire or are revoked, so signing with short-lived role credentials bounds their life. Know your service's mechanism before an incident.
- **Short lifetimes, clocks in sync.** Expiry is checked by the storage service's clock; allow a little skew but not much.
- **Not only storage.** The same idea applies to queues and event hubs, where a scoped token lets a device send to one queue only.
- **Test with expired and tampered URLs.** Assert that changing the key, method, or content type makes storage reject the request.

## Known uses

- Amazon S3 presigned URLs and presigned `POST` policies.
- Azure Storage shared access signatures (service, account, and user delegation SAS).
- Google Cloud Storage signed URLs and signed policy documents.
- CDN signed URLs and signed cookies (for example on Amazon CloudFront) for paid or private video.
- Upload widgets and file-sharing products that hand out expiring download links.

## Related patterns

- [Static Content Hosting](../static-content-hosting/): serves public files from storage; Valet Key handles the private ones in the same place.
- [Access Token](../access-token/): proves who a caller is to your services; a valet key proves what one action is allowed, independent of identity.
- [Gatekeeper](../gatekeeper/): the opposite choice, keeping a broker in the data path to inspect every request.
- [Federated Identity](../federated-identity/): authenticates the user before the application decides whether to issue a key.
- [Secrets Management](../secrets-management/): stores and rotates the account keys that sign valet keys.
- [Asynchronous Request-Reply](../asynchronous-request-reply/): a natural companion when the upload triggers long processing that the client polls for.
- [Gateway Offloading](../gateway-offloading/): moves cross-cutting work to infrastructure; Valet Key moves the data transfer itself.

## References and further reading

- Microsoft, "Valet Key pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/valet-key>
- Microsoft, "Grant limited access to data with shared access signatures (SAS)", Azure documentation. <https://learn.microsoft.com/en-us/azure/storage/common/storage-sas-overview>
- Amazon Web Services, "Sharing objects with presigned URLs", Amazon S3 User Guide. <https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html>
- Amazon Web Services, "Uploading objects with presigned URLs", Amazon S3 User Guide. <https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html>
- Google Cloud, "Signed URLs", Cloud Storage documentation. <https://cloud.google.com/storage/docs/access-control/signed-urls>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto, and Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014.
- Wikipedia, "Capability-based security". <https://en.wikipedia.org/wiki/Capability-based_security>
