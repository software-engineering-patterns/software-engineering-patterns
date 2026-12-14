---
title: سلاسل الرسائل
slug: سلاسل-الرسائل
category: code-smells
kind: code-smell
summary: كود يمد يده عبر سلسلة من الكائنات (a.b().c().d()) ليحصل على ما يحتاجه، رابطًا نفسه بشكل كل كائن على طول الطريق.
aliases:
  - سلاسل الرسائل
  - حطام القطار
  - Message Chains
  - Train Wreck
tags:
  - refactoring
  - coupling
  - object-oriented-design
  - encapsulation
related:
  - قانون-ديميتر
  - إخفاء-المفوَّض
  - الرجل-الوسيط
  - حسد-الميزات
  - أخبر-ولا-تسأل
  - نقل-دالة
  - الواجهة-الانسيابية
  - التداول-من-الداخل
---
# سلاسل الرسائل

## ملخص

تظهر سلسلة الرسائل حين يطلب عميل من كائن كائنًا آخر، ويطلب من ذلك ثالثًا، وهكذا، قبل أن يفعل أخيرًا شيئًا مفيدًا: `invoice.customer.account.billingProfile.address.countryCode`. يعتمد العميل الآن على كل حلقة في مسار التنقل، فأي تغيير في كيفية ارتباط تلك الكائنات يكسره. سمّى Martin Fowler وKent Beck الرائحة في *Refactoring*؛ ويسمي Robert C. Martin الشكل نفسه «حطام القطار». والإصلاح التوقف عن التنقل وبدلًا من ذلك سؤال كائن قريب عما تحتاجه، عادةً بنقل السلوك أقرب إلى البيانات.

## أسماء أخرى

حطام القطار (Train Wreck)، من الطريقة التي تبدو بها سلسلة طويلة من الاستدعاءات المتصلة بالنقاط مثل صف من عربات سكة حديد مقترنة.

## الأعراض

- تعبيرات بثلاث خطوات تنقل أو أكثر عبر أنواع مختلفة من الكائنات: `order.getCustomer().getAccount().getManager().getEmail()`.
- المسار الطويل نفسه مكررًا في عدة أماكن، كثيرًا بتنويعات طفيفة.
- متغيرات مؤقتة توجد فقط لحمل حلقة وسيطة (`const account = customer.account; const profile = account.billingProfile;`).
- سلاسل من [التسلسل الاختياري](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Optional_chaining) (`a?.b?.c?.d`) حيث لا يستطيع أحد شرح أي الحلقات قد تكون مفقودة فعلًا.
- إعدادات اختبار تبني رسم كائنات كاملًا فقط حتى يمشي الكود قيد الاختبار إلى قيمة واحدة في النهاية.
- تغيير صغير في البنية الداخلية لصنف واحد ينتج أخطاء ترجمة في وحدات بعيدة.

## لماذا يضر

**يربط العميل بالمسار كله.** يعتمد العميل على أن لـ`Invoice` `customer`، وأن لـ`Customer` `account`، وأن لـ`Account` `billingProfile`، وهكذا. وهذه عدة علاقات [اقتران](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) حيث تكفي واحدة. وحين يقرر العمل أن ملفات الفوترة تنتمي إلى العميل لا إلى الحساب، يجب أن تتغير كل سلسلة. وهذه المشكلة التي يعالجها [قانون ديميتر](../قانون-ديميتر/): ينبغي أن تتحدث الطريقة إلى متعاونيها المباشرين، لا إلى غرباء وصلت إليهم عبرهم.

**يضع السلوك في المكان الخطأ.** تنتهي السلسلة عادةً بقرار بشأن بيانات الكائن الأخير: هل العميل مسجل في ضريبة القيمة المضافة، وأي معدل ضريبة ينطبق، وأي لافتة توضع على الظرف. وذلك المنطق ينتمي مع البيانات. وتركه في العميل شكل من [حسد الميزات](../حسد-الميزات/)، ونسخ السلسلة إلى عميل ثانٍ يكرر المنطق.

