---
title: تسلسل المطالبات
slug: تسلسل-المطالبات
category: ai-and-ml
kind: pattern
summary: قسّم مهمة إلى تسلسل ثابت من استدعاءات نموذج اللغة الكبير، يعمل كل استدعاء فيه على مخرج الاستدعاء السابق ويفحص الكود النتيجة بين الخطوات.
aliases:
  - تسلسل المطالبات
  - سلسلة نماذج اللغة الكبيرة
  - خط أنابيب المطالبات
  - سير العمل التتابعي
  - Prompt Chaining
  - LLM Chain
  - Prompt Pipeline
  - Sequential Workflow
tags:
  - llm
  - workflows
  - pipelines
  - decomposition
related:
  - نموذج-اللغة-الكبير-المعزَّز
  - الأنابيب-والمرشحات
  - توجيه-نماذج-اللغة-الكبيرة
  - المنسّق-والعمّال
  - المقيِّم-والمحسِّن
  - المخرجات-المهيكلة
  - الحواجز-الواقية
  - المطالبة-بسلسلة-التفكير
---
# تسلسل المطالبات

## ملخص

يفكك تسلسل المطالبات مهمة إلى سلسلة ثابتة من الخطوات، يعالج كلٌّ منها استدعاء نموذج لغوي خاص بها، ويستهلك كل استدعاء مخرج الذي قبله. وبين الخطوات، يستطيع الكود العادي فحص النتيجة الوسيطة («بوابة») والتوقف، أو إعادة المحاولة، أو التفرع. فتقايض قليلًا من زمن الاستجابة بدقة أعلى، لأن كل استدعاء يؤدي مهمة ضيقة واحدة يجيدها النموذج.

## أسماء أخرى

سلسلة نماذج اللغة الكبيرة (LLM Chain)، وخط أنابيب المطالبات (Prompt Pipeline)، وسير العمل التتابعي (Sequential Workflow). وتسمي إرشادات Microsoft لتنسيق الوكلاء النسخة متعددة الوكلاء «التنسيق التتابعي» (sequential orchestration).

## الغرض

الحصول على نتائج موثوقة في مهمة متعددة الخطوات بإعطاء النموذج مهمة فرعية واحدة محددة النطاق في كل مرة، وبإدراج فحوص برمجية حيث يُفسد خطأ في خطوة مبكرة كل ما يليها.

## المشكلة

يتيح سوقك للبائعين رفع بضع صور وملاحظة تقريبية («كنزة ميرينو زرقاء، مقاس M، لُبست مرتين، شدّ صغير في الكم الأيسر»). وتريد قائمة منتج مكتملة: سمات مهيكلة لمرشحات البحث، وعنوانًا ممتثلًا، ووصفًا ودودًا، ونسخًا بالإنجليزية والإسبانية.

المحاولة الأولى مطالبة كبيرة واحدة: «استخرج السمات، واكتب عنوانًا أقل من 80 حرفًا، واكتب وصفًا يذكر العيوب، واتبع قائمة الكلمات المحظورة لدينا، وأخرج الإنجليزية والإسبانية بصيغة JSON». وتنجح في الغالب. ثم تصل البلاغات. بعض العناوين تتجاوز 80 حرفًا. وبعض الأوصاف تُغفل العيب، وهي مشكلة قانونية للسلع المستعملة. والإسبانية تترجم أحيانًا اسم العلامة التجارية. وحين يسوء شيء لا تستطيع معرفة أي تعليمة أسقطها النموذج، وكل إصلاح للمطالبة يكسر شيئًا آخر.

لا يفشل النموذج لأن المهمة فوق قدرته. بل يفشل لأن استدعاءً واحدًا يتلاعب بعشرات التعليمات، والانتباه الموزع عليها كلها أرق على كلٍّ منها.

## السياق والقوى المؤثرة

- **المطالبات الضيقة أدق.** النموذج المطلوب منه فعل شيء واحد يتبع التعليمات أفضل من المطلوب منه فعل ستة.
- **بعض الخطوات قابلة للفحص بالكود.** حدود الطول، والحقول المطلوبة، والكلمات المحظورة لا تحتاج نموذجًا للتحقق منها.
- **الأخطاء تتراكم.** سمة خاطئة مستخرجة في الخطوة الأولى تسمّم العنوان، والوصف، والترجمة.
- **زمن الاستجابة والكلفة يتراكمان.** كل استدعاء إضافي يضيف رحلة ذهاب وإياب ورموزًا.
- **قابلية التصحيح مهمة.** حين يكون المخرج خاطئًا، تريد أن ترى بالضبط أي خطوة أنتجت الخطأ.
- **الخطوات معروفة مسبقًا.** لهذا النوع من المهام، تستطيع كتابة التسلسل قبل أن ترى المدخل.

