---
title: المعمارية القائمة على الخلايا
slug: المعمارية-القائمة-على-الخلايا
category: architecture
kind: pattern
summary: شغّل نسخًا كثيرة كاملة مستقلة من حمل العمل، تُسمّى خلايا، تخدم كلٌّ منها مجموعة فرعية ثابتة من العملاء خلف موجّه رقيق، فلا يؤثر أي إخفاق أو نشر سيئ إلا في خلية واحدة.
aliases:
  - المعمارية القائمة على الخلايا
  - المعمارية الخلوية
  - معمارية الخلايا
  - Cell-Based Architecture
  - Cellular architecture
  - Cell architecture
tags:
  - resilience
  - blast-radius
  - scalability
  - multitenancy
related:
  - الحاجز-المانع
  - التجزئة-المخلوطة
  - طوابع-النشر
  - الاستقرار-الساكن
  - معمارية-عدم-المشاركة
  - تعدد-المستأجرين
  - الجار-المزعج
  - التقسيم-الأفقي
---
# المعمارية القائمة على الخلايا

## ملخص

تقسم المعمارية القائمة على الخلايا الخدمة إلى نسخ كثيرة متطابقة مستقلة تمامًا تُسمّى خلايا. تشغّل كل خلية الحزمة كاملة (الحوسبة، والتخزين، والطوابير) ولا تخدم إلا العملاء المسندين إليها، ويرسل موجّه خلايا بسيط عن قصد كل طلب إلى الخلية الصحيحة. فلا يستطيع خلل، أو حمل زائد، أو طلب سام، أو نشر سيئ إسقاط أكثر من خلية واحدة، فيكون نطاق الضرر جزءًا من عملائك بدلًا منهم جميعًا.

## أسماء أخرى

المعمارية الخلوية، ومعمارية الخلايا. تستخدم AWS «المعمارية القائمة على الخلايا» في إرشادات Well-Architected. ونمط [طوابع النشر](../طوابع-النشر/) من Microsoft قريب وثيق بتركيز مختلف (انظر أدناه). ولا تخلطها بـ«المعمارية المرجعية القائمة على الخلايا» من WSO2، التي تستخدم «الخلية» لمجموعة من الخدمات المصغرة خلف بوابة واحدة.

## الغرض

احتواء أثر أي إخفاق منفرد في جزء محدود قابل للتنبؤ من حمل العمل، والتوسع بإضافة خلايا بحجم معروف مختبر بدلًا من تنمية نشر واحد أكبر فأكبر.

## المشكلة

تخيّل واجهة برمجية للمدفوعات تخدم 20,000 تاجر من نشر إقليمي واحد: موازن حمل واحد، وأسطول واحد من خوادم التطبيقات، وعنقود قاعدة بيانات واحد، وطابور واحد. إنها موسعة أفقيًا ومكررة عبر مناطق التوافر، فالخادم الميت حدث لا يُذكر. ثم يبدأ تاجر واحد بإرسال دفعة مشوهة تُطلق استعلامًا مرضيًا. فيتجمد معالج قاعدة البيانات عند أقصاه، ويقفز زمن استجابة كل تاجر، ويسقط الإقليم كله. وفي الشهر التالي، يحمل تغيير تهيئة نُشر على الأسطول خطأً مطبعيًا، ومرة أخرى يتأثر كل تاجر دفعة واحدة.

حماك التكرار من إخفاق العتاد، لكن لا من الإخفاقات التي تهيمن فعلًا على النطاق الكبير: النشرات السيئة، وأخطاء التهيئة، والمدخلات السامة، وحمل مستأجر واحد يؤذي الجميع. هذه إخفاقات مترابطة. تضرب كل نسخة لأن كل نسخة تشغّل الشيفرة نفسها، والتهيئة نفسها، وتتشارك مخزن البيانات نفسه. والنشر يواصل النمو، فسيكون الإخفاق التالي أكبر من سابقه، وأنت تعمل بنطاق لم تختبره قط.

## السياق والقوى المؤثرة

