---
title: إزالة الرجل الوسيط
slug: إزالة-الرجل-الوسيط
category: refactorings
kind: refactoring
summary: حين يقضي صنف معظم واجهته في تمرير الاستدعاءات إلى كائن آخر، أعطِ العملاء المفوَّض ودعهم يستدعونه مباشرة، حاذفًا طرق التمرير.
aliases:
  - إزالة الرجل الوسيط
  - Remove Middle Man
tags:
  - refactoring
  - encapsulation
  - delegation
  - simplification
related:
  - إخفاء-المفوَّض
  - الرجل-الوسيط
  - سلاسل-الرسائل
  - قانون-ديميتر
  - تضمين-صنف
  - تضمين-دالة
  - الوكيل
  - التفويض
---
# إزالة الرجل الوسيط

## ملخص

تحذف إزالة الرجل الوسيط الطرق المفوِّضة من صنف وتكشف الكائن الذي تفوّض إليه، فيستدعيه العملاء مباشرة. وهي عكس [إخفاء المفوَّض](../إخفاء-المفوَّض/). تلجأ إليها حين يذهب إخفاء المفوَّض بعيدًا جدًا: تحوّل الصنف الخادم إلى قائمة طويلة من طرق التمرير ذات السطر الواحد، وكل ميزة جديدة على المفوَّض تتطلب طريقة تمرير أخرى على الخادم، ولا يضيف الخادم معنى خاصًا به. وذلك الوضع رائحة الكود [الرجل الوسيط](../الرجل-الوسيط/).

## الدافع

إخفاء المفوَّض عملية إعادة هيكلة جيدة بكلفة تنمو بهدوء. كل طريقة مفوِّضة رخيصة الكتابة. لكن في كل مرة يكتسب المفوَّض ميزة يريدها العملاء، على أحدهم إضافة طريقة مطابقة إلى الخادم. وبعد عام، تكون واجهة الخادم نصف نسخة من واجهة المفوَّض، ويصعب إيجاد مسؤوليات الخادم الخاصة بين طرق التمرير.

حينها يتوقف التغليف عن دفع ثمنه. كان مغزى إخفاء المفوَّض حماية العملاء من تغييرات البنية. لكن إن احتاج العملاء تقريبًا كل ما يقدمه المفوَّض، فهم يعتمدون أصلًا على واجهته الكاملة، لكن فقط عبر وكيل يجب إبقاؤه متزامنًا يدويًا. وصارت طبقة التمرير [العنصر الكسول](../العنصر-الكسول/) على جانب الخادم: كود موجود ليوجد.

Fowler مسترخٍ تجاه الذهاب والإياب. في *Refactoring* يلاحظ أن من الصعب أن تعرف مسبقًا ما المقدار الصحيح من الإخفاء، وأنك لا تحتاج ذلك: يتيح لك إخفاء المفوَّض وإزالة الرجل الوسيط التعديل مع تغير النظام. و[قانون ديميتر](../قانون-ديميتر/) دليل مفيد، وقال Fowler إنه يفضّل لو سُمّي «اقتراح ديميتر المفيد أحيانًا»، لأن تطبيقه آليًا ينتج بالضبط الرجال الوسطاء المتضخمين الذين تزيلهم عملية إعادة الهيكلة هذه.

علامات أن صنفًا صار رجلًا وسيطًا:

- **معظم طرقه العامة تمريرات بسطر واحد** إلى الحقل نفسه.
- **إضافة ميزة إلى المفوَّض تعني روتينيًا إضافة طريقة إلى الخادم** أيضًا، بلا تغيير آخر.
- **أسماء طرق التمرير تحمل بادئة** تسمّي المفوَّض (`supplierEmail`، `supplierPhone`، `supplierLeadTimeDays`). والبادئة هي المفوَّض، يحاول الخروج.
- **لا يستطيع المراجعون الإجابة عن «ماذا يفعل هذا الصنف؟»** دون سرد ما يفعله الصنف الآخر.

إزالة الرجل الوسيط لا تعني إزالة كل التفويض. النتيجة النموذجية مختلطة: يحصل العملاء على وصول مباشر إلى المفوَّض لميزاته العادية، بينما يحتفظ الخادم بعدد صغير من الطرق المفوِّضة حيث يضيف قاعدة، أو قيمة افتراضية، أو ترجمة. والهدف أن تكون كل طريقة تمرير متبقية هناك لسبب تستطيع صياغته.

