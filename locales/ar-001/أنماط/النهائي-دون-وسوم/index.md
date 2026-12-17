---
title: النهائي دون وسوم
slug: النهائي-دون-وسوم
category: functional
kind: pattern
summary: اكتب منطق العمل مقابل واجهة مجردة من العمليات نوع نتيجتها معامل، فيختار كل مفسر ما يعنيه تشغيل البرنامج.
aliases:
  - النهائي دون وسوم
  - النهائي بلا وسوم
  - الترميز النهائي
  - المفسر النهائي ذو الأنواع
  - Tagless Final
  - Finally Tagless
  - Final Encoding
  - Typed Final Interpreter
tags:
  - effects
  - interpreters
  - domain-specific-languages
  - type-classes
related:
  - الموناد-الحر
  - المفسّر
  - الموناد
  - حقن-التبعيات
  - نواة-وظيفية-غلاف-أمري
  - الاستراتيجية
  - بديل-الاختبار
---
# النهائي دون وسوم

## ملخص

يصف النهائي دون وسوم (أو بلا وسوم) مجموعة عمليات مجال واجهةً («جبرًا») أنواع إرجاعها مغلفة في باني نوع مجرد، ويكتب منطق العمل دوالَّ عامة في ذلك الباني. ويثبّت كل مفسر محدد الباني: يجعل أحدها كل عملية `Promise`، ويجعلها آخر انتقال حالة نقيًا للاختبارات، ويجعلها ثالث سلسلة للطباعة المنسقة. ولا يتحول البرنامج أبدًا إلى بنية بيانات؛ إنه دالة تنتظر مفسرًا.

## أسماء أخرى

بلا وسوم نهائيًا (finally tagless)، والترميز النهائي (final encoding)، والمفسر النهائي ذو الأنواع (typed final interpreter). وفي شيفرة تطبيقات Scala وHaskell يُسمى كثيرًا «أسلوب النهائي بلا وسوم» أو ببساطة «أسلوب MTL»، نسبةً إلى مكتبة `mtl` في Haskell التي تتبع فئات أنواعها الشكل نفسه.

## الغرض

السماح لقطعة واحدة من منطق العمل بالعمل تحت عدة تفسيرات، مع فحص كل تفسير بنظام الأنواع، دون بناء بنية بيانات وسيطة ودون إلزام المنطق بأي نوع أثر معين.

## المشكلة

خذ منطق حجز الطلبات نفسه المستخدم في [الموناد الحر](../الموناد-الحر/): ابحث عن المخزون، واحجز حين يكفي، وسجّل طلبًا مؤجلًا وإلا، وسجّل المآل. تريده أن يعمل في الإنتاج مقابل خدمة مخزون تُرجع وعودًا، وفي الاختبارات حسابًا نقيًا سريعًا حتميًا بلا حلقة أحداث. وتريد أيضًا وضع «صِف» يطبع ما ستفعله الشيفرة لأثر تدقيق.

مع واجهة محقونة عادية، تُرجع كل عملية `Promise<T>`، فلا يزال على نسخة الاختبار أن تكون لاتزامنية وعلى نسخة الوصف تزييف الوعود. ومع موناد حر، تستطيع تفسير البرنامج بأي طريقة تشاء، لكنك تبني شجرة كائنات تعليمات وتجتازها مع كل استدعاء، وتكتب دالة تعيين لكل تعليمة، وتعاني حين تريد خلط عمليات المخزون مع، لنقل، مجموعة تعليمات مدفوعات.

تريد مرونة التفسير بآليات أقل.

## السياق والقوى المؤثرة

- **ينبغي أن يكون نوع الأثر خيارًا، لا معطى.** يريد الإنتاج وعودًا، وتريد الاختبارات قيمًا نقية تزامنية، ويريد التحليل شيئًا مختلفًا تمامًا.
- **أمان الأنواع عبر المفسرات.** ينبغي أن يجبر المترجم كل مفسر على تنفيذ كل عملية بالأنواع الصحيحة.
- **تركيب القدرات.** الدالة التي تحتاج المخزون والمدفوعات ينبغي أن تقول ذلك في توقيعها، ولا شيء أكثر.
- **الأداء.** تخصيص بنية بيانات لكل خطوة، كما يفعل الموناد الحر، عبء تفضل تجنبه.
- **يختلف الدعم اللغوي.** يعتمد النهائي بلا وسوم على التجريد فوق باني نوع (`F<_>`). تدعم Haskell وScala ذلك مباشرة. وتحتاج TypeScript ترميزًا.
- **المقروئية.** تخيف التوقيعات عالية العمومية القادمين الجدد. وقد يدفن التجريد الزائد سير عمل بسيطًا.

