---
title: الساعة المنطقية الهجينة
slug: الساعة-المنطقية-الهجينة
category: distributed-systems
kind: pattern
summary: اجمع الساعة الفيزيائية لعقدة مع عدّاد بأسلوب Lamport حتى تبقى الطوابع الزمنية قريبة من وقت الساعة، ولا ترجع أبدًا، وتظل ترتّب السبب قبل النتيجة عبر العقد.
aliases:
  - الساعة المنطقية الهجينة
  - الساعة الهجينة
  - الوقت الهجين
  - Hybrid Logical Clock
  - HLC
  - Hybrid clock
  - Hybrid time
tags:
  - logical-time
  - causality
  - multiversion-concurrency-control
  - distributed-systems
related:
  - ساعة-لامبورت
  - الانتظار-المقيّد-بالساعة
  - القيمة-ذات-الإصدار
  - متجه-الإصدارات
  - ساعة-الجيل
  - القراءة-من-الأتباع
  - السجل-المنسوخ
---
# الساعة المنطقية الهجينة

## ملخص

تنتج الساعة المنطقية الهجينة (HLC) طوابع زمنية من جزأين: أكبر وقت فيزيائي رأته العقدة، وعدّاد صغير يكسر التعادلات. تتصرف مثل [ساعة لامبورت](../ساعة-لامبورت/)، فتحصل النتيجة دائمًا على طابع زمني أكبر من سببها، لكن طوابعها الزمنية تبقى أيضًا ضمن خطأ مزامنة الساعات عن الوقت الحقيقي. فتحصل على طوابع زمنية تستطيع فرزها، تحترم السببية، وتستطيع مع ذلك قراءتها «نحو 14:03:07 UTC».

## أسماء أخرى

HLC، والساعة الهجينة (Hybrid clock، اسم Joshi)، والوقت الهجين (hybrid time). وقد قدّم Kulkarni وزملاؤه الخوارزمية عام 2014 تحت عنوان «Logical Physical Clocks».

## الغرض

إعطاء كل حدث طابعًا زمنيًا مضغوطًا رتيبًا يحترم السببية مثل ساعة منطقية ويقارب وقت الساعة مثل ساعة فيزيائية، حتى تستطيع القيمة نفسها إصدار البيانات، وترتيب الأحداث، والإجابة على استعلامات الوقت «اعتبارًا من».

## المشكلة

