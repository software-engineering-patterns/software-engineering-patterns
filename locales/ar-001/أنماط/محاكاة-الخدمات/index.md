---
title: محاكاة الخدمات
slug: محاكاة-الخدمات
category: testing
kind: pattern
summary: استبدل اعتمادية حقيقية بمحاكاة على مستوى الشبكة تتحدث بروتوكولها، حتى تستطيع الاختبار مقابلها حين يكون الشيء الحقيقي غير متاح، أو مكلفًا، أو مستحيل التوجيه.
aliases:
  - محاكاة الخدمات
  - محاكاة الواجهات البرمجية
  - الخدمة الافتراضية
  - البديل عبر الشبكة
  - Service Virtualization
  - API Simulation
  - Virtual Service
  - Over-the-wire Stub
tags:
  - integration-testing
  - test-environments
  - microservices
  - http
related:
  - بديل-الاختبار
  - بديل-الاختبار-الثابت
  - الكائن-المزيّف
  - العقود-الموجهة-من-المستهلك
  - الاختبار-المحكم-الإغلاق
  - الكائن-الوهمي
  - هندسة-الفوضى
  - خط-أنابيب-النشر
---
# محاكاة الخدمات

## ملخص

تقيم محاكاة الخدمات بديلًا لاعتمادية حقيقية يستمع على منفذ شبكة حقيقي ويجيب طلبات بروتوكول حقيقية (HTTP، وgRPC، والمراسلة) باستجابات مسجلة أو مكتوبة مسبقًا. ولا يستطيع النظام قيد الاختبار لديك معرفة الفرق دون النظر عن كثب. وتستخدمها للاختبار مقابل اعتماديات غير متاحة، أو مشتركة، أو بطيئة، أو مكلفة لكل استدعاء، أو مستحيل دفعها إلى الحالات المحرجة التي تحتاجها اختباراتك.

## أسماء أخرى

محاكاة الواجهات البرمجية (API simulation)، والخدمة الافتراضية (virtual service)، والبديل عبر الشبكة (over-the-wire stub)، و(في توثيق الأدوات) «خادم HTTP المحاكي» أو «الخادم البديل». وتستخدم أدبيات المؤسسات الأقدم أيضًا «محاكاة الخدمات» لمنتجات تجارية تحاكي الحواسيب المركزية ووسطاء الرسائل.

## الغرض

فك ارتباط اختباراتك وبيئة تطويرك عن توفر الخدمات اللاحقة الحقيقية وسلوكها، مع الاستمرار في تمرين كود الشبكة الحقيقي لديك، والتسلسل، والمهل، ومعالجة الأخطاء.

## المشكلة

تستدعي خدمة الطلبات لديك ثلاثة أشياء عبر الشبكة: مزود دفع يتقاضى رسومًا لكل معاملة في بيئة الاختبار ويقيّد معدل حسابات الاختبار، ونظام مخزون مستودع يملكه فريق آخر لا يعمل إلا خلال ساعات العمل في بيئة التجهيز المشتركة لديهم، وواجهة برمجية لأسعار الشحن تعيد بيئة اختبارها الأسعار الثلاثة نفسها أيًّا كان ما ترسله.

تفشل اختبارات التكامل لديك كل ليلة لأن مخزون التجهيز متوقف. ولا يستطيع أحد اختبار ما يحدث حين يستغرق مزود الدفع ثماني ثوانٍ للإجابة، لأن بيئة الاختبار تجيب دائمًا في 200 ملّي ثانية. ولا يستطيع أحد اختبار `409 Conflict` من المخزون، لأنك لا تستطيع جعل نظام الفريق الآخر يعيده عند الطلب. ولا يستطيع المطورون في القطار تشغيل التطبيق إطلاقًا.

تستطيع استبدال كل عميل بـ[بديل الاختبار](../بديل-الاختبار/) داخل العملية. يصلح ذلك السرعة والحتمية، لكنه يتخطى عميل HTTP، وتحليل JSON، وسياسة إعادة المحاولة، وضبط المهل، وإعدادات TLS: بالضبط الكود الذي ينكسر في الإنتاج. تريد شيئًا وسطًا: كود العميل الحقيقي يتحدث عبر مقبس حقيقي إلى شيء تتحكم فيه.

