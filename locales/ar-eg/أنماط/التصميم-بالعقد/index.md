---
title: التصميم بالعقد
slug: التصميم-بالعقد
category: principles
kind: principle
summary: حدّد التزامات كل روتين وضماناته بوصفها شروطًا مسبقة، وشروطًا لاحقة، وثوابت، حتى يعرف المستدعون والمطبّقون بالضبط من المسؤول عن ماذا.
aliases:
  - التصميم بالعقد
  - البرمجة بالعقود
  - DbC
  - Design by Contract
  - Contract programming
  - Programming by contract
tags:
  - correctness
  - assertions
  - api-design
  - object-oriented-design
related:
  - مبدأ-استبدال-ليسكوف
  - الفشل-السريع
  - إدخال-تأكيد
  - فصل-الأوامر-عن-الاستعلامات
  - مبدأ-المتانة
  - العقود-الموجهة-من-المستهلك
  - النوع-الموسوم
  - حالة-النوع
---
# التصميم بالعقد

## ملخص

يعامل التصميم بالعقد (DbC) العلاقة بين روتين ومستدعيه كعقد تجاري. يعد المستدعي باستيفاء الشروط المسبقة للروتين؛ وفي المقابل، يعد الروتين بشروطه اللاحقة، ويُبقي كل كائن ثابت صنفه سليمًا بين الاستدعاءات. وتدوين هذه الشروط، وفحصها وقت التشغيل، يجعل المسؤولية صريحة: حين يسوء شيء، يخبرك العقد خطأ من هو.

## النص

لكل روتين عقد مكوّن من ثلاثة أنواع من التوكيدات:

- **[الشرط المسبق](https://en.wikipedia.org/wiki/Precondition)**: ما يجب أن يكون صحيحًا حين يُستدعى الروتين. وهو التزام المستدعي ومنفعة الروتين.
- **[الشرط اللاحق](https://en.wikipedia.org/wiki/Postcondition)**: ما يضمنه الروتين حين يعود عودة عادية. وهو التزام الروتين ومنفعة المستدعي.
- **[ثابت الصنف](https://en.wikipedia.org/wiki/Class_invariant)**: ما يصح على كل نسخة كلما لم يكن أي روتين عليها قيد التنفيذ. ويجوز لكل روتين عام افتراضه عند الدخول ويجب عليه استعادته عند الخروج.

تلي ذلك قاعدتان. يجب ألا يفحص الروتين شرطه المسبق دفاعيًا ثم يفعل شيئًا آخر؛ فإن انتُهك الشرط المسبق، فلدى المستدعي خطأ والاستجابة الصحيحة الإبلاغ عنه. وحين يعيد صنف فرعي تعريف روتين، لا يجوز له إلا إضعاف الشرط المسبق وتقوية الشرط اللاحق، حتى تظل الشيفرة المكتوبة مقابل عقد الأب تعمل.

## الأصل

صاغ برتراند ماير المصطلح وبنى المنهج في لغة البرمجة Eiffel في منتصف الثمانينيات. ووصفه في *Object-Oriented Software Construction* (1988؛ الطبعة الثانية 1997) وفي «Applying 'Design by Contract'»، المنشورة في *IEEE Computer* عام 1992. و«Design by Contract» علامة تجارية مسجلة لـEiffel Software، ولهذا تقول بعض اللغات والمكتبات الأخرى «البرمجة بالعقود» بدلًا منها.

تقوم الأفكار على عمل أسبق في صحة البرامج. فقد أظهر روبرت فلويد وتوني هور في أواخر الستينيات كيف يُستدل على البرامج بتوكيدات قبل كل عبارة وبعدها؛ ويكتب [منطق هور](https://en.wikipedia.org/wiki/Hoare_logic) هذا `{P} C {Q}`: إن صح P قبل الأمر C، صح Q بعده. وكانت مساهمة ماير جعل تلك التوكيدات جزءًا من التصميم كائني التوجه اليومي، قابلة للتنفيذ وقت التشغيل، وموروثة عبر تسلسلات الأصناف، ومرئية في التوثيق.

تستبق قاعدة التعاقد الفرعي [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/) كما صاغته باربرا ليسكوف وجانيت وينغ رسميًا عام 1994 باسم [التنويع الفرعي السلوكي](https://en.wikipedia.org/wiki/Behavioral_subtyping). وصاغ ماير أيضًا [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/)، ويتلاءم الاثنان: فالاستعلامات الخالية من الآثار الجانبية هي ما تستخدمه لكتابة العقود.

## الشرح

دون عقود، يواجه كل روتين السؤال نفسه: ماذا لو كانت مدخلاتي خاطئة؟ وتجيب الفرق عنه بلا اتساق. بعض الروتينات تفحص كل شيء، وبعضها لا يفحص شيئًا، وكثير منها يفحص بعض الأشياء في عدة طبقات. والنتيجة تحقق مكرر، ومعالجة أخطاء متناقضة، والأسوأ من ذلك كله، لا فهم مشترك لمن يُفترض أن يضمن ماذا.

يجيب DbC بتقسيم العمل. خذ دفتر مخزون بعملية `reserve(sku, quantity)`:

| | الالتزامات | المنافع |
| --- | --- | --- |
| **المستدعي** | تمرير SKU معروف وكمية موجبة لا تزيد عن المتاح | يُحجز المخزون، وينخفض العدد المتاح بتلك الكمية بالضبط |
| **الدفتر** | حجز تلك الكمية بالضبط وإبقاء الأعداد متسقة | لا يحتاج إلى معالجة SKU غير معروف، أو صفر، أو كميات سالبة |

الشرط المسبق للدفتر مشكلة المستدعي. فإن كان المستدعي قد يمرر كمية غير متاحة، فإنه يفحص أولًا (باستعلام مثل `available(sku)`) أو يستخدم عملية مختلفة مصممة لتلك الحالة (مثل `tryReserve`، التي يسمح عقدها بالفشل ويبلّغ عنه نتيجةً). وفي الحالتين، يعيش القرار في مكان واحد.

هذا تباين حاد مع [البرمجة الدفاعية](https://en.wikipedia.org/wiki/Defensive_programming)، التي تقول إن كل روتين ينبغي أن يحمي نفسه من أي مدخلات. حاجّ ماير بأن الفحوص الدفاعية الزائدة تضيف تعقيدًا دون أن تضيف صحة: فإن كان الشرط المسبق جزءًا من العقد، ففحصه داخل الروتين و«معالجة» الانتهاك يخفي خطأ المستدعي بدلًا من إصلاحه. وما زال DbC يفحص الشرط المسبق (على الأقل أثناء التطوير)، لكنه يعامل الانتهاك خطأً يُبلّغ عنه بصخب، وهذا [الفشل السريع](../الفشل-السريع/) مطبّقًا على العقود.

ويختلف أيضًا عن [مبدأ المتانة](../مبدأ-المتانة/) («كن متسامحًا فيما تقبله»). فمبدأ المتانة موقف للبروتوكولات عند حدود الثقة، حيث لا تستطيع إصلاح الطرف الآخر. وDbC للشيفرة التي مستدعوها جزء من البرنامج نفسه ويمكن إصلاحهم. فعند حد ثقة (مدخلات المستخدم، وطلبات الشبكة، والملفات)، تتحقق وتعيد أخطاء؛ وخلفه، تذكر العقود وتؤكدها.

يظهر مصطلح «العقد» أيضًا في [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/)، نمط اختبار ينشر فيه مستهلكو الخدمات توقعاتهم من واجهة برمجية. وتلك فكرة مختلفة على مستوى مختلف: تفحص شكل الرسائل بين الخدمات المنشورة، لا الشروط المنطقية للروتينات داخل برنامج واحد.

تخدم العقود عدة أغراض في وقت واحد:

- **المواصفة.** تقول بدقة ما يفعله الروتين، بإيجاز أكثر من النثر.
- **التوثيق.** تستطيع الأدوات استخراجها؛ ويراها القارئ بجانب التوقيع.
- **مساعدة الاختبار.** العقود المفحوصة وقت التشغيل تحوّل كل اختبار، وكل تشغيل يدوي، إلى فحص للمواصفة. والشرط اللاحق الفاشل يحدد الروتين المكسور بدقة.
- **مساعدة التصحيح.** الشرط المسبق المنتهك يلوم المستدعي؛ والشرط اللاحق أو الثابت المنتهك يلوم الروتين.

## مثال

لا تملك TypeScript صيغة عقود مدمجة، لكن دوال [التوكيد](https://en.wikipedia.org/wiki/Assertion_(software_development)) (نوع الإرجاع `asserts`، المضاف في TypeScript 3.7) توصلك أغلب الطريق، ويضيّق المترجم الأنواع بعدها. إليك وحدة عقود صغيرة ودفتر مخزون يستخدمها.

```typescript
// contracts.ts
export class ContractViolation extends Error {
  constructor(public readonly kind: "precondition" | "postcondition" | "invariant", message: string) {
    super(`${kind} violated: ${message}`);
    this.name = "ContractViolation";
  }
}

// Cheap checks always run; expensive ones can be disabled in production builds.
export const checkExpensiveContracts = process.env.CONTRACTS !== "cheap";

export function precondition(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContractViolation("precondition", message);
}

export function postcondition(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContractViolation("postcondition", message);
}

export function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContractViolation("invariant", message);
}
```

```typescript
// stock-ledger.ts
import { checkExpensiveContracts, invariant, postcondition, precondition } from "./contracts.js";

interface StockLevel { onHand: number; reserved: number }

export class StockLedger {
  private readonly levels = new Map<string, StockLevel>();

  // Queries: no side effects, safe to use inside contracts.
  knows(sku: string): boolean {
    return this.levels.has(sku);
  }

  available(sku: string): number {
    const level = this.levels.get(sku);
    return level ? level.onHand - level.reserved : 0;
  }

  receive(sku: string, quantity: number): void {
    precondition(Number.isInteger(quantity) && quantity > 0, `quantity must be a positive integer, got ${quantity}`);
    const before = this.available(sku);

    const level = this.levels.get(sku) ?? { onHand: 0, reserved: 0 };
    this.levels.set(sku, { ...level, onHand: level.onHand + quantity });

    postcondition(this.available(sku) === before + quantity, "available stock grows by the received quantity");
    this.checkInvariant();
  }

  reserve(sku: string, quantity: number): void {
    precondition(this.knows(sku), `unknown SKU ${sku}`);
    precondition(Number.isInteger(quantity) && quantity > 0, `quantity must be a positive integer, got ${quantity}`);
    precondition(quantity <= this.available(sku), `only ${this.available(sku)} of ${sku} available, asked for ${quantity}`);
    const before = this.available(sku);

    const level = this.levels.get(sku)!;
    this.levels.set(sku, { ...level, reserved: level.reserved + quantity });

    postcondition(this.available(sku) === before - quantity, "available stock shrinks by the reserved quantity");
    this.checkInvariant();
  }

  // A second operation whose contract allows the "not enough stock" case.
  tryReserve(sku: string, quantity: number): { ok: true } | { ok: false; available: number } {
    precondition(Number.isInteger(quantity) && quantity > 0, `quantity must be a positive integer, got ${quantity}`);
    const available = this.available(sku);
    if (!this.knows(sku) || quantity > available) return { ok: false, available };
    this.reserve(sku, quantity);
    return { ok: true };
  }

  private checkInvariant(): void {
    if (!checkExpensiveContracts) return;
    for (const [sku, { onHand, reserved }] of this.levels) {
      invariant(onHand >= 0 && reserved >= 0, `${sku}: counts must not be negative`);
      invariant(reserved <= onHand, `${sku}: reserved ${reserved} exceeds on hand ${onHand}`);
    }
  }
}
```

عند الحد، يتحقق معالج HTTP من المدخلات غير الموثوقة ويحوّل المشكلات إلى استجابات. وخلف الحد، تعتمد الشيفرة على العقود.

```typescript
// reserve-handler.ts
import { StockLedger } from "./stock-ledger.js";

const ledger = new StockLedger();
ledger.receive("MUG-001", 40);

export async function handleReserve(request: Request): Promise<Response> {
  const body = (await request.json()) as { sku?: unknown; quantity?: unknown };
  if (typeof body.sku !== "string" || typeof body.quantity !== "number" || !Number.isInteger(body.quantity) || body.quantity <= 0) {
    return Response.json({ error: "sku must be a string and quantity a positive integer" }, { status: 400 });
  }

  const result = ledger.tryReserve(body.sku, body.quantity);
  return result.ok
    ? Response.json({ reserved: body.quantity }, { status: 201 })
    : Response.json({ error: "insufficient stock", available: result.available }, { status: 409 });
}
```

لا يستدعي المعالج `reserve` أبدًا بكمية غير مفحوصة، فوصول `ContractViolation` إلى بيئة الإنتاج يعني خطأً برمجيًا، وينبغي تسجيله وإطلاق تنبيه بشأنه، لا عرضه للعميل على أنه «مخزون غير كافٍ». ولاحظ أيضًا أن `tryReserve` لها شرط مسبق أضعف من `reserve`: إنها العملية المصممة للمستدعين الذين لا يستطيعون معرفة التوافر مقدمًا.

تستطيع نقل بعض الشروط المسبقة إلى نظام الأنواع. فـ[النوع الموسوم](../النوع-الموسوم/) مثل `PositiveInt`، لا يُنشأ إلا بمُنشئ متحقق، يحوّل «يجب أن تكون الكمية عددًا صحيحًا موجبًا» من فحص وقت التشغيل إلى فحص وقت الترجمة، ونمط [حالة النوع](../حالة-النوع/) يفعل الشيء نفسه للشروط المسبقة عن حالة الكائن.

## متى تستخدمه

- لمنطق المجال ذي القواعد الحقيقية (مستويات المخزون، وأرصدة الحسابات، والجداول) حيث تُتلف القاعدة المنتهكة بصمت البيانات.
- لواجهات المكتبات والوحدات البرمجية التي يستخدمها مطورون آخرون، حيث تمنع الالتزامات الدقيقة سوء الاستخدام وتبادل اللوم.
- لتسلسلات الأصناف وتطبيقات الواجهات، لجعل قواعد قابلية الاستبدال صريحة وقابلة للفحص.
- لمسارات الشيفرة الصعب اختبارها بشمول، حيث تلتقط الشروط اللاحقة والثوابت المفحوصة وقت التشغيل الأخطاء أثناء الاستخدام والاختبار العاديين.
- لإعادة هيكلة الشيفرة القديمة، حيث توثّق إضافة التوكيدات ما تعلمته (انظر [إدخال تأكيد](../إدخال-تأكيد/)).

## متى لا تستخدمه

- بديلًا عن التحقق من المدخلات عند حدود الثقة. فمدخلات المستخدم، وحمولات الشبكة، والملفات يجب التحقق منها وتحويلها إلى استجابات خطأ، لا توكيدها.
- للشروط المتوقع فشلها في التشغيل العادي، مثل «العنصر متوفر في المخزون». نمذجها نتائج أو استثناءات في العقد، لا شروطًا مسبقة.
- للفحوص الباهظة لدرجة أنها تغيّر تعقيد الروتين (التحقق من ترتيب بإعادة الترتيب) في مسارات الإنتاج الساخنة. شغّلها في الاختبارات أو بنى التصحيح فقط.
- لطرق القراءة التافهة وحاملات البيانات البسيطة، حيث لن يفعل العقد إلا إعادة ذكر الشيفرة.
- حين يستطيع نظام الأنواع التعبير عن الشرط مباشرة. فضّل نوعًا على توكيد وقت التشغيل حيث تستطيع.

## تطبيق المبدأ

1. **ابدأ من الاستعلامات.** صمّم استعلامات خالية من الآثار الجانبية (`available` و`knows` و`isEmpty`) حتى يمكن التعبير عن العقود بها. وهنا يثبت فصل الأوامر عن الاستعلامات جدارته.
2. **اكتب شروطًا مسبقة يستطيع المستدعون فحصها.** يجب أن يكون الشرط المسبق شيئًا يستطيع المستدعي إرساءه أو اختباره باستعلامات عامة. وإلا فلا يمكن بأمانة أن يكون التزام المستدعي.
3. **اذكر الشروط اللاحقة بمصطلحات التغيير الملحوظ.** التقط قيم «ما قبل» التي تحتاجها (مثل `before` في المثال) وقارن بعد ذلك.
4. **افحص الثابت في نهاية كل روتين عام معدِّل.** أبقِه رخيصًا أو اجعله قابلًا للتبديل.
5. **قرّر ما يعمل في بيئة الإنتاج.** تُبقي فرق كثيرة الشروط المسبقة مفعّلة دائمًا (فهي عادةً رخيصة وتلتقط أخطاء التكامل) وتعطّل الشروط اللاحقة والثوابت الباهظة خارج الاختبارات. اجعل الخيار صريحًا، كما يفعل علم `CONTRACTS`.
6. **احترم قاعدة التعاقد الفرعي.** يجوز لتطبيق واجهة أو لصنف فرعي أن يقبل أكثر ويعد بأكثر، لا أن يقبل أقل أو يعد بأقل أبدًا.
7. **اجعل الانتهاكات صاخبة.** انتهاك العقد خطأ. سجّله مع السياق، وأفشِل الطلب أو المهمة، وأطلق تنبيهًا. ولا تلتقط `ContractViolation` وتتابع أبدًا.

## سوء التطبيق والحدود

أكثر سوء استخدام شيوعًا تحويل قواعد أعمال قد تفشل بشكل مشروع إلى شروط مسبقة، ثم التقاط الانتهاك لعرض رسالة للمستخدم. فهذا يجعل الاستثناءات تحمل تدفق التحكم العادي (انظر [الاستثناءات كتحكم في التدفق](../الاستثناءات-كتحكم-في-التدفق/)) ويطمس الخط بين الأخطاء والنتائج المتوقعة.

سوء استخدام آخر الآثار الجانبية داخل التوكيدات. فإن استدعى عقد شيئًا يغيّر الحالة، فتعطيل العقود يغيّر السلوك. ويجب ألا تستخدم العقود إلا استعلامات نقية.

العقود المفحوصة وقت التشغيل جيدة بقدر المسارات التي تمارسها فقط. فهي تلتقط الانتهاكات حين تحدث، لا قبل ذلك. والتحقق الساكن من العقود موجود (أدوات حول Eiffel، وAda SPARK، وDafny) لكنه نادر في شيفرة التطبيقات السائدة.

في اللغات دون دعم أصلي، تكون العقود غير مرئية للأدوات: لا تظهر في التوثيق المولَّد ولا تُورث تلقائيًا. وفي TypeScript، الصنف الفرعي الذي يعيد تعريف طريقة لا يرث استدعاءات `precondition` لدى الأب؛ ويجب أن تبني الشيفرة (مثلًا، طريقة عامة في الصنف الأساسي تفحص العقد وتستدعي خطافًا مجردًا محميًا) لجعل العقود تلتصق.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تقسيم واضح للمسؤولية بين المستدعي والروتين | شيفرة إضافية تُكتب وتُبقى متزامنة مع السلوك |
| تظهر الأخطاء قرب سببها، مع إسناد اللوم | كلفة وقت تشغيل، تفرض قرارات بشأن ما يُفحص في بيئة الإنتاج |
| تؤدي العقود دور توثيق دقيق قابل للتنفيذ | دون دعم لغوي، لا تُورث العقود ولا تستخرجها الأدوات |
| يزيل الفحوص الدفاعية الزائدة عبر الطبقات | إن أُسيء استخدامه للإخفاقات المتوقعة، يدفع الاستثناءات إلى التدفق العادي |
| يجعل قواعد قابلية الاستبدال صريحة للأصناف الفرعية والتطبيقات | لا يفحص إلا المسارات التي تشغّلها؛ وليس برهانًا |

التوتر المحوري بين الدقة والكلفة. فكل عقد تكتبه يثبّت السلوك بدقة أكبر ويلتقط أخطاء أكثر، وكل عقد شيفرة يجب صيانتها، وإن فُحصت وقت التشغيل، تنفيذها. أنفق العقود حيث تُتلف الافتراضات المنتهكة البيانات أو تضلل المستدعين، واستند إلى نظام الأنواع حيث يستطيع حمل الشرط، واترك الشيفرة التافهة وشأنها.

## أنماط ذات صلة

- [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/): قاعدة التنويع الفرعي التي تجعلها قاعدة التعاقد الفرعي في DbC ملموسة.
- [الفشل السريع](../الفشل-السريع/): كيف تستجيب لانتهاك عقد: توقف وأبلغ، لا تعرج متابعًا.
- [إدخال تأكيد](../إدخال-تأكيد/): إعادة الهيكلة التي تضيف فحوص العقود إلى شيفرة موجودة.
- [فصل الأوامر عن الاستعلامات](../فصل-الأوامر-عن-الاستعلامات/): المبدأ المرافق لدى ماير؛ الاستعلامات النقية تجعل العقود ممكنة.
- [مبدأ المتانة](../مبدأ-المتانة/): الموقف المعاكس، المناسب عند حدود البروتوكولات لا داخل برنامج.
- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): استخدام مختلف لـ«العقد»، لاختبار واجهات الخدمات البرمجية بين الفرق.
- [النوع الموسوم](../النوع-الموسوم/): ينقل الشروط المسبقة البسيطة من فحوص وقت التشغيل إلى الأنواع.
- [حالة النوع](../حالة-النوع/): يرمّز الشروط المسبقة عن حالة الكائن في نوعه.

## المراجع وقراءات إضافية

- Bertrand Meyer، *Object-Oriented Software Construction*، الطبعة الثانية، Prentice Hall، 1997. المعالجة المرجعية، بما فيها قواعد التعاقد الفرعي.
- Bertrand Meyer، «Applying 'Design by Contract'»، *IEEE Computer*، 25(10)، 1992. <https://doi.org/10.1109/2.161279>
- C. A. R. Hoare، «An Axiomatic Basis for Computer Programming»، *Communications of the ACM*، 12(10)، 1969. <https://doi.org/10.1145/363235.363259>
- Barbara Liskov وJeannette Wing، «A Behavioral Notion of Subtyping»، *ACM Transactions on Programming Languages and Systems*، 16(6)، 1994.
- Richard Mitchell وJim McKim، *Design by Contract, by Example*، Addison-Wesley، 2002.
- توثيق Eiffel، «ET: Design by Contract (tm), Assertions and Exceptions». <https://www.eiffel.org/doc/eiffel/ET-_Design_by_Contract_%28tm%29%2C_Assertions_and_Exceptions>
- ملاحظات إصدار TypeScript 3.7، «Assertion Functions». <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-7.html>
- ويكيبيديا، «Design by contract». <https://en.wikipedia.org/wiki/Design_by_contract>
