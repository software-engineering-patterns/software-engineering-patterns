---
title: تجميع السجلات
slug: تجميع-السجلات
category: devops
kind: pattern
summary: اجمع سجلات كل نسخة من كل خدمة في مخزن مركزي واحد قابل للبحث، حتى تستطيع التحقيق في السلوك عبر النظام كله.
aliases:
  - تجميع السجلات
  - التسجيل المركزي
  - إدارة السجلات
  - Log Aggregation
  - Centralized logging
  - Log management
tags:
  - observability
  - logging
  - microservices
  - operations
related:
  - التسجيل-المهيكل
  - التتبع-الموزع
  - معرّف-الارتباط
  - مقاييس-التطبيق
  - تتبع-الاستثناءات
  - مسار-التدقيق
  - الحاوية-الجانبية
  - هيكل-الخدمات-المصغرة
---
# تجميع السجلات

## ملخص

يشحن تجميع السجلات مخرجات السجل لكل عملية، وحاوية، ومضيف إلى خدمة مركزية تحللها، وتفهرسها، وتحتفظ بها، وتتيح لك البحث والإنذار عبرها كلها دفعة واحدة. فبدلًا من الدخول إلى اثني عشر جهازًا لتبحث بـgrep في اثني عشر ملفًا، تشغّل استعلامًا واحدًا على الأسطول كله، مرشحًا بالخدمة، أو الوقت، أو معرّف الطلب، أو أي حقل آخر. وهو الأساس الذي يجعل السجلات قابلة للاستخدام حالما يتجاوز النظام حفنة من النسخ.

## أسماء أخرى

التسجيل المركزي (Centralized logging)، وإدارة السجلات (Log management)، أو «خط أنابيب التسجيل». وتسميه كتالوجات أنماط الخدمات المصغرة «Log aggregation».

## الغرض

إتاحة كل حدث سجل من نظام موزع، قصير العمر، وموسّع أفقيًا في مكان واحد، بمتانة وبسرعة تكفيان للتحقيق في الحوادث والإجابة عن الأسئلة التشغيلية.

## المشكلة

تشغّل منصة فوترة 14 خدمة على Kubernetes. لكل خدمة بين 3 و40 كبسولة (pod)، ويستبدل الموسّع الآلي الكبسولات طوال اليوم. ويقول عميل إن فاتورته أُرسلت بالبريد الإلكتروني مرتين أمس نحو الساعة 14:05.

لتعرف السبب، تحتاج سجلات واجهة الفواتير البرمجية، وعامل البريد، والمجدول من تلك الدقيقة. والكبسولات التي عالجت الطلب لم تعد موجودة؛ فحين أزالها الموسّع الآلي، ذهبت سجلات حاوياتها معها. والموجودة منها تحتفظ كلٌّ بضعة ميغابايتات من المخرجات الحديثة على عقدتها. وحتى مع صلاحية الوصول، ستشغّل `kubectl logs` على عشرات الكبسولات، وتخمّن انحراف الساعات بين العقد، وتلصق الأجزاء في محرر نصوص لتصطفها.

وفي الأثناء يسأل فريق الأمان هل حاول أحد تسجيل الدخول بمفتاح واجهة برمجية مسرّب الأسبوع الماضي، وهو ما يتطلب البحث في كل نسخة من البوابة على مدى سبعة أيام. وتلك البيانات ذهبت ببساطة.

السجلات التي تعيش فقط حيث كُتبت عابرة، ومبعثرة، ومستحيلة الربط.

## السياق والقوى المؤثرة

