---
title: العرض من جانب الخادم
slug: العرض-من-جانب-الخادم
category: user-interface
kind: pattern
summary: ولّد HTML الصفحة على الخادم لكل طلب، حتى يستطيع المتصفح عرض محتوى ذي معنى قبل تشغيل JavaScript التطبيق، أو دونه.
aliases:
  - العرض من جانب الخادم
  - SSR
  - العرض الشامل
  - Server-Side Rendering
  - Universal Rendering
  - Isomorphic Rendering
tags:
  - rendering
  - hydration
  - web-performance
  - seo
related:
  - توليد-المواقع-الثابتة
  - معمارية-الجزر
  - التحسين-التدريجي
  - غلاف-التطبيق
  - شاشة-الهيكل-العظمي
  - واجهات-خلفية-للواجهات-الأمامية
  - التخزين-المؤقت-الجانبي
  - الواجهات-الأمامية-المصغرة
---
# العرض من جانب الخادم

## ملخص

مع العرض على الخادم (SSR)، يشغّل الخادم كود العرض لكل طلب ويستجيب بـHTML كامل للصفحة، مملوء أصلًا بالبيانات. ويستطيع المتصفح رسم المحتوى حالما يصل HTML. وإن احتاجت الصفحة تفاعلية، فإن JavaScript العميل حينها «يرطّب» ذلك HTML بدلًا من بناء الصفحة من الصفر.

## أسماء أخرى

SSR. ويصف العرض الشامل (Universal Rendering) والعرض المتماثل (Isomorphic Rendering) المتغير الحديث حيث تعمل المكونات نفسها على الخادم وفي المتصفح. والقوالب التقليدية على جانب الخادم (PHP، وJSP، وعروض Rails) الفكرة نفسها دون ترطيب على جانب العميل.

## الغرض

تقصير الوقت حتى يرى المستخدم محتوى حقيقيًا، وجعل كل صفحة قابلة للفهرسة والمشاركة دون تنفيذ JavaScript، ونقل جلب البيانات قرب البيانات، مع السماح بتجربة عميل غنية بعد التحميل.

## المشكلة

