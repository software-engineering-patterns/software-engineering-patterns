---
title: الموناد الحر
slug: الموناد-الحر
category: functional
kind: pattern
summary: صِف برنامجًا بنية بيانات من التعليمات، ثم شغّله لاحقًا بأي مفسر تختاره.
aliases:
  - الموناد الحر
  - البنية الحرة
  - الموناد التشغيلي
  - Free Monad
  - Free Structure
  - Operational Monad
tags:
  - effects
  - interpreters
  - domain-specific-languages
  - testability
related:
  - الموناد
  - المفسّر
  - النهائي-دون-وسوم
  - الأمر
  - نوع-البيانات-الجبري
  - نواة-وظيفية-غلاف-أمري
  - الترامبولين
  - بديل-الاختبار
---
# الموناد الحر

## ملخص

يحوّل الموناد الحر تسلسلًا من الخطوات ذات الآثار («اقرأ مستوى المخزون، ثم احجز ثلاث وحدات، ثم سجّل النتيجة») إلى بيانات عادية: شجرة تعليمات تحمل كل خطوة فيها استمرارية للتالية. بناء تلك الشجرة لا يؤدي أي آثار. ويجتاز مفسر منفصل الشجرة ويقرر ما تعنيه كل تعليمة، فيمكن تشغيل برنامج العمل نفسه مقابل قاعدة بيانات حقيقية، أو تجهيزة اختبار في الذاكرة، أو طابعة تشغيل تجريبي.

## أسماء أخرى

البنية الحرة (free structure)، والموناد التشغيلي (operational monad). وتسمي بعض المكتبات الترميز باسم شكله، مثل «Freer» للمتغير الذي لا يحتاج نسخة دالّي، أو «البرنامج بيانات».

## الغرض

فصل *ما* يفعله برنامج عن *كيف* تُنفذ آثاره، بتمثيل البرنامج قيمة قابلة للفحص مبنية من مجموعة تعليمات صغيرة، وتوفير مفسر واحد أو أكثر يعطي تلك المجموعة معناها.

## المشكلة

تخيّل منطق الحجز في خدمة طلبات. لكل سطر في طلب تفحص كم وحدة متوفرة، وتحجز المخزون حين يكفي، وتسجّل طلبًا مؤجلًا حين لا يكفي، وتكتب سطر سجل تدقيق في الحالتين. تستدعي النسخة الأولى عميل قاعدة بيانات المخزون والمسجّل مباشرة:

- تحتاج اختبارات الوحدة قاعدة بيانات، أو كومة بدائل وهمية يجب أن يطابق ترتيب استدعاءاتها التنفيذ بالضبط.
- يطلب مدير منتج معاينة «ماذا سيحدث» قبل الالتزام بطلب جملة كبير، والطريقة الوحيدة للحصول عليها نسخ المنطق إلى دالة ثانية تتخطى الكتابات.
- يريد فريق العمليات تغليف كل استدعاء مخزون بمهلة، ونطاق تتبع، وإعادة. ويُرش ذلك التغليف عبر شيفرة العمل لأن الاستدعاءات تحدث في السطر.

المشكلة الأعمق أن قرار العمل وفعل تنفيذه مندمجان. حالما تستدعي الشيفرة `reserve()`، يكون الحجز قد حدث. ولا شيء يستطيع النظر في الخطة قبل أن تعمل.

## السياق والقوى المؤثرة

