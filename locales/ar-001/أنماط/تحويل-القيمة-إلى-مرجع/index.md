---
title: تحويل القيمة إلى مرجع
slug: تحويل-القيمة-إلى-مرجع
category: refactorings
kind: refactoring
summary: حين تمثل نسخ كثيرة من كائن بيانات حقًا شيئًا واحدًا في العالم الحقيقي، استبدل بالنسخ مراجع إلى نسخة مشتركة واحدة تُحصل من مستودع.
aliases:
  - تحويل القيمة إلى مرجع
  - Change Value to Reference
tags:
  - refactoring
  - identity
  - data
  - repository
related:
  - تحويل-المرجع-إلى-قيمة
  - الكيان
  - المستودع
  - خريطة-الهوية
  - كائن-القيمة
  - السجل
  - وزن-الذبابة
  - البيانات-العامة
---
# تحويل القيمة إلى مرجع

## ملخص

يستبدل تحويل القيمة إلى مرجع بعدة نسخ من الكائن المنطقي نفسه نسخةً مشتركة واحدة. بدلًا من أن يبني كل طلب كائن `Customer` خاصًا به من بيانات العميل، يطلب كل طلب من مستودع «العميل C-17» ويحصل على الكائن نفسه. ويكون تحديث ذلك العميل حينها مرئيًا في كل مكان يُستخدم فيه، لأنه لا يوجد منه إلا واحد. وهذا عكس [تحويل المرجع إلى قيمة](../تحويل-المرجع-إلى-قيمة/)، ويصف Martin Fowler كليهما في فصل تنظيم البيانات في *Refactoring*.

## الدافع

كثيرًا ما تحتوي بنية بيانات عدة سجلات تشير إلى الشيء المنطقي نفسه. عشرة طلبات قدّمها العميل نفسه يحمل كلٌّ منها بيانات العميل. ويمكنك تمثيل ذلك العميل بطريقتين. يمكن أن يحمل كل طلب نسخته الخاصة، بوصفها قيمة. أو يمكن أن يشير كل طلب إلى كائن عميل واحد مشترك، بوصفه مرجعًا.

النسخ مقبولة تمامًا ما دامت البيانات لا تتغير أبدًا، أو لا تحتاج التغييرات أبدًا إلى الانتشار. ولحظة تحتاج تحديث البيانات المشتركة، تتحول النسخ إلى مشكلة اتساق. عليك إيجاد كل نسخة وتحديث كلٍّ منها، وإن فوّتّ واحدة، تختلف أجزاء مختلفة من البرنامج بشأن العميل نفسه. يقول أحد الطلبات إن العميل في المستوى الذهبي بشحن مجاني؛ ويقول طلب آخر من العميل نفسه، حُمّل عبر مسار كود مختلف، إنه ما زال برونزيًا.

