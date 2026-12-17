---
title: الوكيل الذكي
slug: الوكيل-الذكي
category: enterprise-integration
kind: pattern
summary: اعترض رسائل الطلب إلى خدمة طلب ورد، واستبدل عنوان رد الطالب بعنوانك، ومرّر كل رد عائدًا إلى حيث كان مقصودًا، حتى تستطيع رصد التبادل أو تعديله.
aliases:
  - الوكيل الذكي
  - Smart Proxy
tags:
  - messaging
  - system-management
  - request-reply
  - observability
related:
  - الطلب-والرد
  - عنوان-الرد
  - معرّف-الارتباط
  - التنصت-على-السلك
  - التحويلة
  - الوكيل
  - مخزن-الرسائل
  - ناقل-التحكم
---
# الوكيل الذكي

## ملخص

يقع الوكيل الذكي أمام خدمة مراسلة تجيب عن الطلبات على أي قناة يسميها الطالب. يسجّل [عنوان الرد](../عنوان-الرد/) كل طلب، ويستبدله بقناة رد يملكها الوكيل، وحين يعود الرد، يمرره إلى العنوان الأصلي. ولأن الوكيل يرى نصفي كل تبادل، يستطيع قياس أزمنة الاستجابة، وعدّ الإخفاقات، وتسجيل الأزواج، أو إثراء الردود، كل ذلك دون تغيير الطالب أو الخدمة.

## الغرض

تتبع حركة الطلب والرد لخدمة ترسل الردود إلى عنوان رد يقدّمه الطالب، أو قياسها، أو تعديلها، وهو ما لا يستطيع تنصت بسيط على قناة خرج ثابتة رؤيته.

## المشكلة

افترض أن شركة لوجستيات تشغّل خدمة أسعار شحن على وسيط رسائلها. ترسل المستودعات، والمتجر الإلكتروني، وتطبيق مركز الاتصال كلها رسائل `RateRequest` إلى طابور `rates.requests`. واتباعًا لنمط [الطلب والرد](../الطلب-والرد/)، يضمّن كل طالب ترويسة reply-to تسمّي طابوره الخاص، وتنشر خدمة الأسعار كل إجابة هناك.

لدى فريق العمليات اتفاقية مستوى خدمة لمراقبتها: 95 بالمئة من عروض الأسعار خلال 500 ملّي ثانية. ولفحصها، يحتاجون الزمن بين كل طلب ورده. يرى [التنصت على السلك](../التنصت-على-السلك/) على طابور الطلبات الطلبات. لكن أين يتنصتون على الردود؟ لا توجد قناة رد واحدة. لكل طالب قناته، وبعضها طوابير مؤقتة لا توجد إلا طوال عمر اتصال، ويظهر طالبون جدد دون أن يخبر أحد العمليات. والتنصت عليها كلها مستحيل، وتغيير خدمة الأسعار لنشر بيانات التوقيت أيضًا يعني مس خدمة يملكها فريق آخر لشاغل تشغيلي بحت.

وتحجب البنية نفسها أشياء مفيدة أخرى: تسجيل أزواج طلب ورد كاملة للتصحيح، أو إضافة ذاكرة مؤقتة أمام خدمة مكلفة، أو ختم كل رد بترويسة إصدار. ويحتاج كلٌّ منها مكوّنًا يرى الطلب والرد المطابق معًا.

## السياق والقوى المؤثرة

- **الردود مبعثرة.** يتيح نمط [عنوان الرد](../عنوان-الرد/) لكل طالب اختيار قناة رده، وهذا جيد للطالبين وسيئ لأي أحد يريد رؤية مركزية.
- **ينبغي ألا تتغير الخدمة وعملاؤها.** التجهيز حاجة تشغيلية؛ ولا ينبغي أن يتطلب تغييرات شيفرة في كل طرف.
- **الارتباط مطلوب.** لمطابقة رد بطلبه، تحتاج [معرّف الارتباط](../معرّف-الارتباط/) ثابتًا يُحمل عبر الخدمة.
- **يضيف الوكيل قفزة.** يعبر كل طلب ورد الآن مكوّنًا إضافيًا، ما يكلّف تأخيرًا ويضيف نقطة إخفاق.
- **يجب أن تعيش الحالة في مكان ما.** بين الطلب والرد، يجب أن يتذكر الوكيل عنوان الرد الأصلي. وتلك الذاكرة قد تضيع، وقد تنمو بلا حد، وتعقّد التوسيع.

