---
title: التسجيل الذاتي
slug: التسجيل-الذاتي
category: microservices
kind: pattern
summary: تسجّل كل نسخة خدمة نفسها لدى سجل الخدمات عند الإقلاع، وتُبقي تسجيلها حيًا بالنبضات، وتلغي تسجيلها عند الإغلاق.
aliases:
  - التسجيل الذاتي
  - نمط التسجيل الذاتي
  - Self Registration
  - Self-Registration
tags:
  - microservices
  - service-discovery
  - distributed-systems
  - lifecycle
related:
  - سجل-الخدمات
  - التسجيل-بطرف-ثالث
  - الاكتشاف-من-جانب-العميل
  - الاكتشاف-من-جانب-الخادم
  - نبضة-القلب
  - عقد-الإيجار
  - هيكل-الخدمات-المصغرة
  - مراقبة-نقطة-نهاية-الصحة
---
# التسجيل الذاتي

## ملخص

مع التسجيل الذاتي، تكون نسخة الخدمة مسؤولة عن مدخلها في [سجل الخدمات](../سجل-الخدمات/). حين تصبح جاهزة للخدمة، تسجّل اسمها وعنوانها؛ وأثناء عملها، تجدد ذلك التسجيل دوريًا؛ وحين تُغلق، تزيله. وإن ماتت النسخة دون أن تودّع، ينتهي التسجيل من تلقاء نفسه.

## أسماء أخرى

Self-Registration، أو نمط التسجيل الذاتي. ونظيره [التسجيل بطرف ثالث](../التسجيل-بطرف-ثالث/)، حيث يؤدي مسجِّل منفصل العمل.

## الغرض

إبقاء السجل دقيقًا بترك المكوّن الوحيد الذي يعرف أفضل من غيره متى تكون نسخة جاهزة، وسليمة، وعلى وشك التوقف (النسخة نفسها) يبلّغ تلك الحقائق مباشرة.

## المشكلة

تشغّل شركة لوجستيات خدمة التتبع لديها على أسطول آلات افتراضية تديره نصوصها الخاصة، بلا منسّق حاويات. وتجد الخدمات الأخرى نسخ التتبع عبر سجل Consul باستخدام [الاكتشاف من جانب العميل](../الاكتشاف-من-جانب-العميل/).

على أحد ما وضع كل نسخة تتبع جديدة في السجل. تستطيع نصوص النشر فعل ذلك، لكنها لا تعرف إلا أن عملية بدأت، لا أنها أنهت تحميل ذاكرة المسارات المؤقتة والاتصال بقاعدة بياناتها، وهو ما يستغرق نحو أربعين ثانية. والتسجيل مبكرًا جدًا يرسل الحركة إلى نسخة تُرجع أخطاءً. ولا تعرف النصوص أيضًا متى تنهار نسخة عند الساعة 3 صباحًا. فلا شيء في البنية التحتية يعرف دورة حياة النسخة الحقيقية، وليست للمنصة خطافات لمسجِّل. لكن النسخة نفسها تعرف بالضبط متى تكون جاهزة، ومتى تكون متدهورة، ومتى طُلب منها التوقف.

## السياق والقوى المؤثرة

- **النسخة تعرف حالتها أفضل من غيرها**: متى تكون جاهزة، ومتى تُغلق، وما إصدارها وقدراتها.
- **الانهيارات لا تعلن عن نفسها.** لا تستطيع النسخة الميتة إلغاء تسجيلها، فيجب أن تنتهي التسجيلات ما لم تُجدد.
- **قد لا تساعد المنصة.** قد لا تقدم الآلات الافتراضية العادية، أو الخوادم المادية، أو المجدولات الأقدم خطافًا للتسجيل بطرف ثالث.
- **الاقتران بالسجل.** تربط شيفرة التسجيل كل خدمة بالواجهة البرمجية لسجل محدد.
- **كل لغة تحتاجه.** إن كُتبت الخدمات بعدة لغات، تحتاج كلٌّ منها عميل تسجيل صحيحًا.
- **الإغلاق الرشيق مهم.** إلغاء التسجيل قبل التوقف يتجنب إرسال الحركة إلى نسخة راحلة.

## الحل

ابنِ التسجيل في دورة حياة الخدمة، عادةً عبر مكتبة مشتركة أو [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/):

