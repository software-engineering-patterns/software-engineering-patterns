---
title: واجهات خلفية للواجهات الأمامية
slug: واجهات-خلفية-للواجهات-الأمامية
category: cloud
kind: pattern
summary: أعطِ كل نوع من واجهات المستخدم خدمته الخلفية الخاصة على جانب الخادم، يملكها الفريق الذي يبني تلك الواجهة، حتى يحصل كل عميل على واجهة برمجية مصممة لشاشاته بدلًا من حل وسط يتشاركه الجميع.
aliases:
  - الخلفيات للواجهات الأمامية
  - خلفية لكل واجهة أمامية
  - BFF
  - Backends for Frontends
  - Backend for Frontend
tags:
  - api
  - microservices
  - mobile
  - team-topology
related:
  - بوابة-واجهة-برمجة-التطبيقات
  - التجميع-في-البوابة
  - تركيب-واجهات-برمجة-التطبيقات
  - الواجهة-البعيدة
  - التدهور-الرشيق
  - قانون-كونواي
  - اتحاد-المخططات
  - الفريق-المتوافق-مع-التدفق
---
# واجهات خلفية للواجهات الأمامية

## ملخص

تضع الخلفيات للواجهات الأمامية (BFF) مكوّنًا رقيقًا على جانب الخادم خلف كل تجربة مستخدم متميزة: واحد لتطبيق الجوال، وواحد لتطبيق الويب، وربما واحد لتكاملات الشركاء. وتستدعي كل BFF الخدمات اللاحقة المشتركة، وتجمع بياناتها وتشذّبها، وتكشف بالضبط الواجهة البرمجية التي يحتاجها عميلها. وعادةً ما يملك الفريق الذي يبني واجهة المستخدم الـBFF الخاصة بها أيضًا، فيستطيع تغيير جانبي تلك الواجهة البرمجية معًا.

## أسماء أخرى

BFF، وخلفية لكل واجهة أمامية (Backend for Frontend). وقد صاغ Phil Calçado الاسم للنهج الذي ساعد في بنائه في SoundCloud، وجعلته مقالة Sam Newman عام 2015 معروفًا على نطاق واسع.

## الغرض

تمكين كل نوع من العملاء من التطور سريعًا وبكفاءة بإعطائه خدمة خلفية مخصصة تكيّف الخدمات اللاحقة مع احتياجات ذلك العميل، بدلًا من إجبار كل العملاء عبر واجهة برمجية عامة الغرض واحدة لا تلائم أيًّا منهم جيدًا.

## المشكلة

لدى متجر إلكتروني تطبيق ويب وتطبيق جوال أصيل. كلاهما يتحدث إلى واجهة برمجية عامة الغرض واحدة تقف أمام خدمات الطلبات، والفهرس، والشحن. وتعرض شاشة «طلباتي» الطلبات الأخيرة بصورة مصغرة، وتقدير تسليم، وإجمالي.

يريد فريق الويب بيانات غنية: بنود كاملة، وصورًا كبيرة، وتاريخ تتبع، وأهلية الإرجاع. فتُرجعها الواجهة البرمجية كلها. ويحتاج تطبيق الجوال جزءًا من ذلك، لكنه يتلقى الحمولة نفسها البالغة 180 كيلوبايت لعشرة طلبات، عبر اتصال خلوي، ثم يجري استدعاءً منفصلًا لكل طلب للتتبع لأن الواجهة البرمجية العامة لا تتضمنه. فتستغرق الشاشة أربع ثوانٍ لتُحمَّل في قطار.

يطلب فريق الجوال من فريق الواجهة البرمجية نقطة نهاية مدمجة. وفريق الواجهة البرمجية يعالج أيضًا طلبًا من فريق الويب، وتكامل شريك، وتغيير مخطط فريق الطلبات، وعليه موازنتها كلها. فيصل تغيير الجوال بعد ثلاث دورات عمل، خلف علم `?client=mobile` صار على فريق الويب معرفته. وعلى مدى عام تمتلئ الواجهة البرمجية العامة بأعلام وحالات خاصة بالعملاء، ويحتاج كل تغيير تنسيقًا بين أربعة فرق. ويصف Newman هذا الانجراف بالضبط: تكتسب خلفية واجهة برمجية مشتركة مسؤوليات كثيرة، ويصير لها فريقها، وتصبح عنق زجاجة بين فرق العملاء والخدمات التي يعتمدون عليها.

## السياق والقوى المؤثرة