## الحل

أدرج وكيلًا ذكيًا بين الطالبين والخدمة. يواصل الطالبون الإرسال إلى قناة الطلبات المنطقية نفسها، لكن الوكيل يستهلكها. ولكل طلب، يقوم الوكيل بما يلي:

1. يخزّن عنوان الرد الأصلي (وأي بيانات يحتاجها، مثل طابع زمني) مفهرسًا بمعرّف ارتباط الرسالة.
2. يستبدل عنوان الرد بقناة رد الوكيل الخاصة.
3. يمرر الطلب إلى قناة الدخل الحقيقية للخدمة.

ترد الخدمة، كالمعتاد، إلى العنوان في الرسالة، وهو الآن قناة رد الوكيل. ولكل رد، يبحث الوكيل عن الإدخال المخزن بمعرّف الارتباط، ويؤدي عمله (يسجّل التأخير، أو يسجّل الزوج، أو يحوّل الرد)، ويمرر الرد إلى عنوان الرد الأصلي.

المشاركون:

- **الطالبون.** دون تغيير. يرسلون طلبات بعنوان رد وينتظرون الردود هناك.
- **الوكيل الذكي.** يملك جانب الطلبات الداخل، وقناة رد خاصة، وجدولًا من التبادلات المعلقة.
- **الخدمة.** دون تغيير. تحترم أي عنوان رد تتلقاه وتنسخ معرّف الارتباط إلى الردود.
- **جدول التبادلات المعلقة.** يربط معرّف الارتباط بعنوان الرد الأصلي والبيانات الوصفية، بحد زمني.
- **مصرف القياس.** حيثما يبلّغ الوكيل: المقاييس، أو [مخزن الرسائل](../مخزن-الرسائل/)، أو [ناقل التحكم](../ناقل-التحكم/).

لا تخلط هذا بـ[الوكيل](../الوكيل/) الكائني لدى عصابة الأربعة. كلاهما ينوب عن شيء ويمرر الاستدعاءات، ومتغير «المرجع الذكي» من وكيل GoF يضيف مسك دفاتر بالروح نفسها. والفرق أن الوكيل الذكي يعمل على رسائل لا تزامنية ويجب أن يحل مشكلة إعادة الردود إلى وجهة أعاد كتابتها. و[السفير](../السفير/) وكيل على مستوى النشر خارج العملية للاستدعاءات الشبكية الصادرة؛ يؤدي دورًا مشابهًا للبروتوكولات المتزامنة، حيث يعود الرد على الاتصال نفسه ولا توجد مشكلة العنوان.

## البنية

```mermaid
sequenceDiagram
    participant W as Warehouse (requestor)
    participant P as Smart proxy
    participant S as Rate service
    W->>P: RateRequest (reply-to: warehouse.replies, corr: 81)
    Note over P: store 81 -> warehouse.replies, t0
    P->>S: RateRequest (reply-to: proxy.replies, corr: 81)
    S->>P: RateQuote (corr: 81) on proxy.replies
    Note over P: look up 81, record t1 - t0
    P->>W: RateQuote (corr: 81) on warehouse.replies
```

يعنون الطالب القناة نفسها التي كان يعنونها دائمًا؛ وكل ما فعلته العمليات توجيه تلك القناة إلى الوكيل بدلًا من الخدمة. ولا يعيد الوكيل كتابة إلا عنوان الرد، وتجيب الخدمة الوكيل، ويستعيد الوكيل الوجهة الأصلية. ويُحذف الإدخال المعلق حالما يُمرَّر الرد، أو تنتهي صلاحيته إن لم يصل رد في الوقت.

