---
title: جحيم الاستدعاءات الراجعة
slug: جحيم-الاستدعاءات-الراجعة
category: anti-patterns
kind: anti-pattern
summary: تُسلسل الخطوات غير المتزامنة بتداخل استدعاءات راجعة داخل استدعاءات راجعة، فينجرف تدفق التحكم، ومعالجة الأخطاء، وشكل الكود باطراد إلى اليمين وخارج المتناول.
aliases:
  - جحيم الاستدعاءات الراجعة
  - هرم الهلاك
  - هرم الاستدعاءات الراجعة
  - Callback Hell
  - Pyramid of doom
  - Callback pyramid
tags:
  - asynchronous-programming
  - javascript
  - error-handling
  - readability
  - concurrency
related:
  - المستقبل-والوعد
  - أسلوب-تمرير-الاستمرارية
  - شيفرة-السهم
  - شيفرة-السباغيتي
  - إخفاء-الأخطاء
  - حلقة-الأحداث
  - التزامن-المهيكل
---
# جحيم الاستدعاءات الراجعة

## ملخص

جحيم الاستدعاءات الراجعة هو ما يبدو عليه الكود غير المتزامن حين تُكتب كل خطوة تعتمد على سابقتها دالةً تُمرَّر إلى تلك الخطوة السابقة. تضيف كل خطوة جديدة مستوى من التداخل، وتتكرر فحوص الأخطاء في كل مستوى، ويشكّل الكود هرمًا جانبيًا صعب القراءة، وصعب التغيير، وسهل الخطأ. وكان الألم المميز لـ[Node.js](https://en.wikipedia.org/wiki/Node.js) المبكر وJavaScript في المتصفح، وما زال يظهر حيثما تبلّغ واجهة برمجية عن الاكتمال عبر [استدعاء راجع](https://en.wikipedia.org/wiki/Callback_(computer_programming)) فقط.

## أسماء أخرى

هرم الهلاك (Pyramid of doom)، من الشكل المثلثي الذي يصنعه الإزاحة (لدى Wikipedia مقال عن [هرم الهلاك](https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming))، يغطي أيضًا الشروط المتداخلة بعمق). وهرم الاستدعاءات الراجعة (Callback pyramid). وقد نشر موقع Max Ogden callbackhell.com الاسم في مجتمع JavaScript وقدّم نصائح عملية للهروب منه قبل أن تصبح الوعود جزءًا من اللغة.

## الأعراض

- **إزاحة تزحف إلى اليمين.** المسار السعيد بعمق خمسة أو ستة مستويات، والأسطر الختامية درج من `});`.
- **فحوص أخطاء متكررة.** يبدأ كل استدعاء راجع بـ`if (err) return callback(err);`، وأحدها مفقود.
- **متغيرات مرفوعة إلى الخارج لمشاركة النتائج.** لأن خطوة تحتاج قيمة من مستويين إلى الأعلى، يعلن الكود `let order;` في الأعلى ويسندها من داخل استدعاء راجع.
- **استدعاءات متتالية كان يمكن أن تكون متوازية.** تعمل عمليات بحث مستقلة واحدة تلو الأخرى لأن التداخل أداة التركيب الوحيدة في الأفق.
- **استدعاءات راجعة تُستدعى مرتين أو لا تُستدعى أبدًا.** `return` مبكر مفقود بعد خطأ، فيعمل مسارا الخطأ والنجاح كلاهما؛ أو ينسى فرع الاستدعاء الراجع إطلاقًا ويعلق الطلب.
- **استثناءات تهرب.** `throw` داخل استدعاء راجع لا يلتقطه `try` حول الاستدعاء الخارجي، لأن الاستدعاء الخارجي عاد أصلًا.
- **تتبعات مكدس صعبة التتبع.** تظهر الأخطاء بتتبعات تبدأ في حلقة الأحداث، لا في الكود الذي بدأ العملية.

## الأسباب

