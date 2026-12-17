---
title: الأنواع النصية
slug: الأنواع-النصية
category: anti-patterns
kind: anti-pattern
summary: قيم لها بنية، أو قواعد، أو مجموعة ثابتة من الخيارات تُمرَّر نصوصًا بسيطة، فلا يستطيع نظام الأنواع التقاط الأخطاء ويجب على كل مستهلك تحليلها والتحقق منها مجددًا.
aliases:
  - الأنواع النصية
  - الكود المكتوب نصيًا
  - التنميط بالنصوص
  - النصوص السحرية
  - Stringly Typed
  - Stringly-typed code
  - String typing
  - Magic strings
tags:
  - type-safety
  - domain-modeling
  - typescript
  - maintainability
related:
  - هوس-الأنواع-البدائية
  - كائن-القيمة
  - النوع-الموسوم
  - حلّل-لا-تتحقق
  - نوع-البيانات-الجبري
  - استبدال-النوع-البدائي-بكائن
  - المُنشئ-الذكي
  - الرقم-السحري
---
# الأنواع النصية

## ملخص

يستخدم الكود ذو الأنواع النصية `string` حيث ينتمي نوع أكثر تحديدًا: حالات الطلبات، ورموز العملات، والمعرّفات، والتواريخ، ومبالغ المال، وأسماء الأحداث، ومفاتيح الإعدادات، وحتى القوائم المرمّزة نصًا مفصولًا بفواصل. ولكلٍّ من هذه قواعد (مجموعة ثابتة من القيم، أو صيغة، أو معنى يختلف عن نصوص أخرى)، لكنها نصوصًا بسيطة قابلة للتبادل في نظر المترجم. فتُترجم الأخطاء المطبعية، وتتبادل المعاملات أماكنها بصمت، ويتكرر كود التحليل والتحقق في كل مكان تُستخدم فيه القيمة.

## أسماء أخرى

