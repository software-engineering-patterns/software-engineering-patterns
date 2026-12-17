---
title: غلاف التطبيق
slug: غلاف-التطبيق
category: user-interface
kind: pattern
summary: قسّم تطبيق الويب إلى غلاف صغير مخزّن مؤقتًا (التخطيط، والتنقل، والسكربتات والأنماط الجوهرية) يُحمّل فورًا من الجهاز، ومحتوى ديناميكي يُجلب إليه.
aliases:
  - غلاف التطبيق
  - معمارية غلاف التطبيق
  - نموذج غلاف التطبيق
  - App Shell
  - Application Shell Architecture
  - App Shell Model
tags:
  - progressive-web-apps
  - service-worker
  - offline
  - performance
  - frontend
related:
  - شاشة-الهيكل-العظمي
  - العرض-من-جانب-الخادم
  - التحسين-التدريجي
  - معمارية-الجزر
  - توليد-المواقع-الثابتة
  - التخزين-المؤقت-الجانبي
  - التدهور-الرشيق
  - الواجهات-الأمامية-المصغرة
---
# غلاف التطبيق

## ملخص

غلاف التطبيق هو أدنى HTML، وCSS، وJavaScript لازم لرسم إطار واجهة مستخدم التطبيق: الترويسة، والتنقل، والتخطيط، والكود الذي يجلب المحتوى ويعرضه. ويخزّن [عامل خدمة](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API) الغلاف مؤقتًا في الزيارة الأولى، فترسم كل زيارة لاحقة الإطار من الجهاز فورًا، حتى على شبكة بطيئة أو غائبة، ولا ينتقل عبر الشبكة إلا المحتوى. إنها نسخة الويب من طريقة عمل التطبيقات الأصلية: يُثبّت التطبيق مرة، وتُجلب البيانات وقت التشغيل.

## أسماء أخرى