- **النسخ عابرة.** تأخذ الحاويات، والدوال عديمة الخوادم، والأجهزة الافتراضية الموسّعة آليًا أقراصها المحلية معها.
- **الأسئلة تمتد عبر الخدمات.** نادرًا ما تبقى الحوادث داخل مكون واحد، فتحتاج رؤية سجلات عدة خدمات جنبًا إلى جنب على خط زمني واحد.
- **الحجم كبير ومتقطع الاندفاع.** كثيرًا ما تضاعف الحادثة حجم السجلات بالضبط حين تكون أحوج ما تكون إلى أن يواكب خط الأنابيب.
- **يجب ألا يضر التسجيل بالتطبيق.** يجب ألا تعطل خلفية سجلات بطيئة أو غير متاحة معالجة الطلبات أو تُسقط الخدمة أبدًا.
- **الاحتفاظ يكلف مالًا ويحمل مخاطرة.** الاحتفاظ بكل شيء إلى الأبد مكلف، وقد تحتوي السجلات بيانات شخصية خاضعة للتنظيم.
- **المستهلكون المختلفون يريدون أشياء مختلفة.** يريد المطورون سجلات حديثة مفصلة؛ ويريد الأمان احتفاظًا طويلًا بمجموعة جزئية؛ ولا تريد المالية شيئًا من الكلفة.

## الحل

عامل السجلات تيار أحداث تكتبه كل عملية ويحمله خط أنابيب منفصل بعيدًا. يكتب التطبيق حدثًا واحدًا في كل سطر إلى المخرج القياسي (أو إلى مقبس أو ملف محلي)، كما يوصي The Twelve-Factor App. ويقرأ وكيل جمع على كل عقدة، أو [حاوية جانبية](../الحاوية-الجانبية/) بجانب كل عملية، تلك التيارات، ويضيف بيانات وصفية لا يعرفها التطبيق (العقدة، والكبسولة، والمنطقة، وإصدار النشر)، ويمرر الأحداث إلى خط أنابيب مركزي. ويحلل خط الأنابيب الأحداث ويوحّدها، وينقّح الحقول الحساسة، ويكتبها إلى مخزن مبني للبحث في البيانات المرتبة زمنيًا. وتتيح واجهة استعلام للناس البحث، وبناء اللوحات، وتعريف الإنذارات.

المشاركون:

- **المنتجون**: عمليات التطبيق التي تصدر أحداث السجل، ويُفضّل أن تكون سجلات [تسجيل مهيكل](../التسجيل-المهيكل/).
- **المجمّع أو الوكيل**: يتتبع المخرجات، ويخزنها مؤقتًا على القرص إن انقطعت الشبكة، ويثريها، ويمررها. وFluent Bit، وVector، وOpenTelemetry Collector اختيارات شائعة.
- **النقل والمخزن المؤقت**: كثيرًا ما يكون طابورًا أو سجلًا متينًا مثل Kafka بين المجمّعات والتخزين، يمتص الاندفاعات ويفصل الاستيعاب عن الفهرسة.
- **مرحلة المعالجة**: تحليل الأسطر غير المهيكلة، وتوحيد أسماء الحقول، وتنقيح الأسرار والبيانات الشخصية، وإسقاط الضجيج، والتوجيه حسب النوع.
- **التخزين والفهرس**: فهرس نص كامل (Elasticsearch، وOpenSearch)، أو مخزن كائنات مفهرس بالتسميات (Grafana Loki)، أو قاعدة بيانات عمودية، عادةً بطبقات ساخنة، ودافئة، وأرشيفية.
- **الاستعلام، والتصوير، والإنذار**: حيث يقرأ الناس وقواعد الإنذار البيانات.

لا يفرض النمط صيغة سجل، لكن قيمته تعتمد عليها كثيرًا. فتجميع أسطر نص حر يعطيك grep على مستوى الأسطول. وتجميع أحداث مهيكلة بأسماء حقول متسقة يعطيك قاعدة بيانات قابلة للاستعلام لكل ما فعله نظامك.

## البنية

```mermaid
flowchart LR
    subgraph NodeA[Node A]
        A1[invoice-api pod] -->|stdout| AG1[Agent]
        A2[email-worker pod] -->|stdout| AG1
    end
    subgraph NodeB[Node B]
        B1[scheduler pod] -->|stdout| AG2[Agent]
    end
    J[Batch job, no agent] -->|HTTPS, batched| IN
    AG1 -->|enrich, buffer| IN[Ingestion buffer]
    AG2 -->|enrich, buffer| IN
    IN --> PR[Processing:<br/>parse, redact, route]
    PR --> HOT[(Hot index:<br/>7 days)]
    PR --> ARC[(Archive:<br/>1 year)]
    HOT --> Q[Search, dashboards, alerts]
```

