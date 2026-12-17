---
title: تضمين متغير
slug: تضمين-متغير
category: refactorings
kind: refactoring
summary: استبدل بالإشارات إلى متغير محلي التعبير المسند إليه، ثم أزل المتغير، حين لا يقول اسمه أكثر مما يقوله التعبير.
aliases:
  - تضمين متغير
  - تضمين المؤقت
  - Inline Variable
  - Inline Temp
tags:
  - refactoring
  - readability
  - expressions
  - local-variables
related:
  - استخراج-متغير
  - تضمين-دالة
  - استبدال-المتغير-المؤقت-باستعلام
  - تقسيم-المتغير
  - استخراج-دالة
  - الاسم-الغامض
  - الدالة-الطويلة
---
# تضمين متغير

## ملخص

يستبدل تضمين متغير بكل استخدام لمتغير محلي التعبير الذي أُسند إليه ثم يحذف المتغير. تستخدمه حين لا يوصل اسم المتغير شيئًا لا يقوله التعبير أصلًا، أو حين يعترض المتغير طريق عملية إعادة هيكلة أخرى مثل [استخراج دالة](../استخراج-دالة/). وهو عكس [استخراج متغير](../استخراج-متغير/). وسمّته الطبعة الأولى من *Refactoring* لـMartin Fowler باسم Inline Temp (تضمين المؤقت)، لأن هذه المتغيرات عادةً مؤقتة.

## الدافع

المتغيرات المحلية رخيصة، وتسمية الأشياء عادةً جيدة. لكن بعض المتغيرات ضوضاء. `const status = response.status; if (status === 404)` يُدخل اسمًا مطابقًا للتعبير الذي يحمله. و`const result = computeTotal(order); return result;` يعطي القيمة اسمًا يعني «الشيء الذي أوشك على إعادته»، وهو ما تقوله الكلمة المفتاحية `return` أصلًا. وكل متغير كهذا سطر آخر للقراءة، واسم آخر لحمله في رأسك، ومكان آخر قد يعيد فيه تعديل لاحق إسناد شيء أو حجبه عرضًا.

هناك سببان عامان لتضمين متغير:

- **الاسم لا يضيف شيئًا.** حين يكون التعبير قصيرًا ومعناه واضحًا، فالمتغير قفزة إضافية. `order.isPriority` مقروء مثل `isPriority`، والوصول إلى الخاصية اسم أصلًا. والمتغيرات المسماة `result`، أو `tmp`، أو `data`، أو نسخة قريبة من التعبير هي المشتبه بها المعتادة؛ انظر [الاسم الغامض](../الاسم-الغامض/).
- **المتغير يعيق عملية إعادة هيكلة أخرى.** المحليات هي ما يجعل [استخراج دالة](../استخراج-دالة/) محرجًا. قطعة تقرأ خمسة متغيرات محلية تحتاج خمسة معاملات عند استخراجها. وإن كان بعض تلك المحليات مجرد أسماء مستعارة لتعبير على معامل، فتضمينها يقلّص قائمة ما يجب أن تستقبله الدالة الجديدة. ويقرن Fowler تضمين متغير بـ[استبدال المتغير المؤقت باستعلام](../استبدال-المتغير-المؤقت-باستعلام/) لهذا السبب: كلاهما يزيل المحليات حتى يمكن تقسيم الكود المحيط بسهولة أكبر.

ويطرح Kent Beck نقطة ذات صلة عن المقروئية في *Tidy First?*: الترتيبات تسير في الاتجاهين. أحيانًا تضيف متغيرًا شارحًا، وأحيانًا تزيل واحدًا، والاختبار دائمًا هل يفهم القارئ التالي الكود أسرع.

تضمين متغير تغيير محلي خالص. لا يؤثر أبدًا في المستدعين، ولا يغيّر أي واجهة، وفي لغة ثابتة الأنواع بدعم أدوات جيد يكون آمنًا بقدر ما تكون عملية إعادة هيكلة. ويكمن معظم الخطر في سؤال واحد: هل ينتج تقييم التعبير عند نقطة الاستخدام القيمة نفسها التي أنتجها عند نقطة التصريح؟

## الخطوات