- **واجهات برمجية بالاستدعاءات الراجعة فقط.** كانت وحدات Node.js الجوهرية الأقدم ومكتبات كثيرة تبلّغ عن الاكتمال باستدعاءات راجعة تبدأ بالخطأ، `(err, result) => void`. وهذا الأسلوب شكل من [أسلوب تمرير الاستمرارية](../أسلوب-تمرير-الاستمرارية/)، ودون مساعدة يتداخل بطبيعة تكوينه.
- **كتابة الكود غير المتزامن بالترتيب الذي تفكر به.** «حمّل الطلب، ثم احجز المخزون، ثم اخصم، ثم راسل بالبريد» تُترجم طبيعيًا إلى دوال مجهولة متداخلة.
- **دوال مجهولة في كل مكان.** الإغلاقات المضمنة تجعل كل خطوة مستحيلة التسمية، أو الاختبار، أو إعادة الاستخدام وحدها.
- **لا مفردات مشتركة للتركيب.** دون [المستقبل والوعد](../المستقبل-والوعد/)، لا توجد قيمة تمثل «نتيجة ستصل لاحقًا»، فلا تستطيع تمريرها، أو جمعها، أو إعادتها.
- **نمو تدريجي.** يضيف كل متطلب جديد («اكتب أيضًا سجل تدقيق») مستوى آخر، ولا يبدو أي تغيير منفرد هو الذي جعله غير مقروء.

## العواقب

- **معالجة الأخطاء غير موثوقة.** يجب أن يتذكر كل مستوى تمرير الأخطاء. وفحص واحد مفقود يحوّل إخفاق قاعدة بيانات إلى تعليق صامت أو انهيار بلا سياق، وكثيرًا ما ينزلق إلى [إخفاء الأخطاء](../إخفاء-الأخطاء/).
- **تدفق التحكم صعب التفكير فيه.** الحلقات، وإعادات المحاولة، ومهل الانتظار، والخروج المبكر صعبة التعبير، فكثيرًا ما تكون خاطئة أو غائبة.
- **إعادة الهيكلة خطرة.** نقل خطوة يعني نقل إغلاق وكل ما يلتقطه من النطاقات الخارجية.
- **الاختبار خشن.** لا يمكن اختبار الخطوات المدفونة داخل الإغلاقات وحدها، فتقود الاختبارات السلسلة كلها.
- **يُترك الأداء على الطاولة.** العمل الذي كان يمكن أن يعمل بالتزامن يعمل بالتسلسل لأن التوازي بالاستدعاءات الراجعة الخام يتطلب عدادات مكتوبة يدويًا.
- **الإلغاء شبه مستحيل.** لا يوجد مقبض للإلغاء، فطلب تخلى عنه العميل يستمر في خصم البطاقات وإرسال رسائل البريد.

## مثال

معالج تنفيذ طلبات في Node.js، مكتوب مقابل عملاء وصول إلى البيانات، ودفع، وبريد بأسلوب الاستدعاءات الراجعة.

```typescript
type Callback<T> = (err: Error | null, result?: T) => void;

interface Order { id: string; customerId: string; items: { sku: string; qty: number }[]; totalCents: number }
interface Customer { id: string; email: string; defaultCardToken: string }

declare const ordersDb: { load(id: string, cb: Callback<Order>): void; markPaid(id: string, chargeId: string, cb: Callback<void>): void };
declare const customersDb: { load(id: string, cb: Callback<Customer>): void };
declare const inventory: { reserve(items: Order["items"], cb: Callback<string>): void; release(reservationId: string, cb: Callback<void>): void };
declare const payments: { charge(token: string, cents: number, cb: Callback<{ chargeId: string }>): void };
declare const mailer: { send(to: string, subject: string, cb: Callback<void>): void };

export function fulfillOrder(orderId: string, done: Callback<string>): void {
  ordersDb.load(orderId, (err, order) => {
    if (err || !order) return done(err ?? new Error("order not found"));
    customersDb.load(order.customerId, (err, customer) => {
      if (err || !customer) return done(err ?? new Error("customer not found"));
      inventory.reserve(order.items, (err, reservationId) => {
        if (err || !reservationId) return done(err ?? new Error("reservation failed"));
        payments.charge(customer.defaultCardToken, order.totalCents, (err, charge) => {
          if (err || !charge) {
            inventory.release(reservationId, () => {
              // Release error ignored; original error reported.
              done(err ?? new Error("charge failed"));
            });
            return;
          }
          ordersDb.markPaid(order.id, charge.chargeId, (err) => {
            if (err) return done(err);
            mailer.send(customer.email, "Your order is confirmed", (err) => {
              if (err) console.warn("email failed", err); // keep going
              done(null, charge.chargeId);
            });
          });
        });
      });
    });
  });
}
```

