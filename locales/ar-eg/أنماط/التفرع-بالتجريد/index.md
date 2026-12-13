---
title: التفرع بالتجريد
slug: التفرع-بالتجريد
category: microservices
kind: pattern
summary: استبدل مكوّنًا كبيرًا بخطوات صغيرة قابلة للإصدار دائمًا بوضع تجريد أمامه، وبناء التنفيذ الجديد خلف ذلك التجريد، وتحويل المستدعين إليه، ثم حذف القديم.
aliases:
  - التفرع بالتجريد
  - BbA
  - Branch by Abstraction
tags:
  - refactoring
  - migration
  - trunk-based-development
  - continuous-delivery
  - microservices
related:
  - تطبيق-شجرة-التين-الخانقة
  - مفتاح-الميزة
  - التشغيل-المتوازي
  - التطوير-القائم-على-الجذع
  - فرع-الميزة-طويل-العمر
  - التوسيع-والتقليص
  - حقن-التبعيات
  - نقطة-الفصل
---
# التفرع بالتجريد

## ملخص

يتيح لك التفرع بالتجريد استبدال قطعة كبيرة من نظام بينما يواصل الجميع الإيداع في الخط الرئيسي وتبقى البرمجيات قابلة للإصدار. تُدخل طبقة تجريد أمام المكوّن الذي تريد استبداله، وتوجّه كل مستدعٍ إلى التجريد، وتكتب التنفيذ الجديد خلفه، وتحوّل المستدعين (كثيرًا بمفتاح تبديل)، وأخيرًا تحذف التنفيذ القديم. فـ«الفرع» يعيش في الشيفرة، لا في التحكم بالإصدارات.

## أسماء أخرى

BbA. قدّم Paul Hammant الاسم في تدوينة عام 2007، ناسبًا صكّه إلى Stacy Curl ومشيرًا إلى أن الممارسة نفسها أقدم. وكتب عنه Jez Humble وMartin Fowler لاحقًا، ويصفه Sam Newman بأنه إحدى الطرق الرئيسية لاستخراج خدمة من متراصّ.

## الغرض

جعل الاستبدال طويل الأمد لمكوّن مضمّن بعمق ممكنًا دون فرع تحكم إصدارات طويل العمر، حتى يتكامل العمل باستمرار، ويُشحن باستمرار، ويمكن إيقافه مؤقتًا أو عكسه عند أي خطوة.

## المشكلة

يحسب نظام إدارة الطلبات لديك ضريبة المبيعات بوحدة من 4,000 سطر كُتبت حين كانت الشركة تبيع في بلد واحد. وتُستدعى من الدفع، ومن الفوترة، ومن سير عمل الاسترداد، ومن عمل تسوية ليلي. وتبيع الشركة الآن في اثني عشر بلدًا، وقرر الفريق نقل حساب الضرائب إلى خدمة ضرائب مخصصة يملكها فريق منفصل.