- **ينبغي أن تكون قواعد العمل قابلة للاختبار بلا بنية تحتية.** تريد تأكيد «السطر الناقص ينتج طلبًا مؤجلًا» دون تشغيل PostgreSQL.
- **يحتاج المنطق نفسه عدة استراتيجيات تنفيذ.** يريد الإنتاج، والاختبارات، والمعاينات، وإعادات التشغيل الدفعية كلها الخطوات نفسها بآثار مختلفة.
- **التسلسل مهم.** تعتمد الخطوات اللاحقة على النتائج السابقة (لا تستطيع تقرير الحجز حتى تعرف مستوى المخزون)، فقائمة أوامر مسطحة لا تكفي.
- **تريد الاهتمامات الشاملة موطنًا واحدًا.** التتبع، والإعادات، والمقاييس أسهل إضافة في مفسر واحد منها عند كل موضع استدعاء.
- **للتحويل غير المباشر كلفة.** تخصص كل خطوة الآن كائنًا وإغلاقًا، وتشير آثار المكدس إلى المفسر بدلًا من شيفرة العمل.
- **تشكّل لغتك الكلفة.** لدى Haskell وScala آليات الأنواع لجعل الترميز عامًا؛ وفي TypeScript تكتب أكثر قليلًا يدويًا.

## الحل