- **الإخفاقات المترابطة تهيمن.** تغييرات الشيفرة والتهيئة، لا انهيارات الأقراص، تسبب أغلب التوقفات الكبيرة.
- **المكوّنات المشتركة تنشر الإخفاقات.** أي قاعدة بيانات، أو ذاكرة تخزين مؤقت، أو طابور يستخدمه كل العملاء طريق لوصول مشكلة واحدة إلى الجميع.
- **النطاق المتجاوز للحدود المختبرة محفوف بالمخاطر.** تتصرف الأنظمة بشكل مختلف عند أحجام لم يختبر أحد حملها.
- **للعملاء أحجام مختلفة جدًا.** قد يهيمن بضعة مستأجرين ثقيلين على نشر مشترك (مشكلة [الجار المزعج](../الجار-المزعج/)).
- **بعض البيانات والوظائف عامة.** البحث عن الحسابات، والفوترة، والمصادقة قد لا تتقسم بنظافة.
- **كل نسخة إضافية تكلّف مالًا وجهدًا تشغيليًا.** الخلايا الصغيرة الكثيرة تهدر السعة؛ والكبيرة القليلة تقدّم عزلًا قليلًا.

## الحل

قسّم حمل العمل بمفتاح تقسيم، عادةً معرّف العميل، أو المستأجر، أو الحساب، وأسند كل مفتاح إلى خلية واحدة بالضبط. كل خلية نشر كامل مكتفٍ ذاتيًا للخدمة بمخازن بياناته. ولا تتشارك الخلايا شيئًا وقت التشغيل ولا يستدعي بعضها بعضًا. وضع في المقدمة موجّه خلايا يبحث عن الخلية لكل طلب ويمرره، ولا شيء أكثر.

المشاركون:

- **الخلية**: نسخة كاملة مستقلة من حمل العمل بحجم أقصى ثابت. والخلايا متطابقة في الشيفرة والتهيئة (عدا هويتها) وتُنشر واحدة تلو الأخرى.
- **مفتاح التقسيم**: البعد المستخدم لتقسيم العمل، يُختار بحيث يلمس كل طلب تقريبًا مفتاحًا واحدًا بالضبط.
- **موجّه الخلايا**: أرق طبقة ممكنة تخطّط مفتاح تقسيم إلى خلية وتمرر الطلب. لا يحمل منطق عمل، لأنه المكوّن المشترك الوحيد المتبقي وإخفاقه سيؤثر في كل خلية.
- **مستوى التحكم**: يقرر وضع الخلايا للمفاتيح الجديدة، وينشئ الخلايا ويتقاعدها، ويرحّل المفاتيح بين الخلايا، وينشر التخطيط الذي يقرأه الموجّه. وهو خارج مسار الطلب.
- **تخطيط الخلايا**: الجدول من مفتاح التقسيم إلى الخلية، يخزّنه الموجّه مؤقتًا حتى تواصل الطلبات التدفق حتى لو كان مستوى التحكم متوقفًا.

انشر التغييرات خلية تلو خلية، بدءًا بخلية كناري قليلة الحركة، وانتظر بين الموجات. فيؤذي التغيير السيئ حينها خلية واحدة ويُتراجع عنه قبل أن يصل إلى الأخرى. وانمُ بإضافة الخلايا، لا بجعل خلية أكبر من الحجم الذي اختبرته أبدًا.

## البنية

```mermaid
flowchart TB
    C[Clients] --> RT[Cell router<br/>key to cell lookup]
    CP[Control plane<br/>placement, migration] -. publishes mapping .-> RT
    RT --> C1
    RT --> C2
    RT --> C3
    subgraph C1[Cell 1: merchants A]
      A1[API] --> Q1[Queue] --> W1[Workers]
      A1 --> D1[(Database)]
      W1 --> D1
    end
    subgraph C2[Cell 2: merchants B]
      A2[API] --> Q2[Queue] --> W2[Workers]
      A2 --> D2[(Database)]
      W2 --> D2
    end
    subgraph C3[Cell 3: merchants C]
      A3[API] --> Q3[Queue] --> W3[Workers]
      A3 --> D3[(Database)]
      W3 --> D3
    end
```

يصل الطلب إلى الموجّه، الذي يبحث عن خلية التاجر في تخطيطه المخزن مؤقتًا ويمرر الطلب. وداخل الخلية، كل ما يلمسه الطلب ينتمي إلى تلك الخلية. ويحدّث مستوى التحكم التخطيط حين يضع تجارًا جددًا أو ينقل موجودين، لكن الموجّه يواصل العمل من آخر تخطيط معروف إن كان مستوى التحكم غير متاح. وإن أخفقت الخلية 2، لا يلاحظ تجار الخليتين 1 و3 شيئًا.