لاحظ ما تكلفه قراءة هذا وتغييره. لم يكن ممكنًا أن يكون تحميل الطلب والعميل متوازيين حتى لو كانا مستقلين، لأن معرّف العميل يأتي من الطلب، لكن منطق التحرير عند الإخفاق يجب أن يُنسج في مستوى محدد واحد. وإن رمت `markPaid` بشكل متزامن بدلًا من الاستدعاء الراجع بخطأ، يهرب الاستثناء إلى حلقة الأحداث ويُسقط العملية. وإضافة مهلة حول استدعاء الدفع تعني لف مستوى واحد بمحاسبة مؤقت والتأكد من أن `done` لا تُطلق مرتين.

## الحل بعد إعادة الهيكلة

العلاج تمثيل «نتيجة تصل لاحقًا» قيمةً، ثم تركيب تلك القيم بتدفق تحكم عادي. وفي JavaScript وTypeScript تلك القيمة هي [Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise) (الوعد)، ويأتي تدفق التحكم العادي من [async/await](https://en.wikipedia.org/wiki/Async/await) (المقيّس في ECMAScript 2017).

حوّل أولًا الواجهات البرمجية بالاستدعاءات الراجعة مرة واحدة، عند الحافة. تفعل `util.promisify` في Node هذا للاستدعاءات الراجعة التي تبدأ بالخطأ؛ ولكودك الخاص، يكفي محوّل صغير.

```typescript
import { promisify } from "node:util";

const loadOrder = promisify(ordersDb.load).bind(ordersDb) as (id: string) => Promise<Order>;
const loadCustomer = promisify(customersDb.load).bind(customersDb) as (id: string) => Promise<Customer>;
const reserve = promisify(inventory.reserve).bind(inventory) as (items: Order["items"]) => Promise<string>;
const release = promisify(inventory.release).bind(inventory) as (id: string) => Promise<void>;
const charge = promisify(payments.charge).bind(payments) as (token: string, cents: number) => Promise<{ chargeId: string }>;
const markPaid = promisify(ordersDb.markPaid).bind(ordersDb) as (id: string, chargeId: string) => Promise<void>;
const sendMail = promisify(mailer.send).bind(mailer) as (to: string, subject: string) => Promise<void>;

export async function fulfillOrder(orderId: string, signal?: AbortSignal): Promise<string> {
  const order = await loadOrder(orderId);
  const customer = await loadCustomer(order.customerId);
  signal?.throwIfAborted();

  const reservationId = await reserve(order.items);
  let chargeId: string;
  try {
    ({ chargeId } = await charge(customer.defaultCardToken, order.totalCents));
  } catch (err) {
    await release(reservationId).catch((releaseErr) =>
      console.error("release failed after charge failure", { reservationId, releaseErr }));
    throw new Error(`charge failed for order ${order.id}`, { cause: err });
  }

  await markPaid(order.id, chargeId);
  // Confirmation email is best-effort, and the decision is explicit.
  await sendMail(customer.email, "Your order is confirmed").catch((mailErr) =>
    console.warn("confirmation email failed", { orderId, mailErr }));
  return chargeId;
}

// Usage from an HTTP handler, with cancellation tied to the request.
export async function handleFulfill(orderId: string, request: { signal: AbortSignal }) {
  const chargeId = await fulfillOrder(orderId, request.signal);
  return { status: 200, body: { chargeId } };
}
```

تُقرأ الدالة الآن من الأعلى إلى الأسفل. ويغطي `try`/`catch` واحد الرميات المتزامنة والرفضات غير المتزامنة كليهما. والتعويض عند إخفاق الدفع صريح ومحلي. وتتسلسل أسباب الأخطاء بخيار `cause` من ES2022، فتُظهر السجلات ما الذي حدث خطأً فعلًا. وينتقل الإلغاء بوصفه [AbortSignal](https://developer.mozilla.org/en-US/docs/Web/API/AbortController).

حين تكون الخطوات مستقلة فعلًا، لنقل تحميل حالة ولاء العميل وأسعار الشحن الحالية، شغّلها معًا بـ`Promise.all` بدلًا من التداخل أو الانتظار واحدة تلو الأخرى.

الوعود و`await` الإصلاح الأشيع، لكن ليس الوحيد. يوصي callbackhell.com بثلاث تقنيات تعمل حتى دون وعود، وتستحق الاحتفاظ بها: سمِّ دوالك، وأبقها ضحلة، وانقلها إلى المستوى الأعلى أو إلى وحداتها الخاصة. ولتيارات الأحداث بدلًا من النتائج المفردة، [المراقب](../المراقب/) أو مكرِّر غير متزامن (`for await`) أنسب من سلسلة وعود.

### ترحيل قاعدة كود قائمة

نادرًا ما تتمكن من إعادة كتابة كل استدعاء راجع دفعة واحدة، ولا تحتاج إلى ذلك. ترتيب عمل عملي:

1. **لُفّ عند الحد.** أنشئ نسخًا تعيد وعودًا من كل واجهة برمجية بالاستدعاءات الراجعة في وحدة واحدة، كما في الأعلى، واترك الأصلية وشأنها. ويستخدم الكود الجديد الأغلفة فقط.
2. **حوّل من الأوراق إلى الداخل.** ابدأ بالاستدعاءات الراجعة الأعمق، التي لا معتمدين عليها، وحوّل كل دالة محيطة إلى دالة `async` حالما يعيد كل ما تستدعيه وعدًا.
3. **احتفظ بواجهة استدعاءات راجعة للمستدعين القدامى.** تحوّل `util.callbackify` في Node دالة `async` مجددًا إلى دالة تبدأ بالخطأ، فيستمر المستدعون القائمون في العمل بينما ترحّلهم.
4. **شغّل أدوات الفحص.** القواعد التي ترفع راية على الوعود العائمة (غير المنتظرة) والوعود الممررة حيث يُتوقع استدعاء راجع تلتقط معظم الأخطاء التي تُدخلها عمليات الترحيل. وفي TypeScript، `no-floating-promises` و`no-misused-promises` من typescript-eslint الزوج المعتاد.
5. **اختبر مسارات الإخفاق أولًا.** كانت معالجة الأخطاء في الكود الأصلي الجزء الأهش، فاكتب اختبارات تجعل كل تبعية تفشل وتتحقق من أن التعويض يعمل وأن الخطأ يظهر بسببه.

انتبه لتغيير سلوك واحد: قد تكون واجهة برمجية بالاستدعاءات الراجعة استدعت بشكل متزامن في بعض الفروع وغير متزامن في أخرى (يُسمى أحيانًا «إطلاق Zalgo»). وبعد الترحيل، تعمل كل استمرارية بشكل غير متزامن، وهو أكثر قابلية للتوقع لكنه قد يعيد ترتيب آثار جانبية اعتمد عليها الكود القديم بالصدفة.

قد تعيد سلسلة وعود إنشاء الهرم إن كان كل `.then` يُدخل التالي في داخله بدلًا من إعادته. أعد الوعود من معالجات `.then`، أو استخدم `await` ببساطة.

## متى تستخدمه

الاستدعاءات الراجعة نفسها لا بأس بها؛ والجحيم هو التداخل. والاستدعاءات الراجعة المتداخلة خيار معقول في بضعة مواقف ضيقة:

- **بعمق مستوى أو مستويين.** استدعاء راجع واحد لمستمع حدث أو معالج اكتمال بخطوة واحدة واضح ولا يحتاج إعادة هيكلة.
- **معالجات أحداث تُطلق مرات كثيرة.** `server.on("request", ...)` ومستمعو DOM استدعاءات راجعة بطبيعتها؛ والوعد لا يُحَل إلا مرة واحدة.
- **كود ساخن منخفض المستوى حيث يهم التخصيص.** تحتفظ بعض المكتبات بداخليات قائمة على الاستدعاءات الراجعة لتجنب تخصيص وعد لكل استدعاء، مع كشف واجهة وعود فوقها.
- **بيئات بلا وعود.** بيئات التشغيل القديمة جدًا أو محركات JavaScript المضمنة المقيدة قد تترك الاستدعاءات الراجعة الأداة الوحيدة، وفي هذه الحالة الدوال المسماة المسطحة هي التخفيف.

## متى لا تستخدمه

- **حين تشكّل الخطوات تسلسلًا بحالة مشتركة.** هذا بالضبط ما تعبّر عنه دوال `async` مباشرة.
- **حين تحتاج انتشار أخطاء موثوقًا.** فحوص `if (err)` اليدوية في كل مستوى ستفوّت واحدًا في النهاية.
- **حين ينبغي أن تعمل العمليات المستقلة بالتزامن.** `Promise.all` و`Promise.allSettled` أوضح وأصعب خطأً من العدادات.
- **حين تحتاج مهل انتظار، أو إعادات محاولة، أو إلغاء.** هذه تتركب طبيعيًا مع الوعود و`AbortSignal`، وبألم مع الاستدعاءات الراجعة المتداخلة.
- **في كود جديد على بيئة تشغيل حديثة.** كل بيئة تشغيل JavaScript سائدة ومعظم المكتبات تقدم الآن واجهات قائمة على الوعود، مثل `node:fs/promises`.

## أنماط ذات صلة

- [المستقبل والوعد](../المستقبل-والوعد/): التجريد الذي يحوّل نتيجة معلقة إلى قيمة؛ العلاج الرئيسي.
- [أسلوب تمرير الاستمرارية](../أسلوب-تمرير-الاستمرارية/): أسلوب البرمجة الذي تنفذه الاستدعاءات الراجعة؛ وجحيم الاستدعاءات الراجعة هو CPS مكتوبًا يدويًا دون أدوات.
- [شيفرة السهم](../شيفرة-السهم/): الانجراف نفسه إلى اليمين الذي تسببه الشروط المتداخلة بدلًا من الاستدعاءات الراجعة المتداخلة.
- [شيفرة السباغيتي](../شيفرة-السباغيتي/): العائلة الأوسع لتدفق التحكم المتشابك.
- [إخفاء الأخطاء](../إخفاء-الأخطاء/): عاقبة متكررة، حين يُسقط `if (err)` منسي إخفاقًا بصمت.
- [حلقة الأحداث](../حلقة-الأحداث/): نموذج بيئة التشغيل الذي يجعل الاستدعاءات الراجعة ضرورية أصلًا.
- [التزامن المهيكل](../التزامن-المهيكل/): انضباط أكثر صرامة يربط عمر المهام المتزامنة بنطاق معجمي.

## المراجع وقراءات إضافية

- Max Ogden والمساهمون، «Callback Hell». <http://callbackhell.com/>
- Wikipedia، «Pyramid of doom (programming)». <https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming)>
- Wikipedia، «Callback (computer programming)». <https://en.wikipedia.org/wiki/Callback_(computer_programming)>
- Wikipedia، «Futures and promises». <https://en.wikipedia.org/wiki/Futures_and_promises>
- MDN Web Docs، «Promise». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise>
- MDN Web Docs، «async function». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function>
- توثيق Node.js، «JavaScript Asynchronous Programming and Callbacks». <https://nodejs.org/en/learn/asynchronous-work/javascript-asynchronous-programming-and-callbacks>
- توثيق Node.js، «util.promisify» في وحدة Util. <https://nodejs.org/api/util.html>
- Kyle Simpson، *You Don't Know JS: Async & Performance*، O'Reilly، 2015. يشرح لماذا تفقد الاستدعاءات الراجعة الثقة والمقروئية وكيف تستعيدهما الوعود.