- **يختلف العملاء.** يتفاوت حجم الشاشة، وعرض النطاق، والبطارية، وأسلوب التفاعل، وإيقاع الإصدار كثيرًا بين الويب، والجوال، والتلفزيونات الذكية، وأنظمة الشركاء.
- **العملاء الثرثارون بطيئون.** عدة رحلات ذهابًا وإيابًا من هاتف عبر شبكة عالية التأخير تكلف أكثر بكثير من الاستدعاءات نفسها داخل مركز بيانات.
- **تريد الفرق الاستقلالية.** فريق الواجهة الذي يجب أن يصفّ التغييرات خلف فريق واجهة برمجية مشتركة يشحن ببطء.
- **ينبغي أن تبقى الخدمات اللاحقة عامة.** ينبغي ألا تنمّي خدمات النطاق نقاط نهاية لكل عميل.
- **يتسلل التكرار.** قد تكرر عدة BFF تجميعًا وشيفرة عملاء متشابهة.
- **كل خلفية جديدة تكلف.** كل BFF خدمة للبناء، والنشر، والتأمين، والتشغيل.

## الحل

أنشئ خلفية واحدة لكل تجربة مستخدم. وكل BFF:

- تكشف واجهة برمجية مصممة حول شاشات عميلها وتفاعلاته،
- تستدعي الخدمات اللاحقة بالتوازي حيث يمكن وتجمع نتائجها،
- تشذّب البيانات، وتعيد تشكيلها، وتنسّقها للعميل (أحجام الصور، والنصوص المحلية، والترقيم)،
- تقرر كيف تتدهور حين تكون خدمة لاحقة بطيئة أو معطلة،
- تحمل الشواغل الخاصة بالعميل مثل معالجة الجلسات أو تبادل الرموز لذلك العميل.

المشاركون:

- **تطبيق العميل**: الواجهة الأمامية للويب، أو الجوال، أو الشريك.
- **BFF**: النصف على جانب الخادم من ذلك العميل، داخل محيط شبكتك.
- **الخدمات اللاحقة**: خدمات النطاق مثل الطلبات، والفهرس، والشحن، التي تبقى محايدة تجاه العملاء.
- **الفريق المالك**: مثاليًا الفريق نفسه الذي يبني العميل، فتتغير الـBFF بالتوازي مع الواجهة.

كم BFF؟ إرشاد ينسبه Newman إلى Stewart Gleadow هو «تجربة واحدة، BFF واحدة». فإن قدّم تطبيقا iOS وAndroid التجربة نفسها وبناهما فريق واحد، يستطيعان مشاركة BFF. وإن تباعدت التجارب، أو امتلكتها فرق مختلفة، تُبقي BFF منفصلة كلًّا منها مركزة. وبنية الفريق مهمة هنا، وهذه نتيجة مباشرة لـ[قانون كونواي](../قانون-كونواي/).

كثيرًا ما تُخلط BFF بجيرانها. فـ[بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/) نقطة دخول واحدة لكل العملاء تعالج التوجيه والشواغل الشاملة؛ وتستطيع تشغيل بوابة واحدة لكل نوع عميل، وهكذا يصف Chris Richardson متغير BFF من بوابة الواجهة البرمجية. ويصف [التجميع في البوابة](../التجميع-في-البوابة/) و[تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/) آلية دمج عدة استدعاءات في واحد، التي تستخدمها BFF؛ والسمة المعرّفة لـBFF أنها مخصصة لعميل واحد ويملكها فريق ذلك العميل.

## البنية

```mermaid
flowchart LR
    Web["Web app"] --> WebBFF["Web BFF"]
    Mobile["Mobile app (iOS and Android)"] --> MobBFF["Mobile BFF"]
    Partner["Partner integrations"] --> PartBFF["Partner BFF"]
    WebBFF --> Orders["Orders service"]
    WebBFF --> Catalog["Catalog service"]
    WebBFF --> Shipping["Shipping service"]
    MobBFF --> Orders
    MobBFF --> Catalog
    MobBFF --> Shipping
    PartBFF --> Orders
```

لا يستدعي كل عميل إلا BFF الخاصة به. وتحوّل BFF الجوال طلبًا واحدًا لـ«طلباتي» إلى استدعاء واحد لخدمة الطلبات يليه استدعاءات متوازية للفهرس والشحن، ثم تُرجع قائمة مدمجة من البطاقات. وتستدعي BFF الويب الخدمات نفسها لكنها تُرجع بيانات أغنى. وتكشف BFF الشركاء مجموعة فرعية مستقرة ومُصدَرة للأطراف الثالثة. ولا تعرف الخدمات اللاحقة أي عميل خلف طلب.

