---
title: التخزين المؤقت الدلالي
slug: التخزين-المؤقت-الدلالي
category: ai-and-ml
kind: pattern
summary: أعد استخدام استجابة نموذج مخزنة حين يعني طلب جديد الشيء نفسه الذي عناه طلب سابق، محكومًا بتشابه التضمينات لا بالنص الحرفي.
aliases:
  - التخزين المؤقت الدلالي
  - ذاكرة التشابه المؤقتة
  - ذاكرة استجابات نماذج اللغة الكبيرة المؤقتة
  - Semantic Caching
  - Similarity Cache
  - LLM Response Cache
tags:
  - llm
  - caching
  - embeddings
  - cost-optimization
  - latency
related:
  - التخزين-المؤقت-الجانبي
  - التذكّر
  - التضمينات
  - التوليد-المعزَّز-بالاسترجاع
  - توجيه-نماذج-اللغة-الكبيرة
  - الحواجز-الواقية
  - إدارة-نافذة-السياق
---
# التخزين المؤقت الدلالي

## ملخص

تقع الذاكرة المؤقتة الدلالية أمام نموذج لغة كبير وتخزن كل إجابة مع تضمين الطلب الذي أنتجها. وحين يصل طلب جديد، تبحث الذاكرة المؤقتة عن طلب مخزن تضمينه قريب بما يكفي، وإن وجدت واحدًا، تعيد الإجابة المخزنة دون استدعاء النموذج. فتصبح إعادات الصياغة مثل «كيف أعيد تعيين كلمة المرور؟» و«نسيت كلمة المرور، ماذا الآن؟» إصابات في الذاكرة المؤقتة، وهو ما لن تحققه أبدًا ذاكرة مؤقتة بالتطابق التام.

## أسماء أخرى

ذاكرة التشابه المؤقتة (Similarity Cache)، وذاكرة استجابات نماذج اللغة الكبيرة المؤقتة (LLM Response Cache). ويسميها بعض المزودين «semantic layer cache» أو «prompt cache»، لكن الاسم الأخير أولى أن يُحفظ للتخزين المؤقت للبادئات لدى المزود، وهو آلية مختلفة موصوفة أدناه.

## الغرض

