---
title: الرصاصة الكاشفة
slug: الرصاصة-الكاشفة
category: organizational
kind: pattern
summary: ابنِ أولًا مسارًا رقيقًا بجودة الإنتاج عبر كل طبقة من النظام، وانظر أين يقع، وعدّل تصويبك بتنمية ذلك الكود الحقيقي.
aliases:
  - الرصاصة الكاشفة
  - الكود الكاشف
  - التطوير بالرصاصة الكاشفة
  - Tracer Bullet
  - Tracer Code
  - Tracer Bullet Development
tags:
  - agile
  - incremental-delivery
  - architecture
  - risk-reduction
related:
  - الهيكل-العظمي-الماشي
  - الاستكشاف-السريع
  - المنتج-الأدنى-القابل-للتطبيق
  - معمارية-الشرائح-العمودية
  - التكامل-المستمر
  - التصميم-الشامل-المسبق
  - لن-تحتاج-إليه
---
# الرصاصة الكاشفة

## ملخص

الرصاصة الكاشفة قطعة رقيقة من كود حقيقي بجودة الإنتاج تعمل من طرف إلى طرف عبر كل طبقة من نظام جديد: واجهة المستخدم، والواجهة البرمجية، ومنطق النطاق، والتخزين، والتكاملات الخارجية. تفعل القليل جدًا، لكنها تفعله حقيقةً، فترى فورًا هل تصيب المعمارية الهدف. ثم تحتفظ بالكود وتثخّنه، ميزة بعد ميزة، بدلًا من التخلص منه.

## أسماء أخرى

الكود الكاشف (Tracer code)، والتطوير بالرصاصة الكاشفة (tracer bullet development). قدّم Andrew Hunt وDavid Thomas المصطلح في *The Pragmatic Programmer*. وتتداخل الفكرة كثيرًا مع [الهيكل العظمي الماشي](../الهيكل-العظمي-الماشي/) لـAlistair Cockburn؛ وتُغطّى الفروق أدناه.

## الغرض

الحصول على تغذية راجعة سريعة وملموسة عن مدى تلاؤم قطع نظام جديد معًا وعن كون النتيجة ما يريده المستخدمون، ببناء مسار واحد ضيق لكنه حقيقي عبر النظام كله قبل بناء أي طبقة بعمق.

## المشكلة

يبدأ فريقك ميزة لتتبع الشحنات لمتجر إلكتروني. ينبغي أن يستطيع العملاء فتح صفحة طلب ورؤية أين طردهم. ويلمس العمل صفحة React، ونقطة نهاية REST جديدة، وقاعدة بيانات الطلبات، وواجهة تتبع برمجية لشركة شحن، وطابور رسائل لتحديثات الحالة، ونشرًا إلى عنقود جديد.

الخطة الطبيعية تقسيم العمل حسب الطبقة. يصمم شخص مخطط قاعدة البيانات الكامل، ويكتب آخر عميلًا كاملًا لشركة الشحن يغطي كل نقطة نهاية تقدمها، ويبني ثالث الواجهة ببيانات مزيفة. وبعد ستة أسابيع تدمجون. وعندها تكتشفون أن شركة الشحن تعيد طوابع زمنية بلا مناطق زمنية، وأن الطابور يسلّم التحديثات بغير ترتيب، وأن الواجهة تتوقع حقلًا لا توفره الواجهة البرمجية أبدًا، وأن سياسة الشبكة في العنقود تمنع الاستدعاءات الصادرة إلى شركة الشحن. كل طبقة اكتملت؛ والنظام لا يعمل. والأسوأ، لم يُرِ أحد عميلًا أي شيء لستة أسابيع، فلا تعرفون أيضًا هل كان «أين طردي» السؤال الصحيح أصلًا.

الصعوبة الجوهرية أنك تطلق في الظلام. المتطلبات غامضة، والتقنيات جديدة على الفريق، والتفاعلات بين المكونات هي حيث تعيش المخاطر الحقيقية. وتحديد كل شيء مسبقًا لا يزيل ذلك الغموض؛ بل يؤخر فقط لحظة اكتشافه.

