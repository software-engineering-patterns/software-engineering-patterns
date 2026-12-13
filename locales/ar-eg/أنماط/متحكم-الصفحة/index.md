---
title: متحكم الصفحة
slug: متحكم-الصفحة
category: enterprise-application
kind: pattern
summary: عالج كل صفحة أو إجراء في موقع ويب بكائن متحكم خاص به يقرأ الطلب، ويستدعي النطاق، ويختار العرض.
aliases:
  - متحكم الصفحة
  - معالج الصفحة
  - الشيفرة الخلفية
  - Page Controller
  - Page Handler
  - Code-Behind
tags:
  - web
  - presentation
  - model-view-controller
  - http
related:
  - المتحكم-الأمامي
  - متحكم-التطبيق
  - النموذج-والعرض-والمتحكم
  - عرض-القالب
  - عرض-التحويل
  - طبقة-الخدمة
  - العرض-على-مرحلتين
---
# متحكم الصفحة

## ملخص

متحكم الصفحة كائن (أو وحدة) يعالج الطلبات لصفحة أو إجراء محدد واحد في موقع ويب. يفك ترميز الطلب، ويستدعي النموذج لأداء العمل، ويختار العرض الذي يصيّر الاستجابة ويملؤه. ويربط خادم الويب أو طبقة التوجيه كل عنوان URL بمتحكم صفحته الخاص، فتعكس بنية الشيفرة بنية الموقع.

## أسماء أخرى

معالج الصفحة. وفي ASP.NET Web Forms يؤدي صنف الشيفرة الخلفية لكل صفحة هذا الدور، ويسمّيه ASP.NET Core Razor Pages نموذج الصفحة. وتسمّي أطر التوجيه القائمة على الملفات كل ملف مسارًا أو وحدة صفحة.

## الغرض

منح كل صفحة أو إجراء في موقع ويب مكانًا واحدًا واضحًا لمعالجة مدخلاته ومنطق تحكمه، منفصلًا عن منطق النطاق الذي يستدعيه وعن القالب الذي يصيّر مخرجاته.

## المشكلة

