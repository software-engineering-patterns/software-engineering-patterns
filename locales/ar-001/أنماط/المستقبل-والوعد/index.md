---
title: المستقبل والوعد
slug: المستقبل-والوعد
category: concurrency
kind: pattern
summary: مثّل نتيجة غير موجودة بعد قيمةً عادية تستطيع تمريرها، وتركيبها، وانتظارها، بينما يملؤها جانب كاتب منفصل مرة واحدة بالضبط.
aliases:
  - المستقبل والوعد
  - المستقبل
  - الوعد
  - المؤجَّل
  - المهمة
  - النهائي
  - Future and Promise
  - Future
  - Promise
  - Deferred
  - Task
  - Eventual
tags:
  - asynchrony
  - async-await
  - composition
  - non-blocking
related:
  - جحيم-الاستدعاءات-الراجعة
  - رمز-الإكمال-غير-المتزامن
  - الطلب-والرد-غير-المتزامن
  - حلقة-الأحداث
  - التزامن-المهيكل
  - الكائن-النشط
  - دمج-الطلبات
  - الموناد
---
# المستقبل والوعد

## ملخص

المستقبل عنصر نائب عن قيمة سينتجها حساب متزامن لاحقًا؛ والوعد هو الجانب القابل للكتابة الذي يسلّم تلك القيمة، أو خطأً، مرة واحدة بالضبط. ولأن العنصر النائب قيمة عادية، تستطيع إرجاعه، وتخزينه، وتسليمه لشيفرة أخرى، وتركيبه مع عناصر نائبة أخرى قبل وجود النتيجة. وفي TypeScript، يؤدي `Promise<T>` الدورين كليهما، و[async/await](https://en.wikipedia.org/wiki/Async/await) صيغة مبنية فوقه.

## أسماء أخرى

المستقبل (Future)، والوعد (Promise)، والمؤجَّل (Deferred في jQuery وTwisted)، والمهمة (Task في .NET)، و`CompletableFuture` (Java)، و«النهائي» (eventual في لغة E). تُستخدم الكلمات بلا اتساق. في Java وC++ وScala، *المستقبل* هو جانب القراءة و*الوعد* جانب الكتابة. وفي JavaScript، كائن واحد يُسمى `Promise` هو جانب القراءة، ودالتا `resolve` و`reject` المسلّمتان إلى منفّذه هما جانب الكتابة.

## الغرض

فصل بدء حساب عن استهلاك نتيجته، حتى يستطيع المستدعي مواصلة العمل، وبدء عمليات أخرى بالتوازي، وتركيب النتائج دون تداخل الاستدعاءات الراجعة أو إيقاف خيط أثناء انتظاره.

## المشكلة

تخيّل صفحة دفع تحتاج ثلاثة أشياء قبل أن تُصيَّر: عرض سعر من خدمة التسعير، ومستويات المخزون من خدمة المخزون، وتقدير شحن. يستغرق كل استدعاء نحو 150 ملي ثانية. ومع [الاستدعاءات الراجعة](https://en.wikipedia.org/wiki/Callback_(computer_programming))، الطريقة الطبيعية لكتابته تداخلها: استدعِ التسعير، وفي استدعائه الراجع استدعِ المخزون، وفي ذلك الاستدعاء الراجع استدعِ الشحن. تستغرق الصفحة الآن 450 ملي ثانية بدلًا من 150، لأن لا شيء يعمل بالتوازي. وتُنسخ معالجة الأخطاء إلى كل استدعاء راجع. وحين يطلب مدير المنتج «انتظر الثلاثة كلها، لكن اعرض الصفحة بلا شحن إن أخفق ذلك»، يتحول التداخل إلى آلة حالات مصنوعة يدويًا بعدادات وأعلام. هكذا تنزلق قواعد الشيفرة إلى [جحيم الاستدعاءات الراجعة](../جحيم-الاستدعاءات-الراجعة/).

النهج المعاكس، حجب خيط لكل استدعاء، يُقرأ بشكل جميل لكنه يكلف مكدس خيط لكل طلب جارٍ ولا يوجد إطلاقًا في بيئة تشغيل أحادية الخيط مثل Node.js أو المتصفح.

تقع مشكلة ثانية أهدأ تحت ذلك. افترض أن هذه الخدمات تُبلغ عبر اتصال WebSocket واحد يجري تعدد إرسال للطلبات. تعود الردود على معالج `message` واحد، بأي ترتيب. والشيفرة التي أرسلت «سعّر SKU 42» في مكان ما عميقًا في تدفق الدفع تحتاج ردها *هي*، لا الرد التالي. وبلا مقبض من الدرجة الأولى لـ«الجواب عن هذا الطلب بالذات»، يجب أن يسجّل كل مستدعٍ متابعة في جدول مشترك ما، ويتبعثر منطق المهل والاتصالات المنقطعة عبرهم كلهم.

## السياق والقوى المؤثرة

- **يهيمن الانتظار.** يُقضى معظم الوقت المنقضي في شيفرة الخدمات منتظرًا الشبكة أو القرص، لا حاسبًا.
- **يريد المستدعون تداخل العمل.** ينبغي أن يكون بدء ثلاثة استدعاءات مستقلة دفعة واحدة سهلًا كبدء واحد.
- **يجب أن تسافر الأخطاء مع النتائج.** يجب أن يصل إخفاق في حساب خلفي إلى الشيفرة التي أرادت القيمة، بمكدسها وسياقها، لا أن يتلاشى في سجل.
- **تُنتج النتيجة مرة واحدة.** يصل رد، أو صف قاعدة بيانات، أو سعر محسوب مرة واحدة؛ ومحاولات الكتابة فوقه لاحقًا علل.
- **الشيفرة التي تبدو تسلسلية أسهل قراءةً.** يفكر المطورون بشكل أفضل في «اجلب السعر، ثم افحص المخزون» منه في شبكة استدعاءات راجعة.
- **الوقت ليس مجانيًا.** تحتاج المهل والإلغاء، والتجريد الأساسي لا يوفرهما.
- **قيمة واحدة، لا تيار.** تنتج بعض المصادر قيمًا كثيرة عبر الزمن؛ ولا يلائمها عنصر نائب أحادي الإسناد.

## الحل

قسّم النتيجة إلى قدرتين فوق خلية مشتركة تُكتب مرة واحدة:

- يتيح **المستقبل** (جانب القراءة) لأي حامل له تسجيل ما ينبغي أن يحدث حين تصل القيمة، أو التعليق حتى تصل (`then`، و`await`). ومشاركته على نطاق واسع آمنة، لأن حمله لا يمنح أي قدرة على تغيير النتيجة.
- يتيح **الوعد** (جانب الكتابة، أو المُحلِّل) للمنتج تسوية الخلية مرة واحدة بالضبط، بقيمة أو خطأ. وتُتجاهل أي محاولة لاحقة.

تنتقل الخلية من *معلّقة* إلى *مستوفاة* أو *مرفوضة*، وحين تُسوّى لا تتغير أبدًا. والمتابعات المسجلة قبل التسوية تعمل حين تُسوّى؛ والمسجلة بعدها تعمل فورًا بالنتيجة المخزنة. وتلك القاعدة الواحدة تزيل فئة كاملة من السباقات: لا يهم إن اشترك المستهلك قبل أن ينتهي المنتج أو بعده.

فوق ذلك اللب تقع **المُركِّبات**: حوّل نتيجة (`then`)، أو تعافَ من خطأ (`catch`)، أو انتظر كل عدة مستقبلات (`Promise.all`)، أو خذ أيها يُسوّى أولًا (`Promise.race`)، أو اجمع كل نتيجة دون إخفاق سريع (`Promise.allSettled`). ويجعل التسلسل بـ`then` المستقبلات تتركب كـ[الموناد](../الموناد/)، وهذا بالضبط ما يُفك إليه `async`/`await`.

المشاركون:

- **المنتج**: يبدأ العمل ويحمل المُحلِّل.
- **الوعد (المُحلِّل)**: قدرة الكتابة لمرة واحدة.
- **المستقبل**: المقبض للقراءة فقط المُرجع إلى المستدعين.
- **المستهلك**: ينتظر المستقبل أو يرفق متابعات.
- **المُركِّبات**: دوال تبني مستقبلات جديدة من القائمة.

الفكرة قديمة. استخدم Daniel Friedman وDavid Wise مصطلح «promise» في 1976، ووصف Henry Baker وCarl Hewitt «futures» في 1977، وبناها Robert Halstead في Multilisp في 1985. وقدّم بحث Barbara Liskov وLiuba Shrira في 1988 الوعود المُنمَّطة للاستدعاءات البعيدة اللاتزامنية وأظهر كيف تتيح لبرنامج بث استدعاءات كثيرة دون انتظار كل رد، وهذا لا يزال سبب أهمية النمط في الأنظمة الموزعة.

## البنية

```mermaid
sequenceDiagram
    participant C as Consumer
    participant P as Producer
    participant R as Remote service
    C->>P: call("pricing.quote")
    P->>R: send request (id 7)
    P-->>C: future (pending)
    C->>C: start other calls, keep working
    R-->>P: reply (id 7)
    P->>P: resolver.resolve(value)
    P-->>C: future fulfilled, continuation runs
```

يحصل المستهلك على مستقبل فورًا، قبل أن تفعل الخدمة البعيدة أي شيء. ويستطيع بدء عمل أكثر أو تمرير المستقبل. وحين يصل الرد بالمعرّف المطابق، يبحث المنتج عن المُحلِّل لذلك المعرّف ويسوّيه، وتعمل متابعة المستهلك في الدورة التالية لـ[حلقة الأحداث](../حلقة-الأحداث/). والمعرّف المستخدم لإيجاد المُحلِّل الصحيح هو [رمز الإكمال غير المتزامن](../رمز-الإكمال-غير-المتزامن/).

## مثال

يجري عميل RPC هذا تعدد إرسال للاستدعاءات عبر WebSocket واحد. ينشئ كل استدعاء وعدًا بـ`Promise.withResolvers` (ES2024)، ويحفظ جانب الكتابة تحت معرّف طلب جديد، ويُرجع جانب القراءة. ويسوّي معالج الرسائل أي وعد يخصه الرد. وترفض المهل وفقدان الاتصال المستقبلات المعلقة، فلا ينتظر مستدعٍ إلى الأبد.

```typescript
type RpcResponse =
  | { id: string; ok: true; result: unknown }
  | { id: string; ok: false; error: string };

export class RpcTimeoutError extends Error {
  constructor(public readonly method: string, public readonly timeoutMs: number) {
    super(`RPC ${method} timed out after ${timeoutMs} ms`);
    this.name = "RpcTimeoutError";
  }
}

interface PendingCall {
  resolve: (value: unknown) => void;
  reject: (reason: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class RpcClient {
  private readonly pending = new Map<string, PendingCall>();

  constructor(private readonly socket: WebSocket) {
    socket.addEventListener("message", (event) => this.onMessage(String(event.data)));
    socket.addEventListener("close", () => this.failAll(new Error("connection closed")));
  }

  call<T>(method: string, params: unknown, timeoutMs = 2_000): Promise<T> {
    const id = crypto.randomUUID();
    const { promise, resolve, reject } = Promise.withResolvers<unknown>();
    const timer = setTimeout(() => {
      this.pending.delete(id);
      reject(new RpcTimeoutError(method, timeoutMs));
    }, timeoutMs);
    this.pending.set(id, { resolve, reject, timer });
    this.socket.send(JSON.stringify({ id, method, params }));
    return promise as Promise<T>; // the caller only ever sees the read side
  }

  private onMessage(raw: string): void {
    const message = JSON.parse(raw) as RpcResponse;
    const entry = this.pending.get(message.id);
    if (!entry) return; // a late reply after a timeout: nobody is waiting
    this.pending.delete(message.id);
    clearTimeout(entry.timer);
    if (message.ok) entry.resolve(message.result);
    else entry.reject(new Error(message.error));
  }

  private failAll(reason: Error): void {
    for (const [id, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.reject(reason);
      this.pending.delete(id);
    }
  }
}
```

تبدأ شيفرة الدفع الاستدعاءات الثلاثة قبل انتظار أيٍّ منها. السعر والمخزون إلزاميان، فتخفق سريعًا إن أخفق أيٌّ منهما. والشحن اختياري، فتُجمع نتيجته بـ`allSettled`، ويُرفق ذلك المعالج فورًا حتى لا يظهر إخفاق الشحن أبدًا رفضًا غير معالج بينما الشيفرة لا تزال تنتظر الاثنين الآخرين.

```typescript
interface PriceQuote { sku: string; unitPriceCents: number }
interface Availability { sku: string; inStock: number }
interface ShippingEstimate { carrier: string; days: number; costCents: number }

interface CheckoutSummary {
  sku: string;
  quantity: number;
  available: boolean;
  subtotalCents: number;
  shipping: ShippingEstimate | null;
}

async function buildCheckoutSummary(
  rpc: RpcClient,
  sku: string,
  quantity: number,
  postalCode: string,
): Promise<CheckoutSummary> {
  // Start everything first: each call returns a pending future immediately.
  const priceF = rpc.call<PriceQuote>("pricing.quote", { sku, quantity });
  const stockF = rpc.call<Availability>("inventory.check", { sku });
  const shippingF = Promise.allSettled([
    rpc.call<ShippingEstimate>("shipping.estimate", { sku, quantity, postalCode }, 800),
  ]);

  const [price, stock] = await Promise.all([priceF, stockF]);
  const [shipping] = await shippingF;

  return {
    sku,
    quantity,
    available: stock.inStock >= quantity,
    subtotalCents: price.unitPriceCents * quantity,
    shipping: shipping.status === "fulfilled" ? shipping.value : null,
  };
}
```

أشيع خطأ مع المستقبلات انتظار كل استدعاء لحظة إجرائه، ما يعيد العمل المتوازي بهدوء إلى عمل تسلسلي:

```typescript
// Sequential by accident: inventory is not asked until pricing has answered.
const price = await rpc.call<PriceQuote>("pricing.quote", { sku, quantity });
const stock = await rpc.call<Availability>("inventory.check", { sku });
```

ولأن المستقبل قيمة، تستطيع أيضًا تخزينه مؤقتًا. تخزين المستقبل الجاري، بدلًا من النتيجة النهائية، يعني أن عشرة طلبات متزامنة لـSKU نفسه تتشارك استدعاء شبكة واحدًا. وهذا لب [دمج الطلبات](../دمج-الطلبات/):

```typescript
const inFlight = new Map<string, Promise<PriceQuote>>();

function quoteOnce(rpc: RpcClient, sku: string): Promise<PriceQuote> {
  let future = inFlight.get(sku);
  if (!future) {
    future = rpc
      .call<PriceQuote>("pricing.quote", { sku, quantity: 1 })
      .finally(() => inFlight.delete(sku));
    inFlight.set(sku, future);
  }
  return future;
}
```

## متى تستخدمه

- حين تستدعي خدمات بعيدة، أو قواعد بيانات، أو أنظمة ملفات وتريد تداخل الانتظارات بدلًا من تسلسلها.
- حين تحتاج تركيب عدة نتائج لاتزامنية: كلها، أو أولها، أو كل نتيجة بغض النظر عن الإخفاق.
- حين تصل الردود على قناة مشتركة ويجب توجيهها عائدةً إلى المستدعي الذي سأل، كما في RPC عبر WebSockets، أو طوابير الرسائل، أو خيوط العمال.
- حين تسلّم العمل إلى خيط آخر، أو عامل، أو [الكائن النشط](../الكائن-النشط/) وتريد مقبضًا لجوابه النهائي.
- حين تريد إزالة تكرار الطلبات المتزامنة للمفتاح نفسه بمشاركة نتيجة جارية واحدة.
- حين تكون على بيئة تشغيل أحادية الخيط حيث الحجب ليس خيارًا إطلاقًا.

## متى لا تستخدمه

- حين تنتج العملية قيمًا كثيرة عبر الزمن (نبضات الأسعار، وأسطر السجل، وصفوف الاستعلام في صفحات). استخدم مكررًا لاتزامنيًا، أو تيارًا، أو قابلًا للرصد بدلًا من مستقبل لكل عنصر.
- حين يكون العمل سريعًا، وتزامنيًا، ومقيدًا بالمعالج. فتغليفه في وعد يضيف قفزة مهمة دقيقة ولا توازي.
- حين تحتاج الإلغاء عملية من الدرجة الأولى. فالمستقبل العادي لا يستطيع إيقاف العمل خلفه؛ اقرنه بـ`AbortSignal` أو نطاق من [التزامن المهيكل](../التزامن-المهيكل/)، أو اختر مكتبة مهامها قابلة للإلغاء.
- حين يجب ألا ينتظر المستدعي إطلاقًا ولا يهتم بالنتيجة. فالإطلاق والنسيان عبر طابور يقول ذلك بصدق أكثر من مستقبل لا يقرؤه أحد.
- حين يكون «لاحقًا» على بعد دقائق أو ساعات ويجب أن ينجو من إعادة تشغيل. فالمستقبلات في الذاكرة تموت مع العملية؛ استخدم [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/) بنقطة نهاية للحالة أو سير عمل متين.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| بدء العمل المتوازي وتركيبه قصير ومقروء | سهل تسلسل العمل عرضًا بـ`await` مبكر |
| تنتشر الأخطاء على طول السلسلة كالاستثناءات | تحوّل المستقبلات المنسية الإخفاقات إلى رفضات غير معالجة أو خسائر صامتة |
| تزيل دلالات الكتابة لمرة واحدة سباقات الاشتراك قبل أو بعد | لا إلغاء مدمج؛ يستمر العمل المتروك في العمل |
| المستقبلات قيم: قابلة للتخزين المؤقت، والحفظ، والتمرير | يخفي كلفة ما يعمل خلفه؛ قد يكون `await` رخيص المظهر رحلة شبكة ذهابًا وإيابًا |
| يجعل `async`/`await` الشيفرة اللاتزامنية تُقرأ كالتسلسلية | تلوين الدوال: حين تُرجع دالة مستقبلًا، يجب عادةً أن يفعل مستدعوها أيضًا |

التوتر المحوري بين الراحة والوضوح. تجعل المستقبلات التزامن يبدو كشيفرة تسلسلية عادية، وهذه هديتها العظيمة، وذلك السلاسة نفسها تخفي أين تحدث الانتظارات، وأي عمل يعمل بالتوازي، وما يحدث للعمل الذي لم يعد أحد ينتظره. احتفظ بالهدية واستعد الوضوح ببدء الاستدعاءات المستقلة معًا عن قصد، وبإعطاء كل مستقبل مالكًا ينتظره أو يتجاهله صراحةً، وبإرفاق مهلة أو إشارة إلغاء بكل ما يعبر شبكة.

## ملاحظات التنفيذ

- **متلهف مقابل كسول.** تبدأ وعود JavaScript و`CompletableFuture` في Java العمل حين تُنشأ. ومستقبلات Rust ومكتبات تأثيرات كثيرة كسولة ولا تفعل شيئًا حتى تُستطلع أو تُشغّل. اعرف أيهما لديك قبل أن تبني قائمة منها «لوقت لاحق».
- **لا تدع رفضًا يمر دون رصد أبدًا.** ينهي Node.js العملية عند رفض غير معالج افتراضيًا. أرفق المعالجات فور إنشاء مستقبل تخطط لانتظاره لاحقًا، كما يفعل استدعاء `allSettled` أعلاه.
- **سوِّ مرة واحدة بالضبط.** إن كتبت منطق مُحلِّل خاصًا بك، احرس من التسوية المزدوجة؛ فالوعد المدمج يتجاهلها بصمت، ما قد يخفي علة يظن فيها مساران للشيفرة كلاهما أنهما يملكان النتيجة.
- **المهل مكانها موقع الاستدعاء.** غلّف الاستدعاءات البعيدة بموعد نهائي (`AbortSignal.timeout` لـ`fetch`) وانظر [نشر المواعيد النهائية](../نشر-المواعيد-النهائية/) لتمرير الميزانية المتبقية للأسفل.
- **نظّف في كل مسار.** في المثال، تحذف المهلة المدخل المعلق ويمسح الرد المؤقت. فالمدخلات المتسربة في جدول ارتباط تسرب ذاكرة بطيء.
- **أنابيب الوعود.** أتاح Liskov وShrira، ولاحقًا لغة E وCap'n Proto، لمستدعٍ إرسال استدعاء إلى نتيجة استدعاء لم يعد بعد، موفرين رحلات ذهاب وإياب. ولا تفعل وعود JavaScript العادية هذا عبر الشبكة.
- **الاختبار.** احقن وسيلة النقل وساعة زائفة حتى تستطيع الاختبارات تسوية المستقبلات بأي ترتيب وتقديم الوقت لإطلاق المهل دون نوم.

## استخدامات معروفة

- `Promise` في JavaScript (موحد في ECMAScript 2015، مبني على مواصفة Promises/A+ المجتمعية) و`async`/`await` (ECMAScript 2017).
- `Future` في Java (Java 5) و`CompletableFuture` (Java 8)، الذي يفصل الإتمام عن الاستهلاك.
- `Task<T>` في .NET مع `TaskCompletionSource<T>` جانبًا للكتابة، والنمط اللاتزامني القائم على المهام المبني عليهما.
- `std::future` و`std::promise` في C++ (C++11).
- `Future` و`Promise` في المكتبة القياسية لـScala.
- `asyncio.Future` و`concurrent.futures.Future` في Python.
- سمة `Future` في Rust، المتغير الكسول القائم على الاستطلاع خلف `async fn`.

## أنماط ذات صلة

- [جحيم الاستدعاءات الراجعة](../جحيم-الاستدعاءات-الراجعة/): النمط المضاد الذي اختُرعت المستقبلات إلى حد كبير للهروب منه.
- [رمز الإكمال غير المتزامن](../رمز-الإكمال-غير-المتزامن/): المعرّف الذي يوجّه ردًا إلى المُحلِّل الصحيح، كمعرّفات الطلبات في المثال.
- [الطلب والرد غير المتزامن](../الطلب-والرد-غير-المتزامن/): الفكرة نفسها عبر حدود الخدمات والمدد الطويلة، بمورد حالة متين بدلًا من خلية في الذاكرة.
- [حلقة الأحداث](../حلقة-الأحداث/): المجدول الذي يشغّل متابعات الوعود في JavaScript.
- [الكائن النشط](../الكائن-النشط/): يُرجع مستقبلات لاستدعاءات الطرق المنفذة على خيطه.
- [التزامن المهيكل](../التزامن-المهيكل/): يعطي المستقبلات مالكين ونطاقات فلا يُترك أيٌّ منها أو يبقى عاملًا.
- [دمج الطلبات](../دمج-الطلبات/): يشارك مستقبلًا جاريًا واحدًا بين مستدعين كثيرين.
- [الموناد](../الموناد/): البنية الجبرية خلف تسلسل `then`.
- [نموذج الممثلين](../نموذج-الممثلين/): كثيرًا ما تجيب الممثلات عن طلب بإكمال مستقبل يحمله السائل.

## المراجع وقراءات إضافية

- Barbara Liskov وLiuba Shrira، «Promises: Linguistic Support for Efficient Asynchronous Procedure Calls in Distributed Systems»، Proceedings of the ACM SIGPLAN Conference on Programming Language Design and Implementation (PLDI)، 1988. <https://doi.org/10.1145/53990.54016>
- Henry G. Baker Jr. وCarl Hewitt، «The Incremental Garbage Collection of Processes»، Proceedings of the Symposium on Artificial Intelligence and Programming Languages، ACM، 1977.
- Daniel P. Friedman وDavid S. Wise، «The Impact of Applicative Programming on Multiprocessing»، International Conference on Parallel Processing، 1976.
- Robert H. Halstead Jr.، «Multilisp: A Language for Concurrent Symbolic Computation»، ACM Transactions on Programming Languages and Systems، 1985.
- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006.
- مواصفة Promises/A+. <https://promisesaplus.com/>
- MDN Web Docs، «Promise». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise>
- Microsoft، «Task-based asynchronous pattern (TAP) in .NET». <https://learn.microsoft.com/en-us/dotnet/standard/asynchronous-programming-patterns/task-based-asynchronous-pattern-tap>
- ويكيبيديا، «Futures and promises». <https://en.wikipedia.org/wiki/Futures_and_promises>
