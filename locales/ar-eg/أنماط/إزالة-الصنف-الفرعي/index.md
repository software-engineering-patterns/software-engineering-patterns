---
title: إزالة الصنف الفرعي
slug: إزالة-الصنف-الفرعي
category: refactorings
kind: refactoring
summary: استبدل بالأصناف الفرعية التي لم تعد تحمل سلوكًا مميزًا كافيًا حقلًا على الصنف الأعلى، حتى يصبح التنويع بيانات بدلًا من نوع.
aliases:
  - إزالة الصنف الفرعي
  - استبدال الصنف الفرعي بحقول
  - Remove Subclass
  - Replace Subclass with Fields
tags:
  - refactoring
  - inheritance
  - simplification
related:
  - استبدال-رمز-النوع-بأصناف-فرعية
  - طي-الهرمية
  - استبدال-المُنشئ-بدالة-مصنع
  - العنصر-الكسول
  - العمومية-التخمينية
  - استخراج-دالة
  - تضمين-صنف
---
# إزالة الصنف الفرعي

## ملخص

تأخذ إزالة الصنف الفرعي مجموعة أصناف فرعية تختلف فقط في قليل من البيانات، أو لا تختلف في شيء إطلاقًا، وتستبدل بها حقلًا على الصنف الأعلى. والتنويع الذي كان يُعبّر عنه بـ«أي صنف هذا؟» يصبح «أي قيمة يحملها هذا الحقل؟». وفي الطبعة الأولى من *Refactoring* لـMartin Fowler كانت تسمى Replace Subclass with Fields (استبدال الصنف الفرعي بحقول)؛ وأعادت الطبعة الثانية تسميتها وجعلتها عكس [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/).

## الدافع

الأصناف الفرعية، الأداة التي تعطيك إياها [الوراثة](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming))، طريقة جيدة للتعبير عن التنويع في السلوك. وهي طريقة ثقيلة للتعبير عن التنويع في البيانات. كل صنف فرعي نوع على القراء إيجاده، وفهمه، وإبقاؤه في الذهن، والتسلسل الهرمي يدعو الناس إلى الاعتقاد بأن الأنواع تتصرف بشكل مختلف. وحين لا تفعل، يضلل التسلسل الهرمي.

تصبح الأصناف الفرعية جوفاء بطرق شائعة قليلة:

- **بُنيت قبل الحاجة.** توقع أحدهم أن يُنمّي كل نوع قواعده الخاصة، ولم يحدث ذلك قط. وهذه [العمومية التخمينية](../العمومية-التخمينية/).
- **انتقل سلوكها بعيدًا.** نقلت عملية إعادة هيكلة المنطق المثير إلى خدمة، أو كائن سياسة، أو جدول بحث، تاركة كل صنف فرعي بدالة قراءة تعيد ثابتًا.
- **صارت تختلف في الإعدادات، لا الكود.** يريد أهل العمل إضافة نوع جديد عبر شاشة إدارية. وإن كان كل نوع صنفًا، فكل نوع جديد عملية نشر.

في الحالات الثلاث تكون الأصناف الفرعية [عنصرًا كسولًا](../العنصر-الكسول/): بنية يكلّف فهمها أكثر مما تعيده. ومثال Fowler نفسه في الطبعة الثانية صنف `Person` بأصناف فرعية `Male` و`Female` لا تفعل إلا إعادة رمز جنس؛ لا تفعل الأصناف الفرعية شيئًا لا يستطيعه حقل.

المغزى ليس أن الوراثة سيئة. بل أن شكل الكود ينبغي أن يطابق شكل التنويع. إن اختلفت الأنواع فيما *تفعله*، تناسبها الأصناف الفرعية. وإن اختلفت فقط فيما *هي*، يناسبها حقل. وإزالة الصنف الفرعي هي كيف تنتقل من الشكل الأول إلى الثاني حين يتغير التنويع من تحتك.

## الخطوات

تتبع هذه الخطوات الطبعة الثانية لـFowler. اختبر بعد كل واحدة.