تبني منطقة الحساب لمتجر. هناك صفحة قائمة طلبات، وصفحة تفاصيل طلب بزر «إلغاء الطلب»، ودفتر عناوين بنموذج تعديل. وأقدم نسخة من كلٍّ صفحة خادم واحدة، على تقليد [PHP](https://en.wikipedia.org/wiki/PHP)، و[JavaServer Pages](https://en.wikipedia.org/wiki/JavaServer_Pages)، و[Active Server Pages](https://en.wikipedia.org/wiki/Active_Server_Pages): قالب مختلط بشيفرة تقرأ معاملات الاستعلام، وتفتح اتصال قاعدة بيانات، وتفحص أن الطلب يخص العميل المسجّل دخوله، وتطبع HTML.

يعمل ذلك لفترة. ثم يحتاج زر الإلغاء إلى التحقق من المدخلات، واستدعاء مزوّد الدفع للاسترداد، وعرض رسالة خطأ إن كان الطلب شُحن مسبقًا، وإعادة التوجيه بعدها حتى لا يلغي تحديث المتصفح مرتين. فينمو القالب بالشروط، ويُنسخ فحص الملكية ويُلصق في ثلاث صفحات، ويظل المصمم الذي يعدّل HTML يكسر منطق الاسترداد. ولا يستطيع أحد اختبار «يخفق الإلغاء للطلبات المشحونة» دون تصيير صفحة.

تريد أن تعيش الشيفرة التي تفسّر الطلب في مكان غير HTML، وتريد أن يكون منطق كل صفحة سهل الإيجاد: ينبغي أن يكون منطق صفحة تفاصيل الطلب في متحكم صفحة تفاصيل الطلب.

## السياق والقوى المؤثرة

- **تُنظَّم مواقع الويب صفحاتٍ وإجراءات.** يفكر المطورون، والمختبرون، وموظفو الدعم بـ«صفحة تفاصيل الطلب»، فتكون الشيفرة المنظمة بتلك الطريقة سهلة التنقل.
- **معالجة الطلب منطق تحكم، لا عرض.** تحليل المعاملات، وفحص الأذونات، واستدعاء الخدمات، واختيار ما يُعرض لا تنتمي إلى القوالب.
- **يوجد سلوك مشترك عبر الصفحات.** تنطبق المصادقة، ومعالجة الأخطاء، والتخطيط تقريبًا في كل مكان وينبغي ألا تُنسخ.
- **أغلب الصفحات بسيطة.** معمارية توزيع ثقيلة مبالغة لـ«حمّل هذا واعرضه».
- **قد يتعقد تدفق التنقل.** تجعل المعالجات متعددة الخطوات وعمليات الدفع متعددة المراحل منطق صفحة بصفحة صعب الإبقاء متسقًا.
- **لـHTTP قواعد.** ينبغي أن يكون `GET` آمن التكرار؛ وينبغي أن تستخدم الإجراءات المغيّرة للحالة `POST` وتعيد التوجيه بعدها عادةً.

## الحل

أنشئ متحكمًا واحدًا لكل صفحة أو إجراء منطقي. وتربط طبقة التوجيه، سواء كانت خادم الويب، أو التوجيه القائم على الملفات في إطار عمل، أو جدولًا بسيطًا، كل عنوان URL بمتحكمه. والمتحكم:

1. يفك ترميز الطلب: معاملات المسار، وسلسلة الاستعلام، وحقول النموذج، والجلسة؛
2. يجري أي فحوص خاصة بالصفحة، مثل هل يجوز لهذا العميل رؤية هذا الطلب؛
3. يستدعي النموذج، عادةً عبر [طبقة الخدمة](../طبقة-الخدمة/)، لقراءة البيانات أو أداء إجراء؛
4. يختار عرضًا ويمرر إليه البيانات التي يحتاجها، أو يعيد التوجيه.

العرض، عادةً [عرض القالب](../عرض-القالب/)، لا يفعل إلا التصيير. ولا يعرف النموذج شيئًا عن HTTP. ويذهب السلوك المشترك إلى صنف أساسي أو دوال مساعدة يستخدمها كل متحكم صفحة، لا إلى موزّع مركزي.

هذا متحكم [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/) كما يُطبق غالبًا على جانب الخادم من الويب، بمتحكم واحد لكل صفحة بدلًا من واحد لكل عنصر واجهة.

المشاركون:

- **متحكم الصفحة**: واحد لكل صفحة أو إجراء؛ يعالج الطلب ويختار الاستجابة.
- **النموذج**: كائنات النطاق والخدمات التي تؤدي العمل الحقيقي.
- **العرض**: قالب يصيّر البيانات التي يسلّمها إياه المتحكم.
- **الموجّه**: يربط عناوين URL بمتحكمات الصفحات؛ وكثيرًا ما يوفره خادم الويب أو إطار العمل.
- **الدوال المساعدة أو الصنف الأساسي**: معالجة الطلب المشتركة مثل المصادقة، وصفحات الأخطاء، والتخطيط.

## البنية

```mermaid
sequenceDiagram
    participant Browser
    participant Router
    participant Ctrl as OrderDetailsPage
    participant Svc as OrderService
    participant View as orderDetailsView
    Browser->>Router: GET /account/orders/42
    Router->>Ctrl: get(request, { orderId: "42" })
    Ctrl->>Svc: getOrderForCustomer("42", customerId)
    Svc-->>Ctrl: order
    Ctrl->>View: render({ order, flash })
    View-->>Ctrl: HTML
    Ctrl-->>Browser: 200 OK
    Browser->>Router: POST /account/orders/42/cancel
    Router->>Ctrl: post(request, { orderId: "42" })
    Ctrl->>Svc: cancelOrder("42", customerId)
    Ctrl-->>Browser: 303 See Other to /account/orders/42
```

يقرر الموجّه أي متحكم صفحة يحصل على الطلب بناءً على عنوان URL فقط. ويملك متحكم تفاصيل الطلب كلًّا من العرض (`GET`) وإجراء الإلغاء (`POST`) لتلك الصفحة. عند `GET` يجلب البيانات ويصيّر قالبًا. وعند `POST` يؤدي الإجراء ويعيد التوجيه، متبعًا عرف [Post/Redirect/Get](https://en.wikipedia.org/wiki/Post/Redirect/Get) حتى لا يكرر تحديث المتصفح الإلغاء.

## مثال

يستخدم هذا المثال نوعي `Request` و`Response` من Fetch API القياسية، اللذين توفرهما Node.js، وDeno، وBun، وبيئات تشغيل الحافة كلها، ولا إطار عمل. أولًا، القطع المشتركة: واجهة متحكم صفحة، وصنف أساسي مساعد، وموجّه أدنى.

```typescript
// web/page-controller.ts
export type Params = Record<string, string>;

export interface Session {
  customerId: string;
  flash?: string;
}

export interface PageController {
  get?(request: Request, params: Params, session: Session): Promise<Response>;
  post?(request: Request, params: Params, session: Session): Promise<Response>;
}

export abstract class BasePage {
  protected html(body: string, status = 200): Response {
    return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });
  }

  protected redirect(location: string): Response {
    return new Response(null, { status: 303, headers: { location } });
  }

  protected notFound(): Response {
    return this.html("<h1>Not found</h1>", 404);
  }
}

export class NotFoundError extends Error {}
export class DomainRuleError extends Error {}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
```

النموذج خدمة تستدعيها المتحكمات. ولا تعرف شيئًا عن الطلبات أو HTML:

```typescript
// domain/order-service.ts
export interface OrderView {
  id: string;
  status: "paid" | "shipped" | "cancelled";
  placedAt: Date;
  totalCents: number;
  lines: { name: string; quantity: number }[];
}

export interface OrderService {
  listForCustomer(customerId: string): Promise<OrderView[]>;
  getForCustomer(orderId: string, customerId: string): Promise<OrderView>; // throws NotFoundError
  cancel(orderId: string, customerId: string): Promise<void>;               // throws DomainRuleError
}
```

تحصل كل صفحة على متحكمها الخاص. ويعالج متحكم تفاصيل الطلب عرض الطلب وإجراء الإلغاء، ويفوّض التصيير إلى دالة قالب:

```typescript
// web/pages/order-details-page.ts
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

function orderDetailsView(order: OrderView, flash?: string): string {
  const lines = order.lines
    .map((l) => `<li>${escapeHtml(l.name)} &times; ${l.quantity}</li>`)
    .join("");
  const cancelForm =
    order.status === "paid"
      ? `<form method="post" action="/account/orders/${encodeURIComponent(order.id)}/cancel">
           <button>Cancel order</button>
         </form>`
      : "";
  return `<h1>Order ${escapeHtml(order.id)}</h1>
    ${flash ? `<p class="flash">${escapeHtml(flash)}</p>` : ""}
    <p>Status: ${order.status}. Total: ${money(order.totalCents)}</p>
    <ul>${lines}</ul>
    ${cancelForm}`;
}

export class OrderDetailsPage extends BasePage {
  constructor(private readonly orders: OrderService) {
    super();
  }

  async get(_request: Request, params: Params, session: Session): Promise<Response> {
    try {
      const order = await this.orders.getForCustomer(params.orderId!, session.customerId);
      const flash = session.flash;
      session.flash = undefined;
      return this.html(orderDetailsView(order, flash));
    } catch (error) {
      if (error instanceof NotFoundError) return this.notFound();
      throw error;
    }
  }

  async post(_request: Request, params: Params, session: Session): Promise<Response> {
    const orderId = params.orderId!;
    try {
      await this.orders.cancel(orderId, session.customerId);
      session.flash = "Your order has been canceled and a refund is on its way.";
    } catch (error) {
      if (error instanceof NotFoundError) return this.notFound();
      if (!(error instanceof DomainRuleError)) throw error;
      session.flash = error.message;
    }
    return this.redirect(`/account/orders/${encodeURIComponent(orderId)}`);
  }
}

// web/pages/order-list-page.ts
export class OrderListPage extends BasePage {
  constructor(private readonly orders: OrderService) {
    super();
  }

  async get(_request: Request, _params: Params, session: Session): Promise<Response> {
    const orders = await this.orders.listForCustomer(session.customerId);
    const rows = orders
      .map((o) => `<li><a href="/account/orders/${encodeURIComponent(o.id)}">${escapeHtml(o.id)}</a>
        ${o.placedAt.toDateString()}, ${money(o.totalCents)}, ${o.status}</li>`)
      .join("");
    return this.html(`<h1>Your orders</h1><ul>${rows}</ul>`);
  }
}
```

أخيرًا، يربط جدول التوجيه عناوين URL بمتحكمات الصفحات. وفي أطر عمل كثيرة يكون هذا الجدول ضمنيًا في نظام الملفات؛ وهنا قائمة قصيرة:

```typescript
// web/server.ts
interface Route {
  pattern: RegExp;
  page: PageController;
}

export function createHandler(orders: OrderService, loadSession: (r: Request) => Promise<Session>) {
  const details = new OrderDetailsPage(orders);
  const routes: Route[] = [
    { pattern: /^\/account\/orders$/, page: new OrderListPage(orders) },
    { pattern: /^\/account\/orders\/(?<orderId>[\w-]+)$/, page: details },
    { pattern: /^\/account\/orders\/(?<orderId>[\w-]+)\/cancel$/, page: { post: details.post.bind(details) } },
  ];

  return async (request: Request): Promise<Response> => {
    const { pathname } = new URL(request.url);
    for (const { pattern, page } of routes) {
      const match = pattern.exec(pathname);
      if (!match) continue;
      const handler = request.method === "GET" ? page.get : request.method === "POST" ? page.post : undefined;
      if (!handler) return new Response("Method not allowed", { status: 405 });
      const session = await loadSession(request);
      return handler.call(page, request, { ...match.groups }, session);
    }
    return new Response("Not found", { status: 404 });
  };
}

// With Deno: Deno.serve(createHandler(orderService, sessions.load));
// With Bun:  Bun.serve({ fetch: createHandler(orderService, sessions.load) });
```

اختبار متحكم صفحة لا يحتاج خادمًا: أنشئه بـ`OrderService` مزيف، واستدعِ `post` بـ`Request`، وتحقق من حالة `Response` وترويسة `location`. وتُختبر قاعدة النطاق («لا يمكن إلغاء الطلبات المشحونة») منفصلةً على الخدمة، دون أي HTTP إطلاقًا.

## متى تستخدمه

- حين يرتبط منطق الموقع طبيعيًا بالصفحات والإجراءات، ولأغلب الصفحات سلوك «حمّل واعرض» أو «أرسل وأعد التوجيه» مباشر.
- حين تريد أن يجد مطور جديد شيفرة صفحة بالنظر إلى عنوان URL الخاص بها.
- حين تستخدم إطار عمل بتوجيه قائم على الملفات أو نماذج صفحات (Razor Pages، وNext.js، وSvelteKit، وRemix) يطبّق هذه البنية مسبقًا.
- حين تختلف الصفحات في تبعياتها ومنطقها بما يكفي لأن يكون موزّع مركزي واحد عبارة switch كبيرة.
- حين تريد نقل المنطق من صفحات الخادم والقوالب إلى شيفرة قابلة للاختبار، صفحة تلو صفحة.

## متى لا تستخدمه

- حين يجب أن يمر كل طلب عبر خط المعالجة المعقد نفسه (الأمان، والتوطين، وتحديد المستأجر، والتدقيق) وتُنسى الدوال المساعدة. فـ[المتحكم الأمامي](../المتحكم-الأمامي/) يضع خط المعالجة ذلك في مكان واحد.
- حين يكون التنقل تدفقًا معقدًا، مثل عملية دفع متعددة الخطوات تعتمد شاشتها التالية على الحالة. فضع منطق التدفق في [متحكم التطبيق](../متحكم-التطبيق/) حتى لا يرمّز كل متحكم صفحة جزءًا منه.
- حين تبني واجهة JSON برمجية بلا صفحات. فالمعالجات الموجهة بالموارد أو موجّه بوسيطات أنسب من استعارة الصفحة.
- حين تكون الصفحة تطبيقًا غنيًا من جانب العميل. فالخادم يقدّم البيانات، ومنطق «الصفحة» يعيش في مكونات العميل.
- حين يكون كل متحكم سطرًا واحدًا يمرر إلى قالب. فالصفحات الثابتة أو القوالب العادية تكفي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعكس بنية الشيفرة بنية الموقع، فيسهل إيجاد منطق صفحة | يجب أن يجلب كل متحكم السلوك المشترك وقد يُنسى |
| بسيط ومباشر؛ لا يحتاج إلا القليل من آليات إطار العمل | تصبح هرميات الأصناف الأساسية للسلوك المشترك عميقة وجامدة |
| يمكن اختبار كل صفحة وتغييرها بمعزل | ينتشر منطق التنقل المعقد عبر متحكمات كثيرة |
| يُبقي معالجة الطلب خارج القوالب وHTTP خارج النطاق | متحكمات صغيرة كثيرة؛ وتكرر الصفحات المتشابهة الشيفرة |
| يعمل مع التوجيه القائم على الملفات والتبني التدريجي | تلمس التغييرات الشاملة (فحص أمان جديد) كل متحكم |

التوتر المحوري بين المحلية والتحكم المركزي. يضع متحكم الصفحة معالجة كل صفحة بالضبط حيث ستبحث عنها، ما يُبقي المواقع البسيطة بسيطة. وليس فيه مكان واحد للأشياء التي تنطبق على كل طلب، فيجب تذكّرها في كل متحكم أو وراثتها من صنف أساسي. ويقوم المتحكم الأمامي بالمقايضة المعاكسة. وعمليًا، تجمع أغلب أطر العمل الحديثة الاثنين: يشغّل متحكم أمامي (خط معالجة الطلبات والوسيطات في إطار العمل) السلوك المشترك، ثم يوزّع إلى معالجات على مستوى الصفحة تبدو تمامًا كمتحكمات الصفحات.

## ملاحظات التنفيذ

- **أبقِ المتحكمات رقيقة.** يفك متحكم الصفحة ترميز المدخلات، ويستدعي طريقة خدمة أو اثنتين، ويختار عرضًا. فإن احتوى قواعد عمل، انقلها إلى النموذج.
- **فضّل التركيب للسلوك المشترك.** تتركب الوسيطات، أو المزخرفات، أو الدوال المساعدة للمصادقة ومعالجة الأخطاء أفضل من هرمية `BasePage` عميقة.
- **اتبع دلالات HTTP.** استخدم `GET` للقراءات و`POST` للتغييرات، وأعد التوجيه بعد `POST` ناجح، وأعد رموز حالة سليمة (`404` للمفقود، و`403` للممنوع، و`303` لإعادات التوجيه بعد نموذج).
- **اهرب من كل ما يصيّره العرض.** حتى قالب صغير مصنوع يدويًا، كالذي أعلاه، يجب أن يهرب من بيانات المستخدم لمنع البرمجة عبر المواقع. وتفعل محركات القوالب الحقيقية ذلك افتراضيًا.
- **احمِ الإجراءات المغيّرة للحالة.** تحتاج النماذج التي تُجري `POST` حماية من تزوير الطلبات عبر المواقع، عادةً رمزًا تفحصه وسيطة مشتركة.
- **قرّر ما «الصفحة».** يسمح فاولر بمتحكم واحد لكل صفحة أو لكل إجراء. وتجميع عرض صفحة وإجراءات نموذجها في متحكم واحد، كما أعلاه، يُبقي الشيفرة المترابطة معًا.
- **اختبر على مستويين.** اختبر المتحكمات اختبار وحدة بخدمات مزيفة وافحص `Response`. ومارس بضعة طلبات كاملة عبر الموجّه في اختبارات التكامل.

## استخدامات معروفة

- يقرن ASP.NET Core Razor Pages كل صفحة بصنف نموذج صفحة تطبّق معالجاته `OnGet` و`OnPost` منطق تحكم الصفحة.
- استخدم ASP.NET Web Forms صنف شيفرة خلفية لكل صفحة `.aspx`.
- كانت servlets في Java المقرونة بعروض JSP، servlet واحد لكل صفحة أو إجراء، الشكل الكلاسيكي في Java الموصوف في مدخل فهرس فاولر.
- يربط Pages Router في Next.js كل ملف تحت `pages/` بمسار، مع `getServerSideProps` لتحميل البيانات لتلك الصفحة.
- تُصدر وحدات المسارات في Remix وReact Router `loader` للقراءات و`action` لإرسالات النماذج، لكل مسار.
- تُصدر ملفات `+page.server.ts` في SvelteKit دالة `load` و`actions` للنماذج لكل صفحة.

## أنماط ذات صلة

- [المتحكم الأمامي](../المتحكم-الأمامي/): معالج واحد لكل الطلبات يوزّع إلى أوامر؛ البديل الرئيسي، وكثيرًا ما يُدمج بمعالجات على مستوى الصفحة.
- [متحكم التطبيق](../متحكم-التطبيق/): يمركز تدفق الشاشات وقرارات التنقل التي كانت متحكمات الصفحات ستبعثرها.
- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): النمط الأوسع؛ ومتحكم الصفحة شكله على جانب خادم الويب، بمتحكم واحد لكل صفحة.
- [عرض القالب](../عرض-القالب/): العرض المعتاد لمتحكم الصفحة، قالب HTML بعلامات للبيانات.
- [عرض التحويل](../عرض-التحويل/): أسلوب عرض بديل يحوّل بيانات النطاق عنصرًا بعنصر إلى HTML.
- [العرض على مرحلتين](../العرض-على-مرحلتين/): يصيّر صفحة منطقية أولًا ثم يطبّق تخطيطًا على مستوى الموقع ثانيًا، ما يُبقي عروض متحكمات الصفحات متسقة.
- [طبقة الخدمة](../طبقة-الخدمة/): واجهة النموذج التي تستدعيها متحكمات الصفحات، ما يُبقي منطق العمل خارج طبقة الويب.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مدخل الفهرس الأصلي، مع تنويعات صفحة الخادم ومعالج النص البرمجي. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Page Controller»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/pageController.html>
- Deepak Alur وJohn Crupi وDan Malks، *Core J2EE Patterns: Best Practices and Design Strategies*، الطبعة الثانية، Prentice Hall، 2003. يغطي المتحكم الأمامي وأنماط طبقة الويب ذات الصلة التي يُقارن بها متحكم الصفحة عادةً.
- Microsoft، «Razor Pages architecture and concepts in ASP.NET Core». <https://learn.microsoft.com/en-us/aspnet/core/razor-pages/>
- توثيق Next.js، «Pages Router». <https://nextjs.org/docs/pages>
- توثيق SvelteKit، «Routing». <https://svelte.dev/docs/kit/routing>
- توثيق Remix، «loader». <https://remix.run/docs/en/main/route/loader>
- ويكيبيديا، «Model-view-controller». <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93controller>
- ويكيبيديا، «Post/Redirect/Get». <https://en.wikipedia.org/wiki/Post/Redirect/Get>
