---
title: استبدال المنطق الشرطي باستراتيجية
slug: استبدال-المنطق-الشرطي-باستراتيجية
category: refactorings
kind: refactoring
summary: انقل كل فرع من شرط يختار بين تنويعات حساب ما إلى كائن استراتيجية خاص به، ودع المضيف يفوّض إلى أي استراتيجية أُعطيت له.
aliases:
  - استبدال المنطق الشرطي باستراتيجية
  - Replace Conditional Logic with Strategy
tags:
  - refactoring
  - conditionals
  - polymorphism
  - composition
related:
  - الاستراتيجية
  - استبدال-الشرط-بتعدد-الأشكال
  - استبدال-رمز-النوع-بأصناف-فرعية
  - التعقيد-الشرطي
  - التبديلات-المتكررة
  - مبدأ-المفتوح-المغلق
  - التركيب-بدلًا-من-الوراثة
  - حقن-التبعيات
---
# استبدال المنطق الشرطي باستراتيجية

## ملخص

يأخذ استبدال المنطق الشرطي باستراتيجية طريقة يختار منطقها الشرطي واحدًا من عدة تنويعات لحساب ما، وينقل كل تنويع إلى كائن خاص به خلف واجهة مشتركة، ويجعل الصنف الأصلي يفوّض إلى الاستراتيجية التي يحملها. والنتيجة [نمط الاستراتيجية](https://en.wikipedia.org/wiki/Strategy_pattern) من *Design Patterns*. وسمّى Joshua Kerievsky عملية إعادة الهيكلة هذه ووصفها في *Refactoring to Patterns* (2004). وهي قريبة لصيقة لـ[استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/) لـFowler، مع فارق مهم واحد: تصبح التنويعات كائنات منفصلة يُركّب معها المضيف، لا أصنافًا فرعية للمضيف.

## الدافع

تهيمن على بعض الطرق عبارة شرطية تجيب عن سؤال واحد: أي تنويع من هذه الخوارزمية ينطبق؟ عرض سعر شحن يُحسب بطريقة للشحن البري، وبأخرى للسريع، وبثالثة لشحن البضائع. أو حساب رأس مال قرض يختلف للقروض لأجل، والقروض المتجددة، وخطوط الائتمان المستشارة (مثال Kerievsky). أو قاعدة ضريبية تختلف لكل ولاية قضائية. تبدأ الطريقة عادةً بفرعين وتنمو فرعًا مع كل تغيير في العمل، حتى تصبح رائحة [التعقيد الشرطي](../التعقيد-الشرطي/): طويلة، ومتداخلة، ومحفوفة بالمخاطر عند لمسها لأن كل تنويع يتشارك جسم الطريقة نفسه والمتغيرات المحلية نفسها.

وضع كل تنويع في صنف خاص به يكسبك:

- **العزل.** تحمل كل استراتيجية منطق تنويع واحد والبيانات التي يحتاجها فقط. ولا يستطيع تغيير تسعير الشحن السريع كسر تسعير شحن البضائع، لأنهما لم يعودا يتشاركان جسم طريقة.
- **الاختبار المستقل.** يمكنك اختبار كل استراتيجية ببضعة استدعاءات مباشرة، دون بناء كائن مضيف في الحالة الدقيقة التي تختار فرعًا.
- **التوسيع دون تعديل.** إضافة تنويع تعني إضافة صنف وتسجيله، لا تعديل شرط يمر عبره كل تنويع آخر. وهذا [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/) عمليًا.
- **الاختيار وقت التشغيل.** لأن المضيف يحمل استراتيجية بدلًا من أن يكون واحدة، يمكن اختيار التنويع من الإعدادات، أو تبديله ببديل اختبار، أو تغييره خلال حياة الكائن.

تلك النقطة الأخيرة السبب الرئيسي لاختيار عملية إعادة الهيكلة هذه على استبدال الشرط بتعدد الأشكال. تنشئ حركة Fowler صنفًا فرعيًا لكل تنويع من المضيف نفسه، وهذا يعمل جيدًا حين يكون التنويع ثابتًا طوال حياة الكائن ولا يحدث في المضيف إلا القليل غير ذلك. لكن الوراثة تعطيك محور تنويع واحدًا. إن كان لصنف المضيف أصلًا أصناف فرعية، أو يمكن أن يتغير التنويع بعد الإنشاء (شحنة خُفّضت من سريعة إلى برية)، أو كان الحساب نفسه مطلوبًا من عدة مضيفين غير مترابطين، فاشتقاق المضيف الأداة الخاطئة. ونقاش Kerievsky للمفاضلة هو في جوهره [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/) مطبقًا على طريقة واحدة.

ويصارح Kerievsky أيضًا بالكلفة: أصناف أكثر، وتوجيه غير مباشر أكثر، وحاجة إلى تمرير البيانات بين المضيف والاستراتيجية. وإن كان الشرط صغيرًا ومستقرًا، فيوصي بتركه وشأنه، أو بتطبيق [تفكيك الشرط](../تفكيك-الشرط/) ببساطة لجعله مقروءًا.

## الخطوات

تتبع هذه الخطوات تسلسل Kerievsky، مكيّفة لـTypeScript.

1. **حدد السياق:** الصنف الذي تحتوي طريقته الشرط (المضيف). اكتب اختبارات تغطي كل فرع أو تأكد من وجودها.
2. **أنشئ صنف استراتيجية** مسمى باسم السلوك (مثل `ShippingRate`)، واستخدم [نقل دالة](../نقل-دالة/) لنقل طريقة الحساب كلها إليه. واترك طريقة مفوِّضة على المضيف حتى لا يتأثر المستدعون.
3. **قرر كيف تحصل الاستراتيجية على بياناتها.** إما أن تمرر القيم المطلوبة معاملات، أو تمرر المضيف نفسه وتدع الاستراتيجية تستدعيه عائدة لما تحتاجه. وفضّل تمرير قيم محددة حين تكون قليلة؛ فتمرير المضيف يقرن الاستراتيجية بواجهة المضيف كلها.
4. **أعطِ المضيف حقلًا يحمل الاستراتيجية** ووفّرها عبر المُنشئ (أو مصنع)، حتى لا يعود المضيف ينشئها مضمنةً. وهذا تطبيق صغير لـ[حقن التبعيات](../حقن-التبعيات/).
5. **طبّق [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/) داخل الاستراتيجية:** حوّل كل فرع إلى تنفيذ لواجهة الاستراتيجية. وفي TypeScript، الواجهة مع عدة أصناف منفّذة عادةً أنظف من صنف أساسي مجرد. وانقل فرعًا واحدًا في كل مرة وشغّل الاختبارات بعد كل واحد.
6. **انقل الاختيار** إلى حيث يُنشأ المضيف. الشرط الذي يختار تنويعًا لا يختفي؛ بل ينكمش إلى بحث واحد (خريطة من مفتاح إلى استراتيجية، أو مصنع) في مكان واحد.
7. **احذف حقل النوع القديم** إن كان المضيف يخزن رمزًا فقط لقيادة الشرط.

في TypeScript يمكنك التوقف أبكر. إن كان للاستراتيجية طريقة واحدة ولا حالة، فنوع دالة (`(shipment: Parcel) => number`) استراتيجية جيدة تمامًا، وسجل دوال مفتاحه اسم التنويع يحل محل التسلسل الهرمي للأصناف. واستخدم الأصناف حين تحتاج الاستراتيجيات معاملات مُنشئ، أو عدة طرق، أو أسماء تظهر في تتبعات المكدس والسجلات.

## مثال

تعرض خدمة تنفيذ طلبات تكاليف الشحن. نما في صنف `Shipment` شرط بفرع لكل طريقة شحن.

```typescript
type ShippingMethod = "ground" | "express" | "freight" | "pickup";

interface Parcel {
  weightKg: number;
  distanceKm: number;
  declaredValueCents: number;
}

class Shipment {
  constructor(
    readonly orderId: string,
    readonly parcel: Parcel,
    public method: ShippingMethod,
  ) {}

  costCents(): number {
    const { weightKg, distanceKm, declaredValueCents } = this.parcel;
    switch (this.method) {
      case "ground": {
        const base = 499 + Math.ceil(weightKg) * 120;
        return distanceKm > 800 ? base + 300 : base;
      }
      case "express": {
        const base = 1_499 + Math.ceil(weightKg) * 260;
        const insurance = Math.round(declaredValueCents * 0.01);
        return base + insurance;
      }
      case "freight": {
        if (weightKg < 70) throw new Error("Freight requires at least 70 kg");
        return 9_900 + Math.ceil(distanceKm / 100) * 1_250;
      }
      case "pickup":
        return 0;
    }
  }
}
```

إنه يعمل، و`switch` شامل على نوع اتحاد، فيفحصه المترجم. والمشكلة النمو. يجلب الربع القادم التسليم في اليوم نفسه برسم إضافي لمنطقة المدينة، وتسعير شحن البضائع لكل ناقل، وقاعدة ترويجية «شحن بري مجاني فوق 75 دولارًا». وكل واحدة تهبط في هذه الطريقة، وقواعد `express` متشابكة أصلًا مع منطق التأمين الذي لا يستخدمه الشحن البري. واختيار الطريقة نفسه يقود أيضًا تقديرات التسليم في ملف آخر، بـ`switch` خاص به: رائحة [التبديلات المتكررة](../التبديلات-المتكررة/).

**الخطوة 1: عرّف واجهة الاستراتيجية** وانقل الحساب خلفها. تحتاج الاستراتيجية الطرد فقط، فمرّره بدلًا من الشحنة كلها.

```typescript
interface ShippingRate {
  readonly method: ShippingMethod;
  costCents(parcel: Parcel): number;
}
```

**الخطوة 2: تنفيذ واحد لكل فرع.** انقل فرعًا واحدًا في كل مرة، مفوّضًا من الـ`switch` إلى الصنف الجديد، وشغّل الاختبارات بعد كل واحد.

```typescript
class GroundRate implements ShippingRate {
  readonly method = "ground";
  costCents({ weightKg, distanceKm }: Parcel): number {
    const base = 499 + Math.ceil(weightKg) * 120;
    return distanceKm > 800 ? base + 300 : base;
  }
}

class ExpressRate implements ShippingRate {
  readonly method = "express";
  constructor(private readonly insuranceRate = 0.01) {}
  costCents({ weightKg, declaredValueCents }: Parcel): number {
    const base = 1_499 + Math.ceil(weightKg) * 260;
    return base + Math.round(declaredValueCents * this.insuranceRate);
  }
}

class FreightRate implements ShippingRate {
  readonly method = "freight";
  costCents({ weightKg, distanceKm }: Parcel): number {
    if (weightKg < 70) throw new RangeError("Freight requires at least 70 kg");
    return 9_900 + Math.ceil(distanceKm / 100) * 1_250;
  }
}

class PickupRate implements ShippingRate {
  readonly method = "pickup";
  costCents(): number {
    return 0;
  }
}
```

لاحظ أن `ExpressRate` تأخذ الآن نسبة تأمينها معامل مُنشئ. ذلك النوع من الإعدادات لكل تنويع محرج في `switch` مشترك وطبيعي في استراتيجية.

**الخطوة 3: يفوّض المضيف،** وينتقل الاختيار إلى سجل واحد.

```typescript
class Shipment {
  constructor(
    readonly orderId: string,
    readonly parcel: Parcel,
    private rate: ShippingRate,
  ) {}

  get method(): ShippingMethod {
    return this.rate.method;
  }

  costCents(): number {
    return this.rate.costCents(this.parcel);
  }

  changeRate(rate: ShippingRate): void {
    this.rate = rate;
  }
}

const shippingRates: Record<ShippingMethod, ShippingRate> = {
  ground: new GroundRate(),
  express: new ExpressRate(),
  freight: new FreightRate(),
  pickup: new PickupRate(),
};
```

تنميط السجل بـ`Record<ShippingMethod, ShippingRate>` يحتفظ بفحص الشمولية الذي كان لديك مع الـ`switch`: أضف `"same-day"` إلى الاتحاد ويشكو المترجم حتى تسجّل استراتيجية له.

والاستخدام:

```typescript
const parcel: Parcel = { weightKg: 3.2, distanceKm: 950, declaredValueCents: 45_000 };
const shipment = new Shipment("ORD-3301", parcel, shippingRates.express);

console.log(shipment.method, shipment.costCents()); // "express" 2989

// The customer downgrades at checkout: same shipment, different strategy.
shipment.changeRate(shippingRates.ground);
console.log(shipment.method, shipment.costCents()); // "ground" 1279

// In a test, any object with the right shape will do.
const flatRate: ShippingRate = { method: "ground", costCents: () => 500 };
console.log(new Shipment("ORD-TEST", parcel, flatRate).costCents()); // 500
```

التخفيض الحالة التي تستبعد اشتقاق `Shipment`: لا يستطيع كائن تغيير صنفه، لكنه يستطيع تغيير استراتيجيته. وإن انتقل `switch` تقدير التسليم أيضًا إلى `ShippingRate` طريقةً ثانية، يختفي التبديل المتكرر أيضًا.

## متى تستخدمه

- **حين يختار شرط بين تنويعات حساب واحد،** وتظل تلك التنويعات تنمو عددًا أو تعقيدًا.
- **حين يجب اختيار التنويع أو تغييره وقت التشغيل،** من الإعدادات، أو اختيار المستخدم، أو علم ميزة، أو تغيير حالة لاحق.
- **حين يملك المضيف أصلًا تسلسلًا هرميًا للوراثة،** أو تحتاج عدة أصناف غير مترابطة عائلة الحسابات نفسها. واشتقاق المضيف سيضاعف الأصناف أو يكرر المنطق.
- **حين تحتاج التنويعات إعداداتها أو اعتماداتها الخاصة،** مثل جداول أسعار لكل ناقل أو خدمة ضرائب خارجية.
- **حين تريد اختبار كل تنويع بمعزل،** أو استبدال واحد بسيط في الاختبارات.

## متى لا تستخدمه

- **حين يكون الشرط صغيرًا ومستقرًا.** فرعان لم يتغيرا منذ عام أوضح `if`. استخدم [تفكيك الشرط](../تفكيك-الشرط/) لتسميتهما بدلًا من ذلك.
- **حين يكون التنويع ثابتًا طوال حياة الكائن وليس للمضيف تسلسل هرمي آخر.** يعطيك [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/)، أو [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/)، الفصل نفسه بكائن أقل.
- **حين تحتاج التنويعات معظم الحالة الخاصة للمضيف.** إن كانت كل استراتيجية تستدعي المضيف عائدة لنصف دزينة حقول، فالسلوك ينتمي إلى المضيف، والاستراتيجية مجرد التفاف. فكّر في [طريقة القالب](../طريقة-القالب/) بدلًا من ذلك.
- **حين يكون التنويع بيانات، لا سلوكًا.** إن كان الشحن البري والسريع يختلفان فقط في سعر أساسي ونسبة لكل كيلوغرام، فجدول أرقام أبسط من أربعة أصناف.
- **حين يكون «التنويع» فعلًا حالة دورة حياة** بانتقالات بين الحالات. وهذا نمط [الحالة](../الحالة/): مشابه بنيويًا، لكن كل حالة تقرر التالية.

## إعادة الهيكلة العكسية

لا يسمّي Kerievsky عكسًا. حين يتبين أن الاستراتيجيات غير ضرورية (لا يُستخدم إلا واحدة أبدًا، أو انطوت التنويعات في واحدة)، فضمّن الاستراتيجية عائدة إلى المضيف بـInline Class لـFowler وأعد أي تنويع متبقٍّ إلى شرط بسيط. وافعل هذا دون شعور بالذنب: النمط الذي لم يعد يدفع ثمن توجيهه غير المباشر كلفة.

## أنماط ذات صلة

- [الاستراتيجية](../الاستراتيجية/): نمط التصميم الذي تنتجه عملية إعادة الهيكلة هذه.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): نسخة Fowler، باستخدام أصناف فرعية للمضيف؛ وتُستخدم أيضًا داخل الخطوة 5.
- [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/): البديل المبني على الوراثة حين يكون رمز النوع ثابتًا عند الإنشاء.
- [التعقيد الشرطي](../التعقيد-الشرطي/): الرائحة التي تعالجها عملية إعادة الهيكلة هذه.
- [التبديلات المتكررة](../التبديلات-المتكررة/): الشرط نفسه في عدة أماكن؛ والاستراتيجية ذات الطرق المتعددة تزيلها كلها.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): إضافة استراتيجية توسّع السلوك دون تعديل الفروع الموجودة.
- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): مبدأ التصميم وراء اختيار استراتيجية على الأصناف الفرعية.
- [حقن التبعيات](../حقن-التبعيات/): كيف يتلقى المضيف استراتيجيته.

## المراجع وقراءات إضافية

- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. مصدر Replace Conditional Logic with Strategy، بخطواته ومثال محلول لحساب قرض. <https://www.industriallogic.com/xp/refactoring/conditionalWithStrategy.html>
- Martin Fowler، «Refactoring to Patterns» (صفحة الكتاب)، martinfowler.com. <https://martinfowler.com/books/r2p.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمط Strategy.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. Replace Conditional with Polymorphism وMove Function، المستخدمتان كلتاهما في الخطوات. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Replace Conditional with Polymorphism»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يقدم الفصل 1 نمط Strategy والحجة لصالح التركيب على الوراثة.
- Refactoring.Guru، «Strategy». <https://refactoring.guru/design-patterns/strategy>
- Wikipedia، «Strategy pattern». <https://en.wikipedia.org/wiki/Strategy_pattern>
