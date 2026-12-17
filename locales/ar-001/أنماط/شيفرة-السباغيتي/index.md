---
title: شيفرة السباغيتي
slug: شيفرة-السباغيتي
category: anti-patterns
kind: anti-pattern
summary: كود تدفق التحكم فيه متشابك بالأعلام، والقفزات، والحالة المشتركة إلى حد أنك لا تستطيع تتبع مسار فيه دون تتبع كل سطر.
aliases:
  - شيفرة السباغيتي
  - Spaghetti Code
tags:
  - control-flow
  - readability
  - maintainability
  - structured-programming
  - refactoring
related:
  - كرة-الطين-الكبيرة
  - شيفرة-السهم
  - الدالة-الطويلة
  - التعقيد-الشرطي
  - جحيم-الاستدعاءات-الراجعة
  - تفكيك-الشرط
  - استبدال-الشرط-المتداخل-بعبارات-الحراسة
  - آلة-الحالات-المحدودة
---
# شيفرة السباغيتي

## ملخص

شيفرة السباغيتي كود يلتف [تدفق التحكم](https://en.wikipedia.org/wiki/Control_flow) فيه على نفسه مرارًا حتى إن شد خيط واحد يحرّك الطبق كله. يقفز التنفيذ بين الفروع، وتغيّر أعلام مضبوطة في مكان قرارات تُتخذ بعيدًا، وتُعدَّل متغيرات مشتركة من مسارات كثيرة. ما زلت تستطيع تشغيله، وقد يكون صحيحًا حتى، لكن لا أحد يستطيع قراءته من الأعلى إلى الأسفل والتنبؤ بما يفعله.

## أسماء أخرى

لا يوجد اسم بديل شائع لشيفرة السباغيتي نفسها، لكن لها عائلة من أبناء عمومة المعكرونة في فولكلور المطورين. تصف «شيفرة اللازانيا» (lasagna code) طبقات رقيقة كثيرة جدًا، وتصف «شيفرة الرافيولي» (ravioli code) سربًا من الكائنات الصغيرة يصعب تتبع تفاعلاتها. وتلك مشكلات مختلفة، ولا تتعلق بالتدفق المتشابك إلا السباغيتي.

## الأعراض

- **تحتاج مصحِّحًا لفهمه.** قراءة الكود لا تخبرك أي مسار يعمل لمدخل معين؛ يجب أن تتنقل فيه خطوة خطوة.
- **أعلام توجّه الكود اللاحق.** قيم منطقية مثل `done`، و`skip`، و`retry`، و`isSpecial` تُضبط في فرع وتُفحص بعد عدة فروع، فيعتمد معنى السطر على التاريخ.
- **تداخل عميق.** شروط داخل حلقات داخل شروط، الشكل المعروف بـ[شيفرة السهم](../شيفرة-السهم/).
- **قفزات من المنتصف.** `break` و`continue` بوسوم، وعودات مبكرة مدفونة على أعماق مختلفة، واستثناءات تُرمى للهروب من الحلقات (انظر [الاستثناءات كتحكم في التدفق](../الاستثناءات-كتحكم-في-التدفق/)). وفي اللغات الأقدم، `goto`.
- **متغيرات يُعاد استخدامها لأغراض مختلفة.** يحمل `result` عددًا، ثم نص حالة، ثم خطأً.
- **دوال طويلة جدًا.** تزدهر السباغيتي في [الدالة الطويلة](../الدالة-الطويلة/)، لأن التشابكات تحتاج مساحة.
- **مقاييس تعقيد عالية.** يعدّ [التعقيد الدوري](https://en.wikipedia.org/wiki/Cyclomatic_complexity) (cyclomatic complexity)، الذي قدمه Thomas McCabe عام 1976، المسارات المستقلة عبر دالة. والقيم بالعشرات شائعة في شيفرة السباغيتي.
- **في الكود كائني التوجه، كائنات هي في الحقيقة إجراءات.** يصف Brown وآخرون السباغيتي كائنية التوجه بأنها أصناف مسماة بأسماء عمليات، بطرق طويلة، واستخدام قليل للوراثة أو [تعدد الأشكال](https://en.wikipedia.org/wiki/Polymorphism_(computer_science))، وعلاقات قليلة بين الكائنات.
- **تشابكات غير متزامنة.** استدعاءات راجعة متداخلة وسلاسل وعود تتفرع وتلتقي، التنويعة غير المتزامنة المعروفة بـ[جحيم الاستدعاءات الراجعة](../جحيم-الاستدعاءات-الراجعة/).

## الأسباب

- **الترقيع بدلًا من إعادة التصميم.** يضيف كل إصلاح خلل `if` أخرى عند النقطة التي ظهر فيها العرض. وبعد بضع سنوات، ترمّز الدالة تاريخ أخطائها كاملًا.
- **متطلبات نمت من حالة واحدة إلى حالات كثيرة.** كُتب الكود لشركة شحن واحدة، ثم أُلحقت شركة ثانية بعلم، ثم ثالثة بعلم آخر.
- **لا نموذج للحالات المعنية.** حين يكون للمجال حالات وانتقالات (طلب، أو شحنة، أو دفعة) لكن الكود لا يمثلها صراحة، تنتهي الحالات مرمّزة تركيباتٍ من القيم المنطقية.
- **الخوف من تغيير البنية.** دون اختبارات، تبدو إعادة الهيكلة خطرة، فيضيف المطورون فروعًا بدلًا من ذلك.
- **قلة الخبرة أو عادات اللغة.** المطورون الذين تعلموا بلغات فيها `goto` أو متغيرات عامة، أو الذين لم يُشرح لهم قط [البرمجة المهيكلة](https://en.wikipedia.org/wiki/Structured_programming)، قد لا يتعرفون على التشابك مشكلةً.
- **ضغط الوقت.** فك التشابك يستغرق وقت تفكير؛ وإضافة فرع تستغرق دقيقة.

## العواقب

- **تختبئ الأخطاء في تركيبات المسارات.** مع اثني عشر علمًا، ينفجر عدد المسارات الممكنة. ولم يُختبر كثير منها قط، وبعضها ينتج هراءً.
- **الإصلاحات تسبب تراجعات.** تغيير فرع واحد يبدّل علمًا يعتمد عليه فرع آخر، فيكسر إصلاح في مكان شيئًا آخر في الدالة نفسها.
- **المراجعة غير فعالة.** لا يستطيع مراجع يقرأ فرقًا رؤية أي المسارات يؤثر فيها، فتوافق المراجعات على تغييرات لا تفهمها.
- **الاختبار يحتاج حالات شاملة.** لأن السلوك يعتمد على التاريخ، تحتاج اختبارات الوحدات إعدادًا طويلًا للوصول إلى حالة معينة، وتجمّل أرقام التغطية الوضع الحقيقي.
- **تتكون جزر معرفة.** يصبح الشخص الوحيد الذي يفهم الدالة مالكها الدائم.

شيفرة السباغيتي مشكلة على مستوى الكود. وحين يظهر الافتقار نفسه للبنية بين الوحدات، باعتماديات تجري في كل اتجاه، يكون لديك [كرة الطين الكبيرة](../كرة-الطين-الكبيرة/). ويظهر الاثنان عادةً معًا، لكنك تستطيع إصلاح السباغيتي دالة دالة، وهو ما يجعلها مكانًا جيدًا للبدء.

## مثال

تتلقى خدمة لوجستية أحداث تتبع من شركات الشحن وتحدّث الشحنات. بدأت الدالة أدناه صغيرة واستوعبت حالة خاصة لكل حادث.

```typescript
type CarrierEvent = {
  trackingNumber: string;
  carrier: "acme" | "rapid" | "postal";
  code: string;
  occurredAt: string;
};

type ShipmentStatus = "label-created" | "in-transit" | "out-for-delivery" | "delivered" | "exception" | "returned";

interface Shipment { id: string; status: ShipmentStatus; attempts: number; customerEmail: string }

declare const shipments: {
  find(trackingNumber: string): Promise<Shipment | undefined>;
  save(s: Shipment): Promise<void>;
};
declare function notify(email: string, message: string): Promise<void>;

export async function handleCarrierEvents(events: CarrierEvent[]): Promise<number> {
  let processed = 0;
  let notifyCustomer = false;
  let msg = "";
  outer: for (const e of events) {
    const s = await shipments.find(e.trackingNumber);
    if (s) {
      if (s.status !== "delivered" && s.status !== "returned") {
        let code = e.code;
        if (e.carrier === "rapid") {
          if (code === "D1" || code === "D2") code = "DL";
          else if (code === "OFD") code = "OD";
        } else if (e.carrier === "postal") {
          if (code.startsWith("9")) { code = "EX"; }
        }
        if (code === "DL") {
          s.status = "delivered";
          notifyCustomer = true;
          msg = "Your package was delivered";
        } else if (code === "OD") {
          if (s.status === "exception") {
            msg = "";
            continue outer; // ignore, exception wins until support clears it
          }
          s.status = "out-for-delivery";
          notifyCustomer = s.attempts === 0;
          msg = "Out for delivery today";
        } else if (code === "EX") {
          s.attempts++;
          if (s.attempts >= 3) {
            s.status = "returned";
            msg = "Your package is being returned";
            notifyCustomer = true;
          } else {
            s.status = "exception";
          }
        } else {
          if (s.status === "label-created") s.status = "in-transit";
          else { processed++; continue; }
        }
        await shipments.save(s);
        if (notifyCustomer && msg) await notify(s.customerEmail, msg);
        processed++;
      }
    }
  }
  return processed;
}
```

جرّب الإجابة عن بضعة أسئلة من الكود وحده. بعد حدث «EX» بأقل من ثلاث محاولات، هل يُشعَر العميل؟ يعتمد ذلك على ما إذا كان حدث سابق في الدفعة نفسها قد ضبط `notifyCustomer` على true، لأن العلم لا يُعاد ضبطه أبدًا. هل تستطيع شحنة مرتجعة العودة إلى قيد النقل؟ لا، لكنك لا تعرف ذلك إلا من شرط قبل اثني عشر سطرًا. هل يُعدّ حدث مجهول لشحنة قيد النقل معالجًا؟ نعم، عبر `continue` يتخطى الحفظ. وكل واحدة من هذه الإجابات تتطلب تتبعًا، والأولى خلل ظل يرسل رسائل «خارج للتوصيل اليوم» قديمة.

## الحل بعد إعادة الهيكلة

يأتي التشابك من ثلاثة اهتمامات مضفورة معًا: ترجمة رموز شركات الشحن، وتقرير الحالة التالية للشحنة، وتنفيذ الآثار الجانبية. افصلها، واجعل الحالات صريحة بـ[آلة الحالات المحدودة](../آلة-الحالات-المحدودة/). واستخدم [تفكيك الشرط](../تفكيك-الشرط/) و[استبدال الشرط المتداخل بعبارات الحراسة](../استبدال-الشرط-المتداخل-بعبارات-الحراسة/) لتسطيح ما تبقى.

```typescript
type Signal = "delivered" | "out-for-delivery" | "exception" | "scan";

const carrierCodes: Record<CarrierEvent["carrier"], (code: string) => Signal> = {
  acme: (c) => (c === "DL" ? "delivered" : c === "OD" ? "out-for-delivery" : c === "EX" ? "exception" : "scan"),
  rapid: (c) => (c === "D1" || c === "D2" ? "delivered" : c === "OFD" ? "out-for-delivery" : "scan"),
  postal: (c) => (c.startsWith("9") ? "exception" : c === "DL" ? "delivered" : "scan"),
};

type Transition = { status: ShipmentStatus; attempts: number; notice?: string };

const MAX_ATTEMPTS = 3;

// Pure: given the current shipment and a signal, decide what happens next.
export function nextState(s: Shipment, signal: Signal): Transition | undefined {
  if (s.status === "delivered" || s.status === "returned") return undefined;

  switch (signal) {
    case "delivered":
      return { status: "delivered", attempts: s.attempts, notice: "Your package was delivered" };
    case "out-for-delivery":
      if (s.status === "exception") return undefined;
      return {
        status: "out-for-delivery",
        attempts: s.attempts,
        notice: s.attempts === 0 ? "Out for delivery today" : undefined,
      };
    case "exception": {
      const attempts = s.attempts + 1;
      return attempts >= MAX_ATTEMPTS
        ? { status: "returned", attempts, notice: "Your package is being returned" }
        : { status: "exception", attempts };
    }
    case "scan":
      return s.status === "label-created" ? { status: "in-transit", attempts: s.attempts } : undefined;
  }
}

// Imperative shell: load, decide, save, notify. One event at a time, no carried flags.
export async function handleCarrierEvents(events: CarrierEvent[]): Promise<number> {
  let applied = 0;
  for (const event of events) {
    const shipment = await shipments.find(event.trackingNumber);
    if (!shipment) continue;

    const transition = nextState(shipment, carrierCodes[event.carrier](event.code));
    if (!transition) continue;

    await shipments.save({ ...shipment, status: transition.status, attempts: transition.attempts });
    if (transition.notice) await notify(shipment.customerEmail, transition.notice);
    applied++;
  }
  return applied;
}

// Usage: the decision logic is now testable with plain values.
const sample: Shipment = { id: "s-1", status: "exception", attempts: 1, customerEmail: "a@example.com" };
console.assert(nextState(sample, "out-for-delivery") === undefined);
console.assert(nextState(sample, "exception")?.status === "exception");
console.assert(nextState({ ...sample, attempts: 2 }, "exception")?.status === "returned");
```

تجيب كل قطعة الآن عن سؤال واحد. ترجمة شركة الشحن جدول بحث، فإضافة شركة مدخل واحد، لا فرع آخر. و`nextState` [دالة نقية](https://en.wikipedia.org/wiki/Pure_function) تستطيع قراءة سلوكها حالة حالة واختبارها دون محاكيات، وتتحقق TypeScript من معالجة كل إشارة. ولا يحتوي جسم الحلقة أعلامًا تبقى بين التكرارات، وهو ما يزيل خلل الإشعار القديم بالبناء. وتغيّر معنى القيمة المعادة قليلًا أيضًا، من «الأحداث التي لمسناها» إلى «الانتقالات المطبّقة»؛ اتخذ هذا النوع من القرارات بوعي، مع المستدعين، بدلًا من الحفاظ على صدفة.

كيف تصل إلى هناك بأمان في كود حقيقي:

1. **ثبّت السلوك أولًا.** اكتب حالات [اختبار التوصيف](../اختبار-التوصيف/) تغذي مدخلات مسجلة وتتأكد من المخرجات والآثار الجانبية، بما فيها الأخطاء. وأصلح الأخطاء تغييراتٍ منفصلة مرئية.
2. **افصل القرارات عن الآثار.** اسحب المنطق النقي بـ[استخراج دالة](../استخراج-دالة/) حتى تستطيع اختباره مباشرة. وهذه فكرة [نواة وظيفية، غلاف أمري](../نواة-وظيفية-غلاف-أمري/) مصغّرة.
3. **استبدل بالأعلام قيمًا.** أعد نتيجة تصف ما يجب فعله بدلًا من ضبط قيم منطقية يفحصها الكود اللاحق.
4. **سمِّ الحالات.** إن كانت القيم المنطقية تتركب لوصف حالات، فاستبدل بها نوع اتحاد أو آلة حالات.
5. **سطّح بعبارات الحراسة.** عالج المخارج أولًا، ثم دع المسار الرئيسي يعمل على مستوى إزاحة واحد.
6. **فكّر في تعدد الأشكال حين تنمو الفروع سلوكًا.** إن نمّت كل حالة منطقها الخاص، فإن [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/) أو نمط [الحالة](../الحالة/) يعطي كل حالة مكانها الخاص.

## متى تستخدمه

تدفق التحكم المتشابك ليس تصميمًا جيدًا أبدًا، لكن هناك أوقات يكون فيها تركه معقولًا:

- **الكود المولَّد.** المحللات، والمحللات المعجمية، وجداول الحالات التي تنتجها الأدوات كثيرًا ما تكون كتلة من القفزات. لا أحد يقرأها أو يحرّرها، ومدخل المولِّد هو المصدر الحقيقي.
- **المسارات الساخنة المضبوطة يدويًا.** قد تستخدم حلقة داخلية مقيسة بعناية في مرمِّز أو محلل أعلامًا وقفزات للسرعة. أبقها صغيرة، ومعزولة، ومختبرة بكثافة، ومعلّقًا عليها بالسبب.
- **السكربتات لمرة واحدة.** ترحيل بيانات يعمل مرة ويُحذف لا يحتاج أن يكون جميلًا.
- **كود مجدول للإزالة.** إن كانت الوحدة تُستبدل، قد يكون فك تشابكها عملًا مهدورًا. احتوِها وامضِ.

## متى لا تستخدمه

- **قواعد العمل التي تتغير كثيرًا.** كود التسعير، والأهلية، وسير العمل يُحرَّر باستمرار، وكل تشابك يضاعف كلفة كل تعديل.
- **كود يصونه عدة أشخاص.** إن تطلب فهمه مؤلفه، فهو خطر على الفريق.
- **حيثما تكون الأخطاء مكلفة.** المدفوعات، والرعاية الصحية، والمنطق المتعلق بالسلامة تحتاج مسارات يستطيع مراجع التحقق منها.
- **حين تكون على وشك إضافة فرع آخر.** تلك أرخص لحظة لإعادة الهيكلة، لأن السياق محمّل لديك أصلًا ولديك سبب لاختبار المنطقة.
- **سير العمل غير المتزامن.** تخفي الاستدعاءات الراجعة المتشابكة معالجة الأخطاء والإلغاء؛ استخدم `async`/`await` وحالات صريحة بدلًا من ذلك.

## أنماط ذات صلة

- [كرة الطين الكبيرة](../كرة-الطين-الكبيرة/): الافتقار نفسه للبنية على مستوى الوحدات والنظام.
- [شيفرة السهم](../شيفرة-السهم/): شروط متداخلة بعمق، شكل شائع للسباغيتي.
- [الدالة الطويلة](../الدالة-الطويلة/): الرائحة التي تعطي السباغيتي مساحة للنمو.
- [التعقيد الشرطي](../التعقيد-الشرطي/): شروط تتكاثر حتى يصعب التنبؤ بالسلوك.
- [جحيم الاستدعاءات الراجعة](../جحيم-الاستدعاءات-الراجعة/): الشكل غير المتزامن من التدفق المتشابك.
- [تفكيك الشرط](../تفكيك-الشرط/) و[استبدال الشرط المتداخل بعبارات الحراسة](../استبدال-الشرط-المتداخل-بعبارات-الحراسة/): أول إعادات هيكلة تلجأ إليها.
- [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/) و[الحالة](../الحالة/): نماذج صريحة تحل محل تركيبات الأعلام.
- [كائن الإله](../كائن-الإله/): مشكلة تكديس على مستوى الصنف؛ كثيرًا ما تحتوي كائنات الإله طرق سباغيتي، لكن الاثنين يُصلحان بشكل مختلف.

## المراجع وقراءات إضافية

- Edsger W. Dijkstra، «Go To Statement Considered Harmful»، *Communications of the ACM*، 11(3)، 1968. الرسالة التي أطلقت جدل البرمجة المهيكلة. <https://doi.org/10.1145/362929.362947>
- Corrado Böhm وGiuseppe Jacopini، «Flow Diagrams, Turing Machines and Languages with Only Two Formation Rules»، *Communications of the ACM*، 9(5)، 1966. النتيجة القائلة إن التسلسل، والاختيار، والتكرار تكفي.
- Donald E. Knuth، «Structured Programming with go to Statements»، *ACM Computing Surveys*، 6(4)، 1974. رد دقيق حول متى تكون القفزات مبررة.
- Thomas J. McCabe، «A Complexity Measure»، *IEEE Transactions on Software Engineering*، SE-2(4)، 1976. تعريف التعقيد الدوري.
- William J. Brown وRaphael C. Malveau وHays W. McCormick III وThomas J. Mowbray، *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*، Wiley، 1998. يتضمن Spaghetti Code نمطًا مضادًا في تطوير البرمجيات.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. إعادات هيكلة Decompose Conditional، وعبارات الحراسة، وتعدد الأشكال. <https://refactoring.com/>
- Michael C. Feathers، *Working Effectively with Legacy Code*، Prentice Hall، 2004. اختبارات التوصيف والفواصل لفك تشابك الكود غير المختبر.
- Wikipedia، «Spaghetti code». <https://en.wikipedia.org/wiki/Spaghetti_code>
