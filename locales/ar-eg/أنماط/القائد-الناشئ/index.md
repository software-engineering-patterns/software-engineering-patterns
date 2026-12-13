---
title: القائد الناشئ
slug: القائد-الناشئ
category: distributed-systems
kind: pattern
summary: رتّب أعضاء العنقود بالعمر وعامل أقدم عضو حي قائدًا، فيبرز قائد من بيانات العضوية المشتركة دون إجراء انتخاب صريح.
aliases:
  - القائد البارز
  - أقدم عضو قائدًا
  - القائد القائم على العمر
  - Emergent Leader
  - Oldest Member as Leader
  - Age-Based Leader
tags:
  - leadership
  - membership
  - coordination
  - distributed-systems
related:
  - انتخاب-القائد
  - نبضة-القلب
  - نشر-الشائعات
  - الأقسام-الثابتة
  - ساعة-الجيل
  - النصاب
  - القائد-والأتباع
  - عقد-الإيجار
---
# القائد الناشئ

## ملخص

يتجنب القائد البارز بروتوكول انتخاب منفصلًا. تحتفظ كل عقدة بقائمة العضوية نفسها، مرتبة بموعد انضمام كل عضو إلى العنقود. وأقدم عضو لا يزال حيًّا هو القائد. وحين يخفق، تزيله كل عقدة من القائمة ويصبح العضو التالي في القِدم قائدًا من تلقاء نفسه، لأن كل عقدة تطبّق القاعدة نفسها على البيانات نفسها.

## أسماء أخرى

أقدم عضو قائدًا (Oldest member as leader)، والقائد القائم على العمر (age-based leader). ويسمي Hazelcast هذه العقدة الرئيس (master، أو أقدم عضو)؛ ويسميها Akka Cluster القائد.

## الغرض

إعطاء عنقود نظير إلى نظير منسّقًا واحدًا للقرارات على مستوى العنقود، مثل قبول الأعضاء أو تعيين الأقسام، دون تشغيل بروتوكول تصويت، باشتقاق القيادة بشكل حتمي من معلومات العضوية التي يحتفظ بها العنقود أصلًا.

## المشكلة

تشغّل عنقود ذاكرة مؤقتة في الذاكرة من اثنتي عشرة عقدة. العقد نظراء: أيٌّ منها يخدم القراءات والكتابات للأقسام التي يملكها. لكن بعض القرارات يجب أن تتخذها عقدة واحدة بالضبط. فحين تنضم عقدة، يجب أن يعيّن لها أحد مكانًا في قائمة العضوية ويسلّمها أقسامًا. وحين تموت عقدة، يجب أن يعيد أحد تعيين أقسامها للناجين. ولو فعلت كل عقدة ذلك باستقلال، فقد تنقل عقدتان القسم نفسه إلى مكانين مختلفين.

إجابة الكتب المدرسية [انتخاب القائد](../انتخاب-القائد/) بخوارزمية إجماع، تحتاج [النصاب](../النصاب/) أغلبية لكل فترة وتضيف بروتوكولًا يجب أن يفهمه فريقك ويشغّله. وبالنسبة لذاكرة مؤقتة، هذه آلية كثيرة. فالعنقود يتتبع أصلًا من أعضاؤه، ومن انضم متى، ومن كفّ عن إرسال نبضات القلب. أفلا يستطيع ببساطة الاتفاق على أن يقود أحدهم، بقاعدة لا بتصويت؟

## السياق والقوى المؤثرة

