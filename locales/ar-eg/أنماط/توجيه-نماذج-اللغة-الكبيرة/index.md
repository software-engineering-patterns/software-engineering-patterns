---
title: توجيه نماذج اللغة الكبيرة
slug: توجيه-نماذج-اللغة-الكبيرة
category: ai-and-ml
kind: pattern
summary: صنّف كل مدخل أولًا، ثم أرسله إلى المطالبة، أو مجموعة الأدوات، أو النموذج الأنسب لهذا النوع من المدخلات.
aliases:
  - توجيه نماذج اللغة الكبيرة
  - سير عمل التوجيه
  - توجيه النماذج
  - توجيه النوايا
  - LLM Routing
  - Routing Workflow
  - Model Routing
  - Intent Routing
tags:
  - llm
  - workflows
  - classification
  - cost-optimization
related:
  - تسلسل-المطالبات
  - الموجّه-القائم-على-المحتوى
  - الاستراتيجية
  - التتالي
  - نموذج-اللغة-الكبير-المعزَّز
  - المنسّق-والعمّال
  - المخرجات-المهيكلة
  - البديل-الاحتياطي
---
# توجيه نماذج اللغة الكبيرة

## ملخص

يضع توجيه نماذج اللغة الكبيرة خطوة تصنيف أمام استدعاءات النموذج. فيقرر موجّه (نموذج صغير، أو مصنِّف قائم على التضمينات، أو قواعد بسيطة) نوع المدخل الذي ينظر إليه، ثم يعالج المدخلَ مسارٌ لاحق متخصص في ذلك النوع: بمطالبته، أو أدواته، أو نموذج أرخص أو أقوى. وفصل «ما هذا؟» عن «كيف أعالجه؟» يتيح ضبط كل مسار دون إضعاف البقية.

## أسماء أخرى

سير عمل التوجيه (Routing Workflow)، وتوجيه النماذج (Model Routing، حين تختلف المسارات أساسًا في النموذج)، وتوجيه النوايا (Intent Routing، في الأنظمة الحوارية).

## الغرض

معالجة تيار مختلط من المدخلات جيدًا بالتعرف على فئات متمايزة مسبقًا وإرسال كلٍّ منها إلى معالج محسّن لها، حتى لا يكسر تحسين فئة أخرى بصمت، ولا تُنفق السعة المكلفة إلا حيث تُحتاج.

## المشكلة

يتلقى صندوق دعم شركة برمجيات نحو 8,000 رسالة يوميًا. قرابة النصف مشكلات كلمات مرور وتسجيل دخول، والربع أسئلة فوترة، وبعضها بلاغات أخطاء، وقليل منها مسائل قانونية أو أمنية يجب أن تصل إلى إنسان خلال ساعة.

يبدأ الفريق بمطالبة واحدة لكل شيء، تعمل على أقدر نماذجه. وتنجح، لكنها مكلفة كثيرًا، إذ لا يحتاج رد إعادة تعيين كلمة مرور نموذجًا رائدًا. والأسوأ أن كل تحسين يصطدم بشيء آخر. إضافة قواعد استرداد مفصلة للفوترة تجعل النموذج يبدأ بعرض الاسترداد على من يبلّغون عن أخطاء. وإضافة «اطلب خطوات إعادة الإنتاج» للأخطاء تجعله يطلب من مستخدم مقفل خارج حسابه خطوات لإعادة الإنتاج. وتصبح المطالبة قائمة مترامية من عبارات «إن كان المستخدم يسأل عن X، فـ...»، ويتبع النموذج بعضها بعض الوقت.

الفئات حقيقية ومتمايزة، وكلٌّ منها تريد تعليمات، وأدوات، وجودة نموذج مختلفة. ولا تستطيع مطالبة واحدة خدمتها كلها جيدًا.

## السياق والقوى المؤثرة

- **تقع المدخلات في فئات متمايزة.** لكل فئة تعليمات، ومعرفة، وأدوات مختلفة.
- **التعليمات تتداخل.** تحسين مطالبة مشتركة لفئة يُضعف الأداء في غيرها.
- **القدرة تكلف مالًا.** النماذج القوية أبطأ وأغلى؛ وكثير من المدخلات سهل بما يكفي لنموذج صغير.
- **قد يخطئ التصنيف.** المدخل الموجَّه خطأً يحصل على إجابة واثقة عن السؤال الخطأ.
- **بعض الفئات عالية المخاطر.** يجب ألا تُعالج البلاغات الأمنية أو التهديدات القانونية آليًا أبدًا، حتى لو كان المصنِّف غير متأكد.
- **التوجيه يضيف قفزة.** زمن استجابة المصنِّف وكلفته يقعان أمام كل طلب.

