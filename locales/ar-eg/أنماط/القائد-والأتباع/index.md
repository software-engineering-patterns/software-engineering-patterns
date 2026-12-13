---
title: القائد والأتباع
slug: القائد-والأتباع
category: distributed-systems
kind: pattern
summary: اجعل عقدة واحدة في عنقود تقبل كل التحديثات وترتّبها، واجعل العقد الأخرى تنسخ قراراتها، حتى يحتفظ العنقود بتاريخ واحد متسق.
aliases:
  - القائد والتابعون
  - القائد والتابع
  - القائد الواحد
  - Leader and Followers
  - Leader-Follower
  - Single Leader
tags:
  - replication
  - consensus
  - coordination
  - distributed-systems
related:
  - انتخاب-القائد
  - السجل-المنسوخ
  - علامة-الحد-الأعلى
  - نبضة-القلب
  - ساعة-الجيل
  - النصاب
  - النسخ-المتماثل-الأساسي-والنسخة
  - القراءة-من-الأتباع
---
# القائد والأتباع

## ملخص

في عنقود يجب أن يتفق على تسلسل واحد من التحديثات، تُختار عقدة واحدة قائدًا. وهي العقدة الوحيدة التي تقبل الكتابات؛ ترتّبها في سجلها وتبثها إلى العقد الأخرى، التابعين، الذين يطبّقونها بالترتيب نفسه. وحين يخفق القائد، يلاحظ التابعون ويختارون واحدًا جديدًا. والنتيجة بساطة صانع قرار واحد مع مرونة عدة نسخ.

## أسماء أخرى

القائد والتابع (Leader-Follower)، والقائد الواحد (Single Leader). وكثيرًا ما تقول أدبيات قواعد البيانات الأساسي والثانوي (أو النسخة المتماثلة) للأدوار نفسها. ولا تخلطه بنمط التزامن Leader/Followers من *Pattern-Oriented Software Architecture, Volume 2*، الذي تتناوب فيه الخيوط في مجمع على انتظار أحداث الإدخال والإخراج: الاسم نفسه، والمشكلة غير ذات صلة.

## الغرض

إعطاء نظام منسوخ مكانًا واحدًا بالضبط تُرتَّب فيه التحديثات المتعارضة، مع الاحتفاظ بنسخ كافية من البيانات بحيث لا يُضيّع فقدان أي عقدة منفردة، بما فيها القائد، شيئًا مُقرًّا.

## المشكلة

يعمل عنقود إدارة طلبات على ثلاث عقد حتى تستطيع واحدة الإخفاق بلا انقطاع. يحاول عميلان شراء آخر وحدة من سترة إصدار محدود في اللحظة نفسها. يهبط طلب العميل A على العقدة 1؛ ويهبط طلب العميل B على العقدة 3. فتفحص كل عقدة نسختها المحلية، فترى وحدة واحدة متبقية، وتقبل الطلب. وبعد بضع ملّي ثوانٍ تتبادلان التحديثات وتكتشفان أن السترة بيعت مرتين.

تستطيع جعل كل عقدة تسأل كل عقدة أخرى قبل قبول كتابة، لكن ذلك يضاعف الرسائل، ولا يحسم ما يحدث حين تسأل عقدتان في الوقت نفسه. وتستطيع وضع خدمة أقفال في المقدمة، لكن خدمة الأقفال نفسها تحتاج حينها نسخًا وتحويلًا احتياطيًا. ما يحتاجه العنقود أن يمر كل تحديث عبر نقطة واحدة تقرر الترتيب، وأن تكون تلك النقطة قابلة للاستبدال حين تخفق.

## السياق والقوى المؤثرة

- **تحتاج الكتابات المتعارضة ترتيبًا واحدًا.** «احجز آخر سترة» مرتين لا يمكن حلها إلا إن قرر أحد أيهما جاء أولًا.
- **قد تخفق كل عقدة.** بما فيها أيٌّ كانت العقدة التي تتخذ القرار.
- **تنقسم الشبكات.** العقدة التي لا تستطيع الوصول إلى الأخريات قد تظل تعمل وتعتقد أنها المسؤولة.
- **التأخير مهم.** تنسيق كل كتابة مع كل عقدة بطيء؛ والتنسيق مع أغلبية الحد الأدنى العملي للأمان.
- **القراءات أكثر تكرارًا من الكتابات.** من المغري خدمة القراءات من أي عقدة، ما يثير أسئلة عن القِدم.
- **البساطة مهمة.** توجد تصاميم متعددة القادة وبلا قادة، لكنها تدفع حل التعارضات إلى التطبيق.

## الحل

