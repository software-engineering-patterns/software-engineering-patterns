---
title: إزاحة التعليمات
slug: إزاحة-التعليمات
category: refactorings
kind: refactoring
summary: انقل تعليمة أو مجموعة تعليمات صعودًا أو نزولًا داخل دالة حتى يجلس الكود الذي يعمل معًا متجاورًا.
aliases:
  - إزاحة التعليمات
  - دمج أجزاء الشرط المكررة
  - Slide Statements
  - Consolidate Duplicate Conditional Fragments
tags:
  - refactoring
  - readability
  - functions
  - cohesion
related:
  - استخراج-دالة
  - تقسيم-الحلقة
  - نقل-التعليمات-إلى-الدالة
  - نقل-التعليمات-إلى-المستدعين
  - تقسيم-المرحلة
  - استخراج-متغير
  - الدالة-الطويلة
  - البيانات-القابلة-للتغيير
---
# إزاحة التعليمات

## ملخص

تنقل إزاحة التعليمات تعليمة واحدة، أو مجموعة صغيرة متصلة من التعليمات، إلى موضع مختلف في الدالة نفسها دون تغيير ما تفعله الدالة. والهدف وضع الكود الذي يعمل معًا متجاورًا: متغير يُصرَّح به مباشرة قبل أول استخدام له، وخطوات حساب واحد في كتلة واحدة، والآثار الجانبية لإجراء واحد في مكان واحد. وهي [عملية إعادة هيكلة](https://en.wikipedia.org/wiki/Code_refactoring) صغيرة جدًا، وهي الخطوة التحضيرية التي تجعل كثيرًا من العمليات الأكبر ممكنة، وأولها [استخراج دالة](../استخراج-دالة/).

## الدافع

الكود أسهل قراءة حين تكون الأشياء المترابطة متقاربة. إن لمست خمسة أسطر بنية البيانات نفسها وكانت موزعة عبر أربعين سطرًا من عمل غير مرتبط، فعلى القارئ حمل الأربعين كلها في رأسه ليرى الفكرة الواحدة. أزح الأسطر الخمسة معًا فتصبح الفكرة مرئية، وكثيرًا مع سطر فارغ حولها، وهذا تلميح قوي إلى أنها تريد اسمًا.

الحالة الأكثر شيوعًا التصريحات. كثير من قواعد الكود، خاصة الأقدم التي كتبها أشخاص تدربوا على C أو Pascal، تصرّح بكل متغير في أعلى الدالة. وحين تصل إلى السطر الذي يستخدم `discount`، تكون قد نسيت من أين جاء وهل غيّره شيء بينهما. والتصريح بمتغير مباشرة قبل أول استخدام له يقصّر مدى حياته، أي امتداد الكود الذي يجب على القارئ فيه تتبع قيمته. ويطرح Steve McConnell الحجة نفسها في *Code Complete*: أبقِ المسافة بين الإشارات إلى متغير قصيرة، وأبقِ زمن حياته قصيرًا.

الحالة الثانية تجميع العمل للاستخراج. تريد سحب «تسعير الطلب» إلى دالته الخاصة، لكن أسطر التسعير متداخلة مع استدعاء مخزون وتعليمة سجل. ولا تستطيع استخراج قطعة غير متصلة. أزح أسطر التسعير معًا أولًا، ثم استخرجها. وتضع الطبعة الثانية من *Refactoring* لـMartin Fowler إزاحة التعليمات في فصل «Moving Features» إلى جانب [نقل التعليمات إلى الدالة](../نقل-التعليمات-إلى-الدالة/) و[نقل التعليمات إلى المستدعين](../نقل-التعليمات-إلى-المستدعين/)، وتلك العمليات تعتمد عليها أيضًا: تزيح تعليمة بجانب استدعاء قبل أن تنقلها إلى داخل المستدعى أو خارجه.

الحالة الثالثة التكرار عند حواف شرط. إن انتهى فرعا `if` كلاهما بالتعليمة نفسها، فيمكنك إزاحتها خارج الفرعين إلى ما بعد الشرط مباشرة، فيختفي التكرار. وكان في الطبعة الأولى من *Refactoring* مدخل منفصل لهذا، Consolidate Duplicate Conditional Fragments (دمج أجزاء الشرط المكررة). وتطويه الطبعة الثانية في إزاحة التعليمات، ولهذا يظهر ذلك الاسم هنا اسمًا بديلًا.

ويصف كتاب Kent Beck *Tidy First?* الحركة نفسها تحت عدة من ترتيباته، منها «Reading Order»، و«Cohesion Order»، و«Move Declaration and Initialization Together». المفردات مختلفة، والدافع واحد: أعد ترتيب الكود حتى يصادفه القارئ بالترتيب الذي يجعله أسهل فهمًا.

## الخطوات

الجزء الصعب الوحيد في الإزاحة معرفة هل يُسمح لك بها. نقل تعليمة يغيّر ترتيب التقييم، والترتيب مهم كلما اعتمدت تعليمة على أخرى عبر [اعتمادات البيانات](https://en.wikipedia.org/wiki/Data_dependency) أو [الآثار الجانبية](https://en.wikipedia.org/wiki/Side_effect_(computer_science)).

1. **اختر القطعة وموضعها الهدف.** قرر أي التعليمات تنتقل وإلى أين. وعادةً يكون الهدف «مباشرة قبل أول استخدام» أو «بجانب الأسطر الأخرى التي تؤدي المهمة نفسها».
2. **افحص كل تعليمة ستزيح متجاوزًا إياها بحثًا عن التداخل.** تخلَّ عن الإزاحة، أو أزح مسافة أقصر، إن تحقق أيٌّ مما يلي:
   - تشير القطعة إلى متغير يُصرَّح به أو يُسند بين موضعها القديم والجديد، وأنت تنقلها قبل تلك النقطة.
   - تقرأ تعليمة بين الموضعين متغيرًا تصرّح به القطعة أو تسنده، وأنت تنقل القطعة بعدها.
   - تعدّل تعليمة بين الموضعين شيئًا تقرؤه القطعة، مثل خاصية لكائن مشترك.
   - تعدّل القطعة شيئًا تقرؤه تعليمة بينهما.
   - للقطعة ولتعليمة بينهما كلتيهما آثار جانبية مرئية خارجيًا (استدعاءات شبكة، أو كتابات قاعدة بيانات، أو مدخلات سجل أو تدقيق، أو مقاييس)، وترتيبهما النسبي يهم أحدًا خارج الدالة.
3. **اقطع القطعة والصقها في الهدف.** أوامر «انقل السطر لأعلى» و«انقل السطر لأسفل» في محررك تجعل هذا سريعًا وتبقي كل خطوة صغيرة.
4. **شغّل الاختبارات.** إن فشل شيء، فتراجع وأزح بخطوات أصغر حتى تجد التعليمة التي تتداخل.

فحص التداخل سهل حين يتبع الكود [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/): الدالة التي تحسب قيمة وتعيدها فقط يمكن أن تُزاح متجاوزة أي شيء تقريبًا، لأنها لا تغيّر حالة ولا تعتمد على حالة خفية. ويكون صعبًا حين تعدّل الدوال وسائطها أو كائنات مشتركة، لأن عليك قراءة المستدعى لتعرف ما يتغير. وهذه الصعوبة إحدى كلف [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/)، ومُعدِّلات `readonly` وتصريحات `const` في TypeScript تساعدك هنا بأن تتيح للمترجم إثبات أن قيمة لا يمكن أن تتغير بين نقطتين.

ويستحق الكود غير المتزامن نظرة إضافية. كل `await` نقطة يمكن أن يعمل فيها عمل آخر، فإزاحة تعليمة عبر `await` قد تغيّر الحالة التي تلاحظها إن كانت تلك الحالة مشتركة خارج الدالة.

## مثال

إليك دالة تقديم طلب من متجر إلكتروني. تعمل، لكن التصريحات متكدسة في الأعلى، وحجز المخزون يحدث قبل الحاجة إليه بكثير، وحساب التسعير مقسوم بعمل غير مرتبط.

```typescript
interface CartLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

interface Customer {
  id: string;
  region: string;
  loyaltyTier: "standard" | "gold";
  paymentMethodId: string;
}

interface Deps {
  ids: { next(): string };
  pricing: { forRegion(region: string): Promise<{ taxRate: number }> };
  inventory: {
    reserve(orderId: string, lines: readonly CartLine[]): Promise<{ id: string }>;
    release(reservationId: string): Promise<void>;
  };
  payments: {
    charge(
      methodId: string,
      amountCents: number,
      reference: string,
    ): Promise<{ ok: true; id: string } | { ok: false; reason: string }>;
  };
  audit: { record(event: string, data: Record<string, unknown>): void };
}

class PaymentDeclinedError extends Error {
  constructor(readonly orderId: string, readonly reason: string) {
    super(`Payment declined for order ${orderId}: ${reason}`);
  }
}

export async function placeOrder(cart: readonly CartLine[], customer: Customer, deps: Deps) {
  const orderId = deps.ids.next();
  const pricing = await deps.pricing.forRegion(customer.region);
  let discountCents = 0;
  const reservation = await deps.inventory.reserve(orderId, cart);

  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  deps.audit.record("order.priced", { orderId, subtotalCents });
  if (customer.loyaltyTier === "gold") {
    discountCents = Math.round(subtotalCents * 0.05);
  }
  const taxCents = Math.round((subtotalCents - discountCents) * pricing.taxRate);
  const totalCents = subtotalCents - discountCents + taxCents;

  const charge = await deps.payments.charge(customer.paymentMethodId, totalCents, orderId);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    throw new PaymentDeclinedError(orderId, charge.reason);
  }
  return { orderId, totalCents, chargeId: charge.id, reservationId: reservation.id };
}
```

تريد استخراج التسعير إلى دالته الخاصة، لكن أسطر التسعير ليست متصلة. أزح بخطوات صغيرة، مشغّلًا الاختبارات بعد كل واحدة.

**الخطوة 1: أزح تصريح الخصم نزولًا إلى أول استخدام له.** بين موضعه القديم والجديد، لا شيء يقرأ `discountCents` أو يكتبه، فالنقل آمن. وحالما يجلس التصريح مباشرة فوق `if`، ترى أن المتغير يُسند مرة واحدة بالضبط في كل مسار، فيمكن أن يصبح `const` بتعبير شرطي. وذلك التغيير الأخير متابعة صغيرة، لا جزء من الإزاحة نفسها.

**الخطوة 2: أزح البحث عن نسبة الضريبة نزولًا إلى ما فوق حساب الضريبة مباشرة.** لا يُقرأ `pricing` إلا في مكان واحد. والبحث استعلام بلا آثار جانبية تهم المستدعي، فنقله متجاوزًا الحجز والمجموع الفرعي آمن.

**الخطوة 3: أزح سجل التدقيق تحت كتلة التسعير.** يقرأ `orderId` و`subtotalCents`، وكلاهما مُسند أصلًا. والتعليمات التي يتجاوزها لا تحسب إلا قيمًا محلية، فلا شيء مما يقرؤه يتغير.

**الخطوة 4: أزح الحجز نزولًا إلى ما قبل الخصم من البطاقة مباشرة.** هذه الخطوة التي تستحق التفكير. الحجز استدعاء بعيد بأثر مرئي: يُحجز المخزون في نظام المستودع. وإزاحته لاحقًا تعني أن مدخل التدقيق يُكتب الآن قبل حجز المخزون لا بعده. ولا شيء في هذه الدالة يقرأ `reservation` حتى فرع الفشل، فاعتمادات البيانات سليمة. وترتيب الأثرين الجانبيين هو السؤال. هنا يُستخدم سجل التدقيق لتحليل التسعير ولا أحد يعتمد على ترتيبه نسبة إلى الحجوزات، فالإزاحة مقبولة، ولها فائدة جانبية لطيفة: يُحجز المخزون الآن وقتًا أقصر. وفي فريق يكون فيه سجل التدقيق سجل امتثال للترتيب الدقيق للعمليات، ستترك الحجز حيث كان.

بعد الإزاحات، تُقرأ الدالة في ثلاث فقرات واضحة:

```typescript
export async function placeOrder(cart: readonly CartLine[], customer: Customer, deps: Deps) {
  const orderId = deps.ids.next();

  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents =
    customer.loyaltyTier === "gold" ? Math.round(subtotalCents * 0.05) : 0;
  const pricing = await deps.pricing.forRegion(customer.region);
  const taxCents = Math.round((subtotalCents - discountCents) * pricing.taxRate);
  const totalCents = subtotalCents - discountCents + taxCents;
  deps.audit.record("order.priced", { orderId, subtotalCents });

  const reservation = await deps.inventory.reserve(orderId, cart);
  const charge = await deps.payments.charge(customer.paymentMethodId, totalCents, orderId);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    throw new PaymentDeclinedError(orderId, charge.reason);
  }
  return { orderId, totalCents, chargeId: charge.id, reservationId: reservation.id };
}
```

فقرة التسعير الآن متصلة ولها مخرج واحد، `totalCents`، فـ[استخراج دالة](../استخراج-دالة/) مباشر:

```typescript
async function priceCart(
  cart: readonly CartLine[],
  customer: Customer,
  pricing: Deps["pricing"],
): Promise<{ subtotalCents: number; totalCents: number }> {
  const subtotalCents = cart.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  const discountCents =
    customer.loyaltyTier === "gold" ? Math.round(subtotalCents * 0.05) : 0;
  const { taxRate } = await pricing.forRegion(customer.region);
  const taxCents = Math.round((subtotalCents - discountCents) * taxRate);
  return { subtotalCents, totalCents: subtotalCents - discountCents + taxCents };
}

// Usage inside placeOrder:
const { subtotalCents, totalCents } = await priceCart(cart, customer, deps.pricing);
deps.audit.record("order.priced", { orderId, subtotalCents });
```

لم تكن أيٌّ من الحركات الفردية ذكية. ومعًا حوّلت دالة كان عليك تتبعها سطرًا سطرًا إلى واحدة تُقرأ «سعّره، احجزه، اخصمه»، وأزالت متغيرًا قابلًا للتغيير في الطريق.

## متى تستخدمه

- **حين يُصرَّح بمتغير بعيدًا عن أول استخدام له.** أزح التصريح نزولًا حتى يلقاه القارئ في اللحظة التي يهم فيها، وحتى تستطيع الأدوات والمراجعون رؤية أنه يُسند مرة واحدة فقط.
- **حين تريد استخراج دالة لكن القطعة ليست متصلة.** أزح الأسطر المترابطة معًا، ثم استخرج.
- **حين يبدأ فرعا شرط كلاهما أو ينتهيان بالتعليمة نفسها.** أزح التعليمة المشتركة خارج الفرعين وأزل المكررة.
- **حين تكون فقرات دالة متداخلة.** تجميع الأسطر حسب المهمة التي تؤديها كثيرًا ما يكفي لجعل [الدالة الطويلة](../الدالة-الطويلة/) مقروءة، ويُريك أين ينبغي أن تكون حدود الدوال.
- **قبل نقل التعليمات إلى الدالة أو نقل التعليمات إلى المستدعين.** أزح التعليمة بجانب الاستدعاء أولًا حتى يكون النقل قصًا ولصقًا بسيطًا.
- **حين يُكتسب مورد قبل الحاجة إليه بكثير.** إزاحة الاكتساب أقرب إلى استخدامه، كما مع الحجز أعلاه، تقصّر مدة الاحتفاظ به.

## متى لا تستخدمه

- **حين يكون لتعليمة بينهما أثر جانبي يهم ترتيبه.** إعادة ترتيب كتابتين، أو استدعاءين بعيدين، أو كتابة ومدخل سجل، قد تكون تغييرًا حقيقيًا في السلوك حتى حين لا يربطهما متغير. وإن لم تستطع إقناع نفسك بأن لا أحد خارج الدالة يهتم بالترتيب، فاتركه.
- **حين لا تستطيع معرفة ما تعدّله دالة مستدعاة.** إن أخذ استدعاء بينهما كائنًا مشتركًا وقد يغيّره، فإزاحة قراءة لذلك الكائن عبر الاستدعاء مقامرة. اجعل آثار المستدعى مرئية أولًا، أو استخدم [فصل الاستعلام عن المعدِّل](../فصل-الاستعلام-عن-المعدِّل/).
- **حين يكون الترتيب متعمدًا للأداء أو الصحة.** بدء طلب بطيء مبكرًا حتى يعمل بالتوازي مع عمل محلي، أو اكتساب الأقفال بترتيب ثابت لتجنب الجمود، أسباب جيدة لجلوس الكود حيث هو. اترك تعليقًا قصيرًا حتى لا يزيحه الشخص التالي.
- **حين تزيح عبر `await` يتيح لكود آخر لمس حالة مشتركة.** قد تلاحظ التعليمة قيمًا مختلفة على الجانب الآخر. أبقها حيث هي ما لم تكن الحالة محلية.
- **حين لا توجد اختبارات والكود مليء بالتعديل.** يعتمد فحص التداخل على معرفة ما تقرؤه كل تعليمة وتكتبه. ودون اختبارات ومع حالة قابلة للتغيير مشتركة بكثافة، يفوق الخطر مكسب القراءة. أضف اختبارات توصيف أولًا.
- **حين تكون الإزاحة تجميلية فقط في كود لا يغيّره أحد.** إعادة ترتيب الأسطر في وحدة مستقرة تُحدث اضطرابًا في تاريخ التحكم بالإصدارات دون مساعدة أحد. أزح جزءًا من تغيير تجريه أصلًا.

## إعادة الهيكلة العكسية

إزاحة التعليمات عكس نفسها. إن جعلت إزاحة الأمور أسوأ، فأزح القطعة عائدة. وتنطبق قواعد التداخل نفسها في الاتجاهين.

## أنماط ذات صلة

- [استخراج دالة](../استخراج-دالة/): عملية إعادة الهيكلة التي تحضّر لها إزاحة التعليمات أكثر من غيرها، بجعل قطعة متصلة.
- [تقسيم الحلقة](../تقسيم-الحلقة/): بعد تقسيم حلقة، تزيح عادةً كل حلقة جديدة بجانب الكود الذي يستخدم نتيجتها.
- [نقل التعليمات إلى الدالة](../نقل-التعليمات-إلى-الدالة/): أزح تعليمة بجانب استدعاء، ثم انقلها إلى المستدعى.
- [نقل التعليمات إلى المستدعين](../نقل-التعليمات-إلى-المستدعين/): الاتجاه المعاكس، ينقل تعليمة خارج دالة بعد إزاحتها إلى حافة الجسم.
- [تقسيم المرحلة](../تقسيم-المرحلة/): إعادة هيكلة أكبر تبني نحوها الإزاحة والاستخراج، تفصل الحساب عن الآثار.
- [استخراج متغير](../استخراج-متغير/): حالما تجلس الأسطر المترابطة معًا، تصبح تسمية القيم الوسيطة أسهل.
- [الدالة الطويلة](../الدالة-الطويلة/): الرائحة التي تساعد الإزاحة على تقسيمها إلى فقرات مسماة.
- [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/): الرائحة التي تجعل الإزاحة خطرة، لأن الكتابات الخفية تنشئ اعتمادات خفية.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يصف الفصل 8، «Moving Features»، إزاحة التعليمات وخطواتها. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Slide Statements»، كتالوج Refactoring، refactoring.com. <https://refactoring.com/catalog/slideStatements.html>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الأولى (مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts)، Addison-Wesley، 1999. يحتوي Consolidate Duplicate Conditional Fragments، الذي تستوعبه الطبعة الثانية في إزاحة التعليمات.
- Kent Beck، *Tidy First? A Personal Exercise in Empirical Software Design*، O'Reilly Media، 2023. ترتيبات «Reading Order» و«Cohesion Order» و«Move Declaration and Initialization Together» هي الحركة نفسها من زاوية مختلفة.
- Steve McConnell، *Code Complete*، الطبعة الثانية، Microsoft Press، 2004. يجادل الفصل 10، «General Issues in Using Variables»، لصالح إبقاء مسافات المتغيرات وأزمنة حياتها قصيرة.
- Michael C. Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004. تقنيات لوضع الكود تحت الاختبار حتى تكون إعادة الترتيب آمنة.
- Wikipedia، «Data dependency». <https://en.wikipedia.org/wiki/Data_dependency>
- Wikipedia، «Code refactoring». <https://en.wikipedia.org/wiki/Code_refactoring>
