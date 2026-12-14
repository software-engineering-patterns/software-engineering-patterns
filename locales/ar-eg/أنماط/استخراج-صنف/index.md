---
title: استخراج صنف
slug: استخراج-صنف
category: refactorings
kind: refactoring
summary: قسّم صنفًا يؤدي عمل صنفين بنقل مجموعة متماسكة من الحقول والطرق إلى صنف جديد، واجعل الأصل يحمل مرجعًا إليه.
aliases:
  - استخراج صنف
  - Extract Class
tags:
  - refactoring
  - classes
  - cohesion
  - decomposition
related:
  - تضمين-صنف
  - الصنف-الكبير
  - التغيير-المتشعب
  - كتل-البيانات
  - نقل-حقل
  - نقل-دالة
  - مبدأ-المسؤولية-الواحدة
  - استبدال-النوع-البدائي-بكائن
---
# استخراج صنف

## ملخص

يأخذ استخراج صنف صنفًا نما ليحمل مسؤوليتين أو أكثر، ويختار مجموعة متماسكة واحدة من الحقول والطرق التي تعمل عليها، وينقل تلك المجموعة إلى صنف جديد. ويحتفظ الصنف الأصلي بمرجع إلى الجديد ويفوّض إليه حيث ما زال المستدعون يحتاجون الواجهة القديمة. وهو النظير على مستوى الصنف لـ[استخراج دالة](../استخراج-دالة/): طريقة لإعطاء مفهوم مخفي اسمًا وحدًا. وعكسه [تضمين صنف](../تضمين-صنف/).

## الدافع

نادرًا ما تبدأ الأصناف كبيرة جدًا. يكتب أحدهم صنف `Subscription` بخطة، وحالة، وتاريخ تجديد. وبعد شهر يضيف فريق الفوترة علامة بطاقة العميل وآخر أربعة أرقام حتى تقول رسالة التجديد «سنخصم من بطاقة Visa المنتهية بـ4242». ثم تواريخ الانتهاء، حتى يحذّر النظام من البطاقات المنتهية. ثم طريقة لتنسيق تسمية البطاقة، وطريقة لفحص هل انتهت، وحقل لرمز مزوّد الدفع. وكل إضافة كانت معقولة وحدها. ومعًا جعلت `Subscription` صنفين يتشاركان اسمًا واحدًا.

إرشاد Fowler في *Refactoring* أن الصنف ينبغي أن يكون تجريدًا واضحًا يتولى بضع مسؤوليات واضحة. وحين ترى مجموعة فرعية من البيانات ومجموعة فرعية من الطرق تبدو متلازمة، وتتغير معًا، فهناك صنف يحاول الخروج. علامات ملموسة:

- **مجموعة حقول تتشارك بادئة أو لاحقة**: `cardBrand`، و`cardLast4`، و`cardExpMonth`، و`cardExpYear`. والبادئة اسم الصنف المفقود.
- **مجموعة طرق تستخدم بعض الحقول فقط.** إن استطعت رسم خط عبر الصنف حيث لا تلمس الطرق على كل جانب إلا حقول جانبها، فللصنف [تماسك](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) منخفض.
- **تغييرات مختلفة تلمس أجزاء مختلفة.** تعدّل تغييرات التسعير نصف الصنف وتعدّل تغييرات طريقة الدفع النصف الآخر. وهذا [التغيير المتشعب](../التغيير-المتشعب/).
- **تظهر الحقول نفسها معًا في أماكن أخرى** أيضًا، مثل معاملات الدوال أو أصناف أخرى. وهذه رائحة [كتل البيانات](../كتل-البيانات/)، والكتلة تريد أن تكون صنفًا.
- **ضغط اشتقاق على جزء من الصنف.** إن أُغريت بالاشتقاق لأن بعض الميزات فقط تتنوع (البطاقات مقابل التحويلات البنكية)، فالجزء المتنوع على الأرجح يريد صنفه الخاص أولًا.

اختبار مفيد، مقتبس من Fowler: اسأل ماذا سيحدث إن أزلت أحد هذه الحقول أو الطرق. إن صار عنقود من الحقول الأخرى بلا معنى معه، فذلك العنقود مرشح للاستخراج.

العائد [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/) مطبقًا على كود حقيقي لا على سبورة. يصبح كل صنف أصغر وأسهل اختبارًا، ويمكن إعادة استخدام الصنف الجديد (للعملاء بطاقات أيضًا، لا للاشتراكات فقط)، وتتوقف التغييرات في مجال عن التموج إلى اختبارات غير مترابطة. واستخراج صنف أيضًا العلاج الرئيسي لـ[الصنف الكبير](../الصنف-الكبير/) والخطوة الأولى للخروج من [كائن الإله](../كائن-الإله/).

