---
title: السجل
slug: السجل
category: enterprise-application
kind: pattern
summary: كائن معروف تستخدمه الكائنات الأخرى لإيجاد الكائنات والخدمات المشتركة حين يكون تمريرها صراحةً غير عملي.
aliases:
  - السجل
  - Registry
tags:
  - poeaa
  - object-lookup
  - global-state
  - testing
related:
  - محدّد-موقع-الخدمات
  - المفرد
  - حقن-التبعيات
  - التخزين-المحلي-للخيط
  - البيانات-العامة
  - خريطة-الهوية
  - الواجهة-المنفصلة
  - سجل-الخدمات
---
# السجل

## ملخص

السجل مكان معروف، قابل للوصول من أي مكان، تبحث فيه الشيفرة عن الكائنات والخدمات المشتركة: الساعة، وجدول الضرائب، وتهيئة المستأجر الحالي، وخريطة الهوية لهذا الطلب. يقايض تمرير المعاملات الصريح بالراحة. وإن أُحسن صنعه، بواجهة ضيقة، ونطاق صريح، وطريقة لاستبدال المحتويات في الاختبارات، يُبقي الشيفرة العميقة بسيطة. وإن أُهمل، فهو متغير عام باسم ألطف.

## الغرض

منح الكائنات طريقة واحدة معروفة لإيجاد المتعاونين المشتركين الذين لا تستطيع استقبالهم بسهولة عبر مُنشئاتها أو معاملات طرقها، مع إبقاء ذلك البحث قابلًا للاستبدال ومحدد النطاق.

## المشكلة

تخيّل نموذج نطاق للفوترة. في العمق، يحتاج `InvoiceLine.taxCents()` جدول الضرائب الإقليمي، ويحتاج `Invoice.issue()` الوقت الحالي وخدمة أسعار الصرف. وتُنشأ الفواتير بطبقة الويب، وبمهمة فوترة ليلية، وباستيراد CSV، وبوحدة تحكم إدارية. ويُعاد بناء بعضها من قاعدة البيانات بمخطِّط لا يعرف شيئًا عن الضرائب.

فإن سافر كل متعاون بمعامل، يجب أن يركب جدول الضرائب عبر المتحكم، والخدمة، والمصنع، والمخطِّط، والفاتورة، وأخيرًا البند. وتحمله كل طبقة فقط لتمريره. والأسوأ، الكائنات التي تعيد شيفرة الاستمرارية تكوينها ليس لها مكان طبيعي لاستقباله: سيحتاج المخطِّط جدول الضرائب أيضًا، فقط ليسلّمه للبنود التي يبنيها.

فيلجأ الناس إلى الاختصار: `const taxTable = loadTaxTable()` على مستوى الوحدة يستورده كل ملف. ويعمل حتى أول اختبار يحتاج معدل ضريبة مختلفًا، أو أول نشر متعدد المستأجرين حيث لكل مستأجر جدوله، أو أول مرة يحتاج فيها طلبان متزامنان لقطتَي أسعار صرف مختلفتين. لا يستطيع المتغير العام التنوع بالنطاق، وتبدأ الاختبارات في تسريب الحالة إلى بعضها.

## السياق والقوى المؤثرة

- **بعض المتعاونين مطلوبون في كل مكان وفي العمق.** الساعات، والتهيئة، والبيانات المرجعية، والسياق لكل طلب أمثلة كلاسيكية.
- **تمرير المعاملات صاخب.** تمرير قيمة عبر خمس طبقات لا تستخدمها يحجب كل توقيع على الطريق.
- **بعض الكائنات لا تنشئها شيفرتك.** الكائنات التي يعيد بناءها مخطِّط كائنات علائقي أو مفكك تسلسل لا تستطيع بسهولة أخذ وسائط مُنشئ.
- **التبعيات المخفية تؤذي.** الصنف الذي يمد يده بصمت إلى متغير عام أصعب فهمًا، وإعادة استخدام، واختبارًا من الذي يعلن ما يحتاجه.
- **النطاق مهم.** بعض عمليات البحث على مستوى العملية، وبعضها لكل طلب أو لكل خيط، وبعضها لكل جلسة مستخدم.
- **يجب أن تستبدل الاختبارات.** أي بحث لا يمكن تجاوزه في اختبار سيجعل اختبارًا بطيئًا أو متقلبًا في النهاية.

## الحل