المصطلح الإنجليزي Stringly typed تلاعب لفظي بـ«strongly typed» (مكتوب بأنواع قوية؛ انظر [الأنواع القوية والضعيفة](https://en.wikipedia.org/wiki/Strong_and_weak_typing)). وأدرج Jeff Atwood «Stringly Typed» في تدوينته على Coding Horror عام 2012 «New Programming Jargon»، قائمة مصطلحات ساهم بها مجتمع شبكة Stack Exchange، ناسبًا المدخل إلى Mark Simpson. وفكرة وثيقة الصلة [النص السحري](https://en.wikipedia.org/wiki/Magic_string): حرفي بمعنى خاص منتشر عبر الكود، النظير النصي لـ[الرقم السحري](../الرقم-السحري/).

## الأعراض

- **دوال كل معاملاتها نصوص.** `createShipment(orderId: string, carrier: string, service: string, weight: string, shipDate: string)`.
- **الحرفي نفسه مكتوب في أماكن كثيرة.** يظهر `"pending_payment"` في عشرين ملفًا، وأحدها يقول `"pending-payment"`.
- **التحليل عند كل استخدام.** `parseFloat(order.total)`، و`new Date(sub.renewsAt)`، و`tags.split(",")` مكررة في كل مستهلك.
- **بنية مرمّزة داخل النصوص.** `"US:CA:94107"` لمفتاح عنوان، و`"admin|billing|support"` للأدوار، و`"2026-Q4"` يقسمه أحدهم عند الشرطة.
- **أخطاء معاملات متبادلة.** معرّف عميل يُمرَّر حيث كان يُتوقع معرّف طلب، ولا يُلتقط إلا في الإنتاج لأن كليهما `string`.
- **تبديلات على نصوص بفرع افتراضي يخفي الأخطاء المطبعية.** `switch (event.type)` مع `default: break;` يتجاهل بصمت `"order.shiped"`.
- **قواميس مستخدمة كائنات.** `Record<string, string>` لبيانات بشكل معروف، تُقرأ بـ`settings["retryCount"]`.

## الأسباب

- **النصوص القاسم المشترك الأدنى.** HTTP، وJSON (ترميز كائنات JavaScript)، وCSV، ومتغيرات البيئة، وأعمدة قواعد البيانات كلها تسلّمك نصوصًا، وأقل الطرق مقاومة إبقاؤها نصوصًا.
- **الأنواع تبدو طقوسًا.** إعلان اتحاد أو كائن قيمة لـ«مجرد حالة» يبدو مبالغة في وقته.
- **اكتشاف متأخر للبنية.** يبدأ حقل نصًا حرًا، ثم يكتسب قواعد («يجب أن يكون واحدًا من هذه الخمسة»)، ولا أحد يعيد النظر في نوعه.
- **تسرب صيغ التسلسل إلى الداخل.** يصبح شكل حمولة JSON شكل نموذج المجال.
- **عادات اللغات الديناميكية.** في اللغات بلا أنواع ساكنة، النصوص لكل شيء أقل كلفة، وتنتقل العادة إلى TypeScript.
- **المرونة هدفًا.** «قد نحتاج حالات جديدة لاحقًا، فلنبقها نصًا» يقايض أمانًا معروفًا بمرونة تخمينية.

## العواقب

- **الأخطاء تُترجم.** حالة مكتوبة خطأً، أو معرّف متبادل، أو رمز عملة بأحرف صغيرة يجتاز فحص الأنواع ويفشل وقت التشغيل، أو الأسوأ، لا يفشل ويخزّن بيانات سيئة.
- **التحقق مكرر وغير متسق.** يفحص كل مستهلك الصيغة (أو ينسى فحصها)، وتتباعد الفحوص.
- **إعادة الهيكلة بحث واستبدال.** إعادة تسمية حالة تعني البحث عن حرفي والأمل في أنك وجدت كل نسخة، بما فيها المبنية بالدمج.
- **فقدان دعم IDE (بيئة التطوير المتكاملة).** لا إكمال تلقائي، ولا «جِد كل المراجع»، ولا فحوص شمول.
- **أخطاء الدقة والإعدادات المحلية.** المال بصيغة `"19.99"` يمر عبر `parseFloat`، ويلتقط تقريب الفاصلة العائمة، وينكسر مجددًا في إعداد محلي يكتب `"19,99"`.
- **ثغرات أمنية.** النصوص التي تحمل بنية، مثل أجزاء SQL، أو مسارات الملفات، أو HTML، تدعو الحقن حين تُدمج بدلًا من بنائها من أجزاء بأنواع.

## مثال

تنشئ خدمة تنفيذ شحنات وتتفاعل مع أحداث الطلبات. كل شيء نص.

```typescript
interface Shipment {
  orderId: string;
  carrier: string; // "ups" | "fedex" | "usps" ... by convention
  service: string; // "ground" | "2day" | "overnight"
  weightKg: string;
  shipDate: string; // "YYYY-MM-DD", hopefully
  status: string;
}

declare const db: { insertShipment(s: Shipment): Promise<void>; customerForOrder(orderId: string): Promise<string> };
declare const notify: (customerId: string, template: string) => Promise<void>;

export async function createShipment(orderId: string, customerId: string, carrier: string, service: string, weight: string, shipDate: string) {
  if (!["ups", "fedex", "usps"].includes(carrier.toLowerCase())) throw new Error("bad carrier");
  const kg = parseFloat(weight);
  if (Number.isNaN(kg)) throw new Error("bad weight");
  await db.insertShipment({ orderId, carrier: carrier.toLowerCase(), service, weightKg: String(kg), shipDate, status: "created" });
  await notify(customerId, "shipment_created");
}

export async function onOrderEvent(event: { type: string; orderId: string }) {
  switch (event.type) {
    case "order.paid":
      // Arguments in the wrong order: customer ID and order ID are both strings.
      await createShipment(await db.customerForOrder(event.orderId), event.orderId, "UPS", "2-day", "1.5", "12/11/2026");
      break;
    case "order.canceld": // typo: never matches
      break;
    default:
      break;
  }
}
```

يُترجم هذا دون تحذير، ويحوي أربعة أخطاء. معرّفا العميل والطلب متبادلان. والخدمة `"2-day"` لا تطابق `"2day"` التي يتوقعها تكامل الناقل. والتاريخ بصيغة الشهر/اليوم الأمريكية، لا بصيغة ISO 8601 التي يفترضها عمود قاعدة البيانات. ولا تُعالج الطلبات الملغاة أبدًا، لأن `"order.canceld"` لا يطابق نوع الحدث الحقيقي أبدًا. وكل خطأ سيجده عميل.

## الحل بعد إعادة الهيكلة

أعطِ كل مفهوم نوعًا يرمّز قواعده، وحوّل النصوص إلى تلك الأنواع مرة واحدة، عند حافة النظام. وفي الداخل، يعمل الكود بالأنواع الدقيقة فقط. وهذا [حلّل، لا تتحقق](../حلّل-لا-تتحقق/) مطبقًا على القيم اليومية.

**المجموعات المغلقة تصبح اتحادات حرفية.** اتحادات الحرفيات النصية في TypeScript تبقي صيغة النقل مقروءة بينما تعطيك إكمالًا تلقائيًا وفحوص شمول.

**المعرّفات تصبح أنواعًا موسومة.** يضيف [النوع الموسوم](../النوع-الموسوم/) وسمًا وقت الترجمة إلى نص، فلا يمكن تبادل `OrderId` و`CustomerId`، بلا كلفة وقت تشغيل.

**القيم المهيكلة تصبح كائنات.** تصبح الأوزان، والتواريخ، والمال [كائنات قيمة](../كائن-القيمة/) أو أنواعًا مدمجة مناسبة، تُنشأ عبر [المُنشئ الذكي](../المُنشئ-الذكي/) الذي يرفض المدخلات غير الصالحة.

**أنواع الأحداث تصبح اتحادًا مميّزًا**، [نوع البيانات الجبري](../نوع-البيانات-الجبري/)، فيعرف المترجم كل حالة.

```typescript
type Brand<T, B extends string> = T & { readonly __brand: B };
export type OrderId = Brand<string, "OrderId">;
export type CustomerId = Brand<string, "CustomerId">;

export const carriers = ["ups", "fedex", "usps"] as const;
export type Carrier = (typeof carriers)[number];
export type ServiceLevel = "ground" | "two-day" | "overnight";

export interface Weight { readonly grams: number }
export type IsoDate = Brand<string, "IsoDate">; // YYYY-MM-DD

export type ParseResult<T> = { ok: true; value: T } | { ok: false; error: string };

export function parseCarrier(raw: string): ParseResult<Carrier> {
  const v = raw.trim().toLowerCase();
  return (carriers as readonly string[]).includes(v) ? { ok: true, value: v as Carrier } : { ok: false, error: `unknown carrier "${raw}"` };
}

export function parseWeightKg(raw: string): ParseResult<Weight> {
  const kg = Number(raw);
  return Number.isFinite(kg) && kg > 0 ? { ok: true, value: { grams: Math.round(kg * 1000) } } : { ok: false, error: `invalid weight "${raw}"` };
}

export function parseIsoDate(raw: string): ParseResult<IsoDate> {
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(raw) && !Number.isNaN(Date.parse(raw));
  return valid ? { ok: true, value: raw as IsoDate } : { ok: false, error: `expected YYYY-MM-DD, got "${raw}"` };
}

type ShipmentStatus = "created" | "label-printed" | "in-transit" | "delivered";
interface Shipment { orderId: OrderId; carrier: Carrier; service: ServiceLevel; weight: Weight; shipDate: IsoDate; status: ShipmentStatus }

declare const db: { insertShipment(s: Shipment): Promise<void>; customerForOrder(id: OrderId): Promise<CustomerId>; cancelShipments(id: OrderId): Promise<void> };
type NotificationTemplate = "shipment-created" | "shipment-canceled";
declare const notify: (customerId: CustomerId, template: NotificationTemplate) => Promise<void>;

export async function createShipment(orderId: OrderId, customerId: CustomerId, carrier: Carrier, service: ServiceLevel, weight: Weight, shipDate: IsoDate) {
  await db.insertShipment({ orderId, carrier, service, weight, shipDate, status: "created" });
  await notify(customerId, "shipment-created");
}

export type OrderEvent =
  | { type: "order.paid"; orderId: OrderId; weight: Weight; shipDate: IsoDate }
  | { type: "order.canceled"; orderId: OrderId };

export async function onOrderEvent(event: OrderEvent): Promise<void> {
  switch (event.type) {
    case "order.paid": {
      const customerId = await db.customerForOrder(event.orderId);
      // Swapping orderId and customerId here is now a compile error.
      await createShipment(event.orderId, customerId, "ups", "two-day", event.weight, event.shipDate);
      return;
    }
    case "order.canceled":
      await db.cancelShipments(event.orderId);
      return;
    default: {
      const unreachable: never = event; // adding an event type without handling it fails to compile
      throw new Error(`unhandled event ${JSON.stringify(unreachable)}`);
    }
  }
}

// Usage at the boundary, where raw strings arrive from a message queue.
const weight = parseWeightKg("1.5");
const date = parseIsoDate("2026-12-11");
if (weight.ok && date.ok) {
  await onOrderEvent({ type: "order.paid", orderId: "ord_9QX2" as OrderId, weight: weight.value, shipDate: date.value });
}
```

الأخطاء الأربعة من الأصل الآن أخطاء ترجمة أو تُرفض عند الحد. ويمكن أن تبقى صيغة النقل نصية (لا خيار آخر لـJSON)، لكن النصوص تتوقف عند المحلل. وفي خدمة حقيقية، ستنتج مكتبة تحقق مخططات عند مستهلك الرسائل قيم `OrderEvent` مباشرة.

بضعة خيارات تظهر حين تفعل هذا في TypeScript:

- **اتحادات أم تعدادات؟** اتحادات الحرفيات النصية تُمحى وقت الترجمة، وتتسلسل كما هي، وتعمل جيدًا مع JSON. وتولّد تصريحات `enum` في TypeScript كائنات وقت تشغيل ولها بعض السلوكيات المفاجئة، فتفضّل فرق كثيرة مصفوفة `const` مع اتحاد مشتق، كما مع `carriers` في الأعلى، الذي يعطيك أيضًا قائمة وقت تشغيل للتحقق.
- **الوسوم وقت الترجمة فقط.** تحويل مثل `"ord_9QX2" as OrderId` يتجاوز الفحص، فأبقِ التحويلات داخل المحللات وتجهيزات الاختبار. وإن كانت للمعرّف أيضًا قاعدة صيغة، فافحصها في المحلل قبل التحويل.
- **ما زالت فحوص وقت التشغيل مهمة.** تختفي الأنواع حين يعمل البرنامج. وكل ما يصل من الخارج (أجسام HTTP، ورسائل الطوابير، ومتغيرات البيئة، وصفوف قاعدة البيانات) يجب أن يمر عبر محلل، وإلا فالأنواع خيال مهذب.
- **أبقِ كائن القيمة صغيرًا.** `Weight` بالغرامات وطريقتي تحويل يكفي. والهدف جعل القيم غير الصالحة غير قابلة للتمثيل، لا بناء مكتبة وحدات.

أجرِ التغيير تدريجيًا. ابدأ بالمفهوم الذي يسبب أكثر الأخطاء، كثيرًا المعرّفات أو الحالات. أدخل النوع، واستخدم [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/) في موضع استدعاء واحد، ثم دع المترجم يقودك إلى الباقي. وتستطيع [أنواع القوالب الحرفية](https://www.typescriptlang.org/docs/handbook/2/template-literal-types.html) في TypeScript أيضًا تنميط النصوص المهيكلة، مثل `` `order.${"paid" | "canceled"}` ``، حين تكون صيغة النص فعلًا التمثيل الصحيح.

## متى تستخدمه

النصوص البسيطة خيار معقول في بضعة مواقف:

- **نص حر فعلًا.** الأسماء، والأوصاف، والتعليقات، والعناوين كما يدخلها المستخدمون ليس لها مجموعة قيم مغلقة. ولفّها لا يضيف شيئًا.
- **عند حد التسلسل.** صيغ النقل، وأعمدة قواعد البيانات، وأسطر السجلات نصوص بطبيعتها. أبقها نصوصًا هناك، وحوّلها فورًا في طريق الدخول.
- **مجموعات مفتوحة يتحكم فيها غيرك.** الوسوم، أو أسماء مفاتيح الميزات من خدمة بعيدة، أو سمات المنتجات التي يعرّفها التجار قد تكون غير محدودة بشكل مشروع. تحقق من الصيغة، لكن لا تتظاهر بمعرفة المجموعة الكاملة.
- **نصوص برمجية للاستخدام لمرة واحدة.** ترحيل لمرة واحدة يقرأ ملف CSV ويكتبه في مكان آخر لا يحتاج نموذج مجال.
- **التشغيل البيني مع أنظمة ديناميكية.** بعض واجهات الإضافات أو البرمجة النصية تتبادل النصوص بالتصميم؛ احتوِها في محوّل.

## متى لا تستخدمه

- **حين تكون للقيمة مجموعة ثابتة من الخيارات.** الحالات، والأدوار، والعملات، وأنواع الأحداث تنتمي إلى اتحادات أو تعدادات.
- **حين تكون للقيمة صيغة.** التواريخ، ورسائل البريد، وأرقام الهواتف، والرموز البريدية، والمال تحتاج نوعًا يضمن الصلاحية.
- **حين تجلس عدة معاملات نصية جنبًا إلى جنب.** ينبغي أن تكون المعرّفات القابلة للتبادل أنواعًا متميزة.
- **حين يرمّز النص بنية.** إن قسمته، أو قطعته، أو طبقت عليه تعبيرًا نمطيًا لاستخراج أجزاء، فينبغي أن يكون كائنًا بتلك الأجزاء.
- **حين تبدّل عليه.** التبديل على النصوص يستحق اتحادًا شاملًا حتى لا تُنسى الحالات الجديدة.
- **حين يتدفق إلى استعلام، أو مسار، أو ترميز.** ابنِ هذه من أجزاء بأنواع لتجنب الحقن.

## أنماط ذات صلة

- [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/): رائحة الكود الأوسع لاستخدام الأنواع البدائية لمفاهيم المجال؛ والكود ذو الأنواع النصية أشيع أشكالها وأشدها تطرفًا.
- [كائن القيمة](../كائن-القيمة/): البديل الكلاسيكي، كائن صغير غير قابل للتغيير يحمل تحققه وسلوكه.
- [النوع الموسوم](../النوع-الموسوم/): تمييز خفيف وقت الترجمة للمعرّفات والنصوص المنسقة.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): حوّل النصوص إلى أنواع دقيقة مرة واحدة، عند الحد.
- [المُنشئ الذكي](../المُنشئ-الذكي/): دالة المصنع التي تضمن وجود القيم الصالحة فقط.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): الاتحادات المميّزة للأحداث والحالات مع فحص الشمول.
- [استبدال النوع البدائي بكائن](../استبدال-النوع-البدائي-بكائن/): إعادة الهيكلة التي تنقل حقلًا نصيًا إلى نوع مناسب.
- [الرقم السحري](../الرقم-السحري/): الشقيق الرقمي، حرفيات غير مفسرة منتشرة عبر الكود.

## المراجع وقراءات إضافية

- Jeff Atwood، «New Programming Jargon»، Coding Horror، 2012. <https://blog.codinghorror.com/new-programming-jargon/>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يصف رائحة Primitive Obsession وإعادة الهيكلة Replace Primitive with Object. <https://refactoring.com/catalog/replacePrimitiveWithObject.html>
- Alexis King، «Parse, don't validate»، 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. يُظهر كيف تنمذج المجالات بالأنواع حتى لا يمكن تمثيل الحالات غير الصالحة.
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. المعالجة الأصلية لكائنات القيمة.
- دليل TypeScript، «Template Literal Types». <https://www.typescriptlang.org/docs/handbook/2/template-literal-types.html>
- دليل TypeScript، «Narrowing»، بما فيه الاتحادات المميّزة وفحص الشمول. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia، «Magic string». <https://en.wikipedia.org/wiki/Magic_string>
- Wikipedia، «Strong and weak typing». <https://en.wikipedia.org/wiki/Strong_and_weak_typing>
