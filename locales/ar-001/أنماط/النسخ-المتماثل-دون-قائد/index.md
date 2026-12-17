---
title: النسخ المتماثل دون قائد
slug: النسخ-المتماثل-دون-قائد
category: distributed-systems
kind: pattern
summary: دع العملاء يكتبون إلى عدة نسخ متماثلة ويقرؤون منها مباشرة، بلا قائد، واستخدم أنصبة متداخلة مع الإصلاح لإبقاء النسخ متقاربة.
aliases:
  - النسخ بلا قائد
  - النسخ على طراز Dynamo
  - النسخ بالنصاب
  - Leaderless Replication
  - Dynamo-Style Replication
  - Quorum Replication
tags:
  - replication
  - databases
  - high-availability
  - eventual-consistency
  - quorum
related:
  - النصاب
  - متجه-الإصدارات
  - نشر-الشائعات
  - التجزئة-المتسقة
  - النسخ-المتماثل-الأساسي-والنسخة
  - النسخ-المتماثل-متعدد-القادة
  - نوع-البيانات-المنسوخ-الخالي-من-التعارض
  - نبضة-القلب
---
# النسخ المتماثل دون قائد

## ملخص

في النسخ بلا قائد تقبل كل نسخة متماثلة القراءات والكتابات. يرسل العميل، أو عقدة منسّقة تعمل نيابة عنه، كل كتابة إلى كل النسخ المتماثلة N لمفتاح وينتظر إقرار W منها؛ ويرسل كل قراءة إلى النسخ المتماثلة وينتظر R إجابات. وحين يكون W + R > N، تتداخل كل قراءة مع آخر كتابة ناجحة، ويرفع الإصلاح في الخلفية النسخ المتأخرة إلى أحدث حالة.

## أسماء أخرى

النسخ على طراز Dynamo (Dynamo-style replication)، نسبةً إلى ورقة Dynamo من Amazon عام 2007، والنسخ بالنصاب (quorum replication).

## الغرض

البقاء متاحًا للقراءات والكتابات حين تكون عقد فردية معطلة أو بطيئة، بلا قائد يحتاج إخفاقه كشفًا وتحويلًا احتياطيًا، وترك كل عملية تختار مقدار الاتساق الذي تدفع ثمنه.

## المشكلة

يحتفظ متجر إلكتروني بعربة تسوق كل عميل في مخزن منسوخ. تُكتب العربات باستمرار، والعربة التي لا تستطيع قبول «أضف إلى العربة» أثناء تخفيضات تخسر مالًا حقيقيًا. ومع [النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/)، تمر كل كتابة عربة عبر أساسية واحدة لكل قسم. فحين يموت مضيف تلك الأساسية، تخفق الكتابات إلى عرباتها حتى يلاحظ كشف الإخفاق (عدة ثوانٍ) وتُرقّى نسخة متماثلة. وأثناء الذروة، بضع ثوانٍ من الكتابات المخفقة على آلاف العربات تعني الكثير من عمليات الدفع المتروكة. والأساسية البطيئة فقط، بسبب توقف جمع قمامة طويل أو جار مزعج، أسوأ من الميتة: فهي ليست بطيئة بما يكفي لإطلاق التحويل الاحتياطي، لكنها بطيئة بما يكفي لإيذاء كل طلب.

ما يريده المتجر مخزن لا تهم فيه أي عقدة منفردة، تنجح فيه الكتابة طالما أن نسخًا متماثلة كافية قابلة للوصول، وتُهزم فيه النسخة البطيئة بالتصويت ببساطة.

## السياق والقوى المؤثرة

- **الإتاحة فوق الاتساق الصارم.** يفضّل العمل قبول كتابة قد تحتاج توفيقًا على رفضها.
- **كشف الإخفاق بطيء وعرضة للخطأ.** يتوقف التحويل الاحتياطي للقائد على مهل إما متلهفة أكثر من اللازم (تحويلات زائفة) أو كسولة أكثر من اللازم (انقطاعات طويلة).
- **تأخير الذيل.** انتظار أسرع W من N نسخ متماثلة يُخفي عقدة بطيئة واحدة؛ وانتظار قائد واحد بعينه يعرّضك لأسوأ لحظاته.
- **الكتابات المتزامنة.** بلا مرتّب واحد، يستطيع عميلان كتابة المفتاح نفسه بالتزامن، ويجب أن يلاحظ النظام ذلك ويوفّق.
- **النسخ المتماثلة البائتة.** عقدة كانت معطلة فاتتها كتابات، ويجب أن تلحق دون حجب القراءات.
- **احتياجات قابلة للضبط.** بعض العمليات تريد السرعة والتساهل؛ وأخرى تريد ضمانات أقوى. ونادرًا ما يناسبها كلها مستوى ثابت واحد.

