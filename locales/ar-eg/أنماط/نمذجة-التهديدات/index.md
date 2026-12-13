---
title: نمذجة التهديدات
slug: نمذجة-التهديدات
category: security
kind: pattern
summary: قبل أن تبني نظامًا أو تغيّره، ارسم كيف تتحرك البيانات عبره، واسأل بشكل منهجي ما الذي قد يسوء، وقرّر ما ستفعله حيال كل تهديد.
aliases:
  - نمذجة التهديدات
  - تحليل المخاطر المعماري
  - تحليل STRIDE
  - Threat Modeling
  - Architectural Risk Analysis
  - STRIDE Analysis
tags:
  - secure-design
  - risk-analysis
  - stride
  - architecture
related:
  - الدفاع-المتعمق
  - مبدأ-أقل-الامتيازات
  - معمارية-انعدام-الثقة
  - الوساطة-الكاملة
  - التحقق-من-المدخلات
  - مسار-التدقيق
  - آمن-افتراضيًا
  - سجل-القرارات-المعمارية
---
# نمذجة التهديدات

## ملخص

نمذجة التهديدات محادثة منظمة وقت التصميم عن الأمان. ترسم كيف يعمل النظام، بمكوّناته، وتدفقات بياناته، وحدود الثقة فيه، ثم تمشي على تلك الصورة بقائمة فحص مثل STRIDE لتجد ما قد يفعله مهاجم، وتسجّل قرارًا لكل تهديد: تخفيفه، أو إزالته، أو نقله، أو قبوله. والمخرج مستند قصير حي يحوّل القلق الغامض إلى قائمة أعمال مرتبة من تغييرات تصميم ملموسة.

## أسماء أخرى

تحليل المخاطر المعماري (Architectural Risk Analysis)، ومراجعة التصميم الأمني (Security Design Review). وكثيرًا ما تسمّي الفرق التي تستخدم طريقة بعينها النشاط باسمها: «جلسة STRIDE»، أو «تطبيق PASTA»، أو «LINDDUN» للمراجعات المركزة على الخصوصية.

## الغرض

إيجاد عيوب الأمان ما دام إصلاحها رخيصًا، عند السبورة بدلًا من الإنتاج، بالتفكير صراحة فيما تحميه، ومن قد يهاجمه، وأين تنتقل الثقة بين الأيدي، وأي الدفاعات تعالج أي التهديدات.

## المشكلة

يضيف فريقك الاستردادات ذاتية الخدمة إلى منصة تجارة إلكترونية. ينقر العملاء «طلب استرداد» في تطبيق الويب؛ فتفحص خدمة استرداد الطلب، وتستدعي مزود الدفع، وتكتب سجلًا في قاعدة بيانات دفتر الأستاذ. ويستطيع موظفو الدعم أيضًا إصدار استردادات من وحدة تحكم داخلية. وتُشحن الميزة خلال ثلاث دورات.

لا أحد في الفريق مهمل. تتحقق الواجهة البرمجية من المدخلات، وتستخدم قاعدة البيانات استعلامات ذات معاملات، وتتطلب كل نقطة نهاية تسجيل الدخول. ومع ذلك لم يسأل أحد الأسئلة المهمة لهذه الميزة. هل يستطيع عميل طلب استرداد لطلب شخص آخر بتغيير معرّف في URL؟ هل يمكن تقديم الاسترداد نفسه مرتين بالتوازي ودفعه مرتين؟ إن أصدر موظف دعم استردادًا احتياليًا لصديق، هل يستطيع أحد إثبات من فعل ذلك؟ هل يتحقق خطاف الويب لمزود الدفع من توقيعه، أم ستقبل الخدمة رسالة «نجح الاسترداد» مزورة من أي أحد على الإنترنت؟ هل تثق وحدة التحكم الداخلية بالشبكة التي تقع عليها؟

كل واحد من هذه عيب تصميم لا علة برمجة. ومراجعة الكود والماسحات ضعيفة في إيجاد عيوب التصميم، لأن الكود ينفذ بأمانة تصميمًا لم يأخذ الهجوم في الحسبان قط. ويجد اختبار الاختراق بعضها، لكن فقط بعد بناء النظام، حين قد يعني الإصلاح إعادة عمل نموذج البيانات. ودون خطوة متعمدة تسأل «ما الذي قد يسوء؟» على التصميم نفسه، يعتمد الأمان على من يصادف أن يفكر في السؤال الصحيح في اللحظة الصحيحة.

