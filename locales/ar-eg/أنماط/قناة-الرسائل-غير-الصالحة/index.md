---
title: قناة الرسائل غير الصالحة
slug: قناة-الرسائل-غير-الصالحة
category: enterprise-integration
kind: pattern
summary: حين يتلقى مستقبِل رسالة لا يستطيع فهمها، ينقلها إلى قناة مخصصة للرسائل السيئة بدلًا من تجاهلها أو الاختناق بها.
aliases:
  - قناة الرسائل غير الصالحة
  - طابور الرسائل غير الصالحة
  - موقف الرسائل المشوهة
  - Invalid Message Channel
  - Invalid message queue
  - Parking lot for malformed messages
tags:
  - messaging
  - error-handling
  - validation
  - integration
related:
  - قناة-الرسائل-الميتة
  - قناة-الرسائل
  - قناة-نوع-البيانات
  - مرشح-الرسائل
  - مؤشر-التنسيق
  - المستقبِل-متساوي-القوى
  - مخزن-الرسائل
  - التحقق-من-المدخلات
---
# قناة الرسائل غير الصالحة

## ملخص

قناة الرسائل غير الصالحة قناة يستخدمها المستقبِلون لوضع الرسائل التي لا يستطيعون تفسيرها جانبًا: الحمولات المشوهة، وأنواع الرسائل المجهولة، أو المحتوى الذي يخرق العقد الذي تعد به القناة. فبدلًا من رمي الرسالة أو الانهيار عليها مرارًا، يعيد المستقبِل توجيهها، مع شرح، إلى مكان يستطيع الناس والأدوات فحصها فيه. وتواصل القناة نفسها حمل حركة المرور الصالحة.

## أسماء أخرى

طابور الرسائل غير الصالحة. وتسمّيه الفرق كثيرًا طابور «الموقف» أو «الحجر». ويخلطه وسطاء كثيرون بـ[قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) بتقديم طابور رسائل ميتة واحد للغرضين؛ ويظل التمييز أدناه جديرًا بالاحتفاظ به في ذهنك وفي بياناتك الوصفية.

## الغرض

منح المستقبِل طريقة آمنة، وصريحة، وقابلة للمراقبة لرفض الرسائل التي لا يستطيع معالجة محتواها، حتى لا تختفي البيانات السيئة بصمت ولا تحجب تدفق البيانات الجيدة خلفها.

## المشكلة

