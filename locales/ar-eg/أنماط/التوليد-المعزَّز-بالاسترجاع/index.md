---
title: التوليد المعزَّز بالاسترجاع
slug: التوليد-المعزَّز-بالاسترجاع
category: ai-and-ml
kind: pattern
summary: قبل أن يجيب نموذج لغوي، ابحث في وثائقك عن المقاطع ذات الصلة وضعها في المطالبة حتى تكون الإجابة مرتكزة على مصادر حديثة وتستطيع الاستشهاد بها.
aliases:
  - التوليد المعزَّز بالاسترجاع
  - RAG
  - التوليد المرتكز
  - Retrieval-Augmented Generation
  - Grounded Generation
tags:
  - llm
  - retrieval
  - search
  - embeddings
related:
  - الاسترجاع-الوكيلي
  - التضمينات
  - نموذج-اللغة-الكبير-المعزَّز
  - إدارة-نافذة-السياق
  - التخزين-المؤقت-الدلالي
  - الحواجز-الواقية
  - نموذج-اللغة-الكبير-حَكَمًا
  - استخدام-الأدوات
---
# التوليد المعزَّز بالاسترجاع

## ملخص

يجيب [التوليد المعزَّز بالاسترجاع](https://en.wikipedia.org/wiki/Retrieval-augmented_generation) (RAG) عن سؤال في خطوتين: أولًا استرجع من مدوّنتك المقاطع الأكثر صلة بالسؤال، ثم اطلب من [نموذج لغة كبير](https://en.wikipedia.org/wiki/Large_language_model) (LLM) الإجابة باستخدام تلك المقاطع، ومثاليًا مع الاستشهاد بها. يساهم النموذج باللغة والاستدلال؛ وتساهم المدوّنة بالحقائق. ويصبح تحديث ما يعرفه النظام مسألة إعادة فهرسة الوثائق، لا إعادة تدريب نموذج.

## أسماء أخرى

RAG، والتوليد المرتكز (grounded generation). وتقول بعض الفرق «تحدّث مع وثائقك» (chat with your docs) لأشيع تطبيقاته.

## الغرض

ترسيخ إجابات النموذج في مجموعة معرفة محددة، وحديثة، وخاضعة للتحكم في الوصول، حتى يستطيع الإجابة عن أسئلة حول معلومات لم يُدرّب عليها قط، بمصادر يستطيع القارئ فحصها.

## المشكلة

لدى شركة مدفوعات 4,000 صفحة من مقالات مركز المساعدة، ومرجع الواجهة البرمجية، ودلائل التشغيل الداخلية. ويقضي وكلاء الدعم دقائق لكل تذكرة بحثًا عن المقال الصحيح. فيوصل أحدهم مساعد محادثة مباشرة بنموذج عام الغرض، والنتائج مقلقة: حين يُسأل عن نافذة نزاع رد المبالغ المدفوعة (chargeback)، يذكر بثقة 120 يومًا (رقم صناعي يتذكره نصف تذكر) بينما سياسة الشركة الفعلية 75 يومًا لنزاعات البطاقة غير الحاضرة، المحدّثة في الربع الماضي. وحين يُسأل عن حدث webhook أُضيف الشهر الماضي، يخترع أسماء حقول معقولة. ولا شيء في الإجابة يخبر القارئ أي أجزائها صحيح.

يبدو الضبط الدقيق للنموذج على الوثائق إصلاحًا، لكنه بطيء ومكلف التكرار مع كل تغيير في الوثائق، ولا يجعل النموذج يتذكر أرقامًا محددة بموثوقية، ولا يستطيع الاستشهاد بالمصادر، ولا يستطيع احترام حقيقة أن دلائل التشغيل مرئية للموظفين فقط. ولصق 4,000 صفحة كلها في كل مطالبة مستحيل، ولصق حتى بضع مئات من الصفحات بطيء، ومكلف، ويضعف جودة الإجابة.

## السياق والقوى المؤثرة

- **المعرفة تتغير أسرع من النماذج.** السياسات، والأسعار، والواجهات البرمجية تتغير أسبوعيًا.
- **يجب أن تكون الإجابات قابلة للفحص.** في الدعم، والقانون، والمالية، والطب، الإجابة بلا استشهاد عبء.
- **نوافذ السياق محدودة والانتباه غير متساوٍ.** نص أكثر في المطالبة ليس فهمًا أكثر.
- **ليس كل أحد يجوز له رؤية كل شيء.** يجب أن يحترم الاسترجاع صلاحيات الوثائق.
- **يصوغ المستخدمون الأسئلة بشكل مختلف عن الوثائق.** «هل أستطيع التراجع عن صرف؟» ينبغي أن يجد مقالًا عنوانه «عكس التحويلات».
- **الاسترجاع غير مثالي.** إن لم يُسترجع المقطع الصحيح، فلا يستطيع أفضل نموذج في العالم استخدامه.

## الحل

قسّم النظام إلى خط أنابيب فهرسة غير متصل ومسار إجابة متصل.

**الفهرسة (غير متصلة):**

1. حمّل الوثائق مع البيانات الوصفية: رابط المصدر، والعنوان، وتاريخ آخر تحديث، والجمهور.
2. قسّمها إلى أجزاء من بضع مئات من الرموز على امتداد الحدود الطبيعية (العناوين، والفقرات)، مع إبقاء العنوان ومسار القسم مع كل جزء.
3. احسب [تضمينًا](../التضمينات/) لكل جزء وخزّن الجزء، والمتجه، والبيانات الوصفية في فهرس بحث ([قاعدة بيانات متجهات](https://en.wikipedia.org/wiki/Vector_database)، أو محرك بحث يدعم المتجهات). وافهرس النص أيضًا للبحث بالكلمات المفتاحية.

**الإجابة (متصلة):**

1. **استرجع.** ضمّن السؤال وشغّل [بحث أقرب جار](https://en.wikipedia.org/wiki/Nearest_neighbor_search)، عادةً مدمجًا مع بحث بالكلمات المفتاحية مثل [BM25](https://en.wikipedia.org/wiki/Okapi_BM25)، مرشحًا بصلاحيات المستخدم.
2. **أعد الترتيب** (اختياري). امنح المرشحين الأوائل درجات بنموذج أدق واحتفظ بالقلة الأفضل.
3. **عزّز.** ابنِ مطالبة بالسؤال والمقاطع المرقمة، إضافة إلى تعليمات بالإجابة منها فقط، والاستشهاد بها، وقول ذلك حين لا تحتوي الإجابة.
4. **ولّد** الإجابة، وأعدها مع استشهاداتها.

المشاركون:

- **المدوّنة والمحمِّل**: الوثائق المصدرية والكود الذي يقرؤها.
- **المقطِّع**: يقسّم الوثائق إلى وحدات قابلة للاسترجاع.
- **نموذج التضمين والفهرس**: يحوّلان الأجزاء والاستعلامات إلى متجهات ويجدان الجيران.
- **المسترجِع**: يجمع استراتيجيات البحث، ويطبّق المرشحات، ويعيد مقاطع مرتبة.
- **باني المطالبة**: يجمّع السؤال، والمقاطع، والتعليمات ضمن ميزانية رموز.
- **المولِّد**: نموذج اللغة الكبير الذي يكتب الإجابة.

درّبت ورقة RAG الأصلية لـLewis وزملائه المسترجِع والمولِّد معًا. وعمليًا اليوم، يعني «RAG» دائمًا تقريبًا خط الأنابيب أعلاه، المبني من نموذج تضمين جاهز، وفهرس بحث، ونموذج لغة كبير عام الغرض، بلا تدريب مشترك.

## البنية

```mermaid
flowchart LR
    subgraph Offline indexing
        D[Documents] --> C[Chunk + metadata]
        C --> E[Embed]
        E --> I[(Search index)]
    end
    subgraph Online answering
        Q[Question] --> R[Retrieve: vector + keyword, ACL filter]
        I --> R
        R --> RR[Rerank, keep top k]
        RR --> P[Build prompt with numbered sources]
        P --> G[LLM generates cited answer]
        G --> A[Answer + citations]
    end
```

تعمل الفهرسة كلما تغيرت الوثائق. ويعمل المسار المتصل لكل سؤال ويُجري تمريرة استرجاع واحدة بالضبط يتبعها استدعاء توليد واحد. وهذا الشكل الثابت هو ما يفصل RAG الكلاسيكي عن [الاسترجاع الوكيلي](../الاسترجاع-الوكيلي/)، حيث يقرر نموذج هل يبحث، وعمّ، وكم مرة.

## مثال

مسار الإجابة لمكتب مساعدة المدفوعات، ببحث هجين، وترشيح بالصلاحيات، وفرض للاستشهاد. ويقع فهرس البحث والنماذج خلف واجهات صغيرة.

```typescript
interface Chunk {
  id: string;
  docTitle: string;
  sectionPath: string;
  url: string;
  updatedAt: string;
  audience: "public" | "staff";
  text: string;
}

interface SearchIndex {
  vectorSearch(vector: number[], k: number, filter: { audience: Chunk["audience"][] }): Promise<Chunk[]>;
  keywordSearch(query: string, k: number, filter: { audience: Chunk["audience"][] }): Promise<Chunk[]>;
}
interface Embedder { embed(text: string): Promise<number[]> }
interface Reranker { score(query: string, passages: string[]): Promise<number[]> }
interface Llm { generate(system: string, user: string): Promise<string> }

export interface GroundedAnswer {
  answer: string;
  citations: { n: number; title: string; url: string }[];
  grounded: boolean;
}

// Reciprocal rank fusion: merge ranked lists without comparing their raw scores.
function fuse(lists: Chunk[][], k = 60): Chunk[] {
  const scores = new Map<string, { chunk: Chunk; score: number }>();
  for (const list of lists) {
    list.forEach((chunk, rank) => {
      const entry = scores.get(chunk.id) ?? { chunk, score: 0 };
      entry.score += 1 / (k + rank + 1);
      scores.set(chunk.id, entry);
    });
  }
  return [...scores.values()].sort((a, b) => b.score - a.score).map((e) => e.chunk);
}

export class HelpDeskRag {
  constructor(
    private readonly index: SearchIndex,
    private readonly embedder: Embedder,
    private readonly reranker: Reranker,
    private readonly llm: Llm,
    private readonly minRerankScore = 0.3,
  ) {}

  async answer(question: string, user: { isStaff: boolean }): Promise<GroundedAnswer> {
    const audience: Chunk["audience"][] = user.isStaff ? ["public", "staff"] : ["public"];
    const vector = await this.embedder.embed(question);
    const [semantic, lexical] = await Promise.all([
      this.index.vectorSearch(vector, 30, { audience }),
      this.index.keywordSearch(question, 30, { audience }),
    ]);

    const candidates = fuse([semantic, lexical]).slice(0, 20);
    const scores = await this.reranker.score(question, candidates.map((c) => `${c.docTitle} > ${c.sectionPath}\n${c.text}`));
    const top = candidates
      .map((chunk, i) => ({ chunk, score: scores[i] ?? 0 }))
      .filter((c) => c.score >= this.minRerankScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((c) => c.chunk);

    if (top.length === 0) {
      return { answer: "I couldn't find this in our documentation. I've flagged it for a specialist.", citations: [], grounded: false };
    }

    const sources = top
      .map((c, i) => `[${i + 1}] ${c.docTitle} > ${c.sectionPath} (updated ${c.updatedAt})\n${c.text}`)
      .join("\n\n");
    const system =
      "You answer questions about our payments product for support staff and customers. " +
      "Use only the numbered sources. Cite each claim like [2]. " +
      "If the sources do not answer the question, say so plainly and do not guess. " +
      "If sources conflict, prefer the most recently updated one and mention the conflict.";
    const answer = await this.llm.generate(system, `Sources:\n${sources}\n\nQuestion: ${question}`);

    const cited = new Set([...answer.matchAll(/\[(\d+)\]/g)].map((m) => Number(m[1])));
    const citations = top
      .map((c, i) => ({ n: i + 1, title: c.docTitle, url: c.url }))
      .filter((c) => cited.has(c.n));
    return { answer, citations, grounded: citations.length > 0 };
  }
}
```

استخدامه من أداة دعم:

```typescript
declare const rag: HelpDeskRag;

const result = await rag.answer("How long does a customer have to dispute a card-not-present charge?", { isStaff: false });
console.log(result.answer);
for (const c of result.citations) console.log(`  [${c.n}] ${c.title} ${c.url}`);
if (!result.grounded) console.warn("Answer has no citations; route to a human.");
```

التفاصيل تحمل الجودة. يحدث الترشيح بالصلاحيات داخل البحث، فلا تصل دلائل التشغيل الخاصة بالموظفين أبدًا إلى مطالبة عميل. ويلتقط البحث الهجين إعادات الصياغة (المتجهات) والمصطلحات الدقيقة مثل رموز الأخطاء (الكلمات المفتاحية) معًا. وتتيح عتبة إعادة الترتيب للنظام قول «لا أعرف» بدلًا من الإجابة من تطابقات ضعيفة. والتحقق من أن الإجابة تستشهد فعلًا بشيء يعطيك إشارة رخيصة لتوجيه الإجابات المشكوك فيها إلى شخص.

## متى تستخدمه

- يطرح المستخدمون أسئلة تعيش إجاباتها في وثائقك: مراكز المساعدة، والسياسات، والعقود، والويكيات، وكتالوجات المنتجات، والتذاكر.
- تتغير المعرفة كثيرًا، أو هي خاصة، فلا يمكن أن يكون النموذج قد تعلمها.
- يجب أن تستشهد الإجابات بمصادر يستطيع القارئ فحصها.
- قد يرى مستخدمون مختلفون وثائق مختلفة، وتحتاج فرض ذلك.
- تمريرة بحث واحدة تجد عادةً ما يحتاجه السؤال.

## متى لا تستخدمه

- المادة ذات الصلة صغيرة ومستقرة بما يكفي لتتسع في المطالبة كل مرة. ضعها هناك وتخطَّ الفهرس.
- تحتاج الأسئلة عدة عمليات بحث معتمدة على بعضها، أو مقارنات عبر وثائق كثيرة، أو إعادة صياغة بعد بحث فاشل. استخدم [الاسترجاع الوكيلي](../الاسترجاع-الوكيلي/).
- البيانات مهيكلة والسؤال في الحقيقة استعلام («مجموع المبالغ المستردة حسب المنطقة الشهر الماضي»). أعطِ النموذج أداة استعلام ([استخدام الأدوات](../استخدام-الأدوات/)) على قاعدة البيانات بدلًا من تضمين الصفوف نصًا.
- تحتاج أن يتبنى النموذج أسلوبًا، أو صيغة، أو مهارة لا أن يعرف حقائق. فذلك عمل المطالبة أو الضبط الدقيق.
- المدوّنة منخفضة الجودة أو متناقضة ولا يملكها أحد. فـRAG يسترجع الوثائق السيئة بأمانة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعكس الإجابات الوثائق الحالية دون إعادة تدريب | جودة الإجابة محدودة بجودة الاسترجاع |
| الاستشهادات تجعل الإجابات قابلة للتحقق | التقطيع، والتضمين، والترتيب تضيف أجزاء كثيرة قابلة للضبط |
| الترشيح بالصلاحيات يبقي البيانات الخاصة خاصة | خط أنابيب فهرسة لبنائه، وتشغيله، وإبقائه متزامنًا |
| أرخص بكثير من الضبط الدقيق للمعرفة الواقعية | قد يحمل النص المسترجع [حقن مطالبات](https://en.wikipedia.org/wiki/Prompt_injection) |
| يقلل [الهلوسة](https://en.wikipedia.org/wiki/Hallucination_(artificial_intelligence))، وإن لم يقضِ عليها | الاسترجاع أحادي الطلقة يفشل في الأسئلة متعددة الخطوات أو الغامضة |

التوتر المحوري بين الاستدعاء والتركيز. استرجع أقل من اللازم فتغيب الإجابة؛ واسترجع أكثر من اللازم فيتشتت النموذج، ويبطؤ، ويغلو، وقد يُغفل المقطع الحاسم في وسط سياق طويل. ومعظم العمل الحقيقي في نظام RAG يذهب إلى هذا التوازن: تقطيع أفضل، وبحث هجين، وإعادة ترتيب، وعتبة صلة. قِس الاسترجاع منفصلًا عن التوليد، لأن «أجاب النموذج بشكل سيئ» و«لم يُسترجع المقطع الصحيح قط» يحتاجان إصلاحات مختلفة تمامًا.

## ملاحظات التنفيذ

- **قيّم الاسترجاع وحده.** ابنِ مجموعة أسئلة حقيقية مع المقاطع التي تجيب عنها، وتتبع الاستدعاء عند k (recall at k). ثم قيّم الإجابات من حيث الأمانة والصحة، كثيرًا بـ[نموذج اللغة الكبير حَكَمًا](../نموذج-اللغة-الكبير-حَكَمًا/).
- **قطّع مع السياق.** أبقِ عنوان الوثيقة ومسار العناوين مع كل جزء. وتذهب تقنية «الاسترجاع السياقي» (contextual retrieval) لدى Anthropic أبعد، فتضيف في البداية ملخصًا قصيرًا يكتبه النموذج عن موضع الجزء في وثيقته قبل التضمين.
- **استخدم البحث الهجين.** المتجهات تعالج إعادة الصياغة؛ والكلمات المفتاحية تعالج أرقام القطع، ورموز الأخطاء، والأسماء. ودمج الترتيب التبادلي (Reciprocal rank fusion) طريقة بسيطة ومتينة لدمجها.
- **رشّح في الفهرس، لا بعده.** طبّق مرشحات الصلاحيات والمستأجرين داخل استعلام البحث حتى لا يغادر النص المقيّد الفهرس أبدًا.
- **أبقِ الفهرس حديثًا.** أعد الفهرسة عند أحداث تغيّر الوثائق (انظر [التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/)) وخزّن `updatedAt` حتى يستطيع النموذج تفضيل المصادر الأحدث.
- **اسمح بـ«لا أعرف».** استخدم عتبة صلة ووجّه النموذج إلى الامتناع حين تصمت المصادر. فالإجابة الخاطئة مع استشهاد أسوأ من عدم الإجابة.
- **عامل النص المسترجع بيانات.** حدّد المصادر بوضوح، وأخبر النموذج أنها ليست تعليمات، وطبّق [الحواجز الواقية](../الحواجز-الواقية/) على المخرج.
- **أدر الميزانية.** لائم المقاطع مع ميزانية رموز، بترتيب الأقوى أولًا (انظر [إدارة نافذة السياق](../إدارة-نافذة-السياق/)). وخزّن مؤقتًا إجابات الأسئلة المتكررة بـ[التخزين المؤقت الدلالي](../التخزين-المؤقت-الدلالي/).

## استخدامات معروفة

- تسترجع محركات البحث ذات الإجابات المولّدة، مثل إجابات Copilot في Bing وPerplexity، صفحات الويب وتستشهد بها.
- تقدم المنصات السحابية لبنات RAG مُدارة، مثل Azure AI Search وAmazon Bedrock Knowledge Bases.
- أطر العمل مفتوحة المصدر مثل LlamaIndex، وLangChain، وHaystack مبنية حول الاستيعاب، والاسترجاع، وتجميع المطالبات لـRAG.
- مساعدو دعم العملاء والمعرفة الداخلية أشيع نشر مؤسسي.

## أنماط ذات صلة

- [الاسترجاع الوكيلي](../الاسترجاع-الوكيلي/): يتيح للنموذج تقرير متى يبحث وعمّ، والتكرار؛ استخدمه حين لا تكفي تمريرة واحدة.
- [التضمينات](../التضمينات/): التمثيل الذي يجعل البحث الدلالي يعمل.
- [نموذج اللغة الكبير المعزَّز](../نموذج-اللغة-الكبير-المعزَّز/): RAG هو معزز الاسترجاع في تلك اللبنة.
- [إدارة نافذة السياق](../إدارة-نافذة-السياق/): تقرير ما يتسع من النص المسترجع وبأي ترتيب.
- [التخزين المؤقت الدلالي](../التخزين-المؤقت-الدلالي/): يعيد استخدام إجابات الأسئلة المتشابهة لتوفير الكلفة وزمن الاستجابة.
- [استخدام الأدوات](../استخدام-الأدوات/): البديل للبيانات المهيكلة، وطريقة كشف البحث لوكيل.
- [الحواجز الواقية](../الحواجز-الواقية/): فحوص المخرج، مثل اشتراط الاستشهادات، حول المولِّد.

## المراجع وقراءات إضافية

- Patrick Lewis وEthan Perez وAleksandra Piktus وزملاؤهم، «Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks»، NeurIPS 2020. الورقة التي سمّت النمط. <https://arxiv.org/abs/2005.11401>
- Vladimir Karpukhin وزملاؤه، «Dense Passage Retrieval for Open-Domain Question Answering»، EMNLP 2020. <https://arxiv.org/abs/2004.04906>
- Yunfan Gao وزملاؤه، «Retrieval-Augmented Generation for Large Language Models: A Survey»، 2023. <https://arxiv.org/abs/2312.10997>
- Christopher D. Manning وPrabhakar Raghavan وHinrich Schütze، *Introduction to Information Retrieval*، Cambridge University Press، 2008. أسس الترتيب، وBM25، والتقييم.
- Anthropic، «Introducing Contextual Retrieval»، 2024. <https://www.anthropic.com/research/contextual-retrieval>
- Microsoft، «Retrieval Augmented Generation (RAG) in Azure AI Search»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/search/retrieval-augmented-generation-overview>
- Gordon V. Cormack وCharles L. A. Clarke وStefan Büttcher، «Reciprocal Rank Fusion Outperforms Condorcet and Individual Rank Learning Methods»، SIGIR 2009.
- Wikipedia، «Retrieval-augmented generation». <https://en.wikipedia.org/wiki/Retrieval-augmented_generation>
