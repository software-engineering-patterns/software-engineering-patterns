---
title: كائن الامتداد
slug: كائن-الامتداد
category: object-oriented-design
kind: pattern
summary: اسمح لكائن باكتساب واجهات جديدة بعد الحدث بإرفاق كائنات امتداد منفصلة يبحث عنها العملاء بمفتاح، بدلًا من توسيع واجهة الكائن نفسه.
aliases:
  - كائن الامتداد
  - الامتداد
  - الكائن القابل للتكييف
  - Extension Object
  - Extension
  - Adaptable Object
tags:
  - plop
  - structural
  - extensibility
  - interfaces
related:
  - واجهة-الامتداد
  - كائن-الدور
  - الزائر
  - المزخرف
  - المحوّل
  - مبدأ-فصل-الواجهات
  - مبدأ-المفتوح-المغلق
  - الإضافة
---
# كائن الامتداد

## ملخص

يتيح كائن الامتداد لصنف أن يدعم واجهات لم يُصمَّم لها قط. يكشف الصنف (الموضوع) طريقة بحث صغيرة واحدة، مثل `getExtension(key)`، وتطبّق كائنات امتداد منفصلة الواجهات الإضافية نيابة عنه. والعملاء الذين يحتاجون إلى قدرة يطلبونها، فيحصلون على كائن أو لا شيء، وتبقى واجهة الموضوع نفسها صغيرة مهما كثرت الوحدات التي تريد منه شيئًا.

## أسماء أخرى

