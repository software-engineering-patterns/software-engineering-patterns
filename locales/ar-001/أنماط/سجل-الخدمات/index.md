---
title: سجل الخدمات
slug: سجل-الخدمات
category: microservices
kind: pattern
summary: احتفظ بقاعدة بيانات حية لنسخ الخدمات ومواقعها الشبكية، حتى يستطيع العملاء والموجّهات إيجاد النسخ السليمة وقت التشغيل.
aliases:
  - سجل الخدمات
  - دليل الخدمات
  - خادم الاكتشاف
  - Service Registry
  - Service Directory
  - Discovery Server
tags:
  - microservices
  - service-discovery
  - distributed-systems
  - infrastructure
related:
  - الاكتشاف-من-جانب-العميل
  - الاكتشاف-من-جانب-الخادم
  - التسجيل-الذاتي
  - التسجيل-بطرف-ثالث
  - مراقبة-نقطة-نهاية-الصحة
  - نبضة-القلب
  - عقد-الإيجار
  - السجل
---
# سجل الخدمات

## ملخص

سجل الخدمات قاعدة بيانات للخدمات في نظام، والنسخ العاملة حاليًا لكلٍّ منها، وأين يمكن بلوغها. تُضاف النسخ حين تبدأ وتُزال حين تتوقف أو تكف عن الرد على فحوص الصحة. ويستعلمه العملاء، والبوابات، وموازنات الحمل لتحويل اسم منطقي مثل `payments` إلى قائمة عناوين حالية.

## أسماء أخرى

دليل الخدمات (Service Directory)، وخادم الاكتشاف (Discovery Server)، وفهرس الخدمات (Service Catalog، في بعض المنتجات). ولا ينبغي خلطه بـ[السجل](../السجل/) على مستوى الكائنات من *Patterns of Enterprise Application Architecture*، وهو كائن معروف داخل العملية لإيجاد كائنات أخرى، ولا بسجل صور الحاويات.

## الغرض

فصل مستهلكي الخدمات عن المواقع الشبكية لمزوّدي الخدمات بصون ربط موثوق، محدّث باستمرار، من أسماء الخدمات إلى عناوين النسخ السليمة.

## المشكلة

تعمل خدمة مدفوعات على عنقود موسَّع تلقائيًا. في صباح هادئ توجد ثلاث نسخ؛ وفي وقت الغداء أربع عشرة. ويحصل كلٌّ منها على عنوان IP ومنفذ يسندهما مجدول الحاويات حين يبدأ. وتستبدل النشرات المتدحرجة كل نسخة عدة مرات أسبوعيًا، وتنهار نسخة أحيانًا فيُعاد جدولتها على مضيف مختلف.

تحتاج خدمة الدفع استدعاء المدفوعات. وملف تهيئة يسرد `10.0.4.17:8080` وأقرانه خاطئ خلال دقائق. والإشارة إلى عنوان موازن حمل ثابت واحد تساعد، لكن لا يزال على أحد إخبار موازن الحمل أي النسخ موجودة وأيها سليمة. وسجل DNS ثابت بطيء التغيير ويتجاهل الصحة. فكل ما يجيب عن «أين المدفوعات الآن؟» يجب أن يتغير بسرعة تغير الأسطول، ويجب أن يتوقف عن تسليم عناوين النسخ التي ماتت.

## السياق والقوى المؤثرة

