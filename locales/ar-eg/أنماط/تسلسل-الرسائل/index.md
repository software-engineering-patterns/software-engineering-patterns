---
title: تسلسل الرسائل
slug: تسلسل-الرسائل
category: enterprise-integration
kind: pattern
summary: أرسل حمولة منطقية كبيرة واحدة سلسلةً مرقمة من الرسائل يستطيع المستقبِل التعرف عليها، وترتيبها، وإعادة تجميعها.
aliases:
  - تسلسل الرسائل
  - مجموعة الرسائل
  - الرسالة المجزأة
  - Message Sequence
  - Message Group
  - Chunked Message
tags:
  - messaging
  - integration
  - large-payloads
  - ordering
related:
  - المُقسِّم
  - المُجمِّع
  - مُعيد-الترتيب
  - إيصال-الاستلام
  - معرّف-الارتباط
  - الرسالة
  - المستقبِل-متساوي-القوى
  - القافلة-المتسلسلة
---
# تسلسل الرسائل

## ملخص

يحمل تسلسل الرسائل قطعة بيانات منطقية واحدة عبر نظام مراسلة عدة رسائل مادية. وتحمل كل رسالة معرّف تسلسل تتشاركه المجموعة كلها، وموضعها داخل المجموعة، وإما العدد الإجمالي أو علامة نهاية. ويستخدم المستقبِل تلك الحقول الثلاثة لمعرفة متى لديه كل جزء، ووضعها بالترتيب، وإعادة بناء الحمولة الأصلية.

## أسماء أخرى

مجموعة الرسائل (المصطلح المستخدم في خصائص Java Message Service (JMS) وعدة وسطاء)، والرسالة المجزأة، والرسالة متعددة الأجزاء.

## الغرض

نقل بيانات أكبر من أن تتسع لرسالة واحدة، أو تدريجية بطبيعتها، مع إبقاء بيانات وصفية كافية على كل جزء حتى يستطيع المستقبِل معاملة الأجزاء وحدةً واحدة وكشف متى يكون شيء مفقودًا.

## المشكلة

افترض أن نظام مستودع ينشر لقطة مخزون ليلية إلى خدمة تسعير: 400,000 صف، نحو 60 ميغابايت بصيغة JSON. والوسيط الذي تستخدمه يحد الرسائل بنحو ميغابايت، وحتى حيث يكون الحد قابلًا للتهيئة، تجعل الرسائل الضخمة الوسطاء بطيئة، وتستهلك الذاكرة في كل قفزة، وتحوّل عثرة شبكة واحدة إلى إعادة إرسال كاملة.

الحركة البديهية تقطيع اللقطة إلى قطع من 200 صف وإرسال كلٍّ رسالةً مستقلة. فتتلقى خدمة التسعير الآن تدفقًا من الشظايا بلا فكرة عن أي ليلة تنتمي إليها، أو هل وصلت بالترتيب، أو هل لديها كلها. فإن أعادت التسعير حالما تصل الشظايا، قد تتصرف على نصف لقطة. وإن تداخلت لقطتا ليلتين لأن تشغيل الأمس تأخر، تختلط شظايا الاثنتين. وإن ضاعت الشظية 1,412 من 2,000 أو هبطت في [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/)، لا شيء يخبر المستقبِل أن ينتظر أو يستسلم.

تعامل أنظمة المراسلة عمدًا كل رسالة مستقلة، وهذا رائع للتوسع ورهيب للبيانات التي لا معنى لها إلا كاملة. تحتاج اصطلاحًا يستعيد «الكل» فوق رسائل مستقلة.

## السياق والقوى المؤثرة

- **حدود الحجم حقيقية.** تفرض الوسطاء، والطوابير، وبوابات HTTP كلها أحجام رسائل قصوى، ويتدهور الأداء قبل الحد الصارم بكثير.
- **الرسائل مستقلة افتراضيًا.** قد تسلّمها الوسطاء خارج الترتيب، أو إلى مستهلكين مختلفين، أو أكثر من مرة.
- **قد تكون البيانات الجزئية خطرة.** التصرف على 70 بالمئة من قائمة أسعار أو ملف رواتب كثيرًا ما يكون أسوأ من عدم التصرف على شيء منه.
- **يجب أن يعرف المستقبِل متى ينتهي.** بلا عدد أو علامة نهاية، «لا رسائل أخرى الآن» لا يمكن تمييزه عن «لا رسائل أخرى أبدًا».
- **ينبغي أن تكون إعادة الإرسال رخيصة.** فقدان جزء واحد ينبغي ألا يتطلب إعادة إرسال الحمولة كاملة.
- **للحالة كلفة.** يجب أن يخزّن المستقبِل الأجزاء مؤقتًا حتى تكتمل المجموعة، ما يعني ذاكرة، وتخزينًا، وتنظيف مجموعات لا تكتمل أبدًا.