## الحل

بدلًا من نوع بيانات للتعليمات (الترميز «الأولي» الذي يستخدمه الموناد الحر)، صرّح بواجهة عمليات: الترميز «النهائي». اجعلها ذات معامل باني نوع `F`، حتى تكون العملية التي تُرجع عددًا من النوع `F<number>`. يأخذ منطق العمل الجبر، زائد نسخة [الموناد](../الموناد/) لـ`F` لتسلسل الخطوات، ويُرجع `F<Result>`. ولا يعرف أبدًا ما `F`.

يأتي الاسم من Carette وKiselyov وShan، الذين استخدموا التقنية لكتابة مفسرات ذات أنواع للغات مضمّنة بلا «الوسوم» وقت التشغيل التي تميز الحالات في بنية بيانات. توابع الواجهة بواني اللغة؛ وتنفيذ الواجهة كتابة مفسر.

المشاركون:

- **الجبر**: واجهة مثل `Inventory<F>` بتابع واحد لكل عملية مجال، يُرجع كلٌّ منها `F<T>`.
- **قدرة التسلسل**: `Monad<F>` (`of` و`flatMap`) حتى تستطيع البرامج تسلسل الخطوات التابعة.
- **البرنامج**: دالة عامة في `F` لا تستخدم إلا الجبر والموناد.
- **المفسرات**: تنفيذات محددة للجبر والموناد لـ`F` مختارة، مثل `Promise`، أو دالة حالة نقية، أو سلسلة ثابتة.

مقارنةً بـ[حقن التبعيات](../حقن-التبعيات/) لواجهة عادية، الفرق أن *نوع الإرجاع* مجرد أيضًا، فالمفسرات حرة في اختيار مفهوم حساب مختلف تمامًا. ومقارنةً بنمط [الاستراتيجية](../الاستراتيجية/)، «الاستراتيجية» هنا لغة عمليات كاملة، تُختار مرة عند حافة البرنامج.

## البنية

```mermaid
classDiagram
    class Inventory~F~ {
        <<interface>>
        stockLevel(sku) F~number~
        reserve(sku, qty) F~string~
        log(message) F~void~
    }
    class Monad~F~ {
        <<interface>>
        of(a) F~A~
        flatMap(fa, f) F~B~
    }
    class reserveLine~F~ {
        <<function>>
    }
    class PromiseInterpreter
    class StateInterpreter
    reserveLine ..> Inventory : uses
    reserveLine ..> Monad : uses
    PromiseInterpreter ..|> Inventory : F = Promise
    StateInterpreter ..|> Inventory : F = State
```

يعتمد البرنامج على واجهتين ولا شيء غيرهما. وعند حافة التطبيق تختار مفسرًا، يثبّت `F`، وتستدعي البرنامج به. والنتيجة `F<Result>` في عالم ذلك المفسر: وعد تنتظره في الإنتاج، أو دالة تطبقها على حالة أولية في الاختبارات.

## مثال

لا تستطيع TypeScript كتابة `F<_>` مباشرة، فيستخدم هذا المثال ترميزًا صغيرًا معروفًا للأنواع عالية الرتبة: واجهة بحقل `type` يشير إلى `this["A"]`. وتستخدم مكتبات مثل Effect الحيلة نفسها.

```typescript
// Minimal higher-kinded type encoding.
interface HKT { readonly A: unknown; readonly type: unknown }
type Kind<F extends HKT, A> = (F & { readonly A: A })["type"];

interface Monad<F extends HKT> {
  of<A>(value: A): Kind<F, A>;
  flatMap<A, B>(fa: Kind<F, A>, f: (a: A) => Kind<F, B>): Kind<F, B>;
}

// The algebra: domain operations with an abstract result type.
interface Inventory<F extends HKT> {
  stockLevel(sku: string): Kind<F, number>;
  reserve(sku: string, quantity: number): Kind<F, string>;
  log(message: string): Kind<F, void>;
}
```