## السياق والقوى المؤثرة

- **إصلاح عيوب التصميم لاحقًا أكثر كلفة.** نقل فحص تفويض أو إضافة مفتاح عدم تكرار تغيير صغير على مخطط وترحيل في الإنتاج.
- **الخبرة الأمنية نادرة.** لا تستطيع معظم الفرق وضع متخصص أمني في كل نقاش تصميم، فيجب أن تعمل الطريقة للمهندسين العاديين.
- **يفكر المهاجمون بالأنظمة.** يسلسلون نقاط ضعف صغيرة عبر المكوّنات وحدود الثقة، وهو ما لا تكشفه مراجعة ملف واحد في كل مرة.
- **العصف الذهني متفاوت.** تجد جلسات «فكّر كمخترق» غير المنظمة التهديدات التي يعرفها الناس أصلًا وتفوّت فئات كاملة.
- **الوقت محدود.** الطريقة التي تستغرق أسابيع لكل ميزة ستُتخطى. ويجب أن تتقلص إلى ساعة لتغيير صغير.
- **ليس كل تهديد يستحق إصلاحًا.** تحتاج طريقة لترتيب التهديدات وتسجيل المخاطر المقبولة بصدق، حتى يقود النموذج القرارات بدلًا من إنتاج قائمة لا تنتهي.

## الحل