قاعدة Fowler التقريبية التحول إلى مرجع حين تحتاج تحديث بيانات مشتركة وتصبح النسخ عبئًا. ووراء تلك القاعدة سؤال نمذجة: هل لهذا الكائن [هوية](https://en.wikipedia.org/wiki/Identity_(object-oriented_programming))؟ العميل بمعرّف، والحساب، والمنتج في كتالوج، وموقع المستودع توجد مستقلة عن الطلبات التي تذكرها. وبمصطلحات [التصميم الموجه بالمجال](https://en.wikipedia.org/wiki/Domain-driven_design) هو [كيان](../الكيان/)، وينبغي أن يمثله الكود بكائن واحد لكل هوية.

إشارات نموذجية:

- كائنات تُبنى من بيانات المصدر نفسها في عدة أماكن، ينتهي كلٌّ منها نسخة منفصلة بالمعرّف نفسه.
- كود تحديث يمر على مجموعة باحثًا عن «كل نسخة من العميل C-17» لتغييرها جميعًا.
- علل تُظهر فيها شاشتان أو تقريران سمات مختلفة للشيء نفسه.
- مقارنات بالمعرّف (`a.id === b.id`) في كل مكان، لأن مقارنة الهوية (`a === b`) ستعطي الجواب الخاطئ.
- ضغط على الذاكرة من آلاف النسخ المتطابقة لكائن كبير، مع أن ذلك وحده كثيرًا ما يُحل أفضل بـ[وزن الذبابة](../وزن-الذبابة/).

## الخطوات

1. **أنشئ [مستودعًا](../المستودع/) لنسخ الكائن ذي الصلة، إن لم يوجد واحد أصلًا.** في أبسط أشكاله هذا خريطة في الذاكرة من المعرّف إلى النسخة، مع طريقة لتسجيل نسخة وطريقة للبحث عن واحدة. وقرر كيف يُوصل إليه: يُمرر اعتمادًا (المفضّل) أو مفردًا على مستوى الوحدة.
2. **تأكد من أن لمُنشئ الكائن المضيف طريقة للبحث عن النسخة الصحيحة.** يعرف المضيف عادةً أصلًا معرّف الكائن ذي الصلة، فيمكنه سؤال المستودع بدلًا من إنشاء واحد جديد.
3. **غيّر مُنشئات الكائن المضيف لتستخدم المستودع للحصول على الكائن ذي الصلة.** وشغّل الاختبارات بعد كل تغيير.
4. **حمّل النسخ المشتركة أو سجّلها قبل إنشاء المضيفات،** أو اجعل المستودع ينشئها عند أول طلب. واجعل تلك السياسة صريحة؛ فالإنشاء الصامت قد يخفي أخطاء كتابة في المعرّفات.
5. **استبدل حلقات التحديث** التي غيّرت كل نسخة بتحديث واحد للنسخة المشتركة. وشغّل الاختبارات وأودع.

الخطوة التي يتخطاها الناس تقرير مدة حياة المستودع. الخريطة في الذاكرة التي لا تُفرغ أبدًا تحتفظ بكل نسخة إلى الأبد، وهذا تسرب ذاكرة في خادم طويل التشغيل. حدّد نطاق المستودع بطلب، أو مهمة دفعات، أو وحدة عمل، أو استخدم سياسة إخلاء.

## مثال

تحمّل خدمة فوترة اشتراكات دفعة فواتير من تصدير JSON. يتضمن كل سجل فاتورة معرّف العميل وبعض سمات العميل، وتبني كل `Invoice` كائن `Customer` خاصًا بها.

```typescript
interface InvoiceRecord {
  invoiceId: string;
  amountCents: number;
  customer: { id: string; name: string; discountRate: number };
}

export class Customer {
  constructor(
    readonly id: string,
    readonly name: string,
    public discountRate: number,
  ) {}
}

export class Invoice {
  readonly customer: Customer;

  constructor(readonly id: string, private readonly amountCents: number, customerData: InvoiceRecord["customer"]) {
    this.customer = new Customer(customerData.id, customerData.name, customerData.discountRate);
  }

  get dueCents(): number {
    return Math.round(this.amountCents * (1 - this.customer.discountRate));
  }
}

// Usage
const records: InvoiceRecord[] = [
  { invoiceId: "INV-1", amountCents: 10_000, customer: { id: "C-17", name: "Northwind", discountRate: 0.05 } },
  { invoiceId: "INV-2", amountCents: 25_000, customer: { id: "C-17", name: "Northwind", discountRate: 0.05 } },
  { invoiceId: "INV-3", amountCents: 8_000, customer: { id: "C-42", name: "Contoso", discountRate: 0 } },
];
const invoices = records.map((r) => new Invoice(r.invoiceId, r.amountCents, r.customer));

// Account manager grants Northwind a 10% discount for this billing run.
invoices[0].customer.discountRate = 0.1;

console.log(invoices.map((i) => i.dueCents)); // [9000, 23750, 8000]: INV-2 missed the change
```

تحمل فاتورتا Northwind كائني `Customer` متمايزين. وتحديث الخصم عبر أحدهما يترك الآخر قديمًا. و«الإصلاح» الواضح المرور على كل الفواتير وتحديث كل عميل بالمعرّف `C-17`، وهذا ينجح حتى يضيف أحدهم مكانًا ثالثًا يحمل العملاء.

**الخطوة 1: أنشئ مستودعًا.** أبقه صغيرًا وصريحًا، ومرّره بدلًا من جعله عامًا، حتى تستطيع الاختبارات إنشاء واحد جديد.

```typescript
export class CustomerRepository {
  private readonly byId = new Map<string, Customer>();

  register(customer: Customer): Customer {
    const existing = this.byId.get(customer.id);
    if (existing) return existing;
    this.byId.set(customer.id, customer);
    return customer;
  }

  find(id: string): Customer {
    const customer = this.byId.get(id);
    if (!customer) throw new Error(`Unknown customer ${id}`);
    return customer;
  }
}
```

**الخطوتان 2 و3: اجعل الفاتورة تبحث عن عميلها.** تتلقى الفاتورة الآن معرّف العميل والمستودع.

```typescript
export class Invoice {
  readonly customer: Customer;

  constructor(
    readonly id: string,
    private readonly amountCents: number,
    customerId: string,
    customers: CustomerRepository,
  ) {
    this.customer = customers.find(customerId);
  }

  get dueCents(): number {
    return Math.round(this.amountCents * (1 - this.customer.discountRate));
  }
}
```

**الخطوة 4: سجّل العملاء قبل بناء الفواتير.** يفعل المحمّل هذا مرة لكل عميل متمايز. وإن اختلف سجلان بشأن سمات العميل نفسه، فهذا المكان لاكتشاف ذلك، بدلًا من ترك الاختلاف يتسرب إلى النموذج.

```typescript
export function loadInvoices(records: readonly InvoiceRecord[], customers: CustomerRepository): Invoice[] {
  for (const { customer: c } of records) {
    const registered = customers.register(new Customer(c.id, c.name, c.discountRate));
    if (registered.discountRate !== c.discountRate) {
      throw new Error(`Conflicting discount rates for customer ${c.id}`);
    }
  }
  return records.map((r) => new Invoice(r.invoiceId, r.amountCents, r.customer.id, customers));
}

// Usage
const customers = new CustomerRepository();
const invoices = loadInvoices(records, customers);

customers.find("C-17").discountRate = 0.1;

console.log(invoices.map((i) => i.dueCents)); // [9000, 22500, 8000]
console.log(invoices[0].customer === invoices[1].customer); // true
```

**الخطوة 5: أزل حلقات التحديث.** أي كود كان يمشي على الفواتير لتحديث كل نسخة من عميل يُجري الآن تغييرًا واحدًا عبر المستودع.

هناك بديل أخف يستحق المعرفة. بدلًا من حمل كائن `Customer`، يمكن أن تحمل الفاتورة `customerId` فقط وتبحث عن العميل كلما احتاجت واحدًا. وهذا يتجنب سؤال متى حُمّلت النسخة المشتركة، على حساب تمرير المستودع إلى كل دالة تحتاج بيانات العميل. وحمل المرجع، كما أعلاه، أبسط حين تكون الدفعة قصيرة العمر ومحمّلة دفعة واحدة.

## متى تستخدمه

- **حين تمثل عدة نسخ الشيء نفسه في العالم الحقيقي وتحتاج تحديثه.** ينبغي أن يحدث التحديث مرة ويُرى في كل مكان.
- **حين يكون للكائن هوية في المجال،** مثل رقم عميل، أو معرّف حساب، أو SKU، ولا ينبغي أبدًا أن تختلف نسختان بالهوية نفسها.
- **حين تكتب حلقات تحديث تطارد كل نسخة** من كائن بالمعرّف لإبقائها متزامنة.
- **حين تُظهر التقارير أو الشاشات بيانات غير متسقة** للكيان نفسه لأن مسارات كود مختلفة بنت نسخها الخاصة.
- **حين تهدر نسخ كثيرة كبيرة متطابقة الذاكرة** والكائنات قابلة للتغيير، فلا يكون [وزن الذبابة](../وزن-الذبابة/) من القيم غير القابلة للتغيير خيارًا.

## متى لا تستخدمه

- **حين يكون الكائن وصفًا، لا شيئًا.** المبالغ المالية، والعناوين الملتقطة على طلب، ونطاقات التواريخ، والقياسات ينبغي أن تكون قيمًا. ومشاركتها مراجعَ تعيد علل الاسم المستعار. انظر [تحويل المرجع إلى قيمة](../تحويل-المرجع-إلى-قيمة/) و[كائن القيمة](../كائن-القيمة/).
- **حين تحتاج لقطة.** ينبغي عادةً أن تسجّل الفاتورة نسبة الخصم التي انطبقت حين صدرت، لا رابطًا حيًا لأي نسبة اليوم. انسخ السمات ذات الصلة إلى الفاتورة قيمًا بدلًا من ذلك.
- **حين تعبر النسخ حد عملية أو خدمة.** لكل من خدمتين نسختها الخاصة من بيانات العميل بالتصميم. والمراجع المشتركة لا توجد عبر شبكة؛ استخدم الأحداث، أو خدمة مرجعية، أو تخزينًا مؤقتًا بإبطال صريح بدلًا من ذلك.
- **حين سيصبح المستودع [بيانات عامة](../البيانات-العامة/) خفية.** خريطة على مستوى الوحدة يستطيع أي كود الوصول إليها وتعديلها مشكلة جديدة. وإن لم تستطع تمرير المستودع صراحة أو تحديد نطاق مدة حياته، ففكّر مرتين.
- **حين تكون البيانات غير قابلة للتغيير.** إن لم يحدّث أحد العميل أبدًا أثناء تشغيل البرنامج، فلا يمكن أن تختلف النسخ، ولا تشتري لك النسخة المشتركة إلا القليل عدا الذاكرة.

## إعادة الهيكلة العكسية

[تحويل المرجع إلى قيمة](../تحويل-المرجع-إلى-قيمة/) هو العكس. استخدمه حين يتبيّن أن الكائن المشترك بيانات بسيطة بلا هوية ذات معنى، وأن المشاركة تسبب آثارًا جانبية مفاجئة بدلًا من انتشار مفيد.

## أنماط ذات صلة

- [تحويل المرجع إلى قيمة](../تحويل-المرجع-إلى-قيمة/): عملية إعادة الهيكلة العكسية، نحو القيم غير القابلة للتغيير.
- [الكيان](../الكيان/): مفهوم المجال الذي يبرر المرجع؛ كائن يُعرّف بهويته.
- [المستودع](../المستودع/): الكائن الشبيه بالمجموعة الذي يوزع النسخ المشتركة.
- [خريطة الهوية](../خريطة-الهوية/): نمط طبقة التخزين الدائم الذي يضمن كائنًا واحدًا في الذاكرة لكل صف قاعدة بيانات، وهو عملية إعادة الهيكلة هذه مطبقة داخل طبقة الوصول إلى البيانات.
- [كائن القيمة](../كائن-القيمة/): ما ينبغي أن يبقاه الكائن إن لم تكن له هوية.
- [السجل](../السجل/): كائن معروف لإيجاد الخدمات أو النسخ المشتركة؛ مفيد، لكن احذر أن يصبح حالة عامة.
- [وزن الذبابة](../وزن-الذبابة/): يشارك النسخ غير القابلة للتغيير لتوفير الذاكرة، هدف مختلف عن مشاركة الحالة القابلة للتغيير من أجل الاتساق.
- [البيانات العامة](../البيانات-العامة/): الرائحة التي قد يُدخلها مستودع متهاون على مستوى التطبيق.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يغطي الفصل 9، «Organizing Data»، تحويل القيمة إلى مرجع وعكسه. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Change Value to Reference»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/changeValueToReference.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. Identity Map وRepository. <https://martinfowler.com/eaaCatalog/identityMap.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. الفصل 5 عن الكيانات وكائنات القيمة، والفصل 6 عن المستودعات. <https://www.domainlanguage.com/ddd/>
- Martin Fowler، «EvansClassification»، مدونة martinfowler.com bliki. ملخص قصير للكيانات والقيم والخدمات. <https://martinfowler.com/bliki/EvansClassification.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمط Flyweight.
- Wikipedia، «Identity (object-oriented programming)». <https://en.wikipedia.org/wiki/Identity_(object-oriented_programming)>
- Wikipedia، «Identity map pattern». <https://en.wikipedia.org/wiki/Identity_map_pattern>