## الخطوات

1. **قرر كيف تقسم المسؤوليات.** دوّن أي الحقول والطرق تنتمي إلى المفهوم الجديد. وإن كان التقسيم غير واضح، فالأفضل كثيرًا البدء بالبيانات ودع الطرق تتبع.
2. **أنشئ الصنف الجديد** وسمِّه باسم المسؤولية التي يأخذها. وإن لم يعد اسم الصنف القديم يناسب ما تبقى، فأعد تسميته أيضًا (أو خطط لذلك).
3. **أنشئ رابطًا من الصنف القديم إلى الجديد.** عادةً ينشئ الصنف القديم نسخة ويملكها في حقل. وتجنب رابطًا عكسيًا من الجديد إلى القديم ما لم تحتجه حقًا؛ فالمراجع أحادية الاتجاه أبسط.
4. **استخدم [نقل حقل](../نقل-حقل/) على كل حقل تريد نقله.** اختبر بعد كل واحد. وأبقِ دوال الوصول القديمة على الصنف الأصلي طرقًا مفوِّضة الآن، حتى لا يتغير المستدعون بعد.
5. **استخدم [نقل دالة](../نقل-دالة/) لنقل الطرق إلى الصنف الجديد.** ابدأ بالطرق ذات المستوى الأدنى (التي يستدعيها غيرها بدلًا من أن تستدعي غيرها)، حتى يكون لكل نقل اعتمادات أقل لإعادة ربطها. واختبر بعد كل نقل.
6. **راجع واجهتي الصنفين.** أزل الطرق المفوِّضة التي لا يحتاجها أي مستدعٍ، وأعد تسمية الطرق التي كان لأسمائها معنى فقط في السياق القديم، وقرر هل ينبغي كشف الصنف الجديد للعملاء.
7. **قرر هل تكشف الكائن الجديد.** إن كشفته، فقرر هل هو مرجع أم قيمة غير قابلة للتغيير. وإن أمكن أن يكون قيمة، فإن [تحويل المرجع إلى قيمة](../تحويل-المرجع-إلى-قيمة/) يجعل مشاركته آمنة.

## مثال

إليك صنف اشتراك لمنتج برمجيات بوصفها خدمة. جمع تفاصيل بطاقة الدفع مع الوقت.

```typescript
type Plan = "starter" | "team" | "business";

const MONTHLY_PRICE_CENTS: Record<Plan, number> = {
  starter: 900,
  team: 2_900,
  business: 9_900,
};

export class Subscription {
  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    public cardBrand: string,
    public cardLast4: string,
    public cardExpMonth: number,
    public cardExpYear: number,
    public cardProviderToken: string,
  ) {}

  monthlyChargeCents(): number {
    return MONTHLY_PRICE_CENTS[this.plan] * this.seats;
  }

  cardLabel(): string {
    return `${this.cardBrand} ending ${this.cardLast4}`;
  }

  cardExpiresBefore(date: Date): boolean {
    // Cards are valid through the last day of the expiry month.
    const firstInvalidDay = new Date(this.cardExpYear, this.cardExpMonth, 1);
    return firstInvalidDay <= date;
  }

  renewalNotice(): string {
    const warning = this.cardExpiresBefore(this.renewsOn)
      ? " Your card expires before then, please update it."
      : "";
    return (
      `Your ${this.plan} plan renews on ${this.renewsOn.toDateString()}. ` +
      `We will charge ${this.cardLabel()} ${(this.monthlyChargeCents() / 100).toFixed(2)}.` +
      warning
    );
  }
}
```

الحقول الخمسة `card*` تتشارك بادئة، و`cardLabel` و`cardExpiresBefore` لا تستخدمان غيرها. وصفحة إعدادات الحساب، التي تتعامل مع العملاء لا الاشتراكات، كررت منطق التسمية. وهذا دليل كافٍ.

**الخطوتان 2 و3: أنشئ الصنف واربطه.** أنشئه في المُنشئ القديم حتى لا يتأثر المستدعون.

```typescript
export class PaymentCard {
  constructor(
    readonly brand: string,
    readonly last4: string,
    readonly expMonth: number,
    readonly expYear: number,
    readonly providerToken: string,
  ) {
    if (!/^d{4}$/.test(last4)) throw new RangeError("last4 must be four digits");
    if (expMonth < 1 || expMonth > 12) throw new RangeError("expMonth must be 1-12");
  }
}
```

**الخطوة 4: انقل الحقول، واحدًا تلو الآخر، محتفظًا بدوال وصول مفوِّضة.** بعد النقلات الخمس كلها، يبدو الاشتراك هكذا من الداخل، بينما سطحه العام هو نفسه.