لا تكتب التطبيقات إلا أسطرًا. ويلتقطها الوكلاء على كل عقدة، ويضيفون بيانات Kubernetes الوصفية، ويمررونها مع تخزين مؤقت محلي. ويُلطّف مخزن استيعاب مؤقت متين الاندفاعات. وتفرض مرحلة المعالجة المخطط وقواعد التنقيح في مكان واحد، ثم توجه الأحداث إلى طبقة ساخنة قابلة للبحث وأرشيف رخيص. وأعباء العمل التي لا وكيل عقدة لها، مثل بعض المهام الدفعية أو الدوال عديمة الخوادم، تشحن مباشرة إلى نقطة الاستيعاب.

## مثال

للخدمات طويلة العمر على منصة فيها وكلاء عقد، يكاد جانب التطبيق من تجميع السجلات يكون لا شيء: اكتب كائن JSON واحدًا في كل سطر إلى stdout ودع الوكيل يفعل الباقي. ويظهر كود التطبيق المثير للاهتمام حيث لا وكيل، مثل مهمة دفعية ليلية على مشغّل مُدار. هناك، يجب أن يشحن التطبيق سجلاته بنفسه دون أن يدع مسار التسجيل يعرّض المهمة للخطر. والشاحن أدناه يجمّع السجلات دفعات، ويحد ذاكرته، ويعيد المحاولة مع تراجع، وينقّح الحقول الحساسة، ويبلّغ عن خسائره بدلًا من إخفائها.

```typescript
type Level = "debug" | "info" | "warn" | "error";

interface LogRecord {
  timestamp: string;
  level: Level;
  message: string;
  [field: string]: unknown;
}

interface ShipperOptions {
  endpoint: string;                      // central intake URL
  resource: Readonly<Record<string, string>>; // who is logging: service, environment, host
  maxBatchSize: number;
  maxBufferedRecords: number;
  flushIntervalMs: number;
}

const SENSITIVE_KEY = /^(password|authorization|api_key|card_number|cvv|token|secret)$/i;

function redact(fields: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(fields).map(([key, value]) => [key, SENSITIVE_KEY.test(key) ? "[REDACTED]" : value]),
  );
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class LogShipper {
  private buffer: LogRecord[] = [];
  private dropped = 0;
  private inFlight: Promise<void> | undefined;
  private readonly timer: ReturnType<typeof setInterval>;

  constructor(private readonly options: ShipperOptions) {
    this.timer = setInterval(() => void this.flush(), options.flushIntervalMs);
  }

  log(level: Level, message: string, fields: Record<string, unknown> = {}): void {
    if (this.buffer.length >= this.options.maxBufferedRecords) {
      // Never block or grow without bound: sacrifice the least important record.
      const victim = this.buffer.findIndex((r) => r.level === "debug" || r.level === "info");
      if (victim === -1 && level !== "error") {
        this.dropped++;
        return;
      }
      this.buffer.splice(victim === -1 ? 0 : victim, 1);
      this.dropped++;
    }
    this.buffer.push({
      ...this.options.resource,
      ...redact(fields),
      timestamp: new Date().toISOString(),
      level,
      message,
    });
    if (this.buffer.length >= this.options.maxBatchSize) void this.flush();
  }

  flush(): Promise<void> {
    this.inFlight ??= this.drain().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  async close(): Promise<void> {
    clearInterval(this.timer);
    await this.flush();
  }

  private async drain(): Promise<void> {
    while (this.buffer.length > 0 || this.dropped > 0) {
      const batch = this.buffer.splice(0, this.options.maxBatchSize);
      if (this.dropped > 0) {
        batch.push({
          ...this.options.resource,
          timestamp: new Date().toISOString(),
          level: "warn",
          message: "log records dropped by shipper",
          dropped_count: this.dropped,
        });
        this.dropped = 0;
      }
      if (!(await this.send(batch))) {
        this.dropped += batch.length; // reported in the next successful batch
        return;
      }
    }
  }

  private async send(batch: readonly LogRecord[]): Promise<boolean> {
    const body = batch.map((record) => JSON.stringify(record)).join("\n"); // NDJSON
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const response = await fetch(this.options.endpoint, {
          method: "POST",
          headers: { "content-type": "application/x-ndjson" },
          body,
          signal: AbortSignal.timeout(5_000),
        });
        if (response.ok) return true;
        if (response.status < 500 && response.status !== 429) return false; // not retryable
      } catch {
        // Network error or timeout: retry below.
      }
      await sleep(250 * 2 ** attempt + Math.random() * 100);
    }
    return false;
  }
}
```

