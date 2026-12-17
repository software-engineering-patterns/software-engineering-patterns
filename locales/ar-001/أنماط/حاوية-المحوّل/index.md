---
title: حاوية المحوّل
slug: حاوية-المحوّل
category: cloud
kind: pattern
summary: شغّل حاوية مساعدة بجانب تطبيق تترجم مخرجاته الخاصة، مثل المقاييس، أو السجلات، أو إشارات الصحة، إلى الواجهة القياسية التي تتوقعها بقية المنصة.
aliases:
  - حاوية المحوّل
  - رفيق المحوّل
  - المُصدِّر
  - Adapter Container
  - Adapter sidecar
  - Exporter
tags:
  - containers
  - kubernetes
  - observability
  - interoperability
related:
  - الحاوية-الجانبية
  - السفير
  - المحوّل
  - مترجم-الرسائل
  - مقاييس-التطبيق
  - تجميع-السجلات
  - مراقبة-نقطة-نهاية-الصحة
  - طبقة-مكافحة-الفساد
---
# حاوية المحوّل

## ملخص

تعمل حاوية المحوّل بجانب تطبيق وتقدّم ذلك التطبيق للعالم الخارجي عبر واجهة قياسية. فيواصل التطبيق كشف ما كان يكشفه دائمًا (صفحة حالة خاصة، أو تنسيق سجلات مخصص، أو نقطة نهاية JMX)، ويقرأ المحوّل تلك المخرجات ويعيد كشفها بالشكل الذي تتوقعه أنظمة المراقبة، أو التسجيل، أو فحص الصحة لديك. وهي ابنة العم على مستوى العمليات لنمط [المحوّل](../المحوّل/) كائني التوجه و[الحاوية الجانبية](../الحاوية-الجانبية/) متخصص.

## أسماء أخرى

رفيق المحوّل (Adapter sidecar). وفي منظومة Prometheus، يُسمى المحوّل الذي يحوّل الإحصاءات الأصيلة لنظام إلى مقاييس Prometheus «مُصدِّرًا» (exporter).

## الغرض

جعل مجموعة غير متجانسة من التطبيقات تبدو موحدة للمنصة التي تشغّلها، دون تعديل التطبيقات، بوضع منطق الترجمة في حاوية منفصلة تتشارك مضيف التطبيق ودورة حياته.

## المشكلة

