---
title: الواجهة الكاشفة عن النية
slug: الواجهة-الكاشفة-عن-النية
category: domain-driven-design
kind: pattern
summary: سمِّ الأصناف، والعمليات، والمعاملات بالأثر والغرض اللذين لها في النطاق، لا بطريقة عملها، حتى يستخدمها المستدعون بشكل صحيح دون قراءة التنفيذ.
aliases:
  - الواجهة الكاشفة عن النية
  - الواجهات الكاشفة عن النية
  - المحدِّد الكاشف عن النية
  - Intention-Revealing Interface
  - Intention-Revealing Interfaces
  - Intention-Revealing Selector
tags:
  - supple-design
  - naming
  - api-design
  - domain-modeling
related:
  - اللغة-المشتركة
  - الاسم-الغامض
  - تغيير-تصريح-الدالة
  - فصل-الأوامر-عن-الاستعلامات
  - أخبر-ولا-تسأل
  - التصميم-بالعقد
  - مبدأ-أقل-مفاجأة
  - إخفاء-المعلومات
---
# الواجهة الكاشفة عن النية

## ملخص

تصف الواجهة الكاشفة عن النية ما تحققه عملية ولماذا قد يريدها مستدعٍ، بمفردات النطاق، مع إخفاء كيفية إنجازها. يعرف المطور الذي يقرأ `subscription.pauseUntil(date)` ما سيحدث؛ ويضطر المطور الذي يقرأ `subscription.update({ status: 2, resumeAt: date, flag: true })` إلى فتح الدالة. وجعلها Eric Evans أول أنماط «التصميم المرن» في *Domain-Driven Design*، لأن النموذج الذي لا يمكن استخدامه إلا بقراءة مصدره لا يؤدي عمله.

## أسماء أخرى

الواجهات الكاشفة عن النية (Intention-Revealing Interfaces، يستخدم Evans صيغة الجمع). ووصف Kent Beck الفكرة نفسها على مستوى الدوال المفردة باسم المحدِّد الكاشف عن النية (Intention Revealing Selector) في *Smalltalk Best Practice Patterns*.

## الغرض

تمكين مطوري العملاء من فهم كائن نطاق واستخدامه بشكل صحيح من واجهته وحدها، حتى يكون معنى النموذج مرئيًا في كل موضع استدعاء ويستطيع التنفيذ التغير دون كسر فهم أحد.

## المشكلة

لخدمة فوترة الاشتراكات صنف `Subscription`. وعلى مدى ثلاث سنوات نمت فيه دالة تعديل واحدة:

```typescript
subscription.update({
  status: "paused",
  effectiveDate: resumeDate,
  prorate: false,
  keepEntitlements: true,
  skipInvoice: true,
});
```

يريد الدعم إيقاف اشتراك عميل مؤقتًا لشهرين بينما يسافر. أي الأعلام ينبغي أن يمرر المطور؟ هل يعني `effectiveDate` متى يبدأ الإيقاف أم متى ينتهي؟ هل يصدر `status: "paused"` مع `prorate: true` رصيدًا دائنًا؟ هل `skipInvoice` مطلوب، أم يكتم رسالة إشعار الإلغاء أيضًا؟ الطريقة الوحيدة لمعرفة ذلك قراءة 200 سطر من `update`، ثم قراءة مجدول الفواتير الذي تستدعيه، لأن السلوك الحقيقي يعتمد على الاثنين.

يقوم كل مستدعٍ بهذه الرحلة. وبعضهم يخمّن. مرر تكامل `status: "canceled"` مع `prorate: true` قاصدًا استردادًا، فأنشأ بدلًا من ذلك رصيدًا دائنًا طُبّق على الفاتورة التالية لاشتراك لم يعد له واحدة. ولم تلتقطه مراجعة الكود لأن الاستدعاء بدا معقولًا. عرضت الواجهة الآلية (حقول الحالة والأعلام) بدلًا من النوايا التي يملكها العملاء وموظفو الدعم فعلًا: أوقف مؤقتًا، واستأنف، وألغِ في نهاية الفترة، وألغِ الآن مع استرداد، وغيّر الخطة.

دون أسماء كاشفة عن النية، يتوقف [التغليف](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) عن الإثمار. التنفيذ مخفي نظريًا، لكن كل مطور لا يزال يجب أن يفهمه لاستخدام الكائن، فيتسرب تعقيده الكامل إلى رأس الجميع.