## مثال

يعمل موجّه خلايا TypeScript هذا عند حافة واجهة برمجية للمدفوعات. يحتفظ بنسخة محلية من تخطيط الخلايا، ويحدّثها في الخلفية، ويواصل الخدمة من آخر نسخة جيدة حين يفشل التحديث (شكل من [الاستقرار الساكن](../الاستقرار-الساكن/)). ويعالج أيضًا قطعة واحدة من تنسيق مستوى التحكم: التجار قيد الترحيل بين الخلايا تُوقف كتاباتهم لفترة وجيزة.

```typescript
interface Cell {
  id: string;
  baseUrl: string;
}

type Placement =
  | { state: "active"; cellId: string }
  | { state: "migrating"; fromCellId: string; toCellId: string };

interface CellMapping {
  version: number;
  cells: Record<string, Cell>;
  merchants: Record<string, Placement>;
}

export class UnknownMerchantError extends Error {}
export class MerchantMigratingError extends Error {}

export class CellRouter {
  private mapping: CellMapping | undefined;

  constructor(
    private readonly loadMapping: () => Promise<CellMapping>,
    private readonly onRefreshError: (error: unknown) => void = console.error,
  ) {}

  async start(refreshMs = 15_000): Promise<void> {
    this.mapping = await this.loadMapping(); // must succeed once at boot
    setInterval(() => void this.refresh(), refreshMs).unref?.();
  }

  private async refresh(): Promise<void> {
    try {
      const next = await this.loadMapping();
      if (!this.mapping || next.version > this.mapping.version) this.mapping = next;
    } catch (error) {
      this.onRefreshError(error); // keep routing with the last known mapping
    }
  }

  resolve(merchantId: string, isWrite: boolean): Cell {
    const mapping = this.mapping;
    if (!mapping) throw new Error("router not started");
    const placement = mapping.merchants[merchantId];
    if (!placement) throw new UnknownMerchantError(merchantId);

    if (placement.state === "migrating") {
      if (isWrite) throw new MerchantMigratingError(merchantId);
      return mapping.cells[placement.fromCellId]!; // reads stay on the source until cut-over
    }
    return mapping.cells[placement.cellId]!;
  }

  async forward(request: Request): Promise<Response> {
    const merchantId = request.headers.get("x-merchant-id");
    if (!merchantId) return new Response("missing x-merchant-id", { status: 400 });

    const isWrite = !["GET", "HEAD", "OPTIONS"].includes(request.method);
    try {
      const cell = this.resolve(merchantId, isWrite);
      const url = new URL(request.url);
      const target = new URL(url.pathname + url.search, cell.baseUrl);
      const init: RequestInit & { duplex?: "half" } = {
        method: request.method,
        headers: request.headers,
        body: isWrite ? request.body : undefined,
        duplex: isWrite ? "half" : undefined,
        signal: AbortSignal.timeout(5_000),
      };
      const response = await fetch(target, init);
      const headers = new Headers(response.headers);
      headers.set("x-served-by-cell", cell.id);
      return new Response(response.body, { status: response.status, headers });
    } catch (error) {
      if (error instanceof UnknownMerchantError) return new Response("unknown merchant", { status: 404 });
      if (error instanceof MerchantMigratingError) {
        return new Response("temporarily unavailable", { status: 503, headers: { "retry-after": "5" } });
      }
      throw error;
    }
  }
}
```

توصيله قصير، وهذا هو المقصود: لا منطق عمل للموجّه وتقريبًا لا تبعيات.

```typescript
const router = new CellRouter(async () => {
  // In production: a versioned object in highly available storage, written by the control plane.
  const res = await fetch("https://control-plane.internal/cell-mapping.json", { signal: AbortSignal.timeout(2_000) });
  if (!res.ok) throw new Error("mapping fetch failed: " + res.status);
  return (await res.json()) as CellMapping;
});

await router.start();

export default { fetch: (request: Request) => router.forward(request) };
```

قراران أهم من الشيفرة. التخطيط بيانات ساكنة يخزّنها الموجّه مؤقتًا، فيوقف توقف مستوى التحكم الوضع الجديد والترحيلات لكن لا الحركة. ويرفض الموجّه الكتابات لتاجر في منتصف الترحيل بدلًا من المخاطرة بالكتابة إلى خليتين، مقايضًا بضع ثوانٍ من عدم التوافر لتاجر واحد بالصحة.