تستخدمه مهمة الفوترة الليلية مثل أي مسجّل، وتغلقه قبل الخروج حتى لا تضيع الدفعة الأخيرة:

```typescript
interface Customer { id: string; billingEmail: string }

declare function loadBillableCustomers(runDate: string): Promise<Customer[]>;
declare function generateInvoice(customer: Customer, runDate: string): Promise<{ invoiceId: string; totalCents: number }>;

const logs = new LogShipper({
  endpoint: "https://logs-intake.internal.example.com/v1/ingest",
  resource: { "service.name": "invoice-batch", "deployment.environment": "production", "host.name": "runner-7" },
  maxBatchSize: 500,
  maxBufferedRecords: 10_000,
  flushIntervalMs: 2_000,
});

export async function runNightlyInvoicing(runDate: string): Promise<void> {
  const runId = crypto.randomUUID();
  const customers = await loadBillableCustomers(runDate);
  logs.log("info", "invoicing run started", { run_id: runId, run_date: runDate, customer_count: customers.length });

  let failures = 0;
  for (const customer of customers) {
    try {
      const invoice = await generateInvoice(customer, runDate);
      logs.log("info", "invoice generated", { run_id: runId, customer_id: customer.id, invoice_id: invoice.invoiceId, total_cents: invoice.totalCents });
    } catch (error) {
      failures++;
      logs.log("error", "invoice generation failed", {
        run_id: runId,
        customer_id: customer.id,
        error_message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  logs.log(failures > 0 ? "warn" : "info", "invoicing run finished", { run_id: runId, failures });
  await logs.close();
}
```

حالما تصل هذه الأحداث إلى المخزن المركزي، يصبح سؤال البريد المكرر من المشكلة استعلامًا واحدًا: رشّح على `customer_id` ونافذة خمس دقائق عبر كل الخدمات، ورتّب بالطابع الزمني، واقرأ القصة. ويجمع الحقل `run_id` كل حدث من تشغيل واحد، ويخبرك تحذير `dropped_count` بصدق حين تكون الصورة ناقصة.

## متى تستخدمه

- تشغّل أكثر من بضع نسخ من أي شيء، خاصة على حاويات، أو مجموعات توسيع آلي، أو منصات عديمة الخوادم حيث الأقراص المحلية عابرة.
- تتطلب التحقيقات بانتظام قراءة سجلات عدة خدمات معًا.
- تحتاج احتفاظًا يتجاوز عمر النسخة، لتصحيح الأخطاء، أو التحقيقات الأمنية، أو الامتثال.
- تريد إنذارات على أنماط السجلات (قفزة في إخفاقات المصادقة، أو رسالة خطأ محددة) عبر الأسطول.
- تحتاج عدة فرق وصولًا ذاتي الخدمة إلى تشخيصات الإنتاج دون وصول بالطرفية (shell) إلى مضيفات الإنتاج.

## متى لا تستخدمه

