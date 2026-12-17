---
title: البرمجة الموجهة بالسكك
slug: البرمجة-الموجهة-بالسكك
category: functional
kind: pattern
summary: ركّب الخطوات التي قد تخفق خط معالجة بمسارين، يتدفق فيه النجاح على مسار ويحوّل أول خطأ بقية التشغيل إلى مسار الإخفاق.
aliases:
  - البرمجة الموجهة بالسكك
  - ROP
  - معالجة الأخطاء بمسارين
  - Railway-Oriented Programming
  - Two-track error handling
tags:
  - error-handling
  - composition
  - functional-programming
  - validation
related:
  - نوع-النتيجة
  - الموناد
  - تركيب-الدوال
  - نوع-الخيار
  - الفشل-السريع
  - حلّل-لا-تتحقق
  - نواة-وظيفية-غلاف-أمري
---
# البرمجة الموجهة بالسكك

## ملخص

البرمجة الموجهة بالسكك (ROP) طريقة لبناء سير عمل من دوال صغيرة قد تخفق كلٌّ منها، دون كتابة `if` بعد كل استدعاء. تُرجع كل خطوة نجاحًا أو إخفاقًا، وتضم حفنة من دوال التحويل الخطوات في خط معالجة بمسارين: تسافر القيم على مسار النجاح حتى يخفق شيء، فيركب الخطأ عندها مسار الإخفاق مباشرة إلى النهاية. سمّى Scott Wlaschin الاستعارة وروّجها في 2014.

## أسماء أخرى

ROP، ومعالجة الأخطاء بمسارين (two-track error handling). وتحت الغطاء هي تركيب موناديّ على [نوع النتيجة](../نوع-النتيجة/)، يُسمى كثيرًا `Either` في Haskell وScala وfp-ts.

## الغرض

