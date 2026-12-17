---
title: الإضافة
slug: الإضافة
category: object-oriented-design
kind: pattern
summary: اختر أي تطبيق لواجهة يستخدمه التطبيق من التهيئة عند بدء التشغيل، بدلًا من تثبيت الاختيار في الشيفرة التي تُترجم مقابل الواجهة.
aliases:
  - الإضافة
  - المكوّن الإضافي
  - Plugin
  - Plug-in
tags:
  - poeaa
  - configuration
  - extensibility
  - dependency-management
related:
  - الواجهة-المنفصلة
  - محدّد-موقع-الخدمات
  - حقن-التبعيات
  - مُهيِّئ-المكوّنات
  - معمارية-النواة-المصغرة
  - الاستراتيجية
  - بديل-الخدمة
  - السجل
---
# الإضافة

## ملخص

تربط الإضافة تطبيقًا بواجهة أثناء التهيئة لا أثناء الترجمة. تعتمد الشيفرة على واجهة فقط ([الواجهة المنفصلة](../الواجهة-المنفصلة/))؛ ويقرأ مصنع صغير التهيئة عند بدء التشغيل، ويحمّل التطبيق المسمّى فيها، ويسلّمه. فيمكن للبناء نفسه أن يستخدم محرك ضرائب حقيقيًا في الإنتاج، ووتدًا في الاختبارات، ومحركًا إقليميًا في بلد آخر، دون أن يحرّر أحد الشيفرة التي تحسب الفواتير. والفكرة نفسها، مكبّرة، هي الطريقة التي تتيح بها المحررات وأدوات البناء والمتصفحات للأطراف الثالثة إضافة الميزات.

## أسماء أخرى

المكوّن الإضافي (Plug-in). وفي الأنظمة الأكبر تُسمّى الآلية نفسها امتدادًا، أو ملحقًا، أو وحدة، ويُسمّى التصميم العام «معمارية الإضافات».

## الغرض

ربط الأصناف أثناء التهيئة لا الترجمة، حتى يتغير التطبيق خلف واجهة حسب البيئة، أو النشر، أو العميل دون تغيير الشيفرة التي تستخدمه أو إعادة بنائها. والشطر الأول هو وصف مارتن فاولر ذو السطر الواحد في *Patterns of Enterprise Application Architecture* (PoEAA).

## المشكلة

تأمل خدمة فوترة لشركة برمجيات تبيع في الولايات المتحدة، والاتحاد الأوروبي، وكندا. تحتاج الفواتير إلى ضريبة مبيعات أو ضريبة قيمة مضافة (VAT). في الإنتاج تستدعي الخدمة محرك ضرائب تجاريًا. ولا يملك المطورون بيانات اعتماد ذلك المحرك على حواسيبهم. وتحتاج مجموعة الاختبارات إلى مبالغ ضريبية متوقعة. وتستخدم الشركة الفرعية الكندية مزوّد ضرائب مختلفًا تمامًا، يطلبه محاسبوها.

تضع المحاولة الأولى الاختيار في الشيفرة:

```typescript
const tax =
  process.env.NODE_ENV === "test" ? new FixedRateTax(0.1)
  : process.env.REGION === "ca" ? new CanadianTaxProvider(process.env.CA_TAX_KEY!)
  : new CommercialTaxEngine(process.env.TAX_ENGINE_URL!, process.env.TAX_ENGINE_KEY!);
```

سرعان ما يظهر ذلك الشرط في خدمة الفواتير، ومولّد عروض الأسعار، وحاسبة الاستردادات. وتستورد حزمة الإنتاج الوتد الاختباري وحزمة تطوير كل مزوّد، سواء استُخدمت أم لا. وإضافة مزوّد رابع لأستراليا تعني تحرير الخدمات الثلاث كلها وإعادة نشرها. وكل خدمة صارت تعتمد وقت الترجمة على كل تطبيق، وهذا بالضبط الترابط الذي كان يُفترض أن تزيله الواجهة.