- لتطبيق صغير واحد على خادم واحد طويل العمر، حيث تخدمك الملفات المحلية مع التدوير و`grep` جيدًا وخط الأنابيب عبء محض.
- مصدرًا رئيسيًا للأرقام. عدّ الطلبات أو حساب مئينات الكمون من السجلات بطيء ومكلف؛ أصدر [مقاييس التطبيق](../مقاييس-التطبيق/) بدلًا من ذلك.
- نظام سجل للأحداث الحرجة للأعمال مثل المدفوعات أو الوصول إلى البيانات المنظمة. تُسقط خطوط الأنابيب وتعاين؛ استخدم [مسار التدقيق](../مسار-التدقيق/) بضمانات متانته الخاصة.
- لمخرجات تصحيح عالية الحجم لن تستعلم عنها أبدًا. تجميعها يكلف مالًا حقيقيًا؛ أطفئها، أو عاينها عند المصدر.
- حين تمنع قواعد إقامة البيانات نقل سجلات معينة إلى منطقة مركزية، ما لم تصمم مخازن إقليمية واستعلامات اتحادية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| مكان واحد للبحث في كل الخدمات، ونسخها الماضية والحالية | الاستيعاب، والفهرسة، والاحتفاظ كلفة مستمرة كبيرة |
| ينجو من تبدّل النسخ ويدعم الاحتفاظ الطويل | نظام حرج آخر يجب تشغيله، وتوسيعه، وتأمينه |
| تجعل الخطوط الزمنية عبر الخدمات التحقيق في الحوادث سريعًا | يركّز المخزن المركزي البيانات الحساسة ويصبح هدفًا جذابًا |
| يمكّن الإنذار واللوحات المبنية على السجلات | يعني تأخر خط الأنابيب وإسقاطاته أن السجلات قد تتأخر أو تنقص أثناء الحوادث |
| وصول ذاتي الخدمة دون وصول بالطرفية إلى الإنتاج | دون مخطط مشترك، تبقى الاستعلامات عبر صيغ الفرق مؤلمة |

التوتر المحوري بين الاكتمال والكلفة. كل حقل تحتفظ به وكل يوم تبقيه فيه يضيف إلى فاتورة تنمو مع حركة المرور، بينما كل سطر تُسقطه قد تحتاجه في الحادثة القادمة. أدِر ذلك صراحة: اجعل السجلات مهيكلة حتى تُضغط ويُستعلم عنها جيدًا، واضبط مستويات السجل بتعقل، وعاين الأحداث المتكررة عالية الحجم عند المصدر، وقسّم التخزين طبقات حسب العمر، وأعطِ كل فئة من السجلات مدة احتفاظ مختارة حسب غرضها لا حسب القيمة الافتراضية.

## ملاحظات التنفيذ

- **اكتب إلى stdout، لا إلى الشبكة، في الخدمات طويلة العمر.** دع وكيل المنصة يتولى التخزين المؤقت، وإعادات المحاولة، والضغط العكسي. واشحن مباشرة فقط حيث لا وكيل، كما في المثال.
- **لا تعطّل مسار الطلب أبدًا بسبب التسجيل.** يجب أن تكون المخازن المؤقتة محدودة، ويجب أن تكون السياسة حين تمتلئ (أسقط التصحيح أولًا، وعُدّ الإسقاطات) مقصودة.
- **ضمّن حقول الارتباط في كل مكان.** يتيح لك معرّف طلب، أو الأفضل معرّف الأثر من [التتبع الموزع](../التتبع-الموزع/)، الانتقال من أثر إلى سجلاته. وانظر أيضًا [معرّف الارتباط](../معرّف-الارتباط/).
- **نقّح مركزيًا وعند المصدر.** نقّح في التطبيق حيث تعرف الدلالات، ومرة أخرى في مرحلة المعالجة شبكةَ أمان. وتسرد OWASP Logging Cheat Sheet ما يجب ألا يُسجّل أبدًا.
- **اتفقوا على أسماء الحقول.** تبنّ مخططًا مشتركًا، مثل الاصطلاحات الدلالية لـOpenTelemetry أو Elastic Common Schema، حتى تعني `service.name` الشيء نفسه في كل مكان.
- **استخدم طوابع زمنية بتوقيت UTC بدقة دون الثانية**، يولّدها المنتج، وحافظ على سلامة مزامنة الساعات على المضيفات.
- **راقب خط الأنابيب نفسه.** تتبّع تأخر الاستيعاب، والأحداث المُسقطة، وإخفاقات التحليل مقاييسَ؛ فانقطاع التسجيل الصامت يُكتشف في أسوأ لحظة.
- **تحكّم في الوصول.** كثيرًا ما تحتوي السجلات معرّفات وأحيانًا بيانات شخصية. قيّد من يستطيع الاستعلام عن أي فهارس، ودقّق الوصول.

