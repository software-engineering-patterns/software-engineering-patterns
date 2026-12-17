---
title: الجار المزعج
slug: الجار-المزعج
category: anti-patterns
kind: anti-pattern
summary: يستهلك مستأجر أو عبء عمل واحد في نظام مشترك قدرًا كبيرًا جدًا من مورد مشترك فيرى المستأجرون الآخرون أداءً متدهورًا.
aliases:
  - الجار المزعج
  - المستأجر المزعج
  - مستنزف الموارد
  - Noisy Neighbor
  - Noisy Tenant
  - Resource Hog
tags:
  - performance
  - multitenancy
  - cloud
  - isolation
related:
  - تعدد-المستأجرين
  - الحاجز-المانع
  - الخنق
  - تحديد-المعدل
  - التجزئة-المخلوطة
  - طوابع-النشر
  - طابور-الأولوية
  - موازنة-الحمل-عبر-الطوابير
---
# الجار المزعج

## ملخص

الجار المزعج مستأجر، أو عميل، أو عبء عمل يُضعف نشاطه على بنية تحتية مشتركة تجربة الجميع. وفي نظام [متعدد المستأجرين](https://en.wikipedia.org/wiki/Multitenancy)، يتشارك المستأجرون وحدات المعالجة، واتصالات قاعدة البيانات، والطوابير، والذاكرات المؤقتة، وروابط الشبكة. وحين لا يحد شيء مقدار ما يأخذه أي مستأجر منفرد منها، يصبح استيراد جماعي لمستأجر واحد، أو نص برمجي جامح، أو قفزة حركة، انقطاعًا لكل مستأجر. والنمط المضاد ليس المستأجر المشغول؛ بل التصميم الذي يتيح لمستأجر مشغول مزاحمة البقية.

## أسماء أخرى

يصفه Azure Architecture Center من Microsoft بأنه نمط Noisy Neighbor المضاد. ويُستخدم المصطلح نفسه للآلات الافتراضية التي تتشارك مضيفًا فعليًا، حيث يبطئ استخدام ضيف واحد للقرص أو الذاكرة المؤقتة جيرانه. وستسمع أيضًا «المستأجر المزعج»، أو «مستنزف الموارد»، أو «العميل الذي شغّل التصدير».

## الأعراض

- **مشكلات أداء تأتي وتذهب مع نشاط عميل واحد.** يقفز زمن الاستجابة لكل المستأجرين في الأوقات نفسها، وتتطابق تلك الأوقات مع المهام الدفعية لمستأجر واحد أو ساعات عمله.
- **متوسطات سليمة تخفي مستأجرين غير راضين.** تبدو المقاييس الإجمالية مقبولة، لكن التفصيل لكل مستأجر يُظهر معظم المستأجرين يعانون بينما واحد يستهلك معظم السعة.
- **تهيمن أوقات انتظار الطابور على زمن الاستجابة.** تقبع عناصر العمل في طابور مشترك يُخدم بالترتيب خلف آلاف العناصر من مستأجر واحد.
- **تُبلغ الحدود المشتركة بشكل غير متوقع.** تنفد مجمّعات الاتصالات، أو حصص الواجهات البرمجية من طرف ثالث، أو وحدات إنتاجية قاعدة البيانات أثناء ذروة مستأجر واحد.
- **تتجمع تذاكر الدعم.** يشتكي عملاء كثيرون معًا من البطء، ولم يفعل أيٌّ منهم شيئًا غير عادي.
- **لا أحد يستطيع إجابة «من يستخدم السعة؟».** تفتقر بيانات القياس عن بعد إلى بُعد المستأجر، فيكون الجار المزعج غير مرئي.

## الأسباب

- **موارد مشتركة بلا حدود لكل مستأجر.** تُحجَّم المجمّعات، والطوابير، وأساطيل العمال للحمل الكلي وتفترض أن المستأجرين يتصرفون بشكل متشابه.
- **أعباء عمل بأشكال مختلفة جدًا.** يجري معظم المستأجرين طلبات تفاعلية صغيرة؛ ويشغّل قلة تصديرات، أو استيرادات، أو مهام تحليلات كبيرة على المسار نفسه.
- **جدولة عامة بالترتيب.** يخدم طابور واحد العمل بترتيب الوصول، فمن يقدم أكثر عمل أولًا يُخدم أولًا.
- **ضغط الكلفة نحو التعبئة الكثيفة.** وضع مستأجرين كثيرين على بنية تحتية مشتركة هو مغزى تعدد المستأجرين وميزته الاقتصادية الرئيسية. والعزل يكلف مالًا، فيُؤجَّل.
- **قياس عن بعد مفقود على مستوى المستأجر.** دون مقاييس لكل مستأجر، لا أحد يرى اختلالًا حتى يؤلم.
- **ميزات غير محدودة.** واجهة برمجية تقبل «صدّر كل شيء» بلا ترقيم صفحات أو سقف حجم تدعو إلى استخدام موارد غير محدود.

## العواقب

- **مستويات خدمة غير متوقعة.** تعتمد أهداف مستوى خدمتك على ما يفعله أكثر المستأجرين انشغالًا، وهو ما لا تتحكم فيه.
- **نتائج غير عادلة.** يدفع المستأجرون الصغار ثمن استخدام مستأجر كبير، ما يقوّض الثقة وقد يخرق التزامات تعاقدية.
- **إفراط تجهيز مكلف.** رد الفعل المعتاد إضافة سعة للجميع لامتصاص ذروات مستأجر واحد.
- **التصعيد وفقدان العملاء.** يصعّد العملاء المتأثرون، ويغادر بعضهم، بينما قد لا يدرك المستأجر المزعج أنه تسبب في شيء.
- **استجابة أصعب للحوادث.** دون عزل، يكون لفاعل سيئ واحد (أو خطأ مستأجر واحد) نطاق انفجار على مستوى النظام.

## مثال

تتيح منصة فوترة برمجيات كخدمة (SaaS) للمستأجرين توليد دفعات فواتير PDF. وتذهب كل الطلبات إلى طابور واحد في الذاكرة يخدمه مجمّع ثابت من العمال. ويقدم معظم المستأجرين من 10 إلى 50 فاتورة في نهاية الشهر؛ ويقدم مستأجر كبير واحد 40,000.

```typescript
interface InvoiceJob {
  tenantId: string;
  invoiceId: string;
}

declare function renderInvoicePdf(job: InvoiceJob): Promise<void>;

export class InvoiceRenderer {
  private readonly queue: InvoiceJob[] = [];
  private active = 0;

  constructor(private readonly concurrency: number) {}

  submit(jobs: InvoiceJob[]): void {
    this.queue.push(...jobs); // one shared FIFO for everyone
    this.pump();
  }

  private pump(): void {
    while (this.active < this.concurrency && this.queue.length > 0) {
      const job = this.queue.shift()!;
      this.active++;
      renderInvoicePdf(job)
        .catch((error) => console.error("render failed", job, error))
        .finally(() => {
          this.active--;
          this.pump();
        });
    }
  }
}
```

عند 9:00 في أول الشهر يقدم المستأجر الكبير 40,000 فاتورة. ومع 16 عاملًا بنحو 200 ميلي ثانية لكل فاتورة، يستغرق تفريغ الطابور أكثر من ثماني دقائق. ومستأجر صغير يقدم 12 فاتورة عند 9:01 ينتظر خلف الـ40,000 كلها. ولا شيء معطل، ومع ذلك يرى مئات العملاء فواتيرهم «عالقة» بينما يحصل عميل واحد على إنتاجية ممتازة.

## الحل بعد إعادة الهيكلة

أعطِ كل مستأجر حصة محدودة من المورد المشترك، وجدوِل بعدل عبر المستأجرين بدلًا من ترتيب الوصول. يحتفظ المجدول أدناه بطابور لكل مستأجر ويخدم المستأجرين بالتناوب الدوري، بسقف لعدد العمال الذين قد يشغلهم أي مستأجر منفرد في وقت واحد. ويرفض التحكم في القبول التقديمات التي قد تدفع تراكم مستأجر وراء حصة، فيحصل المستدعي على إشارة واضحة بدلًا من طابور ينمو أبدًا.

```typescript
interface InvoiceJob {
  tenantId: string;
  invoiceId: string;
}

export class TenantQuotaExceededError extends Error {
  constructor(public readonly tenantId: string, public readonly backlog: number) {
    super(`Tenant ${tenantId} has ${backlog} jobs queued; try again later`);
    this.name = "TenantQuotaExceededError";
  }
}

interface FairSchedulerOptions {
  concurrency: number;          // total workers
  maxActivePerTenant: number;   // cap on workers one tenant can hold
  maxBacklogPerTenant: number;  // admission control
}

export class FairInvoiceScheduler {
  private readonly queues = new Map<string, InvoiceJob[]>();
  private readonly activeByTenant = new Map<string, number>();
  private readonly ring: string[] = []; // tenants with queued work, in round-robin order
  private active = 0;

  constructor(
    private readonly options: FairSchedulerOptions,
    private readonly work: (job: InvoiceJob) => Promise<void>,
  ) {}

  submit(tenantId: string, jobs: InvoiceJob[]): void {
    const queue = this.queues.get(tenantId) ?? [];
    if (queue.length + jobs.length > this.options.maxBacklogPerTenant) {
      throw new TenantQuotaExceededError(tenantId, queue.length);
    }
    if (queue.length === 0) this.ring.push(tenantId);
    queue.push(...jobs);
    this.queues.set(tenantId, queue);
    this.pump();
  }

  private pump(): void {
    let skipped = 0;
    while (this.active < this.options.concurrency && this.ring.length > 0 && skipped < this.ring.length) {
      const tenantId = this.ring.shift()!;
      const queue = this.queues.get(tenantId)!;
      const tenantActive = this.activeByTenant.get(tenantId) ?? 0;

      if (tenantActive >= this.options.maxActivePerTenant) {
        this.ring.push(tenantId); // at its cap; give others a turn
        skipped++;
        continue;
      }

      skipped = 0;
      const job = queue.shift()!;
      if (queue.length > 0) this.ring.push(tenantId);
      else this.queues.delete(tenantId);

      this.active++;
      this.activeByTenant.set(tenantId, tenantActive + 1);
      this.work(job)
        .catch((error) => console.error("render failed", job, error))
        .finally(() => {
          this.active--;
          this.activeByTenant.set(tenantId, (this.activeByTenant.get(tenantId) ?? 1) - 1);
          this.pump();
        });
    }
  }
}

// Usage: 16 workers, no tenant may hold more than 6, backlog capped at 50,000.
declare function renderInvoicePdf(job: InvoiceJob): Promise<void>;

const scheduler = new FairInvoiceScheduler(
  { concurrency: 16, maxActivePerTenant: 6, maxBacklogPerTenant: 50_000 },
  renderInvoicePdf,
);

export function handleBatchRequest(tenantId: string, invoiceIds: string[]): { status: number; body: string } {
  try {
    scheduler.submit(tenantId, invoiceIds.map((invoiceId) => ({ tenantId, invoiceId })));
    return { status: 202, body: "accepted" };
  } catch (error) {
    if (error instanceof TenantQuotaExceededError) return { status: 429, body: error.message };
    throw error;
  }
}
```

يستخدم المستأجر الكبير الآن 6 على الأكثر من 16 عاملًا، وما زالت دفعته تنتهي (في نحو 22 دقيقة بدلًا من 8)، وتبدأ فواتير المستأجر الصغير الـ12 خلال جزء من ثانية. وحين لا يكون أحد آخر مشغولًا، يتيح تحسين إضافي للمستأجر الكبير استعارة السعة الخاملة؛ فالمجدول الحافظ للعمل يرفع السقف لكل مستأجر حين تكون الطوابير الأخرى فارغة.

الجدولة العادلة طبقة واحدة. والنهج الكامل يجمع عادةً عدة طبقات:

- **[تحديد المعدل](../تحديد-المعدل/) لكل مستأجر** عند الحافة، كثيرًا بـ[دلو الرموز](https://en.wikipedia.org/wiki/Token_bucket)، حتى تُحد دفعات الطلبات قبل أن تبلغ الموارد المشتركة. ويفرض تحديد المعدل عقدًا لكل عميل؛ و[الخنق](../الخنق/) الممارسة الأوسع لتخفيض العمل أو رفضه حين يقترب النظام كله من السعة. وكثيرًا ما تحتاج كليهما.
- **أقسام [الحاجز المانع](../الحاجز-المانع/)** لأنواع أعباء العمل المختلفة، مثل مجمّعات عمال منفصلة للطلبات التفاعلية والتصديرات الجماعية، حتى لا تجوّع دفعة الحركة التفاعلية أبدًا.
- **وضع متدرج.** انقل المستأجرين ذوي الاستخدام المفرط إلى سعة مخصصة، باستخدام [طوابع النشر](../طوابع-النشر/) أو قاعدة بيانات مخصصة. وتبيع منتجات SaaS كثيرة هذا فئةً ممتازة.
- **[التجزئة المخلوطة](../التجزئة-المخلوطة/)** تعيّن كل مستأجر إلى مجموعة فرعية صغيرة عشوائية من العمال أو العقد، فلا يؤثر مستأجر مزعج إلا في المستأجرين القلائل الذين يتشاركون مجموعته الفرعية بالضبط.
- **معالجة [طابور الأولوية](../طابور-الأولوية/)** حين يكون بعض العمل أكثر إلحاحًا، وإن كانت الأولوية وحدها ليست عدلًا: مستأجر مزعج عالي الأولوية ما زال يجوّع أقرانه.
- **قياس عن بعد لكل مستأجر.** وسم كل مقياس، وسجل، وتتبع بمعرّف مستأجر. لا تستطيع إدارة ما لا تستطيع نسبته.

## متى تستخدمه

قبول بعض مخاطر الجار المزعج مقايضة معقولة مقصودة حين:

- **يكون المستأجرون قلة، ومتشابهين، وموثوقين.** قد لا تبرر الفرق الداخلية ذات أعباء العمل المتقاربة ضوابط لكل مستأجر بعد.
- **تهيمن الكلفة ومستويات الخدمة بأفضل جهد.** تستطيع فئة مجانية تشارك السعة بتراخٍ، ما دامت الفئات المدفوعة معزولة عنها.
- **تكون السعة الاحتياطية كبيرة مقارنة بأي مستأجر واحد.** إن كان أكبر مستأجر لا يستطيع استخدام إلا جزء صغير من النظام على الأكثر، فلا يستطيع التنافس إيذاء الآخرين كثيرًا.
- **تتحقق من منتج.** في البداية، اشحن ببنية تحتية مشتركة بسيطة، وقِس الاستخدام لكل مستأجر، وأضف العزل حالما ترى اختلالًا حقيقيًا.

## متى لا تستخدمه

- **حين يكون للمستأجرين مستويات خدمة تعاقدية.** ينبغي ألا يعتمد العملاء الذين يدفعون على سلوك بعضهم بعضًا.
- **حين تختلف أعباء العمل بمراتب أسية.** يجب ألا تتشارك المهام الجماعية والطلبات التفاعلية مجمّعًا غير محدود.
- **حين يشغّل المستأجرون كودًا أو استعلامات لا تتحكم فيها.** التقارير المعرّفة من المستخدم، أو النصوص البرمجية، أو التكاملات قد تستهلك موارد غير محدودة.
- **حين قد يؤثر نمط إخفاق مستأجر واحد في الجميع.** ينبغي ألا تصبح حلقة إعادة محاولة في تكامل عميل واحد حادثة على مستوى النظام أبدًا.

## أنماط ذات صلة

- [تعدد المستأجرين](../تعدد-المستأجرين/): المعمارية التي تجعل الجيران المزعجين ممكنين؛ وهذا النمط المضاد خطرها التشغيلي الرئيسي.
- [الحاجز المانع](../الحاجز-المانع/): يقسم الموارد حتى لا يستنزف مستهلك واحد ما يحتاجه الآخرون.
- [تحديد المعدل](../تحديد-المعدل/): يحد معدل طلبات كل مستأجر عند الحافة.
- [الخنق](../الخنق/): تحكم على مستوى النظام يرفض العمل أو يخفّضه مع نفاد السعة.
- [التجزئة المخلوطة](../التجزئة-المخلوطة/): تحد عدد المستأجرين الذين يتشاركون المصير مع أي مستأجر مزعج منفرد.
- [طوابع النشر](../طوابع-النشر/): تنقل المستأجرين الكبار إلى نسختهم الخاصة من الحزمة.
- [طابور الأولوية](../طابور-الأولوية/): يرتب العمل حسب الأهمية، مكملًا للجدولة العادلة.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): تلطّف الدفعات، لكنها تحتاج عدلًا لكل مستأجر لتتجنب أن تصبح طابور FIFO المشترك في المثال.

## المراجع وقراءات إضافية

- Microsoft، «Noisy Neighbor antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
- Microsoft، «Architect multitenant solutions on Azure»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/overview>
- Microsoft، «Bulkhead pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead>
- David Yanacek، «Fairness in multi-tenant systems»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- Colm MacCárthaigh، «Workload isolation using shuffle-sharding»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 21، «Handling Overload»، الذي يغطي الحدود لكل عميل. <https://sre.google/sre-book/handling-overload/>
- Wikipedia، «Multitenancy». <https://en.wikipedia.org/wiki/Multitenancy>
- Wikipedia، «Cloud computing issues»، الذي يناقش تداخل الأداء بين المستأجرين. <https://en.wikipedia.org/wiki/Cloud_computing_issues>
