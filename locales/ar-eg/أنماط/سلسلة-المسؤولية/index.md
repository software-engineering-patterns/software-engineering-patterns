---
title: سلسلة المسؤولية
slug: سلسلة-المسؤولية
category: object-oriented-design
kind: pattern
summary: مرّر الطلب عبر سلسلة من كائنات المعالجة حتى يقرر أحدها بشأنه، فلا يحتاج المرسل أبدًا إلى معرفة أي معالج سيتصرف.
aliases:
  - سلسلة المسؤولية
  - سلسلة الأوامر
  - سلسلة البرمجيات الوسيطة
  - Chain of Responsibility
  - Chain of Command
  - Middleware chain
tags:
  - gof
  - behavioral
  - decoupling
  - middleware
related:
  - المزخرف
  - المركّب
  - الأمر
  - المعترض
  - الأنابيب-والمرشحات
  - قسيمة-التوجيه
  - الموجّه-القائم-على-المحتوى
  - الاستراتيجية
---
# سلسلة المسؤولية

## ملخص

تصفّ سلسلة المسؤولية مجموعة من كائنات المعالجة تتشارك واجهة واحدة. يدخل الطلب من رأس السلسلة، فإما أن يتولاه كل معالج أو يسلّمه إلى التالي. لا يتحدث المرسل إلا إلى المعالج الأول، فيمكنك إضافة القواعد التي تحسم الطلب وإزالتها وإعادة ترتيبها دون لمس الشيفرة التي ترسله.

## أسماء أخرى

سلسلة الأوامر (Chain of Command) اسم غير رسمي أقدم. وفي أطر الويب تُعرف الفكرة نفسها بالبرمجيات الوسيطة (middleware)، أو سلسلة البرمجيات الوسيطة، أو سلسلة المرشحات، وإن كانت هذه المتغيرات تتيح عادةً لكل معالج أن يؤدي بعض العمل بدلًا من التوقف عند أول معالج يطالب بالطلب.

## الغرض

تجنّب ربط مرسل الطلب بمستقبِله بإعطاء أكثر من كائن فرصة لمعالجة الطلب. اربط الكائنات المستقبلة في سلسلة ومرّر الطلب عبرها حتى يعالجه كائن ما. هذا قريب من صياغة كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns)، وهو يلتقط الفكرتين المهمتين: المرسل لا يختار المستقبِل، والمستقبِلون مرتبون ترتيبًا يعبّر عن الأولوية.

## المشكلة

تخيّل خدمة الاسترداد في متجر إلكتروني. يطلب العميل استرجاع أمواله، ويجب أن يقرر شخص ما أو شيء ما. كانت النسخة الأولى قاعدة واحدة: تُوافَق على المبالغ المستردة دون 25 دولارًا تلقائيًا، ويذهب كل ما عداها إلى موظف دعم. ثم نما العمل.

- تُرفض المبالغ المستردة بسبب «غيّرت رأيي» بعد نافذة الإرجاع البالغة 30 يومًا، لكن البضائع التالفة قابلة للاسترداد في أي وقت.
- يجب تعليق طلبات العملاء الذين يشير إليهم فريق مكافحة الاحتيال في طابور المالية، أيًّا كان المبلغ.
- يستطيع موظفو الدعم الموافقة على ما يصل إلى 150 دولارًا بأنفسهم. وما فوق ذلك يوقّع عليه مدير.
- في موسم الأعياد تمتد نافذة الإرجاع إلى 60 يومًا.

الشيفرة التي نمت من ذلك دالة واحدة فيها اثنا عشر شرطًا متداخلًا:

```typescript
async function decideRefund(req: RefundRequest): Promise<Decision> {
  if (req.reason === "changed-mind" && req.daysSinceDelivery > returnWindowDays()) {
    return { outcome: "rejected", by: "policy", note: "outside return window" };
  }
  const risk = await riskService.score(req.customerId);
  if (risk > 0.8) return { outcome: "escalated", queue: "finance", note: "risk hold" };
  if (req.amountCents <= 2_500 && req.reason !== "not-received") return { outcome: "approved", by: "auto" };
  if (req.amountCents <= 15_000) return { outcome: "approved", by: "support-agent" };
  // ...and the manager rules, the seasonal rules, the marketplace-seller rules
  return { outcome: "escalated", queue: "manager", note: "over agent limit" };
}
```

