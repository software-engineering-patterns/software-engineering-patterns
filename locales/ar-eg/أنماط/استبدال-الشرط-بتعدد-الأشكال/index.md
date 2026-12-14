---
title: استبدال الشرط بتعدد الأشكال
slug: استبدال-الشرط-بتعدد-الأشكال
category: refactorings
kind: refactoring
summary: انقل كل فرع من شرط يبدّل حسب النوع إلى صنف خاص به، ودع التوزيع الديناميكي في اللغة يختار السلوك الصحيح.
aliases:
  - استبدال الشرط بتعدد الأشكال
  - Replace Conditional with Polymorphism
tags:
  - refactoring
  - conditionals
  - polymorphism
  - object-oriented-design
related:
  - التبديلات-المتكررة
  - استبدال-رمز-النوع-بأصناف-فرعية
  - استبدال-المنطق-الشرطي-باستراتيجية
  - إدخال-حالة-خاصة
  - الاستراتيجية
  - الحالة
  - تفكيك-الشرط
  - مبدأ-المفتوح-المغلق
---
# استبدال الشرط بتعدد الأشكال

## ملخص

يأخذ استبدال الشرط بتعدد الأشكال سلسلة `switch` أو `if`/`else` تختار السلوك بناءً على نوع الشيء الذي تنظر إليه، وينقل كل فرع إلى صنف (أو كائن) يمثل ذلك النوع. ويصبح الشرط الأصلي استدعاء دالة واحدًا، ويختار [التوزيع الديناميكي](https://en.wikipedia.org/wiki/Dynamic_dispatch) الفرع لك. وهو إحدى عمليات إعادة الهيكلة في فصل «Simplifying Conditional Logic» من *Refactoring* لـMartin Fowler، وهو العلاج الكلاسيكي لفحص النوع نفسه مكررًا في أماكن كثيرة.

## الدافع

نادرًا ما يكون `switch` واحد على نوع مشكلة. تقرؤه مرة، وترى كل حالة، وتمضي. وتبدأ المشكلة حين يظهر التبديل نفسه ثلاث، أو خمس، أو عشر مرات عبر قاعدة كود: واحد لحساب سعر، وواحد لتقرير حد، وواحد لعرض تسمية، وواحد لاختيار طابور دعم. وكل تبديل يرمّز شريحة مما يعنيه أن تكون «خطة احترافية» أو «شحنة بضائع»، وتلك المعرفة مبعثرة. وإضافة نوع جديد تعني مطاردة كل تبديل، والذي تفوّته يتحول إلى علة في الإنتاج. ويسمي Fowler هذه الرائحة [التبديلات المتكررة](../التبديلات-المتكررة/)، وهي شكل محدد ومؤلم من [جراحة البندقية](../جراحة-البندقية/).

يقلب [تعدد الأشكال](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) ذلك. بدلًا من دوال كثيرة تعرف كلٌّ منها عن كل نوع، تحصل على صنف واحد لكل نوع يعرف كل شيء عن نفسه. وإضافة نوع تعني إضافة صنف واحد. وتغيير سلوك نوع واحد يعني تعديل ملف واحد. وهذا [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/) على نطاق عملية إعادة هيكلة واحدة: تصبح مجموعة الأنواع مفتوحة للتوسيع بينما يبقى الكود المستدعي مغلقًا.

ويشير Fowler أيضًا إلى استخدام ثانٍ أهدأ. أحيانًا يكون لديك سلوك أساسي مع تنويعات: معظم الحالات تفعل الشيء نفسه، وقليل منها يفعل شيئًا خاصًا. ضع السلوك المشترك في صنف أعلى ودع الأصناف الفرعية تتجاوز فقط ما يختلف. ويختفي الشرط الذي كان يقول «إن كانت إحدى هذه الحالات الخاصة، فافعل هذا بدلًا من ذلك» في التجاوزات.

إشارات أن عملية إعادة الهيكلة هذه ستؤتي ثمارها:

- تظهر سلسلة `switch (x.type)` أو `if (x.kind === ...)` نفسها في أكثر من دالة.
- كل فرع عدة أسطر، فيخفي الشرط المنطق الحقيقي.
- تصل أنواع جديدة بانتظام، وكل إضافة تلمس ملفات كثيرة.
- تظل اختبارات نوع واحد تنكسر حين يعدّل أحدهم فرع نوع آخر.

## الخطوات

خطوات Fowler، مكيّفة لـTypeScript. شغّل الاختبارات بعد كل خطوة.

1. **تأكد من وجود شيء تعلّق عليه السلوك.** إن كان النوع حقلًا نصيًا أو تعداديًا على سجل بسيط، فأنشئ صنفًا لكل نوع أولًا، عادةً بـ[استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/). وإن كان السجل مشتركًا على نطاق واسع ولا يمكن أن يصبح صنفًا، فغلّفه في صنف جديد.
2. **أنشئ مصنعًا يعيد النسخة الصحيحة لكل نوع.** هذا المكان الوحيد الذي ما زال يبدّل حسب النوع. ويصف [استبدال المُنشئ بدالة مصنع](../استبدال-المُنشئ-بدالة-مصنع/) الحركة.
3. **غيّر الكود المستدعي ليمر عبر المصنع.** يحمل المستدعون الآن نسخة من الصنف الصحيح، مع أن كل صنف ما زال له السلوك نفسه.
4. **انقل الدالة التي تحتوي الشرط إلى الصنف الأساسي.** إن كان الشرط جزءًا فقط من دالة أكبر، فاستخدم [استخراج دالة](../استخراج-دالة/) أولًا حتى يقف الشرط وحده.
5. **اختر صنفًا فرعيًا واحدًا وتجاوز الدالة بنسخة من فرع ذلك الصنف الفرعي.** عدّل الجسم ليستخدم `this` بدلًا من حقل النوع. وشغّل الاختبارات.
6. **كرر لكل فرع.** بعد كل واحد، يمكنك ترك الفرع في الدالة الأساسية كودًا ميتًا حتى النهاية، أو استبدال رمي خطأ به لالتقاط أي توزيع فائت.
7. **اترك الحالة الافتراضية في الصنف الأساسي، أو اجعل الدالة مجردة.** إن كان كل نوع يتجاوز الدالة الآن، فصرّح بها `abstract` حتى يجبر المترجم الأنواع المستقبلية على تنفيذها.
8. **كرر لكل دالة بدّلت حسب النوع نفسه.** تصبح كلٌّ منها دالة على الهرمية.

حين يصف الشرط سلوكًا أساسيًا مع بضعة استثناءات، تكون الخطوات نفسها، لكن الصنف الأساسي يحتفظ بالمنطق المشترك ولا تحصل على تجاوزات إلا الاستثناءات.

## مثال

لمنتج برمجيات بوصفها خدمة ثلاث خطط اشتراك. والخطة نص على سجل الاشتراك، وثلاث وحدات مختلفة تبدّل حسبها.

```typescript
type PlanCode = "free" | "pro" | "enterprise";

interface Subscription {
  accountId: string;
  plan: PlanCode;
  seats: number;
  annual: boolean;
  negotiatedSeatPriceCents?: number;
}

export function monthlyChargeCents(sub: Subscription): number {
  switch (sub.plan) {
    case "free":
      return 0;
    case "pro": {
      const perSeat = sub.annual ? 1_000 : 1_200;
      return perSeat * sub.seats;
    }
    case "enterprise": {
      const perSeat = sub.negotiatedSeatPriceCents ?? 2_500;
      return Math.max(perSeat * sub.seats, 50_000);
    }
  }
}

export function seatLimit(sub: Subscription): number {
  switch (sub.plan) {
    case "free":
      return 3;
    case "pro":
      return 100;
    case "enterprise":
      return Number.POSITIVE_INFINITY;
  }
}

export function supportResponseHours(sub: Subscription): number {
  if (sub.plan === "enterprise") return 1;
  if (sub.plan === "pro") return 24;
  return 72;
}
```

يملك فريق الفوترة `monthlyChargeCents`، ويملك فريق المنتج `seatLimit`، ويملك الدعم `supportResponseHours`. وحين تضيف الشركة خطة «team»، على الفرق الثلاثة كلها تذكّر تغيير كودها. وأحدهم لن يتذكر.

**الخطوتان 1 و2: الأصناف والمصنع.** غلّف السجل في صنف لكل خطة، مع مصنع يؤدي التبديل الوحيد الباقي.

```typescript
abstract class Plan {
  constructor(protected readonly sub: Subscription) {}

  abstract monthlyChargeCents(): number;
  abstract seatLimit(): number;

  supportResponseHours(): number {
    return 72;
  }

  canAddSeat(): boolean {
    return this.sub.seats < this.seatLimit();
  }
}

export function planFor(sub: Subscription): Plan {
  switch (sub.plan) {
    case "free":
      return new FreePlan(sub);
    case "pro":
      return new ProPlan(sub);
    case "enterprise":
      return new EnterprisePlan(sub);
  }
}
```

**الخطوات من 5 إلى 7: انقل كل فرع إلى صنفه.** تحتفظ الخطة المجانية باستجابة الدعم الافتراضية؛ وتتجاوزها الأخريات.

```typescript
class FreePlan extends Plan {
  monthlyChargeCents(): number {
    return 0;
  }
  seatLimit(): number {
    return 3;
  }
}

class ProPlan extends Plan {
  private static readonly MONTHLY_SEAT_CENTS = 1_200;
  private static readonly ANNUAL_SEAT_CENTS = 1_000;

  monthlyChargeCents(): number {
    const perSeat = this.sub.annual ? ProPlan.ANNUAL_SEAT_CENTS : ProPlan.MONTHLY_SEAT_CENTS;
    return perSeat * this.sub.seats;
  }
  seatLimit(): number {
    return 100;
  }
  override supportResponseHours(): number {
    return 24;
  }
}

class EnterprisePlan extends Plan {
  private static readonly LIST_SEAT_CENTS = 2_500;
  private static readonly MINIMUM_CENTS = 50_000;

  monthlyChargeCents(): number {
    const perSeat = this.sub.negotiatedSeatPriceCents ?? EnterprisePlan.LIST_SEAT_CENTS;
    return Math.max(perSeat * this.sub.seats, EnterprisePlan.MINIMUM_CENTS);
  }
  seatLimit(): number {
    return Number.POSITIVE_INFINITY;
  }
  override supportResponseHours(): number {
    return 1;
  }
}
```

**بعد ذلك.** يسأل المستدعون الخطة، ولا ينظرون إلى رمز الخطة مجددًا أبدًا.

```typescript
const sub: Subscription = { accountId: "acct_481", plan: "pro", seats: 12, annual: true };
const plan = planFor(sub);

console.log(plan.monthlyChargeCents()); // 12000
console.log(plan.canAddSeat()); // true
console.log(plan.supportResponseHours()); // 24
```

إضافة خطة «team» تعني الآن صنفًا جديدًا واحدًا وحالة جديدة واحدة في `planFor`. ولأن `monthlyChargeCents` و`seatLimit` `abstract`، يرفض مترجم TypeScript البناء حتى ينفذهما الصنف الجديد. ولأن لـ`supportResponseHours` قيمة افتراضية، تحصل خطة الفريق على دعم خلال 72 ساعة ما لم يقرر أحد غير ذلك، وهذا قرار منتج يمكنك الآن رؤيته في مكان واحد. ولاحظ أيضًا أن `canAddSeat` تعيش على الصنف الأساسي وتعمل لكل خطة؛ فالسلوك الذي كان يحتاج تبديله الخاص يمكن كثيرًا التعبير عنه بالدوال متعددة الأشكال.

### بديل TypeScript: الاتحادات الشاملة

تعطيك TypeScript بديلًا قويًا افتقدته اللغات الكائنية الكلاسيكية. مع [اتحاد موسوم](https://en.wikipedia.org/wiki/Tagged_union) ووضع `strict`، يفشل `switch` يفوّت حالة في الترجمة حين يجب أن تعيد الدالة قيمة، وفحص `never` يجعل ذلك صريحًا:

```typescript
function assertNever(value: never): never {
  throw new Error(`Unhandled plan: ${JSON.stringify(value)}`);
}

export function seatLimitOf(sub: Subscription): number {
  switch (sub.plan) {
    case "free": return 3;
    case "pro": return 100;
    case "enterprise": return Number.POSITIVE_INFINITY;
    default: return assertNever(sub.plan);
  }
}
```

هذا يزيل أسوأ خطر للتبديلات المتكررة (الحالة الفائتة) دون إدخال أصناف. والاختيار بين الاثنين هو [مشكلة التعبير](https://en.wikipedia.org/wiki/Expression_problem) مصغرة. تجعل الأصناف إضافة نوع جديد رخيصة وإضافة عملية جديدة مكلفة، لأن كل صنف يحتاج الدالة الجديدة. وتجعل التبديلات الشاملة إضافة عملية رخيصة وإضافة نوع مكلفة. وإن كانت خططك تتغير كثيرًا وعملياتك مستقرة، يفوز تعدد الأشكال. وإن كانت مجموعة الأنواع ثابتة وتظل عمليات جديدة (تقارير، وتصديرات، وترحيلات) تصل، فالاتحاد مع التبديلات الشاملة عادةً أفضل، ونمط [الزائر](../الزائر/) الطريقة الكائنية للحصول على الخاصية نفسها.

## متى تستخدمه

- **حين يظهر تبديل النوع نفسه في عدة دوال.** صنف واحد لكل نوع يجمع المعرفة المبعثرة في مكان واحد. وهذه الحالة الجوهرية.
- **حين تُضاف أنواع جديدة أكثر من العمليات الجديدة.** يصبح كل نوع جديد صنفًا جديدًا واحدًا بدلًا من تعديلات على كل تبديل.
- **حين تتشارك معظم الأنواع السلوك ويختلف قليل منها.** صنف أساسي مع تجاوزات يعبّر عن «المعتاد، عدا هذه» بوضوح أكبر من شرط مليء بالحالات الخاصة.
- **حين تكون الفروع طويلة وتحمل بياناتها الخاصة.** يحتاج تسعير المؤسسات سعرًا متفاوضًا عليه وحدًا أدنى؛ ولا يحتاج التسعير المجاني شيئًا. وتتيح الأصناف لكل نوع حمل الحالة التي يحتاجها بالضبط.
- **حين ينبغي أن يتغير السلوك وقت التشغيل مع تغير الحالة.** حينها تصبح الكائنات حالات وتقودك عملية إعادة الهيكلة إلى نمط [الحالة](../الحالة/).

## متى لا تستخدمه

- **حين يوجد شرط واحد في مكان واحد.** التبديل الذي يظهر مرة هو أصلًا أكثر تعبير مباشر عن القاعدة. وهرمية أصناف له [عمومية تخمينية](../العمومية-التخمينية/).
- **حين يكون الشرط عن القيم، لا الأنواع.** `if (total > 5_000)` قاعدة عمل، لا نوع. لا يساعد تعدد الأشكال؛ بل يساعد [تفكيك الشرط](../تفكيك-الشرط/) أو [توحيد التعبير الشرطي](../توحيد-التعبير-الشرطي/).
- **حين تكون مجموعة الأنواع مغلقة والعمليات تتكاثر.** الاتحاد المميز مع التبديلات الشاملة، كما أعلاه، يبقي كل عملية في دالة واحدة مقروءة وما زال المترجم يلتقط الحالات الفائتة.
- **حين تأتي البيانات من حدود التسلسل.** السجلات المحللة من JSON أو قاعدة بيانات كائنات بسيطة. وتغليفها في أصناف عند كل حد يكلف جهدًا؛ وقد يناسب نوع اتحاد ودوال نقية معماريتك أفضل.
- **حين تختلف «الأنواع» في قيمة صغيرة واحدة فقط.** إن كان الفرق الوحيد بين الخطط رقمًا، فضع الرقم في جدول بحث أو إعدادات. وصنف لكل صف من جدول مبالغة.
- **حين ستحتاج توزيعًا متعددًا.** إن اعتمد السلوك على نوعي كائنين في آن واحد (نوع الشحنة والناقل، مثلًا)، يصبح تعدد الأشكال أحادي التوزيع مربكًا. فكّر في جدول، أو [زائر](../الزائر/)، أو أبقِ الشرط.

## إعادة الهيكلة العكسية

ليس هناك عكس مسمى واحد في كتالوج Fowler، لكن يمكنك سلوك المسار نفسه رجوعًا. يطوي [إزالة الصنف الفرعي](../إزالة-الصنف-الفرعي/) الأصناف الفرعية عائدة إلى حقل نوع حين لا تعود تحمل سلوكًا كافيًا لتبرير نفسها، ويدمج [طي الهرمية](../طي-الهرمية/) صنفًا فرعيًا في أبيه. وبعد ذلك، يعيش السلوك في الشروط مجددًا. وهذه الحركة الصحيحة حين تتضاءل هرمية إلى أصناف يتجاوز كلٌّ منها دالة تافهة واحدة.

## أنماط ذات صلة

- [التبديلات المتكررة](../التبديلات-المتكررة/): رائحة الكود التي تعالجها عملية إعادة الهيكلة هذه مباشرة أكثر من غيرها.
- [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/): عادةً الخطوة الأولى، ينشئ الأصناف التي تنتقل إليها الفروع.
- [استبدال المنطق الشرطي باستراتيجية](../استبدال-المنطق-الشرطي-باستراتيجية/): تنويع Joshua Kerievsky الذي ينقل الفروع إلى كائنات استراتيجية منفصلة يحملها الصنف الأصلي بدلًا من اشتقاقه. فضّله حين يكون للصنف المضيف هرمية أصلًا أو حين ينبغي أن يكون السلوك قابلًا للتبديل وقت التشغيل.
- [الاستراتيجية](../الاستراتيجية/): نمط التصميم الذي تنتهي إليه حين يعيش السلوك المتنوع في مفوَّض.
- [الحالة](../الحالة/): نمط التصميم الذي تنتهي إليه حين يتغير النوع على مدى حياة الكائن.
- [إدخال حالة خاصة](../إدخال-حالة-خاصة/): تطبيق مركّز للفكرة نفسها على نوع معين واحد، عادةً «مفقود» أو «مجهول».
- [تفكيك الشرط](../تفكيك-الشرط/): الأداة الصحيحة حين يختبر الشرط قيمًا لا أنواعًا.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): المبدأ الذي تضعه عملية إعادة الهيكلة هذه موضع التطبيق.
- [الزائر](../الزائر/): البديل حين تتغير العمليات أكثر من الأنواع.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يقدم الفصل 10، «Simplifying Conditional Logic»، استبدال الشرط بتعدد الأشكال بخطوات كاملة. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Replace Conditional with Polymorphism»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. المدخل الأصلي بالاسم نفسه.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. يغطي Replace Conditional Logic with Strategy وReplace State-Altering Conditionals with State.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. أنماط Strategy وState وVisitor.
- Bertrand Meyer، *Object-Oriented Software Construction*، الطبعة الثانية، Prentice Hall، 1997. مصدر مبدأ المفتوح المغلق وحجة مطوّلة لصالح الربط الديناميكي على تحليل حالات النوع.
- Philip Wadler، «The Expression Problem»، رسالة إلى القائمة البريدية Java Genericity، 1998. يسمّي المفاضلة بين إضافة الأنواع وإضافة العمليات.
- TypeScript Handbook، «Narrowing»، بما فيه الاتحادات المميزة وفحص الشمولية بـ`never`. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia، «Polymorphism (computer science)». <https://en.wikipedia.org/wiki/Polymorphism_(computer_science)>
