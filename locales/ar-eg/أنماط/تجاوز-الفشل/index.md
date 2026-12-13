---
title: تجاوز الفشل
slug: تجاوز-الفشل
category: resilience
kind: pattern
summary: أبقِ نسخة زائدة من مكوّن حرج جاهزة، واكشف حين يخفق النشط، وحوّل العمل إلى النسخة، مع ضمان ألا يستطيع القديم مواصلة التصرف كأنه لا يزال المسؤول.
aliases:
  - التحويل الاحتياطي
  - التحويل النشط الخامل
  - التحويل من الأساسي إلى الاحتياطي
  - التبديل المخطط
  - Failover
  - Active-Passive Failover
  - Primary-Standby Failover
  - Switchover
tags:
  - availability
  - redundancy
  - disaster-recovery
  - distributed-systems
related:
  - انتخاب-القائد
  - النسخ-المتماثل-الأساسي-والنسخة
  - رمز-التسييج
  - نبضة-القلب
  - الاستقرار-الساكن
  - مراقبة-نقطة-نهاية-الصحة
  - البديل-الاحتياطي
  - عقد-الإيجار
---
# تجاوز الفشل

## ملخص

التحويل الاحتياطي هو نقل العمل من مكوّن مخفق إلى احتياطي زائد يستطيع أداء الوظيفة نفسها. وللتحويل الاحتياطي الكامل أربع خطوات: كشف أن المكوّن النشط أخفق، وتقرير أن التحويل هو الاستجابة الصحيحة، وترقية الاحتياطي وإعادة توجيه العملاء إليه، وتسييج المكوّن القديم حتى لا يستطيع مواصلة قبول العمل. ومعظم الصعوبة، ومعظم الانقطاعات التي يسببها التحويل الاحتياطي نفسه، تعيش في خطوتي الكشف والتسييج.

## أسماء أخرى

التحويل النشط الخامل (Active-passive failover)، والتحويل من الأساسي إلى الاحتياطي (primary-standby failover). والتحويل المخطط المتعمد (للصيانة أو تمرين) يُسمى كثيرًا *التبديل* (switchover)؛ والعودة بعد تعافي الأصلي *الرجوع* (failback).

## الغرض

استعادة الخدمة سريعًا بعد فقدان مكوّن لا يمكن ببساطة إعادة محاولته، مثل قاعدة بيانات أساسية، أو موازن حمل، أو مركز بيانات كامل، بنقل دوره إلى مكوّن مكافئ أُعدّ مسبقًا.

## المشكلة

يحتفظ متجر إلكتروني بطلباته في قاعدة بيانات أساسية واحدة. ويتلقى خادم احتياطي في منطقة إتاحة أخرى تدفقًا مستمرًا من التغييرات من الأساسي عبر [النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/). وعند 2:13 فجرًا يخفق متحكم قرص الأساسي. فتخفق كل كتابة، ويتوقف الدفع، ويُستدعى المهندس المناوب.

