---
title: الرجل الوسيط
slug: الرجل-الوسيط
category: code-smells
kind: code-smell
summary: صنف تمرر طرقه في الغالب الاستدعاءات إلى كائن آخر، مضيفًا طبقة للقراءة والصيانة دون إضافة سلوك.
aliases:
  - الرجل الوسيط
  - Middle Man
tags:
  - refactoring
  - delegation
  - encapsulation
  - indirection
related:
  - إزالة-الرجل-الوسيط
  - إخفاء-المفوَّض
  - سلاسل-الرسائل
  - العنصر-الكسول
  - الواجهة
  - الوكيل
  - التفويض
  - تضمين-دالة
---
# الرجل الوسيط

## ملخص

كثيرًا ما يتضمن [التغليف](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) التفويض: يخفي كائن متعاونيه ويعالج الطلبات نيابة عنهم. والرجل الوسيط ما يحدث حين يذهب ذلك بعيدًا جدًا، فتتكون واجهة صنف في الغالب من طرق تمرر الاستدعاء مباشرة إلى كائن آخر. يصف Martin Fowler وKent Beck الرائحة في *Refactoring*: إن كانت نصف طرق صنف تفوّض، فقد حان وقت التحدث إلى الكائن الذي يعرف حقًا ما يجري. والإصلاح المعتاد [إزالة الرجل الوسيط](../إزالة-الرجل-الوسيط/)، بترك العملاء يستدعون المفوَّض مباشرة، ونقل أي سلوك حقيقي إلى حيث ينتمي.

## الأعراض

- معظم الطرق العامة لصنف أسطر مفردة بالشكل `return this.delegate.sameName(...args)`، بتواقيع متطابقة أو شبه متطابقة.
- إضافة ميزة إلى المفوَّض تتطلب دائمًا إضافة طريقة تمرير مطابقة إلى الغلاف، في طلب السحب نفسه.
- ليس للغلاف حالة خاصة به عدا المرجع إلى مفوَّضه.
- تحاكي اختبارات الغلاف المفوَّضَ وتؤكد أن كل استدعاء مُرِّر، ما يختبر السباكة لا أي سلوك.
- تحدث نقاشات مراجعة الكود حول «في أي طبقة ينبغي أن يوضع هذا» بانتظام، والإجابة عادةً «الطبقة التي تحتها».
- أسماء مثل `Manager`، أو `Handler`، أو `Service` على صنف لا يدير، ولا يعالج، ولا يخدم شيئًا بنفسه.

## لماذا يضر

**كل ميزة تكلف مرتين.** كل قدرة جديدة للكائن الحقيقي تحتاج طريقة مطابقة على الرجل الوسيط، مع اختبارها، وتوثيقها. وتصبح طبقة التمرير كشك رسوم على كل تغيير ومصدرًا متكررًا لـ[جراحة البندقية](../جراحة-البندقية/).

**يخفي أين يعيش السلوك.** قارئ يريد معرفة ما تفعله `inventory.reserve()` يفتح الغلاف، فيجد تمريرًا، ويفتح الملف التالي. ويسمي John Ousterhout هذه «طرق التمرير» في *A Philosophy of Software Design*: تجعل الأصناف أضحل، لأنها تضيف واجهة دون إضافة وظيفة.

**ينجرف خارج التزامن.** نادرًا ما تبقى طرق التمرير متوافقة تمامًا مع المفوَّض. يحصل أحدها على وسيطة افتراضية يفتقدها الآخر، أو يبتلع خطأً يبلغ عنه المفوَّض، فتتباعد الواجهتان بطرق لم يقصدها أحد.

**يدعو المنطق في غير مكانه.** لأن الطبقة موجودة، يضع الناس فيها أشياء: قليل من التحقق هنا، وتحويل هناك. وسرعان ما تنقسم القواعد «الحقيقية» عبر صنفين، ولا أحدهما كامل.

## الأسباب

- **الإفراط في تصحيح سلاسل الرسائل.** تطبيق [إخفاء المفوَّض](../إخفاء-المفوَّض/) على كل سلسلة يضيف طريقة تمرير كل مرة. وكلٌّ منها معقول منفردًا؛ ومعًا تجعل صنف الخادم رجلًا وسيطًا. ويقدم Fowler إخفاء المفوَّض وإزالة الرجل الوسيط عكسين لهذا السبب بالضبط: المقدار الصحيح من الإخفاء يتغير مع تطور النظام.
- **قوالب المعمارية الطبقية.** قاعدة أن كل متحكم يجب أن يستدعي خدمة، وكل خدمة يجب أن تستدعي مستودعًا، تنشئ أصناف خدمات بلا عمل حين تكون العملية وصولًا خالصًا إلى البيانات.
- **نُقل السلوك وبقيت القشرة.** كان للصنف يومًا منطق؛ ونقلته إعادة الهيكلة إلى المفوَّض، وبقيت طرق التمرير للتوافق.
- **حاجات مستقبلية متخيلة.** «قد نرغب في إضافة تخزين مؤقت أو تحقق هنا لاحقًا». وحين لا يأتي اللاحق أبدًا، يتداخل هذا مع [العمومية التخمينية](../العمومية-التخمينية/).
- **التفويض المستخدم لمحاكاة الوراثة.** يغلّف صنف آخر لإعادة استخدام واجهته ويمرر كل شيء تقريبًا، دون أن يضيف الغلاف أو يغيّر سلوكًا أبدًا.