## السياق والقوى المؤثرة

- **يقرأ المطورون الواجهات أكثر بكثير من التنفيذات.** تحدث معظم استخدامات صنف في مواضع الاستدعاء على يد أناس لم يكتبوه.
- **الأسماء أرخص توثيق.** يسافر الاسم الجيد مع الكود؛ وتنجرف التعليقات والويكيات.
- **تبدو الدوال العامة مرنة.** تبدو `update` واحدة بخيارات تغطي كل حالة، وهذا بالضبط سبب أنها لا تكشف أيًّا منها.
- **لخبراء النطاق كلمات دقيقة.** «أوقف مؤقتًا»، و«ألغِ في نهاية الفترة»، و«خفّض الخطة» تعني أشياء مختلفة لفريق الفوترة. والكود إما يحمل تلك المعاني أو يضببها.
- **تتغير تفاصيل التنفيذ.** هل الإيقاف المؤقت علم حالة، أم صف جدولة منفصل، أم حدث ينبغي أن يكون حرًا في التغير.
- **التسمية صعبة.** إيجاد الكلمة الصحيحة يتطلب محادثة مع خبراء النطاق، والاسم المحدد الخاطئ قد يضلل أكثر من المبهم.

## الحل

سمِّ كل عنصر عام (الأنواع، والدوال، والمعاملات، والنتائج) بالأثر الذي له والغرض الذي يخدمه، مستخدمًا [اللغة المشتركة](../اللغة-المشتركة/) للنطاق. صف *ماذا*، لا *كيف* أبدًا. ويرقى إرشاد Evans إلى بضع عادات عملية:

- **اذكر الأثر، لا الوسيلة.** `cancelAtPeriodEnd()` بدلًا من `setStatus(4)`؛ و`isOverdue()` بدلًا من `checkDateFlag()`.
- **اجعل كل عملية نية واحدة.** قسّم دالة مدفوعة بالأعلام إلى عملية لكل معنى. والمعامل المنطقي الذي يغيّر ما تفعله دالة هو عادةً دالتان.
- **اكتب الاستدعاء قبل الكود.** يوصي Evans بكتابة اختبار لسلوك جديد أولًا، من منظور العميل، حتى تتشكل الواجهة بطريقة استخدامها.
- **غلّف الآلية كليًا.** إن احتاج المستدعون معرفة الخوارزمية لاستخدام عملية بأمان، فقد أخفقت الواجهة، مهما كانت مسماة جيدًا.
- **استخدم الأنواع لكشف النية أيضًا.** معامل من نوع `ResumeDate` أو نتيجة من نوع `CancellationQuote` يقول أكثر من `Date` و`number`.

المشاركون:

- **كائن النطاق أو الخدمة**: العنصر الذي تُصمم واجهته.
- **مطور العميل**: القارئ الذي ينبغي أن يفهم الأثر من موضع الاستدعاء.
- **اللغة المشتركة**: المفردات المشتركة التي تأتي منها الأسماء.
- **الاختبارات**: أمثلة قابلة للتنفيذ مكتوبة من منظور العميل تثبّت المعنى.

تعمل الواجهات الكاشفة عن النية أفضل مع أنماط التصميم المرن الأخرى. يجعل [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/)، الذي يطوره Evans دوالًا بلا آثار جانبية، واضحًا أي الاستدعاءات تغيّر الحالة. وتذكر التأكيدات، بروح [التصميم بالعقد](../التصميم-بالعقد/)، الشروط اللاحقة التي يعد بها الاسم.

## البنية

```mermaid
classDiagram
    class Subscription {
        +pauseUntil(resumeOn, today) void
        +resume() void
        +cancelAtPeriodEnd() void
        +quoteCancellation(policy, today) CancellationQuote
        +cancelNow(policy, today) CancellationQuote
        +changePlan(plan, timing) void
        +isActiveOn(day) boolean
        -state
        -pendingPlan
    }
    class SupportConsole {
        +handlePauseRequest()
    }
    SupportConsole --> Subscription : calls by intention
```

تقابل كل عملية عامة شيئًا واحدًا يريده عميل أو موظف دعم. وتمثيل الحالة خاص. ولا تحتاج وحدة تحكم الدعم أبدًا معرفة هل الإيقاف المؤقت منفذ قيمةَ حالة، أم مدخل جدولة، أم فاتورة مكتومة، لأن `pauseUntil` يعد بالنتيجة.

