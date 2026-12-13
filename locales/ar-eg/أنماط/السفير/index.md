---
title: السفير
slug: السفير
category: cloud
kind: pattern
summary: شغّل عملية مساعدة بجانب خدمتك توكّل استدعاءاتها الصادرة إلى اعتمادية بعيدة، معالجةً تفاصيل الاتصال مثل إعادات المحاولة، والمهل، والتوجيه، وبيانات الاعتماد حتى لا يضطر التطبيق إلى ذلك.
aliases:
  - السفير
  - حاوية السفير
  - رفيق الوكيل الصادر
  - Ambassador
  - Ambassador container
  - Outbound proxy sidecar
tags:
  - containers
  - distributed-systems
  - networking
  - kubernetes
related:
  - الحاوية-الجانبية
  - حاوية-المحوّل
  - شبكة-الخدمات
  - الوكيل
  - إعادة-المحاولة
  - قاطع-الدائرة
  - بوابة-واجهة-برمجة-التطبيقات
  - طبقة-مكافحة-الفساد
---
# السفير

## ملخص

السفير عملية مساعدة، عادةً حاوية ثانية تُنشر بجانب خدمتك، تقف بين الخدمة واعتمادية بعيدة. تتحدث الخدمة إلى السفير على `localhost` كأن الاعتمادية محلية، ويتولى السفير الأجزاء الفوضوية من المحادثة: إيجاد نقطة النهاية الصحيحة، وإعادة المحاولة، وانتهاء المهلة، وإرفاق بيانات الاعتماد، وتسجيل ما حدث. وهو [الحاوية الجانبية](../الحاوية-الجانبية/) متخصص وظيفته الوحيدة الاتصال الصادر.

## أسماء أخرى

حاوية السفير (Ambassador container)، ورفيق الوكيل الصادر (outbound proxy sidecar). وقد سمّاه Brendan Burns وDavid Oppenheimer في ورقتهما عام 2016 عن أنماط تصميم الحاويات، بجانب الرفيق و[حاوية المحوّل](../حاوية-المحوّل/).

## الغرض

نقل شواغل الاتصال على جانب العميل خارج التطبيق إلى عملية منفصلة قابلة للنشر باستقلال تمثّل الخدمة البعيدة محليًا، حتى يبقى التطبيق بسيطًا ويمكن مشاركة منطق الاتصال، وترقيته، وتهيئته دون لمس شيفرة التطبيق.

## المشكلة

تخيّل خدمة طلبات مكتوبة بـTypeScript قبل خمس سنوات، وخدمة تنفيذ أحدث مكتوبة بـGo. كلتاهما تستدعيان خدمة المخزون نفسها. وقد انتقل فريق المخزون للتو إلى نشر مجزأ متعدد الأقاليم: ينبغي أن تذهب القراءات إلى أقرب نسخة متماثلة، ويحتاج كل طلب رمز حامل قصير العمر من ملف تدوّره المنصة كل ساعة، ويجب أن تحمل الاستدعاءات ترويسة تتبع W3C حتى يستطيع فريق العمليات متابعة طلب من طرف إلى طرف.

صار لدى كل فريق مستدعٍ بند في قائمة العمل. يكتب فريق TypeScript تدوير الرموز، ومنطق إعادة المحاولة، والتحويل الاحتياطي في Node.js. ويكتب فريق Go الشيء نفسه في Go. وفريق ثالث، يصون مهمة دفعات Java قديمة تقرأ المخزون أيضًا، لا يستطيع شحن تغيير لأشهر. وبعد ستة أسابيع يغيّر فريق المخزون إرشاده لإعادة المحاولة، فتتباعد التنفيذات الثلاثة أكثر. وحين تقع حادثة، لا أحد متأكد أي عميل أعاد محاولة ماذا، لأن كلًّا منها يسجل بطريقة مختلفة.

