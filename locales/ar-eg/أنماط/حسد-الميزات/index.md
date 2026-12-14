---
title: حسد الميزات
slug: حسد-الميزات
category: code-smells
kind: code-smell
summary: دالة تقضي وقتًا مع بيانات وحدة أخرى أكثر مما تقضيه مع بياناتها، فهي على الأرجح تعيش في المكان الخطأ.
aliases:
  - حسد الميزات
  - Feature Envy
tags:
  - refactoring
  - coupling
  - encapsulation
  - object-oriented-design
related:
  - نقل-دالة
  - صنف-البيانات
  - نموذج-النطاق-الهزيل
  - أخبر-ولا-تسأل
  - خبير-المعلومات
  - التداول-من-الداخل
  - سلاسل-الرسائل
  - قانون-ديميتر
---
# حسد الميزات

## ملخص

حسد الميزات رائحة دالة مهتمة بوحدة أخرى أكثر من الوحدة التي تعيش فيها. تقرأ خمسة حقول من كائن آخر، وتستدعي ثلاثًا من دوال قراءته، وتحسب منها نتيجة، وبالكاد تلمس صنفها. فالدالة تريد العيش مع البيانات التي تستخدمها. والعلاج المعتاد بسيط: انقلها إلى هناك، أو استخرج الجزء الحاسد وانقله.

## الأعراض

- تستدعي طريقة دوال القراءة على كائن آخر واحد أكثر بكثير مما تستخدم `this`. وتهيمن أسطر مثل `item.onHand - item.reserved` و`item.supplier.leadTimeDays` على الجسم.
- يمكن أن تكون الطريقة ساكنة، أو دالة حرة، دون تغيير سطر، لأنها لا تقرأ حقولها أبدًا.
- يظهر الحساب نفسه على بيانات كائن آخر في عدة مستدعين، كلٌّ مختلف قليلًا، لأن الكائن المالك لم يقدمه أبدًا.
- الصنف الآخر ليس أكثر من حقول بدوال قراءة وتعيين، بينما المنطق حول تلك الحقول منتشر عبر الخدمات والمتحكمات. وذلك الصنف [صنف البيانات](../صنف-البيانات/)، وحسد الميزات رفيقه الطبيعي.
- حين يغيّر الصنف الآخر حقلًا، عليك تحديث طرق في أصناف ينبغي ألا تهتم.
- تبني اختبارات الطريقة نسخة متقنة من الصنف الآخر ولا شيء تقريبًا من الصنف قيد الاختبار.

تستطيع الأدوات قياس هذا. تحسب أدوات بحثية مثل JDeodorant، لكل طريقة، كم عضوًا من كل صنف تصل إليه وتقترح Move Method حين يفوز صنف أجنبي. وتستطيع تطبيق العد نفسه بالعين.

## لماذا يضر

مغزى الوحدة إبقاء البيانات والسلوك الذي يعتمد عليها معًا، خلف حد، حتى لا يتموج تغيير في مكان إلى أماكن أخرى. وحسد الميزات يكسر ذلك الحد.

- **ينشر معرفة الداخل.** تعرف الطريقة الحاسدة كيف هو كائن آخر مبني: أي الحقول موجودة، وكيف تتركب، وما معناها. وكل طريقة كهذه مكان آخر للتحديث حين تتغير تلك البنية، ما يقود مباشرة إلى [جراحة البندقية](../جراحة-البندقية/).
- **يكرر المنطق.** حين لا يقدم المالك «الكمية المتاحة» عمليةً، يحسبها كل عميل، وتنجرف النسخ. واحد يطرح المخزون المحجوز، وآخر ينسى.
- **يُضعف [التغليف](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)).** لدعم العملاء الحاسدين، يضطر المالك لكشف دوال قراءة لكل شيء، فلا يستطيع فرض الثوابت أو تغيير التمثيل بحرية.
- **يخفي المجال.** «هل يحتاج هذا العنصر إعادة طلب؟» سؤال عن العنصر. وحين تعيش الإجابة في `ReorderService`، لا يستطيع قارئ `StockItem` رؤية ما يستطيع العنصر فعله.
- **يضر الاختبار.** لا يمكن اختبار القاعدة إلا عبر الخدمة التي تحملها، كثيرًا مع متعاونين إضافيين موصولين، بدلًا من بناء عنصر مخزون وسؤاله.

