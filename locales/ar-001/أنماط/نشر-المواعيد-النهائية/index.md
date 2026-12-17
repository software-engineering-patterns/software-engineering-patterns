---
title: نشر المواعيد النهائية
slug: نشر-المواعيد-النهائية
category: resilience
kind: pattern
summary: عيّن موعدًا نهائيًا واحدًا حيث يدخل الطلب النظام ومرّر الوقت المتبقي مع كل استدعاء لاحق، حتى لا تواصل أي خدمة العمل على إجابة لا ينتظرها أحد.
aliases:
  - تمرير الموعد النهائي
  - تمرير المهلة
  - تمرير ميزانية الوقت
  - Deadline Propagation
  - Deadline Passing
  - Timeout Propagation
  - Time Budget Propagation
tags:
  - timeouts
  - distributed-systems
  - microservices
  - cancellation
related:
  - المهلة
  - إعادة-المحاولة
  - الطلبات-المتحوّطة
  - قاطع-الدائرة
  - التخلص-من-الحمل
  - الفشل-السريع
  - التزامن-المهيكل
---
# نشر المواعيد النهائية

## ملخص

يعيّن تمرير الموعد النهائي موعدًا نهائيًا واحدًا لطلب عند حافة النظام ويمرر ما تبقى منه إلى كل خدمة يلمسها الطلب. وتعطي كل قفزة استدعاءاتها اللاحقة الوقت المتبقي فقط، وتفحص الموعد النهائي قبل بدء عمل مكلف، وتتوقف حين ينتهي. فيُلغى العمل الذي لم يعد يستطيع الوصول إلى عميل منتظر بدلًا من إنهائه.

## أسماء أخرى

تمرير الموعد النهائي (Deadline Passing)، وتمرير المهلة (Timeout Propagation)، وتمرير ميزانية الوقت (Time Budget Propagation). وفي gRPC هو ببساطة «المواعيد النهائية» (deadlines)، وتنفذه مكتبة Go القياسية بـ`context.WithDeadline`.

## الغرض

إعطاء كل طلب ميزانية وقت واحدة مشتركة عبر كل الخدمات التي يزورها، حتى يتوقف العمل اللاحق بمجرد أن يستسلم المستدعي الأصلي، وحتى لا تنتظر أي قفزة أطول من الوقت الذي يملكه الطلب كله فعلًا.

## المشكلة

يستدعي تطبيق جوال واجهة الدفع البرمجية بمهلة ثانيتين. وتستدعي خدمة الدفع خدمة المخزون بمهلتها الخاصة البالغة 5 ثوانٍ، وتستدعي خدمة المخزون قاعدة بيانات المستودع بمهلة استعلام 10 ثوانٍ. وكل رقم من هذه بدا معقولًا للفريق الذي اختاره.

الآن تتباطأ قاعدة البيانات. عند علامة الثانيتين يستسلم التطبيق ويعرض «حدث خطأ ما، حاول مجددًا». لكن خدمة الدفع لا تزال تنتظر المخزون، الذي لا يزال ينتظر قاعدة البيانات. ينتهي الاستعلام عند 7 ثوانٍ، ويعود المخزون عند 7.1، وتحسب خدمة الدفع إجماليًا عند 7.2، وتكتب الاستجابة إلى مقبس أُغلق قبل خمس ثوانٍ. كل ذلك العمل كان هدرًا.