كل قاعدة بسيطة، لكن الدالة ليست كذلك. ترتيب الفحوص سياسة أعمال (يجب أن يعمل فحص الاحتيال قبل الموافقة التلقائية)، ومع ذلك فهو مدفون في تدفق التحكم. ويريد فريق السوق أن يهيّئ البائعون خطوتهم الأولى بأنفسهم. واختبار حد الموظف يعني محاكاة خدمة المخاطر. ويسأل مدير منتج: «ماذا يحدث لطلب استرداد بقيمة 200 دولار لسلعة تالفة من عميل مُشار إليه في ديسمبر؟» فلا يستطيع أحد الإجابة دون قراءة الدالة كلها.

## السياق والقوى المؤثرة

- **عدة كائنات قد تعالج الطلب، ويُحسم أيها ينبغي أن يفعل وقت التشغيل.** فالمبلغ والسبب والعميل والموسم كلها تهم.
- **الترتيب يعبّر عن السياسة.** يجب أن تعمل بعض القواعد قبل غيرها، والأعمال تغيّر ذلك الترتيب.
- **ينبغي ألا يعرف المرسل المستقبِلين.** لا ينبغي أن تهتم نقطة نهاية الاسترداد بما إذا كانت القاعدة تعيش داخل العملية، أو تستدعي خدمة مخاطر، أو ستُستبدل في الربع القادم.
- **تأتي القواعد وتذهب باستقلال.** ينبغي أن تُضاف قاعدة موسمية في ديسمبر وتُزال في يناير دون تحرير القواعد الأخرى.
- **قد لا يُعالَج بعض الطلبات إطلاقًا.** تحتاج إلى إجابة صريحة عن «لم يطالب به أحد».
- **اللاتوجيه يخفي المسار.** حين يتوزع القرار على كائنات، يصبح اكتشاف أيها قرر مهمة تصحيح أخطاء قائمة بذاتها.

## الحل

امنح كل قاعدة كائن معالجة خاصًا بها خلف واجهة مشتركة ذات طريقة واحدة، مثل `handle(request)`. يحمل كل معالج مرجعًا إلى خلَفه. وحين يصل طلب، يتحقق المعالج هل هو مسؤول عنه. فإن كان كذلك، أعاد نتيجة. وإلا مرّر الطلب إلى خلَفه. ويبني العميل السلسلة مرة واحدة، عند بدء التشغيل أو من التهيئة، ويرسل كل طلب إلى الرأس.

المشاركون هم:

- **المعالج**: واجهة معالجة الطلبات، إضافة (اختياريًا) إلى الرابط بالخلَف.
- **المعالجات الملموسة**: القواعد الفردية. يعالج كلٌّ منها الطلبات التي هو مسؤول عنها ويمرّر الباقي.
- **العميل**: يجمّع السلسلة ويقدّم الطلبات إلى معالجها الأول.

