---
title: القفل الموزع
slug: القفل-الموزع
category: distributed-systems
kind: pattern
summary: استخدم خدمة أقفال مشتركة متحملة للأعطال حتى لا تؤدي إلا عملية واحدة عبر آلات كثيرة عملًا معينًا في كل مرة.
aliases:
  - القفل الموزع
  - الاستبعاد المتبادل الموزع
  - قفل العنقود
  - Distributed Lock
  - Distributed Mutex
  - Cluster Lock
tags:
  - coordination
  - concurrency
  - mutual-exclusion
  - leases
related:
  - عقد-الإيجار
  - رمز-التسييج
  - انتخاب-القائد
  - القفل-المتشائم-دون-اتصال
  - التحكم-المتفائل-في-التزامن
  - نبضة-القلب
  - النصاب
---
# القفل الموزع

## ملخص

يعطي القفل الموزع [استبعادًا متبادلًا](https://en.wikipedia.org/wiki/Mutual_exclusion) عبر عمليات على آلات مختلفة. تكتسب العملية القفل من خدمة أقفال مشتركة قبل لمس مورد مشترك وتحرره بعد ذلك. ولأن الحامل قد ينهار أو يعلق، ينتهي القفل بعد مدة حياة، ما يعني أنه في الحقيقة إيجار، وتحتاج الصحة حينها [رمز التسييج](../رمز-التسييج/) أيضًا.

## أسماء أخرى

الاستبعاد المتبادل الموزع (Distributed mutex)، وقفل العنقود (cluster lock). وتنفذه خدمات الأقفال عادةً بـ[عقد الإيجار](../عقد-الإيجار/).

## الغرض

ضمان ألا تؤدي إلا عملية واحدة على الأكثر في كل مرة عملية يجب ألا تعمل بالتزامن، حتى حين تعمل العمليات على آلات مختلفة وقد يخفق أيٌّ منها.

## المشكلة

تشغّل منصة فوترة مهمة الفواتير الليلية على ست نسخ عاملة متطابقة، للتكرار الاحتياطي. يستيقظ كل عامل عند 02:00 ويولّد الفواتير للعملاء الذين انتهت فترة فوترتهم. وفي الليلة الأولى، تفعل الست ذلك كلها: يحصل كل عميل على ست فواتير وست رسوم على بطاقته.

الاستبعاد المتبادل داخل العملية لا يساعد، لأن العمال الستة لا يتشاركون ذاكرة. وقفل صف محتفظ به داخل معاملة قاعدة بيانات واحدة طوال التشغيل ينجح حتى يستغرق التشغيل أربعين دقيقة وتحجب المعاملة عملية التنظيف، والنسخ، وكل كاتب آخر إلى ذلك الجدول. ما يحتاجه العمال قفل يعيش خارجهم جميعًا، يستطيع كلٌّ منهم رؤيته، ولا يبقى مقفلًا إلى الأبد إن انهار العامل الحامل له في منتصف الطريق.

يظهر شكل المشكلة نفسه في كل مكان: ينبغي ألا تشغّل إلا نسخة واحدة ترحيل مخطط، أو تعيد بناء ذاكرة مؤقتة، أو تدوّر بيانات اعتماد، أو تعالج الملفات من دلو مشترك.

## السياق والقوى المؤثرة

- **لا ذاكرة مشتركة.** لا تنسّق العمليات إلا عبر الرسائل أو مخزن مشترك.
- **يخفق الحاملون.** قد تنهار عملية وهي تحمل القفل، فيجب أن يحرر القفل نفسه في النهاية.
- **يعلق الحاملون.** توقف جمع قمامة، أو صفحة مبادَلة إلى القرص، أو آلة افتراضية مجمّدة قد توقف عملية لثوانٍ دون أن تلاحظ. وحين تستأنف، قد تعتقد أنها لا تزال تحمل قفلًا انتهى.
- **الساعات غير موثوقة.** يعتمد الانتهاء على الوقت، و[انحراف الساعات](https://en.wikipedia.org/wiki/Clock_skew) بين الآلات يكسر منطق الانتهاء الساذج.
- **الكفاءة مقابل الصحة.** أحيانًا لا يمنع القفل إلا العمل المكرر (مزعج لكنه غير ضار)؛ وأحيانًا يمنع الإتلاف (غير مقبول). والاثنان يحتاجان قوة مختلفة جدًا.
- **قد تخفق خدمة الأقفال أيضًا.** القفل المخزن على عقدة واحدة يختفي معها، أو قد يُمنح مرتين بعد التحويل الاحتياطي إلى نسخة متماثلة بائتة.

## الحل

خزّن حالة القفل في خدمة مشتركة واكتسبه بكتابة شرطية ذرية: «اضبط هذا المفتاح على معرّف المالك الفريد الخاص بي فقط إن لم يكن موجودًا»، بمدة حياة (TTL). يؤدي الحامل عمله، ويجدد مدة الحياة دوريًا إن كان العمل طويلًا، ويحرر القفل بعملية شرطية أخرى: «احذف هذا المفتاح فقط إن كان لا يزال يحمل معرّف مالكي». ويمنع فحص معرّف المالك عملية انتهى قفلها من حذف قفل غيرها.

يفصل تحليل Martin Kleppmann بين غرضين، وينبغي أن تعرف أيهما لديك:

- **الكفاءة.** يمنع القفل العمل المكرر. فإن أخفق أحيانًا وعملت عمليتان، تدفع بعض الحوسبة المهدرة أو بريدًا مكررًا. وعقدة Redis واحدة أو صف قاعدة بيانات يكفي عادةً.
- **الصحة.** حاملان متزامنان سيُتلفان البيانات أو يحاسبان عميلًا مرتين. فتحتاج حينها خدمة أقفال مبنية على الإجماع (ZooKeeper، أو etcd، أو Consul، أو Chubby)، وتحتاج أن تحمل كل كتابة إلى المورد المحمي [رمز التسييج](../رمز-التسييج/) يفحصه المورد. فالقفل القائم على مدة الحياة وحده لا يمكن أن يكون صحيحًا، لأن الحامل المتوقف لا يستطيع معرفة أن إيجاره انتهى.

المشاركون:

- **خدمة الأقفال**: تحمل حالة القفل، وتفرض الاكتساب والتحرير الذريين، وتُنهي الأقفال المتروكة. ومثاليًا منسوخة بالإجماع.
- **عميل القفل**: يولّد معرّف مالك فريدًا، ويكتسب، ويجدد، ويحرر.
- **المورد المحمي**: قاعدة البيانات، أو مخزن الملفات، أو الواجهة البرمجية الخارجية المحروسة؛ وللصحة يجب أن يتحقق من رموز التسييج.
- **الإيجار**: مدة الحياة التي تحد كم يستطيع حامل ميت حجب الآخرين.

## البنية

```mermaid
sequenceDiagram
    participant W1 as Worker 1
    participant L as Lock service
    participant W2 as Worker 2
    W1->>L: SET lock:invoices owner=w1 NX PX 30000
    L-->>W1: OK
    W2->>L: SET lock:invoices owner=w2 NX PX 30000
    L-->>W2: nil (held)
    loop every 10 s while working
        W1->>L: extend if owner=w1
    end
    W1->>L: delete if owner=w1
    L-->>W1: released
    W2->>L: SET lock:invoices owner=w2 NX PX 30000
    L-->>W2: OK
```

يكتسب العامل 1 القفل ذريًا؛ وتخفق محاولة العامل 2 لأن المفتاح موجود. يجدد العامل 1 أثناء عمله ولا يحذف المفتاح إلا بعد التحقق من أنه لا يزال يملكه. وفي المحاولة التالية، يكتسب العامل 2 القفل. ولو انهار العامل 1، لانتهى المفتاح بعد 30 ثانية ولاكتسبه العامل 2 حينها.

## مثال

يستخدم قفل TypeScript هذا أوامر Redis عبر واجهة عميل صغيرة: `SET key value NX PX ttl` للاكتساب، ونصوص Lua للتمديد والتحرير فقط حين يكون المستدعي لا يزال المالك. وهو مناسب لأقفال الكفاءة. ويبيّن قسم الاستخدام أين سيضيف قفل الصحة التسييج.

```typescript
export interface RedisLike {
  set(key: string, value: string, mode: "NX", expiry: "PX", ttlMs: number): Promise<"OK" | null>;
  eval(script: string, keys: string[], args: (string | number)[]): Promise<number>;
}

const EXTEND_IF_OWNER = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("PEXPIRE", KEYS[1], ARGV[2])
  end
  return 0
`;

const RELEASE_IF_OWNER = `
  if redis.call("GET", KEYS[1]) == ARGV[1] then
    return redis.call("DEL", KEYS[1])
  end
  return 0
`;

export class LockLostError extends Error {}

export class DistributedLock {
  constructor(
    private readonly redis: RedisLike,
    private readonly ttlMs = 30_000,
  ) {}

  /** Runs work while holding the lock; returns undefined if another process holds it. */
  async withLock<T>(name: string, work: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> {
    const key = `lock:${name}`;
    const owner = crypto.randomUUID();

    const acquired = await this.redis.set(key, owner, "NX", "PX", this.ttlMs);
    if (acquired !== "OK") return undefined;

    const lost = new AbortController();
    const renew = setInterval(async () => {
      try {
        const extended = await this.redis.eval(EXTEND_IF_OWNER, [key], [owner, this.ttlMs]);
        if (extended !== 1) lost.abort(new LockLostError(`lost lock ${name}`));
      } catch (error) {
        lost.abort(error); // cannot confirm ownership: assume it is gone
      }
    }, Math.floor(this.ttlMs / 3));

    try {
      return await work(lost.signal);
    } finally {
      clearInterval(renew);
      await this.redis.eval(RELEASE_IF_OWNER, [key], [owner]).catch(() => 0); // expiry cleans up anyway
    }
  }
}
```

تستخدمه مهمة الفواتير الليلية حتى لا يؤدي التشغيل إلا عامل واحد من الستة. ويفحص العمل إشارة الإلغاء بين العملاء، فيتوقف العامل الذي يفقد قفله سريعًا بدلًا من المواصلة عشوائيًا.

```typescript
interface Customer { id: string }

declare const redis: RedisLike;
declare function customersDueForInvoice(): AsyncIterable<Customer>;
declare function generateInvoice(customerId: string, period: string): Promise<void>;

const locks = new DistributedLock(redis, 30_000);

export async function runNightlyInvoicing(period: string): Promise<void> {
  const result = await locks.withLock(`invoicing:${period}`, async (signal) => {
    let count = 0;
    for await (const customer of customersDueForInvoice()) {
      signal.throwIfAborted();
      // generateInvoice is idempotent per (customer, period), so a rare double run is harmless.
      await generateInvoice(customer.id, period);
      count++;
    }
    return count;
  });

  if (result === undefined) console.info(`invoicing ${period}: another worker holds the lock`);
  else console.info(`invoicing ${period}: ${result} invoices generated`);
}
```

لاحظ التعليق على `generateInvoice`. يضيّق فحص الإلغاء النافذة التي يتداخل فيها عاملان، لكنه لا يستطيع إغلاقها: قد يتوقف عامل مباشرة بعد أن تعود `throwIfAborted`، وقد ينتهي قفله، وقد يبدأ عامل آخر. ولهذا يُقرن هذا القفل بعملية متساوية القوى (قيد تفرد على العميل والفترة). وإن لم تستطع جعل العملية متساوية القوى، أصدر رمز تسييج عند الاكتساب واجعل قاعدة البيانات ترفض الرموز البائتة؛ انظر [رمز التسييج](../رمز-التسييج/).

## متى تستخدمه

- حين قد تشغّل عدة نسخ من خدمة المهمة المجدولة نفسها، وتريد أن تؤديها واحدة.
- حين ينبغي أن تؤدي عملية واحدة بالضبط ترحيلًا، أو إعادة بناء ذاكرة مؤقتة، أو تدوير بيانات اعتماد، أو ضغطًا في كل مرة.
- حين لا يستطيع مورد خارجي مشترك (ملف، أو حساب طرف ثالث، أو نظام قديم) معالجة كتّاب متزامنين ولا يوفر معاملات خاصة به.
- حين تحتاج قسمًا حرجًا قصيرًا عبر الخدمات، وتستطيع أيضًا تسييج الكتابات التي يحميها أو جعلها متساوية القوى.

## متى لا تستخدمه

- حين يكون المورد قاعدة بيانات تدعم المعاملات أو الكتابات الشرطية. استخدم [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/)، أو قيد تفرد، أو قفل صف في معاملة قصيرة بدلًا من ذلك.
- حين تحتاج نسخة نشطة واحدة طويلة العمر، مثل مجدول أو أساسية. فـ[انتخاب القائد](../انتخاب-القائد/) النمط المبني لهذا الغرض، مع أنه يقوم عادةً على آلية الإيجار نفسها.
- حين تقفل سجل عمل بينما يعدّله مستخدم على مدى دقائق أو ساعات؛ فذلك [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/)، شأن مختلف على مستوى التطبيق.
- حين تحتاج الصحة، لكن خدمة أقفالك عقدة واحدة أو مخزن منسوخ بلا إجماع، ولا تستطيع إضافة التسييج.
- العمل عالي الإنتاجية الذي يمكن تقسيمه بدلًا من ذلك: أعطِ كل عامل شظيته الخاصة من المفاتيح وتجنب القفل كليًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| نموذج ذهني بسيط: اكتسب، واعمل، وحرر | لا يستطيع ضمان الاستبعاد وحده؛ فالتوقفات ومشكلات الساعات تكسره |
| يعمل عبر اللغات، والمضيفات، والخدمات | يضيف اعتمادًا على إتاحة خدمة الأقفال |
| يمنع الانتهاء الحاملين المنهارين من الحجب إلى الأبد | ضبط مدة الحياة مقايضة بين زمن الاستعادة والانتهاء الزائف |
| تعطي الخدمات القائمة على الإجماع ضمانات قوية | تضيف الخدمات القائمة على الإجماع تأخيرًا وكلفة تشغيلية |
| رخيص الإضافة لحالات استخدام الكفاءة | من السهل الخلط بين قفل كفاءة وقفل صحة |

التوتر المحوري بين الحيوية والأمان. القفل الذي لا ينتهي أبدًا آمن طالما حامله حي ويحجب النظام إلى الأبد حين يموت. والقفل الذي ينتهي يُبقي النظام متحركًا لكنه يسمح، في توقيت نادر، بحاملين. ولا تزيل أي قيمة لمدة الحياة تلك النافذة، لأن العملية لا تستطيع كشف توقفها هي. والحل الصادق أن تقرر أي نوع من الأقفال تحتاج: اقبل التداخل النادر واجعل العمل متساوي القوى، أو اجعل المورد المحمي يفرض الاستبعاد برموز التسييج.

## ملاحظات التنفيذ

- **مالك فريد لكل اكتساب.** استخدم قيمة عشوائية لكل اكتساب، لا اسم مضيف، حتى لا تستطيع عملية أُعيد تشغيلها تحرير قفل لم تعد تحمله.
- **حرر فقط إن كنت المالك.** `DEL` العادية بعد الانتهاء تحذف قفل عملية أخرى. قارن واحذف ذريًا دائمًا.
- **جدد عند جزء من مدة الحياة.** التجديد عند الثلث يترك مجالًا لتجديد فائت. وأوقف العمل حين يخفق التجديد.
- **اختر مدة الحياة عمدًا.** فهي أسوأ زمن استعادة لديك بعد انهيار، وهي أيضًا أدنى توقف يسبب التداخل.
- **اعرف نموذج إخفاق خدمة أقفالك.** قد يفقد Redis بالنسخ اللاتزامني قفلًا عند التحويل الاحتياطي. وخوارزمية Redlock، التي تكتسب أغلبية من عقد Redis المستقلة، ناقشها مطولًا Kleppmann ومؤلف Redis، Salvatore Sanfilippo؛ اقرأ الجانبين قبل الاعتماد عليها للصحة.
- **فضّل خدمات الإجماع للصحة.** عقد ZooKeeper العابرة التسلسلية، وإيجارات etcd مع واجهة `Lock` البرمجية، وجلسات Consul مبنية لهذا، وتكشف مراجعات متزايدة رتيبًا تستطيع استخدامها رموز تسييج.
- **تجنب حمل القفل عبر الإدخال والإخراج البطيء** حين تستطيع؛ فالأقسام الحرجة الأقصر تترك مجالًا أقل للتوقفات.

## استخدامات معروفة

- خدمة الأقفال Chubby من Google، التي استخدمها Bigtable وGFS لانتخاب القائد والأقفال الخشنة.
- Apache ZooKeeper، الذي تستخدم وصفة القفل فيه znodes عابرة تسلسلية.
- etcd، الذي توفر واجهة التزامن البرمجية فيه `Lock` و`Unlock` مرتبطتين بإيجار.
- جلسات HashiCorp Consul والأمر `consul lock`.
- أقفال Redis بـ`SET NX PX` وخوارزمية Redlock.
- الأقفال الاستشارية في PostgreSQL، للعمليات التي تتشارك أصلًا قاعدة بيانات واحدة.

## أنماط ذات صلة

- [عقد الإيجار](../عقد-الإيجار/): منحة محدودة الزمن؛ أغلب الأقفال الموزعة إيجارات، وانتهاء الإيجار هو مصدر فجوة الأمان.
- [رمز التسييج](../رمز-التسييج/): الرقم المتزايد رتيبًا الذي يتيح للمورد المحمي رفض حامل قفل بائت؛ مطلوب للصحة.
- [انتخاب القائد](../انتخاب-القائد/): قفل طويل العمر يجعل نسخة واحدة القائد؛ الآلية نفسها، وعمر وغرض مختلفان.
- [القفل المتشائم دون اتصال](../القفل-المتشائم-دون-اتصال/): يقفل سجلات العمل عبر جلسات المستخدمين داخل قاعدة بيانات تطبيق واحد.
- [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/): يكشف الكتابات المتعارضة عند التثبيت بدلًا من منعها؛ كثيرًا ما يكون أنسب حين يكون المورد قاعدة بيانات.
- [نبضة القلب](../نبضة-القلب/): كيف تعرف خدمات الأقفال أن حاملًا لا يزال حيًّا وتُبقي إيجاره.
- [النصاب](../النصاب/): اتفاق الأغلبية الذي يجعل خدمات الأقفال القائمة على الإجماع آمنة عبر إخفاقات العقد.

## المراجع وقراءات إضافية

- Martin Kleppmann، «How to do distributed locking»، 2016. <https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Salvatore Sanfilippo، «Is Redlock safe?»، antirez.com، 2016. <http://antirez.com/news/101>
- Mike Burrows، «The Chubby lock service for loosely-coupled distributed systems»، 7th USENIX Symposium on Operating Systems Design and Implementation (OSDI)، 2006. <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Patrick Hunt وMahadev Konar وFlavio P. Junqueira وBenjamin Reed، «ZooKeeper: Wait-free coordination for Internet-scale systems»، USENIX Annual Technical Conference، 2010. <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 8، «The Trouble with Distributed Systems». <https://dataintensive.net/>
- Redis، «Distributed Locks with Redis»، توثيق Redis. <https://redis.io/docs/latest/develop/clients/patterns/distributed-locks/>
- etcd، «API reference: concurrency»، توثيق etcd. <https://etcd.io/docs/v3.5/dev-guide/api_concurrency_reference_v3/>
- Cary G. Gray وDavid R. Cheriton، «Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency»، Proceedings of the 12th ACM Symposium on Operating Systems Principles (SOSP)، 1989.
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023؛ ونمط «Lease» متاح على martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/time-bound-lease.html>
- ويكيبيديا، «Distributed lock manager». <https://en.wikipedia.org/wiki/Distributed_lock_manager>