منطق الاتصال عمل حقيقي، وينتمي إلى العلاقة مع خدمة المخزون، لا إلى نطاق عمل أي مستدعٍ واحد. وتكراره في كل لغة مكلف، وغير متسق، وبطيء التغيير.

## السياق والقوى المؤثرة

- **منطق الاتصال عام لكنه دقيق.** إعادات المحاولة، و[المهلة](../المهلة/)، و[قاطع الدائرة](../قاطع-الدائرة/)، واكتشاف نقاط النهاية، وتحديث بيانات الاعتماد سهلة الخطأ ومملة الإعادة.
- **الخدمات متعددة اللغات.** المكتبة المشتركة لا تساعد إلا المستدعين المكتوبين باللغة التي تستهدفها.
- **بعض الشيفرة لا يمكن تغييرها.** قد يستحيل تعديل التطبيقات القديمة أو التابعة لأطراف ثالثة، لكنها لا تزال تحتاج السلوك الجديد.
- **الملكية مقسمة.** الفريق الذي يملك اعتمادية كثيرًا ما يعرف أفضل كيف تُستدعى، لكنه لا يملك شيفرة المستدعين.
- **كل قفزة تكلف.** العملية الإضافية تضيف تأخيرًا، وذاكرة، وشيئًا آخر للنشر والمراقبة.
- **المحلية مهمة.** المساعد الذي يعمل على المضيف نفسه الذي عليه المستدعي يضيف ميكروثوانٍ عبر واجهة [الحلقة الراجعة](https://en.wikipedia.org/wiki/Loopback)؛ والوكيل المشترك البعيد يضيف رحلة شبكة ذهابًا وإيابًا ونقطة إخفاق مشتركة.

## الحل

انشر عملية وكيل صغيرة بجانب كل نسخة من تطبيق العميل، في وحدة الإخفاق والجدولة نفسها. ففي [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes) هذه حاوية ثانية في الحجيرة نفسها؛ وعلى الآلات الافتراضية عملية أو خادم ثانٍ على المضيف نفسه. وتتشارك الحاويات نطاق أسماء الشبكة، فيصل التطبيق إلى السفير عند `127.0.0.1` ولا يرى الطوبولوجيا الحقيقية أبدًا.

المشاركون:

- **تطبيق العميل**: خدمتك. يجري استدعاءات بسيطة غير مصادَق عليها إلى عنوان محلي ويعالج النتائج على مستوى العمل.
- **السفير**: [خادم وكيل](https://en.wikipedia.org/wiki/Proxy_server) محلي يملك طريقة الوصول إلى الخدمة البعيدة. يطبّق التوجيه، وإعادات المحاولة، والمهل، والمصادقة، والقياس عن بعد.
- **الخدمة البعيدة**: الاعتمادية، التي قد تكون قاعدة بيانات مجزأة، أو واجهة برمجية لطرف ثالث، أو خدمة فريق آخر.
- **مصدر التهيئة**: متغيرات البيئة، أو الملفات المركّبة، أو مستوى تحكم يخبر السفير أين تعيش الخدمات العليا وكيف يعاملها.

الحركة المفتاحية أن السفير يمثّل الخدمة البعيدة *أمام* العميل. فهو على جانب العميل ولكل نسخة، ما يفصله عن [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/)، نقطة دخول مشتركة تمثّل مجموعة خدمات أمام العملاء الخارجيين. وهو أيضًا متميز عن [الوكيل](../الوكيل/) على مستوى الكائنات: يعيش السفير في عمليته الخاصة، فيمكن كتابته بلغة مختلفة، ونشره على جدوله الخاص، وإعادة استخدامه من أي تطبيق بغض النظر عن مكدسه.

## البنية

```mermaid
flowchart LR
    subgraph Pod["Pod or host (shared network namespace)"]
        App["Order service"] -- "HTTP to 127.0.0.1:9000" --> Amb["Inventory ambassador"]
    end
    Cfg[("Config and rotated token")] -.-> Amb
    Amb -- "TLS, auth, retries, trace headers" --> R1["Inventory replica, region A"]
    Amb -. "failover" .-> R2["Inventory replica, region B"]
```

ترسل خدمة الطلبات طلب HTTP بسيطًا إلى المنفذ المحلي للسفير. فيقرأ السفير تهيئته وبيانات الاعتماد الحالية، ويختار خدمة عليا، ويمرر الطلب مع ترويسات المصادقة والتتبع، ويعيد المحاولة على نسخة متماثلة مختلفة إن أخفقت الأولى بطريقة قابلة لإعادة المحاولة. وتتلقى خدمة الطلبات إما استجابة الخدمة العليا أو `503` واضحًا حين تخفق كل المحاولات. ولأن السفير يتشارك دورة حياة الحجيرة، يتوسع ويتقلص مع التطبيق تلقائيًا.

## مثال

السفير أدناه وكيل Node.js صغير لخدمة المخزون. يقرأ رمزًا مدوَّرًا من القرص مع كل طلب، ولا يعيد المحاولة إلا للطرق متساوية القوى، ويستخدم مهلة لكل محاولة، وينشر إعادات المحاولة عبر النسخ المتماثلة بتراجع مرتعش، ويضيف ترويسة `traceparent` إن لم يرسلها المستدعي.

```typescript
// inventory-ambassador.ts: runs as a second container in the order service's pod.
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";

const config = {
  listenPort: Number(process.env.LISTEN_PORT ?? 9000),
  upstreams: (process.env.UPSTREAMS ?? "https://inventory-a.internal.example.com").split(","),
  attemptTimeoutMs: Number(process.env.ATTEMPT_TIMEOUT_MS ?? 800),
  maxAttempts: Number(process.env.MAX_ATTEMPTS ?? 3),
  tokenPath: process.env.TOKEN_PATH ?? "/var/run/secrets/inventory/token",
};

const IDEMPOTENT_METHODS = new Set(["GET", "HEAD", "PUT", "DELETE", "OPTIONS"]);
const RETRYABLE_STATUS = new Set([502, 503, 504]);
const STRIP_REQUEST = new Set(["connection", "keep-alive", "transfer-encoding", "upgrade", "te", "trailer", "host", "content-length"]);
const STRIP_RESPONSE = new Set([...STRIP_REQUEST, "content-encoding"]); // fetch already decoded the body

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function readBody(req: IncomingMessage): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return chunks.length > 0 ? new Uint8Array(Buffer.concat(chunks)) : undefined;
}

function upstreamHeaders(req: IncomingMessage, token: string): Headers {
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined || STRIP_REQUEST.has(name)) continue;
    headers.set(name, Array.isArray(value) ? value.join(", ") : value);
  }
  headers.set("authorization", `Bearer ${token}`);
  if (!headers.has("traceparent")) {
    headers.set("traceparent", `00-${randomBytes(16).toString("hex")}-${randomBytes(8).toString("hex")}-01`);
  }
  return headers;
}

async function forward(req: IncomingMessage, body: Uint8Array<ArrayBuffer> | undefined): Promise<Response> {
  const method = req.method ?? "GET";
  const attempts = IDEMPOTENT_METHODS.has(method) ? config.maxAttempts : 1;
  const token = (await readFile(config.tokenPath, "utf-8")).trim(); // picks up rotation
  let lastError: unknown = new Error("no attempt made");

  for (let attempt = 0; attempt < attempts; attempt++) {
    const upstream = config.upstreams[attempt % config.upstreams.length]!;
    try {
      const response = await fetch(new URL(req.url ?? "/", upstream), {
        method,
        headers: upstreamHeaders(req, token),
        body,
        signal: AbortSignal.timeout(config.attemptTimeoutMs),
      });
      if (!RETRYABLE_STATUS.has(response.status) || attempt === attempts - 1) return response;
      await response.body?.cancel();
      lastError = new Error(`${upstream} answered ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < attempts - 1) await sleep(Math.random() * 100 * 2 ** attempt); // full jitter
  }
  throw lastError;
}