1. **عند الجاهزية**: بعد أن تنهي النسخة البدء (الاتصالات مفتوحة، والذاكرات المؤقتة مسخّنة، والترحيلات مفحوصة)، سجّل لدى السجل. وأدرج معرّف نسخة فريدًا، واسم الخدمة، والعنوان، والمنفذ، وبيانات وصفية مثل الإصدار والمنطقة.
2. **أثناء العمل**: جدد التسجيل على مؤقت، [نبضة القلب](../نبضة-القلب/) يمد [عقد الإيجار](../عقد-الإيجار/) محدود الوقت. أو بديلًا، سجّل عنوان فحص صحة يفحصه السجل. وإن وجد تجديد أن السجل لم يعد يعرف النسخة (مثلًا بعد إعادة تشغيل السجل)، سجّل مجددًا.
3. **عند الإغلاق**: حين تتلقى النسخة إشارة إنهاء، ألغِ التسجيل أولًا، وانتظر قليلًا حتى يرى المستهلكون التغيير، وأنهِ الطلبات الجارية، ثم اخرج.
4. **عند الانهيار**: لا تفعل شيئًا، لأنه لا شيء يمكن فعله. ينتهي الإيجار ويزيل السجل المدخل.

المشاركون:

- **نسخة الخدمة**: تشغّل منطق التسجيل جزءًا من دورة حياتها.
- **عميل التسجيل**: المكتبة التي تستدعي الواجهة البرمجية للسجل وتشغّل مؤقت النبض.
- **سجل الخدمات**: يخزّن التسجيلات وينهي التي لا تُجدد.
- **المستهلكون**: عملاء أو موجّهات تقرأ السجل.

يجيب التسجيل الذاتي عن «من يكتب إلى السجل؟». ولا يقول شيئًا عمن يقرؤه، فيتجمع مع [الاكتشاف من جانب العميل](../الاكتشاف-من-جانب-العميل/) أو [الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/).

## البنية

```mermaid
stateDiagram-v2
    [*] --> Starting
    Starting --> Registered: ready, register(ttl)
    Registered --> Registered: heartbeat renews lease
    Registered --> Draining: SIGTERM, deregister
    Draining --> [*]: in-flight requests done
    Registered --> Expired: crash, heartbeats stop
    Expired --> [*]: registry removes entry after TTL
```

النسخة غير مرئية أثناء البدء، ومرئية فقط حين تصبح جاهزة، وتُبقيها النبضات مرئية، وتُزال إما صراحة أثناء إغلاق رشيق أو ضمنيًا حين ينفد إيجارها بعد انهيار.

## مثال

