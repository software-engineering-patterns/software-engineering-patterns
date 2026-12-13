---
title: تشفير المظروف
slug: تشفير-المظروف
category: security
kind: pattern
summary: شفّر البيانات بمفتاح بيانات جديد، وشفّر مفتاح البيانات ذاك بمفتاح رئيسي لا يغادر خدمة إدارة المفاتيح أبدًا، وخزّن المفتاح المغلّف بجانب النص المشفر.
aliases:
  - تشفير المظروف
  - تغليف المفاتيح
  - هرمية المفاتيح ثنائية المستوى
  - DEK وKEK
  - Envelope Encryption
  - Key Wrapping
  - Two-Tier Key Hierarchy
  - DEK and KEK
tags:
  - cryptography
  - key-management
  - data-protection
  - encryption-at-rest
related:
  - إدارة-الأسرار
  - الترميز-بالرموز
  - تجزئة-كلمات-المرور-المملّحة
  - الدفاع-المتعمق
  - مبدأ-أقل-الامتيازات
  - مسار-التدقيق
  - tls-المتبادل
---
# تشفير المظروف

## ملخص

يستخدم تشفير المظروف طبقتين من المفاتيح. تُشفّر كل قطعة بيانات محليًا بمفتاح تشفير بيانات خاص بها (DEK)، ثم يُشفّر ذلك المفتاح («يُغلّف») بمفتاح تشفير مفاتيح (KEK) محفوظ في خدمة إدارة مفاتيح (KMS) أو وحدة أمن عتادية. تخزن المفتاح المغلّف بجانب النص المشفر، كرسالة في مظروف مختوم، ولا تستدعي KMS إلا لفك تغليف المفاتيح الصغيرة، لا لمعالجة البيانات بالجملة أبدًا.

## أسماء أخرى