## الخطوات

1. **أنشئ دالة قراءة للمفوَّض** على الخادم، إن لم توجد أصلًا.
2. **لكل استخدام عميل لطريقة مفوِّضة، استبدل به استدعاءً عبر دالة القراءة** (`item.supplierEmail` تصبح `item.supplier.email`). واختبر بعد كل تغيير، أو بعد دفعة في وحدة واحدة.
3. **أزل الطريقة المفوِّضة حالما لا يستخدمها أي عميل.** في TypeScript، حذف الطريقة والترجمة يسرد كل مستدعٍ متبقٍ. والمحررات التي تدعم «التضمين» للطرق تستطيع أداء الخطوتين 2 و3 معًا: هذا [تضمين دالة](../تضمين-دالة/) مطبقًا على كل طريقة تمرير.
4. **أبقِ الطرق المفوِّضة التي تضيف سلوكًا.** أي شيء يفعل أكثر من التمرير، مثل الاختيار بين مصدرين أو تطبيق قيمة افتراضية، يبقى على الخادم، وقد يستحق اسمًا أفضل الآن بعد أن صار بارزًا.

## مثال

يتتبع نظام إدارة مستودع البنود المخزنة. لكل بند مورّد. وأنتجت سنوات من إخفاء المفوَّض، المطبق بضمير، هذا:

```typescript
export class Supplier {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly phone: string,
    readonly leadTimeDays: number,
    readonly minimumOrderUnits: number,
    readonly currency: string,
    readonly paymentTermsDays: number,
  ) {}
}

export class InventoryItem {
  constructor(
    readonly sku: string,
    readonly description: string,
    public onHand: number,
    readonly reorderPoint: number,
    private readonly supplier: Supplier,
    private readonly leadTimeOverrideDays?: number,
  ) {}

  get supplierId(): string { return this.supplier.id; }
  get supplierName(): string { return this.supplier.name; }
  get supplierEmail(): string { return this.supplier.email; }
  get supplierPhone(): string { return this.supplier.phone; }
  get supplierMinimumOrderUnits(): number { return this.supplier.minimumOrderUnits; }
  get supplierCurrency(): string { return this.supplier.currency; }
  get supplierPaymentTermsDays(): number { return this.supplier.paymentTermsDays; }

  get leadTimeDays(): number {
    return this.leadTimeOverrideDays ?? this.supplier.leadTimeDays;
  }

  needsReorder(): boolean {
    return this.onHand <= this.reorderPoint;
  }
}
```

تبني وحدة المشتريات أوامر شراء، فتحتاج تقريبًا كل شيء عن المورّد:

```typescript
// purchasing.ts
export interface PurchaseOrderDraft {
  supplierId: string;
  sendTo: string;
  currency: string;
  paymentTermsDays: number;
  lines: { sku: string; units: number }[];
  expectedBy: Date;
}

export function draftPurchaseOrder(item: InventoryItem, today: Date): PurchaseOrderDraft {
  const units = Math.max(item.reorderPoint * 2 - item.onHand, item.supplierMinimumOrderUnits);
  const expectedBy = new Date(today);
  expectedBy.setDate(expectedBy.getDate() + item.leadTimeDays);
  return {
    supplierId: item.supplierId,
    sendTo: item.supplierEmail,
    currency: item.supplierCurrency,
    paymentTermsDays: item.supplierPaymentTermsDays,
    lines: [{ sku: item.sku, units }],
    expectedBy,
  };
}
```

في الدورة الماضية أضاف مطوّر حقل `preferredOrderingChannel` إلى `Supplier` واضطر لإضافة `supplierPreferredOrderingChannel` إلى `InventoryItem` أيضًا، بلا تغيير آخر في الصنف. وكانت تلك اللحظة لملاحظة أن `InventoryItem` رجل وسيط لبيانات المورّد.

**الخطوة 1: اكشف المفوَّض.** هنا لا يتطلب ذلك إلا إسقاط `private` من معامل المُنشئ. و`Supplier` غير قابل للتغيير، فتسليمه آمن.

**الخطوتان 2 و3: انقل العملاء إلى المفوَّض واحذف التمريرات.**