## مثال

تخدم BFF الجوال أدناه شاشة «طلباتي». الطلبات مطلوبة؛ والصور المصغرة والتتبع اختيارية وتتدهور برشاقة، فلا تكلف خدمة شحن بطيئة المستخدم إلا سطر تتبع، لا الشاشة كلها. وتُنسَّق الأسعار على الخادم بلغة المستخدم المحلية، وعناوين الصور بحجم الصورة المصغرة الذي يعرضه التطبيق فعلًا.

```typescript
// mobile-bff/my-orders.ts
interface OrderLine { sku: string; quantity: number }
interface Order {
  id: string;
  status: "placed" | "packed" | "shipped" | "delivered" | "canceled";
  lines: OrderLine[];
  totalCents: number;
  currency: string;
  shipmentId?: string;
}
interface CatalogItem { sku: string; images: { size: "thumb" | "medium" | "large"; url: string }[] }
interface Shipment { id: string; carrier: string; estimatedDelivery?: string; latestEvent?: string }

export interface Downstream {
  listRecentOrders(customerId: string, limit: number, signal: AbortSignal): Promise<Order[]>;
  getCatalogItems(skus: string[], signal: AbortSignal): Promise<CatalogItem[]>;
  getShipments(ids: string[], signal: AbortSignal): Promise<Shipment[]>;
}

// Exactly what one card on the mobile screen shows.
export interface MobileOrderCard {
  orderId: string;
  headline: string;
  total: string;
  itemCount: number;
  thumbnails: string[];
  tracking: { carrier: string; latest: string } | null;
}

export interface MyOrdersResponse {
  cards: MobileOrderCard[];
  degraded: ("thumbnails" | "tracking")[];
}

function headlineFor(order: Order, shipment: Shipment | undefined, locale: string): string {
  if (order.status === "delivered") return "Delivered";
  if (order.status === "canceled") return "Canceled";
  if (shipment?.estimatedDelivery) {
    const day = new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric" });
    return `Arrives ${day.format(new Date(shipment.estimatedDelivery))}`;
  }
  return order.status === "shipped" ? "On its way" : "Preparing your order";
}

export async function getMyOrders(customerId: string, locale: string, downstream: Downstream): Promise<MyOrdersResponse> {
  const orders = await downstream.listRecentOrders(customerId, 10, AbortSignal.timeout(800));

  const skus = [...new Set(orders.flatMap((o) => o.lines.slice(0, 3).map((l) => l.sku)))];
  const shipmentIds = orders.flatMap((o) => (o.shipmentId ? [o.shipmentId] : []));

  const [catalog, shipping] = await Promise.allSettled([
    skus.length ? downstream.getCatalogItems(skus, AbortSignal.timeout(400)) : Promise.resolve([]),
    shipmentIds.length ? downstream.getShipments(shipmentIds, AbortSignal.timeout(400)) : Promise.resolve([]),
  ]);

  const degraded: MyOrdersResponse["degraded"] = [];
  if (catalog.status === "rejected") degraded.push("thumbnails");
  if (shipping.status === "rejected") degraded.push("tracking");

  const thumbBySku = new Map(
    (catalog.status === "fulfilled" ? catalog.value : []).map((item) => [
      item.sku,
      item.images.find((image) => image.size === "thumb")?.url,
    ]),
  );
  const shipmentById = new Map((shipping.status === "fulfilled" ? shipping.value : []).map((s) => [s.id, s]));

  const cards = orders.map((order): MobileOrderCard => {
    const shipment = order.shipmentId ? shipmentById.get(order.shipmentId) : undefined;
    return {
      orderId: order.id,
      headline: headlineFor(order, shipment, locale),
      total: new Intl.NumberFormat(locale, { style: "currency", currency: order.currency }).format(order.totalCents / 100),
      itemCount: order.lines.reduce((sum, line) => sum + line.quantity, 0),
      thumbnails: order.lines
        .slice(0, 3)
        .map((line) => thumbBySku.get(line.sku))
        .filter((url): url is string => url !== undefined),
      tracking: shipment?.latestEvent ? { carrier: shipment.carrier, latest: shipment.latestEvent } : null,
    };
  });

  return { cards, degraded };
}
```