## السياق والقوى المؤثرة

- **الأمانة للواقع مقابل التحكم.** الاعتمادية الحقيقية أكثر شركاء الاختبار أمانة وأقلهم قابلية للتحكم. والبديل داخل العملية أكثرها قابلية للتحكم ويتخطى طبقة الشبكة كليًا.
- **التنافس على البيئات.** بيئات التجهيز المشتركة نادرة، ومتقلبة، ومليئة ببيانات الفرق الأخرى.
- **الكلفة والحصص.** تتقاضى بعض بيئات اختبار الأطراف الثالثة رسومًا لكل استدعاء، أو تخنق مفاتيح الاختبار، أو تحظر اختبار الحمل.
- **حالات يصعب بلوغها.** المهل، وأخطاء `5xx`، والحمولات المشوّهة، والاستجابات البطيئة المتقطرة، وحالات الأعمال النادرة (بطاقة مرفوضة للاحتيال، وسلعة متوقفة) هي ما تحتاج اختباره أكثر وما لا تريد الأنظمة الحقيقية إنتاجه.
- **الانجراف.** المحاكاة جيدة بقدر آخر تحديث لها فقط. وحين تتغير الواجهة البرمجية الحقيقية، تستمر المحاكاة في الكذب بثقة.
- **التطوير المتوازي.** كثيرًا ما تحتاج الفرق البناء مقابل واجهة برمجية لم توجد بعد.

## الحل

شغّل عملية تنتحل الاعتمادية على مستوى البروتوكول. ووجّه النظام قيد الاختبار إليها بالضبط (رابط أساسي، أو اسم مضيف، أو عنوان وسيط)، لا بتغيير الكود أبدًا. تطابق الخدمة الافتراضية الطلبات الواردة مع مجموعة قواعد وتعيد استجابات مكتوبة مسبقًا، اختياريًا مع تأخيرات، أو أعطال، أو تغييرات حالة.

المشاركون:

- **النظام قيد الاختبار**: خدمتك، دون تغيير، مضبوطة بعنوان الخدمة الافتراضية.
- **الخدمة الافتراضية**: خادم يتحدث بروتوكول الاعتمادية. يحمل مطابقات الطلبات، وقوالب الاستجابات، وحالة اختيارية، وسجل طلبات.
- **تعريفات المحاكاة**: البيانات التي تصف السلوك، ويُفضّل حفظها في التحكم بالإصدارات. تأتي من ثلاثة مصادر: بدائل مكتوبة يدويًا، أو تسجيلات لحركة حقيقية، أو توليد من مواصفة واجهة برمجية مثل OpenAPI.
- **واجهة التحكم**: واجهة برمجية إدارية تستخدمها الاختبارات لتحميل السيناريوهات، وضبط الحالة («هذا المنتج نفد الآن»)، وحقن الأعطال، وقراءة سجل الطلبات المستلمة للتحقق.
- **المسجِّل** (اختياري): وضع وكيل يمرر الحركة إلى الاعتمادية الحقيقية مرة ويحفظ التبادلات تعريفاتِ محاكاة جديدة.

الخطوة المفتاحية أن الحد يقع على السلك، لا في رسم كائناتك. وكل شيء على جانبك من السلك، بما فيه تجميع الاتصالات، والتسلسل، ومعالجة المهل، يعمل حقيقيًا.

## البنية

```mermaid
flowchart LR
    T[Test or developer] -->|load scenario, set state| A[Control API]
    T -->|drives| S[System under test]
    S -->|real HTTP| V[Virtual service]
    A --> V
    V --> M{Match request}
    M -->|matched| R[Scripted response, delay, or fault]
    M -->|no match| E[Explicit 501 and journal entry]
    V -. record mode .-> D[(Real dependency)]
    D -. saved exchanges .-> V
```