**الخطوة 4: أبقِ الذي يستحق مكانه.** `leadTimeDays` ليست تمريرًا خالصًا: تطبق تجاوزًا لكل بند. ولا ينبغي أن يحتاج العملاء معرفة تلك القاعدة، فتبقى على `InventoryItem`، مرئية الآن بوضوح الطريقة الوحيدة المتعلقة بالمورّد التي لها سبب للوجود هناك.

```typescript
export class InventoryItem {
  constructor(
    readonly sku: string,
    readonly description: string,
    public onHand: number,
    readonly reorderPoint: number,
    readonly supplier: Supplier,
    private readonly leadTimeOverrideDays?: number,
  ) {}

  get leadTimeDays(): number {
    return this.leadTimeOverrideDays ?? this.supplier.leadTimeDays;
  }

  needsReorder(): boolean {
    return this.onHand <= this.reorderPoint;
  }
}

// purchasing.ts
export function draftPurchaseOrder(item: InventoryItem, today: Date): PurchaseOrderDraft {
  const { supplier } = item;
  const units = Math.max(item.reorderPoint * 2 - item.onHand, supplier.minimumOrderUnits);
  const expectedBy = new Date(today);
  expectedBy.setDate(expectedBy.getDate() + item.leadTimeDays);
  return {
    supplierId: supplier.id,
    sendTo: supplier.email,
    currency: supplier.currency,
    paymentTermsDays: supplier.paymentTermsDays,
    lines: [{ sku: item.sku, units }],
    expectedBy,
  };
}

// usage
const acmePaper = new Supplier("SUP-17", "Acme Paper Co.", "orders@acmepaper.example",
  "+1-555-0142", 10, 500, "USD", 30);
const item = new InventoryItem("PAP-A4-80", "A4 copy paper, 80 gsm", 120, 400, acmePaper, 7);

if (item.needsReorder()) {
  const po = draftPurchaseOrder(item, new Date(2026, 11, 1));
  console.log(po.sendTo, po.lines[0].units, po.expectedBy.toDateString());
  // orders@acmepaper.example 680 Tue Dec 08 2026
}
```

فقد `InventoryItem` سبع طرق ويُقرأ الآن كما هو: مستويات المخزون، وقواعد إعادة الطلب، والقيمة الوحيدة المشتقة من المورّد التي تعتمد على البند. وتصل حقول المورّد الجديدة إلى المشتريات دون لمس كود المخزون. والكلفة أن `purchasing.ts` يعرف الآن أن للبنود موردين، وهو ما عرفه فعليًا دائمًا؛ والسلسلة `item.supplier.email` تعكس علاقة حقيقية في المجال.

## متى تستخدمه

- **حين يكون معظم واجهة صنف تمريرًا إلى مفوَّض واحد.** الصنف [الرجل الوسيط](../الرجل-الوسيط/)، وسيكون العملاء أبسط بالحديث إلى المفوَّض.
- **حين يجبر كل تغيير في المفوَّض تغييرًا مطابقًا في الخادم.** عمل المزامنة ذلك كلفة الإخفاء دون الفائدة.
- **حين يحتاج العملاء واجهة المفوَّض الكاملة على أي حال.** إن استخدمت وحدة سبعًا من ثماني ميزات للمفوَّض عبر تمريرات، فهي تعتمد على المفوَّض؛ اجعل ذلك الاعتماد صادقًا.
- **حين يحجب التمرير مسؤوليات الخادم الخاصة.** إزالة طرق التمرير تتيح للقرّاء رؤية ما يفعله الصنف فعلًا.
- **بعد زوال سبب الإخفاء.** ربما كان المفوَّض مرجح الاستبدال أو إعادة الهيكلة يومًا، واستقر ذلك منذ حينه. ولم تعد طبقة الحماية لازمة.

## متى لا تستخدمه