اختر عقدة واحدة قائدًا عبر [انتخاب القائد](../انتخاب-القائد/). وكل العقد الأخرى تابعون. ثم:

1. **يرسل العملاء الكتابات إلى القائد.** التابع الذي يتلقى كتابة يرفضها ويخبر العميل من القائد، أو يمررها.
2. **يُلحق القائد الكتابة بـ[سجل الكتابة المسبقة](../سجل-الكتابة-المسبقة/) لديه** بالفهرس التالي والجيل الحالي (الفترة أو الحقبة).
3. **ينسخ القائد الإدخال إلى تابعيه.** يتحقق كل تابع من أن الإدخال يأتي من قائد من الجيل الحالي أو أحدث، وأن سجله يطابق سجل القائد حتى الفهرس السابق، ثم يُلحق.
4. **حالما يملك [النصاب](../النصاب/) الإدخال، يُثبَّت.** يقدّم القائد [علامة الحد الأعلى](../علامة-الحد-الأعلى/) لديه، ويطبّق الإدخال، ويجيب العميل.
5. **يرسل القائد رسائل [نبضة القلب](../نبضة-القلب/) منتظمة**، عادةً طلبات نسخ فارغة تحمل أيضًا العلامة العليا.
6. **التابعون الذين يفوّتون نبضات القلب طوال مهلة انتخاب يبدؤون انتخابًا** للجيل التالي. والقائد الذي يسمع بجيل أعلى يتنحى فورًا.

المشاركون:

- **القائد**: يقبل الكتابات، ويرتّبها، وينسخها، ويقرر متى تُثبَّت.
- **التابعون**: يخزّنون سجل القائد ويطبّقونه، ويراقبون نبضات قلبه، ويعيدون توجيه العملاء.
- **الجيل**: رقم يزداد مع كل قائد جديد، مرفق بكل رسالة، فيُتعرَّف على القادة البائتين ويُتجاهَلون. انظر [ساعة الجيل](../ساعة-الجيل/).
- **العميل**: يجد القائد، ويعيد المحاولة في مكان آخر عند إعادة التوجيه أو الإخفاق.

قد يكون النسخ قائمًا على الدفع (يرسل القائد الإدخالات، كما في Raft) أو على السحب (يجلب التابعون من القائد، كما في Kafka). والنمط هو نفسه في الحالتين: عقدة واحدة تقرر، والباقي يتبعون.

## البنية

```mermaid
flowchart LR
    C1[Client A] -->|write| L
    C2[Client B] -->|write| F2
    F2 -.->|"redirect: leader is node-1"| C2
    subgraph Cluster, generation 5
      L["node-1<br/>leader"]
      F1["node-2<br/>follower"]
      F2["node-3<br/>follower"]
    end
    L -->|append entries + high-water mark| F1
    L -->|append entries + high-water mark| F2
    F1 -.->|ack| L
    F2 -.->|ack| L
```

يكتب العميل A إلى القائد مباشرة. ويصل العميل B إلى تابع، يعيد توجيهه إلى node-1. وينسخ القائد الإدخالات ونبضات القلب إلى التابعين ويعدّ الإقرارات؛ ومع ثلاث عقد، إقرار تابع واحد مع نسخة القائد نفسه أغلبية. وإن صمتت node-1، تبدأ node-2 أو node-3 انتخابًا للجيل 6.

## مثال

تعالج هذه العقدة الدورين لخدمة طلبات. تعيد توجيه الكتابات حين تكون تابعًا، وتنسخ بفحص جيل حين تكون القائد، وتستدعي وحدة انتخاب حين تتوقف نبضات القلب. والانتخاب نفسه يغطيه [انتخاب القائد](../انتخاب-القائد/).