السلسلة [قائمة مترابطة](https://en.wikipedia.org/wiki/Linked_list) من صانعي القرار، ويقايض النمط شرطًا كبيرًا واحدًا بشروط صغيرة كثيرة لا يعرف كلٌّ منها إلا شأنه. وينخفض [الترابط](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) بين المرسل والمستقبِل إلى مرجع واحد إلى رأس السلسلة.

شكلان شائعان في الممارسة. في الشكل **الكلاسيكي**، أول معالج يطالب بالطلب يُنهي المسار، كما في مثال الاسترداد. وفي شكل **خط المعالجة**، الذي تستخدمه [البرمجيات الوسيطة](https://en.wikipedia.org/wiki/Middleware) في HTTP، قد يؤدي كل معالج بعض العمل ثم يستدعي التالي، وقد يتوقف أي معالج مبكرًا (مثل فحص مصادقة يرفض طلبًا). كلاهما النمط نفسه؛ ويختلفان في هل التمرير هو الاستثناء أم القاعدة.

## البنية

```mermaid
classDiagram
    class Client
    class RefundHandler {
        <<interface>>
        +setNext(handler) RefundHandler
        +handle(request) Promise~Decision~
    }
    class BaseRefundHandler {
        <<abstract>>
        -next: RefundHandler
        #passOn(request) Promise~Decision~
    }
    class ReturnWindowPolicy
    class FraudScreen
    class AutoApprove
    class AgentApproval
    class ManagerEscalation
    Client --> RefundHandler : sends to head
    RefundHandler <|.. BaseRefundHandler
    BaseRefundHandler <|-- ReturnWindowPolicy
    BaseRefundHandler <|-- FraudScreen
    BaseRefundHandler <|-- AutoApprove
    BaseRefundHandler <|-- AgentApproval
    BaseRefundHandler <|-- ManagerEscalation
    BaseRefundHandler o--> RefundHandler : next
```

لا يحمل العميل مرجعًا إلا إلى المعالج الأول. يوسّع كل معالج ملموس صنفًا أساسيًا صغيرًا يخزّن الخلَف ويقدّم أداة مساعدة `passOn`. ينتقل الطلب من `ReturnWindowPolicy` إلى `FraudScreen` إلى `AutoApprove` وهكذا حتى يعيد أحدها قرارًا. ويجلس `ManagerEscalation` في النهاية معالجًا شاملًا، فيحصل كل طلب على إجابة.

## مثال

تأتي أنواع المجال أولًا. يجعل الاتحاد المميَّز كل نتيجة ممكنة صريحة:

```typescript
type RefundReason = "damaged" | "late" | "changed-mind" | "not-received";

interface RefundRequest {
  id: string;
  orderId: string;
  customerId: string;
  amountCents: number;
  reason: RefundReason;
  daysSinceDelivery: number;
}

type Decision =
  | { outcome: "approved"; by: string }
  | { outcome: "rejected"; by: string; note: string }
  | { outcome: "escalated"; queue: "manager" | "finance"; note: string };

interface RefundHandler {
  setNext(next: RefundHandler): RefundHandler;
  handle(request: RefundRequest): Promise<Decision>;
}

abstract class BaseRefundHandler implements RefundHandler {
  private next?: RefundHandler;

  setNext(next: RefundHandler): RefundHandler {
    this.next = next;
    return next; // returning the successor allows a.setNext(b).setNext(c)
  }

  protected passOn(request: RefundRequest): Promise<Decision> {
    if (this.next) return this.next.handle(request);
    return Promise.resolve({ outcome: "escalated", queue: "manager", note: "no rule matched" });
  }

  abstract handle(request: RefundRequest): Promise<Decision>;
}
```

كل قاعدة صنف صغير لا يعرف إلا شرطه:

```typescript
class ReturnWindowPolicy extends BaseRefundHandler {
  constructor(private readonly windowDays: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    if (req.reason === "changed-mind" && req.daysSinceDelivery > this.windowDays) {
      return { outcome: "rejected", by: "policy", note: `outside ${this.windowDays}-day return window` };
    }
    return this.passOn(req);
  }
}

interface RiskService { score(customerId: string): Promise<number> }

class FraudScreen extends BaseRefundHandler {
  constructor(private readonly risk: RiskService, private readonly threshold: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    const score = await this.risk.score(req.customerId);
    if (score >= this.threshold) {
      return { outcome: "escalated", queue: "finance", note: `risk score ${score.toFixed(2)}` };
    }
    return this.passOn(req);
  }
}

class AutoApprove extends BaseRefundHandler {
  constructor(private readonly limitCents: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    // "Not received" needs a carrier check, so it never auto-approves.
    if (req.amountCents <= this.limitCents && req.reason !== "not-received") {
      return { outcome: "approved", by: "auto" };
    }
    return this.passOn(req);
  }
}

class AgentApproval extends BaseRefundHandler {
  constructor(private readonly limitCents: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    if (req.amountCents <= this.limitCents) return { outcome: "approved", by: "support-agent" };
    return this.passOn(req);
  }
}

class ManagerEscalation extends BaseRefundHandler {
  async handle(req: RefundRequest): Promise<Decision> {
    return { outcome: "escalated", queue: "manager", note: `${req.amountCents / 100} USD needs sign-off` };
  }
}
```

يجمّع العميل السلسلة مرة واحدة. الترتيب في هذه الشيفرة هو السياسة، ويُقرأ من الأعلى إلى الأسفل:

```typescript
const risk: RiskService = {
  score: async (customerId) => (customerId.startsWith("watch-") ? 0.93 : 0.12),
};

function buildRefundChain(season: "regular" | "holiday"): RefundHandler {
  const head = new ReturnWindowPolicy(season === "holiday" ? 60 : 30);
  head
    .setNext(new FraudScreen(risk, 0.8))
    .setNext(new AutoApprove(2_500))
    .setNext(new AgentApproval(15_000))
    .setNext(new ManagerEscalation());
  return head;
}

const refunds = buildRefundChain("regular");

console.log(await refunds.handle({
  id: "rf-1001", orderId: "ord-77", customerId: "c-42",
  amountCents: 1_899, reason: "damaged", daysSinceDelivery: 3,
})); // { outcome: "approved", by: "auto" }

console.log(await refunds.handle({
  id: "rf-1002", orderId: "ord-78", customerId: "watch-9",
  amountCents: 9_000, reason: "late", daysSinceDelivery: 1,
})); // { outcome: "escalated", queue: "finance", note: "risk score 0.93" }
```

التحول إلى سياسة الأعياد سلسلة مختلفة، لا مجموعة مختلفة من جمل `if`. وصارت الإجابة عن سؤال مدير المنتج في مكان واحد: امشِ على القائمة.

في TypeScript كثيرًا ما لا تحتاج إلى أصناف إطلاقًا. فالدالة التي تتلقى الطلب واستدعاء رد `next` هي شكل خط المعالجة من النمط نفسه، وهكذا تعمل Express وKoa والأطر المشابهة:

```typescript
type Next<Req, Res> = (req: Req) => Promise<Res>;
type Middleware<Req, Res> = (req: Req, next: Next<Req, Res>) => Promise<Res>;

function compose<Req, Res>(handlers: Middleware<Req, Res>[], last: Next<Req, Res>): Next<Req, Res> {
  return handlers.reduceRight<Next<Req, Res>>((next, handler) => (req) => handler(req, next), last);
}

const timing: Middleware<RefundRequest, Decision> = async (req, next) => {
  const started = performance.now();
  const decision = await next(req);
  console.log(`refund ${req.id}: ${decision.outcome} in ${(performance.now() - started).toFixed(1)} ms`);
  return decision;
};

const autoApprove = (limitCents: number): Middleware<RefundRequest, Decision> =>
  async (req, next) => (req.amountCents <= limitCents ? { outcome: "approved", by: "auto" } : next(req));

const decide = compose<RefundRequest, Decision>(
  [timing, autoApprove(2_500)],
  async (req) => ({ outcome: "escalated", queue: "manager", note: `review ${req.id}` }),
);
```

تمرّر `timing` دائمًا وتغلّف النتيجة، بينما توقف `autoApprove` المسار حين تستطيع أن تقرر. وكلتاهما تناسبان التوقيع نفسه، وهذا ما يجعل مزج البرمجيات الوسيطة وإعادة ترتيبها سهلًا جدًا.

## متى تستخدمه

- حين قد يعالج الطلب أكثر من كائن واحد، ويعتمد الكائن الصحيح على محتوى الطلب أو على ظروف وقت التشغيل.
- حين يكون الترتيب الذي تُجرَّب به القواعد سياسة بحد ذاته تتغير، مثل حدود الموافقة، وأسبقية الخصومات، وفرز تذاكر الدعم.
- حين تريد إضافة قواعد أو إزالتها (موسمية، أو لكل مستأجر، أو لكل راية ميزة) دون تحرير المرسل أو القواعد الأخرى.
- حين تبني خط معالجة للطلبات تغلّف فيه خطوات مستعرضة (المصادقة، والتسجيل، وفحوص المعدل، والضغط) معالجًا أساسيًا، كما في البرمجيات الوسيطة لـHTTP.
- حين ينبغي أن تصعد الأحداث من كائن محدد إلى كائنات أعم حتى يعالجها شيء ما، مثل نقرة في واجهة المستخدم تنتقل من زر إلى لوحته إلى نافذته.

## متى لا تستخدمه

- حين يختار حقل واحد معالجًا واحدًا بالضبط. فجدول البحث أو [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/) يختار المستقبِل مباشرة، دون سؤال كل مرشح بدوره.
- حين يجب أن تعالج كل خطوة كل طلب بترتيب ثابت ولا يجوز لأي منها التوقف مبكرًا. فذلك [الأنابيب والمرشحات](../الأنابيب-والمرشحات/)، ونمذجته سلسلةً تضيف شيفرة تمرير متكررة بلا فائدة.
- حين يختلف تسلسل الخطوات لكل رسالة وينبغي أن يرافقها. فـ[قسيمة التوجيه](../قسيمة-التوجيه/) تُلحق خط السير بالرسالة بدلًا من تثبيته في الربط.
- حين توجد قاعدتان أو ثلاث مستقرة. فتسلسل قصير من `if`/`else` أوضح، وأسهل في تصحيح الأخطاء، ويعرض السياسة كلها على شاشة واحدة.
- حين تحتاج إلى إجابة مضمونة ولا تحتمل «سقط من النهاية». فإذا لم تستطع تصميم معالج نهائي أو قيمة افتراضية، يصبح الخطر الرئيسي للنمط خطرك الرئيسي.
- حين يكون زمن الانتظار مهمًا والسلسلة طويلة. فالمرور على عشرين معالجًا، يستدعي بعضها خدمات بعيدة، يتراكم؛ احسب مسبقًا أو فهرس بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يعرف المرسل إلا رأس السلسلة، لا المستقبِلين | لا ضمان لمعالجة الطلب ما لم تضف معالجًا نهائيًا |
| تعيش كل قاعدة في وحدة صغيرة قابلة للاختبار خاصة بها | يتوزع مسار القرار على كائنات ويصعب رؤيته في مصحح الأخطاء |
| يمكن إضافة القواعد أو إزالتها أو إعادة ترتيبها بتغيير الربط | أخطاء الترتيب خفية: قاعدة عامة موضوعة مبكرًا تحجب ما بعدها بصمت |
| يمكن بناء السلاسل من التهيئة، لكل مستأجر أو لكل موسم | تضيف السلاسل الطويلة زمن انتظار وعمقًا في المكدس |
| يركّب شكل خط المعالجة الهموم المستعرضة بنظافة | المعالجات التي تغيّر الطلب تجعل السلسلة معتمدة على الترتيب بطرق يصعب الاستدلال عليها |

التوتر المحوري بين مرونة الترتيب ووضوح النتيجة. تُظهر الدالة الواحدة كل قاعدة وترتيبها دفعة واحدة؛ أما السلسلة فتتيح لكل قاعدة أن تتطور باستقلال لكنها تجعل «من قرر هذا؟» سؤالًا يجب أن تجيب عنه بالتسجيل أو التتبع. ويؤتي النمط ثماره حين تتغير القواعد أكثر مما يحتاج الناس إلى قراءة السياسة كلها، وحين تجعل شيفرة تجميع السلسلة المكان المقروء الذي يعيش فيه ترتيب السياسة.

## ملاحظات التنفيذ

- **ضع دائمًا معالجًا نهائيًا.** يمنع معالج شامل في النهاية (تصعيد، أو رفض، أو إعادة نتيجة «لم يُعالَج») اختفاء الطلبات. وإن كنت تفضّل حارسًا، فاستخدم [الكائن الفارغ](../الكائن-الفارغ/) خلَفًا افتراضيًا.
- **سجّل من قرر.** ضمّن اسم المعالج في النتيجة، كما يفعل الحقلان `by` و`queue` أعلاه، أو أصدر سطر سجل أو امتداد تتبع لكل معالج. فتصحيح أخطاء سلسلة دون ذلك تخمين.
- **أبقِ التجميع في مكان واحد.** ابنِ السلاسل في دالة مصنع أو من التهيئة. فالسلسلة التي تُضبط روابطها في وحدات كثيرة يستحيل قراءتها.
- **قرّر هل يجوز للمعالجات تغيير الطلب.** الطلبات للقراءة فقط تجعل المعالجات مستقلة. وإذا احتاجت المعالجات اللاحقة إلى بيانات حسبتها السابقة، فأرفقها صراحةً (مثلًا، كائن سياق بحقول محددة الأنواع) بدلًا من تغيير حالة مشتركة.
- **احترس من الدورات.** بناء السلسلة بـ`setNext` يجعل ربط معالج بنفسه أو بمعالج سابق ممكنًا، فتدور الحلقة إلى الأبد. والبناء من مصفوفة، كما تفعل `compose`، يتجنب ذلك.
- **استخدم الأب خلَفًا.** في البنى الشجرية، يقترح كتاب GoF أن يؤدي أبُ المكوّن دورَ خلَفه، وهكذا تعمل فقاعات أحداث واجهة المستخدم وأنظمة المساعدة. وهذا يقرن النمط بـ[المركّب](../المركّب/).
- **اختبر كل معالج وحده والسلسلة ككل.** يمكن اختبار المعالج بخلَف مزيّف يسجّل هل استُدعي. واحتفظ ببضعة اختبارات مدفوعة بالجداول على السلسلة المجمّعة لتثبيت الترتيب.
- **ميّزه عن المزخرف.** [المزخرف](../المزخرف/) يفوّض دائمًا ويضيف سلوكًا حول الاستدعاء؛ أما معالج السلسلة فقد يقرر ألا يفوّض. والبرمجيات الوسيطة تقع بينهما، ولهذا كثيرًا ما توصف بالاسمين.

## استخدامات معروفة

- تهيكل Express وKoa، إطارا الويب في Node.js، معالجة الطلبات سلسلةً من دوال البرمجيات الوسيطة التي تتلقى استدعاء رد `next`.
- يبني ASP.NET Core خط معالجة طلباته من مكوّنات برمجيات وسيطة، يستطيع كلٌّ منها تمرير الطلب أو قطعه.
- تعرّف واجهة Jakarta Servlet (سابقًا Java) الصنفين `Filter` و`FilterChain`، حيث يستدعي كل مرشح `chain.doFilter` للمتابعة.
- تصعد [أحداث DOM](https://en.wikipedia.org/wiki/DOM_events) من العنصر الهدف عبر أسلافه حتى يوقف مستمعٌ الانتشار.
- يصعد [معالجة الاستثناءات](https://en.wikipedia.org/wiki/Exception_handling) في أغلب اللغات عبر مكدس الاستدعاءات حتى يلتقط معالجٌ مطابق الاستثناء، وهي سلسلة تبنيها بيئة التشغيل.
- يستشهد كتاب Design Patterns بالمساعدة الحساسة للسياق في مجموعات أدوات واجهات المستخدم، حيث ينتقل طلب المساعدة من عنصر واجهة إلى حاوياته حتى يجد أحدها مساعدة يعرضها.

## أنماط ذات صلة

- [المزخرف](../المزخرف/): متشابه بنيويًا، لكن المزخرف يمرّر دائمًا ويضيف سلوكًا؛ أما معالج السلسلة فقد يوقف الطلب.
- [المركّب](../المركّب/): كثيرًا ما يؤدي أبُ المكوّن دور خلَفه، فيعطي سلوك الفقاعات عبر شجرة.
- [الأمر](../الأمر/): الطلبات الممررة عبر السلسلة كثيرًا ما تكون كائنات أوامر، ما يسهّل تسجيلها أو وضعها في طابور أو إعادة محاولتها.
- [المعترض](../المعترض/): تكشف أطر العمل نقاط اعتراض تُطبَّق عادةً سلسلةً من المعالجات.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): يعالج كل مرشح كل عنصر بالتسلسل؛ أما السلسلة فتتيح عادةً لمعالج واحد أن يطالب بالطلب.
- [قسيمة التوجيه](../قسيمة-التوجيه/): تحمل الرسالة قائمة خطواتها، بدلًا من أن تُربط الخطوات في النظام.
- [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/): يفحص الرسالة مرة واحدة ويرسلها مباشرة إلى مستقبِل واحد، بدلًا من عرضها على كل معالج بدوره.
- [الاستراتيجية](../الاستراتيجية/): يختار العميل خوارزمية واحدة مسبقًا؛ أما السلسلة فتدع المرشحين يقررون فيما بينهم.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي لسلسلة المسؤولية في الفهرس.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يتناول سلسلة المسؤولية في ملحق الأنماط المتبقية.
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. Routing Slip وContent-Based Router، قريبا هذا النمط في المراسلة. <https://www.enterpriseintegrationpatterns.com/>
- Microsoft، «ASP.NET Core Middleware»، Microsoft Learn. <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/>
- Express، «Using middleware». <https://expressjs.com/en/guide/using-middleware.html>
- Refactoring.Guru، «Chain of Responsibility». <https://refactoring.guru/design-patterns/chain-of-responsibility>
- ويكيبيديا، «Chain-of-responsibility pattern». <https://en.wikipedia.org/wiki/Chain-of-responsibility_pattern>