أنشئ كائن سجل بطرق صريحة محددة الأنواع لكل شيء يحمله، مثل `Registry.clock()` و`Registry.taxTable()`، واجعل السجل نفسه قابلًا للوصول عبر نقطة وصول ثابتة معروفة. وخلف الطرق الثابتة، فوّض إلى نسخة سجل، حتى يمكن استبدال النسخة كاملة: واحدة للإنتاج، وواحدة لاختبار، وواحدة لكل طلب أو مستأجر.

يؤكد وصف فاولر في *Patterns of Enterprise Application Architecture* (PoEAA) ثلاثة خيارات:

- **الواجهة.** فضّل الطرق الصريحة المسمّاة محددة الأنواع على `get("taxTable")` عام. فالطرق الصريحة توثّق ما يحمله السجل وتتيح للمترجم فحص المستدعين.
- **النطاق.** قرّر هل البيانات على مستوى العملية، أو محددة بالخيط (أو، في JavaScript، محددة بسياق غير متزامن)، أو محددة بالجلسة. وتخفي نقطة الوصول ذلك الخيار عن المستدعين.
- **الاستبدال.** احتفظ بالبيانات في نسخة، لا في حقول ثابتة، حتى تستطيع الاختبارات والسياقات الخاصة تثبيت نسخة مختلفة.

المشاركون:

- **السجل**: البحث المعروف بموصِّلاته محددة الأنواع.
- **نسخة السجل**: الكائن الذي يحمل الإشارات الفعلية لنطاق واحد.
- **آلية النطاق**: ما يختار النسخة الحالية، مثل افتراضي على مستوى العملية أو سياق لكل طلب.
- **العملاء**: الشيفرة التي تسأل السجل عما تحتاجه.

يصارح فاولر بأن السجل ملاذ أخير: يوصي بتمرير الكائنات عبر المعاملات أو الوصول إليها عبر كائنات أخرى أولًا، وباستخدام سجل فقط حين يكون ذلك غير عملي. و[محدّد موقع الخدمات](../محدّد-موقع-الخدمات/) سجل متخصص للخدمات، مفهرس عادةً بالواجهة؛ و[حقن التبعيات](../حقن-التبعيات/) البديل الذي يزيل البحث كليًا.

## البنية

```mermaid
classDiagram
    class Registry {
        <<static access point>>
        +clock()$ Clock
        +taxTable()$ TaxTable
        +exchangeRates()$ ExchangeRates
        +install(instance)$
        +runScoped(instance, fn)$
    }
    class RegistryInstance {
        -clock: Clock
        -taxTable: TaxTable
        -exchangeRates: ExchangeRates
        +with(overrides) RegistryInstance
    }
    class Invoice
    class InvoiceLine
    Registry --> RegistryInstance : current scope
    Invoice ..> Registry : looks up clock
    InvoiceLine ..> Registry : looks up tax table
```

يستدعي العملاء موصِّلات ثابتة على `Registry`. ويجد كل موصِّل `RegistryInstance` الحالي (المربوط بالطلب الحالي إن وُجد، وإلا الافتراضي للعملية) ويعيد الكائن المطلوب. وتثبّت الاختبارات ومعالجات الطلبات نسخة مختلفة أو تحدد نطاقها دون لمس شيفرة العملاء.

## مثال

يستخدم المثال `AsyncLocalStorage` في Node.js لمنح كل طلب نطاق سجله، مع افتراضي على مستوى العملية تحته. وأصناف النطاق TypeScript عادية.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

export interface Clock { now(): Date }
export interface TaxTable { rateFor(region: string, category: string): number }
export interface ExchangeRates { rate(from: string, to: string): number }

interface Services {
  readonly clock: Clock;
  readonly taxTable: TaxTable;
  readonly exchangeRates: ExchangeRates;
}

export class RegistryInstance {
  constructor(private readonly services: Services) {}

  get clock(): Clock { return this.services.clock; }
  get taxTable(): TaxTable { return this.services.taxTable; }
  get exchangeRates(): ExchangeRates { return this.services.exchangeRates; }

  with(overrides: Partial<Services>): RegistryInstance {
    return new RegistryInstance({ ...this.services, ...overrides });
  }
}

const scope = new AsyncLocalStorage<RegistryInstance>();
let processDefault: RegistryInstance | undefined;