## السياق والقوى المؤثرة

- **مخاطر التكامل هي المجهول الأكبر.** المكونات المنفردة مفهومة عادةً. أما كيف تتصرف معًا، تحت ظروف شبكة حقيقية، وبصيغ بيانات حقيقية، فليس كذلك.
- **المتطلبات ضبابية.** كثيرًا ما لا يستطيع المستخدمون قول ما يريدون حتى يروا شيئًا يعمل.
- **العمل الذي يُرمى مكلف.** تعلّمك النماذج الأولية أشياء، ثم يُتخلص منها. ولو استطاع التعلم أن يعيش في كود تحتفظ به، لوفّرت إعادة العمل.
- **أصحاب المصلحة يريدون تقدمًا مرئيًا.** مسار يعمل من طرف إلى طرف أكثر إقناعًا بكثير من مخطط مكتمل.
- **الكود الرقيق يمكن أن يكون كودًا جيدًا.** جودة الإنتاج تعني الاختبارات، ومعالجة الأخطاء، والتسجيل، لا الاكتمال. تريد كل الأولى ولا شيء تقريبًا من الأخير في البداية.
- **المسار الأول سيكون خاطئًا في مواضع.** لا تنجح المقاربة إلا إن قبل الفريق تعديل التصويب أمرًا طبيعيًا، لا فشلًا.

## الحل

