---
title: تتبع الاستثناءات
slug: تتبع-الاستثناءات
category: devops
kind: pattern
summary: أبلغ عن كل استثناء غير معالج أو غير متوقع إلى خدمة مركزية تجمّع المكررات، وتحتفظ بالسياق اللازم لتصحيحها، وتخبر الفريق المالك حين ينكسر شيء جديد.
aliases:
  - تتبع الاستثناءات
  - تتبع الأخطاء
  - الإبلاغ عن الأعطال
  - Exception Tracking
  - Error Tracking
  - Crash Reporting
tags:
  - observability
  - microservices
  - debugging
  - production
related:
  - تجميع-السجلات
  - التسجيل-المهيكل
  - مقاييس-التطبيق
  - التتبع-الموزع
  - هدف-مستوى-الخدمة
  - إصدار-الكناري
  - المراجعة-اللاحقة-دون-لوم
  - مراقبة-نقطة-نهاية-الصحة
---
# تتبع الاستثناءات

## ملخص

يرسل تتبع الاستثناءات كل استثناء غير متوقع، مع أثر المكدس وسياق الطلب، إلى خدمة مخصصة بدلًا من تركه مدفونًا في ملف سجل. وتجمّع الخدمة الاستثناءات المتطابقة في قضية (issue) واحدة، وتعد كم مرة يحدث كلٌّ منها، وتسجّل أي إصدار أدخله، وتُخطر الفريق المالك للكود. فتتوقف عن السؤال «هل انكسر شيء؟» وتبدأ العمل على قائمة قصيرة مرتبة من المشكلات الحقيقية.

## أسماء أخرى

تتبع الأخطاء (Error Tracking)، والإبلاغ عن الأعطال (Crash Reporting) حين يعمل الكود على عميل مثل تطبيق جوال، أو تطبيق سطح مكتب، أو متصفح.

## الغرض

جعل كل إخفاق غير متوقع في الإنتاج مرئيًا، ومزال التكرار، ومنسوبًا إلى إصدار ومالك، وقابلًا للتصحيح دون إعادة إنتاجه، حتى تصلح الفرق أخطاء ما كانت لتسمع عنها لولا ذلك.

## المشكلة

يشغّل متجر بقالة إلكتروني دزينة خدمات خلف صفحة الدفع. وتسجّل كل خدمة الأخطاء بسطر مثل `ERROR failed to apply promotion` يتبعه أثر مكدس، وتذهب تلك السجلات إلى نظام [تجميع السجلات](../تجميع-السجلات/). وفي يوم سبت مزدحم، يرمي إصدار جديد من خدمة العروض الترويجية `TypeError` كلما احتوت سلة على خصم حزمة وبطاقة هدايا في الوقت نفسه. ويرى العملاء صفحة عامة تقول «حدث خطأ ما» ويغادر بعضهم.

لا يلاحظ أحد ليومين. الخطأ حقيقي، لكنه سطر واحد بين ملايين. والبحث في السجلات الذي سيجده يجب أن يكتبه شخص يشك فيه أصلًا. ونسبة الأخطاء الكلية بالكاد تتحرك، لأن التركيبة نادرة، فتبقى اللوحات المبنية على [مقاييس التطبيق](../مقاييس-التطبيق/) خضراء. وحين تصل تذكرة دعم أخيرًا إلى الفريق، يكون لدى المهندس المناوب وصف عميل وطابع زمني، فيقضي ساعة يربط السجلات عبر الخدمات ليجد أثر المكدس، والإصدار، ومحتويات السلة التي أطلقته.

وفي الأسبوع نفسه، ظلت خدمة أخرى ترمي التحذير `ECONNRESET` غير الضار نفسه أربعين ألف مرة يوميًا طوال سنة. وتعلّم الجميع تجاهله، وهذا جزء من سبب مرور الخطأ الجديد دون أن يُرى. للمشكلة نصفان: الاستثناءات المهمة غير مرئية، وغير المهمة صاخبة لدرجة أن الناس يتوقفون عن النظر.

## السياق والقوى المؤثرة

