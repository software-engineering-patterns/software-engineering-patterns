---
title: مسار التدقيق
slug: مسار-التدقيق
category: security
kind: pattern
summary: سجّل من فعل ماذا، وبأي مورد، ومتى، ومن أين، ولماذا، في سجل للإلحاق فقط يكشف العبث ومُبقى منفصلًا عن البيانات التي يصفها.
aliases:
  - مسار التدقيق
  - سجل التدقيق
  - التسجيل التدقيقي
  - Audit Trail
  - Audit Log
  - Audit Logging
tags:
  - accountability
  - non-repudiation
  - compliance
  - logging
  - forensics
related:
  - نمذجة-التهديدات
  - التسجيل-المهيكل
  - تجميع-السجلات
  - مصادر-الأحداث
  - معرّف-الارتباط
  - فصل-الامتيازات
  - مبدأ-أقل-الامتيازات
  - صندوق-الصادر-المعاملاتي
---
# مسار التدقيق

## ملخص

مسار التدقيق سجل زمني للإلحاق فقط للإجراءات ذات الصلة بالأمان: من فعل ماذا، وبأي مورد، ومتى، ومن أين، وبأي نتيجة، ومثاليًا لماذا. يوجد حتى يستطيع أحد لاحقًا إعادة بناء ما حدث وإثباته، سواء كان ذلك مستجيبًا للحوادث، أو مدققًا، أو عميلًا يعترض على رسوم. ومسار التدقيق الجيد كامل للإجراءات التي يغطيها، ويصعب تغييره دون كشف، ومُبقى بعيدًا عن الأشخاص والأنظمة التي يراقبها.

## أسماء أخرى

سجل التدقيق (Audit Log)، والتسجيل التدقيقي (Audit Logging)، وسجل النشاط (Activity Log). ويستخدم مزودو السحابة أسماء مثل «سجلات التدقيق» و«سجلات النشاط» لنسخهم الخاصة.

## الغرض

جعل الإجراءات قابلة للنسب والإثبات بعد وقوعها، حتى تستطيع كشف إساءة الاستخدام، والتحقيق في الحوادث، والوفاء بالالتزامات التنظيمية، وتسوية النزاعات، دون الثقة بذاكرة الأشخاص المعنيين أو أمانتهم.

## المشكلة

يلاحظ فريق المالية أن الاستردادات لأسبوع واحد أعلى بـ40% من المعتاد. مر معظمها عبر وحدة تحكم الدعم. ويُظهر جدول دفتر الأستاذ مبلغ كل استرداد، وطلبه، وطابعًا زمنيًا `updated_at`، وتُظهر سجلات التطبيق طلبات HTTP إلى `POST /refunds` مع رموز الحالة. هذا كل شيء.

جرّب الآن الإجابة عن الأسئلة التي يطرحها فريق المالية. أي موظف دعم أصدر الاسترداد 88231؟ حُدّث صف دفتر الأستاذ مرتين؛ فما القيم السابقة؟ هل وافق مدير الموظف على الاستردادات الكبيرة، أم غيّر الموظف علم الموافقة مباشرة في أداة الإدارة؟ هل دُوّرت سجلات التطبيق بعيدًا بعد 14 يومًا؟ هل كان يمكن لمهندس بوصول إلى قاعدة البيانات تحرير الصفوف والسجلات؟ لا أحد يستطيع القول. كُتبت سجلات التطبيق للتصحيح، فهي مأخوذة بالعينة، وغير منظمة، ومليئة بالضجيج، ومحفوظة لفترة قصيرة، وقابلة للكتابة من حسابات الخدمة نفسها التي تكتب دفتر الأستاذ. ودفتر الأستاذ نفسه لا يحمل إلا الحالة الحالية.

هذا تهديد الإنكار في STRIDE وقد صار حقيقة: أجرى أحدهم إجراءً ولا يستطيع النظام إثبات من، أو إثبات أن السجل غير معدّل. والفجوة نفسها مؤلمة أثناء التحقيق في اختراق (أي الحسابات لمسها المهاجم؟)، وفي الصناعات المنظَّمة التي تتطلب سجلات للوصول، ومع العملاء الذين يقولون «لم أغيّر ذلك الإعداد قط».

## السياق والقوى المؤثرة