async function relay(res: ServerResponse, upstream: Response): Promise<void> {
  const headers: Record<string, string> = {};
  upstream.headers.forEach((value, name) => {
    if (!STRIP_RESPONSE.has(name)) headers[name] = value;
  });
  res.writeHead(upstream.status, headers);
  res.end(Buffer.from(await upstream.arrayBuffer()));
}

createServer(async (req, res) => {
  const started = performance.now();
  try {
    const response = await forward(req, await readBody(req));
    await relay(res, response);
    console.log(JSON.stringify({ method: req.method, path: req.url, status: response.status, ms: Math.round(performance.now() - started) }));
  } catch (error) {
    console.error(JSON.stringify({ method: req.method, path: req.url, error: String(error) }));
    res.writeHead(503, { "content-type": "application/problem+json", "retry-after": "2" });
    res.end(JSON.stringify({ title: "Inventory service unavailable", status: 503 }));
  }
}).listen(config.listenPort, "127.0.0.1"); // never reachable from outside the pod
```

شيفرة التطبيق الآن مملة بشكل مريح. تعرف عنوان URL محليًا واحدًا ومعنى الاستجابات على مستوى العمل. والحجوزات مفتاحها معرّف الطلب مع `PUT`، فتكون إعادات محاولة السفير آمنة (انظر [مفتاح عدم التكرار](../مفتاح-عدم-التكرار/)).

```typescript
// inventory-client.ts, inside the order service
const INVENTORY_URL = process.env.INVENTORY_URL ?? "http://127.0.0.1:9000";

