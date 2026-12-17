---
title: مخزن الرسائل
slug: مخزن-الرسائل
category: enterprise-integration
kind: pattern
summary: التقط نسخة من كل رسالة، أو الأجزاء التي تهمك منها، في مخزن مركزي قابل للاستعلام دون إبطاء تدفق الرسائل الحي أو الاقتران به.
aliases:
  - مخزن الرسائل
  - أرشيف الرسائل
  - سجل الرسائل
  - Message Store
  - Message Archive
  - Message Log
tags:
  - messaging
  - system-management
  - observability
  - auditing
related:
  - التنصت-على-السلك
  - تاريخ-الرسالة
  - ناقل-التحكم
  - مصادر-الأحداث
  - قناة-الرسائل-الميتة
  - التسليم-المضمون
  - معرّف-الارتباط
  - إيصال-الاستلام
---
# مخزن الرسائل

## ملخص

يحتفظ مخزن الرسائل بسجل دائم قابل للاستعلام للرسائل التي تتدفق عبر حل تكامل. ترسل المكوّنات (أو [التنصت على السلك](../التنصت-على-السلك/)) نسخة من كل رسالة إلى قناة منفصلة، ويكتب مستهلك مخصص تلك النسخ إلى قاعدة بيانات. فتستطيع حينها الإجابة عن أسئلة مثل «ماذا حدث للطلب 4711؟» أو «كم مطالبة عالجنا في الساعة يوم الثلاثاء الماضي؟» دون مس القنوات الحية أو المكوّنات عليها.

## أسماء أخرى

أرشيف الرسائل (Message Archive)، وسجل الرسائل (Message Log). وتسمي المنتجات السحابية ميزات مشابهة تخزين «الأرشيف»، أو «الالتقاط»، أو «إعادة التشغيل».

## الغرض

إعطاء المشغّلين، والمدققين، والمحللين مكانًا مركزيًا لإعداد التقارير عن حركة الرسائل مع إبقاء نظام المراسلة نفسه مفكوك الاقتران وعابرًا. فالرسائل على قناة تختفي حالما تُستهلك؛ ومخزن الرسائل حيث تعيش ذاكرتها.

## المشكلة

