---
title: نشر الشائعات
slug: نشر-الشائعات
category: distributed-systems
kind: pattern
summary: انشر حالة العنقود بجعل كل عقدة تتبادل دوريًا ما تعرفه مع بضعة أقران مختارين عشوائيًا، فتصل المعلومات إلى كل العقد سريعًا بلا باث مركزي.
aliases:
  - النشر بالنميمة
  - بروتوكول النميمة
  - البروتوكول الوبائي
  - مكافحة الإنتروبيا
  - Gossip Dissemination
  - Gossip Protocol
  - Epidemic Protocol
  - Anti-Entropy
tags:
  - distributed-systems
  - membership
  - failure-detection
  - eventual-consistency
related:
  - نبضة-القلب
  - متجه-الإصدارات
  - النسخ-المتماثل-دون-قائد
  - القائد-الناشئ
  - نوع-البيانات-المنسوخ-الخالي-من-التعارض
  - التجزئة-المتسقة
  - معمارية-النظير-للنظير
  - قناة-النشر-والاشتراك
---
# نشر الشائعات

## ملخص

ينشر النشر بالنميمة المعلومات عبر عنقود بالطريقة التي تنتشر بها شائعة في مكتب. على فاصل ثابت، تختار كل عقدة بضعة أقران عشوائيًا وتتبادل معهم ما تعرفه عن العنقود؛ ويفعل كلٌّ من أولئك الأقران الشيء نفسه في جولته التالية. وخلال عدد من الجولات ينمو مع لوغاريتم حجم العنقود، تكون كل عقدة قد سمعت بكل تحديث، ولا تضطر أي عقدة منفردة أبدًا إلى التحدث مع الجميع.

## أسماء أخرى

بروتوكول النميمة (Gossip Protocol)، والبروتوكول الوبائي (Epidemic Protocol). والصيغة التي تقارن فيها العقد الحالة الكاملة وتصلح الفروق كثيرًا ما تُسمى مكافحة الإنتروبيا (anti-entropy)، وهو مصطلح من ورقة Demers وزملائه التي قدّمت الفكرة لقواعد البيانات المنسوخة.

## الغرض

تمكين كل عقدة في عنقود كبير من معرفة حالة كل عقدة أخرى (العضوية، والحياة، والحمل، وإصدار المخطط، وملكية الرموز) بكلفة شبكة محدودة لكل عقدة، وبلا نقطة إخفاق واحدة، ومع تحمّل الرسائل الضائعة والأقران المنهارين.

## المشكلة

تصوّر خدمة مخزون تعمل على 300 عقدة تقسّم بيانات المخزون بينها. تحتاج كل عقدة معرفة أي العقد الأخرى حية، وأي نطاقات المفاتيح تملكها، وأي إصدار مخطط تشغّل، حتى تستطيع توجيه الطلبات ورفض الكتابات أثناء ترحيل.

التصميم البديهي أن ترسل كل عقدة حالتها إلى كل عقدة أخرى. ومع 300 عقدة، هذا نحو 90,000 رسالة لكل جولة، وينمو العدد مع مربع حجم العنقود. والفكرة التالية إرسال كل شيء إلى سجل مركزي وجعل العقد تستطلعه. وينجح ذلك حتى يصبح السجل بطيئًا، أو منقسمًا بعيدًا، أو معطلًا، وحينها يكون العنقود كله أعمى في اللحظة التي يحتاج فيها أكثر ما يكون إلى معلومات طازجة.

تريد شيئًا بينهما: تؤدي كل عقدة قدرًا صغيرًا ثابتًا من العمل لكل جولة، ولا عقدة خاصة، ويظل التحديث يصل إلى الجميع في ثوانٍ حتى حين تُسقط بعض الرسائل وتكون بعض العقد معطلة.

## السياق والقوى المؤثرة

