---
title: الأقسام الثابتة
slug: الأقسام-الثابتة
category: distributed-systems
kind: pattern
summary: قسّم فضاء المفاتيح مسبقًا إلى عدد ثابت سخي من الأقسام، واربط المفاتيح بالأقسام بالتجزئة، وانقل أقسامًا كاملة بين العقد مع تغيّر العنقود.
aliases:
  - الأقسام الثابتة
  - الأقسام الافتراضية
  - الدلاء الافتراضية
  - التقسيم بالتجزئة المسبق
  - Fixed Partitions
  - Virtual Partitions
  - Virtual Buckets
  - Pre-Split Hash Partitioning
tags:
  - partitioning
  - sharding
  - scalability
  - distributed-systems
related:
  - أقسام-نطاقات-المفاتيح
  - التجزئة-المتسقة
  - القائد-والأتباع
  - نشر-الشائعات
  - نبضة-القلب
  - النسخ-المتماثل-الأساسي-والنسخة
  - السجل-المنسوخ
---
# الأقسام الثابتة

## ملخص

تقسّم الأقسام الثابتة البيانات إلى أقسام منطقية أكثر بكثير من عدد عقدك، وتثبّت ذلك العدد طوال عمر العنقود. ويُجزَّأ المفتاح دائمًا إلى القسم نفسه، فلا يتغير ربط المفتاح بالقسم أبدًا. وحين تنضم العقد أو تغادر، ينقل العنقود أقسامًا كاملة بين العقد ويحدّث جدول أقسام صغيرًا، بدلًا من إعادة تجزئة المفاتيح المنفردة وإعادة خلطها.

## أسماء أخرى

الأقسام الافتراضية (virtual partitions)، والدلاء الافتراضية (virtual buckets، ويسميها Couchbase باسم vBuckets)، والخانات (slots، خانات التجزئة الـ16,384 في Redis Cluster)، أو التقسيم بالتجزئة المسبق (pre-split hash partitioning).

## الغرض

إبقاء الربط من مفتاح إلى قسمه مستقرًا إلى الأبد، حتى لا يغيّر توسيع العنقود إلا أي عقدة تملك كل قسم، وحتى تكون البيانات التي يجب نقلها أثناء إعادة الموازنة محدودة، وقابلة للتنبؤ، ومنقولة في وحدات كبيرة قابلة للإدارة.

## المشكلة

افترض أنك تشغّل مخزن طلبات عبر ثلاث عقد وتختار العقدة بالصيغة البديهية: جزّئ معرّف الطلب، ثم خذ الناتج بباقي القسمة على عدد العقد. ينجح ذلك في اليوم الأول. ثم تقترب الجمعة السوداء، فتضيف عقدة رابعة، وتتغير الصيغة من `hash % 3` إلى `hash % 4`. فيرتبط الآن نحو ثلاثة أرباع كل المفاتيح بعقدة مختلفة. وتبدأ كل عقدة بث أغلب بياناتها إلى كل عقدة أخرى، وتبرد الذاكرات المؤقتة، وطوال الساعات التي يستغرقها الترحيل، لا يستطيع العنقود القول بيقين أين يعيش أي طلب.

السبب الجذري أن عدد العقد يقبع داخل صيغة توضيع المفاتيح. فأي تغيير في حجم العنقود يغيّر الإجابة لأغلب المفاتيح. تريد مخطط توضيع تنقل فيه إضافة عقدة واحدة من أربع نحو ربع البيانات، كلها إلى العقدة الجديدة، ويُجاب فيه عن «أي عقدة تحمل الطلب 81723؟» ببحث في جدول صغير يتغير ذريًا.

## السياق والقوى المؤثرة

- **تتغير أحجام العناقيد.** تُضاف العقد للسعة، وتُزال للكلفة، وتُفقد بالإخفاقات. ويجب أن ينجو التوضيع من الثلاثة.
- **نقل البيانات مكلف.** نسخ البيانات يستهلك الشبكة، والقرص، والمعالج، وينافس الحركة الحية. تريد نقل أقل ما يمكن، وفي وحدات تستطيع تتبعها.
- **يجب أن يكون التوجيه رخيصًا.** يحتاج كل طلب إيجاد العقدة الصحيحة. وجدول ضئيل قابل للتخزين المؤقت أرخص من دليل لكل مفتاح.
- **يجب أن يبقى الحمل متساويًا.** ينبغي أن تنتشر الأقسام بالتساوي عبر العقد، حتى حين يختلف عدد العقد مع الوقت.
- **يجب الاتفاق على بعض البيانات الوصفية.** يحتاج كل عميل وعقدة الرؤية نفسها لمن يملك ماذا، وإلا تذهب الطلبات إلى المكان الخاطئ.
- **يصعب تغيير عدد الأقسام لاحقًا.** اختياره منخفضًا جدًا يحد نموك؛ واختياره مرتفعًا بشكل سخيف يهدر العبء لكل قسم.

