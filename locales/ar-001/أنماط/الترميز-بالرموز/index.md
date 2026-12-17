---
title: الترميز بالرموز
slug: الترميز-بالرموز
category: security
kind: pattern
summary: استبدل قيمة حساسة مثل رقم بطاقة برمز بديل بلا معنى، واحفظ القيمة الحقيقية في خزنة واحدة محروسة بإحكام لا يجوز الاستعلام منها إلا لقلة من المستدعين.
aliases:
  - الترميز بالرموز
  - ترميز البيانات
  - خزنة الرموز
  - Tokenization
  - Data Tokenization
  - Token Vault
tags:
  - data-protection
  - pci-dss
  - privacy
  - compliance
related:
  - تشفير-المظروف
  - إدارة-الأسرار
  - مبدأ-أقل-الامتيازات
  - الدفاع-المتعمق
  - مسار-التدقيق
  - الوساطة-الكاملة
  - معمارية-انعدام-الثقة
---
# الترميز بالرموز

## ملخص

يبدّل الترميز بالرموز قيمة حساسة (رقم بطاقة، أو رقم هوية وطنية، أو حساب مصرفي) ببديل عشوائي يُسمى رمزًا. يتدفق الرمز عبر قواعد بياناتك، وسجلاتك، وطوابيرك، وتحليلاتك بينما تعيش القيمة الحقيقية فقط في خزنة رموز صغيرة شديدة الحماية. والأنظمة التي لا تحمل إلا رموزًا لا تحمل شيئًا يستحق السرقة، ما يقلّص مخاطرك ونطاق امتثالك معًا.

## أسماء أخرى

ترميز البيانات (Data Tokenization)، وخزنة الرموز (Token Vault). لا تخلطه بالتقطيع إلى رموز في المترجمات أو معالجة اللغات الطبيعية (تقسيم النص إلى وحدات معجمية)، ولا برموز الحامل المستخدمة للمصادقة، التي يغطيها الفهرس تحت [رمز الوصول](../رمز-الوصول/).

## الغرض

إزالة البيانات الحساسة من أكبر عدد ممكن من الأنظمة باستبدالها بقيمة بلا معنى قابل للاستغلال، مع إبقاء مسار مضبوط ومدقق إلى الأصل للعمليات القليلة التي تحتاجه فعلًا.

## المشكلة

