---
title: النوع الموسوم
slug: النوع-الموسوم
category: functional
kind: pattern
summary: ألحق وسمًا لا يوجد إلا وقت الترجمة بنوع بدائي أو بنيوي، فلا يمكن خلط القيم التي تتشارك تمثيلًا، مثل نوعين من معرّفات السلاسل.
aliases:
  - النوع الموسوم
  - النوع المعتم
  - محاكاة الأنواع الاسمية
  - Branded Type
  - Opaque Type
  - Tagged Type
  - Nominal Type Emulation
tags:
  - type-safety
  - typescript
  - domain-modeling
  - nominal-typing
related:
  - المُنشئ-الذكي
  - حلّل-لا-تتحقق
  - كائن-القيمة
  - هوس-الأنواع-البدائية
  - اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل
  - الأنواع-النصية
  - حالة-النوع
  - نوع-البيانات-الجبري
---
# النوع الموسوم

## ملخص

النوع الموسوم نوع عادي، عادةً `string` أو `number`، مقاطَع مع وسم شبحي لا يوجد إلا لفاحص الأنواع. `CustomerId` و`OrderId` كلاهما سلسلتان وقت التشغيل، لكن المترجم يرفض قبول أحدهما حيث يُتوقع الآخر. فتحصل على أمان الأنواع المتميزة بكلفة صفرية وقت التشغيل، وتقرن الوسم بـ[المُنشئ الذكي](../المُنشئ-الذكي/) حتى تكون الطريقة الوحيدة للحصول على قيمة موسومة عبر فحص.

## أسماء أخرى

النوع المعتم (Opaque Type)، والنوع الموسوم (Tagged Type)، ومحاكاة الأنواع الاسمية (Nominal Type Emulation). ويعرف مبرمجو Haskell وRust وScala الفكرة نفسها باسم newtype؛ وتسميها Flow اسمًا مستعارًا لنوع معتم؛ وتوفر Kotlin أصناف القيم.

## الغرض

إعطاء القيم التي تتشارك تمثيلًا لكنها تختلف في المعنى أنواعها الخاصة، حتى يلتقط المترجم الخلط بينها، دون دفع ثمن كائنات مغلِّفة وقت التشغيل.

## المشكلة

خذ خدمة استرداد. تبدو دالتها الجوهرية معقولة:

```typescript
function issueRefund(customerId: string, orderId: string, amount: number): Promise<void> {
  // ...
}
```

بعد ثلاثة أشهر، يكتب أحدهم `issueRefund(order.id, order.customerId, order.totalCents)`. الوسيطان مبدّلان. كلا المعرّفين سلسلتا UUID، فلا يجد البحث في قاعدة البيانات شيئًا ببساطة، وتسلك الشيفرة مسار «العميل غير موجود»، ويتلقى العميل بريدًا يقول إن استرداده أخفق. ولا يلاحظ أحد لأسبوع. وفي ركن آخر من قاعدة الشيفرة، يُمرر `amount` بالدولارات (`49.99`) إلى دالة تتوقع السنتات، فيُسترد لعميل 50 سنتًا بدلًا من 49.99 دولارًا.