export const Registry = {
  install(instance: RegistryInstance): void {
    processDefault = instance;
  },

  runScoped<T>(instance: RegistryInstance, fn: () => T): T {
    return scope.run(instance, fn);
  },

  current(): RegistryInstance {
    const instance = scope.getStore() ?? processDefault;
    if (!instance) throw new Error("Registry used before Registry.install() was called");
    return instance;
  },

  clock: (): Clock => Registry.current().clock,
  taxTable: (): TaxTable => Registry.current().taxTable,
  exchangeRates: (): ExchangeRates => Registry.current().exchangeRates,
};
```

تسأل شيفرة النطاق عما تحتاجه عند نقطة الاستخدام. ولا يسافر جدول الضرائب عبر كل مُنشئ:

```typescript
export class InvoiceLine {
  constructor(
    readonly description: string,
    readonly category: "standard" | "food" | "digital",
    readonly netCents: number,
  ) {}

  taxCents(region: string): number {
    return Math.round(this.netCents * Registry.taxTable().rateFor(region, this.category));
  }
}

export class Invoice {
  private issuedAt?: Date;

  constructor(readonly number: string, readonly region: string, readonly lines: readonly InvoiceLine[]) {}

  get totalCents(): number {
    return this.lines.reduce((sum, line) => sum + line.netCents + line.taxCents(this.region), 0);
  }

  issue(): void {
    if (this.issuedAt) throw new Error(`Invoice ${this.number} was already issued`);
    this.issuedAt = Registry.clock().now();
  }

  get issuedOn(): Date | undefined { return this.issuedAt; }
}
```

عند البدء يثبّت التطبيق سجل الإنتاج. ولكل طلب، يستطيع تحديد نطاق نسخة مختلفة، مثلًا مستأجر يختلف جدول ضرائبه:

```typescript
declare function loadTaxTable(tenant: string): TaxTable;
declare const liveRates: ExchangeRates;

const systemClock: Clock = { now: () => new Date() };
const production = new RegistryInstance({
  clock: systemClock,
  taxTable: loadTaxTable("default"),
  exchangeRates: liveRates,
});
Registry.install(production);

async function handleIssueInvoice(tenant: string, invoice: Invoice): Promise<number> {
  const tenantRegistry = production.with({ taxTable: loadTaxTable(tenant) });
  return Registry.runScoped(tenantRegistry, async () => {
    invoice.issue();
    return invoice.totalCents; // every lookup inside sees this tenant's table
  });
}
```

تعمل الاختبارات داخل نطاقها، فلا يتسرب شيء بينها، حتى حين تعمل بتزامن:

```typescript
const fixedClock: Clock = { now: () => new Date("2026-03-01T09:00:00Z") };
const flatTax: TaxTable = { rateFor: () => 0.2 };

