---
title: حلّل، لا تتحقق
slug: حلّل-لا-تتحقق
category: functional
kind: pattern
summary: افحص المدخلات غير الموثوقة مرة عند الحد بتحويلها إلى نوع أدق، فيتلقى بقية البرنامج دليلًا على أن الفحوص نجحت بدلًا من إعادة الفحص.
aliases:
  - حلّل، لا تتحقق
  - التحليل عند الحد
  - Parse
  - Don't Validate
  - Parse at the Boundary
tags:
  - type-driven-design
  - input-handling
  - correctness
  - security
related:
  - اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل
  - المُنشئ-الذكي
  - النوع-الموسوم
  - التحقق-من-المدخلات
  - نوع-النتيجة
  - مُركِّب-المحللات
  - طبقة-مكافحة-الفساد
  - الفشل-السريع
---
# حلّل، لا تتحقق

## ملخص

ينظر المتحقِّق إلى المدخل ويجيب بنعم أو لا، ثم يسلّم *القيمة نفسها المرتخية الأنواع* إلى الأمام. وينظر المحلِّل إلى المدخل فإما يخفق أو يُرجع *قيمة جديدة أدق* يسجّل نوعها ما فُحص. يقول «حلّل، لا تتحقق»: عند كل حد تدخل فيه بيانات غير موثوقة برنامجك، اكتب محللات، لا متحققات، حتى تستطيع الشيفرة اللاحقة الاعتماد على الأنواع بدلًا من الأمل في أن أحدًا، في مكان ما، قد فحص.

## أسماء أخرى

التحليل عند الحد. وعبارة «Parse, don't validate» عنوان مقالة Alexis King عام 2019 التي سمّت النمط.

## الغرض

جعل وصول البيانات غير المفحوصة إلى شيفرة تفترض أنها فُحصت مستحيلًا، بجعل خطوة الفحص تُرجع دليلًا في نظام الأنواع تتطلبه الشيفرة اللاحقة مدخلًا.

## المشكلة

تتلقى واجهة طلبات برمجية JSON من تطبيق جوال. يبدأ المعالج بدالة تحقق:

```typescript
function validateOrderRequest(body: any): void {
  if (!Array.isArray(body.items) || body.items.length === 0) throw new Error("items required");
  for (const item of body.items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) throw new Error("bad quantity");
  }
  if (typeof body.email !== "string" || !body.email.includes("@")) throw new Error("bad email");
}
```

بعد أن تعود `validateOrderRequest(body)`، يبقى `body` من النوع `any`. تفعل دالة التسعير `body.items[0].sku`، وهو ما يقبله المترجم بسرور مع أن شيئًا لم يفحص `sku`. وتعيد نقطة نهاية ثانية استخدام دالة التسعير وتنسى استدعاء المتحقق. وتنقل إعادة هيكلة التحقق إلى ما بعد استدعاء استخدم `body.email` أصلًا. وبعد ستة أشهر، يمكن أن تكون `items` فارغة في مسار، وتتسلل كمية `0` في آخر، ويضيف أحدهم `if (items.length === 0) return 0` دفاعيًا في عمق شيفرة التسعير، ما يسعّر طلبًا بصفر بصمت.

هذا التبعثر للفحوص عبر شيفرة المعالجة هو ما يسميه مجتمع الأمن النظري اللغوي (LangSec) «التحليل بالبندقية» (shotgun parsing). كل فحص في مكان ما، فلا فحص في أي مكان تستطيع الاعتماد عليه.

## السياق والقوى المؤثرة

- **المدخلات غير موثوقة.** أي شيء من الشبكة، أو ملف، أو طابور، أو متغير بيئة قد يكون مشوهًا أو عدائيًا.
- **تريد شيفرة المجال ضمانات.** ينبغي أن يستطيع منطق التسعير افتراض قائمة غير فارغة من الكميات الموجبة بلا إعادة فحص.
- **تنجرف الفحوص عن الاستخدامات.** حين يكون التحقق والاستخدام منفصلين، تكسر إضافة حقل جديد أو مسار جديد الصلة بلا أي خطأ.
- **أخفق مبكرًا، أخفق مرة.** رفض المدخل السيئ قبل أي أثر جانبي يتجنب الطلبات نصف المعالجة.
- **الإبلاغ عن الأخطاء مهم.** يستحق العملاء كل المشكلات في حمولة، بمساراتها، لا أول استثناء فقط.
- **تختفي أنواع TypeScript وقت التشغيل.** تعليق النوع على مخرج `JSON.parse` وعد، لا فحص.