يسجّل هذا المثال نسخة خدمة تتبع لدى الواجهة البرمجية HTTP لوكيل HashiCorp Consul، باستخدام فحص [مدة صلاحية](https://en.wikipedia.org/wiki/Time_to_live) (TTL) تجتازه النسخة على مؤقت. ولا يسجّل إلا بعد انتهاء عمل الإقلاع، ويعيد التسجيل إن نسيه Consul، ويلغي التسجيل قبل التصريف عند `SIGTERM`.

```typescript
import { createServer } from "node:http";
import { hostname } from "node:os";

interface Registration {
  serviceName: string;
  instanceId: string;
  address: string;
  port: number;
  tags: string[];
  meta: Record<string, string>;
}

export class ConsulSelfRegistration {
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly reg: Registration,
    private readonly consulUrl = "http://127.0.0.1:8500",
    private readonly ttlSeconds = 15,
  ) {}

  private async put(path: string, body?: unknown): Promise<Response> {
    return fetch(this.consulUrl + path, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(2_000),
    });
  }

  private async register(): Promise<void> {
    const res = await this.put("/v1/agent/service/register", {
      ID: this.reg.instanceId,
      Name: this.reg.serviceName,
      Address: this.reg.address,
      Port: this.reg.port,
      Tags: this.reg.tags,
      Meta: this.reg.meta,
      Check: {
        TTL: `${this.ttlSeconds}s`,
        DeregisterCriticalServiceAfter: "1m", // clean up after a crash
      },
    });
    if (!res.ok) throw new Error(`Consul registration failed: ${res.status}`);
    await this.heartbeat();
  }

  private async heartbeat(): Promise<void> {
    const res = await this.put(`/v1/agent/check/pass/service:${encodeURIComponent(this.reg.instanceId)}`);
    if (res.status === 404 || res.status === 500) {
      // Consul no longer knows this check, for example after an agent restart.
      await this.register();
    }
  }

  async start(): Promise<void> {
    await this.register();
    const intervalMs = (this.ttlSeconds * 1000) / 3; // renew well before the TTL runs out
    this.timer = setInterval(() => {
      this.heartbeat().catch((err) => console.warn("heartbeat failed", err));
    }, intervalMs);
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.put(`/v1/agent/service/deregister/${encodeURIComponent(this.reg.instanceId)}`).catch(() => {
      // If this fails, the TTL check and DeregisterCriticalServiceAfter clean up.
    });
  }
}

// Usage: the Tracking service
declare function loadRouteCache(): Promise<void>;
declare function handleRequest(req: import("node:http").IncomingMessage, res: import("node:http").ServerResponse): void;

const port = Number(process.env.PORT ?? 8080);
const server = createServer(handleRequest);

await loadRouteCache(); // slow startup work happens before registration
await new Promise<void>((resolve) => server.listen(port, resolve));

const registration = new ConsulSelfRegistration({
  serviceName: "tracking",
  instanceId: `tracking-${hostname()}-${port}`,
  address: process.env.HOST_IP ?? "127.0.0.1",
  port,
  tags: ["http"],
  meta: { version: process.env.APP_VERSION ?? "dev", zone: process.env.ZONE ?? "eu-west-1a" },
});
await registration.start();
console.log("tracking registered and serving");

process.once("SIGTERM", async () => {
  await registration.stop(); // 1. stop new traffic
  await new Promise((r) => setTimeout(r, 5_000)); // 2. let consumers' caches catch up
  server.close(() => process.exit(0)); // 3. finish in-flight requests, then exit
});
```

يحمل ترتيب العمليات معظم القيمة. التسجيل بعد `loadRouteCache` يعني أن المستهلكين لا يرون أبدًا نسخة نصف مبدوءة. وإلغاء التسجيل قبل `server.close` يعني أن المستهلكين يتوقفون عن اختيار هذه النسخة بينما لا تزال تستطيع الإجابة عن الطلبات التي في طريقها أصلًا. ويغطي فحص مدة الصلاحية زائد `DeregisterCriticalServiceAfter` الحالة التي لا تستطيع الشيفرة معالجتها: الانهيار.

## متى تستخدمه

- حين لا تقدم منصة النشر مسجِّلًا أو خطافًا، مثل الآلات الافتراضية العادية، أو الخوادم المادية، أو مجدول مخصص.
- حين تعتمد جاهزية النسخة على حالة داخلية لا يستطيع مسجِّل خارجي رصدها جيدًا.
- حين يكون لديك [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/) أو إطار يوفر التسجيل أصلًا، مثل Spring Cloud مع Eureka أو Consul، فتكون التكلفة لكل خدمة بضعة أسطر تهيئة.
- حين تُكتب الخدمات بلغة أو اثنتين، فيكون صون مكتبة التسجيل قابلًا للإدارة.
- حين تريد النسخ نشر بيانات وصفية غنية تصف نفسها (إصدار الواجهة البرمجية، والميزات المدعومة، ونطاقات الشظايا).

## متى لا تستخدمه

- حين تعرف منصتك أصلًا أين تعمل النسخ وتسجلها لك، كما يفعل Kubernetes بنقاط نهاية Service أو مزوّد سحابي بمجموعات أهداف موازن الحمل. استخدم [التسجيل بطرف ثالث](../التسجيل-بطرف-ثالث/) وأبقِ الخدمات محايدة تجاه السجل.
- حين تُكتب الخدمات بلغات كثيرة، أو تتضمن برمجيات مورّدين لا تستطيع تعديلها.
- حين تريد تبديل تقنية السجل لاحقًا دون لمس كل خدمة.
- حين تشغّل [شبكة الخدمات](../شبكة-الخدمات/) يكتشف مستوى تحكمها الأعباء من المنصة أصلًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تسجّل النسخة بالضبط حين تكون جاهزة وتلغي التسجيل بالضبط حين تتوقف | كل خدمة مقترنة بالواجهة البرمجية للسجل ومكتبة عميله |
| لا مكوّن مسجِّل إضافي للنشر والتشغيل | يجب تنفيذ منطق التسجيل بكل لغة تستخدمها |
| تستطيع النسخ نشر بيانات وصفية مفصلة عن نفسها | قد تواصل نسخة معيبة النبض وهي عاجزة عن خدمة الطلبات الحقيقية |
| يعمل على منصات بلا دعم للاكتشاف | تترك الانهيارات مدخلات بائتة حتى ينتهي الإيجار |

التوتر المحوري المعرفة مقابل الاقتران. تعرف النسخة دورة حياتها بدقة، ما يجعل تسجيلاتها دقيقة في اللحظات المهمة: الإقلاع والإغلاق الرشيق. لكن تلك المعرفة تأتي بثمن ربط كل خدمة ببنية السجل التحتية، وهي بالضبط نوع الشواغل التي تعالجها المنصات الآن خارج التطبيق. وعلى منسّق حديث، يعطيك التسجيل بطرف ثالث مع فحوص الجاهزية معظم الدقة بلا اقتران.

## ملاحظات التنفيذ

- **سجّل عند الجاهزية، لا عند بدء العملية.** اربط التسجيل بالنقطة التي تستطيع فيها الخدمة الخدمة فعلًا.
- **انبض من مسار يعكس الصحة.** المؤقت الذي يعمل بينما مجمّع قاعدة البيانات مستنفد يبلّغ عن نسخة سليمة تخفق في كل طلب؛ ابنِ النبض على فحص جاهزية حقيقي، أو دع السجل يفحص [نقطة نهاية صحة](../مراقبة-نقطة-نهاية-الصحة/) بدلًا من ذلك.
- **استخدم معرّف نسخة مستقرًا وفريدًا** حتى تستبدل إعادة التسجيل بعد إعادة تشغيل السجل المدخل القديم بدلًا من تكراره.
- **أعد التسجيل حين تُرفض التجديدات.** تفقد السجلات حالتها بعد إعادات التشغيل أو التحويلات؛ عامل «نسخة غير معروفة» إشارة للتسجيل مجددًا.
- **عالج إشارات الإنهاء.** ألغِ التسجيل، وانتظر نحو فاصل تحديث واحد لذاكرة المستهلك المؤقتة، وصرّف، ثم اخرج. ترسل منصات الحاويات `SIGTERM` وتنتظر فترة سماح قبل `SIGKILL`.
- **سجّل العنوان الصحيح.** خلف NAT (Network Address Translation) أو في الحاويات، قد لا يكون العنوان الذي تراه العملية هو الذي يستطيع المستهلكون بلوغه؛ مرّره من البيئة.
- **الاختبار.** اقتل العملية بـ`SIGKILL` في اختبار تكامل وتأكد من أن المدخل يختفي خلال مدة الصلاحية؛ وأعد تشغيل السجل وتأكد من أن النسخة تعود.

## استخدامات معروفة

يسجّل عملاء Netflix Eureka أنفسهم عند الإقلاع ويجددون إيجاراتهم كل 30 ثانية افتراضيًا؛ ويجعل Spring Cloud Netflix هذا تلقائيًا لتطبيقات Spring Boot. ويسجّل Spring Cloud Consul التطبيقات لدى Consul عند الإقلاع ويلغي تسجيلها عند الإغلاق. وتستخدم الأنظمة القائمة على Apache ZooKeeper كثيرًا العقد المؤقتة، التي تنشئها العملية لنفسها وتختفي حين تنتهي جلستها، آليةَ تسجيل ذاتي.

## أنماط ذات صلة

- [سجل الخدمات](../سجل-الخدمات/): حيث تُخزن التسجيلات.
- [التسجيل بطرف ثالث](../التسجيل-بطرف-ثالث/): البديل، حيث يراقب مسجِّل منفصل المنصة ويسجل النسخ.
- [الاكتشاف من جانب العميل](../الاكتشاف-من-جانب-العميل/) و[الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/): جانب القراءة من الاكتشاف؛ وأيٌّ منهما يعمل مع التسجيل الذاتي.
- [نبضة القلب](../نبضة-القلب/) و[عقد الإيجار](../عقد-الإيجار/): آلية الحيوية التي تزيل النسخ المنهارة.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): بديل للنبضات أو مكمل لها، حيث يفحص السجل النسخة.
- [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/): الموطن الطبيعي لشيفرة التسجيل المشتركة بين الخدمات.

## المراجع وقراءات إضافية

- Chris Richardson، *Microservices Patterns: With Examples in Java*، Manning، 2018، الفصل 3. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Self Registration»، microservices.io. <https://microservices.io/patterns/self-registration.html>
- Chris Richardson، «Pattern: 3rd Party Registration»، microservices.io. <https://microservices.io/patterns/3rd-party-registration.html>
- HashiCorp، توثيق الواجهة البرمجية لـConsul، «Service - Agent HTTP API». <https://developer.hashicorp.com/consul/api-docs/agent/service>
- Netflix، مشروع Eureka وويكيه. <https://github.com/Netflix/eureka>
- التوثيق المرجعي لـSpring Cloud Netflix. <https://docs.spring.io/spring-cloud-netflix/reference/spring-cloud-netflix.html>
- توثيق Kubernetes، «Pod Lifecycle»، عن الإنهاء وفترات السماح. <https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/>
- Patrick Hunt وMahadev Konar وFlavio P. Junqueira وBenjamin Reed، «ZooKeeper: Wait-free coordination for Internet-scale systems»، USENIX ATC 2010.
- ويكيبيديا، «Service discovery». <https://en.wikipedia.org/wiki/Service_discovery>