## مثال

إليك الاشتراك بعد إعادة الهيكلة. تسمّي كل دالة نية واحدة وتفرض قواعدها الخاصة.

```typescript
type PlanId = "basic-monthly" | "pro-monthly" | "pro-annual";

type RefundPolicy = "prorated-refund" | "no-refund";
type PlanChangeTiming = "immediately" | "at-next-renewal";

export interface CancellationQuote {
  refundCents: number;
  endsOn: Date;
}

export class SubscriptionRuleViolation extends Error {}

type State =
  | { kind: "active" }
  | { kind: "paused"; resumeOn: Date }
  | { kind: "ending"; endsOn: Date }
  | { kind: "canceled"; endedOn: Date };

const MAX_PAUSE_DAYS = 90;
const DAY_MS = 86_400_000;

export class Subscription {
  private state: State = { kind: "active" };
  private pendingPlan: PlanId | null = null;

  constructor(
    readonly id: string,
    private plan: PlanId,
    private periodStart: Date,
    private periodEnd: Date,
    private readonly paidCents: number,
  ) {}

  pauseUntil(resumeOn: Date, today: Date): void {
    if (this.state.kind !== "active") {
      throw new SubscriptionRuleViolation(`Cannot pause a subscription that is ${this.state.kind}`);
    }
    const days = Math.ceil((resumeOn.getTime() - today.getTime()) / DAY_MS);
    if (days < 1 || days > MAX_PAUSE_DAYS) {
      throw new SubscriptionRuleViolation(`A pause must last 1 to ${MAX_PAUSE_DAYS} days`);
    }
    this.state = { kind: "paused", resumeOn };
  }

  resume(): void {
    if (this.state.kind !== "paused") {
      throw new SubscriptionRuleViolation("Only a paused subscription can be resumed");
    }
    this.state = { kind: "active" };
  }

  cancelAtPeriodEnd(): void {
    if (this.state.kind === "canceled") return; // already done; idempotent by design
    this.state = { kind: "ending", endsOn: this.periodEnd };
  }

  quoteCancellation(policy: RefundPolicy, today: Date): CancellationQuote {
    if (policy === "no-refund") return { refundCents: 0, endsOn: today };
    const total = this.periodEnd.getTime() - this.periodStart.getTime();
    const unused = Math.max(0, this.periodEnd.getTime() - today.getTime());
    return { refundCents: Math.floor((this.paidCents * unused) / total), endsOn: today };
  }

  cancelNow(policy: RefundPolicy, today: Date): CancellationQuote {
    const quote = this.quoteCancellation(policy, today);
    this.state = { kind: "canceled", endedOn: today };
    return quote;
  }

  get currentPlan(): PlanId {
    return this.plan;
  }

  get scheduledPlanChange(): PlanId | null {
    return this.pendingPlan;
  }

  changePlan(plan: PlanId, timing: PlanChangeTiming): void {
    if (this.state.kind === "canceled") {
      throw new SubscriptionRuleViolation("A canceled subscription cannot change plan");
    }
    if (timing === "immediately") {
      this.plan = plan;
      this.pendingPlan = null;
    } else {
      this.pendingPlan = plan;
    }
  }

  isActiveOn(day: Date): boolean {
    switch (this.state.kind) {
      case "active":
        return day < this.periodEnd;
      case "paused":
        return day >= this.state.resumeOn && day < this.periodEnd;
      case "ending":
        return day < this.state.endsOn;
      case "canceled":
        return day < this.state.endedOn;
    }
  }
}
```

الآن اقرأ مواضع الاستدعاء. تقول ما يريده العمل دون علم واحد.

```typescript
const today = new Date("2026-12-11");
const subscription = new Subscription(
  "sub_1042",
  "pro-monthly",
  new Date("2026-12-01"),
  new Date("2027-01-01"),
  2_900,
);

// Support: "pause my plan while I travel"
subscription.pauseUntil(new Date("2027-02-01"), today);

// Customer portal: show the refund before they confirm
const quote = subscription.quoteCancellation("prorated-refund", today);
console.log(`You would get ${(quote.refundCents / 100).toFixed(2)} back`);

// Sales: "upgrade them, but bill the new price from next renewal"
subscription.changePlan("pro-annual", "at-next-renewal");
```

