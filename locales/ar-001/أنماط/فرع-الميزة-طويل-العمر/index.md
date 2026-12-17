---
title: فرع الميزة طويل العمر
slug: فرع-الميزة-طويل-العمر
category: anti-patterns
kind: anti-pattern
summary: فرع يبقى بعيدًا عن الخط الرئيسي لأسابيع أو شهور، فيُؤجَّل التكامل حتى دمج كبير خطر في النهاية.
aliases:
  - فرع الميزة طويل العمر
  - جحيم الدمج
  - جحيم التكامل
  - الدمج الشامل
  - Long-Lived Feature Branch
  - Merge Hell
  - Integration Hell
  - Big Bang Merge
tags:
  - version-control
  - continuous-integration
  - delivery
  - collaboration
related:
  - التطوير-القائم-على-الجذع
  - مفتاح-الميزة
  - التكامل-المستمر
  - التفرع-بالتجريد
  - مراجعة-الشيفرة
  - الإطلاق-المظلم
  - التوسيع-والتقليص
  - خط-أنابيب-النشر
---
# فرع الميزة طويل العمر

## ملخص

فرع الميزة طويل العمر [فرع](https://en.wikipedia.org/wiki/Branching_(version_control)) يحمل ميزة، أو مشروعًا كاملًا، بعيدًا عن الخط الرئيسي لأسابيع أو شهور. ويبدو العمل عليه منتجًا لأن لا شيء آخر يتدخل، لكن الخط الرئيسي يستمر في التحرك. وحين يُدمج الفرع أخيرًا، يواجه الفريق تكاملًا كبيرًا مليئًا بالتعارضات لم يختبره أحد، في اللحظة التي يكون فيها الموعد النهائي أقرب ما يكون. والمشكلة ليست التفرع نفسه؛ بل طول الوقت بين عمليات التكامل.

## أسماء أخرى

جحيم الدمج (Merge Hell)، وجحيم التكامل (Integration Hell)، والدمج الشامل (Big Bang Merge). وتقول الفرق أيضًا «الفرع الجحيمي» أو «فرع الملحمة». والممارسة المعاكسة [التطوير القائم على الجذع](../التطوير-القائم-على-الجذع/)، حيث تعيش الفروع ساعات أو يومًا أو يومين.

## الأعراض

- **فروع تُقاس بالسباقات.** فرع مسمى باسم ملحمة أو ربع سنة (`feature/new-checkout`، `q3-platform`) مفتوح منذ أسابيع.
- **طلبات سحب بآلاف الأسطر المتغيرة.** تُتصفح المراجعات سريعًا وتُعتمد بـ«LGTM» لأن لا أحد يستطيع حمل التغيير في رأسه.
- **أيام الدمج.** يجدول الفريق وقتًا، أحيانًا عدة أيام، للدمج فقط. ويخشى المطورون إعادة الأساس.
- **«يعمل على فرعي».** تنجح الاختبارات على الفرع وتفشل بعد الدمج، لأن الخط الرئيسي غيّر الكود الذي يعتمد عليه الفرع.
- **الخوف من إعادة الهيكلة.** يتجنب الناس إعادة تسمية الكود المشترك أو إعادة هيكلته لأنه سيصنع تعارضات لمن يفتح الفرع الطويل.
- **انتقاء الإصلاحات بين الفروع.** يصل إصلاح خطأ إلى main ويُنسخ يدويًا إلى فرع الميزة، أو العكس، وتتباعد النسخ.
- **الإصدار ينتظر الفرع.** لا يستطيع عمل آخر منتهٍ الشحن لأن الإصدار مقترن بفرع غير جاهز.

## الأسباب

- **الميزات كبيرة جدًا.** يُخطط العمل منتجًا كبيرًا واحدًا بدلًا من سلسلة خطوات صغيرة قابلة للدمج.
- **لا يُسمح بالكود غير المكتمل على main.** دون [مفاتيح الميزات](../مفتاح-الميزة/) أو [التفرع بالتجريد](../التفرع-بالتجريد/)، الطريقة الوحيدة لإخفاء العمل غير المكتمل إبقاؤه خارج الخط الرئيسي.
- **اختناقات المراجعة والاعتماد.** حين يستغرق دمج تغيير أيامًا من الانتظار، يجمّع المطورون العمل لتقليل عدد مرات الانتظار، ما يجعل كل مراجعة أكبر وأبطأ أكثر.
- **بناءات بطيئة أو غير موثوقة.** إن كان [خط أنابيب النشر](../خط-أنابيب-النشر/) يستغرق ساعات أو يفشل عشوائيًا، يتجنب الناس التكامل كثيرًا.
- **نماذج تفرع مطبقة في غير موضعها.** سير عمل مصممة لدورات إصدار طويلة، بفروع develop وميزات طويلة العمر، تتبناها فرق تنشر يوميًا.
- **الرغبة في العزلة.** يريد المطورون مكانًا هادئًا للعمل دون أن تكسر تغييرات الآخرين كودهم. وتبدو العزلة آمنة على المدى القصير وتنقل الألم إلى النهاية.

## العواقب

- **كلفة الدمج تنمو أسرع من عمر الفرع.** يشير تحليل Martin Fowler لأنماط التفرع إلى أن جهد التكامل ينمو بشكل غير متناسب مع حجم التغييرات على كل جانب، لأن عدد التفاعلات الممكنة بين التغييرات ينمو أيضًا.
- **التعارضات الدلالية تتسلل.** أسوأ التعارضات ليست التي يرفع التحكم في الإصدارات رايتها. فإن أعاد main تسمية مفهوم أو غيّر معنى دالة بينما يضيف الفرع مستدعين جددًا للمعنى القديم، ينجح الدمج نصيًا ويفشل وقت التشغيل.
- **تكامل مستمر بالاسم فقط.** خادم CI (التكامل المستمر) يشغّل البناءات على فرع لا يُكامل شيئًا. و[التكامل المستمر](../التكامل-المستمر/) يعني التكامل مع عمل الجميع يوميًا على الأقل.
- **تغذية راجعة متأخرة.** لا يرى المستخدمون، ومالكو المنتج، والعمليات الميزة إلا في النهاية، حين يكون تغيير الاتجاه أكثر كلفة.
- **تتوقف إعادة الهيكلة.** لأن إعادة الهيكلة تسبب تعارضات، تترك الفرق مشكلات التصميم وشأنها، وتتحلل قاعدة الكود.
- **أداء تسليم أدنى.** وجد البحث الذي نقله Forsgren وHumble وKim في *Accelerate* أن الفرق ذات الفروع قصيرة العمر (أقل من نحو ثلاثة فروع نشطة، تُدمج يوميًا على الأقل) تميل إلى أداء أفضل في مقاييس التسليم والاستقرار.

## مثال

يبني فريق تدفق دفع جديدًا على `feature/new-checkout` لستة أسابيع. وفي الأثناء، على main، يغيّر فريق آخر طريقة تمثيل المال: تنتقل المبالغ من دولارات بفاصلة عائمة إلى سنتات صحيحة لإصلاح أخطاء التقريب.

```typescript
// main, week 3: amounts become integer cents everywhere, and cartTotal now returns cents.
export interface Cart { id: string; items: { sku: string; price: number; quantity: number }[] }
export const cartTotal = (cart: Cart): number =>
  cart.items.reduce((sum, i) => sum + i.price * i.quantity, 0);

// feature/new-checkout, written in week 1 against the old model and never rebased.
export async function submitNewCheckout(cart: Cart, applyGiftCard: (amount: number) => Promise<number>) {
  const total = cartTotal(cart);  // returned dollars in week 1; returns cents after the merge
  const remaining = await applyGiftCard(total);  // the gift-card API still expects dollars
  if (remaining > 0.5) {
    // "charge only if more than 50 cents remains"
    return { status: "charge-required" as const, amount: remaining };
  }
  return { status: "paid-by-gift-card" as const };
}
```

حين يُدمج الفرع في الأسبوع 6، لا يبلّغ Git عن أي تعارض في هذا الملف: لم تتغير أسماء الدالة والحقول، بل معناها فقط. وما زالت الأنواع تنجح في الفحص، لأن الدولارات والسنتات كلاهما `number`. وفي الإنتاج، تُرسل سلة بـ20.00 دولارًا إلى خدمة بطاقات الهدايا على أنها 2000 دولار، ما يستنزف بطاقة هدايا بـ50 دولارًا بالكامل ثم يطلب من العميل دفع 1950 دولارًا المتبقية. وكان دمج يومي سيكشف تغيير الوحدة بينما كان كود الدفع بضع عشرات من الأسطر، كتبها أناس ما زالوا يتذكرون السبب.

## الحل بعد إعادة الهيكلة

كامل التغييرات الصغيرة في الخط الرئيسي يوميًا على الأقل، وأبقِ العمل غير المكتمل مخفيًا خلف مفتاح إصدار بدلًا من خلف فرع. يقرر مفتاح الميزة وقت التشغيل ما إذا كان المسار الجديد نشطًا؛ ويتيح التفرع بالتجريد استبدال مكون في مكانه. وما زالت الفروع موجودة، للمراجعة، لكنها تدوم ساعات.

```typescript
// A branded type turns the dollars-versus-cents mix-up into a compile error.
type Cents = number & { readonly __unit: "cents" };
const cents = (n: number): Cents => Math.round(n) as Cents;

export interface Cart { id: string; customerId: string; items: { sku: string; priceCents: Cents; quantity: number }[] }
export const cartTotalCents = (cart: Cart): Cents =>
  cents(cart.items.reduce((sum, i) => sum + i.priceCents * i.quantity, 0));

export interface FeatureFlags { isEnabled(flag: "new-checkout", ctx: { customerId: string }): boolean }

export interface CheckoutFlow { submit(cart: Cart): Promise<{ status: "paid" | "charge-required"; amount?: Cents }> }

export class LegacyCheckout implements CheckoutFlow {
  async submit(cart: Cart) {
    return { status: "charge-required" as const, amount: cartTotalCents(cart) };
  }
}

// Merged to main in small pieces over several weeks, dark until the flag is on.
export class NewCheckout implements CheckoutFlow {
  constructor(private readonly applyGiftCard: (amount: Cents) => Promise<Cents>) {}
  async submit(cart: Cart) {
    const remaining = await this.applyGiftCard(cartTotalCents(cart));
    return remaining > 50 ? { status: "charge-required" as const, amount: remaining } : { status: "paid" as const };
  }
}

export class CheckoutRouter implements CheckoutFlow {
  constructor(private readonly flags: FeatureFlags, private readonly legacy: CheckoutFlow, private readonly next: CheckoutFlow) {}
  submit(cart: Cart) {
    const useNew = this.flags.isEnabled("new-checkout", { customerId: cart.customerId });
    return (useNew ? this.next : this.legacy).submit(cart);
  }
}

// Usage: staff accounts first, then a percentage rollout.
const staff = new Set(["cust-staff-7"]);
const checkout = new CheckoutRouter(
  { isEnabled: (_flag, ctx) => staff.has(ctx.customerId) },
  new LegacyCheckout(),
  new NewCheckout(async (amount) => cents(Math.max(0, amount - 5_000))),
);
checkout.submit({ id: "cart-1", customerId: "cust-staff-7", items: [{ sku: "MUG-01", priceCents: cents(1_500), quantity: 2 }] })
  .then((r) => console.log(r.status));
```

كل يوم، يُدمج كود الدفع الجديد في main ويمر عبر خط الأنابيب نفسه كأي شيء آخر. وحين يتغير نموذج المال، يتغير الكود الجديد معه في اليوم نفسه. ويستطيع المنتج تجربة الميزة في الإنتاج عبر المفتاح، ويُفصل إصدار الميزة عن نشرها.

سير العمل حول الكود:

1. **قطّع الميزة** إلى خطوات كلٌّ منها آمن للدمج: واجهة جديدة، وتنفيذ فارغ، ونقطة نهاية واحدة، وشاشة واحدة.
2. **تفرّع للمراجعة، لا للعزلة.** فرع قصير العمر أو طلب سحب يعيش يومًا على الأكثر، صغير بما يكفي لمراجعته كما يجب.
3. **أخفِ السلوك غير المكتمل** بمفتاح، أو ابنِ البديل خلف تجريد كما في [التفرع بالتجريد](../التفرع-بالتجريد/).
4. **غيّر العقود المشتركة بخطوات** باستخدام [التوسيع والتقليص](../التوسيع-والتقليص/): أضف الشكل الجديد، ورحّل المستدعين، ثم أزل القديم.
5. **أزل المفاتيح** حالما تُصدر الميزة بالكامل، حتى لا تصبح نوعًا خاصًا من الدين.
6. **اجعل التكامل رخيصًا.** البناءات السريعة، والاختبارات الموثوقة، و[مراجعات الشيفرة](../مراجعة-الشيفرة/) السريعة (أو البرمجة الثنائية) هي ما يجعل الدمج اليومي واقعيًا.

## متى تستخدمه

الفرع الذي يعيش طويلًا خيار متعمد ومعقول أحيانًا:

- **مساهمات المصادر المفتوحة من الخارج.** يعمل المساهمون بلا صلاحيات إيداع على نسخ متفرعة، ويقبل المشرفون أن التكامل يحدث حين تكون الرقعة جاهزة.
- **فروع صيانة الإصدارات.** فرع للإصدار 2.x لا يتلقى إلا إصلاحات منقولة إلى الخلف طويل العمر بالتصميم. وهو ليس فرع ميزة، ولا يُتوقع دمج شيء منه بالجملة.
- **تجارب تتوقع التخلص منها.** فرع استكشاف أو نموذج أولي لن يُدمج أبدًا لا يحمل خطر تكامل.
- **تتبع المورّد أو المصدر الأعلى.** فرع يعكس قاعدة كود طرف ثالث تزامنها دوريًا.
- **تغييرات آلية مؤتمتة.** ترحيل مؤتمت كبير (codemod) يمكن أحيانًا إعادة توليده مقابل أحدث main بدلًا من دمجه، ما يزيل كلفة الدمج.

## متى لا تستخدمه

- **حين يغير عدة أشخاص قاعدة الكود نفسها.** كلما زاد العمل المتزامن، تباعد الفرع أسرع.
- **حين تلمس الميزة نماذج أو عقودًا مشتركة.** هناك بالضبط تختبئ التعارضات الدلالية.
- **حين تنشر كثيرًا.** فرع لا يستطيع الشحن يسد التدفق الذي يعتمد عليه التسليم المستمر.
- **حين يكون السبب الوحيد أن الميزة غير مكتملة.** استخدم مفتاحًا أو تجريدًا بدلًا من ذلك.
- **حين تكون المراجعات هي الاختناق.** الفروع الطويلة تجعل المراجعات أسوأ؛ أصلح عملية المراجعة بدلًا من ذلك.

## أنماط ذات صلة

- [التطوير القائم على الجذع](../التطوير-القائم-على-الجذع/): الممارسة التي تستبدل بالفروع طويلة العمر فروعًا قصيرة جدًا وتكاملًا متكررًا مع الخط الرئيسي.
- [مفتاح الميزة](../مفتاح-الميزة/): يخفي العمل غير المكتمل وقت التشغيل حتى يمكن دمجه مبكرًا.
- [التفرع بالتجريد](../التفرع-بالتجريد/): يستبدل مكونًا كبيرًا داخل الخط الرئيسي، خطوة خطوة، بدلًا من على فرع.
- [التكامل المستمر](../التكامل-المستمر/): الممارسة التي تقوّضها الفروع طويلة العمر، حتى حين يعمل خادم CI.
- [التوسيع والتقليص](../التوسيع-والتقليص/): يغير الواجهات والمخططات المشتركة بخطوات متوافقة مع السابق.
- [الإطلاق المظلم](../الإطلاق-المظلم/): يشحن كودًا مدمجًا لكن غير نشط إلى الإنتاج لتمرينه بأمان.
- [مراجعة الشيفرة](../مراجعة-الشيفرة/): تعمل أفضل على التغييرات الصغيرة؛ والفروع الطويلة تنتج مراجعات أكبر من أن تكون مفيدة.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): خطوط الأنابيب السريعة الموثوقة تجعل التكامل المتكرر عمليًا.