- **تحتاج المساءلة النسب.** لا يكون الإجراء قابلًا للتدقيق إلا إن رُبط بهوية مصادَقة، بما فيها الإنسان وراء خدمة أو جلسة انتحال.
- **المطّلعون جزء من نموذج التهديدات.** للمسؤولين، والمهندسين، وموظفي الدعم وصول مشروع ويستطيعون إساءة استخدامه. ويجب أن يصمد السجل أمام محاولاتهم إخفاء الآثار.
- **الاكتمال والذرية مهمان.** إن أُودع تغيير الأعمال لكن فُقد سجل تدقيقه، يكذب المسار بالإغفال.
- **يتنافس الحجم والكلفة مع التغطية.** تسجيل كل قراءة لكل صف مكلف ويدفن الإشارة؛ وتسجيل القليل جدًا يفوّت الإجراء الذي احتجته.
- **بيانات التدقيق حساسة بذاتها.** كثيرًا ما تحتوي بيانات شخصية ويجب أن تحترم قانون الخصوصية وحدود الاحتفاظ، مع مقاومة الحذف أيضًا.
- **يضع التنظيم متطلبات.** تتطلب أطر مثل PCI DSS وHIPAA وSOX وFDA 21 CFR Part 11 سجلات تدقيق لإجراءات محددة وتضع توقعات للاحتفاظ.
- **سجلات التصحيح ليست سجلات تدقيق.** السجلات التشغيلية محسّنة للمهندسين وتتغير صيغتها كثيرًا؛ وتحتاج سجلات التدقيق مخططًا مستقرًا وعمرًا أطول.

## الحل

عامل سجلات التدقيق منتج بيانات من الدرجة الأولى بمخططه، ومسار كتابته، وتخزينه، وضوابط وصوله الخاصة.

يجيب كل **سجل تدقيق** عن مجموعة ثابتة من الأسئلة، تماشيًا مع إرشادات NIST SP 800-92 وورقة غش Logging من OWASP:

- **من**: الفاعل المصادَق (مستخدم، أو خدمة، أو عميل واجهة برمجية)، إضافة إلى المستخدم الحقيقي وراء أي جلسة انتحال أو تفويض.
- **ماذا**: الإجراء، مسمّى من مفردات مضبوطة مثل `refund.issued` أو `role.granted`، ونتيجته (نجاح، أو رفض، أو فشل).
- **أيّ**: نوع المورد المستهدف ومعرّفه، وللتغييرات، القيم قبل وبعد للحقول المهمة.
- **متى**: طابع زمني موثوق ومتزامن بتوقيت UTC.
- **أين**: عنوان IP المصدر، والجهاز أو العميل، والخدمة التي سجلته.
- **لماذا**: سبب، أو تذكرة، أو مرجع موافقة حين يتطلب الإجراء ذلك.
- **الربط**: معرّف طلب أو تتبع يربط السجل بالسجلات التشغيلية.

يسجّل **مسار الكتابة** مدخل التدقيق ذريًا مع التغيير الذي يصفه، إما في معاملة قاعدة البيانات نفسها أو عبر [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/)، فلا يمكن أن يوجد أحدهما دون الآخر. وتُسجّل المحاولات المرفوضة أيضًا؛ فكثيرًا ما تكون أكثر المدخلات إثارة للاهتمام.

