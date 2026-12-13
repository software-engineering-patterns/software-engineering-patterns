---
title: التأخير والخنق
slug: التأخير-والخنق
category: user-interface
kind: pattern
summary: روّض دفعات الأحداث بتشغيل المعالج مرة بعد انتهاء الدفعة (التأجيل) أو مرة على الأكثر لكل فاصل زمني أثناء استمرارها (الخنق).
aliases:
  - التأخير والخنق
  - التأجيل
  - الخنق على جانب العميل
  - تحديد معدل معالجات الأحداث
  - Debounce and Throttle
  - Debouncing
  - Throttling (client-side)
  - Rate-limiting event handlers
tags:
  - events
  - performance
  - input-handling
  - frontend
related:
  - الخنق
  - تحديد-المعدل
  - الضغط-العكسي
  - القائمة-الافتراضية
  - حلقة-الأحداث
  - المراقب
  - واجهة-المستخدم-المتفائلة
---
# التأخير والخنق

## ملخص

تستقبل واجهات المستخدم الأحداث في دفعات: ضغطة مفتاح كل 80 ملّي ثانية، وعشرات أحداث التمرير في الثانية، وحدث تغيير حجم لكل بكسل تُسحب به نافذة. ينتظر التأجيل (Debounce) حتى تتوقف الدفعة وقتًا محددًا، ثم يشغّل المعالج مرة بأحدث مدخل. ويشغّل الخنق (Throttle) المعالج مرة على الأكثر لكل فاصل زمني أثناء استمرار الدفعة. كلاهما يحوّل فيضًا من الأحداث إلى قطرات عمل مضبوطة؛ ويختلفان في هل يرى المستخدم النتائج أثناء الدفعة أم بعدها فقط.

## أسماء أخرى