معمارية غلاف التطبيق (Application Shell Architecture)، ونموذج غلاف التطبيق (App Shell Model). ويأتي المصطلح من عمل Addy Osmani وMatt Gaunt على [تطبيقات الويب التقدمية](https://en.wikipedia.org/wiki/Progressive_web_app) (PWAs) في Google عام 2015.

## الغرض

جعل الزيارات المتكررة لتطبيق ويب تعرض بنية ذات معنى فورًا وبموثوقية، باستقلال عن جودة الشبكة، بفصل إطار الواجهة المستقر عن المحتوى المتغير وتخزين الإطار مؤقتًا على الجهاز.

## المشكلة

تعطي شركة خدمات ميدانية فنييها تطبيق ويب لقائمة مهامهم اليومية، وتفاصيل المهام، ومخزون القطع. يعمل الفنيون في الأقبية، والمواقع الريفية، ومرائب السيارات. وكلما فتحوا التطبيق، يطلب المتصفح HTML، وحزمة JavaScript بحجم 400 كيلوبايت، والأنماط، والخطوط، والأيقونات، ثم يستدعي واجهة المهام البرمجية. على اتصال قوي يستغرق ذلك ثانيتين. وفي قبو بشرطة إشارة واحدة، يستغرق 25 ثانية من الشاشة البيضاء، أو يفشل تمامًا بصفحة «لا يوجد إنترنت» الخاصة بالمتصفح.

الجزء المحبط أن تقريبًا لا شيء من تلك البايتات تغير منذ الأمس. الترويسة، والتنقل السفلي، وتخطيط بطاقة المهمة، وJavaScript الذي يعرضها متطابقة عبر الزيارات ولا تتغير إلا حين ينشر الفريق. تساعد ذاكرة HTTP المؤقتة في المتصفح قليلًا، لكن مستند HTML نفسه لا يزال يُجلب من الشبكة مع كل تنقل، فالشبكة البطيئة أو المفقودة لا تزال تعني شاشة فارغة. وما يحتاج الشبكة فعلًا قائمة المهام: بضعة كيلوبايتات من JSON.

## السياق والقوى المؤثرة

- **تهيمن الزيارات المتكررة.** تُفتح تطبيقات كثيرة (البريد، والدردشة، ولوحات المعلومات، والأدوات الداخلية) مرات كثيرة في اليوم من الأشخاص أنفسهم.
- **الشبكات غير موثوقة.** تنقطع اتصالات الهاتف، وتتعطل، وتتنوع من سريعة إلى عديمة الفائدة، أحيانًا في الدقيقة نفسها. و«Lie-fi» (اتصال يدّعي أنه يعمل لكنه بالكاد يفعل) أسوأ من عدم الاتصال.
- **يشكّل الرسم الأول الإدراك.** يحكم المستخدمون على التطبيق في الثانية الأولى؛ والإطار الذي يظهر فورًا يشتري الصبر للمحتوى.
- **يتغير الغلاف والمحتوى بمعدلات مختلفة.** يتغير الإطار مع كل نشر، ويتغير المحتوى كل دقيقة.
- **الحداثة مهمة.** يجب أن يتحدث الغلاف المخزّن مؤقتًا حين تنشر، دون ترك المستخدمين عالقين على نسخة قديمة لأسابيع.
- **محركات البحث والزيارات الأولى.** المحتوى الذي يجلبه JavaScript على جانب العميل بعد تحميل الغلاف أبطأ في الزيارة الأولى وأصعب فهرسةً من HTML المعروض على الخادم.

## الحل

قسّم التطبيق إلى جزأين وخزّنهما مؤقتًا بشكل مختلف.

**الغلاف** هو الإطار الثابت: مستند HTML بالتخطيط والتنقل، وCSS الحرج، وJavaScript للتوجيه والعرض، والأيقونات، والخطوط. لا يحتوي بيانات خاصة بالمستخدم أو حساسة للوقت. ويخزّن عامل خدمة الغلاف مسبقًا حين يُثبّت، تحت اسم ذاكرة مؤقتة ذي إصدار، ويقدّمه من الذاكرة المؤقتة لكل طلب تنقل. وينتج النشر إصدار غلاف جديدًا؛ ويثبّته عامل الخدمة الجديد إلى جانب القديم ويتحول إليه حين ينشط.

**المحتوى** هو كل ما هو ديناميكي: استجابات الواجهة البرمجية، وبيانات المستخدم، والصور في المنشورات. ويجلبه JavaScript الغلاف وقت التشغيل باستراتيجية تخزين مؤقت مختارة لكل مورد: الشبكة أولًا للبيانات التي يجب أن تكون حديثة، والقديم أثناء إعادة التحقق للبيانات التي يمكن أن تتأخر قليلًا، والذاكرة المؤقتة أولًا للأصول غير القابلة للتغيير مثل الصور المجزأة.

المشاركون:

- **مستند الغلاف وأصوله**: أدنى HTML، وCSS، وJavaScript، بلا محتوى مخبوز.
- **عامل الخدمة**: سكربت يشغّله المتصفح في الخلفية، بين الصفحة والشبكة؛ يخزّن الغلاف مسبقًا، ويجيب التنقلات به، ويطبق استراتيجيات تخزين المحتوى المؤقت.
- **ذاكرة الغلاف المؤقتة**: ذاكرة مؤقتة ذات إصدار تحمل أصول الغلاف.
- **محمّل المحتوى**: كود عميل في الغلاف يجلب البيانات، ويعرضها في منطقة المحتوى، ويُظهر حالات التحميل وعدم الاتصال (كثيرًا [شاشة الهيكل العظمي](../شاشة-الهيكل-العظمي/)).
- **تدفق التحديث**: منطق يكشف إصدار غلاف جديدًا ويفعّله في لحظة آمنة.

غلاف التطبيق معمارية تخزين مؤقت على جانب العميل. وكثيرًا ما يُقارن بـ[العرض من جانب الخادم](../العرض-من-جانب-الخادم/)، حيث يعيد الخادم HTML كاملًا لكل رابط. ويمكن الجمع بينهما: يستطيع خادم دفق الغلاف أولًا والمحتوى بعده، ويستطيع عامل خدمة تخزين أجزاء غلاف معروضة على الخادم مؤقتًا.

## البنية

```mermaid
sequenceDiagram
    participant B as Browser page
    participant SW as Service worker
    participant C as Shell cache
    participant N as Network
    Note over SW,C: First visit: install precaches shell
    SW->>N: fetch shell assets
    N-->>SW: shell.html, app.js, app.css
    SW->>C: store under shell-v42
    Note over B,N: Later visits
    B->>SW: navigate to /jobs/123
    SW->>C: match shell.html
    C-->>SW: cached shell
    SW-->>B: shell (instant paint)
    B->>SW: GET /api/jobs/123
    SW->>N: network first
    N-->>SW: JSON (or failure)
    SW-->>B: JSON, or cached copy, or offline error
    B->>B: render content into shell
```

في الزيارة الأولى تُحمّل الصفحة عاديًا ويُثبّت عامل الخدمة في الخلفية، مخزّنًا الغلاف مسبقًا. وفي الزيارات اللاحقة، يُجاب كل تنقل من ذاكرة الغلاف المؤقتة دون لمس الشبكة، فيُرسم الإطار فورًا. ثم يطلب سكربت الغلاف المحتوى؛ ويحاول عامل الخدمة الشبكة، ويرتد إلى استجابة مخزنة مؤقتًا إن كانت لديه، ويعرض الغلاف إما البيانات أو حالة عدم الاتصال.

## مثال

يخزّن عامل الخدمة أدناه غلافًا ذا إصدار مسبقًا، ويقدّم الغلاف لكل تنقل، ويستخدم الشبكة أولًا مع ارتداد إلى الذاكرة المؤقتة لواجهة المهام البرمجية، ويحذف ذاكرات الغلاف القديمة عند التفعيل. وستولّد أدوات البناء عادةً قائمة الأصول بتجزئات المحتوى.

```typescript
/// <reference lib="webworker" />
const sw = self as unknown as ServiceWorkerGlobalScope;

const SHELL_VERSION = "shell-v42";
const DATA_CACHE = "data-v1";
const SHELL_URL = "/shell.html";
const SHELL_ASSETS = [SHELL_URL, "/assets/app.3f9c1a.js", "/assets/app.91ab07.css", "/assets/icons.svg"];

sw.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_VERSION).then((cache) => cache.addAll(SHELL_ASSETS)));
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n.startsWith("shell-") && n !== SHELL_VERSION).map((n) => caches.delete(n)),
      );
      await sw.clients.claim();
    })(),
  );
});

sw.addEventListener("message", (event) => {
  if (event.data === "activate-new-shell") void sw.skipWaiting();
});

sw.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== sw.location.origin || request.method !== "GET") return;

  if (request.mode === "navigate") {
    event.respondWith(serveShell());
  } else if (url.pathname.startsWith("/api/jobs")) {
    event.respondWith(networkFirst(request));
  } else if (SHELL_ASSETS.includes(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});

async function serveShell(): Promise<Response> {
  const cached = await caches.match(SHELL_URL, { cacheName: SHELL_VERSION });
  return cached ?? fetch(SHELL_URL);
}

async function cacheFirst(request: Request): Promise<Response> {
  return (await caches.match(request)) ?? fetch(request);
}

async function networkFirst(request: Request): Promise<Response> {
  const cache = await caches.open(DATA_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request);
    return cached ?? Response.json({ error: "offline" }, { status: 503 });
  }
}
```

يسجّل جانب الصفحة عامل الخدمة، ويوجّه داخل الغلاف، ويعرض المحتوى في عنصر `<main>`. ويخبر المستخدم حين ينتظر غلاف جديد بدلًا من تبديل الكود من تحته.

```typescript
interface Job {
  id: string;
  customer: string;
  address: string;
  scheduledFor: string;
  status: "scheduled" | "in-progress" | "done";
}

const main = document.querySelector<HTMLElement>("main");
if (!main) throw new Error("shell markup missing <main>");

async function loadJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(response.status === 503 ? "You are offline" : `HTTP ${response.status}`);
  return (await response.json()) as T;
}

function card(title: string, lines: string[]): HTMLElement {
  const article = document.createElement("article");
  const heading = document.createElement("h2");
  heading.textContent = title;
  article.append(heading, ...lines.map((text) => Object.assign(document.createElement("p"), { textContent: text })));
  return article;
}

async function renderRoute(target: HTMLElement, pathname: string): Promise<void> {
  target.setAttribute("aria-busy", "true");
  try {
    const match = /^\/jobs\/([\w-]+)$/.exec(pathname);
    if (match?.[1]) {
      const job = await loadJson<Job>(`/api/jobs/${match[1]}`);
      target.replaceChildren(card(job.customer, [job.address, job.scheduledFor, job.status]));
    } else {
      const jobs = await loadJson<Job[]>("/api/jobs?date=today");
      target.replaceChildren(...jobs.map((j) => card(j.customer, [j.address, j.status])));
    }
  } catch (error) {
    target.replaceChildren(card("Could not load", [error instanceof Error ? error.message : "Unknown error"]));
  } finally {
    target.setAttribute("aria-busy", "false");
  }
}

document.addEventListener("click", (event) => {
  const link = (event.target as Element | null)?.closest("a[data-route]");
  if (!(link instanceof HTMLAnchorElement)) return;
  event.preventDefault();
  history.pushState(null, "", link.pathname);
  void renderRoute(main, link.pathname);
});
window.addEventListener("popstate", () => void renderRoute(main, location.pathname));

async function registerShell(): Promise<void> {
  if (!("serviceWorker" in navigator)) return; // the app still works, just without the offline shell
  const registration = await navigator.serviceWorker.register("/sw.js");
  registration.addEventListener("updatefound", () => {
    const next = registration.installing;
    next?.addEventListener("statechange", () => {
      if (next.state === "installed" && navigator.serviceWorker.controller) {
        showUpdateBanner(() => next.postMessage("activate-new-shell"));
      }
    });
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => location.reload());
}

declare function showUpdateBanner(onAccept: () => void): void;

void renderRoute(main, location.pathname);
void registerShell();
```

في الزيارة الثانية لفني، تُرسم الترويسة، والتنقل، وبطاقات المهام الفارغة من الجهاز في جزء من الثانية. وإن لم تكن في القبو إشارة، ترتد قائمة المهام إلى آخر استجابة مخزنة مؤقتًا، ويُظهر الغلاف رسالة عدم اتصال لأي شيء لم يره من قبل.

## متى تستخدمه

- تطبيق صفحة واحدة يعود إليه مستخدموه كثيرًا، مثل البريد، والمراسلة، وأدوات المشاريع، ولوحات المعلومات، والتطبيقات الميدانية.
- المستخدمون على شبكات هاتف أو غير موثوقة، والشاشة الفارغة أثناء التحميل كلفة حقيقية.
- إطار الواجهة مستقر عبر المسارات، ويمكن عرض المحتوى على العميل من واجهة برمجية.
- تريد سلوكًا قابلًا للتثبيت وقادرًا على العمل دون اتصال: الإطلاق من الشاشة الرئيسية، والعمل عبر انقطاعات الشبكة القصيرة.
- عمليات النشر متكررة بما يكفي ليكون لديك خط بناء قادر على إعطاء أصول الغلاف إصدارات وتجزئات.

## متى لا تستخدمه

- مواقع المحتوى (الأخبار، والتوثيق، وصفحات التسويق) حيث معظم الزيارات زيارات أولى من البحث. يعطي [العرض من جانب الخادم](../العرض-من-جانب-الخادم/) أو [توليد المواقع الثابتة](../توليد-المواقع-الثابتة/) زيارات أولى أسرع وفهرسة أفضل.
- الصفحات التي هي محتوى في الغالب بتفاعلية قليلة. تلائم [معمارية الجزر](../معمارية-الجزر/) أو HTML المعروض على الخادم العادي أفضل.
- حين سيكون «الغلاف» معظم التطبيق. إن كان لكل مسار تخطيط مختلف، فلا يوجد إلا القليل من الإطار المستقر للتخزين المؤقت.
- حين لا تستطيع الالتزام بإدارة تحديثات عامل الخدمة. قد يثبّت عامل خدمة معيب المستخدمين على نسخة مكسورة حتى يُصلح ويُستبدل.
- حين يجب أن يعمل التطبيق دون JavaScript. غلاف التطبيق مدفوع بـJavaScript تصميمًا؛ ابدأ من [التحسين التدريجي](../التحسين-التدريجي/) بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تحميلات متكررة شبه فورية، باستقلال عن جودة الشبكة | الزيارة الأولى ليست أسرع، وقد تكون أبطأ بسبب تنزيل عامل الخدمة الإضافي |
| يعمل دون اتصال أو على اتصالات ضعيفة، للإطار على الأقل | لا يزال المحتوى يحتاج الشبكة أو استراتيجية تخزين بيانات مؤقت متعمدة |
| يقلل البايتات لكل زيارة إلى المحتوى فقط | المحتوى المعروض على العميل أضعف لفهرسة البحث وأداء الزيارة الأولى |
| يبدو كتطبيق أصلي ويدعم التثبيت | تضيف دورة حياة عامل الخدمة وإصدارات الذاكرة المؤقتة تعقيدًا حقيقيًا |
| فصل نظيف للإطار المستقر عن المحتوى الديناميكي | خطر تقديم كود قديم إن أُسيئت معالجة التحديثات |

التوتر المحوري بين سرعة الزيارة المتكررة وسرعة الزيارة الأولى والحداثة. يجعل تخزين الإطار مؤقتًا على الجهاز الزيارة المئة سريعة وموثوقة، بينما تدفع الزيارة الأولى ثمن التثبيت والعرض على جانب العميل، ويجب أن ينتشر كل نشر عبر ذاكرة مؤقتة لم تعد تتحكم فيها تمامًا. يتألق النموذج للتطبيقات التي يعيش فيها الناس ويكلّفك للمواقع التي يمرون بها. وتمزج فرق كثيرة الآن الاثنين: اعرض الزيارة الأولى على الخادم أو دفقها للسرعة والفهرسة، ثم دع عامل خدمة يخزّن الغلاف مؤقتًا لكل زيارة بعدها.

## ملاحظات التنفيذ

- **أبقِ الغلاف صغيرًا.** فقط ما يحتاجه الإطار: التخطيط، والتنقل، وCSS الحرج، والتوجيه، وكود العرض. قسّم المنطق الخاص بالمسارات وحمّله بكسل.
- **أعطِ كل شيء إصدارًا.** استخدم أسماء أصول مجزأة بالمحتوى واسم ذاكرة مؤقتة ذا إصدار، واحذف الذاكرات القديمة عند التفعيل.
- **خطط تدفق التحديث.** ينتظر عامل خدمة جديد حتى تُغلق كل الألسنة التي تستخدم القديم. إما أن تقبل ذلك، أو تُظهر شريط «تحديث متاح» يستدعي `skipWaiting` ويعيد التحميل، كما في المثال. واستدعاء `skipWaiting` دون شرط قد يخلط صفحات قديمة بكود جديد.
- **امتلك مخرج طوارئ.** اشحن طريقة لإلغاء تسجيل عامل خدمة مكسور أو استبداله، ولا تخزّن سكربت عامل الخدمة نفسه مؤقتًا بأعمار ذاكرة HTTP مؤقتة طويلة أبدًا.
- **اختر استراتيجيات المحتوى لكل مورد.** الشبكة أولًا لقوائم المهام، والقديم أثناء إعادة التحقق للبيانات المرجعية، والذاكرة المؤقتة أولًا للأصول المجزأة. ويفهرس كتاب طبخ عدم الاتصال لـJake Archibald هذه الاستراتيجيات.
- **صمّم حالات عدم الاتصال.** أظهر ما هو مخزّن مؤقتًا، وعلّم البيانات بعمرها، وضع تغييرات المستخدم في طابور للمزامنة اللاحقة بدلًا من الفشل بصمت.
- **استخدم مكتبة للسباكة.** توفر Workbox التخزين المسبق، والتوجيه، ومساعد مسار تنقل يقدّم الغلاف للتنقلات.
- **قِس.** راقب مقاييس الزيارة الأولى والزيارة المتكررة منفصلة؛ يحسّن النمط أحدهما وقد يضر الآخر.

## استخدامات معروفة

- قدّمت إرشادات Google لتطبيقات الويب التقدمية وعيناتها النموذج، وتنفذه Workbox بالتخزين المسبق ومسارات التنقل.
- يقدّم عامل الخدمة في Angular مستند فهرس مضبوطًا لطلبات التنقل من ذاكرته المؤقتة، وهذا نموذج غلاف التطبيق بصيغة إطار.
- تقدّم تطبيقات صفحة واحدة كثيرة منشورة على مضيفات ثابتة `index.html` نفسه لكل مسار، النصف على جانب الخادم من الفكرة نفسها.
- خزّن إعداد عامل الخدمة الأصلي في Create React App البناء مسبقًا وأجاب التنقلات بارتداد إلى `index.html`، غلاف تطبيق باسم آخر.

## أنماط ذات صلة

- [شاشة الهيكل العظمي](../شاشة-الهيكل-العظمي/): تملأ منطقة محتوى الغلاف بعناصر نائبة أثناء تحميل البيانات.
- [العرض من جانب الخادم](../العرض-من-جانب-الخادم/): البديل للزيارات الأولى والفهرسة؛ وكثيرًا ما يُجمع معه، بدفق الخادم الغلاف أولًا.
- [توليد المواقع الثابتة](../توليد-المواقع-الثابتة/): ملاءمة أفضل للمواقع كثيفة المحتوى والثابتة في الغالب.
- [معمارية الجزر](../معمارية-الجزر/): صفحات معروضة على الخادم بمناطق تفاعلية معزولة، التركيز المعاكس لغلاف معروض على العميل.
- [التحسين التدريجي](../التحسين-التدريجي/): عامل عامل الخدمة والغلاف دون اتصال تحسينًا فوق أساس عامل.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): تتبع استراتيجيات تخزين المحتوى المؤقت داخل عامل الخدمة منطق القراءة عبر الذاكرة نفسه.
- [التدهور الرشيق](../التدهور-الرشيق/): يستمر الغلاف في العمل، بمحتوى مخفّض، حين تفشل الشبكة.
- [الواجهات الأمامية المصغرة](../الواجهات-الأمامية-المصغرة/): كثيرًا ما يستضيف غلاف التطبيق واجهات أمامية مصغّرة تُنشر باستقلال في منطقة محتواه.

