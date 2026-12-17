---
title: النصاب
slug: النصاب
category: distributed-systems
kind: pattern
summary: اشترط حدًا أدنى من النسخ المتماثلة، مختارًا بحيث تتداخل أي مجموعتين كهاتين، للإقرار بقرار قبل أن يعامله النظام كمتخذ.
aliases:
  - النصاب
  - نصاب الأغلبية
  - إجماع النصاب
  - Quorum
  - Majority quorum
  - Quorum consensus
tags:
  - replication
  - consistency
  - fault-tolerance
  - distributed-systems
related:
  - النسخ-المتماثل-دون-قائد
  - القائد-والأتباع
  - باكسوس
  - السجل-المنسوخ
  - انتخاب-القائد
  - علامة-الحد-الأعلى
  - القيمة-ذات-الإصدار
  - الإيداع-على-مرحلتين
---
# النصاب

## ملخص

النصاب أصغر عدد من العقد يجب أن يتفق قبل أن يتصرف عنقود بناءً على قرار، مُحجَّم بحيث تتشارك أي نصابين عقدة واحدة على الأقل. والاختيار الكلاسيكي الأغلبية: مع خمس نسخ متماثلة، يجب أن تُقرّ ثلاث بكتابة قبل أن تُحسب، وأي أغلبية لاحقة مضمون أن تتضمن عقدة واحدة على الأقل رأتها. وتتيح النصابات لنظام منسوخ مواصلة العمل حين تكون بعض العقد معطلة مع منع نصفي عنقود منقسم من اتخاذ قرارات متعارضة.

## أسماء أخرى

نصاب الأغلبية (Majority quorum)، وإجماع النصاب (Quorum consensus). وحين تحمل النسخ المتماثلة أعدادًا مختلفة من الأصوات، يكون اسم Gifford الأصلي التصويت الموزون (weighted voting).

## الغرض

جعل قرار دائمًا ومرئيًا لكل قرار لاحق دون انتظار كل نسخة متماثلة، وضمان ألا تعتقد مجموعتان منفصلتان من العقد أبدًا أن كلتيهما تملك سلطة القرار.

## المشكلة

افترض أنك تخزّن مستويات مخزون مستودع على ثلاث نسخ متماثلة في ثلاث مناطق توفر، فلا يُضيّع فقدان منطقة البيانات. أبسط قاعدة، «اكتب إلى الثلاث وانتظر الثلاث»، تعني أن منطقة بطيئة أو مخفقة واحدة توقف كل كتابة. والقاعدة المعاكسة، «اكتب إلى أي واحدة وارجع»، سريعة ومتاحة دائمًا، لكن القارئ الذي يصادف أن يسأل نسخة متماثلة مختلفة يرى عدد المخزون القديم، وبعد انقسام شبكة يواصل الجانبان قبول كتابات تناقض بعضها. والمستودع الذي يبيع آخر وحدة مرتين لديه مشكلة خدمة عملاء، لا مشكلة نظرية.