والأسوأ أن المستخدم نقر «حاول مجددًا». فصار هناك طلبا دفع قيد التنفيذ، ثم ثلاثة. وكل طلب متروك يواصل حمل اتصال قاعدة بيانات، وخيط، وذاكرة، بالضبط حين تكافح قاعدة البيانات. وتضمن المهل المستقلة أن يواصل النظام العمل لعملاء غادروا، وهذه وصفة موثوقة لـ[إخفاق متتالٍ](https://en.wikipedia.org/wiki/Cascading_failure).

وهناك مشكلة ثانية أدق. فحتى حين لا يكون شيء بطيئًا، لا تستطيع خدمة الدفع إخبار المخزون بكم من الوقت لديه. فقد يبدأ المخزون إعادة محاولة بمهلة 5 ثوانٍ جديدة بينما لم يتبقَّ إلا 300 ms من الثانيتين الأصليتين. ولا يمكن لإعادة المحاولة أن تساعد، لكنها لا تزال تكلف.

## السياق والقوى المؤثرة

- **لا تعرف كل قفزة إلا مهلتها.** بلا معلومات إضافية، لا تستطيع خدمة معرفة إن كان مستدعيها سينتظر 50 ms أو 50 ثانية.
- **العمل المتروك مكلف.** الطلبات التي غادر مستدعوها لا تزال تستهلك الاتصالات، والمعالج، والأقفال، وخانات الطوابير.
- **تحتاج إعادات المحاولة ميزانية.** لا تستحق إعادة المحاولة القيام بها إلا إن تبقى وقت لنجاحها.
- **تختلف الساعات.** تنحرف ساعات الآلات وقد تتباعد بثوانٍ، فإرسال طابع زمني مطلق بين المضيفات خطِر.
- **تستغرق الشبكة والاصطفاف وقتًا.** الوقت المقضي في النقل أو الانتظار في طابور خادم يُحتسب على الميزانية، وإن لم تره الشيفرة المستقبِلة أبدًا.
- **بعض العمل ينبغي أن يعيش أطول من الطلب.** قد يعمل تسجيل التدقيق أو كتابة يجب أن تكتمل للاتساق عمدًا بعد الموعد النهائي للمستدعي.

## الحل

قرر الموعد النهائي مرة واحدة، عند الحافة، نقطةً مطلقة في الزمن: «يجب أن يُجاب هذا الطلب بحلول 12:00:01.500». واحمله عبر تنفيذ الطلب، عادةً في كائن سياق. وكلما أجرت الخدمة استدعاءً لاحقًا، ترسل الوقت المتبقي، ناقصًا احتياطيًا صغيرًا لمعالجتها اللاحقة، مع الطلب. وتحوّل الخدمة المستقبِلة ذلك الوقت المتبقي عائدًا إلى موعد نهائي مطلق على ساعتها، وتتكرر العملية.

وعند كل قفزة، تفعل الخدمة أيضًا ما يلي:

- **تفحص قبل بدء العمل.** إن كان الموعد النهائي قد مضى أصلًا، أو تبقى وقت أقل من أن يكون العمل مفيدًا، ترفض الطلب فورًا بخطأ «تجاوز الموعد النهائي».
- **تلغي عند الانتهاء.** حين يمضي الموعد النهائي، تُلغى الاستدعاءات والاستعلامات اللاحقة المعلقة، لا تُتجاهل فقط.
- **تستخدم الموعد النهائي حدًا أعلى لمهلها.** قد تكون [المهلة](../المهلة/) المحلية أقصر من الموعد النهائي المتبقي، لا أطول أبدًا.

المشاركون:

- **الحافة**: بوابة الواجهة البرمجية أو الخدمة الأولى، التي تختار الموعد النهائي الكلي من مهلة العميل أو افتراضي لكل نقطة نهاية.
- **الموعد النهائي**: وقت انتهاء مطلق، محمول في سياق بنطاق الطلب.
- **حامل التمرير**: حقل الترويسة أو البيانات الوصفية الذي يحمل الوقت المتبقي عبر الشبكة، مثل `grpc-timeout` في gRPC.
- **العميل اللاحق**: يغلّف الاستدعاءات الصادرة، ويشتق مهلة كل استدعاء من الموعد النهائي، ويرفق الحامل.
- **إشارة الإلغاء**: الآلية التي تقاطع العمل قيد التنفيذ حين يمضي الموعد النهائي.

يتجنب إرسال مدة نسبية (ميلي ثوانٍ متبقية) بدلًا من طابع زمني مطلق انحراف الساعات بين الآلات. وتفقد كل قفزة قليلًا من الدقة لأن وقت الشبكة لا يُطرح، فينحرف الموعد النهائي متأخرًا قليلًا مع كل قفزة، وهو خطأ في جانب عدم قطع العمل مبكرًا جدًا.

ويعطي كتاب SRE من Google الحساب بوضوح: إن اختار الخادم A موعدًا نهائيًا 30 ثانية وقضى 7 ثوانٍ قبل استدعاء الخادم B، يحصل الاستدعاء إلى B على موعد نهائي 23 ثانية، وهكذا نزولًا في الشجرة.

## البنية

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant GW as API gateway
    participant CO as Checkout
    participant INV as Inventory
    participant DB as Database
    App->>GW: POST /checkout (client timeout 2 s)
    Note over GW: deadline = now + 1900 ms
    GW->>CO: x-deadline-ms: 1880
    Note over CO: 200 ms of local work
    CO->>INV: x-deadline-ms: 1630 (keeps 50 ms reserve)
    INV->>DB: query with statement timeout 1600 ms
    Note over DB: slow; deadline passes
    INV--xDB: cancel query
    INV-->>CO: 504 deadline exceeded
    CO-->>GW: 504 deadline exceeded
    GW-->>App: 504 within 2 s
```

تحوّل البوابة مهلة العميل البالغة ثانيتين إلى موعد نهائي مطلق، محتفظة بـ100 ms احتياطيًا لعبئها. وترسل كل قفزة الوقت المتبقي، ناقصًا احتياطيها، إلى التالية. وحين تكون قاعدة البيانات بطيئة جدًا، يلغي المخزون الاستعلام لحظة مضي موعده النهائي، ويعود الخطأ صعودًا سريعًا. ولا شيء يواصل العمل بعد أن يستسلم التطبيق.

## مثال

تنفذ شيفرة TypeScript هذه المواعيد النهائية لخدمات Node.js التي تتخاطب عبر HTTP. ويعيش الموعد النهائي في `AsyncLocalStorage`، فتستطيع أي شيفرة تعمل داخل طلب إيجاده دون تمرير معامل عبر كل دالة.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

export const DEADLINE_HEADER = "x-deadline-ms";

export class DeadlineExceededError extends Error {
  constructor(public readonly stage: string) {
    super(`deadline exceeded before ${stage}`);
    this.name = "DeadlineExceededError";
  }
}

export class Deadline {
  private constructor(public readonly expiresAt: number) {}

  static after(ms: number): Deadline {
    return new Deadline(performance.now() + ms);
  }

  /** Parse a relative budget from a header, clamped to this service's own limit. */
  static fromHeader(value: string | undefined, defaultMs: number, maxMs: number): Deadline {
    const parsed = value === undefined ? Number.NaN : Number.parseInt(value, 10);
    const ms = Number.isFinite(parsed) && parsed >= 0 ? Math.min(parsed, maxMs) : defaultMs;
    return Deadline.after(ms);
  }

  remainingMs(): number {
    return Math.max(0, this.expiresAt - performance.now());
  }

  /** A tighter deadline for a downstream call, keeping a reserve for our own work afterward. */
  child(reserveMs: number, capMs = Number.POSITIVE_INFINITY): Deadline {
    return Deadline.after(Math.min(capMs, Math.max(0, this.remainingMs() - reserveMs)));
  }

  ensure(minUsefulMs: number, stage: string): void {
    if (this.remainingMs() < minUsefulMs) throw new DeadlineExceededError(stage);
  }

  signal(): AbortSignal {
    return AbortSignal.timeout(Math.ceil(this.remainingMs()));
  }

  toHeader(): string {
    return String(Math.floor(this.remainingMs()));
  }
}

const requestDeadline = new AsyncLocalStorage<Deadline>();

export function currentDeadline(): Deadline {
  return requestDeadline.getStore() ?? Deadline.after(5_000); // background work gets a default
}

export async function callService<T>(
  url: string,
  init: RequestInit & { reserveMs?: number; perCallCapMs?: number; minUsefulMs?: number } = {},
): Promise<T> {
  const { reserveMs = 20, perCallCapMs, minUsefulMs = 10, ...requestInit } = init;
  const deadline = currentDeadline().child(reserveMs, perCallCapMs);
  deadline.ensure(minUsefulMs, `call to ${new URL(url).host}`);

  const headers = new Headers(requestInit.headers);
  headers.set(DEADLINE_HEADER, deadline.toHeader());

  const response = await fetch(url, { ...requestInit, headers, signal: deadline.signal() });
  if (response.status === 504) throw new DeadlineExceededError(`response from ${url}`);
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return (await response.json()) as T;
}

export function withDeadline(
  handler: (req: IncomingMessage, res: ServerResponse) => Promise<void>,
  options: { defaultMs: number; maxMs: number },
) {
  return (req: IncomingMessage, res: ServerResponse) => {
    const header = req.headers[DEADLINE_HEADER];
    const deadline = Deadline.fromHeader(
      Array.isArray(header) ? header[0] : header,
      options.defaultMs,
      options.maxMs,
    );

    requestDeadline.run(deadline, async () => {
      try {
        deadline.ensure(1, "handler start"); // reject work that expired in a queue
        await handler(req, res);
      } catch (error) {
        const expired =
          error instanceof DeadlineExceededError ||
          (error instanceof DOMException && error.name === "TimeoutError");
        if (!res.headersSent) {
          res.writeHead(expired ? 504 : 500, { "content-type": "application/json" });
        }
        res.end(JSON.stringify({ error: expired ? "deadline_exceeded" : "internal" }));
      }
    });
  };
}
```

هذه خدمة دفع مبنية على تلك المساعدات. تفحص الموعد النهائي قبل كل مرحلة وتسقّف استدعاء التوصيات الاختياري، فلا يستطيع مُوصٍ بطيء أكل الميزانية اللازمة للمخزون والتسعير.

```typescript
interface Reservation { reservationId: string }
interface Quote { totalCents: number; currency: string }
interface Recommendation { sku: string }

const checkout = withDeadline(
  async (req, res) => {
    const cart = (await readJson(req)) as { cartId: string; items: { sku: string; qty: number }[] };

    const [reservation, quote] = await Promise.all([
      callService<Reservation>("http://inventory.internal/v1/reservations", {
        method: "POST",
        body: JSON.stringify(cart.items),
        headers: { "content-type": "application/json", "idempotency-key": cart.cartId },
      }),
      callService<Quote>(`http://pricing.internal/v1/quotes/${cart.cartId}`),
    ]);

    // Optional: at most 150 ms, and skipped entirely if time is short.
    let recommendations: Recommendation[] = [];
    if (currentDeadline().remainingMs() > 300) {
      recommendations = await callService<Recommendation[]>(
        `http://recommender.internal/v1/for-cart/${cart.cartId}`,
        { perCallCapMs: 150 },
      ).catch(() => []);
    }

    currentDeadline().ensure(5, "writing response");
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ reservation, quote, recommendations }));
  },
  { defaultMs: 2_000, maxMs: 10_000 },
);

