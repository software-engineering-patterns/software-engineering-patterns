---
title: ساعة لامبورت
slug: ساعة-لامبورت
category: distributed-systems
kind: pattern
summary: رتّب الأحداث عبر العقد بعدّاد منطقي تزيده كل عقدة مع كل حدث وتقدّمه إلى ما بعد أي قيمة أكبر تتلقاها، فتحصل الأسباب دائمًا على طوابع زمنية أصغر من نتائجها.
aliases:
  - ساعة لامبورت
  - طابع لامبورت الزمني
  - الساعة المنطقية
  - Lamport Clock
  - Lamport timestamp
  - Logical clock
tags:
  - logical-time
  - causality
  - ordering
  - distributed-systems
related:
  - الساعة-المنطقية-الهجينة
  - متجه-الإصدارات
  - ساعة-الجيل
  - القيمة-ذات-الإصدار
  - السجل-المنسوخ
  - النصاب
  - النسخ-المتماثل-دون-قائد
---
# ساعة لامبورت

## ملخص

ساعة Lamport عدّاد صحيح تحتفظ به كل عقدة. تزيده العقدة مع كل حدث محلي، وترسله مع كل رسالة، وعند تلقي رسالة تضبط عدّادها على واحد أكثر من الأكبر بين قيمتها والقيمة المتلقاة. والطوابع الزمنية الناتجة تحترم السببية: إن كان حدث قادرًا على التأثير في آخر، يحصل الأول على الرقم الأصغر. واكسر التعادلات بمعرّف العقدة فتحصل على [ترتيب كلي](https://en.wikipedia.org/wiki/Total_order) لكل الأحداث تتفق عليه كل عقدة، دون الوثوق بأي ساعة فيزيائية.

## أسماء أخرى

طابع Lamport الزمني (Lamport timestamp)، والساعة المنطقية العددية (scalar logical clock). و«الساعة المنطقية» المصطلح العام لأي ساعة تعدّ الأحداث بدلًا من الثواني؛ وقد قدّمت ورقة Lamport عام 1978 الفكرة.

## الغرض

إعطاء كل حدث في نظام موزع طابعًا زمنيًا متسقًا مع السبب والنتيجة، باستخدام العدّادات والرسائل التي يرسلها النظام أصلًا فقط.

## المشكلة

تأمّل خدمة طلبات تعمل على خادمين خلف موازن حمل، يخزّن كلٌّ منهما حالة الطلبات في نسخته المتماثلة. يعلّم موظف دعم عملاء الطلب 7731 «معلّقًا» ويهبط الطلب على الخادم 1. وبعد ثانية، ينقر الموظف «إطلاق»، فيرسل موازن الحمل ذلك الطلب إلى الخادم 2. وأثناء النسخ، يعرف الخادمان بالتحديثين كليهما. أيهما يفوز؟

إن ختم كل خادم الكتابات بساعته الجدارية، تتوقف الإجابة على [مزامنة الساعات](https://en.wikipedia.org/wiki/Clock_synchronization). ساعة الخادم 2 متأخرة 400 ملّي ثانية عن ساعة الخادم 1، فيحصل «إطلاق» على طابع زمني أبكر من «معلّق»، ويستنتج النظام أن الطلب ينبغي أن يبقى معلّقًا. لقد شاهد الموظف الإطلاق يحدث ويراه الآن ملغى. لم يضع شيء أثناء النقل؛ المشكلة أن الساعات الجدارية لا تستطيع التعبير عن «حدث هذا بسبب ذاك».

كانت نقرة الموظف الثانية نتيجة للأولى: رأى الموظف استجابة «معلّق» قبل نقر «إطلاق». وتلك العلاقة ما سماها Lamport [حدث قبل](https://en.wikipedia.org/wiki/Happened-before). تحتاج طوابع زمنية تحترمها، بصرف النظر عما تقوله بلورات الكوارتز.

## السياق والقوى المؤثرة

- **تنجرف الساعات الفيزيائية وتقفز.** حتى مع NTP، الانحراف من ملّي ثوانٍ إلى ثوانٍ طبيعي، وقد تحرّك التصحيحات الوقت إلى الخلف.
- **تتدفق السببية عبر الرسائل.** إن انتقلت معلومات من الحدث A إلى الحدث B، يجب ترتيب B بعد A.
- **تحتاج أنظمة كثيرة ترتيبًا واحدًا.** النسخ المتماثلة التي تطبّق الكتابات، والسجلات التي تُدمج، والأقفال التي تُمنح كلها تحتاج اتفاق كل عقدة على تسلسل واحد.
- **يجب أن يكون العبء ضئيلًا.** يُرفق طابع زمني بكل رسالة وكل قيمة مخزنة.
- **الأحداث المتزامنة موجودة.** حدثان بلا تدفق معلومات بينهما لا ترتيب «حقيقيًا» لهما؛ وأي ترتيب مقبول، ما دام الجميع يختارون الترتيب نفسه.

## الحل

تحتفظ كل عقدة بعدد صحيح واحد، صفرٌ في البداية، وتتبع ثلاث قواعد:

1. **قبل كل حدث محلي** (كتابة، أو تغيير حالة)، زِد العدّاد واختم الحدث بالقيمة الجديدة.
2. **عند إرسال رسالة**، ضمّن العدّاد الحالي.
3. **عند تلقي رسالة** بطابع زمني `t`، اضبط العدّاد على `max(counter, t) + 1`، واختم حدث التلقي به.

تضمن هذه القواعد شرط الساعة: إن حدث الحدث `a` قبل الحدث `b`، فإن `C(a) < C(b)`. وللحصول على ترتيب كلي، قارن الزوج `(counter, nodeId)`: العدّادات أولًا، ومعرّفات العقد فقط لكسر التعادلات.

والعكس لا يصح. `C(a) < C(b)` لا يخبرك أن `a` سبّب `b`؛ فقد يكون الحدثان متزامنين ويصادف فقط أن لهما هذين الرقمين. وذلك القيد المحدِّد للنمط، والسبب في وجود [متجه الإصدارات](../متجه-الإصدارات/).

المشاركون:

- **الساعة**: العدّاد لكل عقدة وقواعده الثلاث.
- **الطابع الزمني**: زوج العدّاد ومعرّف العقدة المرفق بالأحداث والقيم المخزنة.
- **الرسائل**: تحمل الطوابع الزمنية بين العقد. والعملاء يُحسبون عقدًا أيضًا: العميل الذي يتذكر أعلى طابع زمني رآه ويرسله مع طلبه التالي يتيح للسببية أن تتدفق عبر العميل، وهذا بالضبط ما تحتاجه نقرات موظف الدعم.

## البنية

```mermaid
sequenceDiagram
    participant S1 as Server 1 (clock 6)
    participant Agent as Support agent
    participant S2 as Server 2 (clock 3)
    Agent->>S1: hold order 7731
    Note over S1: clock = 7, write stamped (7, s1)
    S1-->>Agent: ok, timestamp 7
    Agent->>S2: release order 7731, seen 7
    Note over S2: clock = max(3, 7) + 1 = 8, write stamped (8, s2)
    S2-->>Agent: ok, timestamp 8
    Note over S1,S2: replication: (8, s2) > (7, s1), "release" wins everywhere
```

يختم الخادم 1 التعليق بالرقم 7. ويتذكر عميل الموظف الرقم 7 ويرسله مع الإطلاق. وكان عدّاد الخادم 2 نفسه 3 فقط، لكن القاعدة `max(3, 7) + 1` تنقله إلى 8. وحين تتبادل النسخ المتماثلة الكتابات، يرى كلاهما أن `(8, s2)` أحدث من `(7, s1)`، فيستقران على «مُطلَق»، مطابقًا ما فعله الموظف.

## مثال

الساعة نفسها بضعة أسطر. والجزء المثير توصيلها عبر الخوادم والعملاء حتى تنتقل السببية فعلًا.

```typescript
export interface LamportTimestamp {
  readonly counter: number;
  readonly nodeId: string;
}

export function compareTimestamps(a: LamportTimestamp, b: LamportTimestamp): number {
  if (a.counter !== b.counter) return a.counter - b.counter;
  return a.nodeId < b.nodeId ? -1 : a.nodeId > b.nodeId ? 1 : 0;
}

export class LamportClock {
  private counter = 0;

  constructor(readonly nodeId: string) {}

  /** A local event: a write, or sending a message. */
  tick(): LamportTimestamp {
    this.counter += 1;
    return { counter: this.counter, nodeId: this.nodeId };
  }

  /** An event caused by something stamped elsewhere. */
  receive(remoteCounter: number): LamportTimestamp {
    this.counter = Math.max(this.counter, remoteCounter) + 1;
    return { counter: this.counter, nodeId: this.nodeId };
  }

  get current(): number {
    return this.counter;
  }
}
```

يختم كل خادم الكتابات بساعته ويحتفظ بالإصدار ذي أعلى طابع زمني. وتمر الكتابات المنسوخة بالمقارنة نفسها، فتتقارب كل نسخة متماثلة على الفائز نفسه (الكاتب الأخير يفوز، حيث «الأخير» يعني «الأحدث في ترتيب Lamport»).

```typescript
type OrderStatus = "placed" | "on-hold" | "released" | "shipped";

interface StatusRecord {
  status: OrderStatus;
  stamp: LamportTimestamp;
}

export class OrderStatusServer {
  private readonly clock: LamportClock;
  private readonly records = new Map<string, StatusRecord>();

  private readonly peers: OrderStatusServer[] = [];

  constructor(nodeId: string) {
    this.clock = new LamportClock(nodeId);
  }

  connect(peer: OrderStatusServer): void {
    this.peers.push(peer);
  }

  /** Client request. `seen` is the highest timestamp the client has observed. */
  setStatus(orderId: string, status: OrderStatus, seen: number): LamportTimestamp {
    const stamp = this.clock.receive(seen);
    this.apply(orderId, { status, stamp });
    for (const peer of this.peers) peer.replicate(orderId, { status, stamp });
    return stamp;
  }

  replicate(orderId: string, record: StatusRecord): void {
    this.clock.receive(record.stamp.counter); // keep our clock ahead of what we have seen
    this.apply(orderId, record);
  }

  getStatus(orderId: string): StatusRecord | undefined {
    return this.records.get(orderId);
  }

  private apply(orderId: string, incoming: StatusRecord): void {
    const existing = this.records.get(orderId);
    if (!existing || compareTimestamps(incoming.stamp, existing.stamp) > 0) {
      this.records.set(orderId, incoming);
    }
  }
}

/** The client session carries causality between servers. */
export class SupportSession {
  private seen = 0;

  async update(server: OrderStatusServer, orderId: string, status: OrderStatus): Promise<void> {
    const stamp = server.setStatus(orderId, status, this.seen);
    this.seen = Math.max(this.seen, stamp.counter);
  }
}
```

بإعادة تمثيل المشكلة: حتى حين يبدأ الخادم 2 بعدّاد أصغر، ينتهي الإطلاق أحدث من التعليق.

```typescript
const s1 = new OrderStatusServer("s1");
const s2 = new OrderStatusServer("s2");
s1.connect(s2);
s2.connect(s1);

const agent = new SupportSession();
await agent.update(s1, "7731", "on-hold");
await agent.update(s2, "7731", "released");

console.log(s1.getStatus("7731")?.status); // "released"
console.log(s2.getStatus("7731")?.status); // "released"
```

النسخ هنا استدعاء دالة مباشر لإبقاء العرض قصيرًا؛ وفي الإنتاج هو رسالة لا تزامنية، والقاعدة في `replicate` هي ما يُبقي ساعات الاستقبال متقدمة. ولاحظ ما لا يفعله المثال: إن عدّل موظفان الطلب نفسه في اللحظة نفسها على خادمين مختلفين، بلا رسالة بينهما، تفوز كتابة واحدة بصمت بالعدّاد ومعرّف العقدة. فساعات Lamport ترتّب الكتابات المتزامنة؛ ولا تكشفها.

## متى تستخدمه

- حين يجب أن تتفق النسخ المتماثلة على ترتيب واحد للكتابات، و«الأحدث في الترتيب السببي» تعريف مقبول لـ«الكاتب الأخير».
- حين تدمج سجلات أو تدفقات أحداث من عدة عقد وتحتاج ترتيبًا مدمجًا لا يضع أبدًا نتيجة قبل سببها.
- حين ينتقل العملاء بين الخوادم، ويجب ترتيب طلب لاحق لعميل بعد طلبه السابق.
- حين تنفذ الإقصاء المتبادل، أو البث بترتيب كلي، أو خوارزميات مشابهة تصفها ورقة Lamport.
- حين تكون الرسائل متكررة وتحتاج أرخص ختم ممكن يحترم السببية: عدد صحيح واحد.

## متى لا تستخدمه

- حين تحتاج معرفة إن كانت كتابتان متزامنتين، مثلًا للاحتفاظ بإصداري سلة التسوق ودمجهما. فاستخدم [متجه الإصدارات](../متجه-الإصدارات/).
- حين يجب أن تكون الطوابع الزمنية قابلة للقراءة تواريخَ، أو أن تُقارن بالوقت الفيزيائي للقطات، أو مدد الحياة، أو التدقيقات. فاستخدم [الساعة المنطقية الهجينة](../الساعة-المنطقية-الهجينة/).
- حين لا تحتاج إلا ترتيب فترات القيادة، لا كل حدث. فـ[ساعة الجيل](../ساعة-الجيل/) أبسط.
- حين تتدفق السببية عبر قنوات لا تتحكم فيها (مستخدم ينسخ قيمة من تطبيق إلى آخر، أو مكالمة هاتفية). فلا ساعة منطقية تستطيع رؤية تلك.
- حين يعيّن قائد واحد مسبقًا أرقامًا تسلسلية لكل الكتابات، كما في [السجل المنسوخ](../السجل-المنسوخ/)؛ ففهرس السجل هو الترتيب.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا اعتماد على الساعات الفيزيائية أو مزامنتها | لا تستطيع كشف التزامن: `C(a) < C(b)` لا يعني السببية |
| عدد صحيح واحد لكل رسالة ولكل قيمة؛ عبء تافه | الكاتب الأخير يفوز على ترتيب Lamport يُسقط الكتابات المتزامنة بصمت |
| تعطي ترتيبًا كليًا تتفق عليه كل عقدة، بمعرّف العقدة للتعادلات | لا علاقة للطوابع الزمنية بوقت الساعة، فلا «ماذا حدث في الثالثة عصرًا» |
| سهلة التنفيذ والتحقق | لا تُلتقط السببية إلا إن حمل كل مشارك الختم، بمن فيهم العملاء |
| تتركب جيدًا: أساس ساعات HLC، والبث بترتيب كلي، والإقصاء المتبادل | تسبق العدّادات على العقد المشغولة نظيراتها الخاملة، ما قد يبدو مفاجئًا في السجلات |

التوتر المحوري بين الكلفة والمعلومات. عدد صحيح واحد أقل ما تستطيع إرساله مع احترام السببية، ويشتري ترتيبًا متسقًا بكلفة شبه معدومة. وما يتخلى عنه القدرة على قول «هذان حدثا باستقلال»، وهو بالضبط ما يحتاجه نظام لكشف التعارضات بدلًا من حلها اعتباطيًا. فإن كان الحل الاعتباطي بين الكتابات المتزامنة مقبولًا، فساعات Lamport مثالية. وإن كان يُضيّع بيانات تهم مستخدميك، فادفع ثمن متجه إصدارات.

## ملاحظات التنفيذ

- **احفظ العدّاد** أو أعد تشغيله فوق أي قيمة يمكن أن تكون العقدة أصدرتها، مثلًا بتخزين علامة عليا دوريًا وإضافة هامش عند البدء. فالساعة التي ترجع إلى الخلف بعد إعادة تشغيل تكسر الضمان.
- **اختم قبل الإرسال.** الإرسال حدث؛ تقدّم قبل أن ترفق الطابع الزمني.
- **اجعل العملاء يحملون الختم.** أرجع الطابع الزمني في الاستجابات واجعل العملاء يرسلون أعلى ما رأوه. وبدون ذلك، تكون سببية الجلسة بين الخوادم غير مرئية.
- **استخدم كاسر تعادل حتميًا.** يجب أن تكون معرّفات العقد فريدة وقابلة للمقارنة بالطريقة نفسها في كل مكان.
- **احترس من الفيضان** نظريًا فقط: عدد صحيح بـ64 بت، أو رقم JavaScript ضمن `Number.MAX_SAFE_INTEGER`، لن يفيض عمليًا، لكن الأقران غير الموثوقين قد يدفعون العدّاد إلى قيم هائلة، فتحقق من المدخلات.
- **اختبر بجداول منحرفة وعدائية.** سلّم الرسائل خارج الترتيب وتحقق من أن النتائج لا تُرتَّب أبدًا قبل أسبابها.

## استخدامات معروفة

- استخدمت ورقة Leslie Lamport عام 1978 هذه الساعات لبناء خوارزمية إقصاء متبادل موزعة، والفكرة أساس البث بترتيب كلي.
- يصف فهرس Joshi الإصدار بساعة Lamport لمخزن مفاتيح وقيم يمرر فيه العملاء أعلى طابع زمني رأوه، وهي البنية نفسها للمثال أعلاه.
- تستخدم كثير من تنفيذات CRDT والتحرير التعاوني طوابع Lamport الزمنية (مع معرّفات النسخ المتماثلة) لترتيب العمليات، مثلًا في CRDT التسلسلية حيث تحتاج الإدراجات المتزامنة ترتيبًا حتميًا.
- الساعات المنطقية الهجينة في CockroachDB، وMongoDB، وYugabyteDB ساعات Lamport أُضيف إليها مكوّن وقت فيزيائي.

## أنماط ذات صلة

- [الساعة المنطقية الهجينة](../الساعة-المنطقية-الهجينة/): ساعة Lamport تبقى قريبة من الوقت الفيزيائي، فتكون الطوابع الزمنية تواريخ ذات معنى أيضًا.
- [متجه الإصدارات](../متجه-الإصدارات/): عدّاد لكل عقدة بدلًا من واحد لكل نظام، ما يتيح لك كشف التحديثات المتزامنة.
- [ساعة الجيل](../ساعة-الجيل/): عدّاد منطقي لا يتقدم إلا مع تغييرات القيادة.
- [القيمة ذات الإصدار](../القيمة-ذات-الإصدار/): تخزّن كل قيمة بإصدار؛ وطوابع Lamport الزمنية اختيار شائع للإصدار.
- [السجل المنسوخ](../السجل-المنسوخ/): فهرس يعيّنه القائد يعطي ترتيبًا كليًا بلا ساعات منطقية.
- [النصاب](../النصاب/): تختار قراءات النصاب الاستجابة الأحدث، ما يتطلب إصدارات قابلة للمقارنة مثل طوابع Lamport الزمنية.
- [النسخ المتماثل دون قائد](../النسخ-المتماثل-دون-قائد/): كثيرًا ما يحل التعارضات بالكاتب الأخير يفوز على طوابع زمنية منطقية أو هجينة.

## المراجع وقراءات إضافية

- Leslie Lamport، «Time, Clocks, and the Ordering of Events in a Distributed System»، *Communications of the ACM* 21(7)، 1978. <https://lamport.azurewebsites.net/pubs/time-clocks.pdf>
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. فصل «Lamport Clock». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «Lamport Clock»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/lamport-clock.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 9، «Sequence Number Ordering». <https://dataintensive.net/>
- Colin J. Fidge، «Timestamps in Message-Passing Systems That Preserve the Partial Ordering»، Proceedings of the 11th Australian Computer Science Conference، 1988.
- Friedemann Mattern، «Virtual Time and Global States of Distributed Systems»، Proceedings of the International Workshop on Parallel and Distributed Algorithms، 1989.
- ويكيبيديا، «Lamport timestamp». <https://en.wikipedia.org/wiki/Lamport_timestamp>
- ويكيبيديا، «Logical clock». <https://en.wikipedia.org/wiki/Logical_clock>