## الحل

وسم كل رسالة في المجموعة بثلاث قطع من البيانات الوصفية، عادةً في الترويسات لا الجسم:

- **معرّف التسلسل**: قيمة فريدة يتشاركها كل جزء من حمولة منطقية واحدة، مثل UUID أو مفتاح عمل إضافة إلى طابع زمني للتشغيل.
- **الموضع**: فهرس الجزء داخل المجموعة (يبدأ من 0 أو من 1؛ اختر واحدًا ووثّقه).
- **الحجم أو مؤشر النهاية**: إما عدد الأجزاء الإجمالي على كل رسالة، أو علم على الرسالة الأخيرة يقول «هذه النهاية». والعدد الإجمالي أسهل في التعامل، لأن المستقبِل يستطيع فحص الاكتمال في أي لحظة؛ وعلم النهاية يتيح للمرسل البث دون معرفة الطول مسبقًا.

المشاركون:

- **المرسل**: يقطّع الحمولة إلى أجزاء، ويختم البيانات الوصفية للتسلسل، ويرسل كل جزء على القناة نفسها.
- **القناة**: تسلّم الأجزاء، ربما خارج الترتيب أو أكثر من مرة.
- **المستقبِل (معيد التجميع)**: يجمّع الأجزاء بمعرّف التسلسل، ويخزّنها بالموضع، ويتجاهل التكرارات، ويطلق الحمولة المعاد تجميعها حالما يكون كل موضع حاضرًا. ويفرض أيضًا موعدًا نهائيًا حتى لا تعيش المجموعات غير المكتملة إلى الأبد.

جانب المستقبِل [المُجمِّع](../المُجمِّع/) متخصص قاعدة اكتماله «كل المواضع من 0 إلى n-1 حاضرة». وإن وجب معالجة الحمولة بالترتيب لكن لا كاملة، يستطيع المستقبِل بدلًا من ذلك العمل [مُعيد الترتيب](../مُعيد-الترتيب/)، مطلقًا الأجزاء بالترتيب كلما سُدّت الفجوات.

## البنية

```mermaid
sequenceDiagram
    participant S as Sender
    participant C as Channel
    participant R as Reassembler
    participant H as Handler
    S->>C: part 0 of 3 (seq=snap-42)
    S->>C: part 2 of 3 (seq=snap-42)
    S->>C: part 1 of 3 (seq=snap-42)
    C->>R: part 0
    C->>R: part 2
    Note over R: buffer, wait for gap at position 1
    C->>R: part 1
    Note over R: all 3 positions present
    R->>H: reassembled payload
```

يصدر المرسل الأجزاء بالترتيب، لكن القناة قد تعيد ترتيبها. ويفهرس معيد التجميع مخزنه المؤقت بمعرّف التسلسل، ويضع كل جزء في موضعه، ولا يسلّم الحمولة الكاملة إلى معالج العمل إلا حين يتطابق العدد. وتذهب أجزاء معرّف تسلسل مختلف إلى مخزن مؤقت مختلف، فلا تستطيع التشغيلات المتداخلة تلويث بعضها.

## مثال

ينشر مستودع لقطة مخزونه قطعًا؛ وتعيد خدمة التسعير تجميعها. يختم المرسل الترويسات، ويعالج المستقبِل التكرارات، والوصول خارج الترتيب، وانتهاء صلاحية المجموعات غير المكتملة.

```typescript
import { randomUUID } from "node:crypto";

interface SequenceHeaders {
  sequenceId: string;
  position: number; // 0-based
  size: number;     // total parts in this sequence
}

interface Envelope<T> {
  headers: SequenceHeaders & { messageId: string; sentAt: string };
  body: T;
}

interface StockRow { sku: string; warehouse: string; onHand: number }

interface Publisher {
  publish(channel: string, message: Envelope<StockRow[]>): Promise<void>;
}

export async function publishSnapshot(
  publisher: Publisher,
  rows: StockRow[],
  chunkSize = 200,
): Promise<string> {
  const sequenceId = `snapshot-${new Date().toISOString().slice(0, 10)}-${randomUUID()}`;
  const size = Math.max(1, Math.ceil(rows.length / chunkSize));
  for (let position = 0; position < size; position++) {
    const body = rows.slice(position * chunkSize, (position + 1) * chunkSize);
    await publisher.publish("inventory.snapshots", {
      headers: { sequenceId, position, size, messageId: randomUUID(), sentAt: new Date().toISOString() },
      body,
    });
  }
  return sequenceId;
}
```