## الحل

اكتب دالة لكل نوع حد تأخذ `unknown` وتُرجع إما نوع مجال دقيقًا أو خطأً مهيكلًا، عادةً بصورة [نوع النتيجة](../نوع-النتيجة/). وينبغي أن يجعل النوع الدقيق الخصائص المفحوصة جزءًا من شكله:

- تصبح القائمة غير الفارغة `readonly [T, ...T[]]`، لا `T[]`.
- تصبح كمية العدد الصحيح الموجب [النوع الموسوم](../النوع-الموسوم/) `Quantity` لا يستطيع إنشاءه إلا المحلل.
- يصبح البريد الإلكتروني `Email`، لا `string`.
- تصبح الخيارات المتنافية اتحادًا، اتباعًا لـ[اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/).

استدعِ المحلل مرة، عند الحافة: معالج HTTP، أو مستهلك الرسائل، أو محمّل التهيئة. وكل ما في الداخل لا يقبل إلا الأنواع المحللة. وإن احتاجت دالة قائمة غير فارغة، فنوع معاملها يقول ذلك، والطريقة الوحيدة للحصول على واحدة عبر محلل أو [المُنشئ الذكي](../المُنشئ-الذكي/).

المشاركون:

- **المدخل الخام**: بيانات `unknown` من الخارج.
- **المحللات**: دوال كلية من المدخل الخام إلى `Result<DomainType, ParseError[]>`، مركبة من محللات أصغر للحقول والأنواع البدائية، كثيرًا بـ[مُركِّب المحللات](../مُركِّب-المحللات/) أو مكتبة مخططات.
- **أنواع المجال**: أنواع دقيقة يقتصر بناؤها على المحللات.
- **شيفرة المجال**: دوال تأخذ أنواع المجال ولا تعيد فحصها أبدًا.

الفرق عن [التحقق من المدخلات](../التحقق-من-المدخلات/) العادي هو المخرج. التحقق من المدخلات، ضابطًا أمنيًا، يقرر هل يقبل البيانات. ويقرر التحليل أيضًا، ثم *يغيّر النوع* فيُتذكر القرار. ويعمل الاثنان معًا: المحلل هو حيث تعمل قواعد تحققك.

## البنية

```mermaid
flowchart LR
    RAW[unknown JSON] --> P{parsePlaceOrder}
    P -->|ok| CMD[PlaceOrder: NonEmpty of OrderLine, Email]
    P -->|error| ERR[400 with list of problems]
    CMD --> PRICE[priceOrder]
    CMD --> RESERVE[reserveStock]
    PRICE --> OUT[Order]
    RESERVE --> OUT
```

ثمة بوابة واحدة. فإما تمر البيانات عبر المحلل وتخرج بنوع دقيق، أو تُرفض مع سرد كل مشكلة. ولا يمكن استدعاء `priceOrder` و`reserveStock` بمدخل خام، لأن أنواع معاملاتهما تطلب الصورة المحللة.

## مثال

تبقي عدة محللات صغيرة مكتوبة يدويًا المثال مكتفيًا بذاته. وفي مشروع حقيقي، ستولّد مكتبة مخططات معظم هذا.

