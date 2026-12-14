---
title: الدالة الطويلة
slug: الدالة-الطويلة
category: code-smells
kind: code-smell
summary: دالة تفعل أشياء كثيرة جدًا، على مستويات تفصيل كثيرة جدًا، حتى لا تستطيع رؤية ما تفعله دون قراءة كل سطر.
aliases:
  - الدالة الطويلة
  - الطريقة الطويلة
  - Long Function
  - Long Method
tags:
  - readability
  - refactoring
  - maintainability
  - complexity
related:
  - استخراج-دالة
  - تقسيم-المرحلة
  - تفكيك-الشرط
  - استبدال-المتغير-المؤقت-باستعلام
  - استبدال-الدالة-بأمر
  - الصنف-الكبير
  - شيفرة-السهم
  - التعقيد-الشرطي
---
# الدالة الطويلة

## ملخص

تحشر الدالة الطويلة خطوات، وقرارات، ومستويات تفصيل كثيرة في جسم واحد. ولتعرف ما تفعله، عليك قراءتها كلها؛ ولتغيير خطوة واحدة، عليك فهم كيف تتفاعل مع الأخرى عبر المتغيرات المحلية المشتركة. وسمّت الطبعة الأولى من *Refactoring* هذه الرائحة «الطريقة الطويلة» (Long Method)؛ وأعادت الطبعة الثانية تسميتها «الدالة الطويلة» لتغطي أي شيء قابل للاستدعاء. ونصيحة Fowler ليست «أبقِ الدوال تحت N سطرًا» بل «افصل النية عن التنفيذ»: كلما شعرت بالحاجة إلى شرح ما تفعله كتلة، ضع تلك الكتلة في دالة مسماة باسم الشرح.

## الأعراض