createServer(checkout).listen(8080);

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
```

لاحظ خيارات التصميم. تقيّد الخدمة الميزانيات الواردة بـ`maxMs`، فلا يستطيع مستدعٍ أن يطلب منها حمل الموارد لساعة. ويحتفظ كل استدعاء صادر باحتياطي 20 ms حتى تستطيع خدمة الدفع تجميع خطأ أو استجابة وإرسالهما. وتلغي `AbortSignal.timeout` الـ`fetch` عند الموعد النهائي، ما يغلق الاتصال ويخبر الخدمة اللاحقة، إن كانت تراقب الانقطاعات، بأن عملها لم يعد مطلوبًا.

## متى تستخدمه

- أشجار الطلبات الممتدة عبر عدة خدمات، حيث لدى مستخدم أو مستدعٍ أعلى حد زمني صارم.
- الأنظمة التي سبّب فيها العمل المتروك، أو قد يسبب، حملًا زائدًا، خصوصًا حين يعيد المستخدمون المحاولة.
- الخدمات التي تصفّ الطلبات داخليًا؛ فالموعد النهائي يتيح لها التخلص من العمل البائت بدلًا من تقديمه متأخرًا.
- أطر RPC التي تدعم المواعيد النهائية أصلًا، مثل gRPC، حيث تمكين التمرير تهيئة في الغالب.
- أي مكان تعيد فيه المحاولة أو تحوّط، لأن تلك القرارات تحتاج معرفة كم من الوقت تبقى.

## متى لا تستخدمه

- المهام اللامتزامنة بلا مستدعٍ منتظر، مثل معالجة الدفعات الليلية أو مستهلكي الطوابير. فمهلة بسيطة لكل مهمة أنسب.
- العمل الذي يجب أن يكتمل بغض النظر عن المستدعي، مثل تثبيت دفعة فُوّضت أصلًا. افصله عن موعد الطلب النهائي عمدًا، ووثّق السبب.
- الاستدعاءات لأطراف ثالثة تتجاهل ترويساتك. لا تزال تستطيع اشتقاق مهلة عميلك من الموعد النهائي، لكن الجانب البعيد لن يتوقف عن العمل.
- عملية واحدة بلا استدعاءات لاحقة، حيث تغطي مهلة عادية كل شيء أصلًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يوقف العمل المهدر بمجرد أن يستسلم المستدعي | يجب أن تشارك كل خدمة، ومكتبة عميل، وطابور |
| يُبقي إعادات المحاولة والتحويطات ضمن ميزانية واقعية | المواعيد النهائية الضيقة جدًا تسبب إخفاقات زائفة عميقًا في المكدس |
| يخفق سريعًا حين يكون الوقت قصيرًا أصلًا، محررًا الموارد | يحتاج تنقيح «تجاوز الموعد النهائي» إلى تتبع لإيجاد أي قفزة استهلكت الوقت |
| يزيل الحاجة إلى تنسيق المهل عبر الفرق | يستطيع المستدعون غير الموثوقين إرسال ميزانيات ضخمة ما لم تقيّدها |
| يعطي الطوابير قاعدة واضحة للتخلص من الطلبات البائتة | لا تُطرح تأخيرات الشبكة والاصطفاف، فتنحرف الميزانيات متأخرة |

التوتر المحوري بين إنجاز العمل وهدره. الموعد النهائي الممرر عقد يقول «لن يستخدم أحد هذه الإجابة بعد الوقت T». واحترامه بصرامة يحرر الموارد أثناء حادثة، لكنه يعني أيضًا أن بعض الطلبات تخفق عند القفزة الأخيرة وكان يمكن أن تمر بالكاد. اختر موعد الحافة النهائي من سلوك العملاء الحقيقي (ما المهلة التي يستخدمها التطبيق فعلًا؟)، واحتفظ باحتياطيات صغيرة عند كل قفزة، وتتبّع أين تذهب الميزانية حتى تستطيع تمييز خدمة بطيئة من ميزانية شحيحة.

## ملاحظات التنفيذ

- **مرّر الوقت المتبقي، لا الطوابع الزمنية.** تتجنب المدد النسبية انحراف الساعات بين المضيفات. ويفعل gRPC ذلك بترويسة `grpc-timeout`، التي ترمّز قيمة ووحدة.
- **قيّد ما تتلقاه.** عامل الميزانية الواردة حدًا أعلى من مصدر غير موثوق، وسقّفها عند حدك الأقصى.
- **افحص عند مخرج الطابور.** الطلب الذي انتظر 3 ثوانٍ في طابور عمل بموعد نهائي ثانيتين ينبغي إسقاطه عند إخراجه، لا معالجته. وهذه صورة رخيصة فعالة من [التخلص من الحمل](../التخلص-من-الحمل/).
- **أعطِ إعادات المحاولة الميزانية المتبقية.** ينبغي أن تتوقف حلقة [إعادة المحاولة](../إعادة-المحاولة/) حين لا تستطيع المحاولة التالية الانتهاء قبل الموعد النهائي. والتحويطات كذلك: انظر [الطلبات المتحوّطة](../الطلبات-المتحوّطة/).
- **مرّر الإلغاء حتى النهاية.** في Node.js، مرّر الإشارة إلى `fetch` وإلى برامج تشغيل قواعد البيانات التي تقبلها. وفي Go، مرّر `context.Context` إلى كل استدعاء. فالموعد النهائي الذي لا يفحصه أحد زينة.
- **ميّز أخطاء الموعد النهائي من الإخفاقات.** «تجاوز الموعد النهائي» من استدعاء لاحق يعني عادةً أن المستدعي نفد وقته، لا أن الاعتمادية معطوبة. فكّر في عدم احتسابه في معدل إخفاق [قاطع الدائرة](../قاطع-الدائرة/)، أو احتسبه منفصلًا.
- **افصل عمدًا.** للعمل الذي يجب أن يعيش أطول من الطلب، ابدأه بموعد نهائي جديد واجعل ذلك مرئيًا في الشيفرة، لا عرَضيًا.
- **اربطه بالتزامن المنظم.** المواعيد النهائية والإلغاء شريكان طبيعيان لـ[التزامن المهيكل](../التزامن-المهيكل/)، حيث لا تستطيع المهام الفرعية العيش أطول من النطاق الذي بدأها.
- **اختبر بميزانية ضئيلة.** أرسل طلبات بـ`x-deadline-ms: 5` وتحقق من أن كل خدمة ترفض أو تلغي سريعًا وأن لا شيء يكتب في قاعدة البيانات بعد الموعد النهائي.

## استخدامات معروفة

- يتيح gRPC للعملاء تعيين موعد نهائي، ويرسل الوقت المتبقي في ترويسة `grpc-timeout`، وفي لغات مثل Go وJava يمرره تلقائيًا حين تمرر الخوادم السياق الوارد إلى الاستدعاءات الصادرة.
- تحمل حزمة `context` في Go المواعيد النهائية والإلغاء عبر سلاسل الاستدعاء؛ وتحترمها الحزمتان القياسيتان `net/http` و`database/sql`.
- يصف كتاب SRE من Google تمرير المواعيد النهائية ممارسةً قياسية لتجنب الإخفاقات المتتالية في أنظمة RPC لدى Google.
- يمرر Finagle، نظام RPC لدى Twitter، المواعيد النهائية عبر الخدمات في سياق طلبه.
- تستطيع Envoy والوكلاء الآخرون قراءة ترويسات المهلة وتعديلها، مثل `x-envoy-expected-rq-timeout-ms` في Envoy، التي تخبر الخدمات الأعلى كم سينتظر المستدعي.

## أنماط ذات صلة

- [المهلة](../المهلة/): تحد استدعاءً واحدًا محليًا؛ وينسّق تمرير الموعد النهائي المهل عبر شجرة الطلب كلها.
- [إعادة المحاولة](../إعادة-المحاولة/): ينبغي ألا تعمل إلا بينما يترك الموعد النهائي الممرر مجالًا لمحاولة أخرى.
- [الطلبات المتحوّطة](../الطلبات-المتحوّطة/): تحتاج الميزانية المتبقية لتقرير إن كان التحويط لا يزال يستطيع المساعدة.
- [الفشل السريع](../الفشل-السريع/): فحص الموعد النهائي قبل بدء العمل تطبيق مباشر للإخفاق السريع.
- [التخلص من الحمل](../التخلص-من-الحمل/): إسقاط الطلبات التي مضى موعدها النهائي وهي في الطابور صورة رخيصة من الإسقاط.
- [قاطع الدائرة](../قاطع-الدائرة/): ينبغي أن يعامل انتهاء الموعد النهائي بسبب المستدعي بشكل مختلف عن إخفاق الاعتمادية.
- [التزامن المهيكل](../التزامن-المهيكل/): يحدد نطاق المهام الفرعية وإلغائها بالطريقة نفسها التي تحدد بها المواعيد النهائية الوقت.

## المراجع وقراءات إضافية

- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 22، «Addressing Cascading Failures»، الأقسام عن المواعيد النهائية وتمريرها. <https://sre.google/sre-book/addressing-cascading-failures/>
- gRPC، دليل «Deadlines». <https://grpc.io/docs/guides/deadlines/>
- Gráinne Sheerin، «gRPC and Deadlines»، مدونة gRPC، 2018. <https://grpc.io/blog/deadlines/>
- gRPC، مواصفة بروتوكول «gRPC over HTTP2»، التي تعرّف ترويسة `grpc-timeout`. <https://github.com/grpc/grpc/blob/master/doc/PROTOCOL-HTTP2.md>
- Sameer Ajmani، «Go Concurrency Patterns: Context»، The Go Blog، 2014. <https://go.dev/blog/context>
- مكتبة Go القياسية، الحزمة `context`. <https://pkg.go.dev/context>
- MDN Web Docs، «AbortSignal: timeout() static method». <https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static>
- Marc Brooker، «Timeouts, retries, and backoff with jitter»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018، عن المهل ونقاط التكامل. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
