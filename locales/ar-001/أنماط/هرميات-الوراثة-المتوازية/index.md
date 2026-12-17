---
title: هرميات الوراثة المتوازية
slug: هرميات-الوراثة-المتوازية
category: code-smells
kind: code-smell
summary: هرميتا أصناف تعكس إحداهما الأخرى، فكلما أضفت صنفًا فرعيًا إلى إحداهما يجب أن تضيف صنفًا فرعيًا مطابقًا إلى الأخرى.
aliases:
  - هرميات الوراثة المتوازية
  - الهرميات المنعكسة
  - Parallel Inheritance Hierarchies
  - Mirrored Hierarchies
tags:
  - object-oriented-design
  - inheritance
  - refactoring
  - coupling
related:
  - جراحة-البندقية
  - الانفجار-التوافقي
  - الجسر
  - الزائر
  - المصنع-المجرد
  - نقل-دالة
  - نقل-حقل
  - التركيب-بدلًا-من-الوراثة
---
# هرميات الوراثة المتوازية

## ملخص

تحدث هرميات الوراثة المتوازية حين تنمو [هرميتا أصناف](https://en.wikipedia.org/wiki/Class_hierarchy) بخطى متزامنة: لكل `ParcelShipment` يوجد `ParcelRateCalculator`، ولكل `FreightShipment` يوجد `FreightRateCalculator`. أدرج Martin Fowler وKent Beck الرائحة في الطبعة الأولى من *Refactoring* (1999) حالةً خاصة من [جراحة البندقية](../جراحة-البندقية/): تغيير مفاهيمي واحد، نوع جديد من الأشياء، يفرض تعديلات في عدة هرميات معًا. والعلاج المعتاد جعل إحدى الهرميتين تشير إلى الأخرى ثم نقل السلوك حتى تختفي إحداهما.

## الأعراض

- إضافة صنف فرعي في هرمية تتطلب دائمًا إضافة صنف فرعي في أخرى. والنسيان يفشل وقت التشغيل، لا وقت الترجمة.
- تتشارك أسماء الأصناف في هرميتين بادئات: `ParcelShipment`، و`ParcelLabel`، و`ParcelRateCalculator`. ويشير Fowler إلى البادئات المتطابقة على أنها الدليل الكاشف المعتاد.
- مصنع أو بحث بسلسلة `instanceof` أو `switch` على النوع يربط كل صنف في هرمية بشريكه في أخرى.
- أصناف فرعية في الهرمية الثانية تحوّل وسيطتها تنازليًا إلى الصنف الفرعي المطابق من الأولى، لأنها لا تعمل إلا معه.
- طلبات سحب بعنوان «أضف التوصيل في اليوم نفسه» تلمس خمسة مجلدات وتنشئ خمسة ملفات جديدة بالبادئة نفسها.
- مسار إنتاج فاشل يقرأ «No rate calculator registered for SameDayShipment».

## لماذا يضر

**ينتشر مفهوم واحد عبر أماكن كثيرة.** «الشحن الثقيل» فكرة عمل واحدة، لكن سلوكه يعيش في ثلاثة أصناف في ثلاثة ملفات. ولتفهم كيف يعمل الشحن الثقيل يجب أن تجدها كلها، ولتغييره يجب أن تغيرها كلها بشكل متسق.

**إضافة متغير مكلفة وعرضة للخطأ.** كلفة وسيلة شحن جديدة ليست صنفًا واحدًا؛ إنها صنف لكل هرمية، مع مدخل في كل ربط. وهذا نوع الاحتكاك الذي يجعل الفرق مترددة في نمذجة الحالات الجديدة بشكل سليم، فيُحشر المتغير التالي في صنف قائم مع علم.

**يُفرض الاقتران بالعُرف، لا بالمترجم.** لا شيء يمنعك من إنشاء `SameDayShipment` دون `SameDayRateCalculator`. ويرمي فرع `default` في المصنع خطأً، وتكتشف ذلك حين يكتشفه عميل.

**تتسلل التحويلات التنازلية.** تحتاج حاسبة الشحن الثقيل حقولًا خاصة به (عدد المنصات، والرافعة الخلفية)، فتتلقى `Shipment` عامًا وتحوّله. وكل تحويل مكان أُمر فيه نظام الأنواع بأن يغض الطرف.

**يتبعه التكرار.** يميل المنطق المشترك إلى التكرار عبر الأصناف الفرعية المتوازية، لأن الهرميات منظمة حسب النوع، ولا مسكن طبيعي لمنطق يمتد عبر الأنواع داخل الهرمية الثانية.

## الأسباب

- **فصل المسؤوليات حسب النوع بدلًا من الاهتمام.** يقرر فريق أن التسعير ووضع اللافتات ينبغي ألا يعيشا في صنف الشحنة (كثيرًا لأسباب وجيهة)، ثم يمد يده إلى الوراثة لتنويعهما لكل نوع شحنة.
- **أعراف أطر العمل** التي تتطلب صنفًا مرافقًا لكل نموذج، مثل مسلسِل، أو مدقق، أو عرض لكل كيان.
- **تجنب دورة في التبعيات.** يجب ألا تعتمد وحدة الشحنات على مكتبة طباعة اللافتات، فيذهب كود اللافتات إلى وحدة منفصلة، وتبدو الهرمية المنفصلة الشكل الطبيعي له.
- **النمو التدريجي.** كان أول صنف متوازٍ استخراجًا معقولًا. ونسخ الثاني والثالث شكله.
- **الوراثة أداةً افتراضية للتنوع**، حيث يكفي التفويض أو البيانات البسيطة. انظر [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/).

## مثال

تدعم خدمة لوجستية ثلاث وسائل شحن. لكلٍّ منها صنف شحنة، وحاسبة سعر، ومولّد لافتة، موصولة معًا بفحوص الأنواع.

```typescript
abstract class Shipment {
  constructor(public readonly id: string, public readonly weightKg: number) {}
}
class ParcelShipment extends Shipment {}
class FreightShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly pallets: number, public readonly liftgate: boolean) {
    super(id, weightKg);
  }
}
class InternationalShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly destinationCountry: string) {
    super(id, weightKg);
  }
}

abstract class RateCalculator { abstract rateCents(s: Shipment): number }
class ParcelRateCalculator extends RateCalculator {
  rateCents(s: Shipment) { return 599 + Math.ceil(s.weightKg) * 110; }
}
class FreightRateCalculator extends RateCalculator {
  rateCents(s: Shipment) {
    const f = s as FreightShipment; // downcast
    return 12_000 * f.pallets + (f.liftgate ? 7_500 : 0);
  }
}
class InternationalRateCalculator extends RateCalculator {
  rateCents(s: Shipment) { return 2_499 + Math.ceil(s.weightKg) * 450; }
}

abstract class LabelRenderer { abstract render(s: Shipment): string }
class ParcelLabelRenderer extends LabelRenderer { render(s: Shipment) { return `PARCEL ${s.id}`; } }
class FreightLabelRenderer extends LabelRenderer {
  render(s: Shipment) { return `FREIGHT ${s.id} x${(s as FreightShipment).pallets} PALLETS`; }
}
class InternationalLabelRenderer extends LabelRenderer {
  render(s: Shipment) { return `INTL ${s.id} TO ${(s as InternationalShipment).destinationCountry}`; }
}

function rateCalculatorFor(s: Shipment): RateCalculator {
  if (s instanceof ParcelShipment) return new ParcelRateCalculator();
  if (s instanceof FreightShipment) return new FreightRateCalculator();
  if (s instanceof InternationalShipment) return new InternationalRateCalculator();
  throw new Error(`No rate calculator for ${s.constructor.name}`);
}
function labelRendererFor(s: Shipment): LabelRenderer {
  if (s instanceof ParcelShipment) return new ParcelLabelRenderer();
  if (s instanceof FreightShipment) return new FreightLabelRenderer();
  if (s instanceof InternationalShipment) return new InternationalLabelRenderer();
  throw new Error(`No label renderer for ${s.constructor.name}`);
}
```

ثلاث هرميات، وتسعة أصناف، ومصنعان يبدّلان على النوع، وثلاثة تحويلات تنازلية. ولاحظ أن `ParcelRateCalculator` و`InternationalRateCalculator` لهما الشكل نفسه بأرقام مختلفة؛ وتثبط الهرمية أي أحد عن ملاحظة ذلك، لأن كلًّا منهما يعيش في صنفه الفرعي من أساس مختلف. وإضافة التوصيل في اليوم نفسه تعني أربعة أصناف جديدة وتعديلين في المصانع، ونسيان واحد يُترجم بنظافة.

استراتيجية Fowler المقترحة جعل نسخ إحدى الهرميتين تشير إلى نسخ الأخرى، ثم استخدام [نقل دالة](../نقل-دالة/) و[نقل حقل](../نقل-حقل/) حتى لا يبقى شيء في الهرمية المشيرة. وهنا لا تحمل الحاسبات والمولّدات حالة وتوجد فقط لتنويع السلوك حسب نوع الشحنة، فينتقل سلوكها إلى أصناف الشحنات، حيث تعيش الحقول الخاصة أصلًا:

```typescript
abstract class Shipment {
  constructor(public readonly id: string, public readonly weightKg: number) {}
  abstract rateCents(): number;
  abstract labelText(): string;
}

class ParcelShipment extends Shipment {
  rateCents() { return 599 + Math.ceil(this.weightKg) * 110; }
  labelText() { return `PARCEL ${this.id}`; }
}

class FreightShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly pallets: number, public readonly liftgate: boolean) {
    super(id, weightKg);
  }
  rateCents() { return 12_000 * this.pallets + (this.liftgate ? 7_500 : 0); }
  labelText() { return `FREIGHT ${this.id} x${this.pallets} PALLETS`; }
}

class InternationalShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly destinationCountry: string) {
    super(id, weightKg);
  }
  rateCents() { return 2_499 + Math.ceil(this.weightKg) * 450; }
  labelText() { return `INTL ${this.id} TO ${this.destinationCountry}`; }
}

// Usage
const batch: Shipment[] = [
  new ParcelShipment("shp_1", 1.4),
  new FreightShipment("shp_2", 640, 2, true),
  new InternationalShipment("shp_3", 3.2, "CA"),
];
for (const s of batch) console.log(s.labelText(), s.rateCents());
```

الآن وسيلة الشحن الجديدة صنف واحد، ويرفض المترجم بناءه حتى ينفذ `rateCents` و`labelText` كلتيهما. واختفت التحويلات والمصانع.

تلك الحركة صحيحة حين ينتمي السلوك مع البيانات. وأحيانًا لا ينتمي: قد يكون توليد اللافتات اهتمام عرض يملكه فريق مختلف، وسحبه إلى صنف المجال سيخلط الطبقات. وفي تلك الحالة أبقِ الاهتمامات منفصلة، لكن استبدل بهرمية الأصناف المتوازية شيئًا يفحصه المترجم. وفي TypeScript، يفعل الاتحاد المميَّز مع `Record` مفاتيحه المميِّز هذا بأناقة:

```typescript
type ShipmentData =
  | { kind: "parcel"; id: string; weightKg: number }
  | { kind: "freight"; id: string; weightKg: number; pallets: number; liftgate: boolean }
  | { kind: "international"; id: string; weightKg: number; destinationCountry: string };

type Renderers = { [K in ShipmentData["kind"]]: (s: Extract<ShipmentData, { kind: K }>) => string };

const labelRenderers: Renderers = {
  parcel: (s) => `PARCEL ${s.id}`,
  freight: (s) => `FREIGHT ${s.id} x${s.pallets} PALLETS`,
  international: (s) => `INTL ${s.id} TO ${s.destinationCountry}`,
};

function renderLabel(s: ShipmentData): string {
  // TypeScript cannot correlate s.kind with s here, so one local cast is needed.
  const render = labelRenderers[s.kind] as (x: ShipmentData) => string;
  return render(s);
}

console.log(renderLabel({ kind: "freight", id: "shp_2", weightKg: 640, pallets: 2, liftgate: true }));
```

ما زالت «الهرميتان» موجودتين، لكن نوعًا واحدًا وجدولًا واحدًا. وإضافة `"same-day"` إلى الاتحاد تجعل `labelRenderers` تفشل في الترجمة حتى يُضاف مولّد، ويتلقى كل مولّد النوع الدقيق بلا تحويل تنازلي. ويحقق نمط [الزائر](../الزائر/) فحص وقت الترجمة نفسه في تصميم قائم على الأصناف.

كيف تقرر بين العلاجين؟ اسأل في أي اتجاه يسري التغيير. إن وصلت وسائل شحن جديدة كثيرًا وعمليات جديدة نادرًا، فضع العمليات على أصناف الشحنات: إضافة نوع حينها صنف واحد. وإن وصلت عمليات جديدة (نماذج الجمارك، وتقديرات الكربون، وعروض التأمين) كثيرًا وأنواع جديدة نادرًا، فأبقِ العمليات في جداول أو زوّار منفصلة: إضافة عملية حينها جدول واحد. وتُعرف هذه المفاضلة بـ[مشكلة التعبير](https://en.wikipedia.org/wiki/Expression_problem)، والهرميات المتوازية ما تحصل عليه حين تدفع كلفة الاتجاهين دون فحص وقت الترجمة لأيٍّ منهما.

## عمليات إعادة الهيكلة المفيدة

- [نقل دالة](../نقل-دالة/) و[نقل حقل](../نقل-حقل/): الحركتان الجوهريتان في استراتيجية Fowler، تنقلان السلوك من الهرمية المشيرة إلى المشار إليها حتى تفرغ.
- [طي الهرمية](../طي-الهرمية/): حين تختلف الأصناف الفرعية في هرمية قليلًا بحيث يكفي صنف واحد ببيانات.
- [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/): حين يحتاج التنوع العيش خارج الصنف الرئيسي لكن ينبغي حمله حقلًا بدلًا من البحث عنه حسب النوع.
- [إزالة الصنف الفرعي](../إزالة-الصنف-الفرعي/): حين لا توجد الأصناف الفرعية في هرمية إلا لحمل بضعة ثوابت، استبدل بها حقولًا. وعكسها، [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/)، كثيرًا ما يكون كيف وُلدت الهرمية الأولى.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): لإزالة المصانع المبدّلة على النوع حالما ينتقل السلوك.

## متى تستخدمه

قد تكون هرميتان منعكستان تصميمًا مقصودًا:

- **حدود الطبقات.** كثيرًا ما تُبقى أصناف المجال ومُرابطات استمراريتها، أو أصناف المجال ومكونات عرضها، منفصلة عن قصد. أبقِ الفصل، لكن افرض الاقتران وقت الترجمة بسجل مكتوب النوع أو [الزائر](../الزائر/).
- **عائلات كائنات مترابطة** تُنشأ معًا، حيث يجعل [المصنع المجرد](../المصنع-المجرد/) الاقتران صريحًا: `PostgresConnection` تذهب مع `PostgresDialect`.
- **بُعدان يتغيران مستقلين.** وهذا نمط [الجسر](../الجسر/)، وهو عكس هذه الرائحة: يُبقي الجسر هرميتين بالضبط حتى لا تضطرا للنمو بخطى متزامنة. وإن احتاج كل تجريد تنفيذًا مطابقًا واحدًا بالضبط، فليس لديك جسر.
- **أصناف الاختبار التي تعكس أصناف الإنتاج**، ملف اختبار لكل صنف، وهذا عُرف لا تبعية تصميم.

## متى لا تستخدمه

أصلح الرائحة حين:

- يتطلب كل متغير جديد صنفًا فرعيًا مطابقًا في مكان آخر، والاقتران واحد لواحد.
- تحوّل الهرمية الثانية تنازليًا لتصل إلى حقول الأولى.
- تربط المصانع الأنواع بشركائها بسلاسل `instanceof` أو عمليات بحث نصية قد تفشل وقت التشغيل.
- لا تحمل أصناف الهرمية الثانية حالة وتوجد فقط لتنويع السلوك حسب النوع.
- سبب صنف شريك مفقود بالفعل خطأ إنتاج.

## أنماط ذات صلة

- [جراحة البندقية](../جراحة-البندقية/): الرائحة العامة لتغيير واحد يلمس أماكن كثيرة. والهرميات المتوازية الحالة التي تكون فيها الأماكن أصنافًا فرعية.
- [الانفجار التوافقي](../الانفجار-التوافقي/): تضاعف مختلف. تضيف الهرميات المتوازية الأصناف أزواجًا (N زائد N)؛ ويضاعفها الانفجار التوافقي (N في M)، صنف لكل تركيبة.
- [الجسر](../الجسر/): تقسيم مقصود إلى هرميتين مستقلتين؛ مفيد حين تتغير الأبعاد مستقلة، وهو ما لا تفعله الهرميات المتوازية.
- [الزائر](../الزائر/): طريقة معتمدة يفحصها المترجم لإبقاء هرمية العمليات منفصلة عن هرمية العناصر.
- [المصنع المجرد](../المصنع-المجرد/): يجعل الاقترانات المقصودة صريحة.
- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): كثيرًا ما يزيل التفويض الحاجة إلى هرمية ثانية.
- [نقل دالة](../نقل-دالة/) و[نقل حقل](../نقل-حقل/): عمليتا إعادة الهيكلة اللتان يوصي بهما Fowler.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى، Addison-Wesley، 1999، الفصل 3، «Bad Smells in Code» (مع Kent Beck). الوصف الأصلي للرائحة.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يصف Move Function وMove Field وReplace Subclass with Delegate. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، كتالوج عمليات إعادة الهيكلة على الإنترنت. <https://refactoring.com/catalog/>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. يصف Bridge وVisitor وAbstract Factory.
- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003.
- Refactoring.Guru، «Parallel Inheritance Hierarchies». <https://refactoring.guru/smells/parallel-inheritance-hierarchies>
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
- Wikipedia، «Bridge pattern». <https://en.wikipedia.org/wiki/Bridge_pattern>