## الحل

اكتب المهمة [خط أنابيب](https://en.wikipedia.org/wiki/Pipeline_(software)) من استدعاءات النموذج. لكل خطوة مطالبتها، وأنواع مدخلاتها ومخرجاتها، وحيثما يفيد، بوابة تفحص المخرج قبل تشغيل الخطوة التالية.

المشاركون:

- **الخطوات**: استدعاءات نموذج منفردة، لكلٍّ منها مطالبة مركزة. ويمكن أن تكون الخطوة [نموذج لغة كبيرًا معزَّزًا](../نموذج-اللغة-الكبير-المعزَّز/) بأدواته أو استرجاعه.
- **البوابات**: فحوص حتمية بين الخطوات (التحقق من المخطط، وفحوص الطول، والمحتوى المطلوب). وقد تنجح البوابة، أو تفشل، أو تطلب من الخطوة السابقة المحاولة مجددًا مع تغذية راجعة.
- **مشغّل السلسلة**: الكود الذي ينفّذ الخطوات بالترتيب، ويطبّق البوابات، ويسجّل كل مخرج وسيط، ويعالج الفشل.
- **السياق**: البيانات ذات الأنواع الممررة من خطوة إلى التالية. أبقها صريحة؛ ينبغي ألا تتلقى كل خطوة إلا ما تحتاجه.

التسلسل تحدده أنت، لا يختاره النموذج. وهذا ما يفصل تسلسل المطالبات عن [المنسّق والعمّال](../المنسّق-والعمّال/)، حيث يقرر نموذج المهام الفرعية وقت التشغيل، وعن [توجيه نماذج اللغة الكبيرة](../توجيه-نماذج-اللغة-الكبيرة/)، حيث يختار نموذج أحد عدة مسارات. وقد تحتوي السلسلة موجّهًا خطوةً من خطواتها، لكن السلسلة نفسها خط مستقيم.

يطبّق تسلسل المطالبات أسلوب [الأنابيب والمرشحات](../الأنابيب-والمرشحات/) العام على استدعاءات النموذج. والفرق في ماهية المرشحات: مكونات احتمالية تحتاج مخرجاتها إلى فحص، ولهذا البوابات جزء أصيل من النمط لا فكرة لاحقة.

## البنية

```mermaid
flowchart LR
    In[Seller notes] --> S1[Extract attributes]
    S1 --> G1{Gate: schema valid?}
    G1 -- no --> S1
    G1 -- yes --> S2[Write title and description]
    S2 --> G2{Gate: length, defects, banned words}
    G2 -- no --> S2
    G2 -- yes --> S3[Translate]
    S3 --> Out[Listing]
    G1 -- retries exhausted --> F[Flag for human review]
    G2 -- retries exhausted --> F
```

يستدعي المشغّل خطوة الاستخراج، ويتحقق من النتيجة مقابل مخطط، ويعود مع خطأ التحقق إن فشلت. وتتلقى خطوة كتابة النصوص التسويقية السمات المتحقق منها فقط، وتفحص بوابتها القواعد الصارمة في الكود. وتتلقى خطوة الترجمة نصًا إنجليزيًا مكتملًا. وإن واصلت أي بوابة الفشل بعد بضع محاولات، يذهب البند إلى شخص بدلًا من نشره.

## مثال

يبني المثال قائمة منتج في ثلاث خطوات ببوابتين. كل خطوة دالة صغيرة؛ ويعالج المشغّل إعادات المحاولة ويحتفظ بأثر.

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; json?: boolean }): Promise<string>;
}

interface Attributes {
  category: string;
  brand: string | null;
  color: string;
  size: string | null;
  material: string | null;
  condition: "new" | "like-new" | "good" | "fair";
  defects: string[];
}

interface Copy { title: string; description: string }
interface Listing { attributes: Attributes; en: Copy; es: Copy }

class GateError extends Error {}

type Gate<T> = (value: T) => void; // throws GateError with a message the model can act on

interface TraceEntry { step: string; attempt: number; output: string; error?: string }

