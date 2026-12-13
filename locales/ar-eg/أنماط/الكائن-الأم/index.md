---
title: الكائن الأم
slug: الكائن-الأم
category: testing
kind: pattern
summary: اجمع إنشاء كائنات اختبار جاهزة مسمّاة (مثل «عميل وفي» أو «فاتورة متأخرة») في مصنع واحد يستطيع كل اختبار استدعاءه.
aliases:
  - الكائن الأم
  - مصنع كائنات الاختبار
  - مصنع التجهيزات
  - Object Mother
  - Test object factory
  - Fixture factory
tags:
  - test-fixtures
  - test-data
  - unit-testing
  - test-readability
related:
  - باني-بيانات-الاختبار
  - التجهيزة-الجديدة
  - التجهيزة-المشتركة
  - الكائن-الصوري
  - طريقة-المصنع
  - الباني
  - الاختبار-رباعي-المراحل
  - الاختبار-الهش
---
# الكائن الأم

## ملخص

الكائن الأم مساعد اختبار، عادةً صنف أو وحدة من دوال المصنع، يوزع كائنات مثال مكتملة التكوين بأسماء سهلة التذكر: `CustomerMother.loyalCustomer()`، و`InvoiceMother.overdueInvoice()`. تطلب الاختبارات من الأم نوع الكائن الذي تحتاجه بدلًا من بنائه حقلًا حقلًا. فيتقلص الإعداد، وتصبح الأمثلة مفردات مشتركة للفريق، وتحدث تغييرات كيفية بناء الكائنات في مكان واحد بدلًا من مئات.

## أسماء أخرى

مصنع كائنات الاختبار (Test object factory)، ومصنع التجهيزات (fixture factory). وفي مفردات Gerard Meszaros، الكائن الأم مجموعة دوال إنشاء تُستخدم للإعداد المفوَّض. ويلاحظ Martin Fowler أن الاسم صيغ في مشروع لدى Thoughtworks قرابة مطلع القرن.

## الغرض

تركيز بناء كائنات الاختبار الواقعية خلف دوال مصنع كاشفة للنية، حتى تبقى الاختبارات قصيرة، وتستخدم أمثلة متسقة، وتكون معزولة عن تغييرات المُنشئات والحقول المطلوبة.

## المشكلة

لمنصة طلبات `OrderApprovalService` تقرر هل توافق على طلب، أو تعلّقه، أو ترفضه بناءً على تاريخ العميل: كم مضى على كونه عميلًا، وإنفاقه مدى الحياة، وأي فواتير متأخرة، وحد ائتمانه. ولـ`Customer` خمسة عشر حقلًا، بعضها كائنات متداخلة مثل `Address` و`BillingProfile`.

يبني الاختبار الأول عميلًا في عشرين سطرًا. وينسخ الاختبار الثاني تلك الأسطر العشرين ويغيّر اثنين منها. وبحلول الاختبار الأربعين، عبر ستة ملفات، هناك أربعون عميلًا مختلفين قليلًا، ولا أحد يستطيع أن يعرف بنظرة أي الحقول تهم أي اختبار. ثم يجعل فريق المنتج `taxId` مطلوبًا لعملاء الأعمال، فتتوقف أربعون اختبارًا عن الترجمة. ويستغرق إصلاحها ظهيرة، وفي موضعين يملأ أحدهم الحقل الجديد بقيمة تغيّر عرضًا ما كان الاختبار يفحصه.

يؤلم التكرار بثلاث طرق. الاختبارات طويلة، فيُخفى مغزاها. ومعرفة البناء مبعثرة، فيتموج كل تغيير في النموذج عبر المجموعة. والأمثلة غير متسقة، فيعني «عميل عادي» شيئًا مختلفًا في كل ملف.

## السياق والقوى المؤثرة

