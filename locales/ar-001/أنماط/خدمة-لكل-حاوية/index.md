---
title: خدمة لكل حاوية
slug: خدمة-لكل-حاوية
category: microservices
kind: pattern
summary: حزّم كل خدمة صورة حاوية وشغّل كل نسخة خدمة حاويةً مستقلة، حتى تكون النسخ معزولة، وقابلة لإعادة الإنتاج، وسريعة البدء، بينما يتشارك كثير منها مضيفًا واحدًا.
aliases:
  - خدمة لكل حاوية
  - نسخة خدمة لكل حاوية
  - عملية واحدة لكل حاوية
  - Service per Container
  - Service Instance per Container
  - One Process per Container
tags:
  - microservices
  - deployment
  - containers
  - infrastructure
related:
  - خدمة-واحدة-لكل-مضيف
  - الحاوية-الجانبية
  - البنية-التحتية-غير-القابلة-للتغيير
  - التهيئة-الخارجية
  - مراقبة-نقطة-نهاية-الصحة
  - تجميع-السجلات
  - المعمارية-عديمة-الخوادم
  - هيكل-الخدمات-المصغرة
---
# خدمة لكل حاوية

## ملخص

يحزّم نمط الخدمة لكل حاوية كل خدمة، ببيئة تشغيلها واعتمادياتها، في صورة حاوية، ويشغّل كل نسخة خدمة حاويةً واحدة. وتستخدم الحاويات [المحاكاة الافتراضية على مستوى نظام التشغيل](https://en.wikipedia.org/wiki/OS-level_virtualization) لعزل النسخ عن بعضها مع تشارك نواة المضيف، فتحصل على معظم عزل المضيفات المخصصة بجزء من التكلفة وزمن البدء. ويقرر منسّق مثل Kubernetes أين تعمل الحاويات.

## أسماء أخرى

نسخة خدمة لكل حاوية (Service Instance per Container). وكثيرًا ما يصوغ توجيه الحاويات القاعدة نفسها بـ«عملية واحدة (أو شاغل واحد) لكل حاوية».

## الغرض

جعل كل نسخة خدمة وحدة مكتفية بذاتها، وغير قابلة للتغيير، وسريعة البدء بحدود موارد معلنة خاصة بها، حتى يمكن حزم الخدمات بكثافة على مضيفات مشتركة دون أن تتداخل.

## المشكلة

لدى شركة بقالة إلكترونية 60 خدمة. وتشغيل كلٍّ منها على آلتها الافتراضية، كما في [خدمة واحدة لكل مضيف](../خدمة-واحدة-لكل-مضيف/)، يكلف ثروة: معظم الآلات تعمل عند 5 بالمئة من المعالج. والنشرات بطيئة لأن كل إصدار يخبز صور آلات جديدة ويُقلعها، والتوسع لزحمة صباح السبت يستغرق عدة دقائق لكل نسخة.

جرّب الفريق العكس: عدة خدمات عمليات عادية على آلات مشتركة. فأعاد ذلك كل مشكلة كانت المضيفات المخصصة قد حلتها. احتاجت خدمة الفهرس Node.js أحدث من خدمة السلة. وأكل تقرير جامح في التسعير كل الذاكرة على مضيف وأسقط الدفع معه. ولم يستطع أحد قول أي إصدارات أي مكتبات على أي آلة.

يحتاجون وحدة نشر معزولة وقابلة لإعادة الإنتاج كصورة آلة، لكن رخيصة وسريعة كعملية.

## السياق والقوى المؤثرة

- **لا يزال العزل مهمًا.** تحتاج الخدمات اعتماديات، وأنظمة ملفات، وحدود موارد منفصلة.
- **الكثافة توفر المال.** حزم خدمات صغيرة كثيرة على مضيفات مشتركة يستفيد من السعة الخاملة.
- **البدء السريع يمكّن المرونة.** ثوانٍ، لا دقائق، لبدء نسخة جديدة تجعل التوسع التلقائي والنشرات المتدحرجة عملية.
- **قابلية إعادة الإنتاج.** ينبغي أن تكون الأداة التي اختبرتها هي الأداة التي تشغّلها بايتًا ببايت.
- **تتشارك الحاويات نواة.** العزل أضعف منه مع المحاكاة الافتراضية للعتاد؛ وقد يعبر استغلال للنواة حدود الحاويات.
- **التنسيق منصة بحد ذاته.** تشغيل الحاويات على نطاق واسع يعني الجدولة، والشبكات، واكتشاف الخدمات، والأسرار، وهذا استثمار تشغيلي حقيقي.

## الحل

ابنِ صورة حاوية واحدة لكل إصدار خدمة. وتحوي الصورة مخرجات بناء الخدمة، وبيئة تشغيل لغتها، واعتماديات نظام تشغيلها، ولا شيء غير ذلك. وشغّل كل نسخة خدمة حاويةً واحدة، بحدود معالج وذاكرة صريحة تفرضها [مجموعات التحكم cgroups](https://en.wikipedia.org/wiki/Cgroups) ورؤى معزولة للعمليات، والشبكة، ونظام الملفات توفرها [نطاقات أسماء Linux](https://en.wikipedia.org/wiki/Linux_namespaces). ويجدول منسّق الحاويات على عنقود من المضيفات، ويعيد تشغيلها حين تخفق، ويوصلها بموازنات الحمل واكتشاف الخدمات.

المشاركون:

- **صورة الحاوية**: أداة غير قابلة للتغيير ومُصدرة، عادةً بصيغة Open Container Initiative (OCI)، يبنيها CI وتُخزن في سجل.
- **الحاوية**: نسخة عاملة واحدة من الخدمة، بطلبات وحدود موارد معلنة.
- **منسّق الحاويات**: يضع الحاويات على المضيفات ([مسألة تعبئة الصناديق](https://en.wikipedia.org/wiki/Bin_packing_problem))، ويعيد تشغيل المخفقة، ويؤدي التحديثات المتدحرجة، ويفحص الصحة.
- **شيفرة الخدمة**: مكتوبة لتكون مواطنًا صالحًا في الحاوية: التهيئة من البيئة، والسجلات إلى المخرج القياسي، والبدء السريع، والإغلاق الرشيق عند `SIGTERM`، واحترام حدود مواردها.

«خدمة واحدة لكل حاوية» لا تحظر حاويات أخرى بجانبها. يجمّع Kubernetes الحاويات في حجيرات، وقد تحمل الحجيرة حاوية خدمة زائد [الحاوية الجانبية](../الحاوية-الجانبية/) للوكالة أو شحن السجلات. والقاعدة أن لكل حاوية مهمة واحدة ولا تُحزم الخدمة نفسها أبدًا مع خدمة أخرى في الحاوية نفسها.

## البنية

```mermaid
flowchart TB
    ci[CI pipeline] -->|build and push| reg[(Image registry)]
    orch[Container orchestrator] -->|pull images| reg
    orch -->|schedule| n1
    orch -->|schedule| n2
    subgraph n1["Host A"]
        c1["catalog:3.4.1<br/>limit 512 MiB"]
        c2["basket:1.9.0<br/>limit 256 MiB"]
        c3["pricing:7.2.0<br/>limit 1 GiB"]
    end
    subgraph n2["Host B"]
        c4["catalog:3.4.1<br/>limit 512 MiB"]
        c5["checkout:5.0.3<br/>limit 512 MiB"]
    end
    lb[Load balancer / service discovery] --> c1
    lb --> c4
```

يبني CI صورة واحدة لكل إصدار خدمة ويدفعها إلى سجل. ويسحب المنسّق الصور ويضع الحاويات على أي مضيفات لديها متسع، خالطًا الخدمات بحرية. وتمنع حدود كل حاوية إياها من تجويع جيرانها، ويوجّه موازن الحمل إلى النسخ السليمة أينما حطّت.

## مثال

عمل جانب الخدمة أن تتصرف جيدًا داخل حاوية. تقرأ خدمة بحث الفهرس أدناه حد ذاكرتها من نظام ملفات cgroup لتحجيم ذاكرتها المؤقتة (إجمالي ذاكرة المضيف غير ذي صلة ومضلل داخل حاوية)، وتأخذ التهيئة من متغيرات البيئة، وتسجّل أسطر JSON إلى المخرج القياسي، وتفصل الحيوية عن الجاهزية، وتُغلق برشاقة حين يرسل المنسّق `SIGTERM`.

```typescript
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { totalmem } from "node:os";

const config = {
  port: Number(process.env.PORT ?? 8080),
  searchIndexUrl: process.env.SEARCH_INDEX_URL ?? "http://search-index:9200",
  // Kubernetes removes the pod from endpoints asynchronously; keep serving briefly.
  shutdownDelayMs: Number(process.env.SHUTDOWN_DELAY_MS ?? 5_000),
};

const log = (level: "info" | "warn" | "error", msg: string, fields: Record<string, unknown> = {}) =>
  process.stdout.write(JSON.stringify({ ts: new Date().toISOString(), level, msg, ...fields }) + "\n");

/** Memory limit from cgroup v2 (or v1), falling back to host memory outside a container. */
async function containerMemoryLimitBytes(): Promise<number> {
  for (const file of ["/sys/fs/cgroup/memory.max", "/sys/fs/cgroup/memory/memory.limit_in_bytes"]) {
    try {
      const raw = (await readFile(file, "utf8")).trim();
      const value = Number(raw);
      if (raw !== "max" && Number.isFinite(value) && value < totalmem()) return value;
    } catch {
      // File absent: try the next location.
    }
  }
  return totalmem();
}

class ProductCache {
  private entries = new Map<string, { json: string; expiresAt: number }>();
  private bytes = 0;
  constructor(private readonly maxBytes: number, private readonly ttlMs = 60_000) {}

  get(key: string): string | undefined {
    const hit = this.entries.get(key);
    if (!hit || hit.expiresAt < Date.now()) return undefined;
    return hit.json;
  }

  set(key: string, json: string): void {
    const previous = this.entries.get(key);
    if (previous) {
      this.entries.delete(key);
      this.bytes -= previous.json.length * 2;
    }
    const size = json.length * 2; // rough UTF-16 size
    while (this.bytes + size > this.maxBytes && this.entries.size > 0) {
      const [oldestKey, oldest] = this.entries.entries().next().value as [string, { json: string }];
      this.entries.delete(oldestKey);
      this.bytes -= oldest.json.length * 2;
    }
    this.entries.set(key, { json, expiresAt: Date.now() + this.ttlMs });
    this.bytes += size;
  }
}

const limit = await containerMemoryLimitBytes();
const cache = new ProductCache(Math.floor(limit * 0.25)); // leave room for heap and buffers
let ready = false;
let shuttingDown = false;

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname === "/livez") return void res.writeHead(200).end("ok");
  if (url.pathname === "/readyz") return void res.writeHead(ready && !shuttingDown ? 200 : 503).end();

  if (req.method === "GET" && url.pathname === "/products/search") {
    const q = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
    if (q.length < 2) return void res.writeHead(400).end(JSON.stringify({ error: "query too short" }));
    let json = cache.get(q);
    if (!json) {
      const upstream = await fetch(`${config.searchIndexUrl}/products/_search?q=${encodeURIComponent(q)}`, {
        signal: AbortSignal.timeout(1_500),
      });
      if (!upstream.ok) return void res.writeHead(502).end(JSON.stringify({ error: "search unavailable" }));
      json = await upstream.text();
      cache.set(q, json);
    }
    return void res.writeHead(200, { "content-type": "application/json" }).end(json);
  }
  res.writeHead(404).end();
});

process.on("SIGTERM", () => {
  shuttingDown = true; // readiness fails first
  log("info", "SIGTERM received, draining", { delayMs: config.shutdownDelayMs });
  setTimeout(() => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
  }, config.shutdownDelayMs);
});

server.listen(config.port, "0.0.0.0", () => {
  ready = true;
  log("info", "listening", { port: config.port, memoryLimitBytes: limit, cacheBytes: Math.floor(limit * 0.25) });
});
```

البنية التحتية المحيطة تصريحية. يترجم Dockerfile متعدد المراحل TypeScript في مرحلة بناء وينسخ المخرجات واعتماديات الإنتاج فقط إلى صورة تشغيل نحيلة تعمل بمستخدم غير جذري، مع `node dist/main.js` نقطة دخول حتى تتلقى عملية Node.js الإشارات مباشرة. ويضبط بيان النشر طلب ذاكرة وحدًّا، ويوجّه فحص الحيوية إلى `/livez` وفحص الجاهزية إلى `/readyz`، ويعطي فترة سماح للإنهاء أطول من تأخير الإغلاق زائد أطول طلب.

## متى تستخدمه

- حين تشغّل خدمات كثيرة، خصوصًا الصغيرة، وتريد حزمها بكثافة على مضيفات مشتركة.
- حين تريد نشرات سريعة وقابلة للتكرار وتوسعًا تلقائيًا يُقاس بالثواني.
- حين تستخدم الخدمات لغات، أو بيئات تشغيل، أو إصدارات مكتبات مختلفة يجب ألا تتعارض.
- حين تريد أداة واحدة غير قابلة للتغيير تعمل بالطريقة نفسها على حاسوب محمول، وفي CI، وفي الإنتاج.
- حين تستطيع الاستثمار في منصة حاويات مُدارة أو شراءها.

## متى لا تستخدمه

- حين تحتاج خدمة عزلًا على مستوى العتاد للأمان أو الامتثال، أو وصولًا مباشرًا إلى عتاد خاص لا تستطيع المنصة مشاركته. فكّر في [خدمة واحدة لكل مضيف](../خدمة-واحدة-لكل-مضيف/) أو الآلات الافتراضية الخفيفة.
- حين تكون أعباء العمل نادرة، ومتقطعة، وقصيرة العمر. فتستطيع [المعمارية عديمة الخوادم](../المعمارية-عديمة-الخوادم/) إزالة عمل المنصة كليًا.
- حين يكون لديك خدمتان ولا خبرة في الحاويات. فقد تكلف منصة كخدمة أو آلات افتراضية عادية انتباهًا أقل.
- حين تكون الخدمة قاعدة بيانات ذات حالة باحتياجات تخزين وتحويل عند الفشل متطلبة، ويفتقد فريقك الخبرة في تشغيلها على منسّق.
- حين تُغرى بوضع عدة خدمات في حاوية واحدة لتوفير الجهد. فذلك يفقد التوسع، والنشر، وعزل الإخفاق المستقل، وهذا المغزى كله.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| عزل الاعتماديات، وأنظمة الملفات، والموارد | النواة المشتركة تعطي عزلًا أضعف من الآلات الافتراضية |
| كثافة عالية وتكلفة بنية تحتية أقل | المنسّقات منصات معقدة التشغيل والتعلم |
| يبدأ في ثوانٍ؛ يمكّن التوسع والطرح السريعين | يجب ضبط حدود الموارد وتعديلها لكل خدمة |
| الصورة غير القابلة للتغيير نفسها من التطوير إلى الإنتاج | تحتاج الصور ترقيعًا وفحص ثغرات مستمرين |
| وحدة نشر محايدة تجاه اللغة وبيئة التشغيل | تكتسب الشبكات، والتخزين، والتصحيح طبقات جديدة |

التوتر المحوري الكفاءة مقابل قوة العزل وتعقيد المنصة. تعطيك الحاويات معظم عزل المضيفات المخصصة بكثافة وسرعة أفضل بكثير، ولهذا صارت وحدة النشر الافتراضية للخدمات المصغرة. وتنتقل التكلفة من الآلات الخاملة إلى منصة متطورة يجب أن يشغّلها أحد، ويؤمّنها، ويفهمها. استخدم منسّقًا مُدارًا حين تستطيع، واحتفظ بالآلات الافتراضية المخصصة لأعباء العمل القليلة التي تحتاج جدرانًا أقوى.

## ملاحظات التنفيذ

- **احترم حدود الحاوية، لا حدود المضيف.** تقرأ بيئات التشغيل حدود cgroup تلقائيًا بشكل متزايد، لكن الذاكرات المؤقتة، ومجمّعات الخيوط، وإعدادات الكومة في شيفرتك قد لا تفعل.
- **عالج `SIGTERM` بصفتك PID 1.** شغّل الخدمة العملية الرئيسية للحاوية (أو تحت init صغير)، لا خلف صدفة تبتلع الإشارات.
- **أخفق الجاهزية قبل الإغلاق.** تتحدث موازنات الحمل وقوائم نقاط النهاية لاتزامنيًا؛ ويمنع تأخير قصير أخطاء الاتصال أثناء الطرح.
- **سجّل إلى المخرج القياسي** ودع المنصة تشحن السجلات، كما يوصي تطبيق العوامل الاثني عشر؛ انظر [تجميع السجلات](../تجميع-السجلات/).
- **استخدم [التهيئة الخارجية](../التهيئة-الخارجية/).** يجب أن تعمل الصورة نفسها في كل بيئة.
- **أبقِ الصور صغيرة ومعاد بناؤها كثيرًا.** تقلل البناءات متعددة المراحل، وصور الأساس الدنيا، وإعادات البناء المنتظمة سطح الهجوم وتأخر الترقيع.
- **وسم بشكل غير قابل للتغيير.** انشر بخلاصة الصورة أو وسم إصدار فريد، لا بوسم متحرك مثل `latest` أبدًا، تماشيًا مع [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/).

## استخدامات معروفة

- يشغّل Kubernetes، الذي نما من خبرة Google مع مدير العناقيد Borg، الخدمات حاويات مجمعة في حجيرات.
- تشغّل Amazon Elastic Container Service وGoogle Cloud Run وAzure Container Apps كل نسخة خدمة حاويةً على بنية تحتية مُدارة.
- وصفت Google تشغيل أعباء عملها الداخلية في حاويات تحت Borg لأكثر من عقد قبل Kubernetes.
- نشرت Docker صورة الحاوية صيغة تحزيم قياسية، وحّدتها لاحقًا Open Container Initiative.

## أنماط ذات صلة

- [خدمة واحدة لكل مضيف](../خدمة-واحدة-لكل-مضيف/): العزل بآلات مخصصة؛ جدران أقوى، وكثافة أقل، وتوسع أبطأ.
- [الحاوية الجانبية](../الحاوية-الجانبية/): حاوية مساعدة تُنشر بجانب حاوية الخدمة؛ تمد خدمة واحدة وليست خدمة ثانية.
- [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/): الحاويات أشيع صوره؛ استبدل، ولا ترقّع في المكان أبدًا.
- [التهيئة الخارجية](../التهيئة-الخارجية/): تُبقي صورة واحدة صالحة عبر البيئات.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): فحوص الحيوية والجاهزية هي كيف يحكم المنسّق على الحاويات.
- [تجميع السجلات](../تجميع-السجلات/): يجمع المخرج القياسي لآلاف الحاويات قصيرة العمر.
- [المعمارية عديمة الخوادم](../المعمارية-عديمة-الخوادم/): تخفي الحاويات والمضيفات خلف المنصة كليًا.
- [هيكل الخدمات المصغرة](../هيكل-الخدمات-المصغرة/): مكان جيد لتنفيذ الافتراضيات الصديقة للحاويات مرة واحدة.

## المراجع وقراءات إضافية

- Chris Richardson، «Pattern: Service instance per container»، microservices.io. <https://microservices.io/patterns/deployment/service-per-container.html>
- Chris Richardson، *Microservices Patterns: With examples in Java*، Manning، 2018، الفصل 12، «Deploying microservices». <https://www.manning.com/books/microservices-patterns>
- Brendan Burns وDavid Oppenheimer، «Design Patterns for Container-based Distributed Systems»، HotCloud 2016. <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns وBrian Grant وDavid Oppenheimer وEric Brewer وJohn Wilkes، «Borg, Omega, and Kubernetes»، *ACM Queue*، المجلد 14، العدد 1، 2016.
- Abhishek Verma وآخرون، «Large-scale cluster management at Google with Borg»، EuroSys 2015. <https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/>
- توثيق Kubernetes، «Pods». <https://kubernetes.io/docs/concepts/workloads/pods/>
- توثيق Kubernetes، «Pod Lifecycle». <https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/>
- توثيق Kubernetes، «Resource Management for Pods and Containers». <https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/>
- توثيق Docker، «Building best practices». <https://docs.docker.com/build/building/best-practices/>
- Adam Wiggins، «The Twelve-Factor App». <https://12factor.net/>