async function runStep<T>(
  name: string,
  trace: TraceEntry[],
  call: (feedback: string | null) => Promise<string>,
  parse: (raw: string) => T,
  gate: Gate<T>,
  maxAttempts = 3,
): Promise<T> {
  let feedback: string | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const raw = await call(feedback);
    try {
      const value = parse(raw);
      gate(value);
      trace.push({ step: name, attempt, output: raw });
      return value;
    } catch (error) {
      feedback = error instanceof Error ? error.message : String(error);
      trace.push({ step: name, attempt, output: raw, error: feedback });
    }
  }
  throw new GateError(`Step "${name}" failed after ${maxAttempts} attempts: ${feedback}`);
}

const CONDITIONS = ["new", "like-new", "good", "fair"] as const;
const BANNED = [/\bauthentic\b/i, /\bguaranteed\b/i, /\bbest price\b/i];

const attributesGate: Gate<Attributes> = (a) => {
  if (!a.category || !a.color) throw new GateError("category and color are required");
  if (!CONDITIONS.includes(a.condition)) throw new GateError(`condition must be one of ${CONDITIONS.join(", ")}`);
  if (!Array.isArray(a.defects)) throw new GateError("defects must be an array, possibly empty");
};

const copyGate = (attributes: Attributes): Gate<Copy> => (c) => {
  if (c.title.length > 80) throw new GateError(`title is ${c.title.length} characters; maximum is 80`);
  for (const defect of attributes.defects) {
    const keyword = defect.split(" ").at(-1) ?? defect;
    if (!c.description.toLowerCase().includes(keyword.toLowerCase())) {
      throw new GateError(`description must mention the defect "${defect}"`);
    }
  }
  const banned = BANNED.find((re) => re.test(c.title) || re.test(c.description));
  if (banned) throw new GateError(`remove the phrase matching ${banned}`);
};

const withFeedback = (prompt: string, feedback: string | null) =>
  feedback ? `${prompt}\n\nYour previous answer was rejected: ${feedback}. Fix that and answer again.` : prompt;

