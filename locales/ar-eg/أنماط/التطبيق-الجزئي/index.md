---
title: التطبيق الجزئي
slug: التطبيق-الجزئي
category: functional
kind: pattern
summary: ثبّت بعض وسائط دالة الآن واحصل على دالة جديدة لا تأخذ إلا الوسائط المتبقية.
aliases:
  - التطبيق الجزئي
  - ربط الوسائط
  - تخصيص الدوال
  - Partial Application
  - Argument binding
  - Function specialization
tags:
  - functional-programming
  - arity
  - specialization
  - reuse
related:
  - الكاري
  - الإغلاق
  - الدالة-عالية-الرتبة
  - تركيب-الدوال
  - حقن-التبعيات
  - قائمة-المعاملات-الطويلة
  - إضافة-معاملات-إلى-الدالة
---
# التطبيق الجزئي

## ملخص

يأخذ التطبيق الجزئي دالة وبعض وسائطها ويُرجع دالة جديدة تنتظر الباقي. فـ`notify(channel, template, customer, data)` مع تثبيت القناة والقالب تصبح `emailOrderShipped(customer, data)`. والدالة الجديدة نسخة متخصصة من العامة، تحمل وسائطها المثبتة معها، فيكف المستدعون عن تكرارها ويوثّق اسم التخصيص غرضه.

## أسماء أخرى

ربط الوسائط (argument binding، نسبةً إلى `Function.prototype.bind` في JavaScript و`std::bind` في C++)، وتخصيص الدوال (function specialization).

## الغرض

اشتقاق دوال محددة جاهزة للاستخدام من دوال عامة بتوفير الوسائط المعروفة مبكرًا، حتى لا تمرر مواضع الاستدعاء إلا ما يتغير فعلًا ويمكن تسليم السلوك المتخصص لشيفرة لا تعرف شيئًا عن الوسائط المثبتة.

## المشكلة

لدى منصة تجارة إلكترونية دالة إشعار عامة واحدة. إنها مختبرة جيدًا وتعالج الإعادات، والقوالب، وسجلات التدقيق لكل قناة:

```typescript
async function notify(
  channel: Channel,
  template: TemplateId,
  customer: Customer,
  vars: Record<string, string>,
): Promise<DeliveryReceipt> { /* ... */ }
```

وعبر قاعدة الشيفرة تُستدعى هكذا، مرارًا وتكرارًا:

```typescript
await notify(emailChannel, "order-shipped", customer, { orderId, trackingUrl });
await notify(emailChannel, "order-shipped", giftRecipient, { orderId, trackingUrl });
await notify(smsChannel, "delivery-window", customer, { window });
```

يقرر حدث العمل الوسيطين الأولين، لا موضع الاستدعاء، ومع ذلك يكررهما كل مستدعٍ. وحين أعاد التسويق تسمية القالب إلى `"order-dispatched"`، اضطر أحد لإيجاد أربع عشرة سلسلة حرفية وتغييرها، وفاتته اثنتان. والأسوأ أن وحدة الشحن تعتمد الآن على `emailChannel`، وفهرس القوالب، وداخليات الإشعار، بينما كل ما تريد قوله «أخبر هذا العميل أن طلبه شُحن». وحين تريد مهمة المستودع قبول «دالة تخبر عميلًا أن طلبه شُحن» معاملًا (حتى تمرر الاختبارات زائفة)، لا توجد مثل هذه الدالة لتمريرها، بل دالة عامة بأربعة وسائط فقط.

## السياق والقوى المؤثرة

- **للوسائط أعمار مختلفة.** تُثبّت القناة والقالب لكل حدث عمل عند بدء التشغيل؛ ويتغير العميل والمتغيرات مع كل استدعاء.
- **الدوال العامة قيّمة.** `notify` واحدة بسياسة إعادة واحدة وأثر تدقيق واحد أفضل من دالة لكل قالب.
- **ينبغي أن تقول مواضع الاستدعاء ما تعنيه.** `emailOrderShipped(customer, vars)` تنص على النية؛ و`notify(emailChannel, "order-shipped", ...)` تنص على الآلية.
- **يريد المستهلكون واجهات ضيقة.** الشيفرة التي تتلقى دالة ينبغي أن تحصل على واحدة بالمعاملات التي توفرها بالضبط.
- **ليست كل ميزة لغوية مساعدة.** المعاملات الافتراضية لا تغطي إلا الوسائط اللاحقة بقيمة افتراضية ثابتة واحدة؛ والدوال المغلفة المكتوبة يدويًا تتكاثر.
- **يجب أن تنجو الأنواع.** ينبغي أن تحتفظ الدالة المتخصصة بأنواع المعاملات والإرجاع الدقيقة للوسائط المتبقية.