- **يريد النظراء البساطة.** تشغيل بروتوكول إجماع، أو خدمة تنسيق منفصلة، يكلف جهدًا تشغيليًا وتأخيرًا.
- **يجب أن ينسّق أحد.** يتطلب قبول الأعضاء وتعيين الأقسام صانع قرار واحدًا في كل مرة.
- **العضوية مشتركة أصلًا.** تتبادل العقد قوائم العضوية ونبضات القلب على أي حال، فالقاعدة الحتمية على تلك القائمة لا تكلف شيئًا تقريبًا.
- **ينبغي أن يكون التحويل الاحتياطي سريعًا.** حين يموت المنسّق، ينبغي أن يتولى التالي بمجرد كشف الإخفاق، بلا جولة انتخاب.
- **تنقسم الشبكات.** بلا قاعدة أغلبية، يستطيع كل جانب من [انقسام الشبكة](https://en.wikipedia.org/wiki/Network_partition) اختيار قائد.
- **الاستقرار مهم.** ينبغي ألا تنتقل القيادة حين ينضم الأعضاء العاديون أو يغادرون، لأن كل تغيير يكلف عملًا.

## الحل

احتفظ بقائمة عضوية يحمل فيها كل عضو **عمرًا**: رقمًا يُعيَّن عند انضمامه، يزداد مع كل انضمام. والترتيب بالعمر يعطي كل عقدة الترتيب الكلي نفسه للأعضاء. والقائد أول عضو حي في ذلك الترتيب، أقدمهم.

للبروتوكول بضعة أجزاء متحركة:

1. **الإقلاع.** تبدأ العقدة الأولى العنقود بنفسها عند العمر 1 فتكون بذلك القائد.
2. **الانضمام.** تتصل عقدة جديدة بعقدة بذرة معروفة، تحوّل الطلب إلى القائد الحالي. فيعيّن القائد العمر التالي، ويُلحق العضو، ويرفع رقم إصدار القائمة، ويرسل القائمة الجديدة إلى كل عضو.
3. **الاتفاق على القائمة.** لا يقبل الأعضاء قائمة عضوية إلا إن كان إصدارها أحدث من إصدارهم، فلا تستطيع التحديثات البائتة إرجاع أحد إلى الخلف. ويمكن أن يدفع القائد القوائم أو تُنشر بـ[نشر الشائعات](../نشر-الشائعات/).
4. **كشف الإخفاق.** يتبادل الأعضاء [نبضة القلب](../نبضة-القلب/). وحين يكشف القائد أن عضوًا أخفق، يزيله، ويرفع الإصدار، ويبث.
5. **إخفاق القائد.** حين يكشف الأعضاء أن القائد نفسه أخفق، يزيله كلٌّ منهم من قائمته المحلية. فيرى العضو التالي في القِدم نفسه الآن على رأس القائمة، ويتولى، وينشر القائمة المحدّثة بإصدار أعلى.

«تبرز» القيادة لأنه لم يُصوَّت على شيء. فكل عقدة تشغّل الدالة الحتمية نفسها، «أقدم عضو حي»، على البيانات نفسها. ولا تتغير القيادة إلا حين يغادر القائد، لأن الأعضاء الجدد دائمًا أحدث عمرًا.

المشاركون:

- **العضو**: عقدة بمعرّف، وعنوان، وعمر.
- **قائمة العضوية**: الأعضاء مرتبين بالعمر مع رقم إصدار.
- **كاشف الإخفاق**: تتبع نبضات القلب الذي يعلّم الأعضاء مشتبهًا بهم أو مخفقين.
- **القائد**: أقدم عضو حي؛ يقبل الأعضاء الجدد، ويزيل المخفقين، ويؤدي المهام على مستوى العنقود مثل تعيين الأقسام.
- **عقد البذرة**: عناوين معروفة تستخدمها العقد الجديدة لإيجاد العنقود.

## البنية

```mermaid
flowchart LR
    subgraph List["Membership list v7 ordered by age"]
        A["cache-a age 1 (leader)"] --> B["cache-b age 2"] --> C["cache-c age 3"] --> D["cache-d age 4"]
    end
    New["cache-e"] -->|"join via seed"| B
    B -->|"forward join"| A
    A -->|"v8: add cache-e age 5"| C
    A -->|"v8"| D
    A -->|"v8"| B
```

cache-a أقدم عضو فهو بذلك القائد. تطلب عقدة جديدة من cache-b، وهي بذرة، الانضمام؛ فتحوّل cache-b الطلب إلى cache-a، التي تعيّن العمر 5 وتبث الإصدار 8 من القائمة. وإن كفّت cache-a عن إرسال نبضات القلب، يُسقطها كل عضو من القائمة، وتنشر cache-b، الأقدم الآن، الإصدار 9 وتبدأ التصرف قائدًا.

## مثال

يشغّل هذا النموذج عنقود ذاكرة مؤقتة صغيرًا في عملية واحدة. الشبكة خريطة عقد، ونبضات القلب طوابع زمنية، ويعيّن القائد [الأقسام الثابتة](../الأقسام-الثابتة/) بالتناوب على الأعضاء بترتيب العمر كلما تغيرت العضوية.

```typescript
export interface Member {
  readonly id: string;
  readonly address: string;
  readonly age: number;
}

export interface MembershipList {
  readonly version: number;
  readonly members: readonly Member[]; // always sorted by age
}

interface Network {
  send(to: string, list: MembershipList): void;
  forwardJoin(to: string, joiner: Omit<Member, "age">): MembershipList;
}

const PARTITIONS = 12;

export class CacheNode {
  private membership: MembershipList = { version: 0, members: [] };
  private readonly lastHeard = new Map<string, number>();
  partitionOwners: string[] = [];

  constructor(
    readonly id: string,
    readonly address: string,
    private readonly network: Network,
    private readonly failureTimeoutMs = 3_000,
  ) {}

  get members(): readonly Member[] {
    return this.membership.members;
  }

  leader(): Member | undefined {
    return this.membership.members[0]; // oldest first
  }

  isLeader(): boolean {
    return this.leader()?.id === this.id;
  }

  bootstrap(): void {
    this.publish([{ id: this.id, address: this.address, age: 1 }]);
  }

  join(seedId: string): void {
    this.accept(this.network.forwardJoin(seedId, { id: this.id, address: this.address }));
  }

  handleJoin(joiner: Omit<Member, "age">): MembershipList {
    if (!this.isLeader()) return this.network.forwardJoin(this.leader()!.id, joiner);
    const nextAge = Math.max(...this.membership.members.map((m) => m.age)) + 1;
    this.publish([...this.membership.members, { ...joiner, age: nextAge }]);
    return this.membership;
  }

  accept(list: MembershipList): void {
    if (list.version <= this.membership.version) return; // stale or duplicate
    this.membership = list;
    for (const m of list.members) if (!this.lastHeard.has(m.id)) this.lastHeard.set(m.id, Date.now());
    this.partitionOwners = assignPartitions(list.members);
  }

  heartbeatFrom(memberId: string, at = Date.now()): void {
    this.lastHeard.set(memberId, at);
  }

  /** Run periodically: drop silent members; whoever is oldest afterward publishes. */
  detectFailures(now = Date.now()): void {
    const alive = this.membership.members.filter(
      (m) => m.id === this.id || now - (this.lastHeard.get(m.id) ?? 0) < this.failureTimeoutMs,
    );
    if (alive.length === this.membership.members.length) return;
    if (alive[0]?.id === this.id) this.publish(alive); // I am now the oldest live member
  }

  private publish(members: Member[]): void {
    const list: MembershipList = {
      version: this.membership.version + 1,
      members: [...members].sort((a, b) => a.age - b.age),
    };
    this.accept(list);
    for (const m of list.members) if (m.id !== this.id) this.network.send(m.id, list);
  }
}

function assignPartitions(members: readonly Member[]): string[] {
  return Array.from({ length: PARTITIONS }, (_, p) => members[p % members.length].id);
}
```

يبيّن ربط ثلاث عقد معًا انضمامًا، وانهيار القائد، وتولي العضو التالي في القِدم بلا أي تصويت.

```typescript
const nodes = new Map<string, CacheNode>();
const network: Network = {
  send: (to, list) => nodes.get(to)?.accept(list),
  forwardJoin: (to, joiner) => nodes.get(to)!.handleJoin(joiner),
};

for (const [id, address] of [["cache-a", "10.0.3.1"], ["cache-b", "10.0.3.2"], ["cache-c", "10.0.3.3"]]) {
  nodes.set(id, new CacheNode(id, address, network));
}
const [a, b, c] = [...nodes.values()];

a.bootstrap();
b.join("cache-a");
c.join("cache-b"); // cache-b is not the leader, so it forwards to cache-a

console.log(c.leader()?.id, c.members.map((m) => `${m.id}:${m.age}`)); // cache-a ["cache-a:1", "cache-b:2", "cache-c:3"]
console.log(b.partitionOwners.filter((o) => o === "cache-c").length);     // 4 of 12 partitions

// cache-a crashes. Survivors keep hearing from each other but not from cache-a.
nodes.delete("cache-a");
const later = Date.now() + 5_000;
for (const node of [b, c]) {
  for (const peer of [b, c]) node.heartbeatFrom(peer.id, later);
}
c.detectFailures(later); // cache-c is not the oldest survivor, so it waits for the update
b.detectFailures(later); // cache-b is now the oldest and publishes version 4

console.log(c.leader()?.id, b.isLeader(), c.partitionOwners.slice(0, 4)); // cache-b true [b, c, b, c]
```

يضيف التنفيذ الإنتاجي شبكات حقيقية، وإرسال نبضات قلب دوريًا، واشتباهًا قبل إعلان موت عضو، لكن الجوهر يبقى نفسه: القيادة دالة خالصة لقائمة العضوية المشتركة ذات الإصدارات.

## متى تستخدمه

- حين تشغّل عنقودًا نظيرًا إلى نظير (ذاكرة مؤقتة، أو شبكة بيانات، أو نظام فاعلين) يحتفظ أصلًا بقائمة عضوية ونبضات قلب.
- حين تُحتاج القيادة لمهام تنسيق، مثل قبول الأعضاء وتعيين الأقسام، يمكن إعادة تشغيلها بأمان إن تداخل قائدان لفترة وجيزة.
- حين تريد أن تبقى القيادة في مكانها مع مجيء الأعضاء العاديين وذهابهم، حتى لا يُعاد بدء عمل إعادة الموازنة والتنسيق مع كل تغيير.
- حين تكون العناقيد صغيرة إلى متوسطة وتقبع في شبكة واحدة، حيث الانقسامات نادرة وقصيرة.
- حين تريد تولّيًا سريعًا: القائد التالي معروف مسبقًا قبل أن يخفق الحالي.

## متى لا تستخدمه

- حين يُتلف قائدان متزامنان البيانات، مثلًا قائد يرتّب الكتابات في [السجل المنسوخ](../السجل-المنسوخ/). استخدم [انتخاب القائد](../انتخاب-القائد/) بنصاب أغلبية بدلًا من ذلك.
- حين يمتد العنقود عبر روابط غير موثوقة أو مناطق متعددة حيث انقسامات الشبكة مرجحة؛ فسيتوّج كل جانب أقدم عضو لديه.
- حين لا تكون قوائم العضوية متسقة بشكل موثوق عبر العقد. فالقاعدة لا تنجح إلا إن رأى الجميع القائمة نفسها.
- حين تشغّل أصلًا خدمة تنسيق متسقة (etcd، وZooKeeper، وConsul). فأخذ [عقد الإيجار](../عقد-الإيجار/) هناك أبسط وأأمن من اختراع منطق عضوية.
- العناقيد الكبيرة جدًا حيث لا يستطيع قائد واحد مجاراة الانضمامات، ومعالجة الإخفاقات، والبث؛ قسّم التنسيق بالأقسام بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا بروتوكول انتخاب: تنتج القيادة من بيانات مشتركة أصلًا | لا قاعدة أغلبية، فقد تُنشئ انقسامات الشبكة قائدين (دماغ منقسم) |
| التولي فوري حالما يُكشف إخفاق | تعتمد الصحة على تقارب كل العقد على قائمة العضوية نفسها |
| القيادة مستقرة: لا يُزيح الأعضاء الجدد القائد أبدًا | قد تكون أقدم عقدة على أضعف عتاد أو أكثر مضيف انشغالًا |
| بسيط الشرح، والاختبار، والتنقيح | يتركز عمل القائد (الانضمامات، وإعادة الموازنة) على عقدة واحدة |
| ينجح جيدًا في العناقيد بلا خدمة تنسيق منفصلة | الكشف الزائف عن الإخفاق يزيل قائدًا سليمًا ويسبب اضطرابًا لا داعي له |

التوتر المحوري البساطة مقابل الأمان تحت الانقسامات. يضمن الانتخاب القائم على الإجماع قائدًا واحدًا على الأكثر لكل فترة مقابل نصاب مع كل تغيير؛ ويُسقط القائد البارز النصاب ويكسب البساطة، لكن انقسام [الدماغ المنقسم](https://en.wikipedia.org/wiki/Split-brain_(computing)) قد ينتج قائدين يظن كلاهما أنه المسؤول. وتجعل ذلك مقبولًا بقصر القائد على المهام التي تتحمله، أو بإضافة فحص نصاب قبل التصرف (القائد الذي لا يرى أغلبية آخر الأعضاء المعروفين يتنحى)، أو باستخدام ميزات الحماية من الدماغ المنقسم حيث توفرها منصتك.

## ملاحظات التنفيذ

- **عيّن الأعمار مركزيًا.** لا يوزع الأعمار إلا القائد، ويوزعها بترتيب متزايد، فلا تكون هناك تعادلات أبدًا. وإن أمكن أن تتصادم الأعمار، اكسر التعادلات بشكل حتمي (بمعرّف العقدة).
- **ضع إصدارًا لقائمة العضوية.** كل تغيير يرفع الإصدار، وتتجاهل العقد الإصدارات الأدنى. وهذه فكرة [ساعة الجيل](../ساعة-الجيل/) نفسها مطبّقة على العضوية.
- **انتظر التقارب قبل التصرف.** لا يؤدي قائد Akka Cluster مهامه إلا حين يتقارب النميم، أي حين يكون كل الأعضاء قد رأوا الحالة الحالية. وهذا يمنع قائدًا من التصرف بناءً على قائمة لم يتلقها الآخرون.
- **عامل الاشتباه بشكل منفصل عن الإخفاق.** ينبغي أن تعلّم نبضة قلب فائتة العضو أولًا مشتبهًا به. فإعلان إخفاق عقدة بتسرع شديد يجعل القيادة تتأرجح تحت الحمل أو توقفات جمع القمامة.
- **احترس من الدماغ المنقسم.** قبل أن يتصرف قائد جديد، افحص أنه يستطيع الوصول إلى أغلبية آخر عضوية متفق عليها، أو اشترط حجم عنقود أدنى. ويوفر Hazelcast وAkka كلاهما ميزات معالجة الدماغ المنقسم لهذا السبب.
- **اجعل العقد العائدة ترجع صغيرة العمر.** يجب أن تنضم عقدة أُعيد تشغيلها عضوًا جديدًا بعمر جديد. فلو احتفظت بعمرها القديم، لانتزعت القيادة مجددًا وأطلقت إعادة موازنة لا داعي لها.
- **اجعل مهام القائد متساوية القوى.** تعيين الأقسام المحسوب دالةً خالصة لقائمة العضوية، كما في المثال، يعطي الإجابة نفسها بغض النظر عن القائد الذي يحسبه.

## استخدامات معروفة

- يحدد Akka Cluster قائده من حالة العضوية المتقاربة: القائد أول عضو في ترتيب مرتب للأعضاء القادرين على أخذ الدور، بلا انتخاب.
- يعامل Hazelcast أقدم عضو في العنقود رئيسًا يدير العضوية وتعيين الأقسام؛ وحين يغادر، يتولى التالي في القِدم.
- ينتخب Apache Ignite أقدم عقدة خادم منسّقًا في بروتوكول الاكتشاف لديه.

## أنماط ذات صلة

- [انتخاب القائد](../انتخاب-القائد/): قيادة صريحة قائمة على التصويت بضمانات أقوى وآلية أكثر.
- [نبضة القلب](../نبضة-القلب/): كشف الإخفاق الذي يقرر متى ذهب أقدم عضو.
- [نشر الشائعات](../نشر-الشائعات/): طريقة لنشر قائمة العضوية حتى تحسب كل عقدة القائد نفسه.
- [الأقسام الثابتة](../الأقسام-الثابتة/): كثيرًا ما يحسب القائد البارز تعيينات الأقسام وينشرها.
- [ساعة الجيل](../ساعة-الجيل/): وضع إصدارات لقائمة العضوية يمنع التحديثات البائتة من إرجاع الأعضاء إلى الخلف.
- [النصاب](../النصاب/): إضافة فحص أغلبية هي الدفاع المعتاد ضد الدماغ المنقسم.
- [القائد والأتباع](../القائد-والأتباع/): نسخ بقائد واحد؛ والقيادة البارزة إحدى طرق اختيار من ينسّق، مع أن نسخ البيانات يحتاج عادةً انتخابًا قائمًا على النصاب.
- [عقد الإيجار](../عقد-الإيجار/): بديل حين تتوفر خدمة تنسيق متسقة.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi، «Emergent Leader»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/emergent-leader.html>
- توثيق Akka، «Cluster Specification» (العضوية، وتقارب النميم، والقائد). <https://doc.akka.io/libraries/akka-core/current/typed/cluster-concepts.html>
- توثيق Hazelcast، «Data Partitioning». <https://docs.hazelcast.com/hazelcast/latest/architecture/data-partitioning>
- Abhinandan Das وIndranil Gupta وAshish Motivala، «SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol»، International Conference on Dependable Systems and Networks (DSN)، 2002.
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصل 8، «The Trouble with Distributed Systems». <https://dataintensive.net/>
- ويكيبيديا، «Leader election». <https://en.wikipedia.org/wiki/Leader_election>
- ويكيبيديا، «Split-brain (computing)». <https://en.wikipedia.org/wiki/Split-brain_(computing)>