تحتاج قاعدة بين الاثنتين: انتظر نسخًا متماثلة كافية يُضمن معها أن يجد القارئ أحدث كتابة، وقليلة بما يكفي ألا يوقف إخفاق أو اثنان النظام. وتحتاج أيضًا أن تحسم القاعدة نزاعات القيادة: أثناء [انقسام الشبكة](https://en.wikipedia.org/wiki/Network_partition)، يجوز لجانب واحد على الأكثر انتخاب قائد، وإلا انتهى بك الأمر في [انقسام الدماغ](https://en.wikipedia.org/wiki/Split-brain_(computing)) بقائدين يقبلان الكتابات.

## السياق والقوى المؤثرة

- **التوفر يريد مجموعات صغيرة.** كلما قلّت الإقرارات التي تنتظرها، تحملت إخفاقات أكثر وانخفض تأخيرك.
- **الاتساق يريد التداخل.** لا تجد القراءة أحدث كتابة إلا إن تقاطعت مجموعة العقد التي تسألها مع المجموعة التي أقرّت بالكتابة.
- **يحدد تأخيرَ الذيل أبطأُ عضو تنتظره.** انتظار أسرع أغلبية يخفي نسخة متماثلة بطيئة واحدة؛ وانتظار الكل يكشفها.
- **الانقسامات حتمية.** يجب أن تظل أي قاعدة تعطي إجابة واحدة حين ينقسم العنقود إلى اثنين.
- **حجم العنقود يكلف مالًا.** تحمّل إخفاقات أكثر يتطلب نسخًا متماثلة أكثر: `2f + 1` عقدة للنجاة من `f` إخفاقات انهيار بالأغلبيات.
- **للقراءات والكتابات مزائج مختلفة.** قد يفضّل حمل عمل كثيف القراءة نصابات قراءة صغيرة ونصابات كتابة كبيرة، أو العكس.

## الحل

عيّن لكل عملية حجم نصاب ولا تعاملها كمكتملة إلا حين يُقرّ بها ذلك العدد من العقد المتمايزة. مع `N` نسخة متماثلة، ونصاب كتابة `W`، ونصاب قراءة `R`، اختر الأحجام بحيث:

- `W + R > N`: يتداخل كل نصاب قراءة مع كل نصاب كتابة، فترى القراءة نسخة واحدة على الأقل من أحدث كتابة مُقرّة.
- `W > N / 2`: يتداخل أي نصابي كتابة، فلا يمكن الإقرار بكتابتين متعارضتين كلتيهما دون أن تكون إحداهما مرئية للأخرى.

تحقق الأغلبية، `floor(N / 2) + 1`، الشرطين للقراءات والكتابات، ولهذا تستخدمها بروتوكولات الإجماع مثل [باكسوس](../باكسوس/) وRaft لانتخاب القائد ونسخ السجل. والتداخل تطبيق مباشر لـ[مبدأ برج الحمام](https://en.wikipedia.org/wiki/Pigeonhole_principle): مجموعتان كلٌّ منهما أكبر من نصف `N` لا يمكن أن تتسعا في `N` عقدة دون تشارك واحدة.

المشاركون:

- **النسخ المتماثلة**: العقد التي تخزّن البيانات أو تدلي بالأصوات.
- **المنسّق**: مكتبة العميل، أو الوكيل، أو القائد الذي يرسل طلبًا إلى النسخ المتماثلة ويعدّ الاستجابات.
- **سياسة النصاب**: قيم `N`، و`R`، و`W` (أو أوزان الأصوات) وقاعدة اختيار أي النسخ المتماثلة تُسأل.
- **الإصدار**: كل قيمة مخزنة تحمل إصدارًا، فيستطيع المنسّق معرفة أي الاستجابات التي تلقاها الأحدث. انظر [القيمة ذات الإصدار](../القيمة-ذات-الإصدار/).

النصاب لبنة بناء، لا بروتوكولًا كاملًا. ففي [القائد والأتباع](../القائد-والأتباع/)، يعدّ القائد إقرارات التابعين لتقرير متى يُثبَّت إدخال، ويقدّم [علامة الحد الأعلى](../علامة-الحد-الأعلى/) لديه وفقًا لذلك. وفي [النسخ المتماثل دون قائد](../النسخ-المتماثل-دون-قائد/)، يعدّ العملاء أو المنسّقون استجابات النسخ المتماثلة مباشرة. وفي [انتخاب القائد](../انتخاب-القائد/)، يحتاج المرشح أصواتًا من نصاب للفوز.

## البنية

```mermaid
sequenceDiagram
    participant C as Coordinator
    participant A as Replica A
    participant B as Replica B
    participant D as Replica C (slow)
    C->>A: put(sku-42, 17, v8)
    C->>B: put(sku-42, 17, v8)
    C->>D: put(sku-42, 17, v8)
    A-->>C: ack
    B-->>C: ack
    Note over C: W = 2 reached, write succeeds
    D-->>C: ack (late, ignored)
    C->>A: get(sku-42)
    C->>D: get(sku-42)
    A-->>C: 17 @ v8
    D-->>C: 17 @ v8
    Note over C: R = 2 reached, return newest version
```

مع `N = 3`، و`W = 2`، و`R = 2`، يرسل المنسّق كل طلب إلى كل النسخ المتماثلة ويرجع بمجرد أن يجيب عدد كافٍ. وتنجح الكتابة حالما تُقرّ بها A وB. والقراءة اللاحقة التي تصادف أن تصل إلى A وC لا تزال تتضمن A، التي تحمل الإصدار 8، فيرجعه المنسّق. ولو أجابت C بإصدار أقدم، لكتب المنسّق أيضًا الإصدار 8 عائدًا إلى C (إصلاح القراءة).

## مثال

المثال منسّق لمستويات المخزون المنسوخة عبر ثلاث مناطق. وقلبه مساعد يُحلّ بمجرد نجاح `needed` استدعاءً ويخفق بمجرد أن يصبح النصاب مستحيلًا.

```typescript
interface Versioned<T> {
  value: T;
  version: number; // assigned by the writer, for example from a Lamport or hybrid clock
}

interface Replica<T> {
  readonly id: string;
  put(key: string, entry: Versioned<T>): Promise<void>;
  get(key: string): Promise<Versioned<T> | undefined>;
}

export class QuorumNotReachedError extends Error {
  constructor(
    readonly needed: number,
    readonly succeeded: number,
    readonly failures: readonly unknown[],
  ) {
    super(`quorum not reached: needed ${needed}, got ${succeeded}`);
    this.name = "QuorumNotReachedError";
  }
}

function awaitQuorum<T>(calls: Promise<T>[], needed: number, timeoutMs: number): Promise<T[]> {
  return new Promise((resolve, reject) => {
    const results: T[] = [];
    const failures: unknown[] = [];
    let done = false;

    const finish = (error?: Error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      if (error) reject(error);
      else resolve([...results]);
    };
    const timer = setTimeout(
      () => finish(new QuorumNotReachedError(needed, results.length, failures)),
      timeoutMs,
    );

    for (const call of calls) {
      call.then(
        (result) => {
          results.push(result);
          if (results.length >= needed) finish();
        },
        (error: unknown) => {
          failures.push(error);
          if (calls.length - failures.length < needed) {
            finish(new QuorumNotReachedError(needed, results.length, failures));
          }
        },
      );
    }
  });
}

interface QuorumPolicy {
  writeQuorum: number;
  readQuorum: number;
  timeoutMs: number;
}

export class QuorumStore<T> {
  constructor(
    private readonly replicas: readonly Replica<T>[],
    private readonly policy: QuorumPolicy,
  ) {
    const n = replicas.length;
    if (policy.writeQuorum + policy.readQuorum <= n) throw new Error("R + W must exceed N");
    if (policy.writeQuorum * 2 <= n) throw new Error("W must be a majority of N");
  }

  async write(key: string, entry: Versioned<T>): Promise<void> {
    const calls = this.replicas.map((r) => r.put(key, entry));
    await awaitQuorum(calls, this.policy.writeQuorum, this.policy.timeoutMs);
  }

  async read(key: string): Promise<Versioned<T> | undefined> {
    const calls = this.replicas.map(async (replica) => ({ replica, entry: await replica.get(key) }));
    const responses = await awaitQuorum(calls, this.policy.readQuorum, this.policy.timeoutMs);

    let newest: Versioned<T> | undefined;
    for (const { entry } of responses) {
      if (entry && (!newest || entry.version > newest.version)) newest = entry;
    }
    if (newest) this.repair(key, newest, responses);
    return newest;
  }

  private repair(
    key: string,
    newest: Versioned<T>,
    responses: { replica: Replica<T>; entry: Versioned<T> | undefined }[],
  ): void {
    for (const { replica, entry } of responses) {
      if (!entry || entry.version < newest.version) {
        replica.put(key, newest).catch(() => undefined); // best effort; anti-entropy catches the rest
      }
    }
  }
}
```

يبدو استخدامه لمستويات المخزون هكذا. تقارن النسخ المتماثلة الإصدارات عند `put` وتحتفظ بالأعلى، فلا تستطيع كتابة متأخرة أو مكررة الكتابة فوق بيانات أحدث.

```typescript
interface StockLevel { sku: string; onHand: number; warehouse: string }

declare function replicaClient(zone: string): Replica<StockLevel>;
declare function nextVersion(): number; // from a hybrid logical clock in practice

const stock = new QuorumStore<StockLevel>(
  [replicaClient("us-east-1a"), replicaClient("us-east-1b"), replicaClient("us-east-1c")],
  { writeQuorum: 2, readQuorum: 2, timeoutMs: 250 },
);

export async function recordPick(sku: string, quantity: number): Promise<StockLevel> {
  const current = await stock.read(sku);
  const onHand = (current?.value.onHand ?? 0) - quantity;
  if (onHand < 0) throw new Error(`insufficient stock for ${sku}`);
  const next = { sku, onHand, warehouse: "reno-1" };
  await stock.write(sku, { value: next, version: nextVersion() });
  return next;
}
```

كن صادقًا بشأن ما تضمنه هذه الشيفرة. تضمن قراءات النصاب وكتاباته أن القراءة التي تبدأ بعد اكتمال كتابة ترى تلك الكتابة. ولا تجعل `recordPick` آمنة حين يشغّلها منتقيان بتزامن: قد يقرأ كلاهما 5، وقد يكتب كلاهما 4. فالقراءة والتعديل والكتابة تحتاج كتابة شرطية (قارن الإصدار الذي قرأته)، أو قائدًا واحدًا لكل مفتاح، أو إجماعًا. ولهذا تستخدم أغلب الأنظمة التي تحتاج ضمانات قوية النصابات داخل بروتوكول قائم على قائد لا وحدها.

## متى تستخدمه

- حين تنسخ البيانات عبر نطاقات الإخفاق وتريد أن تستمر الكتابات حين تكون أقلية من النسخ المتماثلة معطلة.
- حين تنتخب قائدًا أو تمنح قفلًا ويجب أن تضمن فوز مرشح واحد على الأكثر، حتى أثناء انقسام.
- حين تثبّت إدخالات في سجل منسوخ وتحتاج قاعدة لمتى يكون الإدخال دائمًا.
- حين تريد إخفاء تأخير ذيل نسخة متماثلة بطيئة واحدة بالرجوع بعد أن تجيب أسرع أغلبية.
- حين تحتاج اتساقًا قابلًا للضبط لكل عملية، مقايضًا أحجام نصابي القراءة والكتابة بالتأخير.

## متى لا تستخدمه

- حين تلبي عقدة واحدة، أو خادم أساسي بنسخ احتياطية لا تزامنية، احتياجات الدوام لديك مسبقًا، ولا تشتري رحلات الذهاب والإياب الإضافية شيئًا.
- حين لا تملك إلا نسختين متماثلتين. فأغلبية اثنتين اثنتان، فلا يتحمل النصاب أي إخفاق؛ أضف عقدة ثالثة أو شاهدًا خفيفًا.
- حين تحتاج تثبيتًا ذريًا عبر مجموعات بيانات مختلفة، يجب أن تقول كلٌّ منها نعم؛ فذلك [الإيداع على مرحلتين](../الإيداع-على-مرحلتين/)، حيث يصوّت كل مشارك، لا أغلبية.
- حين قد تكذب العقد أو تُخترق. فنصابات أعطال الانهيار تفترض عقدًا نزيهة؛ وتحمّل [العطل البيزنطي](https://en.wikipedia.org/wiki/Byzantine_fault) يحتاج نصابات أكبر (عادةً `3f + 1` عقدة).
- حين تكون كتاباتك خالية من التعارض طبيعيًا وتفضّل التوفر فوق كل شيء؛ فقد يناسب [نوع البيانات المنسوخ الخالي من التعارض](../نوع-البيانات-المنسوخ-الخالي-من-التعارض/) مع «اكتب إلى أي نسخة متماثلة» أكثر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتحمل إخفاق أقلية من العقد دون فقدان البيانات أو التوفر | يحتاج `2f + 1` نسخة متماثلة للنجاة من `f` إخفاقات، ما يرفع كلفة العتاد |
| يمنع انقسام الدماغ: لا يستطيع إلا جانب واحد من الانقسام تشكيل أغلبية | يصبح جانب الأقلية من الانقسام غير متاح للكتابات |
| يتبع التأخير أسرع نصاب، مخفيًا نسخة متماثلة بطيئة | تتصل كل عملية بعدة عقد، ما يرفع حمل الشبكة |
| قابل للضبط: يقايض `R` و`W` تأخير القراءة بتأخير الكتابة | تداخل النصاب وحده لا يعطي قابلية الخطية ولا قراءة وتعديل وكتابة آمنة |
| حجة أمان بسيطة واضحة رياضيًا | تتباطأ العناقيد الأكبر: أغلبية تسع خمس رحلات ذهاب وإياب |

التوتر المحوري بين التوفر والاتفاق. تقول [مبرهنة CAP](https://en.wikipedia.org/wiki/CAP_theorem) إنك يجب أن تختار أثناء الانقسام، والنصاب طريقة دقيقة للاختيار: يبقى جانب الأغلبية متسقًا ومتاحًا، ويتوقف جانب الأقلية. وهذا عادةً ما تريده للبيانات الوصفية، والقيادة، والمال. وللبيانات التي يكون فيها بقاؤها قابلة للكتابة في كل مكان أهم من الاتفاق، خفّف النصاب (النصابات المتساهلة، والتسليم الملمَّح) وحل التعارضات لاحقًا بـ[متجه الإصدارات](../متجه-الإصدارات/) أو أنواع CRDT.

## ملاحظات التنفيذ

- **استخدم أحجام عناقيد فردية.** أربع عقد تتحمل إخفاقًا واحدًا، مثل ثلاث، بكلفة أعلى.
- **عُدّ العقد المتمايزة، لا الاستجابات.** الطلب المعاد الذي تجيب عليه النسخة المتماثلة نفسها مرتين صوت واحد.
- **أصدِر كل شيء.** بلا إصدارات، لا يستطيع المنسّق معرفة أي استجابة الأحدث. استخدم [ساعة لامبورت](../ساعة-لامبورت/)، أو [الساعة المنطقية الهجينة](../الساعة-المنطقية-الهجينة/)، أو فهرسًا يعيّنه القائد.
- **النصابات المرنة.** بيّن Howard وMalkhi وSpiegelman أن Paxos لا يحتاج إلا أن تتقاطع نصابات انتخاب القائد مع نصابات النسخ، لا أن تتقاطع نصابات النسخ مع بعضها. وهذا يتيح لك تقليص نصاب الكتابة في الحالة الشائعة.
- **النصابات المتساهلة.** تقبل المخازن بأسلوب Dynamo الكتابات على عقد بديلة أثناء الإخفاقات وتعيدها لاحقًا. ويتحسن التوفر؛ ولا يصمد ضمان التداخل ما دامت التلميحات معلقة.
- **الأصوات الموزونة.** يعطي مخطط Gifford النسخ المتماثلة أوزانًا مختلفة، فيستطيع مركز بيانات جيد الاتصال أن يُحسب أكثر من آخر بعيد. وتنطبق قاعدة التقاطع على مجموع الأوزان.
- **تغييرات العضوية خطرة.** تغيير `N` بينما العمليات جارية قد ينشئ نصابين لا يتداخلان. ويوجد الإجماع المشترك والتغييرات أحادية الخادم في Raft لمعالجة ذلك.
- **اختبر الانقسامات.** حاكِ انقسام 2-3 في عنقود من خمس عقد وتحقق من أن جانب العقد الثلاث وحده يقبل الكتابات.

## استخدامات معروفة

- تثبّت المخازن القائمة على Raft مثل etcd، وConsul، وCockroachDB إدخالات السجل حالما تملكها أغلبية من النسخ المتماثلة.
- يتطلب بروتوكول Zab في Apache ZooKeeper أغلبية لانتخاب القائد ولتثبيت التحديثات.
- يقدّم Apache Cassandra مستويات اتساق لكل طلب مثل `QUORUM` و`LOCAL_QUORUM`.
- تصف ورقة Dynamo من Amazon قيم `N`، و`R`، و`W` قابلة للتهيئة مع نصابات متساهلة وتسليم ملمَّح؛ ويكشف Riak المقابض نفسها.
- يستخدم نصاب متحكمات KRaft في Apache Kafka تصويت الأغلبية للبيانات الوصفية للعنقود.

## أنماط ذات صلة

- [النسخ المتماثل دون قائد](../النسخ-المتماثل-دون-قائد/): يطبّق نصابات القراءة والكتابة مباشرة، بلا قائد في المسار.
- [القائد والأتباع](../القائد-والأتباع/): يعدّ القائد إقرارات التابعين مقابل نصاب لتقرير ما المثبت.
- [باكسوس](../باكسوس/): بروتوكول إجماع يقوم أمانه على تقاطع النصابات عبر المراحل.
- [السجل المنسوخ](../السجل-المنسوخ/): يثبّت كل إدخال سجل حالما يحمله نصاب.
- [انتخاب القائد](../انتخاب-القائد/): لا يصبح مرشح قائدًا إلا بأصوات من نصاب.
- [علامة الحد الأعلى](../علامة-الحد-الأعلى/): تعلّم آخر فهرس سجل أقرّ به نصاب.
- [القيمة ذات الإصدار](../القيمة-ذات-الإصدار/): تتيح لمنسّق اختيار الأحدث من عدة استجابات نصاب.
- [الإيداع على مرحلتين](../الإيداع-على-مرحلتين/): يتطلب أصواتًا بالإجماع من مشاركين متمايزين بدلًا من أغلبية من النسخ المتماثلة.

## المراجع وقراءات إضافية

- David K. Gifford، «Weighted Voting for Replicated Data»، Proceedings of the 7th ACM Symposium on Operating Systems Principles (SOSP)، 1979.
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. فصل «Quorum». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «Quorum»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/quorum.html>
- Giuseppe DeCandia وزملاؤه، «Dynamo: Amazon's Highly Available Key-value Store»، SOSP، 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Heidi Howard وDahlia Malkhi وAlexander Spiegelman، «Flexible Paxos: Quorum intersection revisited»، 2016. <https://arxiv.org/abs/1608.06696>
- Diego Ongaro وJohn Ousterhout، «In Search of an Understandable Consensus Algorithm»، USENIX Annual Technical Conference، 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 5، «Replication». <https://dataintensive.net/>
- توثيق Apache Cassandra، «Dynamo». <https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- ويكيبيديا، «Quorum (distributed computing)». <https://en.wikipedia.org/wiki/Quorum_(distributed_computing)>