```typescript
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

interface ParseError { path: string; message: string }

type NonEmpty<T> = readonly [T, ...T[]];
type Sku = string & { readonly __brand: "Sku" };
type Quantity = number & { readonly __brand: "Quantity" };
type Email = string & { readonly __brand: "Email" };

interface OrderLine { readonly sku: Sku; readonly quantity: Quantity }
interface PlaceOrder {
  readonly customerEmail: Email;
  readonly lines: NonEmpty<OrderLine>;
  readonly delivery: { readonly kind: "pickup"; readonly storeId: string } | { readonly kind: "ship"; readonly postalCode: string };
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function parseSku(x: unknown, path: string): Result<Sku, ParseError[]> {
  return typeof x === "string" && /^[A-Z0-9-]{3,32}$/.test(x)
    ? ok(x as Sku)
    : err([{ path, message: "expected an uppercase SKU of 3 to 32 characters" }]);
}

function parseQuantity(x: unknown, path: string): Result<Quantity, ParseError[]> {
  return typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= 999
    ? ok(x as Quantity)
    : err([{ path, message: "expected an integer from 1 to 999" }]);
}

function parseEmail(x: unknown, path: string): Result<Email, ParseError[]> {
  return typeof x === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)
    ? ok(x.toLowerCase() as Email)
    : err([{ path, message: "expected an email address" }]);
}

function parseLine(x: unknown, path: string): Result<OrderLine, ParseError[]> {
  if (!isRecord(x)) return err([{ path, message: "expected an object" }]);
  const sku = parseSku(x.sku, `${path}.sku`);
  const quantity = parseQuantity(x.quantity, `${path}.quantity`);
  if (sku.ok && quantity.ok) return ok({ sku: sku.value, quantity: quantity.value });
  return err([...(sku.ok ? [] : sku.error), ...(quantity.ok ? [] : quantity.error)]);
}

function parseLines(x: unknown, path: string): Result<NonEmpty<OrderLine>, ParseError[]> {
  if (!Array.isArray(x)) return err([{ path, message: "expected an array" }]);
  const results = x.map((item, i) => parseLine(item, `${path}[${i}]`));
  const errors = results.flatMap((r) => (r.ok ? [] : r.error));
  if (errors.length > 0) return err(errors);
  const [first, ...rest] = results.flatMap((r) => (r.ok ? [r.value] : []));
  return first === undefined ? err([{ path, message: "expected at least one line" }]) : ok([first, ...rest]);
}

function parseDelivery(x: unknown, path: string): Result<PlaceOrder["delivery"], ParseError[]> {
  if (isRecord(x) && x.kind === "pickup" && typeof x.storeId === "string") return ok({ kind: "pickup", storeId: x.storeId });
  if (isRecord(x) && x.kind === "ship" && typeof x.postalCode === "string" && x.postalCode.trim() !== "") {
    return ok({ kind: "ship", postalCode: x.postalCode.trim() });
  }
  return err([{ path, message: 'expected { kind: "pickup", storeId } or { kind: "ship", postalCode }' }]);
}

export function parsePlaceOrder(body: unknown): Result<PlaceOrder, ParseError[]> {
  if (!isRecord(body)) return err([{ path: "$", message: "expected a JSON object" }]);
  const email = parseEmail(body.customerEmail, "$.customerEmail");
  const lines = parseLines(body.lines, "$.lines");
  const delivery = parseDelivery(body.delivery, "$.delivery");
  if (email.ok && lines.ok && delivery.ok) {
    return ok({ customerEmail: email.value, lines: lines.value, delivery: delivery.value });
  }
  return err([email, lines, delivery].flatMap((r) => (r.ok ? [] : r.error)));
}
```

تأخذ شيفرة المجال الأنواع المحللة وتثق بها. انظر إلى ما لم يعد على `priceOrder` فعله: لا فحص فراغ، ولا فحص كمية، ولا `any`.

```typescript
declare function unitPriceCents(sku: Sku): number;

function priceOrder(order: PlaceOrder): number {
  const subtotal = order.lines.reduce((sum, line) => sum + unitPriceCents(line.sku) * line.quantity, 0);
  const shipping = order.delivery.kind === "ship" ? 599 : 0;
  return subtotal + shipping;
}

function largestLine(lines: NonEmpty<OrderLine>): OrderLine {
  // No "if empty" branch needed: the type guarantees lines[0] exists.
  return lines.reduce((best, line) => (line.quantity > best.quantity ? line : best), lines[0]);
}

// The HTTP handler is the only place raw input appears.
async function handlePlaceOrder(request: Request): Promise<Response> {
  const parsed = parsePlaceOrder(await request.json().catch(() => null));
  if (!parsed.ok) {
    return Response.json({ errors: parsed.error }, { status: 400 });
  }
  const order = parsed.value;
  return Response.json({ totalCents: priceOrder(order), biggestItem: largestLine(order.lines).sku });
}
```