export type ReservationResult = "reserved" | "insufficient-stock";

export async function reserveStock(orderId: string, sku: string, quantity: number): Promise<ReservationResult> {
  const response = await fetch(`${INVENTORY_URL}/v1/reservations/${encodeURIComponent(orderId)}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ sku, quantity }),
  });
  if (response.status === 409) return "insufficient-stock";
  if (!response.ok) throw new Error(`Inventory reservation failed with ${response.status}`);
  return "reserved";
}

const result = await reserveStock("ord_7Q2K", "SKU-1042", 3);
console.log(`Order ord_7Q2K: ${result}`);
```

على جانب البنية التحتية، تسرد مواصفة الحجيرة حاويتين: صورة خدمة الطلبات وصورة السفير. ويحصل السفير على قائمة الخدمات العليا من متغيرات البيئة والرمز من مجلد أسرار مركّب تحدّثه المنصة. وتحصل خدمة الطلبات على `INVENTORY_URL=http://127.0.0.1:9000` ولا شيء آخر عن المخزون.

## متى تستخدمه

- حين تحتاج عدة خدمات، ربما بلغات مختلفة، سلوك العميل غير التافه نفسه تجاه اعتمادية واحدة.
- حين يجب أن تضيف إعادات المحاولة، أو المهل، أو TLS، أو المصادقة إلى تطبيق قديم أو تابع لطرف ثالث لا تستطيع تعديله.
- حين يريد الفريق المالك لاعتمادية شحن منطق جانب العميل لها وتحديثه باستقلال عن مستدعيها.
- حين تتغير تفاصيل الاتصال (خرائط الأجزاء، ونقاط النهاية الإقليمية، وترتيب التحويل الاحتياطي) أكثر مما يتغير التطبيق.
- حين تريد قياسًا عن بعد موحدًا لنوع واحد من الحركة الصادرة بغض النظر عن الخدمة التي ولّدتها.

## متى لا تستخدمه

- حين يكون التأخير ضيقًا لدرجة أن حتى قفزة الحلقة الراجعة ونسخة إضافية من الحمولة مهمتان، كما في بعض مسارات التداول أو التحكم في الوقت الحقيقي.
- حين لا تستدعي الاعتمادية إلا خدمة واحدة بلغة واحدة؛ فمكتبة عميل مختبرة جيدًا أبسط بناءً، واختبارًا، وتنقيحًا.
- حين يحتاج العميل تفاعلًا غنيًا مكتوب الأنواع مع الاعتمادية (مؤشرات بث، ومعاملات، وميزات خاصة ببرنامج التشغيل) سيسطّحها وكيل عام.
- حين تشغّل أصلًا [شبكة الخدمات](../شبكة-الخدمات/) توفر وكلاء مستوى بياناتها إعادات المحاولة نفسها، وTLS المتبادل، والقياس عن بعد لكل الحركة. فالسفير المكتوب يدويًا سيكررها.
- حين يجب أن يتخذ التطبيق قرارات دقيقة بناءً على تفاصيل الإخفاق التي سيُخفيها وكيل خلف `503` عام.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُكتب منطق الاتصال مرة ويُعاد استخدامه عبر اللغات | تأخير إضافي ونسخة إضافية من كل طلب واستجابة |
| تكتسب التطبيقات القديمة المرونة والأمان بلا تغييرات في الشيفرة | عملية إضافية لكل نسخة تستهلك ذاكرة ومعالجًا |
| يستطيع مالكو الاعتماديات شحن سلوك العميل باستقلال | مكوّنان للإصدار، والنشر، والمراقبة، والتنقيح معًا |
| تبقى شيفرة التطبيق مركزة على نتائج العمل | قد تتراكم إعادات المحاولة في السفير مع إعادات المحاولة في التطبيق أو الخدمة العليا |
| تسجيل، ومقاييس، وتتبع موحدة للاستدعاءات الصادرة | يسهل فقدان تفاصيل الأخطاء عند حد الوكيل |

التوتر المحوري بين الفصل والشفافية. سحب الاتصال إلى عملية منفصلة يجعله قابلًا لإعادة الاستخدام والنشر باستقلال، ويُخفيه أيضًا: لم يعد التطبيق يرى أي نسخة متماثلة أجابت، أو كم محاولة أُجريت، أو لماذا أخفق استدعاء. أبقِ ذلك التوتر تحت السيطرة بجعل السفير يصدر قياسًا عن بعد دقيقًا، ويُرجع رموز حالة وترويسات ذات معنى، ويوثق سياسة إعادة محاولته حتى لا يضيف مطورو التطبيق سياستهم فوقها.

## ملاحظات التنفيذ

- **اربط بالحلقة الراجعة فقط.** السفير الذي يستمع على `0.0.0.0` يتيح لأعباء أخرى استخدام بيانات اعتماده. اربط بـ`127.0.0.1` أو مقبس نطاق Unix.
- **لا تعد محاولة إلا الآمن.** أعد محاولة الطرق متساوية القوى والطلبات التي تحمل مفتاح عدم تكرار. وعُدّ المحاولات الإجمالية عبر الطبقات حتى لا تتضاعف إعادات محاولة التطبيق، والسفير، والبوابة إلى [عاصفة إعادة المحاولة](../عاصفة-إعادة-المحاولة/).
- **احترم المواعيد النهائية.** إن أرسل المستدعي ترويسة موعد نهائي أو مهلة، ينبغي ألا يُنفق السفير أكثر من تلك الميزانية عبر كل المحاولات (انظر [نشر المواعيد النهائية](../نشر-المواعيد-النهائية/)).
- **نسّق الإقلاع والإغلاق.** قد يبدأ التطبيق بإرسال الطلبات قبل أن يستمع السفير. استخدم ترتيب الرفقاء الأصيل حيث توفره المنصة، أو اجعل التطبيق يعيد محاولة اتصاله الأول لفترة وجيزة. وعند الإغلاق، ينبغي أن يُصرّف السفير بعد توقف التطبيق.
- **فضّل الوكلاء الجاهزين.** يمكن تهيئة Envoy وHAProxy وNGINX سفراء وهي أسرع من أي شيء ستكتبه. اكتب وكيلك فقط حين يكون المنطق خاصًا، مثل توجيه الأجزاء المخصص.
- **اختبره وحدةً.** شغّل السفير مقابل خدمة عليا بديلة تخفق عند الطلب وتحقق من المحاولات، والمهل، والترويسات، باستقلال عن التطبيق.

## استخدامات معروفة

- يصف Burns وOppenheimer سفير twemproxy: يتحدث التطبيق إلى ما يعتقد أنه memcache واحد على `localhost`، بينما يجزّئ twemproxy الطلبات عبر نسخ memcache كثيرة. ويضيف كتاب Burns سفراء لوساطة الخدمات ولتقسيم الطلبات بين إصدارات الإنتاج والإصدارات التجريبية من خدمة.
- كثيرًا ما يُنشر Envoy وكيلًا صادرًا لكل حجيرة؛ وتؤتمت شبكات الخدمات مثل Istio ذلك النشر لكل حجيرة، معمّمةً السفير إلى بنية تحتية على مستوى الشبكة.
- يشغّل Dapr رفيقًا تستدعيه التطبيقات على `localhost` للوصول إلى مخازن الحالة، ووسطاء النشر والاشتراك، والخدمات الأخرى عبر واجهة برمجية موحدة.
- يعمل Cloud SQL Auth Proxy بجانب تطبيق ويعالج المصادقة والاتصالات المشفرة بقواعد البيانات المُدارة على Google Cloud.

## أنماط ذات صلة

- [الحاوية الجانبية](../الحاوية-الجانبية/): النمط العام لعملية مساعدة تتشارك دورة حياة مع التطبيق؛ والسفير رفيق متخصص للاستدعاءات الصادرة.
- [حاوية المحوّل](../حاوية-المحوّل/): الصورة المعكوسة. يقدّم السفير العالم الخارجي للتطبيق؛ ويقدّم المحوّل التطبيق للعالم الخارجي بشكل قياسي.
- [شبكة الخدمات](../شبكة-الخدمات/): سفراء لكل خدمة، مهيأون من مستوى تحكم مركزي.
- [الوكيل](../الوكيل/): السلف على مستوى الكائنات، بديل يتحكم في الوصول إلى كائن آخر داخل عملية واحدة.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): نقطة دخول مشتركة على جانب الخادم للحركة الواردة، بينما السفير مساعد لكل عميل للحركة الصادرة.
- [إعادة المحاولة](../إعادة-المحاولة/) و[قاطع الدائرة](../قاطع-الدائرة/): سياسات نموذجية يطبّقها السفير نيابة عن التطبيق.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): تترجم نموذجًا أجنبيًا على المستوى الدلالي؛ ويعالج السفير النقل والاتصال، ويستطيع استضافة ترجمة رقيقة عند الحاجة.

## المراجع وقراءات إضافية

- Brendan Burns وDavid Oppenheimer، «Design patterns for container-based distributed systems»، 8th USENIX Workshop on Hot Topics in Cloud Computing (HotCloud 16)، 2016. <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns، *Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*، O'Reilly Media، 2018، الفصل 3، «Ambassadors».
- Microsoft، «Ambassador pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Brendan Burns، «The Distributed System ToolKit: Patterns for Composite Containers»، مدونة Kubernetes، 2015. <https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- توثيق Kubernetes، «Sidecar Containers». <https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/>
- توثيق Envoy، «What is Envoy». <https://www.envoyproxy.io/docs/envoy/latest/intro/what_is_envoy>
- Chris Richardson، «Pattern: Sidecar»، microservices.io. <https://microservices.io/patterns/deployment/sidecar.html>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