- عليك التمرير لرؤية الدالة كلها، أو تطوي مناطق في محررك للتنقل فيها.
- تعمل التعليقات عناوين أقسام: `// validate`، و`// compute totals`، و`// send email`.
- متغيرات محلية كثيرة تُصرَّح في الأعلى وتُعاد إسنادها طوالها.
- تداخل عميق للشروط والحلقات، كثيرًا مع تعليمات `continue` و`break` مبكرة.
- اسم الدالة مبهم (`process`، و`handle`، و`run`) لأنه لا يستطيع اسم دقيق تغطية كل ما تفعله.
- تحتاج اختبارات الدالة إعدادًا متقنًا وحالات كثيرة، ومع ذلك تفوّت فروعًا.
- تتجمع تعارضات الدمج في هذه الدالة، لأن كل ميزة تلمسها.
- تشتكي أدوات الفحص: [تعقيد دوري](https://en.wikipedia.org/wiki/Cyclomatic_complexity) عالٍ، أو تنطلق قواعد مثل `max-lines-per-function` و`complexity` في ESLint.

## لماذا يضر

الطول نفسه مؤشر بديل. وما يضر هو ما يجلبه الطول عادةً معه.

- **مستويات تجريد مختلطة.** تتنقل الدالة بين «احجز المخزون للطلب» و«ابنِ نص SQL للصف 3» في أسطر متتالية. ويضطر دماغك لتغيير التكبير باستمرار، فتفقد القصة الكلية.
- **متغيرات محلية مشتركة قابلة للتغيير.** متغير يُسند في السطر 12، ويُعدَّل في السطر 40، ويُقرأ في السطر 85 تبعية غير مرئية بين ثلاثة أجزاء من الدالة. ولا تستطيع تغيير أيٍّ منها بأمان دون تتبع الأخرى.
- **صعبة الاختبار.** لا تستطيع اختبار خطوة التسعير دون إعداد التحقق، والمخزون، والدفع، والبريد أيضًا. فيختبر الناس أقل، أو يختبرون فقط عبر مسارات من الطرف إلى الطرف بطيئة.
- **صعبة إعادة الاستخدام.** حساب الضريبة المدفون في المنتصف لا يمكن استدعاؤه من أي مكان آخر، فيُنسخ (انظر [الشيفرة المكررة](../الشيفرة-المكررة/)).
- **مغناطيس للتغيير.** لأن كل شيء يعيش في مكان واحد، يذهب كل تغيير هناك، وتظل الدالة تنمو. ونادرًا ما تقصر الدوال الطويلة من تلقاء نفسها.
- **أسماء رديئة.** دالة تفعل ستة أشياء لا يمكن أن يكون لها اسم قصير دقيق، فينتهي بها الأمر باسم مبهم ([الاسم الغامض](../الاسم-الغامض/)).

للدوال الصغيرة كلفة أيضًا: يجب أن تقفز إلى تعريفاتها. وحجة Fowler في مقاله «FunctionLength» أنه مع الأسماء الجيدة نادرًا ما تحتاج إلى ذلك، لأن الاسم يخبرك ما يفعله الجسم. وهذا لا يعمل إلا إن كانت الأسماء جيدة.

## الأسباب

- **الإضافة أسهل من إعادة الهيكلة.** يصل متطلب جديد؛ وأسهل مكان لوضعه بضعة أسطر إضافية في الدالة التي تعالج التدفق أصلًا. كرر ذلك عامين.
- **عادات إجرائية.** الكود المكتوب نصًا برمجيًا من الأعلى إلى الأسفل، كما في [نص المعاملة](../نص-المعاملة/)، يميل إلى النمو خطيًا مع عدد قواعد العمل.
- **القلق بشأن الأداء.** يتجنب بعض المطورين الاستدعاءات خوفًا من العبء. وفي بيئات التشغيل الحديثة، كلفة استدعاء دالة مهملة لكل كود العمل تقريبًا.
- **الخوف من كسر الأشياء.** دون اختبارات، يبدو استخراج دالة خطرًا، فيضيف الناس إلى الموجود.
- **حالة محلية مشتركة.** حين تقرأ خطوات كثيرة المتغيرات المحلية نفسها وتكتبها، يعني استخراج أي خطوة تمرير معاملات كثيرة، ما يبدو أسوأ من تركها. وهذا قابل للحل (انظر عمليات إعادة الهيكلة أدناه)، لكنه رادع حقيقي.

## مثال

إليك معالج تقديم طلبات من واجهة خلفية صغيرة لتجارة إلكترونية. وهو ليس متطرفًا بمعايير الصناعة، وهذه هي النقطة: دوال كهذه في كل مكان.

```typescript
export async function placeOrder(req: PlaceOrderRequest, deps: Deps): Promise<PlaceOrderResult> {
  // validate
  if (req.lines.length === 0) return { ok: false, error: "Cart is empty" };
  for (const line of req.lines) {
    if (line.quantity <= 0 || !Number.isInteger(line.quantity)) {
      return { ok: false, error: "Invalid quantity for " + line.sku };
    }
  }
  const customer = await deps.customers.findById(req.customerId);
  if (!customer) return { ok: false, error: "Unknown customer" };

  // price
  let subtotal = 0;
  for (const line of req.lines) {
    const product = await deps.catalog.findBySku(line.sku);
    if (!product) return { ok: false, error: "Unknown product " + line.sku };
    let price = product.priceCents;
    if (customer.tier === "member" && product.memberDiscountEligible) {
      price = Math.round(price * 0.9);
    }
    subtotal += price * line.quantity;
  }
  let shipping = subtotal >= 7500 ? 0 : 499;
  if (req.shippingAddress.country !== "US") shipping += 1500;
  const tax = Math.round(subtotal * (await deps.tax.rateFor(req.shippingAddress)));
  const total = subtotal + shipping + tax;

  // reserve stock
  const reservation = await deps.inventory.reserve(req.lines);
  if (!reservation.ok) return { ok: false, error: "Out of stock: " + reservation.sku };

  // charge
  const charge = await deps.payments.charge(customer.paymentMethodId, total);
  if (!charge.ok) {
    await deps.inventory.release(reservation.id);
    return { ok: false, error: "Payment declined" };
  }

  // persist and notify
  const order = await deps.orders.insert({ customerId: customer.id, lines: req.lines, subtotal, shipping, tax, total, chargeId: charge.id });
  await deps.email.send(customer.email, "Your order " + order.id, "Thanks! Total: $" + (total / 100).toFixed(2));
  return { ok: true, orderId: order.id };
}
```

التعليقات هي ما يفضحها: كلٌّ منها اسم دالة ينتظر أن يولد. ويجلب قسم التسعير أيضًا كل منتج داخل الحلقة ويحسب الشحن والضريبة مضمنين، فلا أحد يستطيع اختبار التسعير دون محاكاة ست تبعيات. وإليك السلوك نفسه بعد تطبيق [استخراج دالة](../استخراج-دالة/) على كل كتلة معلّق عليها و[تقسيم المرحلة](../تقسيم-المرحلة/) لفصل التسعير النقي عن الآثار الجانبية.

```typescript
export async function placeOrder(req: PlaceOrderRequest, deps: Deps): Promise<PlaceOrderResult> {
  const validation = await validateRequest(req, deps);
  if (!validation.ok) return validation;
  const { customer, products } = validation;

  const taxRate = await deps.tax.rateFor(req.shippingAddress);
  const pricing = priceOrder(req.lines, products, customer, req.shippingAddress, taxRate);

  const reservation = await deps.inventory.reserve(req.lines);
  if (!reservation.ok) return { ok: false, error: "Out of stock: " + reservation.sku };

  const charge = await chargeOrRelease(customer, pricing.totalCents, reservation.id, deps);
  if (!charge.ok) return { ok: false, error: "Payment declined" };

  const order = await deps.orders.insert({ customerId: customer.id, lines: req.lines, ...pricing, chargeId: charge.id });
  await sendConfirmation(customer, order.id, pricing.totalCents, deps);
  return { ok: true, orderId: order.id };
}

// Pure: no I/O, easy to test exhaustively.
export function priceOrder(
  lines: readonly OrderLine[],
  products: ReadonlyMap<string, Product>,
  customer: Customer,
  address: Address,
  taxRate: number,
): Pricing {
  const subtotalCents = lines.reduce(
    (sum, line) => sum + unitPriceCents(products.get(line.sku)!, customer) * line.quantity,
    0,
  );
  const shippingCents = shippingFeeCents(subtotalCents, address);
  const taxCents = Math.round(subtotalCents * taxRate);
  return { subtotalCents, shippingCents, taxCents, totalCents: subtotalCents + shippingCents + taxCents };
}

function unitPriceCents(product: Product, customer: Customer): number {
  const discounted = customer.tier === "member" && product.memberDiscountEligible;
  return discounted ? Math.round(product.priceCents * 0.9) : product.priceCents;
}

function shippingFeeCents(subtotalCents: number, address: Address): number {
  const base = subtotalCents >= 7500 ? 0 : 499;
  return address.country === "US" ? base : base + 1500;
}
```

تُقرأ الدالة العليا الآن قائمة خطوات على مستوى تجريد واحد. و`priceOrder` [الدالة النقية](../الدالة-النقية/) تستطيع اختبارها بكائنات بسيطة في بضع ميلي ثوانٍ، وتعيد خطوة التحقق المنتجات المحمّلة فلا يعود التسعير يجري إدخالًا وإخراجًا داخل حلقة. وتُستخرج المساعدات `validateRequest`، و`chargeOrRelease`، و`sendConfirmation` بالطريقة نفسها ولا تُعرض. وتأكيد عدم الخلو في `priceOrder` آمن لأن التحقق أكد أصلًا وجود كل SKU؛ وإن أزعجك ذلك الاقتران، فاجعل التحقق يعيد بنية «بند مسعّر» ذات نوع بدلًا من ذلك.

النسخة المعاد هيكلتها ليست أقصر إجمالًا. بل أطول، لأن لكل دالة توقيعًا. والمكسب أن كل قطعة يمكن قراءتها، وتسميتها، واختبارها، وتغييرها وحدها.

## عمليات إعادة الهيكلة المفيدة

- [استخراج دالة](../استخراج-دالة/): حصان العمل. ويلاحظ Fowler في *Refactoring* أن تقصير دالة يعني في كل الأوقات تقريبًا تطبيق عملية إعادة الهيكلة هذه. وابحث عن التعليقات، وأجسام الحلقات، والفروع الشرطية مرشحات.
- [استبدال المتغير المؤقت باستعلام](../استبدال-المتغير-المؤقت-باستعلام/): يحوّل المتغيرات المؤقتة إلى دوال صغيرة، ما يزيل المتغيرات المحلية المشتركة التي تجعل الاستخراج محرجًا.
- [إدخال كائن معاملات](../إدخال-كائن-معاملات/) و[الحفاظ على الكائن الكامل](../الحفاظ-على-الكائن-الكامل/): يقلصان قوائم المعاملات التي كان الاستخراج سيخلقها.
- [استبدال الدالة بأمر](../استبدال-الدالة-بأمر/): حين تكون المتغيرات المحلية متشابكة لدرجة أن الاستخراج غير عملي، حوّل الدالة إلى كائن تحمل حقوله المتغيرات المحلية، ثم استخرج الطرق بحرية.
- [تفكيك الشرط](../تفكيك-الشرط/): استخرج الشرط وكل فرع من `if` معقدة إلى دوال مسماة.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): حين تختار `switch` طويلة السلوك حسب النوع.
- [تقسيم الحلقة](../تقسيم-الحلقة/): حلقة تفعل شيئين تصبح حلقتين، يمكن بعدها استخراج كلٍّ منهما.
- [تقسيم المرحلة](../تقسيم-المرحلة/): افصل حسابًا إلى مراحل، مثل «اجمع البيانات، ثم احسب، ثم تصرف»، تتواصل عبر بنية بيانات وسيطة.

