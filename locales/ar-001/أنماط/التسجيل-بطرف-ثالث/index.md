---
title: التسجيل بطرف ثالث
slug: التسجيل-بطرف-ثالث
category: microservices
kind: pattern
summary: يسجّل مكوّن مسجِّل منفصل، لا الخدمة نفسها، نسخ الخدمة في سجل الخدمات حين تبدأ ويزيلها حين تتوقف.
aliases:
  - التسجيل بطرف ثالث
  - المسجِّل
  - التسجيل الخارجي
  - Third-Party Registration
  - Registrar
  - External Registration
tags:
  - service-discovery
  - microservices
  - deployment
  - distributed-systems
related:
  - سجل-الخدمات
  - التسجيل-الذاتي
  - الاكتشاف-من-جانب-العميل
  - الاكتشاف-من-جانب-الخادم
  - مراقبة-نقطة-نهاية-الصحة
  - هيكل-الخدمات-المصغرة
  - خدمة-لكل-حاوية
  - الحاوية-الجانبية
---
# التسجيل بطرف ثالث

## ملخص

مع التسجيل بطرف ثالث، يلاحظ مكوّن خارج خدمتك، يُسمى المسجِّل، متى تبدأ نسخ الخدمة وتتوقف، ويحدّث سجل الخدمات نيابة عنها. ولا تعرف شيفرة الخدمة شيئًا عن السجل. ويعيش المسجِّل عادةً في منصة النشر، فيحدث التسجيل باتساق لكل خدمة، أيًّا كانت اللغة المكتوبة بها.

## أسماء أخرى

المسجِّل (Registrar)، والتسجيل الخارجي (external registration). ونادرًا ما يسميه مستخدمو Kubernetes أصلًا، لأن متحكم نقاط النهاية في المنصة يفعله لهم.

## الغرض

إبقاء [سجل الخدمات](../سجل-الخدمات/) دقيقًا دون وضع منطق التسجيل داخل كل خدمة، بإعطاء تلك المهمة لمكوّن واحد يراقب بيئة التشغيل ويسجّل النسخ، ويفحص صحتها، ويلغي تسجيلها.

## المشكلة

تخيّل خدمة مخزون تعمل اثنتي عشرة حاوية عبر عنقود. يحركها المجدول طوال اليوم: تُصرَّف عقدة للترقيع، ويضيف موسّع تلقائي أربع نسخ وقت الغداء، ويطرح نشر إصدارًا جديدًا نسخةً نسخة. وتحصل كل نسخة على عنوان IP ومنفذ جديدين كل مرة تبدأ. ويحتاج المستدعون الذين يريدون بلوغ المخزون قائمة محدثة بأماكن عمله، وهو ما يوفره السجل.

على أحد ما كتابة تلك العناوين في السجل. والجواب البديهي أن تسجّل كل نسخة نفسها عند الإقلاع وتلغي تسجيلها عند الإغلاق، وهذا [التسجيل الذاتي](../التسجيل-الذاتي/). وهذا يعمل، حتى تنظر إلى أسطولك. خدمة المخزون مكتوبة بـTypeScript، وخدمة التسعير بـGo، وعمل تقارير قديم بـJava 8، وحاوية تقييم احتيال من مورّد لا تستطيع تغييرها إطلاقًا. فيحتاج كلٌّ منها الآن عميل سجل، ومنطق نبض، ومعالجة إعادة محاولة، وخطاف إغلاق صحيحًا. وحين تُقتل نسخة بـ`SIGKILL` أو تفقد عقدتها الطاقة، لا يعمل أي خطاف إغلاق، ويواصل السجل الإعلان عن عنوان ميت حتى تنتهي مهلة ما.

فينتهي بك الأمر بشيفرة تسجيل مكررة بكل لغة، وسلوك غير متسق بين الفرق، ومدخلات بائتة كلما ماتت عملية بشكل سيئ. والأسوأ أن الخدمة لا تعرف فعلًا العنوان الذي ينبغي أن يستخدمه المستدعون: خلف ترجمة عناوين الشبكة أو في شبكة متراكبة، قد لا يكون العنوان الذي تراه لنفسها هو الذي يستطيع غيرها بلوغه.

## السياق والقوى المؤثرة

