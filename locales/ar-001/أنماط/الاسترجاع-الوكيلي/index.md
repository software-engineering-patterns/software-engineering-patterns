---
title: الاسترجاع الوكيلي
slug: الاسترجاع-الوكيلي
category: ai-and-ml
kind: pattern
summary: دع نموذجًا لغويًا يقود الاسترجاع بنفسه، مقررًا هل يبحث، وأي المصادر والاستعلامات يستخدم، وهل تكفي النتائج، ومتى يبحث مجددًا.
aliases:
  - الاسترجاع الوكيلي
  - RAG الوكيلي
  - الاسترجاع التكراري
  - الاسترجاع النشط
  - Agentic Retrieval
  - Agentic RAG
  - Iterative Retrieval
  - Active Retrieval
tags:
  - llm
  - retrieval
  - agents
  - search
related:
  - التوليد-المعزَّز-بالاسترجاع
  - الوكيل-المستقل
  - react
  - استخدام-الأدوات
  - التأمل-الوكيل
  - توجيه-نماذج-اللغة-الكبيرة
  - إدارة-نافذة-السياق
---
# الاسترجاع الوكيلي

## ملخص

يضع الاسترجاع الوكيلي [نموذج لغة كبيرًا](https://en.wikipedia.org/wiki/Large_language_model) (LLM) مسؤولًا عن عملية البحث. فبدلًا من تمريرة واحدة ثابتة «ضمّن السؤال، واجلب أعلى المقاطع، وأجب»، يفكك النموذج السؤال إلى استعلامات فرعية، ويختار أي المصادر يبحث فيها، ويحكم هل تجيب النتائج فعلًا عن السؤال، ويبحث مجددًا باستعلامات أفضل حين لا تجيب. ويقايض زمن استجابة وكلفة إضافيين بإجابات عن أسئلة لا يستطيع بحث واحد معالجتها.

## أسماء أخرى

RAG الوكيلي (Agentic RAG)، والاسترجاع التكراري (iterative retrieval)، والاسترجاع النشط (active retrieval). وتشمل نسخ البحث العلمي Self-RAG، وCorrective RAG، وFLARE، وIRCoT، كلٌّ منها سياسة مختلفة لمتى وكيف يُسترجع.

## الغرض

الإجابة عن الأسئلة المعقدة، أو متعددة الأجزاء، أو المصاغة بغموض من مدوّنات كبيرة أو غير متجانسة بترك النموذج يخطط استرجاعه، وينقده، ويكرره حتى يملك أدلة كافية، ضمن ميزانية.

## المشكلة

تحتفظ مؤسسة هندسية بملاحظات الإصدار، وتقارير الحوادث، وتحليلات ما بعد الحوادث، ودلائل التشغيل في ثلاثة أنظمة مختلفة. ويسأل مهندس مناوب المساعد الداخلي: «تضاعف زمن الاستجابة p99 للدفع بعد الإصدار 3.14. هل حدث هذا من قبل، وما الذي أصلحه؟».

يضمّن خط أنابيب [التوليد المعزَّز بالاسترجاع](../التوليد-المعزَّز-بالاسترجاع/) الكلاسيكي تلك الجملة كاملة ويسحب أعلى ستة أجزاء. فيحصل على ملاحظات إصدار 3.14 ودليل تشغيل عام عن لوحات زمن الاستجابة. ولا يحصل على تحليل ما بعد الحادث قبل ثمانية أشهر، لأن تلك الوثيقة لا تذكر «3.14» أبدًا؛ بل تتحدث عن تغيير في مجمّع الاتصالات في عميل المدفوعات شُحن في 3.6. وإيجادها يتطلب قفزتين: أولًا تعلّم من ملاحظات إصدار 3.14 أن عميل المدفوعات رُقّي مجددًا، ثم ابحث في تاريخ الحوادث عن «payments client connection pool latency». والمسترجِع أحادي الطلقة لا يستطيع القفزة الثانية لأنه لا يعرف عنها حتى يقرأ نتيجة الأولى.

والأسوأ أن خط الأنابيب يجيب على أي حال. فبستة أجزاء مترابطة بشكل فضفاض في السياق، ينتج النموذج إجابة واثقة عامة عن فحص لوحات المعلومات والتراجع.

## السياق والقوى المؤثرة

- **بعض الأسئلة متعددة القفزات.** استعلام الخطوة الثانية يعتمد على ما وجدته الخطوة الأولى.
- **تُصاغ الأسئلة بشكل مختلف عن الوثائق.** يسأل المستخدمون عن الأعراض؛ وتصف الوثائق الأسباب.
- **المعرفة موزعة عبر مصادر** بواجهات بحث مختلفة: فهرس متجهات، ونظام تذاكر، وبحث في الكود.
- **المقاطع المسترجعة غير ذات صلة كثيرًا.** أعلى k يعيد دائمًا k نتيجة، سواء كان أيٌّ منها جيدًا أم لا.
- **معظم الأسئلة بسيطة.** دفع ثمن حلقة تكرارية لكل سؤال يهدر المال والوقت.
- **ميزانيات زمن الاستجابة حقيقية.** محادثة الدعم تستطيع الانتظار بضع ثوانٍ؛ وصندوق الإكمال التلقائي لا يستطيع.

## الحل

أعطِ النموذج الاسترجاع مجموعةَ إجراءات، وغلّفه في حلقة بخطوات حكم صريحة:

1. **قرر هل تسترجع.** بعض الأسئلة لا تحتاج بحثًا على الإطلاق؛ ويدرّب Self-RAG النموذج على اتخاذ هذا القرار صراحة.
2. **خطّط الاستعلامات.** فكّك السؤال إلى أسئلة فرعية واكتب استعلامات موجهة لكلٍّ منها، باختيار مصدر لكل استعلام ([توجيه نماذج اللغة الكبيرة](../توجيه-نماذج-اللغة-الكبيرة/) مطبقًا على الفهارس).
3. **استرجع** من المصادر المختارة، بالتوازي حيث تكون الاستعلامات مستقلة.
4. **قيّم الأدلة.** اجعل النموذج (أو مصنِّفًا أرخص) يحكم على كل مقطع بأنه ذو صلة أو لا، ويحكم هل تجيب الأدلة المجمّعة عن السؤال.
5. **كرّر أو توقف.** إن كانت الأدلة غير كافية، اكتب استعلامات جديدة مسترشدًا بما وُجد وما هو مفقود. وتوقف حين تكفي الأدلة أو تنفد الميزانية.
6. **أجب من الأدلة**، مستشهدًا بالمقاطع، وقل ما لم يمكن إيجاده.

المشاركون:

- **المخطِّط**: يحوّل السؤال والأدلة حتى الآن إلى المجموعة التالية من الاستعلامات.
- **المسترجِعات**: أدوات بحث على كل مصدر (متجهات، أو كلمات مفتاحية، أو مهيكل).
- **المقيِّم**: يرشّح المقاطع ويقرر هل الأدلة كافية. ويستخدم Corrective RAG (CRAG) هنا مقيِّمًا خفيفًا منفصلًا.
- **مخزن الأدلة**: المقاطع ذات الصلة الخالية من التكرار المجمّعة عبر الجولات.
- **المولِّد**: يكتب الإجابة النهائية الموثقة بالاستشهادات من مخزن الأدلة.
- **المتحكم**: الحلقة، وميزانيتها، وقاعدة توقفها.

تستطيع بناء هذا بطريقتين. *سيرَ عمل مضبوطًا*، يثبّت كودك المراحل (التخطيط، والاسترجاع، والتقييم، والقرار) ويملأ النموذج كلًّا منها؛ وهذا قابل للتنبؤ وسهل التقييم. أو *وكيلًا مستخدمًا للأدوات*، تكشف أدوات البحث لـ[وكيل مستقل](../الوكيل-المستقل/) وتتركه يستدعيها بحرية، عادةً في حلقة [ReAct](../react/)؛ وهذا أكثر مرونة وأقل قابلية للتنبؤ. ويستخدم المثال الشكل المضبوط.

## البنية

```mermaid
flowchart TD
    Q[Question] --> Plan[Plan sub-queries and sources]
    Plan --> Ret[Retrieve in parallel]
    Ret --> Grade[Grade passages, keep relevant]
    Grade --> Ev[(Evidence)]
    Ev --> Suff{Enough to answer?}
    Suff -->|no, budget left| Plan
    Suff -->|yes| Gen[Generate cited answer]
    Suff -->|no, budget spent| Partial[Answer with stated gaps]
```

تعيد كل جولة الأدلة المجمّعة حتى الآن إلى التخطيط، فتستطيع الاستعلامات اللاحقة استخدام الأسماء، والإصدارات، والمصطلحات المكتشفة سابقًا. وفحص الكفاية قلب النمط: هو ما يتيح للنظام أخذ قفزة ثانية حين يلزم والتوقف بعد واحدة حين لا يلزم.

## مثال

حلقة استرجاع وكيلي مضبوطة على ثلاثة مصادر هندسية. يعيد النموذج JSON مهيكلًا للتخطيط والتقييم؛ ويملك الكود الحلقة والميزانية.

```typescript
type Source = "release_notes" | "incidents" | "runbooks";

interface Passage { id: string; source: Source; title: string; url: string; text: string }
interface Retriever { search(query: string, k: number): Promise<Passage[]> }

interface Llm {
  json<T>(system: string, user: string, schemaHint: string): Promise<T>;
  text(system: string, user: string): Promise<string>;
}

interface Plan { queries: { source: Source; query: string }[] }
interface Grade { relevantIds: string[]; sufficient: boolean; missing: string }

export interface ResearchAnswer {
  answer: string;
  citations: Passage[];
  rounds: number;
  complete: boolean;
}

export class AgenticRetriever {
  constructor(
    private readonly llm: Llm,
    private readonly retrievers: Record<Source, Retriever>,
    private readonly maxRounds = 3,
    private readonly maxQueriesPerRound = 4,
  ) {}

  async ask(question: string): Promise<ResearchAnswer> {
    const evidence = new Map<string, Passage>();
    const tried = new Set<string>();
    let missing = "everything";
    let sufficient = false;
    let round = 0;

    while (round < this.maxRounds && !sufficient) {
      round++;
      const plan = await this.llm.json<Plan>(
        "You plan searches over an engineering knowledge base. Sources: release_notes (what shipped in each version), " +
          "incidents (incident reports and postmortems), runbooks (operational procedures). " +
          "Write short keyword-rich queries. Use names and versions found in the evidence. Do not repeat earlier queries.",
        `Question: ${question}\nStill missing: ${missing}\nEarlier queries: ${[...tried].join(" | ") || "none"}\n` +
          `Evidence so far:\n${this.render(evidence)}`,
        '{"queries":[{"source":"incidents","query":"..."}]}',
      );

      const fresh = plan.queries
        .filter((q) => !tried.has(`${q.source}:${q.query}`))
        .slice(0, this.maxQueriesPerRound);
      if (fresh.length === 0) break; // the planner has run out of ideas
      fresh.forEach((q) => tried.add(`${q.source}:${q.query}`));

      const results = (await Promise.all(fresh.map((q) => this.retrievers[q.source].search(q.query, 5)))).flat();
      const candidates = results.filter((p) => !evidence.has(p.id));

      const grade = await this.llm.json<Grade>(
        "You judge search results. Keep only passages that help answer the question. " +
          "Then decide whether the kept evidence plus earlier evidence is sufficient for a specific, sourced answer.",
        `Question: ${question}\nEarlier evidence:\n${this.render(evidence)}\nNew candidates:\n` +
          candidates.map((p) => `<${p.id}> ${p.title}\n${p.text.slice(0, 800)}`).join("\n\n"),
        '{"relevantIds":["..."],"sufficient":false,"missing":"what is still unknown"}',
      );

      const keep = new Set(grade.relevantIds);
      for (const p of candidates) if (keep.has(p.id)) evidence.set(p.id, p);
      sufficient = grade.sufficient && evidence.size > 0;
      missing = grade.missing;
    }

    const citations = [...evidence.values()];
    const answer = await this.llm.text(
      "Answer for an on-call engineer using only the evidence. Cite passages like <id>. " +
        (sufficient ? "" : "The evidence is incomplete: state clearly what you could not confirm."),
      `Question: ${question}\nEvidence:\n${this.render(evidence)}`,
    );
    return { answer, citations, rounds: round, complete: sufficient };
  }

  private render(evidence: Map<string, Passage>): string {
    if (evidence.size === 0) return "(none)";
    return [...evidence.values()].map((p) => `<${p.id}> [${p.source}] ${p.title}\n${p.text.slice(0, 1_200)}`).join("\n\n");
  }
}
```

استخدامه:

```typescript
declare const llm: Llm;
declare const releaseNotesIndex: Retriever;
declare const incidentIndex: Retriever;
declare const runbookIndex: Retriever;

const researcher = new AgenticRetriever(llm, {
  release_notes: releaseNotesIndex,
  incidents: incidentIndex,
  runbooks: runbookIndex,
});

const result = await researcher.ask("Checkout p99 latency doubled after release 3.14. Has this happened before, and what fixed it?");
console.log(`${result.complete ? "Answer" : "Partial answer"} after ${result.rounds} round(s):\n${result.answer}`);
result.citations.forEach((c) => console.log(`  <${c.id}> ${c.title} ${c.url}`));
```

في الجولة الأولى يبحث المخطِّط في ملاحظات الإصدار عن «3.14» وفي الحوادث عن «checkout latency». ويحتفظ المقيِّم بملاحظات 3.14، التي تذكر ترقية عميل المدفوعات، ويبلّغ أن التاريخ ما زال مفقودًا. وفي الجولة الثانية يبحث المخطِّط، الذي صار يعرف عن عميل المدفوعات، في الحوادث عن «payments client connection pool latency» فيجد تحليل ما بعد الحادث القديم. ويعلن المقيِّم كفاية الأدلة وتنتهي الحلقة بإجابة تستشهد بالوثيقتين.

## متى تستخدمه

- تحتاج الأسئلة كثيرًا أكثر من قفزة، حيث تعتمد عمليات البحث اللاحقة على ما وجدته السابقة.
- المعرفة موزعة عبر عدة مصادر بواجهات بحث مختلفة، والمصدر الصحيح يعتمد على السؤال.
- يسأل المستخدمون بكلماتهم (أعراض، وأهداف) بينما تستخدم الوثائق مفردات مختلفة (أسباب، وأسماء داخلية).
- الإجابة الخاطئة أو العامة مكلفة بما يكفي لتبرير ثوانٍ ورموز إضافية، كما في البحث، والتشخيص، والعناية الواجبة، وأدوات المحللين.
- قِست RAG الكلاسيكي على أسئلة حقيقية ووجدت أن إخفاقاته إخفاقات استرجاع، لا إخفاقات توليد.

## متى لا تستخدمه

- معظم الأسئلة عمليات بحث بسيطة يجيب عنها بحث واحد. استخدم [التوليد المعزَّز بالاسترجاع](../التوليد-المعزَّز-بالاسترجاع/)، وربما وجّه الأسئلة الصعبة فقط إلى المسار الوكيلي.
- يجب أن يكون زمن الاستجابة منخفضًا وقابلًا للتنبؤ، كما في الكتابة التنبؤية، أو الصوت، أو المحادثة عالية الحجم.
- المدوّنة صغيرة بما يكفي لوضعها في نافذة السياق مباشرة.
- لا تستطيع تقييم جودة الاسترجاع. فبلا مجموعة اختبار، لا تستطيع معرفة هل تساعد الجولات الإضافية أم تكلف مالًا فقط.
- المهمة في الحقيقة سير عمل إجراءات، لا سؤال بحث. استخدم [وكيلًا مستقلًا](../الوكيل-المستقل/) عامًا مع البحث ضمن أدواته.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يجيب عن أسئلة متعددة القفزات يفوّتها الاسترجاع أحادي الطلقة | عدة استدعاءات نموذج لكل سؤال: زمن استجابة وكلفة أعلى |
| يرشّح المقاطع غير ذات الصلة بدلًا من تغذية المولِّد بها | قد يرفض المقيِّم أدلة جيدة خطأً أو يقبل أدلة سيئة |
| يستطيع قول «لم أستطع إيجاد X» بناءً على فحص كفاية صريح | يتفاوت السلوك بين التشغيلات؛ وأصعب اختبارًا |
| يوجّه كل استعلام فرعي إلى المصدر الأنسب | أجزاء متحركة أكثر: المخطِّط، والمقيِّم، والميزانيات، وقواعد التوقف للضبط |
| يكيّف الاستعلامات مع مفردات المدوّنة كلما تعلّمها | قد يدور على أسئلة بلا إجابة دون ميزانية حازمة |

التوتر المحوري بين الشمول والكلفة. كل جولة إضافية قد تجد المقطع الذي يجعل الإجابة صحيحة، وكلٌّ منها تضيف ثوانٍ واستدعاءات نموذج سواء وجدت شيئًا أم لا. ويقرر حكم الكفاية أين تنتهي: المقيِّم الصارم ينتج جولات أكثر وإجابات أفضل، والمتساهل يتوقف مبكرًا. اضبطه على مجموعة أسئلة موسومة، وضع سقفًا حازمًا للجولات، وفكّر في موجّه يرسل الأسئلة البسيطة إلى المسار أحادي الطلقة.

## ملاحظات التنفيذ

- **وجّه حسب الصعوبة.** يستطيع مصنِّف رخيص أو استدعاء التخطيط الأول تقرير أن سؤالًا يحتاج بحثًا واحدًا؛ وتخطَّ الحلقة لتلك الأسئلة.
- **استخدم نماذج أرخص للتقييم.** تقييم الصلة مهمة تصنيف ضيقة. ونموذج صغير أو معيد ترتيب كثيرًا ما يؤديها جيدًا بجزء من الكلفة.
- **أزل تكرار الاستعلامات والمقاطع.** تتبع ما جُرّب وما هو في الأدلة أصلًا حتى لا تكرر الحلقة نفسها.
- **أعد المصطلحات المكتشفة إلى التخطيط.** تنجح القفزة الثانية لأن المخطِّط يرى الأدلة. أرِه العناوين والمقتطفات الأساسية، لا المعرّفات فقط.
- **حدّ السياق.** تنمو الأدلة كل جولة؛ اقتطع المقاطع وضع سقفًا لمخزن الأدلة (انظر [إدارة نافذة السياق](../إدارة-نافذة-السياق/)).
- **شغّل الاستعلامات المستقلة بالتوازي.** التخطيط لكل جولة، مع استرجاع متوازٍ داخل الجولة، يبقي زمن الاستجابة قريبًا من عدد الجولات مضروبًا في بحث واحد، لا عدد الاستعلامات مضروبًا في بحث واحد.
- **سجّل كل جولة.** خزّن الخطط، والاستعلامات، والنتائج، والتقييمات. فمعظم مشكلات الجودة تظهر استعلامًا سيئًا أو تقييمًا خاطئًا في جولة محددة.
- **قيّم لكل مرحلة.** قِس جودة الإجابة النهائية، وأيضًا استدعاء الاسترجاع لكل جولة ودقة المقيِّم. وأعد استخدام مجموعة الاختبار من نظام RAG لديك.
- **افحص ادعاءات المولِّد.** خطوة [تأمل](../التأمل-الوكيل/) أو نقد بعد التوليد تستطيع التحقق من أن كل ادعاء مدعوم بأدلة مستشهد بها، وهو أيضًا ما تفعله رموز النقد في Self-RAG.

## استخدامات معروفة

- يدرّب Self-RAG نموذجًا على إصدار رموز تأمل خاصة تقرر متى يُسترجع وهل المقاطع المسترجعة والادعاءات المولّدة ذات صلة ومدعومة.
- يضيف Corrective RAG مقيِّم استرجاع يطلق بحثًا في الويب أو إعادة كتابة للاستعلام حين تبدو الوثائق المسترجعة ضعيفة.
- يسترجع FLARE بنشاط أثناء التوليد، مُصدرًا بحثًا جديدًا كلما احتوت الجملة القادمة للنموذج رموزًا منخفضة الثقة.
- تقدم Azure AI Search من Microsoft ميزة «agentic retrieval» يخطط فيها نموذج استعلامات فرعية، ويشغّلها بالتوازي، ويدمج النتائج.
- تشغّل ميزات «deep research» لدى عدة مزودي ذكاء اصطناعي حلقات بحث طويلة متعددة الجولات تنتج تقارير موثقة بالاستشهادات.

## أنماط ذات صلة

- [التوليد المعزَّز بالاسترجاع](../التوليد-المعزَّز-بالاسترجاع/): خط الأساس أحادي الطلقة؛ ويغلّفه الاسترجاع الوكيلي في حلقة بحكم.
- [الوكيل المستقل](../الوكيل-المستقل/): الحلقة العامة؛ والاسترجاع الوكيلي وكيل متخصص في جمع الأدلة.
- [ReAct](../react/): استدلال وإجراءات بحث متشابكة، وهو الإطار الأصلي للإجابة عن الأسئلة متعددة القفزات.
- [استخدام الأدوات](../استخدام-الأدوات/): كيف تُكشف أدوات البحث حين يُستخدم الشكل الوكيلي.
- [التأمل](../التأمل-الوكيل/): نقد المسودات؛ والمقيِّم في هذا النمط تأمل مطبق على الأدلة.
- [توجيه نماذج اللغة الكبيرة](../توجيه-نماذج-اللغة-الكبيرة/): اختيار مصدر لكل استعلام فرعي، أو الاختيار بين المسارين أحادي الطلقة والوكيلي.
- [إدارة نافذة السياق](../إدارة-نافذة-السياق/): إبقاء الأدلة المتراكمة ضمن الميزانية.

## المراجع وقراءات إضافية

- Akari Asai وZeqiu Wu وYizhong Wang وAvirup Sil وHannaneh Hajishirzi، «Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection»، ICLR 2024. <https://arxiv.org/abs/2310.11511>
- Shi-Qi Yan وJia-Chen Gu وYun Zhu وZhen-Hua Ling، «Corrective Retrieval Augmented Generation»، 2024. <https://arxiv.org/abs/2401.15884>
- Zhengbao Jiang وزملاؤه، «Active Retrieval Augmented Generation» (FLARE)، EMNLP 2023. <https://arxiv.org/abs/2305.06983>
- Harsh Trivedi وNiranjan Balasubramanian وTushar Khot وAshish Sabharwal، «Interleaving Retrieval with Chain-of-Thought Reasoning for Knowledge-Intensive Multi-Step Questions» (IRCoT)، ACL 2023. <https://arxiv.org/abs/2212.10509>
- Ofir Press وزملاؤه، «Measuring and Narrowing the Compositionality Gap in Language Models» (Self-Ask)، Findings of EMNLP 2023. <https://arxiv.org/abs/2210.03350>
- Shunyu Yao وزملاؤه، «ReAct: Synergizing Reasoning and Acting in Language Models»، ICLR 2023. <https://arxiv.org/abs/2210.03629>
- Microsoft، «Agentic retrieval in Azure AI Search»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/search/agentic-retrieval-overview>
- Patrick Lewis وزملاؤه، «Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks»، NeurIPS 2020. <https://arxiv.org/abs/2005.11401>
