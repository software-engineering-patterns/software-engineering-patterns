---
title: الطلب المجمّع
slug: الطلب-المجمّع
category: api-design
kind: pattern
summary: دع العميل يرسل عمليات كثيرة من النوع نفسه في استدعاء واجهة برمجية واحد ويستعيد نتيجة واحدة لكل عملية.
aliases:
  - الطلب المجمّع
  - العملية الدفعية
  - الطلب الجماعي
  - حزمة الطلبات
  - Batch Request
  - Batch Operation
  - Bulk Request
  - Request Bundle
tags:
  - http
  - rest
  - performance
  - latency
related:
  - دفعة-الطلبات
  - التجميع-في-البوابة
  - الإدخال-والإخراج-الثرثار
  - مفتاح-عدم-التكرار
  - العملية-طويلة-الأمد
  - تفاصيل-المشكلة
  - تحديد-المعدل
---
# الطلب المجمّع

## ملخص

يدع الطلب الدفعي العميل يطلب من واجهة برمجية أداء عمليات كثيرة من النوع نفسه، مثل جلب 50 طلبًا أو تعديل 200 مستوى مخزون، في استدعاء واحد. يعالج الخادم البنود، إما كلها أو لا شيء أو باستقلال، ويعيد نتيجة واحدة لكل بند بترتيب متوقع. فتقايض واجهة بسيطة باستدعاء لكل مورد مقابل رحلات ذهاب وإياب أقل بكثير وعقد واضح للنجاح الجزئي.

## أسماء أخرى

العملية الدفعية (Batch Operation)، والطلب الجماعي (Bulk Request)، وحزمة الطلبات (Request Bundle، الاسم الذي يستخدمه Zimmermann وزملاؤه في *Patterns for API Design*). وتسمّي API Improvement Proposals لدى Google الدوال المفردة `BatchGet`، و`BatchCreate`، و`BatchUpdate`، و`BatchDelete`.

## الغرض

تقليل عدد رحلات الشبكة التي يحتاجها العميل للتصرف في موارد كثيرة، مع إبقاء نتائج كل بند صريحة وجعل دلالات الإخفاق (ذري أو جزئي) جزءًا من العقد لا مصادفة.

## المشكلة