## متى تستخدمه

تحمّل دالة طويلة معقول حين:

- تكون الدالة تسلسلًا مستويًا خطيًا من تعليمات بسيطة على مستوى تجريد واحد، مثل باني إعدادات، أو نص ترحيل، أو جدول مسارات. وتقسيمها لن يفعل إلا بعثرة قائمة.
- تنفذ خوارزمية معروفة شكلها المنشور إجراء واحد، وتقسيمها سيحجب التطابق مع المرجع.
- تكون حلقة داخلية ساخنة أظهر تحليل الأداء فيها أن البنية مهمة. وهذا نادر في كود العمل وينبغي أن تدعمه القياسات.
- تربط تعليمة `switch` كبيرة حالات كثيرة واحدًا لواحد بنتائج بسيطة، ويكون الربط أوضح شكل.
- تكون اختبارًا يمر عبر سيناريو طويل واحد خطوة بخطوة، وكل خطوة مقروءة.

ويعد *A Philosophy of Software Design* لـJohn Ousterhout ثقلًا موازنًا مفيدًا: يحذّر من تقسيم الدوال بدقة شديدة حتى تصبح كل قطعة سطحية ويضطر القارئ لتجميع المنطق عبر دوال صغيرة كثيرة. واهدف إلى دوال تخفي كلٌّ منها قدرًا ذا معنى من التعقيد خلف اسم بسيط.

