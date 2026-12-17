---
title: أقل آلية مشتركة
slug: أقل-آلية-مشتركة
category: security
kind: pattern
summary: قلّل الآليات التي يتشاركها عدة مستخدمين ويعتمدون عليها جميعًا، لأن كل آلية مشتركة مسار لتسرب المعلومات، ونقطة واحدة يجب أن يثق بها كل مستخدم.
aliases:
  - أقل آلية مشتركة
  - قلّل الآلية المشتركة
  - Least Common Mechanism
  - Minimize shared mechanism
tags:
  - saltzer-schroeder
  - isolation
  - multi-tenancy
  - side-channels
related:
  - الحاجز-المانع
  - الجار-المزعج
  - معمارية-عدم-المشاركة
  - صندوق-الرمل
  - المعمارية-القائمة-على-الخلايا
  - اقتصاد-الآلية
  - مبدأ-أقل-الامتيازات
  - الدفاع-المتعمق
---
# أقل آلية مشتركة

## ملخص

تخبرك أقل آلية مشتركة بتقليل الآلات التي يتشاركها أكثر من مستخدم ويعتمد عليها كل مستخدم. الذواكر المؤقتة المشتركة، والمخازن الوسيطة المشتركة، ومجلدات الملفات المؤقتة المشتركة، ومجمّعات العمال المشتركة، والاعتمادات المشتركة كلها قنوات يستطيع عبرها مستخدم رصد آخر أو التأثير فيه. أعطِ كل مستخدم، أو مستأجر، أو نطاق ثقة نسخته الخاصة من الآلية حيث تستطيع، وصمّم ما يجب أن يبقى مشتركًا بعناية كبيرة.

## أسماء أخرى

قلّل الآلية المشتركة (Minimize shared mechanism). وفي البنية التحتية الحديثة تظهر الفكرة نفسها باسم عزل المستأجرين، وتقسيم الذاكرة المؤقتة، والعزل بعملية لكل موقع.

## الغرض

تقليل عدد المسارات التي يستطيع عبرها طرف قراءة معلومات طرف آخر، أو استنتاجها، أو الإخلال بها، وتقليل عدد المكوّنات التي يجب أن يثق بها كل طرف دفعة واحدة.

## المشكلة

صياغة Saltzer وSchroeder لعام 1975 صريحة: «قلّل مقدار الآلية المشتركة بين أكثر من مستخدم والتي يعتمد عليها كل المستخدمين». ويقدمان سببين. «كل آلية مشتركة (خاصة التي تتضمن متغيرات مشتركة) تمثل مسار معلومات محتملًا بين المستخدمين». و«أي آلية تخدم كل المستخدمين يجب أن تُعتمد بما يرضي كل مستخدم».

إليك كيف يتجلى ذلك اليوم. يخدم منتج ذكاء أعمال مئات الشركات من خدمة Node.js واحدة. تصيير التقارير بطيء، فيضيف أحدهم ذاكرة مؤقتة على مستوى العملية:

```typescript
const renderCache = new Map<string, RenderedReport>(); // shared by every tenant

async function renderReport(reportId: string): Promise<RenderedReport> {
  const hit = renderCache.get(reportId);
  if (hit) return hit;
  const report = await renderUncached(reportId);
  renderCache.set(reportId, report);
  return report;
}

declare function renderUncached(reportId: string): Promise<RenderedReport>;
```