الخطة البديهية إنشاء فرع `tax-service-migration`، وانتزاع الوحدة القديمة، وتوصيل استدعاءات الخدمة الجديدة، والدمج حين يعمل كل شيء. تستغرق تلك الخطة ثلاثة أشهر. وخلال تلك الأشهر، يواصل مطورون آخرون تغيير الدفع والفوترة على الخط الرئيسي. وكل أسبوع ينجرف فرع الترحيل أبعد عن الواقع، وتصبح عمليات الدمج أصعب، ولا يستطيع أحد إصدار العمل الجزئي لأنه كل شيء أو لا شيء. وحين يُدمج الفرع أخيرًا، يهبط تغييرًا هائلًا واحدًا صعب المراجعة وأصعب التراجع. وهذا النمط المضاد [فرع الميزة طويل العمر](../فرع-الميزة-طويل-العمر/)، وهو بالضبط ما يحاول [التطوير القائم على الجذع](https://en.wikipedia.org/wiki/Trunk-based_development) تجنبه.

تحتاج طريقة لإجراء تغيير ثلاثة أشهر سلسلةً من تغييرات يوم واحد، كلٌّ منها يمكن دمجه، واختباره، ونشره بمفرده.

## السياق والقوى المؤثرة

- **المكوّن مستخدم على نطاق واسع.** المستدعون منتشرون عبر قاعدة الشيفرة، فلا تستطيع استبداله في إيداع صغير واحد.
- **يستغرق الاستبدال أسابيع أو أشهرًا.** كل ما تفعله يجب أن ينجو من إصدارات كثيرة في حالة نصف منتهية.
- **يجب أن يبقى الخط الرئيسي قابلًا للإصدار.** يعتمد عليه التكامل المستمر والتسليم المستمر.
- **تواصل فرق أخرى تغيير الشيفرة نفسها.** عزل العمل على [فرع](https://en.wikipedia.org/wiki/Branching_(version_control)) يقايض راحة اليوم بألم دمج الغد.
- **تريد طريق عودة.** إن أساء التنفيذ الجديد التصرف في الإنتاج، ينبغي أن تستغرق العودة دقائق، لا عكس ثلاثة أشهر من العمل.
- **للتجريدات ثمن.** الواجهة الإضافية والتوجيه غير المباشر الإضافي فوضى إن عاشا أطول من غرضهما.

## الحل

أنشئ الفرع داخل الشيفرة بدلًا من داخل التحكم بالإصدارات. وتسير التقنية في تسلسل من خطوات صغيرة آمنة فرديًا:

1. **أدخل التجريد.** عرّف واجهة تلتقط ما يحتاجه المستدعون من المكوّن. وغلّف التنفيذ القائم حتى يحقق الواجهة.
2. **انقل المستدعين إلى التجريد.** غيّر المستدعين واحدًا تلو الآخر ليعتمدوا على الواجهة بدلًا من الوحدة الملموسة. وكل تغيير إعادة هيكلة صغيرة تحفظ السلوك، فيمكن دمجه وشحنه فورًا.
3. **ابنِ التنفيذ الجديد.** اكتب البديل خلف الواجهة نفسها. وهو منشور لكن خامل، أو لا تمارسه إلا الاختبارات.
4. **حوّل.** وجّه الاستدعاءات إلى التنفيذ الجديد، عادةً عبر [مفتاح الميزة](../مفتاح-الميزة/) حتى تستطيع التحويل لكل مستأجر، أو لكل منطقة، أو لكل نسبة من الحركة، والعودة فورًا.
5. **أزل التنفيذ القديم.** حين يحمل الجديد كل الحركة مدة كافية لكسب الثقة، احذف الشيفرة القديمة ومفتاح التبديل.
6. **أزل التجريد اختياريًا.** إن لم تعد الواجهة تستحق مكانها، ضمّنها. وكثيرًا ما تبقى، لأنها صارت [نقطة الفصل](../نقطة-الفصل/) مفيدًا للاختبارات.

المشاركون:

- **المستدعون**: الشيفرة التي كانت تعتمد على المكوّن القديم مباشرة.
- **التجريد**: الواجهة التي يحققها التنفيذان. تصف ما يحتاجه المستدعون، لا كيف يصادف أن تفعله الوحدة القديمة.
- **التنفيذ القديم**: المكوّن القائم، مغلفًا ليحقق التجريد.
- **التنفيذ الجديد**: البديل، كثيرًا عميل لخدمة جديدة حين يكون الهدف استخراج خدمة مصغرة.
- **المحوّل**: الآلية التي تختار تنفيذًا وقت التشغيل، عادةً غلاف واعٍ بمفاتيح التبديل أو تهيئة [حقن التبعيات](../حقن-التبعيات/).

ميّز هذا عن [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/). يعترض الخانق الاستدعاءات عند محيط نظام (وكيل HTTP، أو موجّه رسائل) ويحوّلها إلى شيفرة جديدة. ويعمل التفرع بالتجريد داخل قاعدة الشيفرة، فيلائم حين يُستدعى ما تريد استبداله من داخل المتراصّ لا من خارجه. وكثيرًا ما يُستخدم الاثنان معًا. ويختلف أيضًا عن [التوسيع والتقليص](../التوسيع-والتقليص/)، الذي يغيّر واجهة أو مخططًا في مكانه بدعم الشكلين مؤقتًا؛ بينما يستبدل التفرع بالتجريد التنفيذ خلف واجهة مستقرة.

## البنية

```mermaid
flowchart LR
    C1[Checkout] --> A
    C2[Invoicing] --> A
    C3[Refunds] --> A
    A[TaxCalculator abstraction] --> S{Toggle-aware switch}
    S -->|flag off| L[Legacy in-process tax module]
    S -->|flag on| N[Tax service client]
    N --> TS[(Tax service)]
```

يتحدث كل مستدعٍ إلى التجريد `TaxCalculator`. وخلفه، يقرر محوّل أي تنفيذ يعالج كل استدعاء. في بداية الترحيل يختار المحوّل دائمًا الوحدة القديمة؛ وفي نهايته يختار دائمًا العميل الجديد، ويُحذف الصندوق القديم. وبينهما، يوجد الاثنان في الإنتاج في الوقت نفسه، وهذا المغزى كله: يحمل الخط الرئيسي «الفرعين» كليهما، ويختار مفتاح التبديل بينهما.

## مثال

كان مستدعو نظام الطلبات يستوردون وحدة قديمة مباشرة. ويُدخل الإيداع الأول التجريد ومهايئًا حول الشيفرة القديمة.

```typescript
// tax/tax-calculator.ts
export type TaxCategory = "standard" | "reduced" | "exempt";

export interface TaxableLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
  category: TaxCategory;
}

export interface TaxRequest {
  orderId: string;
  tenantId: string;
  destination: { country: string; region: string; postalCode: string };
  lines: TaxableLine[];
}

export interface TaxQuote {
  totalTaxCents: number;
  lines: Array<{ sku: string; taxCents: number }>;
  calculatedBy: "legacy" | "tax-service";
}

export interface TaxCalculator {
  quote(request: TaxRequest): Promise<TaxQuote>;
}
```

```typescript
// tax/legacy-tax-calculator.ts
import * as legacyTax from "../legacy/tax-engine.js";
import type { TaxCalculator, TaxQuote, TaxRequest } from "./tax-calculator.js";

export class LegacyTaxCalculator implements TaxCalculator {
  async quote(request: TaxRequest): Promise<TaxQuote> {
    // The legacy engine is synchronous and takes its own record shape.
    const result = legacyTax.computeOrderTax({
      id: request.orderId,
      stateCode: request.destination.region,
      zip: request.destination.postalCode,
      items: request.lines.map((l) => ({
        code: l.sku,
        qty: l.quantity,
        price: l.unitPriceCents / 100,
        exempt: l.category === "exempt",
        reduced: l.category === "reduced",
      })),
    });
    return {
      totalTaxCents: Math.round(result.total * 100),
      lines: result.items.map((i) => ({ sku: i.code, taxCents: Math.round(i.tax * 100) })),
      calculatedBy: "legacy",
    };
  }
}
```

ثم يُنقل المستدعون واحدًا تلو الآخر، كلٌّ في إيداعه الصغير. فالدفع، مثلًا، يتلقى الآن `TaxCalculator` بدلًا من استيراد المحرك القديم:

```typescript
// checkout/checkout-service.ts
import type { TaxCalculator, TaxRequest } from "../tax/tax-calculator.js";

export class CheckoutService {
  constructor(private readonly tax: TaxCalculator) {}

  async totals(request: TaxRequest): Promise<{ subtotalCents: number; taxCents: number }> {
    const subtotalCents = request.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
    const quote = await this.tax.quote(request);
    return { subtotalCents, taxCents: quote.totalTaxCents };
  }
}
```

بعد أسابيع، توجد خدمة الضرائب. والتنفيذ الجديد عميل لها، ويقرر محوّل لكل مستأجر أي تنفيذ يُستخدم:

```typescript
// tax/tax-service-calculator.ts
import type { TaxCalculator, TaxQuote, TaxRequest } from "./tax-calculator.js";

export class TaxServiceCalculator implements TaxCalculator {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 1_500) {}

  async quote(request: TaxRequest): Promise<TaxQuote> {
    const response = await fetch(`${this.baseUrl}/v1/quotes`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) throw new Error(`tax service returned ${response.status}`);
    const body = (await response.json()) as { total_tax_cents: number; lines: Array<{ sku: string; tax_cents: number }> };
    return {
      totalTaxCents: body.total_tax_cents,
      lines: body.lines.map((l) => ({ sku: l.sku, taxCents: l.tax_cents })),
      calculatedBy: "tax-service",
    };
  }
}

// tax/switching-tax-calculator.ts
export interface FeatureFlags {
  isEnabled(flag: string, context: { tenantId: string }): boolean;
}

export class SwitchingTaxCalculator implements TaxCalculator {
  constructor(
    private readonly legacy: TaxCalculator,
    private readonly replacement: TaxCalculator,
    private readonly flags: FeatureFlags,
  ) {}

  quote(request: TaxRequest): Promise<TaxQuote> {
    const useNew = this.flags.isEnabled("tax-service-cutover", { tenantId: request.tenantId });
    return (useNew ? this.replacement : this.legacy).quote(request);
  }
}
```

جذر التركيب هو المكان الوحيد الذي يعرف أن التنفيذين موجودان:

```typescript
// main.ts
const flags: FeatureFlags = createFlagClient(process.env.FLAGS_URL ?? "http://flags.internal");
const taxCalculator: TaxCalculator = new SwitchingTaxCalculator(
  new LegacyTaxCalculator(),
  new TaxServiceCalculator(process.env.TAX_SERVICE_URL ?? "http://tax.internal"),
  flags,
);

const checkout = new CheckoutService(taxCalculator);
const invoicing = new InvoicingService(taxCalculator);
const refunds = new RefundService(taxCalculator);

declare function createFlagClient(url: string): FeatureFlags;
```

يسير الطرح مستأجرًا مستأجرًا. وحين يعمل كل مستأجر على خدمة الضرائب لبضع دورات فوترة، يحذف إيداع أخير `LegacyTaxCalculator` و`SwitchingTaxCalculator` والعلم والمجلد `legacy/tax-engine`، ويوصل `TaxServiceCalculator` مباشرة في جذر التركيب. (تفترض إشارات `process` بيئة تشغيل Node.js بتعريفات أنواعها مثبتة.)

## متى تستخدمه

- حين تستبدل مكوّنًا يستخدمه مستدعون كثيرون، وسيستغرق العمل أكثر من يوم أو يومين.
- حين يمارس فريقك التطوير القائم على الجذع أو التسليم المستمر ويريد مواصلة ذلك أثناء الترحيل.
- حين تستخرج وظائف من متراصّ إلى خدمة مصغرة، وتُستدعى الوظائف من داخل المتراصّ لا عبر نقطة دخول خارجية.
- حين تستبدل مكتبة أو إطارًا (مخطِّط كائنات علائقي، أو مكتبة تسجيل، أو SDK دفع) مستخدمًا في أنحاء الشيفرة.
- حين تريد خيار العودة سريعًا إن أساء التنفيذ الجديد التصرف في الإنتاج.

## متى لا تستخدمه

- حين يكون التغيير صغيرًا بما يكفي لإنهائه ودمجه في فرع واحد قصير العمر. فسيكون التجريد طقسًا شكليًا.
- حين لا يُبلغ المكوّن إلا من خارج النظام، عبر HTTP أو الرسائل. فـ[تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/) الذي يعيد توجيه الحركة عند الحافة أبسط.
- حين لا توجد واجهة مشتركة معقولة لأن التصميم الجديد يغيّر ما يجب أن يفعله المستدعون، لا كيف يُفعل فقط. أعد تصميم المستدعين أولًا، أو خطط لتغيير [التوسيع والتقليص](../التوسيع-والتقليص/) للواجهة نفسها.
- حين لا يستطيع التنفيذان القديم والجديد التعايش بأمان، مثلًا لأن كليهما سيكتب البيانات نفسها بصيغ غير متوافقة وليست لديك خطة لمزامنتهما.
- حين يفتقد الفريق الانضباط للإنهاء. فالتفرع بالتجريد نصف المنجز يترك تنفيذين ومفتاح تبديل في الشيفرة إلى أجل غير مسمى، وهذا أسوأ من أيٍّ منهما وحده.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كل خطوة تُدمج في الخط الرئيسي وقابلة للإصدار | يضيف واجهة، ومحوّلًا، وتنفيذًا ثانيًا طوال المدة |
| لا فرع طويل العمر، فلا ألم دمج | يجب صون التنفيذين واختبارهما أثناء الترحيل |
| العودة قلب مفتاح تبديل، لا عكس إيداعات | قد يسرّب التجريد افتراضات قديمة إن استُخرج بإهمال |
| يمكن إيقاف العمل مؤقتًا واستئنافه بلا خسارة | تتراكم الشيفرة الميتة ومفاتيح التبديل البائتة إن لم ينهِ أحد التنظيف |
| يعطي مكانًا طبيعيًا لمقارنة التنفيذات بـ[التشغيل المتوازي](../التشغيل-المتوازي/) | قد تحتاج البيانات التي يملكها المكوّن استراتيجية ترحيل خاصة بها |

التوتر المحوري بين الأمان أثناء الترحيل والبساطة بعده. التجريد والمحوّل سقالة: يجعلان كل حالة وسيطة قابلة للشحن والعكس، وهما فوضى لحظة انتهاء الترحيل. ولا يؤتي النمط ثماره إلا حين تعامل الحذف الأخير جزءًا من العمل، وتجدوله، وتتتبع عمر مفتاح التبديل حتى لا يصبح «المؤقت» دائمًا بهدوء.

## ملاحظات التنفيذ

- **صمم التجريد من جانب المستدعين.** اكتب الواجهة حول ما يحتاجه المستدعون. فإن استخرجتها آليًا من الدوال العامة للوحدة القديمة، تخبز التصميم القديم في الجديد، وينتهي البديل بمحاكاة الغرائب.
- **أبقِ الإيداعات حافظة للسلوك حتى التحويل.** ينبغي ألا تغيّر الخطوات 1 إلى 3 أي سلوك ملحوظ. وهذا يجعلها سهلة المراجعة وآمنة النشر في أي يوم.
- **فضّل التحويل الدقيق.** يتيح لك مفتاح تبديل لكل مستأجر أو لكل طلب كشف شريحة صغيرة من الحركة أولًا. ويسمي مقال Hodgson عن مفاتيح تبديل الميزات هذه مفاتيح تبديل الإصدار ويدعو إلى إبقائها قصيرة العمر.
- **تحقق قبل التحويل.** شغّل التنفيذين وقارن النتائج بـ[التشغيل المتوازي](../التشغيل-المتوازي/) (يسمي Newman هذا الجمع «التفرع بالتجريد المُتحقق»). والفروق المكتشفة في وضع الظل لا تكلف شيئًا.
- **خطط للبيانات.** إن كان المكوّن القديم يملك جداول، قرر إن كانت الخدمة الجديدة تقرؤها أثناء الانتقال، أو تنسخها بـ[التقاط تغيّر البيانات](../التقاط-تغيّر-البيانات/)، أو تتولى الكتابات عند التحويل. فتجريد الشيفرة لا يحل مشكلة البيانات بنفسه.
- **احترس من أن يصبح التجريد دائمًا بالصدفة.** تتبّع مفتاح التبديل في سجل بمالك وتاريخ انتهاء.
- **أوقف نمو الأسلوب القديم.** يقتبس Humble قاعدة زميل: لا تضف أبدًا استخدامات جديدة للتنفيذ القديم، حتى حين يكون أسرع. وفحص بناء يخفق حين يرتفع عدد مواقع الاستدعاء القديمة يُبقي الترحيل يتحرك في اتجاه واحد.
- **اختبر التنفيذين مقابل المجموعة نفسها.** اختبار عقد مشترك للواجهة يمسك الفروق مبكرًا.

## استخدامات معروفة

- تستخدم تدوينة Paul Hammant الأصلية انتقالًا من Hibernate إلى iBatis عبر آلاف الفئات توضيحًا لتغيير كان سيبرر لولا ذلك فرعًا طويل العمر.
- يصف مقال Jez Humble عام 2011 فريق خادم التسليم المستمر Go وهو ينتقل من iBatis إلى Hibernate فئة مستودع تلو الأخرى، ومن قوالب Velocity إلى JRuby on Rails صفحة تلو الأخرى، مع الإيداع في الخط الرئيسي عدة مرات يوميًا.
- يقدمه كتاب Sam Newman *Monolith to Microservices* تقنيةً أساسية لاستخراج الخدمات التي تُستدعى وظائفها من عمق متراصّ.
- يسرده موقع trunkbaseddevelopment.com ممارسةً محورية للفرق التي تودع في خط رئيسي واحد.

## أنماط ذات صلة

- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): يستبدل نظامًا باعتراض الاستدعاءات عند حافته؛ ويؤدي التفرع بالتجريد المهمة نفسها للاستدعاءات داخل قاعدة الشيفرة.
- [مفتاح الميزة](../مفتاح-الميزة/): آلية التحويل المعتادة بين التنفيذين القديم والجديد.
- [التشغيل المتوازي](../التشغيل-المتوازي/): يشغّل التنفيذين خلف التجريد ويقارن نتائجهما قبل أن تثق بالجديد.
- [التطوير القائم على الجذع](../التطوير-القائم-على-الجذع/): سير العمل الذي يجعل التفرع بالتجريد ضروريًا والذي يجعله التفرع بالتجريد ممكنًا.
- [فرع الميزة طويل العمر](../فرع-الميزة-طويل-العمر/): النمط المضاد الذي تستبدله هذه التقنية.
- [التوسيع والتقليص](../التوسيع-والتقليص/): يغيّر واجهة أو مخططًا بخطوات متوافقة، بينما يستبدل التفرع بالتجريد التنفيذ خلف واجهة مستقرة.
- [حقن التبعيات](../حقن-التبعيات/): طريقة نظيفة لاختيار التنفيذ عند جذر التركيب.
- [نقطة الفصل](../نقطة-الفصل/): التجريد الذي تُدخله درز، وكثيرًا ما يبقى مفيدًا للاختبار بعد الترحيل.

## المراجع وقراءات إضافية

- Paul Hammant، «Introducing Branch By Abstraction»، paulhammant.com، 2007. <https://paulhammant.com/blog/branch_by_abstraction.html>
- Martin Fowler، «BranchByAbstraction»، martinfowler.com، 2014. <https://martinfowler.com/bliki/BranchByAbstraction.html>
- Jez Humble، «Make Large Scale Changes Incrementally with Branch By Abstraction»، continuousdelivery.com، 2011. <https://continuousdelivery.com/2011/05/make-large-scale-changes-incrementally-with-branch-by-abstraction/>
- Sam Newman، *Monolith to Microservices*، O'Reilly Media، 2019، الفصل 3. <https://samnewman.io/books/monolith-to-microservices/>
- Paul Hammant ومساهمون، «Branch by Abstraction»، trunkbaseddevelopment.com. <https://trunkbaseddevelopment.com/branch-by-abstraction/>
- Pete Hodgson، «Feature Toggles (aka Feature Flags)»، martinfowler.com، 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Danilo Sato، «ParallelChange»، martinfowler.com، 2014. <https://martinfowler.com/bliki/ParallelChange.html>
- Jez Humble وDavid Farley، *Continuous Delivery*، Addison-Wesley، 2010.
- ويكيبيديا، «Trunk-based development». <https://en.wikipedia.org/wiki/Trunk-based_development>