التأجيل؛ والخنق (على جانب العميل)؛ وتحديد معدل معالجات الأحداث. يأتي «Debounce» من الإلكترونيات، حيث يرتد [مفتاح](https://en.wikipedia.org/wiki/Switch#Contact_bounce) ميكانيكي بين الفتح والإغلاق لبضع ملّي ثوانٍ حين يُضغط، وتتجاهل الدوائر أو البرامج الثابتة الارتدادات حتى تُعد الضغطة الواحدة مرة واحدة.

## الغرض

فك الارتباط بين عدد مرات وصول الأحداث وعدد مرات تشغيل العمل المكلف، حتى تبقى الواجهة مستجيبة ولا تُغرق الخلفيات، مع الاستمرار في التفاعل مع نية المستخدم الفعلية: القيمة النهائية لمربع بحث، وموضع التمرير الحالي، والحجم المستقر لنافذة.

## المشكلة

لمتجر إلكتروني مربع بحث عن المنتجات باقتراحات حية. يستمع التنفيذ الأول إلى حدث `input` ويستدعي واجهة البحث البرمجية مع كل ضغطة مفتاح. يطلق عميل يكتب «wireless headphones» بسرعة عادية 19 طلبًا في أقل من ثانيتين. سبعة عشر منها لبادئات لم يردها أحد («w»، و«wi»، و«wir»...). وتومض قائمة الاقتراحات عبر كل مجموعة نتائج. والأسوأ أن الاستجابات تصل بغير ترتيب: تهبط إجابة «wireless head» بعد إجابة «wireless headphones» وتكتب فوقها، فيرى العميل اقتراحات قديمة للنص الذي أنهى كتابته.

وفي الموقع نفسه، تحفظ صفحة المنتج موضع تمرير «شوهد مؤخرًا» وتحمّل المراجعات بكسل حسب عمق التمرير. ويشغّل معالج التمرير كودًا يقرأ التخطيط مع كل حدث تمرير، ما يعني على الهاتف عشرات المرات في الثانية، فيصبح التمرير متقطعًا. وفي الأثناء، يحفظ حقل ملاحظات الطلب تلقائيًا مع كل ضغطة مفتاح، ويسأل فريق الواجهة البرمجية لماذا أنتج عميل واحد 600 طلب PATCH في عشر دقائق.

لكل حالة الشكل نفسه: تصل الأحداث أسرع بكثير مما يستحق العمل الذي تطلقه أن يُنجز.

## السياق والقوى المؤثرة

- **الأحداث رخيصة الإنتاج ومكلفة المعالجة.** ضغطة المفتاح لا تكلّف شيئًا؛ وقد يكلّف طلب شبكة، أو إعادة عرض قائمة طويلة، أو قراءة تخطيط الكثير.
- **يهتم المستخدم بالنية، لا بكل حالة وسيطة.** مصطلح البحث النهائي أهم من كل بادئة.
- **يجب أن تبقى بعض التغذية الراجعة متصلة.** الترويسة اللاصقة أو مؤشر التقدم الذي لا يتحدث إلا حين يتوقف التمرير يبدو مكسورًا.
- **الكمون مرئي.** كل ملّي ثانية تأخير قبل التصرف تأخير يستطيع المستخدم الشعور به. وتجعل انتظارات التأجيل الطويلة الواجهة تبدو متثاقلة.
- **يجب ألا يضيع العمل.** الحفظ التلقائي الذي لا يزال ينتظر حين يغلق المستخدم اللسان يفقد البيانات.
- **قد تتسابق النتائج غير المتزامنة.** تقليل عدد مرات الاستدعاء لا يمنع وحده استجابة قديمة من الكتابة فوق أحدث.

## الحل

غلّف المعالج في دالة تقرر، لكل استدعاء وارد، هل تشغّل المعالج الآن، أو لاحقًا، أو لا تشغّله إطلاقًا. هناك سياستان.

**التأجيل** يؤخر المعالج حتى لا يصل استدعاء جديد لمدة `wait` ملّي ثانية. ويعيد كل استدعاء جديد تشغيل المؤقت. ويعمل المعالج مرة، على الحافة اللاحقة للدفعة، بأحدث الوسائط. ويشغّل متغير الحافة السابقة فورًا عند الاستدعاء الأول ثم يتجاهل بقية الدفعة، ما يلائم الأزرار التي يجب ألا تُرسل مرتين.

**الخنق** يشغّل المعالج مرة على الأكثر لكل `interval` ملّي ثانية. يعمل الاستدعاء الأول فورًا؛ وتُدمج الاستدعاءات أثناء الفاصل في استدعاء لاحق واحد بأحدث الوسائط، يعمل حين ينتهي الفاصل. وأثناء دفعة متصلة يعمل المعالج إذن بمعدل ثابت.

قواعد عملية للاختيار: إن كانت القيمة النهائية فقط مهمة (مصطلحات البحث، والتحقق من النماذج، وتخطيط تغيير حجم النافذة)، أجّل. وإن احتاج المستخدم رؤية التقدم أثناء الدفعة (الآثار المرتبطة بالتمرير، ومعاينات السحب، وتقارير التقدم، والحفظ التلقائي الدوري)، اخنق. وللتحديثات المرئية المرتبطة بالتمرير أو حركة المؤشر، اخنق إلى معدل إطارات الشاشة بـ[requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame) بدلًا من فاصل ثابت.

المشاركون:

- **مصدر الأحداث**: المدخل، أو حاوية التمرير، أو النافذة، أو المقبس الذي ينتج الأحداث.
- **المغلِّف**: الدالة المؤجلة أو المخنوقة، تحمل مؤقتًا، وأحدث الوسائط، ووقت آخر تشغيل.
- **المعالج**: العمل المكلف.
- **دوال التحكم**: `cancel` لإسقاط العمل المعلق (مثلًا حين يُفك مكوّن) و`flush` لتشغيل العمل المعلق فورًا (مثلًا قبل تفريغ الصفحة).

لا تخلط هذا النمط بأسمائه على جانب الخادم. [الخنق](../الخنق/) في المعمارية السحابية خدمة تحد الموارد التي يجوز لمستأجر أو عملية استهلاكها، و[تحديد المعدل](../تحديد-المعدل/) يرفض الطلبات فوق حصة. يحمي هذان خدمة مشتركة من عملائها. أما التأجيل والخنق فيعملان داخل العميل ويقرران كم مرة ينتج العميل عملًا أصلًا؛ يقللان الحمل لكنهما لا يفرضان شيئًا.

## البنية

```mermaid
sequenceDiagram
    participant U as User events
    participant D as Debounced (wait 250 ms)
    participant T as Throttled (interval 250 ms)
    U->>D: event at 0 ms
    U->>T: event at 0 ms
    T-->>T: run now (leading)
    U->>D: event at 100 ms (timer restarts)
    U->>T: event at 100 ms (saved for trailing)
    U->>D: event at 200 ms (timer restarts)
    U->>T: event at 200 ms (replaces saved)
    T-->>T: run at 250 ms with 200 ms args
    D-->>D: quiet for 250 ms, run at 450 ms with 200 ms args
```

تصل ثلاثة أحداث بفارق 100 ملّي ثانية. يعمل المغلِّف المخنوق عند الحدث الأول ومجددًا حين ينتهي فاصله، بأحدث الوسائط، فينتج مخرجات منتظمة أثناء الدفعة. ويظل المغلِّف المؤجل يؤجل؛ فيعمل مرة، بعد 250 ملّي ثانية من الحدث الأخير، بالوسائط النهائية.

## مثال

المغلِّفان أدناه منمّطان عموميًا على وسائط المعالج، ويدمجان الاستدعاءات في أحدث الوسائط، ويكشفان `cancel` و`flush`. والساعة قابلة للحقن للاختبارات.

```typescript
export interface Controlled<A extends unknown[]> {
  (...args: A): void;
  cancel(): void;
  flush(): void;
}

type Timer = ReturnType<typeof setTimeout>;

export function debounce<A extends unknown[]>(
  fn: (...args: A) => void,
  waitMs: number,
  { leading = false, trailing = true }: { leading?: boolean; trailing?: boolean } = {},
): Controlled<A> {
  let timer: Timer | undefined;
  let pendingArgs: A | undefined;

  const invokePending = (): void => {
    const args = pendingArgs;
    pendingArgs = undefined;
    if (args) fn(...args);
  };

  const debounced = (...args: A): void => {
    const startingBurst = timer === undefined;
    if (timer !== undefined) clearTimeout(timer);
    if (leading && startingBurst) fn(...args);
    else pendingArgs = args;
    timer = setTimeout(() => {
      timer = undefined;
      if (trailing) invokePending();
      else pendingArgs = undefined;
    }, waitMs);
  };

  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pendingArgs = undefined;
  };

  const flush = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    invokePending();
  };

  return Object.assign(debounced, { cancel, flush });
}

export function throttle<A extends unknown[]>(
  fn: (...args: A) => void,
  intervalMs: number,
  now: () => number = () => performance.now(),
): Controlled<A> {
  let lastRun = Number.NEGATIVE_INFINITY;
  let timer: Timer | undefined;
  let pendingArgs: A | undefined;

  const run = (args: A): void => {
    lastRun = now();
    fn(...args);
  };

  const runPending = (): void => {
    timer = undefined;
    const args = pendingArgs;
    pendingArgs = undefined;
    if (args) run(args);
  };

  const throttled = (...args: A): void => {
    const remaining = intervalMs - (now() - lastRun);
    if (remaining <= 0 && timer === undefined) {
      run(args); // leading edge
      return;
    }
    pendingArgs = args; // keep only the latest call for the trailing edge
    timer ??= setTimeout(runPending, Math.max(remaining, 0));
  };

  const cancel = (): void => {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    pendingArgs = undefined;
  };

  const flush = (): void => {
    if (timer === undefined) return;
    clearTimeout(timer);
    runPending();
  };

  return Object.assign(throttled, { cancel, flush });
}
```

يؤجل مربع البحث الطلبات ويلغي أيضًا الطلب السابق بـ`AbortController`، لأن التأجيل يقلل عدد الطلبات لكنه لا يستطيع منع طلب أقدم من الانتهاء أخيرًا.

```typescript
interface Suggestion {
  sku: string;
  name: string;
}

const searchInput = document.querySelector<HTMLInputElement>("#product-search");
const suggestionList = document.querySelector<HTMLUListElement>("#suggestions");
if (!searchInput || !suggestionList) throw new Error("search markup missing");

let inFlight: AbortController | undefined;

function showSuggestions(items: Suggestion[]): void {
  suggestionList!.replaceChildren(
    ...items.map((item) => {
      const li = document.createElement("li");
      li.textContent = item.name;
      li.dataset.sku = item.sku;
      return li;
    }),
  );
}

const fetchSuggestions = debounce(async (query: string) => {
  inFlight?.abort();
  if (query.length < 2) {
    showSuggestions([]);
    return;
  }
  const controller = new AbortController();
  inFlight = controller;
  try {
    const url = `/api/products/suggest?q=${encodeURIComponent(query)}`;
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    showSuggestions((await response.json()) as Suggestion[]);
  } catch (error) {
    if (!controller.signal.aborted) console.warn("suggestions failed", error);
  }
}, 250);

searchInput.addEventListener("input", () => fetchSuggestions(searchInput.value.trim()));
```

يحفظ حقل ملاحظات الطلب تلقائيًا بخنق، فتحفظ جلسة كتابة طويلة كل خمس ثوانٍ بدلًا من عدم الحفظ أبدًا (كما سيفعل التأجيل بينما يستمر المستخدم في الكتابة) أو مع كل ضغطة مفتاح. ويُدفق العمل المعلق حين تُخفى الصفحة، فلا يضيع التحرير الأخير.

```typescript
const notes = document.querySelector<HTMLTextAreaElement>("#order-notes");
if (!notes) throw new Error("notes markup missing");
const orderId = notes.dataset.orderId ?? "";

const saveNotes = throttle((text: string) => {
  void fetch(`/api/orders/${orderId}/notes`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
    keepalive: true, // lets the request finish if the page is closing
  });
}, 5_000);

notes.addEventListener("input", () => saveNotes(notes.value));
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") saveNotes.flush();
});
```

## متى تستخدمه

- البحث أثناء الكتابة، والإكمال التلقائي، والتحقق الحي التي تستدعي خادمًا: أجّل.
- إعادة حساب التخطيط أو الرسوم البيانية بعد تغيير حجم نافذة أو لوحة: أجّل.
- الآثار المدفوعة بالتمرير أو المؤشر مثل الترويسات اللاصقة، والمنظور المتوازي، ومعاينات السحب، وفحوص «حمّل المزيد»: اخنق، ويُفضّل إلى إطارات الرسم المتحرك.
- الحفظ التلقائي الدوري، أو نبضات التحليلات، أو تقارير التقدم أثناء النشاط المتصل: اخنق.
- منع الإرسال المزدوج لزر أو نموذج: تأجيل الحافة السابقة (والأفضل، تعطيل عنصر التحكم أثناء جريان الطلب).
- دمج دفعات الرسائل من WebSocket أو اشتراك [المراقب](../المراقب/) قبل إعادة العرض.

## متى لا تستخدمه

- حين يهم كل حدث، مثل ضغطات المفاتيح في سجل التراجع لمحرر نصوص، أو إدخال الأوامر المالية. إسقاط الأحداث أو دمجها يغير المعنى.
- حين يكون المعالج رخيصًا. تأجيل دالة تستغرق ميكروثوانٍ لا يضيف إلا كمونًا.
- حمايةً لخادم. يمكن تعديل العملاء أو قد يكونون معيبين؛ افرض الحدود على الخادم بـ[تحديد المعدل](../تحديد-المعدل/) أو [الخنق](../الخنق/).
- حين تحل آلية أصلية المشكلة أصلًا: `IntersectionObserver` لـ«هل هذا العنصر مرئي»، و`ResizeObserver` لحجم العنصر، وCSS للتنسيق المرتبط بالتمرير، والمستمعات `passive` لأداء التمرير.
- حين يمكن إخبار المنتج بالتباطؤ. بين المكونات التي تتحكم فيها، [الضغط العكسي](../الضغط-العكسي/) أدق من إهمال الأحداث الوسيطة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يقطع العمل، والطلبات، وإعادات العرض الزائدة بشكل كبير | يضيف كمونًا: لا تظهر النتائج المؤجلة إلا بعد توقف المستخدم |
| يبقي الخيط الرئيسي حرًا للمدخلات والرسوم المتحركة | تُسقط الحالات الوسيطة، وهذا خطأ حين تكون مهمة |
| صغير، وبلا اعتماديات، وسهل التطبيق عند حافة معالج | تجعل المؤقتات الكود أصعب اختبارًا دون ساعات مزيفة |
| يحافظ الخنق على تدفق التغذية الراجعة أثناء الإدخال المتصل | قد يضيع العمل المعلق عند الفك أو التفريغ دون `flush` |
| يتركّب مع الإلغاء لترويض الطلبات المتسابقة | لا يمنع وحده النتائج غير المتزامنة بغير ترتيب |

التوتر المحوري بين الاستجابة والكفاءة. انتظار تأجيل أطول يعني طلبات أقل وواجهة تبدو أبطأ؛ والأقصر يبدو خاطفًا ويقوم بعمل أكثر. ويقايض الخنق بالطريقة نفسها عبر فاصله. اختر الأرقام من منظور المستخدم أولًا (150 إلى 300 ملّي ثانية للكتابة تبدو طبيعية لمعظم الناس) ثم تحقق من أن الحمل الناتج مقبول، بدلًا من اختيار تأخير طويل لحماية خلفية ينبغي أن تحمي نفسها.

## ملاحظات التنفيذ

- **احتفظ بنسخة مغلِّف واحدة.** إنشاء دالة مؤجلة جديدة مع كل عرض (خطأ شائع في أطر المكونات) يعطي كل استدعاء مؤقته الخاص، فلا يُؤجّل شيء. أنشئها مرة واحتفظ بها في مرجع مستقر.
- **نظّف.** استدعِ `cancel` حين يُفك مكوّن أو يُغلق مربع حوار، حتى لا تعمل معالجات قديمة على عناصر مزالة.
- **ادفق عند الخروج.** للحفظ، ادفق عند `visibilitychange` أو `pagehide` واستخدم `keepalive` أو `navigator.sendBeacon` حتى ينجو الطلب من الصفحة.
- **عالج السباقات منفصلة.** اقرن الجلب المؤجل بـ`AbortController`، أو وسّم الاستجابات بعداد طلبات وتجاهل الأقدم.
- **أضف انتظارًا أقصى عند الحاجة.** التأجيل بلا حد أعلى لا ينطلق أبدًا بينما تستمر الأحداث في المجيء. تقدم `debounce` في Lodash خيار `maxWait` لهذا؛ و`throttle` فيها منفّذة تأجيلًا `maxWait` فيه يساوي الانتظار.
- **الخنق القائم على الإطارات.** للعمل المرئي، جدول استدعاء `requestAnimationFrame` واحدًا على الأكثر في كل مرة واقرأ أحدث حالة داخله؛ انظر معالجة التمرير في [القائمة الافتراضية](../القائمة-الافتراضية/).
- **اختبر بمؤقتات مزيفة.** تستطيع معظم مشغّلات الاختبار استبدال `setTimeout` وتقديم الوقت؛ ويجعل المعامل `now` الخنق حتميًا أيضًا.
- **احترم حلقة الأحداث.** تعمل استدعاءات المؤقتات مهامّ على [حلقة الأحداث](../حلقة-الأحداث/)؛ ويؤخرها خيط رئيسي مشغول، فعامل الانتظار حدًا أدنى، لا وقتًا دقيقًا.

## استخدامات معروفة

- توفر Lodash وUnderscore الدالتين `debounce` و`throttle`، التنفيذين المرجعيين الفعليين في JavaScript.
- توفر RxJS العوامل `debounceTime`، و`throttleTime`، و`auditTime` للتدفقات.
- تخنق المتصفحات المؤقتات في الألسنة الخلفية وتدمج أحداث الإدخال إلى معدل الإطارات داخليًا.
- تؤجل البرامج الثابتة للوحات المفاتيح وكود المتحكمات الدقيقة المفاتيح الميكانيكية، أصل المصطلح.

## أنماط ذات صلة

- [الخنق](../الخنق/): النمط على جانب الخادم لتحديد استخدام الموارد من المستأجرين أو العمليات؛ كلمة مشابهة، ومكان وغرض مختلفان.
- [تحديد المعدل](../تحديد-المعدل/): يرفض الطلبات فوق حصة عند الخادم أو البوابة؛ الفرض الذي لا يستطيع الخنق على جانب العميل توفيره.
- [الضغط العكسي](../الضغط-العكسي/): يدع المستهلك يشير إلى المنتج بالتباطؤ، بدلًا من إسقاط المستهلك للأحداث بصمت.
- [القائمة الافتراضية](../القائمة-الافتراضية/): تعتمد على معالجة تمرير مخنوقة بالإطارات وكثيرًا على مرشح مؤجل.
- [حلقة الأحداث](../حلقة-الأحداث/): نموذج الجدولة الذي يشغّل المؤقتات التي تعتمد عليها هذه المغلِّفات.
- [المراقب](../المراقب/): اشتراكات الأحداث المصدر المعتاد للدفعات المروّضة.
- [واجهة المستخدم المتفائلة](../واجهة-المستخدم-المتفائلة/): تقترن بالحفظ المؤجل فتُظهر الواجهة التغييرات فورًا بينما يلحق الخادم.

## المراجع وقراءات إضافية

- توثيق Lodash، «_.debounce» و«_.throttle». <https://lodash.com/docs/#debounce>
- David Corbacho، «Debouncing and Throttling Explained Through Examples»، CSS-Tricks، 2016. <https://css-tricks.com/debouncing-throttling-explained-examples/>
- MDN Web Docs، «Debounce» (مسرد). <https://developer.mozilla.org/en-US/docs/Glossary/Debounce>
- MDN Web Docs، «Throttle» (مسرد). <https://developer.mozilla.org/en-US/docs/Glossary/Throttle>
- MDN Web Docs، «Window: requestAnimationFrame() method». <https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame>
- MDN Web Docs، «AbortController». <https://developer.mozilla.org/en-US/docs/Web/API/AbortController>
- web.dev، «Optimize Interaction to Next Paint». <https://web.dev/articles/optimize-inp>
- ويكيبيديا، «Switch»، قسم «Contact bounce». <https://en.wikipedia.org/wiki/Switch#Contact_bounce>