والاستدلال المرشد مبدأ GRASP [خبير المعلومات](../خبير-المعلومات/): أسند مسؤولية إلى الصنف الذي يملك المعلومات اللازمة لإنجازها. وصياغة ألطف [أخبر ولا تسأل](../أخبر-ولا-تسأل/): بدلًا من سؤال كائن عن بياناته والقرار نيابة عنه، أخبره بما تحتاج ودعه يقرر.

## الأسباب

- **عادات إجرائية في قاعدة كود كائنية التوجه.** تعيش البيانات في سجلات بسيطة، ويعيش المنطق في الخدمات، وكل خدمة تمد يدها إلى السجلات. وهذا [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/) على نطاق واسع.
- **كود مكتوب من وجهة نظر المستدعي.** حين تنفذ ميزة في متحكم أو خدمة، أسرع طريق قراءة أي حقول تحتاجها هناك. ولا أحد يتوقف ليسأل سلوك من هذا.
- **حدود الملكية.** لم يستطع المطور أو لم يرد تعديل الصنف الآخر، ربما لأنه ينتمي إلى فريق آخر أو كود مولَّد، فكتب المنطق على جانبه.
- **كود منقول جزئيًا.** نقلت إعادة هيكلة البيانات إلى صنف جديد لكنها تركت الطرق التي تستخدمها خلفها.
- **أطر عمل تشجع النماذج السلبية.** تعمل بعض أدوات الاستمرارية والتسلسل أفضل مع كائنات بيانات بسيطة، دافعةً المنطق إلى الخدمات افتراضيًا.

## مثال

يقرر نظام مستودع متى يعيد طلب المخزون. والقرار يُتخذ في خدمة، لكن كل ما تقرؤه تقريبًا ينتمي إلى عنصر المخزون ومورّده.

```typescript
interface Supplier {
  name: string;
  leadTimeDays: number;
  minimumOrderQuantity: number;
}

class StockItem {
  constructor(
    public sku: string,
    public onHand: number,
    public reserved: number,
    public averageDailyDemand: number,
    public safetyStockDays: number,
    public supplier: Supplier,
  ) {}
}

class ReorderService {
  constructor(private readonly purchasing: PurchaseOrderGateway) {}

  async reviewStock(items: StockItem[]): Promise<void> {
    for (const item of items) {
      // Every line below is about the item, not about the service.
      const available = item.onHand - item.reserved;
      const coverDays = item.supplier.leadTimeDays + item.safetyStockDays;
      const reorderPoint = Math.ceil(item.averageDailyDemand * coverDays);
      if (available <= reorderPoint) {
        const shortfall = reorderPoint * 2 - available;
        const quantity = Math.max(shortfall, item.supplier.minimumOrderQuantity);
        await this.purchasing.submit({ sku: item.sku, supplier: item.supplier.name, quantity });
      }
    }
  }
}

interface PurchaseOrderGateway {
  submit(order: { sku: string; supplier: string; quantity: number }): Promise<void>;
}
```

عُدّ المراجع: يقرأ جسم الحلقة ثمانية أعضاء من `item` ومورّده، ويلمس حالة الخدمة نفسها مرة واحدة بالضبط، لاستدعاء `this.purchasing`. وذلك السطر الواحد مهمة الخدمة الحقيقية: قرار تقديم طلب وإرساله. والباقي حساب للعنصر يظهر أيضًا، بأشكال مختلفة قليلًا، في لوحة معلومات المخزون وفي مهمة تنبيه انخفاض المخزون.

تستخدم إعادة الهيكلة [استخراج دالة](../استخراج-دالة/) لعزل الحسابات الحاسدة، ثم [نقل دالة](../نقل-دالة/) لوضعها على `StockItem`. وتحتفظ الخدمة بالجزء الذي هو ملكها حقًا.