معالج HTTP رقيق. عولجت المصادقة عند الحافة، فتقرأ BFF معرّف العميل المتحقق منه من ترويسة موثوقة، وتخبر الذاكرات المؤقتة أن هذه الاستجابة خاصة وقصيرة العمر.

```typescript
// mobile-bff/routes.ts
export async function handleMyOrders(request: Request, downstream: Downstream): Promise<Response> {
  const customerId = request.headers.get("x-verified-customer-id");
  if (!customerId) return new Response(null, { status: 401 });
  const locale = request.headers.get("accept-language")?.split(",")[0] ?? "en-US";

  try {
    const body = await getMyOrders(customerId, locale, downstream);
    return Response.json(body, { headers: { "cache-control": "private, max-age=30" } });
  } catch {
    // Orders are required for this screen; without them there is nothing useful to show.
    return Response.json({ title: "Orders are temporarily unavailable" }, { status: 503, headers: { "retry-after": "5" } });
  }
}
```

يجري تطبيق الجوال طلبًا واحدًا ويعرض البطاقات. فإن تضمنت `degraded` القيمة `"tracking"`، يُخفي صف التتبع بدلًا من عرض خطأ. وتكشف BFF الويب، التي يملكها فريق الويب، نقطة نهاية مختلفة تُرجع البنود الكاملة والخط الزمني للتتبع. ولا ينتظر أي فريق الآخر.

## متى تستخدمه

- حين يختلف العملاء كثيرًا في البيانات التي يحتاجونها، أو الشكل الذي يريدونها به، أو ظروف الشبكة التي يعملون تحتها.
- حين كانت عملاء الجوال أو المضمنة ستجري لولا ذلك رحلات كثيرة لتجميع شاشة واحدة.
- حين صارت واجهة برمجية عامة الغرض مشتركة عنق زجاجة تنسيقيًا بين فرق العملاء.
- حين تملك فرق منفصلة عملاء منفصلين، وتريد أن يشحن كلٌّ منها دون التفاوض مع الآخرين.
- حين تحتاج مكانًا داخل محيطك للشواغل الخاصة بالعملاء مثل معالجة الرموز لتطبيقات الصفحة الواحدة، أو العرض على جانب الخادم، أو تنسيق الاستجابات.

## متى لا تستخدمه