السماح لك بكتابة المسار السعيد لعملية متعددة الخطوات خطًا مستقيمًا من الخطوات المسماة، بينما يبقى كل إخفاق قيمة ذات نوع يجب على المستدعي معالجتها، ولا يكون أيٌّ منها [استثناءً](https://en.wikipedia.org/wiki/Exception_handling) مخفيًا.

## المشكلة

تخيّل نقطة نهاية لاستلام الطلبات. يصل طلب ببريد عميل، وأسطر عربة، ورمز دفع. وقبل أن تقبل الطلب يجب أن تفحص تنسيق البريد، وترفض العربة الفارغة، وتؤكد المخزون لكل سطر، وتحسب السعر، وتخصم من البطاقة عبر SDK طرف ثالث يرمي عند الرفض، وتكتب سجل تدقيق.

مكتوبًا بسذاجة، المعالج سلّم من الحراس: تحقق، `if (!valid) return 400`؛ افحص المخزون، `if (!available) return 409`؛ غلّف الخصم في `try`/`catch`، واربط الاستثناء بـ402. كل حارس سهل. والسلّم ككل ليس كذلك. يُدفن تدفق العمل الحقيقي (تحقق، احجز، سعّر، اخصم) تحت تمديدات الأخطاء، ويُعبّر عن حالات الخطأ بثلاث طرق مختلفة (رموز إرجاع، و`null`، واستثناءات)، ولا شيء يمنع المطور التالي من إضافة خطوة ونسيان حارسها. والأسوأ أن توقيع الدالة لا يقول شيئًا عن كيف قد تخفق، فعلى المستدعي الذي يربط الإخفاقات برموز حالة HTTP قراءة الجسم لإيجادها كلها.

تبدو الاستثناءات العلاج لأنها تتخطى الحراس، لكنها تقايض مشكلة بأخرى: تصبح مسارات الإخفاق غير مرئية في الأنواع، وتسافر علة بمستوى خطأ مطبعي وبطاقة مرفوضة عبر `catch` نفسها، وتفقد القدرة على رؤية، من التوقيع، أي الخطوات قد تخفق وكيف.

## السياق والقوى المؤثرة

- **الإخفاقات المتوقعة جزء من المجال.** «نفد من المخزون» و«رُفضت البطاقة» مآلات عمل، لا علل. وتستحق أسماء وأنواعًا.
- **ينبغي أن يُقرأ المسار السعيد كالمتطلب.** ينبغي أن يتعرف المراجعون وخبراء المجال على «تحقق، احجز، سعّر، اخصم» في الشيفرة.
- **ينبغي أن تكون كل خطوة صغيرة وقابلة للاختبار وحدها.** الدالة التي تتحقق من بريد ينبغي ألا تعرف عن المدفوعات.
- **يحتاج المستدعون معلومات أخطاء شاملة.** يجب أن تربط طبقة HTTP كل إخفاق باستجابة، وينبغي أن يشتكي المترجم حين يظهر إخفاق جديد.
- **تخلط الشيفرة الحقيقية الأساليب.** بعض الخطوات لا تستطيع الإخفاق، وبعضها لا يسبب إلا آثارًا جانبية، وبعضها يأتي من مكتبات ترمي.
- **قصر الدائرة صحيح عادةً، لكن ليس دائمًا.** توقف عند أول إخفاق مخزون، نعم؛ وأبلغ فقط عن أول خمسة أخطاء حقول نموذج، على الأرجح لا.

## الحل

اجعل كل خطوة قابلة للإخفاق دالة «تحويلة»: تأخذ مدخلًا عاديًا وتُرجع `Result`، إما `ok(value)` أو `err(error)`. ثم استخدم بضعة محوّلات صغيرة لتركيب كل نوع خطوة على سكة بمسارين:

- **`andThen`** (وتُسمى أيضًا `bind` أو `flatMap`) تربط دالة تحويلة. على مسار النجاح تستدعي الدالة؛ وعلى مسار الإخفاق تمرر الخطأ دون مساس.
- **`map`** ترفع دالة لا تستطيع الإخفاق إلى مسار النجاح.
- **`tee`** تشغّل أثرًا جانبيًا (تسجيل، أو مقاييس، أو كتابة تدقيق) على مسار النجاح وتمرر المدخل دون تغيير.
- **`tryCatch`** تغلّف دالة ترمي، محوّلةً الاستثناءات إلى قيم إخفاق عند الحد.
- **`mapError`** تحوّل الأخطاء على مسار الإخفاق، عادةً لتوحيد أنواع الأخطاء من أنظمة فرعية مختلفة.

المشاركون:

- **Result**: [اتحاد موسوم](https://en.wikipedia.org/wiki/Tagged_union) من النجاح والإخفاق.
- **دوال التحويلة**: خطوات مجال بالصورة `input => Result<output, error>`.
- **المحوّلات**: المُجمِّعات أعلاه التي تحوّل الدوال أحادية المسار والدوال الطرفية إلى ثنائية المسار.
- **خط المعالجة**: سير العمل المركب، المبني بـ[تركيب الدوال](https://en.wikipedia.org/wiki/Function_composition_(computer_science)) أو مساعد `pipe`.
- **نوع الخطأ**: اتحاد لكل إخفاق مجال يستطيع سير العمل إنتاجه.
- **معالج الحافة**: المكان الوحيد، عادةً في الغلاف الأمري، الذي يطابق على `Result` النهائية ويحوّلها إلى استجابة.

## البنية

```mermaid
flowchart LR
    In([request]) --> V[validateEmail]
    V -- ok --> C[validateCart]
    C -- ok --> S[reserveStock]
    S -- ok --> P[priceOrder]
    P -- ok --> CH[chargeCard]
    CH -- ok --> Out([ok: confirmation])
    V -- err --> F([err: OrderError])
    C -- err --> F
    S -- err --> F
    CH -- err --> F
```

يجري مسار النجاح من اليسار إلى اليمين عبر كل خطوة. وتستطيع كل دالة تحويلة الانحراف إلى مسار الإخفاق، وحين تكون هناك، يمرر كل محوّل لاحق الخطأ فحسب. وليس لـ`priceOrder` مخرج إخفاق لأنها لا تستطيع الإخفاق؛ ترفعها `map` إلى السكة. ويفحص معالج الحافة على اليمين على أي مسار انتهت القيمة.

## مثال

أولًا، السكة نفسها: نوع `Result` والمحوّلات.

```typescript
type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

const andThen =
  <T, U, E>(f: (value: T) => Result<U, E>) =>
  (result: Result<T, E>): Result<U, E> =>
    result.ok ? f(result.value) : result;

const map =
  <T, U, E>(f: (value: T) => U) =>
  (result: Result<T, E>): Result<U, E> =>
    result.ok ? ok(f(result.value)) : result;

const tee =
  <T, E>(f: (value: T) => void) =>
  (result: Result<T, E>): Result<T, E> => {
    if (result.ok) f(result.value);
    return result;
  };

const tryCatch =
  <T, U, E>(f: (value: T) => U, onThrow: (cause: unknown) => E) =>
  (value: T): Result<U, E> => {
    try {
      return ok(f(value));
    } catch (cause) {
      return err(onThrow(cause));
    }
  };

function pipe<A, B>(a: A, ab: (a: A) => B): B;
function pipe<A, B, C>(a: A, ab: (a: A) => B, bc: (b: B) => C): C;
function pipe<A, B, C, D>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D): D;
function pipe<A, B, C, D, E>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E): E;
function pipe<A, B, C, D, E, F>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F): F;
function pipe<A, B, C, D, E, F, G>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F, fg: (f: F) => G): G;
function pipe(a: unknown, ...fns: Array<(x: unknown) => unknown>): unknown {
  return fns.reduce((acc, fn) => fn(acc), a);
}
```

بعد ذلك، المجال: اتحاد أخطاء واحد ودالة صغيرة واحدة لكل خطوة.

```typescript
interface OrderLine { sku: string; quantity: number }
interface OrderRequest { customerEmail: string; lines: OrderLine[]; cardToken: string }
interface ReservedOrder extends OrderRequest { reservationId: string }
interface PricedOrder extends ReservedOrder { totalCents: number }
interface Confirmation { orderId: string; chargeId: string; totalCents: number }

type OrderError =
  | { kind: "InvalidEmail"; email: string }
  | { kind: "EmptyCart" }
  | { kind: "OutOfStock"; sku: string; requested: number; available: number }
  | { kind: "PaymentDeclined"; reason: string };

interface Inventory {
  available(sku: string): number;
  reserve(lines: OrderLine[]): string;
}
interface PaymentGateway {
  charge(token: string, amountCents: number): { id: string }; // throws on decline
}
interface PriceList { unitPriceCents(sku: string): number }

const validateEmail = (req: OrderRequest): Result<OrderRequest, OrderError> =>
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(req.customerEmail)
    ? ok(req)
    : err({ kind: "InvalidEmail", email: req.customerEmail });

const validateCart = (req: OrderRequest): Result<OrderRequest, OrderError> =>
  req.lines.length > 0 && req.lines.every((l) => l.quantity > 0) ? ok(req) : err({ kind: "EmptyCart" });

const reserveStock =
  (inventory: Inventory) =>
  (req: OrderRequest): Result<ReservedOrder, OrderError> => {
    for (const line of req.lines) {
      const available = inventory.available(line.sku);
      if (available < line.quantity) {
        return err({ kind: "OutOfStock", sku: line.sku, requested: line.quantity, available });
      }
    }
    return ok({ ...req, reservationId: inventory.reserve(req.lines) });
  };

const priceOrder =
  (prices: PriceList) =>
  (order: ReservedOrder): PricedOrder => ({
    ...order,
    totalCents: order.lines.reduce((sum, l) => sum + prices.unitPriceCents(l.sku) * l.quantity, 0),
  });

const chargeCard = (gateway: PaymentGateway) =>
  tryCatch(
    (order: PricedOrder): Confirmation => ({
      orderId: order.reservationId,
      chargeId: gateway.charge(order.cardToken, order.totalCents).id,
      totalCents: order.totalCents,
    }),
    (cause): OrderError => ({
      kind: "PaymentDeclined",
      reason: cause instanceof Error ? cause.message : String(cause),
    }),
  );
```

يُقرأ سير العمل الآن كالمتطلب، ومعالج الحافة المكان الوحيد الذي يتعامل مع الإخفاق:

```typescript
interface Deps { inventory: Inventory; prices: PriceList; gateway: PaymentGateway; audit: (msg: string) => void }

const placeOrder = (deps: Deps, req: OrderRequest): Result<Confirmation, OrderError> =>
  pipe(
    validateEmail(req),
    andThen(validateCart),
    andThen(reserveStock(deps.inventory)),
    map(priceOrder(deps.prices)),
    tee((o: PricedOrder) => deps.audit(`pricing ${o.reservationId} at ${o.totalCents}`)),
    andThen(chargeCard(deps.gateway)),
  );

function toHttp(result: Result<Confirmation, OrderError>): { status: number; body: unknown } {
  if (result.ok) return { status: 201, body: result.value };
  const e = result.error;
  switch (e.kind) {
    case "InvalidEmail":
      return { status: 400, body: { message: `Invalid email: ${e.email}` } };
    case "EmptyCart":
      return { status: 400, body: { message: "Cart is empty" } };
    case "OutOfStock":
      return { status: 409, body: { sku: e.sku, available: e.available } };
    case "PaymentDeclined":
      return { status: 402, body: { message: e.reason } };
    default: {
      const unreachable: never = e;
      return unreachable;
    }
  }
}

// Usage in a request handler
const response = toHttp(
  placeOrder(deps, { customerEmail: "ana@example.com", lines: [{ sku: "MUG-01", quantity: 2 }], cardToken: "tok_123" }),
);
```

لاحظ ما لا يحتويه خط المعالجة: لا `if` بعد كل خطوة ولا `try` حول استدعاء الدفع. وإن أضفت حالة `"FraudSuspected"` إلى `OrderError`، يخفق فحص `never` في `toHttp` في الترجمة حتى تربطها.

## متى تستخدمه

- حين يسلسل سير عمل عدة خطوات، قد يخفق أكثر من واحدة منها بخطأ عمل متوقع ذي معنى.
- حين يحتاج المستدعون تمييز أنواع الإخفاق (لرموز حالة HTTP، أو رسائل المستخدم، أو الإعادات) وتريد أن يفرض المترجم معالجة كل نوع.
- حين تبني تصميم [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/) وتريد أن تُرجع النواة قيمًا بدلًا من الرمي.
- حين تدمج مكتبات ترمي وتريد احتواء استثناءاتها عند حد واحد بدلًا من تركها تتسرب عبر شيفرة مجالك.
- خطوط التحقق والتحليل، حيث تنقّح كل مرحلة البيانات (انظر [حلّل، لا تتحقق](../حلّل-لا-تتحقق/)).

## متى لا تستخدمه

- حين تكون الإخفاقات الوحيدة أخطاء مبرمجين أو أعطالًا غير قابلة للتعافي حقًا (نفاد الذاكرة، أو حالة تالفة). دعها ترمي وتنهار؛ فتغليفها في `Result` يضيف مراسم بلا فائدة.
- حين تحتاج جمع كل خطأ بدلًا من التوقف عند الأول، كما في نموذج بعشرة حقول. استخدم أسلوب تحقق مراكمًا ([الدالّي التطبيقي](../الدالّي-التطبيقي/) على الأخطاء) بدلًا من قصر الدائرة.
- حين يكون التدفق خطوة أو خطوتين. فـ`if` العادية أوضح من مكتبة مُجمِّعات.
- حين يكون فريقك أو قاعدة شيفرتك قائمًا على الاستثناءات بثبات، وستفرض جزيرة منعزلة من `Result` تحويلًا مستمرًا عند كل حد.
- حين يتفرع تدفق التحكم حقًا (خطوات مختلفة بحسب البيانات، أو حلقات، أو إعادات). فالسكة خطية؛ وإجبار المنطق المتفرع عليها ينتج لامبدا متداخلة غير مقروءة. اكتبه شيفرةً عادية تُرجع `Result`.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُقرأ المسار السعيد قائمة خطوات مجال مسماة. | يتطلب مفردات صغيرة (`andThen` و`map` و`tee`) يجب أن يتعلمها القادمون الجدد. |
| كل إخفاق متوقع مرئي في نوع الإرجاع. | يجب توحيد أنواع الأخطاء، ما قد يعني استدعاءات `mapError` متكررة بين الأنظمة الفرعية. |
| تلتقط فحوص الشمول أنواع الإخفاق غير المعالجة وقت الترجمة. | آثار المكدس أقل فائدة، لأن الإخفاقات قيم لا أخطاء مرمية. |
| الخطوات صغيرة، ونقية، وتافهة الاختبار وحدةً. | تحتاج الخطوات اللاتزامنية مجموعة محوّلات موازية، أو مكتبة تعالج الوعود. |
| تُحتوى الاستثناءات عند حدود صريحة. | يخفي قصر الدائرة الأخطاء اللاحقة، وهذا خاطئ للتحقق بأسلوب النماذج. |
| إضافة خطوة تغيير من سطر واحد. | يحوّل الإفراط الشيفرة البسيطة إلى ألغاز خالية من النقاط. |

التوتر المحوري بين الرؤية والمراسم. تجعل ROP مسارات الإخفاق صريحة وقابلة للفحص، وهذا يؤتي ثماره بسخاء حين تكون كثيرة وتهم المستدعين. وحين تكون الإخفاقات نادرة، أو غير قابلة للتعافي، أو غير مثيرة، تصبح الصراحة نفسها ضجيجًا. وكتب Wlaschin نفسه متابعة، «Against Railway-Oriented Programming»، محذرًا من استخدام التقنية لكل شيء: استخدمها لأخطاء المجال، لا لكل عطل يمكن تصوره.

## ملاحظات التنفيذ

- **فضّل مكتبة في الإنتاج.** في TypeScript، توفر neverthrow وfp-ts (`Either` و`TaskEither`) وEffect أنواعًا شبيهة بـ`Result` بدعم لاتزامني، واستنتاج جيد، و`pipe`. والنسخة المكتوبة يدويًا أعلاه مقبولة للتعلم ولقواعد الشيفرة الصغيرة.
- **السكك اللاتزامنية.** تصيب الخطوات الحقيقية قواعد البيانات. إما اجعل كل محوّل يقبل `Promise<Result<T, E>>`، أو استخدم نوع نتيجة لاتزامنيًا مخصصًا. ولا تخلط دوال `async` التي ترمي مع التي تُرجع إخفاقات؛ اختر اصطلاحًا واحدًا لكل طبقة.
- **الأخطاء بيانات.** أعطِ كل خطأ مميِّز `kind` والحقول التي يحتاجها المستدعي للتصرف. وتجنب تغليف رسالة نصية وحدها؛ فتفقد القدرة على المطابقة.
- **أخطاء المجال مقابل الذعر.** أبقِ `tryCatch` ضيقة. فالتقاط كل استثناء وتحويله إلى `PaymentDeclined` يحوّل أيضًا `TypeError` من علة إلى مآل عمل. افحص السبب، وأعد رمي ما لا تتعرف عليه.
- **الآثار الجانبية والترتيب.** لا تعمل `tee` إلا على مسار النجاح. وإن احتجت سلوك «اعمل دائمًا» (تحرير حجز مخزون بعد خصم فاشل)، فاجعل ذلك التعويض صريحًا عند الحافة أو في خطوة مخصصة؛ فالسكة لا تفعله لك.
- **الاختبار.** اختبر كل دالة تحويلة بمدخلات تهبط على كل مسار، ثم اختبر خط المعالجة بتبعية بديلة تخفق عند كل خطوة وأكّد وصول نوع الخطأ الصحيح.

## استخدامات معروفة

- تستخدم محاضرات Scott Wlaschin عن F# وكتابه *Domain Modeling Made Functional* ROP في أرجاء مثال استلام الطلبات.
- ينفذ نوع `Result` والمؤثر `?` في Rust التركيب قصير الدائرة نفسه في اللغة ذاتها.
- توفر مكتبات TypeScript neverthrow وfp-ts وEffect أنواع نتائج ومُجمِّعات بأسلوب السكك.
- موناد `Either` في Haskell و`Either` في Scala مع استيعابات for الفكرة نفسها بأسماء موناديّة.

## أنماط ذات صلة

- [نوع النتيجة](../نوع-النتيجة/): نوع البيانات ثنائي المسار الذي تركّبه ROP؛ ROP أسلوب التركيب، وResult القيمة.
- [الموناد](../الموناد/): `andThen` هي الربط الموناديّ؛ وROP شرح ودود يبدأ بالمجال لموناد `Either`.
- [نوع الخيار](../نوع-الخيار/): قريب أحادي المسار بفجوة، للغياب بلا تفسير.
- [تركيب الدوال](../تركيب-الدوال/): ROP تركيب، مكيّف لدوال لمخرجها شكلان.
- [الدالّي التطبيقي](../الدالّي-التطبيقي/): البديل حين تحتاج مراكمة كل الأخطاء بدلًا من التوقف عند الأول.
- [الفشل السريع](../الفشل-السريع/): المبدأ الذي يفرضه المسار قصير الدائرة.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): تُرجع كل خطوة نوعًا أكثر تنقيحًا، وهذا يناسب السكة طبيعيًا.
- [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/): مكان معالج الحافة الذي يفك النتيجة النهائية هو الغلاف.

## المراجع وقراءات إضافية

- Scott Wlaschin، «Railway Oriented Programming»، fsharpforfunandprofit.com، 2014. المحاضرة، والشرائح، والمقالة الأصلية. <https://fsharpforfunandprofit.com/rop/>
- Scott Wlaschin، «Against Railway-Oriented Programming»، fsharpforfunandprofit.com، 2019. متى لا تستخدم التقنية. <https://fsharpforfunandprofit.com/posts/against-railway-oriented-programming/>
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Eugenio Moggi، «Notions of computation and monads»، *Information and Computation* 93(1)، 1991. النظرية وراء تركيب الحسابات بآثار مثل الإخفاق.
- Philip Wadler، «Monads for functional programming»، في *Advanced Functional Programming*، Lecture Notes in Computer Science 925، Springer، 1995.
- توثيق Rust، «Module std::result». <https://doc.rust-lang.org/std/result/>
- neverthrow، أخطاء آمنة الأنواع لـJavaScript وTypeScript. <https://github.com/supermacro/neverthrow>
- توثيق fp-ts. <https://gcanti.github.io/fp-ts/>
- ويكيبيديا، «Result type». <https://en.wikipedia.org/wiki/Result_type>