- **حجم العنقود يغيّر الحساب.** المراسلة من الكل إلى الكل مقبولة لـ5 عقد ومدمرة لـ500.
- **المنسّقون المركزيون هشون.** السجل بسيط الاستدلال، لكنه نقطة إخفاق واحدة ونقطة ساخنة.
- **تُسقط الشبكات الرسائل.** أي مخطط يفترض وصول كل رسالة سيترك بعض العقد متقادمة إلى الأبد.
- **الطزاجة نسبية.** تستطيع العقد عادةً تحمّل رؤية تغيير متأخرًا بضع ثوانٍ، ما دامت تتفق في النهاية.
- **يحتاج كشف الإخفاق أدلة من أماكن كثيرة.** فقدان عقدة الاتصال بأخرى قد يكون مشكلة شبكتها هي، لا انهيار العقدة الأخرى.
- **عرض النطاق ليس مجانيًا.** إرسال الحالة الكاملة كل جولة يهدر السعة حين لم يتغير شيء تقريبًا.

## الحل

تحتفظ كل عقدة بخريطة محلية لما تعتقده عن كل عقدة في العنقود، بما فيها نفسها. ويحمل كل مدخل إصدارًا لا يزيده إلا مالكه، فيمكن مقارنة أي نسختين من مدخل بلا ساعة. وعلى مؤقت، عادةً كل ثانية، تقوم العقدة بما يلي:

1. تزيد عدّاد نبضات قلبها، وهو رفع إصدار يثبت أنها حية.
2. تختار عددًا صغيرًا من الأقران عشوائيًا (عامل الانتشار، كثيرًا من 1 إلى 3).
3. ترسل لكل قرين ملخصًا: لكل عقدة تعرفها، أحدث إصدار تحمله.
4. يرد القرين بالمدخلات التي يحملها الأحدث من الملخص، ويسرد المدخلات التي يتقدم فيها المرسِل.
5. يدمج المرسِل ما تلقاه ويدفع عائدًا المدخلات التي طلبها القرين.

