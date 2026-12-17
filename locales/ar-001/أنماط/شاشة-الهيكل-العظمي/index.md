---
title: شاشة الهيكل العظمي
slug: شاشة-الهيكل-العظمي
category: user-interface
kind: pattern
summary: أثناء تحميل المحتوى، أظهر مخططًا رماديًا على شكل المحتوى للصفحة التي على وشك الظهور بدلًا من مؤشر دوار، ثم بدّل المحتوى الحقيقي في التخطيط نفسه.
aliases:
  - شاشة الهيكل العظمي
  - محمّل هيكلي
  - عنصر نائب للمحتوى
  - العناصر الشبحية
  - Skeleton Screen
  - Skeleton Loader
  - Content Placeholder
  - Ghost Elements
tags:
  - perceived-performance
  - loading-states
  - ux
  - frontend
related:
  - غلاف-التطبيق
  - واجهة-المستخدم-المتفائلة
  - التحميل-الكسول
  - العرض-من-جانب-الخادم
  - التحسين-التدريجي
  - القائمة-الافتراضية
  - التدهور-الرشيق
---
# شاشة الهيكل العظمي

## ملخص

الشاشة الهيكلية حالة تحميل تبدو نسخة فارغة من الصفحة التي على وشك الظهور: أشرطة رمادية حيث سيذهب النص، وصناديق حيث ستذهب الصور، كلها في التخطيط النهائي. تستبدل المؤشر الدوار بمعاينة للبنية، فيرى المستخدم تقدمًا نحو شيء محدد ولا تقفز الصفحة حين تصل البيانات. وتغيّر شعور الانتظار، وحين تُنفّذ بعناية تزيل أيضًا إزاحة التخطيط؛ لكنها لا تجعل أي شيء يُحمّل أسرع.

## أسماء أخرى

المحمّل الهيكلي (Skeleton Loader)، والعنصر النائب للمحتوى (Content Placeholder)، والعناصر الشبحية (Ghost Elements)، والوميض (Shimmer، نسبة إلى الإبراز المتحرك الذي تمرره تنفيذات كثيرة عبر العناصر النائبة).

## الغرض

جعل انتظار المحتوى يبدو أقصر وأكثر قابلية للتوقع بإظهار شكل النتيجة فورًا، وإبقاء التخطيط مستقرًا حين يحل المحتوى الحقيقي محل العناصر النائبة، وتركيز الانتباه على ما هو قادم بدلًا من حقيقة أن شيئًا ما بطيء.

## المشكلة

تخيّل لوحة معلومات لإدارة الطلبات. تنقر «الطلبات» فيجلب التطبيق آخر 50 طلبًا من واجهة برمجية تجيب عادةً في 300 ملّي ثانية وتستغرق أحيانًا ثلاث ثوانٍ. تُظهر النسخة الأولى مؤشرًا دوارًا في وسط صفحة فارغة. ثم تظهر القائمة دفعة واحدة، دافعةً التذييل نزولًا، ومزيحةً شريط المرشحات، ومحرّكةً زر «تصدير» من تحت مؤشر المستخدم الذي كان ينتظر النقر عليه.