## الحل

قسّم العمل إلى موجّه ومجموعة مسارات.

المشاركون:

- **الموجّه**: يصنّف المدخل في إحدى مجموعة فئات ثابتة. ويمكن أن يكون استدعاء نموذج لغة كبير مقيّدًا بـ[المخرجات المهيكلة](../المخرجات-المهيكلة/)، أو [مصنِّفًا إحصائيًا](https://en.wikipedia.org/wiki/Statistical_classification) تقليديًا مدرّبًا على أمثلة موسومة، أو بحثًا بتشابه التضمينات، أو قواعد بسيطة. وينبغي أن يعيد ثقة أو سببًا مع الوسم.
- **المسارات**: معالجات لاحقة، واحد لكل فئة. وكلٌّ منها عادةً [نموذج لغة كبير معزَّز](../نموذج-اللغة-الكبير-المعزَّز/) بمطالبة نظامه، وأدواته، وفهرس استرجاعه، واختيار نموذجه، أو سير عمل [تسلسل المطالبات](../تسلسل-المطالبات/)، أو مسار ليس نموذجًا لغويًا مثل طابور بشري.
- **السياسة**: القواعد التي تحوّل التصنيف إلى قرار، بما فيها عتبات الثقة، ومسار افتراضي للمدخلات المجهولة، وتجاوزات تفرض توجيه فئات معينة إلى البشر.

هناك نكهتان شائعتان. **توجيه المهام** يرسل أنواعًا مختلفة من الطلبات إلى مطالبات وأدوات مختلفة (الفوترة مقابل الدعم الفني). و**توجيه النماذج** يرسل الطلبات السهلة إلى نموذج صغير سريع والصعبة إلى نموذج كبير؛ وتُظهر أبحاث مثل RouteLLM وFrugalGPT أن هذا يمكن أن يخفض الكلفة كثيرًا مع إبقاء الجودة قريبة من الاستخدام الدائم لأقوى نموذج.

توجيه نماذج اللغة الكبيرة تخصيص لنمط المراسلة [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/): قرار التوجيه يعتمد على محتوى الرسالة. والفرق أن المحتوى لغة طبيعية، فالموجّه نفسه احتمالي ويحتاج عتبات، وبدائل احتياطية، وتقييمًا كأي نموذج آخر. ويشبه أيضًا [الاستراتيجية](../الاستراتيجية/)، مع اختلاف أن نموذجًا، لا المستدعي، هو من يختار الاستراتيجية. ولا تخلط بينه وبين [التتالي](../التتالي/)، الذي يجرب نموذجًا رخيصًا أولًا ولا يصعّد إلا إن لم تكن إجابته جيدة بما يكفي؛ فالموجّه يقرر قبل أن يعمل أي معالج.

## البنية

```mermaid
flowchart LR
    In[Support message] --> R{Router}
    R -- account_access --> A[Account route: small model + reset tool]
    R -- billing --> B[Billing route: large model + invoices tool]
    R -- bug_report --> C[Bug route: chain that files a ticket]
    R -- security_or_legal --> H[Human queue]
    R -- low confidence --> D[General route: large model]
    A --> Out[Reply]
    B --> Out
    C --> Out
    D --> Out
```

يقرأ الموجّه الرسالة ويعيد فئة، وثقة، وسببًا من سطر واحد. وتطبّق السياسة التجاوزات أولًا (الأمن والقانون يذهبان دائمًا إلى أشخاص)، ثم عتبة الثقة، ثم ترسل إلى المسار المطابق. ويملك كل مسار مطالبته وأدواته ولا يرى أبدًا التعليمات المكتوبة لغيره.

## مثال

يستخدم الموجّه نموذجًا صغيرًا بردّ JSON صارم. وتُسجّل المسارات في خريطة مفتاحها الفئة، فإضافة فئة تغيير يُتحقق منه وقت الترجمة.

```typescript
interface ModelClient {
  complete(req: { model: string; system: string; prompt: string; json?: boolean }): Promise<string>;
}

const CATEGORIES = ["account_access", "billing", "bug_report", "security_or_legal", "other"] as const;
type Category = (typeof CATEGORIES)[number];

interface Classification { category: Category; confidence: number; reason: string }

interface SupportMessage { id: string; customerId: string; subject: string; body: string }
type RouteResult = { kind: "reply"; text: string } | { kind: "escalated"; queue: string };
type Route = (message: SupportMessage) => Promise<RouteResult>;

const ROUTER_SYSTEM = [
  "Classify the support message into exactly one category:",
  "account_access: login, password, two-factor, locked accounts.",
  "billing: invoices, charges, refunds, plan changes.",
  "bug_report: the product behaves incorrectly.",
  "security_or_legal: vulnerabilities, data breaches, legal threats, law enforcement.",
  "other: anything else.",
  'Reply with JSON: {"category": string, "confidence": number between 0 and 1, "reason": string}.',
].join("\n");

export class SupportRouter {
  constructor(
    private readonly model: ModelClient,
    private readonly routes: Record<Category, Route>,
    private readonly fallback: Route,
    private readonly minConfidence = 0.7,
    private readonly onRouted: (id: string, c: Classification, routed: string) => void = () => {},
  ) {}

  async classify(message: SupportMessage): Promise<Classification> {
    const raw = await this.model.complete({
      model: "small-fast",
      system: ROUTER_SYSTEM,
      prompt: `Subject: ${message.subject}\n\n${message.body.slice(0, 4000)}`,
      json: true,
    });
    try {
      const parsed = JSON.parse(raw) as Partial<Classification>;
      const category = CATEGORIES.find((c) => c === parsed.category) ?? "other";
      const confidence = typeof parsed.confidence === "number" ? Math.min(1, Math.max(0, parsed.confidence)) : 0;
      return { category, confidence, reason: String(parsed.reason ?? "") };
    } catch {
      return { category: "other", confidence: 0, reason: "unparseable router output" };
    }
  }

  async handle(message: SupportMessage): Promise<RouteResult> {
    // Cheap keyword override runs before the model: some risks are not worth a probabilistic call.
    if (/\b(breach|subpoena|vulnerability|lawsuit)\b/i.test(message.body)) {
      this.onRouted(message.id, { category: "security_or_legal", confidence: 1, reason: "keyword" }, "security_or_legal");
      return this.routes.security_or_legal(message);
    }

    const c = await this.classify(message);
    const routed = c.category === "security_or_legal" || c.confidence >= this.minConfidence ? c.category : "fallback";
    this.onRouted(message.id, c, routed);
    return routed === "fallback" ? this.fallback(message) : this.routes[c.category](message);
  }
}
```

توصيل المسارات. كل مسار حر في استخدام نموذج، ومطالبة، ومجموعة أدوات مختلفة.

```typescript
declare const model: ModelClient;
declare function lookupInvoices(customerId: string): Promise<string>;
declare function fileBugTicket(message: SupportMessage, summary: string): Promise<string>;
declare function enqueueForHumans(queue: string, message: SupportMessage): Promise<void>;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };

const reply = (text: string): RouteResult => ({ kind: "reply", text });

const routes: Record<Category, Route> = {
  account_access: async (m) => reply(await model.complete({
    model: "small-fast",
    system: "You help users regain account access. Link to the reset page; never ask for passwords.",
    prompt: m.body,
  })),
  billing: async (m) => reply(await model.complete({
    model: "large-careful",
    system: "You answer billing questions using only the invoice data provided. Refunds over $100 need approval; say so.",
    prompt: `Invoices:\n${await lookupInvoices(m.customerId)}\n\nMessage:\n${m.body}`,
  })),
  bug_report: async (m) => {
    const summary = await model.complete({ model: "small-fast", system: "Summarize this bug report in three lines.", prompt: m.body });
    const ticket = await fileBugTicket(m, summary);
    return reply(`Thanks for the report. We filed it as ${ticket} and will update you there.`);
  },
  security_or_legal: async (m) => {
    await enqueueForHumans("security-legal", m);
    return { kind: "escalated", queue: "security-legal" };
  },
  other: async (m) => reply(await model.complete({ model: "large-careful", system: "You are a helpful support agent.", prompt: m.body })),
};

const router = new SupportRouter(model, routes, routes.other, 0.7, (id, c, routed) =>
  metrics.increment("support.routed", { category: c.category, routed }),
);

const result = await router.handle({
  id: "msg_501",
  customerId: "cust_77",
  subject: "Charged twice",
  body: "My card was charged twice for the Pro plan this month.",
});
console.log(result);
```

استخدام `Record<Category, Route>` يعني أن المترجم يرفض البناء إن افتقدت فئة مسارًا. ومقياس الموجّه، الموسوم بالفئة المتوقعة والمسار المتخذ فعلًا معًا، هو ما ستراقبه لضبط العتبة.

## متى تستخدمه

- تقع المدخلات في فئات تحتاج تعليمات، أو أدوات، أو معرفة مختلفة بوضوح.
- تراكمت في مطالبة واحدة تعليمات شرطية تتداخل مع بعضها.
- كثير من الطلبات سهل ويستطيع نموذج أصغر معالجتها، فيخفض التوجيه الكلفة وزمن الاستجابة.
- يجب أن تتجاوز بعض الفئات الأتمتة كليًا، وتحتاج بوابة موثوقة لتحويلها.
- يمكن إجراء التصنيف بدقة، إما بنموذج أو بمصنِّف تقليدي مدرّب على بياناتك التاريخية.

## متى لا تستخدمه

- تحتاج كل المدخلات المعالجة نفسها. فالموجّه يضيف قفزة ونمط فشل بلا فائدة.
- تتداخل الفئات لدرجة أن الموجّه لا يستطيع التمييز بينها بموثوقية؛ وستقضي وقتك في تصحيح التوجيهات الخاطئة.
- يحتاج مدخل واحد عدة معالجات معًا (رسالة هي سؤال فوترة وبلاغ خطأ معًا). استخدم [المنسّق والعمّال](../المنسّق-والعمّال/) أو [التقسيم والتصويت](../التقسيم-والتصويت/) لتغطية جوانب متعددة.
- لا تستطيع الحكم على الصعوبة قبل المحاولة. فقد يناسب [التتالي](../التتالي/) الذي يصعّد عند المخرج منخفض الجودة أكثر من التنبؤ بالصعوبة مسبقًا.
- الحجم منخفض بما يكفي أن الاستخدام الدائم لأقوى نموذج يكلف أقل من بناء الموجّه وصيانته.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لكل مسار مطالبة مركزة، فضبط أحدها لا يكسر غيره | التصنيف الخاطئ يرسل المدخلات إلى معالج خاطئ واثق |
| تذهب المدخلات الرخيصة إلى نماذج رخيصة، وكثيرًا ما يكون ذلك توفيرًا كبيرًا | يضيف استدعاء تصنيف (زمن استجابة وكلفة) إلى كل طلب |
| يمكن فرض توجيه الفئات عالية المخاطر إلى البشر | مطالبات، ونماذج، ومسارات أكثر لإدارة إصداراتها وتقييمها |
| وسوم الفئات الواضحة تحسّن التحليلات والتقارير | حدود الفئات تنجرف مع تغير المنتجات والمستخدمين |
| يمكن أن تطوّر فرق مختلفة المسارات وتملكها | الطلبات التي تمتد عبر الفئات لا تناسب جيدًا |

التوتر المحوري بين التخصص والتوجيه الخاطئ. مسارات أكثر وأدق تعطي كل معالج مطالبة أحد، لكن حدودًا أكثر تعني أماكن أكثر يخطئ فيها المصنِّف، والمسار الخاطئ كثيرًا ما ينتج إجابة مصقولة غير ذات صلة أصعب اكتشافًا من الإجابة العامة. أبقِ مجموعة الفئات صغيرة، وقِس [الدقة والاستدعاء](https://en.wikipedia.org/wiki/Precision_and_recall) للموجّه لكل فئة على بيانات موسومة، وأعطِ المدخلات غير المؤكدة مسارًا عامًا قادرًا بدلًا من أفضل تخمين.

## ملاحظات التنفيذ

- **احرص دائمًا على وجود افتراضي.** تحتاج المدخلات المجهولة ومنخفضة الثقة معالجًا عامًا آمنًا. واقرنه بـ[البديل الاحتياطي](../البديل-الاحتياطي/) لإخفاقات الموجّه وانتهاء مهلاته.
- **لا تثق بالثقة المبلّغ عنها ذاتيًا ثقة عمياء.** الثقة التي يبلّغ عنها النموذج سيئة المعايرة. عاير العتبة مقابل بيانات موسومة، أو استخدم احتمالات اللوغاريتم أو مصنِّفًا مدرّبًا حين تستطيع.
- **التجاوزات قبل النموذج.** القواعد الحتمية الرخيصة للحالات عالية المخاطر أكثر اعتمادية من أي مصنِّف.
- **سجّل الفئة، والثقة، والمسار.** اسحب عينة من التوجيهات الخاطئة أسبوعيًا وأضفها إلى مجموعة تقييم الموجّه.
- **فكّر في موجّهات ليست نماذج لغوية.** أقرب جار بالتضمينات أو مصنِّف صغير مضبوط ضبطًا دقيقًا كثيرًا ما يكون أسرع، وأرخص، وأكثر استقرارًا من مطالبة نموذج، حالما تملك بيانات موسومة.
- **دع المسارات تعيد.** المسار الذي يكتشف أنه تلقى نوعًا خاطئًا من المدخلات ينبغي أن يستطيع إعادة «ليس لي» وتفعيل البديل الاحتياطي بدلًا من الارتجال.

## استخدامات معروفة

- يصف مقال Anthropic «Building effective agents» التوجيه لاستفسارات خدمة العملاء (أسئلة عامة، واسترداد، ودعم فني) ولإرسال الأسئلة السهلة إلى نماذج أصغر والصعبة إلى نماذج أقدر.
- RouteLLM، من LMSYS ومتعاونين، إطار مفتوح المصدر يدرّب موجّهات بين نموذج قوي وآخر ضعيف باستخدام بيانات التفضيل.
- درس FrugalGPT تتاليات نماذج اللغة الكبيرة واستراتيجيات ذات صلة لخفض الكلفة مع مجاراة جودة أقوى نموذج منفرد.
- تقدم عدة بوابات نماذج ومجمّعات واجهات برمجية اختيارًا تلقائيًا للنموذج يوجّه كل مطالبة إلى نموذج بناءً على الصعوبة أو الكلفة المتوقعة.

## أنماط ذات صلة

- [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/): نمط المراسلة الذي يخصصه هذا النمط؛ ويستبدل توجيه نماذج اللغة الكبيرة القواعدَ بمصنِّف احتمالي.
- [الاستراتيجية](../الاستراتيجية/): كل مسار استراتيجية؛ والموجّه يختار واحدة وقت التشغيل.
- [التتالي](../التتالي/): يجرب الرخيص أولًا ويصعّد بعد الحدث، حيث يقرر التوجيه قبله.
- [تسلسل المطالبات](../تسلسل-المطالبات/): التوجيه كثيرًا ما يكون الخطوة الأولى في سلسلة، وقد يكون كل مسار سلسلة بحد ذاته.
- [نموذج اللغة الكبير المعزَّز](../نموذج-اللغة-الكبير-المعزَّز/): لبنة البناء المعتادة لكل مسار.
- [المنسّق والعمّال](../المنسّق-والعمّال/): حين يحتاج مدخل عدة معالجات بدلًا من واحد.
- [المخرجات المهيكلة](../المخرجات-المهيكلة/): تبقي رد الموجّه قابلًا للتحليل ووسومه ضمن المجموعة المسموح بها.
- [البديل الاحتياطي](../البديل-الاحتياطي/): المسار الافتراضي للتصنيف غير المؤكد أو الفاشل.

## المراجع وقراءات إضافية

- Erik Schluntz وBarry Zhang، «Building effective agents»، Anthropic Engineering، ديسمبر 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic، مستودع claude-cookbooks على GitHub، مجلد «patterns/agents»، الذي يتضمن مثال توجيه. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Isaac Ong وآخرون، «RouteLLM: Learning to Route LLMs with Preference Data»، 2024. <https://arxiv.org/abs/2406.18665>
- Lingjiao Chen وMatei Zaharia وJames Zou، «FrugalGPT: How to Use Large Language Models While Reducing Cost and Improving Performance»، 2023. <https://arxiv.org/abs/2305.05176>
- Yongliang Shen وآخرون، «HuggingGPT: Solving AI Tasks with ChatGPT and its Friends in Hugging Face»، NeurIPS 2023. يستخدم نموذجًا لاختيار نماذج متخصصة للمهام الفرعية. <https://arxiv.org/abs/2303.17580>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. انظر «Content-Based Router». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Microsoft، «AI agent orchestration patterns»، Azure Architecture Center. يغطي تنسيق التسليم، وهو شكل ذو صلة من التوجيه بين الوكلاء. <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Chip Huyen، *AI Engineering: Building Applications with Foundation Models*، O'Reilly Media، 2025.