يزامن تطبيق إدارة مستودعات أعداد المخزون مع واجهة مخزون برمجية بعد كل جرد دوري. يلمس الجرد النموذجي 300 وحدة SKU (وحدات حفظ المخزون). وتقدم الواجهة البرمجية `PATCH /v1/stock-levels/{sku}`، فيجري التطبيق 300 استدعاء. وعبر اتصال هاتف بـ150 ملّي ثانية من [تأخير الذهاب والإياب](https://en.wikipedia.org/wiki/Round-trip_delay)، حتى بحفنة من الاتصالات المتوازية تستغرق المزامنة عدة ثوانٍ، وتحرق البطارية، وتصطدم بحد المعدل لكل عميل في منتصف الطريق. وحين تفشل في المنتصف، لا يعرف أحد أي التعديلات وصلت: للتطبيق 180 نجاحًا، و3 أخطاء تحقق، و117 طلبًا لم تغادر الجهاز أبدًا.

ويعاني جانب الخادم أيضًا. يدفع كل استدعاء ثمن المصادقة، والتوجيه، والتسجيل، ومعاملة قاعدة بيانات. وثلاثمئة معاملة صغيرة تكلّف أكثر بكثير من معاملة واحدة تلمس 300 صف.

هذا [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/) عند حدود الواجهة البرمجية. والإصلاح أن يُترك العميل يقول «افعل كل هذه» في رسالة واحدة، وأن يُعرّف بدقة ما يعود حين يتعذر فعل بعضها.

## السياق والقوى المؤثرة

- **يهيمن الكمون على الاستدعاءات الصغيرة.** للحمولات الصغيرة، تكلّف رحلة الذهاب والإياب أكثر بكثير من العمل. واستدعاءات أقل تعني عملاء أسرع.
- **الكلفة الإضافية لكل طلب حقيقية.** تُدفع المصادقة، ومصافحات TLS (أمن طبقة النقل) على الاتصالات الجديدة، والتسجيل، وفحوص الحصص مرة لكل استدعاء.
- **يحتاج العملاء معرفة ما حدث لكل بند.** «500 Internal Server Error» واحد لدفعة من 300 عديم الفائدة.
- **الذرية مطلوبة أحيانًا وضارة أحيانًا.** يجب أن تنجح ساقا التحويل المصرفي معًا؛ و300 تعديل مخزون مستقل ربما ينبغي ألا تفشل معًا لأن وحدة SKU واحدة مجهولة.
- **الدفعات غير المحدودة خطرة.** تصبح دفعة من مليون بند متجه حجب خدمة، وانتهاء مهلة طلب، وقفزة ذاكرة.
- **يجب أن تكون إعادات المحاولة آمنة.** لا يعرف العميل الذي تنتهي مهلته عند دفعة أي البنود طُبّقت.
- **تصبح دلالات HTTP أضبب.** لا يستطيع رمز حالة واحد وصف 300 نتيجة، ولا تستطيع الذاكرات المؤقتة تخزين دفعة `POST` كما تخزن استجابات `GET` المفردة.

## الحل

أضف دالة دفعية مخصصة لكل عملية يؤديها العملاء فعلًا بالجملة. يحمل الطلب مصفوفة طلبات فرعية؛ وتحمل الاستجابة مصفوفة نتائج بالترتيب نفسه. واجعل ثلاثة قرارات صريحة في العقد:

1. **الذرية.** إما أن تكون الدفعة كلها وحدة [ذرية](https://en.wikipedia.org/wiki/Atomicity_(database_systems)) واحدة (تنجح البنود كلها أو لا يُطبّق أي منها)، أو تكون البنود مستقلة وتبلّغ الاستجابة عن كل نتيجة. يتطلب AIP-231 لدى Google أن تكون دوال الجلب الدفعي ذرية، ويتطلب AIP-233 أن يكون الإنشاء الدفعي المتزامن ذريًا، مسموحًا بالنجاح الجزئي فقط للدفعات غير المتزامنة التي تختاره صراحة. وواجهات برمجية أخرى، مثل واجهة bulk في Elasticsearch، غير ذرية تصميمًا. اختر سلوكًا واحدًا لكل دالة، أو قدّم علمًا، ووثّقه.
2. **الحدود.** حدّد عدد البنود (مثلًا 100 أو 1,000) وحجم الحمولة. ارفض الدفعات الزائدة الحجم بـ`400` أو `413` وأخبر العميل بالحد.
3. **شكل النتيجة.** للدفعات الذرية، أعد إما كل النتائج أو خطأً واحدًا. وللدفعات غير الذرية، أعد `200` (أو `207 Multi-Status` إن تبنيت أعراف WebDAV) بمدخل لكل بند يحمل إما النتيجة أو خطأً، ويُفضّل بصيغة [تفاصيل المشكلة](../تفاصيل-المشكلة/).

المشاركون:

- **العميل**: يجمع العمليات ويقسمها إلى دفعات لا تتجاوز الحد.
- **نقطة الدفعة**: تتحقق من الغلاف (الحجم، والمكررات، والتفويض)، ثم توزع البنود.
- **معالج البند**: منطق النطاق نفسه الذي تستخدمه نقطة البند المفرد، حتى لا ينجرف الاثنان.
- **مجمّع النتائج**: يربط كل بند بنتيجته، محافظًا على الترتيب.

ثمة طرازان. تطبّق الدفعة **المتجانسة** نوع عملية واحدًا على موارد كثيرة (`POST /v1/stock-levels:batchUpdate`). وتغلّف الدفعة **غير المتجانسة** أو دفعة الغلاف طلبات HTTP اعتباطية في استدعاء واحد، كما تفعل نقطة `$batch` في Microsoft Graph وطلبات الدفعات في OData. والدفعات المتجانسة أبسط في التحقق، والتفويض، والتشغيل في معاملة قاعدة بيانات واحدة؛ ففضّلها ما لم يحتج العملاء فعلًا خلط العمليات.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant B as Batch endpoint
    participant P as Item processor
    participant DB as Database
    C->>B: POST /stock-levels:batchUpdate (items 1..n)
    B->>B: validate size, duplicates, auth
    alt atomic
        B->>DB: begin transaction
        loop each item
            B->>P: apply(item)
            P->>DB: update row
        end
        B->>DB: commit (or roll back on first error)
        B-->>C: 200 all results, or one error
    else non-atomic
        loop each item
            B->>P: apply(item)
            P-->>B: result or error
        end
        B-->>C: 200 results[i] = ok or problem
    end
```

يرسل العميل غلافًا واحدًا. ترفض النقطة الغلاف كله مبكرًا حين يكون الغلاف نفسه غير صالح (بنود كثيرة جدًا، أو مفاتيح مكررة، أو صلاحية مفقودة). وإلا تشغّل كل بند عبر المعالج نفسه الذي تستخدمه نقطة البند المفرد. وفي الوضع الذري، يتراجع أول إخفاق عن كل شيء وتسمّي الاستجابة الفهرس الفاشل. وفي الوضع غير الذري، يحصل كل بند على نتيجته الخاصة عند الفهرس نفسه الذي كان له في الطلب.

## مثال

تكشف خدمة مخزون تعديلًا دفعيًا غير ذري بوضع ذري اختياري. ويعيد كل بند استخدام تحقق البند المفرد ومنطق نطاقه.

```typescript
interface StockAdjustment {
  sku: string;
  delta: number; // positive to receive stock, negative to pick
  reason: "cycle-count" | "damage" | "receipt";
}

interface Problem {
  type: string;
  title: string;
  status: number;
  detail?: string;
}

type ItemResult =
  | { ok: true; sku: string; onHand: number }
  | { ok: false; sku: string; problem: Problem };

interface BatchAdjustRequest {
  requestId: string; // idempotency key for the whole batch
  atomic?: boolean;
  items: StockAdjustment[];
}

interface BatchAdjustResponse {
  results: ItemResult[];
}

const MAX_BATCH = 100;

class DomainError extends Error {
  constructor(public readonly problem: Problem) {
    super(problem.title);
  }
}

class BatchRejected extends Error {
  constructor(public readonly problem: Problem & { failedIndex?: number }) {
    super(problem.title);
  }
}

interface StockRepository {
  transaction<T>(work: (tx: StockRepository) => Promise<T>): Promise<T>;
  adjust(sku: string, delta: number): Promise<number>; // returns new on-hand
  exists(sku: string): Promise<boolean>;
}

interface ResultStore {
  get(requestId: string): Promise<BatchAdjustResponse | undefined>;
  put(requestId: string, response: BatchAdjustResponse): Promise<void>;
}

export class StockBatchService {
  constructor(
    private readonly repo: StockRepository,
    private readonly results: ResultStore,
  ) {}

  async batchAdjust(request: BatchAdjustRequest): Promise<BatchAdjustResponse> {
    this.validateEnvelope(request);

    const previous = await this.results.get(request.requestId);
    if (previous) return previous; // safe replay after a client timeout

    const response = request.atomic
      ? await this.runAtomic(request.items)
      : await this.runIndependent(request.items);

    await this.results.put(request.requestId, response);
    return response;
  }

  private validateEnvelope({ items }: BatchAdjustRequest): void {
    if (items.length === 0 || items.length > MAX_BATCH) {
      throw new BatchRejected({
        type: "https://api.example.com/problems/batch-size",
        title: "Batch size out of range",
        status: 400,
        detail: `Send between 1 and ${MAX_BATCH} items; got ${items.length}.`,
      });
    }
    const seen = new Set<string>();
    items.forEach((item, index) => {
      if (seen.has(item.sku)) {
        throw new BatchRejected({
          type: "https://api.example.com/problems/duplicate-item",
          title: "Duplicate SKU in batch",
          status: 400,
          detail: `SKU ${item.sku} appears more than once.`,
          failedIndex: index,
        });
      }
      seen.add(item.sku);
    });
  }

  private async applyOne(repo: StockRepository, item: StockAdjustment): Promise<ItemResult> {
    if (!Number.isInteger(item.delta) || item.delta === 0) {
      throw new DomainError({
        type: "https://api.example.com/problems/invalid-delta",
        title: "Delta must be a non-zero integer",
        status: 400,
      });
    }
    if (!(await repo.exists(item.sku))) {
      throw new DomainError({
        type: "https://api.example.com/problems/unknown-sku",
        title: "Unknown SKU",
        status: 404,
        detail: item.sku,
      });
    }
    const onHand = await repo.adjust(item.sku, item.delta);
    return { ok: true, sku: item.sku, onHand };
  }

  private async runIndependent(items: StockAdjustment[]): Promise<BatchAdjustResponse> {
    const results: ItemResult[] = [];
    for (const item of items) {
      try {
        results.push(await this.repo.transaction((tx) => this.applyOne(tx, item)));
      } catch (error) {
        if (!(error instanceof DomainError)) throw error; // infrastructure failure: fail the call
        results.push({ ok: false, sku: item.sku, problem: error.problem });
      }
    }
    return { results };
  }

  private async runAtomic(items: StockAdjustment[]): Promise<BatchAdjustResponse> {
    return this.repo.transaction(async (tx) => {
      const results: ItemResult[] = [];
      for (const [index, item] of items.entries()) {
        try {
          results.push(await this.applyOne(tx, item));
        } catch (error) {
          if (error instanceof DomainError) {
            throw new BatchRejected({ ...error.problem, failedIndex: index });
          }
          throw error;
        }
      }
      return { results };
    });
  }
}
```

وعلى العميل، يقسم التطبيق الجرد الدوري إلى قطع لا تتجاوز حد الخادم، ويحتفظ بإخفاقات كل بند ليراجعها المستخدم، ويعيد استخدام `requestId` نفسه إن اضطر لإعادة إرسال قطعة.

```typescript
async function syncCycleCount(adjustments: StockAdjustment[], countId: string): Promise<ItemResult[]> {
  const failures: ItemResult[] = [];
  for (let start = 0; start < adjustments.length; start += MAX_BATCH) {
    const chunk = adjustments.slice(start, start + MAX_BATCH);
    const body: BatchAdjustRequest = { requestId: `${countId}:${start}`, items: chunk };

    const response = await fetch("https://inventory.example.com/v1/stock-levels:batchAdjust", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw new Error(`Batch starting at ${start} rejected: ${response.status}`);

    const { results } = (await response.json()) as BatchAdjustResponse;
    failures.push(...results.filter((r) => !r.ok));
  }
  return failures; // show these to the warehouse supervisor
}
```

ثلاثة تفاصيل مهمة. ترفض أخطاء الغلاف (بنود كثيرة جدًا، ووحدات SKU مكررة) الاستدعاء كله، لأنها تعني أن العميل بنى الدفعة خطأً. وتصبح أخطاء النطاق في بند واحد مدخلًا في `results` في الوضع غير الذري وتُجهض المعاملة في الوضع الذري. وتُفشل أخطاء البنية التحتية، مثل فقد اتصال قاعدة البيانات، الاستدعاء كله في الوضعين، لأن الخادم لا يستطيع ضمان أي نتيجة؛ ثم تدع النتيجة المخزنة تحت `requestId` العميل يعيد المحاولة دون تطبيق مزدوج (انظر [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/)).

## متى تستخدمه

- يتصرف العملاء روتينيًا في موارد كثيرة من النوع نفسه دفعة واحدة: الاستيراد الجماعي، ومهام المزامنة، وإجراءات التحديد المتعدد في واجهة المستخدم.
- يهيمن كمون رحلة الذهاب والإياب أو الكلفة الإضافية لكل طلب على كلفة كل عملية.
- حد معدل الطلبات لكل عميل، لا حجم البيانات، هو ما يبطئ العملاء.
- تحتاج عدة تغييرات أن تُثبّت معًا، والموارد تعيش في مخزن بيانات واحد يستطيع تشغيل معاملة واحدة.
- يعاني عملاء الهاتف أو ذوو الكمون العالي مع استدعاءات صغيرة كثيرة.

## متى لا تستخدمه

- العمليات نادرة أو دائمًا على مورد واحد. نقطة الدفعة مساحة سطح إضافية للتأمين، والتوثيق، والاختبار.
- العمل لكل بند بطيء أو الدفعة قد تكون ضخمة. استخدم [العملية طويلة الأمد](../العملية-طويلة-الأمد/) أو استيرادًا قائمًا على ملف بدلًا من إبقاء طلب HTTP مفتوحًا لدقائق.
- تحتاج ذرية عبر الخدمات. لا تستطيع نقطة دفعة جعل الكتابات في ثلاث خدمات مختلفة ذرية؛ هذا يستدعي [الملحمة](../الملحمة/) أو إعادة تصميم.
- يجعل تعدد الإرسال في HTTP/2 أو HTTP/3 أصلًا الطلبات الصغيرة الكثيرة رخيصة لعملائك، وستفقد تخزين HTTP المؤقت لاستجابات `GET` المفردة بتجميع القراءات في دفعات.
- «الدفعة» تخلط عمليات غير مترابطة عبر خلفيات مختلفة. هذا [التجميع في البوابة](../التجميع-في-البوابة/)، لا دالة دفعية للنطاق.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| رحلات ذهاب وإياب أقل بكثير وكلفة إضافية أقل لكل طلب | عقود طلب واستجابة أكبر وأعقد |
| ذرية اختيارية عبر بنود كثيرة في مخزن واحد | دلالات النجاح الجزئي سهلة الخطأ على الجانبين |
| تجعل نتائج كل بند الصريحة مهام المزامنة قابلة للاستعادة | قد يؤخر بند بطيء واحد الاستجابة كلها |
| يستطيع الخادم تحسين العمل الجماعي (معاملة واحدة، واستعلام واحد) | يتجاوز تخزين HTTP المؤقت ومعنى رمز الحالة الواحد |
| يخفف الضغط عن حدود المعدل القائمة على عدد الطلبات | يجب أن يعد تحديد المعدل والتفويض البنود، لا الاستدعاءات |

التوتر المحوري بين الكفاءة والوضوح. واجهة مورد لكل استدعاء سهلة الفهم: طلب واحد، ورمز حالة واحد، ومدخل ذاكرة مؤقتة واحد. وتجعل الدالة الدفعية العملاء سريعين والخوادم كفؤة، لكنها تطوي نتائج كثيرة في استجابة واحدة وتجبر الجانبين على معالجة الإخفاق الجزئي. أبقِ الدفعات متجانسة، ومحدودة، وصريحة بشأن الذرية، وأعد استخدام منطق البند المفرد، فيبقى الوضوح في الغالب.

## ملاحظات التنفيذ

- **حافظ على الترتيب.** أعد النتائج بترتيب الطلب، بالطول نفسه، حتى يستطيع العملاء مزاوجة الطلبات والنتائج دون تخمين.
- **تحقق من الغلاف قبل أي عمل.** ينبغي فحص حدود الحجم، والمفاتيح المكررة، والتفويض لكل مورد مشار إليه مقدمًا.
- **عُدّ البنود للحصص.** إن استطاع استدعاء واحد إجراء 100 كتابة، فسياسة [تحديد المعدل](../تحديد-المعدل/) تعد الاستدعاءات أكرم 100 مرة مما ينبغي.
- **اجعل إعادات المحاولة آمنة.** اقبل مفتاح عدم تكرار للدفعة، أو اجعل كل بند عديم التكرار (اضبط قيمًا مطلقة بدلًا من الفروق، أو احمل مفاتيح لكل بند).
- **لا تخترع مسار كود ثانيًا.** ينبغي أن تستدعي نقطة الدفعة منطق النطاق نفسه الذي تستدعيه نقطة البند المفرد. والتباعد بين الاثنين مصدر علل تقليدي.
- **للقراءات الدفعية، قرر ما يعنيه البند المفقود.** يُفشل AIP-231 الـ`BatchGet` كله حين يكون أي مورد مفقودًا، ما يبقي شكل الاستجابة بسيطًا؛ وإعادة «غير موجود» لكل بند هي البديل.
- **اختبر الحواف.** دفعة فارغة، ودفعة بالحجم الأقصى، والأقصى زائد واحد، والمكررات، وبند فاشل واحد في كل موضع، وانهيار في المنتصف.
- **ميّزه عن التجميع على جانب العميل.** يصف نمط [دفعة الطلبات](../دفعة-الطلبات/) من أدبيات الأنظمة الموزعة مكتبة عميل تجمع طلبات مستقلة كثيرة في رسالة شبكة واحدة إلى عقدة خادم من أجل الإنتاجية. إنه تقنية تنفيذ داخل بروتوكول؛ والطلب الدفعي دالة في عقد واجهة برمجية عامة.

## استخدامات معروفة

- تتبع واجهات Google Cloud البرمجية AIP-231 وAIP-233 حتى AIP-235 لدوال `BatchGet`، و`BatchCreate`، و`BatchUpdate`، و`BatchDelete`.
- يدعم Microsoft Graph تجميع JSON: حتى 20 طلبًا اعتباطيًا في استدعاء `POST /$batch` واحد، بترتيب `dependsOn` اختياري.
- تقبل واجهات Google Workspace البرمجية مثل Gmail طلبات دفعية متعددة الأجزاء تغلّف استدعاءات واجهة برمجية كثيرة.
- يعرّف OData طلبات `$batch` بمجموعات تغيير تُطبّق ذريًا.
- تفهرس واجهة `_bulk` في Elasticsearch مستندات كثيرة وتحدّثها وتحذفها في طلب واحد وتبلّغ عن نتائج كل بند.

## أنماط ذات صلة

- [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/): النمط المضاد الذي تزيله الدالة الدفعية عند حدود الواجهة البرمجية.
- [دفعة الطلبات](../دفعة-الطلبات/): الجمع على جانب العميل للطلبات على السلك؛ تقنية تنفيذ لا دالة واجهة برمجية.
- [التجميع في البوابة](../التجميع-في-البوابة/): استدعاء واحد موزّع على عدة خدمات مختلفة؛ بينما تضرب الدفعة خدمة واحدة ببنود كثيرة.
- [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/): يجعل إعادة محاولة دفعة بعد انتهاء مهلة آمنة.
- [العملية طويلة الأمد](../العملية-طويلة-الأمد/): الشكل الصحيح حين تستغرق الدفعة أطول من طلب HTTP واحد.
- [تفاصيل المشكلة](../تفاصيل-المشكلة/): صيغة قياسية لكل خطأ على مستوى البند.
- [تحديد المعدل](../تحديد-المعدل/): يجب أن يحسب البنود، لا الاستدعاءات فقط، حالما توجد الدفعات.

## المراجع وقراءات إضافية

- Google، «AIP-231: Batch methods: Get»، API Improvement Proposals. <https://google.aip.dev/231>
- Google، «AIP-233: Batch methods: Create»، API Improvement Proposals. <https://google.aip.dev/233>
- JJ Geewax، *API Design Patterns*، Manning، 2021. يغطي العمليات الدفعية إلى جانب الدوال القياسية والمخصصة الأخرى. <https://www.manning.com/books/api-design-patterns>
- Olaf Zimmermann وMirko Stocker وDaniel Lübke وUwe Zdun وCesare Pautasso، *Patterns for API Design: Simplifying Integration with Loosely Coupled Message Exchanges*، Addison-Wesley، 2022. يصف نمط Request Bundle. <https://www.informit.com/store/patterns-for-api-design-simplifying-integration-with-9780137670109>
- Microsoft، «Combine multiple HTTP requests using JSON batching»، توثيق Microsoft Graph. <https://learn.microsoft.com/en-us/graph/json-batching>
- Google، «Batching requests»، أدلة Gmail API. <https://developers.google.com/workspace/gmail/api/guides/batch>
- Microsoft، «Chatty I/O antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Unmesh Joshi، *Patterns of Distributed Systems*، Addison-Wesley، 2023. يصف Request Batch، النظير على جانب العميل.
- ويكيبيديا، «Batch processing». <https://en.wikipedia.org/wiki/Batch_processing>