```typescript
class StockItem {
  constructor(
    readonly sku: string,
    private onHand: number,
    private reserved: number,
    private readonly averageDailyDemand: number,
    private readonly safetyStockDays: number,
    readonly supplier: Supplier,
  ) {}

  get available(): number {
    return this.onHand - this.reserved;
  }

  get reorderPoint(): number {
    const coverDays = this.supplier.leadTimeDays + this.safetyStockDays;
    return Math.ceil(this.averageDailyDemand * coverDays);
  }

  needsReorder(): boolean {
    return this.available <= this.reorderPoint;
  }

  suggestedOrderQuantity(): number {
    const shortfall = this.reorderPoint * 2 - this.available;
    return Math.max(shortfall, this.supplier.minimumOrderQuantity);
  }

  reserve(quantity: number): void {
    if (quantity > this.available) throw new Error(`Only ${this.available} of ${this.sku} available`);
    this.reserved += quantity;
  }
}

class ReorderService {
  constructor(private readonly purchasing: PurchaseOrderGateway) {}

  async reviewStock(items: StockItem[]): Promise<number> {
    const due = items.filter((item) => item.needsReorder());
    for (const item of due) {
      await this.purchasing.submit({
        sku: item.sku,
        supplier: item.supplier.name,
        quantity: item.suggestedOrderQuantity(),
      });
    }
    return due.length;
  }
}

// Usage
const acme: Supplier = { name: "Acme Fasteners", leadTimeDays: 5, minimumOrderQuantity: 500 };
const bolts = new StockItem("BOLT-M8-40", 320, 60, 40, 2, acme);
console.log(bolts.available, bolts.reorderPoint, bolts.needsReorder()); // 260 280 true

declare const gateway: PurchaseOrderGateway;
const ordered = await new ReorderService(gateway).reviewStock([bolts]);
console.log(`Placed ${ordered} purchase order(s)`);
```

تحسنت عدة أشياء معًا. تستطيع لوحة معلومات المخزون ومهمة التنبيه استدعاء `item.available` و`item.needsReorder()` بدلًا من إعادة حسابهما. و`onHand` و`reserved` الآن خاصان، فتستطيع `reserve` فرض ألا تحجز أبدًا أكثر من المتاح، ثابت كان ضمانه مستحيلًا ما دامت أي خدمة تستطيع إسناد الحقول. ويمكن اختبار قاعدة إعادة الطلب وحدةً بـ`StockItem` واحد، بلا بوابة مطلوبة.

لاحظ ما لم يُنقل. تستخدم `suggestedOrderQuantity` الحد الأدنى لكمية الطلب لدى المورّد، فقد تسأل هل تحسد `Supplier`. إنها تقرأ من العنصر أكثر مما تقرأ من المورّد، فالعنصر المسكن الأفضل. وقاعدة إبهام Fowler للقرارات المنقسمة: ضع الدالة مع الوحدة التي تحمل معظم البيانات التي تستخدمها، وإن كان ذلك غير واضح، فاستخرج دوالًا أصغر حتى يكون لكلٍّ منها مسكن واضح.

## عمليات إعادة الهيكلة المفيدة

- [نقل دالة](../نقل-دالة/): العلاج الأساسي. انقل الدالة الحاسدة إلى الصنف الذي تستخدم بياناته.
- [استخراج دالة](../استخراج-دالة/): حين يكون جزء فقط من دالة حاسدًا، استخرج ذلك الجزء أولًا، ثم انقله. وهذه الحالة الأشيع عمليًا.
- [نقل حقل](../نقل-حقل/): أحيانًا تكون البيانات في المكان الخطأ لا الدالة. فإن كان حقل يُستخدم في الغالب بطرق صنف آخر، انقل الحقل بدلًا من ذلك.
- [إخفاء المفوَّض](../إخفاء-المفوَّض/): حين يمتد الحسد عبر سلسلة (`item.supplier.leadTimeDays`)، دع الكائن الأقرب يقدم الإجابة حتى يكف المستدعون عن التنقل في بنيته.
- [تغليف السجل](../تغليف-السجل/): حوّل سجل بيانات مجردًا إلى صنف أولًا، حتى يكون له مكان لوضع السلوك الذي تنقله.

## متى تستخدمه

هذه المواقف التي يكون فيها تحمّل الرائحة خيارًا معقولًا.