- **حين يكون التمرير هو المغزى.** [الوكيل](../الوكيل/)، أو [المزخرف](../المزخرف/)، أو [المحوّل](../المحوّل/) يفوّض بالتصميم: للتحكم في الوصول، أو إضافة سلوك، أو ترجمة واجهة. كل تمرير يفعل شيئًا، حتى لو كان مجرد خطاف للتسجيل أو التحميل الكسول. وهذا ليس رجلًا وسيطًا.
- **حين تضيف طرق التمرير قاعدة.** طريقة تختار قيمة افتراضية، أو تطبق تجاوزًا، أو تدمج مصدرين سلوك حقيقي. أبقها على الخادم، كما مع `leadTimeDays` أعلاه.
- **حين يكون المفوَّض متقلبًا.** إن كانت البنية خلف الخادم على وشك التغير، فكشفها يدعو [سلاسل الرسائل](../سلاسل-الرسائل/) و[جراحة البندقية](../جراحة-البندقية/) لاحقًا. ويوجد إخفاء المفوَّض لتلك الحالة.
- **عند حد وحدة أو خدمة.** إن كان الخادم الواجهة البرمجية العامة لحزمة والمفوَّض داخليًا، فكشف المفوَّض يسرّب تفاصيل التنفيذ إلى مستهلكين لا تستطيع تحديثهم. و[الواجهة](../الواجهة/) فوق نظام فرعي ينبغي أن تحتفظ بتمريراتها.
- **حين لا تمرر إلا طرق قليلة.** طريقتان أو ثلاث مفوِّضة على صنف بكثير من سلوكه الخاص ليست رائحة. اتركها.

## إعادة الهيكلة العكسية

[إخفاء المفوَّض](../إخفاء-المفوَّض/) العكس الدقيق. يضيف طريقة تمرير حتى يتوقف العملاء عن التنقل عبر الخادم إلى المفوَّض. وتوقع التحرك في الاتجاهين على مدى حياة قاعدة كود، معدّلًا مقدار الإخفاء كلما تعلمت أي البنى مستقرة وأيها ليست كذلك. وإن لم يبقَ للخادم، بعد إزالة الرجل الوسيط، تقريبًا شيء خاص به، ففكّر في [تضمين صنف](../تضمين-صنف/) لطيّه في مفوَّضه أو في عملائه كليًا.

## أنماط ذات صلة

- [إخفاء المفوَّض](../إخفاء-المفوَّض/): العكس، الذي يضيف التمرير الذي تزيله عملية إعادة الهيكلة هذه.
- [الرجل الوسيط](../الرجل-الوسيط/): رائحة الكود التي تعالجها عملية إعادة الهيكلة هذه.
- [سلاسل الرسائل](../سلاسل-الرسائل/): الرائحة المعاكسة؛ إزالة الإخفاء أكثر من اللازم تعيدها.
- [قانون ديميتر](../قانون-ديميتر/): المبدأ وراء إخفاء المفوَّضين، الأفضل تطبيقه بحكمة لا آليًا.
- [تضمين دالة](../تضمين-دالة/): الخطوة الآلية المطبقة على كل طريقة تمرير.
- [تضمين صنف](../تضمين-صنف/): الخطوة التالية حين لا يكون صنف إلا رجلًا وسيطًا.
- [الوكيل](../الوكيل/): نمط يمرر عن قصد ولا ينبغي الخلط بينه وبين رجل وسيط.
- [التفويض](../التفويض/): الآلية العاملة في عملية إعادة الهيكلة هذه وعكسها كليهما.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يقدم الفصل 7، «Encapsulation»، إزالة الرجل الوسيط مباشرة بعد إخفاء المفوَّض. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Remove Middle Man»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/removeMiddleMan.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. المدخل الأصلي، في فصل «Moving Features Between Objects»، ورائحة Middle Man في الفصل 3.
- Karl J. Lieberherr وIan M. Holland، «Assuring Good Style for Object-Oriented Programs»، *IEEE Software*، المجلد 6، العدد 5، 1989. قانون ديميتر، الذي ينتج تطبيقه المتحمس رجالًا وسطاء.
- Andrew Hunt وDavid Thomas، *The Pragmatic Programmer*، Addison-Wesley، 1999. يناقش المقايضة بين فك الاقتران بأسلوب ديميتر وعبء طرق الأغلفة الصغيرة الكثيرة.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. Proxy وDecorator وAdapter، الأنماط التي يكون فيها التمرير مقصودًا.
- John Ousterhout، *A Philosophy of Software Design*، Yaknyam Press، 2018. نقاش طرق التمرير علامةً على أصناف ضحلة سيئة التقسيم.
- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003. تمارين على Middle Man وMessage Chains.
- Wikipedia، «Delegation pattern». <https://en.wikipedia.org/wiki/Delegation_pattern>
