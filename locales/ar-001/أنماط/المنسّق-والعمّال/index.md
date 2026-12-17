---
title: المنسّق والعمّال
slug: المنسّق-والعمّال
category: ai-and-ml
kind: pattern
summary: يقسّم نموذج لغة كبير مركزي مهمة إلى مهام فرعية وقت التشغيل، ويفوّض كلًّا منها إلى استدعاء نموذج عامل، ويركّب نتائج العمّال في إجابة واحدة.
aliases:
  - المنسّق والعمّال
  - المخطِّط والمنفِّذ
  - الوكيل القائد والوكلاء الفرعيون
  - Orchestrator-Workers
  - Orchestrator-Worker
  - Planner-Executor
  - Lead Agent and Subagents
tags:
  - llm
  - workflows
  - multi-agent
  - planning
  - parallelism
related:
  - التقسيم-والتصويت
  - تسلسل-المطالبات
  - الوكيل-المستقل
  - نموذج-اللغة-الكبير-المعزَّز
  - التنسيق-المركزي
  - التوزيع-والتجميع
  - مدير-العمليات
  - المقيِّم-والمحسِّن
---
# المنسّق والعمّال

## ملخص

في نمط المنسّق والعمّال، يقرأ استدعاء نموذج لغوي واحد (المنسّق) المهمة، ويقرر ما يحتاجه من مهام فرعية، ويسلّم كلًّا منها إلى استدعاء عامل بمطالبته وسياقه المركزين. ويعمل العمّال عادةً بالتوازي، ويدمج المنسّق، أو خطوة تركيب منفصلة، مخرجاتهم. والسمة المحددة أن المهام الفرعية غير معروفة مسبقًا: يخططها النموذج لكل مدخل.

## أسماء أخرى

المنسّق والعامل (Orchestrator-Worker)، والمخطِّط والمنفِّذ (Planner-Executor)، والوكيل القائد والوكلاء الفرعيون (Lead Agent and Subagents، في الأنظمة متعددة الوكلاء)، والتنسيق المغناطيسي (Magentic orchestration، اسم Microsoft لنسخة متعددة الوكلاء يقودها مدير).

## الغرض

معالجة المهام المعقدة التي يعتمد تفكيكها على المدخل، بترك نموذج يخطط التقسيم مع إبقاء كل وحدة عمل صغيرة، ومركزة، وقابلة للفحص، وبتشغيل الوحدات المستقلة بالتزامن.

## المشكلة

يطلب فريق مشتريات موجز عناية واجبة قبل التعاقد مع مورّد جديد: «قيّم Lakeside Fasteners مورّدًا لمسامير الفولاذ المقاوم للصدأ لمصنعنا في المكسيك». لمورّد واحد، يحتاج الموجز الصحة المالية، وفحص العقوبات، وشهادات الجودة، واللوجستيات إلى مونتيري. ولآخر، مورّد برمجيات، يحتاج حماية البيانات، وتاريخ وقت التشغيل، وشروط العقد. ولثالث، السؤال ضيق ولا يحتاج إلا فحصين.

تستطيع كتابة خط أنابيب [تسلسل مطالبات](../تسلسل-المطالبات/) ثابت أو مجموعة ثابتة من الأقسام المتوازية، لكن مجموعة الفحوص الصحيحة تتغير مع كل طلب. وتثبيت المجموعة الشاملة في الكود يهدر الاستدعاءات وينتج موجزات محشوة بأقسام غير ذات صلة. والمطالبة الكبيرة الواحدة المطلوب منها «إجراء كل البحث ذي الصلة» تنفد من السياق في منتصف الطريق، وتشابك خيوطًا نصف مكتملة، وتعطي تغطية سطحية لكلٍّ منها.

تحتاج شيئًا يستطيع النظر إلى الطلب، وتقرير ما يستلزمه من عمل، ثم أداء ذلك العمل بإتقان، قطعة قطعة.

## السياق والقوى المؤثرة

- **التفكيك يعتمد على المدخل.** لا تستطيع سرد المهام الفرعية قبل أن ترى الطلب.
- **كل مهمة فرعية تستفيد من التركيز.** العامل ذو السؤال الواحد ونافذة السياق الخاصة يتعمق أكثر من استدعاء واحد يتلاعب بكل شيء.
- **المهام الفرعية مستقلة كثيرًا.** تشغيلها بالتزامن يقلص الزمن الفعلي.
- **قد تكون الخطط سيئة.** قد يخترع المنسّق مهامًا فرعية زائدة، أو متداخلة، أو خارج النطاق، أو كثيرة جدًا.
- **الكلفة تتضاعف.** كل عامل استدعاء نموذج إضافي على الأقل، كثيرًا مع أدوات واسترجاع.
- **التركيب يفقد التفاصيل.** دمج تقارير عمّال كثيرة في إجابة واحدة يخاطر بإسقاط الاكتشافات أو تشويهها.