تخيّل شركة تأمين توجّه المطالبات عبر سلسلة خدمات: الاستقبال، وتقييم الاحتيال، والبت، والصرف. وتتحدث عبر طوابير على [وسيط رسائل](https://en.wikipedia.org/wiki/Message-oriented_middleware). يتصل عميل ليقول إن مطالبة قدّمها قبل ثلاثة أيام لم تُصرف أبدًا. يفتح مهندس الدعم لوحة الوسيط فلا يجد شيئًا، لأن كل طابور فارغ. وهذا ما ينبغي أن تبدو عليه الطوابير: تُسلَّم الرسائل، وتُقرّ، وتذهب.

فيبدأ المهندس البحث. تُظهر سجلات الاستقبال أن المطالبة وصلت. وسجلات تقييم الاحتيال على عنقود مختلف وتستخدم معرّفًا مختلفًا. ودُوّرت سجلات البت أمس. وبعد ساعتين، يكتشف أحدهم أن مقيّم الاحتيال أصدر المطالبة برمز حالة تجاهله البات بصمت.

وتظهر الفجوة نفسها في أماكن أخرى. تريد المالية عدد المطالبات المصروفة لكل منطقة يوميًا. ويريد الامتثال دليلًا على البيانات التي أُرسلت بالضبط إلى معالج الدفع، ومتى. ويريد مهندس معماري معرفة الوقت الوسيط الذي تقضيه المطالبة بين الاستقبال والصرف. ولا يمكن الإجابة عن أيٍّ من هذه الأسئلة من قناة، لأن القنوات تحتفظ بالرسائل فقط حتى يقرأها أحد، ولا ينبغي الإجابة عن أيٍّ منها بإضافة شيفرة تقارير إلى كل خدمة على المسار.

## السياق والقوى المؤثرة

- **القنوات عابرة بالتصميم.** الوسيط الذي يحتفظ بكل رسالة إلى الأبد سيكون قاعدة بيانات، وبطيئة. وينبغي أن تغادر الرسائل المستهلكة القناة.
- **فك الاقتران يخفي الصورة الكبيرة.** لا يعرف كل مكوّن إلا مدخلاته ومخرجاته. ولا يملك أحد الرؤية من طرف إلى طرف.
- **يجب ألا تبطئ التقارير التدفق الرئيسي.** الكتابة إلى جدول تدقيق بتزامن داخل كل معالج تضيف تأخيرًا وطريقة جديدة للإخفاق.
- **قد تكون الرسائل كبيرة وحساسة.** تخزين الحمولات الكاملة يضاعف كلفة التخزين ويضع [البيانات الشخصية](https://en.wikipedia.org/wiki/Personal_data) في مكان إضافي يجب أن تؤمّنه وتحذفه في النهاية.
- **تحتاج الأسئلة المختلفة أشكالًا مختلفة.** يريد المدقق البايتات بالضبط. ويريد المحلل بضعة حقول مفهرسة. ويريد المشغّل كل شيء لمعرّف ارتباط واحد.
- **يجب ألا يصبح المخزن نظام سجل ثانيًا بالمصادفة.** حالما يستطيع الناس الاستعلام عنه، سيبدؤون بناء ميزات فوقه.

## الحل

أرسل نسخة مكررة من كل رسالة مهمة إلى قناة منفصلة واجعل مستهلكًا واحدًا، مخزن الرسائل، يحفظها. وتواصل الرسالة الأصلية طريقها دون مساس. ولأن النسخة تسافر بلا تزامن، بأسلوب أرسل وانسَ، لا تؤخر الكتابة إلى المخزن التدفق الأساسي.

المشاركون:

- **القنوات أو المكوّنات المجهّزة.** إما أن ينشر المكوّن المرسل نسخة بنفسه، أو يفعل ذلك [التنصت على السلك](../التنصت-على-السلك/) مدرج في قناة بشفافية.
- **قناة المخزن.** قناة مخصصة تحمل النسخ. ويعاملها Hohpe وWoolf جزءًا من [ناقل التحكم](../ناقل-التحكم/)، الجانب الإداري للنظام.
- **مستهلك مخزن الرسائل.** يقرأ قناة المخزن، ويستخرج ما قررت الاحتفاظ به، ويكتبه في تخزين دائم.
- **التخزين.** جدول علائقي، أو قاعدة بيانات مستندات، أو مخزن كائنات، أو سجل إلحاق فقط، يُختار بحسب كيف ستستعلم عنه.
- **واجهة الاستعلام والتقارير.** لوحات، أو استعلامات مخصصة، أو أداة مشغّل تبحث عن رسالة بـ[معرّف الارتباط](../معرّف-الارتباط/).

قرار التصميم المفتاحي ما تخزّنه. الاحتفاظ بالرسالة الكاملة يعطيك إعادة التشغيل وتفاصيل جنائية بكلفة التخزين والتعرض للخصوصية. والاحتفاظ بالترويسات وبضعة مفاتيح عمل فقط يعطي تقارير رخيصة وسريعة لكن بلا طريقة لإعادة بناء الحمولة. وتخزّن فرق كثيرة ظرفًا عامًا (معرّف الرسالة، ومعرّف الارتباط، والقناة، والطابع الزمني، ونوع الرسالة) إضافة إلى الحمولة كتلةً معتمة باحتفاظ قصير، وترقّي حفنة من الحقول إلى أعمدة مفهرسة.

مخزن الرسائل متمايز عن [تاريخ الرسالة](../تاريخ-الرسالة/). فتاريخ الرسالة يسافر داخل الرسالة ويسجّل أي المكوّنات مرت بها؛ ويساعد المكوّن التالي والمستلم النهائي. أما مخزن الرسائل فيقع خارج التدفق ويتذكر الرسائل بعد ذهابها. ويتجمع الاثنان جيدًا: إن حملت كل رسالة تاريخها، يستطيع المخزن إعادة بناء المسار دون ربط سجلات كثيرة.

وهو متمايز أيضًا عن [مصادر الأحداث](../مصادر-الأحداث/). ففي موارد الأحداث، الأحداث المخزنة نظام السجل ويعيد التطبيق بناء حالته منها. أما مخزن الرسائل فنسخة ثانوية رصدية؛ ولو حذفته، لواصل العمل سيره.

## البنية

```mermaid
flowchart LR
    Intake[Claim intake] --> Q1[(claims.received)]
    Q1 --> WT1{Wire Tap}
    WT1 --> Fraud[Fraud scoring]
    WT1 -. copy .-> SC[(store channel)]
    Fraud --> Q2[(claims.scored)]
    Q2 --> WT2{Wire Tap}
    WT2 --> Adj[Adjudication]
    WT2 -. copy .-> SC
    SC --> MS[Message store consumer]
    MS --> DB[(Message database)]
    DB --> Ops[Operator lookup and reports]
```

يمرر كل تنصت على السلك الرسالة إلى وجهتها العادية ويرسل نسخة إلى قناة المخزن المشتركة. ومستهلك مخزن الرسائل القارئ الوحيد لتلك القناة. ويكتب كل سجل في قاعدة البيانات، حيث يستعلم عنه المشغّلون والتقارير. ولا شيء على المسار الرئيسي ينتظر قاعدة البيانات.

## مثال

لجانب التطبيق نصفان: ناشر صغير يرسل النسخ، والمستهلك الذي يحفظها. ويُجرّد عميل الوسيط خلف واجهة حتى تبقى الشيفرة محايدة تجاه المورّدين.

```typescript
export interface Envelope<T = unknown> {
  messageId: string;
  correlationId: string;
  messageType: string;
  channel: string;
  sentAt: string; // ISO 8601
  headers: Record<string, string>;
  body: T;
}

export interface Publisher {
  publish(channel: string, message: Envelope): Promise<void>;
}

// A wire tap around a publisher: forward first, then copy without waiting.
export class TappedPublisher implements Publisher {
  constructor(
    private readonly inner: Publisher,
    private readonly storeChannel: string,
    private readonly onCopyError: (error: unknown) => void = () => {},
  ) {}

  async publish(channel: string, message: Envelope): Promise<void> {
    await this.inner.publish(channel, message);
    this.inner.publish(this.storeChannel, { ...message, channel }).catch(this.onCopyError);
  }
}
```

يقرر المستهلك ما يحتفظ به. وهنا يحتفظ المخزن بالظرف، ويرقّي مفاتيح العمل التي يجدها، وينقّح الحقول التي يجب ألا يُحتفظ بها، ويخزّن الحمولة بتاريخ انتهاء صلاحية.

```typescript
export interface StoredMessage {
  messageId: string;
  correlationId: string;
  messageType: string;
  channel: string;
  sentAt: Date;
  storedAt: Date;
  claimId: string | null;
  region: string | null;
  payload: string; // redacted JSON
  expiresAt: Date;
}

export interface MessageRepository {
  // Must be an upsert keyed by messageId so redelivered copies do not duplicate rows.
  upsert(record: StoredMessage): Promise<void>;
  findByCorrelationId(correlationId: string): Promise<StoredMessage[]>;
}

const REDACTED_FIELDS = new Set(["bankAccount", "dateOfBirth", "nationalId"]);
const PAYLOAD_RETENTION_DAYS = 90;

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, inner]) =>
        REDACTED_FIELDS.has(key) ? [key, "[redacted]"] : [key, redact(inner)],
      ),
    );
  }
  return value;
}

function readString(body: unknown, key: string): string | null {
  if (body !== null && typeof body === "object" && key in body) {
    const value = (body as Record<string, unknown>)[key];
    return typeof value === "string" ? value : null;
  }
  return null;
}

export class MessageStoreConsumer {
  constructor(
    private readonly repository: MessageRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async handle(message: Envelope): Promise<void> {
    const storedAt = this.now();
    const expiresAt = new Date(storedAt.getTime() + PAYLOAD_RETENTION_DAYS * 86_400_000);

    await this.repository.upsert({
      messageId: message.messageId,
      correlationId: message.correlationId,
      messageType: message.messageType,
      channel: message.channel,
      sentAt: new Date(message.sentAt),
      storedAt,
      claimId: readString(message.body, "claimId"),
      region: readString(message.body, "region"),
      payload: JSON.stringify(redact(message.body)),
      expiresAt,
    });
  }
}
```

يربط الاستخدام القطع معًا. ينشر الاستقبال عبر الناشر المتنصَّت عليه، وتطلب أداة دعم من المخزن القصة الكاملة لمطالبة.

```typescript
declare const brokerPublisher: Publisher;
declare const repository: MessageRepository;

const publisher = new TappedPublisher(brokerPublisher, "ops.message-store", (error) =>
  console.warn("message store copy failed", error),
);

await publisher.publish("claims.received", {
  messageId: crypto.randomUUID(),
  correlationId: "claim-4711",
  messageType: "ClaimReceived",
  channel: "claims.received",
  sentAt: new Date().toISOString(),
  headers: { source: "web-intake" },
  body: { claimId: "4711", region: "midwest", amountCents: 182_500, bankAccount: "DE89..." },
});

async function traceClaim(claimId: string): Promise<string[]> {
  const records = await repository.findByCorrelationId(`claim-${claimId}`);
  return records
    .sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime())
    .map((r) => `${r.sentAt.toISOString()} ${r.channel} ${r.messageType}`);
}
```

لاحظ أن النسخة لا تُرسل إلا بعد نجاح النشر الحقيقي، فلا يسجّل المخزن أبدًا رسالة لم تُرسل فعلًا. ولا تُنتظر النسخة نفسها، فلا تستطيع قناة مخزن بطيئة إبطاء الاستقبال. ويجعل التحديث أو الإدراج المفهرس بمعرّف الرسالة المستهلكَ [متساوي القوى](https://en.wikipedia.org/wiki/Idempotence)، وهذا مهم لأن أغلب الوسطاء تسلّم مرة واحدة على الأقل.

## متى تستخدمه

- حين يحتاج المشغّلون بانتظام تتبع معاملة عمل عبر عدة قفزات لا تزامنية.
- حين يجب أن تحتفظ بـ[مسار تدقيق](https://en.wikipedia.org/wiki/Audit_trail) لما أُرسل إلى شريك، أو جهة تنظيمية، أو معالج دفع، أو استُلم منه.
- حين تريد تقارير الإنتاجية، والتأخير، والحجم لكل نوع رسالة دون تجهيز كل خدمة.
- حين تحتاج إعادة تشغيل نافذة من الرسائل الماضية إلى مستهلك مُصلَح أو جديد بعد علة.
- حين تملك عدة فرق المكوّنات على مسار ولا تستطيع خدمة واحدة توفير الرؤية من طرف إلى طرف.

## متى لا تستخدمه

- حين تحتفظ منصتك مسبقًا بالرسائل في سجل قابل لإعادة التشغيل (مثل موضوع Kafka طويل الاحتفاظ) وأدوات احتفاظه واستعلامه تلبي احتياجاتك.
- حين تكون الرسائل نظام السجل. فحينها تريد [مصادر الأحداث](../مصادر-الأحداث/) بقواعد تصميمه الخاصة، لا نسخة رصدية.
- حين يجيب التتبع الموزع والسجلات المهيكلة مسبقًا عن أسئلتك عن التأخير والمسارات، ولا يحتاج أحد الحمولات.
- حين يكون حجم الرسائل هائلًا والحمولات كبيرة، بينما الأسئلة التي تطرحها إحصائية. فأصدر مقاييس بدلًا من ذلك.
- حين تحتوي الحمولات بيانات لا يُسمح لك بالاحتفاظ بها، ولا تستطيع التنقيح بموثوقية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| رؤية من طرف إلى طرف في مكان واحد، مفهرسة بمعرّف الارتباط | يضاعف حركة الرسائل على القنوات المتنصَّت عليها |
| لا يبطئ التدفق الرئيسي حين تُرسل النسخ بلا تزامن | قد يتأخر المخزن أو يفوّت نسخًا، فليس سجلًا مثاليًا |
| يمكّن التدقيقات، والتقارير، وإعادة التشغيل دون مس المنتجين أو المستهلكين | تنمو كلفة التخزين مع الحجم والاحتفاظ |
| يفك اقتران التقارير عن النظام التشغيلي | يركّز البيانات الحساسة، رافعًا التزامات الأمان و[الاحتفاظ بالبيانات](https://en.wikipedia.org/wiki/Data_retention) |
| يعمل مع مكوّنات لا تستطيع تعديلها، عبر التنصت على السلك | يغري الفرق ببناء ميزات عمل على نسخة ثانوية |

التوتر المحوري بين الاكتمال والاستقلال. نسخة أرسل وانسَ تمنع المخزن من الإضرار بالنظام الحي، لكنها تعني أن المخزن قد يفوّت رسالة أحيانًا. وجعل النسخة معاملاتية مع الإرسال الأصلي يضمن الاكتمال، لكنه يقرن المسار الرئيسي بتوفر المخزن. وتختار أغلب الفرق الاستقلال وتقبل فجوة صغيرة مراقبة؛ وتحتاج مسارات التدقيق المنظمة أحيانًا العكس، وحينها يكون نمط مثل [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) الطريقة الصادقة للحصول عليه.

## ملاحظات التنفيذ

- **قرّر المخطط مسبقًا.** جدول ظرف عام مع بضعة مفاتيح عمل مرقّاة يخدم أغلب الاحتياجات. ولا تحاول نمذجة كل نوع رسالة علائقيًا.
- **فهرس بمعرّف الارتباط والزمن.** هذان البحثان يغطيان أغلب أسئلة المشغّلين.
- **خطط للاحتفاظ والحذف.** اضبط انتهاء صلاحية على الحمولات، وأسقط الأقسام القديمة أو أرشفها، وتأكد من أن طلب حذف صاحب البيانات بموجب قواعد مثل [اللائحة العامة لحماية البيانات](https://en.wikipedia.org/wiki/General_Data_Protection_Regulation) يصل إلى المخزن أيضًا.
- **اجعل المستهلك متساوي القوى.** النسخ المعاد تسليمها طبيعية. حدّث أو أدرج بمعرّف الرسالة.
- **راقب الفجوة.** عُدّ الرسائل على القنوات الرئيسية والصفوف في المخزن؛ ونبّه حين تتباعد.
- **الحمولات الكبيرة.** خزّن مرجعًا بدلًا من الجسم، بروح [إيصال الاستلام](../إيصال-الاستلام/)، واحتفظ بالجسم في تخزين كائنات أرخص.
- **أبقِه للقراءة فقط.** إن أراد أحد قيادة السلوك من المخزن، فتلك علامة على أنه يحتاج تدفق أحداث حقيقيًا أو خدمة منفصلة بعقدها الخاص.
- **الاختبار.** غذِّ المستهلك بنسخ مكررة، ومشوهة، وخارج الترتيب، وأكّد أن الصفوف المخزنة تبقى صحيحة.

## استخدامات معروفة

- يعرّف Spring Integration تجريد `MessageStore` بتنفيذات في الذاكرة وJDBC (Java Database Connectivity)، تستخدمه المكوّنات ذات الحالة مثل المُجمِّعات وإيصالات الاستلام.
- يستطيع Amazon EventBridge أرشفة الأحداث من ناقل أحداث وإعادة تشغيلها لاحقًا.
- يكتب Azure Event Hubs Capture البيانات المتدفقة إلى Azure Blob Storage أو Azure Data Lake Storage للمعالجة لاحقًا.
- تُستخدم موصلات المصرف في Kafka Connect، مثل موصل Amazon S3 من Confluent، عادةً لحفظ محتويات المواضيع في تخزين الكائنات للاحتفاظ طويل الأمد والتحليل.
- نمط Wire Tap في Apache Camel طريقة شائعة لتغذية نسخ الرسائل إلى مسار أرشفة.

## أنماط ذات صلة

- [التنصت على السلك](../التنصت-على-السلك/): الطريقة المعتادة لوضع النسخ على قناة المخزن دون تغيير المكوّنات.
- [تاريخ الرسالة](../تاريخ-الرسالة/): يسجّل المسار داخل الرسالة؛ ويسجّل المخزن الرسائل خارج التدفق.
- [ناقل التحكم](../ناقل-التحكم/): عائلة قنوات الإدارة التي تنتمي إليها قناة المخزن.
- [مصادر الأحداث](../مصادر-الأحداث/): الأحداث المخزنة مصدرًا للحقيقة، لا نسخة رصدية.
- [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/): تحتفظ بالرسائل غير القابلة للتسليم للتصرف؛ ومخزن الرسائل حيث تؤرشفها طويلًا.
- [التسليم المضمون](../التسليم-المضمون/): يحفظ الرسائل حتى تُسلَّم، ثم ينساها؛ ويتذكرها المخزن بعد التسليم.
- [معرّف الارتباط](../معرّف-الارتباط/): المفتاح الذي يحوّل كومة من الرسائل المخزنة إلى قصة قابلة للتتبع.
- [إيصال الاستلام](../إيصال-الاستلام/): يُبقي الحمولات الكبيرة خارج المخزن وخارج القناة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Message Store»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageStore.html>
- Gregor Hohpe وBobby Woolf، «Wire Tap»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/WireTap.html>
- مرجع Spring Integration، «Message Store». <https://docs.spring.io/spring-integration/reference/message-store.html>
- Amazon Web Services، «Archiving and replaying events in Amazon EventBridge»، دليل مستخدم Amazon EventBridge. <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-archive.html>
- Microsoft، «Capture Streaming Events»، توثيق Azure Event Hubs. <https://learn.microsoft.com/en-us/azure/event-hubs/event-hubs-capture-overview>
- توثيق Confluent، «Amazon S3 Sink Connector for Confluent Platform». <https://docs.confluent.io/kafka-connectors/s3-sink/current/overview.html>
- Martin Fowler، «Event Sourcing»، martinfowler.com، 2005. <https://martinfowler.com/eaaDev/EventSourcing.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. <https://dataintensive.net/>