**يجعل الاختبارات مكلفة.** لاختبار دالة تمشي أربع حلقات، تبني أو تحاكي أربعة كائنات. وكائنات المحاكاة التي تعيد كائنات محاكاة علامة قوية على أن التصميم يسأل الكائنات الخطأ.

**ينشر معالجة القيم الفارغة.** كل حلقة قد تكون غائبة. فإما يفحص كل عميل كل خطوة، أو تنهار السلسلة عند نقطة غير متوقعة. ويجعل التسلسل الاختياري الانهيار أهدأ، لكنه يحوّل سؤالًا بنيويًا إلى قيم `undefined` صامتة.

## الأسباب

- **تصميم كائنات متمركز حول البيانات.** تكشف الأصناف حقولها ومتعاونيها، ويعيش السلوك في خدمات تسحب البيانات. فتصبح الكائنات رسمًا يُعبر بدلًا من متعاونين يُسألون، كثيرًا بجانب [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/).
- **الراحة تحت ضغط الوقت.** القيمة قابلة للوصول، وكتابة سلسلة أسرع من إيجاد المسكن الصحيح للمنطق.
- **تنقل الربط الكائني العلائقي (ORM).** تجعل رسوم الكيانات التي يحمّلها ORM التنقل العميق يبدو طبيعيًا، ويخفي التحميل الكسول أن كل نقطة قد تكون استعلام قاعدة بيانات.
- **النمو العضوي.** أُضيفت كل حلقة بشكل معقول في وقتها؛ ولم يلاحظ أحد أن المسار يطول.

## مثال

تحسب وحدة فوترة ضريبة القيمة المضافة (VAT) وتطبع ترويسة بريدية. وتمشي الدالتان كلتاهما المسار نفسه عبر أربعة كائنات.

```typescript
class Address {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly countryCode: string,
  ) {}
}

class BillingProfile {
  constructor(
    readonly address: Address,
    readonly vatId: string | null,
  ) {}
}

class Account {
  constructor(
    readonly id: string,
    readonly billingProfile: BillingProfile,
  ) {}
}

class Customer {
  constructor(
    readonly name: string,
    readonly account: Account,
  ) {}
}

class Invoice {
  constructor(
    readonly number: string,
    readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}
}

const VAT_RATES = new Map<string, number>([
  ["DE", 0.19],
  ["FR", 0.2],
  ["NL", 0.21],
]);

function vatCents(invoice: Invoice, sellerCountry: string): number {
  const country = invoice.customer.account.billingProfile.address.countryCode;
  const registered = invoice.customer.account.billingProfile.vatId !== null;
  const reverseCharge = registered && country !== sellerCountry;
  const rate = reverseCharge ? 0 : (VAT_RATES.get(country) ?? 0);
  return Math.round(invoice.subtotalCents * rate);
}

function mailingHeader(invoice: Invoice): string {
  const address = invoice.customer.account.billingProfile.address;
  return [invoice.customer.name, address.street, `${address.city}, ${address.countryCode}`].join("\n");
}
```

تعرف الدالتان كلتاهما أن للعميل حسابًا وأن للحساب ملف فوترة. ولا تهتم أيٌّ منهما بالحسابات. وقاعدة الضريبة (عملاء الأعمال في الخارج يُطبَّق عليهم الاحتساب العكسي) تعيش في دالة حرة بعيدة عن البيانات التي تقرؤها.

نصيحة Fowler لهذه الرائحة النظر إلى ما تُستخدم فيه نهاية السلسلة، ثم استخدام [استخراج دالة](../استخراج-دالة/) على ذلك الكود و[نقل دالة](../نقل-دالة/) لدفعه إلى أسفل السلسلة. وحيث يظل العميل يحتاج عبور حلقة واحدة، يزيل [إخفاء المفوَّض](../إخفاء-المفوَّض/) الخطوة التي لا ينبغي أن يعرفها.