يحصل الطلب بمصفوفة `lines` فارغة وكمية صفر على استجابة 400 واحدة تسرد المشكلتين بمساريهما. ويُسلّم الطلب الذي ينجح إلى شيفرة تثبت أنواعها أنه سليم الصياغة.

## متى تستخدمه

- حين تعبر البيانات حد ثقة: أجسام HTTP، وسلاسل الاستعلام، وحمولات الرسائل، والملفات، ومتغيرات البيئة، وصفوف قاعدة البيانات التي تكتبها أنظمة أخرى.
- حين ستعيد عدة دوال لاحقة فحص الشروط نفسها لولا ذلك، أو أسوأ، ستفترض أن غيرها فعل.
- حين تكون لديك ثوابت تستطيع الأنواع حملها: عدم الفراغ، والنطاقات، والصيغ، والخيارات المتنافية.
- تحميل التهيئة: حلّل `process.env` إلى كائن تهيئة ذي أنواع عند بدء التشغيل وأخفق سريعًا إن نقص شيء، بدلًا من قراءة السلاسل ارتجالًا عبر الشيفرة.
- حين تريد استجابات أخطاء تسرد كل المشكلات بمواقعها.

## متى لا تستخدمه

- حين يعتمد الفحص على حالة خارجية قابلة للتغيير قد تتغير بعد التحليل، مثل «رمز القسيمة موجود وغير مستخدم». حلّل *الصيغة* عند الحد، لكن افحص *التوفر* عند نقطة الاستخدام، داخل المعاملة.
- حين تكون البيانات معتمة لك، مثل كتلة تخزّنها وتُرجعها دون تغيير. افحص حدود الحجم وامضِ.
- الاستدعاءات الداخلية بين وحدات تتبادل أنواعًا دقيقة أصلًا. فالتحليل ثانيةً يضيف كلفة ولا أمان.
- حين لا يستطيع نظام الأنواع حمل الخاصية بفائدة وسيكون النوع الموسوم ضجيجًا، مثلًا تعليق نصي حر قاعدته الوحيدة طول أقصى. فالفحص العادي جيد.
- المسارات الساخنة حيث المدخل موثوق أصلًا وتخصيص كائنات جديدة لكل رسالة مكلف جدًا. قِس أولًا؛ فعادةً ليس كذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تحدث الفحوص مرة، في مكان معروف، قبل أي أثر جانبي | يتطلب أنواعًا دقيقة، ووسومًا، وشيفرة محللات لكل نوع حد |
| لا تستطيع الشيفرة اللاحقة تلقي بيانات غير مفحوصة، بالبناء | تحتاج الوسوم تحويلات داخل المحللات، يجب أن تبقيها المراجعة صادقة |
| لا فحوص دفاعية مبعثرة عبر شيفرة المجال | يخصص التحليل قيمًا جديدة؛ عادةً مهمل، وأحيانًا قابل للقياس |
| يمكن جمع الأخطاء والإبلاغ عنها بمساراتها | قد تجعل الأنواع المفرطة الدقة الاختبارات البسيطة مسهبة الإعداد |
| يغلق فئة علل الأمن «نسيت التحقق في هذا المسار» | لا يفحص إلا ما يمكن معرفته وقت التحليل؛ ويبقى الفرق بين وقت الفحص ووقت الاستخدام قائمًا للحالة الخارجية |

التوتر المحوري بين الدقة والراحة. المحلل الذي يُرجع `PlaceOrder` بدلًا من `void` يجبرك على تسمية الأنواع الدقيقة وتعريفها، وهذا شيفرة أكثر في اليوم الأول. وفي المقابل، يحمل نظام الأنواع الضمان في كل مكان بعد ذلك، وهذا بالضبط حيث تخفق المتحققات: لا عند الفحص، بل في المسافة بين الفحص والاستخدام.

## ملاحظات التنفيذ