ينبغي ألا تعرف الشيفرة التي تستخدم حساب الضرائب إلا الواجهة ولا شيء غيرها. يجب أن يختار أحدٌ التطبيق، لكن ينبغي أن يكون ذلك الأحد هو النشر، لا منطق الفواتير.

## السياق والقوى المؤثرة

- **ينبغي أن تعتمد الشيفرة على التجريدات.** منطق الأعمال الذي يستورد مزوّدًا محددًا صعب الاختبار وصعب التغيير، كما يقول [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/).
- **البيئات المختلفة تحتاج إلى تطبيقات مختلفة.** نادرًا ما يتفق الإنتاج، والتجهيز، والتطوير المحلي، والاختبارات، والمناطق.
- **للتطبيقات تبعيات ثقيلة أو خاصة.** ينبغي ألا تُحمَّل حزم التطوير وبيانات الاعتماد والمكتبات الأصيلة إلا حيث تُستخدم.
- **التهيئة تتغير أسرع من الشيفرة.** ينبغي أن يكون تبديل المزوّدين إعداد نشر، لا طلب سحب.
- **قد توفّر أطراف ثالثة تطبيقات.** قد يريد الشركاء أو العملاء أو الفرق الأخرى توفير تطبيقاتهم دون الوصول إلى شيفرتك المصدرية.
- **[الربط المتأخر](https://en.wikipedia.org/wiki/Late_binding) يفقد فحوص وقت الترجمة.** إن كان التطبيق مسمّى في ملف، فلا يستطيع المترجم التحقق من وجوده أو مطابقته للواجهة.

## الحل

عرّف الواجهة في مكان لا يعتمد على أي تطبيق. واكتب كل تطبيق في وحدته الخاصة. وأنشئ مصنع إضافات يقرأ عند بدء التشغيل مدخل تهيئة للواجهة، ويحمّل التطبيق المسمّى، ويتحقق من أنه يستوفي الواجهة، ويعيد نسخة. وكل شيفرة تحتاج إلى الخدمة تطلب من المصنع (أو تتلقى النسخة ممن طلب من المصنع) ولا تسمّي صنفًا ملموسًا أبدًا.

المشاركون هم:

- **الواجهة المفصولة**: العقد، مثل `TaxCalculator`، المعرّف في حزمة تعتمد عليها التطبيقات لا العكس.
- **تطبيقات الإضافة**: وحدات تطبّق الواجهة، ولكلٍّ منها ربما تبعياته الخاصة.
- **التهيئة**: ملف، أو متغير بيئة، أو خدمة تربط الواجهة بتطبيق لهذه البيئة.
- **مصنع الإضافات**: يقرأ التهيئة، ويحمّل التطبيق ويتحقق منه، ويبنيه. ويلاحظ فاولر أنه عادةً آلية واحدة قابلة لإعادة الاستخدام تتشاركها واجهات كثيرة.
- **العملاء**: الشيفرة التي تستخدم الواجهة غير مدركة لأي تطبيق حصلت عليه.

يحدث الربط مرة واحدة، وقت التهيئة، وهو عمليًا بدء التشغيل. وهذا ما يميز الإضافة عن [مُهيِّئ المكوّنات](../مُهيِّئ-المكوّنات/)، الذي يدير مكوّنات تأتي وتذهب بينما تعمل العملية، وعن [الاستراتيجية](../الاستراتيجية/)، حيث تختار الشيفرة نفسها بين متغيرات تعرفها أصلًا.

## البنية

```mermaid
classDiagram
    class TaxCalculator {
        <<interface>>
        +calculate(invoice) Promise~TaxResult~
    }
    class CommercialTaxEngine
    class CanadianTaxProvider
    class FixedRateTax
    class PluginFactory {
        +get(key) Promise~T~
    }
    class PluginConfig {
        tax: module path and options
    }
    class InvoiceService {
        +issue(draft) Promise~Invoice~
    }
    TaxCalculator <|.. CommercialTaxEngine
    TaxCalculator <|.. CanadianTaxProvider
    TaxCalculator <|.. FixedRateTax
    PluginFactory ..> PluginConfig : reads
    PluginFactory ..> TaxCalculator : loads implementation of
    InvoiceService --> TaxCalculator : uses
```

لا تشير `InvoiceService` إلا إلى واجهة `TaxCalculator`. ويقرأ مصنع الإضافات التهيئة للبيئة الحالية، ويستورد الوحدة التي تسمّيها، ويعيد نسخة بنوع `TaxCalculator`. ولا يُشار إلى أي من التطبيقات الثلاثة من شيفرة الفواتير، فيحمّل كل نشر واحدًا منها بالضبط.

## مثال

تعيش الواجهة المفصولة في وحدتها الصغيرة. تستوردها التطبيقات؛ ولا تستورد هي شيئًا منها.

```typescript
// tax/tax-calculator.ts
export interface InvoiceLine {
  sku: string;
  description: string;
  amountCents: number;
  taxCode: string; // for example "SAAS" or "PROFESSIONAL_SERVICES"
}

export interface TaxableInvoice {
  customerCountry: string;
  customerRegion?: string;
  customerTaxId?: string;
  lines: readonly InvoiceLine[];
}

export interface TaxResult {
  totalTaxCents: number;
  lines: readonly { sku: string; rate: number; taxCents: number }[];
}

export interface TaxCalculator {
  calculate(invoice: TaxableInvoice): Promise<TaxResult>;
}

/** Every tax plugin module default-exports a factory with this shape. */
export type TaxPluginFactory = (options: Record<string, string>) => TaxCalculator;
```

تطبيقان، كلٌّ في وحدته. الإضافة الاختبارية بديهية؛ والإنتاجية تغلّف واجهة HTTP وتملك بيانات اعتمادها.

```typescript
// tax/plugins/fixed-rate.ts
import type { TaxPluginFactory } from "../tax-calculator.js";

const create: TaxPluginFactory = (options) => {
  const rate = Number(options.rate ?? "0.1");
  return {
    async calculate(invoice) {
      const lines = invoice.lines.map((l) => ({ sku: l.sku, rate, taxCents: Math.round(l.amountCents * rate) }));
      return { totalTaxCents: lines.reduce((sum, l) => sum + l.taxCents, 0), lines };
    },
  };
};
export default create;
```

```typescript
// tax/plugins/commercial-engine.ts
import type { TaxPluginFactory, TaxResult } from "../tax-calculator.js";

const create: TaxPluginFactory = ({ baseUrl, apiKeyEnv }) => {
  const apiKey = process.env[apiKeyEnv ?? ""];
  if (!baseUrl || !apiKey) throw new Error("commercial-engine plugin needs baseUrl and an API key");

  return {
    async calculate(invoice) {
      const response = await fetch(new URL("/v1/calculations", baseUrl), {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify(invoice),
        signal: AbortSignal.timeout(3_000),
      });
      if (!response.ok) throw new Error(`tax engine returned ${response.status}`);
      return (await response.json()) as TaxResult;
    },
  };
};
export default create;
```

مصنع الإضافات عام: يعرف كيف يقرأ التهيئة، ويستورد وحدة، ويتحقق منها، ويخزّن النسخة مؤقتًا. ولا يعرف شيئًا عن الضرائب.

```typescript
// plugins/plugin-factory.ts
import { readFile } from "node:fs/promises";

interface PluginEntry { module: string; options?: Record<string, string> }
type PluginConfig = Record<string, PluginEntry>;

export class PluginFactory {
  private readonly instances = new Map<string, Promise<unknown>>();

  private constructor(private readonly config: PluginConfig) {}

  static async fromFile(path: string): Promise<PluginFactory> {
    return new PluginFactory(JSON.parse(await readFile(path, "utf8")) as PluginConfig);
  }

  get<T>(key: string, isValid: (candidate: unknown) => candidate is T): Promise<T> {
    let instance = this.instances.get(key);
    if (!instance) {
      instance = this.load(key, isValid);
      this.instances.set(key, instance);
    }
    return instance as Promise<T>;
  }

  private async load<T>(key: string, isValid: (candidate: unknown) => candidate is T): Promise<T> {
    const entry = this.config[key];
    if (!entry) throw new Error(`No plugin configured for "${key}"`);

    const mod = (await import(entry.module)) as { default?: unknown };
    if (typeof mod.default !== "function") {
      throw new Error(`Plugin module ${entry.module} must default-export a factory function`);
    }
    const instance: unknown = mod.default(entry.options ?? {});
    if (!isValid(instance)) {
      throw new Error(`Plugin ${entry.module} does not implement the "${key}" interface`);
    }
    return instance;
  }
}
```

لكل بيئة ملف تهيئة خاص بها، يختاره النشر. يستخدم الإنتاج المحرك التجاري؛ وتستخدم الاختبارات المعدل الثابت.

```json
{
  "tax": {
    "module": "./tax/plugins/commercial-engine.js",
    "options": { "baseUrl": "https://tax-engine.example.com", "apiKeyEnv": "TAX_ENGINE_KEY" }
  }
}
```

يطلب بدء التشغيل من المصنع مرة واحدة ويمرر النتيجة إلى الخدمات التي تحتاجها. وخدمة الفواتير صنف عادي يتلقى `TaxCalculator` في مُنشئه:

```typescript
// main.ts
import type { TaxCalculator, TaxableInvoice } from "./tax/tax-calculator.js";
import { PluginFactory } from "./plugins/plugin-factory.js";

const isTaxCalculator = (c: unknown): c is TaxCalculator =>
  typeof c === "object" && c !== null && typeof (c as TaxCalculator).calculate === "function";

class InvoiceService {
  constructor(private readonly tax: TaxCalculator) {}

  async issue(draft: TaxableInvoice & { customerId: string }) {
    const subtotal = draft.lines.reduce((sum, l) => sum + l.amountCents, 0);
    const tax = await this.tax.calculate(draft);
    return { customerId: draft.customerId, subtotalCents: subtotal, taxCents: tax.totalTaxCents, totalCents: subtotal + tax.totalTaxCents };
  }
}

const plugins = await PluginFactory.fromFile(process.env.PLUGIN_CONFIG ?? "./config/plugins.production.json");
const invoices = new InvoiceService(await plugins.get("tax", isTaxCalculator));

const invoice = await invoices.issue({
  customerId: "cus_311",
  customerCountry: "US",
  customerRegion: "WA",
  lines: [{ sku: "PLAN-TEAM", description: "Team plan, annual", amountCents: 120_000, taxCode: "SAAS" }],
});
console.log(invoice.totalCents);
```

صارت إضافة المزوّد الأسترالي وحدة جديدة مع ملف تهيئة لذلك النشر. ولا تتغير خدمة الفواتير، ولا مولّد عروض الأسعار، ولا حاسبة الاستردادات، ولا تحمّل حزمة الإنتاج في الولايات المتحدة حزمة التطوير الأسترالية أبدًا.

## متى تستخدمه

- حين يعتمد التطبيق خلف واجهة على البيئة: الإنتاج، أو التجهيز، أو التطوير المحلي، أو الاختبارات، أو المنطقة.
- حين تجلب التطبيقات تبعيات ثقيلة، أو مرخصة، أو خاصة بالمنصة ينبغي ألا تُحمَّل إلا حيث يُحتاج إليها.
- حين ينبغي أن يستطيع المشغّلون تبديل التطبيقات عبر التهيئة، دون تغيير الشيفرة.
- حين توفّر أطراف ثالثة أو فرق أخرى تطبيقات لواجهة تنشرها، كما في محرر، أو أداة بناء، أو منصة دفع.
- حين تريد أن تعمل الاختبارات مقابل [بديل الخدمة](../بديل-الخدمة/) تختاره التهيئة بدلًا من شروط مبعثرة في الشيفرة.

## متى لا تستخدمه

- حين يوجد تطبيق واحد ولا احتمال واقعي لآخر. استورده مباشرة.
- حين تكون المتغيرات كلها لك، وتُشحن في البناء نفسه، وتختارها قواعد الأعمال وقت التشغيل. استخدم [الاستراتيجية](../الاستراتيجية/) مع سجل.
- حين يجب تحميل المكوّنات وإيقافها مؤقتًا واستبدالها بينما تعمل العملية. فذلك [مُهيِّئ المكوّنات](../مُهيِّئ-المكوّنات/).
- حين تستخدم أصلًا حاوية [حقن التبعيات](../حقن-التبعيات/) يستطيع جذر تركيبها اختيار التطبيقات لكل بيئة. فمصنع إضافات منفصل يكررها.
- حين لا تستطيع قبول فقدان فحص وقت الترجمة للربط (مثلًا في الشيفرة الحرجة للسلامة)، أو لا تستطيع السماح بتحميل شيفرة ليست جزءًا من البناء الموقّع.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تعتمد شيفرة الأعمال إلا على الواجهات | يُفحص الربط عند بدء التشغيل، لا وقت الترجمة |
| تتغير التطبيقات لكل بيئة دون تغييرات في الشيفرة | تصبح التهيئة شبيهة بالشيفرة وتحتاج إلى مراجعة وإصدارات واختبارات |
| لا يُحمَّل إلا التطبيق المطلوب وتبعياته | يتطلب تصحيح الأخطاء معرفة أي إضافة حمّلها نشر معيّن |
| تستطيع الأطراف الثالثة توسيع النظام دون الوصول إلى الشيفرة المصدرية | واجهة الإضافات المنشورة صعبة التغيير دون كسر الإضافات |
| تبدّل الاختبارات الأوتاد عبر التهيئة، لا الشروط | قد يعقّد التحميل الديناميكي الحزم، وهز الشجرة، ومراجعة الأمن |

التوتر المحوري بين الفصل وقابلية التحقق. نقل اختيار التطبيق خارج الشيفرة يزيل تبعيات وقت الترجمة ويتيح لكل نشر اختيار ما يحتاجه، وينقل أيضًا الأخطاء من المترجم إلى بدء التشغيل. استعد الأمان بالتحقق من كل إضافة بمجرد تحميلها، والفشل السريع إن كانت التهيئة خاطئة، وتسجيل التطبيق الذي حُلّت إليه كل واجهة.

## ملاحظات التنفيذ

- **افشل عند بدء التشغيل، لا عند أول استخدام.** حُل كل الإضافات المهيأة أثناء الإقلاع حتى يوقف مسار وحدة خاطئ النشرَ فورًا.
- **تحقق من الشكل.** حارس النوع وقت التشغيل (أو مخطط) هو الفحص الوحيد الذي تحصل عليه؛ اجعله ذا معنى.
- **أبقِ حزمة الواجهة صغيرة جدًا ومستقرة.** تعتمد الإضافات عليها، فكل تغيير تغيير كاسر لأحدهم. أصدرها بنسخ صريحة إن كانت أطراف ثالثة تطبّقها.
- **فضّل تمرير النسخة على استدعاء المصنع في كل مكان.** استدعاء المصنع من عمق شيفرة الأعمال يحوّله إلى [محدّد موقع الخدمات](../محدّد-موقع-الخدمات/). حُل الإضافات عند جذر التركيب واحقنها.
- **انتبه لأداة الحزم.** قد لا تُحزم `import()` الديناميكية بمسار محسوب تلقائيًا؛ فإما أن تشحن وحدات الإضافات بجانب الحزمة أو تربط المفاتيح باستيرادات ساكنة لكل هدف بناء.
- **عامل إضافات الأطراف الثالثة غير موثوقة.** الإضافات داخل العملية تعمل بصلاحياتك. والأنظمة التي تستضيف إضافات أطراف ثالثة كثيرة كثيرًا ما تعزلها في عمليات منفصلة، كما يفعل Visual Studio Code بمضيف امتداداته.
- **سجّل الحسم.** سطر واحد لكل واجهة عند بدء التشغيل («tax -> commercial-engine») يوفّر ساعات من تصحيح «أيها يستخدم؟».

## استخدامات معروفة

- يستخدم مثال فاولر في PoEAA الإضافة لاختيار مولّد معرّفات: عداد في الذاكرة للاختبارات وتسلسل قاعدة بيانات في الإنتاج.
- يكتشف `java.util.ServiceLoader` في Java تطبيقات واجهة خدمة من ملفات تهيئة في مسار الأصناف؛ وتُكتشف مشغّلات JDBC (Java Database Connectivity) بهذه الطريقة.
- تطبّق إضافات webpack وESLint واجهات موثقة وتُسمّى في ملف تهيئة.
- تصرّح امتدادات Visual Studio Code بنقاط المساهمة في بيان وتُحمَّل في عملية مضيف امتدادات منفصلة.
- امتدادات المتصفحات، وصيغ الإضافات الصوتية، ومحررات الصور ذات إضافات المرشحات كلها تتبع الشكل نفسه.

## أنماط ذات صلة

- [الواجهة المنفصلة](../الواجهة-المنفصلة/): الواجهة التي تطبّقها الإضافة؛ والإضافة هي الآلية التي توفّر التطبيق.
- [محدّد موقع الخدمات](../محدّد-موقع-الخدمات/): سجل يستعلم منه العملاء عن الخدمات؛ وكثيرًا ما يُغلَّف مصنع الإضافات بواحد، بمخاطر التبعيات المخفية نفسها.
- [حقن التبعيات](../حقن-التبعيات/): طريقة بديلة لربط التطبيقات عند جذر التركيب؛ وكثيرًا ما تقرأ الحاويات النوع نفسه من التهيئة.
- [مُهيِّئ المكوّنات](../مُهيِّئ-المكوّنات/): يضيف التحميل والتعليق والتفريغ وقت التشغيل فوق الربط على طريقة الإضافات.
- [معمارية النواة المصغرة](../معمارية-النواة-المصغرة/): معمارية مبنية حول نواة دنيا وإضافات.
- [الاستراتيجية](../الاستراتيجية/): خوارزميات قابلة للتبادل تختارها الشيفرة؛ أما الإضافة فتختارها التهيئة.
- [بديل الخدمة](../بديل-الخدمة/): إضافة شائعة وقت الاختبار تحل محل خدمة خارجية.
- [السجل](../السجل/): مكان معروف لإيجاد الكائنات المشتركة، كثيرًا ما يُملأ بنسخ الإضافات.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مصدر نمط الإضافة. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Plugin»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/plugin.html>
- Martin Fowler، «Separated Interface»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/separatedInterface.html>
- Martin Fowler، «Inversion of Control Containers and the Dependency Injection pattern»، martinfowler.com، 2004. يقارن تحديد مواقع الخدمات على طريقة الإضافات بحقن التبعيات. <https://martinfowler.com/articles/injection.html>
- Oracle، «ServiceLoader»، توثيق Java SE 8 API. <https://docs.oracle.com/javase/8/docs/api/java/util/ServiceLoader.html>
- توثيق Visual Studio Code، «Contribution Points». <https://code.visualstudio.com/api/references/contribution-points>
- توثيق webpack، «Plugins». <https://webpack.js.org/concepts/plugins/>
- ويكيبيديا، «Plug-in (computing)». <https://en.wikipedia.org/wiki/Plug-in_(computing)>