برنامج العمل عام في `F`. لا يستطيع الانتظار، ولا لمس قاعدة بيانات، ولا الغش: الأشياء الوحيدة التي يستطيع فعلها العمليات التي أُعطيها.

```typescript
interface OrderLine { sku: string; quantity: number }

type LineOutcome =
  | { status: "reserved"; sku: string; reservationId: string }
  | { status: "backordered"; sku: string; shortBy: number };

function reserveLine<F extends HKT>(M: Monad<F>, inv: Inventory<F>, line: OrderLine): Kind<F, LineOutcome> {
  return M.flatMap(inv.stockLevel(line.sku), (onHand) => {
    if (onHand < line.quantity) {
      const outcome: LineOutcome = { status: "backordered", sku: line.sku, shortBy: line.quantity - onHand };
      return M.flatMap(inv.log(`backorder ${line.sku}: short by ${outcome.shortBy}`), () => M.of(outcome));
    }
    return M.flatMap(inv.reserve(line.sku, line.quantity), (reservationId) => {
      const outcome: LineOutcome = { status: "reserved", sku: line.sku, reservationId };
      return M.flatMap(inv.log(`reserved ${line.quantity} x ${line.sku}`), () => M.of(outcome));
    });
  });
}

function reserveOrder<F extends HKT>(M: Monad<F>, inv: Inventory<F>, lines: readonly OrderLine[]): Kind<F, LineOutcome[]> {
  return lines.reduce<Kind<F, LineOutcome[]>>(
    (acc, line) => M.flatMap(acc, (done) => M.flatMap(reserveLine(M, inv, line), (o) => M.of([...done, o]))),
    M.of([]),
  );
}
```

يختار مفسر الإنتاج `Promise` بوصفها `F`:

```typescript
interface PromiseK extends HKT { readonly type: Promise<this["A"]> }

const promiseMonad: Monad<PromiseK> = {
  of: (value) => Promise.resolve(value),
  flatMap: (fa, f) => fa.then(f),
};

interface InventoryClient {
  stockLevel(sku: string): Promise<number>;
  createReservation(sku: string, quantity: number): Promise<string>;
}

const liveInventory = (client: InventoryClient): Inventory<PromiseK> => ({
  stockLevel: (sku) => client.stockLevel(sku),
  reserve: (sku, quantity) => client.createReservation(sku, quantity),
  log: async (message) => console.info(message),
});
```

يختار مفسر الاختبار انتقال حالة نقيًا بوصفه `F`: دالة من حالة المستودع الحالية إلى نتيجة وحالة جديدة. لا وعود، ولا بدائل وهمية، ولا ساعة.

```typescript
interface Warehouse { readonly stock: ReadonlyMap<string, number>; readonly logs: readonly string[]; readonly nextId: number }

interface StateK extends HKT { readonly type: (w: Warehouse) => readonly [this["A"], Warehouse] }

const stateMonad: Monad<StateK> = {
  of: (value) => (w) => [value, w],
  flatMap: (fa, f) => (w) => {
    const [a, w2] = fa(w);
    return f(a)(w2);
  },
};

const testInventory: Inventory<StateK> = {
  stockLevel: (sku) => (w) => [w.stock.get(sku) ?? 0, w],
  reserve: (sku, quantity) => (w) => {
    const stock = new Map(w.stock).set(sku, (w.stock.get(sku) ?? 0) - quantity);
    return [`res-${w.nextId}`, { ...w, stock, nextId: w.nextId + 1 }];
  },
  log: (message) => (w) => [undefined, { ...w, logs: [...w.logs, message] }],
};

// Usage: the same program, two interpreters.
const order: OrderLine[] = [
  { sku: "MUG-01", quantity: 2 },
  { sku: "TEE-XL", quantity: 5 },
];

const [outcomes, after] = reserveOrder(stateMonad, testInventory, order)({
  stock: new Map([["MUG-01", 10], ["TEE-XL", 3]]),
  logs: [],
  nextId: 1,
});
console.log(outcomes, after.stock.get("MUG-01")); // reserved + backordered, 8 left

declare const client: InventoryClient;
const live = await reserveOrder(promiseMonad, liveInventory(client), order);
```

لاحظ أن تشغيل الاختبار استدعاء دالة تزامني عادي. وتستطيع الاختبارات القائمة على الخصائص تشغيله آلاف المرات في الثانية.

## متى تستخدمه