- **النسخ عابرة.** تتغير العناوين مع كل نشر، وحدث توسع، وإخفاق عقدة. ويجب أن يتبعها السجل سريعًا.
- **أساطيل متعددة اللغات.** عميل سجل لكل لغة يعني تنفيذات كثيرة للمنطق الصعب نفسه، لكلٍّ منها عللها.
- **شيفرة لا تستطيع تغييرها.** لا يمكن تعليم صور الأطراف الثالثة، والثنائيات القديمة، والمكوّنات المُدارة تسجيل نفسها.
- **تموت العمليات بلا إنذار.** لا تستطيع النسخة المنهارة إلغاء تسجيلها؛ يجب أن يلاحظ شيء خارجها.
- **المنصة تعرف أصلًا.** المجدول الذي بدأ الحاوية يعرف عنوانها، ووسومها، ومتى توقفت.
- **الاقتران بالمنصة.** نقل التسجيل إلى المنصة يربط اكتشافك بقدرات تلك المنصة.
- **جزء متحرك إضافي.** يجب أن يكون المسجِّل نفسه عالي الإتاحة، وإلا يتوقف التسجيل للجميع.

## الحل

شغّل مسجِّلًا يشترك في أحداث دورة حياة بيئة النشر، أو يستطلع حالتها، ويوفّق السجل معها. حين تبدأ نسخة وتجتاز فحص صحتها، يضيفها المسجِّل. وحين تتوقف نسخة، أو تخفق في فحص صحتها، أو تختفي من رؤية المنصة، يزيلها المسجِّل.

المشاركون:

- **نسخة الخدمة**: تؤدي عملها التجاري وتكشف نقطة نهاية صحة. ولا تحوي شيفرة سجل.
- **منصة النشر**: المجدول أو المنسّق (Kubernetes، أو Nomad، أو مجموعة توسع تلقائي) الذي يبدأ النسخ ويوقفها ويستطيع الإبلاغ عما يعمل.
- **المسجِّل**: يراقب المنصة، ويفحص صحة النسخ، ويكتب إلى السجل. إنه «الطرف الثالث».
- **سجل الخدمات**: قاعدة بيانات النسخ المتاحة، يقرؤها العملاء ([الاكتشاف من جانب العميل](../الاكتشاف-من-جانب-العميل/)) أو موجّه أو موازن حمل ([الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/)).

خيار التصميم الأساسي أن تجعل المسجِّل **يوفّق** لا أن يتفاعل فقط. فالأحداث تضيع، والمسجِّل يُعاد تشغيله، والشبكة تنقسم. والمسجِّل الذي يقارن دوريًا «ما تقول المنصة إنه يعمل وسليم» مع «ما يقوله السجل» ويصلح الفرق يتعافى من كل ذلك بلا حالات خاصة. وهذه حلقة التحكم نفسها المُطلقة بالمستوى التي تستخدمها متحكمات Kubernetes.

## البنية

```mermaid
flowchart LR
    Platform[Deployment platform] -- lifecycle events --> Registrar
    Registrar -- health checks --> A[Inventory instance A]
    Registrar -- health checks --> B[Inventory instance B]
    Registrar -- register / deregister --> Registry[(Service registry)]
    Client[Order service] -- lookup --> Registry
    Client -- request --> A
    Platform -- starts / stops --> A
    Platform -- starts / stops --> B
```

تبدأ المنصة النسخ وتوقفها وتخبر المسجِّل بذلك. ويتأكد المسجِّل من أن كل نسخة سليمة قبل تسجيلها، ويواصل الفحص، ويزيلها حين تتوقف أو تصبح غير سليمة. ويبحث العملاء، أو موجّه يعمل نيابة عنهم، عن النسخ في السجل ويستدعونها مباشرة. ولا يتحدث العميل ولا النسخة إلى المسجِّل أبدًا.

## مثال

يراقب المسجِّل أدناه منصة بحثًا عن أحداث النسخ، ويفحص صحة المرشحين، ويوفّق السجل كل بضع ثوانٍ. والمنصة والسجل واجهتان، فيعمل المسجِّل نفسه مقابل Kubernetes، أو Nomad، أو واجهة برمجية سحابية، وتستطيع الاختبارات استخدام بدائل مزيفة في الذاكرة.