معرّفات التقارير تسلسلية لكل مستأجر، فيتشارك التقرير 42 للمستأجر A والتقرير 42 للمستأجر B مفتاح ذاكرة مؤقتة. يفتح عميل تقريره الخاص فيرى أرقام إيرادات منافس. يبدو الإصلاح واضحًا (ضع معرّف المستأجر في المفتاح) وهو يوقف التسرب المباشر فعلًا، لكن الذاكرة المؤقتة لا تزال مشتركة. يطرد مستأجر واحد يصيّر آلاف التقارير مدخلات الجميع. ويستطيع مستأجر فضولي توقيت الاستجابات ليعرف هل عُرض معرّف تقرير معين مؤخرًا في مكان آخر، وهو [هجوم قناة جانبية](https://en.wikipedia.org/wiki/Side-channel_attack) صغير. وتعيد علة واحدة في بناء المفاتيح، في أي مكان من قاعدة الكود، فتح التسرب لكل مستأجر دفعة واحدة.

المشكلة الأعمق ليست مفتاح الذاكرة المؤقتة. إنها أن آلية تحمل بيانات الجميع، ويحدد حجمها حمل الجميع، وتبلغها طلبات الجميع تقع في وسط النظام، ويجب أن يثق كل مستأجر بكل سطر كود يمسها.

## السياق والقوى المؤثرة

- **المشاركة كفؤة.** ذاكرة مؤقتة واحدة، ومجمّع واحد، وعملية واحدة تستخدم ذاكرة واتصالات أقل من المئات.
- **تنشئ المشاركة قنوات.** قد تتسرب الحالة المشتركة مباشرة عبر العلل، وبشكل غير مباشر عبر التوقيت، والطرد، والتنازع، ورسائل الخطأ. والاسم الكلاسيكي [القناة الخفية](https://en.wikipedia.org/wiki/Covert_channel).
- **يجب أن ترضي الآليات المشتركة الجميع.** يجب أن يكون المكوّن الذي يستخدمه كل المستأجرين جديرًا بالثقة بقدر ما يتطلب أكثر المستأجرين تشددًا، ويؤثر إخفاقه فيهم جميعًا.
- **الآليات المنفصلة تكلف أكثر.** تضاعف النسخ لكل مستأجر الذاكرة، والضبط، والعمل التشغيلي.
- **بعض المشاركة لا مفر منها.** ستتشارك نواة، وشبكة، ومحرك قاعدة بيانات، أو على الأقل العتاد. والسؤال كم وأي الأجزاء.
- **الآليات الأقل والأبسط أسهل مراجعة.** يجذب [اقتصاد الآلية](../اقتصاد-الآلية/) نحو مكوّن واحد مدقق جيدًا، بينما تجذب أقل آلية مشتركة نحو نسخ معزولة كثيرة.

## الحل

اجرد الآليات التي تعبر حدود الثقة: الذواكر المؤقتة، والطوابير، والمجمّعات، والتخزين المؤقت، والعمال الخلفيون، والمتغيرات العامة، والاعتمادات المشتركة، والعتاد المشترك. ولكلٍّ منها، اسأل هل يمكن أن يملك كل طرف نسخته الخاصة. حيث يمكن، أعطِ كل طرف نسخة منفصلة لا تحمل إلا حالة ذلك الطرف، تُنشأ عند الطلب ولا تُبلغ إلا عبر السياق المصادق لذلك الطرف. وحيث لا يمكن، اجعل الجزء المشترك أصغر وأبسط ما يمكن، وأبقِ الأسرار خارجه، وعامله مكوّنًا موثوقًا يستحق مراجعة إضافية.

قدمت الورقة الأصلية تفضيلًا ملموسًا: حين تستطيع تنفيذ وظيفة إما إجراءً مشرفًا يتشاركه كل المستخدمين أو إجراء مكتبة يشغّله كل مستخدم بنفسه، اختر المكتبة. واليوم المكافئات حالة لكل مستأجر بدلًا من حالة عامة، وكائنات لكل طلب بدلًا من الكائنات المفردة، وعمليات لكل موقع بدلًا من عملية واحدة لكل شيء.

المشاركون:

- **الطرف**: مستخدم، أو مستأجر، أو موقع، أو نطاق ثقة يجب أن تبقى معلوماته منفصلة.
- **الآلية المحصورة**: نسخة من ذاكرة مؤقتة، أو مجمّع، أو محدِّد، أو مفتاح تخدم طرفًا واحدًا بالضبط.
- **سجل النطاقات**: مكوّن مشترك صغير عمدًا يربط طرفًا مصادقًا بآلياته المحصورة.
- **الآلية المشتركة المتبقية**: ما يجب أن يبقى مشتركًا، مُبقى في حده الأدنى ومعامَلًا جزءًا من القاعدة الموثوقة.

ميّز هذا النمط عن جيرانه. يعزل [الحاجز المانع](../الحاجز-المانع/) مجمّعات الموارد حتى لا يستنزف إخفاق في جزء البقية؛ وهدفه التوفر. وتعزل أقل آلية مشتركة الآليات حتى لا تتدفق المعلومات بين الأطراف؛ وهدفها السرية والسلامة، وإن كنت تحصل عادةً على توفر على طريقة الحاجز المانع مكافأة. و[الجار المزعج](../الجار-المزعج/) النمط المضاد الذي تراه حين يتشارك المستأجرون سعة أكثر من اللازم. وتتجنب [معمارية عدم المشاركة](../معمارية-عدم-المشاركة/) المشاركة بين العقد من أجل التوسع، وهذا محور مختلف عن المشاركة بين المستخدمين.

## البنية

```mermaid
flowchart LR
    A[Request from tenant A] --> R[Scope registry]
    B[Request from tenant B] --> R
    R --> SA[Scope A: cache, render slots]
    R --> SB[Scope B: cache, render slots]
    SA --> DB[(Report store, queries filtered by tenant)]
    SB --> DB
```

يصل كل طلب بهوية مستأجر مصادقة. ويعيد السجل نطاق ذلك المستأجر الخاص، ولا يستطيع الطلب بلوغ إلا الذاكرة المؤقتة وفتحات التزامن في ذلك النطاق. ولا توجد واجهة برمجية لنطاق لتسمية آخر. ولا يزال مخزن التقارير مشتركًا، فيأخذ كل استعلام معرّف المستأجر من السياق المصادق، لا من مدخل المستخدم أبدًا، ويبقى المخزن آلية مشتركة متبقية تستحق مراجعة دقيقة.

## مثال

تستبدل خدمة التقارير أدناه الذاكرة المؤقتة العامة بنطاقات لكل مستأجر. يملك كل نطاق ذاكرته المؤقتة المحدودة وحد تزامنه الخاص، فلا يستطيع مستأجر قراءة مدخلات مستأجر آخر ولا طردها، ولا تجويع عمليات تصييره.

```typescript
export type TenantId = string & { readonly __brand: "TenantId" };

export interface RenderedReport {
  reportId: string;
  html: string;
  renderedAt: Date;
}

class LruCache<K, V> {
  private readonly entries = new Map<K, V>();

  constructor(private readonly maxEntries: number) {}

  get(key: K): V | undefined {
    const value = this.entries.get(key);
    if (value !== undefined) {
      this.entries.delete(key); // refresh recency
      this.entries.set(key, value);
    }
    return value;
  }

  set(key: K, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, value);
    if (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (!oldest.done) this.entries.delete(oldest.value);
    }
  }
}

class Semaphore {
  private active = 0;
  private readonly waiting: Array<() => void> = [];

  constructor(private readonly limit: number) {}

  async run<T>(task: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await task();
    } finally {
      this.release();
    }
  }

  private async acquire(): Promise<void> {
    if (this.active < this.limit) {
      this.active++;
      return;
    }
    await new Promise<void>((resolve) => this.waiting.push(resolve)); // slot is handed over on release
  }

  private release(): void {
    const next = this.waiting.shift();
    if (next) next();
    else this.active--;
  }
}

interface TenantLimits {
  cacheEntries: number;
  concurrentRenders: number;
}

class TenantScope {
  readonly reports: LruCache<string, RenderedReport>;
  readonly renderSlots: Semaphore;

  constructor(readonly tenantId: TenantId, limits: TenantLimits) {
    this.reports = new LruCache(limits.cacheEntries);
    this.renderSlots = new Semaphore(limits.concurrentRenders);
  }
}

// The only shared piece: small enough to review line by line.
export class TenantScopes {
  private readonly scopes = new Map<TenantId, TenantScope>();

  constructor(private readonly limits: TenantLimits) {}

  for(tenantId: TenantId): TenantScope {
    let scope = this.scopes.get(tenantId);
    if (!scope) {
      scope = new TenantScope(tenantId, this.limits);
      this.scopes.set(tenantId, scope);
    }
    return scope;
  }

  discard(tenantId: TenantId): void {
    this.scopes.delete(tenantId); // offboarding drops every cached byte for that tenant
  }
}
```

تأخذ الخدمة المستأجر من الجلسة المصادقة لا من عنوان URL أبدًا. ولم تعد مفاتيح الذاكرة المؤقتة تحتاج معرّف المستأجر، لأن الذاكرة المؤقتة نفسها تنتمي إلى مستأجر واحد.

```typescript
interface ReportDefinition {
  reportId: string;
  query: string;
}

interface ReportRepository {
  load(tenantId: TenantId, reportId: string): Promise<ReportDefinition>;
}

interface ReportRenderer {
  render(definition: ReportDefinition): Promise<string>;
}

interface AuthenticatedSession {
  userId: string;
  tenantId: TenantId;
}

export class ReportService {
  constructor(
    private readonly scopes: TenantScopes,
    private readonly repository: ReportRepository,
    private readonly renderer: ReportRenderer,
  ) {}

  async render(session: AuthenticatedSession, reportId: string): Promise<RenderedReport> {
    const scope = this.scopes.for(session.tenantId);
    const cached = scope.reports.get(reportId);
    if (cached) return cached;

    return scope.renderSlots.run(async () => {
      const definition = await this.repository.load(session.tenantId, reportId);
      const report: RenderedReport = {
        reportId,
        html: await this.renderer.render(definition),
        renderedAt: new Date(),
      };
      scope.reports.set(reportId, report);
      return report;
    });
  }
}

declare const repository: ReportRepository;
declare const renderer: ReportRenderer;
declare function currentSession(): Promise<AuthenticatedSession>;

const reports = new ReportService(new TenantScopes({ cacheEntries: 200, concurrentRenders: 4 }), repository, renderer);

export async function handleReportRequest(reportId: string): Promise<string> {
  const session = await currentSession();
  const report = await reports.render(session, reportId);
  return report.html;
}
```

لا تزال العملية، وكود المصيّر، ومخزن التقارير مشتركة. وهذا خيار متعمد: العمليات المنفصلة لكل مستأجر ستكلف أكثر بكثير. والحالة القابلة للتغيير التي حملت المعلومات بين المستأجرين منفصلة الآن، والكود الذي يبقى مشتركًا لا يحمل بيانات مستأجر بين الاستدعاءات. وللمستأجرين ذوي متطلبات العزل الصارمة، تدفع الحد أبعد، إلى عملية، أو حاوية، أو آلة افتراضية منفصلة.

## متى تستخدمه

- في الخدمات متعددة المستأجرين حيث يجب ألا يرى المستأجرون بيانات بعضهم أو يستنتجوها.
- في الذواكر المؤقتة، والحفظ التذكيري، ومجمّعات الاتصالات التي تحمل بيانات أو اعتمادات خاصة بالمستخدم.
- في أنظمة الإضافات والامتدادات حيث يعمل كود من مؤلفين مختلفين في المضيف نفسه.
- في المتصفحات، والمشرفات الافتراضية، والمنصات بلا خوادم التي تشغّل كودًا من أطراف لا يثق بعضها ببعض.
- في أي مكان يتعين فيه أن يثق كل مستخدم بمكوّن مشترك واحد بمعيار أكثرهم تشددًا.

## متى لا تستخدمه

- للبيانات العامة والمتطابقة حقًا، مثل الأصول الساكنة أو كتالوج منتجات يراه كل مستخدم بالطريقة نفسها. فمشاركة تلك الذاكرة المؤقتة لا تسرّب شيئًا.
- للأنظمة أحادية المستخدم أو أحادية نطاق الثقة، حيث يثق كل مستخدم أصلًا بكل مستخدم آخر.
- حين تضاعف النسخ لكل طرف كود أمن معقدًا. مكتبة تفويض واحدة مراجعة جيدًا تتفوق على مئة تفرع منها؛ كرّر الحالة، لا المنطق.
- حين تكون كلفة العزل غير متناسبة مع الخطر، مثل فئة هواة مجانية على خدمة صغيرة حيث تستنزف عملية مخصصة لكل مستخدم المضيف.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل مسارات التسرب المباشرة عبر الحالة المشتركة | ذاكرة أكثر، ونسخ أكثر، وضبط أكثر |
| يضيّق القنوات الجانبية للتوقيت والطرد | تخزين مؤقت أقل كفاءة: تُكرر البيانات الساخنة لكل مستأجر |
| لا تستطيع علة مستأجر أو حمله مس حالة آخر | ينمو العبء التشغيلي مع عدد النطاقات |
| قاعدة مشتركة أصغر للمراجعة والاعتماد | العزل جزئي؛ العتاد والنوى لا تزال مشتركة |
| يجعل إنهاء العملاء وحذف البيانات أبسط | قد يتعارض مع اقتصاد الآلية إن تكرر المنطق |

التوتر المحوري بين الكفاءة والعزل، وبين أقل آلية مشتركة واقتصاد الآلية. المشاركة أرخص، والآلية الواحدة أسهل مراجعة من الكثيرة. احسم ذلك بفصل الحالة مع مشاركة الكود: يحصل كل طرف على ذاكرته المؤقتة، ومجمّعه، ومفاتيحه، بينما الكود الذي يديرها تنفيذ واحد صغير مراجع. ثم اختر إلى أي بُعد ترسم الحد (كائن، أو عملية، أو حاوية، أو آلة افتراضية، أو عتاد منفصل) بحسب مقدار عدم ثقة الأطراف ببعضها.

## ملاحظات التنفيذ

- **اشتق النطاق من المصادقة.** يجب أن يأتي معرّف المستأجر الذي يختار نطاقًا من الجلسة أو الرمز المتحقق منه، لا من ترويسة أو معامل استعلام يتحكم فيه العميل أبدًا.
- **حدّ كل نطاق.** تتحول الذواكر المؤقتة غير المحدودة لكل مستأجر إلى تسرب ذاكرة متناسب مع عدد عملائك. واطرد النطاقات الخاملة.
- **راقب الأجزاء المشتركة المتبقية.** يسهل نسيان السجلات، وتسميات المقاييس، ورسائل الخطأ، والملفات المؤقتة. وتتبّع المكدس الذي يتضمن استعلام مستأجر آخر تسرب عبر آلية مشتركة.
- **فضّل المفاتيح لكل طرف للتخزين المشترك.** حين يجب أن تقع البيانات في قاعدة بيانات أو حاوية مشتركة، تحد مفاتيح التشفير لكل مستأجر ما تستطيع علة عابرة للمستأجرين كشفه.
- **تذكّر العتاد.** ذواكر المعالج المؤقتة، ومتنبئات التفرع، والذاكرة آليات مشتركة أيضًا. وأظهرت فئة هجمات [Spectre](https://en.wikipedia.org/wiki/Spectre_(security_vulnerability)) أن حدود العمليات وحدها لا توقف التسربات بين الكود المتجاور.
- **اختبر التسربات.** اكتب اختبارات تشغّل مستأجرين بمعرّفات متطابقة وتؤكد ألا يرى أيٌّ منهما نتائج الآخر، بما في ذلك بعد الطرد.

## استخدامات معروفة

- يضع عزل المواقع في Chromium صفحات من مواقع مختلفة في عمليات تصيير مختلفة، استجابةً لـSpectre تقلل الآلية المشتركة بين المواقع.
- يقسم Chrome ذاكرة HTTP المؤقتة حسب موقع المستوى الأعلى، فلا يستطيع موقع سبر هل خزّن آخر موردًا مؤقتًا.
- تشغّل خدمة AWS Firecracker الدوال بلا خوادم في آلات افتراضية خفيفة بدلًا من مشاركة نواة واحدة بين العملاء.
- يتوقف عزل جداول الصفحات في نواة Linux (KPTI) عن مشاركة تعيينات النواة مع فضاء المستخدم للتخفيف من Meltdown.
- تقدم منصات برمجيات كخدمة كثيرة مفاتيح تشفير لكل مستأجر وعمليات نشر «أحادية المستأجر» مخصصة للعملاء الذين يحتاجون عزلًا أقوى.

## أنماط ذات صلة

- [الحاجز المانع](../الحاجز-المانع/): يعزل السعة من أجل التوفر؛ وتعزل أقل آلية مشتركة الحالة من أجل السرية.
- [الجار المزعج](../الجار-المزعج/): النمط المضاد الذي يظهر حين يتشارك المستأجرون سعة أكثر من اللازم.
- [معمارية عدم المشاركة](../معمارية-عدم-المشاركة/): تتجنب المشاركة بين العقد من أجل التوسع لا بين المستخدمين من أجل الأمن.
- [صندوق الرمل](../صندوق-الرمل/): يحصر الكود غير الموثوق، وكثيرًا ما يكون الآلية التي تعطي كل طرف مساحته.
- [المعمارية القائمة على الخلايا](../المعمارية-القائمة-على-الخلايا/): تدفع الفكرة نفسها إلى مكدسات بنية تحتية كاملة لكل مجموعة مستأجرين.
- [اقتصاد الآلية](../اقتصاد-الآلية/): المبدأ المنافس؛ شارك الكود البسيط، وافصل الحالة.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): يحد ما يستطيع كل طرف فعله؛ وتحد أقل آلية مشتركة ما تتشاركه الأطراف.
- [الدفاع المتعمق](../الدفاع-المتعمق/): العزل طبقة واحدة تصمد حين تخفق فحوص الوصول.

## المراجع وقراءات إضافية

- Jerome H. Saltzer وMichael D. Schroeder، «The Protection of Information in Computer Systems»، *Proceedings of the IEEE*، المجلد 63، العدد 9، 1975. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- ويكيبيديا، «Saltzer and Schroeder's design principles». <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
- Matt Bishop، *Computer Security: Art and Science*، الطبعة الثانية، Addison-Wesley، 2018.
- Richard E. Smith، «A Contemporary Look at Saltzer and Schroeder's 1975 Design Principles»، *IEEE Security & Privacy*، المجلد 10، العدد 6، 2012.
- Charles Reis وAlexander Moshchuk وNasko Oskov، «Site Isolation: Process Separation for Web Sites within the Browser»، 28th USENIX Security Symposium، 2019. <https://www.usenix.org/conference/usenixsecurity19/presentation/reis>
- Alexandru Agache وآخرون، «Firecracker: Lightweight Virtualization for Serverless Applications»، 17th USENIX Symposium on Networked Systems Design and Implementation (NSDI)، 2020. <https://www.usenix.org/conference/nsdi20/presentation/agache>
- Paul Kocher وآخرون، «Spectre Attacks: Exploiting Speculative Execution»، IEEE Symposium on Security and Privacy، 2019. <https://spectreattack.com/>
- Thomas Ristenpart وEran Tromer وHovav Shacham وStefan Savage، «Hey, You, Get Off of My Cloud: Exploring Information Leakage in Third-Party Compute Clouds»، ACM CCS، 2009.
- Chrome for Developers، «Gaining security and privacy by partitioning the cache». <https://developer.chrome.com/blog/http-cache-partitioning>
- Microsoft، «Noisy Neighbor antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