لم يساعد فاحص الأنواع في أي من الحالتين. لدى TypeScript [نظام أنواع بنيوي](https://en.wikipedia.org/wiki/Structural_type_system): يتوافق نوعان حين يتطابق شكلاهما، وكل `string` له شكل كل `string` آخر. والاسم المستعار للنوع مثل `type OrderId = string` لقب فحسب. يوثّق النية لكنه لا يفرضها، لأن `OrderId` و`CustomerId` يبقيان النوع نفسه. هذا [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/) في أخطر صوره: يعيش المعنى في أسماء المعاملات، وأسماء المعاملات لا تنجو من وسيط مبدّل.

والنسخة الشهيرة المكلفة من هذه العلة [مسبار المناخ المريخي](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter)، الذي فُقد عام 1999 لأن برمجية أنتجت قيمًا بالرطل قوة ثانية واستهلكتها أخرى بالنيوتن ثانية. وكلتاهما كانت أعدادًا.

## السياق والقوى المؤثرة

- **يختلف التمثيل عن المعنى.** معرّف الطلب، ومعرّف العميل، وعنوان البريد الإلكتروني كلها سلاسل، لكنك تستطيع فعل أشياء مختلفة جدًا بكلٍّ منها.
- **للكائنات المغلِّفة كلفة.** تغليف كل معرّف في صنف يخصص كائنات، ويعقّد تسلسل JSON، ويكسر مقارنات `===`، ويجعل مفاتيح الخرائط محرجة.
- **اللغة بنيوية.** ليس لدى TypeScript كلمة مفتاحية `newtype` مدمجة، فيجب محاكاة الأنواع المتميزة.
- **ينبغي أن يحدث التحقق مرة.** إن كانت قيمة قد فُحصت أصلًا (بريد إلكتروني سليم الصياغة، ومبلغ غير سالب)، تريد أن يتذكر النوع ذلك حتى لا تفحصه الشيفرة اللاحقة ثانيةً.
- **التوافق مهم.** يجب أن تظل القيم الموسومة تتدفق إلى المكتبات والواجهات البرمجية التي تتوقع سلاسل وأعدادًا عادية.
- **التحويلات منفذ هروب.** أي شيء لا يفرضه إلا فاحص الأنواع يمكن تجاوزه بـ`as`، فيجب أن يكون الانضباط سهل الاتباع وسهل التدقيق.

## الحل

قاطِع النوع الأساسي مع نوع كائن يحمل خاصية شبحية فريدة. لا أحد يقرأ تلك الخاصية أو يكتبها أبدًا وقت التشغيل؛ إنها موجودة فقط ليستطيع المترجم التمييز بين الأنواع. ولأن `string` العادي يفتقر إلى الخاصية، فهو غير قابل للإسناد إلى النوع الموسوم. ولأن النوع الموسوم لا يزال `string` في الأسفل، يبقى قابلًا للإسناد إلى `string` ويعمل مع كل دالة سلاسل.

ثم اجعل البناء صريحًا. وفّر دالة واحدة لكل وسم تفحص مدخلها وتُرجع النوع الموسوم، وعامل تلك الدالة بوصفها المكان المشروع الوحيد الذي يُسمح فيه بتأكيد النوع (`as`). والشيفرة التي تتلقى `CustomerId` تستطيع الوثوق بأنه مر عبر الفحص.

المشاركون:

- **أداة الوسم**: نوع مساعد عام، مثلًا `Brand<T, Name>`، يقاطع `T` مع الوسم الشبحي.
- **الأنواع الموسومة**: أنواع المجال، مثل `CustomerId` أو `OrderId` أو `Cents` أو `EmailAddress`.
- **البواني**: دوال تتحقق من المدخل الخام وتُرجع قيمة موسومة. وحين يمكنها الإخفاق فهي [المُنشئ الذكي](../المُنشئ-الذكي/).
- **المستهلكون**: دوال تطلب توقيعاتها أنواعًا موسومة فلا يمكن استدعاؤها بقيم غير مفحوصة أو غير متطابقة.

استخدام `unique symbol` لمفتاح الوسم يُبقي كتابة الخاصية بالخطأ مستحيلة، ونمذجة الوسم مجموعةَ أسماء تتيح لقيمة واحدة حمل عدة وسوم (`EmailAddress` هو أيضًا `Verified`).

## البنية

```mermaid
flowchart LR
    Raw["raw string from HTTP, DB, or CLI"] --> Ctor["parseCustomerId()"]
    Ctor -->|"valid: cast once"| Branded["CustomerId (string & brand)"]
    Ctor -->|invalid| Err["error or Result.failure"]
    Branded --> Consumer["issueRefund(customerId: CustomerId, ...)"]
    Branded -.->|"widens freely"| Str["string APIs: logging, SQL params, JSON"]
    Raw -. "rejected by compiler" .-> Consumer
```

تدخل البيانات الخام عند الحافة سلاسل وأعدادًا عادية. والباني هو البوابة: يفحص المدخل، وعند النجاح فقط، يؤكد النوع الموسوم. ويصرّح المستهلكون بمعاملات موسومة، فيرفض المترجم أي محاولة لتمرير قيم خام أو موسومة بشكل مختلف. وتتسع القيم الموسومة إلى نوعها الأساسي بلا مراسم، ما يبقيها متوافقة مع التسجيل، ومشغلات قواعد البيانات، والمسلسِلات.

## مثال

أداة الوسم وأنواع المجال:

```typescript
declare const brand: unique symbol;

// The tag is a set of names, so brands can be stacked.
export type Brand<T, Name extends string> = T & { readonly [brand]: { readonly [K in Name]: true } };

export type CustomerId = Brand<string, "CustomerId">;
export type OrderId = Brand<string, "OrderId">;
export type Cents = Brand<number, "Cents">;
export type EmailAddress = Brand<string, "EmailAddress">;
export type VerifiedEmail = Brand<EmailAddress, "Verified">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseCustomerId(raw: string): CustomerId {
  if (!UUID.test(raw)) throw new TypeError(`Invalid customer id: ${raw}`);
  return raw.toLowerCase() as CustomerId;
}

export function parseOrderId(raw: string): OrderId {
  if (!UUID.test(raw)) throw new TypeError(`Invalid order id: ${raw}`);
  return raw.toLowerCase() as OrderId;
}

export function toCents(amount: number): Cents {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError(`Amount must be a non-negative whole number of cents, got ${amount}`);
  }
  return amount as Cents;
}

export const dollarsToCents = (dollars: number): Cents => toCents(Math.round(dollars * 100));

export const addCents = (a: Cents, b: Cents): Cents => (a + b) as Cents;

export function parseEmail(raw: string): EmailAddress {
  const trimmed = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) throw new TypeError(`Invalid email: ${raw}`);
  return trimmed as EmailAddress;
}

// Only the verification flow can produce this brand.
export function markVerified(email: EmailAddress, tokenMatched: boolean): VerifiedEmail | undefined {
  return tokenMatched ? (email as VerifiedEmail) : undefined;
}
```

تصرّح خدمة الاسترداد الآن بما تحتاجه، ويُلزم المترجم المستدعين به:

```typescript
interface Order {
  id: OrderId;
  customerId: CustomerId;
  totalCents: Cents;
  refundedCents: Cents;
}

declare function loadOrder(id: OrderId): Promise<Order>;
declare function sendReceipt(to: VerifiedEmail, body: string): Promise<void>;

export async function issueRefund(customerId: CustomerId, orderId: OrderId, amount: Cents): Promise<Cents> {
  const order = await loadOrder(orderId);
  if (order.customerId !== customerId) throw new Error("Order does not belong to customer");
  const refunded = addCents(order.refundedCents, amount);
  if (refunded > order.totalCents) throw new RangeError("Refund exceeds order total");
  return refunded;
}

// At the HTTP edge, raw input is parsed exactly once.
export async function handleRefundRequest(body: { customerId: string; orderId: string; amount: number }) {
  const customerId = parseCustomerId(body.customerId);
  const orderId = parseOrderId(body.orderId);
  const amount = dollarsToCents(body.amount);

  await issueRefund(customerId, orderId, amount); // compiles

  // @ts-expect-error: OrderId is not assignable to CustomerId
  await issueRefund(orderId, customerId, amount);

  // @ts-expect-error: a raw number is not Cents
  await issueRefund(customerId, orderId, 49.99);

  console.log(`refund for order ${orderId}`); // branded values widen to string freely
}

const email = parseEmail("Ada@Example.com");
// @ts-expect-error: an unverified address cannot receive receipts
await sendReceipt(email, "Your refund is on its way");
```

لاحظ ما لم يتغير: `orderId` لا يزال سلسلة وقت التشغيل، فيعمل في القوالب الحرفية، ومفتاحًا في `Map`، وفي معاملات SQL، وفي مخرج `JSON.stringify`. وكلفة النمط كلها في فاحص الأنواع.

## متى تستخدمه

- حين تتشارك عدة معرّفات تمثيلًا (UUID، ومفاتيح قواعد البيانات الرقمية، والمعرّفات النصية) وسيكون تمرير الخاطئ علة صامتة مفسدة للبيانات.
- حين تكون للكميات وحدات أو مقاييس يجب ألا تختلط: السنتات مقابل الدولارات، والمللي ثانية مقابل الثواني، والأمتار مقابل الأقدام.
- حين تكون قيمة قد تُحقق منها أو وُحدت (بريد إلكتروني مقصوص بأحرف صغيرة؛ أو جزء HTML معقّم؛ أو مسار ملف مطلق) وتريد أن تعتمد الشيفرة اللاحقة على ذلك بلا إعادة فحص.
- حين تحتاج أنواعًا متميزة في TypeScript أو لغة أخرى ذات أنواع بنيوية، وستعترض الأصناف المغلِّفة طريق التسلسل، أو المساواة، أو الأداء.
- حين تبني على مكتبة مخططات مثل Zod أو Effect Schema، تستطيع إنتاج أنواع موسومة مباشرة من التحليل.

## متى لا تستخدمه

- حين تحتاج القيمة سلوكًا وعدة حقول (مبلغ مالي بعملة، أو نطاق تواريخ). استخدم صنف [كائن القيمة](../كائن-القيمة/) أو سجلًا؛ فالوسم على نوع بدائي لا يستطيع حمل توابع.
- حين تكون للغتك أنواع اسمية حقيقية أو newtypes أصلًا (Haskell وRust وKotlin وF#). استخدم الميزة الأصلية بدلًا من محاكاة.
- حين لا يستحق التمييز الفرض. فوسم كل سلسلة في سكربت صغير يضيف احتكاكًا وتحويلات دون التقاط علل حقيقية.
- حين لا تستطيع التحكم في البناء. إن وصلت القيم عبر عشرات تحويلات `as` غير المفحوصة، يعطي الوسم ثقة زائفة؛ أصلح الحد أولًا.
- حين تحتاج التمييز وقت التشغيل، مثلًا للتوزيع على نوع المعرّف في معالج سجلات. تختفي الوسوم بعد الترجمة؛ استخدم [نوع البيانات الجبري](../نوع-البيانات-الجبري/) موسومًا أو صيغة سلسلة ببادئة بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يلتقط الوسائط المبدّلة وخلط الوحدات وقت الترجمة | قوته بقدر الانضباط حول `as` فقط؛ فالتحويل الشارد يزوّر وسمًا |
| كلفة صفرية وقت التشغيل: تبقى القيم أنواعًا بدائية | تختفي الوسوم وقت التشغيل، فيجب إعادة تحليل البيانات المفكوكة التسلسل |
| تبقى القيم متوافقة مع الواجهات البرمجية للسلاسل والأعداد | قد تكون رسائل الخطأ للأنواع الموسومة طويلة ومربكة للقادمين الجدد |
| يسجّل التحقق في النوع، فلا تتكرر الفحوص | تُرجع العمليات الحسابية وعمليات السلاسل النوع الأساسي، ما يتطلب إعادة الوسم |
| تصبح التوقيعات موثِّقة لذاتها | مفهوم آخر على الفريق تعلمه، بعدة ترميزات متنافسة |

التوتر المحوري بين الأمان والاحتكاك. كل وسم ينشئ حدًا يجب أن تعبره البيانات الخام عبر باني، وهذا بالضبط المقصود. ويعني ذلك أيضًا مراسم أكثر عند كل حافة: معالجات HTTP، ومعيِّنات قواعد البيانات، وتجهيزات الاختبار. اوسم الأنواع حيث سيكلف الخلط مالًا أو بيانات حقيقية (المعرّفات، والمال، والوحدات، والسلاسل الحساسة أمنيًا)، ودع السلاسل العرضية وشأنها. أبقِ التحويلات في وحدة واحدة لكل وسم حتى يُرجع بحث الشيفرة عن `as CustomerId` حفنة أسطر تستطيع تدقيقها.

## ملاحظات التنفيذ

- **اختر ترميزًا واحدًا والتزم به.** تشمل المتغيرات الشائعة `string & { __brand: "X" }` و`string & { readonly [brand]: "X" }` وصورة المجموعة القابلة للتكديس المستخدمة أعلاه. ويتجنب مفتاح `unique symbol` التصادمات مع الخصائص الحقيقية ويمنع أي أحد من كتابة كائن حرفي يستوفي الوسم. لاحظ أن وسمين يستخدمان مفتاحًا واحدًا ذا نوع حرفي سيتقاطعان إلى نوع مستحيل، ولهذا يستخدم المثال مجموعة أسماء.
- **اوسم عند الحد، لا في الداخل.** حلّل المدخل الخام في معالجات HTTP، ومستهلكي الطوابير، ومعيِّنات المستودعات. وداخل المجال، ينبغي أن تقبل الدوال أنواعًا موسومة ولا تحوّل أبدًا.
- **أعد الوسم بعد العمليات.** يعطي `a + b` على قيمتي `Cents` قيمة `number`. وفّر مساعدات صغيرة مثل `addCents` حتى يبقى الحساب في العالم الموسوم.
- **انتبه للتسلسل.** يُرجع `JSON.parse` سلاسل عادية. وتساعد مكتبات المخططات هنا: يتحقق `.brand()` في Zod ووحدة `Brand` في Effect ويوسمان في خطوة واحدة.
- **تجهيزات الاختبار.** وفّر مساعدات اختبار (`aCustomerId()`) تمر عبر الباني الحقيقي، بدلًا من رش `as CustomerId` عبر ملفات الاختبار.
- **افحص منفذ الهروب.** قاعدة فحص أو قائمة تحقق لمراجعة الشيفرة تعلّم `as <BrandedType>` خارج وحدات البواني تبقي الضمان صادقًا.

## استخدامات معروفة

- توفر Zod `.brand<"Name">()` على المخططات، فيُرجع التحليل الناجح نوعًا موسومًا.
- تتضمن Effect (مكتبة TypeScript) وحدة `Brand` بوسوم اسمية ومنقحة، موثقة في دليلها «Branded Types».
- تدعم io-ts مرمِّزات موسومة تجمع فحصًا وقت التشغيل مع نوع ساكن موسوم.
- يوفر تصريح `newtype` في Haskell، واصطلاح newtype بالهيكل الصفي في Rust، وأصناف القيم في Kotlin، واتحادات الحالة الواحدة في F# الضمان نفسه أصليًا، عادةً بلا كلفة وقت التشغيل.
- تُخفي الأسماء المستعارة للأنواع المعتمة في Flow النوع الكامن خارج الوحدة المعرِّفة، وهي نسخة على مستوى اللغة من الفكرة نفسها.

## أنماط ذات صلة

- [المُنشئ الذكي](../المُنشئ-الذكي/): البوابة التي تنشئ القيم الموسومة؛ يجعل الوسم النوع متميزًا، ويجعله المنشئ الذكي جديرًا بالثقة.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): المبدأ وراء وسم البيانات المتحقق منها، محوّلًا الفحص إلى نوع تستطيع الشيفرة اللاحقة الاعتماد عليه.
- [كائن القيمة](../كائن-القيمة/): البديل الأثقل حين يحتاج المفهوم سلوكًا، أو حقولًا متعددة، أو هوية نوع وقت التشغيل.
- [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/): الرائحة التي تزيلها الأنواع الموسومة بثمن زهيد.
- [الأنواع النصية](../الأنواع-النصية/): رائحة قريبة؛ تعطي الوسوم معنى للسلاسل التي يجب أن تبقى سلاسل.
- [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/): الوسوم من أخف أدوات هذا المبدأ.
- [حالة النوع](../حالة-النوع/): يستخدم الوسوم الشبحية بطريقة مشابهة لتتبع حالة الكائن، مثل المتحقق منه مقابل غير المتحقق منه.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): الخيار الصحيح حين يجب أن ينجو التمييز حتى وقت التشغيل.

## المراجع وقراءات إضافية

- ويكيبيديا، «Newtype». <https://en.wikipedia.org/wiki/Newtype>
- ويكيبيديا، «Nominal type system». <https://en.wikipedia.org/wiki/Nominal_type_system>
- كتيّب TypeScript، «Type Compatibility». يشرح الأنواع البنيوية التي تجعل الوسوم ضرورية. <https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- HaskellWiki، «Newtype». <https://wiki.haskell.org/Newtype>
- Alexis King، «Parse, don't validate»، 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. فصول عن الأنواع البسيطة والقيم المقيدة. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- توثيق Zod، «Defining schemas»، قسم الأنواع الموسومة. <https://zod.dev/api>
- توثيق Effect، «Branded Types». <https://effect.website/docs/code-style/branded-types/>