```typescript
export interface Instance {
  id: string;
  service: string;
  host: string;
  port: number;
  healthPath: string;
  labels: Record<string, string>;
}

export type PlatformEvent =
  | { type: "started"; instance: Instance }
  | { type: "stopped"; instanceId: string };

export interface DeploymentPlatform {
  listRunning(): Promise<Instance[]>;
  watch(signal: AbortSignal): AsyncIterable<PlatformEvent>;
}

export interface ServiceRegistry {
  register(instance: Instance): Promise<void>;
  deregister(instanceId: string): Promise<void>;
  listRegistered(): Promise<Instance[]>;
}

export interface RegistrarOptions {
  reconcileIntervalMs: number;
  healthTimeoutMs: number;
  unhealthyThreshold: number; // consecutive failures before removal
  registerOnly?: (instance: Instance) => boolean;
}

export class Registrar {
  private readonly failures = new Map<string, number>();

  constructor(
    private readonly platform: DeploymentPlatform,
    private readonly registry: ServiceRegistry,
    private readonly options: RegistrarOptions,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const timer = setInterval(() => {
      this.reconcile().catch((error) => console.error("reconcile failed", error));
    }, this.options.reconcileIntervalMs);
    signal.addEventListener("abort", () => clearInterval(timer), { once: true });

    await this.reconcile();
    for await (const event of this.platform.watch(signal)) {
      // Events make the registry fast; reconciliation makes it correct.
      if (event.type === "started") await this.consider(event.instance);
      else await this.remove(event.instanceId);
    }
  }

  async reconcile(): Promise<void> {
    const [running, registered] = await Promise.all([
      this.platform.listRunning(),
      this.registry.listRegistered(),
    ]);
    const runningIds = new Set(running.map((i) => i.id));

    for (const stale of registered.filter((i) => !runningIds.has(i.id))) {
      await this.remove(stale.id);
    }
    await Promise.all(running.map((instance) => this.consider(instance)));
  }

  private async consider(instance: Instance): Promise<void> {
    if (this.options.registerOnly && !this.options.registerOnly(instance)) return;

    if (await this.isHealthy(instance)) {
      this.failures.delete(instance.id);
      await this.registry.register(instance); // must be idempotent
      return;
    }
    const count = (this.failures.get(instance.id) ?? 0) + 1;
    this.failures.set(instance.id, count);
    if (count >= this.options.unhealthyThreshold) {
      await this.registry.deregister(instance.id);
    }
  }

  private async remove(instanceId: string): Promise<void> {
    this.failures.delete(instanceId);
    await this.registry.deregister(instanceId);
  }

  private async isHealthy(instance: Instance): Promise<boolean> {
    const url = `http://${instance.host}:${instance.port}${instance.healthPath}`;
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(this.options.healthTimeoutMs),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

// Usage: register every instance labeled for discovery.
const controller = new AbortController();
const registrar = new Registrar(platformClient, consulRegistry, {
  reconcileIntervalMs: 10_000,
  healthTimeoutMs: 2_000,
  unhealthyThreshold: 3,
  registerOnly: (instance) => instance.labels["discovery"] === "enabled",
});