تغليف المفاتيح (Key wrapping)، وهرمية المفاتيح ثنائية المستوى (أو متعددة المستويات)، وتشفير DEK/KEK. ويستخدم مزودو السحابة مصطلح «تشفير المظروف» في توثيق KMS لديهم؛ والبدائية الأساسية تُسمى [تغليف المفاتيح](https://en.wikipedia.org/wiki/Key_Wrap).

## الغرض

تشفير عناصر بيانات كبيرة أو كثيرة بكفاءة ومحليًا، مع إبقاء مادة مفاتيح الجذر داخل خدمة مقوّاة ومدققة، حتى يمكن تدوير المفاتيح، والتحكم في الوصول وتسجيله مركزيًا، وجعل البيانات غير مقروءة بإتلاف مفتاح واحد.

## المشكلة

تخزن منصة جدولة الرعاية الصحية لديك ملاحظات سريرية لـ300 عيادة في قاعدة بيانات مستندات وفي تخزين الكائنات. ويتطلب منظِّم وأكبر عملائك التشفير في حالة السكون بمفاتيح يستطيعون تدقيقها، ولبعض العملاء، مفاتيح يتحكمون فيها ويستطيعون إلغاءها.

كل المقاربات الواضحة مؤلمة. تشفير كل شيء بمفتاح واحد مخزن في ضبط التطبيق يعني أن أي أحد يقرأ الضبط ونسخة احتياطية لقاعدة البيانات يقرأ كل شيء، وتدوير ذلك المفتاح يعني إعادة تشفير تيرابايتات. وإرسال كل ملاحظة إلى واجهة التشفير البرمجية لـKMS يبقي المفتاح آمنًا، لكن لاستدعاءات KMS حدود حجم (عادةً بضعة كيلوبايتات)، وتضيف كمونًا شبكيًا إلى كل قراءة وكتابة، وتكلف مالًا لكل طلب، ومحدودة المعدل. ومفتاح واحد لكل المستأجرين يعني أيضًا أن عميلًا لا يستطيع إلغاء الوصول إلى بياناته دون التأثير في الجميع.

تحتاج تشفيرًا محليًا سريعًا لكميات اعتباطية من البيانات، مع عدم مغادرة مفاتيح الجذر الفعلية خدمة مقوّاة أبدًا، وتحكمًا لكل مستأجر، وتدويرًا لا يعني إعادة كتابة كل بايت.

## السياق والقوى المؤثرة

- **يجب أن يكون التشفير بالجملة محليًا.** يستبعد حجم البيانات والكمون إرسال الحمولات إلى خدمة بعيدة.
- **يجب حماية مفاتيح الجذر.** تنكشف المفاتيح في ذاكرة التطبيق وضبطه لأي أحد يخترق مضيف التطبيق أو نسخه الاحتياطية. وتبقيها [وحدة أمن عتادية](https://en.wikipedia.org/wiki/Hardware_security_module) (HSM) أو KMS سحابية غير قابلة للتصدير.
- **ينبغي تفويض كل استخدام للمفاتيح وتدقيقه.** تريد معرفة أي خدمة فكّت تشفير بيانات أي مستأجر، وإلغاء تلك القدرة مركزيًا.
- **يجب أن تُدوّر المفاتيح.** تعرّف السياسات والمعايير مثل NIST SP 800-57 فترات تشفيرية؛ وإعادة تشفير كل البيانات في كل مرة غير عملية.
- **مفتاح واحد لكل عنصر يحد نطاق الضرر.** إن تسرب مفتاح بيانات، لا ينكشف إلا عنصر واحد.
- **تكلف استدعاءات KMS كمونًا ومالًا.** قد يصبح فك التغليف لكل عنصر عنق زجاجة لمسارات القراءة الساخنة.

## الحل

ابنِ هرمية مفاتيح بمستويين على الأقل:

1. **مفتاح تشفير المفاتيح (KEK).** يعيش داخل KMS أو HSM ولا يغادرها أبدًا. تشير إليه بمعرّف. ويحكم سياسة KMS الوصول ويُسجّل كل استخدام. عادةً واحد لكل مستأجر، أو لكل تصنيف بيانات، أو لكل خدمة.
2. **مفتاح تشفير البيانات (DEK).** مفتاح متماثل عشوائي (مثل AES بـ256 بتًا) يُولّد لكل كائن، أو ملف، أو سجل. يشفّر البيانات محليًا بنمط [تشفير مصادق](https://en.wikipedia.org/wiki/Authenticated_encryption) مثل AES-GCM.

للتشفير، اطلب من KMS توليد DEK تحت KEK. تعيد KMS المفتاح DEK مرتين: مرة نصًا صريحًا ومرة مغلّفًا بـKEK. شفّر البيانات بـDEK الصريح، وامحُ DEK الصريح من الذاكرة، وخزّن النص المشفر مع DEK المغلّف، ومعرّف KEK، والـnonce، ووسم المصادقة.

لفك التشفير، أرسل DEK المغلّف إلى KMS، التي تفحص السياسة، وتفك تغليفه بـKEK، وتسجل الاستدعاء، وتعيد DEK الصريح. وفك تشفير البيانات محليًا.

اربط السياق بالطبقتين. **سياق التشفير** (مثل `{tenantId, recordType}`) الممرر إلى KMS مربوط تشفيريًا بـDEK المغلّف، والسياق نفسه المستخدم بيانات مصادقة إضافية (AAD) لتشفير البيانات يمنع مهاجمًا من نقل نص مشفر من صف مستأجر إلى صف آخر.

المشاركون **KMS** (تحمل مفاتيح KEK، وتغلّف وتفك التغليف)، و**المشفِّر** (مكتبة التطبيق التي تجري التشفير المحلي)، و**المظروف** (السجل المخزن للنص المشفر مع البيانات الوصفية)، و**سياسة المفاتيح** (من يجوز له استخدام أي KEK لأي سياق).

يصبح التدوير رخيصًا. تدوير KEK يعني إعادة تغليف كل DEK صغير تحت إصدار KEK الجديد، أو ببساطة ترك البيانات الجديدة تستخدم الإصدار الجديد بينما تحتفظ KMS بالإصدارات القديمة لفك التشفير. ولا تتغير البيانات بالجملة أبدًا. ويصبح [التمزيق التشفيري](https://en.wikipedia.org/wiki/Crypto-shredding) ممكنًا: جدول حذف KEK لمستأجر فتصبح كل مفاتيح DEK الخاصة به، وبالتالي كل بياناته، غير قابلة للاسترداد، بما في ذلك في النسخ الاحتياطية.

## البنية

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

يطلب التطبيق من KMS مفتاح بيانات تحت KEK المستأجر. يستخدم DEK الصريح مرة واحدة للتشفير المصادق المحلي ثم يسقطه. ويحمل المظروف المخزن كل ما يلزم لفك التشفير لاحقًا عدا KEK، الذي لا يغادر KMS أبدًا. ويعكس فك التشفير التدفق: أرسل DEK المغلّف والسياق إلى KMS، واستعد DEK، وافتح المظروف محليًا.

## مثال

يعتمد الكود على واجهة `KeyManagementService` صغيرة، فيعمل المشفِّر نفسه مع KMS سحابية في الإنتاج وتنفيذ في الذاكرة في الاختبارات. تُشفّر البيانات بـAES-256-GCM، ويُربط سياق التشفير عند الطبقتين.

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

للاختبارات والتطوير المحلي، تغلّف KMS في الذاكرة مفاتيح DEK بـAES-GCM تحت مفاتيح KEK تحملها بنفسها. وفي الإنتاج تستبدلها بمحوّل حول عدة تطوير KMS لمزودك السحابي، التي تتصرف عمليتا توليد مفتاح البيانات وفك التشفير فيها بالطريقة نفسها.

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

السياق مهم بقدر المفاتيح. إن نسخ أحد مظروف المستأجر 42 إلى صف المستأجر 7، يفشل فك التشفير بسياق المستأجر 7 عند KMS (سياق خاطئ للمفتاح المغلّف) ومجددًا عند GCM (AAD خاطئة)، بدلًا من إعادة ملاحظات عيادة أخرى بصمت. ومتجه التهيئة العشوائي الجديد من 12 بايتًا لكل تشفير آمن هنا لأن كل DEK يشفّر رسالة واحدة بالضبط؛ وإن أعدت استخدام DEK لرسائل كثيرة، فتتبّع عددها لتبقى ضمن حدود [نمط Galois/Counter](https://en.wikipedia.org/wiki/Galois/Counter_Mode) بهامش واسع.

## متى تستخدمه

- لتشفير بيانات التطبيق في حالة السكون (السجلات، والملفات، والنسخ الاحتياطية، وحمولات الرسائل) بمفاتيح تحميها KMS أو HSM.
- للأنظمة متعددة المستأجرين حيث يحتاج كل عميل مفتاحًا منفصلًا، أو إلغاءً مستقلًا، أو مفاتيح يديرها العميل.
- للكائنات الكبيرة التي تتجاوز حدود حجم طلبات KMS، أو مسارات الحجم العالي حيث سيكون التشفير البعيد لكل عنصر بطيئًا أو مكلفًا جدًا.
- حين تحتاج تدوير المفاتيح دون إعادة تشفير كل البيانات المخزنة.
- حين تحتاج التمزيق التشفيري: جعل البيانات غير قابلة للاسترداد في كل مكان، بما في ذلك النسخ الاحتياطية، بإتلاف مفتاح.

## متى لا تستخدمه

- لتخزين كلمات مرور المستخدمين. ينبغي التحقق من كلمات المرور، لا فك تشفيرها أبدًا؛ استخدم [تجزئة كلمات المرور المملّحة](../تجزئة-كلمات-المرور-المملّحة/).
- حين توفر المنصة أصلًا تشفيرًا شفافًا في حالة السكون يستوفي متطلباتك (تشفير الأقراص أو قواعد البيانات المُدار، الذي يستخدم عادةً تشفير المظروف داخليًا). لا تضف طبقة تطبيق دون تهديد تعالجه.
- للأسرار الصغيرة جدًا مثل مفتاح واجهة برمجية أو كلمة مرور تحتاج خدمتك قراءتها. خزّنها في [إدارة الأسرار](../إدارة-الأسرار/) ودعها تعالج التشفير.
- حين تحتاج استخدام قيم حساسة في أنظمة تالية دون كشفها، مثل أرقام البطاقات في التحليلات. يستبدل [الترميز بالرموز](../الترميز-بالرموز/) القيمة برمز بلا معنى بدلًا من تشفيرها.
- حين لا تستطيع تشغيل سياسة المفاتيح، والتدقيق، والنسخ الاحتياطي لمفاتيح KMS. فمفتاح KEK محذوف أو غير قابل للوصول يعني فقدان بيانات دائمًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُشفّر البيانات بالجملة محليًا بكامل السرعة، مهما كان حجمها | أجزاء متحركة أكثر: هرمية المفاتيح، وصيغة المظروف، وتكامل KMS |
| لا تغادر مفاتيح الجذر KMS أو HSM أبدًا | يحتاج كل فك تشفير استدعاء KMS ما لم تخزّن مفاتيح DEK مؤقتًا، ما يضعف العزل |
| سياسة وتدقيق مركزيان لكل استخدام مفتاح | يصبح توفر KMS اعتمادية للقراءات |
| تدوير KEK رخيص بإعادة تغليف المفاتيح الصغيرة | فقدان KEK أو حذفه يتلف البيانات بلا رجعة |
| تتيح مفاتيح KEK لكل مستأجر إلغاءً منفصلًا وتمزيقًا تشفيريًا | لا تستطيع قاعدة البيانات فهرسة الحقول المشفرة، أو البحث فيها، أو ترتيبها |

التوتر المحوري بين العزل والكلفة. أنقى تصميم يستخدم DEK جديدًا لكل عنصر واستدعاء KMS لكل فك تشفير، ما يعطي أدق تدقيق وأصغر نطاق ضرر بأعلى كمون وسعر. والتخزين المؤقت لمفاتيح DEK المفكوكة لوقت قصير، أو إعادة استخدام DEK واحد لدفعة عناصر، يجعل القراءات رخيصة لكنه يوسّع ما يكشفه اختراق للذاكرة ويجعل سجل KMS أقل دقة. اختر عمر الذاكرة المؤقتة وحدود إعادة الاستخدام عمدًا، ودوّنها، واجعلها قابلة للضبط لكل تصنيف بيانات.

## ملاحظات التنفيذ

- **استخدم مكتبة مفحوصة حيث أمكن.** تنفذ AWS Encryption SDK وGoogle Tink تشفير المظروف، والتزام المفتاح، والتخزين المؤقت لمفاتيح البيانات بشكل صحيح. ولا تكتب خاصتك إلا لطبقة المحوّل الرقيقة.
- **أصدر صيغة المظروف.** ضمّن حقل إصدار، ومعرّف KEK، وتفاصيل الخوارزمية، حتى تستطيع تغيير الخوارزميات لاحقًا دون تخمين كيف كُتبت السجلات القديمة.
- **اربط السياق، واجعله قياسيًا.** استخدم معرّفات مستقرة غير سرية (المستأجر، والجدول، ونوع السجل، ومعرّف السجل) وسلسلها بشكل حتمي، كما تفعل المساعدة `aad`.
- **لا تخزن مفاتيح DEK الصريحة أبدًا.** لا في السجلات، ولا في الذواكر المؤقتة على القرص، ولا في رسائل الخطأ. صفّر المخازن الوسيطة بعد الاستخدام، مع قبول أن بيئات التشغيل ذات جمع القمامة تجعل هذا بأفضل جهد.
- **احمِ من حذف KEK.** فعّل نوافذ الحذف أو الحذف الناعم في KMS، وقيّد من يستطيع جدولة حذف المفاتيح، وأطلق إنذارًا عليه.
- **دوّر مفاتيح KEK بجدول.** تستطيع معظم منتجات KMS التدوير تلقائيًا بإضافة إصدار مفتاح جديد مع الاحتفاظ بالإصدارات القديمة لفك التشفير. وأعد تغليف مفاتيح DEK القديمة في الخلفية إن تطلبت السياسة ذلك.
- **قيّد صلاحيات KMS.** امنح كل خدمة حقوق فك التشفير فقط على مفاتيح KEK والسياقات التي تحتاجها، باتباع [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/)، وأرسل سجلات KMS إلى [مسار التدقيق](../مسار-التدقيق/).
- **اختبر العبث.** ينبغي أن تُظهر اختبارات الوحدات أن بايتًا متغيرًا في النص المشفر، أو الوسم، أو المفتاح المغلّف، أو السياق يجعل فك التشفير يفشل.

## استخدامات معروفة

- تكشف خدمة AWS KMS عمليتي `GenerateDataKey` و`Decrypt` لتشفير المظروف، وتستخدمها خدمات مثل Amazon S3 وAmazon EBS للتشفير من جانب الخادم.
- توثّق Google Cloud KMS تشفير المظروف مقاربتها الموصى بها، وتستخدمه خدمات Google Cloud لمفاتيح التشفير التي يديرها العملاء.
- يغلّف التشفير من جانب العميل في Azure Storage مفتاح تشفير محتوى لكل كائن blob بمفتاح تشفير مفاتيح من Azure Key Vault.
- يستطيع محرك الأسرار العابر في HashiCorp Vault توليد مفاتيح بيانات لتشفير المظروف.
- يستطيع Kubernetes تشفير الأسرار في حالة السكون في etcd باستخدام إضافة مزود KMS تتبع نموذج DEK وKEK نفسه.

## أنماط ذات صلة

- [إدارة الأسرار](../إدارة-الأسرار/): تخزن الأسرار الصغيرة وكثيرًا ما تحميها بتشفير المظروف داخليًا.
- [الترميز بالرموز](../الترميز-بالرموز/): يستبدل القيم الحساسة ببدائل بدلًا من تشفيرها في مكانها.
- [تجزئة كلمات المرور المملّحة](../تجزئة-كلمات-المرور-المملّحة/): البديل أحادي الاتجاه للقيم التي تحتاج التحقق منها فقط.
- [الدفاع المتعمق](../الدفاع-المتعمق/): يضيف تشفير المظروف على مستوى التطبيق طبقة تحت تشفير الأقراص وقواعد البيانات.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): يحصر أي الخدمات يجوز لها فك تغليف مفاتيح أي المستأجرين.
- [مسار التدقيق](../مسار-التدقيق/): تُظهر سجلات KMS كل فك تغليف، ومن أجراه، ولأي سياق.
- [TLS المتبادل](../tls-المتبادل/): يحمي البيانات أثناء النقل التي يحميها تشفير المظروف في حالة السكون.

## المراجع وقراءات إضافية

- Amazon Web Services، «AWS KMS cryptography essentials» (تشفير المظروف)، AWS Key Management Service Developer Guide. <https://docs.aws.amazon.com/kms/latest/developerguide/kms-cryptography.html>
- Amazon Web Services، «Encryption context»، AWS Key Management Service Developer Guide. <https://docs.aws.amazon.com/kms/latest/developerguide/encrypt_context.html>
- Google Cloud، «Envelope encryption»، توثيق Cloud KMS. <https://cloud.google.com/kms/docs/envelope-encryption>
- Microsoft، «Client-side encryption for blobs»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/storage/common/storage-client-side-encryption>
- Elaine Barker، *Recommendation for Key Management: Part 1, General*، NIST SP 800-57 Part 1 المراجعة 5، 2020. <https://doi.org/10.6028/NIST.SP.800-57pt1r5>
- Morris Dworkin، *Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM) and GMAC*، NIST SP 800-38D، 2007. <https://doi.org/10.6028/NIST.SP.800-38D>
- J. Schaad وR. Housley، «Advanced Encryption Standard (AES) Key Wrap Algorithm»، RFC 3394، IETF، 2002. <https://www.rfc-editor.org/rfc/rfc3394>
- OWASP Cheat Sheet Series، «Cryptographic Storage Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html>
- Amazon Web Services، «What is the AWS Encryption SDK?». <https://docs.aws.amazon.com/encryption-sdk/latest/developer-guide/introduction.html>
- Google، توثيق مكتبة التشفير Tink. <https://developers.google.com/tink>