## مثال

يُجرّد عميل الوسيط واجهةً دنيا. ويحتفظ الوكيل بالتبادلات المعلقة في الذاكرة بموعد نهائي، ويبلّغ التأخير وانتهاءات المهل، ويمرر الردود.

```typescript
export interface Message<T = unknown> {
  messageId: string;
  correlationId: string;
  replyTo?: string;
  headers: Record<string, string>;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  subscribe(channel: string, handler: (message: Message) => Promise<void>): void;
}

export interface ProxyMetrics {
  recordLatency(service: string, ms: number): void;
  recordTimeout(service: string): void;
  recordOrphanReply(service: string): void;
}

interface PendingExchange {
  originalReplyTo: string;
  sentAt: number;
  timer: ReturnType<typeof setTimeout>;
}

export interface SmartProxyOptions {
  serviceName: string;
  inboundChannel: string;  // where requestors send
  serviceChannel: string;  // the real service input
  proxyReplyChannel: string;
  replyTimeoutMs: number;
  now?: () => number;
}

export class SmartProxy {
  private readonly pending = new Map<string, PendingExchange>();
  private readonly now: () => number;

  constructor(
    private readonly broker: Broker,
    private readonly metrics: ProxyMetrics,
    private readonly options: SmartProxyOptions,
  ) {
    this.now = options.now ?? Date.now;
  }

  start(): void {
    this.broker.subscribe(this.options.inboundChannel, (m) => this.onRequest(m));
    this.broker.subscribe(this.options.proxyReplyChannel, (m) => this.onReply(m));
  }

  private async onRequest(request: Message): Promise<void> {
    if (!request.replyTo) {
      // One-way message: nothing to correlate, pass it through.
      await this.broker.send(this.options.serviceChannel, request);
      return;
    }
    if (this.pending.has(request.correlationId)) {
      // A redelivered request: keep the original timing, forward again.
      await this.broker.send(this.options.serviceChannel, {
        ...request,
        replyTo: this.options.proxyReplyChannel,
      });
      return;
    }

    const timer = setTimeout(() => {
      if (this.pending.delete(request.correlationId)) {
        this.metrics.recordTimeout(this.options.serviceName);
      }
    }, this.options.replyTimeoutMs);

    this.pending.set(request.correlationId, {
      originalReplyTo: request.replyTo,
      sentAt: this.now(),
      timer,
    });

    try {
      await this.broker.send(this.options.serviceChannel, {
        ...request,
        replyTo: this.options.proxyReplyChannel,
      });
    } catch (error) {
      clearTimeout(timer);
      this.pending.delete(request.correlationId);
      throw error; // let the broker redeliver the original request
    }
  }

  private async onReply(reply: Message): Promise<void> {
    const exchange = this.pending.get(reply.correlationId);
    if (!exchange) {
      // Late reply after timeout, or a reply from before a proxy restart.
      this.metrics.recordOrphanReply(this.options.serviceName);
      return;
    }

    this.metrics.recordLatency(this.options.serviceName, this.now() - exchange.sentAt);
    await this.broker.send(exchange.originalReplyTo, {
      ...reply,
      replyTo: undefined,
      headers: { ...reply.headers, "x-proxied-by": "rates-smart-proxy" },
    });

    clearTimeout(exchange.timer);
    this.pending.delete(reply.correlationId);
  }

  get inFlight(): number {
    return this.pending.size;
  }
}
```

توصيله مسألة تهيئة. توجّه العمليات `rates.requests` إلى الوكيل وتنقل الخدمة إلى طابور دخل جديد.

```typescript
declare const broker: Broker;

const latencies: number[] = [];

const proxy = new SmartProxy(
  broker,
  {
    recordLatency: (_service, ms) => latencies.push(ms),
    recordTimeout: (service) => console.warn(`${service}: reply timed out`),
    recordOrphanReply: (service) => console.warn(`${service}: reply with no pending request`),
  },
  {
    serviceName: "shipping-rates",
    inboundChannel: "rates.requests",
    serviceChannel: "rates.service.in",
    proxyReplyChannel: "rates.proxy.replies",
    replyTimeoutMs: 5_000,
  },
);
proxy.start();

function p95(samples: number[]): number {
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] ?? 0;
}

setInterval(() => {
  console.info(`shipping-rates p95=${p95(latencies)}ms inFlight=${proxy.inFlight}`);
  latencies.length = 0;
}, 60_000);
```