**المخزن** للإلحاق فقط: لا تحديثات، ولا حذف إلا بعملية احتفاظ صريحة. وتأتي السلامة من مزيج من ضوابط التخزين (حاويات [الكتابة مرة والقراءة مرات كثيرة](https://en.wikipedia.org/wiki/Write_once_read_many)، وقفل الكائنات، وحساب منفصل) والتشفير، عادةً [سلسلة تجزئة](https://en.wikipedia.org/wiki/Hash_chain) أو [شجرة Merkle](https://en.wikipedia.org/wiki/Merkle_tree) بحيث يكسر أي تعديل أو حذف التحقق. يجعل هذا السجل كاشفًا للعبث؛ ولا يستطيع جعله منيعًا ضد العبث أمام من يتحكم في كل شيء، ولهذا يهم تثبيت نقاط تفتيش دورية في مكان آخر.

يتبع **الوصول** [فصل الامتيازات](../فصل-الامتيازات/): لا يستطيع الأشخاص الذين يجرون الإجراءات المدققة تعديل المسار أو حذفه، وقراءته بذاتها مدققة.

المشاركون **الخدمة المدققة** (تصدر السجلات)، و**كاتب التدقيق** (يتحقق، ويُثري، ويسلسل، ويخزن)، و**مخزن التدقيق**، و**المتحقِّق** (يفحص السلامة بجدول)، و**المستهلكون** (المحققون، والمدققون، ونظام [إدارة المعلومات والأحداث الأمنية](https://en.wikipedia.org/wiki/Security_information_and_event_management) (SIEM)، وميزات المنتج مثل سجل نشاط موجه للعملاء).

## البنية

```mermaid
sequenceDiagram
    participant Agent as Support agent
    participant Svc as Refund service
    participant DB as Ledger DB
    participant AW as Audit writer
    participant Store as Audit store (append-only)
    participant Ver as Verifier
    Agent->>Svc: POST /refunds (reason, approval)
    Svc->>DB: begin transaction
    Svc->>DB: insert refund
    Svc->>AW: record(actor, action, target, before, after)
    AW->>Store: append entry with prevHash and hash
    Svc->>DB: commit
    Ver->>Store: periodically recompute chain
    Ver-->>Ver: alert on mismatch, publish checkpoint
```

يُودع الاسترداد ومدخل تدقيقه معًا. ويربط الكاتب كل مدخل بالسابق بالتجزئة. ويعيد متحقِّق، يعمل باعتمادات مختلفة، حساب السلسلة وينشر أحدث تجزئة رأس إلى نظام منفصل، فتتطلب إعادة كتابة التاريخ اختراق المكانين كليهما.

## مثال

يستخدم كاتب التدقيق هذا بلغة TypeScript سلسلة تجزئة على تسلسل قياسي لكل سجل. يعمل داخل معاملة قاعدة البيانات الخاصة بالمستدعي فيكون السجل وتغيير الأعمال ذريين.

```typescript
import { createHash, randomUUID } from "node:crypto";

export type AuditOutcome = "success" | "denied" | "failed";

export interface AuditActor {
  type: "user" | "service" | "api-client";
  id: string;
  onBehalfOf?: string; // the user being impersonated or represented; id stays the real actor
}

export interface AuditInput {
  actor: AuditActor;
  action: string;           // controlled vocabulary, for example "refund.issued"
  target: { type: string; id: string };
  outcome: AuditOutcome;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  reason?: string;
  sourceIp?: string;
  correlationId: string;
}

export interface AuditEntry extends AuditInput {
  id: string;
  sequence: number;
  occurredAt: string; // ISO 8601, UTC
  prevHash: string;
  hash: string;
}

// The store exposes append and read only; there is no update or delete.
export interface AuditStore {
  lastEntry(): Promise<AuditEntry | undefined>;
  append(entry: AuditEntry): Promise<void>;
  readRange(fromSequence: number, toSequence: number): Promise<AuditEntry[]>;
}

const GENESIS = "0".repeat(64);

// Stable key order so the same record always hashes the same way.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function hashEntry(entry: Omit<AuditEntry, "hash">): string {
  return createHash("sha256").update(canonical(entry)).digest("hex");
}

export class AuditWriter {
  constructor(private readonly store: AuditStore, private readonly now: () => Date = () => new Date()) {}

  // Call with a store bound to the caller's transaction; concurrent writers
  // must be serialized (for example with a row lock on the chain head).
  async record(input: AuditInput): Promise<AuditEntry> {
    const previous = await this.store.lastEntry();
    const unsigned: Omit<AuditEntry, "hash"> = {
      ...input,
      id: randomUUID(),
      sequence: (previous?.sequence ?? 0) + 1,
      occurredAt: this.now().toISOString(),
      prevHash: previous?.hash ?? GENESIS,
    };
    const entry: AuditEntry = { ...unsigned, hash: hashEntry(unsigned) };
    await this.store.append(entry);
    return entry;
  }
}

export interface VerificationResult {
  ok: boolean;
  checked: number;
  brokenAt?: number;
  headHash?: string;
}

export async function verifyChain(store: AuditStore, from: number, to: number, expectedPrevHash = GENESIS): Promise<VerificationResult> {
  const entries = await store.readRange(from, to);
  let prevHash = expectedPrevHash;
  let expectedSequence = from;
  for (const entry of entries) {
    const { hash, ...unsigned } = entry;
    const gap = entry.sequence !== expectedSequence;
    if (gap || entry.prevHash !== prevHash || hashEntry(unsigned) !== hash) {
      return { ok: false, checked: entry.sequence - from, brokenAt: entry.sequence };
    }
    prevHash = hash;
    expectedSequence++;
  }
  return { ok: true, checked: entries.length, headHash: prevHash };
}
```

ها هو في تدفق الاسترداد. يتشارك الاسترداد ومدخل تدقيقه معاملة واحدة، وتُسجّل المحاولة المرفوضة أيضًا، وتتحقق مهمة ليلية من السلسلة وتنشر تجزئة الرأس في مكان آخر.

```typescript
interface Session { userId: string; impersonatedBy?: string; ip: string; requestId: string; roles: string[] }
interface Tx { refunds: RefundRepository; audit: AuditStore }
interface RefundRepository {
  findOrder(orderId: string): Promise<{ id: string; totalCents: number; refundedCents: number } | undefined>;
  insertRefund(refund: { orderId: string; amountCents: number; issuedBy: string; reason: string }): Promise<string>;
}
declare function withTransaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;

export async function issueRefund(session: Session, orderId: string, amountCents: number, reason: string): Promise<string> {
  return withTransaction(async (tx) => {
    const audit = new AuditWriter(tx.audit);
    const actor: AuditActor = session.impersonatedBy
      ? { type: "user", id: session.impersonatedBy, onBehalfOf: session.userId }
      : { type: "user", id: session.userId };
    const base = { actor, target: { type: "order", id: orderId }, sourceIp: session.ip, correlationId: session.requestId, reason };

    const order = await tx.refunds.findOrder(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    const limit = session.roles.includes("refund-approver") ? Infinity : 50_000;
    if (amountCents > limit || order.refundedCents + amountCents > order.totalCents) {
      await audit.record({ ...base, action: "refund.issued", outcome: "denied", after: { amountCents } });
      return "denied";
    }

    const refundId = await tx.refunds.insertRefund({ orderId, amountCents, issuedBy: session.userId, reason });
    await audit.record({
      ...base,
      action: "refund.issued",
      outcome: "success",
      before: { refundedCents: order.refundedCents },
      after: { refundedCents: order.refundedCents + amountCents, refundId },
    });
    return refundId;
  });
}

// Nightly job, run with read-only credentials to the audit store.
declare const readOnlyAuditStore: AuditStore;
declare function publishCheckpoint(sequence: number, headHash: string): Promise<void>;
declare function alertSecurityTeam(message: string): Promise<void>;

export async function nightlyVerification(lastVerified: { sequence: number; hash: string }, head: number): Promise<void> {
  const result = await verifyChain(readOnlyAuditStore, lastVerified.sequence + 1, head, lastVerified.hash);
  if (!result.ok) {
    await alertSecurityTeam(`Audit chain broken at sequence ${result.brokenAt}`);
    return;
  }
  if (result.headHash) await publishCheckpoint(head, result.headHash);
}
```

تعود المحاولة المرفوضة بشكل طبيعي بدلًا من رمي استثناء، فيُودع مدخل تدقيقها. ولو رمى الكود استثناءً، لتراجعت المعاملة وأخذت دليل المحاولة معها، وهي علة دقيقة وشائعة.

## متى تستخدمه

- تحرّك الإجراءات المال، أو تغيّر الصلاحيات، أو تكشف بيانات شخصية، أو صحية، أو مالية.
- يستطيع المستخدمون المميزون (المسؤولون، وموظفو الدعم، والمهندسون المناوبون) التصرف في بيانات أشخاص آخرين، بما في ذلك عبر الانتحال.
- يدرج نموذج تهديداتك تهديدات إنكار، أو تكون إساءة المطّلعين مخاطرة معقولة.
- يتطلب التنظيم أو العقود سجلات للوصول والتغيير (مثل تدقيقات PCI DSS، أو HIPAA، أو SOX، أو SOC 2).
- يحتاج العملاء تاريخًا جديرًا بالثقة، مثل سجل نشاط المؤسسة في لوحة إدارة SaaS.
- تحتاج دليلًا جنائيًا لتحديد نطاق اختراق: أي الحسابات والسجلات لمسها مهاجم.

## متى لا تستخدمه

- بديلًا عن التسجيل التشغيلي، أو المقاييس، أو التتبع. ينتمي التصحيح إلى [التسجيل المهيكل](../التسجيل-المهيكل/) والتتبعات؛ ووضع تتبعات المكدس في مسار التدقيق يفسد إشارته.
- لتسجيل كل قراءة لكل سجل منخفض الحساسية. دقّق ما يهم؛ فالالتقاط الشامل يخلق كلفة ومسؤولية خصوصية دون إضافة مساءلة.
- حين تريد أن يكون التاريخ مصدر الحقيقة للحالة. ذلك [مصادر الأحداث](../مصادر-الأحداث/)؛ ويسجّل مسار التدقيق الإجراءات بجانب الحالة بدلًا من استبدالها.
- لتخزين الأسرار، أو كلمات المرور، أو أرقام البطاقات الكاملة، أو الرموز في القيم قبل وبعد. أخفها أو احذفها.
- حين لا خطة لمراجعة البيانات، أو الإنذار بناءً عليها، أو الاحتفاظ بها. مسار التدقيق الذي لا يقرأه أحد يرضي في الغالب خانة اختيار.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يجعل الإجراءات قابلة للنسب والنزاعات قابلة للتسوية | يضيف كتابة إلى كل إجراء مدقق، كثيرًا داخل المعاملة |
| يكشف إساءة المطّلعين ويدعم الاستجابة للحوادث | يحتاج كشف العبث إدارة مفاتيح أو نقاط تفتيش خارج النظام |
| يفي بواجبات حفظ السجلات التنظيمية والتعاقدية | يخزن بيانات حساسة يجب حمايتها هي نفسها وحذفها في النهاية |
| يردع إساءة الاستخدام بمجرد وجوده | تُسلسل سلسلة تجزئة واحدة الكتابات وقد تصبح عنق زجاجة |
| يتيح سجل نشاط موجهًا للعملاء | تصعب تغييرات المخطط حين يعتمد المدققون على الصيغة |

التوتر المحوري بين قوة الإثبات والعملية. أقوى مسار تدقيق متزامن، وكامل، ومسلسل تشفيريًا، ومثبت خارجيًا، ومحفوظ لسنوات؛ وهو أيضًا الأبطأ والأكثر كلفة في التشغيل. ويختار التصميم العملي نطاقًا واضحًا (الإجراءات التي يقول نموذج تهديداتك إنها تحتاج عدم الإنكار)، ويجعل تلك السجلات ذرية مع التغيير، ويحصل على السلامة من مزيج من ضوابط التخزين والتحقق الدوري بدلًا من التوقيعات لكل سجل. وكن صادقًا بشأن الضمان الذي تقدمه فعلًا: «كاشف للعبث بشرط ألا يُخترق مخزن نقاط التفتيش أيضًا» خاصية حقيقية مفيدة؛ و«منيع ضد العبث» عادةً ليست كذلك.

## ملاحظات التنفيذ

- **سمِّ الإجراءات من مفردات ثابتة.** تجعل أسماء `resource.verb` (`user.login`، و`role.granted`، و`export.downloaded`) الاستعلامات والإنذارات موثوقة.
- **سجّل الهوية، لا اسم المستخدم فقط.** التقط الهوية الفاعلة والمستخدم الأصلي كليهما أثناء الانتحال، ومعرّف العميل للاستدعاءات من آلة إلى آلة.
- **استخدم وقتًا موثوقًا.** زامن الساعات وسجّل UTC. ويربط [معرّف الارتباط](../معرّف-الارتباط/) مدخلات التدقيق بالسجلات التشغيلية والتتبعات.
- **أبقِ المسار بعيدًا عن متناول المدقَّق عليهم.** اكتب إلى مخزن أو حساب منفصل، وأعطِ التطبيق صلاحيات الإلحاق فقط، واستخدم قفل الكائنات أو تخزين WORM للأرشيفات، باتباع [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/).
- **وسّع السلسلة.** تُسلسل سلسلة عامة واحدة الكتابات. جزّئ السلاسل حسب المستأجر أو النافذة الزمنية، أو اجمع المدخلات دفعات في أشجار Merkle بجذور موقعة، كما تفعل Certificate Transparency.
- **خطط للاحتفاظ والخصوصية معًا.** عرّف كم يُحتفظ بكل نوع إجراء. وإن وجب أن تكون البيانات الشخصية قابلة للمحو، فخزّنها بالمرجع أو مشفرة بمفتاح لكل صاحب بيانات تستطيع إتلافه، بدلًا من حذف المدخلات وكسر السلسلة.
- **اشحن إلى المراقبة.** مرّر سجلات التدقيق عبر [تجميع السجلات](../تجميع-السجلات/) إلى SIEM وأطلق إنذارات على أنماط مثل دفقات الإجراءات المرفوضة أو منح الامتيازات خارج ساعات العمل. وتدرج OWASP التسجيل والمراقبة غير الكافيين بين أهم مخاطر تطبيقات الويب.
- **اختبره.** أكّد في اختبارات التكامل أن كل نقطة نهاية حساسة تنتج سجل تدقيق واحدًا بالضبط بالحقول المتوقعة، بما في ذلك عند الرفض.

## استخدامات معروفة

- تسجّل خدمة AWS CloudTrail نشاط الواجهات البرمجية في حسابات AWS وتقدم التحقق من سلامة ملفات السجل باستخدام ملفات ملخص موقعة ومجزأة بـSHA-256.
- تسجّل Google Cloud Audit Logs وAzure Activity Log العمليات الإدارية وعمليات الوصول إلى البيانات في سحابتيهما.
- يسجّل إطار التدقيق في Linux (`auditd`) استدعاءات النظام والوصول إلى الملفات وفق قواعد مضبوطة.
- تضيف إضافة pgAudit تسجيل تدقيق مفصلًا للجلسات والكائنات إلى PostgreSQL.
- يوفر GitHub سجلات تدقيق للمؤسسات والشركات للإجراءات الإدارية.
- تشغّل Certificate Transparency (RFC 6962) سجلات أشجار Merkle عامة للإلحاق فقط لشهادات TLS الصادرة، وهي مسار تدقيق كاشف للعبث على نطاق واسع.

## أنماط ذات صلة

- [نمذجة التهديدات](../نمذجة-التهديدات/): تحدد تهديدات الإنكار والإجراءات التي تحتاج تدقيقًا.
- [التسجيل المهيكل](../التسجيل-المهيكل/): سجلات تشغيلية للمهندسين؛ تشارك أفكار الصيغة، لكن أبقِ سجلات التدقيق منفصلة في المخطط، والتخزين، والاحتفاظ.
- [تجميع السجلات](../تجميع-السجلات/): ينقل السجلات ويركزها؛ وكثيرًا ما تتدفق سجلات التدقيق عبره إلى SIEM، لكن يجب أن تصمد السلامة من الطرف إلى الطرف.
- [مصادر الأحداث](../مصادر-الأحداث/): يخزن الحالة سلسلة أحداث؛ ويعطيك التاريخ مجانًا، لكن الأحداث تصف حقائق النطاق، لا بالضرورة من فعلها أو لماذا.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): طريقة لإيداع سجل التدقيق ذريًا مع التغيير حين يكون مخزن التدقيق نظامًا منفصلًا.
- [معرّف الارتباط](../معرّف-الارتباط/): يربط مدخل تدقيق بالطلب، والتتبع، والسجلات المحيطة به.
- [فصل الامتيازات](../فصل-الامتيازات/): ينبغي ألا يكون من يتصرفون هم من يستطيعون تعديل السجل.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): تحصل التطبيقات على حقوق الإلحاق فقط إلى المسار، لا أكثر.

## المراجع وقراءات إضافية

- Karen Kent وMurugiah Souppaya، *Guide to Computer Security Log Management*، NIST Special Publication 800-92، National Institute of Standards and Technology، 2006. <https://csrc.nist.gov/pubs/sp/800/92/final>
- Joint Task Force، *Security and Privacy Controls for Information Systems and Organizations*، NIST Special Publication 800-53 المراجعة 5، 2020. انظر عائلة ضوابط Audit and Accountability (AU). <https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final>
- OWASP، «Logging Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- OWASP، «A09:2021 Security Logging and Monitoring Failures»، OWASP Top 10، 2021. <https://owasp.org/Top10/A09_2021-Security_Logging_and_Monitoring_Failures/>
- Martin Fowler، «Audit Log»، martinfowler.com. <https://martinfowler.com/eaaDev/AuditLog.html>
- Bruce Schneier وJohn Kelsey، «Secure Audit Logs to Support Computer Forensics»، *ACM Transactions on Information and System Security*، 1999.
- Scott A. Crosby وDan S. Wallach، «Efficient Data Structures for Tamper-Evident Logging»، 18th USENIX Security Symposium، 2009. <https://www.usenix.org/legacy/event/sec09/tech/full_papers/crosby.pdf>
- Ben Laurie وAdam Langley وEmilia Kasper، «Certificate Transparency»، RFC 6962، IETF، 2013. <https://www.rfc-editor.org/rfc/rfc6962>
- Amazon Web Services، «Validating CloudTrail log file integrity»، AWS CloudTrail User Guide. <https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html>
- ويكيبيديا، «Audit trail». <https://en.wikipedia.org/wiki/Audit_trail>
