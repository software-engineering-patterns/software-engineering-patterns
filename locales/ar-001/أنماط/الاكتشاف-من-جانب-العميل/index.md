---
title: الاكتشاف من جانب العميل
slug: الاكتشاف-من-جانب-العميل
category: microservices
kind: pattern
summary: تستعلم الخدمة المستدعية سجل الخدمات بنفسها وتختار أي نسخة تستدعي، باستخدام منطق موازنة الحمل الخاص بها.
aliases:
  - الاكتشاف من جانب العميل
  - اكتشاف الخدمات من جانب العميل
  - موازنة الحمل من جانب العميل
  - Client-Side Discovery
  - Client-Side Service Discovery
  - Client-Side Load Balancing
tags:
  - microservices
  - service-discovery
  - load-balancing
  - distributed-systems
related:
  - سجل-الخدمات
  - الاكتشاف-من-جانب-الخادم
  - التسجيل-الذاتي
  - قاطع-الدائرة
  - إعادة-المحاولة
  - هيكل-الخدمات-المصغرة
  - شبكة-الخدمات
---
# الاكتشاف من جانب العميل

## ملخص

في الاكتشاف من جانب العميل، تبحث الخدمة التي تريد إجراء طلب عن النسخ المتاحة للهدف في [سجل الخدمات](../سجل-الخدمات/)، وتختار واحدة بخوارزمية [موازنة حمل](https://en.wikipedia.org/wiki/Load_balancing_(computing))، وتستدعيها مباشرة. فلا يوجد موجّه أو موازن حمل في مسار الطلب. ويعيش الذكاء في مكتبة داخل كل عميل.

## أسماء أخرى

اكتشاف الخدمات من جانب العميل (Client-Side Service Discovery). وكثيرًا ما يُسمى نصف موازنة الحمل موازنة الحمل من جانب العميل، كما في Netflix Ribbon أو سياسات موازنة الحمل للعميل في gRPC.

## الغرض

السماح لخدمة بإيجاد النسخ السليمة لخدمة أخرى واستدعائها دون قفزة وسيطة، مع منح المستدعي تحكمًا تامًا في كيفية الاختيار بينها.

## المشكلة

تستدعي خدمة الشحن خدمة الأسعار لتسعير الطرود، نحو 2,000 مرة في الثانية في الذروة. وتشغّل خدمة الأسعار اثنتي عشرة نسخة موزعة على ثلاث مناطق إتاحة، ويتغير الأسطول مع كل نشر.

وضع موازن حمل بينهما يضيف قفزة شبكة ومكوّنًا آخر للتجهيز والدفع، ولا يزال ذلك الموازن يحتاج معرفة أي نسخ الأسعار موجودة. كما أنه يتخذ كل قرار نيابة عن المستدعي: لا يستطيع أن يعرف أن نسخة الشحن هذه بالذات تفضّل البقاء في منطقتها لتجنب رسوم نقل البيانات بين المناطق، أو أن عليها تجنب نسخة أعادت ثلاثة أخطاء متتالية لهذا المستدعي. ويريد فريق الشحن استدعاء الأسعار بأكثر مباشرة ممكنة، باختيار ذكي للنسخ، مع التعامل مع ظهور النسخ واختفائها.

## السياق والقوى المؤثرة

- **النسخ تتحرك.** تتغير العناوين مع التوسع والنشرات، فيجب البحث عنها وقت التشغيل.
- **كل قفزة لها ثمن.** يضيف الوسيط تأخيرًا، وتخطيط سعة، ونقطة إخفاق.
- **يعرف المستدعون أشياء لا يعرفها موازن مركزي**: منطقتهم، ومعدلات أخطائهم الأخيرة لكل نسخة، ومفاتيح ألفة الطلبات.
- **يحتاج كل عميل المنطق.** شيفرة الاكتشاف في كل خدمة تعني مكتبة لكل لغة وترقيات منسقة.
- **الاقتران بالسجل.** العملاء الذين يتحدثون إلى السجل مرتبطون بواجهته البرمجية وإتاحته.

## الحل

ضمّن عميل اكتشاف في كل خدمة مستدعية. وهو يفعل أربعة أشياء:

1. **الحل**: استعلام السجل عن النسخ السليمة للخدمة الهدف، مرشحة ببيانات وصفية مثل الإصدار أو المنطقة.
2. **التخزين المؤقت والتحديث**: إبقاء قائمة النسخ في الذاكرة وتحديثها عبر الاستطلاع أو إشعارات المراقبة، حتى لا تصيب عمليات البحث السجل مع كل استدعاء.
3. **الاختيار**: اختيار نسخة لكل طلب باستراتيجية موازنة حمل: الدوران، أو العشوائي، أو أقل الطلبات المعلقة، أو «قوة الخيارين»، أو تفضيل المنطقة، أو [التجزئة المتسقة](../التجزئة-المتسقة/) للألفة.
4. **الإبلاغ**: تتبع الإخفاقات لكل نسخة وتخطي النسخ التي تسيء التصرف مؤقتًا (طرد القيم الشاذة)، وإعادة محاولة الطلب على نسخة مختلفة حين يكون ذلك آمنًا.

تدخل النسخ نفسها السجل عبر [التسجيل الذاتي](../التسجيل-الذاتي/) أو [التسجيل بطرف ثالث](../التسجيل-بطرف-ثالث/)؛ فالاكتشاف من جانب العميل هو جانب البحث فقط.

المشاركون:

- **سجل الخدمات**: مصدر مواقع النسخ.
- **عميل الاكتشاف**: المكتبة في المستدعي التي تخزّن القائمة مؤقتًا وتراقب التغييرات.
- **موازن الحمل (داخل العملية)**: استراتيجية الاختيار.
- **المستدعي**: شيفرة العمل، التي تطلب «rates» وتحصل على عنوان ملموس.
- **نسخ الخدمة**: الأهداف، المستدعاة مباشرة.

الفرق مع [الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/) هو موقع هذا المنطق. هنا، يعمل داخل كل عملية عميل. وهناك، يعمل في موجّه أو موازن حمل يستدعيه العملاء بعنوان ثابت.

## البنية

```mermaid
flowchart LR
    subgraph Shipping["Shipping service instance"]
        BL[Business code] --> DC[Discovery client<br/>cache + load balancer]
    end
    REG[(Service registry)]
    DC -- "watch(rates)" --> REG
    R1[Rates 10.0.1.5]
    R2[Rates 10.0.2.9]
    R3[Rates 10.0.3.4]
    R1 -. register .-> REG
    R2 -. register .-> REG
    R3 -. register .-> REG
    DC -- "direct HTTP call" --> R2
```

تسجّل النسخ لدى السجل. ويحتفظ عميل الاكتشاف في الشحن بنسخة مخزنة مؤقتًا ومراقبة من نسخ الأسعار. ولكل استدعاء، يختار نسخة محليًا ويرسل الطلب إليها مباشرة. ويُستشار السجل في الخلفية، لا في مسار الطلب.

## مثال

يخزّن عميل الاكتشاف هذا النسخ من السجل مؤقتًا، ويفضّل منطقة المستدعي، ويستخدم استراتيجية «قوة الخيارين» بناءً على الطلبات الجارية، ويطرد النسخ بعد إخفاقات متتالية، ويعيد محاولة الطلبات متساوية القوى على نسخة مختلفة.

```typescript
interface Instance {
  id: string;
  url: string; // e.g. "http://10.0.2.9:8080"
  zone: string;
}

interface RegistryClient {
  // Long-polls until the list changes after knownIndex; returns the new list and index.
  watch(service: string, knownIndex: number): Promise<{ instances: Instance[]; index: number }>;
}

interface InstanceStats {
  inFlight: number;
  consecutiveFailures: number;
  ejectedUntil: number;
}

export class NoInstanceAvailableError extends Error {
  constructor(service: string) {
    super(`No available instance of ${service}`);
    this.name = "NoInstanceAvailableError";
  }
}

export class DiscoveryClient {
  private instances: Instance[] = [];
  private readonly stats = new Map<string, InstanceStats>();
  private ready: Promise<void>;
  private stopped = false;

  constructor(
    private readonly registry: RegistryClient,
    private readonly service: string,
    private readonly localZone: string,
    private readonly maxFailures = 3,
    private readonly ejectionMs = 30_000,
  ) {
    this.ready = this.refreshLoop();
  }

  private refreshLoop(): Promise<void> {
    let index = -1;
    let resolveReady!: () => void;
    const firstLoad = new Promise<void>((r) => (resolveReady = r));
    void (async () => {
      while (!this.stopped) {
        try {
          const result = await this.registry.watch(this.service, index);
          this.instances = result.instances; // keep the old list if the registry fails
          index = result.index;
          resolveReady();
        } catch {
          await new Promise((r) => setTimeout(r, 2_000));
        }
      }
    })();
    return firstLoad;
  }

  private statsFor(id: string): InstanceStats {
    let s = this.stats.get(id);
    if (!s) this.stats.set(id, (s = { inFlight: 0, consecutiveFailures: 0, ejectedUntil: 0 }));
    return s;
  }

  private choose(exclude: Set<string>): Instance {
    const now = Date.now();
    const usable = this.instances.filter((i) => !exclude.has(i.id) && this.statsFor(i.id).ejectedUntil <= now);
    const local = usable.filter((i) => i.zone === this.localZone);
    const pool = local.length > 0 ? local : usable;
    if (pool.length === 0) throw new NoInstanceAvailableError(this.service);

    // Power of two choices: sample two, take the one with fewer requests in flight.
    const a = pool[Math.floor(Math.random() * pool.length)]!;
    const b = pool[Math.floor(Math.random() * pool.length)]!;
    return this.statsFor(a.id).inFlight <= this.statsFor(b.id).inFlight ? a : b;
  }

  async request(path: string, init: RequestInit = {}, attempts = 2): Promise<Response> {
    await this.ready;
    const idempotent = ["GET", "HEAD", "PUT", "DELETE"].includes(init.method ?? "GET");
    const tried = new Set<string>();
    let lastError: unknown;

    for (let attempt = 0; attempt < (idempotent ? attempts : 1); attempt++) {
      const instance = this.choose(tried);
      tried.add(instance.id);
      const s = this.statsFor(instance.id);
      s.inFlight++;
      try {
        const res = await fetch(instance.url + path, { ...init, signal: AbortSignal.timeout(1_000) });
        if (res.status >= 500) throw new Error(`${instance.id} returned ${res.status}`);
        s.consecutiveFailures = 0;
        return res;
      } catch (err) {
        lastError = err;
        if (++s.consecutiveFailures >= this.maxFailures) {
          s.ejectedUntil = Date.now() + this.ejectionMs;
          s.consecutiveFailures = 0;
        }
      } finally {
        s.inFlight--;
      }
    }
    throw lastError;
  }

  stop(): void {
    this.stopped = true;
  }
}

// Usage inside the Shipping service
declare const registry: RegistryClient;
const rates = new DiscoveryClient(registry, "rates", process.env.ZONE ?? "us-east-1a");

const res = await rates.request("/quotes?from=10115&to=80331&weightGrams=2300");
const quote = (await res.json()) as { carrier: string; priceCents: number };
console.log(`Cheapest: ${quote.carrier} at ${quote.priceCents / 100} EUR`);
```

تطلب شيفرة العمل «rates» ومسارًا؛ وكل ما عدا ذلك مهمة المكتبة. ولا يكون السجل أبدًا في مسار الطلب، وإن تعذر الوصول إليه، يواصل العميل استخدام آخر قائمة معروفة. وسيقرن نظام حقيقي هذا بـ[قاطع الدائرة](../قاطع-الدائرة/) لكل نسخة أو لكل خدمة وبتراجع بين إعادات المحاولة.

## متى تستخدمه

- حين يهم التأخير والإنتاجية بين الخدمات بما يكفي بحيث تكون قفزة وكيل إضافية غير مرحب بها.
- حين يستفيد المستدعون من اتخاذ قرارات التوجيه بأنفسهم: ألفة المنطقة، والتوجيه اللاصق بالمفتاح، وكشف القيم الشاذة لكل مستدعٍ.
- حين تُكتب خدماتك بلغة أو اثنتين، فتكون مكتبة اكتشاف مشتركة (أو [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/)) عملية.
- حين تشغّل أصلًا سجلًا مثل Eureka أو Consul وإطارًا يتكامل معه، مثل Spring Cloud.
- حين تستخدم gRPC باتصالات طويلة العمر، حيث توزع موازنة الحمل لكل اتصال عند الوكيل الحمل توزيعًا رديئًا.

## متى لا تستخدمه

- حين تُكتب الخدمات بلغات كثيرة؛ فصون مكتبات اكتشاف متكافئة ومختبرة جيدًا لكلٍّ منها مكلف.
- حين تعطيك منصتك أصلًا [الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/)، مثلًا Services في Kubernetes أو موازن حمل سحابي، وسلوكه جيد بما يكفي.
- حين تشغّل [شبكة الخدمات](../شبكة-الخدمات/). فوكيل العربة الجانبية يؤدي الاكتشاف والموازنة خارج العملية، فينبغي أن يستخدم التطبيق عنوانًا محليًا عاديًا.
- حين يكون العملاء خارج سيطرتك (المتصفحات، وتطبيقات الجوال، والشركاء)؛ فينبغي أن يستدعوا نقطة نهاية مستقرة مثل [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/).
- حين تريد أن تتحكم فرق الأمن في سياسات الحركة مركزيًا بدلًا من الثقة بأن كل مكتبة عميل تفرضها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا قفزة شبكة إضافية ولا وكيل للتشغيل | يجب أن يوجد منطق الاكتشاف في كل عميل، بكل لغة |
| يتخذ المستدعون قرارات موازنة حمل ذكية واعية بالسياق | العملاء مقترنون بالواجهة البرمجية للسجل ودلالاتها |
| لا عنق زجاجة لموازن حمل مركزي | تتطلب ترقيات المكتبة إعادة نشر كل مستدعٍ |
| يعمل جيدًا مع الاتصالات طويلة العمر مثل gRPC | السياسة (المهل، وإعادات المحاولة، وTLS) مبعثرة عبر خدمات كثيرة |

التوتر المحوري التحكم مقابل التوحيد. وضع الاكتشاف في العميل يعطي كل مستدعٍ أكثر المعلومات وأقصر مسار، لكنه أيضًا يحوّل قطعة بنية تحتية إلى شيفرة تطبيق يحملها كل فريق وتعيد كل لغة كتابتها. وكثير من المنظمات التي بدأت بمكتبات من جانب العميل نقلت ذلك المنطق منذ ذلك الحين إلى وكلاء عربة جانبية، تحتفظ بالمسار المباشر بينما تُخرج الشيفرة من التطبيق.

## ملاحظات التنفيذ

- **لا تحل مع كل طلب أبدًا.** خزّن القائمة مؤقتًا وحدّثها عبر المراقبات؛ ينبغي أن يرى السجل حفنة طلبات لكل عميل، لا طلبًا لكل استدعاء.
- **انجُ من انقطاعات السجل.** واصل الخدمة من القائمة المخزنة. فانقطاع السجل ينبغي أن يحجب النشرات، لا الحركة.
- **عامل القائمة تلميحًا.** قد تكون بائتة لبضع ثوانٍ، فاجمع الاكتشاف مع المهل وإعادات المحاولة على نسخة أخرى.
- **لا تعد المحاولة إلا للعمليات متساوية القوى**، أو استخدم مفتاح تساوي القوى، حتى لا تحاسب إعادة المحاولة بعد مهلة العميل مرتين.
- **اختر الاستراتيجية عن قصد.** الدوران مقبول للطلبات المتجانسة؛ وأقل الطلبات المعلقة أو قوة الخيارين تعالج تكاليف الطلبات المتفاوتة أفضل بكثير.
- **احترس من القطعان الهائجة.** حين تظهر نسخة جديدة، قد يغرقها العملاء الذين يفضّلون كلهم النسخة الأقل حملًا دفعة واحدة؛ وتساعد منحدرات البدء البطيء.
- **الاختبار.** اختبر منطق الاختيار وحدويًا بسجل مزيف وساعة مزيفة؛ واختبره تكامليًا بنسخ تُقتل في منتصف الطلب.

## استخدامات معروفة

كان Netflix Eureka مع موازن حمل العميل Ribbon التنفيذ المرجعي؛ ويوفر Spring Cloud الآن Spring Cloud LoadBalancer للدور نفسه. ويدعم عملاء gRPC محلّلات الأسماء وسياسات موازنة الحمل مثل `round_robin`، بما فيها الحل عبر xDS من مستوى تحكم. ويؤدي Finagle، مكتبة RPC من Twitter، موازنة الحمل من جانب العميل على عناوين من نظام اكتشاف خدمات. ويستطيع عملاء Consul استعلام واجهته البرمجية HTTP مباشرة عن النسخ السليمة.

## أنماط ذات صلة

- [سجل الخدمات](../سجل-الخدمات/): قاعدة البيانات التي يستعلمها هذا النمط.
- [الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/): البديل، حيث يؤدي موجّه البحث والاختيار.
- [التسجيل الذاتي](../التسجيل-الذاتي/) و[التسجيل بطرف ثالث](../التسجيل-بطرف-ثالث/): كيف تدخل النسخ السجل أصلًا.
- [قاطع الدائرة](../قاطع-الدائرة/) و[إعادة المحاولة](../إعادة-المحاولة/): أنماط المرونة التي ينبغي جمع عميل الاكتشاف معها.
- [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/): موطن شائع لمكتبة عميل الاكتشاف.
- [شبكة الخدمات](../شبكة-الخدمات/): تنقل الاكتشاف من جانب العميل إلى وكيل عربة جانبية، خارج التطبيق.
- [التجزئة المتسقة](../التجزئة-المتسقة/): استراتيجية اختيار تُبقي طلبات المفتاح نفسه على النسخة نفسها.

## المراجع وقراءات إضافية

- Chris Richardson، *Microservices Patterns: With Examples in Java*، Manning، 2018، الفصل 3. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Client-side service discovery»، microservices.io. <https://microservices.io/patterns/client-side-discovery.html>
- Sam Newman، *Building Microservices*، الطبعة الثانية، O'Reilly، 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Netflix، مشروع Ribbon. <https://github.com/Netflix/ribbon>
- توثيق Spring Cloud Commons، «Spring Cloud LoadBalancer». <https://docs.spring.io/spring-cloud-commons/reference/spring-cloud-commons/loadbalancer.html>
- توثيق gRPC، «Load Balancing in gRPC». <https://github.com/grpc/grpc/blob/master/doc/load-balancing.md>
- Michael Mitzenmacher، «The Power of Two Choices in Randomized Load Balancing»، IEEE Transactions on Parallel and Distributed Systems، 2001.
- ويكيبيديا، «Service discovery». <https://en.wikipedia.org/wiki/Service_discovery>