1. **غلّف إنشاء الأصناف الفرعية في دوال مصنع.** استخدم [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/) على كل مُنشئ صنف فرعي، حتى لا يقول المستدعون `new DigitalProduct(...)` بعد الآن. وإن كان اختيار الصنف الفرعي يتم بشرط (مثل تحليل سجل)، فانقل ذلك الشرط إلى مصنع واحد.
2. **غلّف فحوص الأنواع.** إن كان أي كود يفحص الصنف الفرعي بـ`instanceof`، فاستخدم [استخراج دالة](../استخراج-دالة/) لتغليف كل فحص في دالة بحسن تسمية، ثم انقلها إلى الصنف الأعلى طريقةً (`isDigital()`). والآن لا يعتمد أحد خارج التسلسل الهرمي على أسماء الأصناف الفرعية.
3. **أنشئ حقلًا على الصنف الأعلى** لتمثيل التنويع. وهيّئه عبر المُنشئ.
4. **غيّر الطرق التي تشير إلى الصنف الفرعي** حتى تستخدم الحقل الجديد. كل دالة قراءة معاد تعريفها كانت تعيد ثابتًا تصبح قراءة للحقل (أو بحثًا مفتاحه الحقل).
5. **احذف الصنف الفرعي.** وحدّث المصنع ليستدعي مُنشئ الصنف الأعلى بقيمة الحقل الصحيحة.
6. **اختبر.** وكرر الخطوات من 4 إلى 6 لكل صنف فرعي.

الخطوة 2 هي التي يتخطاها الناس ويندمون. فحص `instanceof` في قالب، أو مسلسِل، أو حدث تحليلات ينجو من حذف الصنف خطأَ ترجمة فقط إن كنت محظوظًا، وفحصًا خاطئًا صامتًا إن كان الكود بلا أنواع.

## مثال

لمتجر إلكتروني صنف أساسي `Product` بصنفين فرعيين. قبل سنوات كان لهما منطق تسعير مختلف؛ ويعيش ذلك المنطق الآن في خدمة ضرائب. ما تبقى:

```typescript
export abstract class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly priceCents: number,
  ) {}

  abstract get requiresShipping(): boolean;
  abstract get taxCategory(): "physical-goods" | "digital-services";
}

export class PhysicalProduct extends Product {
  constructor(sku: string, name: string, priceCents: number, readonly weightGrams: number) {
    super(sku, name, priceCents);
  }
  get requiresShipping(): boolean {
    return true;
  }
  get taxCategory(): "physical-goods" {
    return "physical-goods";
  }
}

export class DigitalProduct extends Product {
  get requiresShipping(): boolean {
    return false;
  }
  get taxCategory(): "digital-services" {
    return "digital-services";
  }
}

// Elsewhere in the checkout code
function shippingWeightGrams(cart: Product[]): number {
  return cart
    .filter((p): p is PhysicalProduct => p instanceof PhysicalProduct)
    .reduce((sum, p) => sum + p.weightGrams, 0);
}

const cart: Product[] = [
  new PhysicalProduct("MUG-01", "Ceramic mug", 1_250, 410),
  new DigitalProduct("EBK-22", "Brewing guide (PDF)", 900),
];
```

يريد فريق الكتالوج الآن بيع بطاقات هدايا، وهي مادية (تُشحن) لكنها تخضع للضريبة مثل خدمة. ومع الأصناف الفرعية يعني ذلك صنفًا ثالثًا، وكل تركيبة مستقبلية تعني صنفًا آخر.

**الخطوة 1: المصانع.** يتوقف المستدعون عن تسمية الأصناف الفرعية.

```typescript
export function createPhysicalProduct(sku: string, name: string, priceCents: number, weightGrams: number): Product {
  return new PhysicalProduct(sku, name, priceCents, weightGrams);
}

export function createDigitalProduct(sku: string, name: string, priceCents: number): Product {
  return new DigitalProduct(sku, name, priceCents);
}
```

**الخطوة 2: غلّف فحص النوع.** يصبح `instanceof` في الدفع سؤالًا يجيب عنه المنتج.