ثلاثة أشياء خاطئة هنا. أولًا، لا يقول المؤشر الدوار إلا «انتظر»؛ لا يعطي تلميحًا عما هو قادم أو كم تقدمت الأمور، فتبدو كل ثانية طويلة. ثانيًا، الانتقال من الصفحة الفارغة إلى القائمة الكاملة مفاجئ، ولأن التخطيط لم يُحجز، يتحرك المحتوى تحت عيني المستخدم ويديه. وتلك الحركة قابلة للقياس بوصفها [Cumulative Layout Shift](https://web.dev/articles/optimize-cls) (CLS)، أحد Core Web Vitals. ثالثًا، في الاستجابات السريعة يومض المؤشر الدوار لجزء من الثانية، ما يُقرأ خللًا لا حالة تحميل.

وصف Luke Wroblewski الملاحظة الجوهرية عام 2013 أثناء بناء تطبيق Polar للهاتف. بعد أن أضاف الفريق مؤشرات دوارة، اشتكى المستخدمون من كثرة الانتظار في التطبيق. وكان استنتاجه أن مؤشرات التقدم تجعل الناس يراقبون الساعة: تلفت الانتباه إلى الانتظار نفسه. وإظهار نسخة فارغة من الصفحة وتحميل المعلومات فيها تدريجيًا يحوّل الانتباه إلى المحتوى بدلًا من ذلك.

## السياق والقوى المؤثرة

- **يختلف الوقت المدرك عن الوقت المقاس.** يعتمد [الأداء المدرك](https://en.wikipedia.org/wiki/Perceived_performance) على التغذية الراجعة، والقابلية للتوقع، ووجهة الانتباه، لا على الملّي ثوانٍ فقط.
- **يحتاج المستخدمون تغذية راجعة بعد نحو عُشر ثانية.** تضع حدود زمن الاستجابة الكلاسيكية لـJakob Nielsen «يبدو فوريًا» عند نحو 0.1 ثانية و«تدفق التفكير غير منقطع» عند نحو ثانية واحدة. وبعد ذلك، يحتاج المستخدم أن يرى أن شيئًا ما يحدث.
- **استقرار التخطيط مهم.** يسبب المحتوى الذي يتحرك بعد ظهوره نقرات خاطئة وفقدان موضع القراءة.
- **الومضات أسوأ من لا شيء.** العنصر النائب الذي يظهر 50 ملّي ثانية ويختفي ضجيج بصري.
- **يجب أن يطابق الهيكل الواقع.** الهيكل الذي على شكل شبكة ثلاثية الأعمدة ويتحول إلى قائمة واحدة وعد مكسور.
- **سهولة الوصول.** لا يحصل مستخدمو قارئات الشاشة على شيء من الصناديق الرمادية، وقد يزعج الوميض المتحرك الأشخاص الحساسين للحركة.
- **الصيانة.** كل هيكل نسخة ثانية من تخطيط مكوّن يجب أن تتغير حين يتغير الحقيقي.

## الحل

اعرض نسخة نائبة من العرض المستهدف فورًا، مستخدمًا حاويات التخطيط نفسها والأبعاد التقريبية للمحتوى الحقيقي، لكن بكتل محايدة مكان النص، والصور، وعناصر التحكم. وحين تصل البيانات، استبدل العناصر النائبة في مكانها. ولأن الصناديق تشغل أصلًا المساحة الصحيحة، لا يتحرك شيء حولها.

قاعدتا توقيت تجعلان النتيجة مصقولة. أخّر الهيكل قليلًا (نحو 100 إلى 200 ملّي ثانية)، حتى تذهب الاستجابات السريعة مباشرة إلى المحتوى بلا ومضة. وحالما يصبح الهيكل مرئيًا، أبقِه مدة دنيا (نحو 300 إلى 500 ملّي ثانية)، حتى لا يختفي في اللحظة التالية لظهوره.

المشاركون:

- **العرض الهيكلي**: عرض مجرد للمكوّن بكتل نائبة ثابتة الحجم، معلّم مخفيًا عن التقنيات المساعدة.
- **عرض المحتوى**: المكوّن الحقيقي، يتشارك حاويات التخطيط مع الهيكل.
- **متحكم التحميل**: يتتبع الطلب، ويقرر متى يُظهر الهيكل، ويفرض مدة الإظهار الدنيا، ويعالج الأخطاء والإلغاء.
- **المنطقة الحية أو حالة الانشغال**: تخبر التقنيات المساعدة بأن المنطقة تُحمّل (مثلًا بـ[aria-busy](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy)) ومتى تصبح جاهزة.

تجلس الشاشة الهيكلية بين جارين. المؤشر الدوار أو شريط التقدم تغذية راجعة عامة بلا معلومات تخطيط. و[واجهة المستخدم المتفائلة](../واجهة-المستخدم-المتفائلة/) تُظهر النتيجة المتنبأ بها لإجراء المستخدم نفسه قبل أن يؤكدها الخادم. والهيكل لا يُظهر إلا البنية لبيانات لا يملكها العميل بعد.

## البنية

```mermaid
stateDiagram-v2
    [*] --> Pending: request starts
    Pending --> Content: data arrives before delay
    Pending --> Skeleton: delay elapses
    Skeleton --> Content: data arrives and minimum time met
    Skeleton --> Error: request fails
    Pending --> Error: request fails
    Content --> [*]
    Error --> Pending: retry
```

يبدأ التحميل في حالة التعليق، حيث تظل الشاشة تُظهر ما كانت تُظهره من قبل. وإن وصلت البيانات خلال التأخير، يذهب العرض مباشرة إلى المحتوى ولا يظهر الهيكل أبدًا. وإلا يُعرض الهيكل ويبقى على الأقل المدة الدنيا، يحل بعدها المحتوى محله في خانات التخطيط نفسها. وتنتقل الإخفاقات إلى حالة خطأ تستبدل الهيكل برسالة وإجراء إعادة محاولة؛ والهيكل الذي يومض إلى الأبد بعد فشل علة شائعة ومربكة.

## مثال

المتحكم أدناه خالٍ من الأطر. يأخذ محمّلًا ودالة عرض، ويطبق قاعدتي التأخير والإظهار الأدنى، ويدعم الإلغاء عبر `AbortSignal` حتى لا يعرض التنقل بعيدًا نتائج قديمة.

```typescript
export type LoadState<T> =
  | { kind: "pending" }
  | { kind: "skeleton" }
  | { kind: "ready"; data: T }
  | { kind: "error"; message: string };

export interface SkeletonTiming {
  showAfterMs: number;   // do not show a skeleton for fast responses
  minVisibleMs: number;  // once shown, keep it this long to avoid flicker
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function loadWithSkeleton<T>(
  load: (signal: AbortSignal) => Promise<T>,
  render: (state: LoadState<T>) => void,
  signal: AbortSignal,
  timing: SkeletonTiming = { showAfterMs: 150, minVisibleMs: 400 },
): Promise<void> {
  let shownAt = -1;
  render({ kind: "pending" });
  const timer = setTimeout(() => {
    shownAt = performance.now();
    render({ kind: "skeleton" });
  }, timing.showAfterMs);

  try {
    const data = await load(signal);
    clearTimeout(timer);
    if (shownAt >= 0) {
      const remaining = timing.minVisibleMs - (performance.now() - shownAt);
      if (remaining > 0) await wait(remaining);
    }
    if (!signal.aborted) render({ kind: "ready", data });
  } catch (error) {
    clearTimeout(timer);
    if (signal.aborted) return; // the user navigated away; render nothing
    render({ kind: "error", message: error instanceof Error ? error.message : "Unknown error" });
  }
}
```

هذا المتحكم يعرض قائمة طلبات. تستخدم صفوف الهيكل حاوية الصف نفسها والارتفاعات الثابتة للصفوف الحقيقية، فلا يسبب التبديل إزاحة تخطيط. وتُكتب البيانات الحقيقية بـ`textContent`، لا HTML أبدًا.

```typescript
interface OrderSummary {
  id: string;
  customer: string;
  totalCents: number;
  placedAt: string; // ISO 8601
}

const found = document.querySelector<HTMLUListElement>("#orders");
if (!found) throw new Error("missing #orders");
const list: HTMLUListElement = found;

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dates = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

function skeletonRow(): HTMLLIElement {
  const row = document.createElement("li");
  row.className = "order-row order-row--skeleton";
  row.setAttribute("aria-hidden", "true");
  for (const width of ["wide", "medium", "narrow"]) {
    const bar = document.createElement("span");
    bar.className = `sk-bar sk-bar--${width}`;
    row.append(bar);
  }
  return row;
}

function orderRow(order: OrderSummary): HTMLLIElement {
  const row = document.createElement("li");
  row.className = "order-row";
  const cells = [
    `#${order.id} · ${order.customer}`,
    dates.format(new Date(order.placedAt)),
    money.format(order.totalCents / 100),
  ];
  for (const text of cells) {
    const cell = document.createElement("span");
    cell.textContent = text;
    row.append(cell);
  }
  return row;
}