```typescript
export type OrderCommand =
  | { type: "place-order"; orderId: string; sku: string; quantity: number }
  | { type: "cancel-order"; orderId: string };

export interface LogEntry {
  index: number;
  generation: number;
  command: OrderCommand;
}

export interface AppendRequest {
  generation: number;
  leaderId: string;
  prevIndex: number;
  prevGeneration: number;
  entries: LogEntry[];
  highWaterMark: number;
}

export interface AppendResponse {
  generation: number;
  success: boolean;
  matchIndex: number;
}

export interface PeerTransport {
  append(peerId: string, request: AppendRequest): Promise<AppendResponse>;
}

export class NotLeaderError extends Error {
  constructor(readonly leaderHint: string | undefined) {
    super("Not the leader" + (leaderHint ? "; try " + leaderHint : ""));
    this.name = "NotLeaderError";
  }
}

export class ClusterNode {
  role: "leader" | "follower" = "follower";
  generation = 0;
  leaderId: string | undefined;
  highWaterMark = 0;
  private readonly log: LogEntry[] = [];
  private readonly matchIndex = new Map<string, number>();
  private lastHeartbeatAt: number;

  constructor(
    readonly id: string,
    private readonly peers: readonly string[],
    private readonly transport: PeerTransport,
    private readonly electionTimeoutMs: number,
    private readonly startElection: (nextGeneration: number) => void,
    private readonly now: () => number = Date.now,
  ) {
    this.lastHeartbeatAt = now();
  }

  /** Client entry point for writes. */
  async submit(command: OrderCommand): Promise<LogEntry> {
    if (this.role !== "leader") throw new NotLeaderError(this.leaderId);
    const entry: LogEntry = { index: this.log.length + 1, generation: this.generation, command };
    this.log.push(entry); // a real node appends durably here
    await this.replicateUntilMajority(entry.index);
    return entry;
  }

  /** Called by the election module once this node has won. */
  becomeLeader(generation: number): void {
    this.role = "leader";
    this.generation = generation;
    this.leaderId = this.id;
    for (const peer of this.peers) this.matchIndex.set(peer, 0);
  }

  /** Follower side of replication and heartbeats. */
  handleAppend(request: AppendRequest): AppendResponse {
    if (request.generation < this.generation) {
      return { generation: this.generation, success: false, matchIndex: 0 }; // stale leader
    }
    this.generation = request.generation;
    this.role = "follower";
    this.leaderId = request.leaderId;
    this.lastHeartbeatAt = this.now();

    const prev = this.log[request.prevIndex - 1];
    if (request.prevIndex > 0 && prev?.generation !== request.prevGeneration) {
      return { generation: this.generation, success: false, matchIndex: Math.min(this.log.length, request.prevIndex - 1) };
    }
    for (const entry of request.entries) {
      const existing = this.log[entry.index - 1];
      if (existing?.generation === entry.generation) continue; // already have it
      if (existing) this.log.length = entry.index - 1; // conflicting suffix from an old leader
      this.log.push(entry);
    }
    const lastNew = request.prevIndex + request.entries.length;
    this.highWaterMark = Math.max(this.highWaterMark, Math.min(request.highWaterMark, lastNew));
    return { generation: this.generation, success: true, matchIndex: lastNew };
  }

  /** Called on a timer: leaders send heartbeats, followers watch for silence. */
  tick(): void {
    if (this.role === "leader") {
      void this.replicateUntilMajority(this.log.length).catch(() => undefined);
    } else if (this.now() - this.lastHeartbeatAt > this.electionTimeoutMs) {
      this.lastHeartbeatAt = this.now();
      this.startElection(this.generation + 1);
    }
  }

  private replicateUntilMajority(index: number): Promise<void> {
    const needed = Math.floor((this.peers.length + 1) / 2); // acks needed besides our own
    if (needed === 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let acks = 0;
      let failures = 0;
      for (const peer of this.peers) {
        this.replicateTo(peer)
          .then((matched) => {
            if (matched >= index && ++acks === needed) {
              this.highWaterMark = Math.max(this.highWaterMark, index);
              resolve();
            } else if (matched < index && ++failures > this.peers.length - needed) {
              reject(new Error("Could not reach a majority for entry " + index));
            }
          })
          .catch((error: unknown) => {
            if (++failures > this.peers.length - needed) reject(error);
          });
      }
    });
  }

  private async replicateTo(peer: string): Promise<number> {
    const from = this.matchIndex.get(peer) ?? 0;
    const response = await this.transport.append(peer, {
      generation: this.generation,
      leaderId: this.id,
      prevIndex: from,
      prevGeneration: this.log[from - 1]?.generation ?? 0,
      entries: this.log.slice(from),
      highWaterMark: this.highWaterMark,
    });
    if (response.generation > this.generation) {
      this.role = "follower"; // a newer leader exists: step down
      this.generation = response.generation;
      this.leaderId = undefined;
      throw new NotLeaderError(undefined);
    }
    this.matchIndex.set(peer, response.matchIndex);
    return response.success ? response.matchIndex : -1;
  }
}
```

يحتفظ العملاء بتلميح عن القائد الحالي ويتبعون إعادات التوجيه. ويمنع عدد محدود من المحاولات عنقودًا في منتصف انتخاب من التحول إلى حلقة لا نهائية.

