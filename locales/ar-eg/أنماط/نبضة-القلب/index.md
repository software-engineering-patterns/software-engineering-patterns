---
title: نبضة القلب
slug: نبضة-القلب
category: distributed-systems
kind: pattern
summary: اجعل كل عقدة ترسل رسالة دورية صغيرة إلى نظيراتها حتى تميّز العقدة الحية من الميتة أو غير القابلة للوصول بطول صمتها.
aliases:
  - نبضة القلب
  - رسالة الإبقاء على الاتصال
  - نبض الحياة
  - Heartbeat
  - Keepalive
  - Liveness ping
tags:
  - failure-detection
  - distributed-systems
  - cluster-membership
  - liveness
related:
  - عقد-الإيجار
  - القائد-والأتباع
  - نشر-الشائعات
  - ساعة-الجيل
  - المهلة
  - مراقبة-نقطة-نهاية-الصحة
  - مؤقت-المراقبة
  - القائد-الناشئ
---
# نبضة القلب

## ملخص

نبضة القلب رسالة صغيرة ترسلها عقدة إلى نظيراتها على فاصل ثابت، لا تقول أكثر من «ما زلت هنا». يسجل كل مستقبِل متى سمع آخر مرة من كل مرسِل، وحين يبقى مرسِل صامتًا أطول من مهلة، يشتبه المستقبِل في إخفاقه ويتصرف: ينتخب قائدًا جديدًا، أو يعيد تعيين العمل، أو يزيل العقدة من قائمة عضوية. ونبضات القلب أبسط [كاشف إخفاق](https://en.wikipedia.org/wiki/Failure_detector) عملي، وتقبع تحت كل نظام عنقودي تقريبًا ستشغّله.

## أسماء أخرى

رسالة الإبقاء على الاتصال (Keepalive)، ونبض الحياة (liveness ping). وفي TCP، يسمي «keepalive» أيضًا خيار مقبس محددًا يستكشف الاتصالات الخاملة؛ أما النمط هنا فيعمل على مستوى التطبيق ويقول شيئًا عن العملية، لا عن الاتصال فقط.

## الغرض

تمكين كل عقدة في عنقود من معرفة، خلال زمن محدود، أن نظيرًا توقف عن إحراز تقدم، حتى يستطيع العنقود الالتفاف حول الإخفاق بدلًا من انتظاره إلى الأبد.

## المشكلة

تصوّر مُجدول مهام بمنسّق واحد وعشرين عاملًا. يسلّم المنسّق كل عامل دفعة من مهام تصيير الفواتير ويتوقع نتائج. وفي إحدى الأمسيات يفقد مضيف عامل التيار. ومن وجهة نظر المنسّق لا يحدث شيء: لا خطأ، ولا اتصال مغلق، ولا رسالة. فالعملية المنهارة لا تستطيع الإعلان عن انهيارها.

يستطيع المنسّق انتظار انتهاء مهل المهام، لكن مدد المهام تتفاوت من ثوانٍ إلى ساعة، فأي مهلة مهمة إما قصيرة جدًا للمهام الطويلة أو طويلة جدًا للإخفاق. وفي الأثناء ينتظر العملاء فواتير لن تصل أبدًا، ولا يعيد أحد تعيين العمل.

والمشكلة الأعمق أن العقدة البطيئة والعقدة الميتة تبدوان متطابقتين في شبكة لا تزامنية. فقد تتأخر الرسائل تعسفيًا، فلا يستطيع أي مراقب التأكد من أن عقدة أخفقت. وما تستطيعه أن تقرر أن العقدة التي صمتت «مدة كافية» ينبغي معاملتها كمخفقة، وأن تجعل ذلك الصمت رخيص الرصد وسريع الكشف.

## السياق والقوى المؤثرة

- **العمليات المنهارة صامتة.** يجب أن يقود غيابُ الرسائل الكشفَ، ما يعني أن على أحد أن يتوقع رسائل.
- **تؤخر الشبكات الحزم وتسقطها.** رسالة فائتة واحدة لا تثبت شيئًا؛ وسلسلة منها دليل.
- **الكشف السريع والكشف الدقيق يتجاذبان.** المهلة القصيرة تلاحظ الانهيارات سريعًا وتعلن أيضًا موت العقد السليمة البطيئة. والمهلة الطويلة تتجنب الإنذارات الكاذبة وتترك العمل عالقًا.
- **التوقفات تحدث.** توقفات [جمع القمامة](https://en.wikipedia.org/wiki/Garbage_collection_(computer_science))، وترحيل الآلات الافتراضية، والمضيفون المثقلون قد تجمّد عملية سليمة لثوانٍ.
- **حركة نبضات القلب عبء إضافي.** مع عقد كثيرة، تنمو نبضات القلب من الكل إلى الكل مع مربع حجم العنقود.
- **تختلف الساعات.** تنجرف ساعات المرسِل والمستقبِل الجدارية، فلا يستطيع المستقبِل الوثوق بالطوابع الزمنية التي يضعها المرسِل في الرسالة.

## الحل

كل عقدة يجب أن تُراقب تشغّل مرسِلًا يبث نبضة قلب على فاصل ثابت. وكل عقدة تراقب تشغّل مراقِبًا يسجل الوقت المحلي لوصول كل نبضة ويفحص دوريًا كم صمت كل مرسِل. فإن تجاوز الصمت عتبة، يغيّر المراقِب رؤيته لتلك العقدة ويُخطر كل من يهمه الأمر.

اختر العتبة مضاعفًا للفاصل: قاعدة إبهام شائعة أن المهلة ينبغي أن تغطي عدة نبضات فائتة مع تأخير الشبكة المتوقع، حتى لا تطلق حزمة ضائعة واحدة تحويلًا احتياطيًا. وتستخدم أنظمة كثيرة عتبتين، مستوى «مشتبه» يوقف ذهاب العمل الجديد إلى العقدة ومستوى «ميت» يطلق استعادة مكلفة.

المشاركون:

- **المرسِل**: يرسل نبضات القلب على مؤقت. وتحمل النبضة هوية المرسِل، وعادةً رقم تجسّد ورقمًا تسلسليًا حتى يمكن تجاهل الرسائل البائتة أو المكررة.
- **المراقِب**: يحتفظ بجدول أوقات آخر ظهور مقيسة على ساعته الرتيبة، ويقيّمه على مؤقت، ويبث تغييرات الحالة.
- **منطق العضوية أو الاستعادة**: يتفاعل مع تغييرات الحالة بانتخاب قائد، أو إعادة تعيين الأقسام، أو تحديث التوجيه.
- **النقل**: كثيرًا ما يكون قناة مخصصة أو ركوبًا على حركة موجودة. فأي طلب حقيقي من عقدة يُحسب دليلًا على الحياة، فتستطيع الأنظمة المشغولة تخطي نبضات القلب الصريحة ما دامت الحركة تتدفق.

قد تتدفق نبضات القلب في أي اتجاه. ففي أنظمة [القائد والأتباع](../القائد-والأتباع/) مثل Raft، يرسل القائد نبضات القلب إلى التابعين، والتابع الذي يكف عن سماعها يبدأ انتخابًا. وفي مجمعات العمال، يرسل العمال نبضات القلب إلى منسّق. وفي العناقيد الكبيرة، تتبادل العقد عدادات نبضات القلب عبر [نشر الشائعات](../نشر-الشائعات/) حتى لا تضطر أي عقدة إلى الاتصال بكل عقدة أخرى.

## البنية

```mermaid
sequenceDiagram
    participant W as Worker (sender)
    participant C as Coordinator (monitor)
    loop every interval (1 s)
        W->>C: heartbeat {from, incarnation, sequence}
        C->>C: lastSeen[W] = now (monotonic)
    end
    Note over W: worker crashes
    C->>C: silence > 3 s: mark suspect, stop assigning
    C->>C: silence > 10 s: mark dead
    C->>C: reassign the worker's jobs
```

يرسل العامل نبضة قلب كل ثانية. ولا يقرأ المنسّق أبدًا الطابع الزمني للعامل لتقرير الحياة؛ بل يقيس الصمت على ساعته. وبعد ثلاث ثوانٍ بلا نبضة يكف عن إعطاء العامل مهامًا جديدة. وبعد عشر ييأس من العامل ويعيد تعيين مهامه. فإن عاود العامل الظهور لاحقًا، تعيده نبضته التالية إلى حي، ويخبر رقم التجسّد المنسّقَ إن كانت العملية نفسها أم واحدة أُعيد تشغيلها.

## مثال

يبني المثال مرسِلًا ومراقِبًا لمُجدول المهام. ويستخدم المراقِب ساعة قابلة للحقن حتى تستطيع الاختبارات تحريك الوقت دون نوم.

```typescript
type NodeId = string;
type Liveness = "alive" | "suspect" | "dead";

interface HeartbeatMessage {
  from: NodeId;
  incarnation: number; // changes every time the process restarts
  sequence: number;    // increases with every heartbeat from one incarnation
}

interface HeartbeatTransport {
  send(to: NodeId, message: HeartbeatMessage): Promise<void>;
}

export class HeartbeatSender {
  private sequence = 0;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly self: NodeId,
    private readonly incarnation: number,
    private readonly coordinator: NodeId,
    private readonly transport: HeartbeatTransport,
    private readonly intervalMs: number,
  ) {}

  start(): void {
    this.timer = setInterval(() => {
      const message = { from: this.self, incarnation: this.incarnation, sequence: ++this.sequence };
      // A lost heartbeat is information for the monitor, not an error to retry.
      this.transport.send(this.coordinator, message).catch(() => undefined);
    }, this.intervalMs);
  }

  stop(): void {
    clearInterval(this.timer);
  }
}

interface MonitorOptions {
  suspectAfterMs: number;
  deadAfterMs: number;
  checkEveryMs: number;
  now?: () => number; // must be monotonic
  onChange?: (node: NodeId, from: Liveness, to: Liveness, incarnation: number) => void;
}

interface PeerRecord {
  lastSeen: number;
  incarnation: number;
  sequence: number;
  status: Liveness;
}

export class HeartbeatMonitor {
  private readonly peers = new Map<NodeId, PeerRecord>();
  private readonly now: () => number;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly options: MonitorOptions) {
    if (options.deadAfterMs <= options.suspectAfterMs) {
      throw new Error("deadAfterMs must be greater than suspectAfterMs");
    }
    this.now = options.now ?? (() => performance.now());
  }

  receive(message: HeartbeatMessage): void {
    const peer = this.peers.get(message.from);
    if (peer) {
      const older =
        message.incarnation < peer.incarnation ||
        (message.incarnation === peer.incarnation && message.sequence <= peer.sequence);
      if (older) return; // delayed or duplicated packet
    }
    const previous = peer?.status ?? "dead";
    this.peers.set(message.from, {
      lastSeen: this.now(),
      incarnation: message.incarnation,
      sequence: message.sequence,
      status: "alive",
    });
    if (previous !== "alive") this.options.onChange?.(message.from, previous, "alive", message.incarnation);
  }

  statusOf(node: NodeId): Liveness {
    return this.peers.get(node)?.status ?? "dead";
  }

  start(): void {
    this.timer = setInterval(() => this.evaluate(), this.options.checkEveryMs);
  }

  stop(): void {
    clearInterval(this.timer);
  }

  evaluate(): void {
    const now = this.now();
    for (const [node, peer] of this.peers) {
      const silence = now - peer.lastSeen;
      const next: Liveness =
        silence >= this.options.deadAfterMs ? "dead"
        : silence >= this.options.suspectAfterMs ? "suspect"
        : "alive";
      if (next !== peer.status) {
        const from = peer.status;
        peer.status = next;
        this.options.onChange?.(node, from, next, peer.incarnation);
      }
    }
  }
}
```

يصل المنسّق المراقِب بجدول مهامه. فيكف العمال المشتبه فيهم عن تلقي مهام جديدة؛ ويفقد العمال الموتى المهام التي كانوا يحملونها.

```typescript
interface JobTable {
  jobsHeldBy(worker: NodeId): Promise<string[]>;
  requeue(jobIds: string[], reason: string): Promise<void>;
}

declare const jobs: JobTable;
const assignable = new Set<NodeId>();

const monitor = new HeartbeatMonitor({
  suspectAfterMs: 3_000,
  deadAfterMs: 10_000,
  checkEveryMs: 500,
  onChange: async (worker, from, to, incarnation) => {
    console.info(`worker ${worker} (incarnation ${incarnation}): ${from} -> ${to}`);
    if (to === "alive") assignable.add(worker);
    else assignable.delete(worker);
    if (to === "dead") {
      const held = await jobs.jobsHeldBy(worker);
      await jobs.requeue(held, `worker ${worker} missed heartbeats for 10 s`);
    }
  },
});
monitor.start();

// Called by the RPC layer for every heartbeat that arrives.
export function onHeartbeat(message: HeartbeatMessage): void {
  monitor.receive(message);
}

// On each worker:
// new HeartbeatSender("worker-07", Date.now(), "coordinator", transport, 1_000).start();
```

ثلاث تفاصيل مهمة. تُقاس الحياة بـ`performance.now()` على المنسّق، فلا تستطيع قفزات الساعة الجدارية من مزامنة الوقت تزييف إخفاق. ويتيح رقم التجسّد للمنسّق تجاهل نبضة متأخرة من عملية سابقة وملاحظة أن عاملًا «عائدًا» هو في الحقيقة عملية جديدة فقدت حالتها في الذاكرة. وإعادة وضع عمل عامل ميت في الطابور آمنة فقط إن كان العامل، لو تبيّن أنه حي في النهاية، لا يستطيع مع ذلك تثبيت النتائج؛ وتلك وظيفة [عقد الإيجار](../عقد-الإيجار/) أو [رمز التسييج](../رمز-التسييج/)، لا نبضة القلب.

## متى تستخدمه

- حين يجب أن يلاحظ عنقود العقد المنهارة أو المنقسمة ويتفاعل بلا إنسان: التحويل الاحتياطي للقائد، وإعادة تعيين الأقسام، وإعادة وضع المهام في الطابور.
- حين يحتاج التابعون معرفة أن قائدهم حي حتى يبدؤوا انتخابًا حين لا يكون.
- حين يوزع منسّق عملًا طويل التشغيل ويجب أن يستعيده من العمال الذين يختفون.
- حين يحمل العملاء جلسات أو أقفالًا على خادم، ويجب أن يُنهيها الخادم حين يختفي العميل.
- حين تمر الاتصالات عبر جدران حماية أو موازنات حمل تُسقط التدفقات الخاملة، وتُبقي رسالة دورية المسار مفتوحًا.

## متى لا تستخدمه

- في تفاعلات الطلب الواحد، حيث تخبرك [المهلة](../المهلة/) لكل طلب مسبقًا بكل ما ستخبرك به نبضة القلب.
- في فحوص الصحة الخارجية من موازن حمل أو منسّق حاويات؛ فتلك [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/)، استكشاف قائم على السحب لجاهزية خدمة لا حياة بين الأقران.
- بوصفها آلية الأمان الوحيدة للملكية الحصرية. تستطيع نبضة القلب إخبارك أن عقدة ميتة على الأرجح؛ ولا تستطيع منع عقدة متوقفة من الاستيقاظ والتصرف. استخدم إيجارًا مع التسييج.
- في العناقيد الكبيرة جدًا المسطحة بنبضات قلب من الكل إلى الكل. فالحركة تنمو تربيعيًا؛ استخدم النميمة أو تسلسلًا هرميًا بدلًا من ذلك.
- لكشف عملية عالقة من داخل العملية نفسها؛ فـ[مؤقت المراقبة](../مؤقت-المراقبة/) أنسب.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| بسيطة التنفيذ والاستدلال | لا تستطيع تمييز عقدة ميتة من بطيئة أو منقسمة |
| زمن كشف محدود، تحدده التهيئة | المهل تخمين؛ والتخمينات الخاطئة تسبب تحويلات احتياطية كاذبة أو استعادة بطيئة |
| رخيصة لكل رسالة، وتستطيع الحركة الحقيقية أن تنوب عنها | ينمو عدد الرسائل مع حجم العنقود، تربيعيًا إن كانت من الكل إلى الكل |
| تعمل للقادة، والعمال، والعملاء، والجلسات على حد سواء | قد تكون عقدة حية بما يكفي لإرسال النبضات لكنها عاجزة عن أداء عمل حقيقي |
| تغييرات الحالة إشارة تشغيلية قيّمة | التحويل الاحتياطي المُطلق باشتباه كاذب قد يسبب ضررًا أكبر من العطل الأصلي |

التوتر المحوري السرعة مقابل الدقة. كل ملّي ثانية تقتطعها من المهلة تجعل الاستعادة أسرع والإيجابيات الكاذبة أكثر تكرارًا، والإيجابية الكاذبة ليست مجانية: تطلق انتخابات، ونقل بيانات، وعملًا مكررًا، تضيف حملًا في اللحظة نفسها التي يكون فيها النظام مُجهدًا أصلًا. ابدأ بمهلة من عدة فواصل تتجاوز بارتياح أسوأ توقف رصدته، وقِس كم مرة ترى اشتباهًا كاذبًا، وعندها فقط شدّدها. وحيث تحتاج عتبات تكيفية، يعمل كاشف تراكمي يخرج مستوى اشتباه بدلًا من إجابة نعم أو لا أفضل من رقم ثابت.

## ملاحظات التنفيذ

- **قِس الصمت بساعة رتيبة** على المستقبِل. ولا تقارن أبدًا الطابع الزمني للمرسِل بالساعة الجدارية للمستقبِل.
- **أبقِ نبضات القلب خارج المسار الحرج.** إن تشاركت نبضات القلب طابورًا أحادي الخيط مع طلبات ثقيلة، تبدو عقدة مشغولة لكن سليمة ميتة. وتعطيها بعض الأنظمة اتصالًا مخصصًا أو أولوية.
- **اجعل نبضة القلب تعكس الصحة الحقيقية** حين يهم ذلك: خيط نبضات قلب يعمل بينما حلقة الأحداث الرئيسية عالقة يبلّغ كذبًا. والإرسال من الحلقة نفسها التي تؤدي العمل كثيرًا ما يكون أصدق.
- **استخدم عتبتين.** «مشتبه» رخيص التصرف بناءً عليه (أوقف إرسال عمل جديد)؛ و«ميت» يطلق استعادة مكلفة.
- **كشف فاي التراكمي (Phi accrual)**، من Hayashibara وزملائه، يُنمذج توزيع الأزمنة بين الوصولات ويخرج مستوى اشتباه. ويستخدم Apache Cassandra وAkka صيغًا منه.
- **توسّع بالنميمة أو التسلسل الهرمي.** تستكشف البروتوكولات بأسلوب SWIM بضعة أقران عشوائيين كل جولة وتنشر تغييرات العضوية بالنميمة، مبقيةً الحمل لكل عقدة ثابتًا.
- **اختبر بساعة قابلة للحقن ونقل مزيف مُضيِّع.** أسقط كل رسالة ثالثة، وأضف ارتعاشًا، وتحقق من أنه لم يُعلن موت أحد.
- **احمل الهوية.** تضمين قيمة تجسّد أو [ساعة الجيل](../ساعة-الجيل/) يميّز عقدة أُعيد تشغيلها من واحدة صمتت فحسب.

## استخدامات معروفة

- يرسل قادة Raft رسائل `AppendEntries` فارغة نبضاتِ قلب؛ والتابعون الذين لا يسمعون شيئًا خلال مهلة انتخاب عشوائية يبدؤون انتخابًا. وetcd وConsul مبنيان على Raft.
- يرسل عملاء Apache ZooKeeper نبضات استكشاف لإبقاء الجلسات حية؛ وحين تنتهي مهلة جلسة، تُحذف عقدها العابرة.
- تجدد عقد Kubernetes كائنات `Lease` في مساحة الأسماء `kube-node-lease` نبضاتِ قلب، ويعلّم متحكم العقد العقد التي تكف عن التجديد بأنها غير جاهزة.
- يرسل مستهلكو Apache Kafka نبضات القلب إلى منسّق المجموعة، الذي يعيد موازنة الأقسام حين يتوقف مستهلك.
- يتبادل Apache Cassandra حالة نبضات القلب عبر النميمة ويطبّق كاشف إخفاق فاي التراكمي.
- ترسل DataNodes في Apache Hadoop HDFS نبضات القلب إلى NameNode، الذي يعيد نسخ الكتل من DataNodes التي يعتبرها ميتة.

## أنماط ذات صلة

- [عقد الإيجار](../عقد-الإيجار/): منحة محدودة الزمن تُجدد برسائل شبيهة بنبضات القلب؛ والإيجار، لا نبضة القلب، هو ما يجعل الملكية آمنة.
- [القائد والأتباع](../القائد-والأتباع/): تخبر نبضات قلب القائد التابعين متى يبدؤون انتخابًا.
- [نشر الشائعات](../نشر-الشائعات/): تنشر عدادات نبضات القلب عبر العناقيد الكبيرة بلا حركة من الكل إلى الكل.
- [ساعة الجيل](../ساعة-الجيل/): توسم نبضات القلب والقيادة بحقبة حتى يمكن التعرف على القادة البائتين والعقد المعاد تشغيلها.
- [القائد الناشئ](../القائد-الناشئ/): يعتمد على العضوية القائمة على نبضات القلب لاختيار أقدم عقدة حية قائدًا.
- [المهلة](../المهلة/): النظير لكل طلب؛ مهلة نبضة القلب مهلة على الصمت لا على استدعاء واحد.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): فحوص صحة خارجية قائمة على السحب بدلًا من رسائل حياة بين الأقران.
- [مؤقت المراقبة](../مؤقت-المراقبة/): يكشف عملية معلقة محليًا؛ ونبضات القلب تكشفها من عقد أخرى.

## المراجع وقراءات إضافية

- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. فصل «Heartbeat». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi، «Heartbeat»، martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/heartbeat.html>
- Tushar Deepak Chandra وSam Toueg، «Unreliable Failure Detectors for Reliable Distributed Systems»، *Journal of the ACM* 43(2)، 1996.
- Naohiro Hayashibara وXavier Défago وRami Yared وTakuya Katayama، «The φ Accrual Failure Detector»، Proceedings of the 23rd IEEE Symposium on Reliable Distributed Systems (SRDS)، 2004.
- Abhinandan Das وIndranil Gupta وAshish Motivala، «SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol»، Proceedings of the International Conference on Dependable Systems and Networks (DSN)، 2002.
- Diego Ongaro وJohn Ousterhout، «In Search of an Understandable Consensus Algorithm»، USENIX Annual Technical Conference، 2014. <https://raft.github.io/raft.pdf>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 8، «The Trouble with Distributed Systems». <https://dataintensive.net/>
- توثيق Kubernetes، «Leases». <https://kubernetes.io/docs/concepts/architecture/leases/>
- ويكيبيديا، «Heartbeat (computing)». <https://en.wikipedia.org/wiki/Heartbeat_(computing)>