يحتفظ معيد التجميع بمخزن مؤقت واحد لكل تسلسل. وفي الإنتاج ستحفظ هذه الحالة في قاعدة بيانات أو مخزن مفتاح وقيمة حتى لا تفقد إعادة التشغيل التسلسلات المستلمة نصفيًا؛ والخريطة في الذاكرة تُبقي المثال قصيرًا.

```typescript
interface PartialSequence<T> {
  size: number;
  parts: Map<number, T>;
  firstSeenAt: number;
}

export class SequenceReassembler<T> {
  private readonly pending = new Map<string, PartialSequence<T>>();
  private readonly completed = new Set<string>(); // guards against late duplicates

  constructor(
    private readonly onComplete: (sequenceId: string, parts: T[]) => Promise<void>,
    private readonly onAbandoned: (sequenceId: string, received: number, size: number) => void,
    private readonly maxAgeMs = 15 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async accept(message: Envelope<T>): Promise<void> {
    const { sequenceId, position, size } = message.headers;
    if (this.completed.has(sequenceId)) return; // redelivery after completion
    if (!Number.isInteger(position) || position < 0 || position >= size) {
      throw new Error(`Invalid position ${position} for sequence ${sequenceId} of size ${size}`);
    }

    let seq = this.pending.get(sequenceId);
    if (!seq) {
      seq = { size, parts: new Map(), firstSeenAt: this.now() };
      this.pending.set(sequenceId, seq);
    } else if (seq.size !== size) {
      throw new Error(`Inconsistent size for sequence ${sequenceId}: ${seq.size} vs ${size}`);
    }

    if (!seq.parts.has(position)) seq.parts.set(position, message.body); // duplicates are ignored

    if (seq.parts.size === seq.size) {
      const ordered = Array.from({ length: seq.size }, (_, i) => seq.parts.get(i)!);
      this.pending.delete(sequenceId);
      this.completed.add(sequenceId);
      await this.onComplete(sequenceId, ordered);
    }
  }

  sweepExpired(): void {
    const cutoff = this.now() - this.maxAgeMs;
    for (const [id, seq] of this.pending) {
      if (seq.firstSeenAt < cutoff) {
        this.pending.delete(id);
        this.onAbandoned(id, seq.parts.size, seq.size);
      }
    }
  }
}

// Usage in the pricing service
const reassembler = new SequenceReassembler<StockRow[]>(
  async (sequenceId, chunks) => {
    const rows = chunks.flat();
    await repriceFromSnapshot(rows); // runs only on a complete snapshot
    console.info(`Repriced from ${sequenceId}: ${rows.length} rows`);
  },
  (sequenceId, received, size) =>
    console.error(`Abandoned ${sequenceId}: ${received}/${size} parts after timeout`),
);

setInterval(() => reassembler.sweepExpired(), 60_000);
subscribe("inventory.snapshots", (message: Envelope<StockRow[]>) => reassembler.accept(message));

declare function repriceFromSnapshot(rows: StockRow[]): Promise<void>;
declare function subscribe<T>(channel: string, handler: (message: T) => Promise<void>): void;
```

ثلاثة تفاصيل مهمة. يسافر الحجم على كل جزء، فيستطيع المستقبِل الحكم على الاكتمال بغض النظر عن أي جزء يصل أولًا. وتُسقط الأجزاء المكررة بالموضع، ما يجعل إعادة التسليم غير ضارة (الفكرة نفسها في [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/)). ويحوّل الكانس «جزء لم يصل أبدًا» إلى حدث صريح مسجّل بدلًا من تسرب ذاكرة صامت.

## متى تستخدمه

