---
title: التحسين التدريجي
slug: التحسين-التدريجي
category: user-interface
kind: pattern
summary: ابنِ أساسًا يعمل للجميع بـHTML عادي ورحلات إلى الخادم، ثم أضف CSS وJavaScript فوقه طبقاتٍ تحسينية للمتصفحات التي تدعمها.
aliases:
  - التحسين التدريجي
  - PE
  - التحسين الطبقي
  - Progressive Enhancement
  - Layered Enhancement
tags:
  - resilience
  - accessibility
  - html
  - javascript
related:
  - التدهور-الرشيق
  - العرض-من-جانب-الخادم
  - معمارية-الجزر
  - واجهة-المستخدم-المتفائلة
  - توليد-المواقع-الثابتة
  - البديل-الاحتياطي
---
# التحسين التدريجي

## ملخص

يبدأ التحسين التدريجي من المحتوى والوظيفة الجوهرية مسلّمين HTML دلاليًا يعمل في أي متصفح، مع معالجة كل إجراء بروابط ونماذج حقيقية. ويُضاف العرض (CSS) والسلوك (JavaScript) طبقاتٍ، يُختبر دعم كلٍّ منها قبل استخدامها. وإن غابت طبقة أو فشلت، يعود المستخدم إلى الطبقة تحتها بدلًا من صفحة مكسورة.

## أسماء أخرى

PE، والتحسين الطبقي (Layered Enhancement). وكثيرًا ما يُقارن بالتدهور الرشيق، الذي يبدأ من أغنى تجربة ويرقّع البدائل للعملاء الأضعف.

## الغرض

جعل المهمة الجوهرية لكل صفحة تعمل لكل مستخدم، على كل جهاز وشبكة، ومعاملة السلوك الأغنى تحسينًا فوق ذلك الأساس بدلًا من شرط مسبق له.

## المشكلة

تتيح سلسلة بقالة للعملاء حجز فترة استلام. بُنيت الصفحة عنصر واجهة معروضًا على العميل: `<div>` يملؤه سكربت ببلاطات قابلة للنقر، كلٌّ منها موصول باستدعاء `fetch`. ويعمل جيدًا على حواسيب المطورين المحمولة.

في الإنتاج، لا تكمل نسبة صغيرة من الجلسات حجزًا أبدًا. وتكشف السجلات عدة أسباب. بعض العملاء في قطارات حيث تنتهي مهلة الحزمة بحجم 300 كيلوبايت في منتصفها. ويجرّد وكيل مؤسسي السكربتات من نطاق غير مألوف. وترمي إضافة متصفح خطأً أثناء البدء، ما يوقف عنصر الواجهة عن العرض. ولا يستطيع مستخدم قارئ شاشة تحديد بلاطة، لأن البلاطات عناصر `<div>` بلا أدوار أو دعم للوحة المفاتيح. ويفتقر جهاز لوحي أقدم إلى واجهة برمجية افترضتها الحزمة. ولكل هؤلاء العملاء، النتيجة واحدة: صندوق فارغ ولا طريقة للحجز.

لم يفتقر أيٌّ منهم إلى جهاز قادر أو مستخدم راغب. افتقروا إلى الشيء الوحيد الذي اعتمد عليه التصميم: سكربت مسلّم بإتقان ومنفذ بإتقان. ولهذا يخبر دليل خدمة GOV.UK الفرق بأن كل الخدمات الحكومية يجب أن تتبع التحسين التدريجي، حتى حين يحتاج جزء من الخدمة JavaScript.

## السياق والقوى المؤثرة