تأمل صفحة تتبع الطلبات لبائع تجزئة، مبنية [تطبيق صفحة واحدة](https://en.wikipedia.org/wiki/Single-page_application) معروضًا على العميل. ينقر عميل رابطًا في بريد شحن على هاتف بإشارة ضعيفة. يعيد الخادم مستند HTML شبه فارغ بـ`<div id="root"></div>` وسكربت بحجم 400 كيلوبايت. ينزّل الهاتف السكربت، ويحلله ويشغّله، ويقلع التطبيق، ويكتشف المسار، ويستدعي واجهة الطلبات البرمجية، وينتظر الاستجابة، ويعرض أخيرًا حالة الطلب. تلك ثلاث رحلات شبكة متتابعة زائد عمل ثقيل على الخيط الرئيسي قبل أن يرى العميل كلمة واحدة. وتُظهر الصفحة مؤشرًا دوارًا أربع أو خمس ثوانٍ.

وتسوء الصفحة نفسها في أماكن أخرى. تُظهر معاينات الروابط في تطبيقات الدردشة بطاقة فارغة، لأن زواحفها لا تشغّل JavaScript. وتفهرس بعض زواحف البحث الصفحة متأخرة أو جزئيًا. والعملاء الذين يحجبون السكربتات، أو الذين فشل سكربتهم في التحميل من CDN متقلب، لا يرون شيئًا إطلاقًا.

المسألة الأساسية أن المتصفح لا يستطيع إظهار أي شيء حتى يعمل التطبيق، ولا يستطيع التطبيق العمل حتى يُنزّل.

## السياق والقوى المؤثرة

- **السرعة المدركة تقود السلوك.** يؤثر الوقت حتى أول محتوى ذي معنى، المقاس مثلًا بـLargest Contentful Paint، بقوة في الارتداد والتحويل.
- **الخوادم قريبة من البيانات.** يجلب خادم في المنطقة نفسها لقاعدة البيانات في ملّي ثوانٍ ما يحتاج الهاتف مئات الملّي ثوانٍ له.
- **تريد الزواحف والمعاينات HTML.** يعمل [تحسين محركات البحث](https://en.wikipedia.org/wiki/Search_engine_optimization) والمعاينات الاجتماعية أفضل مع المحتوى في الاستجابة الأولى.
- **يكلّف العرض معالج الخادم.** يشغّل كل طلب الآن كود العرض، ما يحتاج سعة ويضيف إلى [الوقت حتى أول بايت](https://en.wikipedia.org/wiki/Time_to_first_byte).
- **لا تزال التفاعلية تحتاج JavaScript.** يبدو HTML المعروض جاهزًا قبل أن يكون كذلك، وقد يجعله الترطيب غير مستجيب لفترة.
- **تقاوم البيانات المخصصة التخزين المؤقت.** لا يمكن تقديم الصفحات التي تختلف لكل مستخدم من ذاكرة مؤقتة مشتركة بسهولة الملفات الثابتة.

## الحل

مع كل طلب، يحل الخادم المسار، ويجلب البيانات التي تحتاجها الصفحة، ويعرض العرض إلى نص أو تدفق HTML، ويرسله مع البيانات مضمّنة. وفي المتغير الشامل، ينزّل المتصفح بعدها المكونات نفسها ويرطّب: يرفق معالجات الأحداث بـDOM الموجود ويتبنى البيانات المضمّنة حالة ابتدائية، دون إعادة الجلب.

المشاركون:

- **معالج الطلب.** يعيّن الرابط إلى صفحة ويملك رموز الحالة، وإعادات التوجيه، وترويسات التخزين المؤقت.
- **محمّل البيانات.** يجلب ما تحتاجه الصفحة على الخادم، كثيرًا بالتوازي، قرب الخدمات.
- **العارض.** يحوّل المكونات أو القوالب زائد البيانات إلى HTML. وتدفق العارضات المتدفقة الرأس والترميز المبكر قبل جاهزية البيانات البطيئة.
- **الحالة المسلسلة.** البيانات المستخدمة للعرض، مضمّنة بأمان في HTML حتى لا يجلبها العميل مجددًا.
- **سكربت الترطيب (اختياري).** كود عميل يرفق السلوك بـDOM المعروض على الخادم.

يجيب العرض على الخادم عن سؤال واحد: أين ومتى يُنتج HTML. وجوابه «على الخادم، لكل طلب». ويجيب [توليد المواقع الثابتة](../توليد-المواقع-الثابتة/) «على الخادم، وقت البناء». وتبقي [معمارية الجزر](../معمارية-الجزر/) HTML العرض على الخادم وتغيّر مقدار ما يُرطّب منه.

## البنية

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Web server
    participant API as Orders service
    B->>S: GET /orders/A1001
    S->>API: fetch order A1001
    S-->>B: stream head and page header
    API-->>S: order data
    S-->>B: stream order HTML and serialized state
    B->>B: paint content (no JavaScript needed)
    B->>S: GET /assets/order-page.js
    B->>B: hydrate: attach handlers, adopt state
```

يبدأ الخادم الاستجابة قبل وصول بيانات الطلب، فيستطيع المتصفح البدء في جلب أوراق الأنماط ورسم الإطار. وحين تصل البيانات، يعرض الخادم الباقي ويدفقه. وتكون الصفحة مقروءة عند تلك النقطة. ثم يرطّب سكربت العميل، جاعلًا أزرارًا مثل «ألغِ الطلب» تفاعلية دون إعادة طلب الطلب.

## مثال

يستخدم هذا المثال خادم HTTP المدمج في Node ودوال قوالب عادية حتى ترى كل جزء متحرك؛ وتؤتمت أطر مثل Next.js، وNuxt، وSvelteKit، وRemix الخطوات نفسها. يدفق الخادم الصفحة على دفعتين ويضمّن الحالة بأمان.

```typescript
// server.ts
import { createServer, type ServerResponse } from "node:http";

interface Order {
  id: string;
  status: "processing" | "shipped" | "delivered" | "canceled";
  items: { name: string; quantity: number }[];
  cancellable: boolean;
}

const escapeHtml = (s: string): string =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

// JSON inside <script> must not contain "</script>", so escape every "<".
const serializeState = (value: unknown): string =>
  JSON.stringify(value).replaceAll("<", "\\u003c");

function renderOrder(order: Order): string {
  const items = order.items
    .map((i) => `<li>${escapeHtml(i.name)} &times; ${i.quantity}</li>`)
    .join("");
  const cancel = order.cancellable
    ? `<form method="post" action="/orders/${escapeHtml(order.id)}/cancel">
         <button type="submit">Cancel order</button>
       </form>`
    : "";
  return `<h1>Order ${escapeHtml(order.id)}</h1>
    <p class="status" data-status>${order.status}</p>
    <ul>${items}</ul>${cancel}`;
}

async function fetchOrder(id: string): Promise<Order | undefined> {
  const response = await fetch(`http://orders.internal/v1/orders/${encodeURIComponent(id)}`, {
    signal: AbortSignal.timeout(1_500),
  });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`orders service returned ${response.status}`);
  return (await response.json()) as Order;
}

async function handleOrderPage(id: string, res: ServerResponse): Promise<void> {
  const orderPromise = fetchOrder(id); // start fetching before writing anything
  orderPromise.catch(() => {}); // handled below; avoid an unhandled rejection while we write the head

  res.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "private, no-store", // personalized page
  });
  res.write(`<!doctype html><html lang="en"><head>
    <meta charset="utf-8"><title>Your order</title>
    <link rel="stylesheet" href="/assets/site.css">
    <script type="module" src="/assets/order-page.js"></script>
    </head><body><header>Outdoor Supply Co.</header><main id="order">`);

  try {
    const order = await orderPromise;
    if (!order) {
      res.end(`<p>We could not find that order.</p></main></body></html>`);
      return;
    }
    res.end(`${renderOrder(order)}</main>
      <script type="application/json" id="initial-state">${serializeState(order)}</script>
      </body></html>`);
  } catch (error) {
    console.error("order page render failed", error);
    res.end(`<p>Order details are temporarily unavailable. Please refresh in a moment.</p></main></body></html>`);
  }
}