1. **تحقق من أن الجانب الأيمن بلا آثار جانبية ومستقر.** سيُقيَّم التعبير في كل مكان استُخدم فيه المتغير، ربما عدة مرات، وربما لاحقًا عن ذي قبل. وهذا آمن حين يكون التعبير [شفافًا مرجعيًا](https://en.wikipedia.org/wiki/Referential_transparency)، مثل قراءة خاصية على كائن لا يعدّله شيء أو حساب نقي. وغير آمن لدالة تعدّل حالة، أو تقرأ ساعة (`Date.now()`)، أو تولّد معرّفًا (`crypto.randomUUID()`)، أو تجري استدعاء شبكة، أو تنتظر وعدًا.
2. **تحقق من أن المدخلات لا تتغير بين التصريح والاستخدام.** إن التقط المتغير `cart.items.length` ثم أضاف الكود إلى `cart.items` قبل قراءة المتغير، فالتضمين يغيّر القيمة. ابحث عن الإسنادات والاستدعاءات المعدِّلة بينهما.
3. **إن لم يكن المتغير غير قابل للتغيير أصلًا، فاجعله كذلك واختبر.** في TypeScript، غيّر `let` إلى `const`. وإن اعترض المترجم، فالمتغير يُسند أكثر من مرة، وتحتاج [تقسيم المتغير](../تقسيم-المتغير/) أولًا، أو أنه ليس مرشحًا.
4. **استبدل بالإشارة الأولى الجانب الأيمن.** ضعه بين أقواس إن كانت أولوية المعاملات قد تغيّر معناه في الموضع الجديد (مثل تضمين `a + b` في `x * total`).
5. **اختبر.**
6. **كرر لكل إشارة متبقية.**
7. **أزل التصريح والإسناد.** واختبر مجددًا.

تستطيع المحررات أتمتة معظم هذا. تشحن النسخ الحديثة من TypeScript إجراء كود «Inline variable»، المتاح في Visual Studio Code والمحررات الأخرى التي تستخدم خدمة لغة TypeScript، ولدى بيئات JetBrains مكافئ منذ سنوات. وتتولى الأداة الأقواس والإشارات؛ لكنك ما زلت تحتاج الحكم على الآثار الجانبية والتعديل، التي لا تستطيع الأداة رؤيتها.

## مثال

إليك دالة من خدمة دفع تقرر هل يحتاج دفع ببطاقة مراجعة يدوية.

```typescript
interface Payment {
  id: string;
  amountCents: number;
  currency: "USD" | "EUR" | "GBP";
  cardCountry: string;
  billingCountry: string;
  customerAgeDays: number;
}

const HIGH_VALUE_THRESHOLD_CENTS = 100_000;
const NEW_CUSTOMER_DAYS = 30;

export function needsManualReview(payment: Payment): boolean {
  const amount = payment.amountCents;
  const cardCountry = payment.cardCountry;
  const billingCountry = payment.billingCountry;
  const countryMismatch = cardCountry !== billingCountry;
  const isHighValue = amount >= HIGH_VALUE_THRESHOLD_CENTS;
  const age = payment.customerAgeDays;
  const isNewCustomer = age < NEW_CUSTOMER_DAYS;
  const result = isHighValue && (countryMismatch || isNewCustomer);
  return result;
}
```

بعض هذه المتغيرات يشرح القاعدة: `countryMismatch`، و`isHighValue`، و`isNewCustomer` تسمّي حقائق يركّبها التعبير الأخير. وأخرى لا تفعل إلا نسخ خاصية إلى اسم أقصر (`amount`، و`cardCountry`، و`billingCountry`، و`age`)، و`result` موجود فقط ليُعاد.

**الخطوة 1: ضمّن الأسماء المستعارة.** كل اسم مستعار يقرأ خاصية من `payment`، وهو كائن بسيط لا يعدّله شيء في هذه الدالة. والقراءات نقية ومستقرة، فاستبدل بكل إشارة الوصول إلى الخاصية واحذف التصريح.

```typescript
export function needsManualReview(payment: Payment): boolean {
  const countryMismatch = payment.cardCountry !== payment.billingCountry;
  const isHighValue = payment.amountCents >= HIGH_VALUE_THRESHOLD_CENTS;
  const isNewCustomer = payment.customerAgeDays < NEW_CUSTOMER_DAYS;
  const result = isHighValue && (countryMismatch || isNewCustomer);
  return result;
}
```

لاحظ أن `payment.amountCents` أوضح من `amount`: إنه يحمل الوحدة، التي أسقطها الاسم المستعار.

**الخطوة 2: ضمّن متغير الإرجاع.** يُسند `result` مرة واحدة ويُعاد فورًا.

```typescript
export function needsManualReview(payment: Payment): boolean {
  const countryMismatch = payment.cardCountry !== payment.billingCountry;
  const isHighValue = payment.amountCents >= HIGH_VALUE_THRESHOLD_CENTS;
  const isNewCustomer = payment.customerAgeDays < NEW_CUSTOMER_DAYS;
  return isHighValue && (countryMismatch || isNewCustomer);
}
```

نتوقف هنا. المتغيرات الثلاثة المتبقية متغيرات شارحة بمعنى [استخراج متغير](../استخراج-متغير/): كلٌّ منها يسمّي حقيقة يتحدث عنها العمل، وتضمينها سيعيد المقارنات إلى سطر كثيف واحد.

```typescript
const flagged = needsManualReview({
  id: "PAY-88123",
  amountCents: 245_000,
  currency: "USD",
  cardCountry: "BR",
  billingCountry: "US",
  customerAgeDays: 400,
});
console.log(flagged); // true: high value with a country mismatch
```

**حين يكون التضمين علة.** تأمل هذه القطعة من الخدمة نفسها:

```typescript
interface AuditEvent {
  id: string;
  occurredAt: number;
  paymentId: string;
  action: "authorized" | "captured";
}

declare function auditLog(event: AuditEvent): void;
declare function sendToProcessor(paymentId: string, idempotencyKey: string): Promise<void>;

export async function capture(payment: Payment): Promise<void> {
  const idempotencyKey = crypto.randomUUID();
  const capturedAt = Date.now();
  await sendToProcessor(payment.id, idempotencyKey);
  auditLog({ id: idempotencyKey, occurredAt: capturedAt, paymentId: payment.id, action: "captured" });
}
```

تضمين `idempotencyKey` سيولّد معرّفين مختلفين، فلا يعود سجل التدقيق مطابقًا للطلب المرسل إلى المعالج، وستفقد إعادة المحاولة ضمان [عدم التأثر بالتكرار](https://en.wikipedia.org/wiki/Idempotence). وتضمين `capturedAt` سيسجّل الوقت بعد استدعاء الشبكة لا قبله. ويبدو المتغيران كلاهما مرشحين (إسناد واحد، وتعبير بسيط) ويجب أن يبقيا كلاهما. وهذا الحكم الذي لا تستطيع الأداة إصداره نيابة عنك.

## متى تستخدمه

- **حين يكون المتغير اسمًا مستعارًا لتعبير قصير واضح.** نسخ `order.customerId` إلى `customerId` نادرًا ما يساعد؛ فالوصول إلى الخاصية يسمّي القيمة أصلًا.
- **حين يوجد متغير فقط ليُعاد أو يُمرَّر فورًا.** `const result = f(); return result;` سطر زائد.
- **حين يعترض متغير طريق استخراج دالة.** ضمّن المحليات التي تكون أسماء مستعارة للمعاملات حتى تحتاج الدالة المستخرجة مدخلات أقل.
- **حين يكون اسم المتغير أسوأ من التعبير.** تعبير مثل `invoice.dueDate < today` يتفوق على متغير يسمى `flag` أو `check`.
- **حين تنظف بعد عملية إعادة هيكلة أخرى.** نقل المنطق إلى مكان آخر كثيرًا ما يترك خلفه متغيرًا يحمل نتيجة استدعاء تُستخدم مرة؛ ضمّنه.
- **حين تتراجع عن استخراج متغير لم يساعد.** إن تبيّن أن الاسم المستخرج ليس أوضح من التعبير، فأعد التعبير.

## متى لا تستخدمه

- **حين يكون للتعبير آثار جانبية أو يكون غير حتمي.** الاستدعاءات التي تعدّل الحالة، أو تقرأ الساعة، أو تولّد قيمًا عشوائية، أو تؤدي إدخالًا وإخراجًا يجب أن تعمل مرة واحدة بالضبط، في المكان الذي عملت فيه سابقًا.
- **حين تتغير المدخلات بين التصريح والاستخدام.** لقطة مأخوذة قبل تعديل قيمة مختلفة عن التعبير المقروء بعده.
- **حين يسمّي المتغير حقيقة ذات معنى.** إن صرّح الاسم بمفهوم عمل (`isOverdue`، `remainingCapacity`)، فهو يؤدي عملًا. أبقه، أو رقّه إلى دالة بـ[استبدال المتغير المؤقت باستعلام](../استبدال-المتغير-المؤقت-باستعلام/).
- **حين يكون التعبير مكلفًا ويُستخدم عدة مرات.** تضمين بحث في قاعدة بيانات أو حساب كبير في جسم حلقة يضاعف كلفته. أبقِ المتغير، أو خزّن النتيجة مؤقتًا عن قصد.
- **حين يُسند المتغير أكثر من مرة.** التضمين آمن فقط لإسناد واحد. استخدم [تقسيم المتغير](../تقسيم-المتغير/) أولًا إن كان للمتغير عدة أدوار.
- **حين يحمل المتغير نتيجة `await`.** تضمين قيمة منتظرة يغيّر متى، وكم مرة، يحدث العمل غير المتزامن.

## إعادة الهيكلة العكسية

[استخراج متغير](../استخراج-متغير/) العكس. يأخذ تعبيرًا ويسمّيه بمتغير محلي. وكثيرًا ما يُستخدمان متتاليين: استخرج متغيرات لفهم تعبير متشابك، ثم ضمّن ما تبيّن أنه ضوضاء حالما تتضح البنية.

## أنماط ذات صلة

- [استخراج متغير](../استخراج-متغير/): العكس؛ سمِّ تعبيرًا بمتغير محلي.
- [تضمين دالة](../تضمين-دالة/): الحركة نفسها على مستوى الدالة، لدالة جسمها واضح كاسمها.
- [استبدال المتغير المؤقت باستعلام](../استبدال-المتغير-المؤقت-باستعلام/): يزيل مؤقتًا بتحويله إلى استدعاء دالة؛ فضّله حين يستحق الاسم الإبقاء والمشاركة.
- [تقسيم المتغير](../تقسيم-المتغير/): يفك تشابك متغير بعدة إسنادات حتى يمكن تضمين كل واحد أو إعادة تسميته.
- [استخراج دالة](../استخراج-دالة/): تضمين المحليات كثيرًا ما يجعل الاستخراج ممكنًا.
- [الاسم الغامض](../الاسم-الغامض/): أسماء المتغيرات المبهمة إشارة قوية للتضمين أو إعادة التسمية.
- [الدالة الطويلة](../الدالة-الطويلة/): تراكم الدوال الطويلة محليات تعيق التفكيك.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يغطي الفصل 6 تضمين متغير مع استخراج متغير. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Inline Variable»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/inlineVariable.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. مدخل «Inline Temp» الأصلي.
- Kent Beck، *Tidy First? A Personal Exercise in Empirical Software Design*، O'Reilly Media، 2023. ترتيبات صغيرة قابلة للعكس وفكرة أن كلًّا منها يمكن أن يسير في أي اتجاه.
- Steve McConnell، *Code Complete*، الطبعة الثانية، Microsoft Press، 2004. الفصل 10، «General Issues in Using Variables»، عن النطاق، والاستمرارية، واستخدام كل متغير لغرض واحد.
- William F. Opdyke، *Refactoring Object-Oriented Frameworks*، أطروحة دكتوراه، University of Illinois at Urbana-Champaign، 1992. معالجة رسمية مبكرة للشروط المسبقة التي تجعل عمليات إعادة الهيكلة حافظة للسلوك.
- توثيق Visual Studio Code، «Refactoring». <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia، «Referential transparency»، الخاصية التي تجعل تضمين تعبير آمنًا. <https://en.wikipedia.org/wiki/Referential_transparency>