function renderOrders(target: HTMLUListElement, state: LoadState<OrderSummary[]>): void {
  target.setAttribute("aria-busy", String(state.kind === "pending" || state.kind === "skeleton"));
  switch (state.kind) {
    case "pending":
      return; // keep the previous content during the short delay
    case "skeleton":
      target.replaceChildren(...Array.from({ length: 8 }, skeletonRow));
      return;
    case "ready":
      target.replaceChildren(...state.data.map(orderRow));
      return;
    case "error": {
      const row = document.createElement("li");
      row.className = "order-row order-row--error";
      row.textContent = `Could not load orders: ${state.message}`;
      target.replaceChildren(row);
      return;
    }
  }
}

let current: AbortController | undefined;

export function showOrders(status: "open" | "shipped"): Promise<void> {
  current?.abort();
  const controller = new AbortController();
  current = controller;
  return loadWithSkeleton<OrderSummary[]>(
    async (signal) => {
      const response = await fetch(`/api/orders?status=${status}&limit=50`, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as OrderSummary[];
    },
    (state) => renderOrders(list, state),
    controller.signal,
  );
}

void showOrders("open");
```

يعطي CSS (غير المعروض) `.order-row` ارتفاعًا ثابتًا، ويعطي كل `.sk-bar` خلفية رمادية فاتحة وزوايا مستديرة، ويضيف رسمًا متحركًا لطيفًا للوميض يُطفأ تحت استعلام الوسائط [prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion). وثمانية صفوف هيكلية تخمين للشاشة الأولى النموذجية؛ وأكثر من شاشة عرض واحدة لا يضيف شيئًا.

## متى تستخدمه

- سيكون العرض فارغًا مدة كافية للملاحظة (نحو 300 ملّي ثانية إلى بضع ثوانٍ) أثناء تحميل البيانات.
- شكل المحتوى معروف مسبقًا: القوائم، والبطاقات، والملفات الشخصية، والخلاصات، ولوحات المعلومات، وصفحات المقالات.
- إزاحة التخطيط عند التحميل مشكلة حقيقية، مقاسة أو مبلّغ عنها.
- تملأ [غلاف التطبيق](../غلاف-التطبيق/) بالمحتوى، والغلاف على الشاشة أصلًا.
- تُحمّل مناطق مختلفة باستقلال، وتريد أن تُحل كلٌّ منها وحدها دون حجب الأخرى.

## متى لا تستخدمه

- الاستجابات دائمًا تقريبًا أسرع من نحو 150 ملّي ثانية. أظهر المحتوى مباشرة.
- الانتظارات طويلة (عشرات الثواني) أو العمل مهمة بتقدم قابل للقياس، مثل رفع ملف أو تصدير تقرير. استخدم شريط تقدم بتقدير.
- تخطيط النتيجة غير متوقع: نتائج بحث قد تكون بندًا واحدًا أو ألفًا، أو مستند تعتمد بنيته على البيانات. الهيكل الخاطئ أسوأ من مؤشر دوار محايد.
- الإجراء كتابة يبدؤها المستخدم، مثل حفظ نموذج. أظهر حالة الزر أو استخدم [واجهة المستخدم المتفائلة](../واجهة-المستخدم-المتفائلة/).
- يمكن تسليم الصفحة كاملة من الخادم بـ[العرض من جانب الخادم](../العرض-من-جانب-الخادم/) بسرعة كافية فلا حاجة لحالة تحميل على جانب العميل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يبدو الانتظار أقصر وأكثر قابلية للتوقع | لا يقلل وقت التحميل الفعلي؛ وقد يخفي خلفية بطيئة |
| يحجز المساحة، فيصل المحتوى دون إزاحة تخطيط | يكرر معرفة التخطيط؛ وتنجرف الهياكل عن المكونات الحقيقية |
| يستطيع المستخدمون توجيه أنفسهم قبل وصول المحتوى | الهيكل غير المطابق يضلل ثم يهز |
| يدع المناطق تُحمّل وتُحل باستقلال | تبدو مناطق كثيرة تومض في آن مزدحمة وقد تشتت |
| يعمل جيدًا مع التدفق والعرض التدريجي | يحتاج عملًا إضافيًا لقارئات الشاشة وتقليل الحركة |

التوتر المحوري بين الطمأنة والأمانة. يعد الهيكل «هذا المحتوى على وشك الظهور، بشكل يقارب هذا». وحين يُوفى بالوعد بسرعة، يشعر المستخدمون بأن التطبيق مستجيب. وحين يطول الانتظار، يصبح الهيكل نفسه طريقة مهذبة لإخفاء نظام بطيء، ويتعلم المستخدمون أن الصناديق الرمادية تعني «اذهب وافعل شيئًا آخر». احتفظ بالهياكل لانتظارات عملت أصلًا على تقصيرها، وقِس أوقات التحميل الحقيقية بدلًا من الثقة بشعور الهيكل.

## ملاحظات التنفيذ

- **اشتق الهياكل من المكونات الحقيقية.** أدوم مقاربة متغير `loading` لكل مكوّن يعرض الحاويات نفسها بأبناء نائبين. وتنجرف مكونات الهياكل المنفصلة المرسومة يدويًا.
- **ثبّت الأبعاد.** احجز الارتفاعات للصفوف، والبطاقات، والصور (`aspect-ratio` للصورة مثالي). من هنا تأتي فائدة إزاحة التخطيط.
- **استخدم تأخيرًا ومدة إظهار دنيا.** قيمتا المثال 150 و400 ملّي ثانية نقطتا بداية معقولتان؛ اضبطهما مقابل مئينات الكمون الحقيقية.
- **لا تحرّك بكثافة.** وميض بطيء منخفض التباين يكفي. عطّله تحت تفضيلات تقليل الحركة. وتتخطى بعض الفرق الرسم المتحرك تمامًا وتظل تحصل على معظم الفائدة.
- **أعلن الحالة للتقنيات المساعدة.** أخفِ العناصر النائبة بـ`aria-hidden`، واضبط `aria-busy` على المنطقة أثناء التحميل، وتأكد من إعلان المحتوى المحمّل أو الخطأ أو قابليته للتركيز.
- **عالج دائمًا الفشل والإلغاء.** استبدل الهيكل بخطأ وإجراء إعادة محاولة، وتجاهل نتائج الطلبات التي تخلى عنها المستخدم.
- **دفق حين تستطيع.** مع العرض على الخادم والتدفق، يستطيع الخادم إرسال الهيكل احتياطًا لمنطقة ودفق المحتوى الحقيقي فيها، فلا حاجة لطلب على جانب العميل. واحتياط `Suspense` في React صيغة واسعة الاستخدام لهذا.
- **اختبر المسار البطيء.** اخنق الشبكة في أدوات مطوري المتصفح وأضف كمونًا مصطنعًا في التطوير، وإلا ستتعفن حالات الهيكل دون أن تُرى.

## استخدامات معروفة

- استخدم تطبيق Polar لـLuke Wroblewski تحميلًا تدريجيًا على طراز الهياكل، وسمّت كتابته عام 2013 الفكرة ونشرتها.
- تُظهر الشبكات الاجتماعية والمهنية الكبيرة (Facebook وLinkedIn بينها) عناصر نائبة رمادية على شكل المحتوى في الخلاصات أثناء تحميل المنشورات.
- يُظهر تطبيق الويب في YouTube بطاقات فيديو نائبة قبل وصول الصور المصغرة والعناوين.
- تشحن مكتبات المكونات مكونات هيكلية، مثل `Skeleton` في MUI و`Skeleton` في Ant Design.

## أنماط ذات صلة

- [غلاف التطبيق](../غلاف-التطبيق/): يخزّن الإطار الثابت لتطبيق مؤقتًا؛ وتملأ الشاشات الهيكلية منطقة المحتوى داخل الغلاف أثناء تحميل البيانات.
- [واجهة المستخدم المتفائلة](../واجهة-المستخدم-المتفائلة/): تُظهر النتيجة المتوقعة لإجراء المستخدم نفسه فورًا؛ ولا يُظهر الهيكل إلا البنية لبيانات لا تملكها.
- [التحميل الكسول](../التحميل-الكسول/): يؤجل جلب المحتوى خارج الشاشة؛ والهياكل العنصر النائب المعتاد لتلك المناطق المؤجلة.
- [العرض من جانب الخادم](../العرض-من-جانب-الخادم/): قد يزيل الحاجة إلى هيكل، أو يدفق واحدًا احتياطًا للمناطق البطيئة.
- [التحسين التدريجي](../التحسين-التدريجي/): ابدأ من محتوى يعمل دون سكربت، ثم أضف حالات التحميل تحسينًا.
- [القائمة الافتراضية](../القائمة-الافتراضية/): كثيرًا ما تُظهر القوائم الطويلة صفوفًا هيكلية للبنود التي لم تُجلب بياناتها بعد.
- [التدهور الرشيق](../التدهور-الرشيق/): ما يفعله العرض حين يفشل التحميل بدلًا من الوميض إلى الأبد.

## المراجع وقراءات إضافية

- Luke Wroblewski، «Mobile Design Details: Avoid The Spinner»، LukeW Ideation + Design، سبتمبر 2013. المنشور الذي سمّى الشاشات الهيكلية. <https://www.lukew.com/ff/entry.asp?1797>
- Samhita Tankala، «Skeleton Screens 101»، Nielsen Norman Group، 2023. <https://www.nngroup.com/articles/skeleton-screens/>
- Jakob Nielsen، «Response Times: The 3 Important Limits»، Nielsen Norman Group (أصلًا من *Usability Engineering*، 1993). <https://www.nngroup.com/articles/response-times-3-important-limits/>
- Jakob Nielsen، *Usability Engineering*، Academic Press، 1993.
- web.dev، «Optimize Cumulative Layout Shift». <https://web.dev/articles/optimize-cls>
- MDN Web Docs، «aria-busy». <https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy>
- MDN Web Docs، «prefers-reduced-motion». <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion>
- توثيق React، «Suspense». <https://react.dev/reference/react/Suspense>
- ويكيبيديا، «Perceived performance». <https://en.wikipedia.org/wiki/Perceived_performance>