process.on("SIGTERM", () => controller.abort());
await registrar.run(controller.signal);
```

يمثّل `platformClient` و`consulRegistry` مهايئين حول الواجهة البرمجية لمنسّقك والواجهة البرمجية لسجلك. ولاحظ ما تحويه خدمة المخزون نفسها: لا شيء. لا يلزمها إلا خدمة `/health` بصدق. ويتيح المسند `registerOnly` للفرق الاشتراك بوسم، وهكذا تقرر المسجِّلات الحقيقية مثل Registrator وآلية نقاط النهاية في Kubernetes ما تنشره.

## متى تستخدمه

- حين تعمل خدماتك على منسّق أو منصة توسع تلقائي تعرف أصلًا متى تبدأ النسخ وتتوقف.
- حين يكون الأسطول متعدد اللغات، ولا تريد عميل سجل وحلقة نبض بكل لغة.
- حين تشغّل برمجيات لا تستطيع تعديلها: صور مورّدين، أو ثنائيات قديمة، أو قواعد بيانات، أو وكلاء مُدارين لا يزالون يحتاجون أن يكونوا قابلين للاكتشاف.
- حين تموت النسخ كثيرًا فجأة (النسخ الفورية، والعقد القابلة للاستباق، وقتل نفاد الذاكرة) وتسببت مدخلات السجل البائتة في انقطاعات.
- حين يملك فريق منصة الاكتشاف ويريد أن يتصرف التسجيل بشكل متطابق لكل فريق.

## متى لا تستخدمه

- حين تفعله منصتك أصلًا. على Kubernetes، متحكم نقاط النهاية مسجِّل بطرف ثالث؛ وبناء آخر فوقه يكرره عادةً.
- حين تكون لديك حفنة نسخ طويلة العمر على مضيفين ثابتين. فملف تهيئة ثابت أو سجلات DNS أبسط من أي سجل.
- حين يجب أن تنشر النسخ بيانات وصفية غنية خاصة بوقت التشغيل (أي التقسيمات تملك، وأي مجموعة ميزات حمّلت) لا تعرفها إلا العملية. فـ[التسجيل الذاتي](../التسجيل-الذاتي/) يضع تلك المعرفة حيث تعيش.
- حين تعمل على منصة بلا واجهة برمجية لدورة الحياة تُراقب. فالمسجِّل الذي يخمّن بمسح المنافذ هش.
- حين لا تستطيع تشغيل المسجِّل بإتاحة عالية. فالمسجِّل الواحد الذي ينهار يجمّد السجل، وهذا أسوأ من التسجيل لكل خدمة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تحوي الخدمات شيفرة تسجيل وتبقى محايدة تجاه المنصة | يعتمد الاكتشاف الآن على توفير المنصة معلومات دورة الحياة |
| يعمل لأي لغة وللشيفرة التي لا تستطيع تغييرها | المسجِّل مكوّن آخر عالي الإتاحة للبناء، والتشغيل، والمراقبة |
| تُزال النسخ المنهارة رغم عجزها عن التنظيف بنفسها | يتأخر التسجيل قليلًا عن الواقع، بحسب تسليم الأحداث وفواصل الفحص |
| سياسة التسجيل (عتبات الصحة، ووسوم الاشتراك) متسقة عبر الفرق | لا يرى المسجِّل إلا ما يستطيع رصده: العناوين، والوسوم، والصحة، لا الحالة الداخلية |
| يعرف المسجِّل العنوان القابل للبلوغ خارجيًا، لا الذي تراه العملية | تصحيح «لماذا لم تُسجَّل نسختي» يمتد عبر مكوّنين وفريقين |

التوتر المحوري أين ينبغي أن تعيش المعرفة عن نسخة. تعرف المنصة الحقائق المهمة للتوجيه (العنوان، ودورة الحياة، والصحة) بسلطة أكبر من العملية نفسها، خصوصًا بعد انهيار. وتعرف العملية جاهزيتها وبياناتها الوصفية بتفصيل أكبر. ويراهن التسجيل بطرف ثالث على أن معرفة المنصة زائد نقطة نهاية صحة جيدة تكفي، وهذا صحيح لمعظم خدمات الطلب والاستجابة بلا حالة. وحين تعتمد قابلية توجيه نسخة على حالة داخلية، ادفع تلك الحالة إلى نقطة نهاية الصحة أو وسوم المنصة بدلًا من التخلي عن النمط.

## ملاحظات التنفيذ

- **وفّق، لا تتفاعل فقط.** عامل الأحداث تحسينًا للتأخير والتوفيق الدوري مصدرًا للصحة. فالأحداث الضائعة، وإعادات تشغيل المسجِّل، والتقسيمات تعالجها كلها جولة التوفيق التالية.
- **اجعل التسجيل متساوي القوى.** يجب أن يكون تسجيل النسخة نفسها مرتين غير ضار. واجعل مفاتيح مدخلات السجل معرّف نسخة مستقرًا من المنصة.
- **افصل الحيوية عن الجاهزية.** لا تسجّل إلا حين تبلّغ النسخة أنها جاهزة للخدمة، لا مجرد حية. فـJVM الذي لا يزال يسخّن حي لكنه غير جاهز.
- **صرّف قبل الإزالة.** عند إغلاق مخطط، ألغِ التسجيل أولًا، وانتظر انتهاء ذاكرات العملاء المؤقتة، ثم دع المنصة توقف العملية. ويحقق Kubernetes هذا الترتيب بتغييرات الجاهزية وتأخير ما قبل الإيقاف.
- **شغّل عدة مسجِّلات بأمان.** إما انتخب قائدًا (انظر [انتخاب القائد](../انتخاب-القائد/)) أو اجعل كل كتابة متساوية القوى حتى يتفق مسجِّلان.
- **استخدم الانتهاء على جانب السجل احتياطًا.** أعطِ المدخلات مدة صلاحية يجددها المسجِّل. فإن مات المسجِّل، تشيخ المدخلات البائتة وتزول في النهاية.
- **اختبر بالبدائل المزيفة.** تتيح لك تنفيذات المنصة والسجل في الذاكرة محاكاة الأحداث الضائعة، وفحوص الصحة المتذبذبة، وإعادات تشغيل المسجِّل في اختبارات وحدة سريعة.

## استخدامات معروفة

- Kubernetes: يراقب متحكما نقاط النهاية وEndpointSlice الحجيرات ويسجلان عناوين الحجيرات الجاهزة لكل Service، التي يستخدمها بعدئذ kube-proxy وشبكات الخدمات للتوجيه.
- Registrator، أداة مفتوحة المصدر من Glider Labs، تراقب خادم Docker الخفي وتسجّل الحاويات في Consul أو etcd أو SkyDNS.
- تسجّل مجموعات AWS Auto Scaling نسخ EC2 لدى مجموعات أهداف Elastic Load Balancing وتلغي تسجيلها عند إطلاقها وإنهائها، دون أي شيفرة في النسخ نفسها.
- يستطيع HashiCorp Consul تسجيل الخدمات الخارجية عبر الواجهة البرمجية لفهرسه، مع Consul ESM (External Service Monitor) الذي يؤدي فحوص صحتها.
- Netflix Prana، عربة جانبية كانت تسجّل الخدمات غير المبنية على JVM لدى Eureka، متغير مبكر يعمل فيه الطرف الثالث بجانب كل نسخة لا مركزيًا.

## أنماط ذات صلة

- [سجل الخدمات](../سجل-الخدمات/): قاعدة البيانات التي يُبقيها المسجِّل محدثة.
- [التسجيل الذاتي](../التسجيل-الذاتي/): البديل، حيث تسجّل كل نسخة نفسها. اختره حين تحمل النسخة بيانات وصفية لا تراها المنصة.
- [الاكتشاف من جانب العميل](../الاكتشاف-من-جانب-العميل/) و[الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/): الطريقتان اللتان يستهلك بهما المستدعون ما يكتبه المسجِّل.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): نقطة النهاية التي يعتمد عليها المسجِّل لتقرير من هو سليم.
- [الحاوية الجانبية](../الحاوية-الجانبية/): يمكن أن يعمل المسجِّل عربة جانبية لكل نسخة بدلًا من مكوّن مركزي.
- [خدمة لكل حاوية](../خدمة-لكل-حاوية/): منسّقات الحاويات الموطن الطبيعي للمسجِّل بطرف ثالث.
- [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/): المكان لوضع شيفرة التسجيل إن اخترت التسجيل الذاتي بدلًا من ذلك.

## المراجع وقراءات إضافية

- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 3، «Interprocess communication in a microservice architecture». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: 3rd Party Registration»، microservices.io. <https://microservices.io/patterns/3rd-party-registration.html>
- Chris Richardson، «Pattern: Self Registration»، microservices.io. <https://microservices.io/patterns/self-registration.html>
- Chris Richardson، «Pattern: Service registry»، microservices.io. <https://microservices.io/patterns/service-registry.html>
- توثيق Kubernetes، «EndpointSlices». <https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/>
- توثيق Kubernetes، «Service». <https://kubernetes.io/docs/concepts/services-networking/service/>
- Glider Labs، Registrator. <https://github.com/gliderlabs/registrator>
- Amazon Web Services، «Use Elastic Load Balancing to distribute incoming application traffic in your Auto Scaling group»، Amazon EC2 Auto Scaling User Guide. <https://docs.aws.amazon.com/autoscaling/ec2/userguide/autoscaling-load-balancer.html>
- HashiCorp، «Register and monitor external services with Consul ESM»، دروس Consul. <https://developer.hashicorp.com/consul/tutorials/connect-services/service-registration-external-services>
- ويكيبيديا، «Service discovery». <https://en.wikipedia.org/wiki/Service_discovery>