## الحل

قسّم المسؤولية بين نموذج تخطيط، ونماذج عاملة كثيرة، وكود يفرض الحدود.

المشاركون:

- **المنسّق**: استدعاء نموذج لغة كبير يتلقى المهمة ويعيد خطة، قائمة مهام فرعية بأهداف واضحة، وصيغة مخرج متوقعة، وحدود. والمخرجات المهيكلة تجعل الخطة قابلة للقراءة آليًا.
- **مدقق الخطة**: كود يفحص الخطة قبل تشغيل أي شيء. يضع سقفًا لعدد المهام الفرعية، ويزيل التكرارات، ويرفض الأدوات أو النطاقات التي لا يجوز للعمّال استخدامها، ويعود إلى خطة افتراضية إن كان مخرج المنسّق غير صالح.
- **العمّال**: استدعاءات نموذج لغة كبير مستقلة، عادةً نسخ من [نموذج اللغة الكبير المعزَّز](../نموذج-اللغة-الكبير-المعزَّز/) بأدوات للبحث أو الوصول إلى البيانات. يتلقى كلٌّ منها وصف مهمته الفرعية والسياق الذي يحتاجه فقط، لا المحادثة كاملة.
- **المركِّب**: استدعاء نموذج لغة كبير (كثيرًا المنسّق مجددًا) يدمج نتائج العمّال في المخرج النهائي، مشيرًا إلى الفجوات والتعارضات.
- **المشغّل**: كود يرسل العمّال بتزامن محدود، ومهل، ومعالجة للإخفاقات.

كيف يختلف عن جيرانه في الفهرس:

- عن [التقسيم والتصويت](../التقسيم-والتصويت/): هناك، تكتب الأقسام في الكود. وهنا، يكتبها النموذج لكل طلب.
- عن [تسلسل المطالبات](../تسلسل-المطالبات/): خطوات السلسلة ثابتة وتتابعية؛ ومهام المنسّق الفرعية ديناميكية ومتوازية عادةً.
- عن [الوكيل المستقل](../الوكيل-المستقل/): يدور الوكيل بلا نهاية محددة، مقررًا كل إجراء تالٍ من تغذية البيئة الراجعة حتى يحكم بأنه انتهى. والمنسّق والعمّال سير عمل محدود: خطّط، ونفّذ، وركّب، وربما جولة أخرى، ثم توقف. وعمليًا، قد يكون العمّال وكلاء صغارًا، وقد يكون المنسّق الوكيل القائد لنظام أكبر.
- عن [التنسيق المركزي](../التنسيق-المركزي/) للخدمات و[مدير العمليات](../مدير-العمليات/): هذان ينسّقان خدمات معرّفة مسبقًا عبر سير عمل معروف. ونسخة نماذج اللغة الكبيرة تخترع سير العمل لكل طلب.

## البنية

```mermaid
sequenceDiagram
    participant C as Caller
    participant O as Orchestrator LLM
    participant V as Plan validator
    participant W1 as Worker 1
    participant W2 as Worker 2
    participant W3 as Worker 3
    participant S as Synthesizer LLM
    C->>O: task
    O-->>V: plan (subtasks as JSON)
    V->>V: cap, dedupe, check tools
    par run workers
        V->>W1: subtask 1
        V->>W2: subtask 2
        V->>W3: subtask 3
    end
    W1-->>S: report
    W2-->>S: report
    W3-->>S: report
    S-->>C: synthesized answer with gaps noted
```

ينتج المنسّق خطة، ويتحقق منها الكود ويشذّبها، ويعمل العمّال بالتزامن بحد للتزامن، ويدمج المركِّب تقاريرهم. وإن أبلغ المركِّب عن فجوات جوهرية، قد يسمح المشغّل بجولة متابعة واحدة من المهام الفرعية الموجهة قبل الاستسلام.

## مثال

يضع منشئ الموجز هذا سقفًا للخطة عند ست مهام فرعية، ولا يشغّل أكثر من ثلاثة عمّال معًا، ويسمح بجولة متابعة واحدة. ويستخدم العمّال أداة بحث عبر واجهة على طراز `AugmentedLlm`.

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; json?: boolean }): Promise<string>;
}