تخيّل خدمة مخزون تستهلك تعديلات المخزون من قناة اسمها `inventory.adjustments`. تنشر إليها المستودعات، ونظام المرتجعات، ومهمة تسوية ليلية. ويُفترض أن تكون كل رسالة [JSON](https://en.wikipedia.org/wiki/JSON) بـSKU، ورمز مستودع، وفرق كمية صحيح، وسبب.

ذات صباح يبدأ مستودع انضم حديثًا بإرسال الكميات سلاسلَ بكسور عشرية (`"3.0"`)، ويرسل خطأ في نظام المرتجعات رسائل بلا SKU إطلاقًا. ماذا ينبغي أن تفعل خدمة المخزون بها؟

- **ترمي استثناءً وتدع الوسيط يعيد التسليم.** تعود الرسالة، وتخفق مجددًا، وتعود مجددًا. لن تنجح أبدًا، لأنه لا شيء فيها سيتغير. وعلى طابور مرتب تحجب كل تعديل صالح خلفها.
- **تسجّل وتقرّ.** يواصل الطابور التحرك، لكن الرسالة ذهبت. وسطر سجل يقول «حمولة غير صالحة» بديل ضعيف عن الحمولة نفسها، ولن يلاحظ أحد حتى يكون عدّ مخزون خاطئًا.
- **تخمّن.** تحوّل `"3.0"` إلى `3`، وتجعل SKU المفقود قيمة افتراضية ما. والآن تنتشر البيانات السيئة بصمت في نظام السجل.

لا شيء من هذا مقبول. يحتاج المستقبِل خيارًا رابعًا: «هذه الرسالة خاطئة، وهذا السبب؛ ضعها في مكان أستطيع أنا ومالكو المرسل رؤيتها فيه».

## السياق والقوى المؤثرة

- **لا يستطيع المستقبِلون الوثوق بالمرسلين.** القناة ذات عدة ناشرين ستحمل في النهاية شيئًا لا يطابق العقد، عبر الأخطاء، أو انحراف الإصدارات، أو سوء التهيئة.
- **إعادة المحاولة لا تصلح المحتوى السيئ.** تساعد إعادة التسليم في الأعطال العابرة مثل مهلة قاعدة بيانات. والرسالة التي تخفق في التحليل ستخفق فيه إلى الأبد.
- **الدليل مهم.** لإصلاح المرسل تحتاج البايتات الدقيقة التي أرسلها، والقناة التي جاءت منها، وسبب رفضها.
- **يجب أن يواصل التدفق الصالح الجريان.** ينبغي ألا توقف رسالة مشوهة واحدة آلاف الرسائل الجيدة.
- **الرفض قرار له عواقب.** تجاهل رسالة كانت صالحة فعلًا (لأن المستقبِل كان فيه خطأ أو مخطط قديم) يفقد البيانات. ووضعها جانبًا يحتفظ بخيار إعادة تشغيلها لاحقًا.
- **ليس كل إخفاق يعني أن الرسالة غير صالحة.** يجب أن يفصل المستقبِل «لا أستطيع فهم هذا» عن «لا أستطيع معالجة هذا الآن».

## الحل

عرّف قناة مخصصة للرسائل غير الصالحة، واجعل كل مستقبِل يتحقق من المدخل يوجّه المرفوضات إليها. حين تخفق رسالة في التحليل، أو التحقق من المخطط (انظر [التحقق من البيانات](https://en.wikipedia.org/wiki/Data_validation))، أو فحص دلالي لا تصلحه أي إعادة محاولة، ينشرها المستقبِل إلى قناة الرسائل غير الصالحة، مثراة بترويسات تشخيصية، ثم يقرّ بالأصلية فتغادر قناة المصدر.

المشاركون:

- **قناة المصدر**: القناة العادية التي يستهلكها المستقبِل، مثل `inventory.adjustments`.
- **المستقبِل**: المستهلك الذي يحلل كل رسالة ويتحقق منها قبل معالجتها.
- **المدقق**: الشيفرة التي تقرر هل الرسالة صالحة. وينبغي أن تعيد سببًا، لا قيمة منطقية فقط.
- **قناة الرسائل غير الصالحة**: قناة مثل `inventory.adjustments.invalid` تحمل الرسائل المرفوضة. وقد تكون لكل قناة مصدر أو مشتركة عبر نظام.
- **البيانات الوصفية التشخيصية**: القناة الأصلية، وسبب الرفض، وأخطاء التحقق، واسم المستقبِل وإصداره، والطابع الزمني، ومعرّف الرسالة الأصلية وجسمها، محفوظة بايتًا ببايت.
- **الفاحص**: أيًا كان ما يقرأ القناة غير الصالحة: تنبيه، أو لوحة معلومات، أو أداة دعم، أو مهمة إعادة تشغيل بعد إصلاح.

يرسم Hohpe وWoolf الخط الأساسي بوضوح. [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) للرسائل التي لم يستطع *نظام المراسلة* تسليمها: لا مسار، أو منتهية الصلاحية، أو محاولات تسليم كثيرة جدًا. وقناة الرسائل غير الصالحة للرسائل التي سُلّمت جيدًا، لكن *التطبيق المستقبِل* حكم بأنها هراء. الأولى شأن بنية تحتية؛ والثانية شأن عقد.

## البنية

```mermaid
flowchart LR
    S1[Warehouse publisher] --> C[(inventory.adjustments)]
    S2[Returns publisher] --> C
    C --> R[Inventory receiver]
    R --> V{Valid?}
    V -- yes --> H[Apply adjustment]
    V -- no --> I[(inventory.adjustments.invalid)]
    I --> O[Alerts and inspection tool]
    O -. after fix .-> C
```

يكتب عدة ناشرين إلى قناة المصدر. ويتحقق المستقبِل من كل رسالة. تذهب الرسائل الصالحة إلى معالج العمل. وتُنسخ غير الصالحة، بترويسات تشخيصية، إلى القناة غير الصالحة، ويُقرّ بالأصلية. ويراقب مشغّل أو أداة القناة غير الصالحة، ويرفع المسألة إلى مالكي المرسل، وحالما يُصلح السبب، قد يعيد نشر الرسائل المصححة إلى قناة المصدر.

## مثال

يستهلك المستقبِل أدناه تعديلات المخزون. يستخدم مدققًا صغيرًا يعيد قائمة مشكلات، ويفصل المحتوى غير الصالح عن الإخفاقات العابرة، ويعيد توجيه المرفوضات بسياق كافٍ لتصحيحها.

```typescript
interface IncomingMessage {
  id: string;
  channel: string;
  body: Uint8Array;
  headers: Record<string, string>;
}

interface Publisher {
  publish(channel: string, body: Uint8Array, headers: Record<string, string>): Promise<void>;
}

interface StockAdjustment {
  sku: string;
  warehouse: string;
  delta: number;
  reason: "receipt" | "sale" | "return" | "count-correction";
}

type Validation<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const REASONS = new Set(["receipt", "sale", "return", "count-correction"]);

function parseAdjustment(body: Uint8Array): Validation<StockAdjustment> {
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    return { ok: false, errors: ["body is not valid UTF-8 JSON"] };
  }
  if (typeof data !== "object" || data === null) {
    return { ok: false, errors: ["body is not a JSON object"] };
  }
  const d = data as Record<string, unknown>;
  const errors: string[] = [];
  if (typeof d.sku !== "string" || !/^[A-Z0-9-]{4,32}$/.test(d.sku)) errors.push("sku missing or malformed");
  if (typeof d.warehouse !== "string" || d.warehouse.length !== 4) errors.push("warehouse must be a 4-character code");
  if (typeof d.delta !== "number" || !Number.isInteger(d.delta) || d.delta === 0) errors.push("delta must be a non-zero integer");
  if (typeof d.reason !== "string" || !REASONS.has(d.reason)) errors.push("reason is not a known value");
  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, value: d as unknown as StockAdjustment };
}

// Thrown by handlers for faults that may succeed later (database down, lock timeout).
export class TransientError extends Error {}

export class InvalidMessageRouter {
  constructor(
    private readonly publisher: Publisher,
    private readonly receiverName: string,
    private readonly receiverVersion: string,
  ) {}

  async reject(message: IncomingMessage, errors: string[]): Promise<void> {
    await this.publisher.publish(`${message.channel}.invalid`, message.body, {
      ...message.headers,
      "x-original-message-id": message.id,
      "x-original-channel": message.channel,
      "x-rejected-by": `${this.receiverName}@${this.receiverVersion}`,
      "x-rejected-at": new Date().toISOString(),
      "x-rejection-reason": "validation-failed",
      "x-validation-errors": JSON.stringify(errors),
    });
  }
}

export async function handleAdjustmentMessage(
  message: IncomingMessage,
  invalid: InvalidMessageRouter,
  apply: (adjustment: StockAdjustment) => Promise<void>,
): Promise<"processed" | "rejected"> {
  const parsed = parseAdjustment(message.body);
  if (!parsed.ok) {
    await invalid.reject(message, parsed.errors); // must succeed before we acknowledge
    return "rejected";
  }
  // TransientError propagates: the broker redelivers and we try again later.
  await apply(parsed.value);
  return "processed";
}
```

وهكذا تصله حلقة مستهلك. لا يحدث الإقرار إلا بعد نجاح معالج العمل أو نشر المرفوض بأمان، فيؤدي انهيار بين الخطوتين إلى إعادة تسليم، لا إلى رسالة ضائعة أبدًا.

```typescript
interface Consumer {
  onMessage(handler: (message: IncomingMessage) => Promise<void>): void;
  ack(message: IncomingMessage): Promise<void>;
  nack(message: IncomingMessage, options: { requeue: boolean }): Promise<void>;
}

declare const consumer: Consumer;
declare const publisher: Publisher;
declare function applyToStockLedger(adjustment: StockAdjustment): Promise<void>;
declare const metrics: { increment(name: string, tags?: Record<string, string>): void };

const invalidRouter = new InvalidMessageRouter(publisher, "inventory-service", "4.12.0");

consumer.onMessage(async (message) => {
  try {
    const outcome = await handleAdjustmentMessage(message, invalidRouter, applyToStockLedger);
    if (outcome === "rejected") {
      metrics.increment("inventory.adjustments.rejected", { channel: message.channel });
    }
    await consumer.ack(message);
  } catch (error) {
    // Transient or unexpected: let the broker redeliver; its own limits move
    // repeat offenders to the dead letter channel.
    await consumer.nack(message, { requeue: true });
    throw error;
  }
});
```

لاحظ أن المستقبِل لا يحوّل `"3.0"` إلى `3` أبدًا. فالمستقبِل الذي يصلح المدخل بصمت يخفي أخطاء المرسل ويدعو إلى المزيد منها. والصرامة هنا، والوضوح بشأنها، ألطف بالجميع على المدى البعيد.

## متى تستخدمه

- حين يكون لقناة عدة ناشرين، أو ناشرون تملكهم فرق أخرى، فلا تستطيع ضمان أن كل رسالة تطابق العقد.
- حين تصل الرسائل من خارج مؤسستك (شركاء، وأجهزة، وخطافات ويب موصولة بطابور) حيث المدخل المشوه روتيني.
- حين تحتاج سجل تدقيق للبيانات المرفوضة، مثلًا في المالية، أو الرعاية الصحية، أو المخزون، حيث تصبح الرسالة المسقطة مشكلة تسوية.
- حين تتحقق مقابل مخطط أو [مؤشر التنسيق](../مؤشر-التنسيق/) وتريد أن تكون عدم تطابقات الإصدارات مرئية لا قاتلة.
- حين يعني الاستهلاك المرتب أو المقسم أن رسالة عالقة واحدة ستحجب كل ما خلفها.

## متى لا تستخدمه

- للإخفاقات العابرة مثل تعطل قاعدة بيانات أو واجهة برمجية لاحقة محدودة المعدل. فأعد محاولتها؛ ونقلها إلى قناة غير صالحة يحوّل عثرة مؤقتة إلى عمل يدوي.
- للرسائل الصالحة لكنها ببساطة غير مثيرة لهذا المستقبِل. فذلك [مرشح الرسائل](../مرشح-الرسائل/) أو [المستهلك الانتقائي](../المستهلك-الانتقائي/)، وإسقاطها صحيح.
- حين يكون المرسل والمستقبِل الفريق الصغير نفسه ينشران معًا بمخطط مشترك محدد الأنواع، وينبغي أن يُخفق خرق العقد البناء، لا أن يهبط في طابور وقت التشغيل.
- حين لن ينظر أحد إلى القناة أبدًا. فالطابور غير الصالح غير المراقب طريقة أبطأ لتجاهل البيانات؛ أصلح الملكية أولًا.
- لقياسات عالية الحجم حيث فقدان عينة مشوهة غير ضار ويكفي عداد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُحفظ الرسائل السيئة بسياقها بدلًا من ضياعها | يجب أن يملك أحد القناة، ويراقبها، ويفرغها |
| تواصل حركة المرور الصالحة الجريان متجاوزة الرسائل السيئة | الرسائل المأخوذة من التدفق تكسر ضمانات الترتيب لذلك المفتاح |
| تفصل أخطاء العقد عن أخطاء البنية التحتية | قد يرفض خطأ في المدقق رسائل جيدة بالجملة |
| تعطي فرق المرسلين دليلًا ملموسًا قابلًا لإعادة التشغيل | قد تحمل القنوات غير الصالحة بيانات حساسة تحتاج حماية المصدر نفسها |
| تجعل انحراف المخططات قابلًا للمراقبة عبر المقاييس | إعادة تشغيل الرسائل المصلحة تحتاج أدوات وعناية لتجنب التكرارات |

التوتر المحوري الصرامة مقابل الاستمرارية. يحمي المستقبِل الصارم جودة البيانات لكنه يرفض رسائل أكثر، وكل رفض عمل لإنسان. ويُبقي المستقبِل المتساهل رسائل أكثر تجري لكنه يُدخل البيانات السيئة. وتجعل قناة الرسائل غير الصالحة الصرامة ميسورة: لأن الرفض مرئي وقابل للعكس، تستطيع تحمّل الصرامة، ثم إرخاء قاعدة عمدًا إن أظهرت القناة غير الصالحة أن تنوع مرسل مشروع فعلًا. وهذه الإجابة العملية على النقاشات حول [مبدأ المتانة](../مبدأ-المتانة/): كن متساهلًا فقط حيث قررت ذلك، واحتفظ بدليل على كل ما رفضته.

## ملاحظات التنفيذ

- **صنّف الأخطاء بدقة.** لا تذهب إلا أخطاء المحتوى إلى القناة غير الصالحة. لُفّ أخطاء البنية التحتية في نوع متمايز (مثل `TransientError` أعلاه) حتى لا تستطيع إعادة هيكلة إرسال مهلة قاعدة بيانات إلى الطابور غير الصالح عرضًا.
- **احفظ البايتات الأصلية.** أعد توجيه الجسم الخام، لا كائنًا معاد تسلسله. فإعادة التسلسل قد تخفي العيب نفسه الذي تحاول تشخيصه، مثل ترميز خاطئ.
- **سمِّ القنوات باتساق.** يتيح اصطلاح لاحقة (`<channel>.invalid`) للأدوات إيجاد كل قناة غير صالحة وربطها عائدة بمصدرها.
- **انشر قبل الإقرار.** إن أخفق النشر إلى القناة غير الصالحة، لا تقرّ بالأصلية. وعامل الرفض إخفاقًا عابرًا.
- **نبّه على المعدل، لا الوجود.** قد يكون قطر من المرفوضات من شريك خارجي طبيعيًا. والارتفاع المفاجئ بعد نشر حادثة.
- **أعطِ المدقق إصدارًا.** ضمّن إصدار المستقبِل في البيانات الوصفية حتى تستطيع، حين يُكتشف خطأ في المدقق، تحديد كل رسالة رفضها خطأً وإعادة تشغيلها.
- **خطط لإعادة التشغيل.** بعد أن يصلح المرسل خطأه، قد تريد إعادة نشر رسائل من القناة غير الصالحة. اجعل المستقبِل [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/) حتى تكون إعادات التشغيل آمنة، وفكّر في [مخزن الرسائل](../مخزن-الرسائل/) إن احتجت احتفاظًا طويلًا.
- **احمِ البيانات.** كثيرًا ما تحتوي القنوات غير الصالحة أغرب الحمولات وأكثرها حساسية. طبّق ضوابط الوصول، والتشفير، وقواعد الاحتفاظ نفسها لقناة المصدر.
- **اختبر مسار الرفض.** اختبر المدقق بالوحدة بمدخلات سيئة تمثيلية، وشغّل اختبار تكامل يؤكد أن رسالة سيئة تنتهي في القناة غير الصالحة بترويساتها سليمة.

## استخدامات معروفة

- يتيح Azure Service Bus للمستقبِل إرسال رسالة صراحة إلى الرسائل الميتة بسبب ووصف مخصصين، وهكذا تطبّق التطبيقات قناة رسائل غير صالحة على تلك المنصة.
- يقرن Spring for Apache Kafka `ErrorHandlingDeserializer` بـ`DeadLetterPublishingRecoverer` حتى تُنشر السجلات التي لا يمكن فك تسلسلها إلى موضوع منفصل بترويسات الاستثناء بدلًا من حجب القسم.
- يستطيع Kafka Connect توجيه السجلات التي تخفق في التحويل إلى موضوع أخطاء مهيأ (`errors.deadletterqueue.topic.name`)، بترويسات تصف الإخفاق.
- يُهيأ معالج أخطاء قناة الرسائل الميتة في Apache Camel عادةً قناةَ رسائل غير صالحة لإخفاقات التحقق المرفوعة داخل المسارات.

## أنماط ذات صلة

- [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/): النظير على مستوى البنية التحتية، للرسائل التي تعذر تسليمها لا التي تعذر فهمها.
- [قناة الرسائل](../قناة-الرسائل/): القناة غير الصالحة مجرد قناة أخرى بغرض متخصص.
- [قناة نوع البيانات](../قناة-نوع-البيانات/): نوع واحد لكل قناة يجعل «غير صالح» سهل التعريف والكشف.
- [مؤشر التنسيق](../مؤشر-التنسيق/): يتيح للمستقبِل تمييز صيغة أحدث مشروعة من صيغة معطوبة.
- [مرشح الرسائل](../مرشح-الرسائل/): يتجاهل الرسائل الصالحة غير المرغوبة؛ وتحتفظ القناة غير الصالحة بغير الصالحة.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): يجعل إعادة تشغيل الرسائل المرفوضة بعد إصلاح آمنة.
- [مخزن الرسائل](../مخزن-الرسائل/): احتفاظ طويل الأمد وبحث للرسائل المرفوضة.
- [التحقق من المدخلات](../التحقق-من-المدخلات/): الانضباط العام الذي يطبّقه المستقبِل قبل أن يثق برسالة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. مصدر النمط وتمييزه عن قناة الرسائل الميتة. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Invalid Message Channel»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/InvalidMessageChannel.html>
- Microsoft، «Overview of Service Bus dead-letter queues»، توثيق Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues>
- مرجع Spring for Apache Kafka، «Handling Exceptions». <https://docs.spring.io/spring-kafka/reference/kafka/annotation-error-handling.html>
- Robin Moffatt، «Kafka Connect Deep Dive: Error Handling and Dead Letter Queues»، مدونة Confluent. <https://www.confluent.io/blog/kafka-connect-deep-dive-error-handling-dead-letter-queues/>
- توثيق Apache Kafka، «Kafka Connect». <https://kafka.apache.org/documentation/#connect>
- JSON Schema، المواصفة التي تستخدمها فرق كثيرة للتحقق من حمولات الرسائل. <https://json-schema.org/>
- ويكيبيديا، «Data validation». <https://en.wikipedia.org/wiki/Data_validation>
