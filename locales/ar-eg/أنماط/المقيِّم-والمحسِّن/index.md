---
title: المقيِّم والمحسِّن
slug: المقيِّم-والمحسِّن
category: ai-and-ml
kind: pattern
summary: ينتج استدعاء نموذج لغة كبير مرشحًا، ويقيّمه آخر مقابل معايير صريحة ويعطي تغذية راجعة، وتتكرر الحلقة حتى يجتاز المرشح أو تنفد الميزانية.
aliases:
  - المقيِّم والمحسِّن
  - المولِّد والناقد
  - التوليد والنقد والتنقيح
  - حلقة الناقد
  - Evaluator-Optimizer
  - Generator-Critic
  - Generate-Critique-Refine
  - Critic Loop
tags:
  - llm
  - workflows
  - evaluation
  - iterative-refinement
  - quality
related:
  - التأمل-الوكيل
  - نموذج-اللغة-الكبير-حَكَمًا
  - تسلسل-المطالبات
  - الحواجز-الواقية
  - المنسّق-والعمّال
  - الإنسان-في-الحلقة
  - إعادة-المحاولة
  - المخرجات-المهيكلة
---
# المقيِّم والمحسِّن

## ملخص

يقرن نمط المقيِّم والمحسِّن دورين في حلقة. ينتج مولِّد (المحسِّن) إجابة مرشحة؛ ويفحصها مقيِّم مقابل معايير صريحة ويعيد حكمًا بتغذية راجعة محددة؛ ويراجع المولِّد مستخدمًا تلك التغذية الراجعة. وتتوقف الحلقة حين يوافق المقيِّم أو تُبلغ ميزانية التكرارات. وينجح حين تستطيع وصف شكل «الجيد» أسهل من إنتاجه في طلقة واحدة.

## أسماء أخرى

المولِّد والناقد (Generator-Critic)، والتوليد والنقد والتنقيح (Generate-Critique-Refine)، وحلقة الناقد (Critic Loop). وحين ينقد النموذج نفسه مخرجه دون دور مقيِّم منفصل، تُسمى التقنية عادةً التنقيح الذاتي أو [التأمل](../التأمل-الوكيل/).

## الغرض

رفع جودة المخرجات في مهام ذات معايير واضحة قابلة للفحص بتحويل التوليد أحادي الطلقة إلى حلقة مراجعة قصيرة تقودها التغذية الراجعة، كما يحسّن الكاتب مسودة بعد ملاحظات المحرر.

## المشكلة

يُشحن منتجك بإحدى عشرة لغة. ومع كل إصدار، تحتاج بضع مئات من سلاسل الواجهة وملاحظات الإصدار الجديدة إلى ترجمة إلى الألمانية. ويعطي استدعاء نموذج واحد ترجمات لائقة، لكن قائدة التوطين تواصل إيجاد الفئات نفسها من المشكلات: تسلل صيغة «du» غير الرسمية حيث يستخدم المنتج «Sie» الرسمية، وترجمة مصطلحات المسرد بشكل غير متسق («workspace» بـ«Arbeitsbereich» في سلسلة و«Workspace» في أخرى)، وإسقاط عناصر نائبة مثل `{count}` أو تغييرها، وتسميات أزرار تفيض لأن الألمانية طويلة.

طلب كل هذا في مطالبة واحدة يساعد قليلًا. فما زال النموذج يفوّت بعض القواعد في بعض السلاسل، ولا أحد يعرف أيها حتى يقرأ مراجع كل سطر. وتلاحظ القائدة أنها حين تشير إلى مشكلة محددة («هذه تستخدم du؛ وأسلوبنا Sie»)، يصلحها النموذج بموثوقية في المحاولة التالية. فالنموذج يستطيع إصلاح ما لا يستطيع إتقانه باتساق من المرة الأولى.

## السياق والقوى المؤثرة

