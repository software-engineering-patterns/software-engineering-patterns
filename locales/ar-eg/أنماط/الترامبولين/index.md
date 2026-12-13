---
title: الترامبولين
slug: الترامبولين
category: functional
kind: pattern
summary: اجعل التكرار العميق أو المتبادل آمنًا للمكدس بجعل كل خطوة تُرجع وصفًا للاستدعاء التالي، تشغّله حلقة صغيرة بعد ذلك، بدلًا من استدعائه مباشرة.
aliases:
  - الترامبولين
  - أسلوب الترامبولين
  - التكرار الآمن للمكدس
  - Trampoline
  - Trampolined Style
  - Stack-Safe Recursion
tags:
  - recursion
  - stack-safety
  - tail-calls
  - interpreters
related:
  - أسلوب-تمرير-الاستمرارية
  - التقييم-الكسول
  - الموناد-الحر
  - الطي
  - الموناد
  - آلة-الحالات-المحدودة
  - الإغلاق
  - المفسّر
---
# الترامبولين

## ملخص

يحوّل الترامبولين التكرار الذاتي إلى تكرار حلقي دون إعادة كتابة خوارزميتك حلقةً. فبدلًا من استدعاء الخطوة التالية، تُرجع الدالة قيمة صغيرة تقول «استدعِ هذا تاليًا» (thunk) أو «إليك الجواب». وتستمر حلقة محرّكة في الارتداد: تستدعي الـthunk، وتنظر فيما يعود، وتكرر حتى تحصل على جواب. ولا ينمو [مكدس الاستدعاءات](https://en.wikipedia.org/wiki/Call_stack) أبدًا أكثر من إطارين، فيحد الذاكرةُ عمقَ التكرار، لا المكدس.

## أسماء أخرى

أسلوب الترامبولين (Trampolined Style)، والتكرار الآمن للمكدس (Stack-Safe Recursion). ويُسمى المحرّك أحيانًا حلقة التشغيل أو حلقة الارتداد.

## الغرض

السماح لبرنامج مكتوب بأسلوب تكراري بالعمل إلى أي عمق في لغة أو بيئة تشغيل لا تزيل [الاستدعاءات الذيلية](https://en.wikipedia.org/wiki/Tail_call)، باستبدال الاستدعاءات المباشرة بأوصاف مُرجعة للاستدعاءات وتنفيذها في حلقة.

## المشكلة

تستورد شركة مدفوعات ملفات كشوف حسابات مصرفية. كل سجل سطر من القيم المفصولة بفواصل، وبعض الحقول مقتبسة حتى تحتوي فواصل وعلامات اقتباس مهرّبة. والمحلل مكتوب [آلة حالات محدودة](https://en.wikipedia.org/wiki/Finite-state_machine) صغيرة كل حالة فيها دالة: تعالج `inField` الأحرف العادية، وتعالج `inQuoted` الأحرف داخل علامات الاقتباس، وتقرر `afterQuote` هل أنهت علامة الاقتباس الحقل أم كانت مهرّبة. تقرأ كل حالة حرفًا واحدًا وتستدعي الحالة التالية بالفهرس التالي. الشيفرة قصيرة، وتعكس المواصفة، والاختبارات تنجح.

ثم يرسل مصرف كشفًا يحتوي فيه حقل مذكرة واحد مرفق base64 بحجم 400 كيلوبايت. كل حرف استدعاء متداخل واحد، فيموت المحلل بـ`RangeError: Maximum call stack size exceeded`. وتنهار مهمة الاستيراد، وتُعاد الدفعة كلها، وتنهار ثانيةً.

الدوال تكرارية ذيليًا: آخر فعل لكل حالة استدعاء الحالة التالية. وفي لغة باستدعاءات ذيلية سليمة، ستعيد تلك الاستدعاءات استخدام الإطار الحالي. تتطلب مواصفة ECMAScript 2015 فعلًا استدعاءات ذيلية سليمة في الوضع الصارم، لكن عمليًا لا ينفذها إلا JavaScriptCore في Safari؛ ولا ينفذها V8 (Node.js وChrome) ولا SpiderMonkey (Firefox). ولا تزيل JVM وPython وGo الاستدعاءات الذيلية عمومًا أيضًا.

تستطيع إعادة كتابة المحلل حلقة `while` واحدة كبيرة بمتغير `state` و`switch`. ينجح ذلك، لكن التكرار المتبادل الذي جعل الشيفرة تُقرأ كالمواصفة يذهب. وتظهر المشكلة نفسها مع التكرار غير الذيلي: طي شجرة متداخلة بعمق، أو تقييم سلسلة طويلة من مراجع القواعد، أو اجتياز قائمة مرتبطة بناها استيراد بيانات ساء.

## السياق والقوى المؤثرة

- **التكرار هو التعبير الطبيعي.** آلات الحالات، واجتيازات الأشجار، والمفسرات تُقرأ أفضل دوالَّ تستدعي دوالَّ.
- **المكدس صغير وثابت.** يسمح محرك JavaScript نموذجي بما في حدود عشرة آلاف إطار، ويختلف الحد الدقيق باختلاف المحرك، والمنصة، وحجم الإطار.
- **حجم المدخل ليس تحت سيطرتك.** البيانات الحقيقية أحيانًا أكبر أو أعمق بكثير من بيانات الاختبار.
- **إزالة الاستدعاءات الذيلية غير محمولة.** لا تستطيع الاعتماد على بيئة التشغيل لفعلها لك.
- **الأداء مهم، لكن ليس بأي ثمن.** تخصيص thunk لكل خطوة أبطأ من حلقة مكتوبة يدويًا، لكنه أرخص بكثير من انهيار.
- **يجب أن تبقى الشيفرة قابلة للاختبار والقراءة.** التحويل الآلي أفضل من إعادة كتابة ذكية لا يستطيع أحد مراجعتها.

## الحل

غيّر نوع إرجاع كل دالة تكرارية. فبدلًا من إرجاع `A`، تُرجع `Trampoline<A>`، وهو إما `done(value)` أو `more(() => nextStep)`. وحيثما اعتادت الدالة إجراء استدعاء ذيلي `f(x)`، تُرجع الآن `more(() => f(x))`: يُوصف الاستدعاء، لا يُجرى. وتحمل دالة `run` منفصلة حلقة تفك خطوات `more` حتى تبلغ `done`.

يعود كل ارتداد إلى `run` قبل أن تبدأ الخطوة التالية، فيبقى عمق المكدس ثابتًا. والكلفة كائن صغير واحد وإغلاق واحد لكل خطوة.

للتكرار غير الموجود في موضع ذيلي (مثلًا «اطوِ الأبناء، ثم أضف قيمتي»)، لا تكفي الصورة البسيطة، لأن العمل بعد الاستدعاء التكراري لا يزال يجب أن يُتذكر. ويضيف الترامبولين العام حالة `flatMap` تعني «شغّل هذا، ثم غذِّ النتيجة لذاك». وتحتفظ حلقة التشغيل بالاستمراريات المعلقة على مكدس صريح مخصص على الكومة بدلًا من مكدس الاستدعاءات. هذه الصورة العامة [الموناد](../الموناد/)، وأظهر Rúnar Bjarnason في «Stackless Scala With Free Monads» أنها [الموناد الحر](../الموناد-الحر/) على الـthunks.

المشاركون:

- **دوال الخطوات**: الدوال التكرارية، معاد كتابتها لتُرجع `Trampoline<A>`.
- **قيم الترامبولين**: `done`، و`more` (thunk معلق)، واختياريًا `flatMap` (التسلسل).
- **حلقة التشغيل**: المحرّك الذي يرتد حتى الانتهاء، ويدير، في الصورة العامة، مكدس استمراريات.

## البنية

```mermaid
sequenceDiagram
    participant Caller
    participant Run as run loop
    participant Step as step function
    Caller->>Run: run(inField(line, 0))
    loop until done
        Run->>Step: call thunk
        Step-->>Run: more(next thunk)
    end
    Step-->>Run: done(fields)
    Run-->>Caller: fields
```

يسلّم المستدعي ترامبولينًا أوليًا إلى `run`. يستدعي كل تكرار الـthunk الحالي، الذي يؤدي خطوة واحدة من العمل الحقيقي ويُرجع إما الـthunk التالي أو القيمة النهائية. ويعود التحكم دائمًا إلى الحلقة، فلا يتعمق المكدس أبدًا، مهما كان عدد الخطوات.

## مثال

تعالج الصورة البسيطة الاستدعاءات الذيلية، بما فيها التكرار المتبادل. إليك ماسح حقول CSV من المشكلة:

```typescript
type Bounce<A> = { readonly tag: "done"; readonly value: A } | { readonly tag: "more"; readonly next: () => Bounce<A> };

const done = <A>(value: A): Bounce<A> => ({ tag: "done", value });
const more = <A>(next: () => Bounce<A>): Bounce<A> => ({ tag: "more", next });

function bounce<A>(start: Bounce<A>): A {
  let current = start;
  while (current.tag === "more") current = current.next();
  return current.value;
}

interface ScanState { line: string; i: number; field: string; fields: string[] }

const emit = (s: ScanState): string[] => [...s.fields, s.field];

function inField(s: ScanState): Bounce<string[]> {
  if (s.i >= s.line.length) return done(emit(s));
  const ch = s.line[s.i];
  if (ch === ",") return more(() => inField({ ...s, i: s.i + 1, field: "", fields: emit(s) }));
  if (ch === '"' && s.field === "") return more(() => inQuoted({ ...s, i: s.i + 1 }));
  return more(() => inField({ ...s, i: s.i + 1, field: s.field + ch }));
}

function inQuoted(s: ScanState): Bounce<string[]> {
  if (s.i >= s.line.length) throw new SyntaxError("Unterminated quoted field");
  const ch = s.line[s.i];
  if (ch === '"') return more(() => afterQuote({ ...s, i: s.i + 1 }));
  return more(() => inQuoted({ ...s, i: s.i + 1, field: s.field + ch }));
}

function afterQuote(s: ScanState): Bounce<string[]> {
  if (s.i < s.line.length && s.line[s.i] === '"') {
    return more(() => inQuoted({ ...s, i: s.i + 1, field: s.field + '"' })); // escaped quote
  }
  return more(() => inField(s));
}

export const parseCsvLine = (line: string): string[] => bounce(inField({ line, i: 0, field: "", fields: [] }));

const memo = "x".repeat(400_000);
const record = parseCsvLine(`2026-03-04,ACME Ltd,"Invoice ""Q1"", paid",${memo}`);
console.log(record.length, record[2]); // 4 Invoice "Q1", paid
```

تُقرأ دوال الحالات تمامًا كما قبل؛ ولم يتغير إلا أن `return f(s)` أصبحت `return more(() => f(s))`. والسطر ذو 400,000 حرف يُحلل الآن بعمق مكدس اثنين. (سيتجنب ماسح إنتاجي نسخ `fields` عند كل فاصلة، لكن المقصود هنا أمان المكدس.)

يحتاج التكرار غير الذيلي الصورة العامة. خذ هيكلًا تنظيميًا يجب تجميع كلفته، حيث أنتجت علة ترحيل سلسلة تبعية بعمق 100,000 مدير:

```typescript
type Trampoline<A> =
  | { readonly tag: "done"; readonly value: A }
  | { readonly tag: "suspend"; readonly thunk: () => Trampoline<A> }
  | { readonly tag: "flatMap"; readonly source: Trampoline<unknown>; readonly f: (x: unknown) => Trampoline<A> };

const pure = <A>(value: A): Trampoline<A> => ({ tag: "done", value });
const suspend = <A>(thunk: () => Trampoline<A>): Trampoline<A> => ({ tag: "suspend", thunk });
const flatMap = <A, B>(source: Trampoline<A>, f: (a: A) => Trampoline<B>): Trampoline<B> =>
  ({ tag: "flatMap", source, f: f as (x: unknown) => Trampoline<B> });
const map = <A, B>(t: Trampoline<A>, f: (a: A) => B): Trampoline<B> => flatMap(t, (a) => pure(f(a)));

function run<A>(program: Trampoline<A>): A {
  let current: Trampoline<unknown> = program;
  const continuations: Array<(x: unknown) => Trampoline<unknown>> = [];
  for (;;) {
    if (current.tag === "suspend") {
      current = current.thunk();
    } else if (current.tag === "flatMap") {
      continuations.push(current.f);
      current = current.source;
    } else {
      const k = continuations.pop();
      if (!k) return current.value as A;
      current = k(current.value);
    }
  }
}

interface Employee { id: string; salaryCents: number; reports: readonly Employee[] }

// Reads like the naive recursive version, but never grows the call stack.
function totalCostCents(e: Employee): Trampoline<number> {
  return suspend(() =>
    e.reports.reduce<Trampoline<number>>(
      (soFar, report) => flatMap(soFar, (acc) => map(totalCostCents(report), (c) => acc + c)),
      pure(e.salaryCents),
    ),
  );
}

let chain: Employee = { id: "e-0", salaryCents: 100_000, reports: [] };
for (let n = 1; n < 100_000; n++) chain = { id: `e-${n}`, salaryCents: 100_000, reports: [chain] };

console.log(run(totalCostCents(chain))); // 10000000000
```

تفيض النسخة الساذجة، `e.salaryCents + sum(e.reports.map(totalCostCents))`، قبل 100,000 مستوى بكثير. وتستخدم النسخة ذات الترامبولين ذاكرة كومة متناسبة مع العمق ومقدارًا ثابتًا من المكدس.

## متى تستخدمه

- حين يعتمد عمق التكرار على مدخلات لا تتحكم فيها: ملفات المستخدمين، والبيانات المستوردة، وJSON المتداخل بعمق، وسلاسل الأحداث الطويلة.
- حين تكون لديك دوال تكرارية متبادلة، مثل حالات آلة حالات أو قواعد محلل نزول تكراري، وتريد إبقاء تلك البنية.
- حين تكتب مفسرًا، أو مقيّمًا، أو نظام آثار يمكن أن تعمل برامجه عددًا غير محدود من الخطوات.
- حين لا تزيل بيئة تشغيلك الاستدعاءات الذيلية (Node.js، والمتصفحات غير Safari، وJVM، وPython).
- حين تنقل شيفرة من لغة بإزالة الاستدعاءات الذيلية (Scheme وHaskell وOCaml) وتريد إبقاء شكلها.

## متى لا تستخدمه

- حين يكون التكرار تكرارًا ذيليًا بسيطًا على دالة واحدة. فحلقة `while` أقصر، وأسرع، وأوضح من ترامبولين.
- حين يكون العمق محدودًا وصغيرًا بالبناء، مثل شجرة متوازنة ذات حجم معروف أو ملف تهيئة بحد تداخل ثابت.
- حين تكون الشيفرة على مسار ساخن حيث تخصيص إغلاق لكل خطوة قابل للقياس. حوّلها يدويًا إلى حلقة بمكدس صريح.
- حين تضمن لغتك إزالة الاستدعاءات الذيلية (Scheme، وتنفيذات لغات وظيفية كثيرة) أو توفر تعليقًا مفحوصًا (`tailrec` في Kotlin، و`@tailrec` في Scala). استخدم المرفق الأصلي.
- حين يكون العمل لاتزامنيًا على أي حال. فكل `await` تعود أصلًا إلى حلقة الأحداث، فلا تنمّي سلسلة من الانتظارات المكدس التزامني بالطريقة نفسها، مع أنها قد تنمّي الذاكرة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تحد الكومة عمق التكرار، لا المكدس | تخصيص واحد (كائن وإغلاق) لكل خطوة يجعله أبطأ من حلقة |
| يبقي شكل الشيفرة التكراري الشبيه بالمواصفة | تتغير أنواع الإرجاع في كل مكان، وهذا اقتحامي في قواعد الشيفرة الكبيرة |
| يعمل للتكرار المتبادل، حيث التحويل إلى حلقة محرج | تُظهر آثار المكدس حلقة التشغيل، لا سلسلة الاستدعاءات المنطقية |
| تتركب الصورة العامة مثل أي موناد | تحتاج الصورة العامة تحويلات أو نظام أنواع أغنى لتحديد أنواعها بدقة |
| تحويل آلي قابل للمراجعة | سهل الكسر باستدعاء خطوة مباشرة بالخطأ بدلًا من إرجاعها |

التوتر المحوري بين التعبيرية والكفاءة الخام. يتيح لك الترامبولين إبقاء شيفرة تكرارية تطابق المشكلة، بكلفة التخصيص والتحويل غير المباشر. والحلقة المكتوبة يدويًا أسرع لكنها كثيرًا ما تكون أقل وضوحًا، خاصة للتكرار المتبادل والاستدعاءات غير الذيلية، التي تجبرك على إدارة مكدس صريح بنفسك. استخدم ترامبولينًا حيث تهم الصحة على المدخلات الكبيرة وتساعدك بنية الشيفرة على إصابتها، وقِس قبل أن تمد يدك إلى الحلقة.

## ملاحظات التنفيذ

- **لا تستدعِ دالة خطوة مباشرة من خطوة أخرى أبدًا.** أرجع دائمًا `more(() => next(...))`. فاستدعاء مباشر واحد يعيد إدخال نمو المكدس الذي لا يظهر إلا على المدخلات الكبيرة. والاختبار بمدخل كبير جدًا هو الحارس الموثوق الوحيد.
- **ميّز الـthunks عن القيم.** إن كان نوع نتيجتك نفسه قد يكون دالة، يصبح الترميز البسيط «أرجع دالة للمتابعة» (كما في `trampoline` في Clojure) ملتبسًا؛ ويتجنب الاتحاد الموسوم هذا.
- **فضّل مكتبة في الإنتاج.** تنفذ أنظمة الآثار مثل Cats Effect وEffect (TypeScript)، والأدوات مثل `Eval` في Cats و`TailCalls` في Scala، حلقات تشغيل آمنة للمكدس وتعالج الحالات الطرفية.
- **التصحيح.** لأن المكدس لا يُظهر إلا حلقة التشغيل، أضف عداد خطوات اختياريًا أو خطاف تتبع إلى `run` عند تشخيص المشكلات.
- **اجمعه مع CPS.** يحوّل [أسلوب تمرير الاستمرارية](../أسلوب-تمرير-الاستمرارية/) كل استدعاء إلى استدعاء ذيلي؛ ثم يجعل الترامبولين تلك الاستدعاءات الذيلية آمنة للمكدس. وتستخدم مترجمات كثيرة للغات الوظيفية إلى C أو JavaScript هذه التوليفة.
- **راقب الذاكرة.** ينقل أمان المكدس العمق إلى الكومة. فالتكرار غير الذيلي ذو 10 ملايين خطوة لا يزال يبقي 10 ملايين استمرارية حية.

## استخدامات معروفة

- توجد دالة `trampoline` في Clojure لأن JVM تفتقر إلى إزالة الاستدعاءات الذيلية؛ ويوصي توثيق Clojure بها للتكرار المتبادل.
- توفر المكتبة القياسية في Scala `scala.util.control.TailCalls`، بـ`done` و`tailcall` و`result`.
- `Eval` في مكتبة Cats وحلقات تشغيل `IO` في Cats Effect وZIO ذات ترامبولين لإبقاء سلاسل `flatMap` الطويلة آمنة للمكدس.
- توفر فئة الأنواع `MonadRec` في PureScript، الموصوفة في ورقة Phil Freeman «Stack Safety for Free»، تكرارًا موناديًا آمنًا للمكدس.
- استخدمت المترجمات التي تترجم Scheme أو لغات أخرى ذات استدعاءات ذيلية إلى C الترامبولينات لتنفيذ استدعاءات ذيلية سليمة، وهي تقنية نوقشت إلى جانب نهج «Cheney on the M.T.A.» لـHenry Baker.

## أنماط ذات صلة

- [أسلوب تمرير الاستمرارية](../أسلوب-تمرير-الاستمرارية/): يجعل كل استدعاء ذيليًا؛ ويجعل الترامبولين تلك الاستدعاءات رخيصة على المكدس.
- [التقييم الكسول](../التقييم-الكسول/): خطوة `more` في الترامبولين thunk، الحساب المؤجل نفسه الذي تستخدمه اللغات الكسولة في كل مكان.
- [الموناد الحر](../الموناد-الحر/): الترامبولين العام هو الموناد الحر على الـthunks، ومفسرات المونادات الحرة ذات ترامبولين عادةً.
- [الموناد](../الموناد/): تجعل `pure` و`flatMap` في الترامبولين العام منه موناد، فيتركب مع الشيفرة الموناديّة العادية.
- [الطي](../الطي/): طيّات الأشجار العميقة سبب شائع للجوء إلى ترامبولين.
- [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/): الحالات المكتوبة دوالَّ تكرارية متبادلة حالة الاستخدام الكلاسيكية للترامبولين البسيط.
- [الإغلاق](../الإغلاق/): كل خطوة معلقة إغلاق يلتقط وسائط الاستدعاء التالي.
- [المفسّر](../المفسّر/): تحتاج مفسرات اللغات ذات التكرار غير المحدود حلقة تقييم آمنة للمكدس.

## المراجع وقراءات إضافية

- Steven E. Ganz وDaniel P. Friedman وMitchell Wand، «Trampolined Style»، *Proceedings of the ACM SIGPLAN International Conference on Functional Programming* (ICFP)، 1999.
- Rúnar Óli Bjarnason، «Stackless Scala With Free Monads»، 2012. <https://blog.higher-order.com/assets/trampolines.pdf>
- Phil Freeman، «Stack Safety for Free»، 2015.
- Henry G. Baker، «CONS Should Not CONS Its Arguments, Part II: Cheney on the M.T.A.»، *ACM SIGPLAN Notices*، 1995.
- ويكيبيديا، «Trampoline (computing)». <https://en.wikipedia.org/wiki/Trampoline_(computing)>
- ويكيبيديا، «Tail call». <https://en.wikipedia.org/wiki/Tail_call>
- ClojureDocs، «clojure.core/trampoline». <https://clojuredocs.org/clojure.core/trampoline>
- توثيق Scala API، «scala.util.control.TailCalls». <https://www.scala-lang.org/api/current/scala/util/control/TailCalls$.html>
