---
title: خدمة واحدة لكل مضيف
slug: خدمة-واحدة-لكل-مضيف
category: microservices
kind: pattern
summary: انشر كل نسخة خدمة على مضيفها، ماديًا كان أو افتراضيًا، حتى تكون معزولة تمامًا عن استخدام الخدمات الأخرى للموارد، واعتمادياتها، وإخفاقاتها.
aliases:
  - خدمة واحدة لكل مضيف
  - نسخة خدمة واحدة لكل مضيف
  - نسخة خدمة لكل آلة افتراضية
  - Single Service per Host
  - Single Service Instance per Host
  - Service Instance per VM
tags:
  - microservices
  - deployment
  - isolation
  - infrastructure
related:
  - خدمة-لكل-حاوية
  - البنية-التحتية-غير-القابلة-للتغيير
  - الحاجز-المانع
  - الجار-المزعج
  - دمج-موارد-الحوسبة
  - المعمارية-عديمة-الخوادم
  - مراقبة-نقطة-نهاية-الصحة
---
# خدمة واحدة لكل مضيف

## ملخص

ينشر نمط الخدمة الواحدة لكل مضيف نسخة خدمة واحدة بالضبط على كل مضيف، سواء كان ذلك المضيف [خادمًا ماديًا](https://en.wikipedia.org/wiki/Bare-metal_server) أو [آلة افتراضية](https://en.wikipedia.org/wiki/Virtual_machine). وتحصل النسخة على نظام التشغيل، والمعالج، والذاكرة، والقرص، والشبكة كلها لنفسها. فتشتري عزلًا قويًا وعمليات بسيطة لكل مضيف، وتدفع ثمنه استغلالًا أقل وتجهيزًا أبطأ من حزم عدة خدمات معًا.

## أسماء أخرى

نسخة خدمة واحدة لكل مضيف (Single Service Instance per Host). وحين تكون المضيفات آلات افتراضية مبنية من صورة لكل خدمة، يسمي Chris Richardson المتغير نسخة خدمة لكل آلة افتراضية (Service Instance per VM).

## الغرض

عزل كل نسخة خدمة عن كل ما عداها على مستوى المضيف، حتى لا يستطيع استهلاك خدمة للموارد، وإصدارات مكتباتها، وتهيئتها، وانهياراتها التأثير في أخرى.

## المشكلة

تشغّل شركة مدفوعات خدماتها على مجمّع خوادم مشتركة كبيرة. تعمل خدمة تقييم الاحتيال، وخدمة دفتر الأستاذ، ومولّد الكشوف جنبًا إلى جنب على كل آلة. وفي نهاية كل شهر، يصيّر مولّد الكشوف ملايين ملفات PDF ويُشبع المعالجات؛ فيتضاعف تأخير تقييم الاحتيال وتبدأ المعاملات بتجاوز مهلها. وبعد أسبوع، يكسر ترقيع لنظام التشغيل يحتاجه مشغّل قاعدة بيانات دفتر الأستاذ مكتبة أصيلة يعتمد عليها تقييم الاحتيال. ثم يطلق تسرب ذاكرة في مولّد الكشوف قاتل نفاد الذاكرة في النواة، الذي يختار عملية دفتر الأستاذ.

لكل حادثة سبب جذري مختلف، وكلها تتشارك واحدًا: خدمات غير ذات صلة تتنافس على المضيف نفسه. فلا تستطيع التفكير في سعة خدمة واحدة، أو اعتمادياتها، أو أنماط إخفاقها دون معرفة ما يصادف أنه مجدول بجانبها. وهذه مشكلة [الجار المزعج](../الجار-المزعج/) في أكثر صورها مباشرة.

## السياق والقوى المؤثرة

- **تختلف الخدمات في ملامح الموارد.** يتداخل العمل الدفعي المقيد بالمعالج ومعالجة الطلبات الحساسة للتأخير تداخلًا سيئًا حين يتجاوران.
- **تتعارض الاعتماديات.** قد تحتاج خدمات مختلفة إصدارات بيئة تشغيل، أو حزم نظام تشغيل، أو إعدادات نواة مختلفة.
- **ينبغي أن تبقى الإخفاقات محتواة.** ينبغي ألا يبلغ انهيار، أو تسرب، أو اختراق في خدمة واحدة خدمة أخرى.
- **الاستغلال يكلف مالًا.** المضيفات المخصصة كثيرًا ما تكون قليلة الاستخدام، خصوصًا للخدمات الصغيرة.
- **سرعة التجهيز مهمة.** يستغرق بدء آلة افتراضية عشرات الثواني إلى دقائق؛ والتوسع والنشرات أبطأ منها مع وحدات أخف.
- **ينبغي أن تكون العمليات بسيطة.** خدمة واحدة لكل مضيف تعني أن المراقبة، وتخطيط السعة، والتصحيح تنطبق واحدًا لواحد على الآلات.

## الحل

أعطِ كل نسخة خدمة مضيفها. ابنِ صورة مضيف لكل إصدار خدمة (كثيرًا صورة آلة افتراضية مخبوز فيها الخدمة، وبيئة تشغيلها، ووكلاء تهيئتها)، وأطلق مضيفًا لكل نسخة، وتوسّع بإضافة المضيفات أو إزالتها. ويوزع موازن حمل الحركة على مضيفات الخدمة.

المشاركون:

- **مضيف الخدمة**: خادم مادي أو آلة افتراضية تشغّل نسخة خدمة واحدة بالضبط ووكلاءها الداعمين (شاحن السجلات، ووكيل المقاييس).
- **صورة المضيف**: [صورة آلة](https://en.wikipedia.org/wiki/Virtual_machine_image) تحوي نظام التشغيل، وبيئة التشغيل، وبناء الخدمة. وبناء صورة جديدة لكل إصدار واستبدال المضيفات بدلًا من ترقيعها هو [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/).
- **مجموعة التوسع**: مجموعة مضيفات خدمة واحدة، يحدد حجمها سياسة توسع تلقائي.
- **موازن الحمل**: يوجّه الطلبات إلى المضيفات السليمة، باستخدام نقطة نهاية صحة الخدمة.

لأن النسخة تملك المضيف، تستطيع الخدمة تحجيم نفسها على الآلة: عدد العمال من عدد المعالجات، وأحجام الكومة والذاكرة المؤقتة من إجمالي الذاكرة، وهكذا. وهذه العاقبة الرئيسية على جانب التطبيق لهذا النمط.

## البنية

```mermaid
flowchart TB
    lb[Load balancer]
    subgraph fraud["Fraud Scoring scaling group"]
        h1["VM 1: fraud-scoring v42"]
        h2["VM 2: fraud-scoring v42"]
    end
    subgraph ledger["Ledger scaling group"]
        h3["VM 3: ledger v17"]
        h4["VM 4: ledger v17"]
    end
    img1[(Image: fraud-scoring v42)] -.launches.-> h1
    img1 -.launches.-> h2
    img2[(Image: ledger v17)] -.launches.-> h3
    img2 -.launches.-> h4
    lb --> h1
    lb --> h2
    lb --> h3
    lb --> h4
```

لكل خدمة صورتها ومجموعة مضيفاتها. ويبني الإصدار صورة جديدة ويدحرج المضيفات إليها. ولا يشغّل أي مضيف خدمتين أبدًا، فالسعة والإخفاقات لكل خدمة بحكم البناء.

## مثال

شيفرة جانب التطبيق لهذا النمط تتعلق بامتلاك الآلة. يشغّل الإقلاع أدناه خدمة تقييم الاحتيال على آلة افتراضية مخصصة. ويتفرع عاملًا لكل معالج متاح بوحدة `cluster` في Node، ويحجّم ذاكرة نماذج مؤقتة في الذاكرة من ذاكرة المضيف، ويكشف نقطة نهاية صحة لموازن الحمل، ويصرّف بنظافة حين تنهي مجموعة التوسع التلقائي المضيف.

```typescript
import cluster from "node:cluster";
import { availableParallelism, totalmem, hostname } from "node:os";
import { createServer } from "node:http";

const PORT = Number(process.env.PORT ?? 8080);
const DRAIN_MS = 25_000; // shorter than the scaling group's termination timeout

interface Transaction { id: string; amountCents: number; merchantCategory: string; country: string }
interface FraudModel { score(txn: Transaction): number }

class ModelCache {
  private models = new Map<string, { model: FraudModel; bytes: number }>();
  private used = 0;
  constructor(private readonly budgetBytes: number) {}

  async get(category: string): Promise<FraudModel> {
    const hit = this.models.get(category);
    if (hit) {
      this.models.delete(category); // refresh recency
      this.models.set(category, hit);
      return hit.model;
    }
    const loaded = await loadModel(category);
    while (this.used + loaded.bytes > this.budgetBytes && this.models.size > 0) {
      const [oldest, entry] = this.models.entries().next().value as [string, { bytes: number }];
      this.models.delete(oldest);
      this.used -= entry.bytes;
    }
    this.models.set(category, loaded);
    this.used += loaded.bytes;
    return loaded.model;
  }
}

declare function loadModel(category: string): Promise<{ model: FraudModel; bytes: number }>;

if (cluster.isPrimary) {
  // We own the host: use every CPU, leave one for agents on larger machines.
  const cpus = availableParallelism();
  const workers = cpus > 4 ? cpus - 1 : cpus;
  console.log(JSON.stringify({ msg: "starting", host: hostname(), workers }));
  for (let i = 0; i < workers; i++) cluster.fork({ WORKER_COUNT: String(workers) });

  let stopping = false;
  cluster.on("exit", (worker, code) => {
    if (!stopping) {
      console.error(JSON.stringify({ msg: "worker died, replacing", pid: worker.process.pid, code }));
      cluster.fork({ WORKER_COUNT: String(workers) });
    }
  });

  process.on("SIGTERM", () => {
    stopping = true;
    for (const worker of Object.values(cluster.workers ?? {})) worker?.send("drain");
    setTimeout(() => process.exit(0), DRAIN_MS).unref();
  });
} else {
  // Give each worker an equal share of roughly half the host's memory for model caching.
  const workerCount = Number(process.env.WORKER_COUNT ?? availableParallelism());
  const cacheBudgetBytes = Math.floor((totalmem() * 0.5) / workerCount);
  const modelCache = new ModelCache(cacheBudgetBytes);
  let draining = false;

  const server = createServer(async (req, res) => {
    if (req.url === "/health") {
      res.writeHead(draining ? 503 : 200).end(draining ? "draining" : "ok");
      return;
    }
    if (req.method === "POST" && req.url === "/score") {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      const txn = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Transaction;
      const model = await modelCache.get(txn.merchantCategory);
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ score: model.score(txn) }));
      return;
    }
    res.writeHead(404).end();
  });
  server.listen(PORT); // workers share the port through the primary

  const drain = () => {
    if (draining) return;
    draining = true; // health check fails, load balancer stops sending traffic
    server.close(() => process.exit(0));
    server.closeIdleConnections();
  };
  process.on("message", (msg) => { if (msg === "drain") drain(); });
  process.on("SIGTERM", drain); // some supervisors signal every process in the group
}
```

لن يكون أيٌّ من قرارات التحجيم هذه آمنًا على مضيف مشترك: ثلاث خدمات تفترض كلٌّ منها أنها قد تستخدم نصف الذاكرة هي الطريقة التي يتدخل بها قاتل نفاد الذاكرة. وعلى مضيف مخصص، هي ببساطة استخدام جيد لما دفعت ثمنه.

يعيش جانب البنية التحتية خارج TypeScript. يستخدم خط إنتاج أداة مثل HashiCorp Packer لخبز صورة آلة تحوي نظام التشغيل، وNode.js، والخدمة المبنية، ووكلاء السجلات والمقاييس. وينشئ النشر تهيئة إطلاق جديدة تشير إلى الصورة الجديدة ويستبدل المضيفات في مجموعة التوسع تدريجيًا، مع فحص صحة موازن الحمل بوابةً لكل خطوة.

## متى تستخدمه

- حين تكون للخدمات ملامح موارد مختلفة جدًا أو ثقيلة جدًا تتداخل حين تتجاور.
- حين تحتاج عزلًا قويًا للأمان أو الامتثال، مثلًا فصل معالجة بيانات حاملي البطاقات عن كل شيء آخر.
- حين تحتاج خدمة تخصيصًا على مستوى المضيف: معاملات نواة، أو عتادًا خاصًا مثل وحدات GPU، أو نظام تشغيل معينًا.
- حين يكون لديك خدمات قليلة كبيرة نسبيًا، فتكون خسارة الاستغلال صغيرة.
- حين لا تشغّل بعد منصة حاويات وتريد نموذج نشر بسيطًا ومفهومًا جيدًا على الآلات الافتراضية.

## متى لا تستخدمه

- حين تشغّل خدمات صغيرة كثيرة. فتخصيص آلة افتراضية لكلٍّ منها يهدر المال؛ و[خدمة لكل حاوية](../خدمة-لكل-حاوية/) يحزمها بكثافة أكبر بكثير مع عزلها.
- حين تحتاج التوسع للخارج في ثوانٍ. فأزمنة إقلاع الآلات الافتراضية تجعل امتصاص الدفقات مكلفًا.
- حين يكون عبء عملك متقطعًا وموجهًا بالأحداث. فقد تلائم [المعمارية عديمة الخوادم](../المعمارية-عديمة-الخوادم/) أفضل.
- حين تهيمن التكلفة والخدمات خفيفة. فـ[دمج موارد الحوسبة](../دمج-موارد-الحوسبة/) يذهب عمدًا في الاتجاه الآخر.
- حين تفتقد منظمتك أتمتة بناء الصور والأساطيل. فالمضيفات المخصصة المدارة يدويًا تصبح سريعًا ندفات ثلج فريدة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| أقوى عزل عملي بين الخدمات | استغلال منخفض؛ مضيفات كثيرة خاملة في معظم الوقت |
| لا تعارضات اعتماديات أو نواة بين الخدمات | بطيء التجهيز، والنشر، والتوسع مقارنة بالحاويات |
| ينطبق تخطيط السعة والمراقبة مباشرة على المضيفات | مضيفات أكثر للترقيع، والمراقبة، والدفع |
| تستطيع الخدمات ضبط نفسها على الآلة كلها | قد تكون صور كل خدمة كبيرة وبطيئة البناء |
| نموذج ذهني بسيط للعمليات والتصحيح | تهدر الخدمات الصغيرة معظم الحد الأدنى لحجم مضيفها |

التوتر المحوري العزل مقابل الكفاءة. تحصل كل خدمة على آلة كاملة، ما يزيل فئة كاملة من التداخل ويجعل سلوك كل نسخة متوقعًا. والثمن سعة خاملة وعمليات أبطأ. كانت تلك المقايضة سهلة في الحقبة التي سبقت نضج الحاويات؛ واليوم، تعطي الحاويات معظم العزل بجزء من العبء، فمن الأفضل حفظ المضيفات المخصصة للخدمات التي تبرر احتياجاتها من العزل، أو العتاد، أو الضبط ذلك.

## ملاحظات التنفيذ

- **اخبز، لا تهيئ.** ابنِ صورة لكل إصدار واستبدل المضيفات، كما تصف ملاحظتا Immutable Server لـKief Morris وPhoenix Server لـMartin Fowler. فانجراف التهيئة بين مضيفات «متطابقة» هو الإخفاق الكلاسيكي.
- **اختر أصغر مضيف يلائم**، وأعد النظر في الأحجام مع تغير عائلات النسخ؛ فالمضيفات قليلة الاستخدام التكلفة الرئيسية للنمط.
- **حجّم التطبيق على المضيف عن قصد.** اقرأ عدد المعالجات والذاكرة عند الإقلاع بدلًا من تثبيتها في الشيفرة، حتى لا يتطلب تغيير حجم المضيف تغيير شيفرة.
- **صرّف قبل الإنهاء.** اجعل فحص الصحة يخفق أولًا، ثم توقف عن قبول الاتصالات، ثم اخرج، كل ذلك ضمن مهلة الإنهاء لمجموعة التوسع.
- **اجمعه مع عقلية [الحاجز المانع](../الحاجز-المانع/).** مجموعات توسع منفصلة لكل خدمة، وربما لكل منطقة إتاحة، تُبقي الإخفاقات محلية.
- **الآلات الافتراضية الخفيفة** مثل Firecracker microVMs تضيّق الفجوة مع الحاويات في زمن الإقلاع والكثافة مع الحفاظ على عزل المحاكاة الافتراضية للعتاد.

## استخدامات معروفة

- شغّلت Netflix خدمات على Amazon EC2 بتطبيق واحد لكل Amazon Machine Image، خابزةً الصور بأداتها مفتوحة المصدر Aminator.
- تشغّل AWS Lambda الدوال داخل Firecracker microVMs، وهي صورة خفيفة من المضيف الافتراضي المخصص لكل عبء عمل.
- تُبقي أنظمة منظمة كثيرة، مثل بيئات معالجة المدفوعات، الخدمات الحساسة على مضيفات مخصصة لتبسيط عمليات التدقيق.

## أنماط ذات صلة

- [خدمة لكل حاوية](../خدمة-لكل-حاوية/): البديل الأخف؛ العزل عبر الحاويات على مضيفات مشتركة بدلًا من آلات منفصلة.
- [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/): ابنِ صورة جديدة لكل إصدار واستبدل المضيفات، الطريقة المعتادة لتشغيل هذا النمط جيدًا.
- [الجار المزعج](../الجار-المزعج/): المشكلة التي تزيلها المضيفات المخصصة.
- [الحاجز المانع](../الحاجز-المانع/): المبدأ العام لعزل الموارد حتى لا يُغرق إخفاق واحد كل شيء.
- [دمج موارد الحوسبة](../دمج-موارد-الحوسبة/): المقايضة المعاكسة، حزم العمل على مضيفات أقل لتوفير التكلفة.
- [المعمارية عديمة الخوادم](../المعمارية-عديمة-الخوادم/): تسلّم إدارة المضيفات للمنصة كليًا.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): تتيح لموازن الحمل ومجموعة التوسع الحكم على كل مضيف.

## المراجع وقراءات إضافية

- Chris Richardson، «Pattern: Single Service Instance per Host»، microservices.io. <https://microservices.io/patterns/deployment/single-service-per-host.html>
- Chris Richardson، «Pattern: Service Instance per VM»، microservices.io. <https://microservices.io/patterns/deployment/service-per-vm.html>
- Chris Richardson، «Pattern: Multiple service instances per host»، microservices.io. <https://microservices.io/patterns/deployment/multiple-services-per-host.html>
- Chris Richardson، *Microservices Patterns: With examples in Java*، Manning، 2018، الفصل 12، «Deploying microservices». <https://www.manning.com/books/microservices-patterns>
- Kief Morris، «ImmutableServer»، martinfowler.com، 2013. <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler، «PhoenixServer»، martinfowler.com، 2012. <https://martinfowler.com/bliki/PhoenixServer.html>
- Alexandru Agache وآخرون، «Firecracker: Lightweight Virtualization for Serverless Applications»، NSDI 2020. <https://www.usenix.org/conference/nsdi20/presentation/agache>
- Netflix، Aminator. <https://github.com/Netflix/aminator>
- HashiCorp، توثيق Packer. <https://developer.hashicorp.com/packer>