- تفصل عن قصد السلوك عن البيانات حتى يتنوع السلوك مستقلًا. يضع [الاستراتيجية](../الاستراتيجية/) و[الزائر](../الزائر/) كلاهما المنطق خارج الكائنات التي يعمل عليها، عن قصد. ويسميهما Fowler استثناءين مشروعين: المغزى إبقاء الأشياء التي تتغير معًا معًا، وأحيانًا تتغير الخوارزمية أكثر من البيانات.
- كائن البيانات [كائن نقل البيانات](../كائن-نقل-البيانات/) أو حمولة واجهة برمجية تعبر حدًا. وينبغي أن تبقى كائنات كهذه خالية من السلوك؛ ويُتوقع أن «يحسدها» كود الربط والتحقق الذي يقرؤها.
- تنتمي البيانات إلى وحدة لا تستطيع تغييرها، مثل مكتبة طرف ثالث أو كود مولَّد. ودالة امتداد أو محوّل صغير على جانبك الإجابة العملية.
- يتبع الكود أسلوبًا وظيفيًا عن قصد، بسجلات غير قابلة للتغيير ودوال نقية مجمّعة حسب الوحدة. وهنا الدالة التي تقرأ حقول سجل عادية؛ ويصبح السؤال هل تعيش في الوحدة بجانب نوع ذلك السجل.
- كود التقارير أو العرض الذي يقرأ حقولًا كثيرة لتنسيقها. والتنسيق اهتمام العارض، ودفعه إلى كائن المجال سيخلق [التغيير المتشعب](../التغيير-المتشعب/).

## متى لا تستخدمه

هذه المواقف التي ينبغي أن تصلح فيها الرائحة بدلًا من التعايش معها.

- يظهر الحساب نفسه على بيانات كائن آخر في مكانين أو أكثر، بتنويعات.
- للكائن الآخر ثوابت (لا يمكن أن يصبح المخزون سالبًا، ويجب أن يطابق إجمالي طلب بنوده) يستطيع العملاء خرقها لأنهم يتلاعبون بحقوله مباشرة.
- تغيير حقل في الصنف الآخر يفرض تعديلات في خدمات غير مترابطة.
- المنطق الحاسد قاعدة مجال جوهرية. وقواعد المجال تنتمي إلى نموذج المجال، حيث يبحث القرّاء عنها.
- تعدّل أصلًا الصنفين من أجل ميزة، فنقل الدالة يكلف قليلًا وستلتقط الاختبارات الأخطاء.

## أنماط ذات صلة

- [صنف البيانات](../صنف-البيانات/): الصنف السلبي الذي يحسد الجميع بياناته. وتظهر الرائحتان عادةً معًا وتُصلحان معًا.
- [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/): النمط المضاد على مستوى المعمارية حيث حسد الميزات هو القاعدة عبر طبقة مجال كاملة.
- [أخبر ولا تسأل](../أخبر-ولا-تسأل/) و[خبير المعلومات](../خبير-المعلومات/): إرشاد التصميم الذي يمنع الرائحة.
- [التداول من الداخل](../التداول-من-الداخل/): وحدتان تتبادلان معرفة خاصة كثيرة جدًا في الاتجاهين. وحسد الميزات اهتمام باتجاه واحد؛ والتداول من الداخل متبادل.
- [سلاسل الرسائل](../سلاسل-الرسائل/) و[قانون ديميتر](../قانون-ديميتر/): التنقل في رسوم كائنات عميقة كثيرًا ما يكون عرضًا لحسد كائن على بعد عدة قفزات.
- [نقل دالة](../نقل-دالة/): عملية إعادة الهيكلة التي تحل معظم الحالات.

## المراجع وقراءات إضافية

- Martin Fowler، بمساهمات من Kent Beck، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts، *Refactoring: Improving the Design of Existing Code*، Addison-Wesley، 1999.
- Martin Fowler، «Move Function»، كتالوج عمليات إعادة الهيكلة. <https://refactoring.com/catalog/moveFunction.html>
- Martin Fowler، «TellDontAsk»، martinfowler.com. <https://martinfowler.com/bliki/TellDontAsk.html>
- Craig Larman، *Applying UML and Patterns*، الطبعة الثالثة، Prentice Hall، 2004. يقدم أنماط GRASP، بما فيها Information Expert.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. Strategy وVisitor، الاستثناءان المقصودان.
- Nikolaos Tsantalis وAlexander Chatzigeorgiou، «Identification of Move Method Refactoring Opportunities»، *IEEE Transactions on Software Engineering*، 35(3)، 2009. <https://doi.org/10.1109/TSE.2009.1> البحث خلف اكتشاف حسد الميزات في JDeodorant.
- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