## المراجع وقراءات إضافية

- Martin Fowler، «Patterns for Managing Source Code Branches»، martinfowler.com، 2020. معالجة شاملة للخط الرئيسي، وتفرع الميزات، وتكرار التكامل، ومفاضلاتها. <https://martinfowler.com/articles/branching-patterns.html>
- Martin Fowler، «FeatureBranch»، martinfowler.com. <https://martinfowler.com/bliki/FeatureBranch.html>
- Martin Fowler، «Continuous Integration»، martinfowler.com، منقحة 2024. <https://martinfowler.com/articles/continuousIntegration.html>
- Pete Hodgson، «Feature Toggles (aka Feature Flags)»، martinfowler.com، 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Paul Hammant والمساهمون، Trunk Based Development. <https://trunkbaseddevelopment.com/>
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010.
- Nicole Forsgren وJez Humble وGene Kim، *Accelerate: The Science of Lean Software and DevOps*، IT Revolution Press، 2018. ينقل الصلة بين التطوير القائم على الجذع وأداء التسليم.
- Martin Fowler، «BranchByAbstraction»، martinfowler.com. <https://martinfowler.com/bliki/BranchByAbstraction.html>
- Wikipedia، «Branching (version control)». <https://en.wikipedia.org/wiki/Branching_(version_control)>