تحمل بضعة تفاصيل النمط أبعد من أسماء الدوال. `RefundPolicy` و`PlanChangeTiming` نوعا سلاسل حرفية، فيرى القارئ `"at-next-renewal"` بدلًا من `true`. و`quoteCancellation` استعلام بلا آثار جانبية، فتستطيع البوابة استدعاءه بحرية قبل أن يُثبّت `cancelNow`. واتحاد `State` الداخلي خاص: إن نقلت الفوترة لاحقًا الإيقافات إلى جدول جدولة منفصل، لا يتغير أي مستدعٍ.

## متى تستخدمه

- حين تصمم السطح العام لكائن نطاق، أو خدمة، أو وحدة سيستدعيها مطورون آخرون.
- حين يقرأ المستدعون تنفيذًا بانتظام ليتعلموا كيف يستخدمونه، أو يسألون المؤلف أي الأعلام يمررون.
- حين تأخذ دالة قيمًا منطقية، أو تعدادات، أو أكياس خيارات تبدّل بين عمليات عمل متميزة.
- حين يستخدم خبراء النطاق كلمات دقيقة لا يعكسها الكود، فتحتاج المحادثات ترجمة.
- حين تراجع كودًا ولا تحكي مواضع الاستدعاء قصة سيعرفها خبير نطاق.
- حين جاءت علة من استدعاء يبدو معقولًا عنى شيئًا مختلفًا عما قصده المستدعي.

## متى لا تستخدمه

- للمساعدات الخاصة العميقة داخل وحدة، حيث لا يزال الوضوح مهمًا لكن كلفة إعادة التسمية منخفضة والمفردات الكاملة للنطاق مبالغة.
- حين تكون مفردات النطاق لا تزال غير مستقرة. اختر أسماء مؤقتة، لكن لا تقضِ أيامًا في صقل واجهة برمجية ستتغير مفاهيمها الدورة القادمة؛ وراجع بمجرد استقرار اللغة.
- لواجهات البنية التحتية العامة التي غرضها آلي حقًا (`putObject`، و`readBytes`). فالآلية نيتها.
- حين ينتج تقسيم عملية مرنة واحدة عشرات الدوال شبه المتطابقة بلا معنى نطاق. فبعض أكياس الخيارات (مثل مرشحات البحث) معاملات صادقة، لا نوايا مخفية.
- بديلًا عن إصلاح نموذج خاطئ. إعادة تسمية `update` إلى `pauseUntil` لا تساعد إن لم يستطع الكائن فعلًا تمثيل الإيقاف المؤقت بشكل صحيح.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُقرأ مواضع الاستدعاء كعبارات نطاق ويسهل مراجعتها | يتطلب إيجاد أسماء جيدة وقتًا ومحادثة مع الخبراء |
| لا يحتاج المستدعون فهم التنفيذ | تكبّر الدوال الأكثر والأضيق السطح العام |
| يستطيع التنفيذ التغير بحرية خلف نوايا مستقرة | تتموج إعادة تسمية العمليات العامة عبر المستدعين والفرق الأخرى |
| يصبح سوء الاستخدام أصعب لأن كل عملية تفرض قواعدها | قد يضلل الاسم المحدد الخاطئ أكثر من المبهم |
| تعمل الواجهات توثيقًا حيًا للنموذج | يتطلب انضباطًا لإبقاء الأسماء متزامنة مع تطور النطاق |

التوتر المحوري بين العمومية والمعنى. الواجهة العامة (`update` واحدة بخيارات) صغيرة وتبدو متوقعة لكل حاجة، لكنها تدفع الفهم على كل مستدعٍ. والواجهة ذات المعنى (دالة لكل نية) تطلب أكثر من مصممها ولها نقاط دخول أكثر، لكن كلًّا منها واضح. وفي كود النطاق، فضّل المعنى: يتغير النطاق بدلالة النوايا («نسمح الآن بإيقافات حتى 90 يومًا»)، فالواجهة المنظمة بالطريقة نفسها تتغير في الأماكن نفسها. واحفظ الواجهات العامة ذات شكل الآلية للبنية التحتية، حيث الآلية هي الغرض.

## ملاحظات التنفيذ