```typescript
type NodeDirectory = Map<string, Pick<ClusterNode, "submit">>;

export async function placeOrder(
  nodes: NodeDirectory,
  command: OrderCommand,
  startWith: string,
): Promise<LogEntry> {
  let target: string | undefined = startWith;
  for (let attempt = 0; attempt < 5; attempt++) {
    const node = target ? nodes.get(target) : undefined;
    const candidate = node ?? [...nodes.values()][attempt % nodes.size]!;
    try {
      return await candidate.submit(command);
    } catch (error) {
      if (!(error instanceof NotLeaderError)) throw error;
      target = error.leaderHint;
      await new Promise((r) => setTimeout(r, 50 * 2 ** attempt)); // election may be in progress
    }
  }
  throw new Error("No leader available for order " + command.orderId);
}
```

يُغفل المثال التخزين الدائم، وإعادات المحاولة للتابعين المنفردين، وتطبيق الإدخالات المثبتة على حالة الطلبات، ولكلٍّ منها مدخله في الفهرس. وغايته الشكل: تمر الكتابات عبر عقدة واحدة، وتحمل كل رسالة جيلًا، ويُرفض أي شيء من جيل أقدم.

## متى تستخدمه

- حين تحمل عدة عقد نسخًا من البيانات نفسها وقد تتعارض التحديثات، فتحتاج ترتيبًا واحدًا.
- حين تبني خدمة تنسيق، أو مخزن بيانات وصفية، أو آلة حالة منسوخة يجب أن تبقى متسقة عبر الإخفاقات.
- حين تقسّم البيانات وتحتاج سلطة واحدة لكل قسم، كما يفعل Kafka لكل قسم موضوع.
- حين تكون الكتابات معتدلة الحجم ويمكن توجيهها عبر عقدة واحدة (لكل قسم) دون أن تصبح عنق زجاجة.
- حين تريد أن يرى العملاء كتابات قابلة للخطية دون حل التعارضات في شيفرة التطبيق.

## متى لا تستخدمه

- حين يجب أن تقبل العقد الكتابات أثناء انفصالها عن بعضها، كما في التطبيقات النشطة النشطة متعددة المناطق أو التي تعمل دون اتصال أولًا. فاستخدم [النسخ المتماثل متعدد القادة](../النسخ-المتماثل-متعدد-القادة/) أو [نوع البيانات المنسوخ الخالي من التعارض](../نوع-البيانات-المنسوخ-الخالي-من-التعارض/).
- حين يكون التوفر تحت الانقسام أهم من ترتيب واحد، والتعارضات لكل مفتاح مقبولة: فـ[النسخ المتماثل دون قائد](../النسخ-المتماثل-دون-قائد/) يتجنب توقفات التحويل الاحتياطي كليًا.
- حين لا تحتاج إلا نسخ قراءة لقاعدة بيانات بنسخ لا تزامني وتحويل احتياطي يدوي أو تقوده أدوات. فذلك [النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/)، ترتيب أضيق خاص بقواعد البيانات بلا تثبيت بالنصاب.
- حين ينبغي ألا تشغّل مهمة إلا نسخة واحدة، ولا تُنسخ بيانات. فـ[انتخاب القائد](../انتخاب-القائد/) وحده يكفي.
- حين يتجاوز حجم الكتابات ما تستطيع عقدة واحدة معالجته. فقسّم أولًا، ثم طبّق النمط لكل قسم.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| عقدة واحدة ترتّب الكتابات، فلا يمكن أن تنشأ تعارضات | القائد عنق زجاجة إنتاجية للكتابات |
| تنجو البيانات المثبتة من فقدان أي أقلية | لا تُقبل كتابات أثناء انتخاب، عادةً ثانية أو أكثر |
| نموذج ذهني بسيط للعملاء والمشغّلين | يحتاج العملاء اكتشاف القائد ومعالجة إعادة التوجيه |
| يوفر التابعون التكرار ويستطيعون خدمة القراءات | قد تكون قراءات التابعين بائتة ما لم تُتخذ خطوات إضافية |
| تجعل الأجيال القادة البائتين غير ضارين | يتطلب إمكانية الوصول إلى أغلبية؛ وجانب الأقلية من الانقسام يتوقف |