يخبر الاختبار أولًا الخدمة الافتراضية أي سيناريو تؤدي. ثم يمرّن النظام قيد الاختبار بشكل عادي. ويصل كل طلب صادر إلى الخدمة الافتراضية، التي تطابقه مع القواعد وترد. وتحصل الطلبات غير المطابقة على خطأ صاخب مميز بدلًا من افتراض صامت، فتظهر الفجوات في المحاكاة إخفاقات لا سلوكًا مربكًا. وبعد الاختبار، يدعك السجل تؤكد على ما أرسلته خدمتك فعلًا. وفي وضع التسجيل، تمرر الخدمة الافتراضية إلى الاعتمادية الحقيقية وتلتقط التبادل لإعادة التشغيل لاحقًا.

## مثال

هذه خدمة مخزون افتراضية صغيرة لكن كاملة مبنية على وحدة `http` في Node. تدعم المطابقة على الطريقة والمسار، والحالة لكل سيناريو، والكمون، وحقن الأعطال، وسجلًا. وتفعل الأدوات الحقيقية مثل WireMock أو Mountebank أكثر بكثير، لكن الشكل نفسه.

```typescript
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";

interface RecordedRequest { method: string; path: string; body: unknown; at: number }

interface StubRule {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: RegExp;
  respond: (match: RegExpMatchArray, body: unknown, state: Map<string, number>) => {
    status: number;
    body?: unknown;
    delayMs?: number;
    fault?: "reset"; // drop the connection without a response
  };
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : undefined;
}

export class VirtualService {
  readonly journal: RecordedRequest[] = [];
  readonly state = new Map<string, number>();
  private rules: StubRule[] = [];
  private server?: Server;

  use(rules: StubRule[]): this {
    this.rules = rules;
    return this;
  }

  async start(port = 0): Promise<string> {
    this.server = createServer(async (req, res) => {
      const body = await readJson(req);
      const path = new URL(req.url ?? "/", "http://localhost").pathname;
      this.journal.push({ method: req.method ?? "GET", path, body, at: Date.now() });

      for (const rule of this.rules) {
        const match = req.method === rule.method ? path.match(rule.path) : null;
        if (!match) continue;
        const reply = rule.respond(match, body, this.state);
        if (reply.delayMs) await new Promise((r) => setTimeout(r, reply.delayMs));
        if (reply.fault === "reset") return req.socket.destroy();
        res.writeHead(reply.status, { "content-type": "application/json" });
        return res.end(reply.body === undefined ? "" : JSON.stringify(reply.body));
      }
      // Unmatched requests fail loudly so gaps in the simulation are visible.
      res.writeHead(501, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "no stub matched", method: req.method, path }));
    });
    await new Promise<void>((resolve) => this.server!.listen(port, resolve));
    const { port: bound } = this.server.address() as AddressInfo;
    return `http://127.0.0.1:${bound}`;
  }

  async stop(): Promise<void> {
    await new Promise<void>((resolve, reject) => this.server?.close((e) => (e ? reject(e) : resolve())));
  }
}
```

السيناريو مجموعة قواعد قابلة لإعادة الاستخدام. يمذج هذا مستويات المخزون بحالة، فيُنقص الحجز المخزون فعلًا ويحصل حجز ثانٍ للوحدة الأخيرة على `409`.

```typescript
export function inventoryScenario(): StubRule[] {
  return [
    {
      method: "GET",
      path: /^\/v2\/stock\/([A-Z0-9-]+)$/,
      respond: ([, sku], _body, state) =>
        state.has(sku) ? { status: 200, body: { sku, available: state.get(sku) } } : { status: 404 },
    },
    {
      method: "POST",
      path: /^\/v2\/reservations$/,
      respond: (_m, body, state) => {
        const { sku, quantity } = body as { sku: string; quantity: number };
        const available = state.get(sku) ?? 0;
        if (quantity > available) return { status: 409, body: { code: "INSUFFICIENT_STOCK", available } };
        state.set(sku, available - quantity);
        return { status: 201, body: { reservationId: `res-${sku}-${available}`, sku, quantity } };
      },
    },
  ];
}