عرّف العمليات التي يحتاجها مجالك مجموعة مغلقة من أنواع التعليمات، [نوع بيانات جبريًا](https://en.wikipedia.org/wiki/Algebraic_data_type). تحمل كل تعليمة مدخلاتها واستمرارية: دالة من نتيجة التعليمة إلى بقية البرنامج. ثم عرّف نوع برنامج بحالتين:

- **Pure**: البرنامج منتهٍ ويحمل نتيجته.
- **Step**: للبرنامج تعليمة واحدة ليؤديها، تعطي استمراريتها البرنامج المتبقي.

وفوق ذلك، اكتب `pure` و`flatMap`، اللتين تجعلان نوع البرنامج [الموناد](../الموناد/)، فيمكن تسلسل الخطوات ويمكن أن تعتمد الخطوات اللاحقة على النتائج السابقة. يُسمى الموناد «حرًا» لأنه لا يضيف معنى خاصًا به: إنه الموناد الأعم الذي تستطيع بناءه من مجموعة التعليمات، بمعنى [الكائن الحر](https://en.wikipedia.org/wiki/Free_object) في الجبر. ويأتي كل المعنى من المفسر.

المشاركون:

- **مجموعة التعليمات (الجبر)**: نوع البيانات الذي يسرد كل عملية، مثل `GetStock` و`Reserve` و`Log`.
- **البرنامج**: الموناد الحر على مجموعة التعليمات تلك، مبنيًا من `pure` و`flatMap` وباني ذكي واحد لكل تعليمة.
- **برامج العمل**: دوال عادية تُرجع برامج، مركبة من البواني الذكية.
- **المفسرات**: دوال تجتاز برنامجًا وتؤدي كل تعليمة أو تحاكيها، منتجةً `Promise`، أو نتيجة اختبار، أو سجلًا بالأفعال المخططة، أو أي شيء آخر.

المونادات الحرة القريب الوظيفي لنمطي [الأمر](../الأمر/) و[المفسّر](../المفسّر/): تصبح الأوامر بيانات، ويقيّم مفسر لغة صغيرة. وما يضيفه الموناد الحر التسلسل مع تبعية البيانات، فيستطيع أمر تقرير الأمر التالي من نتيجة السابق.

## البنية

```mermaid
flowchart LR
    BP[Business program] -->|builds| P[Program value: tree of instructions]
    P --> I1[Production interpreter]
    P --> I2[Test interpreter]
    P --> I3[Dry-run interpreter]
    I1 --> DB[(Inventory database)]
    I1 --> LOG[Logger]
    I2 --> MEM[In-memory stock map]
    I3 --> PLAN[List of planned actions]
```

لا يلمس برنامج العمل قاعدة البيانات أبدًا. إنه يُرجع قيمة. ويطابق كل مفسر على التعليمة الحالية، ويحصل على نتيجة بطريقته (استدعاء شبكة، أو بحث في خريطة، أو جواب معلّب)، ويغذي تلك النتيجة للاستمرارية، ويكرر حتى يصل إلى `Pure`. ولأن المفسر حلقة لا استدعاءات متداخلة، فهو يبقي أيضًا البرامج العميقة خارج مكدس الاستدعاءات، كثيرًا مثل [الترامبولين](../الترامبولين/).

## مثال

ليس لـTypeScript أنواع عالية الرتبة، فيخصص هذا المثال الموناد الحر لمجموعة تعليمات واحدة بدلًا من كتابة `Free<F, A>` عام. وهكذا تستخدم معظم قواعد شيفرة TypeScript الفكرة عمليًا.

```typescript
// The instruction set. Each instruction holds its inputs and a continuation.
type InventoryOp<Next> =
  | { readonly kind: "getStock"; readonly sku: string; readonly next: (onHand: number) => Next }
  | {
      readonly kind: "reserve";
      readonly sku: string;
      readonly quantity: number;
      readonly next: (reservationId: string) => Next;
    }
  | { readonly kind: "log"; readonly message: string; readonly next: () => Next };

// The free monad over InventoryOp.
type Program<A> =
  | { readonly tag: "pure"; readonly value: A }
  | { readonly tag: "step"; readonly op: InventoryOp<Program<A>> };

function mapOp<A, B>(op: InventoryOp<A>, f: (a: A) => B): InventoryOp<B> {
  switch (op.kind) {
    case "getStock":
      return { kind: "getStock", sku: op.sku, next: (onHand) => f(op.next(onHand)) };
    case "reserve":
      return { kind: "reserve", sku: op.sku, quantity: op.quantity, next: (id) => f(op.next(id)) };
    case "log":
      return { kind: "log", message: op.message, next: () => f(op.next()) };
  }
}

const pure = <A>(value: A): Program<A> => ({ tag: "pure", value });

function flatMap<A, B>(program: Program<A>, f: (a: A) => Program<B>): Program<B> {
  return program.tag === "pure"
    ? f(program.value)
    : { tag: "step", op: mapOp(program.op, (rest) => flatMap(rest, f)) };
}

// Smart constructors: one per instruction.
const getStock = (sku: string): Program<number> =>
  ({ tag: "step", op: { kind: "getStock", sku, next: (onHand) => pure(onHand) } });
const reserve = (sku: string, quantity: number): Program<string> =>
  ({ tag: "step", op: { kind: "reserve", sku, quantity, next: (id) => pure(id) } });
const log = (message: string): Program<void> =>
  ({ tag: "step", op: { kind: "log", message, next: () => pure(undefined) } });
```

يُقرأ منطق العمل كشيفرة تسلسلية عادية، إلا أنه يُرجع وصفًا بدلًا من أداء العمل.

```typescript
interface OrderLine { sku: string; quantity: number }

type LineOutcome =
  | { status: "reserved"; sku: string; reservationId: string }
  | { status: "backordered"; sku: string; shortBy: number };

function reserveLine(line: OrderLine): Program<LineOutcome> {
  return flatMap(getStock(line.sku), (onHand) => {
    if (onHand < line.quantity) {
      const shortBy = line.quantity - onHand;
      return flatMap(log(`backorder ${line.sku}: short by ${shortBy}`), () =>
        pure<LineOutcome>({ status: "backordered", sku: line.sku, shortBy }),
      );
    }
    return flatMap(reserve(line.sku, line.quantity), (reservationId) =>
      flatMap(log(`reserved ${line.quantity} x ${line.sku} as ${reservationId}`), () =>
        pure<LineOutcome>({ status: "reserved", sku: line.sku, reservationId }),
      ),
    );
  });
}

function reserveOrder(lines: readonly OrderLine[]): Program<LineOutcome[]> {
  return lines.reduce<Program<LineOutcome[]>>(
    (acc, line) => flatMap(acc, (done) => flatMap(reserveLine(line), (outcome) => pure([...done, outcome]))),
    pure([]),
  );
}
```

الآن المفسرات. يؤدي مفسر الإنتاج إدخالًا وإخراجًا حقيقيًا. ومفسر الاختبار دالة نقية على خريطة في الذاكرة. وكلاهما حلقتان، فلا ينمّي الطلب الطويل المكدس أثناء التشغيل.

```typescript
interface InventoryClient {
  stockLevel(sku: string): Promise<number>;
  createReservation(sku: string, quantity: number): Promise<string>;
}

async function runWithClient<A>(
  program: Program<A>,
  client: InventoryClient,
  logger: (message: string) => void,
): Promise<A> {
  let current = program;
  while (current.tag === "step") {
    const op = current.op;
    switch (op.kind) {
      case "getStock":
        current = op.next(await client.stockLevel(op.sku));
        break;
      case "reserve":
        current = op.next(await client.createReservation(op.sku, op.quantity));
        break;
      case "log":
        logger(op.message);
        current = op.next();
        break;
    }
  }
  return current.value;
}

interface TestRun<A> { result: A; stock: Map<string, number>; logs: string[] }

function runInMemory<A>(program: Program<A>, initialStock: ReadonlyMap<string, number>): TestRun<A> {
  const stock = new Map(initialStock);
  const logs: string[] = [];
  let nextId = 1;
  let current = program;
  while (current.tag === "step") {
    const op = current.op;
    switch (op.kind) {
      case "getStock":
        current = op.next(stock.get(op.sku) ?? 0);
        break;
      case "reserve":
        stock.set(op.sku, (stock.get(op.sku) ?? 0) - op.quantity);
        current = op.next(`test-res-${nextId++}`);
        break;
      case "log":
        logs.push(op.message);
        current = op.next();
        break;
    }
  }
  return { result: current.value, stock, logs };
}

// Usage
const order: OrderLine[] = [
  { sku: "MUG-01", quantity: 2 },
  { sku: "TEE-XL", quantity: 5 },
];
const plan = reserveOrder(order); // nothing has happened yet

const preview = runInMemory(plan, new Map([["MUG-01", 10], ["TEE-XL", 3]]));
console.log(preview.result);
// [{ status: "reserved", ... }, { status: "backordered", sku: "TEE-XL", shortBy: 2 }]

declare const inventoryClient: InventoryClient;
const outcomes = await runWithClient(plan, inventoryClient, (m) => console.info(m));
```

خدمت قيمة `plan` نفسها معاينةً وتشغيلًا حقيقيًا. ويؤدي مفسر الاختبار دور ميزة «ماذا سيحدث» من بيان المشكلة، بمعطى لقطة من المخزون الحالي.

## متى تستخدمه

- حين تكون لديك مجموعة صغيرة مستقرة من عمليات المجال وعدة طرق تحتاج تشغيلها بها: الإنتاج، والاختبارات، والمحاكاة، وإعادة التشغيل، أو تقدير الكلفة.
- حين تريد فحص برنامج، أو تسجيله، أو تحسينه، أو تحويله قبل أن يعمل، مثلًا تجميع عدة استدعاءات `getStock` في استعلام واحد.
- حين تبني [لغة خاصة بالمجال](https://en.wikipedia.org/wiki/Domain-specific_language) مضمّنة لسير العمل، أو سيناريوهات الاختبار، أو الترحيلات، وتعتمد الخطوات على نتائج بعضها.
- حين يعمل فريقك أصلًا في Haskell، أو Scala، أو PureScript، حيث تجعل المكتبات الترميز رخيصًا.
- حين تحتاج تسلسل سير عمل معلق عند خطوة معروفة، وهذا أسهل بكثير حين يكون سير العمل بيانات.

## متى لا تستخدمه

- حين يكون للشيفرة استراتيجية تنفيذ واحدة و[حقن التبعيات](https://en.wikipedia.org/wiki/Dependency_injection) العادي لواجهة يجعلها قابلة للاختبار أصلًا. فتمرير `InventoryClient` زائف أبسط.
- حين يكون الأداء ضيقًا. فكل خطوة تخصص كائنات وإغلاقات، ويضيف المفسر توزيعًا لكل تعليمة.
- حين تتغير مجموعة التعليمات كثيرًا أو يجب جمعها مع كثير غيرها. يحتاج جمع مجموعات التعليمات نواتج مشتركة وآليات حقن («data types à la carte» لـSwierstra)، وهي ثقيلة في TypeScript.
- حين يكون فريقك غير مألوف بالشيفرة الموناديّة والبديل، [النهائي دون وسوم](../النهائي-دون-وسوم/) أو تقسيم [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/) بسيط، سيحقق قابلية الاختبار نفسها بمراسم أقل.
- حين تحتاج تصحيحًا غنيًا. فآثار المكدس عبر حلقة مفسر تقول القليل عن أي سطر عمل أنتج خطأً.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| منطق العمل بيانات نقية، قابل للاختبار بلا بدائل وهمية وبلا إدخال وإخراج | شيفرة متكررة: أنواع التعليمات، وتعيين الدالّي، والبواني الذكية |
| برنامج واحد، ومفسرات كثيرة (الإنتاج، والاختبار، والمعاينة، والتدقيق) | عبء تخصيص وتوزيع مع كل خطوة |
| يمكن فحص البرامج وإعادة كتابتها قبل أن تعمل | البرامج المبنية بـ`flatMap` معتمة بعد الخطوة التالية، فالتحليل الساكن محدود |
| تعيش الاهتمامات الشاملة في مفسر واحد بدلًا من كل موضع استدعاء | جمع عدة مجموعات تعليمات محرج بلا دعم لغوي |
| حلقات المفسرات آمنة للمكدس للبرامج التسلسلية الطويلة | يشير التصحيح وآثار المكدس إلى المفسر، لا شيفرة العمل |

التوتر المحوري بين المرونة والمباشرة. يعطيك الموناد الحر أقصى حرية لإعادة تفسير برنامج، لأن البرنامج ليس إلا بيانات. وتدفع ثمن تلك الحرية تحويلًا غير مباشر في كل سطر. أنفقها حيث تستخدم فعلًا أكثر من مفسر، أو حيث يكون فحص الخطة قبل التنفيذ ميزة حقيقية. وإن كان هدفك الوحيد اختبار الوحدة، فواجهة محقونة أو [بديل الاختبار](../بديل-الاختبار/) أرخص وسيفهمها معظم القراء بنظرة.

## ملاحظات التنفيذ

- **أبقِ مجموعة التعليمات صغيرة وعلى شكل المجال.** `Reserve` أفضل من `SqlQuery`؛ فالتعليمة العامة تسرّب البنية التحتية عائدةً إلى برنامج العمل.
- **اكتب المفسرات حلقاتٍ.** يفيض المفسر التكراري المكدس على البرامج الطويلة. وتعالج الحلقة في المثال خطوة واحدة في كل مرة.
- **`flatMap` المتداخلة يسارًا تربيعية.** طي قائمة طويلة في `flatMap(flatMap(flatMap(...)))`، كما يفعل `reserveOrder`، يعيد اجتياز الخطوات السابقة. وللمدخلات الكبيرة، استخدم ترميز «Freer» أو بأسلوب codensity يخزّن الاستمراريات في طابور، كما وُصف في «Freer Monads, More Extensible Effects» لـKiselyov وIshii.
- **فكّر في صياغة المولّدات.** تستخدم مكتبات مثل Effect `function*` و`yield*` لإعطاء الشيفرة الموناديّة مظهرًا تسلسليًا، ما يزيل معظم التداخل المعروض أعلاه.
- **يمكن تحليل الأجزاء التطبيقية.** إن كانت بعض الخطوات مستقلة، فبنية تطبيقية (بدلًا من موناديّة) تتيح لمفسر رؤيتها كلها دفعة واحدة وتجميعها أو توزيعها بالتوازي. انظر [الدالّي التطبيقي](../الدالّي-التطبيقي/).
- **اختبر المفسر منفصلًا.** تُختبر برامج العمل بالمفسر في الذاكرة؛ ويحصل مفسر الإنتاج على اختبار تكامل صغير مقابل بنية تحتية حقيقية.

## استخدامات معروفة

- توفر حزمة `free` في Haskell `Free` و`F` (بترميز Church) وبنى ذات صلة، وتُستخدم على نطاق واسع للغات الخاصة بالمجال المضمّنة.
- توفر Cats `Free` لـScala، بتوثيق يمر عبر لغة خاصة بمخزن مفاتيح وقيم.
- قدّمت Scalaz `Free` إلى نظام Scala البيئي، واستخدمها «Stackless Scala With Free Monads» لـRúnar Bjarnason للترامبولين الآمن للمكدس على آلة Java الافتراضية.
- تبني مكتبات الآثار في Haskell مثل `freer-simple` و`polysemy` على أفكار المونادات الحرة وFreer لتركيب الآثار.

## أنماط ذات صلة

- [الموناد](../الموناد/): الموناد الحر هو الموناد الذي تحصل عليه من مجموعة تعليمات بلا قواعد إضافية.
- [النهائي دون وسوم](../النهائي-دون-وسوم/): البديل الرئيسي؛ يستخدم واجهة عمليات بدلًا من بنية بيانات، مقايضًا قابلية الفحص بتخصيص أقل وتركيب أسهل.
- [المفسّر](../المفسّر/): السلف الكائني التوجه؛ والموناد الحر مفسر تدعم لغته التسلسل بالنتائج.
- [الأمر](../الأمر/): التعليمات في موناد حر أوامر ملحقة بها استمراريات.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): مجموعة التعليمات نوع مجموع.
- [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/): طريقة أخف لإبقاء منطق العمل نقيًا؛ والمفسر هو الغلاف.
- [الترامبولين](../الترامبولين/): حلقة المفسر ترامبولين يبقي البرامج العميقة خارج المكدس.
- [بديل الاختبار](../بديل-الاختبار/): الطريقة الأبسط الكائنية التوجه لتبديل البنية التحتية في الاختبارات.

## المراجع وقراءات إضافية

- Wouter Swierstra، «Data types à la carte»، *Journal of Functional Programming* 18(4)، Cambridge University Press، 2008. الورقة التي أظهرت كيف تُبنى المونادات الحرة وتُجمع على مجموعات تعليمات قابلة للتركيب. <https://doi.org/10.1017/S0956796808006758>
- Gabriella Gonzalez، «Why free monads matter»، Haskell for all، 2012. <https://haskellforall.com/2012/06/you-could-have-invented-free-monads>
- Gabriella Gonzalez، «Purify code using free monads»، Haskell for all، 2012. <https://haskellforall.com/2012/07/purify-code-using-free-monads>
- Rúnar Óli Bjarnason، «Stackless Scala With Free Monads»، 2012. يقدم الموناد الحر ترامبولينًا لأمان المكدس على آلة Java الافتراضية.
- Oleg Kiselyov وHiromi Ishii، «Freer Monads, More Extensible Effects»، Haskell Symposium، ACM، 2015.
- Paul Chiusano وRúnar Bjarnason، *Functional Programming in Scala*، Manning، 2014 (الطبعة الثانية مع Michael Pilquist، 2023)، الفصل عن الآثار الخارجية والإدخال والإخراج. <https://www.manning.com/books/functional-programming-in-scala-second-edition>
- توثيق Cats، «Free Monad». <https://typelevel.org/cats/datatypes/freemonad.html>
- Edward Kmett، توثيق حزمة `free`، Hackage. <https://hackage.haskell.org/package/free>
- ويكيبيديا، «Monad (functional programming)». <https://en.wikipedia.org/wiki/Monad_(functional_programming)>