```typescript
class BillingProfile {
  constructor(
    private readonly address: Address,
    private readonly vatId: string | null,
  ) {}

  vatRate(sellerCountry: string): number {
    const reverseCharge = this.vatId !== null && this.address.countryCode !== sellerCountry;
    return reverseCharge ? 0 : (VAT_RATES.get(this.address.countryCode) ?? 0);
  }

  mailingLines(): string[] {
    return [this.address.street, `${this.address.city}, ${this.address.countryCode}`];
  }
}

class Account {
  constructor(
    readonly id: string,
    readonly billingProfile: BillingProfile,
  ) {}
}

class Customer {
  constructor(
    readonly name: string,
    private readonly account: Account,
  ) {}

  // Hide Delegate: callers no longer need to know accounts exist.
  get billingProfile(): BillingProfile {
    return this.account.billingProfile;
  }
}

class Invoice {
  constructor(
    readonly number: string,
    private readonly customer: Customer,
    readonly subtotalCents: number,
  ) {}

  vatCents(sellerCountry: string): number {
    return Math.round(this.subtotalCents * this.customer.billingProfile.vatRate(sellerCountry));
  }

  mailingHeader(): string {
    return [this.customer.name, ...this.customer.billingProfile.mailingLines()].join("\n");
  }
}

// Usage
const customer = new Customer(
  "Brightwater GmbH",
  new Account("acc-381", new BillingProfile(new Address("Hafenstrasse 12", "Hamburg", "DE"), "DE811907980")),
);
const invoice = new Invoice("INV-2026-0412", customer, 125_000);

console.log(invoice.mailingHeader());
console.log(`VAT: ${invoice.vatCents("NL") / 100}`); // reverse-charged: 0
```

تقع قاعدة الضريبة الآن بجانب البيانات التي تقرؤها، و`Account` غير مرئي لكود الفوترة، وإن انتقلت ملفات الفوترة لاحقًا من الحسابات إلى العملاء، فلا يتغير إلا `Customer.billingProfile`. ولاحظ أن `Invoice` ما زال يكتب `this.customer.billingProfile.vatRate(...)`. وهذا لا بأس به: كل خطوة تذهب إلى متعاون مباشر وتسأل سؤالًا ذا معنى تجاري. وعدّ النقاط استدلال، لا القاعدة.

## عمليات إعادة الهيكلة المفيدة

- [إخفاء المفوَّض](../إخفاء-المفوَّض/): أضف طريقة على أول كائن في السلسلة حتى لا يحتاج العملاء معرفة التالي.
- [استخراج دالة](../استخراج-دالة/) ثم [نقل دالة](../نقل-دالة/): استخرج ما يفعله العميل بنهاية السلسلة وانقله إلى الكائن الذي يملك البيانات. وهذا عادةً أفضل من إخفاء كل مفوَّض، لأنه ينقل السلوك بدلًا من إضافة طرق تمرير.
- [نقل حقل](../نقل-حقل/): حين توجد سلسلة لأن البيانات تعيش على الكائن الخطأ، انقل البيانات.
- [استبدال الاستعلام بمعامل](../استبدال-الاستعلام-بمعامل/): حين تتنقل دالة من كائن فقط لتصل إلى قيمة واحدة، مرّر تلك القيمة بدلًا من ذلك.

## متى تستخدمه

تحمّل سلسلة معقول حين:

- تكون السلسلة [الواجهة الانسيابية](../الواجهة-الانسيابية/) أو بانيًا يعيد الكائن نفسه (أو النوع نفسه من الكائنات) في كل خطوة: `query.where(...).orderBy(...).limit(10)`. وهذا ليس تنقلًا عبر غرباء.
- تكون خط أنابيب مجموعات على قيم (`orders.filter(...).map(...)`). كل خطوة تعيد قيمة جديدة من نوع معروف ومستقر، فلا بنية مخفية للاعتماد عليها.
- تتنقل في بيانات بسيطة عند حد، مثل استجابة JSON محللة أو كائن إعداد شكله معرّف بمخطط خارجي لا تتحكم فيه. واربطه مرة واحدة بأنواعك قرب الحافة.
- يكون المسار جزءًا من نموذج مجال منشور ومستقر يعامله الفريق كله عقدًا، وتظهر السلسلة مرة واحدة.
- يكون كود اختبار يؤكد على نتيجة متداخلة بعمق، حيث يتفوق الوضوح على اللاتوجيه المباشر.