export function slowInventoryScenario(delayMs: number): StubRule[] {
  return inventoryScenario().map((rule) => ({
    ...rule,
    respond: (m, b, s) => ({ ...rule.respond(m, b, s), delayMs }),
  }));
}
```

يقود الاختبار `InventoryClient` الحقيقي، باستدعاء `fetch` الحقيقي ومهلته الحقيقية، مقابل الخدمة الافتراضية.

```typescript
import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";

class InventoryUnavailableError extends Error {}

class InventoryClient {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 1_000) {}

  async reserve(sku: string, quantity: number): Promise<{ reservationId: string } | { outOfStock: true }> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}/v2/reservations`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ sku, quantity }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (cause) {
      throw new InventoryUnavailableError("inventory did not answer", { cause });
    }
    if (response.status === 409) return { outOfStock: true };
    if (!response.ok) throw new InventoryUnavailableError(`inventory returned ${response.status}`);
    return (await response.json()) as { reservationId: string };
  }
}

const inventory = new VirtualService();
let baseUrl = "";

before(async () => { baseUrl = await inventory.start(); });
after(async () => { await inventory.stop(); });
beforeEach(() => {
  inventory.journal.length = 0;
  inventory.state.clear();
  inventory.state.set("LAMP-042", 1);
  inventory.use(inventoryScenario());
});

test("second reservation for the last unit reports out of stock", async () => {
  const client = new InventoryClient(baseUrl);
  assert.ok("reservationId" in (await client.reserve("LAMP-042", 1)));
  assert.deepEqual(await client.reserve("LAMP-042", 1), { outOfStock: true });
  assert.equal(inventory.journal.length, 2);
});

test("a slow inventory system surfaces as InventoryUnavailableError", async () => {
  inventory.use(slowInventoryScenario(1_500));
  const client = new InventoryClient(baseUrl, 300);
  await assert.rejects(client.reserve("LAMP-042", 1), InventoryUnavailableError);
});
```

الاختبار الثاني هو الذي لا تستطيع كتابته مقابل نظام تجهيز حقيقي: يثبت أن مهلة العميل تنطلق فعلًا عبر مقبس حقيقي. ولن يمرّن بديل `InventoryClient` داخل العملية ذلك الكود أبدًا.

## متى تستخدمه

- يملك الاعتمادية فريق آخر أو طرف ثالث وكثيرًا ما تكون غير متاحة، أو مشتركة، أو بطيئة إعادة الضبط في بيئات الاختبار.
- تكلّف الاستدعاءات إلى الاعتمادية الحقيقية مالًا، أو تستهلك حصصًا، أو لها آثار جانبية لا تستطيع التراجع عنها (إرسال بريد، وخصم البطاقات، وتسجيل شحنات).
- تحتاج اختبار المهل، وإعادات ضبط الاتصال، واستجابات `5xx`، والحمولات المشوّهة، أو حالات الأعمال النادرة عند الطلب.
- تريد أن يشغّل المطورون الخدمة كاملة محليًا أو دون اتصال بدون دزينة خدمات أخرى.
- تبني مقابل واجهة برمجية مواصفة لكن غير منفذة بعد.
- تشغّل اختبارات أداء وتحتاج اعتمادية تستجيب بكمون متوقع، أو لن تنهار تحت حملك.

## متى لا تستخدمه