## الحل

عيّن كل مفتاح لـN نسخ متماثلة، عادةً بـ[التجزئة المتسقة](../التجزئة-المتسقة/) حول حلقة. وتستطيع أي عقدة تنسيق طلب. فللكتابة، يرسل المنسّق القيمة الجديدة، موسومة ببيانات إصدار وصفية، إلى كل النسخ المتماثلة N ويبلّغ النجاح حالما يُقرّ W منها. وللقراءة، يسأل النسخ المتماثلة ويعود حالما يجيب R منها، مختارًا أحدث إصدار بينها. وحين يكون W + R > N، يجب أن تشترك مجموعة العقد التي أقرّت بآخر كتابة والمجموعة التي أجابت القراءة في عقدة واحدة على الأقل، وهذه حجة [النصاب](https://en.wikipedia.org/wiki/Quorum_(distributed_computing)) الجوهرية. والاختيار الشائع N = 3، وW = 2، وR = 2.

ثلاث آليات تُبقي النسخ المتماثلة متقاربة:

- **الإصلاح عند القراءة.** حين ترى قراءة أن بعض النسخ المتماثلة أرجعت إصدارًا أقدم، يكتب المنسّق أحدث إصدار إليها.
- **مكافحة الإنتروبيا.** عملية في الخلفية تقارن النسخ المتماثلة، كثيرًا بـ[أشجار Merkle](https://en.wikipedia.org/wiki/Merkle_tree) حتى لا تُتبادل إلا النطاقات المختلفة، وتنسخ البيانات الناقصة.
- **التسليم الموحى به.** حين تكون نسخة متماثلة مستهدفة معطلة، تقبل عقدة أخرى الكتابة نيابة عنها مع «إيحاء» وتحوّلها حين تعود المستهدفة. وبالجمع مع «النصاب المتراخي» (احتساب تلك العقد البديلة ضمن W)، يُبقي هذا الكتابات متاحة أثناء الإخفاقات، مقابل ضمان تداخل W + R > N.

تُكشف الكتابات المتزامنة ببيانات وصفية سببية لكل مفتاح، عادةً [متجه الإصدارات](../متجه-الإصدارات/). وحين يكون إصداران متزامنين، يحتفظ المخزن إما بكليهما أشقاءً ليدمجهما العميل، أو يختار أحدهما بالطابع الزمني (آخر كاتب يفوز)، أو يدمجهما تلقائيًا باستخدام [نوع البيانات المنسوخ الخالي من التعارض](../نوع-البيانات-المنسوخ-الخالي-من-التعارض/).

المشاركون:

- **النسخ المتماثلة**: N عقد مسؤولة عن كل مفتاح؛ تقبل كلها القراءات والكتابات.
- **المنسّق**: العقدة أو مكتبة العميل التي توزع الطلب وتعدّ الاستجابات.
- **معاملات النصاب**: N، وW، وR، ربما تُختار لكل طلب.
- **بيانات الإصدار الوصفية**: متجهات إصدارات أو طوابع زمنية مرتبطة بكل قيمة.
- **عمليات الإصلاح**: الإصلاح عند القراءة، ومكافحة الإنتروبيا، والتسليم الموحى به.
- **العضوية**: أي العقد موجودة وحية، تُنشر كثيرًا بـ[نشر الشائعات](../نشر-الشائعات/) و[نبضة القلب](../نبضة-القلب/).

## البنية

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant A as Replica A
    participant B as Replica B
    participant D as Replica C
    C->>A: write cart v7
    C->>B: write cart v7
    C-xD: write cart v7 (node down)
    A-->>C: ack
    B-->>C: ack
    Note over C: W=2 reached, success
    C->>B: read cart
    C->>D: read cart
    B-->>C: v7
    D-->>C: v6 (stale)
    Note over C: R=2 reached, return v7
    C->>D: read repair: v7
```

مع N = 3 وW = 2، تنجح الكتابة بينما النسخة المتماثلة C معطلة. ولاحقًا، تعود C لكنها بائتة. وتصادف قراءة بـR = 2 أن تصل إلى B وC. ولأن نصاب الكتابة ونصاب القراءة يتداخلان (B)، يرى المنسّق v7، ويُرجعه، ويصلح C في طريقه.

## مثال

ينفذ منسّق TypeScript هذا كتابات وقراءات بالنصاب مع الإصلاح عند القراءة. وتحمل كل قيمة متجه إصدارات فتصبح الكتابات المتزامنة أشقاءً بدلًا من أن يكتب بعضها فوق بعض بصمت. وتمر استدعاءات الشبكة عبر واجهة `ReplicaClient` صغيرة.

```typescript
type VersionVector = Record<string, number>;

interface Versioned<T> { value: T; vector: VersionVector }

interface ReplicaClient {
  readonly nodeId: string;
  put<T>(key: string, item: Versioned<T>, signal: AbortSignal): Promise<void>;
  get<T>(key: string, signal: AbortSignal): Promise<Versioned<T>[]>; // siblings, possibly empty
}

export class QuorumNotReachedError extends Error {
  constructor(op: string, needed: number, got: number) {
    super(`${op} quorum not reached: needed ${needed}, got ${got}`);
  }
}

function dominates(a: VersionVector, b: VersionVector): boolean {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  let strictlyGreater = false;
  for (const k of keys) {
    if ((a[k] ?? 0) < (b[k] ?? 0)) return false;
    if ((a[k] ?? 0) > (b[k] ?? 0)) strictlyGreater = true;
  }
  return strictlyGreater;
}

function sameVector(a: VersionVector, b: VersionVector): boolean {
  return !dominates(a, b) && !dominates(b, a) &&
    Object.keys({ ...a, ...b }).every((k) => (a[k] ?? 0) === (b[k] ?? 0));
}

/** Keep only versions not dominated by another; concurrent versions survive as siblings. */
function reconcile<T>(versions: Versioned<T>[]): Versioned<T>[] {
  const survivors: Versioned<T>[] = [];
  for (const v of versions) {
    if (versions.some((o) => dominates(o.vector, v.vector))) continue;
    if (survivors.some((s) => sameVector(s.vector, v.vector))) continue;
    survivors.push(v);
  }
  return survivors;
}

/** Resolves once `needed` promises fulfill; rejects with the failure count once that becomes impossible. */
function firstN<T>(promises: Promise<T>[], needed: number): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const results: T[] = [];
    let failures = 0;
    for (const p of promises) {
      p.then(
        (r) => { results.push(r); if (results.length === needed) resolve([...results]); },
        () => { failures++; if (promises.length - failures < needed) reject(failures); },
      );
    }
  });
}