Registry.runScoped(production.with({ clock: fixedClock, taxTable: flatTax }), () => {
  const invoice = new Invoice("INV-7", "EU-DE", [new InvoiceLine("Kettle", "standard", 5_000)]);
  invoice.issue();
  console.assert(invoice.totalCents === 6_000);
  console.assert(invoice.issuedOn?.toISOString() === "2026-03-01T09:00:00.000Z");
});
```

قارن نسخة [حقن التبعيات](../حقن-التبعيات/): `new InvoiceLine(description, category, netCents, taxTable)` و`invoice.issue(clock)`. تلك النسخة أصرح ولا تحتاج سجلًا، ولخدمات التطبيق ينبغي أن تفضّلها. ويستحق السجل مكانه حيث تُبنى الكائنات بعيدًا عن الشيفرة التي تعرف المتعاونين، كما في البنود التي يعيد بناءها مخطِّط.

## متى تستخدمه

- حين تحتاج كائنات كثيرة، كثيرًا في عمق نموذج نطاق، المتعاونين القلائل أنفسهم (الساعة، والبيانات المرجعية، والتهيئة)، وتمريرهم عبر كل مُنشئ سيلمس عشرات التواقيع بلا مكسب.
- حين تُنشأ الكائنات بشيفرة لا تتحكم فيها، مثل مخطِّط كائنات علائقي أو مفكك تسلسل، فيكون حقن المُنشئ محرجًا أو مستحيلًا.
- حين تحتاج سياقًا لكل طلب أو لكل مستأجر (المستخدم الحالي، وإعدادات المستأجر، و[خريطة الهوية](../خريطة-الهوية/) محددة بالطلب) متاحًا دون تمرير معامل سياق في كل مكان.
- حين تعمل في شيفرة موروثة مليئة بالمتغيرات العامة وتريد خطوة أولى نحو قابلية الاستبدال: وجّه المتغيرات العامة عبر سجل، ثم استبدلها بالحقن واحدًا تلو الآخر.

## متى لا تستخدمه

- حين تُنشأ كائناتك بجذر تركيب أو حاوية حقن تبعيات. فاحقن المتعاونين؛ والسجل لن يفعل إلا إخفاء تبعيات تستطيع الحاوية توفيرها مسبقًا.
- في شيفرة المكتبات. فالمكتبة التي تمد يدها إلى سجل عام تفرض دورة حياتها وتهيئتها على كل تطبيق يستخدمها.
- حين لا يحتاج المتعاون إلا صنف أو اثنان. فمرّره.
- كيسًا لحالة مشتركة قابلة للتغيير تكتب إليها أجزاء كثيرة من النظام. فتلك [البيانات العامة](../البيانات-العامة/) و[الحالة المشتركة القابلة للتغيير](../الحالة-المشتركة-القابلة-للتغيير/) ترتدي اسم نمط.
- حين تحتاج اكتشاف المواقع الشبكية لنسخ الخدمات. فذلك [سجل الخدمات](../سجل-الخدمات/)، نمط مختلف بالكلمة نفسها في اسمه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل المعاملات الموجودة فقط لتُمرَّر | تصبح التبعيات مخفية؛ ولم يعد توقيع الصنف يخبرك بما يحتاجه |
| يعمل للكائنات التي تنشئها أطر العمل، أو المخطِّطات، أو مفككات التسلسل | تخفق الشيفرة وقت التشغيل، لا وقت الترجمة، حين لا يكون السجل مهيأً |
| مكان واحد لتبديل التطبيقات للاختبارات أو المستأجرين | سهل إساءة الاستخدام مكبًا للحالة العامة |
| يُقرَّر النطاق (العملية، والطلب، والمستأجر) في مكان واحد | تضيف آليات النطاق مثل السياق غير المتزامن عبئًا وقد تضيع عبر بعض الاستدعاءات الراجعة |
| حجر عبور عملي بعيدًا عن المتغيرات العامة الخام في الشيفرة الموروثة | إعادة استخدام صنف في مكان آخر تعني جلب السجل معه |

التوتر المحوري بين الراحة والصراحة. تجعل المعاملات كل تبعية مرئية لكنها قد تحوّل التواقيع إلى ضجيج؛ ويزيل السجل ذلك الضجيج ويخفي التبعية معه. استخدم السجل لعدد صغير من المتعاونين المنتشرين للقراءة في الغالب، وامنحه موصِّلات صريحة محددة الأنواع، وأبقِ قصة نطاقه واستبداله واضحة. فإن ظلت قائمة الأشياء في سجلك تنمو، فتلك إشارة للانتقال نحو حقن التبعيات.

## ملاحظات التنفيذ

- **الموصِّلات الصريحة أفضل من مفاتيح السلاسل.** `Registry.taxTable()` قابل للاكتشاف ومفحوص الأنواع؛ و`Registry.get("taxTable")` ليس أيًّا منهما.
- **احمل البيانات في نسخة.** لا يمكن تبديل الحقول الثابتة وحدةً. وتتيح النسخة القابلة للاستبدال للاختبارات، والمستأجرين، والطلبات أن يرى كلٌّ مجموعة متسقة.
- **اختر النطاق بتعمد.** تناسب السجلات على مستوى العملية البيانات المرجعية غير القابلة للتغيير. وتحتاج البيانات محددة بالطلب [التخزين المحلي للخيط](../التخزين-المحلي-للخيط/) في بيئات التشغيل متعددة الخيوط أو آلية سياق غير متزامن مثل `AsyncLocalStorage` في Node.js.
- **أخفق بصوت عالٍ حين لا يكون مهيأً.** رسالة خطأ واضحة أفضل من `TypeError` عن `undefined` بعد ثلاثة استدعاءات.
- **فضّل المحتويات للقراءة في الغالب.** السجل الذي يوزّع كائنات غير قابلة للتغيير أو غير قابلة للتغيير فعليًا أكثر أمانًا بكثير من الذي تتغير محتوياته بينما تعمل الطلبات.
- **تجنب مفاجآت الإنشاء الكسول.** إن أنشأ موصِّل كائنه عند أول استخدام، فيجب أن يكون آمنًا تحت التزامن ويجب ألا يخفي إدخالًا وإخراجًا غاليين داخل استدعاء يبدو بريئًا.
- **لا تدعه يصبح مقبرة [المفرد](../المفرد/).** كثيرًا ما يُطبَّق السجل بنقطة وصول مفردة، لكن قيمته تأتي من كونه قابلًا للاستبدال. فإن لم تستطع الاختبارات تبديل المحتويات، فقد خسرت الفائدة الرئيسية.
- **خطط لمخرج.** حين تصبح تبعيات صنف مستقرة وقليلة، انقلها إلى معاملات المُنشئ وأزل استدعاءات السجل منه.

## استخدامات معروفة

- تحتفظ وحدة `logging` القياسية في Python بسجل للمسجِّلات المسمّاة: يعيد `logging.getLogger("billing")` كائن المسجِّل نفسه من أي مكان في العملية.
- يحتفظ `java.sql.DriverManager` في Java بسجل لبرامج تشغيل JDBC المحمّلة ويجد واحدًا يقبل عنوان URL اتصال معينًا.
- تكشف المتصفحات `CustomElementRegistry` عبر `window.customElements`، حيث تسجّل النصوص البرمجية تعريفات العناصر المخصصة وتبحث عنها باسم الوسم.
- خدم Java Naming and Directory Interface (JNDI) سجلًا لمصادر البيانات ومكونات المؤسسة في خوادم تطبيقات Java EE.
- يوفر عميل Prometheus لـNode.js (`prom-client`) سجل مقاييس افتراضيًا تسجّل فيه الجامعات وتقرأ منه نقطة نهاية المقاييس.

## أنماط ذات صلة

- [محدّد موقع الخدمات](../محدّد-موقع-الخدمات/): سجل متخصص في البحث عن تطبيقات الخدمات، عادةً بالواجهة؛ المفاضلات نفسها، كثيرًا بشكل أوضح.
- [المفرد](../المفرد/): كثيرًا ما يُستخدم لتطبيق نقطة وصول السجل؛ ويضيف السجل المحتويات القابلة للاستبدال والنطاق فوقه.
- [حقن التبعيات](../حقن-التبعيات/): البديل الصريح؛ فضّله حيثما تتحكم في إنشاء الكائنات.
- [التخزين المحلي للخيط](../التخزين-المحلي-للخيط/): الآلية المعتادة للسجلات محددة بالخيط أو بالطلب.
- [البيانات العامة](../البيانات-العامة/): الرائحة التي يتحول إليها السجل حين تكون محتوياته قابلة للتغيير وبلا نطاق.
- [خريطة الهوية](../خريطة-الهوية/): يُوصل إليها عادةً عبر سجل محدد بالطلب حتى تتشارك كل الشيفرة في وحدة عمل خريطة واحدة.
- [الواجهة المنفصلة](../الواجهة-المنفصلة/): السجل طريقة لإيجاد تطبيق واجهة منفصلة دون استيراده.
- [سجل الخدمات](../سجل-الخدمات/): نمط أنظمة موزعة لاكتشاف نسخ الخدمات على الشبكة، غير مرتبط رغم تشابه الاسم.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مدخل الفهرس الأصلي، «Registry». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Registry»، ملخص الفهرس على martinfowler.com. <https://martinfowler.com/eaaCatalog/registry.html>
- Martin Fowler، «Inversion of Control Containers and the Dependency Injection pattern»، martinfowler.com، 2004. يقارن محدّدات مواقع الخدمات وحقن التبعيات. <https://martinfowler.com/articles/injection.html>
- Mark Seemann، «Service Locator is an Anti-Pattern»، مدونة ploeh، 2010. أقوى حجة ضد الوصول بأسلوب البحث. <https://blog.ploeh.dk/2010/02/03/ServiceLocatorisanAnti-Pattern/>
- Mark Seemann وSteven van Deursen، *Dependency Injection Principles, Practices, and Patterns*، Manning، 2019.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. «Singleton»، بما في ذلك نقاشه لسجل المفردات.
- توثيق Node.js، «Asynchronous context tracking» (`AsyncLocalStorage`). <https://nodejs.org/api/async_context.html>
- توثيق Python، «logging: Logging facility for Python». <https://docs.python.org/3/library/logging.html>
- ويكيبيديا، «Service locator pattern». <https://en.wikipedia.org/wiki/Service_locator_pattern>