createServer((req, res) => {
  const match = /^\/orders\/([\w-]+)$/.exec(req.url ?? "");
  if (req.method === "GET" && match) {
    void handleOrderPage(match[1], res);
    return;
  }
  res.writeHead(404).end("Not found");
}).listen(3000);
```

لأن سطر الحالة أُرسل أصلًا حين يبدأ الجسم بالتدفق، يحصل طلب مفقود على رسالة ودية بالحالة 200. وإن كانت رموز الحالة الصحيحة مهمة لتلك الحالة، انتظر البيانات قبل استدعاء `writeHead` ودفق الأجزاء البطيئة فقط بعده. وذلك الاختيار بين التدفق المبكر ومعرفة الحالة أولًا أحد قرارات التصميم الحقيقية في العرض على الخادم.

يرطّب سكربت العميل الصفحة. سكربتات الوحدات مؤجلة، فيعمل بعد تحليل المستند. ويقرأ الحالة المضمّنة بدلًا من استدعاء الواجهة البرمجية مجددًا، ويرقّي نموذج الإلغاء إلى إجراء في المكان. ودون السكربت، يظل النموذج يعمل طلب POST عاديًا.

```typescript
// order-page.ts (browser)
interface Order { id: string; status: string; cancellable: boolean }

const stateElement = document.getElementById("initial-state");
if (stateElement?.textContent) {
  const order = JSON.parse(stateElement.textContent) as Order;
  const statusElement = document.querySelector<HTMLElement>("[data-status]")!;
  const form = document.querySelector<HTMLFormElement>("#order form");

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button")!;
    button.disabled = true;
    const response = await fetch(`/api/orders/${encodeURIComponent(order.id)}/cancel`, { method: "POST" });
    if (response.ok) {
      statusElement.textContent = "canceled";
      form.remove();
    } else {
      button.disabled = false;
      statusElement.textContent = `${order.status} (cancellation failed, please try again)`;
    }
  });
}
```

## متى تستخدمه

- يجب أن يظهر المحتوى بسرعة عند التحميل الأول، خاصة على شبكات الهاتف والأجهزة الأضعف.
- الصفحات مخصصة أو تتغير كثيرًا بحيث لا يمكن بناؤها مسبقًا، مثل صفحات الحساب، أو نتائج البحث، أو القوائم المعتمدة على المخزون.
- ترتيب البحث، أو معاينات الروابط، أو الوصول للعملاء دون JavaScript مهم.
- تعيش البيانات التي تحتاجها الصفحة قرب خوادمك، وجلبها من المتصفح سيستغرق عدة رحلات.
- تريد نموذج مكونات واحدًا للخادم والعميل، حتى يعرض العرض نفسه HTML الابتدائي والتحديثات اللاحقة.

## متى لا تستخدمه

- المحتوى نفسه لكل زائر ونادرًا ما يتغير. يقدّمه [توليد المواقع الثابتة](../توليد-المواقع-الثابتة/) أسرع وأرخص من CDN.
- يعيش التطبيق خلف تسجيل دخول، ويُستخدم ساعات متواصلة، وسرعة التحميل الأول قليلة الأهمية (لوحات المعلومات الداخلية، والمحررات). تطبيق معروض على العميل بـ[غلاف التطبيق](../غلاف-التطبيق/) أبسط.
- لا تستطيع خوادمك استيعاب حمل العرض في الذروة، وليست لديك قصة تخزين مؤقت للمخرجات المعروضة.
- معظم الصفحة تفاعلي، فيكلّف الترطيب تقريبًا بقدر العرض على العميل ولا يضيف العرض على الخادم أساسًا إلا رسمًا أول سريعًا لكنه غير مستجيب.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| أول رسم محتوى سريع، بلا صفحة فارغة أثناء تحميل السكربتات | معالج الخادم وذاكرته لكل طلب؛ يحتاج تخطيط سعة |
| المحتوى قابل للفهرسة والمعاينة دون JavaScript | ينمو الوقت حتى أول بايت مع أبطأ اعتمادية بيانات ما لم تدفق |
| يحدث جلب البيانات قرب الخدمات، بالتوازي | قد يترك الترطيب الصفحة مرئية لكن غير مستجيبة |
| يعمل مع التحسين التدريجي: تعمل النماذج والروابط قبل السكربتات | يجب أن يعمل الكود في بيئتين؛ وتحتاج الواجهات البرمجية الخاصة بالمتصفح حراسًا |
| يعالج العرض لكل طلب التخصيص طبيعيًا | يصعب تخزين HTML المخصص مؤقتًا على الحافة |

التوتر المحوري بين سرعة الرؤية وسرعة الفعل. يجعل العرض على الخادم الصفحة مرئية مبكرًا، وفي صيغته الشاملة يطلب بعدها من المتصفح تنزيل المكونات نفسها وتنفيذها لجعلها تفاعلية. وإن كان الترطيب ثقيلًا، تكون قد نقلت الانتظار لا أزلته، وقد ينقر المستخدمون أزرارًا لا تستجيب بعد. والتدفق، والترطيب الانتقائي، والجزر كلها موجودة لتضييق تلك الفجوة.

## ملاحظات التنفيذ

- **دفق حين تكون البيانات بطيئة.** ادفق الرأس مبكرًا حتى يبدأ المتصفح تحميل CSS والخطوط بينما ينتظر الخادم البيانات. تفعل `renderToPipeableStream` في React والواجهات البرمجية المماثلة هذا بحدود suspense.
- **تجنب عدم تطابق الترطيب.** يجب أن ينتج الخادم والعميل ترميزًا متطابقًا. والطوابع الزمنية، والمعرّفات العشوائية، وتنسيق الإعدادات المحلية والمناطق الزمنية، وفحوص `window` في كود العرض أسباب متكررة.
- **سلسل الحالة بأمان.** هرّب `<` في JSON المضمّن لمنع حقن السكربتات، ولا تضمّن أبدًا بيانات ينبغي ألا يراها المستخدم.
- **خزّن مؤقتًا ما تستطيع.** خزّن البيانات مؤقتًا بـ[التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/)، وخزّن الصفحات المجهولة مؤقتًا في CDN بأعمار قصيرة، وعلّم الاستجابات المخصصة `private`.
- **ضع ميزانيات على جلب البيانات.** استخدم مهلات على كل استدعاء علوي حتى لا تستطيع خدمة بطيئة واحدة حبس الاستجابة كاملة.
- **صمّم لغياب JavaScript أولًا.** تجعل الروابط والنماذج الحقيقية في HTML الخادم الترطيب تحسينًا لا متطلبًا؛ انظر [التحسين التدريجي](../التحسين-التدريجي/).
- **قِس على أجهزة حقيقية.** تتبّع Largest Contentful Paint وInteraction to Next Paint منفصلين؛ يحسّن العرض على الخادم الأول عادةً وقد يسيء الثاني.

## استخدامات معروفة

- يوفر Next.js، وNuxt، وSvelteKit، وRemix، ودعم العرض على الخادم في Angular عرضًا شاملًا على الخادم مع الترطيب لأطرها.
- يوفر React الدالة `renderToPipeableStream` للعرض المتدفق على الخادم و`hydrateRoot` للترطيب على العميل.
- تعرض الأطر الكلاسيكية المعروضة على الخادم مثل Ruby on Rails، وDjango، وLaravel، وASP.NET MVC HTML لكل طلب بالقوالب.
- يبني Hotwire (Turbo) وhtmx التفاعلية بجلب أجزاء HTML معروضة على الخادم بدلًا من JSON.

## أنماط ذات صلة

- [توليد المواقع الثابتة](../توليد-المواقع-الثابتة/): يعرض وقت البناء بدلًا من كل طلب؛ الخيار الأفضل للمحتوى المشترك بين كل الزوار.
- [معمارية الجزر](../معمارية-الجزر/): تبقي HTML المعروض على الخادم ولا ترطّب إلا المناطق التفاعلية.
- [التحسين التدريجي](../التحسين-التدريجي/): مبدأ التصميم الذي يجعل HTML الخادم مفيدًا قبل تحميل السكربتات.
- [غلاف التطبيق](../غلاف-التطبيق/): البديل المعروض على العميل الذي يخزّن إطار واجهة مؤقتًا ويجلب المحتوى لاحقًا.
- [شاشة الهيكل العظمي](../شاشة-الهيكل-العظمي/): عنصر نائب يستطيع العرض المتدفق على الخادم دفقه بينما البيانات معلقة.
- [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/): كثيرًا ما يعمل خادم العرض على الخادم خلفيةً لواجهته الأمامية لصفحاته.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): يبقي العرض لكل طلب سريعًا بتخزين البيانات العلوية مؤقتًا.
- [الواجهات الأمامية المصغرة](../الواجهات-الأمامية-المصغرة/): يمكن تركيبها على الخادم، مع عرض جزء كل فريق بالعرض على الخادم.

## المراجع وقراءات إضافية

- Jason Miller وAddy Osmani، «Rendering on the Web»، web.dev. <https://web.dev/articles/rendering-on-the-web>
- Lydia Hallie وAddy Osmani، «Server-side Rendering»، في *Learning Patterns*، patterns.dev.
- توثيق React، «renderToPipeableStream». <https://react.dev/reference/react-dom/server/renderToPipeableStream>
- توثيق React، «hydrateRoot». <https://react.dev/reference/react-dom/client/hydrateRoot>
- web.dev، «Largest Contentful Paint (LCP)». <https://web.dev/articles/lcp>
- web.dev، «Interaction to Next Paint (INP)». <https://web.dev/articles/inp>
- ويكيبيديا، «Hydration (web development)». <https://en.wikipedia.org/wiki/Hydration_(web_development)>
- ويكيبيديا، «Server-side scripting». <https://en.wikipedia.org/wiki/Server-side_scripting>