- **المعايير صريحة.** أدلة الأسلوب، والمسارد، وحدود الطول، وقواعد العناصر النائبة يمكن كتابتها وفحصها.
- **التغذية الراجعة تساعد بشكل قابل للقياس.** يتحسن النموذج حين يُخبر تحديدًا بما هو خطأ، وهذا الشرط الذي يجعل الحلقة جديرة.
- **بعض الفحوص حتمية، وغيرها يحتاج حكمًا.** الحفاظ على العناصر النائبة تعبير نمطي؛ والنبرة الطبيعية ليست كذلك.
- **كل جولة تكلف.** كل تكرار يضيف استدعاءي نموذج وزمن استجابة.
- **قد يخطئ المقيِّمون.** المقيِّم المتساهل يوافق على مخرج سيئ؛ والقاسي لا يوافق على شيء أبدًا، والمنحاز يكافئ الصفات الخطأ.
- **قد تتذبذب الحلقات.** إصلاح مشكلة قد يعيد إدخال أخرى، فالمرشحون اللاحقون ليسوا دائمًا أفضل.

## الحل

افصل الدورين وأعطِ المقيِّم سلّم تقييم (rubric).

المشاركون:

- **المولِّد (المحسِّن)**: استدعاء نموذج لغة كبير ينتج مرشحًا من المهمة، وفي الجولات اللاحقة، من المرشح السابق وتغذية المقيِّم الراجعة.
- **المقيِّم**: استدعاء نموذج لغة كبير (وكود حتمي، حيثما أمكن) يمنح المرشح درجات مقابل معايير مسماة ويعيد حكم نجاح أو فشل مع تغذية راجعة قابلة للتنفيذ. واستخدام نموذج لغة كبير مقيِّمًا هو تقنية [نموذج اللغة الكبير حَكَمًا](../نموذج-اللغة-الكبير-حَكَمًا/) مطبقة داخل حلقة.
- **سلّم التقييم**: المعايير الصريحة، ومثاليًا مع أمثلة للنجاح والفشل. وهذا أهم مخرَج في النمط.
- **متحكم الحلقة**: كود يشغّل الجولات، ويفرض ميزانية التكرارات، ويتتبع أفضل مرشح حتى الآن، ويقرر ما يعيده حين تنفد الميزانية.

ضع الفحوص الحتمية الرخيصة أولًا. فإن كان العنصر النائب مفقودًا، فلا سبب لإنفاق استدعاء نموذج على الحكم على النبرة؛ فحص الكود ينتج تغذية راجعة دقيقة مجانًا. واستخدم المقيِّم النموذجي للمعايير التي تحتاج حكمًا.

كيف يختلف عن جيرانه:

- عن [التأمل](../التأمل-الوكيل/): يعني التأمل عادةً نموذجًا ينقد عمله، كثيرًا في السياق نفسه. والمقيِّم والمحسِّن يعطي المقيِّم مطالبة متمايزة، وسلّم تقييم، وأحيانًا نموذجًا مختلفًا، وهو ما يقلل الميل إلى الموافقة على المخرج الذاتي.
- عن [الحواجز الواقية](../الحواجز-الواقية/): تحجب الحواجز الواقية المخرج المخالف للسياسة أو ترشّحه. والمقيِّم يعيد تغذية راجعة الغرض منها تحسين المرشح التالي.
- عن [إعادة المحاولة](../إعادة-المحاولة/): تكرر إعادة المحاولة الطلب نفسه بعد فشل عابر. وهنا تحمل كل جولة معلومات جديدة.
- عن بوابة [تسلسل المطالبات](../تسلسل-المطالبات/): البوابة عادةً فحص كود؛ والمقيِّم يستطيع الحكم على صفات لا يستطيع الكود قياسها.