تخيّل شركة اشتراكات تحاسب العملاء كل شهر. خزّنت النسخة الأولى من كود الفوترة [رقم الحساب الأساسي](https://en.wikipedia.org/wiki/Payment_card_number) (PAN) في جدول `customers` حتى تستطيع مهمة التجديد خصمه. ثم أراد دعم العملاء رؤية البطاقة المسجلة، فذهب رقم PAN إلى النسخة المتماثلة للقراءة الخاصة بأداة الدعم. ونسخ مستودع البيانات الجدول كل ليلة. وأضافت جلسة تصحيح أجسام الطلبات إلى السجلات، والآن تقبع أرقام البطاقات في فهرس السجلات أيضًا.

كل واحد من تلك الأنظمة الآن ضمن نطاق [معيار أمن بيانات صناعة بطاقات الدفع](https://en.wikipedia.org/wiki/Payment_Card_Industry_Data_Security_Standard) (PCI DSS). ويحتاج كلٌّ منها تجزئة الشبكة، ومراجعات الوصول، والتشفير في حالة السكون، ومسوحًا ربع سنوية، واهتمام مدقق. والأسوأ أن اختراق أي منها (اعتماد مستودع مسرب، أو حاوية سجلات مضبوطة خطأً) يكشف بطاقات حقيقية.

يساعد تشفير العمود، لكن قليلًا فقط. تحتاج كل خدمة تقرأ العمود المفتاح، فينتشر المفتاح على نطاق انتشار البيانات نفسه، ويحصل مهاجم يخترق إحدى تلك الخدمات على الاثنين.

## السياق والقوى المؤثرة

- **تحتاج معظم الأنظمة مرجعًا، لا القيمة.** تحتاج الفوترة «بطاقة العميل 42»، وتحتاج التحليلات «استُخدمت البطاقة نفسها مرتين»، ويحتاج الدعم «Visa منتهية بـ4242». ولا يكاد شيء يحتاج رقم PAN الكامل.
- **يتبع نطاق الامتثال البيانات.** وفق PCI DSS، أي نظام يخزن بيانات حامل البطاقة، أو يعالجها، أو ينقلها، أو يستطيع التأثير في أمنها، ضمن النطاق. وأنظمة أقل تلمس أرقام PAN تعني تدقيقًا أصغر وأرخص.
- **الصيغ مدمجة.** تتوقع المخططات القديمة، وقواعد التحقق، وملفات الشركاء رقمًا من 16 خانة. وتغيير كل عمود إلى كتلة معتمة مكلف.
- **يجب أن تستعيد بعض العمليات الأصل.** يحتاج خصم بطاقة، أو إصدار استرداد، أو تلبية طلب قانوني القيمة الحقيقية.
- **الربط وإزالة التكرار مهمان.** يريد المحللون معرفة هل استخدم طلبان البطاقة نفسها دون رؤيتها.
- **تصبح الخزنة هدفًا.** تركيز كل الأسرار في مكان واحد يجعل ذلك المكان أثمن نظام تشغّله.

## الحل

ضع خدمة ترميز أمام خزنة. حين تدخل بيانات حساسة نظامك، أرسلها مباشرة إلى الخدمة، التي تخزنها (مشفرة) وتعيد رمزًا. وكل ما بعد ذلك يخزن الرمز ويمرره. ولا يجوز فك الترميز إلا لقائمة قصيرة من المستدعين المفوضين، وتُسجّل كل عملية فك ترميز.

ليس للرمز علاقة رياضية بالأصل. هذا ما يفصل الترميز بالرموز عن التشفير: يمكن لأي أحد يحصل على المفتاح فك تشفير النص المشفر، بينما لا يمكن حل رمز عشوائي إلا بسؤال الخزنة. وتستخدم بعض المنتجات [التشفير الحافظ للصيغة](https://en.wikipedia.org/wiki/Format-preserving_encryption) لإنتاج رموز دون جدول بحث («الترميز بلا خزنة»)؛ وتلك الرموز نصوص مشفرة في الحقيقة، ويقوم أمنها على المفتاح، فعاملها بالعناية التي تعطيها للبيانات المشفرة.

المشاركون:

- **نقطة الالتقاط**: النموذج، أو الطرفية، أو نقطة نهاية الواجهة البرمجية حيث تصل القيمة الحساسة أولًا. ومثاليًا ترسل القيمة مباشرة إلى خدمة الترميز (مثل حقل مستضاف لدى مزود دفع)، فلا تراها خوادمك أبدًا.
- **خدمة الترميز**: تصدر الرموز، وتفرض من يجوز له فك الترميز، وتسجل كل طلب في [مسار التدقيق](../مسار-التدقيق/).
- **الخزنة**: المخزن الذي يربط الرموز بالأصول المشفرة، مع فهرس بصمات مفتاحية لإزالة التكرار.
- **مستهلكو الرموز**: كل نظام آخر. يخزنون الرموز ويقارنونها ولا يرون الأصول أبدًا.
- **مستدعو فك الترميز**: العمليات القليلة (موصل بوابة الدفع مثلًا) ذات الإذن الصريح لحل رمز.

## البنية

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

يسلك رقم البطاقة مسارًا قصيرًا واحدًا: من المتصفح إلى خدمة الترميز، ولاحقًا من الخزنة، عبر موصل الدفع، إلى شبكة البطاقات. ولا ترى خدمة الطلبات، وقاعدة بياناتها، والمستودع، ومهمة الفوترة إلا الرموز. ولا تقع داخل بيئة بيانات حامل البطاقة إلا خدمة الترميز، والخزنة، وموصل الدفع؛ ويمكن الاحتجاج بأن البقية خارج النطاق، رهنًا بموافقة مقيّمك.

## مثال

تصدر خدمة الترميز هذه بلغة TypeScript رموزًا عشوائية حافظة للصيغة تبقي آخر أربع خانات للعرض، وتشفّر الأصول بـAES-256-GCM، وتزيل التكرار ببصمة مفتاحية، وتقيّد فك الترميز حسب المستدعي.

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

يبقي الرمز آخر أربع خانات لأن الإيصالات وشاشات الدعم تحتاجها، ويسمح PCI DSS بعرضها. وجعل الرموز تفشل في [فحص Luhn](https://en.wikipedia.org/wiki/Luhn_algorithm) ضمانة شائعة حتى يُرفض رمز يتسرب إلى حقل بطاقة بدلًا من خصمه. وستعيد خزنة إنتاجية المحاولة أيضًا عند تصادم الرموز، الذي يبلّغ عنه قيد التفرد في المخزن.

هكذا تستخدمه بقية النظام. لا تحمل خدمة الطلبات رقم البطاقة أبدًا بعد الاستدعاء الأول، ولا يوجد على قائمة فك الترميز إلا موصل الدفع.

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

وأفضل من هذا التصميم ألا تتلقى رقم PAN إطلاقًا. يقدم معظم مزودي الدفع حقولًا مستضافة أو مكتبات من جانب العميل ترسل البطاقة مباشرة من المتصفح إلى المزود وتسلّم صفحتك رمزًا. حينها يشغّل المزود الخزنة، وتبقى خوادمك خارج مسار بيانات حامل البطاقة كليًا.

## متى تستخدمه

- تعالج بيانات بطاقات الدفع وتريد تقليص نطاق PCI DSS إلى أقل عدد ممكن من الأنظمة.
- تحتاج المعرّفات الحساسة (أرقام الضمان الاجتماعي، والحسابات المصرفية، وأرقام السجلات الصحية) أن تُخزن، وتُربط، وتُعرض بشكل جزئي عبر أنظمة كثيرة، لكن قلة فقط تحتاج القيمة الكاملة.
- يجب أن تتدفق البيانات إلى التحليلات، أو بيئات الاختبار، أو معالجين من أطراف ثالثة ينبغي ألا يروا الأصل أبدًا.
- تتطلب المخططات القائمة وصيغ الشركاء قيمًا تشبه الأصل، فتتجنب الرموز الحافظة للصيغة ترحيلًا مكلفًا.
- تحتاج نقطة اختناق واحدة لتدقيق الوصول إلى فئة من البيانات الحساسة وإلغائه.

## متى لا تستخدمه

- لا يلمس البيانات إلا نظام واحد، ويحتاج النص الصريح لمعظم العمليات. تشفير الحقل بمفتاح مُدار جيدًا، كما في [تشفير المظروف](../تشفير-المظروف/)، أبسط.
- تحتاج الحساب على القيمة نفسها (استعلامات نطاق على الرواتب، ومطابقة تقريبية للأسماء). تدمر الرموز العشوائية تلك البنية.
- البيانات سر يستخدمه برنامجك نفسه، مثل مفتاح واجهة برمجية أو كلمة مرور قاعدة بيانات. ذلك من شأن [إدارة الأسرار](../إدارة-الأسرار/).
- كلمات المرور. خزّنها بـ[تجزئة كلمات المرور المملّحة](../تجزئة-كلمات-المرور-المملّحة/)؛ ينبغي ألا تستطيع استعادتها أبدًا.
- لا تستطيع تشغيل خزنة عالية التوفر ومحصنة جيدًا. حينها يكون مزود ترميز من طرف ثالث خيارًا أفضل من خزنة مصنوعة محليًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تحمل معظم الأنظمة شيئًا حساسًا، فلا يكشف اختراقها إلا رموزًا | تركّز الخزنة المخاطر ويجب أن تكون أفضل نظام محصن تشغّله |
| يمكن أن يقلّص نطاق الامتثال وكلفة التدقيق بشدة | يضيف كل فك ترميز استدعاء شبكيًا واعتمادًا على توفر الخزنة |
| تلائم الرموز الحافظة للصيغة المخططات، والمتحققات، والملفات القائمة | يسرّب حفظ الصيغة بعض المعلومات (الطول، وآخر أربع، وأحيانًا بادئة المُصدر) |
| فك الترميز مركزي، فيسهل تدقيق الوصول وإلغاؤه | تتيح الرموز الحتمية الربط، ومعه تحليل التكرار |
| يمكن حصر الرموز لكل تاجر، أو لكل بيئة، أو لكل شريك | يعني الترحيل بعيدًا عن رموز مزود تصديرًا جماعيًا منسقًا |

التوتر المحوري بين تقليل الانكشاف وإبقاء البيانات مفيدة. كل خاصية تحفظها في الرمز (الصيغة، وآخر أربع خانات، والحتمية للربط) تجعله أسهل استخدامًا وتعطي المهاجم قليلًا إضافيًا للعمل به. قرّر لكل فئة بيانات أي الخصائص تحتاجها الأنظمة التالية فعلًا، وأبقِ البقية خارج الرمز، وأنفق ميزانيتك الدفاعية على الخزنة ومسار فك الترميز فيها، لأن المهاجم سيذهب إلى هناك.

## ملاحظات التنفيذ

- **رمّز عند الطرف.** كلما أصبحت القيمة رمزًا أبكر، قلّت الأنظمة التي تراها. وأزل الحقول الحساسة من سجلات الطلبات قبل كتابتها.
- **افصل المفاتيح حسب الغرض.** استخدم مفتاحًا لتشفير الأصول وآخر لـHMAC البصمة، واحفظ الاثنين في خدمة إدارة مفاتيح أو [وحدة أمن عتادية](https://en.wikipedia.org/wiki/Hardware_security_module) (HSM). وتجزئة SHA-256 عادية لرقم بطاقة ليست بصمة آمنة: فضاء أرقام PAN الصالحة صغير بما يكفي للقوة الغاشمة.
- **اختر الحتمية عمدًا.** تدعم الرموز الحتمية (المدخل نفسه، الرمز نفسه) الربط وإزالة التكرار. والرموز العشوائية لكل استخدام أكثر أمانًا حين لا يلزم ربط. وتصدر بعض الأنظمة النوعين.
- **احصر فك الترميز بإحكام.** صادِق المستدعين بشيء أقوى من سر مشترك، مثل [TLS المتبادل](../tls-المتبادل/)، وافحص الصلاحيات عند كل طلب ([الوساطة الكاملة](../الوساطة-الكاملة/)).
- **راقب شذوذات فك الترميز.** مستدعٍ يحل آلاف الرموز لم يحلها من قبل اختراق جارٍ. حدّد معدله وأطلق إنذارًا عليه.
- **خطط للتوفر.** إن اعتمد الدفع على الخزنة، تحتاج الخزنة التكرار نفسه الذي لقاعدة بياناتك. وفكّر هل يمكن أن يستمر الترميز بينما فك الترميز متدهور.
- **اختبر بالرموز، لا بالبيانات الحقيقية.** انسخ رموز الإنتاج إلى بيئة التجهيز ووجّه بيئة التجهيز إلى خزنة اختبار تحمل بطاقات مزيفة، فلا تحتوي بيئات الاختبار قيمًا حقيقية أبدًا.

## استخدامات معروفة

- يعيد مزودو الدفع مثل Stripe وBraintree وAdyen رموزًا أو معرّفات طرق دفع للبطاقات المخزنة، فلا يخزن التجار أرقام PAN أبدًا.
- تصدر شبكات البطاقات رموز شبكة عبر خدمات مثل Visa Token Service وMastercard Digital Enablement Service؛ وتعتمد عليها المحافظ المحمولة مثل Apple Pay وGoogle Pay.
- يقدم HashiCorp Vault Enterprise محرك أسرار Transform بأنماط ترميز بالرموز وتشفير حافظ للصيغة.
- تدعم خدمة Google Cloud Sensitive Data Protection تحويلات إخفاء الهوية المستعارة، بما فيها التشفير الحافظ للصيغة والتجزئة التشفيرية، لإزالة التعريف من مجموعات البيانات.

## أنماط ذات صلة

- [تشفير المظروف](../تشفير-المظروف/): يحمي البيانات حيث تُخزن؛ والترميز بالرموز يزيلها من معظم الأماكن بدلًا من ذلك. وكثيرًا ما تستخدم الخزنة تشفير المظروف داخليًا.
- [إدارة الأسرار](../إدارة-الأسرار/): تخزن المفاتيح التي تعتمد عليها الخزنة؛ تحمي اعتماداتك، بينما يحمي الترميز بالرموز بيانات عملائك.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): المنطق وراء قصر فك الترميز على قلة من المستدعين.
- [الدفاع المتعمق](../الدفاع-المتعمق/): الترميز بالرموز طبقة واحدة؛ وتجزئة الشبكة، والتحكم في الوصول، والمراقبة حول الخزنة طبقات أخرى.
- [مسار التدقيق](../مسار-التدقيق/): ينبغي أن تترك كل عملية فك ترميز سجلًا.
- [الوساطة الكاملة](../الوساطة-الكاملة/): افحص إذن المستدعي عند كل استدعاء فك ترميز، لا مرة لكل جلسة.
- [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/): تعامل مستدعي الخزنة غير موثوقين حتى يُصادق كل طلب ويُفوّض.

## المراجع وقراءات إضافية

- PCI Security Standards Council، *Information Supplement: PCI DSS Tokenization Guidelines*، 2011. <https://www.pcisecuritystandards.org/documents/Tokenization_Guidelines_Info_Supplement.pdf>
- PCI Security Standards Council، *Payment Card Industry Data Security Standard*، الإصدار 4.0، 2022. <https://www.pcisecuritystandards.org/document_library/>
- Morris Dworkin، *Recommendation for Block Cipher Modes of Operation: Methods for Format-Preserving Encryption*، NIST Special Publication 800-38G، National Institute of Standards and Technology، 2016.
- Ross Anderson، *Security Engineering: A Guide to Building Dependable Distributed Systems*، الطبعة الثالثة، Wiley، 2020. انظر الفصل عن الخدمات المصرفية ومسك الدفاتر.
- ويكيبيديا، «Tokenization (data security)». <https://en.wikipedia.org/wiki/Tokenization_(data_security)>
- ويكيبيديا، «Format-preserving encryption». <https://en.wikipedia.org/wiki/Format-preserving_encryption>
- ويكيبيديا، «Payment Card Industry Data Security Standard». <https://en.wikipedia.org/wiki/Payment_Card_Industry_Data_Security_Standard>
