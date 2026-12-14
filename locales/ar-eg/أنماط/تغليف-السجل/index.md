---
title: تغليف السجل
slug: تغليف-السجل
category: refactorings
kind: refactoring
summary: استبدل بسجل بسيط قابل للتغيير تقرؤه أجزاء كثيرة من الكود وتكتبه مباشرة صنفًا يتحكم في الوصول إلى بياناته.
aliases:
  - تغليف السجل
  - استبدال السجل بصنف بيانات
  - Encapsulate Record
  - Replace Record with Data Class
tags:
  - refactoring
  - encapsulation
  - mutable-data
  - classes
related:
  - تغليف-المتغير
  - تغليف-المجموعة
  - البيانات-القابلة-للتغيير
  - البيانات-العامة
  - صنف-البيانات
  - إزالة-طريقة-التعيين
  - إخفاء-المعلومات
  - كائن-نقل-البيانات
---
# تغليف السجل

## ملخص

يستبدل تغليف السجل بسجل بسيط، كائن حرفي أو جدول تجزئة بحقول مسماة، صنفًا يملك البيانات ويكشفها عبر دوال وصول وطرق كاشفة عن النية. الكود الذي كان يكتب `account.seats = 12` يستدعي الآن `account.addSeats(2)`، ويقرر الصنف ما هو مسموح. وتحوّل عملية إعادة الهيكلة كيس بيانات بلا شكل إلى مكان يمكن أن تعيش فيه القواعد وتُراقب فيه التغييرات. وفي الطبعة الأولى من *Refactoring* لـMartin Fowler كانت تسمى Replace Record with Data Class (استبدال السجل بصنف بيانات)؛ ونقلتها الطبعة الثانية إلى فصل [التغليف](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)).

## الدافع