## متى تستخدمه

- حين تشغّل خدمة متعددة المستأجرين يكون فيها توقف يؤثر في كل العملاء دفعة واحدة غير مقبول، والتوقفات الجزئية قابلة للنجاة.
- حين تتقسم الطلبات بنظافة حسب العميل، أو المستأجر، أو الحساب، أو مفتاح مشابه، وتكون العمليات العابرة للمفاتيح نادرة.
- حين تتجاوز النطاق الذي تستطيع اختباره بثقة، وتريد النمو بإضافة وحدات بحجم معروف.
- حين سببت النشرات السيئة والطلبات السامة حوادث على مستوى الأسطول كله في الماضي.
- حين يهدد بضعة مستأجرين كبار تجربة الجميع، وتريد عزلهم في خلاياهم.

## متى لا تستخدمه

- حين يكون حمل العمل صغيرًا بما يكفي لأن يغطيه نشر واحد جيد التكرار مع هامش. فالخلايا تضاعف الكلفة التشغيلية.
- حين لا يوجد مفتاح تقسيم جيد، أو يجب أن تلمس أغلب الطلبات بيانات مفاتيح كثيرة (الرسوم الاجتماعية، والبحث العام، والأسواق التي تطابق أي مشترٍ مع أي بائع).
- حين لا تستطيع أتمتة النشر لديك بعد الطرح على حزم متطابقة كثيرة بأمان. فالخلايا دون أتمتة تصبح حالات فريدة.
- حين تحتاج إلى عزل دقيق داخل العملية بين مكوّنات خدمة واحدة. فـ[الحاجز المانع](../الحاجز-المانع/) أرخص.
- حين يكون الفريق صغيرًا والخطر الرئيسي الشحن، لا نطاق الضرر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تؤثر الإخفاقات والنشرات السيئة في خلية واحدة، جزء معروف من العملاء | نسخ كثيرة من كل مكوّن ترفع الكلفة والعبء التشغيلي |
| التوسع بإضافة خلايا مختبرة بدلًا من تنمية نظام واحد مجهول الحجم | الميزات العابرة للخلايا (البحث العام، والتقارير، ونقل الحسابات) صعبة |
| وحدات كناري طبيعية للنشر الآمن على موجات | موجّه الخلايا والتخطيط مكوّنان مشتركان حرجان يجب إبقاؤهما ضئيلين |
| يمكن عزل المستأجرين الثقيلين في خلايا مخصصة | ترحيل الخلايا معقد ويجب التدرب عليه |
| كل خلية صغيرة بما يكفي للاستدلال عليها واختبارها بالحجم الكامل | السعة مجزأة؛ الفراغ في خلية لا يستطيع مساعدة أخرى |

التوتر المحوري بين العزل والكفاءة. فالخلايا الأصغر تعني نطاق ضرر أصغر واختبارًا أسهل، لكن نسخًا أكثر، وتجزئة أكثر، وكلفة أكثر. والخلايا الأكبر تستخدم السعة أفضل لكنها تعيد المخاطر التي كنت تحاول الهرب منها. اختر حجم خلية أقصى من اختبارات الحمل، واختر عدد الخلايا بحيث يكون إخفاق خلية واحدة حادثًا محتملًا، وقاوم إغراء إضافة خدمات مشتركة «للراحة فقط»، لأن كلًّا منها يعيد وصل الخلايا بصمت.

## ملاحظات التنفيذ