- لاختبارات الوحدات لمنطقك الخاص. [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/) أو [الكائن المزيّف](../الكائن-المزيّف/) داخل العملية أسرع، وأبسط، وبلا منافذ لإدارتها.
- فحصًا وحيدًا لاتفاقك مع المزود. ترمّز المحاكاة افتراضاتك؛ استخدم [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/) أو تشغيلًا دوريًا مقابل الشيء الحقيقي لالتقاط الانجراف.
- حين تكون الاعتمادية الحقيقية رخيصة، وسريعة، وسهلة التشغيل في حاوية (قاعدة بيانات، أو ذاكرة مؤقتة، أو وسيط). شغّل الشيء الحقيقي؛ فمحاكاة PostgreSQL لعبة خاسرة.
- حين يكون سلوك الاعتمادية معقدًا وذا حالة بما يكفي لتصبح المحاكاة تنفيذًا ثانيًا له يجب أن تصونه.
- حين لن يملك أحد تحديث المحاكاة مع تطور الواجهة البرمجية الحقيقية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يمرّن كود الشبكة، والتسلسل، والمهل الحقيقي لديك | تنجرف المحاكاة عن الواجهة البرمجية الحقيقية وقد تعطي ثقة زائفة |
| يجعل الإخفاقات والحالات النادرة قابلة للتكرار عند الطلب | عملية، ومنفذ، ومجموعة تعريفات أخرى للتشغيل والصيانة |
| يزيل الاعتماد على البيئات المشتركة المتقلبة | يسهل الخطأ الدقيق في السلوك ذي الحالة |
| يتجنب الكلفة لكل استدعاء، والحصص، والآثار الجانبية غير القابلة للعكس | قد تلتقط الحركة المسجلة أسرارًا أو بيانات شخصية |
| يدع الفرق تبني مقابل واجهات برمجية لم توجد بعد | أبطأ من البدائل داخل العملية، فأقل ملاءمة لمجموعات الوحدات الكبيرة |

التوتر المحوري بين الأمانة للواقع والصيانة. المحاكاة الرقيقة بحفنة استجابات جاهزة رخيصة وتبقى صحيحة تقريبًا؛ والمحاكاة الغنية ذات الحالة تدعك تختبر أكثر لكنها تصبح برمجيات يجب أن تبقيها متزامنة مع نظام شخص آخر. أبقِ المحاكاة رقيقة بقدر ما تحتاج الاختبارات، وولّدها من مواصفة المزود أو التسجيلات حيث تستطيع، واقرنها باختبارات العقود حتى يصبح الانجراف بناءً فاشلًا لا حادثة إنتاج.

## ملاحظات التنفيذ

- **افشل بصخب على الطلبات غير المطابقة.** أعد حالة مميزة مثل `501` مع تفاصيل الطلب، وأفشل الاختبار. يخفي الافتراض المتساهل (`200` بمتن فارغ) العلل.
- **احفظ التعريفات في التحكم بالإصدارات** بجوار الاختبارات التي تستخدمها، وراجع تغييراتها كالكود.
- **نظّف التسجيلات.** كثيرًا ما تحتوي الحركة المسجلة رموزًا، وأرقام بطاقات، وبيانات شخصية. احجبها قبل الإيداع، ولا تسجل أبدًا مقابل الإنتاج بحسابات عملاء حقيقية.
- **أعد التسجيل أو التحقق على جدول.** تلتقط مهمة ليلية تعيد تشغيل الطلبات مقابل بيئة الاختبار الحقيقية وتقارن الاستجابات الانجراف مبكرًا.
- **اعزل لكل اختبار.** أعد ضبط الحالة والسجل بين الاختبارات، أو ابدأ خدمة افتراضية لكل ملف اختبار على منفذ عشوائي (`listen(0)`)، حتى تعمل الاختبارات بالتوازي. هكذا تبقي المجموعات [محكمة](../الاختبار-المحكم-الإغلاق/).
- **تحقق باعتدال.** يدعك السجل تؤكد على الاستدعاءات الصادرة، وهذا مفيد لفحوص «لم نخصم مرتين أبدًا». والتأكيد على كل ترويسة يقرن الاختبارات بتفاصيل عرضية، الفخ نفسه للإفراط في استخدام [الكائن الوهمي](../الكائن-الوهمي/).
- **حاكِ الأعطال عمدًا.** الكمون، وإعادات الضبط، والاستجابات الجزئية رخيصة الإضافة وتختبر كود المرونة (المهل، و[قاطع الدائرة](../قاطع-الدائرة/)، و[إعادة المحاولة](../إعادة-المحاولة/)) الذي لا يعمل خلاف ذلك إلا أثناء الحوادث. وتشغيل أعطال مماثلة مقابل الإنتاج هو [هندسة الفوضى](../هندسة-الفوضى/)، نشاط مختلف وأخطر بهدف مختلف.
- **انتبه للتمييز عن بدائل الاختبار.** تصف مفردات [بديل الاختبار](../بديل-الاختبار/) لدى Gerard Meszaros (العقب، والمزيف، والمحاكي، والجاسوس) أدوارًا؛ وتلعب الخدمة الافتراضية تلك الأدوار عبر الشبكة بدلًا من داخل العملية. والخدمة الافتراضية التي لا تعيد إلا بيانات جاهزة عقب خارج العملية؛ والتي لها سلوك ذو حالة مزيف خارج العملية.