التوتر المحوري بين الاتساق والتوفر تحت الإخفاق، وهي المقايضة التي تسميها [مبرهنة CAP](https://en.wikipedia.org/wiki/CAP_theorem). توجيه الكتابات عبر قائد واحد يحتاج أغلبية يعطيك تاريخًا واحدًا قابلًا للخطية، ويكلفك توفر الكتابة كلما كان القائد يُستبدل أو كانت الأغلبية غير قابلة للوصول. اضبط مهل الانتخاب لإبقاء تلك النافذة قصيرة دون إطلاق انتخابات مع كل عثرة شبكة، وقسّم البيانات حتى لا يؤثر إخفاق قائد واحد إلا في شريحة منها.

## ملاحظات التنفيذ

- **أرفق الجيل بكل شيء.** الطلبات، والاستجابات، والإدخالات المخزنة. والعقدة التي ترى جيلًا أعلى تتبناه وتتنحى؛ والتي ترى جيلًا أدنى ترفض الرسالة.
- **افحص اتساق السجل، لا الجيل فقط.** فحص `prevIndex` و`prevGeneration` هو ما يضمن أن سجلات التابعين بادئات لسجل القائد.
- **اجعل مهل الانتخاب عشوائية.** يستخدم Raft مهلًا عشوائية حتى لا يبدأ كل التابعين الانتخابات في آن فيقسموا الأصوات.
- **قد يخطئ القادة في كونهم قادة.** قد يواصل قائد منقسم قبول كتابات لا يستطيع أبدًا تثبيتها. ويجب ألا يجيب على القراءات من حالته كأنها حالية ما لم يكن قد أكّد قيادته مؤخرًا مع أغلبية أو يحمل [عقد الإيجار](../عقد-الإيجار/).
- **جمّع وخطّط الخطوط.** أرسل عدة إدخالات لكل طلب ولا تنتظر انتهاء رحلة ذهاب وإياب واحدة قبل بدء التالية؛ انظر مدخلي Request Batch وRequest Pipeline في الفهرس.
- **اختبر بحقن الأعطال.** اقسم القائد، وأوقفه مؤقتًا بمصحح أو `SIGSTOP`، واستأنفه لاحقًا. وقد وجدت أدوات مثل Jepsen عللًا حقيقية في كثير من أنظمة الإنتاج بهذه الطريقة.

## استخدامات معروفة

- تنتخب الأنظمة القائمة على Raft مثل etcd، وHashiCorp Consul، وCockroachDB، وTiKV قائدًا لكل مجموعة وتنسخ سجله إلى التابعين.
- لمجموعة Apache ZooKeeper قائد يرتّب كل الكتابات عبر بروتوكول Zab.
- ينتخب Apache Kafka نسخة متماثلة قائدة لكل قسم؛ ويجلب التابعون منها، ويتتبع المتحكم أي النسخ المتماثلة متزامنة. وفي نمط KRaft تشكّل المتحكمات نفسها نصابًا بأسلوب Raft.
- لمجموعات النسخ المتماثلة في MongoDB خادم أساسي واحد يقبل الكتابات وثانويات تنسخ سجل عملياته.

## أنماط ذات صلة

- [انتخاب القائد](../انتخاب-القائد/): كيف يُختار القائد ويُستبدل.
- [السجل المنسوخ](../السجل-المنسوخ/): سجل القائد كما يُنسخ إلى التابعين، بقواعد إجماع فوقه.
- [علامة الحد الأعلى](../علامة-الحد-الأعلى/): كيف يقرر القائد أن إدخالًا مثبت ويخبر التابعين.
- [نبضة القلب](../نبضة-القلب/): كيف يعرف التابعون أن القائد حي.
- [ساعة الجيل](../ساعة-الجيل/): تميّز القادة الحاليين عن البائتين.
- [النصاب](../النصاب/): الأغلبية التي يجب أن تحمل إدخالًا قبل أن يُحسب.
- [النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/): القريب في نسخ قواعد البيانات، لا تزامني عادةً وبلا تثبيت بالنصاب.
- [القراءة من الأتباع](../القراءة-من-الأتباع/): خدمة القراءات من التابعين، وما يفعله ذلك بالاتساق.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. فصل «Leader and Followers». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «Leader and Followers»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/leader-follower.html>
- Diego Ongaro وJohn Ousterhout، «In Search of an Understandable Consensus Algorithm»، USENIX Annual Technical Conference، 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصل 5، «Replication». <https://dataintensive.net/>
- Patrick Hunt وMahadev Konar وFlavio Junqueira وBenjamin Reed، «ZooKeeper: Wait-free Coordination for Internet-scale Systems»، USENIX Annual Technical Conference، 2010. <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Flavio Junqueira وBenjamin Reed وMarco Serafini، «Zab: High-performance broadcast for primary-backup systems»، IEEE/IFIP International Conference on Dependable Systems and Networks (DSN)، 2011.
- توثيق Apache Kafka، قسم تصميم «Replication». <https://kafka.apache.org/documentation/>
- توثيق MongoDB، «Replication». <https://www.mongodb.com/docs/manual/replication/>
- Douglas Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000 (لنمط التزامن غير ذي الصلة الحامل للاسم نفسه).