تفصيلان يستحقان الانتباه. يُنشأ الإدخال المعلق قبل تمرير الطلب، فلا يستطيع رد سريع جدًا الوصول قبل أن يعرف الوكيل أن يتوقعه. والردود بلا إدخال معلق تُعدّ، لا تُسقط بصمت: فعدد يتامى متصاعد كثيرًا ما يكون أول علامة على أن المهلة قصيرة جدًا أو أن الوكيل أُعيد تشغيله.

## متى تستخدمه

- حين تحتاج مقاييس [زمن الاستجابة](https://en.wikipedia.org/wiki/Response_time_(technology)) أو معدل الأخطاء لخدمة مراسلة تذهب ردودها إلى قنوات يختارها الطالبون.
- حين تريد تسجيل أزواج طلب ورد كاملة للتصحيح أو التدقيق دون تغيير الطالبين أو الخدمة.
- حين تريد إضافة سلوك شامل إلى الردود، مثل التخزين المؤقت، أو ختم الترويسات، أو تكييف الصيغة، في مكان واحد.
- حين تتحقق من [جودة خدمة](https://en.wikipedia.org/wiki/Quality_of_service) طرف ثالث مقابل عقد.
- حين تملك فرق مختلفة الخدمة وطالبيها، وينبغي ألا يحمل أيٌّ منهما تجهيزًا تشغيليًا.

## متى لا تستخدمه

- حين تنشر الخدمة كل الردود إلى قناة ثابتة واحدة. فـ[التنصت على السلك](../التنصت-على-السلك/) على قناتي الطلب والرد أبسط.
- حين يكون التبادل HTTP متزامنًا أو RPC (استدعاء إجراء بعيد). فاستخدم برمجيات وسيطة، أو شبكة خدمات، أو [السفير](../السفير/)؛ فالرد يعود أصلًا على الاتصال نفسه.
- حين لا تنشر الخدمة معرّفات الارتباط. فأصلح ذلك أولًا، وإلا لا يستطيع الوكيل مطابقة الرسائل.
- حين يغطي التتبع الموزع المسار مسبقًا ويعطيك التأخير الذي تحتاجه.
- حين تكون ميزانيات التأخير ضيقة جدًا لدرجة أن قفزة وسيط إضافية في كل اتجاه غير مقبولة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يرى نصفي كل تبادل دون تغيير الطالبين أو الخدمة | يضيف قفزتي وسيط وتأخيرهما |
| يركّز القياس ومعالجة الردود الشاملة | مكوّن جديد ذو حالة قد يخفق ويُضيّع الإدخالات المعلقة |
| يعمل مع طالبين يستخدمون طوابير رد مؤقتة أو خاصة | يحتاج التوسيع حالة مشتركة أو ألفة لقناة الرد |
| يكشف الردود البطيئة والضائعة عبر المهل | تحتاج الردود المتأخرة بعد المهلة سياسة: مرّر، أو أسقط، أو أرسل إلى الرسائل الميتة |
| يمكن إدراجه وإزالته عبر التهيئة | يعتمد على معرّفات ارتباط صحيحة من طرف إلى طرف |

التوتر المحوري بين الرؤية والبساطة. الوكيل الذكي الطريقة الوحيدة لرؤية أزواج الطلب والرد حين تكون الردود مبعثرة، لكنه يضع مكوّنًا ذا حالة في المسار الحرج لكل طلب. أبقِ ذلك المكوّن صغيرًا. فالوكيل الذي لا يفعل إلا القياس والتمرير سهل الثقة به؛ والذي ينمّي منطق تخزين مؤقت، وتوجيه، وتحويل يصبح خدمة بحد ذاته، وينبغي حينها تصميمه كذلك.

## ملاحظات التنفيذ

- **قرّر ما يحدث عند إعادة تشغيل الوكيل.** تضيع الحالة المعلقة في الذاكرة. فإما أن تقبل دفقة من الردود اليتيمة (وتقرر هل تمررها مع ذلك بحمل عنوان الرد الأصلي في ترويسة)، أو تحتفظ بالإدخالات المعلقة في مخزن مشترك.
- **حمل العنوان في الرسالة.** يضع متغير عديم الحالة عنوان الرد الأصلي في ترويسة مخصصة على الطلب الممرَّر. ولا يعمل إلا إن نسخت الخدمة الترويسات إلى الردود، وكثير منها لا يفعل.
- **التوسيع.** مع عدة نسخ وكيل، إما أن تستخدم جدولًا معلقًا مشتركًا أو تعطي كل نسخة قناة ردها حتى تعود الردود إلى النسخة التي تحمل الحالة.
- **الردود المتأخرة.** تمرير رد بعد أن استسلم الطالب قد يسبب ارتباكًا، فترسل فرق كثيرة الردود المتأخرة إلى [قناة الرسائل الميتة](../قناة-الرسائل-الميتة/) بدلًا من ذلك.
- **استخدمه مع تحويلة.** اجمع الوكيل مع [التحويلة](../التحويلة/) حتى تستطيع العمليات تشغيل التجهيز وإطفاءه عبر [ناقل التحكم](../ناقل-التحكم/).
- **الاختبار.** احقن الساعة، وحاكِ ردًا يصل قبل أن تُحل `send`، وردًا بعد المهلة، وطلبًا معاد تسليمه بمعرّف الارتباط نفسه.

## استخدامات معروفة

- في *Enterprise Integration Patterns*، تجهّز دراسة حالة إدارة الأنظمة وسيط القروض بوكيل ذكي يخزّن عنوان رد كل عميل، ويرسل الردود إلى قناة ثابتة، ويربطها لقياس أزمنة الاستجابة.
- توفر Apache Camel، وSpring Integration، وأطر التكامل المشابهة اللبنات (تبادلات الطلب والرد، وترويسات reply-to، والارتباط) التي تجمع منها الفرق وكلاء أذكياء؛ ولا يقدّم أيٌّ منها ميزة منتج مخصصة، فعاملها لبنات لا تنفيذات جاهزة.

## أنماط ذات صلة

- [الطلب والرد](../الطلب-والرد/): التبادل الذي يجهّزه الوكيل الذكي.
- [عنوان الرد](../عنوان-الرد/): الترويسة التي يعيد الوكيل كتابتها واستعادتها.
- [معرّف الارتباط](../معرّف-الارتباط/): كيف يطابق الوكيل ردًا بطلبه.
- [التنصت على السلك](../التنصت-على-السلك/): الخيار الأبسط عديم الحالة حين تستخدم الردود قناة ثابتة.
- [التحويلة](../التحويلة/): توجّه الحركة عبر الوكيل فقط حين تريد.
- [الوكيل](../الوكيل/): السلف الكائني، للاستدعاءات داخل العملية.
- [السفير](../السفير/): الوكيل خارج العملية للاستدعاءات الشبكية المتزامنة.
- [مخزن الرسائل](../مخزن-الرسائل/): مصرف طبيعي لأزواج الطلب والرد التي يرصدها الوكيل.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Smart Proxy»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SmartProxy.html>
- Gregor Hohpe وBobby Woolf، «Loan Broker System Management»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementExample.html>
- Gregor Hohpe وBobby Woolf، «Return Address»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ReturnAddress.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمط الوكيل ومتغير المرجع الذكي.
- Microsoft، «Ambassador pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 6، «Monitoring Distributed Systems». <https://sre.google/sre-book/monitoring-distributed-systems/>
- ويكيبيديا، «Proxy server». <https://en.wikipedia.org/wiki/Proxy_server>