interface Worker {
  // An augmented LLM with access to search and company databases.
  run(objective: string, opts: { tools: string[]; maxToolCalls: number }): Promise<string>;
}

interface Subtask { id: string; objective: string; tools: string[] }
interface WorkerReport { subtask: Subtask; ok: boolean; text: string }
interface Synthesis { brief: string; gaps: string[] }

const ALLOWED_TOOLS = new Set(["web_search", "sanctions_db", "credit_reports", "certifications_db"]);
const MAX_SUBTASKS = 6;

async function mapWithConcurrency<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const lanes = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]);
    }
  });
  await Promise.all(lanes);
  return results;
}

export class DueDiligenceOrchestrator {
  constructor(private readonly model: ModelClient, private readonly worker: Worker) {}

  async plan(task: string, already: Subtask[] = [], gaps: string[] = []): Promise<Subtask[]> {
    const raw = await this.model.complete({
      system: [
        "You plan supplier due diligence research. Break the request into independent research subtasks.",
        `Each subtask needs an id, a one-paragraph objective with the expected output, and tools from: ${[...ALLOWED_TOOLS].join(", ")}.`,
        `Return at most ${MAX_SUBTASKS} subtasks as JSON {"subtasks": [...]}. Do not repeat completed work.`,
      ].join("\n"),
      prompt: JSON.stringify({ task, completed: already.map((s) => s.objective), gaps }),
      json: true,
    });
    return this.validate(raw, already);
  }

  private validate(raw: string, already: Subtask[]): Subtask[] {
    let candidates: Subtask[];
    try {
      candidates = (JSON.parse(raw) as { subtasks?: Subtask[] }).subtasks ?? [];
    } catch {
      candidates = [];
    }
    const seen = new Set(already.map((s) => s.objective.toLowerCase()));
    return candidates
      .filter((s) => typeof s.objective === "string" && s.objective.length > 20)
      .filter((s) => !seen.has(s.objective.toLowerCase()) && seen.add(s.objective.toLowerCase()))
      .map((s, i) => ({ id: s.id || `task-${i + 1}`, objective: s.objective, tools: (s.tools ?? []).filter((t) => ALLOWED_TOOLS.has(t)) }))
      .slice(0, MAX_SUBTASKS);
  }

  private async execute(subtasks: Subtask[]): Promise<WorkerReport[]> {
    return mapWithConcurrency(subtasks, 3, async (subtask) => {
      try {
        const text = await this.worker.run(subtask.objective, { tools: subtask.tools, maxToolCalls: 8 });
        return { subtask, ok: true, text };
      } catch (error) {
        return { subtask, ok: false, text: error instanceof Error ? error.message : String(error) };
      }
    });
  }

  private async synthesize(task: string, reports: WorkerReport[]): Promise<Synthesis> {
    const raw = await this.model.complete({
      system: [
        "Write a due diligence brief from the research reports. Cite which report supports each claim by subtask id.",
        "Flag conflicts between reports. Do not add facts that are not in the reports.",
        'Reply as JSON {"brief": string, "gaps": string[]} where gaps lists important unanswered questions.',
      ].join("\n"),
      prompt: JSON.stringify({ task, reports: reports.map((r) => ({ id: r.subtask.id, ok: r.ok, text: r.text })) }),
      json: true,
    });
    const parsed = JSON.parse(raw) as Partial<Synthesis>;
    return { brief: parsed.brief ?? "", gaps: Array.isArray(parsed.gaps) ? parsed.gaps : [] };
  }

  async run(task: string): Promise<Synthesis & { subtasks: number }> {
    const first = await this.plan(task);
    if (first.length === 0) throw new Error("Orchestrator produced no usable plan");

    let reports = await this.execute(first);
    let result = await this.synthesize(task, reports);

    if (result.gaps.length > 0) {
      const followUp = await this.plan(task, first, result.gaps); // one bounded extra round
      if (followUp.length > 0) {
        reports = [...reports, ...(await this.execute(followUp))];
        result = await this.synthesize(task, reports);
      }
    }
    return { ...result, subtasks: reports.length };
  }
}
```

استدعاؤه سطر واحد؛ ويبقى كل السلوك الديناميكي في الداخل.

```typescript
declare const model: ModelClient;
declare const researchWorker: Worker;