export class QuorumCoordinator {
  constructor(
    private readonly preferenceList: (key: string) => ReplicaClient[], // N replicas for this key
    private readonly w: number,
    private readonly r: number,
    private readonly timeoutMs = 500,
  ) {}

  async write<T>(key: string, item: Versioned<T>): Promise<void> {
    const replicas = this.preferenceList(key);
    const signal = AbortSignal.timeout(this.timeoutMs);
    await firstN(replicas.map((rep) => rep.put(key, item, signal)), this.w).catch((failures: number) => {
      throw new QuorumNotReachedError("write", this.w, replicas.length - failures);
    });
  }

  async read<T>(key: string): Promise<Versioned<T>[]> {
    const replicas = this.preferenceList(key);
    const signal = AbortSignal.timeout(this.timeoutMs);
    const responses = await firstN(
      replicas.map(async (rep) => ({ rep, versions: await rep.get<T>(key, signal) })),
      this.r,
    ).catch((failures: number) => {
      throw new QuorumNotReachedError("read", this.r, replicas.length - failures);
    });

    const latest = reconcile(responses.flatMap((resp) => resp.versions));

    // Read repair: push the reconciled versions to any responder that lacked one of them.
    for (const { rep, versions } of responses) {
      const missing = latest.filter((l) => !versions.some((v) => sameVector(v.vector, l.vector)));
      for (const m of missing) void rep.put(key, m, AbortSignal.timeout(this.timeoutMs)).catch(() => {});
    }
    return latest;
  }
}
```

استخدامه لعربات التسوق، حيث يُدمج الأشقاء بأخذ اتحاد العناصر، الاستراتيجية نفسها التي تصفها ورقة Dynamo لعربة Amazon:

```typescript
interface Cart { items: Record<string, number> } // sku -> quantity

declare const ring: { replicasFor(key: string): ReplicaClient[] };
const carts = new QuorumCoordinator((key) => ring.replicasFor(key), 2, 2);

function mergeCarts(siblings: Versioned<Cart>[], writer: string): Versioned<Cart> {
  const items: Record<string, number> = {};
  const vector: VersionVector = {};
  for (const s of siblings) {
    for (const [sku, qty] of Object.entries(s.value.items)) items[sku] = Math.max(items[sku] ?? 0, qty);
    for (const [node, n] of Object.entries(s.vector)) vector[node] = Math.max(vector[node] ?? 0, n);
  }
  vector[writer] = (vector[writer] ?? 0) + 1;
  return { value: { items }, vector };
}