خفض كلفة استدعاءات [نماذج اللغة الكبيرة](https://en.wikipedia.org/wiki/Large_language_model) (LLM) وزمن استجابتها لأحمال العمل التي تسأل فيها طلبات كثيرة الشيء نفسه بكلمات مختلفة، مع إبقاء معدل الإجابات الخاطئة المقدمة من الذاكرة المؤقتة منخفضًا بما يكفي ليكون مقبولًا.

## المشكلة

تخيّل مساعد دعم عملاء لمتجر إلكتروني. يجيب عن نحو 200,000 سؤال يوميًا. وتستغرق كل إجابة من ثانيتين إلى أربع وتكلف جزءًا من السنت في رسوم النموذج، وهو ما يتراكم إلى مال حقيقي بذلك الحجم. وحين تنظر في السجلات، يكون جزء كبير من الحركة هو بضع مئات الأسئلة نفسها: أين طلبي، وكيف أرجع بندًا، وهل تشحنون إلى كندا، وكيف أغيّر عنوان التسليم.

تجرب ذاكرة مؤقتة عادية مفتاحها نص الطلب. فيقارب معدل الإصابة الصفر. لا يكتب المستخدمون الجملة نفسها مرتين أبدًا: «do u ship to canada»، و«Do you deliver to Canada?»، و«Can I order from Toronto?» ثلاثة مفاتيح مختلفة. وتحويل الحروف إلى صغيرة وإزالة علامات الترقيم يساعد قليلًا، لكنه لا يستطيع التعرف على أن «deliver» و«ship» تعنيان الشيء نفسه هنا، أو أن تورونتو تستلزم كندا.

ما تريده ذاكرة مؤقتة مفتاحها *معنى* الطلب. وهذا بالضبط ما يعطيك إياه التضمين: متجه تقع فيه المعاني المتشابهة قريبة من بعضها. والصعوبة أن «قريبة من بعضها» مسألة درجة، فتستطيع الذاكرة المؤقتة الآن أن تخطئ بطريقة لا تخطئ بها أبدًا الذاكرة المؤقتة بالتطابق التام. «كيف ألغي طلبي؟» و«كيف ألغي اشتراكي؟» قريبان جدًا في فضاء التضمين ويحتاجان إجابتين مختلفتين جدًا.

## السياق والقوى المؤثرة

- **استدعاءات النماذج بطيئة ومحسوبة بالعداد.** ثوانٍ من زمن الاستجابة والفوترة لكل رمز تجعل كل استدعاء متجنَّب ذا قيمة.
- **اللغة الطبيعية ليس لها شكل قانوني.** مفاتيح التطابق التام لا تتكرر تقريبًا أبدًا، فتخطئ الذاكرات المؤقتة التقليدية.
- **التشابه ليس تكافؤًا.** قد يكون طلبان جارين قريبين ويحتاجان مع ذلك إجابتين مختلفتين، فكل إصابة تحمل خطرًا ما بأن تكون خاطئة.
- **قد تعتمد الإجابات على سياق خفي.** السؤال نفسه من مستخدمين، أو تحت إصدارين من مطالبة النظام، قد يحتاج إجابتين مختلفتين. والذاكرة المؤقتة التي تتجاهل ذلك السياق تسرّب البيانات أو تقدم سلوكًا قديمًا.
- **الإجابات تتقادم.** الأسعار، والسياسات، ومستويات المخزون تتغير؛ والإجابة المخزنة لقطة.
- **الذاكرة المؤقتة نفسها تكلف شيئًا.** كل بحث يحتاج استدعاء تضمين وبحث متجهات، وهو ما يضيف زمن استجابة إلى كل إخفاق.

## الحل

عامل الذاكرة المؤقتة مسألة [بحث أقرب جار](https://en.wikipedia.org/wiki/Nearest_neighbor_search). لكل طلب، احسب تضمينًا، وابحث في المدخلات المخزنة ضمن النطاق نفسه عن الأكثر تشابهًا، وقدّم إجابته فقط إن تجاوز التشابه عتبة. وعند الإخفاق، استدعِ النموذج، ثم خزّن تضمين الطلب والإجابة للمرة القادمة.

المشاركون:

- **العميل**: كود التطبيق الذي كان سيستدعي النموذج مباشرة لولا ذلك.
- **المضمِّن**: يحوّل نص الطلب إلى متجه (انظر [التضمينات](../التضمينات/)). عادةً نموذج تضمين صغير رخيص، لا نموذج التوليد.
- **فهرس المتجهات**: يخزن المدخلات ويعيد أقرب الجيران بمقياس تشابه، أكثرها شيوعًا [تشابه جيب التمام](https://en.wikipedia.org/wiki/Cosine_similarity). وفي الإنتاج يكون هذا [قاعدة بيانات متجهات](https://en.wikipedia.org/wiki/Vector_database) أو امتداد متجهات لمخزن قائم.
- **مفتاح النطاق**: السياق الذي يجب أن يتطابق تمامًا قبل النظر في التشابه أصلًا، مثل المستأجر، واللغة المحلية، وإصدار النموذج، وإصدار مطالبة النظام.
- **سياسة التشابه**: العتبة، إضافة إلى أي فحوص إضافية (مسار سريع للتطابق التام، وفحوص الكيانات، ومتحقق) تقرر هل يُحتسب مرشح إصابة.
- **سياسة القبول والإخلاء**: أي الإجابات يُسمح بدخولها الذاكرة المؤقتة، ومتى تنتهي صلاحيتها.
- **عميل النموذج**: استدعاء نموذج اللغة الكبير الحقيقي، المستخدم عند الإخفاقات.

الشكل نفسه لـ[التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): ابحث في الذاكرة المؤقتة، وعُد إلى المصدر، واملأ الذاكرة المؤقتة. والفرق في البحث. يسأل التخزين المؤقت الجانبي «هل هذا المفتاح موجود؟» ويحصل على إجابة مؤكدة. وتسأل الذاكرة المؤقتة الدلالية «هل هناك شيء قريب بما يكفي؟» وتحصل على إجابة احتمالية، فيجب أن تضبطها وتراقبها كمصنِّف.

## البنية

```mermaid
flowchart TD
    A[Client request] --> B[Normalize text and build scope key]
    B --> C{Exact match in scope?}
    C -- yes --> H[Return cached answer]
    C -- no --> D[Embed request]
    D --> E[Search vector index within scope]
    E --> F{Best similarity >= threshold<br/>and not expired?}
    F -- yes --> H
    F -- no --> G[Call LLM]
    G --> I{Answer cacheable?}
    I -- yes --> J[Store embedding, answer, expiry]
    I -- no --> K[Return answer]
    J --> K
```

يحصل الطلب أولًا على مفتاح نطاق وشكل موحّد. والبحث بالتطابق التام على النص الموحّد شبه مجاني ويلتقط التكرارات الحرفية. فإن أخفق، يُضمَّن الطلب ويُقارن بالمدخلات في النطاق نفسه فقط. والمرشح فوق العتبة الذي لم تنتهِ صلاحيته إصابة. وإلا يجيب النموذج، ويقرر فحص قبول هل يجوز إعادة استخدام تلك الإجابة لأشخاص آخرين قبل تخزينها.

## مثال

تستخدم الذاكرة المؤقتة أدناه فهرسًا في الذاكرة لتبقى مكتفية بذاتها؛ وفي الإنتاج ستبدّل `InMemoryVectorIndex` بقاعدة بيانات متجهات خلف الواجهة نفسها.

```typescript
export interface Embedder {
  embed(text: string): Promise<Float32Array>;
}

export interface CacheEntry {
  id: string;
  scope: string;
  normalized: string;
  vector: Float32Array;
  answer: string;
  expiresAt: number;
}

export interface VectorIndex {
  findExact(scope: string, normalized: string): Promise<CacheEntry | undefined>;
  nearest(scope: string, vector: Float32Array): Promise<{ entry: CacheEntry; score: number } | undefined>;
  upsert(entry: CacheEntry): Promise<void>;
}

function cosine(a: Float32Array, b: Float32Array): number {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return na === 0 || nb === 0 ? 0 : dot / Math.sqrt(na * nb);
}

export class InMemoryVectorIndex implements VectorIndex {
  private readonly entries = new Map<string, CacheEntry[]>();

  async findExact(scope: string, normalized: string) {
    return this.entries.get(scope)?.find((e) => e.normalized === normalized);
  }

  async nearest(scope: string, vector: Float32Array) {
    let best: { entry: CacheEntry; score: number } | undefined;
    for (const entry of this.entries.get(scope) ?? []) {
      const score = cosine(vector, entry.vector);
      if (!best || score > best.score) best = { entry, score };
    }
    return best;
  }

  async upsert(entry: CacheEntry) {
    const list = this.entries.get(entry.scope) ?? [];
    this.entries.set(entry.scope, [...list.filter((e) => e.id !== entry.id), entry]);
  }
}

export interface SemanticCacheOptions {
  threshold: number; // e.g. 0.92 for cosine similarity
  ttlMs: number;
  now?: () => number;
}

export type CacheOutcome = "exact-hit" | "semantic-hit" | "miss";

export class SemanticCache {
  private readonly now: () => number;

  constructor(
    private readonly embedder: Embedder,
    private readonly index: VectorIndex,
    private readonly options: SemanticCacheOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  static normalize(text: string): string {
    return text.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
  }

  async getOrCompute(
    scope: string,
    question: string,
    compute: () => Promise<{ answer: string; cacheable: boolean }>,
  ): Promise<{ answer: string; outcome: CacheOutcome; score?: number }> {
    const normalized = SemanticCache.normalize(question);
    const fresh = (e: CacheEntry) => e.expiresAt > this.now();

    const exact = await this.index.findExact(scope, normalized);
    if (exact && fresh(exact)) return { answer: exact.answer, outcome: "exact-hit", score: 1 };

    const vector = await this.embedder.embed(normalized);
    const candidate = await this.index.nearest(scope, vector);
    if (candidate && candidate.score >= this.options.threshold && fresh(candidate.entry)) {
      return { answer: candidate.entry.answer, outcome: "semantic-hit", score: candidate.score };
    }

    const { answer, cacheable } = await compute();
    if (cacheable) {
      await this.index.upsert({
        id: crypto.randomUUID(),
        scope,
        normalized,
        vector,
        answer,
        expiresAt: this.now() + this.options.ttlMs,
      });
    }
    return { answer, outcome: "miss", score: candidate?.score };
  }
}
```

وهذه الذاكرة المؤقتة في مساعد دعم. يتضمن النطاق كل ما يغيّر الإجابة الصحيحة: اللغة المحلية، والنموذج، وإصدار مطالبة النظام. والإجابات التي تذكر طلب المستخدم نفسه غير قابلة للتخزين المؤقت، لأنها ستتسرب إلى الشخص التالي الذي يسأل سؤالًا مشابهًا.

```typescript
interface SupportRequest {
  locale: "en-US" | "fr-CA";
  question: string;
  customerId: string;
}

declare const embedder: Embedder;
declare function askModel(req: SupportRequest): Promise<{ text: string; usedCustomerData: boolean }>;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };

const MODEL = "support-model-2026-10";
const PROMPT_VERSION = "support-prompt-v14";

const faqCache = new SemanticCache(embedder, new InMemoryVectorIndex(), {
  threshold: 0.93,
  ttlMs: 24 * 60 * 60 * 1000,
});

export async function answerSupportQuestion(req: SupportRequest): Promise<string> {
  const scope = [req.locale, MODEL, PROMPT_VERSION].join("|");

  const result = await faqCache.getOrCompute(scope, req.question, async () => {
    const reply = await askModel(req);
    return { answer: reply.text, cacheable: !reply.usedCustomerData };
  });

  metrics.increment("support.cache", { outcome: result.outcome });
  return result.answer;
}
```

ثلاثة خيارات تحمل معظم الأمان. العتبة عالية، لأن الإصابة الكاذبة أسوأ من الإخفاق. وسلسلة النطاق تعني أن تغيير المطالبة يبدأ بصمت ذاكرة مؤقتة جديدة بدلًا من تقديم إجابات كُتبت تحت تعليمات قديمة. وفحص القبول يبقي الإجابات الشخصية خارجًا كليًا.

## متى تستخدمه

- مساعد أو ميزة بحث عالية الحجم حيث تمثل بضع مئات من النوايا معظم الحركة (الأسئلة الشائعة للدعم، ومكاتب المساعدة الداخلية، وأسئلة المنتجات).
- تعتمد الإجابات على السؤال والمعرفة المشتركة، لا على من يسأل.
- الإجابة غير المثالية قليلًا لكن المعقولة مقبولة، أو يمكن عرض الإصابة بوسم «سؤال مشابه».
- كلفة النموذج أو زمن استجابته قيد حقيقي، وتستطيع قياس معدل الإصابة ومعدل الإصابة الكاذبة.
- تحسب أصلًا التضمينات لأسباب أخرى، مثل [التوليد المعزَّز بالاسترجاع](../التوليد-المعزَّز-بالاسترجاع/)، فالبحث الإضافي رخيص.

## متى لا تستخدمه

- تعتمد الإجابات على بيانات لكل مستخدم، أو حالة حية، أو استدعاءات أدوات (حالة الطلبات، وأرصدة الحسابات، والمخزون). خزّن الحقائق المسترجعة مؤقتًا بدلًا من ذلك، أو لا تخزن شيئًا.
- اختلافات الصياغة الصغيرة تغيّر الإجابة: أسئلة قانونية، أو طبية، أو مالية حيث يجب ألا يتصادم «هل أستطيع» و«ألا أستطيع» أبدًا.
- الحركة فريدة في معظمها، مثل الكتابة الإبداعية المفتوحة النهاية أو المحادثات الطويلة متعددة الأدوار، فستكون الإصابات نادرة وكل إخفاق يدفع ثمن تضمين.
- تحتاج سلوكًا حتميًا قابلًا للتدقيق لكل طلب. استخدم ذاكرة مؤقتة بالتطابق التام أو [التذكّر](../التذكّر/) على مدخل قانوني بدلًا من ذلك.
- هدفك إعادة استخدام بادئة مطالبة طويلة ثابتة. فالتخزين المؤقت للمطالبات لدى المزود يفعل ذلك بلا خطر على الصحة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| توفير كبير في الكلفة وزمن الاستجابة على الحركة المتكررة | قد تكون الإصابة خاطئة بثقة، وهو ما لا تكونه أبدًا الذاكرة المؤقتة التامة |
| يلتقط إعادات الصياغة التي تفوّتها المفاتيح التامة | ضبط العتبة يحتاج بيانات موسومة ومراقبة مستمرة |
| يقلل الحمل على واجهات النماذج البرمجية محدودة المعدل | كل إخفاق يدفع الآن ثمن تضمين وبحث متجهات |
| يعطي إجابات متسقة للنية نفسها | خطر تسريب إجابة مستخدم لآخر إن كان النطاق أو القبول خاطئًا |
| يعمل مع أي مزود نماذج | تتقادم الإجابات المخزنة حين تتغير الحقائق، أو المطالبات، أو النماذج |

التوتر المحوري بين معدل الإصابة والصحة. اخفض العتبة فتقدم الذاكرة المؤقتة طلبات أكثر، وأكثر منها خطأً. وارفعها فتصبح الذاكرة المؤقتة آمنة وعديمة الفائدة تقريبًا. واحسمه بالبيانات: اسحب عينات من أزواج الطلبات القريبة من العتبة، وَسِم هل كانت الإجابة المخزنة مقبولة، واختر العتبة التي تبقي معدل الإصابة الكاذبة تحت ميزانية اتفقت عليها مع مالك المنتج. ثم واصل أخذ العينات، لأن الحركة تنجرف.

## ملاحظات التنفيذ

- **النطاق قبل التشابه.** قسّم الفهرس حسب كل ما يغيّر الإجابة الصحيحة: المستأجر، واللغة المحلية، والنموذج، وإصدار مطالبة النظام، وإصدار مدوّنة الاسترجاع. ولا تعتمد أبدًا على التضمين للفصل بينها.
- **وحّد أولًا، وضمّن ثانيًا.** بحث رخيص بالتطابق التام على النص الموحّد يلتقط التكرارات الحرفية دون استدعاء تضمين.
- **احذر النفي والكيانات.** تطمس التضمينات الفرق بين «cancel order» و«cancel subscription». وتضيف بعض الفرق فحص كيانات أو كلمات مفتاحية فوق التشابه، أو تطلب من نموذج صغير تأكيد أن السؤال المخزن والجديد متكافئان قبل تقديم الإصابة.
- **اقبل بحذر.** لا تخزن مؤقتًا إجابات منتجة من بيانات شخصية، أو نتائج أدوات، أو فحوص [حواجز واقية](../الحواجز-الواقية/) فاشلة. ولا تخزن إلا الإجابات التي تسعد بعرضها على أي مستخدم في النطاق.
- **أنهِ الصلاحية عند التغيير.** استخدم مدة صلاحية، وارفع أيضًا إصدارًا في مفتاح النطاق حين تتغير قاعدة المعرفة أو المطالبة.
- **قِس أربعة أرقام.** معدل الإصابة، ومعدل الإصابة الكاذبة (من مراجعة بشرية بالعينات أو بـ[نموذج اللغة الكبير حَكَمًا](../نموذج-اللغة-الكبير-حَكَمًا/))، وزمن الاستجابة المضاف عند الإخفاقات، والمال الموفَّر.
- **اختيار الفهرس مهم على نطاق واسع.** البحث بالقوة الغاشمة مناسب لآلاف المدخلات؛ وبعد ذلك استخدم فهرسًا تقريبيًا مثل رسوم [Hierarchical Navigable Small World](https://en.wikipedia.org/wiki/Hierarchical_navigable_small_world) (HNSW).
- **ليس هو التخزين المؤقت للمطالبات.** يخزن التخزين المؤقت للمطالبات لدى المزود الحالة الداخلية للنموذج لبادئة مطالبة متطابقة وما زال يشغّل التوليد. وهو تام، وآمن، ويوفر رموز المدخلات. والذاكرة المؤقتة الدلالية تتخطى استدعاء النموذج كليًا وتعيد مخرجًا مخزنًا. ويجتمعان جيدًا.
- **اجمعه مع التوجيه.** كثيرًا ما تكون الذاكرة المؤقتة الدلالية المرحلة الأولى قبل [توجيه نماذج اللغة الكبيرة](../توجيه-نماذج-اللغة-الكبيرة/): الإجابات المخزنة أولًا، ثم نموذج صغير، ثم نموذج كبير أخيرًا.

## استخدامات معروفة

- GPTCache، ذاكرة مؤقتة دلالية مفتوحة المصدر من Zilliz، موصوفة في ورقة Fu Bang عام 2023، بمضمِّنات، ومخازن متجهات، ومقيِّمات تشابه قابلة للتوصيل.
- توثّق Azure Cosmos DB نمط ذاكرة مؤقتة دلالية لتطبيقات نماذج اللغة الكبيرة باستخدام بحث المتجهات لديها.
- تشحن RedisVL، مكتبة متجهات Redis لـPython، ذاكرة مؤقتة دلالية لاستجابات نماذج اللغة الكبيرة.
- تقدم LangChain تكاملات ذاكرة مؤقتة دلالية مدعومة بعدة مخازن متجهات، منها Redis.

## أنماط ذات صلة

- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): تدفق البحث الجانبي نفسه بمفاتيح تامة؛ والذاكرة المؤقتة الدلالية تستبدل البحث بالمفتاح ببحث تشابه.
- [التذكّر](../التذكّر/): يخزن مؤقتًا نتائج الدوال النقية بالوسائط التامة؛ صحيح بالبناء، على عكس الذاكرة المؤقتة الدلالية.
- [التضمينات](../التضمينات/): توفر المتجهات التي تقارنها الذاكرة المؤقتة.
- [التوليد المعزَّز بالاسترجاع](../التوليد-المعزَّز-بالاسترجاع/): يستخدم آلية التضمين وبحث المتجهات نفسها لإيجاد وثائق، لا إجابات منتهية.
- [توجيه نماذج اللغة الكبيرة](../توجيه-نماذج-اللغة-الكبيرة/): يقرر أي نموذج يعالج الإخفاق؛ والذاكرة المؤقتة كثيرًا ما تكون أرخص مسار.
- [الحواجز الواقية](../الحواجز-الواقية/): فحوص تعمل قبل قبول إجابة في الذاكرة المؤقتة وقبل تقديم إصابة.
- [إدارة نافذة السياق](../إدارة-نافذة-السياق/): تقلل كلفة كل استدعاء يصل فعلًا إلى النموذج.

## المراجع وقراءات إضافية

- Fu Bang، «GPTCache: An Open-Source Semantic Cache for LLM Applications Enabling Faster Answers and Cost Savings»، Proceedings of the 3rd Workshop for Natural Language Processing Open Source Software (NLP-OSS 2023)، Association for Computational Linguistics، 2023. <https://aclanthology.org/2023.nlposs-1.24/>
- مستودع مشروع GPTCache، Zilliz. <https://github.com/zilliztech/GPTCache>
- Microsoft، «Semantic cache for large language models»، توثيق Azure Cosmos DB. <https://learn.microsoft.com/en-us/azure/cosmos-db/gen-ai/semantic-cache>
- Anthropic، «Prompt caching»، توثيق المطورين لـClaude. <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Yu. A. Malkov وD. A. Yashunin، «Efficient and Robust Approximate Nearest Neighbor Search Using Hierarchical Navigable Small World Graphs»، IEEE Transactions on Pattern Analysis and Machine Intelligence، 2020. <https://arxiv.org/abs/1603.09320>
- Nils Reimers وIryna Gurevych، «Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks»، EMNLP-IJCNLP 2019. <https://arxiv.org/abs/1908.10084>
- Wikipedia، «Cache (computing)». <https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia، «Vector database». <https://en.wikipedia.org/wiki/Vector_database>