- **كائنات النطاق غنية.** للكائنات الواقعية حقول مطلوبة كثيرة وأجزاء متداخلة.
- **يهتم معظم الاختبارات بسمة أو سمتين.** والبقية تحتاج فقط أن تكون صالحة.
- **يتغير البناء مع الوقت.** تصل حقول مطلوبة جديدة، وخصائص مُعاد تسميتها، وقواعد تحقق بانتظام.
- **تستفيد الفرق من الأمثلة المشتركة.** طاقم مألوف من الشخصيات («نادية، التي سجلت أمس») يجعل الاختبارات والمحادثات أسرع.
- **تخلق الأمثلة المشتركة اقترانًا.** حين تعتمد اختبارات كثيرة على البيانات الدقيقة في كائن معلب، يكون تغيير تلك البيانات محفوفًا بالمخاطر.
- **يتضاعف التنوع.** كل كائن مختلف قليلًا يحتاجه اختبار يغريك بإضافة دالة مصنع أخرى.

## الحل

أنشئ وحدة أو صنفًا، واحدًا لكل نوع نطاق رئيسي، تعيد دواله كائنات جديدة، وصالحة، ومكتملة التعبئة تمثل سيناريوهات معروفة. وأعطِ كل دالة اسمًا يقول ما المميز في الكائن، لا كيف يُبنى. تستدعي الاختبارات الأم، ثم تعدّل الكائن المعاد إن احتاجت تعديلًا صغيرًا.

المشاركون:

- **الكائن الأم**: المصنع، مثل `CustomerMother`، بدوال مثل `newCustomer()`، و`loyalCustomer()`، و`customerWithOverdueInvoice()`.
- **الكائنات المعلبة (الشخصيات)**: الأمثلة المسمّاة التي تنتجها الأم. يقارنها Fowler بالشخصيات في التصميم المتمحور حول المستخدم: يتعلم الفريق من هي.
- **الاختبار**: يطلب الكائنات من الأم ولا يصرّح إلا بما يهم حالته الخاصة.
- **أصناف النطاق**: أنواع الإنتاج التي تخفي الأم بناءها.

