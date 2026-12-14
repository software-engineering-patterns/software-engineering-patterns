---
title: جراحة البندقية
slug: جراحة-البندقية
category: code-smells
kind: code-smell
summary: تغيير منطقي واحد يفرض تعديلات صغيرة كثيرة مبعثرة عبر وحدات كثيرة، فيصبح التعديل المنسي خطأً.
aliases:
  - جراحة البندقية
  - Shotgun Surgery
tags:
  - refactoring
  - coupling
  - cohesion
  - maintainability
related:
  - التغيير-المتشعب
  - التبديلات-المتكررة
  - الشيفرة-المكررة
  - مبدأ-الإغلاق-المشترك
  - التماسك-العالي
  - نقل-دالة
  - دمج-الدوال-في-صنف
  - تضمين-صنف
---
# جراحة البندقية

## ملخص

جراحة البندقية الرائحة التي تلاحظها حين يفرض تغيير صغير واحد في المتطلبات أن تجري تعديلات صغيرة كثيرة في وحدات مختلفة كثيرة. فالمعرفة خلف قرار واحد رُشّت عبر قاعدة الكود، فتغيير ذلك القرار يعني ملاحقة كل شظية. وهي الصورة المعكوسة لـ[التغيير المتشعب](../التغيير-المتشعب/): هناك، تتغير وحدة واحدة لأسباب كثيرة؛ وهنا، يغيّر سبب واحد وحدات كثيرة. والعلاج جمع المعرفة المبعثرة في مكان واحد.

## الأعراض

- تذكرة تبدو تغييرًا بسطر واحد («أضف خيار شحن في اليوم نفسه»، «ارفع عتبة الشحن المجاني») تنتج طلب سحب يلمس ثمانية ملفات في خمسة مجلدات.
- تحتفظ بقائمة تحقق ذهنية أو مكتوبة لتغييرات معينة: «حين تضيف وسيلة دفع، تذكّر تحديث التعداد، والمدقق، وقالب الإيصال، ومعالج الاسترداد، ومرشح الإدارة».
- تظهر أخطاء لأن مكانًا واحدًا نُسي. يعمل الخيار الجديد عند الدفع لكنه يُظهر لافتة فارغة على قسيمة التعبئة، أو ما زال البريد يذكر العتبة القديمة.
- تظهر القيمة الحرفية، أو القاعدة، أو قائمة الحالات نفسها في عدة وحدات، كلٌّ بشكل مختلف قليلًا: رقم في مكان، ونص في آخر، وشرط في ثالث.
- البحث في الكود عن مصطلح عمل يعيد عشرات النتائج منتشرة عبر الطبقات، ولا أحد منها المالك بوضوح.
- يُظهر تحليل التحكم في الإصدارات اقتران تغيير قويًا: ملفات معينة تتغير معًا دائمًا تقريبًا، رغم أنها تعيش متباعدة ولا شيء في الكود يقول إنها مترابطة.

## لماذا يضر

جراحة البندقية مشكلة [اقتران](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) متنكرة. قد لا يكون للوحدات المعنية أي تبعية وقت الترجمة على بعضها إطلاقًا، ومع ذلك هي مقترنة عبر معرفة مشتركة: كلٌّ منها يرمّز جزءًا من القرار نفسه. وذلك الاقتران المخفي أسوأ من تبعية صريحة، لأنه لا أداة ستخبرك عنه.