- **أبقِ الموجّه أبكم.** ينبغي ألا يفعل إلا البحث والتمرير. لا استدعاءات لخدمة المصادقة، ولا تجميع، ولا منطق ميزات. وتؤكد إرشادات AWS إبقاء هذه الطبقة أرق ما يمكن.
- **اجعل التخطيط مستقرًا ساكنًا.** خزّنه مؤقتًا في الموجّه، ورقّم إصداره، ولا تدع توقف مستوى التحكم يحجب مستوى البيانات أبدًا.
- **قرّر ما هو عام.** تحتاج بعض الوظائف (التسجيل، والبحث عن الحساب بالبريد) إلى فهرس عام لإيجاد الخلية. أبقِ ذلك الفهرس صغيرًا، وللقراءة في الغالب، ومنسوخًا.
- **تدرّب على الترحيل.** يتضمن نقل مستأجر بين الخلايا نسخ البيانات، واللحاق بالتغييرات، وتجميد كتابة قصيرًا، وقلب التخطيط. أتمته وشغّله روتينيًا، لا في الطوارئ فقط.
- **انشر على موجات.** خلية كناري واحدة، ثم نسبة صغيرة، ثم البقية، مع تراجع آلي عند الإنذار.
- **اجمعه مع التجزئة المخلوطة حيث يناسب.** تسند [التجزئة المخلوطة](../التجزئة-المخلوطة/) كل عميل إلى تركيبة عشوائية من العمال فنادرًا ما يتشارك عميلان المجموعة نفسها، ما يقلل الأثر المترابط أكثر داخل الخلايا أو عبرها.
- **راقب لكل خلية.** تجعل لوحات المعلومات والإنذارات لكل خلية واضحًا متى تكون خلية واحدة غير صحية بدلًا من تذويب المشكلة في المتوسط.

## استخدامات معروفة

- تستخدم AWS تصاميم قائمة على الخلايا في كثير من خدماتها وتوثّق النهج في ورقتها البيضاء Well-Architected؛ وتأخذ Physalia، مخزن التهيئة خلف Amazon EBS، عزل الخلايا إلى أقصاه بملايين الخلايا الضئيلة.
- رحّلت Slack أهم خدماتها المواجهة للمستخدمين إلى معمارية خلوية متوائمة مع مناطق التوافر، كما وصفت مدونتها الهندسية عام 2023.
- تقسم Salesforce مؤسسات العملاء إلى «حجيرات» تشغّل كلٌّ منها حزمة كاملة، وهو تصميم شبيه بالخلايا يُستشهد به كثيرًا.
- يوثّق Azure Architecture Center من Microsoft نمط طوابع النشر القريب جدًا.

## أنماط ذات صلة

- [طوابع النشر](../طوابع-النشر/): قريب جدًا؛ تؤكد الطوابع وحدات النطاق القابلة للتكرار ووضع المستأجرين، وتؤكد الخلايا احتواء نطاق الضرر وموجّهًا أدنى.
- [الحاجز المانع](../الحاجز-المانع/): فكرة العزل نفسها داخل عملية أو خدمة واحدة؛ وتطبّقها الخلايا على حزم كاملة.
- [التجزئة المخلوطة](../التجزئة-المخلوطة/): يقلل عدد مرات تشارك عميلين المصير؛ وكثيرًا ما يُستخدم مع الخلايا.
- [الاستقرار الساكن](../الاستقرار-الساكن/): الخاصية التي يحتاجها الموجّه ليواصل العمل حين يخفق مستوى التحكم.
- [معمارية عدم المشاركة](../معمارية-عدم-المشاركة/): الخلايا عدم مشاركة على مستوى النشرات الكاملة.
- [التقسيم الأفقي](../التقسيم-الأفقي/): يقسم البيانات؛ وتقسم الخلايا كل شيء، البيانات والحوسبة معًا.
- [تعدد المستأجرين](../تعدد-المستأجرين/): الخلايا طريقة لترتيب المستأجرين على بنية تحتية مشتركة.
- [الجار المزعج](../الجار-المزعج/): النمط المضاد الذي تحتويه الخلايا.

## المراجع وقراءات إضافية

- Amazon Web Services، «Reducing the Scope of Impact with Cell-Based Architecture»، ورقة AWS Well-Architected البيضاء، 2023. <https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/reducing-scope-of-impact-with-cell-based-architecture.html>
- Marc Brooker وTao Chen وFan Ping، «Millions of Tiny Databases»، 17th USENIX Symposium on Networked Systems Design and Implementation (NSDI)، 2020. <https://www.usenix.org/conference/nsdi20/presentation/brooker>
- Peter Vosshall، «How AWS Minimizes the Blast Radius of Failures» (ARC338)، AWS re:Invent، 2018.
- Colm MacCárthaigh، «Workload isolation using shuffle-sharding»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Amazon Web Services، «Static stability using Availability Zones»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/static-stability-using-availability-zones/>
- Microsoft، «Deployment Stamps pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/deployment-stamp>
- Slack Engineering، «Slack's Migration to a Cellular Architecture»، مدونة Slack Engineering، 2023. <https://slack.engineering/slacks-migration-to-a-cellular-architecture/>