الأم مجموعة [دوال مصنع](https://en.wikipedia.org/wiki/Factory_method_pattern)، لا ذاكرة مؤقتة. يعيد كل استدعاء كائنًا جديدًا، فتحصل الاختبارات التي تستخدم الأم على [التجهيزة الجديدة](../التجهيزة-الجديدة/) لا على تجهيزة مشتركة عرضًا.

## البنية

```mermaid
classDiagram
    class CustomerMother {
        +newCustomer() Customer
        +loyalCustomer() Customer
        +customerWithOverdueInvoice() Customer
        +businessCustomer() Customer
    }
    class OrderMother {
        +smallOrderFor(customer) Order
        +largeOrderFor(customer) Order
    }
    class Customer
    class Order
    class OrderApprovalServiceTest
    OrderApprovalServiceTest ..> CustomerMother : asks for personas
    OrderApprovalServiceTest ..> OrderMother
    CustomerMother ..> Customer : creates
    OrderMother ..> Order : creates
```

تعتمد الاختبارات على الأمهات، وتعتمد الأمهات على مُنشئات النطاق. وحين يتغير مُنشئ، لا تحتاج التحديث إلا الأمهات. وتستطيع الأمهات استدعاء بعضها، فتقبل `OrderMother.largeOrderFor` عميلًا من `CustomerMother` بدلًا من اختراع واحد خاص بها.

## مثال

أنواع النطاق والخدمة قيد الاختبار:

```typescript
export interface Address {
  line1: string;
  city: string;
  postalCode: string;
  country: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  kind: "consumer" | "business";
  taxId?: string;
  shippingAddress: Address;
  joinedOn: Date;
  lifetimeSpendCents: number;
  overdueInvoiceCount: number;
  creditLimitCents: number;
}

export interface Order {
  id: string;
  customerId: string;
  totalCents: number;
}

export type Decision = { outcome: "approve" } | { outcome: "hold" | "reject"; reason: string };

export class OrderApprovalService {
  constructor(private readonly today: () => Date) {}

  decide(customer: Customer, order: Order): Decision {
    if (customer.overdueInvoiceCount > 0) return { outcome: "reject", reason: "overdue invoices" };
    if (order.totalCents > customer.creditLimitCents) return { outcome: "hold", reason: "over credit limit" };

    const tenureDays = (this.today().getTime() - customer.joinedOn.getTime()) / 86_400_000;
    const isNew = tenureDays < 30;
    if (isNew && order.totalCents > 50_000) return { outcome: "hold", reason: "large first-month order" };

    return { outcome: "approve" };
  }
}
```

الأمهات. تعيد كل دالة كائنًا جديدًا، مبنيًا على خط أساس صالح واحد، ويقول كل اسم ما يجعل تلك الشخصية مثيرة للاهتمام. وتبقي ساعة مشتركة التواريخ مستقرة.

```typescript
export const TEST_TODAY = new Date("2026-09-15T12:00:00Z");
const daysAgo = (n: number) => new Date(TEST_TODAY.getTime() - n * 86_400_000);

let sequence = 0;
const nextId = (prefix: string) => `${prefix}_${++sequence}`;

export const CustomerMother = {
  /** Nadia: an ordinary consumer in good standing who joined about a year ago. */
  regularCustomer(): Customer {
    return {
      id: nextId("cus"),
      name: "Nadia Haddad",
      email: "nadia@example.com",
      kind: "consumer",
      shippingAddress: { line1: "12 Harbour Street", city: "Halifax", postalCode: "B3H 1A1", country: "CA" },
      joinedOn: daysAgo(380),
      lifetimeSpendCents: 120_000,
      overdueInvoiceCount: 0,
      creditLimitCents: 200_000,
    };
  },

  /** Signed up three days ago, no purchase history. */
  newCustomer(): Customer {
    return { ...this.regularCustomer(), name: "Leo Brandt", email: "leo@example.com", joinedOn: daysAgo(3), lifetimeSpendCents: 0 };
  },

  /** Long-standing, high spending, generous limit. */
  loyalCustomer(): Customer {
    return { ...this.regularCustomer(), joinedOn: daysAgo(2_000), lifetimeSpendCents: 4_500_000, creditLimitCents: 1_000_000 };
  },

  customerWithOverdueInvoice(): Customer {
    return { ...this.regularCustomer(), overdueInvoiceCount: 1 };
  },

  businessCustomer(): Customer {
    return { ...this.regularCustomer(), name: "Northwind Traders", kind: "business", taxId: "CA123456789RT0001" };
  },
};

export const OrderMother = {
  smallOrderFor(customer: Customer): Order {
    return { id: nextId("ord"), customerId: customer.id, totalCents: 4_999 };
  },
  largeOrderFor(customer: Customer): Order {
    return { id: nextId("ord"), customerId: customer.id, totalCents: 75_000 };
  },
};
```

تُقرأ الاختبارات تقريبًا كقواعد الأعمال التي تفحصها. وحيث يحتاج اختبار تنويعًا لا تقدمه الأم، يعدّل حقلًا واحدًا ويقول ذلك.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const service = new OrderApprovalService(() => TEST_TODAY);

test("a regular customer's small order is approved", () => {
  const nadia = CustomerMother.regularCustomer();
  assert.deepEqual(service.decide(nadia, OrderMother.smallOrderFor(nadia)), { outcome: "approve" });
});

test("a brand-new customer's large order is held for review", () => {
  const leo = CustomerMother.newCustomer();
  assert.deepEqual(service.decide(leo, OrderMother.largeOrderFor(leo)), { outcome: "hold", reason: "large first-month order" });
});

test("a loyal customer's large order is approved", () => {
  const loyal = CustomerMother.loyalCustomer();
  assert.equal(service.decide(loyal, OrderMother.largeOrderFor(loyal)).outcome, "approve");
});

test("any overdue invoice means rejection, even for small orders", () => {
  const customer = CustomerMother.customerWithOverdueInvoice();
  assert.equal(service.decide(customer, OrderMother.smallOrderFor(customer)).outcome, "reject");
});

test("orders above the credit limit are held", () => {
  const customer = { ...CustomerMother.regularCustomer(), creditLimitCents: 10_000 }; // tweak: tight limit
  const order = { ...OrderMother.smallOrderFor(customer), totalCents: 12_000 };
  assert.deepEqual(service.decide(customer, order), { outcome: "hold", reason: "over credit limit" });
});
```

حين تجعل الأعمال `taxId` مطلوبًا لعملاء الأعمال، لا تتغير إلا `businessCustomer()`. وحين يكتسب `Customer` حقلًا مطلوبًا `preferredLanguage`، لا تتغير إلا `regularCustomer()`، وترث كل شخصية أخرى التحديث.

لاحظ مع ذلك الاختبار الأخير. تعديلاته صيغة نشر على كائن معلب. ذلك يعمل، لكن إن احتاجت اختبارات كثيرة تنويعات كثيرة، فإما أن تنمو في الأم عشرات الدوال شبه المكررة (`regularCustomerWithLowLimit`، و`regularCustomerInGermany`، و`newBusinessCustomerWithLowLimit`) أو تتراكم في الاختبارات تعديلات مرتجلة. تلك النقطة حيث يخدم [باني بيانات الاختبار](../باني-بيانات-الاختبار/) أفضل: `aCustomer().joinedDaysAgo(3).withCreditLimit(10_000).build()`. وتجمع فرق كثيرة الاثنين، بدوال أم تعيد بناة مضبوطين مسبقًا.

## متى تستخدمه

- تحتاج اختبارات كثيرة عبر عدة ملفات كائنات نطاق صالحة متشابهة.
- يستغرق بناء كائن صالح أكثر من بضعة أسطر، أو يتطلب كائنات متداخلة.
- للنطاق سيناريوهات طبيعية متكررة يتحدث عنها الفريق: عميل جديد، وعميل وفي، وحساب متأخر، وحساب أعمال.
- تتغير المُنشئات أو الحقول المطلوبة كثيرًا، وتريد استيعاب تلك التغييرات في مكان واحد.
- تريد أن تُقرأ الاختبارات قواعد أعمال، بإعداد يصرّح أي نوع من الكائنات معني لا كيف يُبنى.

## متى لا تستخدمه

- يحتاج كل اختبار تركيبة مختلفة من السمات. يعالج [باني بيانات الاختبار](../باني-بيانات-الاختبار/) التنوع التوافقي دون انفجار في الدوال.
- الكائن بسيط، مثل كائن قيمة صغير. قيمة حرفية في الاختبار أوضح من رحلة إلى مساعد.
- المعامل غير ذي صلة بالاختبار. مرر [الكائن الصوري](../الكائن-الصوري/) بدلًا من شخصية مكتملة التعبئة تدعو تفاصيلها إلى سوء القراءة.
- تعتمد تأكيدات الاختبار على تفاصيل مخفية داخل الأم (حد ائتمان محدد، أو تاريخ انضمام محدد). إما أن تصرّح بتلك التفاصيل في الاختبار أو تستخدم بانيًا، وإلا أصبح الاختبار غامضًا بشرط مسبق «لغز».
- ستوزع الأم النسخة نفسها لكل مستدعٍ. ذلك يحوّلها إلى [التجهيزة المشتركة](../التجهيزة-المشتركة/) قابلة للتغيير؛ اجعلها تعيد كائنات جديدة بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| إعداد اختبار قصير ومقروء | تقترن الاختبارات بالبيانات الدقيقة داخل الكائنات المعلبة |
| مكان واحد لاستيعاب تغييرات المُنشئات والتحقق | تميل الأمهات إلى مراكمة دوال شبه مكررة كثيرة |
| أمثلة متسقة سهلة التذكر يتشاركها الفريق | تختبئ القيم المهمة داخل الأم، بعيدًا عن نظر القارئ |
| ينتج كائنات صالحة افتراضيًا، مقللًا علل التجهيزات غير الصالحة | تعديل الكائنات المعلبة ارتجالًا يعيد الإعداد المبعثر |
| سهل التبني تدريجيًا في مجموعة قائمة | قد يكسر تغيير شخصية شائعة اختبارات كثيرة غير مرتبطة |

التوتر المحوري بين الراحة والصراحة. تجعل الأم الإعداد بلا جهد بإخفاء التفاصيل، وذلك بالضبط المشكلة حين تكون التفاصيل المخفية هي التي يعتمد عليها اختبار. أبقِ شخصيات الأم مستقرة ومملة، وضع أي قيمة يعتمد عليها تأكيد في الاختبار نفسه، والجأ إلى باني حين ينمو التنوع. ونصيحة Fowler بتعديل كائن معلب قائم بدلًا من إضافة جديد تبقي الطاقم صغيرًا ومألوفًا، والألفة جزء كبير من قيمة النمط.

## ملاحظات التنفيذ

- **أعد كائنات جديدة في كل مرة.** الأم التي تخزن النسخ مؤقتًا تشارك حالة قابلة للتغيير بين الاختبارات.
- **سمِّ الشخصيات بما يجعلها مميزة.** `customerWithOverdueInvoice` تتفوق على `customer3`. وتساعد أسماء الشخصيات (نادية، وليو) في المحادثة، لكن ينبغي أن يظل اسم الدالة يصرّح بالسيناريو.
- **ابنِ المتغيرات من خط أساس واحد.** اشتق كل شخصية من `regularCustomer()` حتى يُضاف الحقل المطلوب الجديد مرة واحدة.
- **اجعل القيم في التأكيدات صريحة.** إن فحص اختبار أن الضريبة 20 بالمئة من الإجمالي، فاضبط الإجمالي في الاختبار حتى لو كانت الأم ستقدم واحدًا.
- **ثبّت الوقت والهوية.** استخدم «اليوم» ثابتًا ومعرّفات حتمية حتى لا تنجرف أعمار الشخصيات ومعرّفاتها بين التشغيلات.
- **أم واحدة لكل تجميعة.** `CustomerMother`، و`OrderMother`، و`InvoiceMother`. ودعها تستدعي بعضها لبناء رسوم بيانية متسقة.
- **تخرّج إلى البناة.** حين تحتاج أم معاملات لحقول كثيرة، حوّل تلك الدوال إلى إعدادات بناة مسبقة: تعيد `CustomerMother.loyal()` بانيًا تستطيع تعديله قبل `build()`.

## استخدامات معروفة

- وصف Peter Schuh وStephanie Punke النمط في ورقة في XP Universe 2001، مستندين إلى خبرة مشاريع.
- تستخدم مكتبة factory_bot في Ruby (المعروفة سابقًا بـfactory_girl) مصانع وسمات مسمّاة تلعب دور الكائنات الأم، مدمجة مع تجاوزات على طراز البناة.
- توفر factory_boy في Python ومكتبات JavaScript مثل Fishery مصانع تصريحية تمزج أفكار الكائن الأم والباني.
- تعطي تجهيزات YAML في Rails السجلات أسماء سهلة التذكر (`users(:david)`) بروح الشخصيات نفسها، وإن كانت تجهيزة مشتركة مدعومة بقاعدة بيانات لا كائنات جديدة.

## أنماط ذات صلة

- [باني بيانات الاختبار](../باني-بيانات-الاختبار/): البديل الرئيسي، يعالج التنوع بتجاوزات سلسة؛ وكثيرًا ما يُدمج مع الأمهات.
- [التجهيزة الجديدة](../التجهيزة-الجديدة/): الأم أداة إعداد مفوَّض لبناء تجهيزات جديدة.
- [التجهيزة المشتركة](../التجهيزة-المشتركة/): ما تصبحه الأم إن خزّنت النسخ مؤقتًا؛ تجنب ذلك.
- [الكائن الصوري](../الكائن-الصوري/): الخيار الصحيح حين يكون معامل غير ذي صلة، بدلًا من شخصية كاملة.
- [طريقة المصنع](../طريقة-المصنع/): الفكرة الإنشائية التي تطبقها الأم على بيانات الاختبار.
- [الباني](../الباني/): النمط الإنشائي وراء بناة بيانات الاختبار.
- [الاختبار رباعي المراحل](../الاختبار-رباعي-المراحل/): تقصّر الأمهات مرحلة الإعداد.
- [الاختبار الهش](../الاختبار-الهش/): المخاطرة حين تعتمد اختبارات كثيرة على المحتويات الدقيقة للكائنات المعلبة.

## المراجع وقراءات إضافية

- Peter Schuh وStephanie Punke، «ObjectMother: Easing Test Object Creation in XP»، XP Universe، 2001.
- Martin Fowler، «ObjectMother»، martinfowler.com، 2006. <https://martinfowler.com/bliki/ObjectMother.html>
- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. يغطي دوال الإنشاء والإعداد المفوَّض. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros، «Creation Method»، xunitpatterns.com. <http://xunitpatterns.com/Creation%20Method.html>
- Nat Pryce، «Test Data Builders: an alternative to the Object Mother pattern»، natpryce.com، 2007.
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009، الفصل 22، «Constructing Complex Test Data». <http://www.growing-object-oriented-software.com/>
- Martin Fowler، «TestDouble»، martinfowler.com، 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Microsoft، «Unit testing best practices for .NET»، Microsoft Learn. <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