```typescript
export class Subscription {
  #card: PaymentCard;

  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    cardBrand: string,
    cardLast4: string,
    cardExpMonth: number,
    cardExpYear: number,
    cardProviderToken: string,
  ) {
    this.#card = new PaymentCard(cardBrand, cardLast4, cardExpMonth, cardExpYear, cardProviderToken);
  }

  get cardBrand(): string {
    return this.#card.brand;
  }
  get cardLast4(): string {
    return this.#card.last4;
  }
  // ...and so on for the other three fields
}
```

**الخطوة 5: انقل الطرق.** تنتقل `cardLabel` و`cardExpiresBefore` إلى `PaymentCard`، فاقدتين البادئة `card` لأن اسم الصنف يوفرها الآن.

```typescript
export class PaymentCard {
  // ...constructor as above

  label(): string {
    return `${this.brand} ending ${this.last4}`;
  }

  expiresBefore(date: Date): boolean {
    const firstInvalidDay = new Date(this.expYear, this.expMonth, 1);
    return firstInvalidDay <= date;
  }
}
```

**الخطوتان 6 و7: نظّف الواجهات.** المستدعون الذين لا يقرؤون حقول البطاقة إلا عبر الاشتراك يُحوَّلون إلى `subscription.card`، وتُحذف دوال القراءة المفوِّضة. والبطاقة غير قابلة للتغيير، فكشفها آمن، واستبدال بطاقة إسناد واحد بدلًا من خمسة.

```typescript
export class Subscription {
  constructor(
    readonly accountId: string,
    public plan: Plan,
    public seats: number,
    public renewsOn: Date,
    public card: PaymentCard,
  ) {}

  monthlyChargeCents(): number {
    return MONTHLY_PRICE_CENTS[this.plan] * this.seats;
  }

  renewalNotice(): string {
    const warning = this.card.expiresBefore(this.renewsOn)
      ? " Your card expires before then, please update it."
      : "";
    return (
      `Your ${this.plan} plan renews on ${this.renewsOn.toDateString()}. ` +
      `We will charge ${this.card.label()} ${(this.monthlyChargeCents() / 100).toFixed(2)}.` +
      warning
    );
  }
}

// usage
const card = new PaymentCard("Visa", "4242", 6, 2026, "tok_9f8e7d");
const sub = new Subscription("acct_311", "team", 5, new Date(2026, 6, 1), card);
console.log(sub.renewalNotice());
// Your team plan renews on Wed Jul 01 2026. We will charge Visa ending 4242 145.00. Your card expires before then, please update it.

// The account settings page now reuses the same class.
console.log(card.label(), card.expiresBefore(new Date(2026, 5, 15)));
// Visa ending 4242 false

sub.card = new PaymentCard("Mastercard", "4444", 11, 2029, "tok_1a2b3c");
```

تغيّر توقيع المُنشئ النهائي، وهذا تغيير كاسر لأي أحد ينشئ اشتراكات. وفي قاعدة كود بمواضع استدعاء كثيرة، أبقِ شكل المُنشئ القديم فترة (أو أضف مصنعًا ساكنًا) ورحّل المستدعين بـ[تغيير تصريح الدالة](../تغيير-تصريح-الدالة/). وما زالت عملية إعادة الهيكلة تستحق: لقاعدة الانتهاء الآن اختبارات وحدة خاصة بها لا تحتاج خطة، أو عدد مقاعد، أو تاريخ تجديد، والميزة التالية، دعم الخصم البنكي طريقةَ دفع بديلة، لها خط واضح يمكن أن تذهب إليه واجهة `PaymentMethod`.

## متى تستخدمه

- **حين تشكّل مجموعة فرعية من الحقول والطرق مفهومها الخاص**، كثيرًا ما يكون مرئيًا بادئة اسم مشتركة أو مجموعة حقول تُضبط دائمًا معًا.
- **حين يتغير صنف لأسباب غير مترابطة.** إن ظل فريقان أو نوعان من طلبات الميزات يعدّلان الصنف نفسه في أماكن مختلفة، فقسّم على ذلك الخط.
- **حين تريد إعادة استخدام جزء من صنف في مكان آخر.** استخراج الجزء يتيح لأصناف أخرى حمله دون وراثة الباقي أو نسخه.
- **حين يتطلب اختبار سلوك واحد بناء كثير من الحالة غير المترابطة.** الصنف الأصغر لا يحتاج إلا بياناته في الاختبار.
- **حين يتنوع جزء فقط من صنف.** استخراج الجزء المتنوع يتيح لك استبدال تنفيذات مختلفة به (خطوة نحو [الاستراتيجية](../الاستراتيجية/) أو [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/)) دون اشتقاق الكل.

## متى لا تستخدمه