## الحل

أنشئ دالة جديدة تغلق على الوسائط المثبتة وتمررها، مع ما تُستدعى به لاحقًا، إلى الدالة الأصلية. في TypeScript هناك ثلاث طرق شائعة:

1. **دالة سهم**: `const emailOrderShipped = (c: Customer, v: Vars) => notify(emailChannel, "order-shipped", c, v);` هذا تطبيق جزئي يدوي، ويستطيع تثبيت أي وسائط في أي موضع.
2. **`Function.prototype.bind`**: يثبّت `notify.bind(null, emailChannel, "order-shipped")` الوسائط الأولى (و`this`). ومع خيار المترجم `strictBindCallApply`، الذي يفعّله `strict`، تعطي TypeScript النتيجة نوعها الصحيح.
3. **مساعد `partial` ذو أنواع**: [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/) تأخذ دالة ووسائط أولى، مستخدمةً أنواع الصفوف متغيرة الطول لحساب المعاملات المتبقية.

المشاركون:

- **الدالة العامة**: الدالة الأصلية متعددة الوسائط. لا تتغير.
- **الوسائط المثبتة**: قيم معروفة مبكرًا، مثل التهيئة، والتبعيات، ومعرّفات حدث العمل.
- **الدالة المتخصصة**: النتيجة، التي تتذكر الوسائط المثبتة عبر [الإغلاق](../الإغلاق/) وتأخذ المتبقية.
- **المستهلك**: الشيفرة التي تستدعي الدالة المتخصصة، كثيرًا دون أن تعرف أنها متخصصة.

### التطبيق الجزئي مقابل الكاري

يغيّر [الكاري](../الكاري/) شكل الدالة إلى سلسلة دوال بوسيط واحد ولا يثبّت شيئًا؛ ويثبّت التطبيق الجزئي قيمًا ويُرجع دالة للباقي، قد تأخذ عدة وسائط دفعة واحدة. تجعل الدالة المُكرينة التطبيق الجزئي لبادئة تافهًا (`f(a)`)، لكنك لا تحتاج الكاري للتطبيق الجزئي: يعمل `bind` أو دالة سهم أو مساعد على الدوال العادية. ويثبّت التطبيق الجزئي أيضًا ما شئت من الوسائط في خطوة واحدة، بينما تأخذها الدالة المُكرينة واحدًا تلو الآخر.

### التطبيق الجزئي مقابل حقن التبعيات

تثبيت تبعية وسيطًا أول لدالة هو الصورة الوظيفية لـ[حقن التبعيات](../حقن-التبعيات/). يعطي الحقن عبر الباني كائنًا يحمل عدة متعاونين ويكشف عدة توابع؛ ويعطي التطبيق الجزئي دالة واحدة تحمل متعاونيها. فضّل الحقن عبر الباني للخدمات ذات العمليات الكثيرة والتطبيق الجزئي للعمليات المفردة الممررة قيمًا.

## البنية

```mermaid
flowchart LR
    G["notify(channel, template, customer, vars)"]
    P["partial(notify, emailChannel, ORDER_SHIPPED)"]
    S["emailOrderShipped(customer, vars)"]
    J["warehouse job"]
    G --> P
    P -- "returns" --> S
    S -- "passed to" --> J
    J -- "calls with customer, vars" --> S
    S -- "forwards all four arguments" --> G
```

تُغلّف الدالة العامة مرة واحدة، عند بدء التشغيل، بالوسائط التي تخص حدث العمل. وتُسلّم الدالة المتخصصة إلى مهمة المستودع، التي لا توفر إلا قيم كل استدعاء. ومع كل استدعاء، تمرر الدالة المتخصصة الوسائط المثبتة والجديدة إلى الدالة العامة.

## مثال

ابدأ بالمجال والدالة العامة. الجسم مسودة: ما يهم هو التوقيع.