```typescript
// On Product
get isShippable(): boolean {
  return this.requiresShipping;
}
```

تُرشّح `shippingWeightGrams` الآن على `p.isShippable` وتقرأ `weightGrams`، الذي سترفعه بعد لحظة.

**الخطوات من 3 إلى 5: الحقول تحل محل الأصناف الفرعية.** تصبح الحقيقتان المستقلتان، «هل يُشحن؟» و«كيف يخضع للضريبة؟»، حقلين. وينتقل الوزن للأعلى حقلًا قيمته صفر للأشياء التي لا تُشحن.

```typescript
type TaxCategory = "physical-goods" | "digital-services";
type Fulfillment = "ship" | "download";

interface ProductSpec {
  sku: string;
  name: string;
  priceCents: number;
  fulfillment: Fulfillment;
  taxCategory: TaxCategory;
  weightGrams?: number;
}

export class Product {
  readonly sku: string;
  readonly name: string;
  readonly priceCents: number;
  readonly fulfillment: Fulfillment;
  readonly taxCategory: TaxCategory;
  readonly weightGrams: number;

  constructor(spec: ProductSpec) {
    if (spec.fulfillment === "ship" && spec.weightGrams === undefined) {
      throw new Error(`Shippable product ${spec.sku} needs a weight`);
    }
    this.sku = spec.sku;
    this.name = spec.name;
    this.priceCents = spec.priceCents;
    this.fulfillment = spec.fulfillment;
    this.taxCategory = spec.taxCategory;
    this.weightGrams = spec.fulfillment === "ship" ? (spec.weightGrams ?? 0) : 0;
  }

  get isShippable(): boolean {
    return this.fulfillment === "ship";
  }
}

export function createPhysicalProduct(sku: string, name: string, priceCents: number, weightGrams: number): Product {
  return new Product({ sku, name, priceCents, weightGrams, fulfillment: "ship", taxCategory: "physical-goods" });
}

export function createDigitalProduct(sku: string, name: string, priceCents: number): Product {
  return new Product({ sku, name, priceCents, fulfillment: "download", taxCategory: "digital-services" });
}

function shippingWeightGrams(cart: readonly Product[]): number {
  return cart.filter((p) => p.isShippable).reduce((sum, p) => sum + p.weightGrams, 0);
}
```

ولم تعد بطاقة الهدايا صنفًا جديدًا. إنها تركيبة جديدة من القيم، يمكن أن تأتي بالسهولة نفسها من قاعدة بيانات الكتالوج:

```typescript
const cart = [
  createPhysicalProduct("MUG-01", "Ceramic mug", 1_250, 410),
  createDigitalProduct("EBK-22", "Brewing guide (PDF)", 900),
  new Product({
    sku: "GC-50",
    name: "Gift card, $50",
    priceCents: 5_000,
    fulfillment: "ship",
    taxCategory: "digital-services",
    weightGrams: 20,
  }),
];

console.log(shippingWeightGrams(cart)); // 430
```

أمران يُلاحظان. أولًا، نجت المصانع. إنها رخيصة، وتوثّق الحالات الشائعة، وجعلت حذف الأصناف الفرعية لا يلمس أي مستدعٍ. ثانيًا، كشفت إزالة الأصناف الفرعية أن «مادي مقابل رقمي» كان في الحقيقة بعدين مستقلين. كان التسلسل الهرمي قد دمجهما؛ والحقول تفصلهما. وهذا أثر جانبي متكرر ومفيد لعملية إعادة الهيكلة هذه.

## متى تستخدمه