## مثال

لدى نظام مستودع `StockLedger` يسجل مستويات المخزون والحجوزات. ويقف أمامه `InventoryService`، لأن قالب المعمارية يقول إن المتحكمات تستدعي الخدمات.

```typescript
interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
  reserved: number;
}

interface StockLedger {
  level(sku: string, warehouseId: string): Promise<StockLevel | undefined>;
  reserve(sku: string, warehouseId: string, quantity: number, orderId: string): Promise<void>;
  release(orderId: string): Promise<void>;
  receive(sku: string, warehouseId: string, quantity: number): Promise<void>;
}

class InventoryService {
  constructor(private readonly ledger: StockLedger) {}

  getLevel(sku: string, warehouseId: string): Promise<StockLevel | undefined> {
    return this.ledger.level(sku, warehouseId);
  }

  reserve(sku: string, warehouseId: string, quantity: number, orderId: string): Promise<void> {
    return this.ledger.reserve(sku, warehouseId, quantity, orderId);
  }

  release(orderId: string): Promise<void> {
    return this.ledger.release(orderId);
  }

  receive(sku: string, warehouseId: string, quantity: number): Promise<void> {
    return this.ledger.receive(sku, warehouseId, quantity);
  }

  // The only method with behavior of its own.
  async available(sku: string, warehouseId: string): Promise<number> {
    const level = await this.ledger.level(sku, warehouseId);
    return level ? level.onHand - level.reserved : 0;
  }
}
```

أربع من خمس طرق تمرر دون تغيير. وحين يكتسب الدفتر عملية `transfer` في السباق القادم، سيضيف أحدهم `InventoryService.transfer` أيضًا، مع اختبار يفحص أن التمرير حدث.

يتيح [إزالة الرجل الوسيط](../إزالة-الرجل-الوسيط/) للعملاء استخدام الدفتر مباشرة. وقطعة السلوك الحقيقي الوحيدة، قاعدة الإتاحة، تنتقل بجانب البيانات التي تحسب منها، هنا دالةً على `StockLevel` (ويمكن بالقدر نفسه أن تصبح طريقة في الدفتر بـ[نقل دالة](../نقل-دالة/)):

```typescript
export function availableUnits(level: StockLevel | undefined): number {
  return level ? Math.max(0, level.onHand - level.reserved) : 0;
}

export class OutOfStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Only ${available} of ${sku} available, ${requested} requested`);
    this.name = "OutOfStockError";
  }
}

interface OrderLine {
  sku: string;
  quantity: number;
}

interface Order {
  id: string;
  warehouseId: string;
  lines: OrderLine[];
}