[السجلات](https://en.wikipedia.org/wiki/Record_(computer_science)) الطريقة الأكثر طبيعية لحمل بيانات مترابطة في كل لغة تقريبًا. وفي TypeScript هي في كل مكان: JSON محلل، وصفوف قاعدة بيانات، وكائنات إعداد، وحالة بأسلوب Redux. وللبيانات التي تُنشأ مرة وتُقرأ، السجلات البسيطة لا بأس بها. وتبدأ المشكلة حين يكون السجل قابلًا للتغيير ومشتركًا على نطاق واسع.

يفرض السجل البسيط على مستخدميه أمرين لا يفرضهما الكائن:

- **يكشف كيف تُخزن البيانات.** إن كان سجل اشتراك يحمل `plan` و`seats`، فكل عميل يعرف ذلك، وكل عميل يحتاج السعر الشهري يحسبه من تلك الحقول. غيّر التخزين (مثلًا، احتفظ بسعر المقعد بدلًا من اسم الخطة) فينكسر كل عميل. والكائن يستطيع تقديم `monthlyPriceCents` دون قول هل هو مخزن أم محسوب. وسمّى Bertrand Meyer هذا [مبدأ الوصول الموحد](https://martinfowler.com/bliki/UniformAccessPrinciple.html).
- **يسمح بأي تغيير من أي مكان.** حين تستطيع عشر وحدات كلٌّ منها كتابة `seats` مباشرة، لا يستطيع أحد فرض «لا يجوز أن تنخفض المقاعد دون عدد المستخدمين النشطين»، وحين تكون القيمة خاطئة، لا يستطيع أحد معرفة أي وحدة كتبتها. وهذه رائحة [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/)، وحين يعيش السجل في متغير على مستوى الوحدة، رائحة [البيانات العامة](../البيانات-العامة/) أيضًا.

تفضيل Fowler، في الطبعة الثانية، الكائنات للبيانات القابلة للتغيير والسجلات فقط للبيانات غير القابلة للتغيير أو المحلية. يستطيع الكائن إخفاء ما يُخزن، والتحقق من التحديثات، ويعطيك مكانًا واحدًا لوضع نقطة توقف أو إضافة تسجيل حين تحتاج معرفة من غيّر قيمة.

يرتبط تغليف السجل ارتباطًا وثيقًا بـ[تغليف المتغير](../تغليف-المتغير/)، الذي لا يفعل إلا تغليف الوصول إلى متغير خلف دوال. ويذهب تغليف السجل أبعد ويضع البيانات نفسها داخل كائن. ويختلف أيضًا عن [تغليف المجموعة](../تغليف-المجموعة/)، الذي يعالج المشكلة الخاصة لحقول المجموعات، حيث تتيح إعادة المجموعة للمستدعين تغييرها من وراء ظهر المالك. وكثيرًا ما تطبق الثلاثة معًا: غلّف المتغير، ثم السجل الذي يحمله، ثم أي مجموعات داخله.

تغليف سجل لا يعني أن كل سجل في نظامك ينبغي أن يكون صنفًا. البيانات التي تعبر حدًا، مثل [كائن نقل البيانات](../كائن-نقل-البيانات/)، أو استجابة واجهة برمجة، أو رسالة على طابور، أفضل شكلًا بسيطًا قابلًا للتسلسل. وعملية إعادة الهيكلة للسجلات التي يحتفظ بها التطبيق ويغيّرها.

## الخطوات

1. **طبّق [تغليف المتغير](../تغليف-المتغير/) على المتغير الذي يحمل السجل.** أعطِ الدوال التي تقرؤه وتحدّثه أسماء سهلة البحث (`getRawSubscription`)، لأنك ستزيلها في النهاية.
2. **استبدل بمحتوى المتغير صنفًا بسيطًا يغلّف السجل.** أعطِ الصنف دالة وصول مؤقتة تعيد البيانات الخام، واجعل دوال التغليف تستخدمها، حتى يظل كل عميل موجود يعمل.
3. **شغّل الاختبارات.**
4. **وفّر دوال جديدة تعيد الكائن بدلًا من السجل الخام.**
5. **انقل كل عميل من السجل الخام إلى الكائن**، واحدًا تلو الآخر. وحيث يقرأ عميل حقلًا أو يكتبه، أضف دالة وصول أو طريقة كاشفة عن النية إلى الصنف. وشغّل الاختبارات بعد كل عميل.
6. **أزل دالة الوصول إلى البيانات الخام والدوال الخام سهلة البحث** حالما لا يستخدمها أي عميل.
7. **شغّل الاختبارات.**
8. **كرر إن كانت الحقول نفسها بنى.** طبّق تغليف السجل على السجلات المتداخلة و[تغليف المجموعة](../تغليف-المجموعة/) على المصفوفات والخرائط.

لبنية متداخلة كبيرة، مثل مستند JSON متداخل بعمق يُستخدم في كل أنحاء قاعدة الكود، يقترح Fowler التركيز على التحديثات أولًا. غلّف المستند كله في صنف، وأعطه طرقًا لكل نوع من التحديث، ومرر كل كتابة عبرها. وللقراءات، تستطيع إعادة نسخة عميقة أو عرض للقراءة فقط حتى يُنقل العملاء إلى دوال وصول مناسبة. فالتحديثات حيث يكمن الخطر.

## مثال

تحتفظ خدمة فوترة لبرمجيات بوصفها خدمة (SaaS) باشتراك العميل الحالي في متغير على مستوى الوحدة محمّل من قاعدة البيانات. وعدة وحدات تقرؤه وتغيّره مباشرة.

```typescript
export interface SubscriptionData {
  customerId: string;
  plan: "starter" | "team" | "enterprise";
  seats: number;
  billingEmail: string;
}

declare function loadSubscription(): Promise<SubscriptionData>;

export let subscription: SubscriptionData = await loadSubscription();

// seats-controller.ts
subscription.seats += requestedSeats;

// downgrade-job.ts
if (activeUsers < subscription.seats) subscription.seats = activeUsers;

// invoice.ts
const PRICE_PER_SEAT = { starter: 800, team: 1_500, enterprise: 4_000 } as const;
const monthlyCents = subscription.seats * PRICE_PER_SEAT[subscription.plan];

// settings-form.ts
subscription.billingEmail = form.email; // no validation
```

أي أحد يستطيع ضبط `seats` على صفر أو رقم سالب، وحساب السعر موجود فقط في `invoice.ts`، وقاعدة مهمة التخفيض عن المستخدمين النشطين غير مفروضة في أي مكان آخر.

**الخطوة 1: غلّف المتغير.** الأسماء سهلة البحث تعلّم الكود الذي ستزيله لاحقًا.

```typescript
let subscription: SubscriptionData = await loadSubscription();

export function getRawSubscription(): SubscriptionData {
  return subscription;
}
```

**الخطوة 2: غلّف السجل في صنف**، مع دالة وصول خام مؤقتة حتى يظل كل عميل يعمل.

```typescript
export class Subscription {
  #data: SubscriptionData;

  constructor(data: SubscriptionData) {
    this.#data = { ...data };
  }

  get rawData(): SubscriptionData {
    return this.#data; // temporary: removed in step 6
  }
}

let subscription = new Subscription(await loadSubscription());

export function getRawSubscription(): SubscriptionData {
  return subscription.rawData;
}

export function getSubscription(): Subscription {
  return subscription;
}
```

**الخطوات من 4 إلى 7: انقل العملاء إلى الكائن، ثم أزل الوصول الخام.** يحصل كل عميل على دالة وصول أو طريقة تقول ما يريده. ويجمع الصنف القواعد التي كانت مبعثرة بين العملاء.

```typescript
const PRICE_PER_SEAT_CENTS = { starter: 800, team: 1_500, enterprise: 4_000 } as const;
type Plan = keyof typeof PRICE_PER_SEAT_CENTS;

export class Subscription {
  #data: SubscriptionData;

  constructor(data: SubscriptionData) {
    if (!Number.isInteger(data.seats) || data.seats < 1) throw new RangeError("A subscription needs at least one seat");
    this.#data = { ...data };
  }

  get customerId(): string {
    return this.#data.customerId;
  }
  get plan(): Plan {
    return this.#data.plan;
  }
  get seats(): number {
    return this.#data.seats;
  }
  get billingEmail(): string {
    return this.#data.billingEmail;
  }
  set billingEmail(email: string) {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error(`Invalid billing email: ${email}`);
    this.#data.billingEmail = email;
  }

  get monthlyPriceCents(): number {
    return this.#data.seats * PRICE_PER_SEAT_CENTS[this.#data.plan];
  }

  addSeats(count: number): void {
    if (!Number.isInteger(count) || count < 1) throw new RangeError(`Cannot add ${count} seats`);
    this.#data.seats += count;
  }

  shrinkToActiveUsers(activeUsers: number): void {
    this.#data.seats = Math.max(activeUsers, 1);
  }

  changePlan(plan: Plan): void {
    this.#data.plan = plan;
  }

  toJSON(): SubscriptionData {
    return { ...this.#data };
  }
}
```

يقول العملاء الآن ما يعنونه:

```typescript
const sub = getSubscription();

sub.addSeats(requestedSeats); // seats-controller.ts
if (activeUsers < sub.seats) sub.shrinkToActiveUsers(activeUsers); // downgrade-job.ts
const monthlyCents = sub.monthlyPriceCents; // invoice.ts
sub.billingEmail = form.email; // settings-form.ts, now validated

await saveSubscription(sub.toJSON());
```

بعض الاختيارات في هذا المثال تستحق الإشارة. ينسخ المُنشئ السجل الوارد، فلا يستطيع المحمّل الاحتفاظ بمرجع وتعديله من وراء ظهر الصنف. و`monthlyPriceCents` دالة قراءة محسوبة: لا يستطيع العملاء معرفة هل هي مخزنة، فتستطيع لاحقًا تخزينها مؤقتًا أو تخزين سعر متفاوض عليه دون لمسهم. ويحتفظ `billingEmail` بدالة تعيين لأن إسنادًا بسيطًا مع تحقق هو كل ما يحتاجه ذلك الحقل؛ و`seats` لا، لأن كل تغيير في المقاعد له معنى عمل ويستحق طريقة مسماة. و`toJSON` تعيد نسخة، فيحصل كود الاستمرارية على بيانات بسيطة دون كسب وصول كتابة إلى داخل الكائن.

## متى تستخدمه

- **حين يُشارك سجل قابل للتغيير عبر عدة وحدات.** كلما كثرت الأماكن التي تستطيع كتابته، زاد ما تكسبه من مالك واحد.
- **حين تحتاج فرض قواعد على التحديثات.** القيم الدنيا، أو الصيغ الصالحة، أو «لا يتغير هذا الحقل إلا مع ذاك» تحتاج حارس بوابة.
- **حين يحسب العملاء قيمًا مشتقة من الحقول الخام.** نقل الاشتقاق إلى الكائن يخفي هل هي مخزنة أم محسوبة.
- **حين تطارد علة حول من غيّر قيمة.** تمرير الكتابات عبر الطرق يعطيك مكانًا واحدًا للتسجيل، أو التأكيد، أو وضع نقطة توقف.
- **قبل تغيير طريقة تخزين البيانات.** غلّف أولًا، فلا يلمس تغيير التخزين إلا الصنف.

## متى لا تستخدمه

- **حين يكون السجل غير قابل للتغيير.** سجل مجمّد أو للقراءة فقط لا يحدّثه أحد ليس لديه ما يُحمى. وأنواع القراءة فقط وبضع دوال تكفي.
- **حين يكون السجل شكلًا حدوديًا.** أجسام طلبات واستجابات واجهات البرمجة، وصفوف قاعدة البيانات في طريقها إلى مُعيِّن، والرسائل على طابور ينبغي أن تبقى بسيطة وقابلة للتسلسل. غلّف كائن المجال الذي تُعيَّن إليه، لا صيغة النقل.
- **حين يكون السجل محليًا لدالة أو وحدة واحدة.** إن كانت وحدة صغيرة واحدة تنشئه، وتغيّره، وتتخلص منه، فالصنف يضيف مراسم دون إضافة تحكم.
- **حين لن تضيف إلا دالة قراءة ودالة تعيين لكل حقل.** هذا يغيّر الصياغة دون تغيير من يستطيع فعل ماذا. لقد أنشأت [صنف البيانات](../صنف-البيانات/). فإما امضِ لإضافة طرق ذات معنى وأزل دوال التعيين بـ[إزالة طريقة التعيين](../إزالة-طريقة-التعيين/)، أو أعد النظر.
- **حين يملك إطار العمل البيانات.** الحالة التي يديرها مخزن تفاعلي أو مُعيِّن كائني علائقي كثيرًا ما تكون لها قواعدها الخاصة للتحديثات. وتغليفها في صنف قد يصارع تتبع التغييرات في إطار العمل.

## أنماط ذات صلة

- [تغليف المتغير](../تغليف-المتغير/): الخطوة الأولى؛ يتحكم في الوصول إلى المتغير قبل تغليف السجل نفسه.
- [تغليف المجموعة](../تغليف-المجموعة/): المتابعة لحقول المجموعات داخل السجل، التي تحتاج حمايتها الخاصة.
- [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/): الرائحة التي تعالجها عملية إعادة الهيكلة هذه مباشرة أكثر من غيرها.
- [البيانات العامة](../البيانات-العامة/): السجل المشترك على نطاق واسع في متغير على مستوى الوحدة بيانات عامة؛ وتغليفه الخطوة الأولى لترويضه.
- [صنف البيانات](../صنف-البيانات/): الرائحة التي تحصل عليها إن توقفت بعد إضافة دوال الوصول؛ انقل السلوك إلى الداخل لإنهاء المهمة.
- [إزالة طريقة التعيين](../إزالة-طريقة-التعيين/): يزيل دوال التعيين التي لا يحتاج الصنف الجديد إلى كشفها.
- [إخفاء المعلومات](../إخفاء-المعلومات/): المبدأ وراء إخفاء هل القيمة مخزنة أم محسوبة.
- [كائن نقل البيانات](../كائن-نقل-البيانات/): الحالة التي يكون فيها السجل البسيط التصميم الصحيح، عند حدود النظام.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يفتتح الفصل 7، «Encapsulation»، بتغليف السجل، بما فيه معالجة السجلات المتداخلة. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Encapsulate Record»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/encapsulateRecord.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. مدخل Replace Record with Data Class الأصلي.
- Martin Fowler، «UniformAccessPrinciple»، martinfowler.com. لماذا لا ينبغي أن يحتاج العملاء معرفة هل القيمة مخزنة أم محسوبة. <https://martinfowler.com/bliki/UniformAccessPrinciple.html>
- Bertrand Meyer، *Object-Oriented Software Construction*، الطبعة الثانية، Prentice Hall، 1997. مصدر مبدأ الوصول الموحد.
- David L. Parnas، «On the Criteria to Be Used in Decomposing Systems into Modules»، *Communications of the ACM*، 15(12)، 1972. الورقة التأسيسية عن إخفاء المعلومات. <https://doi.org/10.1145/361598.361623>
- دليل TypeScript، «Classes»، يغطي دوال الوصول والحقول الخاصة في ECMAScript. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs، «Private elements». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements>