```typescript
interface Customer { id: string; email: string; phone?: string; locale: string }
type TemplateId = "order-shipped" | "delivery-window" | "refund-issued";
interface DeliveryReceipt { messageId: string; channel: string; sentAt: Date }

interface Channel {
  name: "email" | "sms";
  send(to: string, body: string): Promise<string>; // returns a provider message ID
}

declare function renderTemplate(template: TemplateId, locale: string, vars: Record<string, string>): string;

async function notify(
  channel: Channel,
  template: TemplateId,
  customer: Customer,
  vars: Record<string, string>,
): Promise<DeliveryReceipt> {
  const to = channel.name === "sms" ? customer.phone : customer.email;
  if (!to) throw new Error(`customer ${customer.id} has no ${channel.name} address`);
  const messageId = await channel.send(to, renderTemplate(template, customer.locale, vars));
  return { messageId, channel: channel.name, sentAt: new Date() };
}
```

بعد ذلك، مساعد `partial` ذو أنواع. تقسم أنواع الصفوف متغيرة الطول (المتاحة منذ TypeScript 4.0) قائمة المعاملات إلى رأس مثبت وذيل متبقٍ:

```typescript
export function partial<Head extends unknown[], Tail extends unknown[], R>(
  fn: (...args: [...Head, ...Tail]) => R,
  ...head: Head
): (...tail: Tail) => R {
  return (...tail: Tail) => fn(...head, ...tail);
}
```

عند بدء التشغيل، يبني جذر التركيب دالة متخصصة لكل حدث عمل. وتعتمد بقية الشيفرة على أنواع دوال ضيقة، لا على `notify` أو القنوات:

```typescript
type NotifyShipped = (customer: Customer, vars: { orderId: string; trackingUrl: string }) => Promise<DeliveryReceipt>;

declare const emailChannel: Channel;
declare const smsChannel: Channel;

// Typed constants keep the template IDs from widening to string during inference.
const ORDER_SHIPPED: TemplateId = "order-shipped";
const REFUND_ISSUED: TemplateId = "refund-issued";

export const emailOrderShipped: NotifyShipped = partial(notify, emailChannel, ORDER_SHIPPED);
export const emailRefundIssued = partial(notify, emailChannel, REFUND_ISSUED);

// bind does the same for leading arguments; strict mode types it as (customer, vars) => Promise<DeliveryReceipt>.
export const smsDeliveryWindow = notify.bind(null, smsChannel, "delivery-window");

// To fix a later argument, write the arrow function yourself.
const smsWindowFor = (window: string) => (customer: Customer) =>
  smsDeliveryWindow(customer, { window });
```

تتلقى مهمة المستودع الدالة المتخصصة معاملًا. لا تستطيع اختيار القالب أو القناة الخاطئة، لأنها لا تراهما أبدًا، ويمرر اختبارها دالة زائفة:

```typescript
interface Shipment { orderId: string; trackingUrl: string; customer: Customer; giftRecipient?: Customer }

export async function confirmShipments(shipments: readonly Shipment[], notifyShipped: NotifyShipped): Promise<number> {
  let sent = 0;
  for (const { orderId, trackingUrl, customer, giftRecipient } of shipments) {
    await notifyShipped(customer, { orderId, trackingUrl });
    if (giftRecipient) await notifyShipped(giftRecipient, { orderId, trackingUrl });
    sent += giftRecipient ? 2 : 1;
  }
  return sent;
}

// Production wiring
await confirmShipments(await loadTodaysShipments(), emailOrderShipped);

// Morning reminders for everyone with a delivery window today
const remindMorning = smsWindowFor("8:00 to 12:00");
await Promise.all((await loadMorningDeliveries()).map(remindMorning));

declare function loadTodaysShipments(): Promise<Shipment[]>;
declare function loadMorningDeliveries(): Promise<Customer[]>;
```

```typescript
// In a test: no channels, no templates, just a recording fake.
const calls: string[] = [];
const fakeNotify: NotifyShipped = async (customer, vars) => {
  calls.push(`${customer.id}:${vars.orderId}`);
  return { messageId: "test", channel: "email", sentAt: new Date(0) };
};
const count = await confirmShipments(
  [{ orderId: "ord-9", trackingUrl: "https://track.example/9", customer: { id: "c1", email: "a@example.com", locale: "en-US" } }],
  fakeNotify,
);
// count === 1, calls deep-equals ["c1:ord-9"]
```

