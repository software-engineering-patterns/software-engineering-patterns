---
title: مفتاح الخادم
slug: مفتاح-الخادم
category: cloud
kind: pattern
summary: أعطِ العميل رمزًا قصير العمر وضيق النطاق أو عنوانًا موقّعًا حتى يستطيع قراءة مورد محدد أو كتابته في خدمة تخزين مباشرة، دون أن يمرر تطبيقك البيانات.
aliases:
  - مفتاح الخادم
  - العنوان الموقّع مسبقًا
  - العنوان الموقّع
  - توقيع الوصول المشترك
  - Valet Key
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
  - استضافة-المحتوى-الثابت
  - رمز-الوصول
  - حارس-البوابة
  - الهوية-الموحدة
  - إدارة-الأسرار
  - الطلب-والرد-غير-المتزامن
  - التفريغ-إلى-البوابة
---
# مفتاح الخادم

## ملخص

مفتاح الخادم رمز يتيح لعميل الوصول إلى مورد محدد واحد، بأذونات محددة، لوقت قصير، مباشرة لدى خدمة التخزين أو المراسلة التي تحمله. يتحقق تطبيقك من هوية المستخدم وما يجوز له فعله، ثم يوقّع مفتاحًا ويتنحى جانبًا؛ وتتدفق البايتات الثقيلة بين العميل وخدمة التخزين. ويأتي الاسم من مفتاح السيارة الذي تسلّمه لخادم صف السيارات: يشغّل السيارة لكنه لا يفتح صندوقها.

## أسماء أخرى