async function addToCart(customerId: string, sku: string, qty: number, writer: string) {
  const key = `cart:${customerId}`;
  const siblings = await carts.read<Cart>(key);
  const merged = mergeCarts(siblings.length ? siblings : [{ value: { items: {} }, vector: {} }], writer);
  merged.value.items[sku] = (merged.value.items[sku] ?? 0) + qty;
  await carts.write(key, merged);
}
```

لدمج الاتحاد عيب معروف قبله مؤلفو Dynamo: عنصر أُزيل في جانب وبقي في الآخر قد يعود للظهور. وبالنسبة لعربة، هذا إخفاق أفضل من فقدان عنصر مضاف. وإن كانت الإزالات مهمة، استخدم مجموعة الإزالة المرصودة من عائلة [نوع البيانات المنسوخ الخالي من التعارض](../نوع-البيانات-المنسوخ-الخالي-من-التعارض/).

## متى تستخدمه

- حين تكون إتاحة الكتابة العالية أهم من قراءة أحدث قيمة بالضبط، كما في العربات، ومخازن الجلسات، وبيانات المستشعرات، وتغذيات النشاط.
- حين تريد تحمّل إخفاقات العقد والعقد البطيئة بلا أي خطوة تحويل احتياطي.
- حين يكون تأخير الذيل مهمًا، والإجابة من أسرع W أو R نسخ متماثلة تساعد.
- حين تحتاج ضبط الاتساق لكل عملية، مثلًا W = 1 للقياسات عن بعد وW = N للتهيئة.
- حين يكون لقيمك دلالات دمج، أو يكون آخر كاتب يفوز مقبولًا حقًا لها.

## متى لا تستخدمه

- حين تحتاج [قابلية الخطية](https://en.wikipedia.org/wiki/Linearizability)، أو قيود التفرد، أو معاملات عبر المفاتيح. فحتى مع الأنصبة الصارمة، تكسر الحالات الحدية (الكتابات المتزامنة، والكتابات المخفقة جزئيًا، والأنصبة المتراخية) تلك الضمانات. استخدم الإجماع أو قائدًا واحدًا.
- حين لا يستطيع فريقك معالجة الأشقاء والدمج في شيفرة التطبيق، وسيُضيّع آخر كاتب يفوز كتابات مهمة.
- حين تتسع البيانات براحة على أساسية واحدة بنسخ متماثلة وأزمنة التحويل الاحتياطي مقبولة؛ فـ[النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/) أبسط.
- حين يجب أن تكون تسلسلات القراءة والتعديل والكتابة، مثل تحديثات الأرصدة، ذرية. فالأنصبة لا تعطي عزلًا بين العملاء المتزامنين.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا قائد، ولا تحويل احتياطي، ولا انتخاب | اتساق أضعف؛ القراءات البائتة ممكنة حتى مع الأنصبة في الحالات الحدية |
| تبقى الكتابات متاحة بينما حتى N - W نسخ متماثلة معطلة | تنتج الكتابات المتزامنة تعارضات يجب أن يحلها التطبيق |
| تُهزم النسخ البطيئة بالتصويت، فيتحسن تأخير الذيل | يتوزع كل طلب على N عقد، فتتضاعف حركة الشبكة |
| الاتساق قابل للضبط لكل طلب عبر W وR | تضيف عمليات الإصلاح (الإصلاح عند القراءة، ومكافحة الإنتروبيا، والإيحاءات) حملًا تشغيليًا |
| يتوسع أفقيًا بالتجزئة المتسقة | الاستدلال على الصحة أصعب منه مع سجل مرتب واحد |

التوتر المحوري أن الحرية نفسها التي تزيل القائد تزيل أيضًا الترتيب الواحد للكتابات. يعطيك القائد تاريخًا واحدًا مجانًا؛ وبدونه تحصل على عدة تواريخ جزئية يجب دمجها. ويضيّق تداخل الأنصبة الفجوة، فترى أغلب القراءات آخر كتابة، لكنه لا يعطيك معاملات ولا قابلية خطية. ويؤتي النسخ بلا قائد ثماره حين يمكن دمج بياناتك بشكل معقول ويقدّر عملك «قابل للكتابة دائمًا» فوق «محدّث دائمًا».

## ملاحظات التنفيذ

- **W + R > N ضروري، لا كافٍ.** الأنصبة المتراخية، والكتابات التي تنجح على أقل من W عقد لكن لا يُتراجع عنها، والكتابات المتزامنة قد تظل تنتج قراءات بائتة أو مفاجئة.
- **لا تستخدم آخر كاتب يفوز بالساعة الجدارية ما لم يكن فقدان الكتابات مقبولًا.** يتخلص انحراف الساعات من التحديثات المتزامنة بصمت. يستخدم Cassandra طوابع زمنية لكل خلية؛ فاعرف ما يعنيه ذلك لبياناتك.
- **تحتاج الحذوف شواهد قبور**، يُحتفظ بها مدة كافية لتراها كل نسخة متماثلة؛ وإلا تُحيي مكافحة الإنتروبيا البيانات المحذوفة.
- **حُدّ متجهات الإصدارات.** استخدم متجهات مفهرسة بالنسخة المتماثلة (لا بالعميل) وإلا تنمو المتجهات بلا حد.
- **راقب الإصلاح.** راقب تراكمات التسليم الموحى به وتقدم مكافحة الإنتروبيا؛ فالنسخة المتماثلة التي لا تُصلح أبدًا تنجرف أبعد.
- **اختبر بحقن الأعطال.** اقتل العقد أثناء الكتابات، وقسّم الشبكة، وافحص أن القراءات تتقارب.

## استخدامات معروفة

- مخزن المفاتيح والقيم الداخلي Dynamo لدى Amazon، الموصوف في ورقة SOSP عام 2007.
- Apache Cassandra، بمستويات اتساق قابلة للضبط مثل ONE وQUORUM وALL.
- Riak، الذي احتفظ بالأشقاء ووفر أنواع بيانات CRDT.
- ScyllaDB، الذي يتبع نموذج النسخ في Cassandra.
- Project Voldemort، مخزن LinkedIn المستوحى من Dynamo.

## أنماط ذات صلة

- [النصاب](../النصاب/): قواعد الأغلبية والتداخل التي تقوم عليها W وR.
- [متجه الإصدارات](../متجه-الإصدارات/): يكشف الكتابات المتزامنة إلى المفتاح نفسه.
- [التجزئة المتسقة](../التجزئة-المتسقة/): تعيّن كل مفتاح لنسخه المتماثلة N.
- [نشر الشائعات](../نشر-الشائعات/): ينشر معلومات العضوية والإخفاق بلا منسّق مركزي.
- [نبضة القلب](../نبضة-القلب/): تخبر العقد أي النظراء أحياء لقرارات التسليم الموحى به.
- [النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/): قائد واحد يرتّب الكتابات؛ أبسط وأقوى، وأقل إتاحة.
- [النسخ المتماثل متعدد القادة](../النسخ-المتماثل-متعدد-القادة/): بضعة قادة يقبلون الكتابات ويوفّقون؛ معالجة تعارضات مماثلة، وطوبولوجيا مختلفة.
- [نوع البيانات المنسوخ الخالي من التعارض](../نوع-البيانات-المنسوخ-الخالي-من-التعارض/): قيم تدمج الأشقاء تلقائيًا وبشكل صحيح.

## المراجع وقراءات إضافية

- Giuseppe DeCandia وDeniz Hastorun وMadan Jampani وGunavardhan Kakulapati وAvinash Lakshman وAlex Pilchin وSwaminathan Sivasubramanian وPeter Vosshall وWerner Vogels، «Dynamo: Amazon's Highly Available Key-value Store»، Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP)، 2007. <https://doi.org/10.1145/1294261.1294281>
- Werner Vogels، «Amazon's Dynamo»، All Things Distributed، 2007. <https://www.allthingsdistributed.com/2007/10/amazons_dynamo.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 5، «Replication»، قسم «Leaderless Replication». <https://dataintensive.net/>
- Avinash Lakshman وPrashant Malik، «Cassandra: A Decentralized Structured Storage System»، ACM SIGOPS Operating Systems Review 44(2)، 2010. <https://doi.org/10.1145/1773912.1773922>
- Apache Cassandra، «Dynamo»، توثيق معمارية Cassandra. <https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023؛ ونمط «Quorum» متاح على martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/quorum.html>
- Peter Bailis وAli Ghodsi، «Eventual Consistency Today: Limitations, Extensions, and Beyond»، ACM Queue 11(3)، 2013.
- ويكيبيديا، «Dynamo (storage system)». <https://en.wikipedia.org/wiki/Dynamo_(storage_system)>
- ويكيبيديا، «Eventual consistency». <https://en.wikipedia.org/wiki/Eventual_consistency>