يعني هذا التبادل بالدفع والسحب أن كل جولة تقلّص مجموعة العقد غير المطّلعة بسرعة. ويتبع الانتشار المنحنى نفسه لـ[النموذج الوبائي](https://en.wikipedia.org/wiki/Epidemic_model): بطيء في البداية، ثم انفجاري، ثم يكنس العقد القليلة الأخيرة. والعدد المتوقع من الجولات للوصول إلى كل العقد N متناسب مع log N.

المشاركون:

- **حالة العقدة**: مدخل لكل عضو في العنقود، يحمل جيلًا (يُرفع عند إعادة التشغيل)، وإصدارًا، ونبضة قلب، وسمات تطبيق.
- **الناشر بالنميمة**: الحلقة التي يقودها مؤقت وتختار الأقران وتجري التبادلات.
- **الملخص**: خلاصة مضغوطة لما تعرفه عقدة، فلا ترسل التبادلات إلا الفروق.
- **قاعدة الدمج**: احتفظ بالمدخل ذي الجيل الأعلى، ثم الإصدار الأعلى. ولأن المالك وحده يكتب مدخله، لا تُضيّع هذه القاعدة أبدًا تحديثًا.
- **عقد البذور**: بضعة عناوين معروفة تتصل بها عقدة جديدة أولًا للانضمام إلى العنقود.
- **كاشف الإخفاق**: حكم محلي بأن عقدة مشتبه فيها حين لا تتقدم نبضة قلبها لفترة. انظر [كاشف الإخفاق](https://en.wikipedia.org/wiki/Failure_detector) للنظرية.

لأن كل مدخل يملكه كاتب واحد ويُدمج بـ«أعلى إصدار يفوز»، تتصرف الحالة مثل [نوع البيانات المنسوخ الخالي من التعارض](../نوع-البيانات-المنسوخ-الخالي-من-التعارض/) بسيط. وتستخدم المخططات الأغنى [متجه الإصدارات](../متجه-الإصدارات/) لكل قيمة حين قد تحدّث عدة عقد المفتاح نفسه.

## البنية

```mermaid
sequenceDiagram
    participant A as Node A
    participant B as Node B (random peer)
    participant C as Node C (random peer)
    Note over A: round tick, heartbeat++
    A->>B: digest {A: v12, B: v7, C: v3}
    B-->>A: newer entries {B: v9}, wants [A]
    A->>B: push {A: v12}
    Note over B: next tick
    B->>C: digest {A: v12, B: v10, C: v3}
    C-->>B: newer entries {C: v5}, wants [A, B]
    B->>C: push {A: v12, B: v10}
```

يصل تحديث العقدة A إلى B في تبادل واحد وإلى C في التالي، دون أن تتصل A بـC أبدًا. وكل تبادل متماثل، فينتهي الطرفان باتحاد معرفتهما. ولأن كل عقدة تشغّل الحلقة نفسها وتختار الأقران عشوائيًا، لا عقدة خاصة وفقدان أي عقدة لا يوقف الانتشار.

## مثال

يبيّن المثال قلب ناشر بالنميمة لعنقود المخزون ذاك. تعلن كل عقدة عن نطاق المفاتيح الذي تملكه وإصدار مخططها. والنقل واجهة، فتستطيع دعمها بـHTTP، أو gRPC، أو مخططات UDP، وتستطيع الاختبارات استخدام نسخة في الذاكرة.

```typescript
type NodeId = string;

interface Version { generation: number; version: number }

interface NodeState extends Version {
  nodeId: NodeId;
  attributes: Readonly<Record<string, string>>;
}

type Digest = Record<NodeId, Version>;

interface ExchangeReply { newer: NodeState[]; wanted: NodeId[] }

interface GossipTransport {
  exchange(peer: NodeId, digest: Digest): Promise<ExchangeReply>;
  push(peer: NodeId, states: NodeState[]): Promise<void>;
}

interface GossipOptions {
  fanout: number;
  suspectAfterMs: number;
  seeds: NodeId[];
  now?: () => number;
  random?: () => number;
}

const isNewer = (a: Version, b: Version): boolean =>
  a.generation > b.generation || (a.generation === b.generation && a.version > b.version);

export class GossipNode {
  private readonly states = new Map<NodeId, NodeState>();
  private readonly lastAdvancedAt = new Map<NodeId, number>();
  private readonly now: () => number;
  private readonly random: () => number;

  constructor(
    readonly self: NodeId,
    private readonly transport: GossipTransport,
    private readonly options: GossipOptions,
  ) {
    this.now = options.now ?? Date.now;
    this.random = options.random ?? Math.random;
    // A new generation on every start lets peers discard state from a previous incarnation.
    this.states.set(self, { nodeId: self, generation: this.now(), version: 0, attributes: {} });
    this.lastAdvancedAt.set(self, this.now());
  }

  setLocal(key: string, value: string): void {
    const me = this.states.get(this.self)!;
    this.states.set(this.self, { ...me, version: me.version + 1, attributes: { ...me.attributes, [key]: value } });
    this.lastAdvancedAt.set(this.self, this.now());
  }

  digest(): Digest {
    const d: Digest = {};
    for (const [id, s] of this.states) d[id] = { generation: s.generation, version: s.version };
    return d;
  }

  // Called by the transport when a peer starts an exchange with us.
  handleExchange(remote: Digest): ExchangeReply {
    const newer = [...this.states.values()].filter((s) => !remote[s.nodeId] || isNewer(s, remote[s.nodeId]));
    const wanted = Object.entries(remote)
      .filter(([id, v]) => !this.states.has(id) || isNewer(v, this.states.get(id)!))
      .map(([id]) => id);
    return { newer, wanted };
  }

  merge(incoming: NodeState[]): void {
    for (const s of incoming) {
      if (s.nodeId === this.self) continue; // only we write our own entry
      const local = this.states.get(s.nodeId);
      if (!local || isNewer(s, local)) {
        this.states.set(s.nodeId, s);
        this.lastAdvancedAt.set(s.nodeId, this.now());
      }
    }
  }

  async gossipOnce(): Promise<void> {
    this.setLocal("heartbeat", String(this.now())); // proves liveness by advancing our version
    await Promise.allSettled(
      this.pickPeers().map(async (peer) => {
        const reply = await this.transport.exchange(peer, this.digest());
        this.merge(reply.newer);
        const toPush = reply.wanted.flatMap((id) => this.states.get(id) ?? []);
        if (toPush.length > 0) await this.transport.push(peer, toPush);
      }),
    );
  }

  liveMembers(): NodeState[] {
    const cutoff = this.now() - this.options.suspectAfterMs;
    return [...this.states.values()].filter((s) => (this.lastAdvancedAt.get(s.nodeId) ?? 0) >= cutoff);
  }

  private pickPeers(): NodeId[] {
    const known = [...this.states.keys()].filter((id) => id !== this.self);
    const candidates = known.length > 0 ? known : this.options.seeds.filter((id) => id !== this.self);
    // Partial Fisher-Yates shuffle: pick `fanout` distinct peers uniformly.
    const pool = [...candidates];
    const count = Math.min(this.options.fanout, pool.length);
    for (let i = 0; i < count; i++) {
      const j = i + Math.floor(this.random() * (pool.length - i));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool.slice(0, count);
  }
}
```

هنا عنقود صغير موصول بنقل في الذاكرة، وهكذا أيضًا ستختبر التقارب:

```typescript
const nodes = new Map<NodeId, GossipNode>();

const inMemory: GossipTransport = {
  async exchange(peer, digest) {
    return nodes.get(peer)!.handleExchange(digest);
  },
  async push(peer, states) {
    nodes.get(peer)!.merge(states);
  },
};

const ids = Array.from({ length: 50 }, (_, i) => `inventory-${i}`);
for (const id of ids) {
  nodes.set(id, new GossipNode(id, inMemory, { fanout: 2, suspectAfterMs: 10_000, seeds: ["inventory-0"] }));
}

nodes.get("inventory-17")!.setLocal("schemaVersion", "42");

let rounds = 0;
const everyoneKnows = () =>
  [...nodes.values()].every((n) =>
    n.liveMembers().some((s) => s.nodeId === "inventory-17" && s.attributes.schemaVersion === "42"),
  );

while (!everyoneKnows() && rounds < 50) {
  await Promise.all([...nodes.values()].map((n) => n.gossipOnce()));
  rounds++;
}
console.log(`schema change reached all ${ids.length} nodes in ${rounds} rounds`);
```

في الإنتاج، ستشغّل كل عقدة `gossipOnce` على فاصل ثانية واحدة، وسيجري النقل استدعاءات شبكة بـ[المهلة](../المهلة/)، وستنضم العقد بالنميمة مع بذرة حتى تعرف بباقي العنقود.

## متى تستخدمه

- حين يحتاج عنقود من عشرات إلى آلاف العقد تشارك العضوية، أو الحياة، أو بيانات وصفية صغيرة مثل الحمل، أو الملكية، أو الإصدارات.
- حين لا تريد منسّقًا واحدًا يُعمي إخفاقه العنقود.
- حين يكون الاتفاق في النهاية خلال ثوانٍ مقبولًا، ولا قرار يتطلب اتفاق كل العقد في لحظة واحدة.
- حين قد تضيع الرسائل أو تكون العقد غير قابلة للوصول مؤقتًا، وتريد أن يتعافى البروتوكول من تلقاء نفسه.
- حين تحتاج كشف إخفاق لا مركزيًا، تأتي فيه الأدلة عن صحة عقدة من مراقبين كثيرين.
- حين تحتاج النسخ المتماثلة لقاعدة بيانات إصلاحًا خلفيًا للبيانات المتباعدة (مكافحة الإنتروبيا)، كما في [النسخ المتماثل دون قائد](../النسخ-المتماثل-دون-قائد/).

## متى لا تستخدمه

- حين تحتاج قرارًا متسقًا بقوة، مثل من يحمل قفلًا أو أي كتابة تفوز. فاستخدم نواة قائمة على الإجماع مثل [باكسوس](../باكسوس/) أو [السجل المنسوخ](../السجل-المنسوخ/) بدلًا من ذلك.
- حين يكون العنقود صغيرًا (حفنة من العقد). فرسائل [نبضة القلب](../نبضة-القلب/) المباشرة إلى كل قرين أبسط ورخيصة بالقدر نفسه.
- حين تكون الحمولة كبيرة أو تتغير باستمرار. فالنميمة تنسخ كل تحديث إلى كل عقدة، فهي تناسب البيانات الوصفية، لا البيانات الضخمة.
- حين يحتاج العملاء تسليمًا مضمونًا مرتبًا لأحداث العمل إلى مشتركين معروفين. فـ[قناة النشر والاشتراك](../قناة-النشر-والاشتراك/) على وسيط يعطي ذلك؛ والنميمة تعطي انتشارًا احتماليًا غير مرتب.
- حين تمنع شبكتك الحركة الندية، مثل العقد خلف جدران حماية صارمة لا تستطيع الوصول إلا إلى خدمة مركزية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| عمل ثابت لكل عقدة لكل جولة، بصرف النظر عن حجم العنقود | التقارب احتمالي ويستغرق عدة جولات |
| لا نقطة إخفاق واحدة؛ يمكن فقدان أي عقدة | ترى العقد رؤى مختلفة للعنقود لفترة |
| يتحمل ضياع الرسائل والأقران البطيئين طبيعيًا | تصحيح «من عرف ماذا، ومتى» صعب |
| يستقي كشف الإخفاق من مراقبين كثيرين | تهدر تبادلات الحالة الكاملة عرض النطاق ما لم تستخدم الملخصات |
| تنتشر الانضمامات والمغادرات بلا إعادة تهيئة | البيانات السيئة (حالة عقدة معيبة) تنتشر أيضًا إلى الجميع سريعًا |

التوتر المحوري بين اللامركزية والفورية. تشتري النميمة المرونة والتوسع بالتخلي عن أي لحظة يُضمن فيها اتفاق كل العقد. وتلك المقايضة الصحيحة للبيانات الوصفية حيث بضع ثوانٍ من الاختلاف غير ضارة، والخاطئة للقرارات التي يجب اتخاذها مرة واحدة بالضبط. وتجمع أنظمة كثيرة بين الاثنين: النميمة للعضوية والتلميحات، ومجموعة إجماع صغيرة للحقائق القليلة التي يجب أن تكون موثوقة.

## ملاحظات التنفيذ

- **أرسل الملخصات، لا الحالة.** تبادل الإصدارات أولًا والمدخلات الكاملة فقط حيث تختلف يُبقي حركة الحالة المستقرة ضئيلة. ويصوغ بروتوكول Scuttlebutt من van Renesse وزملائه ذلك رسميًا.
- **استخدم الأجيال.** العقدة التي تُعاد تشغيلها تعيد إصدارها إلى الصفر. ويجعل رقم الجيل (كثيرًا وقت البدء) حالتها الجديدة تفوز على المدخلات البائتة من التجسّد السابق.
- **لا تعلن الموت أبدًا بعد نبضة فائتة واحدة.** علّم العقد مشتبهًا فيها أولًا، ودعها تدحض الاشتباه. ويضيف SWIM استكشافات غير مباشرة عبر عقد أخرى قبل الاشتباه في أحد.
- **أزل العقد الميتة بحذر.** إن حذفت مدخلًا فورًا، ينشره قرين متأخر بالنميمة عائدًا. احتفظ بشاهد قبر لفترة، ثم اجمعه كقمامة.
- **انحز في اختيار الأقران حين تهم الطوبولوجيا.** فضّل الأقران في الحامل أو المنطقة نفسها أغلب الوقت، مع تبادلات عرضية عبر المناطق، لحد الحركة المكلفة.
- **احصر حجم الرسالة.** حدّ عدد المدخلات التي يحملها تبادل واحد، حتى لا ترسل عقدة تعيد الانضمام بعد غياب طويل حمولة عملاقة.
- **اختبر بالمحاكاة.** شغّل مئات العقد في الذاكرة مع ضياع الرسائل وقِس الجولات حتى التقارب، كما في المثال، قبل الوثوق بالبروتوكول على شبكة حقيقية.

## استخدامات معروفة

- يستخدم Apache Cassandra النميمة لتشارك العضوية، وملكية الرموز، وإصدارات المخطط، وحالة العقد.
- استخدم Dynamo من Amazon، كما تصفه ورقة SOSP عام 2007، النميمة للعضوية وكشف الإخفاق.
- يستخدم HashiCorp Serf وConsul مكتبة memberlist، تنفيذ للنميمة بأسلوب SWIM، للعضوية وكشف الإخفاق.
- تتبادل عقد Redis Cluster حالة العنقود عبر ناقل عنقود قائم على النميمة.
- ينشر Akka Cluster حالة العضوية بين العقد ببروتوكول نميمة.

## أنماط ذات صلة

- [نبضة القلب](../نبضة-القلب/): رسائل حياة مباشرة إلى قرين أو قائد معروف؛ وتُركِب النميمة نبضات القلب وتنشرها بشكل غير مباشر.
- [متجه الإصدارات](../متجه-الإصدارات/): يتتبع التحديثات المتزامنة حين تكتب عدة عقد القيمة نفسها؛ والنميمة بمدخلات وحيدة المالك لا تحتاج إلا إصدارًا لكل عقدة.
- [النسخ المتماثل دون قائد](../النسخ-المتماثل-دون-قائد/): كثيرًا ما يستخدم مكافحة الإنتروبيا بأسلوب النميمة لإصلاح النسخ المتماثلة في الخلفية.
- [القائد الناشئ](../القائد-الناشئ/): يختار منسّقًا من العضوية المنشورة بالنميمة (مثلًا، أقدم عضو) بلا انتخاب.
- [نوع البيانات المنسوخ الخالي من التعارض](../نوع-البيانات-المنسوخ-الخالي-من-التعارض/): قاعدة الدمج التي تجعل الحالة المنشورة بالنميمة تتقارب بصرف النظر عن ترتيب الرسائل.
- [التجزئة المتسقة](../التجزئة-المتسقة/): الحلقة التي كثيرًا ما تعرف بها العقد عبر النميمة.
- [معمارية النظير للنظير](../معمارية-النظير-للنظير/): الأسلوب المعماري الذي تعيش فيه النميمة طبيعيًا.
- [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/): توزيع موثوق للرسائل قائم على وسيط، على النقيض من انتشار النميمة الاحتمالي بلا وسيط.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. يتضمن نمط Gossip Dissemination. <https://martinfowler.com/articles/patterns-of-distributed-systems/gossip-dissemination.html>
- Alan Demers وDan Greene وCarl Hauser وWes Irish وJohn Larson وScott Shenker وHoward Sturgis وDan Swinehart وDoug Terry، «Epidemic Algorithms for Replicated Database Maintenance»، *Proceedings of the Sixth ACM Symposium on Principles of Distributed Computing* (PODC)، 1987. <https://doi.org/10.1145/41840.41841>
- Abhinandan Das وIndranil Gupta وAshish Motivala، «SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol»، *Proceedings of the International Conference on Dependable Systems and Networks* (DSN)، 2002. <https://doi.org/10.1109/DSN.2002.1028914>
- Robbert van Renesse وDan Dumitriu وValient Gough وChris Thomas، «Efficient Reconciliation and Flow Control for Anti-Entropy Protocols»، ورشة LADIS، 2008. <https://www.cs.cornell.edu/home/rvr/papers/flowgossip.pdf>
- Giuseppe DeCandia وزملاؤه، «Dynamo: Amazon's Highly Available Key-value Store»، *Proceedings of the 21st ACM Symposium on Operating Systems Principles* (SOSP)، 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- HashiCorp، «Gossip protocol»، توثيق Consul. <https://developer.hashicorp.com/consul/docs/architecture/gossip>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017. <https://dataintensive.net/>
- ويكيبيديا، «Gossip protocol». <https://en.wikipedia.org/wiki/Gossip_protocol>