- **تصبح التعديلات المنسية أخطاء.** حين يتطلب تغيير تعديلات في N مكانًا ولا شيء يفرض الاتساق، ينمو احتمال أن يفوّت أحدهم واحدًا مع N ومع عمر الكود. والخطأ الناتج عادةً عدم اتساق: السلة والفاتورة تختلفان.
- **التغييرات بطيئة ومخيفة.** يبدأ كل تغيير بمرحلة تنقيب: جد كل شظية. ويحمل المطورون ذوو الخبرة هذه المعرفة في رؤوسهم، ما يجعلهم عنق زجاجة ويجعل الاندماج بطيئًا.
- **لا تستطيع المراجعات التقاط الإغفالات.** يرى المراجع الملفات الثمانية التي لمستها، لا التاسع الذي نسيته.
- **تتباعد القواعد.** تتطور نسخ قاعدة مستقلة. وبعد فترة لا أحد يعرف أي نسخة صحيحة، وإصلاح نسخة يباعدها بصمت عن البقية.
- **تتشوش الملكية.** لا وحدة واحدة مسؤولة عن المفهوم، فلا مجموعة اختبارات واحدة تغطيه كاملًا.

ومبدأ التصميم المعني إبقاء ما يتغير معًا معًا، الذي يعبّر عنه Robert C. Martin على مستوى الحزم بأنه [مبدأ الإغلاق المشترك](../مبدأ-الإغلاق-المشترك/) وعبّر عنه David Parnas عام 1972 بأنه [إخفاء المعلومات](https://en.wikipedia.org/wiki/Information_hiding): ينبغي أن تخفي كل وحدة قرار تصميم واحدًا يُرجح أن يتغير.

## الأسباب

- **النسخ واللصق.** أسرع طريقة لجعل صفحة الشحن تعرف بالشحن المجاني نسخ القاعدة من السلة. افعل هذا بضع مرات فتعيش القاعدة في أربعة أماكن. انظر [الشيفرة المكررة](../الشيفرة-المكررة/).
- **التبديل على رمز النوع نفسه في كل مكان.** كل وحدة تحتاج التصرف بشكل مختلف لكل حالة تحصل على `switch` أو سلسلة `if` خاصة. وإضافة حالة تعني زيارة كل واحدة. ولهذا الشكل المحدد اسمه الخاص: [التبديلات المتكررة](../التبديلات-المتكررة/).
- **معمارية طبقية مأخوذة حرفيًا جدًا.** ميزة تمتد عبر واجهة المستخدم، وخدمة التطبيق، والمجال، وقاعدة البيانات قد تتطلب لمس كل طبقة. وبعض هذا متأصل، لكن حين تعيد كل طبقة اشتقاق القاعدة نفسها، تكون لديك معرفة مبعثرة لا طبقات.
- **التقسيم المفرط في الحماس.** تقسيم مفهوم متماسك إلى أصناف أو خدمات صغيرة كثيرة، كثيرًا لعلاج التغيير المتشعب أو لاتباع قاعدة إبهام حول الحجم، قد يترك مفهومًا واحدًا منتشرًا عبر مساكن كثيرة جدًا.
- **[الاهتمامات العابرة](https://en.wikipedia.org/wiki/Cross-cutting_concern).** التسجيل، والتفويض، والتدقيق، والتخزين المؤقت تلمس طبيعيًا وحدات كثيرة. وإن نفذتها كل وحدة يدويًا، يصبح أي تغيير في السياسة جراحة بندقية.

## مثال

يدعم متجر إلكتروني الشحن «العادي» و«السريع». ويطلب العمل خيارًا ثالثًا، «في اليوم نفسه»، متاحًا فقط في بعض المدن، برسمه الخاص ولون لافتته الخاص في المستودع. وإليك أين تعيش المعرفة القائمة عن وسائل الشحن.

```typescript
// cart/pricing.ts
export function shippingFeeCents(method: string, subtotalCents: number): number {
  if (method === "express") return 1_500;
  return subtotalCents >= 5_000 ? 0 : 499; // standard, free over $50
}

// checkout/validation.ts
export function validateShipping(method: string, postalCode: string): string | null {
  if (method !== "standard" && method !== "express") return "Unknown shipping method";
  if (method === "express" && postalCode.startsWith("99")) return "Express is not available in Alaska";
  return null;
}

// warehouse/labels.ts
export function labelColor(method: string): "red" | "white" {
  return method === "express" ? "red" : "white";
}

// notifications/emails.ts
export function deliveryPromise(method: string): string {
  return method === "express"
    ? "Arrives in 1 to 2 business days."
    : "Arrives in 3 to 5 business days. Orders over $50 ship free.";
}

// admin/reports.ts
export const SHIPPING_METHODS_FOR_FILTER = ["standard", "express"];
```

لإضافة الشحن في اليوم نفسه عليك تعديل خمسة ملفات في خمسة مجالات، كلٌّ بترميز مختلف للحقائق نفسها: رسم، وقواعد إتاحة، ولون لافتة، ووعد توصيل، وعضوية في قائمة الوسائل. فوّت ملف اللافتة فتخرج طرود اليوم نفسه بلافتة بيضاء، يعاملها المستودع عادية. ولاحظ أيضًا أن «50 دولارًا» تعيش `5_000` في مكان ونصًا إنجليزيًا في آخر، فتغيير العتبة جراحة بندقية صغيرة بذاته.

تجمع إعادة الهيكلة كل ما يعرفه النظام عن وسيلة شحن في وحدة واحدة، باستخدام [نقل دالة](../نقل-دالة/) و[دمج الدوال في صنف](../دمج-الدوال-في-صنف/). ويسأل كل مستهلك تلك الوحدة الآن بدلًا من القرار بنفسه.

```typescript
// shipping/methods.ts: the single owner of shipping knowledge.
export const FREE_SHIPPING_THRESHOLD_CENTS = 5_000;

interface ShippingMethodPolicy {
  label: string;
  labelColor: "red" | "white" | "green";
  feeCents(subtotalCents: number): number;
  isAvailable(postalCode: string): boolean;
  deliveryPromise: string;
}

const SAME_DAY_POSTAL_PREFIXES = ["100", "941", "606"];
const formatDollars = (cents: number) => `$${(cents / 100).toFixed(0)}`;

export const SHIPPING_METHODS = {
  standard: {
    label: "Standard",
    labelColor: "white",
    feeCents: (subtotal) => (subtotal >= FREE_SHIPPING_THRESHOLD_CENTS ? 0 : 499),
    isAvailable: () => true,
    deliveryPromise: `Arrives in 3 to 5 business days. Orders over ${formatDollars(FREE_SHIPPING_THRESHOLD_CENTS)} ship free.`,
  },
  express: {
    label: "Express",
    labelColor: "red",
    feeCents: () => 1_500,
    isAvailable: (postalCode) => !postalCode.startsWith("99"),
    deliveryPromise: "Arrives in 1 to 2 business days.",
  },
  sameDay: {
    label: "Same-day",
    labelColor: "green",
    feeCents: () => 2_500,
    isAvailable: (postalCode) => SAME_DAY_POSTAL_PREFIXES.some((p) => postalCode.startsWith(p)),
    deliveryPromise: "Arrives today if ordered before 11 a.m.",
  },
} satisfies Record<string, ShippingMethodPolicy>;

export type ShippingMethod = keyof typeof SHIPPING_METHODS;

export function isShippingMethod(value: string): value is ShippingMethod {
  return Object.hasOwn(SHIPPING_METHODS, value);
}

export function shippingPolicy(method: ShippingMethod): ShippingMethodPolicy {
  return SHIPPING_METHODS[method];
}
```

يتقلص المستهلكون إلى تفويضات بسطر واحد، ولا أحد منهم يذكر وسيلة محددة بعد الآن.

```typescript
import { isShippingMethod, shippingPolicy, SHIPPING_METHODS, type ShippingMethod } from "../shipping/methods";

// cart/pricing.ts
export const shippingFeeCents = (method: ShippingMethod, subtotalCents: number) =>
  shippingPolicy(method).feeCents(subtotalCents);

// checkout/validation.ts
export function validateShipping(method: string, postalCode: string): string | null {
  if (!isShippingMethod(method)) return "Unknown shipping method";
  const policy = shippingPolicy(method);
  return policy.isAvailable(postalCode) ? null : `${policy.label} is not available for ${postalCode}`;
}

// warehouse/labels.ts
export const labelColor = (method: ShippingMethod) => shippingPolicy(method).labelColor;

// notifications/emails.ts
export const deliveryPromise = (method: ShippingMethod) => shippingPolicy(method).deliveryPromise;

// admin/reports.ts
export const SHIPPING_METHODS_FOR_FILTER = Object.keys(SHIPPING_METHODS) as ShippingMethod[];

// Usage at checkout
const method = "sameDay";
const error = validateShipping(method, "10001");
if (error === null) {
  console.log(shippingFeeCents(method, 3_200), labelColor(method), deliveryPromise(method));
}
```

إضافة وسيلة رابعة الآن تعديل واحد في ملف واحد. وتجعل عبارة `satisfies` المترجم يرفض مدخلًا جديدًا ينسى لون لافتة أو وعد توصيل، ما يحوّل قائمة التحقق القديمة إلى خطأ نوع. وللعتبة أيضًا مسكن واحد، فلا يمكن أن يختلف الرسم ونص البريد بعد الآن.

## عمليات إعادة الهيكلة المفيدة

- [نقل دالة](../نقل-دالة/) و[نقل حقل](../نقل-حقل/): انقل كل شظية مبعثرة إلى الوحدة التي ينبغي أن تملك المفهوم. وكثيرًا ما تنشئ تلك الوحدة أولًا، فارغة، ثم تنقل الشظايا إليها واحدة في كل مرة.
- [دمج الدوال في صنف](../دمج-الدوال-في-صنف/): حين تعمل الشظايا على البيانات نفسها، اجمعها حولها. وجدول بحث من كائنات السياسة، كما في المثال، نسخة خفيفة.
- [تضمين دالة](../تضمين-دالة/) و[تضمين صنف](../تضمين-صنف/): حين قُسّم المفهوم إلى قطع صغيرة كثيرة جدًا، ادمجها أولًا، ثم قسّم على خطوط أفضل. ويوصي Fowler بهذا الطريق صراحةً، قابلًا صنفًا كبيرًا مؤقتًا خطوةً نحو صنف أفضل.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): حين تكون الشظايا المبعثرة تبديلات على رمز النوع نفسه.
- [تقسيم المرحلة](../تقسيم-المرحلة/): أحيانًا تكون الحركة الصحيحة حساب حقيقة مرة، مبكرًا، وتمرير النتيجة بدلًا من أن تعيد كل مرحلة لاحقة اشتقاقها.

## متى تستخدمه

هذه المواقف التي يكون فيها تحمّل الرائحة خيارًا معقولًا.

- يلمس التغيير عدة طبقات لأسباب مشروعة. إضافة حقل جديد إلى نموذج تعني عادةً تعديل واجهة المستخدم، وعقد الواجهة البرمجية، ونموذج المجال، وترحيل قاعدة بيانات. وكل تعديل يعبّر عن اهتمام مختلف؛ وهذه طبقات، لا معرفة مبعثرة. وأبقِ هذه التعديلات صغيرة وآلية.
- يحدث التغيير نادرًا، ربما مرة في السنة، والأماكن المطلوب تعديلها قليلة وسهلة الإيجاد ببحث واحد. وقد تفوق كلفة تجريد جديد التعديل الإضافي العرضي.
- تنتمي الوحدات إلى خدمات تُنشر منفصلة تملكها فرق مختلفة. ومركزة قاعدة في مكتبة مشتركة تربط دورات إصدارها؛ وقليل من التكرار، محروسًا بـ[العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/) أو اختبارات مشتركة، قد يكون الصفقة الأفضل.
- يعالج اهتمامًا عابرًا أصلًا آلية إطار عمل مثل البرمجيات الوسيطة أو المزخرفات، والتعديلات المتبقية لكل وحدة اشتراكات بسطر واحد.

## متى لا تستخدمه

هذه المواقف التي ينبغي أن تصلح فيها الرائحة بدلًا من التعايش معها.

- سبب تعديل منسي بالفعل خطأ إنتاج، أو يظل المراجعون يلتقطون الإغفالات.
- يحتفظ فريقك بقائمة تحقق «كيف تضيف X» أطول من خطوتين أو ثلاث.
- المعرفة المبعثرة قاعدة عمل (أسعار، أو حدود، أو أهلية، أو امتثال) حيث يكلف عدم الاتساق مالًا أو يخلق خطرًا قانونيًا.
- تظهر المجموعة نفسها من الملفات معًا في إيداع بعد إيداع، ومعدل التغيير عالٍ.
- لا يستطيع أعضاء الفريق الجدد إجراء التغيير دون مساعدة الشخص الوحيد الذي يعرف أين كل القطع.

## أنماط ذات صلة

- [التغيير المتشعب](../التغيير-المتشعب/): الرائحة المعاكسة. وحدة واحدة بأسباب تغيير كثيرة مقابل سبب واحد يلمس وحدات كثيرة. والمثالي ربط واحد لواحد بين أسباب التغيير والوحدات.
- [التبديلات المتكررة](../التبديلات-المتكررة/): سبب محدد وشائع جدًا لجراحة البندقية، حيث الشظايا المبعثرة شروط على رمز النوع نفسه.
- [الشيفرة المكررة](../الشيفرة-المكررة/): المنطق المنسوخ معرفة مبعثرة؛ وإزالة التكرار كثيرًا ما تزيل جراحة البندقية أيضًا.
- [مبدأ الإغلاق المشترك](../مبدأ-الإغلاق-المشترك/): اجمع في مكون واحد الأصناف التي تتغير للأسباب نفسها.
- [التماسك العالي](../التماسك-العالي/): جمع مفهوم في وحدة واحدة يرفع التماسك ويخفض الاقتران المخفي.
- [نقل دالة](../نقل-دالة/)، و[دمج الدوال في صنف](../دمج-الدوال-في-صنف/)، و[تضمين صنف](../تضمين-صنف/): عمليات إعادة الهيكلة الرئيسية التي توحّد المعرفة المبعثرة.

## المراجع وقراءات إضافية

- Martin Fowler، بمساهمات من Kent Beck، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، مع Kent Beck وJohn Brant وWilliam Opdyke وDon Roberts، *Refactoring: Improving the Design of Existing Code*، Addison-Wesley، 1999.
- Martin Fowler، كتالوج عمليات إعادة الهيكلة على الإنترنت. <https://refactoring.com/catalog/>
- Wikipedia، «Shotgun surgery». <https://en.wikipedia.org/wiki/Shotgun_surgery>
- David L. Parnas، «On the Criteria to Be Used in Decomposing Systems into Modules»، *Communications of the ACM*، 15(12)، 1972. <https://doi.org/10.1145/361598.361623>
- Robert C. Martin، *Agile Software Development: Principles, Patterns, and Practices*، Prentice Hall، 2002. يغطي مبدأ الإغلاق المشترك.
- William C. Wake، *Refactoring Workbook*، Addison-Wesley، 2003. <https://www.informit.com/store/refactoring-workbook-9780321109293>
- Adam Tornhill، *Your Code as a Crime Scene*، Pragmatic Bookshelf، 2015. يصف تحليل الاقتران الزمني (اقتران التغيير)، طريقة عملية لاكتشاف هذه الرائحة من تاريخ التحكم في الإصدارات.
- Mika Mäntylä وJari Vanhanen وCasper Lassenius، «A Taxonomy and an Initial Empirical Study of Bad Smells in Code»، ICSM، IEEE، 2003. <https://doi.org/10.1109/ICSM.2003.1235447>