export async function buildListing(model: ModelClient, sellerNotes: string): Promise<{ listing: Listing; trace: TraceEntry[] }> {
  const trace: TraceEntry[] = [];

  const attributes = await runStep(
    "extract",
    trace,
    (fb) => model.complete({
      system: "Extract product attributes from seller notes. Reply with JSON only. Use null when unknown.",
      prompt: withFeedback(`Seller notes:\n${sellerNotes}`, fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Attributes,
    attributesGate,
  );

  const en = await runStep(
    "copywrite",
    trace,
    (fb) => model.complete({
      system: "Write a marketplace title (max 80 characters) and a two-paragraph description. Mention every defect plainly. Reply as JSON {title, description}.",
      prompt: withFeedback(`Attributes:\n${JSON.stringify(attributes)}`, fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Copy,
    copyGate(attributes),
  );

  const es = await runStep(
    "translate",
    trace,
    (fb) => model.complete({
      system: "Translate this listing to Latin American Spanish. Keep brand names unchanged. Reply as JSON {title, description}.",
      prompt: withFeedback(JSON.stringify(en), fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Copy,
    (c) => {
      if (c.title.length > 80) throw new GateError("title over 80 characters");
      if (attributes.brand && !c.title.includes(attributes.brand)) throw new GateError(`keep the brand "${attributes.brand}" unchanged`);
    },
  );

  return { listing: { attributes, en, es }, trace };
}
```

استخدامه كود تطبيق عادي. ويصبح فشل البوابة مهمة مراجعة بدلًا من قائمة منتج سيئة.

```typescript
declare const model: ModelClient;
declare function publish(listing: Listing): Promise<void>;
declare function sendToReview(notes: string, reason: string): Promise<void>;

const notes = "Blue Patagonia merino sweater, size M, worn twice, small pull on left sleeve";
try {
  const { listing, trace } = await buildListing(model, notes);
  console.info(`built listing in ${trace.length} model calls`);
  await publish(listing);
} catch (error) {
  if (error instanceof GateError) await sendToReview(notes, error.message);
  else throw error;
}
```

لاحظ أن خطوة كتابة النصوص لا ترى أبدًا ملاحظات البائع الخام، بل السمات المتحقق منها فقط. وهذا العزل متعمد: يمنع النموذج من إعادة إدخال ادعاءات غير متحقق منها، ويعني أن خللًا في الوصف قابل للتتبع دائمًا إما إلى السمات أو إلى مطالبة كتابة النصوص.

## متى تستخدمه

- تتفكك المهمة بنظافة إلى تسلسل معروف ثابت من المهام الفرعية (مخطط، ثم مسودة، ثم تحرير).
- المطالبات أحادية الطلقة تُسقط تعليمات، وكل تعليمة ستكون سهلة بمفردها.
- يمكن فحص النتائج الوسيطة برخص في الكود، فتستطيع التقاط الأخطاء مبكرًا.
- تحتاج تدقيق المخرج أو تصحيحه وتريد أن ترى أين في العملية دخل الخطأ.
- تستفيد خطوات مختلفة من نماذج، أو درجات حرارة، أو أدوات مختلفة (نموذج صغير للاستخراج، ونموذج أقوى للكتابة).

## متى لا تستخدمه

- استدعاء واحد يستوفي أصلًا عتبة الجودة لديك. فالخطوات الإضافية لا تضيف إلا زمن استجابة وكلفة.
- لا يمكن معرفة المهام الفرعية مسبقًا وتعتمد على المدخل. استخدم [المنسّق والعمّال](../المنسّق-والعمّال/).
- المهام الفرعية مستقلة عن بعضها. شغّلها بالتوازي بـ[التقسيم والتصويت](../التقسيم-والتصويت/) بدلًا من التتابع.
- تحتاج الخطوات أخذًا وردًا محكمًا مع تدفق المعلومات في الاتجاهين. فالسلسلة تتدفق إلى الأمام فقط؛ فكّر في حلقة [المقيِّم والمحسِّن](../المقيِّم-والمحسِّن/) أو وكيل.
- زمن الاستجابة التفاعلي حرج ويجب أن تحدث كل خطوة على مسار طلب المستخدم.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لكل استدعاء مهمة ضيقة، وهو ما يحسّن اتباع التعليمات | زمن الاستجابة الكلي مجموع كل الخطوات |
| تلتقط البوابات الأخطاء قبل أن تتراكم | مطالبات أكثر لكتابتها، وإدارة إصداراتها، وتقييمها |
| المخرجات الوسيطة تجعل تحديد مواضع الإخفاقات سهلًا | المعلومات المفقودة في خطوة مبكرة لا يمكن استعادتها لاحقًا |
| تستطيع الخطوات استخدام نماذج وإعدادات مختلفة | الإفراط في التقسيم يزيل سياقًا تحتاجه خطوة لتؤدي عملها جيدًا |
| تدفق التحكم الحتمي سهل الاختبار والتفكير فيه | التسلسل الجامد لا يستطيع التكيف مع المدخلات غير المعتادة |

التوتر المحوري بين التفكيك والسياق. كل تقسيم يجعل خطوة أسهل وأكثر قابلية للفحص، ويضيّق ما تستطيع تلك الخطوة رؤيته. قسّم عند نقاط يكون فيها المخرج الوسيط مخرَجًا طبيعيًا قابلًا للفحص (سمات مهيكلة، أو مخطط، أو مسودة)، ومرّر إلى الأمام كل ما تحتاجه الخطوة التالية حقًا. وإن وجدت نفسك تمرر المدخل الأصلي إلى كل خطوة «احتياطًا»، فقد تكون السلسلة مقسمة في المكان الخاطئ.

## ملاحظات التنفيذ

- **أعطِ الحدود أنواعًا.** استخدم [المخرجات المهيكلة](../المخرجات-المهيكلة/) أو مخططات JSON بين الخطوات حتى تتحقق البوابات من الحقول بدلًا من تحليل النثر.
- **أعد أخطاء البوابة.** إعادة المحاولة مع سبب الرفض المحدد تتقارب أسرع بكثير من إعادة محاولة عمياء.
- **ضع سقفًا لإعادات المحاولة وصعّد.** تحتاج كل بوابة مخرجًا: بديلًا، أو طابور مراجعة بشرية، أو خطأً واضحًا. واقرنها بسياسات [إعادة المحاولة](../إعادة-المحاولة/) لأخطاء النقل، وهي اهتمام منفصل عن إخفاقات البوابات.
- **احتفظ بأثر.** خزّن مطالبة كل خطوة، ومخرجها، وحكم بوابتها. فهو أداتك الأساسية للتصحيح والتقييم.
- **قيّم لكل خطوة.** ابنِ مجموعة اختبار صغيرة لكل خطوة. فالتراجع في الاستخراج ينبغي أن يظهر في تقييم الاستخراج، لا في الدرجات من طرف إلى طرف فقط.
- **لا تخلط بينه وبين سلسلة التفكير.** [المطالبة بسلسلة التفكير](../المطالبة-بسلسلة-التفكير/) تطلب من استدعاء واحد التفكير خطوة بخطوة؛ وتسلسل المطالبات يجري استدعاءات منفصلة بينها كود.
- **انتبه للحقن عبر الخطوات.** مخرج خطوة مدخل للتالية. فإن عالجت خطوة مبكرة نصًا غير موثوق، فعامل مخرجها على أنه غير موثوق أيضًا.

## استخدامات معروفة

- يسرد مقال Anthropic «Building effective agents» تسلسل المطالبات أول أنماط سير العمل، مع أمثلة مثل كتابة نص تسويقي ثم ترجمته، أو كتابة مخطط، وفحصه، ثم كتابة الوثيقة.
- وجدت دراسة «AI Chains» لـWu وTerry وCai (CHI 2022) أن التسلسل حسّن إحساس المستخدمين بالتحكم وقدرتهم على تصحيح سلوك النموذج.
- كان التجريد الجوهري الأصلي في LangChain هو «سلسلة» استدعاءات النموذج، وتوثّق LangGraph، وVercel AI SDK، وSemantic Kernel من Microsoft كلها سير عمل تتابعيًا لنماذج اللغة الكبيرة.
- يعامل DSPy سلسلة استدعاءات النموذج برنامجًا يمكن تحسين مطالباته تلقائيًا.

## أنماط ذات صلة

- [نموذج اللغة الكبير المعزَّز](../نموذج-اللغة-الكبير-المعزَّز/): لبنة البناء المستخدمة لكل خطوة.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): الأسلوب المعماري العام الذي يطبّقه تسلسل المطالبات على استدعاءات النموذج.
- [توجيه نماذج اللغة الكبيرة](../توجيه-نماذج-اللغة-الكبيرة/): يختار مسارًا واحدًا بدلًا من السير في تسلسل ثابت؛ وكثيرًا ما يكون الخطوة الأولى في سلسلة.
- [المنسّق والعمّال](../المنسّق-والعمّال/): استخدمه حين لا يمكن تثبيت الخطوات مسبقًا.
- [التقسيم والتصويت](../التقسيم-والتصويت/): النظير المتوازي للمهام الفرعية المستقلة.
- [المقيِّم والمحسِّن](../المقيِّم-والمحسِّن/): يستبدل بوابة الكود بناقد نموذجي في حلقة حين تكون الجودة ذاتية.
- [المخرجات المهيكلة](../المخرجات-المهيكلة/): تجعل التسليم بين الخطوات ذا أنواع وقابلًا للفحص.
- [الحواجز الواقية](../الحواجز-الواقية/): البوابات شكل خفيف محلي للخطوة من الحواجز الواقية.

## المراجع وقراءات إضافية

- Erik Schluntz وBarry Zhang، «Building effective agents»، Anthropic Engineering، ديسمبر 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic، مستودع claude-cookbooks على GitHub، مجلد «patterns/agents»، الذي يتضمن دفتر سير عمل أساسي يغطي التسلسل. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Tongshuang Wu وMichael Terry وCarrie J. Cai، «AI Chains: Transparent and Controllable Human-AI Interaction by Chaining Large Language Model Prompts»، CHI 2022. <https://arxiv.org/abs/2110.01691>
- Omar Khattab وآخرون، «DSPy: Compiling Declarative Language Model Calls into Self-Improving Pipelines»، 2023. <https://arxiv.org/abs/2310.03714>
- Lei Wang وآخرون، «Plan-and-Solve Prompting: Improving Zero-Shot Chain-of-Thought Reasoning by Large Language Models»، ACL 2023. <https://arxiv.org/abs/2305.04091>
- Microsoft، «AI agent orchestration patterns»، Azure Architecture Center. يغطي التنسيق التتابعي. <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns*، Addison-Wesley، 2003. يصف فصل Pipes and Filters الأسلوب الأساسي. <https://www.enterpriseintegrationpatterns.com/>
- Chip Huyen، *AI Engineering: Building Applications with Foundation Models*، O'Reilly Media، 2025.
