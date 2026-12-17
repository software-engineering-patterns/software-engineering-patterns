---
title: نوع البيانات الجبري
slug: نوع-البيانات-الجبري
category: functional
kind: pattern
summary: ابنِ أنواع البيانات بجمع الحقول («و»، ضرب) والبدائل («أو»، مجموع)، فتكون كل قيمة حالة واحدة معروفة بالضبط ويستطيع المترجم فحص معالجة كل حالة.
aliases:
  - نوع البيانات الجبري
  - ADT
  - أنواع المجموع والضرب
  - الاتحاد الموسوم
  - الاتحاد المميَّز
  - Algebraic Data Type
  - Sum and product types
  - Tagged union
  - Discriminated union
tags:
  - type-design
  - domain-modeling
  - pattern-matching
  - functional-programming
related:
  - اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل
  - نوع-الخيار
  - نوع-النتيجة
  - الزائر
  - آلة-الحالات-المحدودة
  - الطي
  - العدسة
  - الحالة
---
# نوع البيانات الجبري

## ملخص

[نوع البيانات الجبري](https://en.wikipedia.org/wiki/Algebraic_data_type) (ADT) نوع مبني من عمليتين: الضرب، الذي يجمع عدة قيم معًا (سجل بهذا الحقل *و*ذاك الحقل)، والمجموع، الذي يقدم اختيارًا بين بدائل (هذه الحالة *أو* تلك). ومقرونةً بـ[مطابقة الأنماط](https://en.wikipedia.org/wiki/Pattern_matching)، تتيح المجاميع للمترجم إثبات أن شيفرتك تعالج كل حالة. وفي TypeScript، الصورة اليومية الاتحاد المميَّز.

## أسماء أخرى

ADT (لا تخلطه بنوع البيانات *المجرد*، الذي يتعلق بإخفاء التمثيل). ويُسمى نصف المجموع أيضًا [الاتحاد الموسوم](https://en.wikipedia.org/wiki/Tagged_union)، والمتغير (variant)، والاتحاد المميَّز، ونوع الاختيار، والتسلسل الهرمي المختوم.

## الغرض

نمذجة البيانات بالمجموعة الدقيقة من الأشكال التي يمكن أن تتخذها، يحمل كل شكل فقط الحقول المعقولة له، حتى لا يمكن بناء التركيبات المستحيلة ويُجبر كل مستهلك على النظر في كل شكل.

## المشكلة

تتتبع خدمة لوجستيات الشحنات. استخدمت النسخة الأولى واجهة واحدة بحقول اختيارية لكل شيء:

```text
status: "pending" | "dispatched" | "delivered" | "returned"
carrier?: string; trackingNumber?: string; dispatchedAt?: Date
deliveredAt?: Date; signedBy?: string; returnReason?: string
```

خلال عام احتوت البيانات على شحنات معلّمة «سُلّمت» بلا تاريخ تسليم، وشحنات «معلقة» بأرقام تتبع، وأخرى «مرتجعة» بلا سبب. وبدأت كل دالة تقرأ شحنة بكتلة دفاعية: إن كانت الحالة سُلّمت و`deliveredAt` معرّف، وهكذا. ونسيت بعض الدوال. وطبع بريد إشعار العملاء «سُلّمت في undefined» لأسبوع.

حين أضاف الفريق حالة «استثناء» للطرود المفقودة، بحثوا عن `status ===` وحدّثوا الأماكن التي وجدوها. وفاتتهم مهمة الفوترة، التي فرضت بصمت رسوم توصيل على الطرود المفقودة لأن سلسلة `if/else` فيها عاملت كل حالة غير معروفة مسلّمةً.

قال النوع إن كل حقل قد يحضر في كل حالة. والمجال الحقيقي لا يقول شيئًا كهذا: رقم التتبع موجود بالضبط حين يكون الطرد لدى ناقل. اختلف النوع والمجال، وانحاز المترجم للنوع.

## السياق والقوى المؤثرة

- **للمجالات حالات.** طرق الدفع، وحالات الشحن، واستجابات الواجهات البرمجية، ونتائج التحليل «واحد من هذه» طبيعيًا.
- **لكل حالة بياناتها.** للدفع بالبطاقة آخر أربعة أرقام؛ وللتحويل المصرفي مرجع حساب. وإجبار كليهما في سجل واحد يجعل معظم الحقول اختيارية.
- **الحقول الاختيارية تضاعف الحالات غير الصالحة.** تسمح ستة حقول اختيارية بأربعة وستين تركيبة؛ وقد يسمح المجال بأربع.
- **تصل حالات جديدة.** تريد أن يجد المترجم، لا البحث النصي، كل مكان يجب أن يتغير.
- **بعض العمليات تُضاف أكثر من الحالات.** تجعل ADTs العمليات الجديدة رخيصة والحالات الجديدة مكلفة، عكس تسلسلات الفئات الهرمية. وهذه [مشكلة التعبير](https://en.wikipedia.org/wiki/Expression_problem).
- **التسلسل مهم.** تعبر البيانات حدود العمليات، وينجو حقل الوسم من JSON حيث لا تنجو هوية الفئة.

## الحل

صِف البيانات مجموعًا من الضروب. كل بديل نوع سجل يحمل وسمًا حرفيًا (كثيرًا `kind` أو `type`) زائد الحقول الصالحة لتلك الحالة بالضبط. واتحاد البدائل هو النوع. يبدّل المستهلكون على الوسم؛ ويضيّق مدقق الأنواع القيمة إلى البديل المطابق داخل كل فرع، فتكون حقوله متاحة بلا فحوص اختيارية. ويحوّل فحص الشمول في النهاية (إسناد القيمة المتبقية إلى `never`) حالة منسية إلى خطأ ترجمة.

قد تكون ADTs تكرارية: قد تحتوي حالة قيمًا من النوع نفسه، وهكذا تنمذج الأشجار، والتعابير، ومجموعات القواعد. وتُستهلك ADTs التكرارية بالتكرار البنيوي، المعمَّم بصورة [الطي](../الطي/).

المشاركون:

- **أنواع الضرب**: سجلات أو صفوف تجمع الحقول.
- **نوع المجموع**: اتحاد البدائل، كلٌّ منها موسوم.
- **البواني**: دوال صغيرة تبني كل حالة، كثيرًا متحققة من المدخلات (انظر [المُنشئ الذكي](../المُنشئ-الذكي/)).
- **مطابقة النمط**: `switch` على الوسم بتضييق في كل فرع.
- **فحص الشمول**: إسناد `never`، أو ميزة مترجم، يخفق حين تكون حالة غير معالجة.

يأتي الاسم من العد. ضرب نوع بقيمتين ونوع بثلاث قيم له 2 × 3 = 6 قيم؛ ومجموعهما له 2 + 3 = 5. والتفكير بهذه المصطلحات يخبرك كم حالة يقبل نوعك وإن كان ذلك يطابق المجال.

## البنية

```mermaid
classDiagram
    class Shipment {
        <<union>>
    }
    class Pending {
        kind = "pending"
        warehouse: string
    }
    class Dispatched {
        kind = "dispatched"
        carrier: string
        trackingNumber: string
        dispatchedAt: Date
    }
    class Delivered {
        kind = "delivered"
        trackingNumber: string
        deliveredAt: Date
        signedBy: string or null
    }
    class Lost {
        kind = "lost"
        trackingNumber: string
        reportedAt: Date
    }
    Shipment <|-- Pending
    Shipment <|-- Dispatched
    Shipment <|-- Delivered
    Shipment <|-- Lost
```

`Shipment` مجموع أربعة ضروب. لا تحمل أي حالة حقلًا لا يخصها، فلا يمكن التعبير عن «معلقة برقم تتبع». ودالة على `Shipment` تطابق على `kind`، وداخل كل فرع، لا ترى إلا حقول تلك الحالة.

## مثال

نموذج الشحنة اتحادًا مميَّزًا، مع بوانٍ وانتقالات:

```typescript
type Shipment =
  | { readonly kind: "pending"; readonly orderId: string; readonly warehouse: string }
  | { readonly kind: "dispatched"; readonly orderId: string; readonly carrier: string; readonly trackingNumber: string; readonly dispatchedAt: Date }
  | { readonly kind: "delivered"; readonly orderId: string; readonly trackingNumber: string; readonly deliveredAt: Date; readonly signedBy: string | null }
  | { readonly kind: "lost"; readonly orderId: string; readonly trackingNumber: string; readonly reportedAt: Date };

type Dispatched = Extract<Shipment, { kind: "dispatched" }>;

const pending = (orderId: string, warehouse: string): Shipment => ({ kind: "pending", orderId, warehouse });

// Transitions accept only the case they apply to.
function dispatch(s: Extract<Shipment, { kind: "pending" }>, carrier: string, trackingNumber: string, at: Date): Dispatched {
  return { kind: "dispatched", orderId: s.orderId, carrier, trackingNumber, dispatchedAt: at };
}

function deliver(s: Dispatched, at: Date, signedBy: string | null): Shipment {
  return { kind: "delivered", orderId: s.orderId, trackingNumber: s.trackingNumber, deliveredAt: at, signedBy };
}

function assertNever(x: never): never {
  throw new Error(`Unhandled case: ${JSON.stringify(x)}`);
}

function customerMessage(s: Shipment): string {
  switch (s.kind) {
    case "pending":
      return `Your order ${s.orderId} is being prepared at our ${s.warehouse} warehouse.`;
    case "dispatched":
      return `Shipped with ${s.carrier}. Track it with ${s.trackingNumber}.`;
    case "delivered":
      return `Delivered on ${s.deliveredAt.toDateString()}${s.signedBy ? `, signed by ${s.signedBy}` : ""}.`;
    case "lost":
      return `We are sorry: parcel ${s.trackingNumber} is lost. A replacement is on its way.`;
    default:
      return assertNever(s);
  }
}

function deliveryFeeCents(s: Shipment): number {
  switch (s.kind) {
    case "delivered":
      return 599;
    case "pending":
    case "dispatched":
    case "lost":
      return 0;
    default:
      return assertNever(s);
  }
}
```

إضافة حالة خامسة، لنقل `{ kind: "returned"; reason: string }`، تجعل `customerMessage` و`deliveryFeeCents` كلتيهما تخفقان في الترجمة حتى تقرر ما ينبغي أن تفعله كلٌّ منهما. وهذه بالضبط العلة التي كانت لدى مهمة الفوترة.

ينمذج ADT تكراري قواعد الترويج، حيث يمكن للقواعد جمع قواعد أخرى. وتفسّر دالة تكرارية واحدة الشجرة:

```typescript
interface Cart { readonly subtotalCents: number; readonly itemCount: number; readonly couponCodes: readonly string[] }

type Promotion =
  | { readonly kind: "percentOff"; readonly percent: number }
  | { readonly kind: "fixedOff"; readonly cents: number }
  | { readonly kind: "ifMinItems"; readonly minItems: number; readonly then: Promotion }
  | { readonly kind: "ifCoupon"; readonly code: string; readonly then: Promotion }
  | { readonly kind: "best"; readonly options: readonly Promotion[] };

function discountCents(p: Promotion, cart: Cart): number {
  switch (p.kind) {
    case "percentOff":
      return Math.round((cart.subtotalCents * p.percent) / 100);
    case "fixedOff":
      return Math.min(p.cents, cart.subtotalCents);
    case "ifMinItems":
      return cart.itemCount >= p.minItems ? discountCents(p.then, cart) : 0;
    case "ifCoupon":
      return cart.couponCodes.includes(p.code) ? discountCents(p.then, cart) : 0;
    case "best":
      return Math.max(0, ...p.options.map((o) => discountCents(o, cart)));
    default:
      return assertNever(p);
  }
}

const springSale: Promotion = {
  kind: "best",
  options: [
    { kind: "ifMinItems", minItems: 3, then: { kind: "percentOff", percent: 15 } },
    { kind: "ifCoupon", code: "SPRING10", then: { kind: "fixedOff", cents: 1000 } },
  ],
};

console.log(discountCents(springSale, { subtotalCents: 8000, itemCount: 3, couponCodes: ["SPRING10"] })); // 1200
```

لأن `Promotion` بيانات عادية بوسم، يستطيع محرر قواعد فريق التسويق تخزينها JSON، ويستطيع متحقق مخطط عند الحد تحليلها عائدةً إلى الاتحاد.

## متى تستخدمه

- حين تكون القيمة واحدة من مجموعة ثابتة من البدائل، لكلٍّ منها بياناته: طرق الدفع، وحالات سير العمل، واستجابات الواجهات البرمجية، ونتائج التحليل، والأوامر، والأحداث.
- حين تواصل إيجاد حقول اختيارية «مطلوبة حين تكون الحالة X». فذلك نوع مجموع يحاول الخروج.
- حين تريد أن يجد المترجم كل مستهلك حين تُضاف حالة جديدة.
- حين تحتاج بيانات تتسلسل بنظافة، مثل الرسائل أو الأحداث، حيث ينجو حقل الوسم عبر النقل.
- حين تنمذج الأشجار: لغات التعابير، ومحركات القواعد، وبنى المستندات، وأشجار الصياغة المجردة.
- حين تريد [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/) في نموذج مجال.

## متى لا تستخدمه

- حين تكون مجموعة المتغيرات مفتوحة وتضيف الإضافات أو فرق أخرى متغيرات جديدة. استخدم واجهة بتوابع متعددة الأشكال، حتى لا تتطلب المتغيرات الجديدة تعديل اتحاد مركزي.
- حين تتشارك كل حالة تقريبًا كل الحقول وتختلف في علم واحد لا تتفرع عليه أي شيفرة. فالسجل الواحد أبسط.
- حين يحمل كل متغير سلوكًا كبيرًا ينتمي إلى بياناته. فتسلسل فئات هرمي، أو نمط [الحالة](../الحالة/)، قد ينظم ذلك السلوك أفضل.
- حين لا تستطيع لغتك فحص الشمول ولن يتبنى الفريق اصطلاح `never`. فتحتفظ بفوائد الشكل لكنك تفقد شبكة الأمان الرئيسية.
- حين يكون الاتحاد ضخمًا (عشرات الحالات) ويهتم معظم المستهلكين باثنتين. فكّر في تقسيمه، أو تجميع الحالات في مجموع متداخل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يمكن بناء تركيبات الحقول غير الصالحة. | إضافة حالة تعني تعديل كل مستهلك (بالتصميم، لكنه لا يزال عملًا). |
| تحوّل فحوص الشمول الحالات الفائتة إلى أخطاء ترجمة. | يتوزع السلوك عبر الدوال بدلًا من أن يُجمّع لكل متغير. |
| يزيل التضييق فحوص الحقول الاختيارية داخل كل فرع. | لا تدعم الاتحادات التوسيع من أطراف ثالثة دون تعديل المصدر. |
| البيانات العادية بالوسوم تتسلسل وتُصدَّر بنظافة. | تضيف الوسوم والبواني بعض الشيفرة المتكررة في اللغات بلا دعم أصلي. |
| العمليات الجديدة رخيصة: اكتب دالة أخرى. | تحتاج الأنواع التكرارية العميقة عناية بعمق المكدس والأداء. |

التوتر المحوري هو مشكلة التعبير. تجعل ADTs إضافة العمليات رخيصة وإضافة الحالات مكلفة؛ وتجعل تسلسلات الفئات الهرمية بالتوابع الافتراضية إضافة الحالات رخيصة وإضافة العمليات مكلفة. اختر بناءً على المحور الذي ينمو مجالك على طوله. تتغير حالات الشحن نادرًا وتكسب تقارير جديدة كثيرًا، فيناسب الاتحاد. ويكسب نظام إضافات مزودي الدفع مزودين جددًا كثيرًا، فتناسب الواجهة.

## ملاحظات التنفيذ

- **اختر اسم وسم واحدًا** (`kind` أو `type`) عبر قاعدة الشيفرة واجعله سلسلة حرفية، حتى ينجو من JSON والسجلات.
- **الشمول.** استخدم `assertNever` في فرع `default`، أو فعّل قاعدة فحص مثل `switch-exhaustiveness-check` في typescript-eslint. وبدون أحد هذين، لا تبلّغ TypeScript عن حالة منسية إلا بشكل غير مباشر، إرجاعًا مفقودًا، وفقط حين تصرّح الدالة بنوع إرجاع يستبعد `undefined`.
- **ضيّق الانتقالات.** استخدم `Extract<Union, { kind: "x" }>` للدوال التي تنطبق على حالة واحدة، كما تفعل `dispatch` و`deliver`. فيفرض نظام الأنواع آلة الحالات حينها.
- **تحقق عند الحواف.** JSON من الشبكة ليس `Shipment` حتى تحلله. استخدم مكتبة مخططات أو محللًا مكتوبًا يدويًا يُرجع [نوع النتيجة](../نوع-النتيجة/).
- **لغات أخرى.** `enum` في Rust، و`enum` في Swift بقيم مرتبطة، وفئات `sealed` في Kotlin، والواجهات المختومة في Java مع السجلات ومطابقة الأنماط في `switch`، والاتحادات المميَّزة في F#، والمتغيرات في OCaml وHaskell كلها تعبر عن الفكرة نفسها بفحص شمول أصلي.
- **تجنب حساء القيم المنطقية.** قيمتان منطقيتان لا تكونان صحيحتين معًا أبدًا مجموع بثلاث حالات متنكر.

## استخدامات معروفة

- قدمت لغة HOPE (Burstall وMacQueen وSannella، نحو 1980) أنواع البيانات الجبرية مع مطابقة الأنماط؛ وحملتها Standard ML وMiranda وHaskell قدمًا.
- `Option` و`Result` في Rust أنواع مجموع في المكتبة القياسية، ويفحص `match` الشمول.
- الاتحادات المميَّزة في TypeScript موثقة في فصل التضييق في الدليل وتُستخدم على نطاق واسع لأفعال Redux.
- أضافت Java الفئات المختومة (JEP 409) ومطابقة الأنماط لـ`switch` (JEP 441)، معطيةً اللغة أنواع مجموع شاملة.
- تمثّل المترجمات أشجار الصياغة المجردة ADTs تكرارية في OCaml وHaskell وRust ولغات تنفيذ أخرى كثيرة.

## أنماط ذات صلة

- [اجعل الحالات غير القانونية غير قابلة للتمثيل](../اجعل-الحالات-غير-القانونية-غير-قابلة-للتمثيل/): مبدأ التصميم؛ وADTs الأداة الرئيسية لتطبيقه.
- [نوع الخيار](../نوع-الخيار/) و[نوع النتيجة](../نوع-النتيجة/): أشيع ADTين، موحّدين للغياب والإخفاق.
- [الزائر](../الزائر/): الترميز الكائني التوجه لمطابقة الأنماط على مجموعة حالات مغلقة؛ وADT مع `switch` أبسط عادةً في اللغات التي تدعمه.
- [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/): ADT للحالات زائد دوال انتقال ذات أنواع آلة حالات مضغوطة مفحوصة.
- [الحالة](../الحالة/): البديل الكائني التوجه، الذي يجمع السلوك مع كل حالة بدلًا من المطابقة عليها.
- [الطي](../الطي/): الطريقة العامة لاستهلاك ADT تكراري، معالج واحد لكل حالة.
- [العدسة](../العدسة/): تركّز العدسات على حقول الضروب، بينما تركّز المواشير على حالات المجاميع.
- [المُنشئ الذكي](../المُنشئ-الذكي/): يتحكم في كيفية بناء كل حالة حتى تصمد ثوابتها.

## المراجع وقراءات إضافية

- ويكيبيديا، «Algebraic data type». <https://en.wikipedia.org/wiki/Algebraic_data_type>
- R. M. Burstall وD. B. MacQueen وD. T. Sannella، «HOPE: An Experimental Applicative Language»، *Proceedings of the 1980 LISP Conference*، ACM، 1980.
- Benjamin C. Pierce، *Types and Programming Languages*، MIT Press، 2002. فصول عن المتغيرات والأنواع التكرارية.
- Scott Wlaschin، *Domain Modeling Made Functional*، Pragmatic Bookshelf، 2018. أنواع الاختيار في نماذج المجال. <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky وAnil Madhavapeddy وJason Hickey، *Real World OCaml*، الفصل «Variants». <https://dev.realworldocaml.org/variants.html>
- TypeScript Handbook، «Narrowing»، القسم عن الاتحادات المميَّزة. <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- The Rust Programming Language، الفصل 6، «Enums and Pattern Matching». <https://doc.rust-lang.org/book/ch06-00-enums.html>
- OpenJDK، «JEP 409: Sealed Classes». <https://openjdk.org/jeps/409>
- ويكيبيديا، «Expression problem». <https://en.wikipedia.org/wiki/Expression_problem>