## متى لا تستخدمه

قسّمها حين:

- تحتاج تعليقات لشرح ما تفعله أقسام الدالة.
- تخلط الدالة مستويات التجريد، مثلًا قرارات العمل بجانب تنسيق النصوص أو SQL.
- تتغير أقسام مختلفة لأسباب مختلفة، أو يظل أناس مختلفون يعدّلون أجزاء مختلفة منها.
- لا تستطيع اختبار جزء دون إعداد كل الأجزاء الأخرى.
- يكون التداخل عميقًا بما يكفي لإنتاج [شيفرة السهم](../شيفرة-السهم/)، أو أصبح المنطق الشرطي صعب التتبع ([التعقيد الشرطي](../التعقيد-الشرطي/)).
- أنت على وشك إضافة خطوة أخرى إليها. استخرج أولًا، ثم أضف.

## أنماط ذات صلة

- [الصنف الكبير](../الصنف-الكبير/) و[كائن الإله](../كائن-الإله/): المشكلة نفسها مستوى أعلى، صنف يفعل الكثير بدلًا من دالة.
- [شيفرة السهم](../شيفرة-السهم/): شروط متداخلة بعمق، شكل شائع داخل الدوال الطويلة.
- [التعقيد الشرطي](../التعقيد-الشرطي/): منطق التفرع الذي ينمو حتى يهيمن على دالة.
- [قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/): استخراج الدوال بسذاجة يخلق قوائم معاملات طويلة؛ وكثيرًا ما تُصلح الرائحتان معًا.
- [الاسم الغامض](../الاسم-الغامض/): تميل الدوال الطويلة إلى أسماء مبهمة لأنه لا يناسبها اسم دقيق.
- [نص المعاملة](../نص-المعاملة/): نمط مشروع، إن تُرك دون رعاية، يميل إلى إنتاج دوال طويلة.
- [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/): البنية التي يتحرك نحوها المثال المعاد هيكلته، بحساب نقي مفصول عن الإدخال والإخراج.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code» (كُتب مع Kent Beck). <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «FunctionLength»، martinfowler.com، 2016. <https://martinfowler.com/bliki/FunctionLength.html>
- Martin Fowler، كتالوج عمليات إعادة الهيكلة على الإنترنت. <https://refactoring.com/catalog/>
- Robert C. Martin، *Clean Code: A Handbook of Agile Software Craftsmanship*، Prentice Hall، 2008، الفصل 3، «Functions».
- John Ousterhout، *A Philosophy of Software Design*، Yaknyam Press، 2018.
- Kent Beck، *Implementation Patterns*، Addison-Wesley، 2007.
- Steve McConnell، *Code Complete*، الطبعة الثانية، Microsoft Press، 2004.
- Thomas J. McCabe، «A Complexity Measure»، *IEEE Transactions on Software Engineering*، 1976. أصل التعقيد الدوري.
- ESLint، قاعدة «max-lines-per-function». <https://eslint.org/docs/latest/rules/max-lines-per-function>
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