يعمل دفتر مدفوعات في منطقتين. تختم نسخة قاعدة البيانات المتماثلة في كل منطقة إدخالات الدفتر حتى تستطيع خدمة قراءات لقطات متسقة، عماد [التحكم في التزامن متعدد الإصدارات](https://en.wikipedia.org/wiki/Multiversion_concurrency_control): «اعرض رصيد هذا الحساب اعتبارًا من 15:00». ويريد قسم المالية أيضًا تقارير نهاية اليوم حسب وقت الساعة.

تجرب طوابع الساعة الجدارية أولًا. ساعة المنطقة B متأخرة 40 ملّي ثانية عن ساعة المنطقة A. يودع عميل 100 دولار في المنطقة A، مختومة 15:00:00.010. ويُنسخ الإيداع إلى المنطقة B، حيث تُختم عملية سحب 80 دولارًا تعتمد عليه 14:59:59.995 بساعة B المتأخرة. والآن تُظهر لقطة «اعتبارًا من 15:00:00.000» السحب بلا الإيداع، فيبدو الحساب مكشوفًا. والأسوأ، حين يُرجع NTP ساعة B خطوة إلى الخلف، قد تحصل كتابتان متتاليتان على B على طوابع زمنية متناقصة.

تجرب ساعة Lamport بعد ذلك. تُصلح السببية، لكن الطوابع الزمنية عدّادات مجردة. عدّاد المنطقة A عند 8,412,331 وعدّاد B عند 2,190,004؛ ولا يعني أيٌّ منهما شيئًا لفريق المالية، ولا يمكن ترجمة «اعتبارًا من 15:00» إلى قيمة عدّاد.

تحتاج الخاصيتين في طابع زمني واحد.

## السياق والقوى المؤثرة

- **يجب احترام السببية.** إن اعتمدت كتابة على أخرى، يجب أن يكون طابعها الزمني أكبر، أيًّا كان ما تقوله ساعات العتاد.
- **ينبغي أن تعني الطوابع الزمنية شيئًا.** قراءات اللقطات، ومدة الحياة، ومسارات التدقيق، والتصحيح كلها تريد طابعًا زمنيًا قريبًا من الوقت الحقيقي.
- **الساعات متزامنة بشكل فضفاض فقط.** يُبقي [NTP](https://en.wikipedia.org/wiki/Network_Time_Protocol) الانحراف ضمن ملّي ثوانٍ في يوم جيد وأكثر بكثير في يوم سيئ. والعتاد المتخصص مثل الساعات الذرية غير متاح لأغلب الفرق.
- **يجب أن تتسع الطوابع الزمنية في صيغة التخزين.** عدد صحيح واحد بـ64 بت مثالي للمفاتيح والفهارس.
- **الرتابة مطلوبة محليًا.** يجب ألا تصدر عقدة أبدًا طابعًا زمنيًا أدنى مما أصدرته مسبقًا، حتى لو أُرجعت ساعتها خطوة.
- **الساعات المعطوبة موجودة.** يجب ألا تجرّ عقدة واحدة بساعة متقدمة ساعة كاملة طوابع العنقود كله إلى المستقبل.

## الحل

تحتفظ كل عقدة بآخر طابع زمني أصدرته، زوج `(wallTime, logical)`. و`wallTime` أكبر وقت فيزيائي رصدته العقدة، من ساعتها أو من الرسائل. و`logical` يعدّ الأحداث التي تتشارك `wallTime` نفسه.

لحدث محلي أو حدث إرسال، اقرأ الساعة الفيزيائية `pt`:

- إن كان `pt` أكبر من `wallTime`، اضبط `wallTime = pt` و`logical = 0`.
- وإلا، أبقِ `wallTime` وزِد `logical`. هكذا تبقى الساعة رتيبة حين يتوقف الوقت الفيزيائي أو يرجع إلى الخلف.

لحدث تلقٍّ يحمل `(remoteWall, remoteLogical)`، اضبط `wallTime` على الأقصى بين `wallTime` المحلي، و`remoteWall`، و`pt`. ثم اضبط `logical` حسب أيها قدّم الأقصى: واحد أكثر من الأكبر بين العدّادات المطابقة، أو صفر إن تقدم الوقت الفيزيائي وحده.

قارن الطوابع الزمنية بـ`wallTime` أولًا و`logical` ثانيًا. ويثبت Kulkarni وزملاؤه أن `wallTime` لا ينجرف أبدًا عن الوقت الفيزيائي الحقيقي بأكثر من حد مزامنة الساعات، وأن العدّاد يبقى صغيرًا. وهذا يجعل الزوج يتسع في 64 بت: 48 بت من الملّي ثواني و16 بت من العدّاد.

المشاركون:

- **الساعة الفيزيائية**: ساعة العقدة الجدارية العادية، متزامنة بـNTP أو ما شابه.
- **الساعة الهجينة**: الحالة لكل عقدة وقاعدتا التحديث.
- **الطابع الزمني الهجين**: الزوج `(wallTime, logical)`، كثيرًا ما يُحزم في عدد صحيح واحد.
- **الإزاحة القصوى**: حد مهيأ على انحراف الساعات؛ والطابع الزمني البعيد بعيد جدًا في المستقبل يُرفض بدلًا من تبنيه.

HLC ليست علاجًا لعدم اليقين. فالحدثان غير المترابطين سببيًا على عقدتين مختلفتين لا يزالان مرتبين بساعاتهما الفيزيائية غير المثالية. والأنظمة التي تحتاج الاتساق الخارجي (إن ثُبّتت المعاملة T1 قبل أن تبدأ T2 في الوقت الحقيقي، فطابع T1 الزمني أدنى) تضيف فاصل عدم يقين أو [الانتظار المقيّد بالساعة](../الانتظار-المقيّد-بالساعة/) فوق HLC.

## البنية

```mermaid
sequenceDiagram
    participant A as Region A (clock 15:00:00.010)
    participant B as Region B (clock 14:59:59.970)
    Note over A: deposit stamped (15:00:00.010, 0)
    A->>B: replicate deposit (15:00:00.010, 0)
    Note over B: wallTime = max(own, remote, pt) = 15:00:00.010
    Note over B: logical = remote + 1 = 1
    Note over B: withdrawal stamped (15:00:00.010, 2)
    B->>A: replicate withdrawal (15:00:00.010, 2)
    Note over A,B: snapshot at 15:00:00.000 shows neither; at 15:00:00.011 shows both
```

ساعة المنطقة B الفيزيائية متأخرة، لكن تلقي الإيداع يسحب `wallTime` لدى B إلى الأمام إلى قيمة A. ويحصل حدث B المحلي التالي، السحب، على `wallTime` نفسه وعدّاد أكبر، فيُرتَّب بعد الإيداع. وحالما تتجاوز ساعة B الفيزيائية 15:00:00.010، تعود طوابعها الزمنية إلى تتبع ساعتها بعدّاد صفري.

## مثال

الساعة صنف صغير بساعة فيزيائية قابلة للحقن وحارس انحراف.

```typescript
export interface HybridTimestamp {
  readonly wallTime: number; // milliseconds since the Unix epoch
  readonly logical: number;
}

export function compareHlc(a: HybridTimestamp, b: HybridTimestamp): number {
  return a.wallTime !== b.wallTime ? a.wallTime - b.wallTime : a.logical - b.logical;
}

const LOGICAL_BITS = 16n;
const MAX_LOGICAL = (1 << 16) - 1;

/** Packs into a sortable 64-bit value: 48 bits of milliseconds, 16 bits of counter. */
export function encodeHlc(ts: HybridTimestamp): bigint {
  if (ts.logical > MAX_LOGICAL) throw new RangeError("logical counter overflow");
  return (BigInt(ts.wallTime) << LOGICAL_BITS) | BigInt(ts.logical);
}

export function decodeHlc(value: bigint): HybridTimestamp {
  return { wallTime: Number(value >> LOGICAL_BITS), logical: Number(value & BigInt(MAX_LOGICAL)) };
}

export class ClockSkewError extends Error {
  constructor(readonly remote: HybridTimestamp, readonly localPhysical: number) {
    super(`remote timestamp is ${remote.wallTime - localPhysical} ms ahead of local clock`);
    this.name = "ClockSkewError";
  }
}

export class HybridLogicalClock {
  private last: HybridTimestamp = { wallTime: 0, logical: 0 };

  constructor(
    private readonly maxOffsetMs: number,
    private readonly physicalNow: () => number = Date.now,
  ) {}

  /** Timestamp for a local event or an outgoing message. */
  now(): HybridTimestamp {
    const pt = this.physicalNow();
    this.last =
      pt > this.last.wallTime
        ? { wallTime: pt, logical: 0 }
        : { wallTime: this.last.wallTime, logical: this.last.logical + 1 };
    return this.last;
  }

  /** Timestamp for an event caused by a message stamped elsewhere. */
  update(remote: HybridTimestamp): HybridTimestamp {
    const pt = this.physicalNow();
    if (remote.wallTime - pt > this.maxOffsetMs) throw new ClockSkewError(remote, pt);

    const local = this.last;
    const wallTime = Math.max(local.wallTime, remote.wallTime, pt);
    let logical: number;
    if (wallTime === local.wallTime && wallTime === remote.wallTime) {
      logical = Math.max(local.logical, remote.logical) + 1;
    } else if (wallTime === local.wallTime) {
      logical = local.logical + 1;
    } else if (wallTime === remote.wallTime) {
      logical = remote.logical + 1;
    } else {
      logical = 0;
    }
    this.last = { wallTime, logical };
    return this.last;
  }
}
```

تستخدم نسخة الدفتر المتماثلة طوابع HLC الزمنية إصداراتٍ للإدخالات، وتتبنى الطوابع الزمنية من الإدخالات المنسوخة، وتجيب على استعلامات «الرصيد اعتبارًا من» بأوقات الساعة.

```typescript
interface LedgerEntry {
  entryId: string;
  accountId: string;
  amountCents: number; // positive for credits, negative for debits
  stamp: HybridTimestamp;
}

export class LedgerReplica {
  private readonly entries: LedgerEntry[] = [];

  constructor(readonly region: string, private readonly clock: HybridLogicalClock) {}

  post(accountId: string, amountCents: number): LedgerEntry {
    const entry = { entryId: crypto.randomUUID(), accountId, amountCents, stamp: this.clock.now() };
    this.entries.push(entry);
    return entry;
  }

  applyReplicated(entry: LedgerEntry): void {
    this.clock.update(entry.stamp); // pulls our clock past the cause
    this.entries.push(entry);
  }

  balanceAsOf(accountId: string, wallTimeMs: number): number {
    const cutoff: HybridTimestamp = { wallTime: wallTimeMs, logical: MAX_LOGICAL };
    return this.entries
      .filter((e) => e.accountId === accountId && compareHlc(e.stamp, cutoff) <= 0)
      .reduce((sum, e) => sum + e.amountCents, 0);
  }
}

// Region B's clock runs 40 ms behind region A's.
const base = Date.parse("2026-03-02T15:00:00.010Z");
const regionA = new LedgerReplica("eu-west", new HybridLogicalClock(500, () => base));
const regionB = new LedgerReplica("us-east", new HybridLogicalClock(500, () => base - 40));

const deposit = regionA.post("acct-118", 10_000);
regionB.applyReplicated(deposit);
const withdrawal = regionB.post("acct-118", -8_000);
regionA.applyReplicated(withdrawal);

console.log(compareHlc(deposit.stamp, withdrawal.stamp) < 0);                 // true
console.log(regionB.balanceAsOf("acct-118", Date.parse("2026-03-02T15:00:00.011Z"))); // 2000
console.log(encodeHlc(withdrawal.stamp).toString(16)); // sortable key for storage
```

يُرتَّب السحب بعد الإيداع مع أن ساعة المنطقة B الفيزيائية تقول إنه حدث أبكر، وتعطي كل نسخة متماثلة الإجابة نفسها لأي وقت «اعتبارًا من». ويحوّل حارس `maxOffsetMs` ساعة خاطئة جدًا إلى خطأ مرئي بدلًا من تضخم صامت في الطوابع الزمنية؛ فـCockroachDB، مثلًا، يوقف عقدة ساعتها بعيدة جدًا عن تزامن باقي العنقود.

## متى تستخدمه

- حين تُصدر البيانات بطوابع زمنية لقراءات اللقطات أو MVCC وتحتاج أن تحترم الإصدارات السببية عبر العقد.
- حين يستعلم المستخدمون أو الأنظمة اللاحقة بوقت الساعة («اعتبارًا من»، ومدة الحياة، والاحتفاظ) وتحتاج أيضًا ترتيبًا سببيًا صحيحًا.
- حين تريد طابعًا زمنيًا واحدًا بـ64 بت قابلًا للفرز يعمل مفتاحَ قاعدة بيانات، وترتيبَ أحداث، وحقلَ سجل يستطيع البشر قراءته.
- حين تكون ساعاتك متزامنة بـNTP أو خدمة وقت سحابية، بحد انحراف تستطيع مراقبته، لكن بلا عتاد وقت متخصص.
- حين تدمج أحداثًا من خدمات كثيرة وتريد ترتيبًا سببيًا وموضعًا تقريبيًا في الوقت الحقيقي معًا.

## متى لا تستخدمه

- حين تحتاج كشف التحديثات المتزامنة والاحتفاظ بكليهما. فـHLC ترتّبها اعتباطيًا، كما تفعل ساعات Lamport؛ استخدم [متجه الإصدارات](../متجه-الإصدارات/).
- حين تحتاج اتساقًا خارجيًا صارمًا لمعاملات لا تتواصل. فـHLC وحدها لا تكفي؛ أضف معالجة عدم اليقين أو [الانتظار المقيّد بالساعة](../الانتظار-المقيّد-بالساعة/).
- حين لا تستطيع حد انحراف الساعات إطلاقًا، مثلًا على أجهزة المستخدمين بساعات تعسفية. فجزء `wallTime` حينها لا يعني الكثير، وساعة Lamport خالصة أصدق.
- حين لا يهمك معنى وقت الساعة. فـ[ساعة لامبورت](../ساعة-لامبورت/) عادية أبسط وأصغر.
- حين يعيّن قائد واحد مسبقًا كل إصدار، كما في [السجل المنسوخ](../السجل-المنسوخ/)؛ ففهرسه هو الترتيب.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تحترم السببية مثل ساعة Lamport | لا تزال تعتمد على ساعات فيزيائية متزامنة بشكل معقول |
| الطوابع الزمنية قريبة من الوقت الحقيقي وقابلة للقراءة تواريخَ | تُرتَّب الأحداث المتزامنة بساعات منحرفة، لا بالحقيقة |
| رتيبة حتى حين ترجع الساعة الفيزيائية خطوة | تسحب عقدة بساعة سريعة الأخريات إلى الأمام حتى يلحق الوقت الحقيقي |
| تتسع في 64 بت؛ قابلة للاستخدام مفتاحَ فرز وإصدارَ MVCC | تتطلب إزاحة قصوى مهيأة ومراقبة لفرضها |
| لا عتاد خاص مطلوب | لا تعطي الاتساق الخارجي وحدها |

التوتر المحوري بين مدى ثقتك بالساعات الفيزيائية ومدى ما تحتاجه من الطوابع الزمنية. تثق HLC بالساعات بما يكفي فقط لإبقاء الطوابع الزمنية ذات معنى، ولا تثق بها أبدًا إلى حد أن تستطيع ساعة متأخرة إعادة ترتيب السبب والنتيجة. والثمن أن الصحة للأحداث غير المترابطة لا تزال تقوم على حد انحراف. يزيل Spanner ذلك الاعتماد بانتظار انقضاء فاصل عدم يقين مدعوم بالعتاد؛ أما الأنظمة القائمة على HLC فتجعل الحد صريحًا، وتراقبه، وتعالج القراءات الواقعة داخله بإعادات المحاولة أو إعادات تشغيل عدم اليقين. اختر HLC حين يكون الانحراف المحدود افتراضًا تستطيع الدفاع عنه ومراقبته.

## ملاحظات التنفيذ

- **احفظ آخر طابع زمني أو احدّه عند إعادة التشغيل.** بعد انهيار، إما أعد تحميل آخر `wallTime` صادر أو انتظر حتى تتجاوزه الساعة الفيزيائية، فلا تصدر العقدة أبدًا طابعًا زمنيًا أدنى.
- **افرض الإزاحة القصوى.** ارفض أو اعزل الرسائل التي طابعها الزمني متقدم كثيرًا، ونبّه على العقد التي تنجرف ساعاتها. وإلا تجرّ ساعة سيئة واحدة كل عقدة إلى الأمام.
- **احزم باتساق.** اختر تقسيم البتات مرة واحدة (مثلًا 48 بت من الملّي ثواني و16 بت من العدّاد) وعامل فيضان العدّاد مؤشرَ علة.
- **مرّر الطوابع الزمنية عبر كل رسالة،** بما فيها استجابات العملاء، حتى يستطيع العملاء حمل السببية عبر العقد كما مع ساعات Lamport.
- **استخدم مصدر وقت مخصصًا في الاختبارات.** احقن الساعة الفيزيائية كما في المثال؛ وحاكِ الانحراف، والخطوات إلى الخلف، وعقدة بساعة متقدمة ساعة كاملة.
- **عدم يقين القراءة.** حين ترى قراءة عند الطابع الزمني `t` قيمة مختومة فوق `t` بقليل لكن ضمن الإزاحة القصوى، لا تستطيع معرفة إن كانت حدثت قبل القراءة في الوقت الحقيقي. ويعيد CockroachDB تشغيل قراءات كهذه عند طابع زمني أعلى.

## استخدامات معروفة

- يستخدم CockroachDB طوابع HLC الزمنية لإصدارات MVCC وترتيب المعاملات، بإزاحة ساعة قصوى مهيأة.
- يستخدم YugabyteDB الساعات المنطقية الهجينة لمعاملاته الموزعة وMVCC.
- وقت العنقود في MongoDB، المستخدم لجلسات الاتساق السببي منذ الإصدار 3.6، ساعة منطقية هجينة وصفها Tyulenev وزملاؤه.
- يصف فهرس Joshi ساعة هجينة لإصدار القيم في مخزن مفاتيح وقيم، بناءً على ساعات Lamport.

## أنماط ذات صلة

- [ساعة لامبورت](../ساعة-لامبورت/): السلف المنطقي الخالص؛ وتضيف HLC إليه الوقت الفيزيائي.
- [الانتظار المقيّد بالساعة](../الانتظار-المقيّد-بالساعة/): ينتظر انقضاء عدم يقين الساعة لإعطاء الاتساق الخارجي، كثيرًا فوق طوابع HLC الزمنية.
- [القيمة ذات الإصدار](../القيمة-ذات-الإصدار/): تخزّن القيم تحت إصدارات؛ وطوابع HLC الزمنية صيغة إصدار شائعة.
- [متجه الإصدارات](../متجه-الإصدارات/): يتتبع التاريخ لكل عقدة لكشف التزامن، وهو ما لا تستطيعه HLC.
- [ساعة الجيل](../ساعة-الجيل/): ترتّب فترات القيادة بدلًا من الأحداث المنفردة.
- [القراءة من الأتباع](../القراءة-من-الأتباع/): خدمة القراءات من التابعين عند طابع HLC زمني آمن طريقة شائعة لاستخدام الساعة.
- [السجل المنسوخ](../السجل-المنسوخ/): مصدر بديل للترتيب الكلي حين يسلسل قائد واحد الكتابات.

## المراجع وقراءات إضافية

- Sandeep S. Kulkarni وMurat Demirbas وDeepak Madappa وBharadwaj Avva وMarcelo Leone، «Logical Physical Clocks»، Proceedings of the 18th International Conference on Principles of Distributed Systems (OPODIS)، Springer، 2014. نسخة موسعة بوصفها تقريرًا تقنيًا من University at Buffalo: <https://cse.buffalo.edu/tech-reports/2014-04.pdf>
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. فصل «Hybrid Clock». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «Hybrid Clock»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/hybrid-clock.html>
- Leslie Lamport، «Time, Clocks, and the Ordering of Events in a Distributed System»، *Communications of the ACM* 21(7)، 1978. <https://lamport.azurewebsites.net/pubs/time-clocks.pdf>
- Spencer Kimball وIrfan Sharif، «Living without atomic clocks: Where CockroachDB and Spanner diverge»، مدونة Cockroach Labs. <https://www.cockroachlabs.com/blog/living-without-atomic-clocks/>
- James C. Corbett وزملاؤه، «Spanner: Google's Globally-Distributed Database»، OSDI، 2012. <https://research.google/pubs/spanner-googles-globally-distributed-database-2/>
- Misha Tyulenev وزملاؤه، «Implementation of Cluster-wide Logical Clock and Causal Consistency in MongoDB»، Proceedings of the ACM SIGMOD International Conference on Management of Data، 2019.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 8، «Unreliable Clocks». <https://dataintensive.net/>
- ويكيبيديا، «Clock synchronization». <https://en.wikipedia.org/wiki/Clock_synchronization>
