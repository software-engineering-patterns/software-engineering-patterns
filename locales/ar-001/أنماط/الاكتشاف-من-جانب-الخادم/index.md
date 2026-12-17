---
title: الاكتشاف من جانب الخادم
slug: الاكتشاف-من-جانب-الخادم
category: microservices
kind: pattern
summary: يرسل العملاء الطلبات إلى موجّه أو موازن حمل على عنوان معروف، ويبحث ذلك الموجّه في سجل الخدمات ويمرر كل طلب إلى نسخة سليمة.
aliases:
  - الاكتشاف من جانب الخادم
  - اكتشاف الخدمات من جانب الخادم
  - Server-Side Discovery
  - Server-Side Service Discovery
tags:
  - microservices
  - service-discovery
  - load-balancing
  - distributed-systems
  - infrastructure
related:
  - سجل-الخدمات
  - الاكتشاف-من-جانب-العميل
  - التسجيل-بطرف-ثالث
  - بوابة-واجهة-برمجة-التطبيقات
  - شبكة-الخدمات
  - الحاوية-الجانبية
  - مراقبة-نقطة-نهاية-الصحة
---
# الاكتشاف من جانب الخادم

## ملخص

في الاكتشاف من جانب الخادم، يستدعي العميل خدمة عبر موجّه (كثيرًا [موازن حمل](https://en.wikipedia.org/wiki/Load_balancing_(computing))) على عنوان مستقر. ويستشير الموجّه [سجل الخدمات](../سجل-الخدمات/)، ويختار نسخة سليمة، ويمرر الطلب. ولا يحوي العملاء أي منطق اكتشاف إطلاقًا: إنهم فقط يستدعون اسمًا.

## أسماء أخرى

اكتشاف الخدمات من جانب الخادم (Server-Side Service Discovery). وعمليًا يظهر تحت أسماء منتجات: Service في Kubernetes، أو مجموعة أهداف لموازن حمل سحابي، أو وكيل بخوادم صاعدة ديناميكية.

## الغرض

إبقاء الاكتشاف وموازنة الحمل خارج شيفرة العميل بوضعهما في بنية تحتية مشتركة، حتى يستطيع أي عميل بأي لغة بلوغ أي خدمة عبر عنوان ثابت.

## المشكلة

تشغّل شركة تأمين خدمات بـJava وPython وGo وNode.js، زائد بضعة منتجات من مورّدين لا تستطيع تعديلها. تحتاج خدمة عروض الأسعار استدعاء الاكتتاب؛ ويحتاج عمل دفعي بـPython استدعاء الوثائق؛ ويحتاج منتج مطالبات جاهز استدعاء المستندات.

تأتي نسخ كل من هذه الخدمات وتذهب. ومع [الاكتشاف من جانب العميل](../الاكتشاف-من-جانب-العميل/)، سيحتاج كل واحد من هؤلاء المستدعين مكتبة اكتشاف تتحدث بروتوكول السجل، وتخزّن قوائم النسخ مؤقتًا، وتوازن الحمل، وتطرد النسخ المخفقة، بأربع لغات، تُبقى متسقة، ومستحيلة لمنتج المورّد. ويريد فريق المنصة أن يستطيع كل مستدعٍ قول `http://underwriting/` فيصل الطلب إلى نسخة سليمة، مع صون المنطق في مكان واحد بالضبط.

## السياق والقوى المؤثرة

- **عملاء غير متجانسين.** خدمات بلغات كثيرة، وبعض شيفرة لا تستطيع تغييرها.
- **النسخ ديناميكية.** تتغير مجموعة النسخ السليمة باستمرار.
- **التحكم المركزي جذاب.** مكان واحد لسياسة موازنة الحمل، وTLS، وحدود الاتصالات، والمقاييس.
- **كل قفزة لها ثمن.** يضيف موجّه في المسار تأخيرًا ويجب أن يتوسع مع الحركة.
- **يجب أن يكون الموجّه عالي الإتاحة.** إن أخفق، يخفق كل عميل لتلك الخدمة.
- **توفر المنصات موجّهات أصلًا.** تتضمن منسّقات الحاويات والسحب موازنات حمل تتكامل مع سجلاتها.

## الحل

ضع موجّهًا بين العملاء ونسخ الخدمة. للموجّه عنوان مستقر، عادةً اسم DNS أو IP افتراضي، لكل خدمة أو لكل مجموعة خدمات. ويرسل العملاء الطلبات إلى ذلك العنوان. ويحتفظ الموجّه برؤية محدثة للنسخ السليمة، يحصل عليها من سجل الخدمات أو من منصة النشر مباشرة، ويمرر كل طلب (أو كل اتصال جديد) إلى واحدة منها باستخدام سياسة موازنة الحمل لديه.

يمكن أن يقع الموجّه في أماكن مختلفة:

- **موازن حمل مخصص** لكل خدمة أو مشترك بين كثير منها، مثل موازن حمل تطبيقات سحابي.
- **وكيل على مستوى العقدة** على كل مضيف، مثل kube-proxy في Kubernetes، الذي يبرمج النواة لترجمة IP الافتراضي للخدمة إلى IP حجيرة.
- **وكيل عربة جانبية** بجانب كل نسخة، كما في [شبكة الخدمات](../شبكة-الخدمات/). يستدعي التطبيق localhost، وتؤدي [الحاوية الجانبية](../الحاوية-الجانبية/) الاكتشاف والموازنة خارج العملية.

تدخل النسخ السجل عادةً عبر [التسجيل بطرف ثالث](../التسجيل-بطرف-ثالث/)، لأن المنصة التي تبدؤها تعرف عناوينها أصلًا. ويعمل [التسجيل الذاتي](../التسجيل-الذاتي/) أيضًا.

المشاركون:

- **العميل**: أي عملية، غير واعية بالنسخ، تستدعي عنوانًا مستقرًا.
- **الموجّه أو موازن الحمل**: يحل الخدمة إلى نسخ ويمرر الحركة.
- **سجل الخدمات**: مصدر مواقع النسخ وصحتها.
- **نسخ الخدمة**: الأهداف.
- **فاحص الصحة**: كثيرًا جزء من الموجّه، يزيل النسخ التي تخفق في الفحوص.

الفرق عن [الاكتشاف من جانب العميل](../الاكتشاف-من-جانب-العميل/) هو أين يحدث البحث والاختيار: في بنية تحتية مشتركة بدلًا من كل عميل. والفرق عن [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/) هو الغرض: البوابة نقطة دخول عامة تصادق أيضًا، وتركّب، وتترجم الواجهات البرمجية للعملاء الخارجيين، بينما يتعلق الاكتشاف من جانب الخادم بتوجيه أي طلب، داخلي عادةً، إلى نسخة. وكثيرًا ما تستخدم البوابة الاكتشاف من جانب الخادم لبلوغ الخلفيات.

## البنية

```mermaid
flowchart LR
    C1[Quotes service<br/>Java] --> LB
    C2[Batch job<br/>Python] --> LB
    LB["Router / load balancer<br/>underwriting.internal"]
    REG[(Service registry)]
    LB -- "watch(underwriting)" --> REG
    LB --> U1[Underwriting 10.0.1.12]
    LB --> U2[Underwriting 10.0.2.40]
    LB --> U3[Underwriting 10.0.3.7]
    U1 -. registered by platform .-> REG
    U2 -. registered by platform .-> REG
    U3 -. registered by platform .-> REG
```

لا يعرف العملاء إلا `underwriting.internal`. ويراقب الموجّه السجل، ويحتفظ بقائمة النسخ السليمة، ويوزع الطلبات عليها. وحين تموت نسخة، يتوقف الموجّه عن إرسال الحركة إليها؛ ولا يلاحظ العملاء شيئًا إلا ربما طلبًا واحدًا مخفقًا.

## مثال

تستخدم معظم الفرق موجّهًا موجودًا (موازن حمل سحابي، أو kube-proxy، أو Envoy، أو NGINX، أو HAProxy) بدلًا من كتابة واحد. والموجّه أدناه صغير عمدًا، لإظهار الآليات: يراقب السجل، ويفحص صحة النسخ بنفسه، ويمرر طلبات HTTP بالدوران. وتُظهر شيفرة العميل في النهاية مغزى النمط: لا تحوي شيئًا عن الاكتشاف.

```typescript
interface Instance {
  id: string;
  url: string;
}

interface RegistryClient {
  watch(service: string, knownIndex: number): Promise<{ instances: Instance[]; index: number }>;
}

class UpstreamPool {
  private instances: Instance[] = [];
  private readonly unhealthy = new Set<string>();
  private next = 0;

  constructor(
    private readonly service: string,
    private readonly registry: RegistryClient,
  ) {}

  async start(): Promise<void> {
    void this.watchRegistry();
    setInterval(() => void this.probeAll(), 5_000);
  }

  private async watchRegistry(): Promise<void> {
    let index = -1;
    for (;;) {
      try {
        const result = await this.registry.watch(this.service, index);
        this.instances = result.instances;
        index = result.index;
      } catch {
        await new Promise((r) => setTimeout(r, 2_000)); // keep the last known list
      }
    }
  }

  // Active health checks, independent of what the registry says.
  private async probeAll(): Promise<void> {
    await Promise.all(
      this.instances.map(async (i) => {
        try {
          const res = await fetch(`${i.url}/health/ready`, { signal: AbortSignal.timeout(1_000) });
          if (res.ok) this.unhealthy.delete(i.id);
          else this.unhealthy.add(i.id);
        } catch {
          this.unhealthy.add(i.id);
        }
      }),
    );
  }

  pick(): Instance | undefined {
    const healthy = this.instances.filter((i) => !this.unhealthy.has(i.id));
    if (healthy.length === 0) return undefined;
    return healthy[this.next++ % healthy.length];
  }
}

export function createRouter(pools: Map<string, UpstreamPool>) {
  // The service name comes from the Host header, e.g. "underwriting.internal".
  return async (req: Request): Promise<Response> => {
    const host = (req.headers.get("host") ?? "").split(":")[0]!;
    const pool = pools.get(host.replace(/\.internal$/, ""));
    if (!pool) return new Response(`Unknown service ${host}`, { status: 404 });

    const instance = pool.pick();
    if (!instance) return new Response("No healthy upstream", { status: 503 });

    const url = new URL(req.url);
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    const headers = new Headers(req.headers);
    headers.delete("host"); // the upstream gets its own Host header
    headers.set("x-forwarded-host", host);
    try {
      return await fetch(instance.url + url.pathname + url.search, {
        method: req.method,
        headers,
        body: hasBody ? await req.arrayBuffer() : undefined,
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      return new Response("Upstream unavailable", { status: 502 });
    }
  };
}

// Router startup
declare const registry: RegistryClient;
const pools = new Map<string, UpstreamPool>();
for (const service of ["underwriting", "policies", "documents"]) {
  const pool = new UpstreamPool(service, registry);
  await pool.start();
  pools.set(service, pool);
}
export const route = createRouter(pools);

// Client code in the Quotes service: no registry, no load balancer, just a name.
interface RiskAssessment { riskClass: "A" | "B" | "C"; premiumFactor: number }

export async function assessRisk(applicantId: string): Promise<RiskAssessment> {
  const res = await fetch("http://underwriting.internal/assessments", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ applicantId, product: "home-contents" }),
    signal: AbortSignal.timeout(3_000),
  });
  if (!res.ok) throw new Error(`Underwriting returned ${res.status}`);
  return (await res.json()) as RiskAssessment;
}
```

يجمع الموجّه مصدري حقيقة: يخبره السجل أي النسخ موجودة، وتخبره فحوصه أيها جاهزة الآن. وهذا الاقتران شائع في موازنات الحمل الإنتاجية أيضًا، لأن مدخل السجل قد يكون متأخرًا بثوانٍ بينما الفحص المخفق حالي. وستكون الدالة `assessRisk` متطابقة بـPython، أو Go، أو منتج مورّد مهيأ بعنوان، وهذه حجة النمط كلها.

## متى تستخدمه

- حين يُكتب العملاء بلغات كثيرة، أو يتضمنون برمجيات لا تستطيع تعديلها.
- حين توفره منصتك أصلًا: Services في Kubernetes، أو موازنات حمل سحابية مدمجة مع مجموعات التوسع التلقائي، أو شبكة خدمات.
- حين تريد أن يدير فريق منصة سياسات موازنة الحمل، وTLS، والاتصالات مركزيًا.
- حين تريد أن تبقى شيفرة التطبيق بسيطة، لا تعتمد إلا على اسم DNS أو عنوان من التهيئة.

## متى لا تستخدمه

- حين تهم كل ملي ثانية وتستطيع تحمّل مكتبة اكتشاف بعدد صغير من اللغات؛ فـ[الاكتشاف من جانب العميل](../الاكتشاف-من-جانب-العميل/) يزيل القفزة الإضافية.
- حين يحتاج المستدعون قرارات توجيه لا يستطيع اتخاذها غيرهم، مثل كشف القيم الشاذة لكل مستدعٍ أو الألفة، ولا يستطيع الموجّه التعبير عنها.
- حين سيكون عليك بناء الموجّه، وتوسيعه، وتشغيله بنفسك ولا شيء في منصتك يوفره.
- حين تكون الحركة gRPC أو HTTP/2 طويلة العمر عبر موازن على مستوى الاتصال (الطبقة 4): تثبت الاتصالات على نسخة واحدة ويتوزع الحمل بشكل سيئ. استخدم وكيلًا على مستوى الطلب أو موازنة من جانب العميل بدلًا من ذلك.
- حين يحتاج العملاء الخارجيون واجهة برمجية عامة بمصادقة وتركيب؛ فتلك مهمة [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/)، التي قد تستخدم الاكتشاف من جانب الخادم داخليًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يحوي العملاء شيفرة اكتشاف، بأي لغة | قفزة شبكة إضافية مع كل طلب (ما لم يكن الموجّه عربة جانبية محلية أو قاعدة نواة) |
| السياسة، وفحص الصحة، والمقاييس مركزية | الموجّه مكوّن آخر عالي الإتاحة للتشغيل والتوسيع |
| كثيرًا مجاني مع المنصة (Kubernetes، وموازنات الحمل السحابية) | يفقد العملاء التحكم الدقيق في اختيار النسخ |
| سهولة تغيير استراتيجية الموازنة دون إعادة نشر العملاء | تعالج الموازنات على مستوى الاتصال الاتصالات طويلة العمر بشكل رديء |

التوتر المحوري بساطة العملاء مقابل مكوّن إضافي في المسار. الاكتشاف من جانب الخادم هو الافتراضي في معظم المنصات الحديثة لأنه يجعل الحالة الشائعة تافهة: استدعِ اسمًا. وتكاليفه القفزة والاعتماد على إتاحة الموجّه، وتوجد شبكات الخدمات إلى حد كبير لتقليص كليهما، بوضع الموجّه في عربة جانبية محلية فتبقى القفزة على المضيف نفسه.

## ملاحظات التنفيذ

- **وازن الطلبات، لا الاتصالات فقط.** لـHTTP/2 وgRPC، استخدم وكيلًا على الطبقة 7 (طبقة التطبيقات) يوزع الطلبات الفردية على النسخ.
- **اجمع بيانات السجل مع فحوص صحة نشطة أو سلبية** حتى يتفاعل الموجّه أسرع من مدد صلاحية السجل.
- **اجعل الموجّه زائدًا.** شغّل عدة نسخ خلف DNS أو IP افتراضي؛ فالموجّه الواحد نقطة إخفاق وحيدة.
- **انتبه لتخزين DNS المؤقت.** حين يكون العنوان المستقر اسم DNS، يفوت العملاءَ الذين يخزّنون DNS إلى الأبد تغييراتُ الموجّه؛ احترم مدد الصلاحية.
- **صرّف الاتصالات عند النشر.** أزل نسخة من الموجّه قبل إيقافها، وامنح الطلبات الجارية وقتًا لتنتهي.
- **راقب إعادات المحاولة في مكانين.** إن أعاد العميل والموجّه كلاهما المحاولة، قد يتضاعف استدعاء مخفق؛ قرر أي طبقة تملك [إعادة المحاولة](../إعادة-المحاولة/).
- **الاختبار.** شغّل اختبارات فوضى تُقتل فيها النسخ تحت الحمل وتحقق من أن معدلات الأخطاء تبقى ضمن ميزانيتك بينما يتقارب الموجّه.

## استخدامات معروفة

تعطي Services في Kubernetes كل خدمة IP افتراضيًا واسم DNS مستقرين؛ ويمرر kube-proxy، أو مستوى بيانات مكافئ، الحركة إلى الحجيرات المدرجة في نقاط نهاية الخدمة. ويسجل AWS Elastic Load Balancing الأهداف من مجموعات التوسع التلقائي وخدمات الحاويات ويوجّه إلى السليمة منها. ويتلقى Envoy، الوكيل في Istio وشبكات أخرى، نقاط النهاية من مستوى تحكم عبر واجهاته البرمجية xDS. ويستطيع Consul توليد تهيئة NGINX أو HAProxy من فهرسه عبر Consul Template.

## أنماط ذات صلة

- [سجل الخدمات](../سجل-الخدمات/): مصدر مواقع النسخ للموجّه.
- [الاكتشاف من جانب العميل](../الاكتشاف-من-جانب-العميل/): البديل، حيث يستعلم كل عميل السجل ويختار نسخة.
- [التسجيل بطرف ثالث](../التسجيل-بطرف-ثالث/): الطريقة المعتادة لتسجيل النسخ حين توفر المنصة الموجّه.
- [التسجيل الذاتي](../التسجيل-الذاتي/): أسلوب التسجيل البديل، المتوافق أيضًا مع موجّه.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): نقطة دخول عامة تضيف المصادقة والتركيب وتعتمد عادةً على الاكتشاف من جانب الخادم.
- [شبكة الخدمات](../شبكة-الخدمات/) و[الحاوية الجانبية](../الحاوية-الجانبية/): اكتشاف من جانب الخادم بموجّه منقول بجانب كل نسخة.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): الفحوص التي يستخدمها الموجّه للتوقف عن إرسال الحركة إلى النسخ غير السليمة.

## المراجع وقراءات إضافية

- Chris Richardson، *Microservices Patterns: With Examples in Java*، Manning، 2018، الفصل 3. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Server-side service discovery»، microservices.io. <https://microservices.io/patterns/server-side-discovery.html>
- توثيق Kubernetes، «Service». <https://kubernetes.io/docs/concepts/services-networking/service/>
- توثيق Kubernetes، «Virtual IPs and Service Proxies». <https://kubernetes.io/docs/reference/networking/virtual-ips/>
- توثيق Kubernetes، «DNS for Services and Pods». <https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/>
- توثيق Envoy، «Service discovery». <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/service_discovery>
- Amazon Web Services، «What is an Application Load Balancer?»، توثيق Elastic Load Balancing. <https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html>
- Sam Newman، *Building Microservices*، الطبعة الثانية، O'Reilly، 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- ويكيبيديا، «Load balancing (computing)». <https://en.wikipedia.org/wiki/Load_balancing_(computing)>