- حين تتجاوز حمولة حد حجم رسائل الوسيط، أو تكون كبيرة بما يكفي لإيذاء الإنتاجية، ولا تستطيع أو لا تريد تخزينها في مكان آخر.
- حين تُنتج البيانات تدريجيًا (نتيجة استعلام طويلة، أو ملف يُقرأ كتلًا) وتريد بدء الإرسال قبل اكتمالها.
- حين يجب أن يتصرف المستقبِل على مجموعة كاملة فقط، مثل قائمة أسعار كاملة، أو دفعة رواتب، أو ملف تسوية كامل.
- حين تحتاج إعادة إرسال جزئية رخيصة: فقدان قطعة واحدة ينبغي أن يكلف قطعة واحدة.
- حين تشكّل عدة رسائل مجموعة منطقية يجب أن يعالجها مستهلك واحد بالترتيب، ويدعم وسيطك دلالات المجموعات أو الجلسات.

## متى لا تستخدمه

- حين تستطيع الحمولة العيش في تخزين الكتل والسفر مرجعًا. فـ[إيصال الاستلام](../إيصال-الاستلام/) عادةً أبسط من التقطيع وإعادة التجميع.
- حين تكون للأجزاء معنى بذاتها. فإن أمكن معالجة كل سطر طلب باستقلال، استخدم [المُقسِّم](../المُقسِّم/) ودع كل رسالة قائمة بذاتها، بلا خطوة إعادة تجميع.
- حين تكون البيانات تدفقًا مستمرًا بلا نهاية طبيعية. فعاملها تدفق أحداث، لا تسلسلًا تنتظر اكتماله.
- حين يتوسع المستهلكون [المستهلكون المتنافسون](../المستهلكون-المتنافسون/) بلا ألفة مجموعات، ولا مخزن مشترك لديك للتسلسلات الجزئية. فستتبعثر الأجزاء عبر نسخ لا ترى مخازن بعضها المؤقتة.
- حين لا يستطيع المستقبِل تحمّل حفظ الحالة، مثل دالة عديمة الحالة بحدود ذاكرة ضيقة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعمل ضمن حدود حجم الوسيط بلا تخزين خارجي | يجب أن يحفظ المستقبِل الحالة للتسلسلات الجزئية |
| يمكن إعادة إرسال الأجزاء المفقودة أو المخفقة فرديًا | يتطلب سياسة مهلة ومعالجة للمجموعات غير المكتملة |
| يستطيع المستقبِل التحقق من الاكتمال قبل التصرف | من السهل أن يخطئ منطق الترتيب والاكتمال بطرق دقيقة |
| يستطيع المرسل بث البيانات قبل معرفة حجمها الكامل (بعلامة نهاية) | علامة النهاية وحدها تجعل كشف الفجوات أصعب من العدد الإجمالي |
| تستطيع دلالات المجموعات في الوسطاء توجيه كل الأجزاء إلى مستهلك واحد | تقلل ألفة المجموعات توازي المستهلكين المتنافسين |

التوتر المحوري بين إبقاء الرسائل صغيرة وإبقاء البيانات كاملة. كل قطعة تضيفها رسالة أخرى قد تتأخر، أو تتكرر، أو تضيع، ويدفع المستقبِل ثمن ذلك حالةً ومهلًا. فإن كان السبب الوحيد للتقطيع الحجم، يفوز إيصال المطالبة عادةً. والجأ إلى تسلسل الرسائل حين تُنتج البيانات فعلًا أجزاءً، أو حين لا يكون التخزين خارج نظام المراسلة خيارًا، أو حين تحتاج الوسيط ليُبقي مجموعة معًا.

## ملاحظات التنفيذ

- **فضّل العدد الإجمالي على علم النهاية.** مع علم النهاية وحده، لا يعرف المستقبِل الإجمالي إلا بعد وصول الجزء الأخير، ويجب أن يواصل الانتظار إن وصل مبكرًا. وإن كنت تبث ولا تستطيع معرفة العدد مقدمًا، أرسل علم النهاية مع الموضع الأخير حتى يستطيع المستقبِل فحص الفجوات مع ذلك.
- **اجعل معرّف التسلسل فريدًا لكل تشغيل.** «inventory-snapshot» ليس معرّفًا؛ و«inventory-snapshot-2026-12-11-<uuid>» معرّف. والمعرّفات المعاد استخدامها تدمج التشغيلات.
- **احفظ الحالة الجزئية.** إن أعاد المستقبِل التشغيل، يفقد المخزن المؤقت في الذاكرة كل تسلسل جزئي. خزّن الأجزاء في جدول قاعدة بيانات مفهرس بالتسلسل والموضع، أو استخدم ميزات الوسيط التي تُبقي المجموعات سليمة.
- **قرّر ما يعنيه التسلسل غير المكتمل.** تخلَّ وأنذر، أو اطلب من المرسل إعادة إرسال المواضع المفقودة، أو عالج ما لديك وعلّمه جزئيًا. واكتب الخيار.
- **استخدم دعم المجموعات في الوسيط حيث يوجد.** الوسطاء التي توجّه كل الرسائل ذات مفتاح المجموعة نفسه إلى مستهلك واحد تزيل مشكلة التخزين المؤقت عبر النسخ، بكلفة التوازي.
- **تحقق من الاتساق.** ارفض جزءًا يختلف حجمه عن الأجزاء المستلمة مسبقًا؛ فهذا يعني عادةً أن تشغيلين يتشاركان معرّفًا.
- **اختبر بأجزاء مخلوطة، ومكررة، ومفقودة.** يلتقط اختبار قائم على الخصائص يبدّل ترتيب التسليم أغلب علل إعادة التجميع.

