---
title: HATEOAS
slug: hateoas
category: api-design
kind: pattern
summary: ضمّن روابط إلى الإجراءات التالية المسموح بها حاليًا في كل استجابة من الواجهة البرمجية، حتى يتنقل العملاء ويغيروا الحالة باتباع روابط يوفرها الخادم بدلًا من بناء الروابط والقواعد بأنفسهم.
aliases:
  - HATEOAS
  - الوسائط التشعبية محركًا لحالة التطبيق
  - واجهة برمجية بالوسائط التشعبية
  - HATEOAS
  - Hypermedia as the Engine of Application State
  - Hypermedia API
  - Hypermedia controls
tags:
  - rest
  - hypermedia
  - http
  - api
related:
  - التصميم-الموجه-بالموارد
  - ترقيم-الصفحات
  - التفاوض-على-المحتوى
  - إصدارات-واجهة-برمجة-التطبيقات
  - القارئ-المتسامح
  - العملية-طويلة-الأمد
  - آلة-الحالات-المحدودة
---
# HATEOAS

## ملخص

يعني HATEOAS (الوسائط التشعبية محركًا لحالة التطبيق) أن استجابة الواجهة البرمجية تخبر العميل بما يستطيع فعله بعد ذلك، في صورة روابط ونماذج، ويتصرف العميل باتباعها. يعرف العميل نقطة دخول واحدة ومجموعة أسماء علاقات روابط؛ ويقرر الخادم أي الانتقالات متاحة وأين تعيش. وتنتقل بنية الروابط وكثير من قواعد سير العمل من كود العميل إلى الخادم.

## أسماء أخرى

الوسائط التشعبية محركًا لحالة التطبيق؛ والواجهة البرمجية بالوسائط التشعبية؛ وعناصر التحكم بالوسائط التشعبية. ويطابق المستوى 3 من Richardson Maturity Model، الذي تسمّيه كتابة Martin Fowler «Hypermedia Controls».

## الغرض

فك ارتباط العملاء عن تخطيط روابط الخادم وقواعد انتقال الحالة بتسليم الانتقالات المتاحة داخل كل تمثيل، حتى يستطيع الخادم تطوير سير العمل والعناوين دون كسر العملاء.

## المشكلة

لواجهة الطلبات البرمجية في متجر إلكتروني دزينة قواعد عما يجوز أن يحدث لطلب. يمكن تحرير المسودة، أو تقديمها، أو حذفها. ويمكن دفع الطلب المقدَّم أو إلغاؤه. ولا يمكن إلغاء الطلب المدفوع إلا خلال 30 دقيقة، وأبدًا بعد شحنه. وتحتاج الطلبات فوق حد ائتماني خطوة موافقة أولًا.

يكرر تطبيق الويب، وتطبيق iOS، وتطبيق Android، وتكاملان مع شركاء تلك القواعد كلها ليقرروا أي الأزرار يُظهرون وأي الروابط يستدعون. وحين يضيف العمل «تحتاج الطلبات فوق 5,000 يورو موافقة ثانية»، تغير خمسة فرق كودها، ويخطئ اثنان منها قليلًا، ولبضعة أسابيع يُظهر تطبيق Android زر «ادفع» يعيد `409 Conflict` حين يُضغط. وفي الأثناء يريد فريق الخلفية فصل المدفوعات إلى خدمة منفصلة باسم مضيف خاص، ولا يستطيع، لأن كل عميل ثبّت `/orders/{id}/payment` في كوده.

العملاء مقترنون بشيئين ينبغي ألا يملكوهما: فضاء عناوين الخادم وآلة حالة الخادم.

## السياق والقوى المؤثرة

- **تتغير سير العمل أكثر مما تُشحن العملاء.** تبقى تطبيقات الهاتف خاصة مثبّتة لسنوات بإصدارات قديمة.
- **تنتمي قواعد العمل إلى الخادم.** ينجرف العملاء الذين يعيدون تنفيذها خارج التزامن.
- **تخطيطات الروابط تفاصيل تنفيذ.** ينبغي ألا يتطلب نقل قدرة إلى خدمة، أو مضيف، أو مسار آخر إصدار عميل.
- **لا يزال العملاء يحتاجون فهم المعنى.** الرابط عديم الفائدة ما لم يعرف العميل ما يعنيه «ادفع» أو «ألغِ»؛ تنقل الوسائط التشعبية العناوين والإتاحة، لا الدلالات.
- **حجم الحمولة وكثرة الحديث مهمان.** تضيف الروابط بايتات، ويضيف اتباعها رحلات.
- **تتوقع الأدوات نقاطًا ثابتة.** تصف مولّدات الكود وتوثيق الواجهات البرمجية عادةً شجرة روابط ساكنة، تلائم بحرج الروابط المكتشفة.

