---
title: النشر الأزرق والأخضر
slug: النشر-الأزرق-والأخضر
category: devops
kind: pattern
summary: شغّل بيئتي إنتاج متطابقتين، وانشر الإصدار الجديد إلى الخاملة، وحوّل كل الحركة إليها دفعة واحدة، مبقيًا القديمة جاهزة للتراجع الفوري.
aliases:
  - النشر الأزرق والأخضر
  - الإصدار الأزرق والأخضر
  - النشر الأحمر والأسود
  - Blue-Green Deployment
  - Blue/Green Release
  - Red-Black Deployment
tags:
  - deployment
  - release-engineering
  - zero-downtime
  - rollback
related:
  - إصدار-الكناري
  - النشر-المتدحرج
  - مفتاح-الميزة
  - التسليم-المستمر
  - البنية-التحتية-غير-القابلة-للتغيير
  - مراقبة-نقطة-نهاية-الصحة
  - الإطلاق-المظلم
  - خط-أنابيب-النشر
---
# النشر الأزرق والأخضر

## ملخص

يحتفظ النشر الأزرق والأخضر ببيئتي إنتاج متطابقتين قدر ما تستطيع. تخدم إحداهما (لنقل الزرقاء) كل الحركة الحية بينما تستلم الأخرى (الخضراء) الإصدار الجديد، وتُختبر في مكانها، ثم تتولى كل الحركة بتبديل موجّه واحد. وإن ساء أي شيء، تبدّل عائدًا، والإصدار القديم لا يزال هناك، دافئًا ولم يُمس.

## أسماء أخرى

الإصدار الأزرق والأخضر (Blue/Green Release). ونشرت Netflix اسم «الأحمر والأسود» للفكرة نفسها في أدواتها Spinnaker؛ وتقول بعض الفرق أيضًا «بيئات A/B»، وهو سهل الخلط بـ[اختبار A/B](../اختبار-a-b/) والأفضل تجنبه.

## الغرض