يلخص Adam Shostack نمذجة التهديدات في أربعة أسئلة، يتبناها أيضًا [بيان نمذجة التهديدات](https://www.threatmodelingmanifesto.org/):

1. **على ماذا نعمل؟** ابنِ نموذجًا للنظام، عادةً [مخطط تدفق بيانات](https://en.wikipedia.org/wiki/Data-flow_diagram) يُظهر الكيانات الخارجية (المستخدمين، والأطراف الثالثة)، والعمليات (الخدمات)، ومخازن البيانات، وتدفقات البيانات، و[حدود الثقة](https://en.wikipedia.org/wiki/Trust_boundary)، الخطوط حيث تمر البيانات أو التحكم بين أطراف بامتيازات مختلفة.
2. **ما الذي قد يسوء؟** امشِ على المخطط بتقنية منظمة. أشيعها [STRIDE](https://en.wikipedia.org/wiki/STRIDE_model)، التي أنشأها في Microsoft كلٌّ من Loren Kohnfelder وPraerit Garg. يسمّي كل حرف فئة تهديد والخاصية الأمنية التي تنتهكها:
   - **الانتحال (Spoofing)** ينتهك المصادقة.
   - **العبث (Tampering)** ينتهك السلامة.
   - **الإنكار (Repudiation)** ينتهك [عدم الإنكار](https://en.wikipedia.org/wiki/Non-repudiation): ينكر أحدهم إجراءً ولا تستطيع إثبات العكس.
   - **كشف المعلومات (Information disclosure)** ينتهك السرية.
   - **حجب الخدمة (Denial of service)** ينتهك التوفر.
   - **رفع الامتيازات (Elevation of privilege)** ينتهك التفويض.
   وتشمل التقنيات الأخرى [أشجار الهجوم](https://en.wikipedia.org/wiki/Attack_tree)، وحالات الإساءة، وسلاسل القتل، وLINDDUN لتهديدات الخصوصية.
3. **ماذا سنفعل حيال ذلك؟** لكل تهديد، اختر استجابة: خفّفه بضابط، أو أزله بإزالة الميزة أو البيانات، أو انقله إلى من هو في موقع أفضل (مزود دفع، أو شركة تأمين)، أو اقبله ودوّن السبب.
4. **هل أحسنّا العمل؟** افحص أن لكل تهديد قرارًا، وأن التخفيفات تحولت إلى تذاكر واختبارات، وأن النموذج لا يزال يطابق النظام بعد التغيير التالي.

المشاركون:

- **نموذج النظام**: المخطط وجرد عناصره، مُبقى قريبًا من الكود.
- **فهرس التهديدات**: التقنية (STRIDE، وأشجار الهجوم) التي تنظم البحث.
- **سجل التهديدات**: كل تهديد مع العنصر المتأثر، والتقييم، والاستجابة، والمالك، والحالة.
- **المشاركون**: المهندسون الذين يبنون الميزة، وميسّر، ومثاليًا شخص بخبرة أمنية. والبناة أهم الجميع؛ فهم يعرفون أين دُفنت الأسرار.

تحسين مفيد هو **STRIDE لكل عنصر**. لا تنطبق كل فئة على كل عنصر: الكيانات الخارجية معرضة أساسًا للانتحال والإنكار؛ وتدفقات البيانات للعبث، وكشف المعلومات، وحجب الخدمة؛ ومخازن البيانات للعبث، وكشف المعلومات، وحجب الخدمة، والإنكار حين تحمل سجلات؛ والعمليات للست كلها. وعبور حد ثقة حيث تتركز التهديدات، فابدأ من هناك.

## البنية

```mermaid
flowchart LR
    Customer([Customer browser])
    Agent([Support agent])
    Provider([Payment provider])
    subgraph Internet boundary
      Web[Web API]
    end
    subgraph Internal network
      Console[Support console]
      Refunds[Refund service]
      Ledger[(Ledger DB)]
      Audit[(Audit trail)]
    end
    Customer -- "refund request" --> Web
    Agent -- "manual refund" --> Console
    Web --> Refunds
    Console --> Refunds
    Refunds -- "charge reversal" --> Provider
    Provider -- "webhook" --> Refunds
    Refunds --> Ledger
    Refunds --> Audit
```

المخطط هو النموذج للسؤال الأول. كل سهم يعبر مربع حد موضع لطرح كل أسئلة STRIDE ذات الصلة. يثير «العميل إلى واجهة الويب البرمجية» الانتحال (جلسة مسروقة) ورفع الامتيازات (استرداد طلب عميل آخر). ويثير «خطاف ويب مزود الدفع» الانتحال (استدعاءات راجعة مزورة) والعبث. وتثير «وحدة تحكم الدعم» الإنكار، ولهذا يظهر مخزن مسار التدقيق على المخطط أصلًا. ولا يحتاج النموذج أن يكون جميلًا؛ يحتاج أن يكون دقيقًا بما يكفي ليتفق الفريق على أنه يصف النظام.

## مثال

تعيش نماذج التهديدات عادةً في مستندات أو أدوات، لكن إبقاء نموذج خفيف كودًا بجانب الخدمة له ميزتان: يُراجع في طلب السحب نفسه مع تغيير التصميم، ويستطيع فحص بناء أن يفشل حين يكون تهديد بلا قرار. يولّد مخطط TypeScript هذا مرشّحي STRIDE لكل عنصر من النموذج ويفرض أن كلًّا منها قد فُرز.

```typescript
type Stride =
  | "spoofing"
  | "tampering"
  | "repudiation"
  | "information-disclosure"
  | "denial-of-service"
  | "elevation-of-privilege";

type ElementKind = "external-entity" | "process" | "data-store" | "data-flow";

interface ModelElement {
  id: string;
  kind: ElementKind;
  description: string;
  crossesTrustBoundary?: boolean; // data flows: triage these first
  holdsLogs?: boolean;            // data stores that hold audit or log data
}

type Response =
  | { kind: "mitigate"; control: string; ticket: string }
  | { kind: "eliminate"; change: string }
  | { kind: "transfer"; to: string }
  | { kind: "accept"; rationale: string; approvedBy: string; reviewBy: string };

interface ThreatDecision {
  elementId: string;
  category: Stride;
  scenario: string;
  severity: "low" | "medium" | "high" | "critical";
  response: Response;
}

const applicable: Record<ElementKind, Stride[]> = {
  "external-entity": ["spoofing", "repudiation"],
  process: [
    "spoofing", "tampering", "repudiation",
    "information-disclosure", "denial-of-service", "elevation-of-privilege",
  ],
  "data-store": ["tampering", "information-disclosure", "denial-of-service"],
  "data-flow": ["tampering", "information-disclosure", "denial-of-service"],
};

export function candidateThreats(elements: ModelElement[]): Array<{ elementId: string; category: Stride }> {
  return elements.flatMap((element) => {
    const categories = [...applicable[element.kind]];
    if (element.kind === "data-store" && element.holdsLogs) categories.push("repudiation");
    return categories.map((category) => ({ elementId: element.id, category }));
  });
}

export function untriaged(elements: ModelElement[], decisions: ThreatDecision[]): string[] {
  const decided = new Set(decisions.map((d) => `${d.elementId}:${d.category}`));
  return candidateThreats(elements)
    .map((t) => `${t.elementId}:${t.category}`)
    .filter((key) => !decided.has(key));
}

export function expiredAcceptances(decisions: ThreatDecision[], today: Date): ThreatDecision[] {
  return decisions.filter(
    (d) => d.response.kind === "accept" && new Date(d.response.reviewBy) < today,
  );
}
```

يبدو نموذج ميزة الاسترداد وبعض قراراتها هكذا. ويحوّل اختبار في مجموعة اختبارات الخدمة النموذج إلى بوابة.

```typescript
const refundModel: ModelElement[] = [
  { id: "customer", kind: "external-entity", description: "Customer in a browser" },
  { id: "support-agent", kind: "external-entity", description: "Employee using the support console" },
  { id: "refund-service", kind: "process", description: "Validates and executes refunds" },
  { id: "ledger-db", kind: "data-store", description: "Orders, payments, refunds" },
  { id: "audit-store", kind: "data-store", description: "Append-only audit trail", holdsLogs: true },
  { id: "provider-webhook", kind: "data-flow", description: "Provider to refund service", crossesTrustBoundary: true },
];

const refundDecisions: ThreatDecision[] = [
  {
    elementId: "refund-service",
    category: "elevation-of-privilege",
    scenario: "Customer changes orderId in POST /refunds to refund another customer's order",
    severity: "critical",
    response: { kind: "mitigate", control: "Check order.customerId === session.customerId in the service, not the UI", ticket: "PAY-412" },
  },
  {
    elementId: "provider-webhook",
    category: "tampering",
    scenario: "Attacker posts a forged 'refund.succeeded' webhook",
    severity: "high",
    response: { kind: "mitigate", control: "Verify HMAC signature and timestamp; reject replays older than 5 minutes", ticket: "PAY-415" },
  },
  {
    elementId: "support-agent",
    category: "repudiation",
    scenario: "Agent issues a refund to an accomplice and denies it",
    severity: "high",
    response: { kind: "mitigate", control: "Write actor, reason, and amount to the audit trail; second approval above $500", ticket: "PAY-418" },
  },
  {
    elementId: "refund-service",
    category: "denial-of-service",
    scenario: "Bot floods refund requests to exhaust provider rate limits",
    severity: "medium",
    response: { kind: "accept", rationale: "Per-account rate limit at the gateway already caps this", approvedBy: "security-lead", reviewBy: "2027-06-30" },
  },
  // ...one decision per remaining candidate
];

// threat-model.test.ts
const missing = untriaged(refundModel, refundDecisions);
if (missing.length > 0) {
  throw new Error(`Threat model has untriaged threats: ${missing.join(", ")}`);
}
const stale = expiredAcceptances(refundDecisions, new Date());
if (stale.length > 0) {
  throw new Error(`Accepted risks need review: ${stale.map((d) => d.scenario).join("; ")}`);
}
```

لا يجد الكود التهديدات نيابة عنك؛ يفعل الناس ذلك في الجلسة. ما يفعله إبقاء النموذج صادقًا. إضافة مخزن بيانات جديد إلى النموذج دون فرز تهديداته تكسر البناء، وتنتهي المخاطرة المقبولة بهدوء بدلًا من أن تعيش إلى الأبد.

## متى تستخدمه

- تصمم نظامًا، أو خدمة، أو ميزة جديدة تتعامل مع المال، أو البيانات الشخصية، أو الاعتمادات، أو العمليات المميزة.
- يضيف تغيير حد ثقة أو ينقله: تكامل خارجي جديد، أو نقطة نهاية عامة، أو خطاف ويب، أو نموذج مستأجرين جديد، أو انتقال إلى شبكة مختلفة.
- تقدم آلية مصادقة أو تفويض جديدة.
- يتطلب الامتثال أو العملاء دليلًا على التصميم الآمن (مثلًا، تتوقع أطر تطوير آمن كثيرة تحليل تهديدات موثقًا).
- بعد حادث، لإيجاد العيوب الشقيقة للعيب الذي استُغل.
- في بداية إعادة هيكلة كبرى، حين يكون التصميم مفتوحًا للتغيير على أي حال.

## متى لا تستخدمه

- بوابةً لمرة واحدة يختمها فريق الأمن في النهاية. النموذج المنتَج بعد تجميد التصميم يوثّق المخاطر بدلًا من تقليلها.
- للتغييرات التافهة داخل حد ثقة قائم لا تلمس بيانات حساسة، مثل تغيير نص أو إعادة هيكلة داخلية بسلوك مطابق. حدّث النموذج القائم فقط إن تغير المخطط.
- بديلًا عن البرمجة الآمنة، أو مسح الاعتماديات، أو الاختبار. تجد نمذجة التهديدات عيوب التصميم؛ ولا تقول الكثير عن فيض مخزن مؤقت في مكتبة.
- حين لن يحضر أحد يعرف النظام. النموذج المبني من غرباء انطلاقًا من التوثيق يفوّت تدفقات البيانات الحقيقية.
- لإنتاج فهرس شامل لكل هجوم يمكن تصوره. استهدف التهديدات المهمة لهذا النظام، مرتبة، مع قرارات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تجد عيوب التصميم مبكرًا، حين تكون الإصلاحات رخيصة | تستغرق وقت هندسة يبدو غير منتج لبعض الفرق |
| تعطي غير المتخصصين طريقة قابلة للتكرار (STRIDE، والأسئلة الأربعة) | تعتمد الجودة بشدة على الميسّر والمشاركين |
| تنتج قرارات صريحة قابلة للمراجعة، بما فيها المخاطر المقبولة | تتقادم النماذج مع تغير النظام |
| تبني فهمًا أمنيًا مشتركًا عبر الفريق | قد تنحدر إلى أوراق خانات اختيار بلا متابعة |
| ترتب أولويات العمل الأمني حسب المخاطر الفعلية لهذا النظام | التقييمات ذاتية؛ وتتجادل الفرق حول الخطورة |

التوتر المحوري بين الشمول والاستدامة. النموذج الصارم بكل عنصر وكل فئة يلتقط أكثر، لكنه يكلف كثيرًا حتى تفعله الفرق مرة ولا تحدّثه أبدًا. والنموذج السريع المنجز لكل تغيير ذي معنى يلتقط أقل لكل جلسة، لكنه يبقى حديثًا ويصبح عادة. فضّل العادة. ونصيحة Shostack نفسه أن أي نمذجة تهديدات خير من لا شيء، وأن جلسة بطول ساعة عند السبورة لكل تغيير تصميم مهم ستجد مشكلات حقيقية أكثر على مدار سنة من تمرين شامل واحد يتقادم.

## ملاحظات التنفيذ

- **ابدأ بالمخطط، وتجادلوا حوله.** الخلاف حول شكل النظام نتيجة بحد ذاته. وعلّم حدود الثقة صراحة.
- **حدد مدة الجلسات.** ستون إلى تسعين دقيقة لكل ميزة تعمل جيدًا. وامضِ عنصرًا عنصرًا عبر الحدود أولًا.
- **سجّل القرارات، لا التهديدات فقط.** التهديد بلا استجابة، ومالك، وتذكرة ضجيج. واربط التخفيفات بالتذاكر، وحيث أمكن، بالاختبارات.
- **اجعل القبول صريحًا ومؤقتًا.** تحتاج المخاطر المقبولة موافقًا مسمّى وتاريخ مراجعة، كما في المثال.
- **استخدم أكثر من STRIDE حين يلائم ذلك.** تناسب أشجار الهجوم الأهداف عالية القيمة («سرقة الأموال»)؛ وتناسب LINDDUN أسئلة الخصوصية؛ وتناسب حالات الإساءة منطق الأعمال مثل الاستردادات والقسائم.
- **أصدر النموذج مع الكود.** يُحدّث النموذج في المستودع في طلب السحب نفسه مع التصميم. وتستطيع أدوات مثل OWASP Threat Dragon وMicrosoft Threat Modeling Tool تخزين النماذج ملفات.
- **أعد الفحص بعد التغيير.** اجعل «هل غيّر هذا المخطط؟» سؤالًا في مراجعة التصميم وفي [مراجعة الشيفرة](../مراجعة-الشيفرة/) للتغييرات المعمارية.
- **استخدم اللعب للتعليم.** لعبة بطاقات Elevation of Privilege من Microsoft، التي أنشأها Shostack، طريقة جيدة لبدء فريق.

## استخدامات معروفة

- جعلت Microsoft نمذجة التهديدات نشاطًا مطلوبًا في دورة حياة التطوير الآمن (SDL) لديها وتنشر أداة Microsoft Threat Modeling Tool المجانية، المبنية حول STRIDE.
- تصون OWASP أداة Threat Dragon، أداة نمذجة تهديدات مفتوحة المصدر، وورقة غش Threat Modeling.
- كتبت مجموعة من الممارسين، منهم Adam Shostack، بيان نمذجة التهديدات (2020) لالتقاط القيم والمبادئ المشتركة للممارسة.
- تطبق طريقة LINDDUN، من KU Leuven، مقاربة شبيهة بـSTRIDE على تهديدات الخصوصية.

## أنماط ذات صلة

- [الدفاع المتعمق](../الدفاع-المتعمق/): تُظهر نمذجة التهديدات أين يكون ضابط واحد الشيء الوحيد بين مهاجم وأصل، وهناك تضيف طبقات.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): يُخفف كثير من تهديدات رفع الامتيازات بتقليص ما يجوز لكل مكوّن فعله.
- [معمارية انعدام الثقة](../معمارية-انعدام-الثقة/): الاستجابة حين يُظهر النموذج أن الشبكة الداخلية تُعامل حد ثقة لا تستطيع صونه.
- [الوساطة الكاملة](../الوساطة-الكاملة/): التخفيف المعتاد لتهديدات رفع الامتيازات الموجودة على كل مسار طلب.
- [التحقق من المدخلات](../التحقق-من-المدخلات/): التخفيف الأول لتهديدات العبث على تدفقات البيانات العابرة لحد.
- [مسار التدقيق](../مسار-التدقيق/): التخفيف القياسي لتهديدات الإنكار؛ وتخبرك نمذجة التهديدات أي الإجراءات تحتاجه.
- [آمن افتراضيًا](../آمن-افتراضيًا/): يحوّل كثيرًا من التهديدات الموجودة في الضبط إلى غير مشكلات.
- [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/): موطن طبيعي للمخاطر المقبولة والمنطق وراء التخفيفات الكبرى.

## المراجع وقراءات إضافية

- Adam Shostack، *Threat Modeling: Designing for Security*، Wiley، 2014. الكتاب القياسي عن الممارسة، بما فيه STRIDE لكل عنصر وإطار الأسئلة الأربعة. <https://shostack.org/books/threat-modeling-book>
- Adam Shostack، *Threats: What Every Engineer Should Learn from Star Wars*، Wiley، 2023.
- Izar Tarandach وMatthew J. Coles، *Threat Modeling: A Practical Guide for Development Teams*، O'Reilly، 2020.
- Frank Swiderski وWindow Snyder، *Threat Modeling*، Microsoft Press، 2004.
- Tony UcedaVélez وMarco M. Morana، *Risk Centric Threat Modeling: Process for Attack Simulation and Threat Analysis*، Wiley، 2015. يصف طريقة PASTA.
- Bruce Schneier، «Attack Trees»، *Dr. Dobb's Journal*، ديسمبر 1999.
- Threat Modeling Manifesto، 2020. <https://www.threatmodelingmanifesto.org/>
- OWASP، «Threat Modeling Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html>
- Microsoft، «Microsoft Threat Modeling Tool»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool>
- ويكيبيديا، «STRIDE model». <https://en.wikipedia.org/wiki/STRIDE_model>