export async function reserveStockForOrder(ledger: StockLedger, order: Order): Promise<void> {
  for (const line of order.lines) {
    const available = availableUnits(await ledger.level(line.sku, order.warehouseId));
    if (available < line.quantity) {
      throw new OutOfStockError(line.sku, line.quantity, available);
    }
  }
  for (const line of order.lines) {
    await ledger.reserve(line.sku, order.warehouseId, line.quantity, order.id);
  }
}
```

يعتمد كود الدفع الآن على واجهة واحدة بدلًا من اثنتين، وإضافة `transfer` إلى الدفتر لا تحتاج تغييرًا في الغلاف، و`reserveStockForOrder` دالة بمنطق حقيقي يستحق الاختبار. (نسخة الإنتاج ستجعل الفحص والحجز ذريين داخل الدفتر؛ والتقسيم هنا يبقي المثال قصيرًا.)

إن احتجت لاحقًا سلوكًا عابرًا حول كل استدعاء للدفتر، مثل المقاييس أو إعادة المحاولة، فأضف غلافًا *حينها*، ولن يكون رجلًا وسيطًا: سيكون [المزخرف](../المزخرف/) أو [الوكيل](../الوكيل/) يفعل شيئًا في كل استدعاء.

## عمليات إعادة الهيكلة المفيدة

- [إزالة الرجل الوسيط](../إزالة-الرجل-الوسيط/): اكشف المفوَّض (أو مرّره إلى العملاء مباشرة) واستبدل باستدعاءات التمرير استدعاءات مباشرة. وهذا عكس [إخفاء المفوَّض](../إخفاء-المفوَّض/).
- [تضمين دالة](../تضمين-دالة/): حين تكون طرق قليلة فقط تمريرات خالصة، ضمّنها في مستدعيها وأبقِ باقي الصنف.
- [نقل دالة](../نقل-دالة/): انقل الطرق القليلة ذات السلوك الحقيقي إلى المفوَّض أو إلى البيانات التي تستخدمها قبل إزالة الغلاف.
- [استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/) و[استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/): يقترحهما Fowler حين يحمل الرجل الوسيط أيضًا بعض السلوك، حتى تطويه في الكائن الحقيقي بنظافة.
- [تضمين صنف](../تضمين-صنف/): حين يكون الرجل الوسيط ومفوَّضه صغيرين كلاهما، ادمجهما في صنف واحد.

## متى تستخدمه

طبقة التمرير خيار معقول ومقصود حين تضيف شيئًا، حتى لو بدت طرق كثيرة منها تمريرات بسيطة:

- تكون [الواجهة](../الواجهة/) التي تعطي واجهة أبسط فوق عدة متعاونين، حتى لا يضطر العملاء لتنسيقهم.
- تكون [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/) أو [المحوّل](../المحوّل/) الذي يترجم بين نموذجك ونموذج خارجي؛ والترجمة هي السلوك.
- تكون [الوكيل](../الوكيل/) أو [المزخرف](../المزخرف/) الذي يضيف التحكم في الوصول، أو التخزين المؤقت، أو التسجيل، أو إعادة المحاولة، أو التحميل الكسول في كل استدعاء.
- تكون حد وحدة يخفي المفوَّض عن قصد، حتى يستطيع فريق أو حزمة مختلفة تغييره دون كسرك. وهنا، التمرير ثمن [إخفاء المعلومات](../إخفاء-المعلومات/).
- تخفي مفوَّضًا تستبدله فعليًا، كما مع [التفرع بالتجريد](../التفرع-بالتجريد/) أثناء ترحيل.

## متى لا تستخدمه

أزل الرجل الوسيط بدلًا من تحمّله حين:

- نصف طرقه أو أكثر تمرر دون تغيير، ولا يضيف الصنف ترجمة، ولا سياسة، ولا تنسيقًا.
- كل تغيير في المفوَّض يتطلب تغييرًا مطابقًا في الغلاف.
- لا يبرر وجوده إلا قاعدة طبقات أو «قد نضيف شيئًا هنا لاحقًا».
- لا تتحقق اختباراته إلا من تمرير الاستدعاءات.
- بدأ المنطق يتسرب إليه، مقسمًا مسؤولية واحدة عبر صنفين.

## أنماط ذات صلة

- [إزالة الرجل الوسيط](../إزالة-الرجل-الوسيط/): عملية إعادة الهيكلة التي تزيل الرائحة.
- [إخفاء المفوَّض](../إخفاء-المفوَّض/) و[سلاسل الرسائل](../سلاسل-الرسائل/): الضغط المعاكس. الإخفاء القليل جدًا يعطي سلاسل رسائل؛ والكثير جدًا يعطي رجلًا وسيطًا. وتنقّل بينهما مع تغير التصميم.
- [العنصر الكسول](../العنصر-الكسول/): الرجل الوسيط نوع محدد من العنصر الكسول مهمته الوحيدة التمرير.
- [التفويض](../التفويض/): الآلية خلف الأغلفة الجيدة وهذه الرائحة معًا؛ والفرق هل يضيف الكائن المفوِّض شيئًا.
- [الواجهة](../الواجهة/)، و[الوكيل](../الوكيل/)، و[المزخرف](../المزخرف/)، و[المحوّل](../المحوّل/): أنماط أغلفة تبدو مثل رجال وسطاء لكن كلًّا منها يضيف مسؤولية واضحة.
- [تضمين دالة](../تضمين-دالة/): الإصلاح صغير النطاق حين تكون بعض التمريرات فقط بلا جدوى.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code» (مع Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Remove Middle Man»، كتالوج Refactoring. <https://refactoring.com/catalog/removeMiddleMan.html>
- Martin Fowler، «Hide Delegate»، كتالوج Refactoring. <https://refactoring.com/catalog/hideDelegate.html>
- John Ousterhout، *A Philosophy of Software Design*، Yaknyam Press، 2018، الفصل 7، «Different Layer, Different Abstraction»، عن طرق التمرير.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. يعرّف Facade وProxy وDecorator وAdapter، بنى التمرير المشروعة.
- Mika Mäntylä وJari Vanhanen وCasper Lassenius، «A Taxonomy and an Initial Empirical Study of Bad Smells in Code»، وقائع المؤتمر الدولي لصيانة البرمجيات (ICSM)، IEEE، 2003. يجمع Middle Man مع Message Chains بين «المقرِنات».
- Wikipedia، «Delegation pattern». <https://en.wikipedia.org/wiki/Delegation_pattern>
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