يشغّل مستودعك خدمة ملصقات شحن اشتُريت من مورّد قبل عشر سنوات. تقود أسطولًا من طابعات الملصقات عند أرصفة التحميل. تعمل، لكنها تسبق منصة الرصد لديك. فكل خدمة أخرى تكشف المقاييس عند `/metrics` بتنسيق نص [Prometheus](https://en.wikipedia.org/wiki/Prometheus_(software))، وتكتب سجلات JSON، وتجيب مجسّ صحة قياسيًا. أما خدمة الملصقات فتكشف صفحة حالة JSON واحدة بأسماء حقولها الخاصة، وتكتب سجلات نصية متعددة الأسطر، ولا نقطة نهاية صحة لها إطلاقًا.

يريد فريق العمليات لوحة تحكم لعمق طابور الطابعات وتنبيهًا حين تقفز المهام المخفقة، لأن طابعة عالقة عند الرصيف 3 تؤخر كل شاحنة خلفها. ولا تستطيع تغيير شيفرة المورّد. يمكنك تعليم نظام المراقبة فهم صفحة الحالة هذه وحدها، لكن حينها يحمل نظام المراقبة شيفرة تحليل خاصة بالتطبيق، وسيحتاج النظام القديم التالي حالته الخاصة، والذي بعده.

ما تريده أن *تبدو* خدمة الملصقات من الخارج ككل خدمة أخرى، بينما تبقى بالضبط ما هي عليه من الداخل.

## السياق والقوى المؤثرة

- **تريد المنصة واجهة واحدة.** لا تتوسع المراقبة، والتسجيل، وفحص الصحة إلا إن تحدث كل عبء البروتوكول والتنسيق نفسيهما.
- **التطبيقات غير متجانسة.** تكشف البرمجيات القديمة، ومنتجات الموردين، والمكوّنات مفتوحة المصدر كلٌّ منها القياس عن بعد بطريقتها.
- **بعض الشيفرة لا يمكن تغييرها.** لا يمكن تعليم ملفات الموردين الثنائية والأنظمة القديمة المجمّدة تنسيقًا جديدًا.
- **يحتاج منطق الترجمة موطنًا.** داخل التطبيق مستحيل؛ وداخل نظام المراقبة يكسر [فصل الاهتمامات](https://en.wikipedia.org/wiki/Separation_of_concerns) وينمّي حالة خاصة لكل تطبيق.
- **تحتاج الترجمة وصولًا محليًا.** يجب أن يصل المحوّل إلى منفذ الحلقة الراجعة للتطبيق، أو ملفات سجلاته، أو مقابسه، فيجب أن يعمل على المضيف نفسه.
- **الأمانة في خطر.** كل ترجمة قد تُسقط معلومات أو تحرّف الدلالات، مثل معاملة مقياس لحظي عدّادًا.

## الحل

انشر حاوية صغيرة بجانب التطبيق، في الحجيرة أو مجموعة المضيف نفسها، وظيفتها الوحيدة الترجمة. تقرأ مخرجات التطبيق الأصيلة عبر `localhost` أو مجلد مشترك، وتحوّلها، وتكشف النتيجة بالصورة القياسية للمنصة. ولا تتحدث المنصة إلا إلى الواجهة القياسية للمحوّل ولا تتعلم أبدًا الواجهة الأصيلة للتطبيق.

المشاركون:

- **التطبيق الرئيسي**: بلا تغيير. يكشف القياس عن بعد أو الواجهات بتنسيقه الخاص.
- **حاوية المحوّل**: تقرأ الواجهة الأصيلة، وتربط الأسماء، والوحدات، والدلالات، وتقدّم الواجهة الموحدة.
- **القناة المشتركة**: شبكة الحلقة الراجعة، أو مجلد مشترك بملفات السجلات، أو مقبس نطاق Unix.
- **مستهلك المنصة**: كاشط المراقبة، أو جامع السجلات، أو مجسّ الصحة الذي يتوقع الواجهة القياسية.

تختلف أنماط الحاويات الثلاثة على العقدة الواحدة لدى Burns وOppenheimer بالاتجاه. فالرفيق العادي يعزز التطبيق. و[السفير](../السفير/) يقدّم العالم الخارجي للتطبيق بصورة مبسطة، عادةً للاستدعاءات الصادرة. ويفعل المحوّل العكس: بكلمات الورقة، تقدّم المحوّلات «للعالم الخارجي رؤية مبسطة ومتجانسة لتطبيق».

وحاوية المحوّل متميزة أيضًا عن [مترجم الرسائل](../مترجم-الرسائل/)، الذي يحوّل تنسيقات الرسائل بين التطبيقات داخل تدفق تكامل، وعن [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/)، التي تحمي نموذج نطاق من نموذج أجنبي. فشاغل حاوية المحوّل تشغيلي: جعل عبء قابلًا للتشغيل بأدوات مشتركة.

## البنية

```mermaid
flowchart LR
    subgraph Pod["Pod (shared network and volumes)"]
        App["Label service (vendor)"] -- "GET 127.0.0.1:8080/status (custom JSON)" --> Ad["Metrics adapter"]
        App -- "plain-text logs" --> Logs[("Shared volume /var/log/labels")]
    end
    Prom["Monitoring scraper"] -- "GET :9102/metrics" --> Ad
```

يرى كاشط المراقبة نقطة نهاية `/metrics` قياسية على المنفذ 9102. وحين يكشط، يجلب المحوّل JSON الحالة من المورّد عبر الحلقة الراجعة، ويترجم كل حقل إلى مقياس مسمى، ومحدد النوع، وموسوم، ويُرجع النتيجة. ولا تعلم خدمة الملصقات أنها تُرصد بهذه الطريقة. ويستطيع محوّل ثانٍ قراءة مجلد السجلات وإصدار أسطر JSON منظمة لجامع السجلات، باتباع الفكرة نفسها.

## مثال

تُرجع صفحة حالة المورّد JSON مثل `{"uptime_s": 86400, "printers": [{"name": "dock-3", "state": "JAMMED", "printed": 12034, "failed": 41, "queue": 17}]}`. ويترجمها المحوّل مع كل كشط. والترجمة وقت الكشط، بدلًا من مؤقت، تعني أن المقاييس دائمًا بطزاجة الكشط ولا يحمل المحوّل حالة.

```typescript
// label-metrics-adapter.ts: runs as a second container in the label service's pod.
import { createServer } from "node:http";

interface VendorPrinter {
  name: string;
  state: "READY" | "PRINTING" | "JAMMED" | "OFFLINE";
  printed: number; // lifetime count
  failed: number;  // lifetime count
  queue: number;   // jobs waiting now
}

interface VendorStatus {
  uptime_s: number;
  printers: VendorPrinter[];
}

type MetricType = "counter" | "gauge";
interface Sample { labels: Record<string, string>; value: number }
interface Metric { name: string; help: string; type: MetricType; samples: Sample[] }

const VENDOR_STATUS_URL = process.env.VENDOR_STATUS_URL ?? "http://127.0.0.1:8080/status";
const PRINTER_STATES: VendorPrinter["state"][] = ["READY", "PRINTING", "JAMMED", "OFFLINE"];

function escapeLabel(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}

function render(metrics: Metric[]): string {
  const lines: string[] = [];
  for (const metric of metrics) {
    lines.push(`# HELP ${metric.name} ${metric.help}`, `# TYPE ${metric.name} ${metric.type}`);
    for (const { labels, value } of metric.samples) {
      const labelText = Object.entries(labels).map(([k, v]) => `${k}="${escapeLabel(v)}"`).join(",");
      lines.push(`${metric.name}${labelText ? `{${labelText}}` : ""} ${value}`);
    }
  }
  return lines.join("\n") + "\n";
}