- حين يكون لديك عميل واحد، أو عدة عملاء باحتياجات شبه متطابقة. فواجهة برمجية واحدة أبسط.
- حين تكشف الخدمات اللاحقة أصلًا واجهات برمجية خشنة الحبيبات ملائمة للعملاء، فتكون BFF مجرد ممر.
- حين لا تستطيع توفير ملكية. فـBFF بلا فريق مالك واضح تصبح عنق الزجاجة المشترك الذي كنت تحاول الهروب منه.
- حين تتيح طبقة استعلام مرنة واحدة مثل [GraphQL](https://en.wikipedia.org/wiki/GraphQL) أصلًا لكل عميل طلب ما يحتاجه بالضبط، وفرقك مرتاحة لذلك النموذج (انظر [اتحاد المخططات](../اتحاد-المخططات/)).
- حين لا تستطيع ميزانيات التأخير امتصاص قفزة شبكة إضافية، ويستطيع العملاء استدعاء خدمات جيدة التصميم مباشرة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحصل كل عميل على واجهة برمجية مصممة لشاشاته وشبكته | خدمات أكثر للبناء، والنشر، والمراقبة، والتأمين |
| رحلات أقل وحمولات أصغر للعملاء المقيدين | يتكرر التجميع وشيفرة العملاء عبر BFF |
| تغيّر فرق العملاء الواجهة والخلفية معًا، بلا اصطفاف | قفزة شبكة إضافية بين العميل والخدمات |
| تبقى خدمات النطاق عامة وخالية من أعلام العملاء | خطر تسرب منطق العمل إلى BFF |
| معالجة الإخفاق والتدهور مضبوطة لكل عميل | تحتاج ملكية فريق واضحة لتبقى مركزة |

التوتر المحوري بين الاستقلالية والتكرار. تتيح BFF المنفصلة لكل فريق التحرك باستقلال وتُبقي كل واجهة برمجية محكمة، على حساب شيفرة متشابهة في عدة أماكن. ويصرّح Newman بأنه يتسامح مع التكرار عبر الخدمات أكثر من التكرار داخل خدمة واحدة، لأن استخراج الشيفرة المشتركة يخلق اقترانًا. أبقِ BFF رقيقة: تركّب وتشكّل، وتبقى قواعد العمل في خدمات النطاق. وحين يظهر التجميع نفسه في BFF ثالثة، فكّر في دفعه إلى خدمة لاحقة.

## ملاحظات التنفيذ

- **أبقِ منطق النطاق خارجها.** تقرر BFF ما يُعرض، لا إن كان طلب يمكن إلغاؤه. ضع القواعد في الخدمة التي تملكها.
- **وازِ وعيّن الميزانيات.** أصدر الاستدعاءات اللاحقة المستقلة بالتزامن، وأعطِ كلًّا منها [المهلة](../المهلة/)، وقرر أيها مطلوب.
- **صمّم للاستجابات الجزئية.** أرجع ما لديك وأخبر العميل بما هو مفقود، كما في قائمة `degraded` أعلاه، حتى يستطيع العرض بحسبها ([التدهور الرشيق](../التدهور-الرشيق/)).
- **شارك البنية التحتية، لا الميزات.** استخدم قالب خدمة مشتركًا لأنابيب التسجيل، والتتبع، والمصادقة؛ وتجنب مكتبة مشتركة من المنطق الخاص بالشاشات.
- **ضع شواغل الحافة الشاملة في المقدمة.** يمكن أن تعيش TLS، وتحديد المعدل، والتحقق من الرموز في بوابة واجهة برمجية أمام BFF (انظر [التفريغ إلى البوابة](../التفريغ-إلى-البوابة/)).
- **أصدِر مع العميل.** تبقى تطبيقات الجوال مثبتة أشهرًا؛ ويجب أن تدعم BFF عدة إصدارات من التطبيق في آن.

## استخدامات معروفة

- SoundCloud، حيث قدّم Phil Calçado وزملاؤه BFF أثناء انتقالهم بعيدًا عن متراصّ؛ وتصفها مقالة Calçado عام 2015.
- REA Group، حيث يصف Newman النموذج الأصرم لـBFF واحدة لكل منصة جوال.
- كيّفت Netflix واجهتها البرمجية لكل عائلة أجهزة بشيفرة محوّلات خاصة بالعملاء تعمل على الخادم، وهو قريب مبكر للنمط وُصف في مدونتها الهندسية.

## أنماط ذات صلة

- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): نقطة دخول واحدة لكل العملاء؛ وBFF خلفية خاصة بعميل، تُنفذ أحيانًا بوابةً لكل نوع عميل.
- [التجميع في البوابة](../التجميع-في-البوابة/): تقنية التجميع التي تعتمد عليها BFF.
- [تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/): تركيب البيانات من عدة خدمات لاستعلام، وهو ما تؤديه BFF كثيرًا.
- [التفريغ إلى البوابة](../التفريغ-إلى-البوابة/): ينقل شواغل الحافة المشتركة خارج BFF إلى بوابة مشتركة.
- [الواجهة البعيدة](../الواجهة-البعيدة/): واجهة خشنة الحبيبات فوق كائنات دقيقة الحبيبات لتقليل الرحلات، السلف داخل التطبيق للفكرة.
- [التدهور الرشيق](../التدهور-الرشيق/): كيف تُبقي BFF شاشة مفيدة حين تخفق الاعتماديات الاختيارية.
- [اتحاد المخططات](../اتحاد-المخططات/): بديل GraphQL حيث يستعلم العملاء مخططًا موحدًا بدلًا من خلفيات مخصصة.
- [قانون كونواي](../قانون-كونواي/): يشرح لماذا تميل حدود BFF إلى اتباع حدود الفرق.

## المراجع وقراءات إضافية

- Sam Newman، «Pattern: Backends For Frontends»، samnewman.io، 2015. <https://samnewman.io/patterns/architectural/bff/>
- Phil Calçado، «The Back-end for Front-end Pattern (BFF)»، philcalcado.com، 2015. <https://philcalcado.com/2015/09/18/the_back_end_for_front_end_pattern_bff.html>
- Sam Newman، *Building Microservices: Designing Fine-Grained Systems*، الطبعة الثانية، O'Reilly Media، 2021.
- Microsoft، «Backends for Frontends pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends>
- Chris Richardson، «Pattern: API Gateway / Backends for Frontends»، microservices.io. <https://microservices.io/patterns/apigateway.html>
- Chris Richardson، *Microservices Patterns: With Examples in Java*، Manning، 2018.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، «Remote Facade».