ما يحدث بعد ذلك يقرر طول الانقطاع. فإن كانت ترقية الاحتياطي دليل تشغيل من أربعين خطوة، يتعطل المتجر ساعة. وإن كانت الترقية تلقائية، قد يعود المتجر خلال ثلاثين ثانية، وهنا تبدأ المشكلات الدقيقة. هل كان الأساسي ميتًا حقًا، أم كان رابط شبكة المراقب متقطعًا؟ فإن كان الأساسي القديم لا يزال حيًا ولا تزال بعض خوادم التطبيقات تكتب إليه، لديك الآن أساسيان يقبلان الطلبات، وهي حالة تُسمى [انقسام الدماغ](https://en.wikipedia.org/wiki/Split-brain_(computing)). وإن كان النسخ لاتزامنيًا، فآخر بضع ثوانٍ من الطلبات المؤكدة على الأساسي القديم لم تصل الاحتياطي أبدًا؛ وبعد الترقية تضيع تلك الطلبات، أو أسوأ، تعود لاحقًا وتتعارض.

تُظهر حادثة GitHub في أكتوبر 2018 ما على المحك. تسبب انقطاع شبكة مدته 43 ثانية في ترقية أدوات قاعدة بياناته نسخًا متماثلة في منطقة أخرى؛ وكانت بعض الكتابات قد وصلت الأساسيات الأصلية فقط، وأدت مصالحة مجموعتي البيانات إلى أكثر من 24 ساعة من الخدمة المتدهورة. فالتحويل الاحتياطي أساسي، والتحويل الاحتياطي المتهور قد يحوّل تقطعًا قصيرًا إلى انقطاع طويل.

## السياق والقوى المؤثرة

- **بعض المكوّنات لا يمكن جعلها عديمة الحالة.** قاعدة البيانات الأساسية، أو قائد وسيط الرسائل، أو وحدة أمان عتادية للدفع تحمل حالة؛ ولا تستطيع ببساطة تشغيل أخرى من الصفر.
- **الكشف غير مؤكد.** في نظام موزع، تبدو العقدة البطيئة والعقدة الميتة متطابقتين من الخارج. وكل كاشف يقايض السرعة بالإنذارات الزائفة.
- **للنسخ تأخر.** مع النسخ اللاتزامني، يكون الاحتياطي متأخرًا قليلًا؛ وترقيته تفقد الفرق. ويتجنب النسخ التزامني ذلك لكنه يضيف تأخيرًا لكل كتابة.
- **قائدان أسوأ من لا قائد.** يفسد انقسام الدماغ البيانات بطرق قد يستغرق فكّها أيامًا.
- **زمن الاستعادة ونقطة الاستعادة كلاهما مهم.** يحد [هدف زمن الاستعادة](https://en.wikipedia.org/wiki/Recovery_time_objective) (RTO) كم يجوز أن تتعطل؛ ويحد [هدف نقطة الاستعادة](https://en.wikipedia.org/wiki/Recovery_point_objective) (RPO) كم من البيانات يجوز أن تفقد.
- **تكلف الاحتياطيات مالًا وتتعفن.** الاحتياطي الذي لا يخدم الحركة أبدًا يُدفع ثمنه كل يوم وقد لا يعمل حين يُحتاج.

## الحل

شغّل احتياطيًا يُبقى قريبًا بما يكفي من المكوّن النشط ليتولى، وأتمت التحويل (أو على الأقل اكتب له سكربتًا). وصمّم كل خطوة من الخطوات الأربع صراحة.

1. **اكشف.** راقب المكوّن النشط بـ[نبضة القلب](../نبضة-القلب/) أو فحوص صحة من أكثر من نقطة رصد. واشترط عدة إخفاقات متتالية قبل إعلان موته، حتى لا تطلق حزمة مفقودة واحدة تحويلًا احتياطيًا.
2. **قرر.** اختر المكوّن النشط الجديد عبر سلطة واحدة: [انتخاب القائد](../انتخاب-القائد/) بين المرشحين، أو مخزن تنسيق مدعوم بالإجماع، أو إنسان. وفضّل الاحتياطي ذا أقل تأخر نسخ، وارفض ترقية واحد متأخر جدًا إن كان فقدان البيانات سيتجاوز RPO.
3. **رقِّ وأعد التوجيه.** اجعل الاحتياطي قابلًا للكتابة، ثم وجّه العملاء إليه: حدّث سجل DNS، أو انقل عنوان IP افتراضيًا، أو غيّر القيمة في سجل خدمات، أو اجعل العملاء يكتشفون الأساسي الحالي بأنفسهم.
4. **سيّج.** تأكد من أن المكوّن النشط القديم لا يستطيع قبول العمل، حتى إن عاد. وتتراوح التقنيات من إبطال [عقد الإيجار](../عقد-الإيجار/) يحمله، إلى جعل التخزين يرفض الكتابات بـ[رمز التسييج](../رمز-التسييج/) قديم، إلى قطع طاقته (STONITH: «أطلق النار على رأس العقدة الأخرى»).

المشاركون:

- **المكوّن النشط (الأساسي)**: يخدم الحركة.
- **المكوّنات الاحتياطية**: ساخنة (عاملة، ومنسوخة، وجاهزة فورًا)، أو دافئة (عاملة، تحتاج بعض التحضير)، أو باردة (تُجهز من النسخ الاحتياطية عند الطلب). والأسخن أسرع وأغلى.
- **كاشف الإخفاق**: يراقب المكوّن النشط.
- **منسّق التحويل الاحتياطي**: يتخذ القرار الواحد الموثوق ويسجله، عادةً برقم حقبة متزايد رتيبًا.
- **آلية إعادة التوجيه**: كيف يجد العملاء المكوّن النشط الجديد.
- **آلية التسييج**: كيف يُمنع المكوّن النشط القديم من التصرف.

يقبع التحويل الاحتياطي بين عدة أنماط مرتبطة. ينتج [النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/) الاحتياطي؛ ويستخدمه التحويل الاحتياطي. و[انتخاب القائد](../انتخاب-القائد/) إحدى طرق جعل خطوة «قرر» آمنة. ويتحول [البديل الاحتياطي](../البديل-الاحتياطي/) إلى سلوك *مختلف*، متدهور عادةً (سعر مخزن مؤقتًا، أو افتراضي)؛ ويتحول التحويل الاحتياطي إلى نسخة *مكافئة* من المكوّن نفسه. ويجادل [الاستقرار الساكن](../الاستقرار-الساكن/) لصالح تصاميم يكون فيها التحويل الاحتياطي حدثًا عاديًا لأن كل نسخة متماثلة تخدم الحركة أصلًا (نشط نشط) والسعة مجهزة مسبقًا. وتستخدم تحويلات الحركة المخططة مثل [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/) آليات إعادة التوجيه نفسها للإصدارات بدلًا من الإخفاقات.

## البنية

```mermaid
sequenceDiagram
    participant App as Order service
    participant Coord as Coordination store
    participant Ctl as Failover controller
    participant P as Primary (epoch 7)
    participant S as Standby
    App->>Coord: who is primary?
    Coord-->>App: P, epoch 7
    App->>P: write order (epoch 7)
    Ctl->>P: health check
    Note over P: disk controller fails
    Ctl->>P: health check (fails 3 times)
    Ctl->>S: check health and replication lag
    Ctl->>Coord: compare-and-set epoch 7 to 8, primary = S
    Ctl->>P: fence (best effort)
    Ctl->>S: promote with epoch 8
    Coord-->>App: change: S, epoch 8
    App->>S: write order (epoch 8)
```

مخزن التنسيق مصدر الحقيقة الوحيد. لا يعلن المتحكم موت الأساسي إلا بعد إخفاقات متكررة، ويسجل القرار بمقارنة وتعيين تزيد الحقبة (فلا يستطيع متحكمان الفوز معًا)، ويسيّج الأساسي القديم، ويرقّي الاحتياطي. وتراقب التطبيقات المخزن وتتحول. وتسافر الحقبة مع كل كتابة، فيمكن التعرف على أساسي بائت يستيقظ ورفضه.

## مثال

يدير متحكم التحويل الاحتياطي هذا في TypeScript زوج قاعدة بيانات الطلبات. ويوفر مخزن التنسيق (etcd، أو ZooKeeper، أو Consul، أو جدول قاعدة بيانات بتحديثات شرطية) المقارنة والتعيين؛ ويغلّف عميل إدارة قاعدة البيانات عمليتي الترقية والتسييج لدى المورّد.

```typescript
export interface DbNode {
  id: string;
  host: string;
}

export interface ClusterState {
  primaryId: string;
  epoch: number; // increases on every failover; doubles as a fencing token
}

export interface CoordinationStore {
  read(): Promise<ClusterState>;
  compareAndSet(expectedEpoch: number, next: ClusterState): Promise<boolean>;
  watch(listener: (state: ClusterState) => void): void;
}

export interface DatabaseAdmin {
  ping(node: DbNode, signal: AbortSignal): Promise<void>;
  replicationLagBytes(node: DbNode): Promise<number>;
  promote(node: DbNode, epoch: number): Promise<void>;
  fence(node: DbNode, epoch: number, signal: AbortSignal): Promise<void>;
}

export interface FailoverOptions {
  failureThreshold: number;  // consecutive failed checks before acting
  checkTimeoutMs: number;
  maxLagBytes: number;       // refuse promotions that would lose more than this (the RPO)
  cooldownMs: number;        // minimum time between failovers, to prevent flapping
}

export class FailoverController {
  private consecutiveFailures = 0;
  private lastFailoverAt = 0;

  constructor(
    private readonly nodes: Map<string, DbNode>,
    private readonly store: CoordinationStore,
    private readonly admin: DatabaseAdmin,
    private readonly options: FailoverOptions,
    private readonly alert: (message: string) => void,
  ) {}

  async check(): Promise<void> {
    const state = await this.store.read();
    const primary = this.nodes.get(state.primaryId);
    if (!primary) throw new Error(`unknown primary ${state.primaryId}`);

    try {
      await this.admin.ping(primary, AbortSignal.timeout(this.options.checkTimeoutMs));
      this.consecutiveFailures = 0;
      return;
    } catch {
      this.consecutiveFailures++;
    }
    if (this.consecutiveFailures < this.options.failureThreshold) return;
    if (Date.now() - this.lastFailoverAt < this.options.cooldownMs) {
      this.alert("primary unhealthy but failover is in cooldown; human decision needed");
      return;
    }
    await this.failOver(state, primary);
  }

  private async failOver(state: ClusterState, oldPrimary: DbNode): Promise<void> {
    const candidate = await this.pickCandidate(oldPrimary.id);
    if (!candidate) {
      this.alert("primary down and no standby is healthy and caught up; not failing over");
      return;
    }

    const next: ClusterState = { primaryId: candidate.id, epoch: state.epoch + 1 };
    if (!(await this.store.compareAndSet(state.epoch, next))) return; // another controller acted

    try {
      await this.admin.fence(oldPrimary, next.epoch, AbortSignal.timeout(this.options.checkTimeoutMs));
    } catch {
      // Unreachable nodes cannot be fenced directly; the epoch check on writes still protects us.
    }
    await this.admin.promote(candidate, next.epoch);
    this.consecutiveFailures = 0;
    this.lastFailoverAt = Date.now();
    this.alert(`failed over from ${oldPrimary.id} to ${candidate.id} (epoch ${next.epoch})`);
  }

  private async pickCandidate(excludeId: string): Promise<DbNode | undefined> {
    let best: { node: DbNode; lag: number } | undefined;
    for (const node of this.nodes.values()) {
      if (node.id === excludeId) continue;
      try {
        await this.admin.ping(node, AbortSignal.timeout(this.options.checkTimeoutMs));
        const lag = await this.admin.replicationLagBytes(node);
        if (lag <= this.options.maxLagBytes && (!best || lag < best.lag)) best = { node, lag };
      } catch {
        // unhealthy standby; skip it
      }
    }
    return best?.node;
  }
}
```

يتبع جانب التطبيق مخزن التنسيق ويرسل الحقبة مع كل كتابة. وترفض قاعدة البيانات (أو وكيل رقيق أمامها) الكتابات التي حقبتها أقل من أعلى ما رأته، وهذا ما يمنع أساسيًا قديمًا عاد للحياة من قبول الطلبات.

```typescript
export interface Order {
  id: string;
  customerId: string;
  totalCents: number;
}

export class StaleEpochError extends Error {}

export interface OrdersConnection {
  insertOrder(order: Order, epoch: number): Promise<void>; // throws StaleEpochError if fenced
}

export class OrderRepository {
  private state: ClusterState;

  constructor(
    initial: ClusterState,
    store: CoordinationStore,
    private readonly connect: (nodeId: string) => OrdersConnection,
  ) {
    this.state = initial;
    store.watch((next) => {
      if (next.epoch > this.state.epoch) this.state = next;
    });
  }

  async save(order: Order): Promise<void> {
    const { primaryId, epoch } = this.state;
    try {
      await this.connect(primaryId).insertOrder(order, epoch);
    } catch (error) {
      if (error instanceof StaleEpochError && this.state.epoch > epoch) {
        // A failover happened while we were writing; retry once on the new primary.
        await this.connect(this.state.primaryId).insertOrder(order, this.state.epoch);
        return;
      }
      throw error;
    }
  }
}

declare const nodes: Map<string, DbNode>;
declare const store: CoordinationStore;
declare const admin: DatabaseAdmin;
declare const pager: { page(message: string): void };
declare function openConnection(nodeId: string): OrdersConnection;

const controller = new FailoverController(nodes, store, admin, {
  failureThreshold: 3,
  checkTimeoutMs: 2_000,
  maxLagBytes: 1_048_576,
  cooldownMs: 15 * 60_000,
}, (message) => pager.page(message));
setInterval(() => void controller.check().catch((e: unknown) => pager.page(String(e))), 5_000);

const orders = new OrderRepository(await store.read(), store, openConnection);
await orders.save({ id: "ord_8812", customerId: "cus_42", totalCents: 12_500 });
```

ثلاثة خيارات في هذه الشيفرة تحمل معظم الأمان. تعني عتبة الإخفاق والمهل أن التحويل الاحتياطي الحقيقي يستغرق نحو خمس عشرة ثانية، وهو أبطأ مما يمكن وأقل احتمالًا بكثير أن ينطلق عند تقطع. وتعني فترة التهدئة أن المتحكم لن يتأرجح ذهابًا وإيابًا؛ فإخفاق ثانٍ خلال خمس عشرة دقيقة يذهب إلى إنسان. والحقبة، المسجلة بالمقارنة والتعيين والمفحوصة مع كل كتابة، تجعل انقسام الدماغ قابلًا للكشف وغير مؤذٍ حتى حين يتعذر الوصول إلى الأساسي القديم لتسييجه. وإعادة المحاولة في `save` آمنة فقط لأن إدراج طلب بمعرّف ثابت متساوي القوى.

## متى تستخدمه

- حين يكون مكوّن ذو حالة (قاعدة بيانات أساسية، أو قائد وسيط، أو مجدول منفرد) [نقطة إخفاق وحيدة](https://en.wikipedia.org/wiki/Single_point_of_failure) ولا يمكن جعله نشطًا نشطًا برخص.
- حين يكون RTO لديك أقصر من الوقت اللازم لإصلاح المكوّن المخفق أو إعادة بنائه.
- حين تستطيع إبقاء احتياطي قريب بما يكفي في الحالة ليفي بـRPO، عبر نسخ تزامني أو لاتزامني منخفض التأخر.
- حين تحتاج مرونة تجاه إخفاق موقع أو منطقة كاملة، جزءًا من خطة [التعافي من الكوارث](https://en.wikipedia.org/wiki/Disaster_recovery).
- حين تملك سلطة موثوقة للقرار (مخزن إجماع، أو خدمة مُدارة سحابيًا، أو إنسان مناوب).

## متى لا تستخدمه

- حين يكون المكوّن عديم الحالة. شغّل عدة نسخ خلف موازن حمل بدلًا من ذلك؛ فلا شيء يُحوَّل.
- حين تستطيع التشغيل نشطًا نشطًا بسعة مجهزة مسبقًا. فـ[الاستقرار الساكن](../الاستقرار-الساكن/) يتجنب تبديل الوضع وقت الإخفاق كليًا.
- حين لا تستطيع تسييج الأساسي القديم ولا كشف الكتابات البائتة. فالتحويل الاحتياطي التلقائي بلا تسييج يخاطر بانقسام الدماغ؛ أبقِ التحويل يدويًا حتى تستطيع.
- حين يكون فقدان البيانات غير مقبول والنسخ لاتزامنيًا. إما انتقل إلى النسخ التزامني أو اجعل التحويل الاحتياطي قرارًا بشريًا بقبول صريح لفقدان البيانات.
- حين يكون «الإخفاق» في الحقيقة بطئًا تحت الحمل. فالتحويل إلى احتياطي مطابق ينقل الحمل الزائد؛ استخدم [التخلص من الحمل](../التخلص-من-الحمل/) أو تغييرات السعة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يستعيد الخدمة في ثوانٍ أو دقائق بدلًا من ساعات | تُدفع سعة الاحتياطي وكثيرًا ما تكون خاملة |
| ينجو من فقدان العتاد، أو المنطقة، أو الإقليم | تسبب الاكتشافات الزائفة تحويلات احتياطية بلا داعٍ، لكلٍّ منها مخاطرها واحتمال فقدان بيانات |
| مدعوم جيدًا من قواعد البيانات المُدارة، وخدمات DNS، ومديري العناقيد | انقسام الدماغ ممكن بلا تسييج حذر |
| يسهّل الصيانة عبر التبديلات المخططة | يعني النسخ اللاتزامني أن الكتابات الحديثة قد تُفقد |
| يمكن التمرن عليه وقياسه مقابل RTO وRPO | تنكسر المسارات نادرة الممارسة؛ وكثيرًا ما يخفق التحويل غير المختبر حين يُحتاج |

التوتر المحوري بين السرعة واليقين. الكاشف السريع يقصّر الانقطاعات لكنه يحوّل عند التقطعات العابرة، وكل تحويل احتياطي يحمل مخاطر: كتابات مفقودة، وذاكرات مؤقتة باردة، وعملاء بطيئون في إعادة الاتصال. والكاشف الحذر يتجنب الإنذارات الزائفة لكنه يمدّ الانقطاعات الحقيقية. اضبط العتبات على RTO لديك، واحمِ الصحة بالحقب والتسييج بغض النظر عن السرعة، وتمرّن على التحويل الاحتياطي بانتظام حتى يُعرف أن المسار يعمل. وتؤتمت فرق كثيرة الكشف والترقية داخل منطقة، حيث المخاطرة منخفضة، وتُبقي التحويل عبر الأقاليم قرارًا بشريًا.

## ملاحظات التنفيذ

- **سيّج بالرموز، لا بالأمل.** قتل العملية القديمة أفضل جهد. والحقبة المتزايدة رتيبًا التي تفحصها طبقة التخزين هي ما يمنع انقسام الدماغ فعلًا. انظر [رمز التسييج](../رمز-التسييج/).
- **استخدم نصابًا للقرار.** مراقب واحد على جانب واحد من انقسام شبكي سيرقّي احتياطيًا بسعادة بينما الأساسي بخير. اكشف من عدة نقاط رصد، وقرر عبر مخزن مدعوم بالإجماع.
- **امنع التأرجح.** اشترط عدة إخفاقات متتالية، وافرض فترة تهدئة، ولا ترجع تلقائيًا؛ فالرجوع تبديل مخطط.
- **انتبه لذاكرات العملاء المؤقتة.** إعادة التوجيه القائمة على DNS محدودة بقيم مدة الصلاحية وبالعملاء الذين يخزّنون العناوين إلى الأبد. أبقِ مدد الصلاحية قصيرة، أو اجعل العملاء يبحثون عن الأساسي عبر سجل أو نقطة نهاية مُدارة.
- **سخّن الاحتياطي.** الاحتياطي المرقّى بذاكرات مؤقتة باردة قد ينهار تحت الحمل الكامل. أرسل إليه بعض حركة القراءة، أو سخّن الذاكرات المؤقتة مسبقًا، حتى يكون جاهزًا.
- **تمرّن بانتظام.** شغّل تبديلات مخططة، و[يوم المحاكاة](../يوم-المحاكاة/)، وتجارب [هندسة الفوضى](../هندسة-الفوضى/). وقِس RTO وRPO الفعليين، لا الأرقام في وثيقة التصميم.
- **سجّل القرار.** سجّل كل تحويل احتياطي بالحقبة، والسبب، وتأخر النسخ المقيس حتى تكون مصالحة البيانات ممكنة بعده.

## استخدامات معروفة

- تحتفظ نشرات Amazon RDS Multi-AZ باحتياطي تزامني في منطقة أخرى وتحوّل تلقائيًا، محدّثة سجل DNS لنقطة نهاية قاعدة البيانات.
- يدير Patroni الإتاحة العالية لـPostgreSQL باستخدام مخزن تهيئة موزع (etcd، أو Consul، أو ZooKeeper، أو Kubernetes) مصدرًا للحقيقة بشأن القيادة.
- يراقب Redis Sentinel أساسيات Redis، ويتفق على الإخفاق عبر نصاب من الحراس، ويرقّي نسخة متماثلة.
- يوجّه التحويل الاحتياطي لـDNS في Amazon Route 53 الحركة إلى نقطة نهاية ثانوية حين تخفق فحوص الصحة على الأساسية.
- يستخدم keepalived بروتوكول VRRP (Virtual Router Redundancy Protocol، RFC 5798) لنقل عنوان IP افتراضي بين المضيفات.
- تستخدم عناقيد Pacemaker أجهزة تسييج STONITH لإطفاء عقدة مخفقة قبل نقل مواردها.

## أنماط ذات صلة

- [انتخاب القائد](../انتخاب-القائد/): طريقة آمنة لتقرير أي عقدة تصبح نشطة.
- [النسخ المتماثل الأساسي والنسخة](../النسخ-المتماثل-الأساسي-والنسخة/): يُبقي بيانات الاحتياطي حديثة؛ وتأخره يحدد RPO لديك.
- [رمز التسييج](../رمز-التسييج/): يرفض العمل من أساسي مخلوع، الدفاع المفتاحي ضد انقسام الدماغ.
- [عقد الإيجار](../عقد-الإيجار/): سلطة محدودة زمنيًا تنتهي من تلقاء نفسها إن صمت حاملها.
- [نبضة القلب](../نبضة-القلب/): كاشف الإخفاق المعتاد الذي يطلق التحويل الاحتياطي.
- [الاستقرار الساكن](../الاستقرار-الساكن/): يفضّل تصاميم نشط نشط حيث لا توجد خطوة تحويل احتياطي قد تسوء.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): فحوص الصحة التي يستخدمها DNS وموازنات الحمل للتحويل الاحتياطي.
- [البديل الاحتياطي](../البديل-الاحتياطي/): يتحول إلى سلوك مختلف متدهور بدلًا من نسخة متماثلة مكافئة.

## المراجع وقراءات إضافية

- ويكيبيديا، «Failover». <https://en.wikipedia.org/wiki/Failover>
- Microsoft، «Architecture strategies for disaster recovery»، Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/disaster-recovery>
- Microsoft، «Architecture strategies for designing for redundancy»، Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/redundancy>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017، الفصل 5، «Replication» (انظر «Handling Node Outages»). <https://dataintensive.net/>
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. يغطي انتخاب القائد، وساعات الأجيال، والإيجارات. <https://martinfowler.com/articles/patterns-of-distributed-systems/>
- GitHub، «October 21 post-incident analysis»، مدونة GitHub، 2018. <https://github.blog/2018-10-30-oct21-post-incident-analysis/>
- توثيق PostgreSQL، «Failover». <https://www.postgresql.org/docs/current/warm-standby-failover.html>
- Amazon Web Services، «Creating Amazon Route 53 health checks» (يتضمن التحويل الاحتياطي لـDNS)، Amazon Route 53 Developer Guide. <https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/dns-failover.html>
- S. Nadas (محرر)، «Virtual Router Redundancy Protocol (VRRP) Version 3 for IPv4 and IPv6»، RFC 5798، IETF، 2010. <https://www.rfc-editor.org/rfc/rfc5798>