- **اكتب العميل أولًا.** ارسم موضع الاستدعاء أو اختبارًا قبل جسم الدالة. وإن احتاج موضع الاستدعاء تعليقًا لشرحه، فالاسم لم يكتمل.
- **أعد تسمية الأسماء بحرية ما دمت تستطيع.** داخل قاعدة كود واحدة، [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/) رخيص بالأدوات الحديثة. وعبر حدود الخدمات، أصدر الواجهة البرمجية واحتفظ بالاسم القديم اسمًا بديلًا مهملًا لفترة.
- **انتبه لوسائط الأعلام.** القيمة المنطقية التي تختار السلوك إشارة قوية لتقسيم الدالة. وأنواع الاتحاد الحرفية بديل جيد حين تكون المتغيرات معاملات حقًا.
- **افصل الاستعلامات عن الأوامر.** سمِّ الاستعلامات أسئلة أو أسماء (`isActiveOn`، و`quoteCancellation`) والأوامر أفعالًا (`cancelNow`). فيعرف القراء ما الآمن استدعاؤه مرتين.
- **سمِّ النتائج، لا الدوال فقط.** تكشف أنواع الإرجاع مثل `CancellationQuote` النية أفضل من المجموعات أو الأرقام المجردة.
- **لا تتجاوز إلى النثر.** `cancelSubscriptionImmediatelyAndRefundUnusedDays` نية مكتوبة خوارزمية. والكلمات القصيرة الدقيقة نطاقيًا تفوز.
- **ميّز عن الجيران.** [اللغة المشتركة](../اللغة-المشتركة/) المفردات المشتركة؛ وهذا النمط انضباط استخدامها عند الواجهة. و[الاسم الغامض](../الاسم-الغامض/) رائحة الكود التي يمنعها هذا النمط. ويشكّل [أخبر ولا تسأل](../أخبر-ولا-تسأل/) *أي* العمليات توجد؛ ويشكّل هذا النمط *كيف تُسمى*. و[الواجهة الانسيابية](../الواجهة-الانسيابية/) أسلوب لتسلسل الاستدعاءات، قد يكشف النية وقد لا يكشفها.

## استخدامات معروفة

- شكّلت أنماط Smalltalk لـKent Beck، التي استقى منها Evans الفكرة، اصطلاحات التسمية عبر مكتبات أصناف Smalltalk والممارسة الكائنية اللاحقة.
- تفضّل الواجهة البرمجية `java.time` في Java (JSR 310) عمليات كاشفة عن النية مثل `plusDays` و`withDayOfMonth` و`isBefore` على أسلوب ضبط الحقول القابل للتعديل في صنف `Calendar` الأقدم.
- تعرض واجهات مزودي الدفع البرمجية عادةً عمليات متميزة لتحصيل دفعة، واستردادها، وإلغائها بدلًا من نقطة نهاية تحديث واحدة بحقل حالة.

## أنماط ذات صلة

- [اللغة المشتركة](../اللغة-المشتركة/): توفر الكلمات التي تستخدمها الواجهات الكاشفة عن النية.
- [الاسم الغامض](../الاسم-الغامض/): رائحة الكود للأسماء التي تخفي النية.
- [تغيير تصريح الدالة](../تغيير-تصريح-الدالة/): إعادة الهيكلة التي تعيد تسمية عملية وتشكيلها نحو نيتها.
- [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/): يجعل مرئيًا أي العمليات تغيّر الحالة، مبدأ تصميم مرن مرافق.
- [أخبر ولا تسأل](../أخبر-ولا-تسأل/): ينقل السلوك إلى الكائن حتى توجد نية لتسميتها.
- [التصميم بالعقد](../التصميم-بالعقد/): يذكر الشروط المسبقة واللاحقة التي يعد بها اسم كاشف عن النية.
- [مبدأ أقل مفاجأة](../مبدأ-أقل-مفاجأة/): المبدأ الأوسع بأن تتصرف الواجهة كما يوحي اسمها.
- [إخفاء المعلومات](../إخفاء-المعلومات/): يخفي الآلية حتى لا تكون مرئية إلا النية.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 10، «Supple Design». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Kent Beck، *Smalltalk Best Practice Patterns*، Prentice Hall، 1997.
- Kent Beck، *Implementation Patterns*، Addison-Wesley، 2007.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code»، ومدخل الفهرس لـChange Function Declaration.
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008، الفصل 2، «Meaningful Names».
- Martin Fowler، «FunctionLength»، martinfowler.com، 2016، عن فصل النية عن التنفيذ. <https://martinfowler.com/bliki/FunctionLength.html>
- ويكيبيديا، «Self-documenting code». <https://en.wikipedia.org/wiki/Self-documenting_code>