## الحل

اجعل كل تمثيل يحمل عناصر تحكم بالوسائط التشعبية: روابط (ونماذج حيث يفيد، تصف الدالة والحقول) معلّقًا عليها بنوع علاقة رابط. ولا يضمّن الخادم عنصر تحكم إلا حين يكون ذلك الانتقال مسموحًا حاليًا لهذا المستدعي. ويبدأ العملاء من نقطة دخول معروفة، ويبحثون عن عناصر التحكم باسم العلاقة، ويتبعونها.

المشاركون:

- **نقطة الدخول**: الرابط الوحيد المضبوط في العميل، يعيد كثيرًا روابط إلى المجموعات على المستوى الأعلى.
- **التمثيل**: حالة المورد زائد عناصر تحكمه بالوسائط التشعبية، بنوع وسائط يعرّف كيف يُعبّر عن الروابط (مثلًا HAL، أو JSON:API، أو Siren، أو JSON عادي بكائن `links` موثّق).
- **علاقة الرابط**: الاسم الذي يعطي الرابط معناه، مثل `self`، أو `next`، أو `payment`، أو `cancel`. وتسجّل IANA العلاقات القياسية بموجب [RFC 8288](https://www.rfc-editor.org/rfc/rfc8288)؛ وتوثّق الواجهة البرمجية العلاقات الخاصة بالنطاق أو يُعبّر عنها معرّفات موارد موحدة.
- **باني الروابط على جانب الخادم**: المكوّن الذي يفحص الحالة والصلاحيات ويقرر أي عناصر التحكم يصدرها.
- **عميل الوسائط التشعبية**: كود يتنقل باسم العلاقة ويعامل الروابط معتمة.

هذا القيد الذي سمّاه Roy Fielding في أطروحته جزءًا من الواجهة الموحدة لـ[REST](https://en.wikipedia.org/wiki/REST)، وفي منشور مدونة عام 2008 جادل بأن الواجهة البرمجية التي لا تتبعه ينبغي ألا تسمّي نفسها RESTful. وعمليًا يبني على [التصميم الموجه بالموارد](../التصميم-الموجه-بالموارد/): تعطيك الموارد أشياء تربط إليها، ويخبر HATEOAS العملاء أي الروابط حية الآن.

## البنية

```mermaid
stateDiagram-v2
    [*] --> Draft: follow "orders" then POST
    Draft --> Submitted: follow "submit"
    Draft --> [*]: follow "delete"
    Submitted --> AwaitingApproval: follow "pay" (over credit limit)
    Submitted --> Paid: follow "pay"
    AwaitingApproval --> Paid: follow "approve"
    Submitted --> Canceled: follow "cancel"
    Paid --> Canceled: follow "cancel" (within 30 minutes)
    Paid --> Shipped
```

الرسم [آلة الحالة المحدودة](https://en.wikipedia.org/wiki/Finite-state_machine) للطلب، وكل سهم موسوم «اتبع» رابط لا يصدره الخادم إلا بينما ذلك الانتقال قانوني. ويُظهر عميل يعرض طلبًا زر «ألغِ» إذا وفقط إذا كان رابط `cancel` حاضرًا. وحين تُغلق نافذة الثلاثين دقيقة، يختفي الرابط من الاستجابة التالية، ويتوقف كل عميل عن عرض الإجراء دون معرفة السبب. وهذه فكرة [الوسائط التشعبية](https://en.wikipedia.org/wiki/Hypermedia) وراء الويب، مطبقة على عملاء الآلات: لا يعرف المتصفح مخطط روابط موقع أيضًا؛ بل يتبع الروابط في الصفحة.

## مثال

يبني جانب الخادم الروابط من حالة الطلب وصلاحيات المستدعي. ويتبع التمثيل أعراف HAL (`_links` بمفتاح العلاقة)، ممدودًا بتلميح `method` حتى لا يخمّن العملاء.

```typescript
type OrderStatus = "DRAFT" | "SUBMITTED" | "AWAITING_APPROVAL" | "PAID" | "SHIPPED" | "CANCELED";

interface Link {
  href: string;
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  title?: string;
}

interface OrderRecord {
  id: string;
  status: OrderStatus;
  totalCents: number;
  currency: string;
  paidAt?: Date;
}

interface Caller {
  customerId: string;
  canApprove: boolean;
  creditLimitCents: number;
}

interface OrderRepresentation {
  id: string;
  status: OrderStatus;
  total: { amountCents: number; currency: string };
  _links: Record<string, Link>;
}

const CANCEL_WINDOW_MS = 30 * 60 * 1000;

export function representOrder(order: OrderRecord, caller: Caller, baseUrl: string, now = new Date()): OrderRepresentation {
  const self = `${baseUrl}/orders/${order.id}`;
  const links: Record<string, Link> = { self: { href: self } };

  switch (order.status) {
    case "DRAFT":
      links.edit = { href: self, method: "PATCH" };
      links.submit = { href: `${self}/submission`, method: "POST" };
      links.delete = { href: self, method: "DELETE" };
      break;
    case "SUBMITTED":
      // Payments live in another service; clients never see the difference.
      links.pay = { href: `https://payments.example.com/intents?order=${order.id}`, method: "POST", title: "Pay for this order" };
      links.cancel = { href: `${self}/cancellation`, method: "POST" };
      break;
    case "AWAITING_APPROVAL":
      if (caller.canApprove) links.approve = { href: `${self}/approval`, method: "POST" };
      break;
    case "PAID":
      if (order.paidAt && now.getTime() - order.paidAt.getTime() < CANCEL_WINDOW_MS) {
        links.cancel = { href: `${self}/cancellation`, method: "POST" };
      }
      links.receipt = { href: `${self}/receipt` };
      break;
    case "SHIPPED":
      links.tracking = { href: `${self}/shipment` };
      break;
    case "CANCELED":
      break;
  }

  return {
    id: order.id,
    status: order.status,
    total: { amountCents: order.totalCents, currency: order.currency },
    _links: links,
  };
}
```

تبدو استجابة لطلب مقدَّم حديثًا هكذا:

```json
{
  "id": "o-7781",
  "status": "SUBMITTED",
  "total": { "amountCents": 48900, "currency": "EUR" },
  "_links": {
    "self": { "href": "https://shop.example.com/api/orders/o-7781" },
    "pay": { "href": "https://payments.example.com/intents?order=o-7781", "method": "POST", "title": "Pay for this order" },
    "cancel": { "href": "https://shop.example.com/api/orders/o-7781/cancellation", "method": "POST" }
  }
}
```

يبدأ العميل من نقطة دخول واحدة ويتنقل باسم العلاقة. ولا يسلسل مسارًا أبدًا.

```typescript
interface Resource {
  _links: Record<string, Link>;
}

export class LinkNotAvailableError extends Error {
  constructor(public readonly rel: string) {
    super(`Transition "${rel}" is not available on this resource`);
    this.name = "LinkNotAvailableError";
  }
}

export class HypermediaClient {
  constructor(private readonly entryPoint: string, private readonly token: string) {}

  async root<T extends Resource>(): Promise<T> {
    return this.request<T>({ href: this.entryPoint });
  }

  can(resource: Resource, rel: string): boolean {
    return rel in resource._links;
  }

  async follow<T extends Resource>(resource: Resource, rel: string, body?: unknown): Promise<T> {
    const link = resource._links[rel];
    if (!link) throw new LinkNotAvailableError(rel);
    return this.request<T>(link, body);
  }

  private async request<T>(link: Link, body?: unknown): Promise<T> {
    const response = await fetch(link.href, {
      method: link.method ?? "GET",
      headers: {
        accept: "application/hal+json",
        authorization: `Bearer ${this.token}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${link.method ?? "GET"} ${link.href} failed: ${response.status}`);
    return (await response.json()) as T;
  }
}

// Usage: render actions from links, then follow one.
const client = new HypermediaClient("https://shop.example.com/api", "token-from-login");
const home = await client.root<Resource>();
const draft = await client.follow<OrderRepresentation>(home, "orders", { items: [{ sku: "LAMP-3", quantity: 1 }] });
const submitted = await client.follow<OrderRepresentation>(draft, "submit");

const actions = ["pay", "cancel", "approve"].filter((rel) => client.can(submitted, rel));
console.log(`Show buttons: ${actions.join(", ")}`); // "pay, cancel"

if (client.can(submitted, "pay")) {
  await client.follow(submitted, "pay", { method: "card", cardToken: "tok_visa_4242" });
}
```

حين يضيف العمل قاعدة الموافقة الثانية، لا يتغير إلا `representOrder`. وحين تنتقل المدفوعات إلى مضيفها الخاص، لا يتغير إلا `href`. ويستمر العملاء في العمل لأنهم يعتمدون على أسماء العلاقات (`pay`، و`cancel`) وعلى أن غياب رابط يعني «ليس الآن».

## متى تستخدمه

- يتشارك عدة عملاء يُصدرون باستقلال (تطبيقات هاتف، وتكاملات شركاء) سير عمل تتغير قواعده.
- تريد نقل القدرات عبر الخدمات أو المضيفات دون تنسيق إصدارات العملاء.
- ينبغي أن تعكس الواجهة الصلاحيات والحالة على جانب الخادم بدقة، فلا تُظهر إلا الإجراءات التي ستنجح.
- الواجهة البرمجية طويلة العمر وعامة، وتريد تحديد ما يجوز للعملاء افتراضه عن بنية الروابط.
- المجموعات مرقّمة وتريد أن يتبع العملاء روابط `next` و`prev` بدلًا من حساب الإزاحات.

## متى لا تستخدمه

- يملك فريق واحد الخادم وعميله الوحيد، ويُنشران معًا. يعطي الكود المشترك أو العقد المنمّط الأمان نفسه بمراسم أقل.
- الاستدعاءات عالية الحجم من آلة إلى آلة حيث كل بايت ورحلة مهمة، وسير العمل ثابت.
- يُولّد العملاء من وصف OpenAPI وتتوقع الفرق شجرة روابط ساكنة؛ والوسائط التشعبية الجزئية التي لا يتبعها أحد لا تضيف إلا ضجيجًا.
- التفاعل عملية واحدة بلا سير عمل (البحث عن سعر صرف، أو التحقق من عنوان).
- لا تستطيع الالتزام بأسماء علاقات مستقرة موثّقة. الوسائط التشعبية بأسماء علاقات ارتجالية لا تفعل إلا نقل الاقتران من المسارات إلى النصوص.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يمكن تغيير الروابط دون كسر العملاء | حمولات أكبر وعمل إضافي لبناء الروابط لكل استجابة |
| تعيش قواعد سير العمل في مكان واحد، الخادم | لا يزال العملاء يحتاجون معرفة خارجية بمعاني العلاقات |
| لا يُظهر العملاء إلا الإجراءات التي ستنجح | قد يضيف التنقل رابطًا برابط رحلات |
| يشجع آلات حالة صريحة موثّقة | قليل من مكتبات العملاء ومولّدات الكود يدعمه جيدًا |
| يتشارك الترقيم، والموارد المترابطة، والإجراءات آلية واحدة | سهل فعله نصفيًا: الروابط حاضرة، لكن العملاء يتجاهلونها |

التوتر المحوري بين حرية الخادم وبساطة العميل. تدع الوسائط التشعبية الخادم يطوّر الروابط والقواعد بحرية، لكن فقط إن تنقّل العملاء فعلًا بالروابط وتحمّلوا الروابط الجديدة أو المفقودة. تضيف فرق كثيرة `_links` إلى الاستجابات ثم تراقب العملاء يثبّتون المسارات في الكود على أي حال، فيحصلون على الكلفة دون الفائدة. قرر أي اقتران تحتاج إزالته أكثر. إن كان قواعد سير العمل، أصدر روابط الإجراءات واجعل «حضور الرابط» الطريقة الموثّقة لمعرفة أن إجراءً مسموح. وإن كان تخطيط الروابط، اطلب من العملاء البدء من نقطة الدخول وافرض ذلك بتغيير روابط غير الدخول أحيانًا في بيئة اختبار.

## ملاحظات التنفيذ

- **اختر نوع وسائط والتزم به.** HAL بسيط ومفهوم على نطاق واسع؛ وتضيف JSON:API، وSiren، وCollection+JSON نماذج أو عناصر تحكم أغنى. أعلنه عبر `Content-Type` وادعمه عبر [التفاوض على المحتوى](../التفاوض-على-المحتوى/).
- **فضّل أسماء العلاقات المسجلة.** استخدم `self`، و`next`، و`prev`، و`edit`، و`collection` من سجل IANA، ووثّق المخصصة في مكان واحد.
- **الغياب إشارة.** وثّق أن الرابط المفقود يعني أن الانتقال غير متاح. حينها يستطيع العملاء إخفاء زر بدلًا من معالجة `409`.
- **أبقِ الخادم مرجعًا.** الروابط تلميح للعميل، لا حد أمني. تحقق من كل انتقال مجددًا حين يصل الطلب؛ فقد تكون الحالة تغيرت منذ إصدار الرابط.
- **استخدم الروابط للترقيم.** ترويسات `Link` في HTTP بـ`rel="next"` نقطة بداية خفيفة؛ انظر [ترقيم الصفحات](../ترقيم-الصفحات/).
- **اربط إلى العمليات.** يستطيع إجراء بطيء إعادة رابط إلى مورد عمليته؛ انظر [العملية طويلة الأمد](../العملية-طويلة-الأمد/).
- **اقرنه بعملاء متسامحين.** ينبغي أن يتجاهل العملاء الروابط والحقول غير المعروفة، وهذا نمط [القارئ المتسامح](../القارئ-المتسامح/)؛ وهو ما يجعل إضافة انتقال جديد غير كاسرة.
- **اختبر بعميل يتبع الروابط.** تلتقط اختبارات العقود التي تبدأ عند نقطة الدخول وتبلغ كل حالة باسم العلاقة الروابط المكسورة والعملاء الذين يغشّون معًا.

## استخدامات معروفة

- الويب نفسه: صفحات HTML بالروابط والنماذج هي تطبيق الوسائط التشعبية الأصلي، والمتصفحات عملاء وسائط تشعبية عامون.
- يوفر Spring HATEOAS بنّائي روابط وعرض HAL لخدمات Java.
- تعيد واجهة GitHub البرمجية REST روابط الترقيم في ترويسة `Link` في HTTP وحقول روابط مثل `comments_url` في التمثيلات.
- يستخدم Atom Publishing Protocol (RFC 5023) علاقات الروابط لإخبار العملاء أين يرسلون المداخل ويحررونها.

## أنماط ذات صلة

- [التصميم الموجه بالموارد](../التصميم-الموجه-بالموارد/): يوفر الموارد المسمّاة التي تشير إليها الروابط؛ ويضيف HATEOAS انتقالات قابلة للاكتشاف فوقها.
- [ترقيم الصفحات](../ترقيم-الصفحات/): روابط `next` و`prev` أشيع عناصر التحكم بالوسائط التشعبية عمليًا.
- [التفاوض على المحتوى](../التفاوض-على-المحتوى/): كيف يتفق العميل والخادم على نوع وسائط قادر على الوسائط التشعبية.
- [إصدارات واجهة برمجة التطبيقات](../إصدارات-واجهة-برمجة-التطبيقات/): تقلل الوسائط التشعبية الحاجة إلى إصدارات جديدة حين لا تتغير إلا الروابط أو سير العمل، وإن كانت لا تزيلها لتغييرات المخطط.
- [القارئ المتسامح](../القارئ-المتسامح/): يجب أن يتجاهل العملاء الروابط غير المعروفة حتى يكون تطور الوسائط التشعبية آمنًا.
- [العملية طويلة الأمد](../العملية-طويلة-الأمد/): يخبر رابط إلى مورد العملية العملاء أين يستطلعون.
- [آلة الحالات المحدودة](../آلة-الحالات-المحدودة/): النموذج على جانب الخادم الذي تصبح انتقالاته القانونية روابط.

## المراجع وقراءات إضافية

- Roy Thomas Fielding، *Architectural Styles and the Design of Network-based Software Architectures*، أطروحة دكتوراه، University of California, Irvine، 2000، الفصل 5، «Representational State Transfer (REST)». <https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm>
- Roy T. Fielding، «REST APIs must be hypertext-driven»، Untangled (مدونة)، 2008. <https://roy.gbiv.com/untangled/2008/rest-apis-must-be-hypertext-driven>
- Martin Fowler، «Richardson Maturity Model: steps toward the glory of REST»، martinfowler.com، 2010. <https://martinfowler.com/articles/richardsonMaturityModel.html>
- Jim Webber وSavas Parastatidis وIan Robinson، *REST in Practice: Hypermedia and Systems Architecture*، O'Reilly Media، 2010.
- Leonard Richardson وMike Amundsen وSam Ruby، *RESTful Web APIs*، O'Reilly Media، 2013.
- Mark Nottingham، «Web Linking»، RFC 8288، IETF، 2017. <https://www.rfc-editor.org/rfc/rfc8288>
- Mike Kelly، «JSON Hypertext Application Language»، Internet-Draft. <https://datatracker.ietf.org/doc/html/draft-kelly-json-hal>
- مواصفة JSON:API. <https://jsonapi.org/>
- ويكيبيديا، «HATEOAS». <https://en.wikipedia.org/wiki/HATEOAS>