function translate(status: VendorStatus): Metric[] {
  const perPrinter = (pick: (p: VendorPrinter) => number): Sample[] =>
    status.printers.map((p) => ({ labels: { printer: p.name }, value: pick(p) }));

  return [
    { name: "label_service_up", help: "Whether the vendor status page answered.", type: "gauge", samples: [{ labels: {}, value: 1 }] },
    { name: "label_service_uptime_seconds", help: "Seconds since the label service started.", type: "gauge", samples: [{ labels: {}, value: status.uptime_s }] },
    { name: "label_jobs_printed_total", help: "Label jobs printed successfully.", type: "counter", samples: perPrinter((p) => p.printed) },
    { name: "label_jobs_failed_total", help: "Label jobs that failed.", type: "counter", samples: perPrinter((p) => p.failed) },
    { name: "label_queue_depth", help: "Label jobs waiting per printer.", type: "gauge", samples: perPrinter((p) => p.queue) },
    {
      name: "label_printer_state",
      help: "1 for the printer's current state, 0 otherwise.",
      type: "gauge",
      samples: status.printers.flatMap((p) =>
        PRINTER_STATES.map((state) => ({ labels: { printer: p.name, state: state.toLowerCase() }, value: p.state === state ? 1 : 0 })),
      ),
    },
  ];
}

async function scrapeVendor(): Promise<Metric[]> {
  try {
    const response = await fetch(VENDOR_STATUS_URL, { signal: AbortSignal.timeout(2_000) });
    if (!response.ok) throw new Error(`Vendor status answered ${response.status}`);
    return translate((await response.json()) as VendorStatus);
  } catch (error) {
    console.error("label adapter: vendor status unavailable", error);
    // Report "down" instead of failing the scrape, so alerts can fire on it.
    return [{ name: "label_service_up", help: "Whether the vendor status page answered.", type: "gauge", samples: [{ labels: {}, value: 0 }] }];
  }
}

createServer(async (req, res) => {
  if (req.method !== "GET" || req.url !== "/metrics") {
    res.writeHead(404).end();
    return;
  }
  const body = render(await scrapeVendor());
  res.writeHead(200, { "content-type": "text/plain; version=0.0.4; charset=utf-8" });
  res.end(body);
}).listen(Number(process.env.METRICS_PORT ?? 9102));
```

لا يتطلب استخدامه شيئًا من خدمة الملصقات. يضيف فريق العمليات الحجيرة إلى تهيئة الكشط (أو يوسمها، بحسب كيفية عمل الاكتشاف في عنقودك) ويكتب التنبيه الذي أراده بلغة المنصة المعتادة. وهذه المخرجات نفسها مفحوصة في اختبار وحدة، حيث تُلتقط معظم علل المحوّلات:

```typescript
import assert from "node:assert/strict";

const sample: VendorStatus = {
  uptime_s: 86_400,
  printers: [{ name: "dock-3", state: "JAMMED", printed: 12_034, failed: 41, queue: 17 }],
};