- **حين تكون «المسؤولية» حقلًا واحدًا بلا سلوك.** غلاف بخاصية واحدة وبلا قواعد ليس صنفًا بعد؛ اترك الحقل حيث هو، أو استخدم [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/) إن كانت للقيمة قواعدها الخاصة.
- **حين سيقطع التقسيم عنقودًا محكمًا.** إن كانت الطرق التي تريد نقلها تقرأ باستمرار حقولًا تريد إبقاءها، والعكس، فالنصفان حقًا مفهوم واحد. والاستخراج ينشئ صنفين يثرثران مع بعضهما ([حسد الميزات](../حسد-الميزات/) في الاتجاهين).
- **حين يكون الصنف حامل بيانات عند حد.** [كائن نقل البيانات](../كائن-نقل-البيانات/) الذي يعكس حمولة JSON أو صف قاعدة بيانات يتشكل بصيغته. نمذج المفهوم في كود مجالك بدلًا من إعادة هيكلة نوع النقل.
- **حين ستحتاج مرجعًا عكسيًا فورًا.** إن لم يستطع الصنف الجديد أداء عمله إلا بالاستدعاء عائدًا إلى القديم لمعظم بياناته، فقد وجدت مولّد [سلاسل الرسائل](../سلاسل-الرسائل/)، لا حدًا نظيفًا. أعد النظر في التقسيم.
- **حين يكون الحد تخمينيًا.** تقسيم صنف من 120 سطرًا إلى أربعة أصناف من 30 سطرًا تحسبًا لإعادة استخدام جزء يومًا ما يضيف تنقلًا بلا فائدة. انتظر حتى يكون الضغط حقيقيًا؛ انظر [العمومية التخمينية](../العمومية-التخمينية/).

## إعادة الهيكلة العكسية

[تضمين صنف](../تضمين-صنف/) العكس الدقيق: يطوي صنفًا لم يعد يستحق مكانه عائدًا إلى الصنف الذي يستخدمه. وكثيرًا ما يُستخدمان بالتتابع. حين تُقسَّم المسؤوليات بشكل سيئ بين صنفين، ضمّن أحدهما في الآخر للحصول على صنف واحد مدمج، ثم استخرج مجددًا على خط أفضل.

## أنماط ذات صلة

- [تضمين صنف](../تضمين-صنف/): العكس، دمج صنف يفعل القليل جدًا عائدًا إلى مستخدمه.
- [الصنف الكبير](../الصنف-الكبير/): رائحة الكود التي يعالجها استخراج صنف مباشرة أكثر من غيرها.
- [التغيير المتشعب](../التغيير-المتشعب/): رائحة صنف واحد يتغير لعدة أسباب غير مترابطة، ويُعالج بفصل تلك الأسباب.
- [كتل البيانات](../كتل-البيانات/): مجموعات حقول تنتقل معًا وتريد أن تكون صنفًا.
- [نقل حقل](../نقل-حقل/) و[نقل دالة](../نقل-دالة/): عمليات إعادة الهيكلة الأصغر التي تنفذ الاستخراج.
- [مبدأ المسؤولية الواحدة](../مبدأ-المسؤولية-الواحدة/): مبدأ التصميم وراء التقسيم.
- [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/): الحالة الخاصة حيث يغلّف الصنف المستخرج قيمة واحدة.
- [إخفاء المفوَّض](../إخفاء-المفوَّض/): ما تفعله إن بدأ العملاء يمدون أيديهم عبر الصنف الأصلي إلى الجديد أكثر مما تريد.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يقدم الفصل 7، «Encapsulation»، استخراج صنف. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Extract Class»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/extractClass.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. المدخل الأصلي، في فصل «Moving Features Between Objects».
- Robert C. Martin، *Agile Software Development, Principles, Patterns, and Practices*، Prentice Hall، 2002. يشرح الفصل عن مبدأ المسؤولية الواحدة تقسيم الأصناف حسب سبب التغيير.
- Craig Larman، *Applying UML and Patterns*، الطبعة الثالثة، Prentice Hall، 2004. يعطي نمطا GRASP، High Cohesion وInformation Expert، مفردات لتقرير أين يذهب التقسيم.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. عدة عمليات إعادة هيكلة نحو Strategy وState تبدأ من صنف مستخرج.
- Michael C. Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004. يغطي الفصل 20، «This Class Is Too Big and I Don't Want It to Get Any Bigger»، إيجاد المسؤوليات في الأصناف الكبيرة.
- Wikipedia، «Cohesion (computer science)». <https://en.wikipedia.org/wiki/Cohesion_(computer_science)>
- Wikipedia، «Single-responsibility principle». <https://en.wikipedia.org/wiki/Single-responsibility_principle>