const orchestrator = new DueDiligenceOrchestrator(model, researchWorker);
const { brief, gaps, subtasks } = await orchestrator.run(
  "Assess Lakeside Fasteners as a supplier of stainless bolts for our Monterrey plant.",
);
console.log(`${subtasks} subtasks; unresolved: ${gaps.join("; ") || "none"}`);
console.log(brief);
```

ثلاث تفاصيل تحمل معظم الأمان. يُسقط المدقق الأدوات التي لا يجوز للعمّال استخدامها، مهما طلب المنسّق. ويضع السقف وجولة المتابعة الواحدة حدًا صارمًا للكلفة. ويُطلب من المركِّب الاستشهاد بمعرّفات المهام الفرعية، فيستطيع القارئ تتبع كل ادعاء إلى تقرير عامل.

## متى تستخدمه

- تعتمد المهام الفرعية على المدخل ولا يمكن تعدادها في الكود (تغييرات كود تمس مجموعة ملفات مجهولة، أو أسئلة بحث بنطاق متفاوت).
- تحتاج كل مهمة فرعية تركيزًا عميقًا، أو أدواتها، أو سياقًا أكثر مما يتسع له استدعاء واحد.
- كثير من المهام الفرعية مستقل ويمكن تشغيله بالتوازي لتقليص زمن الاستجابة.
- المخرج تركيب لعدة تحقيقات، مثل تقرير، أو مراجعة، أو تغيير متعدد الملفات.
- تريد سلوكًا محدودًا قابلًا للتدقيق بدلًا من حلقة وكيل مفتوحة النهاية.

## متى لا تستخدمه

- المهام الفرعية نفسها لكل مدخل. اكتبها واستخدم [التقسيم والتصويت](../التقسيم-والتصويت/) أو [تسلسل المطالبات](../تسلسل-المطالبات/)؛ فتوفر استدعاء تخطيط وتزيل نمط فشل.
- المهمة مترابطة بإحكام، كل جزء يعتمد على كل جزء آخر. فالعمّال المعزولون سينتجون قطعًا لا تتلاءم معًا.
- تحتاج المهمة تكيفًا مستمرًا مع تغذية راجعة من بيئة عبر خطوات كثيرة. فذلك [الوكيل المستقل](../الوكيل-المستقل/).
- استدعاء واحد بمطالبة جيدة يعالجها أصلًا. فالأنظمة متعددة الاستدعاءات قد تستخدم أضعاف رموز الاستدعاء الواحد.
- لا تستطيع تحمل، أو لا تستطيع بعد تقييم، التفاوت الذي تُدخله الخطط التي يصنعها النموذج.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يكيّف التفكيك مع كل مدخل | جودة الخطة متفاوتة ويصعب اختبارها بشمول |
| يحصل العمّال على سياقات نظيفة مركزة | كلفة الرموز أضعاف كلفة الاستدعاء الواحد |
| تعمل المهام الفرعية المستقلة بالتوازي | قد يفقد التركيب التفاصيل، أو يطمسها، أو ينسبها خطأً |
| كل تقرير عامل مخرَج وسيط قابل للتتبع | المهام الفرعية المتداخلة تهدر الجهد وتنتج تناقضات |
| الجولات المحدودة تبقي الكلفة ووقت التشغيل قابلين للتنبؤ | أجزاء متحركة أكثر: المخطِّط، والمدقق، والعمّال، والمركِّب |

التوتر المحوري بين المرونة والتحكم. ترك نموذج يقرر العمل هو ما يجعل النمط يعالج مدخلات متنوعة، وهو أيضًا ما يجعله مكلفًا وغير قابل للتنبؤ. أبقِ التخطيط مع النموذج والحدود في الكود: ضع سقفًا للمهام الفرعية والجولات، وقيّد الأدوات، واشترط خططًا مهيكلة، وسجّل كل خطة حتى ترى ما يفعله المنسّق فعلًا مع الحركة الحقيقية. ويصف تقرير Anthropic عن نظام البحث متعدد الوكلاء لديها منسّقين أوائل يطلقون وكلاء فرعيين كثيرين جدًا لأسئلة بسيطة؛ وكانت إرشادات الجهد الصريحة في المطالبة جزءًا من الإصلاح.

## ملاحظات التنفيذ

- **اكتب موجزات مهام فرعية مفصلة.** الأهداف الغامضة («ابحث عن المورّد») تقود العمّال إلى تكرار عمل بعضهم. اطلب من المنسّق الهدف، والمخرج المتوقع، والحدود لكل مهمة فرعية.
- **وازن الجهد مع المهمة.** أخبر المنسّق كم مهمة فرعية تناسب الطلبات البسيطة، والمتوسطة، والمعقدة.
- **تحقق من الخطط في الكود.** عامل الخطة مدخلًا غير موثوق: ضع سقفًا للطول، ورشّح الأدوات، وأزل التكرار، واحتفظ بخطة افتراضية للمخرج التالف.
- **اعزل سياق العامل.** أعطِ كل عامل مهمته الفرعية والسياق الذي يحتاجه فقط. فالسياق المشترك يغري العمّال بالانجراف إلى أراضي بعضهم.
- **أعد نتائج مكثفة.** ينبغي أن يعيد العمّال اكتشافات مدمجة، لا نصوصًا خامًا، حتى يتسع التركيب في السياق.
- **عالج الفشل الجزئي.** العامل الفاشل يصبح فجوة مذكورة، لا إغفالًا صامتًا.
- **قيّم من طرف إلى طرف ولكل مرحلة.** امنح درجات للخطط (التغطية، والتكرار)، ولتقارير العمّال (الدقة)، وللمخرجات النهائية كلٌّ على حدة؛ وحلقة [المقيِّم والمحسِّن](../المقيِّم-والمحسِّن/) على خطوة التركيب إضافة شائعة.

## استخدامات معروفة

- يستشهد مقال Anthropic «Building effective agents» بمنتجات برمجة تُجري تغييرات معقدة على ملفات متعددة وبمهام بحث تجمع المعلومات من مصادر متعددة وتحللها.
- تستخدم ميزة Research لدى Anthropic وكيلًا قائدًا يخطط ويطلق وكلاء فرعيين للبحث بالتوازي، كما يصف «How we built our multi-agent research system» (2025).
- يستخدم HuggingGPT نموذجًا لغويًا لتخطيط المهام، واختيار نماذج متخصصة من Hugging Face لكلٍّ منها، وتلخيص النتائج.
- توثّق إرشادات Microsoft لتنسيق الوكلاء نمط التنسيق المغناطيسي، الذي يبني فيه وكيل مدير سجل مهام (خطة جارية) ويكيّفه لوكلاء متخصصين.

## أنماط ذات صلة

- [التقسيم والتصويت](../التقسيم-والتصويت/): مهام فرعية متوازية ثابتة؛ استخدمه حين تستطيع كتابة التقسيم.
- [تسلسل المطالبات](../تسلسل-المطالبات/): خطوات تتابعية ثابتة؛ وقد يكون العامل نفسه سلسلة.
- [الوكيل المستقل](../الوكيل-المستقل/): الحلقة المفتوحة النهاية؛ والمنسّق والعمّال قريبه المحدود من فئة سير العمل.
- [نموذج اللغة الكبير المعزَّز](../نموذج-اللغة-الكبير-المعزَّز/): لبنة البناء لكل عامل.
- [المقيِّم والمحسِّن](../المقيِّم-والمحسِّن/): كثيرًا ما يغلّف خطوة التركيب لفحص التغطية والدقة.
- [التوزيع والتجميع](../التوزيع-والتجميع/): نمط المراسلة للتوزيع والتجميع، بمستلمين ثابتين لا مخطَّطين.
- [التنسيق المركزي](../التنسيق-المركزي/): تنسيق مركزي للخدمات عبر سير عمل معرّف مسبقًا.
- [مدير العمليات](../مدير-العمليات/): يوجّه الرسائل عبر خطوات يقررها مكوّن مركزي وقت التشغيل، وهو أقرب نظير كلاسيكي.

## المراجع وقراءات إضافية

- Erik Schluntz وBarry Zhang، «Building effective agents»، Anthropic Engineering، ديسمبر 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Jeremy Hadfield وBarry Zhang وKenneth Lien وFlorian Scholz وJeremy Fox وDaniel Ford، «How we built our multi-agent research system»، Anthropic Engineering، يونيو 2025. <https://www.anthropic.com/engineering/built-multi-agent-research-system>
- Anthropic، مستودع claude-cookbooks على GitHub، مجلد «patterns/agents»، الذي يتضمن مثالًا للمنسّق والعمّال. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Yongliang Shen وآخرون، «HuggingGPT: Solving AI Tasks with ChatGPT and its Friends in Hugging Face»، NeurIPS 2023. <https://arxiv.org/abs/2303.17580>
- Lei Wang وآخرون، «Plan-and-Solve Prompting: Improving Zero-Shot Chain-of-Thought Reasoning by Large Language Models»، ACL 2023. <https://arxiv.org/abs/2305.04091>
- Microsoft، «AI agent orchestration patterns»، Azure Architecture Center. يغطي التنسيق المغناطيسي والمتزامن. <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. انظر «Process Manager» و«Scatter-Gather». <https://www.enterpriseintegrationpatterns.com/>
- Chip Huyen، *AI Engineering: Building Applications with Foundation Models*، O'Reilly Media، 2025.