## استخدامات معروفة

- تعرّف مواصفة JMS الخاصيتين الاختياريتين `JMSXGroupID` و`JMSXGroupSeq` لتعريف مجموعة رسائل وموضع رسالة فيها، وتستخدم وسطاء مثل Apache ActiveMQ معرّف المجموعة لإرسال كل رسائل مجموعة إلى المستهلك نفسه.
- تجمّع جلسات Azure Service Bus الرسائل المترابطة تحت معرّف جلسة وتسلّمها بالترتيب إلى مستقبِل واحد.
- تستخدم طوابير Amazon SQS FIFO معرّف مجموعة رسائل لإبقاء الرسائل في مجموعة مرتبة ومعالجة واحدة تلو الأخرى.
- يضبط Apache Camel وSpring Integration كلاهما ترويسات تسلسل عند تقسيم رسالة (مثل خاصيتي التبادل `CamelSplitIndex` و`CamelSplitSize` في Camel، وترويستي `sequenceNumber` و`sequenceSize` في Spring Integration) حتى يستطيع مجمّع لاحق إعادة تجميع المجموعة.
- تستخدم بروتوكولات الشبكة الفكرة نفسها على مستوى أدنى: يحمل [تجزئة IP](https://en.wikipedia.org/wiki/IP_fragmentation) معرّفًا، وإزاحة، وعلم مزيد من الشظايا، ويرقّم TCP كل بايت حتى يستطيع المستقبِل إعادة الترتيب وكشف الفجوات.

## أنماط ذات صلة

- [المُقسِّم](../المُقسِّم/): يكسر رسالة مركبة إلى رسائل مستقلة؛ ويكسر التسلسل حمولة واحدة إلى أجزاء معتمدة.
- [المُجمِّع](../المُجمِّع/): النمط العام لدمج الرسائل المترابطة؛ ومعيد تجميع التسلسل مجمّع بقاعدة اكتمال موضعية.
- [مُعيد الترتيب](../مُعيد-الترتيب/): يستعيد الترتيب لتدفق دون أن ينتظر بالضرورة المجموعة كاملة.
- [إيصال الاستلام](../إيصال-الاستلام/): البديل المعتاد للحمولات الكبيرة، يخزّن البيانات ويرسل مرجعًا.
- [معرّف الارتباط](../معرّف-الارتباط/): يربط ردًا بطلبه؛ ويؤدي معرّف التسلسل دور ربط مشابهًا للأجزاء.
- [الرسالة](../الرسالة/): الوحدة التي ينشر التسلسل حمولة واحدة عبرها.
- [المستقبِل متساوي القوى](../المستقبِل-متساوي-القوى/): يجعل الأجزاء المعاد تسليمها غير ضارة.
- [القافلة المتسلسلة](../القافلة-المتسلسلة/): يعالج الرسائل المترابطة بالترتيب مع التوسع عبر المجموعات غير المترابطة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> الكتاب الذي يسمّي النمط.
- Gregor Hohpe، «Message Sequence»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSequence.html>
- Gregor Hohpe، «Aggregator»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Aggregator.html>
- مواصفة Jakarta Messaging 3.1، Eclipse Foundation. تعرّف خاصيتي `JMSXGroupID` و`JMSXGroupSeq`. <https://jakarta.ee/specifications/messaging/3.1/>
- Microsoft، «Message sessions»، توثيق Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- Amazon Web Services، «Amazon SQS FIFO queues»، دليل مطوري Amazon SQS. <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/FIFO-queues.html>
- Microsoft، «Sequential Convoy pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017. يغطي الفصل 11 الترتيب والتقسيم في وسطاء الرسائل.
- ويكيبيديا، «Enterprise Integration Patterns». <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