إعادة تسمية القالب التي لمست يومًا أربعة عشر موضع استدعاء تلمس الآن سطرًا واحدًا في جذر التركيب.

## متى تستخدمه

- حين تُستدعى دالة عامة مرارًا بالوسائط الأولى نفسها: قناة، أو مستأجر، أو كائن تهيئة، أو مسجّل، أو مقبض قاعدة بيانات.
- حين تريد تسليم دالة ضيقة جاهزة للاستدعاء إلى وحدة أخرى، أو خانة استدعاء راجع، أو [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/) مثل `map` أو باعث أحداث.
- حين تعيد أحداث عمل مختلفة استخدام تنفيذ عام واحد بإعدادات مثبتة مختلفة، ويستحق كل تخصيص اسمه.
- حين تحتاج تكييف عدد وسائط دالة لتناسب خط معالجة مبنيًا بـ[تركيب الدوال](../تركيب-الدوال/).
- حين ينبغي أن تستبدل الاختبارات سلوكًا بزائف دون محاكاة الوحدات: اعتمد على نوع الدالة المتخصصة، واحقنها.

## متى لا تستخدمه

- حين تختلف الوسائط المثبتة مع كل استدعاء تقريبًا. فالتخصيص لا يوفر شيئًا ويضيف اسمًا.
- حين يكون لدالة [قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/) لأنها تفعل الكثير. فإخفاء نصف المعاملات بالتطبيق الجزئي يخفي الرائحة؛ أدخل كائن معاملات أو قسّم الدالة.
- حين تكون لخدمة عمليات كثيرة ذات صلة تتشارك التبعيات نفسها. ففئة أو وحدة بحقن عبر الباني تجمعها أوضح من دزينة دوال مربوطة باستقلال.
- حين تكون الوسائط المثبتة كائنات قابلة للتغيير يتوقع المستدعون تغييرها لاحقًا. فالدالة المتخصصة تحمل مرجعًا، فيتسرب التعديل اللاحق إليها، واستبدال الكائن لا يتسرب.
- حين لا يستطيع القراء معرفة من أين جاءت دالة. فسلسلة استدعاءات `bind` منتشرة عبر الملفات تجعل من الصعب الإجابة عن «أي قالب ترسله هذه؟» أبقِ التخصيص في مكان واحد واضح.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل الوسائط المكررة وعلل التكرار التي تسببها | يضيف طبقة: لم يعد موضع الاستدعاء يُظهر الوسائط المثبتة |
| توثّق الأسماء المتخصصة النية عند مواضع الاستدعاء | تُظهر آثار المكدس المغلف وأسماء الدوال `bound` |
| يعتمد المستهلكون على أنواع دوال ضيقة ويسهل اختبارهم | يثبّت `bind` `this` أيضًا، ما يفاجئ مستدعي التوابع |
| يعمل على الدوال العادية؛ بلا حاجة إلى كاري أو إعادة كتابة | لا تثبّت المساعدات إلا الوسائط الأولى؛ والمواضع الأخرى تحتاج أسهمًا مكتوبة يدويًا |
| يناسب خطوط المعالجة والاستدعاءات الراجعة التي تتوقع معاملات أقل | تفقد الدوال المحملة زائدًا أو العامة الدقة حين تُطبق جزئيًا |

التوتر المحوري بين الإيجاز عند موضع الاستدعاء ورؤية ما يُستدعى. يخفي التطبيق الجزئي وسائط كررها كل مستدعٍ، ما يزيل الضجيج وفئة من علل النسخ واللصق، ويخفي وسائط قد يريد قارئ رؤيتها عند التصحيح. أدِّ التخصيص في مكان واحد، قرب جذر التركيب أو في أعلى الوحدة، وأعطِ كل دالة متخصصة اسمًا يقول ما تفعله، وأبقِ الدالة العامة سهلة الإيجاد من هناك.

## ملاحظات التنفيذ