- **النسخ ديناميكية.** يغيّر التوسع التلقائي، والنشرات، والإخفاقات العناوين باستمرار.
- **يريد المستهلكون أسماء مستقرة.** ينبغي أن تقول الشيفرة «payments»، لا عنوان IP.
- **تسبب المدخلات البائتة أخطاءً.** توجيه الحركة إلى نسخة ميتة يكلف مهلًا وإعادات محاولة.
- **السجل حرج.** إن لم يستطع شيء إيجاد أي شيء، يتوقف النظام كله، فيجب أن يكون عالي الإتاحة.
- **الاتساق مقابل الإتاحة.** أثناء تقسيم شبكي، هل ينبغي أن يرفض السجل الإجابة أم يجيب ببيانات ربما بائتة؟ (انظر [مبرهنة CAP](https://en.wikipedia.org/wiki/CAP_theorem).)
- **حمل البحث عالٍ.** قد يصبح كل استدعاء بحثًا؛ ويحتاج المستهلكون تخزينًا مؤقتًا وإشعارات بالتغيير.

## الحل

شغّل خدمة سجل مخصصة مكررة. وهي تكشف واجهة برمجية صغيرة:

- **التسجيل**: تسجل نسخة (أو شيء نيابة عنها) اسم الخدمة، ومعرّف النسخة، والعنوان، والمنفذ، وبيانات وصفية مثل الإصدار، والمنطقة، والبروتوكول.
- **التجديد أو فحص الصحة**: يعلم السجل أن نسخة لا تزال حية، إما عبر تجديدات [نبضة القلب](../نبضة-القلب/) لـ[عقد الإيجار](../عقد-الإيجار/) محدود الوقت أو بفحص [نقطة نهاية صحة](../مراقبة-نقطة-نهاية-الصحة/) فعليًا.
- **إلغاء التسجيل**: تُزال نسخة عند الإغلاق الرشيق، أو تلقائيًا حين ينتهي إيجارها أو تخفق فحوص الصحة.
- **الاستعلام والمراقبة**: يطلب المستهلكون النسخ السليمة لخدمة، ويستطيعون الاشتراك في التغييرات بدلًا من الاستطلاع.

قراران آخران يشكلان بقية تصميم الاكتشاف لديك:

- **من يسجّل؟** النسخة نفسها ([التسجيل الذاتي](../التسجيل-الذاتي/)) أو مسجِّل منفصل يراقب منصة النشر ([التسجيل بطرف ثالث](../التسجيل-بطرف-ثالث/)).
- **من يستعلم؟** العميل المستدعي ([الاكتشاف من جانب العميل](../الاكتشاف-من-جانب-العميل/)) أو موجّه، أو موازن حمل، أو بوابة في الوسط ([الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/)).

المشاركون:

- **السجل**: المخزن المكرر لسجلات النسخ، مبني عادةً على بروتوكول إجماع مثل [Raft](https://en.wikipedia.org/wiki/Raft_(algorithm)) أو على تكرار الأقران.
- **نسخة الخدمة**: نسخة عاملة من خدمة بعنوان.
- **المسجِّل**: النسخة نفسها أو مكوّن منصة يكتب السجلات.
- **المستهلك**: عميل، أو بوابة، أو موجّه يقرأ السجلات.
- **فاحص الصحة**: الآلية التي تقرر أي السجلات لا تزال صالحة.

## البنية

```mermaid
sequenceDiagram
    participant P as Payments instance
    participant R as Service registry
    participant C as Checkout (consumer)
    P->>R: register(payments, 10.0.4.17:8080, ttl=15s)
    loop every 5s
        P->>R: renew(instanceId)
    end
    C->>R: lookup(payments)
    R-->>C: [10.0.4.17:8080, 10.0.6.3:8080]
    C->>P: POST /charges
    Note over P,R: instance crashes, renewals stop
    R->>R: lease expires, remove instance
    R-->>C: change notification: instance removed
```

تسجّل النسخة بمدة صلاحية (TTL) وتجددها على فاصل ثابت. ويبحث المستهلك عن القائمة الحالية ويخزّنها مؤقتًا. وحين تتوقف التجديدات، ينتهي الإيجار ويزيل السجل النسخة ويُشعر المراقبين، فيتوقف المستهلكون عن إرسال الحركة إليها خلال مدة صلاحية واحدة تقريبًا.

## مثال

يبيّن هذا السجل في الذاكرة الآليات المحورية: التسجيل القائم على الإيجار، والانتهاء، والترشيح بالبيانات الوصفية، والمراقبات المُصدَرة التي تتيح للمستهلكين انتظار التغييرات بدلًا من الاستطلاع. وسيكرر سجل إنتاجي هذه الحالة عبر عدة عقد.

```typescript
export interface InstanceRecord {
  service: string;
  instanceId: string;
  host: string;
  port: number;
  metadata: Record<string, string>; // e.g. { version: "2.3.1", zone: "us-east-1a" }
}

interface Entry extends InstanceRecord {
  expiresAt: number;
}

type Watcher = (instances: InstanceRecord[], index: number) => void;

export class ServiceRegistry {
  private readonly entries = new Map<string, Map<string, Entry>>();
  private readonly watchers = new Map<string, Set<Watcher>>();
  private index = 0; // increases on every change, like a version number
  private readonly sweeper: ReturnType<typeof setInterval>;

  constructor(
    private readonly ttlMs = 15_000,
    private readonly now: () => number = Date.now,
  ) {
    this.sweeper = setInterval(() => this.expire(), 1_000);
  }

  close(): void {
    clearInterval(this.sweeper);
  }

  register(record: InstanceRecord): void {
    const byId = this.entries.get(record.service) ?? new Map<string, Entry>();
    byId.set(record.instanceId, { ...record, expiresAt: this.now() + this.ttlMs });
    this.entries.set(record.service, byId);
    this.changed(record.service);
  }

  renew(service: string, instanceId: string): boolean {
    const entry = this.entries.get(service)?.get(instanceId);
    if (!entry) return false; // caller must re-register, e.g. after the registry restarted
    entry.expiresAt = this.now() + this.ttlMs;
    return true;
  }

  deregister(service: string, instanceId: string): void {
    if (this.entries.get(service)?.delete(instanceId)) this.changed(service);
  }

  lookup(service: string, filter: Record<string, string> = {}): InstanceRecord[] {
    const now = this.now();
    return [...(this.entries.get(service)?.values() ?? [])]
      .filter((e) => e.expiresAt > now)
      .filter((e) => Object.entries(filter).every(([k, v]) => e.metadata[k] === v))
      .map(({ expiresAt: _expiresAt, ...record }) => record);
  }

  // Resolves when the service's instance list changes after knownIndex, or after waitMs.
  watch(service: string, knownIndex: number, waitMs = 30_000): Promise<{ instances: InstanceRecord[]; index: number }> {
    if (this.index > knownIndex) return Promise.resolve({ instances: this.lookup(service), index: this.index });
    return new Promise((resolve) => {
      const set = this.watchers.get(service) ?? new Set<Watcher>();
      const done: Watcher = (instances, index) => {
        clearTimeout(timer);
        set.delete(done);
        resolve({ instances, index });
      };
      const timer = setTimeout(() => done(this.lookup(service), this.index), waitMs);
      set.add(done);
      this.watchers.set(service, set);
    });
  }

  private expire(): void {
    const now = this.now();
    for (const [service, byId] of this.entries) {
      let removed = false;
      for (const [id, entry] of byId) {
        if (entry.expiresAt <= now) {
          byId.delete(id);
          removed = true;
        }
      }
      if (removed) this.changed(service);
    }
  }

  private changed(service: string): void {
    this.index++;
    const instances = this.lookup(service);
    for (const notify of [...(this.watchers.get(service) ?? [])]) notify(instances, this.index);
  }
}

// Usage
const registry = new ServiceRegistry(15_000);
registry.register({
  service: "payments",
  instanceId: "payments-7f9c",
  host: "10.0.4.17",
  port: 8080,
  metadata: { version: "2.3.1", zone: "us-east-1a" },
});

const { index } = await registry.watch("payments", -1);
console.log(registry.lookup("payments", { zone: "us-east-1a" }));

// A consumer waits for the next change, then refreshes its cache.
registry.watch("payments", index).then(({ instances }) => {
  console.log(`payments now has ${instances.length} instance(s)`);
});
registry.deregister("payments", "payments-7f9c");
```

يعمل `index` كفهرس التعديل في Consul أو المراجعة في etcd: يتذكر المستهلك آخر فهرس رآه ويطلب ألا يُوقظ إلا حين يوجد ما هو أحدث. وهذا يحوّل آلاف العملاء المستطلعين إلى عدد متواضع من الطلبات المعلقة، ويتيح للمستهلك اكتشاف أنه فاتته تغييرات.

## متى تستخدمه

- حين تكون لنسخ الخدمات عناوين ديناميكية بسبب التوسع التلقائي، أو الحاويات، أو النشرات المتكررة.
- حين تعمل خارج منصة توفر الاكتشاف أصلًا، أو عبر عدة منصات تحتاج رؤية مشتركة واحدة.
- حين يحتاج المستهلكون البيانات الوصفية للنسخ (الإصدار، والمنطقة، والبروتوكول، والوزن) لتوجيه أذكى أو إصدارات كناري.
- حين تنفذ [الاكتشاف من جانب العميل](../الاكتشاف-من-جانب-العميل/) أو تحتاج تغذية موجّه لـ[الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/).

## متى لا تستخدمه

- حين توفر منصتك واحدًا أصلًا. يحتفظ Kubernetes بنقاط النهاية لكل Service ويكشفها عبر DNS العنقود؛ وتشغيل سجل ثانٍ بجانبه يضيف مصدر حقيقة يجب إبقاؤه متزامنًا.
- حين نادرًا ما تتغير العناوين؛ فبضعة مضيفين ثابتين خلف موازن حمل أو اسم DNS ثابت أبسط.
- حين لا تحتاج إلا تهيئة حفنة اعتماديات خارجية؛ فـ[التهيئة الخارجية](../التهيئة-الخارجية/) يكفي.
- حين لا تستطيع تشغيل عنقود مكرر عالي الإتاحة. فالسجل الهش أسوأ من لا شيء.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يستخدم المستهلكون أسماء منطقية، لا يتأثرون بالتوسع وإعادة النشر | نظام حرج آخر للتشغيل، والتأمين، والترقية، والمراقبة |
| تُزال النسخ المخفقة تلقائيًا | قد تكون المدخلات بائتة حتى مدة صلاحية واحدة، فلا يزال العملاء يحتاجون إعادات المحاولة |
| تمكّن البيانات الوصفية الغنية التوجيه الواعي بالمناطق والكناري | يجب دمج منطق التسجيل والصحة مع كل خدمة أو منصة |
| تدفع المراقبات التغييرات سريعًا إلى مستهلكين كثيرين | لاختيار الاتساق أو الإتاحة تحت التقسيم عواقب حقيقية |

التوتر المحوري الطزاجة مقابل الإتاحة. السجل المتسق بقوة (ZooKeeper، وetcd، وخوادم Consul) لا يعطي أجوبة متعارضة أبدًا لكنه قد يرفض الكتابات حين يفقد النصاب. والسجل المفضّل للإتاحة (Netflix Eureka في وضعه الافتراضي) يواصل الإجابة أثناء التقسيمات، ربما ببيانات بائتة، بل يتوقف عن إنهاء المدخلات حين يشك في الشبكة لا في النسخ. وللاكتشاف، القائمة البائتة قليلًا التي يعاملها العملاء بإعادات محاولة ومهل أفضل عادةً من لا قائمة إطلاقًا، ولهذا تخزّن تصاميم كثيرة مؤقتًا بشراسة على جانب المستهلك.

## ملاحظات التنفيذ

- **استخدم الإيجارات، لا السجلات الدائمة.** ينبغي أن ينتهي كل تسجيل ما لم يُجدد، وإلا ستبقى النسخ المتوقفة إلى الأبد.
- **اضبط مدة الصلاحية وفاصل التجديد معًا.** جدد عند ثلث مدة الصلاحية أو أقل، حتى لا تطرد نبضة مفقودة واحدة نسخة سليمة.
- **افحص الجاهزية، لا الحيوية فقط.** النسخة العاملة لكنها لا تزال تسخّن الذاكرات المؤقتة أو ترحّل مخططها ينبغي ألا تتلقى حركة بعد.
- **خزّن مؤقتًا في المستهلكين** وواصل استخدام آخر قائمة معروفة إن تعذر الوصول إلى السجل.
- **احترس من الطرد الجماعي.** إن اختفت معظم النسخ دفعة واحدة، اشتبه في مشكلة شبكية قبل أن تفرغ القائمة (يسمي Eureka هذا الحفاظ على الذات).
- **أمّن الكتابات.** كل من يستطيع تسجيل نسخة يستطيع اختطاف الحركة؛ اشترط المصادقة والتفويض للتسجيل.
- **الاختبار.** حاكِ الانهيارات (بلا إلغاء تسجيل)، والنبضات البطيئة، وإعادات تشغيل السجل في اختبارات التكامل للتحقق من أن النسخ تعيد التسجيل وأن المستهلكين يتعافون.

## استخدامات معروفة

Netflix Eureka سجل مبني لـAWS ومدمج في Spring Cloud. ويوفر HashiCorp Consul فهرسًا بفحوص صحة، وواجهات DNS وHTTP، واستعلامات حاجبة. وApache ZooKeeper وetcd مخزنان قائمان على الإجماع يُستخدمان كثيرًا سجلات؛ ويدعم etcd واجهة Kubernetes البرمجية، التي تتتبع نقاط نهاية كل Service. ويقدم AWS Cloud Map سجلًا مُدارًا لموارد السحابة.

## أنماط ذات صلة

- [الاكتشاف من جانب العميل](../الاكتشاف-من-جانب-العميل/): يستعلم المستهلكون السجل ويختارون نسخة بأنفسهم.
- [الاكتشاف من جانب الخادم](../الاكتشاف-من-جانب-الخادم/): يستعلم موجّه أو موازن حمل السجل نيابة عن المستهلك.
- [التسجيل الذاتي](../التسجيل-الذاتي/): تسجّل كل نسخة سجلها وتجدده.
- [التسجيل بطرف ثالث](../التسجيل-بطرف-ثالث/): يُبقي مسجِّل منفصل السجل متزامنًا مع منصة النشر.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): كيف يقرر السجل أو المسجِّل أن نسخة سليمة.
- [نبضة القلب](../نبضة-القلب/) و[عقد الإيجار](../عقد-الإيجار/): آليات الحيوية وراء التسجيلات المنتهية.
- [السجل](../السجل/): نمط الكائن داخل العملية باسم مشابه ونطاق أصغر بكثير.
- [محدّد موقع الخدمات](../محدّد-موقع-الخدمات/): النظير داخل العملية لإيجاد الاعتماديات بالاسم.

## المراجع وقراءات إضافية

- Chris Richardson، *Microservices Patterns: With Examples in Java*، Manning، 2018، الفصل 3، القسم عن اكتشاف الخدمات. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Service registry»، microservices.io. <https://microservices.io/patterns/service-registry.html>
- Sam Newman، *Building Microservices*، الطبعة الثانية، O'Reilly، 2021، الفصل عن اكتشاف الخدمات. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Netflix، مشروع Eureka وويكيه. <https://github.com/Netflix/eureka>
- HashiCorp، توثيق Consul. <https://developer.hashicorp.com/consul/docs>
- توثيق Kubernetes، «Service». <https://kubernetes.io/docs/concepts/services-networking/service/>
- Patrick Hunt وMahadev Konar وFlavio P. Junqueira وBenjamin Reed، «ZooKeeper: Wait-free coordination for Internet-scale systems»، USENIX ATC 2010.
- Diego Ongaro وJohn Ousterhout، «In Search of an Understandable Consensus Algorithm»، USENIX ATC 2014.
- ويكيبيديا، «Service discovery». <https://en.wikipedia.org/wiki/Service_discovery>