- **حين تعيد الأصناف الفرعية تعريف دوال قراءة تعيد ثوابت فقط.** تلك بيانات متنكرة في زي أنواع.
- **حين ينبغي أن تكون الأنواع الجديدة إعدادات.** إن احتاج مديرو المنتجات أو المشغّلون إضافة أنواع دون نشر، فيجب أن تكون الأنواع بيانات.
- **حين كانت الأصناف الفرعية تخمينية.** صُمم التسلسل الهرمي لتباعد لم يصل قط.
- **حين انتقل السلوك أصلًا إلى الخارج.** بعد انتقال السلوك إلى خدمة، أو جدول سياسات، أو كائن [استراتيجية](../الاستراتيجية/)، كثيرًا ما تصبح الأصناف الفرعية أصدافًا فارغة.
- **حين يدمج التسلسل الهرمي أبعادًا مستقلة.** إن وجدت نفسك تريد `ShippableDigitalProduct`، فحقول منفصلة لكل بعد نموذج أفضل.

## متى لا تستخدمه

- **حين تظل الأصناف الفرعية تحمل سلوكًا حقيقيًا.** إن كان `PhysicalProduct` يحسب الوزن الحجمي و`DigitalProduct` يولّد مفاتيح الترخيص، فإزالتهما تعني دفع ذلك المنطق إلى شروط على الحقل الجديد، وهذه رائحة [التبديلات المتكررة](../التبديلات-المتكررة/) التي سيكون عليك حينها التراجع عنها.
- **حين تحمل الأصناف الفرعية حقولًا لا معنى لها على الأخرى.** رفعها يعني أن كل نسخة تحمل حقولًا اختيارية، ولم يعد نظام الأنواع يمنع الحالات غير الصالحة. فكّر في اتحاد مميَّز بدلًا من ذلك.
- **حين يعتمد كود خارجي على أنواع الأصناف الفرعية.** واجهة برمجة مكتبة عامة، أو صيغة تسلسل مفتاحها اسم الصنف، أو حاوية حقن تبعيات موصولة بالنوع كلها تحتاج خطة ترحيل قبل أن تحذف الأصناف.
- **حين لا تختلف الأصناف الفرعية في شيء إطلاقًا.** إن كان هناك صنف فرعي واحد لا يضيف شيئًا ولا حاجة لحقل نوع، فأنت تريد [طي الهرمية](../طي-الهرمية/)، الذي يدمج الأصناف دون إدخال حقل.

## إعادة الهيكلة العكسية

[استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/) هو العكس. توقع الذهاب والإياب خلال حياة نظام: النوع الذي يبدأ حقلًا يستحق صنفًا فرعيًا حالما ينمو سلوكه، والصنف الفرعي الذي ينتقل سلوكه إلى مكان آخر يعود حقلًا.

## أنماط ذات صلة

- [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/): العكس، يرقّي حقل نوع إلى أصناف فرعية حين يبدأ السلوك بالتنوع.
- [طي الهرمية](../طي-الهرمية/): يدمج صنفًا فرعيًا في أبيه حين لا يعودان مختلفين؛ وإزالة الصنف الفرعي لحين ينجو الاختلاف بيانات.
- [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/): الخطوة الأولى، حتى لا يكسر حذف الأصناف الفرعية المستدعين.
- [استخراج دالة](../استخراج-دالة/): يُستخدم لتغليف فحوص `instanceof` قبل نقلها إلى الصنف الأعلى.
- [العنصر الكسول](../العنصر-الكسول/): رائحة صنف يفعل أقل من أن يبرر وجوده.
- [العمومية التخمينية](../العمومية-التخمينية/): الرائحة وراء أصناف فرعية أُضيفت لمستقبل لم يأتِ قط.
- [تضمين صنف](../تضمين-صنف/): الحركة المماثلة لكائن مفوَّض لم يعد يستحق وجوده.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يتضمن الفصل 12، «Dealing with Inheritance»، إزالة الصنف الفرعي. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Remove Subclass»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/removeSubclass.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. عملية إعادة الهيكلة نفسها باسمها الأصلي، Replace Subclass with Fields.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نقاش المقدمة حول وراثة الأصناف مقابل تركيب الكائنات.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. يناقش متى تبتعد عن الأنماط، بما فيها التسلسلات الهرمية المفرطة الهندسة.
- TypeScript Handbook، «Narrowing»، لبديل الاتحاد المميَّز حين تحمل التنويعات حقولًا مختلفة. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia، «Inheritance (object-oriented programming)». <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