## استخدامات معروفة

- يُستخدم Elastic Stack (Elasticsearch، وLogstash، وKibana، وBeats) وفرعه OpenSearch على نطاق واسع لتجميع السجلات بالنص الكامل.
- لا يفهرس Grafana Loki إلا التسميات ويخزن أجزاء السجلات المضغوطة في تخزين كائنات، مقايضًا مرونة الاستعلام بكلفة أقل.
- Fluentd وFluent Bit (مشروعا CNCF)، وVector، وOpenTelemetry Collector وكلاء جمع ومعالجة شائعون.
- توثّق Kubernetes وكلاء التسجيل على مستوى العقدة والحاويات الجانبية معماريات تسجيل قياسية للعنقود.
- تقدم خدمات مُدارة كثيرة تجميع السجلات جاهزًا، منها Amazon CloudWatch Logs، وAzure Monitor Logs، وGoogle Cloud Logging لدى مزودي السحابة، إلى جانب منتجات تجارية مستقلة مثل Splunk وDatadog Log Management.
- بروتوكول syslog، المعيّر في RFC 5424، صيغة أقدم وما زالت شائعة لتمرير السجلات إلى خادم مركزي.

## أنماط ذات صلة

- [التسجيل المهيكل](../التسجيل-المهيكل/): الصيغة التي تحوّل السجلات المجمّعة من نص إلى أحداث قابلة للاستعلام؛ ويكاد الاثنان يُستخدمان معًا دائمًا.
- [التتبع الموزع](../التتبع-الموزع/): يوفر معرّف الأثر الذي يربط أسطر السجل من خدمات كثيرة بطلب واحد.
- [معرّف الارتباط](../معرّف-الارتباط/): المعرّف المشترك الأدنى الذي يجعل البحث في السجلات عبر الخدمات ممكنًا.
- [مقاييس التطبيق](../مقاييس-التطبيق/): الإشارة الأرخص للعد والإنذار؛ وتفسر السجلات ما تكتشفه المقاييس.
- [تتبع الاستثناءات](../تتبع-الاستثناءات/): يجمّع الأخطاء ويزيل تكرارها، وهو ما تفعله السجلات المجمّعة الخام بشكل سيئ.
- [مسار التدقيق](../مسار-التدقيق/): سجل متين يكشف العبث لأحداث الأعمال، متميز عن السجلات التشغيلية.
- [الحاوية الجانبية](../الحاوية-الجانبية/): أحد خيارات النشر لوكيل الجمع.
- [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/): يدمج إعدادات التسجيل وحقوله في كل خدمة.

## المراجع وقراءات إضافية

- Chris Richardson، «Pattern: Log aggregation»، microservices.io. <https://microservices.io/patterns/observability/application-logging.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 11، «Developing production-ready services». <https://www.manning.com/books/microservices-patterns>
- Adam Wiggins، «The Twelve-Factor App: XI. Logs». <https://12factor.net/logs>
- توثيق Kubernetes، «Logging Architecture». <https://kubernetes.io/docs/concepts/cluster-administration/logging/>
- Microsoft، «Best practices for monitoring and diagnostics»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/monitoring>
- OWASP، «Logging Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- R. Gerhards، «The Syslog Protocol»، RFC 5424، IETF، 2009. <https://www.rfc-editor.org/rfc/rfc5424>
- Jay Kreps، *I Heart Logs: Event Data, Stream Processing, and Data Integration*، O'Reilly، 2014.
- توثيق Grafana Loki. <https://grafana.com/docs/loki/latest/>
- Wikipedia، «Log management». <https://en.wikipedia.org/wiki/Log_management>