العنوان الموقّع مسبقًا (Presigned URL، في Amazon S3)، والعنوان الموقّع (Signed URL، في Google Cloud Storage ومعظم شبكات CDN)، وتوقيع الوصول المشترك أو SAS (Shared Access Signature، في Azure Storage). والفكرة العامة [قدرة](https://en.wikipedia.org/wiki/Capability-based_security) (capability): حيازة الرمز هي الإذن.

## الغرض

تفريغ نقل البيانات من التطبيق إلى خدمة مبنية له، مع إبقاء قرارات التفويض في التطبيق وتقييد ما يستطيع رمز مسرَّب أو مساء استخدامه فعله.

## المشكلة

يتيح تطبيق لمعالجة المطالبات لعملاء التأمين رفع صور ومقاطع فيديو لأضرار المركبات. وتتراوح الملفات من صور بـ3 ميغابايت إلى مقاطع فيديو هاتفية بـ400 ميغابايت. وتبث النسخة الأولى الرفوع عبر الواجهة البرمجية: يرسل المتصفح نموذجًا متعدد الأجزاء، وتخزّنه خدمة Node.js مؤقتًا، وتتحقق منه، وتكتبه إلى تخزين الكائنات.

ينجح ذلك في الاختبار. وفي الإنتاج، تضرب عاصفة برد مدينة ويرفع آلاف العملاء دفعة واحدة. فيثبّت كل رفع ذاكرة نسخة الواجهة البرمجية وشبكتها لدقائق على اتصالات جوال بطيئة. وتقطع مهل الطلبات على موازن الحمل مقاطع الفيديو الطويلة عند 60 ثانية. وتتوسع الواجهة البرمجية تلقائيًا بحسب المعالج، الذي يبقى منخفضًا لأن النسخ تنتظر المقابس في الغالب، فلا تصل نسخ جديدة أبدًا. وفي الأثناء تصطف الطلبات العادية (فحص حالة المطالبة، والدردشة مع مسوّي خسائر) خلف الرفوع. فأنت تدفع أسعار الحوسبة لتكون وكيلًا بطيئًا هشًا.

والبديل البديهي، إعطاء المتصفح مفتاح وصول حساب التخزين، غير وارد: فذلك المفتاح يستطيع قراءة ملفات كل عميل وحذفها.

## السياق والقوى المؤثرة

- **عرض النطاق يخص التخزين.** صُممت مخازن الكائنات للنقل المتوازي الهائل بتكلفة منخفضة؛ ونسخ التطبيقات ليست كذلك.
- **التفويض يخص التطبيق.** شيفرتك وحدها تعرف أن العميل 4411 يجوز له إضافة ملفات إلى المطالبة C-982 لكن لا إلى مطالبة أي أحد آخر.
- **يجب أن تبقى بيانات الاعتماد سرية.** مفاتيح الحسابات وبيانات اعتماد الخدمات لا يمكن أن تغادر الخادم.
- **أدنى الصلاحيات.** ينبغي أن يسمح الرمز بعملية واحدة على مورد واحد، لأقصر وقت عملي.
- **الإلغاء صعب.** الرموز الموقّعة القائمة بذاتها صالحة حتى تنتهي ما لم يُغيَّر مفتاح التوقيع أو سياسة مخزنة.
- **لا يزال التحقق مهمًا.** لم يعد التطبيق يرى البايتات أثناء النقل، فيجب أن يفحصها بعد الحدث.

## الحل

يطلب العميل من التطبيق إذنًا لأداء عملية على مورد. ويصادق التطبيق المستخدم، ويفوّض الطلب مقابل قواعده، ثم يطلب من خدمة التخزين (أو يستخدم بيانات اعتماده محليًا) إنتاج رمز يرمّز المورد، والعمليات المسموحة، والانتهاء، وقيودًا اختيارية مثل نوع المحتوى، أو الحجم الأقصى، أو نطاق عناوين IP للعميل. ويُوقّع الرمز، عادةً بـ[HMAC](https://en.wikipedia.org/wiki/HMAC)، فتستطيع خدمة التخزين التحقق منه دون الاتصال بالتطبيق. ويستخدم العميل الرمز مباشرة مقابل التخزين. وأخيرًا، يعلم التطبيق بالعملية المكتملة، إما بتأكيد العميل أو عبر حدث تخزين، ويتحقق من النتيجة.

المشاركون:

- **العميل**: يطلب مفتاحًا، ثم ينقل البيانات مباشرة مع خدمة التخزين.
- **التطبيق (مُصدِر المفتاح)**: يصادق، ويفوّض، ويختار النطاق، ويوقّع المفتاح. ويحمل بيانات الاعتماد الحقيقية.
- **خدمة التخزين**: تتحقق من التوقيع، وتفرض النطاق والانتهاء، وتؤدي العملية.
- **معالج الإتمام**: يتحقق مما فعله العميل فعلًا ويسجله.

## البنية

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

يظهر التطبيق مرتين ويمر الملف عبره صفر مرات. والاستدعاء الأول رخيص (بضع مئات بايتات من JSON)؛ والنقل المكلف بين العميل والتخزين، الذي يعالج إعادات المحاولة، والرفوع القابلة للاستئناف، والتوازي أفضل بكثير من وكيل. ويغلق الحدث الأخير الحلقة حتى يستطيع التطبيق مسح الملف، والتحقق منه، وتسجيله.

## مثال

تُصدر هذه الخدمة بـTypeScript مفاتيح رفع وتنزيل لمرفقات المطالبات. ويستخدم التوقيع AWS SDK for JavaScript، لكن الشكل نفسه مع Azure SAS أو عناوين Google Cloud الموقّعة. ويبقى التفويض في التطبيق؛ ولا يرمّز العنوان الموقّع إلا النتيجة.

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

يطلب المتصفح خانة، ويرفع مباشرة، ثم يخبر الواجهة البرمجية أنه انتهى. ولا تلمس الواجهة البرمجية بايتات الملف أبدًا.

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

لا يستطيع `PUT` الموقّع مسبقًا فرض حجم أقصى بنفسه، فيفحص المثال الحجم بعد الحدث؛ وحيث تدعم الخدمة ذلك، ترفض سياسة `POST` موقّعة مسبقًا بشرط `content-length-range` الرفوع الكبيرة عند الباب. ومن ناحية البنية التحتية، يحجب الدلو كل وصول عام، وله قاعدة CORS تسمح بـ`PUT` من منشأ الويب لديك، ويرسل أحداث إنشاء الكائنات إلى طابور يطلق `confirmUpload` ومسحًا للبرمجيات الخبيثة قبل أن يخرج الملف من `incoming/`.

## متى تستخدمه

- حين يرفع العملاء أو ينزّلون ملفات كبيرة (وسائط، ونسخ احتياطية، وتصديرات، ومجموعات بيانات) وتمريرها سيقيّد سعة التطبيق.
- حين تحتاج مشاركة ملف خاص مع أحد مؤقتًا، مثل رابط تنزيل في بريد إلكتروني ينتهي بعد يوم.
- حين يحتاج طرف ثالث (شريك، أو خدمة معالجة) وصولًا وجيزًا إلى كائن واحد أو طابور واحد دون تلقي بيانات اعتماد الحساب.
- حين يستفيد عملاء الجوال على شبكات غير موثوقة من دعم خدمة التخزين للرفوع القابلة للاستئناف أو متعددة الأجزاء.
- حين تقبع ملفات خاصة بجانب أصول عامة في [استضافة المحتوى الثابت](../استضافة-المحتوى-الثابت/) ويجب ألا تصبح عامة.

## متى لا تستخدمه

- حين تحتاج كل قراءة فحوصًا دقيقة لكل طلب (ترشيح على مستوى الصفوف، أو علامات مائية، أو تنقيح) لا تستطيع خدمة التخزين تقييمها؛ أبقِ التطبيق أو [حارس البوابة](../حارس-البوابة/) في مسار البيانات.
- حين يجب أن تستطيع إلغاء الوصول فورًا لمستخدمين أفراد؛ فالعناوين الموقّعة القائمة بذاتها تبقى صالحة حتى الانتهاء.
- حين تكون الملفات صغيرة وقليلة، فيكلف تمريرها شبه لا شيء ويُبقي مسار شيفرة واحدًا أبسط.
- حين يجب فحص البيانات أو تحويلها أثناء النقل (تشفير بمفاتيح يجب ألا يراها العميل، أو تحويل صيغة) قبل أن تحط في أي مكان.
- حين تحتاج سجلات تدقيق لكل قراءة فردية بهوية المستخدم، ولا تسجل خدمة التخزين إلا الرمز، لا المستخدم خلفه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لم يعد التطبيق يمرر البايتات، فتنخفض السعة والتكلفة بحدة | يستطيع أي أحد يحمل العنوان استخدامه حتى ينتهي |
| يستخدم توسع خدمة التخزين، وتوازيها، ونقلها القابل للاستئناف | الإلغاء خشن: دوّر مفتاح التوقيع أو سياسة وصول مخزنة |
| لا تغادر بيانات اعتماد الحساب الخادم أبدًا | ينتقل التحقق إلى ما بعد الحدث، فتحتاج خطوة حجر |
| يحد النطاق والعمر ضرر الرمز المسرَّب | تدفق عميل بخطوتين وتهيئة CORS يجب ضبطهما |
| يعمل لمشاركة أطراف ثالثة دون إنشاء حسابات | تتسرب العناوين الموقّعة عبر السجلات، وتاريخ المتصفح، وترويسات `Referer` |

التوتر المحوري بين الراحة والسيطرة. المفتاح الطويل العمر الواسع سهل للعملاء وسهل الإساءة؛ والمفتاح الصالح لدقيقة واحدة على كائن واحد آمن لكنه يجبر العملاء على العودة كثيرًا ويخفق مع الرفوع البطيئة. اختر أضيق نطاق يطابق إجراء مستخدم واحدًا، وعمرًا يغطي نقلًا واقعيًا على شبكة سيئة زائد هامش. ثم صمّم لتسرب الرمز على أي حال: أسماء كائنات يختارها الخادم، ومنطقة حجر، وتحقق عند الإتمام تعني أن عنوان رفع مسروقًا يتيح لمهاجم وضع ملف واحد في مكان محجور واحد لبضع دقائق، وهو إزعاج لا اختراق.

## ملاحظات التنفيذ

- **دع الخادم يختار اسم الكائن.** لا توقّع أبدًا مسارًا يزوّده العميل؛ فهكذا يكتب المستخدمون فوق ملفات بعضهم.
- **قيّد كل ما تسمح به الخدمة.** العملية، والكائن الواحد، ونوع المحتوى، والانتهاء، وحيث يُدعم، نطاق الحجم، ونطاق IP، وHTTPS فقط.
- **احجر الرفوع.** اكتب إلى بادئة `incoming/`، ثم امسح، وتحقق، وانقل. وينبغي ألا تقرأ خدمات المعالجة إلا من المنطقة المتحقق منها.
- **أبقِ العناوين خارج السجلات.** تحمل العناوين الموقّعة توقيعها في سلسلة الاستعلام. نقّحها في سجلات التطبيق وعيّن `Referrer-Policy` على الصفحات التي تشير إليها.
- **خطط للإلغاء.** يدعم Azure سياسات وصول مخزنة تستطيع تغييرها لإبطال رموز SAS؛ وتتوقف عناوين S3 الموقّعة مسبقًا عن العمل حين تنتهي بيانات اعتماد التوقيع أو تُلغى، فالتوقيع ببيانات اعتماد أدوار قصيرة العمر يحد عمرها. اعرف آلية خدمتك قبل وقوع حادثة.
- **أعمار قصيرة، وساعات متزامنة.** تفحص ساعة خدمة التخزين الانتهاء؛ اسمح بانحراف قليل لكن ليس كثيرًا.
- **ليس للتخزين فقط.** تنطبق الفكرة نفسها على الطوابير ومراكز الأحداث، حيث يتيح رمز محدود النطاق لجهاز الإرسال إلى طابور واحد فقط.
- **اختبر بعناوين منتهية ومعبوث بها.** تحقق من أن تغيير المفتاح، أو الطريقة، أو نوع المحتوى يجعل التخزين يرفض الطلب.

## استخدامات معروفة

- العناوين الموقّعة مسبقًا وسياسات `POST` الموقّعة مسبقًا في Amazon S3.
- توقيعات الوصول المشترك في Azure Storage (SAS للخدمة، وللحساب، ولتفويض المستخدم).
- العناوين الموقّعة ومستندات السياسات الموقّعة في Google Cloud Storage.
- العناوين الموقّعة وملفات تعريف الارتباط الموقّعة في شبكات CDN (مثلًا في Amazon CloudFront) للفيديو المدفوع أو الخاص.
- أدوات الرفع ومنتجات مشاركة الملفات التي تمنح روابط تنزيل منتهية الصلاحية.

## أنماط ذات صلة

- [استضافة المحتوى الثابت](../استضافة-المحتوى-الثابت/): يقدم الملفات العامة من التخزين؛ ويعالج مفتاح الخادم الخاصة في المكان نفسه.
- [رمز الوصول](../رمز-الوصول/): يثبت هوية المستدعي لخدماتك؛ ويثبت مفتاح الخادم ما هو مسموح لإجراء واحد، بمعزل عن الهوية.
- [حارس البوابة](../حارس-البوابة/): الخيار المعاكس، إبقاء وسيط في مسار البيانات لفحص كل طلب.
- [الهوية الموحدة](../الهوية-الموحدة/): يصادق المستخدم قبل أن يقرر التطبيق إن كان سيصدر مفتاحًا.
- [إدارة الأسرار](../إدارة-الأسرار/): يخزّن مفاتيح الحسابات التي توقّع مفاتيح الخادم ويدوّرها.
- [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/): رفيق طبيعي حين يطلق الرفع معالجة طويلة يستطلعها العميل.
- [التفريغ إلى البوابة](../التفريغ-إلى-البوابة/): ينقل العمل الشامل إلى البنية التحتية؛ وينقل مفتاح الخادم نقل البيانات نفسه.

## المراجع وقراءات إضافية

- Microsoft، «Valet Key pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/valet-key>
- Microsoft، «Grant limited access to data with shared access signatures (SAS)»، توثيق Azure. <https://learn.microsoft.com/en-us/azure/storage/common/storage-sas-overview>
- Amazon Web Services، «Sharing objects with presigned URLs»، Amazon S3 User Guide. <https://docs.aws.amazon.com/AmazonS3/latest/userguide/ShareObjectPreSignedURL.html>
- Amazon Web Services، «Uploading objects with presigned URLs»، Amazon S3 User Guide. <https://docs.aws.amazon.com/AmazonS3/latest/userguide/PresignedUrlUploadObject.html>
- Google Cloud، «Signed URLs»، توثيق Cloud Storage. <https://cloud.google.com/storage/docs/access-control/signed-urls>
- Alex Homer وJohn Sharp وLarry Brader وMasashi Narumoto وTrent Swanson، *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*، Microsoft patterns & practices، 2014.
- ويكيبيديا، «Capability-based security». <https://en.wikipedia.org/wiki/Capability-based_security>
