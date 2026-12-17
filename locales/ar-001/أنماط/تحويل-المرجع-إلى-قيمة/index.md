---
title: تحويل المرجع إلى قيمة
slug: تحويل-المرجع-إلى-قيمة
category: refactorings
kind: refactoring
summary: حوّل كائنًا صغيرًا قابلًا للتغيير يُشارك بالمرجع إلى قيمة غير قابلة للتغيير تُقارن بمحتوياتها وتُستبدل، ولا تُحدَّث في مكانها أبدًا.
aliases:
  - تحويل المرجع إلى قيمة
  - Change Reference to Value
tags:
  - refactoring
  - value-object
  - immutability
  - data
related:
  - تحويل-القيمة-إلى-مرجع
  - كائن-القيمة
  - الكائن-غير-القابل-للتغيير
  - إزالة-طريقة-التعيين
  - استبدال-النوع-البدائي-بكائن
  - البيانات-القابلة-للتغيير
  - الحالة-المشتركة-القابلة-للتغيير
  - الكيان
---
# تحويل المرجع إلى قيمة

## ملخص

يأخذ تحويل المرجع إلى قيمة كائنًا متداخلًا داخل كائن آخر ويُحدَّث في مكانه، ويحوّله إلى [كائن قيمة](https://en.wikipedia.org/wiki/Value_object): غير قابل للتغيير، ويُقارن بمحتوياته، ويُستبدل كاملًا كلما احتاج التغيير. بدلًا من استدعاء `order.address.setStreet(...)`، تعطي الطلب عنوانًا جديدًا. وتصبح علل الاسم المستعار، حيث يغيّر تعديل الكائن عبر مرجع واحد الكائنَ بصمت لكل حامل آخر، مستحيلة. ويظهر في *Refactoring* لـMartin Fowler في فصل تنظيم البيانات، وعكسه [تحويل القيمة إلى مرجع](../تحويل-القيمة-إلى-مرجع/).

## الدافع

حين يحمل كائن كائنًا آخر، يمكن معاملة الكائن الداخلي بإحدى طريقتين. يمكن أن يكون مرجعًا: شيئًا بهوية خاصة تحدّثه، ويرى تحديثاته كل من يحمله. أو يمكن أن يكون قيمة: قطعة بيانات، مثل رقم أو تاريخ، لا تحدّثها أبدًا بل تستبدلها. كلاهما مشروع، والاختيار يتعلق بالمعنى. والسؤال الذي تجيب عنه عملية إعادة الهيكلة هذه: حين يكون الكائن الداخلي حقًا بيانات، فلماذا يتصرف كشيء مشترك قابل للتغيير؟

المشكلة مع الكائنات الداخلية القابلة للتغيير هي [الاسم المستعار](https://en.wikipedia.org/wiki/Aliasing_(computing)). يشير متغيران إلى الكائن نفسه، فيغيّره أحدهما، ويتفاجأ الآخر. ويسمي Fowler هذا علة الاسم المستعار. والشكل الكلاسيكي في كود الأعمال: ينسخ طلبٌ عنوان شحن العميل حين يُقدَّم، لكن «ينسخ» تعني حقًا «يخزن مرجعًا إلى». وبعد أشهر ينتقل العميل ويحدّث عنوانه، فيدّعي كل طلب تاريخي، وفاتورة، وقسيمة تعبئة الآن أنه شُحن إلى المكان الجديد. لم ينهَر شيء. السجلات خاطئة فحسب.

تحل القيم هذا بجعل التغيير صريحًا. إن لم يكن ممكنًا تعديل العنوان، فمن يحمل واحدًا يعرف أنه سيبقى كما هو، والطريقة الوحيدة «لتغيير» عنوان العميل إعطاء العميل كائن عنوان مختلفًا. ويحتفظ الطلب بالقديم. ويمكنك أيضًا تمرير القيم بحرية، ووضعها في مجموعات، واستخدامها مفاتيح لذاكرة التخزين المؤقت، ومشاركتها عبر الخيوط أو العمال دون أقفال، لأن لا شيء يستطيع تعديلها.

إشارات نموذجية:

- كائن صغير بدوال تعيين (عنوان، أو مبلغ مالي، أو نطاق تواريخ، أو رقم هاتف، أو إحداثي) تحمله عدة كائنات أخرى.
- نسخ دفاعي مبعثر: `{ ...address }` أو `structuredClone(range)` قبل تخزينه أو إعادته، لأن أحدهم احترق مرة.
- فحوص مساواة مكتوبة حقلًا حقلًا في مواضع الاستدعاء، لأن `===` يقارن الهوية وليس هذا ما قصده أحد.
- علل يغيّر فيها تغيير البيانات في مكان ما على نحو غير متوقع بياناتٍ في مكان آخر.
- [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/) الذي أُصلح للتو بـ[استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/)، حيث خرج الصنف الجديد قابلًا للتغيير افتراضيًا.

## الخطوات

1. **تحقق من أن الصنف المرشح غير قابل للتغيير أو يمكن أن يصبح كذلك.** يجب ألا تكون له هوية تهم المجال. إن كان ينبغي معاملة نسختين بالحقول نفسها شيئين مختلفين (عميلان كلاهما اسمه Ana Silva)، فهو [كيان](../الكيان/)، لا قيمة، وعملية إعادة الهيكلة هذه خاطئة له.
2. **لكل دالة تعيين، طبّق [إزالة طريقة التعيين](../إزالة-طريقة-التعيين/).** المستدعون الذين استخدموا دالة التعيين ينشئون الآن نسخة جديدة بالحقل المتغير ويسندونها إلى الحامل. ودالة ملائمة مثل `withStreet(street)` تعيد نسخة معدّلة تبقي مواضع الاستدعاء تلك قصيرة.
3. **اجعل الحقول `readonly`.** في TypeScript، يرفض المترجم حينها أي إسناد باقٍ. ولأمان إضافي، طبّق `Object.freeze` على النسخة في المُنشئ حتى لا يستطيع مستدعو JavaScript تعديلها أيضًا.
4. **وفّر مساواة قائمة على القيمة.** ليس في TypeScript وJavaScript تحميل زائد للعوامل، فسيظل `===` يقارن المراجع. أضف دالة `equals(other)` تقارن الحقول، و`key` أو `toString` مستقرًا إن احتاجت النسخ أن تُستخدم مفاتيح `Map` أو أعضاء مجموعة.
5. **شغّل الاختبارات.** ابحث عن أماكن اعتمدت على التعديل المشترك: كود غيّر الكائن الداخلي وتوقع أن يرى الكائن الخارجي التغيير دون إعادة إسناد. تلك الأماكن تحتاج الآن إسناد القيمة الجديدة إلى الحامل.
6. **أزل النسخ الدفاعية** التي لم تعد مطلوبة، وأودع.

ينتمي التحقق إلى المُنشئ. القيمة التي لا يمكن إنشاؤها إلا صالحة، ولا يمكن أن تتغير بعد ذلك أبدًا، تبقى صالحة طوال حياتها، وهذا [ثابت صنف](https://en.wikipedia.org/wiki/Class_invariant) قوي مقابل كود قليل جدًا.

## مثال

يحتفظ متجر إلكتروني بعنوان الشحن الافتراضي للعميل، ويسجّل كل طلب إلى أين شُحن. ولصنف العنوان دوال تعيين عامة.

```typescript
export class Address {
  constructor(
    public street: string,
    public city: string,
    public postalCode: string,
    public country: string,
  ) {}

  setStreet(street: string): void {
    this.street = street;
  }

  setPostalCode(postalCode: string): void {
    this.postalCode = postalCode;
  }
}

export class Customer {
  constructor(readonly id: string, public defaultAddress: Address) {}
}

export class Order {
  constructor(
    readonly id: string,
    readonly customerId: string,
    readonly shipTo: Address,
  ) {}
}

export function placeOrder(customer: Customer, orderId: string): Order {
  return new Order(orderId, customer.id, customer.defaultAddress);
}

// Usage
const customer = new Customer("C-17", new Address("12 Elm St", "Springfield", "62701", "US"));
const firstOrder = placeOrder(customer, "ORD-1001");

// The customer moves.
customer.defaultAddress.setStreet("400 Oak Ave");
customer.defaultAddress.setPostalCode("62704");

console.log(firstOrder.shipTo.street); // "400 Oak Ave": the past order changed
```

`readonly` على `Order.shipTo` مضلل. يمنع أي أحد من توجيه الطلب إلى عنوان مختلف، لكنه لا يفعل شيئًا لمنع العنوان نفسه من التغير. الطلب والعميل يتشاركان كائنًا واحدًا قابلًا للتغيير.

**الخطوات من 1 إلى 3: أزل دوال التعيين وجمّد الحقول.** ليس للعنوان هوية خاصة في هذا المجال: عنوانان بالشارع والمدينة والرمز البريدي والدولة نفسها هما العنوان نفسه. فيمكن أن يكون قيمة. استبدل بدوال التعيين دوال «with» تعيد نسخة جديدة.

```typescript
export class Address {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly postalCode: string,
    readonly country: string,
  ) {
    if (!/^[A-Z]{2}$/.test(country)) {
      throw new RangeError(`Country must be an ISO 3166 alpha-2 code, got "${country}"`);
    }
    Object.freeze(this);
  }

  withStreet(street: string): Address {
    return new Address(street, this.city, this.postalCode, this.country);
  }

  withPostalCode(postalCode: string): Address {
    return new Address(this.street, this.city, postalCode, this.country);
  }

  // Step 4: equality by content.
  equals(other: Address): boolean {
    return (
      this.street === other.street &&
      this.city === other.city &&
      this.postalCode === other.postalCode &&
      this.country === other.country
    );
  }

  get key(): string {
    return [this.country, this.postalCode, this.city, this.street].join("|");
  }
}
```

**الخطوة 5: أصلح المستدعين الذين اعتمدوا على التعديل.** يرفض المترجم الآن `customer.defaultAddress.setStreet(...)`. يجب استبدال عنوان العميل، وهذا ما هو الانتقال حقًا.

```typescript
export class Customer {
  constructor(readonly id: string, private address: Address) {}

  get defaultAddress(): Address {
    return this.address;
  }

  moveTo(newAddress: Address): void {
    this.address = newAddress;
  }
}

// Usage
const customer = new Customer("C-17", new Address("12 Elm St", "Springfield", "62701", "US"));
const firstOrder = placeOrder(customer, "ORD-1001");

customer.moveTo(customer.defaultAddress.withStreet("400 Oak Ave").withPostalCode("62704"));

console.log(firstOrder.shipTo.street); // "12 Elm St": history is preserved
console.log(customer.defaultAddress.street); // "400 Oak Ave"

// Equality by content, usable for deduplication.
const sameAsBefore = new Address("12 Elm St", "Springfield", "62701", "US");
console.log(sameAsBefore.equals(firstOrder.shipTo)); // true
console.log(sameAsBefore === firstOrder.shipTo); // false: different instances

const uniqueDestinations = new Map<string, Address>();
for (const address of [firstOrder.shipTo, sameAsBefore, customer.defaultAddress]) {
  uniqueDestinations.set(address.key, address);
}
console.log(uniqueDestinations.size); // 2
```

لاحظ أن `Customer` ما زال قابلًا للتغيير، وينبغي أن يكون كذلك. العميل كيان: له هوية (`C-17`) تستمر بينما تتغير سماته. طُبقت عملية إعادة الهيكلة على العنوان، لا على كل شيء. وهذه النتيجة المعتادة في [التصميم الموجه بالمجال](https://en.wikipedia.org/wiki/Domain-driven_design): كيانات بهوية ودورة حياة، تحمل قيمًا تُستبدل كاملة.

لاحظ أيضًا ما لم تحتج إلى كتابته: نسخة دفاعية في `placeOrder`. لأن `Address` لا يمكن أن يتغير، فمشاركته بين العميل والطلب آمنة تمامًا. عدم القابلية للتغيير تجعل المشاركة رخيصة لا خطرة.

## متى تستخدمه

- **حين يُشارك كائن صغير وتكون تغييراته مفاجئة.** إن اضطر أحد يومًا للسؤال «من غيّر هذا العنوان؟»، فاجعله قيمة.
- **حين يمثل الكائن قياسًا، أو كمية، أو وصفًا** لا شيئًا: المال، والتواريخ ونطاقاتها، والعناوين، والإحداثيات، والوحدات، والألوان، وأرقام الإصدارات.
- **حين تقارن النسخ بالمحتوى.** مقارنات حقل بحقل في مواضع الاستدعاء علامة على أن الصنف يريد دالة `equals` ودلالات القيمة.
- **حين تحتاج استخدام النسخ مفاتيح أو أعضاء مجموعات،** أو تخزين النتائج مؤقتًا بها. المفاتيح القابلة للتغيير تفسد الخرائط حين تتغير.
- **حين يُمرر الكائن بين مهام غير متزامنة، أو عمال، أو وحدات** وتريد استبعاد التعديل المتزامن دون أقفال. انظر [الحالة المشتركة القابلة للتغيير](../الحالة-المشتركة-القابلة-للتغيير/).
- **حين تريد تسجيل التاريخ.** ينبغي أن تلتقط الطلبات والفواتير وسجلات التدقيق القيم كما كانت، لا روابط حية لبيانات تظل تتغير.

## متى لا تستخدمه

- **حين يكون للكائن هوية مهمة.** إن كان ينبغي أن يرى التحديثَ كلُّ من يحمل الكائن، لأنه الشيء نفسه في العالم الحقيقي، فأبقه مرجعًا. العميل، أو الحساب، أو المنتج في كتالوج كيان. استخدم [تحويل القيمة إلى مرجع](../تحويل-القيمة-إلى-مرجع/) للتحرك في ذلك الاتجاه.
- **حين يكون الكائن كبيرًا ويتغير كثيرًا بطرق صغيرة.** استبدال كائن كبير عند كل تعديل صغير يُحدث اضطرابًا في التخصيص وقد يكون بطيئًا. بنى البيانات الدائمة مع المشاركة البنيوية تساعد، لكن أحيانًا يكون الكائن القابل للتغيير المغلّف بعناية أبسط.
- **حين يتطلب مُخطِّط كائنات علائقي أو إطار عمل كائنات قابلة للتغيير متتبعة الهوية.** بعض مكتبات التخزين الدائم تربط كل صنف بوصفه كيانًا بدوال تعيين. تحقق هل تدعم مكتبتك الأنواع المضمنة أو أنواع القيمة (انظر [القيمة المضمّنة](../القيمة-المضمّنة/)) قبل محاربتها.
- **حين يعيد كود حرج الأداء استخدام مخزن مؤقت عن قصد،** مثل حلقة لعبة تحدّث متجهًا في مكانه لتجنب توقفات جمع المهملات. هذه مفاضلة متعمدة. أبقها محلية وموثقة.

## إعادة الهيكلة العكسية

[تحويل القيمة إلى مرجع](../تحويل-القيمة-إلى-مرجع/) هو العكس. استخدمه حين تكتشف أن نسخ ما عاملته قيمةً تمثل حقًا شيئًا واحدًا مشتركًا، وأن تحديث نسخة واحدة ينبغي أن يحدّثها كلها.

## أنماط ذات صلة

- [تحويل القيمة إلى مرجع](../تحويل-القيمة-إلى-مرجع/): العكس، لحين تكون الهوية المشتركة ما تحتاجه.
- [كائن القيمة](../كائن-القيمة/): نمط التصميم الذي تنتجه عملية إعادة الهيكلة هذه.
- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): التقنية الأوسع للكائنات التي لا يمكن أن تتغير حالتها بعد الإنشاء.
- [إزالة طريقة التعيين](../إزالة-طريقة-التعيين/): الخطوة الآلية الرئيسية، مطبقة على كل دالة تعيين.
- [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/): كثيرًا ما ينشئ الصنف الذي تحوّله بعد ذلك إلى قيمة.
- [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/): رائحة الكود التي تقللها دلالات القيمة.
- [الحالة المشتركة القابلة للتغيير](../الحالة-المشتركة-القابلة-للتغيير/): النمط المضاد وراء علل الاسم المستعار على نطاق النظام.
- [الكيان](../الكيان/): المفهوم المقابل؛ كائنات تُعرّف بالهوية لا بالسمات.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يغطي الفصل 9، «Organizing Data»، تحويل المرجع إلى قيمة وعكسه. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Change Reference to Value»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/changeReferenceToValue.html>
- Martin Fowler، «ValueObject»، مدونة martinfowler.com bliki. <https://martinfowler.com/bliki/ValueObject.html>
- Martin Fowler، «AliasingBug»، مدونة martinfowler.com bliki. <https://martinfowler.com/bliki/AliasingBug.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. نمط Value Object. <https://martinfowler.com/eaaCatalog/valueObject.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. يميّز الفصل 5 الكيانات عن كائنات القيمة. <https://www.domainlanguage.com/ddd/>
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 17، «Minimize mutability».
- Wikipedia، «Value object». <https://en.wikipedia.org/wiki/Value_object>
- Wikipedia، «Immutable object». <https://en.wikipedia.org/wiki/Immutable_object>