## متى لا تستخدمه

أصلح السلسلة بدلًا من تحمّلها حين:

- يظهر المسار نفسه في عدة عملاء، أو سبب تغيير في صنف وسيط بالفعل تعديلات متموجة.
- يتخذ العميل قرار عمل باستخدام بيانات في نهاية السلسلة؛ وذلك القرار ينتمي مع البيانات.
- تحتاج الاختبارات كائنات محاكاة تعيد كائنات محاكاة لتمرين الكود.
- قد تكون الحلقات مفقودة، ويعالج كل عميل الغياب بشكل مختلف.
- إصلاحها بإخفاء كل خطوة سيحوّل الكائن الأول إلى [الرجل الوسيط](../الرجل-الوسيط/)؛ وفي تلك الحالة انقل السلوك بدلًا من ذلك.

## أنماط ذات صلة

- [قانون ديميتر](../قانون-ديميتر/): المبدأ الذي تنتهكه سلاسل الرسائل؛ تحدث فقط إلى متعاونيك المباشرين.
- [إخفاء المفوَّض](../إخفاء-المفوَّض/): عملية إعادة الهيكلة التي تقصّر سلسلة بإضافة طريقة تمرير.
- [الرجل الوسيط](../الرجل-الوسيط/): الرائحة المعاكسة. الإفراط في تطبيق إخفاء المفوَّض ينتج صنفًا لا يفعل إلا التمرير؛ وإزالة الرجل الوسيط عملية إعادة الهيكلة العكسية. والتصميم الجيد يقع بين الاثنين.
- [حسد الميزات](../حسد-الميزات/): سلسلة تنتهي بحساب كثيرًا ما تكون دالة تحسد الكائن الأخير في السلسلة.
- [أخبر ولا تسأل](../أخبر-ولا-تسأل/): اطلب من الكائنات فعل أشياء بدلًا من سحب بياناتها، ما يزيل معظم السلاسل.
- [التداول من الداخل](../التداول-من-الداخل/): وحدات تعرف الكثير جدًا عن دواخل بعضها؛ والسلاسل الطويلة طريقة يتسرب بها ذلك العلم.
- [الواجهة الانسيابية](../الواجهة-الانسيابية/): أسلوب تسلسل مقصود ليس هذه الرائحة، لأنه لا يتنقل عبر كائنات مختلفة.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code» (مع Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Hide Delegate»، كتالوج Refactoring. <https://refactoring.com/catalog/hideDelegate.html>
- Karl Lieberherr وIan Holland وArthur Riel، «Object-Oriented Programming: An Objective Sense of Style»، وقائع OOPSLA '88، ACM، 1988. الورقة التي قدمت قانون ديميتر.
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008، الفصل 6، «Objects and Data Structures»، الذي يناقش حطام القطار.
- David Thomas وAndrew Hunt، *The Pragmatic Programmer*، طبعة الذكرى العشرين، Addison-Wesley، 2019. يغطي نقاشه لفك الاقتران حطام القطار وقانون ديميتر.
- Sandi Metz، *Practical Object-Oriented Design in Ruby*، Addison-Wesley، 2012، الفصل 4، «Creating Flexible Interfaces»، عن قانون ديميتر.
- Martin Fowler، «TellDontAsk»، martinfowler.com. <https://martinfowler.com/bliki/TellDontAsk.html>
- Wikipedia، «Law of Demeter». <https://en.wikipedia.org/wiki/Law_of_Demeter>
- Wikipedia، «Method chaining». <https://en.wikipedia.org/wiki/Method_chaining>