- **فضّل دوال الأسهم أو مساعدًا ذا أنواع على `bind`** للدوال العادية. يتطلب `bind` وسيط `this` (`null` للدوال العادية) ويغيّر `name` الدالة إلى `bound notify`، وهذا مفيد في الآثار لكنه مربك في الشيفرة.
- **استخدم `bind` للتوابع** حين تحتاج تمرير تابع استدعاءً راجعًا: يبقي `orders.forEach(this.audit.record.bind(this.audit))` قيمة `this` صحيحة.
- **تفقد الدوال العامة عموميتها.** التطبيق الجزئي لدالة عامة يجسّد معاملات أنواعها. وإن احتجت أن تبقى النتيجة عامة، فاكتب الدالة المتخصصة يدويًا بمعاملات أنواعها الخاصة.
- **تُقيّم الوسائط المثبتة مرة واحدة.** يلتقط `partial(log, new Date())` تاريخًا واحدًا إلى الأبد. وإن وجب أن تكون قيمة جديدة مع كل استدعاء، فمرر دالة تنتجها، أو اترك الوسيط غير مربوط.
- **العناصر النائبة.** تدعم مكتبات مثل Lodash (`_.partial` مع `_`) وRamda (`R.__`) عناصر نائبة لتثبيت وسائط غير أولى. إنها مريحة لكنها صعبة الأنواع؛ ودالة السهم أوضح عادةً في TypeScript.
- **رتّب المعاملات للتخصيص.** ضع الوسائط الثابتة أولًا عند تصميم دوال جديدة، وهي نصيحة البيانات أخيرًا نفسها التي تجعل الكاري مفيدًا.

## استخدامات معروفة

- `Function.prototype.bind` في JavaScript و`std::bind` و`std::bind_front` في C++.
- `functools.partial` في Python، المستخدم على نطاق واسع لتكييف الاستدعاءات الراجعة وتهيئة المعالجات.
- `_.partial` و`_.partialRight` في Lodash، و`R.partial` في Ramda.
- كل دالة في Haskell وML وOCaml وF#، حيث تطبيق دالة مُكرينة على وسائط أقل مما تأخذ صياغة عادية.
- Express وأطر العمل المشابهة، حيث تُرجع مصانع البرمجيات الوسيطة مثل `requireRole("admin")` معالج طلبات بدور مثبت، صورةً من التطبيق الجزئي المكتوب يدويًا.

## أنماط ذات صلة

- [الكاري](../الكاري/): يعيد تشكيل الدالة بحيث يكون التطبيق الجزئي للوسائط الأولى تلقائيًا.
- [الإغلاق](../الإغلاق/): الآلية التي تخزّن الوسائط المثبتة داخل الدالة المتخصصة.
- [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/): `partial` و`bind` دوال عالية الرتبة، وكثيرًا ما تُمرر الدوال المتخصصة إلى غيرها.
- [تركيب الدوال](../تركيب-الدوال/): يكيّف التطبيق الجزئي الدوال متعددة الوسائط إلى خطوات الوسيط الواحد التي تحتاجها خطوط المعالجة.
- [حقن التبعيات](../حقن-التبعيات/): التطبيق الجزئي للتبعيات هو حقن تبعيات للدوال المفردة.
- [قائمة المعاملات الطويلة](../قائمة-المعاملات-الطويلة/): الرائحة التي قد يخفيها التطبيق الجزئي بدلًا من إصلاحها.
- [إضافة معاملات إلى الدالة](../إضافة-معاملات-إلى-الدالة/): الاتجاه المعاكس، دمج عدة دوال متخصصة في دالة عامة واحدة بمعامل.

## المراجع وقراءات إضافية

- ويكيبيديا، «Partial application». <https://en.wikipedia.org/wiki/Partial_application>
- MDN Web Docs، «Function.prototype.bind()». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind>
- TypeScript Handbook، «More on Functions». <https://www.typescriptlang.org/docs/handbook/2/functions.html>
- HaskellWiki، «Partial application». <https://wiki.haskell.org/Partial_application>
- Scott Wlaschin، «Partial application»، F# for Fun and Profit. <https://fsharpforfunandprofit.com/posts/partial-application/>
- Kyle Simpson، *Functional-Light JavaScript*، 2017، الفصل 3، «Managing Function Inputs». <https://github.com/getify/Functional-Light-JS>
- Luis Atencio، *Functional Programming in JavaScript*، Manning، 2016. <https://www.manning.com/books/functional-programming-in-javascript>
- Harold Abelson وGerald Jay Sussman مع Julie Sussman، *Structure and Interpretation of Computer Programs*، الطبعة الثانية، MIT Press، 1996. يبني القسم 1.3 إجراءات متخصصة بإرجاع إجراءات تلتقط الوسائط.
