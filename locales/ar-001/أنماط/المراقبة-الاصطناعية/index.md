---
title: المراقبة الاصطناعية
slug: المراقبة-الاصطناعية
category: devops
kind: pattern
summary: شغّل معاملات مكتوبة بسكربتات على نظام الإنتاج وفق جدول، من الخارج، حتى تعرف أن رحلة مستخدم معطلة قبل أن يخبرك المستخدمون الحقيقيون.
aliases:
  - المراقبة الاصطناعية
  - مراقبة المعاملات الاصطناعية
  - المراقبة النشطة
  - المراقبة الاستباقية
  - Synthetic Monitoring
  - Synthetic Transaction Monitoring
  - Active Monitoring
  - Proactive Monitoring
tags:
  - observability
  - monitoring
  - availability
  - production
related:
  - مراقبة-نقطة-نهاية-الصحة
  - هدف-مستوى-الخدمة
  - الإشارات-الذهبية
  - مقاييس-التطبيق
  - إصدار-الكناري
  - دليل-التشغيل
  - تتبع-الاستثناءات
  - هندسة-الفوضى
---
# المراقبة الاصطناعية

## ملخص

تشغّل المراقبة الاصطناعية معاملات مكتوبة بسكربتات ويقودها روبوت على نظام حي على فترات منتظمة ومن عدة مواقع، وتنذر حين تفشل أو تبطؤ. وتحاكي السكربتات ما يفعله المستخدمون الحقيقيون (تسجيل الدخول، والبحث، والإضافة إلى السلة، والدفع) وتتحقق من النتائج كما يفعل المستخدم. ولأن حركة المرور اصطناعية وثابتة، تحصل على إشارة حتى في الثالثة فجرًا حين لا يتسوق أحد، وتحصل عليها من خارج بنيتك التحتية.

## أسماء أخرى

مراقبة المعاملات الاصطناعية (Synthetic Transaction Monitoring)، والمراقبة النشطة (Active Monitoring)، والمراقبة الاستباقية (Proactive Monitoring). ويسمي بعض المورّدين السكربتات الفردية «كناري» (canaries) أو «فحوص التوفر» (uptime checks). واسم الكناري لا علاقة له بـ[إصدار الكناري](../إصدار-الكناري/)، وهو تقنية نشر.

## الغرض

اكتشاف رحلات المستخدم المعطلة أو المتدهورة باستمرار وباستقلال عن حركة المرور الحقيقية، من جهة المستخدم من الشبكة، حتى تعرف أولًا وتستطيع قياس التوفر حتى حين لا يستخدم أحد النظام.

## المشكلة

تبيع شركة تذاكر مقاعد حفلات موسيقية. ولوحاتها الداخلية شاملة: معدلات الطلبات، ونسب الأخطاء، والمعالج، وكمون قاعدة البيانات، كلها خضراء. وفي إحدى الليالي تنتهي صلاحية شهادة على حافة شبكة توصيل المحتوى لاسم مضيف واحد يقدم حزمة JavaScript الخاصة بالدفع. والخوادم بخير ومقاييسها تقول ذلك، لأن طلبات الحزمة لا تصل إليها أبدًا. وترفض المتصفحات الاتصال، ولا يفعل زر الدفع شيئًا، وتهبط المبيعات إلى الصفر في أوروبا بينما ينام المهندس المناوب.

يعرف الفريق في الثامنة صباحًا من وسائل التواصل الاجتماعي. كانت مراقبتهم تراقب النظام من الداخل، وكان الإخفاق يعيش خارجه: في DNS، أو CDN، أو شهادة، أو سكربت طرف ثالث، أو المتصفح. وحتى داخل النظام، تبدو فترة الهدوء مثل الانقطاع للمقاييس المبنية على حركة المرور. فإن لم يشترِ أحد تذاكر بين الثانية والسادسة فجرًا، لم يكن لنسبة أخطاء محسوبة من طلبات حقيقية ما تقوله عن عمل الدفع.