- **الاستثناءات إشارات عالية القيمة.** الاستثناء غير الملتقط يعني تقريبًا دائمًا أن الكود فعل شيئًا لم يتوقعه كاتبه. وكل استثناء متميز يستحق قرارًا: أصلحه، أو عالجه، أو تجاهله صراحة.
- **الحجم يخفي الجديد.** قد يرمي خلل واحد الاستثناء نفسه مليون مرة، ومليون سطر سجل لا تخبرك هل وراءها خلل واحد أم خمسون.
- **السياق يتلاشى سريعًا.** الطلب، والمستخدم، والإصدار، والأفعال الأخيرة التي تفسر الخطأ سهلة الالتقاط لحظة حدوثه ومكلفة الإعادة بناءً لاحقًا.
- **الملكية موزعة.** في نظام من خدمات وفرق كثيرة، يحتاج الخطأ الوصول إلى من يستطيعون إصلاحه، لا إلى قناة مشتركة يكتمها الجميع.
- **كود الإنتاج كثيرًا ما يكون محوّلًا.** ينتج JavaScript المصغّر، وTypeScript المحوّل، والثنائيات الأصلية المجردة آثار مكدس غير مقروءة دون [خرائط المصدر](https://en.wikipedia.org/wiki/Source_map) أو رموز التصحيح.
- **حمولات الأخطاء قد تسرّب البيانات.** قد تحتوي أجسام الطلبات، والترويسات، والمتغيرات المحلية على كلمات مرور، أو رموز، أو [بيانات شخصية](https://en.wikipedia.org/wiki/Personal_data).
- **يجب ألا يجعل الإبلاغ الأمور أسوأ أبدًا.** يجب ألا يعطّل المتتبّع الطلبات، أو يُسقط العملية، أو يُغرق الشبكة أثناء حادثة.

## الحل

تبلّغ كل خدمة عن الاستثناءات إلى خدمة تتبع استثناءات مركزية. ويصف Chris Richardson هذا في كتالوج أنماط الخدمات المصغرة: تبلّغ الخدمات عن الاستثناءات إلى خدمة مركزية تزيل تكرارها، وتسجّلها، وتُخطر المطورين. والفكرة المفتاحية أن وحدة العمل هي **القضية** (مجموعة من الاستثناءات المتطابقة)، لا الحدث الفردي.

المشاركون:

- **عميل التتبع (SDK)**: مكتبة داخل كل خدمة أو تطبيق عميل. تتصل بـ[معالجة الاستثناءات](https://en.wikipedia.org/wiki/Exception_handling) العامة لبيئة التشغيل (الاستثناءات غير الملتقطة، ورفض الوعود غير المعالج، وبرمجيات الأخطاء الوسيطة في الإطار)، وتتيح للكود الإبلاغ صراحة عن الأخطاء المعالجة لكن غير المتوقعة، وترفق السياق: الإصدار، والبيئة، والطلب، ومعرّف المستخدم، ومعرّف الأثر، وفتات الخبز (breadcrumbs) الأخيرة.
- **المنقّح**: يزيل الأسرار والبيانات الشخصية قبل أن يغادر الحدث العملية.
- **نقطة الاستيعاب**: تقبل الأحداث، وتطبّق حدود المعدل والمعاينة، وتضعها في طابور للمعالجة.
- **محرك التجميع**: يحسب بصمة لكل حدث، عادةً من نوع الاستثناء و[أثر المكدس](https://en.wikipedia.org/wiki/Stack_trace) الموحّد، ويرفق الحدث بقضية قائمة أو يفتح قضية جديدة.
- **الترميز العكسي (Symbolication)**: يعيد ربط الإطارات المصغّرة أو المترجمة بملفات المصدر وأسطرها باستخدام خرائط المصدر أو رموز التصحيح المرفوعة.
- **مخزن القضايا وسير العمل**: يتتبع لكل قضية أول ظهور وآخره، والعدد، والمستخدمين المتأثرين، والإصدارات، والمكلَّف، والحالة (غير محلولة، أو محلولة، أو متجاهلة).
- **المُخطِر**: ينبّه الفريق المالك على القضايا الجديدة، والتراجعات (قضية محلولة تعود)، والقفزات.

## البنية

```mermaid
flowchart LR
    subgraph Service["Order service"]
        Code[Application code] -->|throws| Hook[Global handlers]
        Code -->|captureException| Client[Tracking client]
        Hook --> Client
        Client --> Scrub[Scrubber]
    end
    Scrub -->|batched events| Ingest[Ingestion and rate limits]
    Ingest --> Group[Grouping by fingerprint]
    Symbols[(Source maps and symbols)] --> Group
    Group --> Issues[(Issues: count, releases, users)]
    Issues --> Notify[Notifier]
    Notify --> Team[Owning team]
```

إما أن يرمي كود التطبيق (ويلتقط معالج عام الاستثناء) أو يبلّغ صراحة. ويضيف العميل السياق، وينقّح الحقول الحساسة، ويرسل الأحداث في الخلفية. وتبصم خدمة التتبع كل حدث، وتضمه إلى قضية، وتُخطر الفريق فقط حين يتغير شيء: قضية جديدة، أو تراجع، أو قفزة غير عادية. ويبدأ المهندسون من القضية، التي تربط بأثر المكدس، والإصدار، وطلبات نموذجية، والأثر في [التتبع الموزع](../التتبع-الموزع/).

## مثال

تستخدم معظم الفرق متتبّعًا مستضافًا أو مفتوح المصدر بـSDK خاص به. ويُظهر المخطط أدناه ما يفعله مثل هذا العميل، بـTypeScript خالص لـNode.js، حتى تكون الأجزاء المتحركة مرئية: البصمة، والتنقيح، والخنق لكل قضية، والتجميع في دفعات، والخطافات العامة.

```typescript
import { createHash } from "node:crypto";

interface TrackedEvent {
  fingerprint: string;
  type: string;
  message: string;
  stack: string[];
  release: string;
  environment: string;
  timestamp: string;
  tags: Record<string, string>;
  context: Record<string, unknown>;
}

interface TrackerOptions {
  endpoint: string;
  release: string;
  environment: string;
  maxEventsPerIssuePerMinute: number;
  flushIntervalMs: number;
}

const SECRET_KEYS = /pass(word)?|secret|token|authorization|cookie|card|cvv|ssn/i;

function scrub(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([k, v]) => [k, SECRET_KEYS.test(k) ? "[scrubbed]" : scrub(v, depth + 1)]),
  );
}

function parseFrames(error: Error): string[] {
  return (error.stack ?? "")
    .split("\n")
    .slice(1)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("at "));
}

// Group by exception type plus the top in-app frames, ignoring line and column
// numbers so that unrelated edits elsewhere in a file do not split the issue.
function fingerprint(type: string, frames: string[]): string {
  const inApp = frames.filter((f) => !f.includes("node_modules") && !f.includes("node:")).slice(0, 5);
  const normalized = inApp.map((f) => f.replace(/:\d+:\d+\)?$/, ""));
  return createHash("sha256").update([type, ...normalized].join("|")).digest("hex").slice(0, 16);
}

export class ExceptionTracker {
  private queue: TrackedEvent[] = [];
  private perIssue = new Map<string, { windowStart: number; count: number }>();
  private timer: NodeJS.Timeout;

  constructor(private readonly options: TrackerOptions) {
    this.timer = setInterval(() => void this.flush(), options.flushIntervalMs);
    this.timer.unref(); // never keep the process alive just to report
  }

  captureException(error: unknown, context: Record<string, unknown> = {}, tags: Record<string, string> = {}): void {
    try {
      const err = error instanceof Error ? error : new Error(String(error));
      const frames = parseFrames(err);
      const fp = fingerprint(err.name, frames);
      if (!this.allow(fp)) return;
      this.queue.push({
        fingerprint: fp,
        type: err.name,
        message: err.message,
        stack: frames,
        release: this.options.release,
        environment: this.options.environment,
        timestamp: new Date().toISOString(),
        tags,
        context: scrub(context) as Record<string, unknown>,
      });
    } catch {
      // Reporting must never throw into application code.
    }
  }

  installGlobalHandlers(): void {
    process.on("unhandledRejection", (reason) => this.captureException(reason, {}, { handled: "no" }));
    process.on("uncaughtException", async (error) => {
      this.captureException(error, {}, { handled: "no", fatal: "yes" });
      await this.flush();
      process.exit(1); // state is unknown after an uncaught exception
    });
  }

  async flush(): Promise<void> {
    if (this.queue.length === 0) return;
    const batch = this.queue.splice(0, this.queue.length);
    try {
      await fetch(this.options.endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(2_000),
      });
    } catch {
      // Drop the batch: an unreachable tracker must not become an outage.
    }
  }

  private allow(fp: string): boolean {
    const now = Date.now();
    const entry = this.perIssue.get(fp);
    if (!entry || now - entry.windowStart > 60_000) {
      this.perIssue.set(fp, { windowStart: now, count: 1 });
      return true;
    }
    entry.count++;
    return entry.count <= this.options.maxEventsPerIssuePerMinute;
  }
}
```

توصل الخدمة المتتبّع مرة واحدة عند الإقلاع، وتبلّغ المعالجات عن الأخطاء التي لم تتوقعها مع إعادة استجابة معقولة إلى المستدعي. والنتائج المتوقعة، مثل بطاقة مرفوضة، ليست استثناءات تُتتبّع.

```typescript
class PaymentDeclinedError extends Error {
  override name = "PaymentDeclinedError";
}

interface CheckoutRequest { cartId: string; customerId: string; traceId: string; paymentToken: string }
interface CheckoutResponse { status: number; body: { message: string; orderId?: string } }

const tracker = new ExceptionTracker({
  endpoint: "https://errors.internal.example/api/events",
  release: process.env.RELEASE_SHA ?? "unknown",
  environment: process.env.DEPLOY_ENV ?? "development",
  maxEventsPerIssuePerMinute: 20,
  flushIntervalMs: 5_000,
});
tracker.installGlobalHandlers();

async function handleCheckout(request: CheckoutRequest): Promise<CheckoutResponse> {
  try {
    const orderId = await placeOrder(request.cartId, request.paymentToken);
    return { status: 201, body: { message: "Order placed", orderId } };
  } catch (error) {
    if (error instanceof PaymentDeclinedError) {
      return { status: 402, body: { message: "Your card was declined" } }; // business outcome, not a bug
    }
    tracker.captureException(
      error,
      { cartId: request.cartId, customerId: request.customerId, paymentToken: request.paymentToken },
      { service: "checkout", route: "POST /checkout", traceId: request.traceId },
    );
    return { status: 500, body: { message: "Something went wrong. Please try again." } };
  }
}

declare function placeOrder(cartId: string, paymentToken: string): Promise<string>;
```

يطابق المفتاح `paymentToken` نمط المنقّح، فلا يغادر العملية أبدًا. ويتيح الوسم `traceId` للمهندس القفز من القضية إلى أثر الطلب الكامل. ويتيح الحقل `release` للمتتبّع أن يقول «ظهر أول مرة في `a41f9c2`»، وهو عادةً أسرع طريق إلى التغيير المذنب.

## متى تستخدمه

- تشغّل في الإنتاج كودًا لا تستطيع ربط مصحح به: خوادم، أو دوال عديمة الخوادم، أو متصفحات، أو تطبيقات جوال.
- تتشارك عدة خدمات أو فرق منصة، وتحتاج الأخطاء الوصول إلى المالك الصحيح آليًا.
- تنشر كثيرًا وتريد أن تعرف في غضون دقائق هل أدخل إصدار استثناءً جديدًا، مثلًا أثناء [إصدار الكناري](../إصدار-الكناري/).
- الإخفاقات النادرة مهمة: خلل يصيب عملية دفع واحدة من كل عشرة آلاف غير مرئي في المقاييس المجمّعة لكنه يكلف مالًا حقيقيًا.
- تشحن كودًا من جهة العميل (تطبيقات الصفحة الواحدة، وتطبيقات الجوال) حيث الدليل الوحيد على العطل هو ما يبلّغ عنه العميل.

## متى لا تستخدمه

- بديلًا عن المقاييس والإنذار على الصحة التي يواجهها المستخدم. يخبرك المتتبّع ما الذي انكسر؛ ويخبرك [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/) هل يتألم المستخدمون بما يكفي للتصرف الآن.
- للنتائج المتوقعة: إخفاقات التحقق، والمدفوعات المرفوضة، و`404 Not Found` للموارد غير المعروفة. فالإبلاغ عنها يدفن الأخطاء الحقيقية ويعوّد الناس تجاهل المتتبّع.
- نظامًا للتسجيل. أحداث الاستثناءات عينات من الإخفاقات، لا سجل كامل لما فعله النظام؛ أبقِ [التسجيل المهيكل](../التسجيل-المهيكل/) لذلك.
- في البيئات المنظمة حيث لا تستطيع ضمان التنقيح وسيخزن المتتبّع بيانات حساسة خارج الحدود المعتمدة. استضفه ذاتيًا، أو قيّد ما ترسله، قبل تشغيله.
- للسكربتات الداخلية الصغيرة جدًا حيث يقرأ من يشغّل السكربت أثر المكدس على الطرفية على أي حال.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحوّل ملايين أسطر الأخطاء إلى قائمة قصيرة من القضايا المتميزة | تدمج أساليب التجميع التقريبية أحيانًا أخطاء مختلفة أو تقسم خللًا واحدًا إلى قضايا كثيرة |
| يلتقط سياق التصحيح لحظة الإخفاق | نظام آخر يجب تشغيله أو الدفع مقابله، بكلفة لكل حدث على نطاق واسع |
| يربط كل قضية بالإصدار الذي أدخلها | خطر تسريب الأسرار أو البيانات الشخصية إن كان التنقيح ناقصًا |
| يكتشف التراجعات والقضايا الجديدة آليًا بعد عمليات النشر | قد تستنفد الخدمات الصاخبة الحصص وتُغرق القضايا الحقيقية |
| يوجّه الأخطاء إلى الفرق المالكة بدلًا من قناة مشتركة | يحتاج انضباطًا في الفرز؛ فالمتتبّع غير المفروز يصبح صندوق وارد آخر متجاهلًا |

التوتر المحوري بين الاكتمال والانتباه. تريد التقاط كل استثناء غير متوقع، لأن النادر منها كثيرًا ما يكون المكلف. ومع ذلك تتنافس كل قضية في المتتبّع على انتباه إنسان، وصندوق وارد فيه ثلاثة آلاف قضية غير محلولة ليس أفضل من ملف سجل. وحلّه بالصرامة فيما يُعد استثناءً (نتائج الأعمال المتوقعة ليست كذلك)، وبفرز القضايا الجديدة كما تفرز الأخطاء البرمجية، وبالتجاهل الصريح، مع سبب، لما تقرر التعايش معه.

## ملاحظات التنفيذ

- **ارفع خرائط المصدر والرموز أثناء البناء.** اجعل [خط أنابيب النشر](../خط-أنابيب-النشر/) يرفع خرائط المصدر أو رموز التصحيح موسومة بمعرّف الإصدار. فآثار المكدس غير المقروءة أشيع سبب لتخلي الفرق عن المتتبّع.
- **ضع وسم الإصدار على كل حدث.** استخدم SHA الإيداع أو رقم البناء، المعرّف نفسه الذي يستخدمه نظام النشر. وهذا يمكّن من «جديد في هذا الإصدار» ومن اكتشاف التراجعات.
- **خصّص التجميع حين يسيء التصرف.** الاستثناءات المرمية من مساعد مشترك (عميل HTTP عام، مثلًا) كثيرًا ما تتجمع معًا رغم اختلاف أسبابها. وتتيح معظم المتتبّعات إضافة أجزاء بصمة مخصصة، مثل اسم الخدمة السابقة.
- **اربط بالآثار والسجلات.** ضع معرّف الأثر على كل حدث، وضع معرّف القضية في سطر السجل، حتى يتنقل المهندسون بين الأدوات.
- **اخرج بعد الاستثناءات غير الملتقطة.** في Node.js، يحذّر توثيق `process.on("uncaughtException")` من أن العملية تكون بعدها في حالة غير معرّفة. أبلغ، وأفرغ، واخرج؛ ودع مدير العمليات يعيد تشغيلها.
- **حدّ المعدل على العميل والخادم.** يجب ألا تُشبع حلقة ضيقة ترمي الاستثناءات الشبكة أو حصتك. ويحدّ المثال الأحداث لكل قضية في الدقيقة؛ وينبغي أن يفرض الخادم حدوده الخاصة أيضًا.
- **نقّح افتراضيًا.** ضع المفاتيح الواضحة في قائمة منع، وفضّل قائمة سماح لأجسام الطلبات. وراجع ما يصل فعلًا إلى المتتبّع، لأن حقولًا جديدة تظهر دون أن يقرر أحد إرسالها.
- **وجّه حسب الملكية.** اربط الخدمات، أو مسارات الكود، أو بادئات URL بالفرق حتى تُسند القضايا آليًا.
- **اختبر التكامل.** أضف نقطة نهاية مخفية أو أمرًا يرمي استثناءً معروفًا في كل بيئة، وتحقق من وصوله مجمّعًا، ومرمّزًا عكسيًا، ومنقّحًا.
- **غذِّ حلقة التعلم.** كثيرًا ما تبدأ الحوادث الكبيرة قضيةً في المتتبّع؛ فاربط القضية في [المراجعة اللاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/).

## استخدامات معروفة

- يجمّع Sentry، وهو متتبّع أخطاء مفتوح المصدر ومستضاف بحزم SDK لمعظم اللغات، الأحداث في قضايا حسب البصمة ويدعم رفع خرائط المصدر.
- تقدم Rollbar، وBugsnag، وHoneybadger، وAirbrake تتبع استثناءات مستضافًا لتطبيقات الويب، والخوادم، والجوال.
- يوفر Firebase Crashlytics الإبلاغ عن الأعطال لتطبيقات Android وiOS.
- يجمع Microsoft Application Insights (جزء من Azure Monitor) الاستثناءات من التطبيقات المجهزة بالقياس ويجمّعها.
- يعرّف OpenTelemetry اصطلاحات دلالية لتسجيل الاستثناءات على الامتدادات والسجلات، حتى يُبنى التتبع على قياس محايد تجاه المورّدين.
- تشحن أنظمة تشغيل سطح المكتب [مُبلِّغات أعطال](https://en.wikipedia.org/wiki/Crash_reporter)، مثل Windows Error Reporting، تجمع الأعطال من ملايين الأجهزة وتصنفها.

## أنماط ذات صلة

- [تجميع السجلات](../تجميع-السجلات/): يخزن كل ما يقوله النظام؛ ويستخرج تتبع الاستثناءات الإخفاقات التي تحتاج إنسانًا ويجمّعها.
- [التسجيل المهيكل](../التسجيل-المهيكل/): يجعل أسطر السجل قابلة للاستعلام؛ وحدث المتتبّع سجل أغنى ومزال التكرار لصنف واحد من أسطر السجل.
- [مقاييس التطبيق](../مقاييس-التطبيق/): تعد الأخطاء إجمالًا؛ ويفسر المتتبّع أي أخطاء ولماذا.
- [التتبع الموزع](../التتبع-الموزع/): يُظهر مسار الطلب الذي فشل؛ اربط القضايا والآثار في الاتجاهين.
- [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/): يقرر هل تؤذي الأخطاء المستخدمين بما يكفي لاستدعاء أحد؛ ويساعد المتتبّع في إيجاد السبب.
- [إصدار الكناري](../إصدار-الكناري/): القضايا الجديدة في مجموعة الكناري إشارة قوية لإيقاف الطرح.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): تبلّغ هل النسخة حية؛ ويبلّغ المتتبّع عما ساء داخلها.
- [المراجعة اللاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/): تستخدم بيانات المتتبّع لإعادة بناء ما حدث ومتى.

## المراجع وقراءات إضافية

- Chris Richardson، «Pattern: Exception tracking»، microservices.io. <https://microservices.io/patterns/observability/exception-tracking.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018. يغطي الفصل 11، «Developing production-ready services»، أنماط قابلية الرصد، ومنها تتبع الاستثناءات. <https://www.manning.com/books/microservices-patterns>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- توثيق Sentry، «Issue Grouping». <https://docs.sentry.io/concepts/data-management/event-grouping/>
- توثيق Sentry، «Source Maps» لـJavaScript. <https://docs.sentry.io/platforms/javascript/sourcemaps/>
- OpenTelemetry، «Semantic conventions for exceptions». <https://opentelemetry.io/docs/specs/semconv/exceptions/>
- توثيق Node.js، «Event: 'uncaughtException'». <https://nodejs.org/api/process.html#event-uncaughtexception>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 6، «Monitoring Distributed Systems». <https://sre.google/sre-book/monitoring-distributed-systems/>
- Wikipedia، «Crash reporter». <https://en.wikipedia.org/wiki/Crash_reporter>