الحلقة شكل من [تسلق التلال](https://en.wikipedia.org/wiki/Hill_climbing) موجَّه بتغذية راجعة لغوية، وتشاركه ضعفه: تتحسن محليًا وقد تتعثر أو تتيه. والجولات المحدودة وتتبع الأفضل حتى الآن ليسا إضافات اختيارية.

## البنية

```mermaid
flowchart LR
    T[Task + rubric] --> G[Generator]
    G --> C[Candidate]
    C --> D{Deterministic checks}
    D -- fail --> FB[Feedback]
    D -- pass --> E{LLM evaluator}
    E -- fail --> FB
    FB --> G
    E -- pass --> Out[Accepted output]
    FB -. budget exhausted .-> Best[Best candidate + issues for human review]
```

ينتج المولِّد مرشحًا. وتعمل فحوص الكود أولًا؛ فإن نجحت، يمنح المقيِّم النموذجي المرشح درجات مقابل سلّم التقييم. ويصبح أي فشل تغذية راجعة محددة لجولة التوليد التالية. ويتذكر المتحكم المرشح صاحب أعلى درجة، وحين تنفد الميزانية يعيد ذلك المرشح مع المشكلات غير المحلولة، فيستطيع شخص إنهاء العمل.

## مثال

تترجم الحلقة أدناه سلاسل الواجهة إلى الألمانية. يفحص الكود العناصر النائبة والطول؛ ويقيّم النموذج الرسمية، واستخدام المسرد، والدقة.

```typescript
interface ModelClient {
  complete(req: { model: string; system: string; prompt: string; json?: boolean; temperature?: number }): Promise<string>;
}

interface UiString { key: string; source: string; maxLength: number }
interface Verdict { pass: boolean; score: number; issues: string[] }
interface Outcome { key: string; text: string; accepted: boolean; rounds: number; issues: string[] }

const GLOSSARY: Record<string, string> = { workspace: "Arbeitsbereich", invoice: "Rechnung", "sign in": "anmelden" };

const RUBRIC = [
  "1. Formal address: use Sie, never du.",
  "2. Glossary terms must use exactly the given German term.",
  "3. Meaning must match the source; no additions or omissions.",
  "4. Natural, idiomatic German for a software interface.",
].join("\n");

function checkMechanics(s: UiString, text: string): string[] {
  const issues: string[] = [];
  const placeholders = s.source.match(/\{\w+\}/g) ?? [];
  for (const p of placeholders) if (!text.includes(p)) issues.push(`Placeholder ${p} must appear unchanged.`);
  if (text.length > s.maxLength) issues.push(`Text is ${text.length} characters; limit is ${s.maxLength}. Shorten it.`);
  return issues;
}

export class TranslationLoop {
  constructor(private readonly model: ModelClient, private readonly maxRounds = 3) {}

  private async generate(s: UiString, previous?: { text: string; issues: string[] }): Promise<string> {
    const glossary = Object.entries(GLOSSARY).map(([en, de]) => `${en} = ${de}`).join("; ");
    const prompt = previous
      ? `Source: ${s.source}\nYour previous translation: ${previous.text}\nFix these issues:\n- ${previous.issues.join("\n- ")}`
      : `Source: ${s.source}`;
    const raw = await this.model.complete({
      model: "writer",
      system: `Translate English UI text to German. Rules:\n${RUBRIC}\nGlossary: ${glossary}\nMax ${s.maxLength} characters. Reply with the translation only.`,
      prompt,
      temperature: 0.3,
    });
    return raw.trim();
  }

  private async evaluate(s: UiString, text: string): Promise<Verdict> {
    const mechanical = checkMechanics(s, text);
    if (mechanical.length > 0) return { pass: false, score: 0, issues: mechanical };

    const raw = await this.model.complete({
      model: "reviewer",
      system: [
        "You review German UI translations against this rubric:",
        RUBRIC,
        `Glossary: ${JSON.stringify(GLOSSARY)}`,
        "Be strict but specific. Each issue must say what to change.",
        'Reply as JSON {"score": 0-10, "issues": string[]}. An empty issues list means it passes.',
      ].join("\n"),
      prompt: `Source: ${s.source}\nTranslation: ${text}`,
      json: true,
      temperature: 0,
    });
    try {
      const v = JSON.parse(raw) as { score?: number; issues?: string[] };
      const issues = Array.isArray(v.issues) ? v.issues : ["Evaluator returned no issue list."];
      const score = typeof v.score === "number" ? v.score : 0;
      return { pass: issues.length === 0 && score >= 8, score, issues };
    } catch {
      return { pass: false, score: 0, issues: ["Evaluator output was not valid JSON."] };
    }
  }

  async translate(s: UiString): Promise<Outcome> {
    let best = { text: "", score: -1, issues: [] as string[] };
    let previous: { text: string; issues: string[] } | undefined;

    for (let round = 1; round <= this.maxRounds; round++) {
      const text = await this.generate(s, previous);
      const verdict = await this.evaluate(s, text);
      if (verdict.score > best.score) best = { text, score: verdict.score, issues: verdict.issues };
      if (verdict.pass) return { key: s.key, text, accepted: true, rounds: round, issues: [] };
      previous = { text, issues: verdict.issues };
    }
    return { key: s.key, text: best.text, accepted: false, rounds: this.maxRounds, issues: best.issues };
  }
}
```

تشغيله على دفعة، مع توجيه السلاسل غير المقبولة إلى مترجم بشري مع ملاحظات المقيِّم:

```typescript
declare const model: ModelClient;
declare function saveTranslation(key: string, locale: string, text: string): Promise<void>;
declare function queueForTranslator(outcome: Outcome): Promise<void>;

const strings: UiString[] = [
  { key: "billing.invoice_ready", source: "Your invoice for {month} is ready to download.", maxLength: 70 },
  { key: "workspace.invite", source: "Invite people to your workspace", maxLength: 40 },
  { key: "auth.signin_prompt", source: "Sign in to continue", maxLength: 30 },
];

const loop = new TranslationLoop(model, 3);
for (const s of strings) {
  const outcome = await loop.translate(s);
  if (outcome.accepted) await saveTranslation(outcome.key, "de-DE", outcome.text);
  else await queueForTranslator(outcome);
  console.info(`${outcome.key}: ${outcome.accepted ? "accepted" : "needs review"} after ${outcome.rounds} round(s)`);
}
```

خياران في الكود هما الأهم. يعمل المقيِّم عند درجة حرارة صفر بمطالبة مختلفة (وهنا باسم نموذج مختلف) عن المولِّد، وهو ما يجعل أحكامه أكثر اتساقًا وأقل مدحًا للذات. وتعيد الحلقة أفضل مرشح، لا الأخير، لأن الجولة الثالثة غير مضمون أن تتفوق على الثانية.

## متى تستخدمه

- لديك معايير تقييم واضحة (دليل أسلوب، أو سلّم تقييم، أو اختبارات، أو مسرد) يستطيع نموذج أو كود تطبيقها.
- التغذية الراجعة البشرية على مسودة تحسّن النتيجة بشكل مثبت، ويستطيع نموذج إعطاء تغذية راجعة مماثلة.
- جودة المحاولة الأولى قريبة لكنها غير موثوقة، وكلفة بضعة استدعاءات إضافية صغيرة مقارنة بكلفة الأخطاء.
- يمكن فحص بعض المعايير حتميًا (العناصر النائبة، والطول، والترجمة البرمجية، ونجاح الاختبارات)، فتعطي الحلقة تغذية راجعة دقيقة رخيصة.
- مجالات نموذجية: الترجمة الدقيقة الفروق، والكتابة وفق دليل أسلوب صارم، والكود الذي يجب أن يجتاز الاختبارات، ومهام البحث حيث يقرر المقيِّم هل يلزم مزيد من البحث.

## متى لا تستخدمه

- لا تستطيع التعبير عما يعنيه «أفضل». فالمقيِّم الغامض ينتج تغذية راجعة غامضة وانجرافًا عشوائيًا.
- المقيِّم ليس أفضل في الحكم من المولِّد في الإنتاج؛ وستوافق على الأخطاء نفسها التي كنت سترتكبها.
- فحص حتمي وحده يكفي. استخدم بوابة [تسلسل المطالبات](../تسلسل-المطالبات/) مع إعادات المحاولة؛ فلا تحتاج نموذجًا للحكم على تعبير نمطي.
- زمن الاستجابة حرج والمسودة الأولى جيدة بما يكفي عادةً.
- يذهب المخرج مباشرة إلى إجراء لا رجعة فيه. فالمقيِّم يقلل الأخطاء؛ ولا يحل محل موافقة [الإنسان في الحلقة](../الإنسان-في-الحلقة/) للقرارات عالية المخاطر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يلتقط ويصلح أخطاء تفوّتها المحاولة الواحدة | كل جولة تضيف كلفة استدعاءين وزمن استجابتهما |
| التغذية الراجعة محددة، فتتقارب المراجعات بسرعة حين تكون المعايير واضحة | انحياز المقيِّم وتساهله يحدان من الجودة القابلة للتحقيق |
| تأتي المشكلات غير المحلولة مع شرح للمراجعين البشر | قد تتذبذب الحلقات أو تتعثر دون تحسن |
| يمزج فحوص الكود الرخيصة مع حكم النموذج | تصميم سلّم التقييم ومعايرة المقيِّم يتطلبان جهدًا حقيقيًا |
| درجات المقيِّم تعمل أيضًا قياسات للجودة | قد يتعلم المولِّد إرضاء المقيِّم بدلًا من المستخدم |

التوتر المحوري بين صرامة المقيِّم وتقارب الحلقة. المقيِّم الصارم يرفع الجودة لكنه يوافق أقل، فينفق جولات أكثر ويرسل بنودًا أكثر إلى الناس؛ والمتساهل يتقارب بسرعة ويمرر الأخطاء. عايره كما تعاير أي مصنِّف: اجمع أمثلة موسومة بشريًا، وقِس كم مرة يتفق المقيِّم مع الناس، واضبط سلّم التقييم والعتبة حتى يصبح الخلاف مقبولًا. وتُظهر الأبحاث على الحكّام من نماذج اللغة الكبيرة انحيازات قابلة للقياس، مثل تفضيل الإجابات الأطول أو أسلوب الحَكَم نفسه، فافحصها صراحة بدلًا من افتراض حياد المقيِّم.

## ملاحظات التنفيذ

- **سلّم التقييم أولًا.** اكتب المعايير عبارات مرقمة قابلة للاختبار، وشاركها مع الدورين، وضمّن أمثلة للنجاح والفشل.
- **فحوص الكود قبل فحوص النموذج.** ترجم برمجيًا، وشغّل الاختبارات، وتحقق من المخططات، وعدّ الحروف قبل الدفع مقابل الحكم.
- **اجعل التغذية الراجعة قابلة للتنفيذ.** اطلب من المقيِّم مشكلات مصاغة تغييرات («استخدم Sie بدلًا من du»)، لا درجات فقط.
- **احتفظ بالأفضل، لا الأخير.** تتبع الدرجات لكل جولة وأعد المرشح صاحب أعلى درجة عند نفاد الميزانية.
- **حدّ كل شيء.** ضع سقفًا للجولات (من اثنتين إلى أربع عادةً) ومجموع الرموز. وتوقف مبكرًا إن توقفت الدرجة عن التحسن.
- **افصل المقيِّم.** مطالبة مختلفة، ودرجة حرارة صفر، وإن أمكن نموذج مختلف، حتى لا يوافق ببساطة على أسلوبه. شارك سلّم التقييم مع المولِّد، لكن أبقِ عتبة نجاح المقيِّم في الكود.
- **استخدم أحكامًا مهيكلة.** [المخرجات المهيكلة](../المخرجات-المهيكلة/) تبقي الأحكام قابلة للتحليل وتجعل منح الدرجات قابلًا للتدقيق.
- **قيّم المقيِّم.** اسحب دوريًا عينات من المخرجات المقبولة والمرفوضة للمراجعة البشرية، وتتبع الاتفاق عبر الوقت.

## استخدامات معروفة

- يعطي مقال Anthropic «Building effective agents» الترجمة الأدبية ومهام البحث المعقدة، حيث يقرر مقيِّم هل تلزم عمليات بحث إضافية، أمثلةً على سير عمل المقيِّم والمحسِّن.
- أظهر Self-Refine (Madaan وآخرون، 2023) أن تكرار التوليد، والتغذية الراجعة، والتنقيح بالنموذج نفسه حسّن النتائج عبر مهام مثل الرد الحواري وتحسين الكود.
- يجعل Reflexion (Shinn وآخرون، 2023) الوكلاء يخزنون التغذية الراجعة اللفظية من المحاولات الفاشلة ويستخدمونها في المحاولة التالية، فيحسّن النتائج في معايير البرمجة واتخاذ القرار.
- تدور أدوات توليد الكود عادةً على أخطاء المترجم والاختبارات الفاشلة، أي مقيِّم حتمي يقود الدورة نفسها.

## أنماط ذات صلة

- [التأمل](../التأمل-الوكيل/): نسخة النقد الذاتي، حيث يقيّم المولِّد مخرجه بنفسه.
- [نموذج اللغة الكبير حَكَمًا](../نموذج-اللغة-الكبير-حَكَمًا/): تقنية التقييم التي يشغّلها هذا النمط داخل حلقة؛ ويغطي أيضًا انحيازات المقيِّمين.
- [تسلسل المطالبات](../تسلسل-المطالبات/): يستخدم بوابات كود بين خطوات ثابتة؛ والمقيِّم والمحسِّن يستبدل البوابة أو يمددها بحكم النموذج.
- [الحواجز الواقية](../الحواجز-الواقية/): تحجب مخالفات السياسة بدلًا من تحسين المخرج.
- [المنسّق والعمّال](../المنسّق-والعمّال/): كثيرًا ما يغلّف خطوة التركيب لديه في حلقة مقيِّم.
- [الإنسان في الحلقة](../الإنسان-في-الحلقة/): مسار التصعيد حين لا تستطيع الحلقة التقارب.
- [إعادة المحاولة](../إعادة-المحاولة/): تكرر طلبًا مطابقًا؛ والمقيِّم والمحسِّن يكرر مع تغذية راجعة جديدة.
- [المخرجات المهيكلة](../المخرجات-المهيكلة/): تبقي الأحكام قابلة للقراءة آليًا.

## المراجع وقراءات إضافية

- Erik Schluntz وBarry Zhang، «Building effective agents»، Anthropic Engineering، ديسمبر 2024. <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic، مستودع claude-cookbooks على GitHub، مجلد «patterns/agents»، الذي يتضمن مثالًا للمقيِّم والمحسِّن. <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Aman Madaan وآخرون، «Self-Refine: Iterative Refinement with Self-Feedback»، NeurIPS 2023. <https://arxiv.org/abs/2303.17651>
- Noah Shinn وآخرون، «Reflexion: Language Agents with Verbal Reinforcement Learning»، NeurIPS 2023. <https://arxiv.org/abs/2303.11366>
- Lianmin Zheng وآخرون، «Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena»، NeurIPS 2023 Datasets and Benchmarks. يوثّق انحيازات الموضع، والإسهاب، وتعزيز الذات لدى الحكّام من نماذج اللغة الكبيرة. <https://arxiv.org/abs/2306.05685>
- Yilun Du وآخرون، «Improving Factuality and Reasoning in Language Models through Multiagent Debate»، 2023. <https://arxiv.org/abs/2305.14325>
- Chip Huyen، *AI Engineering: Building Applications with Foundation Models*، O'Reilly Media، 2025. يغطي التقييم بالذكاء الاصطناعي حَكَمًا.
- Wikipedia، «Hill climbing». <https://en.wikipedia.org/wiki/Hill_climbing>