- **اقبل `unknown`، لا `any` أبدًا.** يجبرك `unknown` على التضييق قبل الاستخدام؛ ويدع `any` الوصول غير المفحوص يمر بصمت.
- **استخدم مكتبة مخططات على نطاق واسع.** تتيح لك Zod وValibot وio-ts وEffect Schema التصريح بمخطط مرة واشتقاق المحلل ونوع TypeScript كليهما. تأكد أن نوع مخرج المكتبة هو الدقيق، بما فيه الوسوم.
- **راكم الأخطاء** بدلًا من الرمي عند أولها، حتى يستطيع العملاء إصلاح كل شيء في رحلة واحدة. و[الدالّي التطبيقي](../الدالّي-التطبيقي/) هو الشكل العام لهذا.
- **وحّد أثناء التحليل.** تحويل البريد الإلكتروني إلى أحرف صغيرة أو قص المسافات ينتمي إلى المحلل، حتى تكون كل قيمة لاحقة قياسية.
- **أبقِ تحويلات الوسوم داخل المحللات والبواني الذكية.** قاعدة فحص تعلّم `as Sku` خارج تلك الوحدات تبقي الضمان صادقًا.
- **حلّل المخرجات أيضًا.** الاستجابات من الواجهات البرمجية للأطراف الثالثة مدخلات لك. وتحليلها في [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/) يلتقط تغييرات عقد المصدر عند الحافة.
- **أخفق قبل الآثار الجانبية.** حلّل الطلب كاملًا قبل حجز المخزون أو الخصم من البطاقات، بروح [الفشل السريع](../الفشل-السريع/).

## استخدامات معروفة

- تفك مكتبة `aeson` في Haskell ترميز JSON إلى قيم ذات أنواع عبر نسخ `FromJSON`، وهي الصورة اليومية للنهج في اللغة التي تستخدمها مقالة Alexis King.
- Zod وValibot وEffect Schema مكتبات TypeScript واسعة الاستخدام تُرجع دوال `parse` فيها قيمًا ذات أنواع أو أخطاء مهيكلة.
- مفككات JSON في Elm الطريقة الوحيدة لإدخال JSON إلى برنامج Elm، فكل البيانات الخارجية تُحلل عند الحد بالتصميم.
- يشتق `serde` في Rust مفككات تسلسل تنتج هياكل كاملة الأنواع أو تخفق، والسمة `TryFrom` الطريقة الاصطلاحية لكتابة محللات للأنواع الجديدة.

## أنماط ذات صلة

- [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/): يعرّف الأنواع الدقيقة؛ وهذا النمط كيف تُحوّل البيانات الخام إليها.
- [المُنشئ الذكي](../المُنشئ-الذكي/): محلل لنوع قيمة واحد؛ وتُبنى محللات البنى الأكبر منها.
- [النوع الموسوم](../النوع-الموسوم/): تقنية TypeScript التي تتيح للنوع تذكّر فحص.
- [التحقق من المدخلات](../التحقق-من-المدخلات/): الضابط الأمني؛ والمحلل متحقق يُرجع دليلًا أيضًا.
- [نوع النتيجة](../نوع-النتيجة/): نوع الإرجاع المعتاد للمحلل.
- [مُركِّب المحللات](../مُركِّب-المحللات/): طريقة لبناء محللات كبيرة من صغيرة.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): يحلل نموذج نظام آخر ويترجمه عند الحد.
- [الفشل السريع](../الفشل-السريع/): ارفض المدخل السيئ في أبكر وقت ممكن.

## المراجع وقراءات إضافية

- Alexis King، «Parse, don't validate»، 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Len Sassaman وMeredith L. Patterson وSergey Bratus وAnna Shubina، «The Halting Problems of Network Stack Insecurity»، *;login:* 36(6)، USENIX، 2011. ورقة LangSec عن التعرف على المدخل كاملًا قبل معالجته.
- LangSec: Language-theoretic Security، موقع المشروع. <https://langsec.org/>
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky، «Effective ML Revisited»، Jane Street Tech Blog، 2011. <https://blog.janestreet.com/effective-ml-revisited/>
- توثيق Zod. <https://zod.dev/>
- كتيّب TypeScript، «Narrowing». <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- ويكيبيديا، «Parsing». <https://en.wikipedia.org/wiki/Parsing>