## المراجع وقراءات إضافية

- Addy Osmani وMatt Gaunt، «Instant Loading Web Apps with an Application Shell Architecture»، مدونة Chrome for Developers. <https://developer.chrome.com/blog/app-shell>
- Chrome for Developers، «Service workers and the application shell model»، توثيق Workbox. <https://developer.chrome.com/docs/workbox/app-shell-model>
- web.dev، «Architecture»، دورة Learn PWA. <https://web.dev/learn/pwa/architecture>
- Alex Russell، «Progressive Web Apps: Escaping Tabs Without Losing Our Soul»، Infrequently Noted، 2015. <https://infrequently.org/2015/06/progressive-apps-escaping-tabs-without-losing-our-soul/>
- Jake Archibald، «The Offline Cookbook»، web.dev (بعنوان «Common techniques to build offline applications» الآن). <https://web.dev/articles/offline-cookbook>
- Jeremy Keith، *Going Offline*، A Book Apart، 2018. <https://abookapart.com/products/going-offline>
- MDN Web Docs، «Service Worker API». <https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API>
- Chrome for Developers، «workbox-routing». <https://developer.chrome.com/docs/workbox/modules/workbox-routing>
- ويكيبيديا، «Progressive web app». <https://en.wikipedia.org/wiki/Progressive_web_app>