## استخدامات معروفة

- تعمل WireMock، أصلًا مكتبة Java، خادم محاكاة HTTP مستقلًا بمطابقة الطلبات، والقوالب، والسيناريوهات ذات الحالة، وحقن الأعطال، والتسجيل وإعادة التشغيل.
- توفر Mountebank «منتحلين» لـHTTP، وHTTPS، وTCP، وSMTP، مضبوطين عبر واجهة REST برمجية.
- Hoverfly أداة محاكاة قائمة على الوكيل مكتوبة بـGo بوضعي الالتقاط والمحاكاة.
- تعترض Mock Service Worker الطلبات في المتصفحات وNode.js؛ وتحاكي على مستوى اعتراض الطلبات لا على منفذ منفصل.
- جلبت منتجات تجارية من موردين مثل Broadcom (سابقًا CA Technologies)، وParasoft، وTricentis مصطلح «محاكاة الخدمات» إلى اختبار المؤسسات، خاصة لاعتماديات الحواسيب المركزية والمراسلة.

## أنماط ذات صلة

- [بديل الاختبار](../بديل-الاختبار/): الفكرة العامة؛ ومحاكاة الخدمات بديل اختبار يعيش على الجانب البعيد من اتصال شبكة.
- [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/): المكافئ داخل العملية لخدمة افتراضية تعيد استجابات جاهزة.
- [الكائن المزيّف](../الكائن-المزيّف/): المكافئ داخل العملية لخدمة افتراضية ذات حالة.
- [الكائن الوهمي](../الكائن-الوهمي/): يتحقق من التفاعلات؛ ويقدم سجل الخدمة الافتراضية تحققًا مماثلًا بعد الحدث.
- [العقود الموجهة من المستهلك](../العقود-الموجهة-من-المستهلك/): يبقي المحاكاة صادقة بفحص المزود مقابل توقعات المستهلك.
- [الاختبار المحكم الإغلاق](../الاختبار-المحكم-الإغلاق/): الخدمات الافتراضية طريقة شائعة لجعل الاختبارات محكمة دون التخلي عن كود الشبكة الحقيقي.
- [هندسة الفوضى](../هندسة-الفوضى/): يحقن الأعطال في أنظمة الإنتاج الحقيقية، بينما تحقنها محاكاة الخدمات في اختبار متحكم فيه.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): تدع الخدمات الافتراضية المراحل المبكرة من خط النشر تشغّل اختبارات التكامل دون بيئات مشتركة.

## المراجع وقراءات إضافية

- ويكيبيديا، «Service virtualization». <https://en.wikipedia.org/wiki/Service_virtualization>
- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. مصدر مفردات بدائل الاختبار. <http://xunitpatterns.com/>
- Martin Fowler، «TestDouble»، martinfowler.com، 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler، «SelfInitializingFake»، martinfowler.com، 2009. يصف مقاربة التسجيل ثم إعادة التشغيل. <https://martinfowler.com/bliki/SelfInitializingFake.html>
- Toby Clemson، «Testing Strategies in a Microservice Architecture»، martinfowler.com، 2014. <https://martinfowler.com/articles/microservice-testing/>
- Ian Robinson، «Consumer-Driven Contracts: A Service Evolution Pattern»، martinfowler.com، 2006. <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010. يناقش بدائل الاختبار للأنظمة الخارجية في اختبار القبول.
- توثيق WireMock. <https://wiremock.org/docs/>
- توثيق Mock Service Worker. <https://mswjs.io/>