- **التسليم غير موثوق.** تنقطع الشبكات، وتفشل شبكات توصيل المحتوى، وتتدخل الوكلاء، وتكسر الإضافات الصفحات. والسكربتات أهش طبقة لأن خطأً واحدًا قد يوقفها كلها.
- **تتنوع الأجهزة بشكل هائل.** تزور موقعك المتصفحات القديمة، والهواتف الضعيفة، وقارئات الكتب الإلكترونية، والتقنيات المساعدة كلها.
- **HTML متين بشكل لافت.** تتجاهل المتصفحات ما لا تفهمه وتظل تعرض الباقي. وتعمل النماذج والروابط منذ الويب المبكر.
- **يتوقع المستخدمون تفاعلًا غنيًا.** التحقق الفوري، وعدم إعادة تحميل الصفحة كاملة، والانتقالات السلسة أصبحت عادية الآن.
- **تبني الفرق بأدوات تبدأ بـJavaScript.** تجعل أطر كثيرة عرض كل شيء على العميل أسهل من البدء من HTML.
- **سهولة الوصول متطلب.** تجلب العناصر الدلالية دعم لوحة المفاتيح ودلالات قارئ الشاشة مجانًا؛ ويجب أن تعيد عناصر الواجهة المخصصة إنشاءها يدويًا.

## الحل

ابنِ في ثلاث طبقات، بهذا الترتيب، وأبقِ كلًّا منها مستقلة عن الطبقات فوقها.

1. **المحتوى والوظيفة في HTML.** استخدم العناصر الدلالية. كل إجراء رابط (`<a href>`) أو نموذج (`<form action method>`) يستطيع الخادم معالجته باستجابة صفحة كاملة.
2. **العرض في CSS.** يحسّن التخطيط والتنسيق HTML. استخدم استعلامات الميزات (`@supports`) للتقنيات الأحدث، حتى تظل المتصفحات الأقدم تحصل على صفحة مقروءة.
3. **السلوك في JavaScript.** تعترض السكربتات الروابط والنماذج نفسها التي يستخدمها الأساس، وتتحقق من وجود الميزات التي تحتاجها، ثم توفر مسارًا أغنى: تحديثات في المكان، وتحقق حي، ورسوم متحركة. وإن فشل فحص أو رمى سكربت، يظل الأساس يعمل.

المشاركون:

- **الترميز الأساسي.** HTML دلالي يحمل كل المحتوى وكل إجراء.
- **نقاط الخادم.** تعالج إرسالات النماذج والتنقلات العادية، ويمكنها أيضًا الإجابة عن الطلبات المحسّنة (مثلًا JSON أو أجزاء HTML).
- **كشف الميزات.** كود يختبر القدرات التي يحتاجها تحسين، بدلًا من شم أسماء المتصفحات.
- **سكربتات التحسين.** [JavaScript غير مقتحم](https://en.wikipedia.org/wiki/Unobtrusive_JavaScript) يرتبط بعناصر موجودة ولا يصبح أبدًا الطريقة الوحيدة لإكمال مهمة.

التحسين التدريجي مقاربة تصميم، لا تقنية عرض. ويجعله [العرض من جانب الخادم](../العرض-من-جانب-الخادم/)، و[توليد المواقع الثابتة](../توليد-المواقع-الثابتة/)، و[معمارية الجزر](../معمارية-الجزر/) سهلًا، لأنها كلها تسلّم HTML أولًا. ويستطيع تطبيق معروض على العميل تطبيقه ضمن حدوده الخاصة، لكنه يبدأ من موقع ضعف.

## البنية

```mermaid
flowchart TB
    subgraph Layer3[Layer 3: JavaScript behavior]
        JS[Intercept submit, fetch JSON, update in place]
    end
    subgraph Layer2[Layer 2: CSS presentation]
        CSS[Layout, styling, @supports for newer features]
    end
    subgraph Layer1[Layer 1: HTML content and function]
        Form[form method=post action=/pickup-slots] --> Server[Server handles POST, redirects]
    end
    Layer3 -->|enhances| Layer1
    Layer2 -->|styles| Layer1
    JS -. on failure, falls back to .-> Form
```

نموذج HTML هو الأساس ويتحدث إلى الخادم بنفسه. ويمنحه CSS تنسيقه. ويعترض JavaScript، حين يُحمّل وتوجد الميزات اللازمة، حدث الإرسال وينفذ الإجراء نفسه عبر `fetch`، محدّثًا الصفحة في مكانها. وإن فشل السكربت في التحميل، أو رمى، أو كشف ميزة مفقودة، يترك النموذج وشأنه ويرسله المتصفح بشكل عادي.

## مثال

الأساس نموذج معروض على الخادم بأزرار راديو، واحد لكل فترة. يعمل دون JavaScript إطلاقًا. ويقبل معالج الخادم إرسال نموذج عاديًا وطلبًا محسّنًا معًا، مستخدمًا ترويسة `Accept` للتمييز بينهما.

```typescript
// server/pickup-slots.ts (a framework-neutral handler using web-standard Request and Response)
interface Slot { id: string; label: string; remaining: number }

declare function listSlots(storeId: string): Promise<Slot[]>;
declare function reserveSlot(customerId: string, slotId: string): Promise<{ ok: true } | { ok: false; reason: string }>;
declare function escapeHtml(text: string): string;

export async function renderSlotForm(storeId: string, error?: string): Promise<string> {
  const slots = await listSlots(storeId);
  const options = slots
    .map((s) => `<label><input type="radio" name="slotId" value="${escapeHtml(s.id)}" required
      ${s.remaining === 0 ? "disabled" : ""}> ${escapeHtml(s.label)} (${s.remaining} left)</label>`)
    .join("");
  return `<form method="post" action="/pickup-slots" class="slot-picker">
    <fieldset><legend>Choose a pickup time</legend>${options}</fieldset>
    ${error ? `<p role="alert">${escapeHtml(error)}</p>` : ""}
    <p class="status" aria-live="polite"></p>
    <button type="submit">Reserve slot</button>
  </form>`;
}

export async function handleReserve(request: Request, customerId: string): Promise<Response> {
  const form = await request.formData();
  const slotId = String(form.get("slotId") ?? "");
  const wantsJson = request.headers.get("accept")?.includes("application/json") ?? false;
  const result = await reserveSlot(customerId, slotId);

  if (wantsJson) {
    return Response.json(result, { status: result.ok ? 200 : 409 });
  }
  if (result.ok) {
    return Response.redirect(new URL("/pickup-slots/confirmed", request.url), 303); // Post/Redirect/Get
  }
  const html = await renderSlotForm("store-42", result.reason);
  return new Response(html, { status: 409, headers: { "content-type": "text/html; charset=utf-8" } });
}
```

يجد سكربت التحسين النموذج، ويتحقق من الميزات التي يعتمد عليها، ويتولى الإرسال. يرسل `FormData` نفسها إلى الرابط نفسه، فيوجد مسار كود خادم واحد للصيانة. ويرتد أي فشل غير متوقع إلى إرسال عادي.

```typescript
// client/enhance-slot-picker.ts
type ReserveResult = { ok: true } | { ok: false; reason: string };

function supportsEnhancement(): boolean {
  return "fetch" in window && "FormData" in window && "AbortSignal" in window && "timeout" in AbortSignal;
}

function enhanceSlotPicker(form: HTMLFormElement): void {
  const status = form.querySelector<HTMLElement>(".status");
  const button = form.querySelector<HTMLButtonElement>("button[type=submit]");
  if (!status || !button) return; // markup changed; keep the baseline

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    button.disabled = true;
    status.textContent = "Reserving...";

    try {
      const response = await fetch(form.action, {
        method: "POST",
        body: new FormData(form),
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(8_000),
      });
      const result = (await response.json()) as ReserveResult;
      if (result.ok) {
        window.location.assign("/pickup-slots/confirmed");
        return;
      }
      status.textContent = result.reason;
      button.disabled = false;
    } catch {
      // Network trouble or an unexpected response: let the browser do a normal post.
      form.submit();
    }
  });

  form.classList.add("is-enhanced"); // CSS can now style for the richer experience
}

if (supportsEnhancement()) {
  document.querySelectorAll<HTMLFormElement>("form.slot-picker").forEach(enhanceSlotPicker);
}
```

لاحظ ما لا يفعله السكربت. لا يعرض الفترات، ولا يخترع ترميزه الخاص، ولا يستدعي نقطة لا يستطيع الأساس بلوغها. يفترض أن HTML يعمل أصلًا ويجعله أفضل. ويدع الصنف `is-enhanced` CSS يخفي العناصر التي لا معنى لها إلا مع السكربتات، فلا يرى زائر غير محسّن أبدًا عنصر تحكم لا يفعل شيئًا.

## متى تستخدمه

- الخدمات الموجهة للجمهور حيث لا تستطيع التحكم في المتصفح، أو الجهاز، أو الشبكة: الحكومة، والصحة، والمصارف، والتجزئة، والأخبار.
- المهام الجوهرية مثل التسجيل، والبحث، والشراء، والحجز، والدفع، التي يجب أن تعمل في الظروف السيئة.
- المواقع ذات الالتزامات القانونية أو الأخلاقية بسهولة الوصول.
- مواقع المحتوى التي تعرض HTML أصلًا على الخادم أو وقت البناء، حيث الأساس شبه مجاني.
- الفرق التي تريد المتانة ضد أخطاء سكربتاتها الخاصة وإخفاقات الأطراف الثالثة.

## متى لا تستخدمه

- التطبيقات التي وظيفتها الجوهرية على جانب العميل بطبيعتها، مثل محررات الصور، والألعاب، والخرائط، ولوحات الرسم التعاونية في الوقت الحقيقي، ومكالمات الفيديو. لا يوجد أساس HTML ذو معنى هناك؛ قدّم رسالة واضحة بدلًا من ذلك.
- الأدوات الداخلية المستخدمة على أسطول متصفحات معروف مُدار، حيث يشتري العمل الأساسي الإضافي القليل.
- التطبيقات التي تبدأ دون اتصال وتأتي قيمتها الرئيسية من التخزين والمزامنة على جانب العميل.
- النماذج الأولية والعروض التوضيحية المؤقتة حيث سرعة البناء أهم من الوصول. أعد النظر قبل الإطلاق.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعمل المهام الجوهرية رغم إخفاقات السكربتات، والشبكات البطيئة، والأجهزة القديمة | مساران (أساسي ومحسّن) للتصميم والاختبار |
| تتحسن سهولة الوصول لأن HTML الدلالي يحمل المعنى ودعم لوحة المفاتيح | يتطلب معالجة على جانب الخادم لكل إجراء، لا واجهات JSON البرمجية فقط |
| المحتوى سريع العرض وسهل الفهرسة لمحركات البحث | يصعب التعبير عن بعض التفاعلات الغنية روابط ونماذج أولًا |
| يمكن شحن التحسينات، أو إزالتها، أو فشلها باستقلال | يقاوم الإعدادات الافتراضية لأطر العرض على العميل |
| يشجع فصلًا نظيفًا بين المحتوى، والعرض، والسلوك | يجب أن يخطط المصممون التجربة الأساسية، لا المثالية فقط |

التوتر المحوري بين الوصول والغنى. يكلّف تصميم الأساس أولًا جهدًا مقدمًا ويقيّد كيفية بناء بعض التفاعلات. وبالمقابل، يصبح كل تحسين اختياريًا، ما يعني أن كل فشل في طبقة التحسين قابل للنجاة. والفرق التي تتخطى الأساس عادةً تكتشف قيمته خلال أول انقطاع CDN لديها أو أول تدقيق سهولة وصول.

## ملاحظات التنفيذ

- **ابدأ بـHTML، حرفيًا.** ابنِ الصفحة واختبرها مع تعطيل JavaScript قبل كتابة كود التحسين.
- **استخدم مسار خادم واحدًا.** دع الطلبات المحسّنة تصل إلى النقاط نفسها بترويسة `Accept` مختلفة، أو أعد أجزاء HTML، حتى تعيش قواعد العمل في مكان واحد.
- **اكشف الميزات، لا المتصفحات.** اختبر الواجهات البرمجية المحددة التي تحتاجها. وحمّل السكربتات الحديثة بـ`<script type="module">`، التي تتجاهلها المتصفحات الأقدم.
- **افشل نحو الأساس.** غلّف التحسينات حتى يترك الاستثناء السلوك الأصلي سليمًا، كما تفعل `catch` في المثال.
- **احفظ الدلالات.** إن استبدلت عنصر تحكم أصليًا بآخر مخصص، احفظ الأدوار، والملصقات، ومعالجة التركيز، ودعم لوحة المفاتيح.
- **ميّزه عن التدهور الرشيق.** يصف [التدهور الرشيق](../التدهور-الرشيق/) في هذا الفهرس نظامًا عاملًا يتخلص من الميزات تحت الضغط؛ وفي نقاشات الواجهة الأمامية يسمّي المصطلح أيضًا مقاربة التصميم من الأعلى إلى الأسفل التي يعكسها التحسين التدريجي.
- **اقرنه بالتفاؤل بعناية.** [واجهة المستخدم المتفائلة](../واجهة-المستخدم-المتفائلة/) تحسين جيد طالما يظل النموذج الأساسي يعمل دونه.

## استخدامات معروفة

- يتطلب دليل خدمة GOV.UK من الخدمات استخدام التحسين التدريجي ويوثّق كيفية البناء بتلك الطريقة.
- صُممت إجراءات النماذج في Remix وSvelteKit بحيث تُرسل النماذج دون JavaScript وتُحسّن حين يُحمّل.
- يعترض Hotwire (Turbo) وhtmx الروابط والنماذج القياسية لتحديث الصفحات في مكانها، مرتدّين إلى التنقل العادي.
- تشحن مواقع محتوى كثيرة مبنية بمولّدات ثابتة أو [معمارية الجزر](../معمارية-الجزر/) HTML عاملًا أولًا ولا تضيف السكربتات إلا لعناصر واجهة محددة.

## أنماط ذات صلة

- [التدهور الرشيق](../التدهور-الرشيق/): يقلل الوظائف تحت الفشل وقت التشغيل؛ ويصمم التحسين التدريجي النسخة المخفّضة أولًا.
- [العرض من جانب الخادم](../العرض-من-جانب-الخادم/): يسلّم أساس HTML لكل طلب.
- [توليد المواقع الثابتة](../توليد-المواقع-الثابتة/): يسلّم أساس HTML من ملفات مبنية مسبقًا.
- [معمارية الجزر](../معمارية-الجزر/): تطبق التحسين على المكونات الفردية بترطيب مستقل.
- [واجهة المستخدم المتفائلة](../واجهة-المستخدم-المتفائلة/): تحسين يجعل الإجراءات تبدو فورية، مضاف فوق نموذج عامل.
- [البديل الاحتياطي](../البديل-الاحتياطي/): فكرة المتانة العامة لبديل أدنى حين يفشل المسار المفضل.

## المراجع وقراءات إضافية

- Steven Champeon وNick Finck، «Inclusive Web Design for the Future»، عرض تقديمي في SXSW Interactive، 2003. المحاضرة التي قدّمت المصطلح.
- Aaron Gustafson، «Understanding Progressive Enhancement»، *A List Apart*، 2008. <https://alistapart.com/article/understandingprogressiveenhancement/>
- Aaron Gustafson، *Adaptive Web Design: Crafting Rich Experiences with Progressive Enhancement*، الطبعة الثانية، New Riders، 2015.
- Jeremy Keith، *Resilient Web Design*، 2016. <https://resilientwebdesign.com/>
- Government Digital Service، «Using progressive enhancement»، GOV.UK Service Manual. <https://www.gov.uk/service-manual/technology/using-progressive-enhancement>
- MDN Web Docs، «Progressive enhancement» (مسرد). <https://developer.mozilla.org/en-US/docs/Glossary/Progressive_Enhancement>
- توثيق SvelteKit، «Form actions». <https://svelte.dev/docs/kit/form-actions>
- ويكيبيديا، «Progressive enhancement». <https://en.wikipedia.org/wiki/Progressive_enhancement>