يستعير Hunt وThomas الصورة من المدفعية. تُحشى الطلقات الكاشفة بين الذخيرة العادية وتتوهج أثناء طيرانها، فيرى الرامي أين تقع الطلقات فعلًا ويصحح في الوقت الحقيقي، بدلًا من حساب كل شيء مسبقًا (انظر [الذخيرة الكاشفة](https://en.wikipedia.org/wiki/Tracer_ammunition)). وفي البرمجيات، الرصاصة الكاشفة هي أول قطعة كود تربط كل مكوّن رئيسي، باستخدام التقنيات الحقيقية وهدف النشر الحقيقي.

ابنِ ذلك المسار بهذه القواعد:

- **المس كل طبقة.** تمضي الرصاصة الكاشفة من نقرة المستخدم إلى قاعدة البيانات والخدمة الخارجية وتعود. وتخطي طبقة يفسد الغرض، لأن تلك الطبقة هي حيث تنتظر المفاجأة.
- **أبقه نحيلًا، لا زائفًا.** نفّذ سيناريو واحدًا بمسار سعيد واحد، وحقول دنيا، وخوارزميات بسيطة. ثبّت في الكود ما يجب، لكن ضع التثبيت خلف الواجهات الحقيقية.
- **اكتبه بمعايير الإنتاج.** اختبارات، ومعالجة أخطاء، وتسجيل مهيكل، وخط أنابيب بناء حقيقي. فهذا الكود هو الهيكل الذي ستنمّيه، لا مسودة.
- **اعرضه وقِسه.** اعرض المسار على المستخدمين، وراقبه في بيئة حقيقية، واجمع ما تتعلمه.
- **عدّل وثخّن.** غيّر الأجزاء التي أخطأت. ثم أضف الميزة التالية بمدّ المسار، لا ببناء مسار موازٍ أبدًا.

المشاركون:

- **مسار الرصاصة الكاشفة**: الشريحة الدنيا من طرف إلى طرف عبر كل المكونات.
- **حدود المكونات**: الواجهات بين الطبقات، التي تمرّنها الرصاصة الكاشفة والتي تبقى في مكانها مع نمو التنفيذات.
- **حلقة التغذية الراجعة**: العروض، والاختبارات المؤتمتة من طرف إلى طرف، وقياسات الإنتاج التي تخبرك أين وقعت الطلقة.
- **الفريق**: يختار ما ينبغي أن تصيبه الجولة التالية، بناءً على ما كشفته الأخيرة.

### كيف تختلف عن جيرانها

[الاستكشاف السريع](../الاستكشاف-السريع/) كود بحثي يُكتب للإجابة عن سؤال واحد ثم يُتخلص منه. والرصاصة الكاشفة يُحتفظ بها. و[الهيكل العظمي الماشي](../الهيكل-العظمي-الماشي/) هو الرصاصة الكاشفة الأولى منظورًا إليها بعدسة المعمارية والنشر: يركز Cockburn على وظيفة صغيرة جدًا من طرف إلى طرف إضافة إلى آلية البناء والنشر حولها. والتطوير بالرصاصة الكاشفة هو العادة المستمرة لتنمية النظام على امتداد مسارات كهذه وتصحيح التصويب بعد كل منها. و[المنتج الأدنى القابل للتطبيق](../المنتج-الأدنى-القابل-للتطبيق/) يختبر فرضية أعمال مع العملاء وقد لا يتضمن كودًا على الإطلاق؛ والرصاصة الكاشفة تختبر فرضية تقنية ووظيفية وتتضمن دائمًا كودًا حقيقيًا. وأخيرًا، يحذّر *The Pragmatic Programmer* نفسه من الخلط بين الكود الكاشف والنمذجة الأولية: النموذج الأولي يستكشف جانبًا واحدًا من النظام ويُتخلص منه، بينما الكود الكاشف جزء حقيقي، وإن كان ناقصًا، من المنتج النهائي.

## البنية

```mermaid
flowchart LR
    UI[Order page] --> API[GET /orders/:id/tracking]
    API --> SVC[TrackingService]
    SVC --> DB[(Orders table)]
    SVC --> CARRIER[Carrier API adapter]
    CARRIER --> EXT[Carrier sandbox]
    TEST[End-to-end test] -. fires through .-> UI
    SVC -. logs and metrics .-> OBS[Observability]
```

يطلق الاختبار من طرف إلى طرف طلبًا عبر صفحة الطلب ونقطة النهاية، التي تقرأ طلبًا واحدًا من قاعدة البيانات الحقيقية وتسأل البيئة التجريبية لشركة الشحن عن حالة. وكل سهم استدعاء حقيقي عبر النقل الحقيقي. وخلف كل صندوق يجلس أرق تنفيذ يعمل: شركة شحن واحدة، وحقل حالة واحد، ولا تخزين مؤقت. وتُظهر السجلات والمقاييس أين تصيب وأين تخطئ، وتثخّن الدورة التالية أي صندوق ثبت أنه الأضعف.

## مثال

تسلّم هذه الرصاصة الكاشفة بلغة TypeScript تتبع الشحنات لشركة شحن واحدة، من طرف إلى طرف، باستخدام خادم HTTP المدمج في Node و`fetch`. والواجهات هي التي يتوقع الفريق الاحتفاظ بها؛ والتنفيذات رقيقة عمدًا.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

// Domain types: start with the fields the first screen needs, nothing more.
export interface TrackingStatus {
  orderId: string;
  carrier: "acme-parcel";
  state: "label-created" | "in-transit" | "delivered" | "unknown";
  lastUpdatedAt: string; // ISO 8601, always UTC
}

export interface OrderRepository {
  findTrackingNumber(orderId: string): Promise<string | undefined>;
}

export interface CarrierClient {
  fetchStatus(trackingNumber: string): Promise<Omit<TrackingStatus, "orderId">>;
}

// Thin but real: talks to the actual database through a pooled client.
export class PgOrderRepository implements OrderRepository {
  constructor(private readonly db: { query(sql: string, args: unknown[]): Promise<{ rows: any[] }> }) {}

  async findTrackingNumber(orderId: string): Promise<string | undefined> {
    const { rows } = await this.db.query(
      "select tracking_number from orders where id = $1",
      [orderId],
    );
    return rows[0]?.tracking_number ?? undefined;
  }
}

// Thin but real: one carrier, one endpoint, explicit time zone handling.
export class AcmeParcelClient implements CarrierClient {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async fetchStatus(trackingNumber: string): Promise<Omit<TrackingStatus, "orderId">> {
    const response = await fetch(`${this.baseUrl}/v2/shipments/${encodeURIComponent(trackingNumber)}`, {
      headers: { authorization: `Bearer ${this.apiKey}` },
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`carrier responded ${response.status}`);
    const body = (await response.json()) as { status: string; updated: string; tz_offset: string };
    return {
      carrier: "acme-parcel",
      state: mapAcmeState(body.status),
      // The tracer revealed that the carrier sends local time plus a separate offset.
      lastUpdatedAt: new Date(`${body.updated}${body.tz_offset}`).toISOString(),
    };
  }
}

function mapAcmeState(raw: string): TrackingStatus["state"] {
  switch (raw) {
    case "LBL": return "label-created";
    case "TRN": return "in-transit";
    case "DLV": return "delivered";
    default: return "unknown";
  }
}

export class TrackingService {
  constructor(private readonly orders: OrderRepository, private readonly carrier: CarrierClient) {}

  async statusFor(orderId: string): Promise<TrackingStatus | undefined> {
    const trackingNumber = await this.orders.findTrackingNumber(orderId);
    if (!trackingNumber) return undefined;
    const status = await this.carrier.fetchStatus(trackingNumber);
    return { orderId, ...status };
  }
}

export function trackingHandler(service: TrackingService) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const match = /^\/orders\/([\w-]+)\/tracking$/.exec(req.url ?? "");
    if (req.method !== "GET" || !match) {
      res.writeHead(404).end();
      return;
    }
    try {
      const status = await service.statusFor(match[1]);
      if (!status) {
        res.writeHead(404, { "content-type": "application/json" }).end('{"error":"no shipment"}');
        return;
      }
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(status));
    } catch (error) {
      console.error(JSON.stringify({ event: "tracking.failed", orderId: match[1], error: String(error) }));
      res.writeHead(502, { "content-type": "application/json" }).end('{"error":"carrier unavailable"}');
    }
  };
}
```

التوصيل والاختبار من طرف إلى طرف جزء من الرصاصة الكاشفة أيضًا. يعمل الاختبار في خط الأنابيب مقابل قاعدة بيانات مزروعة بالبيانات والبيئة التجريبية لشركة الشحن، فكل إيداع يطلق الرصاصة مجددًا.

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

test("an order with a shipment shows its tracking status end to end", async () => {
  const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
  await pool.query(
    "insert into orders (id, tracking_number) values ($1, $2) on conflict (id) do nothing",
    ["ord-1001", process.env.SANDBOX_TRACKING_NUMBER],
  );

  const service = new TrackingService(
    new PgOrderRepository(pool),
    new AcmeParcelClient(process.env.CARRIER_SANDBOX_URL!, process.env.CARRIER_API_KEY!),
  );
  const server = createServer(trackingHandler(service)).listen(0);
  const { port } = server.address() as { port: number };

  try {
    const response = await fetch(`http://localhost:${port}/orders/ord-1001/tracking`);
    assert.equal(response.status, 200);
    const body = (await response.json()) as TrackingStatus;
    assert.equal(body.orderId, "ord-1001");
    assert.match(body.lastUpdatedAt, /Z$/);
  } finally {
    server.close();
    await pool.end();
  }
});
```

لاحظ ما تتركه الرصاصة الكاشفة: شركة شحن ثانية، والتخزين المؤقت، والتحديثات المدفوعة عبر الطابور، وإعادات المحاولة، والتقسيم إلى صفحات. وكلٌّ منها يصبح جولة لاحقة، تُضاف إلى هذا المسار. ولاحظ أيضًا ما التقطته أصلًا: غرابة المنطقة الزمنية في حمولة شركة الشحن، التي كان عميل مزيف سيخفيها حتى أسبوع التكامل.

## متى تستخدمه

- تبني شيئًا جديدًا متطلباته غامضة ويحتاج المستخدمون رؤيته يعمل قبل أن يستطيعوا التفاعل.
- يمتد النظام عبر عدة تقنيات أو فرق، والجزء الأخطر كيف تتصل القطع.
- تتبنى إطار عمل، أو منصة، أو واجهة برمجية لطرف ثالث غير مألوفة وتريد إيجاد حوافها الحادة داخل كود حقيقي.
- يحتاج أصحاب المصلحة دليلًا مبكرًا صادقًا على التقدم بدلًا من تقارير نسبة الإنجاز لكل طبقة.
- تريد أن يوجد خط أنابيب البناء، والاختبار، والنشر من الأسبوع الأول بدلًا من الأخير.

## متى لا تستخدمه

- تحتاج الإجابة عن سؤال تقني ضيق واحد، مثل هل تستطيع مكتبة تحليل صيغة. اكتب [استكشافًا سريعًا](../الاستكشاف-السريع/) وتخلص منه.
- المعمارية مطروقة جيدًا وقد بنى الفريق النوع نفسه من الأنظمة مرات كثيرة. فلا تضيف الرصاصة الكاشفة إلا قليلًا مما لا يعرفه الفريق أصلًا.
- تستكشف الشكل والإحساس أو فكرة أعمال مع المستخدمين ولا تنوي الاحتفاظ بالكود. فالنموذج الورقي أو تجربة [المنتج الأدنى القابل للتطبيق](../المنتج-الأدنى-القابل-للتطبيق/) أرخص.
- يفرض قيد خارجي، مثل جهة تنظيمية، تصميمًا محددًا بالكامل قبل كتابة أي كود. ما زلت تستطيع بناء رصاصات كاشفة داخل ذلك التصميم، لكنها لن تشكّله.
- لا يستطيع الفريق مقاومة معاملة الرصاصة الكاشفة على أنها «منجزة». فإن كان مسار رقيق سيُشحن منتجًا نهائيًا دون وقت لتثخينه، فأنت تبني دينًا تقنيًا، لا رصاصة كاشفة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُظهر مشكلات التكامل في أيام بدلًا من أشهر | يتشكل الكود المبكر بتخمينات قد تحتاج مراجعة مؤلمة |
| يرى المستخدمون شيئًا حقيقيًا ويتفاعلون معه مبكرًا | قد يُظن العرض المرئي منتجًا شبه مكتمل |
| يعيش التعلم في كود تحتفظ به، فيُتخلص من عمل أقل | تتطلب معايير الإنتاج من اليوم الأول، وهو ما يبدو أبطأ في البداية |
| يوجد خط الأنابيب، والنشر، وقابلية الرصد من البداية | يصعب تقسيمها بين المتخصصين الذين يفضلون امتلاك طبقة واحدة |
| تمد كل ميزة مسارًا عاملًا، فيبقى النظام مدمجًا دائمًا | قد تتصلب واجهات المسار الأول مبكرًا إن توقف الفريق عن مساءلتها |

التوتر المحوري بين الاحتفاظ بالكود والبقاء مرنًا. لأنك تحتفظ بالرصاصة الكاشفة، فلقراراتها المبكرة وزن، لكن تلك القرارات اتُخذت بأقل معلومات ستملكها أبدًا. وتحل الممارسة هذا بإبقاء الرصاصة الكاشفة رقيقة بما يكفي ليكون تغييرها رخيصًا، وبمعاملة كل جولة فرصةً لتصحيح التصويب. وتقع الفرق في المتاعب عند الطرفين: إما يصقلون المسار الأول إلى إطار صلب يجب أن تلتوي حوله الميزات اللاحقة، أو يعاملونه نموذجًا أوليًا للتخلص منه ولا يرفعونه أبدًا إلى معايير الإنتاج.

## ملاحظات التنفيذ

- **اختر المسار الأخطر أولًا.** ينبغي أن تعبر الرصاصة الكاشفة الأولى التكامل الذي أنت أقل ثقة به، لا الذي يُعرض أفضل.
- **استخدم بنية تحتية حقيقية.** انشر الرصاصة الكاشفة إلى بيئة تشبه الإنتاج. فكثير من مفاجآت التكامل سياسات شبكة، وأسرار، وشهادات.
- **ثبّت في الكود خلف الواجهات.** إن احتجت سعر صرف ثابتًا أو شركة شحن واحدة، فضع ذلك داخل تنفيذ للواجهة الحقيقية حتى يلمس استبداله لاحقًا صنفًا واحدًا.
- **احتفظ باختبار من طرف إلى طرف.** الاختبار الذي يثبت أن الرصاصة الكاشفة تعمل يصبح اختبار الانحدار للمسار كله، ويعمل في [التكامل المستمر](../التكامل-المستمر/).
- **انمُ عموديًا.** نظّم العمل اللاحق شرائحَ إضافية من طرف إلى طرف؛ و[معمارية الشرائح العمودية](../معمارية-الشرائح-العمودية/) بنية كود طبيعية لذلك.
- **قاوم الطبقات التخمينية.** لا تضف طبقة تخزين مؤقت أو نظام إضافات إلى الرصاصة الكاشفة «لأننا سنحتاجه». فهذا عكس الفكرة؛ انظر [لن تحتاج إليه](../لن-تحتاج-إليه/).

## أنماط ذات صلة

- [الهيكل العظمي الماشي](../الهيكل-العظمي-الماشي/): الرصاصة الكاشفة الأولى، مع انتباه خاص للبناء والنشر؛ وكثيرًا ما يُستخدم المصطلحان بالتبادل.
- [الاستكشاف السريع](../الاستكشاف-السريع/): كود بحثي للتخلص منه؛ استخدمه للإجابة عن سؤال لا تستطيع الرصاصة الكاشفة الإجابة عنه بكلفة رخيصة.
- [المنتج الأدنى القابل للتطبيق](../المنتج-الأدنى-القابل-للتطبيق/): يختبر فرضية أعمال مع العملاء؛ والرصاصة الكاشفة تختبر هل يتماسك النظام.
- [معمارية الشرائح العمودية](../معمارية-الشرائح-العمودية/): تنظيم كود يلائم تنمية النظام مسارًا واحدًا من طرف إلى طرف في كل مرة.
- [التكامل المستمر](../التكامل-المستمر/): يبقي مسار الرصاصة الكاشفة أخضر عند كل إيداع.
- [التصميم الشامل المسبق](../التصميم-الشامل-المسبق/): المقاربة التي تدفع الرصاصات الكاشفة ضدها، حيث تُحدد كل طبقة قبل أن يعمل أي شيء.
- [لن تحتاج إليه](../لن-تحتاج-إليه/): يبقي الرصاصة الكاشفة نحيلة.

## المراجع وقراءات إضافية

- Andrew Hunt وDavid Thomas، *The Pragmatic Programmer: From Journeyman to Master*، Addison-Wesley، 1999. القسم الأصلي «Tracer Bullets».
- David Thomas وAndrew Hunt، *The Pragmatic Programmer: Your Journey to Mastery*، طبعة الذكرى العشرين، Addison-Wesley، 2019. نقاش منقح للرصاصات الكاشفة والنماذج الأولية. <https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Alistair Cockburn، *Crystal Clear: A Human-Powered Methodology for Small Teams*، Addison-Wesley، 2004. يصف استراتيجية الهيكل العظمي الماشي.
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009. يبدأ كل مشروع بهيكل عظمي ماشٍ من طرف إلى طرف تقوده اختبارات القبول.
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010.
- Wikipedia، «Iterative and incremental development». <https://en.wikipedia.org/wiki/Iterative_and_incremental_development>
- Wikipedia، «Software prototyping»، للمقارنة بين النماذج الأولية للتخلص منها والتطورية. <https://en.wikipedia.org/wiki/Software_prototyping>