الامتداد (Extension)، والكائن القابل للتكييف (Adaptable Object) في عالم Eclipse، حيث تظهر الفكرة نفسها في `IAdaptable.getAdapter`. ويستخدم [نموذج الكائنات المكوّنة](https://en.wikipedia.org/wiki/Component_Object_Model) (COM) من Microsoft قريبًا وثيقًا، `QueryInterface`، يصفه هذا الفهرس باسم [واجهة الامتداد](../واجهة-الامتداد/).

## الغرض

توقّع أن واجهة كائن ستحتاج إلى التوسيع مستقبلًا، والسماح بتعريف واجهات إضافية له دون تغيير صنفه، أو عملائه الحاليين، أو الواجهات التي يملكها أصلًا. وقد أطّر إريك غاما (Erich Gamma) النمط هكذا في *Pattern Languages of Program Design 3*: لا تستطيع التنبؤ بكل واجهة سيريدها العملاء، فاجعل «اطلب واجهة» عملية من الدرجة الأولى.

## المشكلة

تخيّل فهرس المنتجات في قلب منصة بيع بالتجزئة. بدأ صنف `Product` برمز SKU، واسم، وسعر، ووزن. ثم وصلت عدة فرق، لكلٍّ منها حاجة مشروعة:

- يحتاج فريق الشحن الدولي إلى بيان جمركي: رمز تعريفة النظام المنسّق (HS)، وبلد المنشأ، والقيمة المصرّح بها لكل وحدة.
- يحتاج فريق الاشتراكات إلى فترة فوترة وسعر تجديد للمنتجات المباعة اشتراكاتٍ.
- يحتاج فريق السوق إلى قواعد دفع مستحقات البائعين لمنتجات الأطراف الثالثة.

الطريق السهل هو إضافة كل ذلك إلى `Product`. وبعد سنة يصبح للصنف أربعون حقلًا، أغلبها اختياري، وكل فريق يحرّر الملف نفسه. والشيفرة التي لا تريد إلا السعر صارت تجرّ أنواع الجمارك والمستحقات. ونصف المنتجات ليست اشتراكات، فتكون `renewalPriceCents` قيمة `undefined` أغلب الوقت، ويجب أن يتذكر كل مستدعٍ فحصها. ولا يستطيع فريق جديد إضافة قدرته دون إصدار لحزمة الفهرس الأساسية.

ولا يساعد الاشتقاق أيضًا. فقد يكون المنتج دوليًا واشتراكًا في آن، فستحتاج إلى `InternationalSubscriptionProduct` وكل تركيبة أخرى، وهذه رائحة [الانفجار التوافقي](../الانفجار-التوافقي/). وكثيرًا ما لا تُعرف القدرات إلا وقت التشغيل، بعد تحميل المنتج من قاعدة البيانات.

ما تريده أن يقول `Product` «هكذا تطلب مني المزيد» ولا شيء غيره، بينما يملك كل فريق قدرته في وحدته الخاصة.

## السياق والقوى المؤثرة

- **يجب أن يبقى التجريد الأساسي مستقرًا.** عملاء كثيرون يعتمدون على `Product`. وكل تغيير يتموج عبرهم جميعًا.
- **تواصل القدرات الجديدة الوصول، وغالبًا من فرق أخرى أو إضافات.** لا يستطيع مالك الصنف الأساسي توقعها كلها، ولا ينبغي له ذلك.
- **القدرات اختيارية وجزئية.** لا تدعم قدرة معيّنة إلا بعض الكائنات، فستمتلئ الواجهة العريضة بطرق ترمي استثناءات أو لا تعيد شيئًا.
- **العملاء يعرفون ما يحتاجونه.** تعرف وحدة الجمارك أنها تحتاج إلى بيان جمركي. ولا تحتاج إلى الباقي، ولا تريده.
- **أمان الأنواع ما زال مهمًا.** البحث عن الأشياء بمفتاح خطوة بعيدًا عن الأنواع الساكنة، وتريد أن تتخلى عن أقل قدر ممكن من الأمان.
- **اللاتوجيه يكلّف القرّاء.** استدعاء البحث يخفي أي شيفرة تعمل، والامتداد المفقود يظهر وقت التشغيل لا وقت الترجمة.

## الحل

امنح الموضوع طريقة واحدة عامة ليُطلب منه امتداد، وضع كل واجهة إضافية في كائن خاص بها.

المشاركون، وفق وصف غاما، هم:

- **الموضوع**: الصنف الذي يُوسَّع (`Product`). يصرّح بـ`getExtension(key)`، التي تعيد كائن امتداد أو لا شيء.
- **الامتداد**: النوع الأساسي الذي تتشاركه كل الامتدادات، وغالبًا مجرد علامة أو مرجع خلفي إلى الموضوع.
- **الامتداد المجرد**: واجهة قدرة واحدة، مثل `CustomsDeclaration`. ويبرمج العملاء مقابلها.
- **الامتداد الملموس**: التطبيق لنوع واحد من المواضيع، مثل `ProductCustomsDeclaration`. وعادةً يحمل مرجعًا إلى الموضوع ويقرأ بياناته.
- **العميل**: الشيفرة التي تطلب من الموضوع قدرة وتستخدمها إن وُجدت.

يمكن إنشاء الامتدادات بشغف وتخزينها على الموضوع، أو إنشاؤها بتكاسل عند أول طلب، أو إنتاجها بمصانع مسجّلة من خارج وحدة الموضوع. والخيار الأخير هو ما يجعل النمط يتسع عبر الفرق: تسجّل وحدة الجمارك «كيف تبني بيانًا جمركيًا لمنتج»، ولا يستورد الفهرس الأساسي شيفرة الجمارك أبدًا.

يقع كائن الامتداد قرب عدة أنماط تضيف السلوك أيضًا دون تحرير صنف. [المزخرف](../المزخرف/) يغلّف كائنًا ويُبقي واجهته كما هي؛ أما كائن الامتداد فيضيف واجهة مختلفة بجانبه. و[الزائر](../الزائر/) يضيف عمليات عبر تسلسل أصناف ثابت؛ أما كائن الامتداد فيضيف واجهات إلى صنف يجب أن تبقى عملياته مفتوحة. و[كائن الدور](../كائن-الدور/) تخصيص يمثّل فيه كل امتداد دورًا يؤديه الموضوع في سياق أعمال، مثل العميل أو المورّد، بحالته ودورة حياته الخاصتين.

## البنية

```mermaid
classDiagram
    class Product {
        +sku: string
        +getExtension~T~(key) T or undefined
    }
    class ExtensionRegistry {
        +register~T~(key, factory)
        +create~T~(key, product) T or undefined
    }
    class CustomsDeclaration {
        <<interface>>
        +hsCode() string
        +countryOfOrigin() string
    }
    class Subscription {
        <<interface>>
        +billingInterval() string
        +renewalPriceCents() number
    }
    class ProductCustomsDeclaration
    class ProductSubscription
    class InvoiceBuilder
    Product --> ExtensionRegistry : asks for factories
    CustomsDeclaration <|.. ProductCustomsDeclaration
    Subscription <|.. ProductSubscription
    ProductCustomsDeclaration --> Product : reads
    ProductSubscription --> Product : reads
    InvoiceBuilder --> Product : getExtension(Customs)
    InvoiceBuilder ..> CustomsDeclaration : uses
```

يحمل عميل مثل `InvoiceBuilder` كائن `Product` ويستدعي `getExtension(Customs)`. يفحص المنتج ذاكرته المؤقتة، ثم يسأل السجل هل سجّلت أي وحدة مصنعًا لذلك المفتاح. فإن وُجد، بنى المصنع `ProductCustomsDeclaration` ملفوفًا حول المنتج، وخزّنه المنتج مؤقتًا، وتلقاه العميل بنوع `CustomsDeclaration`. وإن لم يوجد مصنع، أو قرر المصنع أن هذا المنتج غير مؤهل، تلقى العميل `undefined` وعالج الغياب.

## مثال

أصعب جزء في TypeScript هو إبقاء البحث آمن الأنواع. وكائن مفتاح محدد النوع يفعل ذلك: يحمل المفتاح نوع الامتداد معامل نوع وهميًا، فتعيد `getExtension(Customs)` القيمة `CustomsDeclaration | undefined` دون تحويل عند موضع الاستدعاء.

```typescript
// Core catalog module: knows nothing about customs or subscriptions.
export class ExtensionKey<T> {
  declare readonly __type: T; // phantom, never set at run time
  constructor(readonly name: string) {}
}

type Factory<S, T> = (subject: S) => T | undefined;

export class ExtensionRegistry<S> {
  readonly #factories = new Map<ExtensionKey<unknown>, Factory<S, unknown>>();

  register<T>(key: ExtensionKey<T>, factory: Factory<S, T>): void {
    if (this.#factories.has(key)) throw new Error(`Extension already registered: ${key.name}`);
    this.#factories.set(key, factory);
  }

  create<T>(key: ExtensionKey<T>, subject: S): T | undefined {
    const factory = this.#factories.get(key) as Factory<S, T> | undefined;
    return factory?.(subject);
  }
}

export interface ProductData {
  sku: string;
  name: string;
  priceCents: number;
  weightGrams: number;
  attributes: Readonly<Record<string, string>>;
}

export class Product {
  readonly #cache = new Map<ExtensionKey<unknown>, unknown>();

  constructor(readonly data: ProductData, private readonly registry: ExtensionRegistry<Product>) {}

  get sku(): string { return this.data.sku; }

  getExtension<T>(key: ExtensionKey<T>): T | undefined {
    if (this.#cache.has(key)) return this.#cache.get(key) as T | undefined;
    const extension = this.registry.create(key, this);
    this.#cache.set(key, extension);
    return extension;
  }
}

export const productExtensions = new ExtensionRegistry<Product>();
```

يملك فريق الجمارك واجهته وتطبيقها. ويعيد المصنع `undefined` للمنتجات التي تفتقر إلى السمات التي تحتاجها الجمارك، فيُعبَّر عن «لا يمكن شحن هذا المنتج إلى الخارج» بامتداد مفقود بدلًا من كائن نصف ممتلئ.

```typescript
// Customs module.
export interface CustomsDeclaration {
  hsCode(): string;
  countryOfOrigin(): string;
  declaredValueCents(quantity: number): number;
}

export const Customs = new ExtensionKey<CustomsDeclaration>("customs");

class ProductCustomsDeclaration implements CustomsDeclaration {
  constructor(private readonly product: Product, private readonly hs: string, private readonly origin: string) {}
  hsCode() { return this.hs; }
  countryOfOrigin() { return this.origin; }
  declaredValueCents(quantity: number) { return this.product.data.priceCents * quantity; }
}

productExtensions.register(Customs, (product) => {
  const { hsCode, originCountry } = product.data.attributes;
  return hsCode && originCountry ? new ProductCustomsDeclaration(product, hsCode, originCountry) : undefined;
});

// Subscriptions module.
export interface Subscription {
  billingInterval(): "monthly" | "yearly";
  renewalPriceCents(): number;
}

export const Subscriptions = new ExtensionKey<Subscription>("subscription");

productExtensions.register(Subscriptions, (product) => {
  const interval = product.data.attributes.billingInterval;
  if (interval !== "monthly" && interval !== "yearly") return undefined;
  const discount = interval === "yearly" ? 0.85 : 1;
  return {
    billingInterval: () => interval,
    renewalPriceCents: () => Math.round(product.data.priceCents * discount),
  };
});
```

يطلب العملاء ما يحتاجونه بالضبط ويعالجون الغياب صراحةً:

```typescript
interface InvoiceLine { product: Product; quantity: number }

function buildCommercialInvoice(lines: InvoiceLine[]) {
  return lines.map(({ product, quantity }) => {
    const customs = product.getExtension(Customs);
    if (!customs) throw new Error(`${product.sku} has no customs data and cannot ship internationally`);
    return {
      sku: product.sku,
      hsCode: customs.hsCode(),
      origin: customs.countryOfOrigin(),
      valueCents: customs.declaredValueCents(quantity),
    };
  });
}

const kettle = new Product(
  { sku: "KETTLE-01", name: "Steel kettle", priceCents: 4_999, weightGrams: 1_200,
    attributes: { hsCode: "8516.71", originCountry: "DE" } },
  productExtensions,
);
const coffeeClub = new Product(
  { sku: "COFFEE-CLUB", name: "Coffee of the month", priceCents: 2_400, weightGrams: 500,
    attributes: { billingInterval: "yearly" } },
  productExtensions,
);

console.log(buildCommercialInvoice([{ product: kettle, quantity: 2 }]));
// [{ sku: "KETTLE-01", hsCode: "8516.71", origin: "DE", valueCents: 9998 }]

const renewal = coffeeClub.getExtension(Subscriptions)?.renewalPriceCents();
console.log(renewal); // 2040
console.log(coffeeClub.getExtension(Customs)); // undefined
```

لاحظ ما لم يحدث: لم يستورد `Product` أبدًا `CustomsDeclaration` أو `Subscription`، ويستطيع فريق رابع إضافة مفتاحه ومصنعه دون تغيير في وحدة الفهرس.

## متى تستخدمه

- حين يواصل صنف واسع الاستخدام اجتذاب طرق اختيارية خاصة بالفرق، وتريد أن تملك تلك القدرات الفرق التي تحتاجها.
- حين لا تنطبق القدرات إلا على بعض النسخ ويكون أفضل نمذجتها «حاضرة أو غائبة» بدلًا من حقول تقبل القيمة الفارغة.
- حين يجب أن تضيف أطراف ثالثة أو إضافات واجهات إلى كائناتك دون الوصول إلى شيفرتك المصدرية، كما في بيئات التطوير والمحررات القابلة للتوسيع.
- حين تكون مجموعة القدرات مفتوحة النهاية، فلا تستطيع سردها كلها في نوع اتحاد أو واجهة ثابتة.
- حين تريد أن يعتمد العملاء على واجهات ضيقة خاصة بالأدوار، تماشيًا مع [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/).

## متى لا تستخدمه

- حين تكون القدرات قليلة ومستقرة. أضفها إلى الصنف، أو قسّم الصنف، ودع المترجم يفحص كل استدعاء.
- حين تدعم كل نسخة القدرة. فحينها تنتمي إلى واجهة الموضوع نفسها، والبحث الذي قد يفشل لا يضيف إلا ضجيجًا.
- حين تحتاج إلى إضافة عمليات جديدة عبر مجموعة مغلقة من الأصناف. فـ[الزائر](../الزائر/) أنسب هناك.
- حين لا تريد إلا إضافة سلوك حول طرق موجودة، مثل التسجيل أو التخزين المؤقت. استخدم [المزخرف](../المزخرف/) أو [الوكيل](../الوكيل/).
- حين تحمل «الامتدادات» حالة أعمال بدورة حياة خاصة، مثل شخص يكون عميلًا وموظفًا. فـ[كائن الدور](../كائن-الدور/) ينمذج ذلك بشكل أكثر مباشرة.
- حين يعتمد فريقك على التحليل الساكن لإيجاد كل استخدام لميزة. فعمليات البحث بمفاتيح نصية تُبطل «إيجاد المراجع»؛ وإن لم تستطع استخدام مفاتيح محددة الأنواع، ففكّر مرتين.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تبقى واجهة الموضوع صغيرة ومستقرة | يجب أن يعالج المستدعون الامتداد المفقود وقت التشغيل |
| تُضاف واجهات جديدة دون تحرير الموضوع أو عملائه الحاليين | يتوزع السلوك على وحدات، ما يجعل الصورة الكاملة أصعب رؤية |
| يملك كل فريق قدرته وشيفرتها واختباراتها | يصبح ترتيب التسجيل وتحميل الوحدات جزءًا من الصحة |
| يمكن أن تعتمد القدرات على بيانات النسخة، لا الصنف فقط | يضيف البحث والتخزين المؤقت كلفة وذاكرة قليلتين لكل كائن |
| لا يعتمد العملاء إلا على الواجهة الضيقة التي يستخدمونها | يسهل الإفراط فيه، فيتحول نموذج واضح إلى كيس من الأجزاء ضعيفة الأنواع |

التوتر المحوري بين نواة صغيرة مستقرة وقابلية الاكتشاف. الصنف الذي عليه كل الطرق سهل القراءة وصعب التغيير؛ والصنف الذي عليه `getExtension` سهل التغيير وأصعب قراءة، لأن الإجابة عن «ماذا يستطيع المنتج أن يفعل؟» صارت تعيش في سجل تملؤه وحدات كثيرة. استخدم مفاتيح محددة الأنواع، واحتفظ بسجل واحد لكل نوع موضوع، ووثّق أي الوحدات تسجّل أي المفاتيح، حتى لا تكلّفك المرونة القدرة على الاستدلال على النظام.

## ملاحظات التنفيذ

- **المفاتيح محددة الأنواع أفضل من السلاسل النصية.** استخدم أصل غاما أسماء نصية. وفي TypeScript، يمنحك كائن مفتاح بنوع وهمي نتيجة محددة النوع ويجعل «إيجاد المراجع» يعمل. وتعمل رموز Symbol أيضًا إن قرنتها بجدول بحث محدد الأنواع.
- **قرّر التخزين المؤقت عن قصد.** تخزين امتداد لكل موضوع رخيص ويُبقي الهوية مستقرة، لكن الامتداد المخزن قد يتقادم إن تغيرت بيانات الموضوع. فإما أن تجعل المواضيع غير قابلة للتغيير أو تُبطل الذاكرة المؤقتة عند التغيير.
- **خزّن النتائج السلبية أيضًا.** يخزّن المثال `undefined` حتى لا يعيد البحث الفاشل المتكرر تشغيل المصنع.
- **أبقِ السجل صريحًا.** السجل على مستوى الوحدة مريح لكنه يتصرف كـ[البيانات العامة](../البيانات-العامة/). وتمرير السجل إلى الموضوع، كما يفعل المثال، يُبقي الاختبارات معزولة: يستطيع كل اختبار بناء سجله الخاص بالامتدادات التي يحتاجها فقط.
- **لا تدع الامتدادات تغيّر الموضوع من وراء ظهره.** ينبغي أن يقرأ الامتداد الموضوع أو يحمل حالته الخاصة. فإن احتاج امتداد إلى تغيير البيانات الأساسية، فليمر عبر الطرق العامة للموضوع.
- **أعِد الغياب، لا الاستثناءات.** «غير مدعوم» إجابة طبيعية. واحتفظ بالاستثناءات للإخفاقات الحقيقية داخل مصنع.
- **اختبر العقد.** لكل مفتاح، اختبر المصنع مقابل موضوع ممثّل، بما في ذلك الحالة التي لا يعيد فيها شيئًا. واختبر العملاء بموضوع مبني يدويًا يعيد سجله امتدادًا مزيفًا.

## استخدامات معروفة

- تصرّح واجهة `IAdaptable` في منصة Eclipse بـ`getAdapter(Class)`، ويتيح `IAdapterManager` فيها للإضافات تسجيل مصانع محوّلات لأنواع لا تملكها. وهذا كائن الامتداد مع كائن الصنف مفتاحًا محدد النوع.
- يتيح `IUnknown::QueryInterface` في COM من Microsoft للعميل أن يطلب من أي مكوّن واجهة أخرى بمعرّف؛ وهو شكل [واجهة الامتداد](../واجهة-الامتداد/) الوثيق الصلة.
- يقدّم روبرت سي. مارتن النمط، مع مثال تطبيقي، إلى جانب الزائر ومتغيراته في *Agile Software Development, Principles, Patterns, and Practices*.

## أنماط ذات صلة

- [واجهة الامتداد](../واجهة-الامتداد/): يصدّر المكوّن نفسه عدة واجهات يتنقل العملاء بينها؛ أما كائن الامتداد فيرفق كائنات منفصلة بصنف موجود.
- [كائن الدور](../كائن-الدور/): تخصيص مركّز على المجال يكون فيه كل امتداد دورًا بحالته الخاصة، يُضاف ويُزال على مدى حياة الموضوع.
- [الزائر](../الزائر/): يضيف عمليات إلى تسلسل أصناف مستقر؛ أما كائن الامتداد فيضيف واجهات إلى صنف يتغير عملاؤه باستمرار.
- [المزخرف](../المزخرف/): يضيف سلوكًا مع الإبقاء على الواجهة نفسها؛ أما كائن الامتداد فيضيف واجهة مختلفة.
- [المحوّل](../المحوّل/): كثيرًا ما يكون الامتداد الملموس محوّلًا من الموضوع إلى الواجهة التي يتوقعها العميل.
- [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/): كائن الامتداد إحدى طرق منح كل عميل واجهة ضيقة.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): يبقى الموضوع مغلقًا للتعديل بينما تبقى مجموعة واجهاته مفتوحة.
- [الإضافة](../الإضافة/): كثيرًا ما تساهم الإضافات بقدراتها مصانعَ امتداد مسجّلة.

## المراجع وقراءات إضافية

- Erich Gamma، «Extension Object»، في Robert C. Martin وDirk Riehle وFrank Buschmann (محررون)، *Pattern Languages of Program Design 3*، Addison-Wesley، 1998. الوصف الأصلي للنمط.
- Robert C. Martin، *Agile Software Development, Principles, Patterns, and Practices*، Prentice Hall، 2002. يتناول كائن الامتداد مع الزائر والزائر اللادوري والمزخرف.
- Douglas Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. يصف نمط واجهة الامتداد ذا الصلة.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. خلفية عن المحوّل والمزخرف والزائر.
- توثيق Eclipse، «IAdaptable». <https://help.eclipse.org/latest/topic/org.eclipse.platform.doc.isv/reference/api/org/eclipse/core/runtime/IAdaptable.html>
- ويكيبيديا، «Component Object Model». <https://en.wikipedia.org/wiki/Component_Object_Model>
- ويكيبيديا، «Expression problem». تؤطّر التوتر بين إضافة العمليات وإضافة الأنواع الذي يعالجه كائن الامتداد والزائر من جانبين متقابلين. <https://en.wikipedia.org/wiki/Expression_problem>
