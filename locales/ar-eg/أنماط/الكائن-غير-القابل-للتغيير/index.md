---
title: الكائن غير القابل للتغيير
slug: الكائن-غير-القابل-للتغيير
category: object-oriented-design
kind: pattern
summary: ابنِ كائنات حالتها ثابتة عند الإنشاء واكشف عمليات تعيد كائنات جديدة بدلًا من تغيير القديم، حتى يمكن مشاركة أي مرجع بأمان.
aliases:
  - الكائن غير القابل للتغيير
  - الثابت
  - Immutable Object
  - Immutable
  - Unchangeable object
tags:
  - immutability
  - concurrency
  - value-semantics
  - functional
related:
  - كائن-القيمة
  - بيانات-الصنف-الخاصة
  - النسخ-عند-الكتابة
  - الباني
  - الدالة-النقية
  - البيانات-القابلة-للتغيير
  - الحالة-المشتركة-القابلة-للتغيير
  - تحويل-المرجع-إلى-قيمة
---
# الكائن غير القابل للتغيير

## ملخص

[الكائن غير القابل للتغيير](https://en.wikipedia.org/wiki/Immutable_object) لا يمكن أن يتغير بعد إنشائه. يتحقق مُنشئه من كل شيء ويضبطه، ولا ضوابط له، وكل عملية تبدو تعديلًا تعيد كائنًا جديدًا بينما يبقى الأصل كما كان. ولأن لا شيء يمكن أن يتغير من تحتك، يمكن مشاركة الكائن غير القابل للتغيير بين الدوال، والخيوط، والذواكر المؤقتة، واستدعاءات الرد غير المتزامنة دون نسخ، أو أقفال، أو شيفرة دفاعية.

## أسماء أخرى

الثابت (Immutable)، والكائن غير القابل للتعديل. وفي البرمجة الوظيفية، القيم غير القابلة للتغيير هي الافتراض ونادرًا ما تحتاج الفكرة إلى اسم.

## الغرض

جعل حالة الكائن ثابتة طوال عمره حتى يكون الاستدلال عليه، ومشاركته، وتخزينه مؤقتًا آمنًا كله بشكل بديهي، وحتى يبقى كل كائن صالح صالحًا إلى الأبد.

## المشكلة

تحمل صفحة إتمام الشراء في متجر إلكتروني كائن `Order`. وحين ينقر العميل «ادفع»، تمرر الصفحة الطلب إلى خدمة دفع، تقرأ المجموع، وتستدعي مزوّد الدفع، وبعد ردّ المزوّد تكتب إيصالًا باستخدام أسطر الطلب.

`Order` قابل للتغيير. وبينما استدعاء الدفع جارٍ، يغيّر العميل، نافد الصبر، كمية في علامة تبويب أخرى متزامنة مع حالة الصفحة نفسها. فتحدّث الصفحة نسخة `Order` نفسها في مكانها. اعتمد المزوّد 43.19 دولارًا، لكن الإيصال، المبني من الأسطر المتغيرة بعد الانتظار، يسرد عناصر قيمتها 56.24 دولارًا. فيصل الدعمَ بلاغ، وتصل الماليةَ حالة عدم تطابق في التسوية، ولا يستطيع أحد إعادة إنتاجها لأنها تعتمد على التوقيت.

تظهر العائلة نفسها من الأخطاء في أشكال كثيرة:

- تخزّن دالة سعرًا محسوبًا مفتاحه كائن، ويغيّر أحدهم الكائن بعد تخزينه.
- يُمرَّر كائن تهيئة إلى خدمتين؛ «تعدّله» إحداهما لاستخدامها فتغيّر بصمت سلوك الأخرى.
- تُمرَّر `Date` مخزنة في موعد إلى أداة مساعدة تستدعي عليها `setHours`، فيتحرك الموعد.
- طريقة تتحقق من مدخلها عند الدخول تُهزم لأن المستدعي يغيّر المدخل بعد التحقق.

كل إصلاح، في عالم قابل للتغيير، نسخة دفاعية في مكان ما. وتفويت نسخة واحدة يعيد الخطأ.

## السياق والقوى المؤثرة

- **المشاركة في كل مكان.** تتدفق المراجع إلى الذواكر المؤقتة، وحمولات الأحداث، والسجلات، واستدعاءات الرد غير المتزامنة، والخيوط الأخرى. وكل حامل يفترض أن القيمة التي يحملها تبقى في مكانها.
- **الشيفرة غير المتزامنة تتداخل.** حتى JavaScript أحادية الخيط تشغّل شيفرة أخرى عند كل `await`، فنادرًا ما تبقى «لا أحد غيري يلمس هذا» صحيحة طويلًا.
- **ينبغي أن تصمد الثوابت إلى الأبد.** الطلب الذي مجموعه سالب أو عملته مختلطة ينبغي أن يكون مستحيلًا، لا مجرد غير مرجح.
- **ما زال يجب التعبير عن التغيير.** يحرّر المستخدمون السلال وتتغير الأسعار، فتحتاج إلى طريقة رخيصة لوصف «هذا، لكن مختلف».
- **التخصيص ليس مجانيًا.** إنشاء كائن جديد لكل تغيير يكلّف ذاكرة ووقتًا، وهذا مهم في الحلقات الساخنة والمجموعات الضخمة.
- **يتفاوت الدعم اللغوي.** `readonly` في TypeScript وقت الترجمة فقط وسطحية؛ و`Object.freeze` تعمل وقت التشغيل، لكنها سطحية أيضًا.

## الحل

صمّم الصنف بحيث تُضبط حالته مرة واحدة ولا تُضبط مرة أخرى أبدًا:

1. اجعل كل حقل للقراءة فقط، واجعل الحقول التي تحمل مجموعات أو كائنات تحمل غير قابلة للتغيير أيضًا.
2. تحقق من كل شيء في المُنشئ (أو مصنع ساكن)، فتكون النسخة الموجودة صالحة.
3. لا توفّر ضوابط. ولكل تغيير قد يحتاجه مستدعٍ، وفّر طريقة تعيد نسخة جديدة طُبّق عليها ذلك التغيير، غالبًا باسم `withX` أو `plus` أو `adding`.
4. انسخ المدخلات القابلة للتغيير عند الدخول، ولا تسلّم أبدًا مراجع إلى أي شيء قابل للتغيير عند الخروج.
5. اختياريًا، جمّد النسخة وقت التشغيل وامنع الاشتقاق الذي قد يضيف حالة قابلة للتغيير.

تبقى النسخ القديمة صالحة وغير متغيرة. والشيفرة التي تحتاج إلى الحالة الجديدة تستخدم المرجع الجديد؛ والشيفرة التي تحمل المرجع القديم تحتفظ بلقطة متسقة. ويمكن للنسخ الجديدة مشاركة الأجزاء غير المتغيرة مع القديمة (المشاركة البنيوية)، ما يُبقي كلفة «النسخ» منخفضة.

المشاركون:

- **الصنف غير القابل للتغيير**: يحمل الحالة ويكشف الاستعلامات وطرق الاشتقاق.
- **المصنع أو المُنشئ**: البوابة الوحيدة التي يُتحقق فيها من الحالة وتُضبط.
- **طرق الاشتقاق**: تعيد نسخًا جديدة تعيد استخدام الأجزاء غير المتغيرة من القديمة.
- **العملاء**: يحملون المراجع ويستبدلونها حين يريدون نسخة أحدث.

الكائن غير القابل للتغيير ليس تلقائيًا [كائن القيمة](../كائن-القيمة/). يُعرَّف كائن القيمة بالتساوي على محتوياته ولا هوية له؛ وينبغي أن يكون غير قابل للتغيير. والكائن غير القابل للتغيير يمكن أن يحمل هوية، مثل معرّف الطلب أدناه، ويمثّل نسخة واحدة من كيان متغير.

## البنية

```mermaid
classDiagram
    class Order {
        +id: string
        +lines: readonly OrderLine[]
        +discountPercent: number
        +create(id, currency)$ Order
        +withLine(sku, quantity, unitPrice) Order
        +withoutSku(sku) Order
        +withDiscount(percent) Order
        +subtotal Money
        +total Money
    }
    class OrderLine {
        +sku: string
        +quantity: number
        +unitPrice: Money
    }
    class Money {
        +cents: number
        +currency: Currency
        +plus(other) Money
        +times(factor) Money
    }
    Order "1" o-- "*" OrderLine : shares unchanged lines
    OrderLine --> Money
    Order ..> Order : with... returns new instance
```

كل سهم يشير إلى نوع غير قابل للتغيير. وتعيد طرق الاشتقاق على `Order` كائن `Order` جديدًا يتشارك كائنات `OrderLine` غير الملموسة مع سابقه. ويمكن أن تتعايش نسختان من طلب، ولا تستطيع أيٌّ منهما التأثير في الأخرى.

## مثال

```typescript
type Currency = "USD" | "EUR" | "GBP";

class Money {
  private constructor(readonly cents: number, readonly currency: Currency) {
    Object.freeze(this);
  }

  static of(cents: number, currency: Currency): Money {
    if (!Number.isSafeInteger(cents)) throw new RangeError(`cents must be an integer, got ${cents}`);
    return new Money(cents, currency);
  }

  plus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error(`cannot add ${other.currency} to ${this.currency}`);
    return new Money(this.cents + other.cents, this.currency);
  }

  times(factor: number): Money {
    return new Money(Math.round(this.cents * factor), this.currency);
  }

  equals(other: Money): boolean {
    return this.cents === other.cents && this.currency === other.currency;
  }

  toString(): string {
    return `${(this.cents / 100).toFixed(2)} ${this.currency}`;
  }
}

interface OrderLine {
  readonly sku: string;
  readonly quantity: number;
  readonly unitPrice: Money;
}

class Order {
  private constructor(
    readonly id: string,
    readonly currency: Currency,
    readonly lines: readonly OrderLine[],
    readonly discountPercent: number,
  ) {
    Object.freeze(this);
  }

  static create(id: string, currency: Currency): Order {
    return new Order(id, currency, Object.freeze([]), 0);
  }

  withLine(sku: string, quantity: number, unitPrice: Money): Order {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("quantity must be a positive integer");
    if (unitPrice.currency !== this.currency) throw new Error("line currency must match order currency");
    const existing = this.lines.find((l) => l.sku === sku);
    const line: OrderLine = Object.freeze({ sku, quantity: (existing?.quantity ?? 0) + quantity, unitPrice });
    const lines = existing
      ? this.lines.map((l) => (l === existing ? line : l)) // untouched lines are shared, not copied
      : [...this.lines, line];
    return new Order(this.id, this.currency, Object.freeze(lines), this.discountPercent);
  }

  withoutSku(sku: string): Order {
    const lines = Object.freeze(this.lines.filter((l) => l.sku !== sku));
    return new Order(this.id, this.currency, lines, this.discountPercent);
  }

  withDiscount(percent: number): Order {
    if (percent < 0 || percent > 100) throw new RangeError("discount must be between 0 and 100");
    return new Order(this.id, this.currency, this.lines, percent);
  }

  get subtotal(): Money {
    return this.lines.reduce(
      (sum, l) => sum.plus(l.unitPrice.times(l.quantity)),
      Money.of(0, this.currency),
    );
  }

  get total(): Money {
    return this.subtotal.times(1 - this.discountPercent / 100);
  }
}
```

صار تدفق إتمام الشراء من المشكلة يعمل مهما فعل العميل أثناء انتظار الدفع:

```typescript
interface PaymentService {
  authorize(orderId: string, amount: Money): Promise<{ authorizationId: string }>;
}

async function checkout(order: Order, payments: PaymentService) {
  const { authorizationId } = await payments.authorize(order.id, order.total);
  // After the await, "order" is exactly what was authorized.
  return {
    authorizationId,
    receipt: order.lines.map((l) => `${l.quantity} x ${l.sku} @ ${l.unitPrice}`),
    charged: order.total.toString(),
  };
}

const usd = (cents: number) => Money.of(cents, "USD");

const submitted = Order.create("ord_5521", "USD")
  .withLine("MUG-12OZ", 2, usd(1_450))
  .withLine("BEANS-1LB", 1, usd(1_899))
  .withDiscount(10);

const fakePayments: PaymentService = {
  authorize: async () => ({ authorizationId: "auth_9f2c" }),
};

const pending = checkout(submitted, fakePayments);
const edited = submitted.withLine("MUG-12OZ", 1, usd(1_450)); // the customer keeps editing

const result = await pending;
console.log(result.charged);           // "43.19 USD"
console.log(edited.total.toString());  // "56.24 USD", a different version, untouched by checkout
console.log(submitted.lines === edited.lines); // false
console.log(submitted.lines[1] === edited.lines[1]); // true: the beans line is shared
```

تحمل حالة الصفحة أي `Order` هو الحالي وتستبدله مع كل تحرير. وتعتمد أطر مثل React وRedux على هذا بالضبط: المرجع المتغير يعني بيانات متغيرة، فيحل فحص `===` رخيص محل مقارنة عميقة.

## متى تستخدمه

- للقيم المشتركة على نطاق واسع: المال، والتواريخ والأوقات، والمعرّفات، والتهيئة، وحمولات الطلبات والأحداث.
- للبيانات التي تعبر الحدود غير المتزامنة، أو الخيوط، أو العمّال، حيث سيكون التغيير المتداخل سباقًا.
- لمفاتيح الخرائط والمجموعات، ومدخلات الذواكر المؤقتة و[الحفظ المؤقت للنتائج](https://en.wikipedia.org/wiki/Memoization)، التي تنكسر إن تغيرت المفاتيح.
- لأنواع المجال ذات الثوابت التي تريدها مضمونة طوال عمر الكائن.
- لإدارة الحالة حيث تحتاج إلى التاريخ، أو التراجع، أو اللقطات، أو اكتشاف التغيير الرخيص بالمرجع.
- لأنواع الواجهات البرمجية العامة، حيث لا تستطيع الوثوق بأن المستدعين لن يعدّلوا ما تسلّمه لهم.

## متى لا تستخدمه

- للبنى الكبيرة كثيرة التحديث في المسارات الساخنة (محاكاة جسيمات، أو مخزن بكسلات، أو حلّال مصفوفات)، حيث يهيمن التخصيص لكل تغيير على وقت التشغيل ولا تغادر البيانات مالكًا واحدًا أبدًا.
- للكائنات التي غايتها كلها أن تتغير في مكانها تحت مالك واحد، مثل باني، أو مخزن مؤقت، أو مراكم. اجعلها قابلة للتغيير وأبقها خاصة؛ انظر [الباني](../الباني/).
- للموارد ذات الهوية ودورة الحياة (الاتصالات، والمقابس، والملفات المفتوحة). فحالتها تتغير بطبيعتها.
- حين تجعل اللغة أو أدوات الفريق التحديثات غير القابلة للتغيير مسهبة جدًا فيلتف الناس حولها. فكّر أولًا في مكتبة مثل Immer أو المجموعات الدائمة، ولا تحارب المنصة بعمى.
- لمخططات الكائنات العميقة ذات الدورات، حيث يصبح إعادة بناء مسار مع كل تغيير معقدًا. فقد يكون تجميع قابل للتغيير حسن التغليف أبسط.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| آمن للمشاركة عبر الخيوط واستدعاءات الرد والذواكر المؤقتة دون قفل أو نسخ | يخصص كل تغيير كائنًا جديدًا؛ والتطبيقات الساذجة تنسخ أكثر مما يلزم |
| تُفحص الثوابت مرة واحدة وتصمد إلى الأبد | تحديث البيانات المتداخلة عميقًا مسهب دون أدوات مساعدة |
| استدلال أسهل: القيمة المقروءة مرة تبقى صحيحة | `readonly` و`Object.freeze` سطحيتان؛ وعدم القابلية للتغيير العميق يتطلب انضباطًا |
| اكتشاف تغيير رخيص بالمرجع (`===`) | الشيفرة التي تحمل مرجعًا قديمًا قد تتصرف بناءً على بيانات متقادمة |
| يتيح التاريخ والتراجع واللقطات مجانًا | تتوقع بعض الواجهات البرمجية وأدوات ORM كائنات قابلة للتغيير بضوابط |

التوتر المحوري بين الأمان وكلفة التغيير. يحوّل عدم القابلية للتغيير صنفًا كاملًا من أخطاء التوقيت وتشارك المراجع إلى مستحيلات، وفي المقابل يُنشئ كل تعديل شيئًا جديدًا. ومع المشاركة البنيوية، والكائنات الصغيرة، وجامعي المهملات الحديثين، تكون تلك الكلفة عادةً ضئيلة؛ ونصيحة بلوك أن تجعل الأصناف غير قابلة للتغيير ما لم يكن هناك سبب وجيه جدًا لجعلها قابلة للتغيير، وأن تحد قابلية التغيير قدر الإمكان حين يوجد. قِس قبل أن تقايض الأمان بالأداء.

## ملاحظات التنفيذ

- **السطحية هي الفخ.** لا تحمي `readonly` في TypeScript و`Object.freeze` في JavaScript إلا المستوى الأعلى. اجعل الكائنات المتداخلة غير قابلة للتغيير أيضًا، أو انسخها، واكتب أنواع المصفوفات `readonly T[]` حتى يكون `push` خطأ ترجمة.
- **انسخ المدخلات القابلة للتغيير.** إن قبلت `Date` أو مصفوفة، فانسخها قبل التخزين. وفضّل المدخلات غير القابلة للتغيير، مثل ملّي ثواني الحقبة أو قيم `Temporal` حيث تتوفر.
- **استخدم المشاركة البنيوية.** انسخ فقط المسار الذي يتغير، وأعد استخدام الباقي. وتأخذ البنى الدائمة، كما يصفها أوكاساكي (Okasaki)، هذا إلى نتيجته المنطقية.
- **امنع الأصناف الفرعية العدائية.** في Java، صرّح بالصنف `final`. وفي TypeScript، لمُنشئ خاص مع مصنع ساكن أثر مشابه.
- **البُناة القابلون للتغيير يتوافقون جيدًا مع المنتجات غير القابلة للتغيير.** حين يحتاج بناء كائن إلى خطوات كثيرة، استخدم [الباني](../الباني/) وجمّد النتيجة.
- **خزّن القيم المشتقة مؤقتًا بأمان.** لأن الحالة لا تتغير أبدًا، يمكن تخزين تجزئة أو مجموع محسوب بتكاسل دون منطق إبطال.
- **الاختبار.** تحقق من أن طرق الاشتقاق تترك الأصل دون تغيير. وفحص بسيط بـ`Object.isFrozen` يلتقط التراجعات حيث ينسى أحدهم التجميد.

## استخدامات معروفة

- السلاسل النصية في Java وC# وJavaScript وPython غير قابلة للتغيير، وكذلك الأنواع العددية المغلّفة في Java و`BigDecimal`.
- استبدلت واجهة `java.time` (`LocalDate` و`Instant` و`Duration`) `java.util.Date` القابلة للتغيير بأنواع غير قابلة للتغيير، وتعطي سجلات Java (JEP 395) حاملات بيانات غير قابلة للتغيير سطحيًا.
- مجموعات Clojure وScala القياسية دائمة وغير قابلة للتغيير افتراضيًا.
- يتطلب Redux أن تعيد المخفِّضات كائنات حالة جديدة بدلًا من تغيير الموجودة، ويتيح لك Immer كتابة شيفرة بأسلوب التغيير تنتج حالة جديدة غير قابلة للتغيير.
- مخزن كائنات Git معنون بالمحتوى وغير قابل للتغيير: لا تتغير الإيداعات والأشجار والكتل أبدًا بعد كتابتها.

## أنماط ذات صلة

- [كائن القيمة](../كائن-القيمة/): غير قابل للتغيير ويُقارن بمحتوياته؛ والكائن غير القابل للتغيير هو الخاصية الأوسع التي تعتمد عليها كائنات القيمة.
- [بيانات الصنف الخاصة](../بيانات-الصنف-الخاصة/): تجمّد فقط بعض سمات صنف قابل للتغيير فيما عدا ذلك.
- [النسخ عند الكتابة](../النسخ-عند-الكتابة/): تقنية تطبيق تجعل النسخ رخيصًا حتى تحدث كتابة، وكثيرًا ما تُستخدم خلف واجهات برمجية تبدو غير قابلة للتغيير.
- [الباني](../الباني/): مساعد قابل للتغيير لتجميع كائن غير قابل للتغيير خطوة بخطوة.
- [الدالة النقية](../الدالة-النقية/): الدوال التي لا تغيّر مدخلاتها ولا تعتمد على حالة قابلة للتغيير تتوافق طبيعيًا مع الكائنات غير القابلة للتغيير.
- [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/) و[الحالة المشتركة القابلة للتغيير](../الحالة-المشتركة-القابلة-للتغيير/): الرائحة والنمط المضاد اللذان يزيلهما هذا النمط.
- [تحويل المرجع إلى قيمة](../تحويل-المرجع-إلى-قيمة/): إعادة الهيكلة التي تحوّل مرجعًا مشتركًا قابلًا للتغيير إلى قيمة غير قابلة للتغيير.

## المراجع وقراءات إضافية

- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 17، «Minimize mutability».
- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006. يتناول الفصل الثالث عدم القابلية للتغيير والنشر الآمن.
- Chris Okasaki، *Purely Functional Data Structures*، Cambridge University Press، 1998.
- Martin Fowler، «Value Object»، 2016. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. انظر كائنات القيمة.
- OpenJDK، «JEP 395: Records». <https://openjdk.org/jeps/395>
- MDN Web Docs، «Object.freeze()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- توثيق Immer. <https://immerjs.github.io/immer/>
- ويكيبيديا، «Immutable object». <https://en.wikipedia.org/wiki/Immutable_object>