const text = render(translate(sample));
assert.match(text, /^label_jobs_failed_total\{printer="dock-3"\} 41$/m);
assert.match(text, /^label_printer_state\{printer="dock-3",state="jammed"\} 1$/m);
assert.match(text, /^# TYPE label_queue_depth gauge$/m);
```

لاحظ الخيارات الدلالية التي يتخذها المحوّل. تصبح الأعداد على مدى العمر عدّادات بلاحقة `_total`، فتعمل استعلامات المعدل. ويصبح طول الطابور الحالي مقياسًا لحظيًا. وتصبح حالة الطابعة المعدودة مقياسًا لحظيًا لكل حالة ممكنة، وهي الطريقة المتعارف عليها لتمثيل التعداد بحيث يكون «منذ متى والرصيف 3 عالق» استعلامًا بسيطًا. وهذه القرارات هي القيمة الحقيقية للمحوّل، وهي ما لا يستطيع وكيل عام فعله لك.

## متى تستخدمه

- حين تشغّل تطبيقات لا تستطيع تعديلها (منتجات موردين، أو أنظمة قديمة، أو مكوّنات مفتوحة المصدر) تكشف القياس عن بعد بتنسيقات غير قياسية.
- حين توحّد منصتك على واجهة واحدة للمقاييس، أو السجلات، أو الصحة، وتريد أن يفي بها كل عبء.
- حين تحتاج عدة نسخ من النوع نفسه من التطبيقات الترجمة نفسها، فيمكن إعادة استخدام صورة محوّل واحدة عبرها.
- حين تحتاج الترجمة وصولًا محليًا إلى منفذ التطبيق، أو ملفاته، أو مقابسه.
- حين تريد إبقاء التحليل الخاص بالتطبيق خارج مكوّنات المنصة المشتركة.

## متى لا تستخدمه

- حين تملك التطبيق وتستطيع إضافة الواجهة القياسية مباشرة، مثلًا بمكتبة مقاييس. فالقياس الأصيل أرخص وأكثر أمانة.
- حين تدعم المنصة أصلًا التنسيق الأصيل للتطبيق جيدًا (كثير من الجامعين يقرؤون التنسيقات الشائعة مباشرة).
- حين تكون الترجمة فاقدة لدرجة أن النتيجة تضلل أكثر مما تخبر؛ أصلح المصدر بدلًا من ذلك.
- حين يستطيع مترجم مركزي واحد أداء المهمة بلا وصول محلي، ولا يكون عبء المحوّل لكل حجيرة مبررًا.
- حين يكون الشيء المحوَّل بيانات عمل تتدفق بين الخدمات. فتلك وظيفة [مترجم الرسائل](../مترجم-الرسائل/) أو [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/)، لا محوّل تشغيلي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تبدو التطبيقات غير المتجانسة موحدة للأدوات المشتركة | حاوية إضافية لكل نسخة للتشغيل، والتأمين، والترقية |
| لا تغيير في التطبيق، ما يناسب شيفرة الموردين والقديمة | قد تفقد الترجمة التفاصيل أو تخطئ في الدلالات |
| منطق الترجمة معزول، وقابل للاختبار، وقابل لإعادة الاستخدام | يجب أن يتتبع المحوّل التغييرات في التنسيق الأصيل للتطبيق |
| تبقى مكوّنات المنصة خالية من الحالات الخاصة لكل تطبيق | قفزتان لرصد تطبيق واحد، وشيئان قد يخفقان |
| تستطيع فرق مختلفة امتلاك التطبيق والمحوّل | القياس الأصيل، حين يكون ممكنًا، أبسط وأدق |

التوتر المحوري بين التوحيد والأمانة. يجعل المحوّل كل شيء يبدو متماثلًا، وهذا ما يتيح للوحة تحكم واحدة، ومجموعة قواعد تنبيه واحدة، ودليل مناوبة واحد تغطية الأسطول كله. لكنه لا يستطيع كشف إلا ما يكشفه التطبيق، وكل ربط تفسير. أبقِ المحوّل صادقًا بتبليغه عن إخفاقاته صراحة (المقياس اللحظي `label_service_up` أعلاه)، واختبار الربط مقابل مخرجات حقيقية ملتقطة، وتفضيل القياس الأصيل كلما ملكت الشيفرة.

## ملاحظات التنفيذ

- **كن عديم الحالة حيث تستطيع.** الترجمة عند الطلب تتجنب الذاكرات المؤقتة التي تبيت وتجعل المحوّل قابلًا لإعادة التشغيل بسهولة.
- **بلّغ عن صحة المحوّل والتطبيق منفصلتين.** ينبغي أن ينتج كشط مخفق للتطبيق إشارة «معطّل»، لا نقطة نهاية مفقودة تبدو كأن المحوّل نفسه معطوب.
- **ثبّت التنسيق الأصيل.** التقط عينات حقيقية من مخرجات التطبيق تجهيزات اختبار، وشغّلها مع كل تغيير في المحوّل وكل ترقية للتطبيق.
- **انتبه للكاردينالية.** الوسوم المسحوبة من قيم غير محدودة (معرّفات الطلبات، ومعرّفات المستخدمين) تفجّر عدد المقاييس. اربط الأبعاد المحدودة فقط.
- **استخدم المصدِّرات الموجودة أولًا.** كثير من الأنظمة لها أصلًا محوّلات مُصانة؛ اكتب محوّلك فقط للبرمجيات الداخلية أو الغامضة.
- **تتبع محوّلات السجلات الشكل نفسه.** تتبّع مجلدًا مشتركًا، وحلّل السجلات متعددة الأسطر، وأصدر JSON منظمًا إلى المخرج القياسي، ودع الجامع على مستوى العقدة يلتقطه.

## استخدامات معروفة

- يصون مشروع Prometheus ومجتمعه مصدِّرات كثيرة، مثل mysqld_exporter لـMySQL، تعمل بجانب نظام أو قربه وتترجم إحصاءاته الأصيلة إلى مقاييس Prometheus.
- يقدم Burns وOppenheimer توحيد واجهات المراقبة مثالًا نموذجيًا، مشيرين إلى أن التطبيقات تصدّر المقاييس عبر آليات كثيرة (JMX، وstatsd، وغيرهما).
- يستطيع OpenTelemetry Collector العمل رفيقًا بمستقبِلات لتنسيقات أصيلة كثيرة، مصدّرًا القياس عن بعد ببروتوكول قياسي واحد.
- يُستخدم Fluent Bit وFluentd كثيرًا لتحليل تنسيقات السجلات الخاصة بالتطبيقات إلى سجلات منظمة.

## أنماط ذات صلة

- [الحاوية الجانبية](../الحاوية-الجانبية/): النمط العام؛ وحاوية المحوّل رفيق غرضه الترجمة نحو العالم الخارجي.
- [السفير](../السفير/): الصورة المعكوسة، تبسيط العالم الخارجي للتطبيق بدلًا من تبسيط التطبيق للعالم الخارجي.
- [المحوّل](../المحوّل/): النمط على مستوى الكائنات الذي يحوّل واجهة إلى أخرى داخل عملية.
- [مترجم الرسائل](../مترجم-الرسائل/): يحوّل تنسيقات البيانات بين التطبيقات في نظام مراسلة.
- [مقاييس التطبيق](../مقاييس-التطبيق/): القياس عن بعد الموحد الذي ينتجه محوّل المقاييس.
- [تجميع السجلات](../تجميع-السجلات/): المخزن المركزي الذي تغذيه محوّلات السجلات.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): يستطيع المحوّل تركيب نقطة نهاية صحة قياسية لتطبيق لا يملك واحدة.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): ترجمة على مستوى نموذج النطاق بدلًا من المستوى التشغيلي.

## المراجع وقراءات إضافية

- Brendan Burns وDavid Oppenheimer، «Design patterns for container-based distributed systems»، 8th USENIX Workshop on Hot Topics in Cloud Computing (HotCloud 16)، 2016. <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns، *Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*، O'Reilly Media، 2018، الفصل 4، «Adapters».
- Brendan Burns، «The Distributed System ToolKit: Patterns for Composite Containers»، مدونة Kubernetes، 2015. <https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- توثيق Prometheus، «Exporters and integrations». <https://prometheus.io/docs/instrumenting/exporters/>
- توثيق Prometheus، «Exposition formats». <https://prometheus.io/docs/instrumenting/exposition_formats/>
- توثيق OpenTelemetry، «Collector». <https://opentelemetry.io/docs/collector/>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994، «Adapter».
- ويكيبيديا، «Adapter pattern». <https://en.wikipedia.org/wiki/Adapter_pattern>