## الحل

اختر عدد أقسام مسبقًا أكبر بكثير من عدد العقد الذي تتوقعه، مثلًا 271، أو 1,024، أو 16,384، ولا تغيّره أبدًا. واربط مفتاحًا بقسم بـ[دالة تجزئة](https://en.wikipedia.org/wiki/Hash_function) مستقرة: `partition = hash(key) % partitionCount`. ولأن `partitionCount` ثابت، فقسم المفتاح ثابت أيضًا.

بشكل منفصل، احتفظ بـ**جدول أقسام** يعيّن كل قسم لعقدة. وذلك الجدول الشيء الوحيد الذي يتغير حين يتغير العنقود. فحين تنضم عقدة، يختار العنقود بعض الأقسام من أكثر العقد انشغالًا، وينسخها إلى العقدة الجديدة، ثم يقلب الملكية في الجدول. وحين تموت عقدة، تُعاد تعيين أقسامها للناجين (عادةً للعقد التي تحمل أصلًا نسخًا متماثلة منها).

المشاركون:

- **دالة التقسيم**: تجزئة حتمية من المفتاح إلى معرّف القسم. ويجب أن تكون متطابقة عبر اللغات وإصدارات العميل، فاختر تجزئة محددة جيدًا، لا التجزئة المدمجة في وقت تشغيل.
- **جدول الأقسام**: يربط كل معرّف قسم بمالكه (ومع النسخ، بتابعيه). ويحمل رقم إصدار حتى يمكن كشف النسخ البائتة.
- **المنسّق**: المكوّن الذي يحسب التعيينات وينشر إصدارات جديدة من الجدول. وفي أنظمة كثيرة يكون هذا عنقودًا صغيرًا متسقًا بقوة (يسميه Joshi النواة المتسقة) أو قائدًا منتخبًا.
- **عقد التخزين**: تحمل البيانات للأقسام التي تملكها وترفض الطلبات للأقسام التي لا تملكها.
- **العملاء أو الموجّهات**: تخزّن جدول الأقسام مؤقتًا وتوجّه كل طلب مباشرة إلى المالك، محدّثةً الجدول حين تقول عقدة «ليس لي».

هذا [تقسيم](https://en.wikipedia.org/wiki/Partition_(database))، كثيرًا ما يُسمى [تشظية](https://en.wikipedia.org/wiki/Shard_(database_architecture))، بطبقة توجيه غير مباشر إضافية واحدة. وتكلف الطبقة بحثًا في جدول وتشتري لك توضيع مفاتيح مستقرًا.

## البنية

```mermaid
flowchart LR
    Client["Client or router"] -->|"hash(key) % 1024"| PID["Partition ID"]
    PID -->|"lookup"| Table["Partition table v42"]
    Table -->|"partition 17 owned by node B"| NodeB["Node B"]
    Coordinator["Coordinator"] -->|"publishes new versions"| Table
    Coordinator -->|"move partition 17 to node D"| NodeB
    NodeB -->|"copy partition data"| NodeD["Node D"]
```

لا يسأل العميل المنسّق أبدًا أين يعيش مفتاح على مسار الطلب. بل يجزّئ المفتاح، ويبحث عن القسم في جدوله المخزن مؤقتًا، ويرسل الطلب إلى تلك العقدة. ولا يتدخل المنسّق إلا حين تتغير العضوية: يقرر أي الأقسام تنتقل، وينسّق النسخ، وينشر إصدار جدول جديدًا. والعقدة التي تتلقى طلبًا لقسم لم تعد تملكه ترد بخطأ يحمل إصدار جدولها الأحدث، فيحدّث العميل ويعيد المحاولة.

## مثال

تستخدم دالة التقسيم FNV-1a، تجزئة بسيطة سهلة الاستنساخ بتطابق في أي لغة. ويُبقي معيد الموازنة كل قسم حيث هو ما لم يكن مالكه قد ذهب أو تجاوز حصته العادلة، ما يُبقي النقل عند الحد الأدنى.

```typescript
export type NodeId = string;

export const PARTITION_COUNT = 1024;

export function fnv1a32(input: string): number {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(input)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0; // unsigned 32-bit
}

export function partitionFor(key: string, partitionCount = PARTITION_COUNT): number {
  return fnv1a32(key) % partitionCount;
}

export interface PartitionTable {
  readonly version: number;
  readonly owners: readonly NodeId[]; // index is the partition ID
}

export interface PartitionMove {
  partition: number;
  from: NodeId | undefined;
  to: NodeId;
}

function quotas(nodes: readonly NodeId[], partitionCount: number): Map<NodeId, number> {
  const sorted = [...nodes].sort();
  const base = Math.floor(partitionCount / sorted.length);
  const remainder = partitionCount % sorted.length;
  return new Map(sorted.map((node, i) => [node, base + (i < remainder ? 1 : 0)]));
}

export function rebalance(
  current: PartitionTable | undefined,
  nodes: readonly NodeId[],
  partitionCount = PARTITION_COUNT,
): { table: PartitionTable; moves: PartitionMove[] } {
  if (nodes.length === 0) throw new Error("cannot assign partitions to an empty cluster");
  const quota = quotas(nodes, partitionCount);
  const counts = new Map<NodeId, number>(nodes.map((n) => [n, 0]));
  const owners: (NodeId | undefined)[] = new Array(partitionCount).fill(undefined);
  const orphans: number[] = [];

  // Pass 1: keep partitions on live owners that are within their quota.
  for (let p = 0; p < partitionCount; p++) {
    const owner = current?.owners[p];
    if (owner !== undefined && quota.has(owner) && counts.get(owner)! < quota.get(owner)!) {
      owners[p] = owner;
      counts.set(owner, counts.get(owner)! + 1);
    } else {
      orphans.push(p);
    }
  }

  // Pass 2: hand orphaned or excess partitions to nodes below quota.
  const moves: PartitionMove[] = [];
  const underloaded = [...quota.keys()];
  for (const p of orphans) {
    const target = underloaded.find((n) => counts.get(n)! < quota.get(n)!)!;
    owners[p] = target;
    counts.set(target, counts.get(target)! + 1);
    moves.push({ partition: p, from: current?.owners[p], to: target });
  }

  return {
    table: { version: (current?.version ?? 0) + 1, owners: owners as NodeId[] },
    moves,
  };
}
```

يخزّن الموجّه جدولًا مؤقتًا ويحدّثه حين تبلّغ عقدة عن إصدار أحدث.

```typescript
export class WrongOwnerError extends Error {
  constructor(public readonly partition: number, public readonly latestVersion: number) {
    super(`partition ${partition} has moved; table version ${latestVersion}`);
  }
}

interface NodeClient {
  get(node: NodeId, partition: number, key: string): Promise<string | undefined>;
}

export class PartitionRouter {
  constructor(
    private table: PartitionTable,
    private readonly fetchTable: () => Promise<PartitionTable>,
    private readonly nodes: NodeClient,
  ) {}

  async get(key: string): Promise<string | undefined> {
    const partition = partitionFor(key);
    for (let attempt = 0; attempt < 3; attempt++) {
      const owner = this.table.owners[partition];
      try {
        return await this.nodes.get(owner, partition, key);
      } catch (error) {
        if (!(error instanceof WrongOwnerError)) throw error;
        if (error.latestVersion > this.table.version) this.table = await this.fetchTable();
      }
    }
    throw new Error(`could not reach the owner of partition ${partition}`);
  }
}

// Growing an order store from three nodes to four.
const { table: v1 } = rebalance(undefined, ["orders-a", "orders-b", "orders-c"]);
const { table: v2, moves } = rebalance(v1, ["orders-a", "orders-b", "orders-c", "orders-d"]);

console.log(partitionFor("order-81723"));                  // stable forever
console.log(moves.length);                                 // 256 of 1024 partitions move
console.log(moves.every((m) => m.to === "orders-d"));      // true: only the new node receives data
console.log(v2.version);                                   // 2
```

قارن ذلك بالتوضيع بباقي القسمة على عدد العقد، حيث كان الانتقال من ثلاث عقد إلى أربع سينقل ما يعادل نحو 768 قسمًا من المفاتيح، وفي كل الاتجاهات دفعة واحدة. هنا ينتقل ربع البيانات بالضبط، وكله إلى العقدة التي لديها سعة.

نسخ البيانات نفسه بنية تحتية، غير معروض هنا. والتسلسل النموذجي: يبدأ المالك الجديد متابعة سجل القسم نسخةً متماثلة، ويلحق، وينشر المنسّق إصدار الجدول الذي يجعله المالك، ثم يحذف المالك القديم نسخته حالما تنتهي الطلبات قيد النقل.

## متى تستخدمه

- حين تقسّم بالتجزئة لأن الوصول بالمفتاح الدقيق (الطلبات بالمعرّف، والجلسات بالرمز، والسلال بالمستخدم) ونادرًا ما تحتاج مسوحات نطاقات.
- حين ينمو العنقود ويتقلص مع الوقت، وتريد أن تنقل إعادة الموازنة مقدارًا قابلًا للتنبؤ ومحدودًا من البيانات.
- حين تستطيع تقدير الحجم الأقصى للعنقود، فتختار عدد أقسام بهامش (قاعدة شائعة عشرة أقسام على الأقل لكل عقدة عند أكبر حجم تتوقعه).
- حين تملك أصلًا، أو تستطيع تشغيل، مكانًا متسقًا بقوة لتخزين جدول الأقسام.
- حين تريد وحدات تشغيلية: نقل «القسم 17»، أو نسخه، أو نسخه احتياطيًا، أو خنقه أسهل في الاستدلال من نقل مجموعة ضبابية من المفاتيح.

## متى لا تستخدمه

- حين يعتمد حمل عملك على استعلامات النطاقات على مفاتيح مرتبة (سلاسل زمنية، وقوائم أبجدية، ومسوحات بالبادئة). فالتجزئة تبعثر الجيران عبر الأقسام؛ استخدم [أقسام نطاقات المفاتيح](../أقسام-نطاقات-المفاتيح/) بدلًا من ذلك.
- حين لا تستطيع التنبؤ بالنمو إطلاقًا وقد تصبح البيانات لكل قسم في النهاية أكبر من أن تُنقل. فتقسيم نطاقات المفاتيح يستطيع تقسيم الأقسام ديناميكيًا؛ والأقسام الثابتة لا تستطيع بلا إعادة تقسيم مُربكة.
- حين تكون مجموعة البيانات صغيرة بما يكفي لعقدة واحدة أو أساسي واحد بنسخ متماثلة. فالتقسيم يضيف كلفة توجيه وتشغيل لا تحتاجها.
- حين لا تملك مكانًا موثوقًا للاتفاق على جدول الأقسام. فبلا اتفاق، قد تعتقد عقدتان كلتاهما أنهما تملكان قسمًا.
- حين تحتاج توضيعًا نديًا بلا أي جدول مركزي. فـ[التجزئة المتسقة](../التجزئة-المتسقة/) تتيح لكل عقدة حساب التوضيع من العضوية وحدها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يتغير قسم المفتاح أبدًا، فمنطق التوجيه تافه ومستقر | عدد الأقسام ثابت؛ وتغييره يعني إعادة تقسيم كاملة |
| تنقل إعادة الموازنة أقسامًا كاملة، فلا ينتقل إلا ما يجب نقله | الأقسام القليلة جدًا تحد النمو؛ والكثيرة جدًا تضيف عبء ذاكرة، وملفات، ونسخ لكل قسم |
| الأقسام وحدات طبيعية للنسخ، والنسخ الاحتياطي، والخنق | يحتاج جدول أقسام متسقًا بقوة ومن يديره |
| الانتشار المتساوي عبر العقد سهل الحساب والتحقق | تدمر التجزئة ترتيب المفاتيح، فتضرب مسوحات النطاقات كل قسم |
| يستطيع العملاء التوجيه مباشرة إلى المالكين بجدول صغير مخزن مؤقتًا | لا يزال المفتاح الساخن يهبط على قسم واحد؛ والأقسام الأكثر لا تنشره |

التوتر المحوري اختيار عدد الأقسام. العدد الأكبر يعطيك موازنة أدق ومساحة للنمو، لكن كل قسم يحمل كلفًا ثابتة: ملفات مفتوحة، وتدفقات نسخ، ومدخلات بيانات وصفية، وانتخابات قادة إن كان كل قسم مجموعة منسوخة. والعدد الأصغر رخيص التشغيل لكنه يحد عدد العقد التي تستطيع المشاركة بفائدة ويجعل كل نقل أكبر. اختر العدد من أكبر عنقود متوقع، واضربه للهامش، واقبل أن الاختيار قريب من الدائم.

## ملاحظات التنفيذ

- **اختر تجزئة قابلة للنقل.** كثيرًا ما تجعل أوقات تشغيل اللغات تجزئة النصوص المدمجة عشوائية أو تغيّرها بين الإصدارات. استخدم خوارزمية منشورة (FNV-1a، أو MurmurHash3، أو CRC32، أو xxHash) واختبر أن كل عميل ينتج القسم نفسه لقائمة ثابتة من المفاتيح.
- **جزّئ الجزء الصحيح من المفتاح.** إن وجب أن تعيش السجلات المترابطة معًا (طلب وبنود سطوره)، جزّئ البادئة المشتركة فقط، مثل معرّف العميل. ووسوم التجزئة في Redis Cluster مثال على هذه الفكرة.
- **أصدِر الجدول.** ينبغي أن ترفض العقد الطلبات للأقسام التي لا تملكها وتضمّن أحدث إصدار جدول تعرفه. والعملاء الذين يرون إصدارًا أحدث يحدّثون. وهذا يتجنب قناة دفع منفصلة للجدول.
- **انقل الأقسام على مراحل.** انسخ، والحق، وبدّل الملكية، ثم احذف. ولا تحذف المصدر أبدًا حتى يُثبَّت إصدار الجدول الجديد ويؤكد المالك الجديد أنه يخدم.
- **اخنق الترحيلات.** حدّ عدد الأقسام المنقولة في آن حتى لا تُجوّع إعادة الموازنة الحركة الحية.
- **اجمعه مع النسخ.** لكل قسم عادةً قائد وتابعون ([القائد والأتباع](../القائد-والأتباع/)). وحين تخفق عقدة، رقِّ التابعين الموجودين بدلًا من نسخ البيانات من الصفر.
- **انشر تغييرات العضوية بحذر.** في العناقيد بلا منسّق مركزي، يمكن نشر جدول الأقسام بـ[نشر الشائعات](../نشر-الشائعات/)، لكنك تحتاج حينها طريقة لحسم الإصدارات المتعارضة.

## استخدامات معروفة

- يثبّت Apache Kafka عدد الأقسام لكل موضوع عند الإنشاء ويربط مفاتيح السجلات بالأقسام بالتجزئة؛ وزيادته لاحقًا تغيّر الربط للسجلات ذات المفاتيح، ولهذا يُختار العدد بعناية.
- يوزع Hazelcast البيانات عبر 271 قسمًا افتراضيًا وينقل أقسامًا كاملة حين ينضم الأعضاء أو يغادرون.
- يربط Couchbase Server المفاتيح بـ1,024 vBucket وينقل الـvBuckets بين العقد أثناء إعادة الموازنة.
- يقسم Redis Cluster فضاء المفاتيح إلى 16,384 خانة تجزئة وينقل الخانات بين العقد.
- يستخدم Riak حلقة أقسام ثابتة الحجم (عقد افتراضية) تُختار عند إنشاء العنقود.
- تصف ورقة Dynamo من Amazon صيغة بـQ قسمًا متساوي الحجم بوصفها الاستراتيجية ذات أفضل خصائص الموازنة والإقلاع.

## أنماط ذات صلة

- [أقسام نطاقات المفاتيح](../أقسام-نطاقات-المفاتيح/): البديل حين تحتاج مسوحات مرتبة؛ تنقسم الأقسام وتندمج بنطاق المفاتيح بدلًا من تثبيتها مسبقًا.
- [التجزئة المتسقة](../التجزئة-المتسقة/): توضّع المفاتيح بالتجزئة على حلقة من العقد فيمكن حساب التوضيع بلا جدول مركزي؛ وتقايض الأقسام الثابتة ذلك بجدول صريح قابل للتحكم.
- [القائد والأتباع](../القائد-والأتباع/): يُنسخ كل قسم عادةً بقائد وتابعين.
- [النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/): نموذج النسخ الذي تستخدمه أغلب مخازن الأقسام الثابتة لكل قسم.
- [السجل المنسوخ](../السجل-المنسوخ/): كثيرًا ما يكون المنسّق الذي يملك جدول الأقسام عنقودًا صغيرًا ينسخ سجلًا.
- [نبضة القلب](../نبضة-القلب/): كيف يعرف المنسّق أن عقدة ماتت وأن أقسامها تحتاج مالكين جددًا.
- [نشر الشائعات](../نشر-الشائعات/): طريقة لنشر تحديثات العضوية وجدول الأقسام بلا خادم مركزي.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi، «Fixed Partitions»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/fixed-partitions.html>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصل 6، «Partitioning». <https://dataintensive.net/>
- Giuseppe DeCandia وآخرون، «Dynamo: Amazon's Highly Available Key-value Store»، SOSP 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- توثيق Hazelcast، «Data Partitioning». <https://docs.hazelcast.com/hazelcast/latest/architecture/data-partitioning>
- توثيق Apache Kafka. <https://kafka.apache.org/documentation/>
- ويكيبيديا، «Shard (database architecture)». <https://en.wikipedia.org/wiki/Shard_(database_architecture)>
- ويكيبيديا، «Partition (database)». <https://en.wikipedia.org/wiki/Partition_(database)>