ولم يكن فحص [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/) ليساعد أيضًا. فقد أجاب كل خادم عن `/healthz` بـ`200 OK`. كانت الخوادم سليمة؛ وكانت الرحلة معطلة.

## السياق والقوى المؤثرة

- **المستخدمون يعيشون رحلات، لا خدمات.** تمس عملية الشراء DNS، وCDN، وموازن أحمال، وعدة خدمات، ومزوّد دفع، والمتصفح. وقد ينكسر كل منها بينما تبدو البقية بخير.
- **حركة المرور الحقيقية متفاوتة.** تنتج ساعات الحركة المنخفضة، والمناطق الجديدة، والميزات نادرة الاستخدام طلبات أقل من أن تكون الإنذارات المبنية على حركة المرور موثوقة.
- **تريد أن تعرف قبل المستخدمين.** كل دقيقة بين الإخفاق واكتشافه إيراد وثقة ضائعان.
- **حركة المرور الاصطناعية ليست مجانية.** يجب أن تسجّل السكربتات الدخول، وتنشئ بيانات، وأحيانًا تدفع. ويجب عزل تلك البيانات، وتنظيفها، وإبعادها عن تقارير الأعمال.
- **السكربتات كود يتعفن.** تكسر إعادة تصميم صفحة الدفع السكربت حتى حين يعمل الدفع، وهو ما ينتج إنذارات كاذبة.
- **موقع فحص واحد يكذب.** تبدو مشكلة شبكة بين مسبار واحد ونظامك تمامًا مثل الانقطاع.

## الحل

اكتب سكربتات تنفذ أهم رحلات المستخدم من الطرف إلى الطرف، وشغّلها وفق جدول من عدة مواقع جغرافية خارج بنيتك التحتية، وعامل النتائج بيانات مراقبة: النجاح أو الإخفاق، والمدة لكل خطوة، وتفاصيل أي إخفاق.

المشاركون:

- **السكربت الاصطناعي**: سلسلة خطوات تتصرف كمستخدم وتتحقق مما سيراه المستخدم. ويمكن أن يعمل على مستوى الواجهة البرمجية (طلبات HTTP وفحوص الاستجابات) أو يقود [متصفحًا بلا واجهة](https://en.wikipedia.org/wiki/Headless_browser) حقيقيًا ليلتقط إخفاقات الواجهة الأمامية.
- **هوية الاختبار وبيانات الاختبار**: حساب مخصص، ومنتج اختباري، ووسيلة دفع في بيئة معزولة، موسومة حتى تُستبعد الطلبات من التقارير، والتنفيذ، وتقييم الاحتيال.
- **المجدول ومواقع المسابير**: يشغّل كل سكربت كل دقيقة إلى خمس عشرة دقيقة من عدة مناطق وشبكات.
- **مخزن النتائج**: يسجّل النتيجة والتوقيت لكل تشغيل، وخطوة، وموقع، سلاسل زمنية.
- **قاعدة الإنذار**: لا تستدعي المناوب إلا حين تتأكد الإخفاقات، مثلًا إخفاقان متتاليان من موقعين على الأقل.
- **المخلفات**: لقطات الشاشة، وسجلات الشبكة، وأجسام الاستجابات الملتقطة عند الإخفاق، حتى يرى المستجيب ما رآه الروبوت.

تكمّل المراقبة الاصطناعية [مراقبة المستخدم الحقيقي](https://en.wikipedia.org/wiki/Real_user_monitoring)، التي تقيس ما يعيشه المستخدمون الفعليون. فبيانات المستخدم الحقيقي هي الحقيقة الأرضية لشعور المستخدمين؛ والبيانات الاصطناعية ثابتة، وقابلة للمقارنة، ومتاحة قبل أن يحضر أحد.

## البنية

```mermaid
sequenceDiagram
    participant S as Scheduler
    participant P as Probe (eu-west)
    participant E as CDN and edge
    participant A as Ticketing API
    participant R as Result store
    participant L as Alerting
    S->>P: run "buy ticket" every 5 min
    P->>E: GET checkout page and assets
    E-->>P: 200, bundle loaded
    P->>A: log in, reserve seat, pay with test card
    A-->>P: order confirmed (test order)
    P->>A: cancel test order
    P->>R: success, step timings, location
    R->>L: evaluate rules across locations
    L-->>L: page if 2 locations fail twice in a row
```

يطلق المجدول السكربت نفسه من عدة مسابير. ويمر كل مسبار عبر المسار العام نفسه الذي يستخدمه العميل، بما في ذلك DNS، وCDN، وTLS. ويسجّل النتيجة والمدد لكل خطوة، وينظف بعده، ويبلّغ. وينظر الإنذار عبر المواقع وعمليات التشغيل، حتى لا يوقظ مسبار متقلب واحد أحدًا.

## مثال

يفحص سكربت TypeScript هذا رحلة «شراء تذكرة» على مستوى الواجهة البرمجية. ويوقّت كل خطوة، ويفرض مهلة وميزانية كمون لكل خطوة، ويلغي دائمًا طلب الاختبار، ويعيد نتيجة مهيكلة يستطيع المجدول إرسالها إلى خلفية مقاييس.

```typescript
interface StepResult { name: string; ok: boolean; durationMs: number; error?: string }
interface RunResult { check: string; location: string; ok: boolean; startedAt: string; steps: StepResult[] }

class StepFailed extends Error {}

class SyntheticRun {
  readonly steps: StepResult[] = [];

  async step<T>(name: string, budgetMs: number, action: (signal: AbortSignal) => Promise<T>): Promise<T> {
    const started = performance.now();
    try {
      const value = await action(AbortSignal.timeout(budgetMs * 3));
      const durationMs = Math.round(performance.now() - started);
      const ok = durationMs <= budgetMs;
      this.steps.push({ name, ok, durationMs, error: ok ? undefined : `slow: ${durationMs} ms > ${budgetMs} ms` });
      return value;
    } catch (error) {
      const durationMs = Math.round(performance.now() - started);
      this.steps.push({ name, ok: false, durationMs, error: String(error) });
      throw new StepFailed(name);
    }
  }
}

async function expectJson<T>(response: Response, status: number): Promise<T> {
  if (response.status !== status) throw new Error(`expected ${status}, got ${response.status}`);
  return (await response.json()) as T;
}

export async function buyTicketCheck(baseUrl: string, location: string): Promise<RunResult> {
  const run = new SyntheticRun();
  const startedAt = new Date().toISOString();
  const headers = { "content-type": "application/json", "x-synthetic-check": "buy-ticket" };
  let token = "";
  let orderId: string | undefined;

  try {
    await run.step("load checkout page", 1_500, async (signal) => {
      const page = await fetch(new URL("/checkout", baseUrl), { signal });
      const html = await page.text();
      if (!page.ok || !html.includes('id="checkout-root"')) throw new Error("checkout page incomplete");
    });

    token = await run.step("log in", 800, async (signal) => {
      const res = await fetch(new URL("/api/sessions", baseUrl), {
        method: "POST", headers, signal,
        body: JSON.stringify({ email: "synthetic+eu@tickets.example", password: process.env.SYNTHETIC_PASSWORD }),
      });
      return (await expectJson<{ token: string }>(res, 201)).token;
    });

    const auth = { ...headers, authorization: `Bearer ${token}` };

    const hold = await run.step("reserve seat", 1_000, async (signal) => {
      const res = await fetch(new URL("/api/events/SYNTHETIC-SHOW/holds", baseUrl), {
        method: "POST", headers: auth, signal, body: JSON.stringify({ section: "TEST", quantity: 1 }),
      });
      return expectJson<{ holdId: string }>(res, 201);
    });

    orderId = await run.step("pay", 2_500, async (signal) => {
      const res = await fetch(new URL("/api/orders", baseUrl), {
        method: "POST", headers: auth, signal,
        body: JSON.stringify({ holdId: hold.holdId, paymentMethod: "test_visa_success" }),
      });
      const order = await expectJson<{ orderId: string; status: string }>(res, 201);
      if (order.status !== "confirmed") throw new Error(`order status ${order.status}`);
      return order.orderId;
    });
  } catch (error) {
    if (!(error instanceof StepFailed)) throw error;
  } finally {
    if (orderId) {
      // Cleanup is best effort and does not affect the check's verdict.
      await fetch(new URL(`/api/orders/${orderId}`, baseUrl), {
        method: "DELETE", headers: { ...headers, authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(5_000),
      }).catch(() => undefined);
    }
  }

  return { check: "buy-ticket", location, ok: run.steps.length === 4 && run.steps.every((s) => s.ok), startedAt, steps: run.steps };
}
```

ينفذ مشغّل صغير الفحص ويحوّل النتائج إلى مقاييس. ويعيش قرار الإنذار في نظام المراقبة، لا في السكربت، حتى يستطيع دمج النتائج من كل موقع.

```typescript
declare function emitGauge(name: string, value: number, tags: Record<string, string>): void;

async function runAndReport(): Promise<void> {
  const location = process.env.PROBE_LOCATION ?? "unknown";
  const result = await buyTicketCheck("https://tickets.example", location);
  const tags = { check: result.check, location };
  emitGauge("synthetic.success", result.ok ? 1 : 0, tags);
  for (const step of result.steps) {
    emitGauge("synthetic.step.duration_ms", step.durationMs, { ...tags, step: step.name });
  }
  if (!result.ok) console.error(JSON.stringify(result)); // shipped to logs with the failing step
}

await runAndReport();
```

قد تقرأ قاعدة الإنذار، المعرّفة في نظام المراقبة، هكذا: استدعِ المناوب حين يكون `synthetic.success` لـ`buy-ticket` صفرًا في موقعين على الأقل لتشغيلين متتاليين. ونسخة من السكربت نفسه مبنية على المتصفح، مكتوبة بأداة مثل Playwright، كانت ستلتقط أيضًا الشهادة المنتهية على اسم مضيف الأصول، لأن المتصفح كان سيفشل في تحميل الحزمة.

## متى تستخدمه

- لديك بضع رحلات حرجة (التسجيل، وتسجيل الدخول، والبحث، والدفع، والسداد) يكلف إخفاقها مالًا أو ثقة فورًا.
- حركة المرور منخفضة أو متفاوتة، فتكون نسب أخطاء المستخدمين الحقيقيين أكثر ضجيجًا من أن تنذر عليها في بعض الساعات أو المناطق.
- أجزاء كبيرة من مسار التوصيل خارج خوادمك: DNS، وCDN، وشهادات TLS، وسكربتات الأطراف الثالثة، ومزوّدو الهوية.
- تحتاج التحقق من إصدار أو تحويل عند الإخفاق (failover) في الإنتاج فور حدوثه، قبل وصول العملاء.
- لديك التزامات توفر خارجية وتريد قياسًا مستقلًا من جهة العميل.

## متى لا تستخدمه

- مقياسًا وحيدًا لتجربة المستخدم. لا تستطيع حفنة مسارات مكتوبة بسكربتات من مراكز بيانات تمثيل تنوع الأجهزة، والشبكات، والبيانات الحقيقية؛ فاقرنها بمراقبة المستخدم الحقيقي و[هدف مستوى الخدمة](../هدف-مستوى-الخدمة/) مبني على حركة مرور حقيقية.
- لرحلات ذات آثار جانبية لا رجعة فيها لا تستطيع عزلها: حركة مال حقيقية، أو رسائل بريد لعملاء حقيقيين، أو شحنات مادية. أصلح العزل أولًا.
- بديلًا عن الاختبارات المؤتمتة في خط الأنابيب. تلتقط الفحوص الاصطناعية ما ينكسر في الإنتاج؛ وهي مكان سيئ لاكتشاف أخطاء المنطق.
- لفحص الصحة الداخلية لنسخة واحدة من أجل موازن أحمال. ذلك هو [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/).
- حين لن يصون الفريق السكربتات. الفحص الذي يفشل بعد كل إعادة تصميم يعلّم الناس تجاهله.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يكتشف الإخفاقات قبل أن يبلّغ عنها المستخدمون، بما في ذلك الأوقات الهادئة | تنكسر السكربتات حين تتغير واجهة المستخدم أو الواجهة البرمجية، فتنتج إنذارات كاذبة |
| يمرّن المسار الخارجي كاملًا: DNS، وCDN، وTLS، والأطراف الثالثة | لا يغطي إلا المسارات التي كتبتها، وبالبيانات التي اخترتها فقط |
| خط أساس ثابت وقابل للمقارنة للكمون والتوفر لكل منطقة | يجب عزل حسابات الاختبار وطلباته عن بيانات الأعمال وأنظمة الاحتيال |
| يتحقق من الإصدارات وعمليات التحويل عند الإخفاق فورًا | مواقع المسابير مراكز بيانات، لا شبكات أو أجهزة مستخدمين حقيقية |
| مستقل عن خط أنابيب القياس عن بعد الخاص بك، فيظل يعمل حين يفشل ذلك الخط | يضيف كلفة لكل تشغيل، خاصة للفحوص المبنية على المتصفح بتردد عالٍ |

التوتر المحوري بين الواقعية وموثوقية الإشارة. سكربت متصفح يمشي عبر الدفع كله أكثر فحص واقعي تستطيع كتابته، وأكثرها هشاشة أيضًا. وطلب واجهة برمجية بسيط مستقر ورخيص، ويفوّت إخفاقات الواجهة الأمامية. وتستقر معظم الفرق على مجموعة طبقية: فحوص واجهة برمجية متكررة ورخيصة للتوفر، ورحلات متصفح أقل تكرارًا للتدفقات القليلة الأهم، مع إنذارات تتطلب اتفاقًا عبر المواقع قبل استدعاء أحد.

## ملاحظات التنفيذ

- **افحص من الخارج.** شغّل المسابير من شبكات لا تتحكم فيها، أو على الأقل من منطقة سحابية ومزوّد مختلفين عن الإنتاج، حتى لا يُسكت انقطاعك مراقبتك.
- **اشترط الاتفاق قبل الاستدعاء.** إخفاقان متتاليان من موقعين أو أكثر قاعدة شائعة. والإخفاقات من موقع واحد أنسب تذاكرَ أو تعليقات على اللوحات.
- **ضع وسمًا على حركة المرور الاصطناعية.** أرسل ترويسة أو استخدم حسابات معروفة حتى تتجاهلها التحليلات، والفوترة، وتقييم الاحتيال، والتنفيذ، وحتى تستطيع السجلات ترشيحها.
- **نظّف في `finally`.** ألغِ الطلبات، وحرّر المقاعد، واحذف البيانات المنشأة حتى حين يفشل الفحص، وإلا تراكمت بيانات الاختبار وغيّرت السلوك.
- **أبعد الأسرار عن السكربتات.** حمّل بيانات اعتماد الاختبار من مخزن أسرار، وامنح الحساب الاصطناعي أضيق صلاحيات ممكنة.
- **التقط المخلفات عند الإخفاق.** توفر لقطات الشاشة، وملفات HAR، وأجسام الاستجابات على المستجيب دقائق. واربط الفحص الفاشل بـ[دليل التشغيل](../دليل-التشغيل/) المناسب.
- **أدِر إصدارات السكربتات مع التطبيق.** حين تتغير صفحة الدفع، ينبغي أن يحدّث طلب السحب الذي يغيرها الفحص. وتشغّل بعض الفرق سكربتات الرحلات نفسها اختبارات من الطرف إلى الطرف في خط الأنابيب وفحوصًا اصطناعية في الإنتاج.
- **راقب اتجاهات الكمون أيضًا.** خطوة تنمو ببطء من 400 إلى 900 ملي ثانية خلال شهر تحذير لن تعطيه إنذارات النجاح والإخفاق.
- **انتبه للحمل.** فحص كل دقيقة من عشرة مواقع يعني 14,400 تشغيل يوميًا. تأكد من أن الاعتماديات مثل بيئات الدفع المعزولة تسمح بهذا الحجم.

## استخدامات معروفة

- يشغّل Amazon CloudWatch Synthetics «كناري» مكتوبة بسكربتات بـNode.js أو Python، بما فيها فحوص مبنية على المتصفح.
- يقدم Azure Monitor Application Insights اختبارات توفر تفحص عناوين URL من عدة مناطق في Azure.
- يوفر Google Cloud Monitoring فحوص توفر لنقاط نهاية HTTP، وHTTPS، وTCP من عدة مواقع.
- تشغّل Datadog Synthetic Monitoring، وCheckly، وGrafana Cloud Synthetic Monitoring فحوص واجهات برمجية ومتصفح؛ وتبني Checkly فحوص المتصفح على Playwright.
- نشرت خدمات مراقبة المواقع مثل Pingdom وUptimeRobot فحوص التوفر الخارجية البسيطة.

## أنماط ذات صلة

- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): تفحص هل تقول النسخة إنها سليمة؛ وتفحص المراقبة الاصطناعية هل يستطيع المستخدم إتمام رحلة.
- [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/): يمكن أن تكون نسب النجاح الاصطناعية مؤشرًا للتوفر، خاصة للخدمات منخفضة الحركة.
- [الإشارات الذهبية](../الإشارات-الذهبية/): الرؤية الداخلية للكمون، وحركة المرور، والأخطاء، والتشبع؛ والفحوص الاصطناعية هي الرؤية الخارجية.
- [مقاييس التطبيق](../مقاييس-التطبيق/): تُسجّل النتائج الاصطناعية ويُنذر عليها مثل أي مقياس آخر.
- [إصدار الكناري](../إصدار-الكناري/): لا علاقة له رغم المفردات المشتركة، لكن الفحوص الاصطناعية على مجموعة الكناري بوابة إصدار جيدة.
- [تتبع الاستثناءات](../تتبع-الاستثناءات/): حين يفشل فحص اصطناعي، كثيرًا ما يحمل المتتبّع الاستثناء من جهة الخادم الذي يفسره.
- [دليل التشغيل](../دليل-التشغيل/): ينبغي أن يرتبط كل فحص اصطناعي يستدعي المناوب بدليل.
- [هندسة الفوضى](../هندسة-الفوضى/): الفحوص الاصطناعية إشارة حالة مستقرة ملائمة للتجارب.

## المراجع وقراءات إضافية

- Wikipedia، «Synthetic monitoring». <https://en.wikipedia.org/wiki/Synthetic_monitoring>
- Wikipedia، «Website monitoring». <https://en.wikipedia.org/wiki/Website_monitoring>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 6، «Monitoring Distributed Systems»، الذي يقابل بين مراقبة الصندوق الأسود ومراقبة الصندوق الأبيض. <https://sre.google/sre-book/monitoring-distributed-systems/>
- Betsy Beyer وNiall Richard Murphy وDavid K. Rensin وKent Kawahara وStephen Thorne (محررون)، *The Site Reliability Workbook*، O'Reilly، 2018، فصل «Monitoring». <https://sre.google/workbook/monitoring/>
- Amazon Web Services، «Synthetic monitoring (canaries)»، Amazon CloudWatch User Guide. <https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Synthetics_Canaries.html>
- Microsoft، «Application Insights availability tests»، توثيق Azure Monitor. <https://learn.microsoft.com/en-us/azure/azure-monitor/app/availability-overview>
- Google Cloud، توثيق Cloud Monitoring عن فحوص التوفر. <https://cloud.google.com/monitoring/uptime-checks>
- Datadog، توثيق «Synthetic Monitoring». <https://docs.datadoghq.com/synthetics/>
- Wikipedia، «Real user monitoring». <https://en.wikipedia.org/wiki/Real_user_monitoring>
