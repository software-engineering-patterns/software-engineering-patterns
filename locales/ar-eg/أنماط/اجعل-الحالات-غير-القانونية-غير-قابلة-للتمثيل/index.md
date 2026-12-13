---
title: اجعل الحالات غير القانونية غير قابلة للتمثيل
slug: اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل
category: functional
kind: pattern
summary: شكّل أنواعك بحيث لا يمكن بناء تركيبات البيانات التي ستكون غير صالحة في المجال إطلاقًا، ويرفضها المترجم.
aliases:
  - اجعل الحالات غير القانونية غير قابلة للتمثيل
  - اجعل الحالات المستحيلة مستحيلة
  - Make Illegal States Unrepresentable
  - Make Impossible States Impossible
tags:
  - type-driven-design
  - domain-modeling
  - algebraic-data-types
  - correctness
related:
  - نوع-البيانات-الجبري
  - حلّل-لا-تتحقق
  - حالة-النوع
  - المُنشئ-الذكي
  - النوع-الموسوم
  - نوع-الخيار
  - هوس-الأنواع-البدائية
  - كائن-القيمة
---
# اجعل الحالات غير القانونية غير قابلة للتمثيل

## ملخص

صمّم أنواع البيانات بحيث تكون كل قيمة يسمح بها النوع حالة صالحة من المجال. فبدلًا من سجل واحد بحقول اختيارية كثيرة وسلسلة حالة، زائد قواعد في التعليقات عن أي الحقول تصاحب أي حالة، استخدم [اتحادًا مميَّزًا](https://en.wikipedia.org/wiki/Tagged_union) تحمل متغيراته بالضبط الحقول التي يكون لها معنى معًا. فتصبح العلل التي كانت ستكون فحوصًا وقت التشغيل، أو فسادًا صامتًا، أخطاء ترجمة.

## أسماء أخرى

اجعل الحالات المستحيلة مستحيلة (Make impossible states impossible)، عنوان محاضرة Richard Feldman في elm-conf عام 2016 عن الفكرة نفسها في Elm.

## الغرض

نقل ثوابت المجال من فحوص وقت التشغيل المبعثرة وذاكرة المطورين إلى بنية الأنواع، حتى لا يمكن بناء التركيبات غير الصالحة، وتُجبر الشيفرة التي تعالج قيمة على التعامل مع كل حالة صالحة.

## المشكلة

تنمذج خدمة تنفيذ طلبات شحنةً هكذا:

```typescript
interface Shipment {
  orderId: string;
  status: string;           // "pending" | "shipped" | "delivered" | "canceled", hopefully
  carrier?: string;         // set when shipped
  trackingNumber?: string;  // set when shipped
  shippedAt?: Date;
  deliveredAt?: Date;       // set when delivered
  cancelReason?: string;    // set when canceled
}
```

يسمح هذا النوع بـ32 تركيبة من الحقول الاختيارية الحاضرة والغائبة (خمسة حقول، كلٌّ منها موجود أو لا) مضروبة في أي سلسلة لـ`status`. ويسمح المجال بأربع. وكل تركيبة أخرى علة تنتظر كاتبًا: شحنة «مسلّمة» بلا رقم تتبع، أو «ملغاة» بـ`deliveredAt`، أو خطأ إملائي مثل `"cancelled"` لا تطابقه أي `switch`. ويكتب كل مستهلك شيفرة دفاعية (`shipment.trackingNumber ?? "unknown"`)، وكل فرع دفاعي موضع تُخفى فيه العلة بدلًا من إصلاحها.

وصف Yaron Minsky المشكلة نفسها في OCaml لدى Jane Street: سجل اتصال بحقول اختيارية لـ«وقت الاتصال»، و«وقت الانقطاع»، و«آخر نبضة»، حيث سمح النوع بهراء مثل اتصال منقطع بنبضة قيد الإرسال.

## السياق والقوى المؤثرة

- **تعيش الثوابت في مكان ما.** إن لم تكن في الأنواع، فإنها تعيش في شيفرة التحقق، والتعليقات، والمعرفة القبلية، وكلها تنجرف.
- **المستهلكون أكثر من المنتجين.** مكان واحد ينشئ شحنة؛ وعشرات تقرؤها. ويدفع كل قارئ ثمن كل حالة غير قانونية يسمح بها النوع.
- **المترجم مراجع مجاني لا يكلّ.** يفحص كل موضع استدعاء في كل بناء، وهذا ما لا تستطيعه الاختبارات.
- **صيغ التخزين والنقل مسطحة.** تفضّل قواعد البيانات وJSON السجلات العريضة بأعمدة قابلة لأن تكون فارغة، فتحتاج الأنواع الدقيقة ترجمة عند الحواف.
- **بعض الثوابت أغنى من نظام الأنواع.** «تاريخ التسليم بعد تاريخ الشحن» محرج التعبير عنه في أنواع معظم اللغات.
- **للدقة كلفة في المراسم.** قد تبدو الأنواع الأكثر والمطابقة الأكثر ثقيلة للبيانات البسيطة.

## الحل

نمذج المجال بـ[نوع البيانات الجبري](../نوع-البيانات-الجبري/): الجداءات («و») للبيانات التي تأتي معًا دائمًا، والمجاميع («أو») للبدائل. ثم أزل كل حالة قابلة للتمثيل يمنعها المجال. خطوات عملية:

- **استبدل سلسلة حالة زائد حقول اختيارية باتحاد مميَّز.** يحمل كل متغير الحقول الصالحة في تلك الحالة فقط، وهي مطلوبة، لا اختيارية.
- **استبدل أزواج القيم المنطقية بتعداد.** يسمح `isLoading` و`hasError` بـ«التحميل مع خطأ»؛ ولا يسمح به `status: "idle" | "loading" | "failed" | "loaded"`.
- **رمّز «واحد على الأقل» بنيويًا.** «يحتاج العميل بريدًا أو عنوانًا بريديًا أو كليهما» يصبح اتحادًا من ثلاث حالات، لا حقلين اختياريين.
- **رمّز عدم الفراغ.** لا يمكن أن يكون `readonly [T, ...T[]]` فارغًا.
- **غلّف الأنواع البدائية المقيدة.** تصبح الكمية التي يجب أن تكون عددًا صحيحًا موجبًا [النوع الموسوم](../النوع-الموسوم/) لا ينتجه إلا [المُنشئ الذكي](../المُنشئ-الذكي/).
- **طابق بشمول.** اجعل المترجم يشكو حين يُضاف متغير جديد ولا تعالجه `switch`.

المشاركون هم أنواع المجال نفسها، والبواني (أو دوال التحليل) التي تنتجها من المدخلات الخام، والمستهلكون الذين يطابقون عليها.

يتعلق هذا النمط بـ*شكل البيانات في السكون*. ويغطي أشقاؤه الزوايا الأخرى: يتعلق [حلّل، لا تتحقق](../حلّل-لا-تتحقق/) بالحد حيث تصبح المدخلات الخام هذه الأنواع الدقيقة، ويتعلق [حالة النوع](../حالة-النوع/) بتقييد أي *العمليات* يمكن استدعاؤها في أي حالة.

## البنية

```mermaid
classDiagram
    class Shipment {
        <<union>>
    }
    class Pending {
        status = pending
        orderId
    }
    class Shipped {
        status = shipped
        orderId
        carrier
        trackingNumber
        shippedAt
    }
    class Delivered {
        status = delivered
        orderId
        carrier
        trackingNumber
        shippedAt
        deliveredAt
    }
    class Canceled {
        status = canceled
        orderId
        reason
    }
    Shipment <|-- Pending
    Shipment <|-- Shipped
    Shipment <|-- Delivered
    Shipment <|-- Canceled
```

`Shipment` واحد بالضبط من أربعة متغيرات، يميزها حقل `status` الحرفي. للشحنة `Delivered` دائمًا رقم تتبع وتاريخ تسليم؛ وليس للشحنة `Canceled` أيٌّ منهما أبدًا. وتضيّق TypeScript النوع حين تفحص `status`، فداخل كل فرع لا تتوفر إلا حقول ذلك المتغير.

## مثال

أولًا الشحنة، معاد كتابتها اتحادًا مميَّزًا، بانتقالات لا تستطيع إنتاج سوى حالات قانونية.

```typescript
type OrderId = string & { readonly __brand: "OrderId" };

interface Tracking {
  readonly carrier: "UPS" | "FedEx" | "DHL" | "USPS";
  readonly trackingNumber: string;
  readonly shippedAt: Date;
}

type Shipment =
  | { readonly status: "pending"; readonly orderId: OrderId }
  | { readonly status: "shipped"; readonly orderId: OrderId; readonly tracking: Tracking }
  | { readonly status: "delivered"; readonly orderId: OrderId; readonly tracking: Tracking; readonly deliveredAt: Date }
  | { readonly status: "canceled"; readonly orderId: OrderId; readonly reason: string };

type Pending = Extract<Shipment, { status: "pending" }>;
type Shipped = Extract<Shipment, { status: "shipped" }>;

function ship(s: Pending, tracking: Tracking): Shipped {
  return { status: "shipped", orderId: s.orderId, tracking };
}

function deliver(s: Shipped, deliveredAt: Date): Shipment {
  return { status: "delivered", orderId: s.orderId, tracking: s.tracking, deliveredAt };
}

function cancel(s: Pending, reason: string): Shipment {
  return { status: "canceled", orderId: s.orderId, reason };
}

function assertNever(x: never): never {
  throw new Error(`unhandled variant: ${JSON.stringify(x)}`);
}

function customerMessage(s: Shipment): string {
  switch (s.status) {
    case "pending":
      return "We are preparing your order.";
    case "shipped":
      return `On its way with ${s.tracking.carrier}, tracking ${s.tracking.trackingNumber}.`;
    case "delivered":
      return `Delivered on ${s.deliveredAt.toDateString()}.`;
    case "canceled":
      return `Canceled: ${s.reason}.`;
    default:
      return assertNever(s); // adding a "returned" variant makes this line a compile error
  }
}
```

لاحظ ما أصبح مستحيلًا الآن. لا تستطيع كتابة `{ status: "delivered", orderId }` بلا تتبع وتاريخ؛ فالمترجم يرفضه. ولا تستطيع استدعاء `deliver` على شحنة معلقة، لأنها تأخذ `Shipped`. ولا تحتاج أي شيفرة `trackingNumber ?? "unknown"`.

بعد ذلك، حالة معلومات الاتصال الكلاسيكية من سلسلة *Designing with types* لـScott Wlaschin: يجب أن يكون العميل قابلًا للوصول بالبريد الإلكتروني، أو بالبريد العادي، أو بكليهما.

```typescript
interface EmailContact { readonly email: string; readonly verified: boolean }
interface PostalContact { readonly street: string; readonly city: string; readonly postalCode: string; readonly country: string }

// Before: { email?: EmailContact; postal?: PostalContact } allows neither.
type ContactInfo =
  | { readonly kind: "emailOnly"; readonly email: EmailContact }
  | { readonly kind: "postalOnly"; readonly postal: PostalContact }
  | { readonly kind: "both"; readonly email: EmailContact; readonly postal: PostalContact };

function sendOrderConfirmation(contact: ContactInfo, orderSummary: string): string[] {
  switch (contact.kind) {
    case "emailOnly":
      return [`email ${contact.email.email}: ${orderSummary}`];
    case "postalOnly":
      return [`print letter to ${contact.postal.city}`];
    case "both":
      return contact.email.verified
        ? [`email ${contact.email.email}: ${orderSummary}`]
        : [`print letter to ${contact.postal.city}`];
  }
}

// Usage
const shipment: Shipment = ship({ status: "pending", orderId: "ord_1001" as OrderId }, {
  carrier: "UPS",
  trackingNumber: "1Z999AA10123456784",
  shippedAt: new Date("2026-05-02T14:30:00Z"),
});
console.log(customerMessage(shipment));
console.log(sendOrderConfirmation({ kind: "postalOnly", postal: { street: "1 Main St", city: "Springfield", postalCode: "62701", country: "US" } }, "Order ord_1001"));
```

يقف تحويل `orderId` في الاستخدام مكان باني ذكي، وهو المكان الذي ستُفحص فيه السلاسل الخام من العالم الخارجي مرة وتُوسم.

## متى تستخدمه

- حين يكون لسجل حقل حالة أو نوع زائد حقول اختيارية يعتمد وجودها عليه.
- حين ترى قيمتين منطقيتين أو أكثر لا يمكن أن تكون كلها صحيحة معًا (`isDraft` و`isPublished` و`isArchived`).
- حين يمتلئ المستهلكون بالفحوص الدفاعية، أو تأكيدات عدم الفراغ (`!`)، أو أخطاء «هذا لا ينبغي أن يحدث أبدًا».
- حين تكون للمجال حالات ببيانات مختلفة حقًا، مثل المدفوعات (مصرّح بها، ومحصّلة، ومستردة)، والشحنات، والبيانات البعيدة في شيفرة واجهة المستخدم (لم تُطلب، وقيد التحميل، وأخفقت، ومحمّلة).
- حين تضيف حالة جديدة وتريد أن يسرد المترجم كل مكان يجب أن يعالجها.
- حين تكون البيانات محورية في المجال وتُقرأ من أماكن كثيرة، فتؤتي دقتها ثمارها على نطاق واسع.

## متى لا تستخدمه

- حين تكون البيانات عابرة لا تفسرها، مثل وكيل يمرر JSON. فالأنواع الدقيقة ستكون زينة.
- حين لا يمكن التعبير عن الثابت بشكل معقول في نظام أنواعك (الحساب عبر الحقول، والتفرد عبر مجموعة). افرضه في [المُنشئ الذكي](../المُنشئ-الذكي/) أو فحص [التصميم بالعقد](../التصميم-بالعقد/) بدلًا من لَيّ الأنواع.
- حين لا يزال النموذج قيد الاكتشاف في نموذج أولي وتتغير الحالات يوميًا. شدّد الأنواع حالما يستقر الشكل.
- حين تُتحمل كلفة خطأ النوع عند الحد على أي حال، مثلًا استعلام تقارير لا تفعل بصفوفه سوى العرض. أبقها مسطحة.
- حين ستحتاج عشرات المتغيرات شبه المتطابقة. فهذه علامة على أن النموذج يحتاج تفكيكًا مختلفًا، لا حالات أكثر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تصبح فئات كاملة من العلل أخطاء ترجمة | أنواع أكثر ومطابقة أكثر للكتابة |
| يتخلى المستهلكون عن الفحوص الدفاعية وتأكيدات عدم الفراغ | يتطلب التعيين من صفوف قاعدة البيانات وJSON المسطحة وإليها عند الحواف |
| تعلّم المطابقة الشاملة كل مكان يجب أن تُعالج فيه حالة جديدة | بعض الثوابت لا تناسب نظام الأنواع ولا تزال تحتاج فحوصًا وقت التشغيل |
| توثّق الأنواع المجال بدقة للقراء الجدد | قد تكون الأنواع المفرطة الذكاء أصعب قراءة من تعليق |
| إعادة الهيكلة أكثر أمانًا لأن المترجم يتتبع كل استخدام | يتموّج تغيير شكل متغير عبر كل مستهلك (عن تصميم، لكنه عمل مع ذلك) |

التوتر المحوري بين الدقة والاحتكاك. كل حالة غير قانونية تزيلها من النوع شيء أقل للاختبار وفرع دفاعي أقل، لكن كل نوع جديد شيء يُسمّى، ويُعيَّن، ويُصان. أنفق الدقة حيث تُقرأ البيانات كثيرًا وتختلف الحالات اختلافًا ذا معنى؛ وتحمّل الارتخاء عند الحواف، حيث البيانات عابرة فحسب، ما دمت تحوّلها إلى أنواع دقيقة قبل أن يلمسها منطق مجالك.

## ملاحظات التنفيذ

- **استخدم مميِّزات حرفية.** تضيّق TypeScript الاتحادات على حقل حرفي مشترك (`status` أو `kind` أو `type`). تجنب التمييز على `typeof` أو وجود الحقل.
- **شغّل الوضع الصارم.** `strictNullChecks` هو ما يجعل الحقول الاختيارية صادقة. أضف `noUncheckedIndexedAccess` و`exactOptionalPropertyTypes` لدقة أكبر.
- **افحص الشمول.** يجعل المساعد `assertNever`، أو فحص `satisfies never`، الحالة المفقودة خطأ ترجمة.
- **ترجم عند الحد.** حوّل صفوف قاعدة البيانات وJSON إلى الأنواع الدقيقة مرة، بمحلّل (انظر [حلّل، لا تتحقق](../حلّل-لا-تتحقق/))، وحوّلها عائدةً عند الكتابة.
- **تجنب الحقول الاختيارية «المشتركة» بين المتغيرات.** إن تشارك متغيران بيانات، فضعها في كائن متداخل (مثل `tracking`) يتطلبه كلاهما.
- **استبدل الأنواع البدائية.** `string` لكل معرّف هو [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/)؛ والوسوم أو [كائن القيمة](../كائن-القيمة/) تمنعك من تمرير `OrderId` حيث ينتمي `CustomerId`.
- **استخدم `Option` بدلًا من `null` عن قصد.** حين يكون الغياب حالة قانونية، يجعل [نوع الخيار](../نوع-الخيار/) أو متغير اتحاد ذلك صريحًا.

## استخدامات معروفة

- تطبق قاعدة شيفرة OCaml لدى Jane Street، كما وصفها Yaron Minsky في «Effective ML» و«OCaml for the Masses»، هذا مبدأ تصميم جوهريًا.
- تنمذج تطبيقات Elm روتينيًا البيانات البعيدة بصورة `NotAsked | Loading | Failure | Success` (حزمة `RemoteData`) بدلًا من مجموعة قيم منطقية.
- تستخدم المكتبة القياسية في Rust `Option` و`Result` حتى يكون «لا قيمة» و«خطأ» حالات يتتبعها فاحص الأنواع.
- ترمّز نماذج مجال F# في *Domain Modeling Made Functional* لـScott Wlaschin سير عمل الطلبات (غير متحقق منه، ومتحقق منه، ومسعّر) أنواعًا متميزة.

## أنماط ذات صلة

- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): الأداة المستخدمة لتشكيل الحالات.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): كيف تتحول المدخلات الخام إلى هذه الأنواع الدقيقة عند الحد.
- [حالة النوع](../حالة-النوع/): يمد الفكرة من البيانات إلى العمليات، فلا يمكن استدعاء تابع إلا في حالة صالحة.
- [المُنشئ الذكي](../المُنشئ-الذكي/): يفرض الثوابت التي لا يستطيع نظام الأنواع التعبير عنها بالتحكم في البناء.
- [النوع الموسوم](../النوع-الموسوم/): يميز الأنواع البدائية المقيدة عن الخام.
- [نوع الخيار](../نوع-الخيار/): يجعل الغياب صريحًا بدلًا من الاعتماد على `null`.
- [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/): الرائحة التي يعالجها هذا النمط.
- [كائن القيمة](../كائن-القيمة/): النظير الكائني التوجه لقيم المجال الصغيرة الذاتية التحقق.

## المراجع وقراءات إضافية

- Yaron Minsky، «Effective ML Revisited»، Jane Street Tech Blog، 2011. يلخص محاضرة «Effective ML» لعام 2010 حيث شاعت العبارة. <https://blog.janestreet.com/effective-ml-revisited/>
- Yaron Minsky، «OCaml for the Masses»، *ACM Queue* 9(9)، 2011، و*Communications of the ACM* 54(11)، 2011.
- Scott Wlaschin، «Designing with types: Making illegal states unrepresentable»، F# for Fun and Profit، 2013. <https://fsharpforfunandprofit.com/posts/designing-with-types-making-illegal-states-unrepresentable/>
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Richard Feldman، «Making Impossible States Impossible»، محاضرة في elm-conf، 2016.
- Alexis King، «Parse, don't validate»، 2019. <https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- كتيّب TypeScript، «Narrowing» (الاتحادات المميَّزة وفحص الشمول). <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- ويكيبيديا، «Algebraic data type». <https://en.wikipedia.org/wiki/Algebraic_data_type>
- ويكيبيديا، «Tagged union». <https://en.wikipedia.org/wiki/Tagged_union>