- حين تحتاج منطق العمل نفسه أن يعمل تحت مفاهيم حساب مختلفة حقًا: إدخال وإخراج لاتزامني، وحالة نقية للاختبارات، والتتبع، وتقدير الكلفة، أو توليد الشيفرة.
- حين تعمل في Scala أو Haskell، حيث تجعل فئات الأنواع والأنواع عالية الرتبة الأسلوب اصطلاحيًا ومدعومًا جيدًا بمكتبات مثل Cats Effect و`mtl`.
- حين تريد أن تصرّح توقيعات الدوال بالقدرات بدقة: الدالة التي تأخذ `Inventory<F>` و`Payments<F>` لا تستطيع إرسال بريد.
- حين تكتب [لغة خاصة بالمجال](https://en.wikipedia.org/wiki/Domain-specific_language) مضمّنة بعدة تفسيرات ذات أنواع، مثل التقييم، والطباعة المنسقة، والتحسين، وهو السياق الأصلي لدى Carette وKiselyov وShan.
- حين جربت [الموناد الحر](../الموناد-الحر/) وأصبح التخصيص لكل خطوة أو صعوبة جمع مجموعات التعليمات مشكلة.

## متى لا تستخدمه

- حين يُرجع كل مفسر تحتاجه نوع الأثر نفسه، عادةً `Promise`. فواجهة عادية زائد [حقن التبعيات](../حقن-التبعيات/) تعطيك قابلية التبديل نفسها بأنواع أبسط بكثير.
- حين تحتاج فحص البرنامج كله أو تحويله قبل تشغيله، مثلًا لتجميع الاستدعاءات أو إعادة ترتيبها. تكشف البنية الحرة أو التطبيقية البرنامج بيانات؛ والنهائي بلا وسوم لا يفعل.
- حين يكتب فريقك أساسًا TypeScript، أو Java، أو Go ولا شهية له لترميزات الأنواع عالية الرتبة. فالكلفة المعرفية حقيقية ورسائل الخطأ ضعيفة.
- حين يكون منطق المجال صغيرًا بما يكفي لأن يبقيه تقسيم [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/) نقيًا أصلًا.
- حين تجد نفسك تكتب شيفرة عامة في `F` لا تُستخدم أبدًا إلا مع `F` واحد. فذلك تجريد بلا زبون.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا بنية بيانات وسيطة، فتخصيص أقل من الموناد الحر | البرامج دوال، فلا يمكن فحصها أو تحسينها بيانات |
| يفحص المترجم أن المفسرات تغطي كل عملية | توقيعات عامة ثقيلة؛ صعبة على القادمين الجدد وعلى اللغات بلا أنواع عالية الرتبة |
| تتركب القدرات بإضافة معاملات أو قيود فئات أنواع | تعيش القوانين (ما يجب أن تضمنه `reserve`) في التوثيق والاختبارات، لا الأنواع |
| يمكن أن تكون مفسرات الاختبار نقية وتزامنية | سهل الإفراط في تجريد شيفرة لا تعمل أبدًا إلا بطريقة واحدة |
| إضافة مفسر جديد لا تحتاج تغييرًا في البرامج | إضافة عملية جديدة تلمس كل مفسر ([مشكلة التعبير](https://en.wikipedia.org/wiki/Expression_problem) في الاتجاه الآخر) |

التوتر المحوري بين التجريد والبساطة. تجريد نوع الأثر يشتري لك مفسرات كانت ستكون مستحيلة مع `Promise` ثابتة، لكن كل قارئ يدفع ثمن ذلك التجريد في كل توقيع. وفي Scala وHaskell، حيث يتوقعه المجتمع والأدوات، الثمن منخفض. وفي TypeScript يعمل الترميز، كما يُظهر المثال، لكن معظم الفرق تحصل على معظم الفائدة من واجهة محقونة تُرجع وعودًا زائد نواة نقية. اختر النهائي بلا وسوم حين ستشغّل المنطق حقًا تحت أكثر من نوع أثر.

## ملاحظات التنفيذ

- **أبقِ الجبور صغيرة ومتماسكة.** قسّم `Inventory` و`Payments` و`Notifications` بدلًا من `AppAlgebra` واحد. فتصرّح البرامج حينها بما تستخدمه فقط.
- **دوّن القوانين.** «حجز أكثر من المتوفر مسموح ويصبح سالبًا» أو «الحجز متساوي القوة لكل طلب» عقود يجب أن يحترمها كل مفسر. رمّزها اختبارات مشتركة تعمل مقابل كل مفسر.
- **تجنب تسريب المفسر.** حالما يستدعي برنامج `.then` على نتيجته، لم يعد عامًا. ينبغي أن تلتقط مراجعة الشيفرة الاستدعاءات الخاصة بـ`F` في الشيفرة العامة.
- **انتبه لأمان المكدس.** يداخل مفسر الحالة أعلاه الإغلاقات؛ وقد تفيض التسلسلات الطويلة جدًا المكدس. ويصلح [الترامبولين](../الترامبولين/) داخل `flatMap` ذلك.
- **فضّل `Applicative` حيث الخطوات مستقلة.** اشتراط [الدالّي التطبيقي](../الدالّي-التطبيقي/) فقط يتيح للمفسرات تشغيل الخطوات المستقلة بالتوازي.
- **في Scala 3 وHaskell، استخدم قيود فئات الأنواع** (`F[_]: Monad: Inventory`) بدلًا من تمرير النسخ يدويًا.

## استخدامات معروفة

- تعرّف مكتبة `mtl` في Haskell فئات مثل `MonadState` و`MonadReader` تُستخدم بالأسلوب النهائي نفسه، وكثير من شيفرة تطبيقات Haskell مكتوب مقابلها.
- تشجع Cats وCats Effect في Scala على كتابة الخدمات بصورة `trait Service[F[_]]` بمفسرات لـ`IO` وآثار الاختبار؛ ونظام Typelevel البيئي (http4s وDoobie وFS2) مبني بهذه الطريقة.
- تُظهر دورة Oleg Kiselyov عن النهائي بلا وسوم ومجموعة شيفرته مفسرات للغات مضمّنة ذات أنواع، بما فيها المقيّمات الجزئية والمترجمات.

## أنماط ذات صلة

- [الموناد الحر](../الموناد-الحر/): الترميز الأولي للفكرة نفسها؛ البرامج بيانات، ويحدث التفسير لاحقًا، ويمكن فحص البرامج.
- [المفسّر](../المفسّر/): النسخة الكائنية التوجه؛ ويستبدل النهائي بلا وسوم شجرة الصياغة بواجهة بوانٍ.
- [الموناد](../الموناد/): قدرة التسلسل التي تتطلبها برامج النهائي بلا وسوم من `F`.
- [حقن التبعيات](../حقن-التبعيات/): التقنية الأبسط حين يكون نوع الأثر ثابتًا.
- [الاستراتيجية](../الاستراتيجية/): تبديل خوارزمية خلف واجهة؛ ويبدّل النهائي بلا وسوم لغة كاملة.
- [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/): بديل معماري لإبقاء المنطق نقيًا دون تجريد نوع الأثر.
- [بديل الاختبار](../بديل-الاختبار/): الطريقة التقليدية لاستبدال المتعاونين؛ ومفسر الاختبار النقي بديل ملتزم بالقوانين تمامًا.

## المراجع وقراءات إضافية

- Jacques Carette وOleg Kiselyov وChung-chieh Shan، «Finally tagless, partially evaluated: Tagless staged interpreters for simpler typed languages»، *Journal of Functional Programming* 19(5)، Cambridge University Press، 2009. <https://doi.org/10.1017/S0956796809007205>
- Oleg Kiselyov، «Typed Tagless Final Interpreters»، ملاحظات محاضرات، في *Generic and Indexed Programming*، Lecture Notes in Computer Science 7470، Springer، 2012. <https://okmij.org/ftp/tagless-final/course/lecture.pdf>
- Oleg Kiselyov، «Tagless-Final Style»، أوراق وشيفرة مجمّعة. <https://okmij.org/ftp/tagless-final/>
- Paul Chiusano وRúnar Bjarnason، *Functional Programming in Scala*، Manning، 2014 (الطبعة الثانية مع Michael Pilquist، 2023). <https://www.manning.com/books/functional-programming-in-scala-second-edition>
- توثيق حزمة `mtl`، Hackage. <https://hackage.haskell.org/package/mtl>
- Typelevel، توثيق Cats Effect. <https://typelevel.org/cats-effect/>
- ويكيبيديا، «Expression problem». <https://en.wikipedia.org/wiki/Expression_problem>
- ويكيبيديا، «Type class». <https://en.wikipedia.org/wiki/Type_class>