جعل لحظة الإصدار تغيير توجيه رخيصًا وسريعًا وقابلًا للعكس بدلًا من ترقية بطيئة في المكان، حتى تحصل على [توقف](https://en.wikipedia.org/wiki/Downtime) قريب من الصفر وتراجع يستغرق ثوانٍ بدلًا من إعادة نشر.

## المشكلة

تخيّل خدمة بقالة إلكترونية تنشر ليالي الثلاثاء. يوقف سكربت النشر خدمة الطلبات على كل خادم، وينسخ ملفات جديدة، ويشغّل [ترحيل مخطط](https://en.wikipedia.org/wiki/Schema_migration)، ويبدأ الخدمة مجددًا. لعشر دقائق يرى العملاء أخطاء. ثم في ثلاثاء ما يحمل البناء الجديد علة في إجمالي الدفع لا تظهر إلا مع سلال حقيقية. يقرر الفريق التراجع، ما يعني تشغيل الإجراء البطيء نفسه بالعكس: أوقف، وانسخ الملفات القديمة، وابدأ. يستغرق التراجع خمس عشرة دقيقة أخرى، يشغّل خلالها نصف الخوادم إصدارًا والنصف الآخر الآخر، ولا أحد متأكد تمامًا أيها أيها.

شيئان يؤلمان هنا. الإصدار نفسه يسبب انقطاعًا، ولا يمكن التراجع عنه بسرعة. وكلاهما من الجذر نفسه: يُثبّت الإصدار الجديد فوق القديم، في المكان الذي يُخدم فيه العملاء. لا توجد أبدًا لحظة يكون فيها الإصدار الجديد جاريًا بالكامل ومتحققًا منه قبل أن يعتمد عليه العملاء، ولا لحظة بعد التبديل يكون فيها الإصدار القديم لا يزال سليمًا.

## السياق والقوى المؤثرة

- **يتوقع المستخدمون أن تبقى الخدمة قائمة.** نوافذ الصيانة في الثانية صباحًا غير مقبولة بشكل متزايد للمنتجات العالمية.
- **سرعة التراجع أهم من أناقته.** حين تكون صفحة الدفع مكسورة، تكلّف كل دقيقة مالًا. و«أعد نشر الإصدار السابق» بطيء جدًا.
- **الإنتاج الاختبار الحقيقي الوحيد.** لا يطابق التجهيز تمامًا إعدادات الإنتاج، أو بياناته، أو شبكته، فتريد اختبار البناء الجديد في البيئة الحقيقية قبل أن يصله العملاء.
- **البنية التحتية تكلّف مالًا.** تضاعف بيئتا إنتاج كاملتان تقريبًا فاتورة الحوسبة أثناء الإصدار، أو دائمًا إن أبقيت الاثنتين جاريتين.
- **الحالة لا تتضاعف بسهولة.** خوادم التطبيقات عديمة الحالة سهلة الاستنساخ. أما قواعد البيانات، والذاكرات المؤقتة، والطوابير، وجلسات المستخدمين فتتشاركها البيئتان ويجب أن تعمل مع الإصدارين في آن.
- **الإصدارات المختلطة مربكة.** تترك الترقية في المكان فترة تشغّل فيها بعض الخوادم الكود القديم وبعضها الجديد؛ وتفضّل فرق كثيرة تحويلًا واحدًا ذريًا.

## الحل

جهّز بيئتين كاملتين للجزء عديم الحالة من النظام: خوادم التطبيقات، والعمال، وإعداداتهم. وضع موجّهًا أمامهما: [موازن حمل](https://en.wikipedia.org/wiki/Load_balancing_(computing))، أو [وكيلًا عكسيًا](https://en.wikipedia.org/wiki/Reverse_proxy)، أو سجل DNS، أو مسار شبكة خدمات. وفي أي لحظة تكون بيئة واحدة بالضبط حية.

يجري الإصدار هكذا:

1. انشر الإصدار الجديد إلى البيئة الخاملة (الخضراء). لا تصلها حركة عملاء.
2. سخّنها وتحقق منها: فحوص الصحة، واختبارات الدخان، وربما مستخدمون داخليون موجّهون إليها بترويسة.
3. بدّل الموجّه حتى تذهب كل الحركة الجديدة إلى الخضراء. تتوقف الزرقاء عن استلام طلبات جديدة وتنهي الجارية.
4. راقب المقاييس. إن كان شيء خاطئًا، بدّل الموجّه عائدًا إلى الزرقاء.
5. حالما تثق، تصبح الزرقاء البيئة الخاملة وهدف الإصدار التالي.

المشاركون:

- **بيئتان**: حزمتان قابلتان للتبادل، مبنيتان من الصور والإعدادات نفسها، لا تختلفان إلا في الإصدار.
- **الموجّه**: المفتاح الوحيد الذي يقرر أي بيئة حية.
- **متحكم التحويل**: الأتمتة (عادةً مرحلة في [خط أنابيب النشر](../خط-أنابيب-النشر/)) التي تتحقق من البيئة الخاملة وتقلب الموجّه.
- **الحالة المشتركة**: قواعد البيانات والمخازن الأخرى التي تستخدمها البيئتان، مبقاة متوافقة مع الإصدارين.

الفرق المفتاحي عن [النشر المتدحرج](../النشر-المتدحرج/) أن الإصدار الجديد كامل ومتحقق منه قبل أن يراه أي عميل، والتبديل دفعة واحدة. والفرق المفتاحي عن [إصدار الكناري](../إصدار-الكناري/) أن الأزرق والأخضر ينقل 100 بالمئة من الحركة في خطوة واحدة؛ بينما ينقل الكناري شريحة صغيرة أولًا ويراقب. وتجمع فرق كثيرة بينهما: انشر إلى الخضراء، وأرسل 5 بالمئة إليها، ثم اقلب الباقي.

## البنية

```mermaid
flowchart LR
    Users[Users] --> Router{Router}
    Router -- live --> Blue[Blue environment v1]
    Router -. idle .-> Green[Green environment v2]
    Pipeline[Cutover controller] -- deploy and verify --> Green
    Pipeline -- flip --> Router
    Blue --> DB[(Shared database)]
    Green --> DB
```

يتحدث المستخدمون دائمًا إلى الموجّه. ينشر متحكم التحويل v2 إلى الخضراء بينما تخدم الزرقاء الحركة، ويتحقق من الخضراء مباشرة (متجاوزًا الموجّه أو مستخدمًا مسارًا خاصًا)، ثم يقلب الموجّه. وتقرأ البيئتان وتكتبان قاعدة البيانات نفسها، ولهذا يجب أن تكون تغييرات المخطط متوافقة مع الإصدارين. وبعد القلب، تكون الزرقاء خاملة وتصبح هدف التراجع ولاحقًا هدف الإصدار التالي.

## مثال

يحتاج جانب التطبيق شيئين: نقطة جاهزية تبلّغ عن إصدارها وترفض الحركة حتى تسخن، وإيقافًا رشيقًا حتى تنتهي الطلبات الجارية حين يبتعد الموجّه. ومتحكم التحويل برنامج TypeScript صغير يشغّله خط.

```typescript
import { createServer } from "node:http";

const version = process.env.APP_VERSION ?? "unknown";
const color = process.env.ENV_COLOR ?? "unknown"; // "blue" or "green"
let ready = false;
let draining = false;

async function warmUp(): Promise<void> {
  await loadPriceCatalogIntoCache(); // avoid cold-cache latency right after cutover
  await openDatabasePool();
  ready = true;
}

const server = createServer((req, res) => {
  if (req.url === "/healthz/ready") {
    const ok = ready && !draining;
    res.writeHead(ok ? 200 : 503, { "content-type": "application/json" });
    res.end(JSON.stringify({ version, color, ready: ok }));
    return;
  }
  handleOrderRequest(req, res);
});

process.on("SIGTERM", () => {
  draining = true; // router health checks now fail, so no new requests arrive
  server.close(() => process.exit(0)); // in-flight requests finish first
  setTimeout(() => process.exit(1), 30_000).unref();
});

server.listen(8080, () => void warmUp());

declare function loadPriceCatalogIntoCache(): Promise<void>;
declare function openDatabasePool(): Promise<void>;
declare function handleOrderRequest(req: unknown, res: unknown): void;
```

يتحقق المتحكم من البيئة الخاملة، ويقلب الموجّه، ويراقب معدل الأخطاء بضع دقائق، ويقلب عائدًا آليًا إن صعد.

```typescript
type Color = "blue" | "green";

interface Router {
  liveColor(): Promise<Color>;
  pointTo(color: Color): Promise<void>; // for example, swap a load balancer target group
}

interface Metrics {
  errorRate(color: Color, windowSeconds: number): Promise<number>; // 0..1
}

interface CutoverOptions {
  expectedVersion: string;
  baseUrl: Record<Color, string>; // private URLs that bypass the router
  smokeTests: Array<(baseUrl: string) => Promise<void>>;
  maxErrorRate: number;
  watchMinutes: number;
}

const other = (c: Color): Color => (c === "blue" ? "green" : "blue");
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function blueGreenCutover(router: Router, metrics: Metrics, opts: CutoverOptions): Promise<Color> {
  const live = await router.liveColor();
  const idle = other(live);
  const idleUrl = opts.baseUrl[idle];

  const health = await fetch(`${idleUrl}/healthz/ready`, { signal: AbortSignal.timeout(5_000) });
  const body = (await health.json()) as { version: string; ready: boolean };
  if (!health.ok || !body.ready || body.version !== opts.expectedVersion) {
    throw new Error(`${idle} is not ready with ${opts.expectedVersion} (reports ${body.version})`);
  }
  for (const test of opts.smokeTests) await test(idleUrl);

  await router.pointTo(idle);
  console.info(`cutover: ${live} -> ${idle} (${opts.expectedVersion})`);

  for (let minute = 0; minute < opts.watchMinutes; minute++) {
    await sleep(60_000);
    const rate = await metrics.errorRate(idle, 60);
    if (rate > opts.maxErrorRate) {
      await router.pointTo(live); // the old version is still running, so this is instant
      throw new Error(`rolled back to ${live}: error rate ${(rate * 100).toFixed(2)}%`);
    }
  }
  return idle;
}

// Usage in a pipeline step
const smokeTests = [
  async (url: string) => {
    const res = await fetch(`${url}/api/catalog/items?limit=1`);
    if (!res.ok) throw new Error(`catalog smoke test failed: ${res.status}`);
  },
  async (url: string) => {
    const res = await fetch(`${url}/api/carts/quote`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-synthetic": "true" },
      body: JSON.stringify({ items: [{ sku: "APPLE-1KG", quantity: 2 }] }),
    });
    if (!res.ok) throw new Error(`quote smoke test failed: ${res.status}`);
  },
];

declare const loadBalancerRouter: Router;
declare const prometheusMetrics: Metrics;

await blueGreenCutover(loadBalancerRouter, prometheusMetrics, {
  expectedVersion: "2026.12.11-3",
  baseUrl: { blue: "http://orders-blue.internal", green: "http://orders-green.internal" },
  smokeTests,
  maxErrorRate: 0.01,
  watchMinutes: 10,
});
```

تتنوع البنية التحتية خلف `Router`. على موازن حمل سحابي تكون عادةً قاعدة مستمع تبدّل مجموعات الأهداف. وفي Kubernetes قد تكون Service يتغير محدد وسمها من `color: blue` إلى `color: green`. ومع DNS تكون تغيير سجل، وهو أبطأ خيار لأن العملاء والمحللين يخزنون الإجابات مؤقتًا لمدة عمر السجل.

## متى تستخدمه

- تحتاج إصدارات بتوقف قريب من الصفر وتراجع يُقاس بالثواني.
- طبقة تطبيقك عديمة الحالة، أو تعيش حالتها في مخازن مشتركة تستطيع خدمة إصدارين في آن.
- تريد تشغيل اختبارات الدخان مقابل بيئة الإنتاج الحقيقية قبل وصول العملاء.
- تفضّل تبديلًا دفعة واحدة على فترة إصدارات مختلطة، مثلًا لأن إصدارين يختلفان على تفصيل بروتوكول لا تستطيع جعله متوافقًا.
- تستطيع تحمّل (أو استئجار مؤقتًا) نسخة ثانية من طبقة التطبيق.

## متى لا تستخدمه

- حين لا يمكن جعل تغيير مخطط أو بيانات متوافقًا عكسيًا. تتشارك البيئتان قاعدة البيانات، فيجب أن يستمر الإصدار القديم في العمل بعد الترحيل، وإلا يكون التراجع خيالًا.
- حين يكون النظام ذا حالة في معظمه: حالة كبيرة في الذاكرة، أو اتصالات لاصقة طويلة العمر، أو أقراص محلية لا يمكن استنساخها بسرعة.
- حين لا يمكن تحمّل مضاعفة السعة ولا سعة مرنة للاستعارة. يرقّي [النشر المتدحرج](../النشر-المتدحرج/) في المكان بسعة احتياطية قليلة.
- حين تحتاج حصر نطاق انفجار الإصدار السيئ في حصة صغيرة من المستخدمين. يكشف الأزرق والأخضر الجميع دفعة واحدة؛ استخدم [إصدار الكناري](../إصدار-الكناري/).
- حين تكون المخاطرة في ميزة، لا في الثنائي. تشغيل ميزة وإطفاؤها مهمة [مفتاح الميزة](../مفتاح-الميزة/)، دون أي تبديل بيئات إطلاقًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تحويل بتوقف قريب من الصفر | حتى ضعف البنية التحتية أثناء الإصدارات |
| التراجع قلب موجّه، لا إعادة نشر | يجب أن تدعم قاعدة البيانات والحالة المشتركة الأخرى الإصدارين |
| يُتحقق من الإصدار الجديد في الإنتاج قبل وصول المستخدمين | يصيب الإصدار السيئ كل مستخدم دفعة واحدة إن فوّته التحقق |
| لا فترة إصدارات مختلطة تخدم المستخدمين | يجب تصريف الاتصالات والجلسات طويلة العمر أو ترحيلها |
| نموذج ذهني بسيط: مفتاح واحد، وحالتان | قد تنجرف البيئة الخاملة عن الحية إن لم يُعاد بناؤها في كل مرة |

التوتر المحوري بين سرعة التراجع ونطاق الكشف. يعطيك الأزرق والأخضر أسرع تراجع ممكن، لكن التبديل يكشف كل المستخدمين للإصدار الجديد في آن، فيصيب العيب الذي تفوّته اختبارات الدخان الجميع حتى يلاحظ أحد. والإجابة عادةً تقصير وقت الملاحظة: مراقبة مقاييس آلية بعد القلب، كما في المثال، وفي الأنظمة الأعلى مخاطرة مرحلة كناري وجيزة على الخضراء قبل التبديل الكامل.

## ملاحظات التنفيذ

- **عامل قاعدة البيانات منفصلة.** استخدم مقاربة التوسيع والتقليص التي يسمّيها Danilo Sato [التغيير المتوازي](https://martinfowler.com/bliki/ParallelChange.html): أضف الأعمدة والجداول الجديدة أولًا، وانشر كودًا يعمل مع الشكلين، واقلب، وأزل البنى القديمة فقط في إصدار لاحق حالما لا يعود التراجع مطلوبًا.
- **صرّف الاتصالات.** بعد القلب، ينبغي أن تفشل البيئة القديمة في فحص جاهزيتها، وتتوقف عن قبول اتصالات جديدة، وتنهي العمل الجاري. وتحتاج WebSockets والاستطلاعات الطويلة استراتيجية إعادة اتصال صريحة.
- **لا تدع البيئة الخاملة تتعفن.** أعد بناءها من الصور نفسها لكل إصدار (انظر [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/)). البيئة التي جلست خاملة شهرًا بتعديلات يدوية ليست هدف تراجع آمنًا.
- **أبقِ الجلسات خارج البيئات.** خزّن الجلسات في مخزن مشترك أو رموز موقّعة؛ وإلا يُخرج القلب الجميع.
- **انتبه للعمال في الخلفية.** سيعالج مستهلكو الطوابير في البيئتين الطابور نفسه بسرور. إما أوقف عمال البيئة الخاملة حتى القلب، أو تأكد أن الإصدارين يعالجان الرسائل بالطريقة نفسها.
- **تجنب DNS للتبديل حين تستطيع.** يستمر العملاء الذين يتجاهلون عمر السجل في الوصول إلى البيئة القديمة لدقائق أو ساعات.
- **اختبر مسار التراجع.** اقلب ذهابًا وإيابًا في تمرين على التجهيز؛ يفشل التراجع الذي لم يُمارس أبدًا بالضبط حين تحتاجه.

## استخدامات معروفة

- تنشر AWS ورقة بيضاء عن النشر الأزرق والأخضر، ويدعم AWS CodeDeploy وElastic Beanstalk أنواع النشر الأزرق والأخضر.
- تدعك خانات النشر في Azure App Service تنشر إلى خانة تجهيز وتبدّلها مع الإنتاج.
- تنفذ استراتيجية النشر «الأحمر والأسود» في Spinnaker النمط لمجموعات الخوادم السحابية.
- يوفر Argo Rollouts استراتيجية زرقاء وخضراء لـKubernetes بخدمتي معاينة ونشطة.
- يصف توثيق Cloud Foundry النشر الأزرق والأخضر باستخدام ربط المسارات بين تطبيقين.

## أنماط ذات صلة

- [إصدار الكناري](../إصدار-الكناري/): ينقل حصة صغيرة من الحركة أولًا بدلًا من الكل دفعة واحدة؛ ويُجمع كثيرًا مع الأزرق والأخضر.
- [النشر المتدحرج](../النشر-المتدحرج/): يستبدل النسخ في المكان، دفعة دفعة، بسعة احتياطية أقل وتراجع أبطأ.
- [مفتاح الميزة](../مفتاح-الميزة/): يفصل إصدار ميزة عن نشر الكود؛ ويفصل الأزرق والأخضر نشر الكود عن كشفه.
- [الإطلاق المظلم](../الإطلاق-المظلم/): يمارس مسارات كود جديدة في الإنتاج دون أن يرى المستخدمون النتائج.
- [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/): يجعل كل بيئة بناءً طازجًا قابلًا لإعادة الإنتاج، ما يبقي الزرقاء والخضراء متطابقتين حقًا.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): يوفر إشارة الجاهزية التي يعتمد عليها التحويل.
- [التسليم المستمر](../التسليم-المستمر/): الممارسة التي وُصف فيها الأزرق والأخضر تقنية إصدار جوهرية.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): يستضيف أتمتة التحويل والتراجع.

## المراجع وقراءات إضافية

- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010. قدّم نقاشه لنشر التطبيقات وإصدارها النمط لجمهور واسع. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Martin Fowler، «BlueGreenDeployment»، martinfowler.com، 2010. <https://martinfowler.com/bliki/BlueGreenDeployment.html>
- Danilo Sato، «ParallelChange»، martinfowler.com، 2014. <https://martinfowler.com/bliki/ParallelChange.html>
- Amazon Web Services، «Blue/Green Deployments on AWS»، ورقة AWS البيضاء. <https://docs.aws.amazon.com/whitepapers/latest/blue-green-deployments/welcome.html>
- Microsoft، «Set up staging environments in Azure App Service». <https://learn.microsoft.com/en-us/azure/app-service/deploy-staging-slots>
- توثيق Argo Rollouts. <https://argo-rollouts.readthedocs.io/en/stable/>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. يناقش النشر بلا توقف وتوافق المخططات. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- ويكيبيديا، «Blue–green deployment». <https://en.wikipedia.org/wiki/Blue-green_deployment>
