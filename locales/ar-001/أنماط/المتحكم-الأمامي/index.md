---
title: المتحكم الأمامي
slug: المتحكم-الأمامي
category: enterprise-application
kind: pattern
summary: وجّه كل طلب ويب عبر كائن معالج واحد يؤدي العمل المشترك مرة واحدة ثم يوزّع إلى الأمر الذي يعالج ذلك الطلب بعينه.
aliases:
  - المتحكم الأمامي
  - الموزّع
  - الموزّع الأمامي
  - Front Controller
  - Dispatcher
  - Front Dispatcher
tags:
  - web
  - presentation
  - routing
  - poeaa
  - core-j2ee
related:
  - متحكم-الصفحة
  - متحكم-التطبيق
  - الأمر
  - المعترض
  - النموذج-والعرض-والمتحكم
  - سلسلة-المسؤولية
  - بوابة-واجهة-برمجة-التطبيقات
  - عرض-القالب
---
# المتحكم الأمامي

## ملخص

المتحكم الأمامي كائن واحد يستقبل كل طلب HTTP لتطبيق ويب. يؤدي العمل الذي يحتاجه كل طلب (فك الترميز، والمصادقة، والتسجيل، واللغة المحلية، ومعالجة الأخطاء)، ويقرر أي معالج ينطبق، ويسلّم الطلب إلى ذلك المعالج. فيعيش السلوك الذي اعتاد أن يُنسخ في عشرات نصوص الصفحات في مكان واحد، وإضافة صفحة جديدة تعني تسجيل معالج جديد، لا تكرار الشيفرة النمطية.

## أسماء أخرى

الموزّع، والموزّع الأمامي. وفي أغلب أطر العمل الحديثة تقابله باسم منتج: servlet الموزّع، أو الموجّه، أو خط معالجة الطلبات، أو النواة.

## الغرض

توفير نقطة دخول واحدة مركزية لمعالجة الطلبات، حتى تُكتب معالجة الطلبات الشاملة مرة واحدة ويُتخذ اختيار الشيفرة التي تعالج طلبًا في مكان واحد قابل للتهيئة.

## المشكلة

تخيّل تطبيق ويب لإدارة الطلبات نما صفحة تلو صفحة. يرتبط كل عنوان URL بنصه البرمجي الخاص: `/orders/list`، و`/orders/view`، و`/orders/cancel`، و`/invoices/download`. ويبدأ كل نص بالعشرين سطرًا نفسها: حلّل ملف تعريف ارتباط الجلسة، وحمّل المستخدم، وافحص أنه ينتمي إلى المستأجر الصحيح، واضبط اللغة المحلية، وافتح معاملة قاعدة بيانات، واكتب سطر سجل وصول، وغلّف كل شيء في try/catch يصيّر صفحة الخطأ.

ثم يطلب فريق الأمان قاعدة جديدة: يجب أن يحمل كل طلب مغيّر للحالة رمزًا صالحًا ضد [تزوير الطلبات عبر المواقع](https://en.wikipedia.org/wiki/Cross-site_request_forgery). تبحث عن `POST` فتجد 43 نصًا. وترقّع 41 منها. ويجد مختبر اختراق الاثنين اللذين فاتاك لاحقًا. وفي الربع التالي، يضيف أحدهم ترويسات تتبع، فتبدأ المطاردة نفسها.

التكرار نصف المتاعب فقط. فلأن كل نص نقطة دخول خاصة، لا يوجد مكان واحد لرؤية ما عناوين URL الموجودة، ولا مكان واحد لتقرير ما يحدث على مسار مجهول، ولا طريقة لاختبار السلوك المشترك دون تشغيل كل صفحة. وقد أصبح تخطيط ملفات خادم الويب بهدوء جدول التوجيه لديك.

## السياق والقوى المؤثرة

- **السلوك المشترك حقيقي ومتنامٍ.** تنطبق المصادقة، والتفويض، والتدقيق، والتوطين، والضغط، ومعالجة الأخطاء تقريبًا على كل طلب.
- **التكرار ينحرف.** تبدأ الشيفرة النمطية المنسوخة متطابقة وتتباعد حين يصلح الناس أخطاء في بعض النسخ دون غيرها.
- **التوجيه يستحق أن يكون صريحًا.** تريد مكانًا واحدًا يجيب عن «ما الذي يعالج عنوان URL هذا؟» ويستطيع التغير دون نقل الملفات.
- **ينبغي أن تبقى المعالجات صغيرة.** ينبغي أن تكون الشيفرة التي تلغي طلبًا عن إلغاء الطلبات، لا عن ملفات تعريف الارتباط.
- **المرونة مقابل غير المباشرة.** يضيف موزّع مركزي طبقة بين عنوان URL والشيفرة. والكثير من البراعة في تلك الطبقة يجعل التطبيق صعب التتبع.
- **الأداء مهم عند نقطة الدخول.** أي شيء في المتحكم الأمامي يعمل عند كل طلب، فيجب أن يكون رخيصًا.

## الحل

وجّه كل الطلبات إلى كائن معالج واحد، المتحكم الأمامي، عادةً بتهيئة خادم الويب أو إطار العمل لإرسال كل مسار إليه. وللمتحكم الأمامي مهمتان. أولًا، يشغّل المعالجة المشتركة، ومن الأفضل سلسلةً من الخطوات الصغيرة القابلة للتركيب. ثانيًا، يحلّ الطلب إلى كائن أمر وينفّذه.

المشاركون:

- **المتحكم الأمامي (المعالج)**: يستقبل كل طلب، ويشغّل خط المعالجة المشترك، ويوزّع.
- **المرشحات أو المعترضات**: خطوات صغيرة تغلّف معالجة الطلب (المصادقة، والتسجيل، والمعاملات). كثيرًا ما تُبنى [سلسلة المسؤولية](../سلسلة-المسؤولية/) أو بـ[المعترض](../المعترض/).
- **الموزّع أو الموجّه**: يربط طلبًا (الطريقة، والمسار، وأحيانًا الترويسات) بأمر. ويمكن أن يكون الربط جدولًا ثابتًا، أو عرف تسمية، أو تهيئة.
- **الأوامر**: كائن واحد لكل إجراء، بمعنى نمط [الأمر](../الأمر/). يستقبل كلٌّ منها سياق طلب وينتج نتيجة.
- **العرض**: يصيّر النتيجة، عادةً عبر [عرض القالب](../عرض-القالب/) أو [عرض التحويل](../عرض-التحويل/).

تقسم نسخة فاولر في *Patterns of Enterprise Application Architecture* (PoEAA) المتحكم إلى معالج ويب وهرمية أوامر، ويشير إلى أن المعالج يستطيع اختيار الأوامر ثابتًا (جدول بحث) أو ديناميكيًا (باشتقاق اسم صنف من عنوان URL). ويصف فهرس Core J2EE Patterns لـAlur وCrupi وMalks الفكرة نفسها للـservlets، مع Intercepting Filter للمعالجة القبلية والبعدية.

## البنية

```mermaid
flowchart LR
    Client -->|HTTP request| FC[Front controller]
    FC --> F1[Auth filter]
    F1 --> F2[Logging filter]
    F2 --> R[Router]
    R -->|GET /orders/:id| C1[ShowOrder command]
    R -->|POST /orders/:id/cancel| C2[CancelOrder command]
    R -->|no match| C3[NotFound command]
    C1 --> V[View]
    C2 --> V
    C3 --> V
    V -->|HTTP response| Client
```

يدخل كل طلب عبر المتحكم الأمامي. ويمر عبر سلسلة المرشحات، حيث يستطيع كل مرشح إثراء السياق، أو قطع الدائرة باستجابة (401، مثلًا)، أو ترك الطلب يستمر. ثم يختار الموجّه أمرًا واحدًا بالضبط. ويتحدث الأمر إلى النطاق أو [طبقة الخدمة](../طبقة-الخدمة/)، ويعيد نتيجة، ويحوّل العرض تلك النتيجة إلى استجابة. ولا شيء في الأمر يعرف كيف صودق الطلب أو سُجّل.

## مثال

يستخدم هذا المثال وحدة `http` المدمجة في Node حتى يكون النمط مرئيًا دون إطار عمل. الأوامر دوال عادية، والمرشحات تتركب حولها، والموجّه جدول صغير.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

interface User { id: string; tenantId: string; roles: string[] }

interface RequestContext {
  method: string;
  path: string;
  params: Record<string, string>;
  query: URLSearchParams;
  headers: IncomingMessage["headers"];
  body: unknown;
  user?: User;
  isPublic: boolean;
  requestId: string;
}

type Result =
  | { kind: "json"; status: number; data: unknown }
  | { kind: "redirect"; location: string }
  | { kind: "error"; status: number; message: string };

type Command = (ctx: RequestContext) => Promise<Result>;
type Filter = (ctx: RequestContext, next: Command) => Promise<Result>;

interface Route { method: string; pattern: RegExp; keys: string[]; command: Command; public?: boolean }

class Router {
  private readonly routes: Route[] = [];

  add(method: string, path: string, command: Command, options: { public?: boolean } = {}): this {
    const keys: string[] = [];
    const source = path.replace(/:(\w+)/g, (_, key: string) => {
      keys.push(key);
      return "([^/]+)";
    });
    this.routes.push({ method, pattern: new RegExp(`^${source}$`), keys, command, public: options.public });
    return this;
  }

  resolve(method: string, path: string): { route: Route; params: Record<string, string> } | undefined {
    for (const route of this.routes) {
      if (route.method !== method) continue;
      const match = route.pattern.exec(path);
      if (!match) continue;
      const params = Object.fromEntries(route.keys.map((k, i) => [k, decodeURIComponent(match[i + 1])]));
      return { route, params };
    }
    return undefined;
  }
}

class FrontController {
  constructor(private readonly router: Router, private readonly filters: Filter[]) {}

  async handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const url = new URL(req.url ?? "/", "http://localhost");
    const ctx: RequestContext = {
      method: req.method ?? "GET",
      path: url.pathname,
      params: {},
      query: url.searchParams,
      headers: req.headers,
      body: await readJson(req),
      isPublic: false,
      requestId: crypto.randomUUID(),
    };

    const resolved = this.router.resolve(ctx.method, ctx.path);
    ctx.isPublic = resolved?.route.public ?? false;
    const command: Command = resolved
      ? async (c) => resolved.route.command({ ...c, params: resolved.params })
      : async () => ({ kind: "error", status: 404, message: "Not found" });

    // Compose filters so the first one in the list runs outermost.
    const pipeline = this.filters.reduceRight<Command>((next, filter) => (c) => filter(c, next), command);
    write(res, await pipeline(ctx));
  }
}

const errorFilter: Filter = async (ctx, next) => {
  try {
    return await next(ctx);
  } catch (error) {
    console.error(`[${ctx.requestId}] unhandled error`, error);
    return { kind: "error", status: 500, message: "Something went wrong" };
  }
};

const loggingFilter: Filter = async (ctx, next) => {
  const started = performance.now();
  const result = await next(ctx);
  const status = result.kind === "redirect" ? 303 : result.status;
  console.info(`${ctx.method} ${ctx.path} ${status} ${Math.round(performance.now() - started)}ms`);
  return result;
};

const authFilter = (sessions: Map<string, User>): Filter => async (ctx, next) => {
  if (ctx.isPublic) return next(ctx);
  const token = ctx.headers.authorization?.replace(/^Bearer /, "");
  const user = token ? sessions.get(token) : undefined;
  if (!user) return { kind: "error", status: 401, message: "Sign in required" };
  return next({ ...ctx, user });
};

// Commands: each one is about its action and nothing else.
const showOrder: Command = async (ctx) => {
  const order = await orders.find(ctx.user!.tenantId, ctx.params.orderId);
  return order
    ? { kind: "json", status: 200, data: order }
    : { kind: "error", status: 404, message: "Order not found" };
};

const cancelOrder: Command = async (ctx) => {
  await orders.cancel(ctx.user!.tenantId, ctx.params.orderId, ctx.user!.id);
  return { kind: "redirect", location: `/orders/${ctx.params.orderId}` };
};

function write(res: ServerResponse, result: Result): void {
  if (result.kind === "redirect") {
    res.writeHead(303, { location: result.location }).end();
    return;
  }
  const payload = result.kind === "json" ? result.data : { error: result.message };
  res.writeHead(result.status, { "content-type": "application/json" }).end(JSON.stringify(payload));
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  if (chunks.length === 0) return undefined;
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return undefined;
  }
}

declare const orders: {
  find(tenantId: string, orderId: string): Promise<unknown | undefined>;
  cancel(tenantId: string, orderId: string, actorId: string): Promise<void>;
};
declare const sessions: Map<string, User>;
```

يظهر المكسب عند التوصيل. جدول التوجيه قائمة واحدة مقروءة، والسلوك المشترك قائمة واحدة مرتبة من المرشحات.

```typescript
const router = new Router()
  .add("GET", "/health", async () => ({ kind: "json", status: 200, data: { ok: true } }), { public: true })
  .add("GET", "/orders/:orderId", showOrder)
  .add("POST", "/orders/:orderId/cancel", cancelOrder);

const controller = new FrontController(router, [errorFilter, loggingFilter, authFilter(sessions)]);

createServer((req, res) => {
  void controller.handle(req, res);
}).listen(8080);
```

حين يطلب فريق الأمان فحوص تزوير الطلبات على كل POST، تضيف مرشحًا واحدًا إلى تلك القائمة. وحين تحتاج نقطة نهاية تتخطى المصادقة، مثل فحص الصحة، تتخذ ذلك القرار بوضوح بعلامة `public` على المسار، بدلًا من نسيان لصق كتلة شيفرة.

## متى تستخدمه

- حين تتشارك طلبات كثيرة خطوات معالجة مثل المصادقة، أو التدقيق، أو المعاملات، أو التوطين، وتريد كتابتها مرة واحدة.
- حين تريد جدول توجيه واحدًا قابلًا للفحص بدلًا من فضاء URL يعكس نظام الملفات.
- حين تحتاج معالجة متسقة للمسارات المجهولة، والأخطاء، والتفاوض على المحتوى عبر التطبيق كله.
- حين تضيف فرق مختلفة صفحات، وتريد عقدًا صغيرًا موحدًا (أمرًا) لتطبّقه.
- حين تخطط لإضافة سلوك وقت التشغيل، مثل علامات الميزات أو مرشحات خاصة بالمستأجر، دون لمس كل معالج.

## متى لا تستخدمه

- لموقع صغير بحفنة من الصفحات ولا منطق مشترك، حيث [متحكم الصفحة](../متحكم-الصفحة/) لكل صفحة أبسط وواضح بالقدر نفسه.
- حين يوفر إطار العمل الذي تستخدمه مسبقًا متحكمًا أماميًا (يفعل ذلك تقريبًا كل إطار ويب حديث). فاستخدم موجّهه ووسيطاته بدلًا من بناء موزّع آخر فوقه.
- مكانًا لوضع منطق التنقل متعدد الخطوات أو تدفق الشاشات. فذلك ينتمي إلى [متحكم التطبيق](../متحكم-التطبيق/)، يفوّض إليه المتحكم الأمامي.
- موطنًا لقواعد العمل. فإن بدأت المرشحات تفحص حدود الائتمان أو مستويات المخزون، فقد هرب المنطق من طبقته.
- حين تحتاج شواغل عابرة للخدمات عند حافة الشبكة (حدود المعدل، وإنهاء TLS، وتوزيع الطلبات عبر الخدمات). فتلك [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/)، التي تؤدي دورًا مشابهًا بين الخدمات لا داخل تطبيق واحد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعيش منطق الطلب الشامل في مكان واحد | يدفع كل طلب ثمن خط المعالجة المشترك، فيجب أن يبقى رشيقًا |
| يوثّق جدول توجيه واحد فضاء URL | مستوى آخر من غير المباشرة بين عنوان URL والشيفرة التي تعمل |
| الأوامر صغيرة، وموحدة، وسهلة اختبار الوحدة | قد يجعل التوزيع الديناميكي بعرف التسمية «ما الذي يعمل هنا؟» صعب الإجابة |
| يمكن إضافة المرشحات، أو إزالتها، أو إعادة ترتيبها بالتهيئة | ترتيب المرشحات مهم والأخطاء من سوء الترتيب دقيقة |
| أخطاء، وصفحات غير موجود، وتسجيل متسقة | يكسر خطأ في المتحكم الأمامي كل صفحة دفعة واحدة |

التوتر المحوري بين المركزية والشفافية. سحب كل شيء إلى نقطة دخول واحدة يزيل التكرار ويجعل السياسة قابلة للفرض، لكنه أيضًا يخفي المسار من عنوان URL إلى الشيفرة خلف موجّه وسلسلة مرشحات. أبقِ جدول التوجيه صريحًا وقريبًا من الشيفرة، والمرشحات قليلة وحسنة التسمية، وفضّل تسجيل المسارات الثابت على الانعكاس البارع ما لم يكن لديك سبب قوي.

## ملاحظات التنفيذ

- **أبقِ المتحكم رقيقًا.** ينبغي أن ينشئ السياق، ويشغّل المرشحات، ويوزّع، ويصيّر. وقرارات النطاق تنتمي إلى الأوامر والخدمات التي تستدعيها.
- **اجعل ترتيب المرشحات صريحًا.** تذهب معالجة الأخطاء عادةً إلى الخارج، ثم التسجيل والتتبع، ثم المصادقة، ثم التفويض، ثم المعاملات. اكتب ذلك الترتيب في قائمة واحدة.
- **اقطع الدائرة بنظافة.** يعيد المرشح الذي يرفض طلبًا نتيجة بدلًا من رمي استثناء، حتى تظل المرشحات الخارجية قادرة على تسجيل الاستجابة وتزيينها.
- **فضّل المسارات الثابتة.** جداول البحث سريعة، وقابلة للبحث النصي، وآمنة. وبناء أسماء الأصناف من مقاطع URL يدعو أخطاء التلاعب بالمسار والمفاجآت.
- **اختبر في طبقتين.** اختبر كل أمر اختبار وحدة بسياق مبني يدويًا. ثم شغّل بضعة اختبارات طرف لطرف عبر المتحكم الأمامي للتحقق من التوجيه وترتيب المرشحات.
- **احذر التخصيص لكل طلب.** تركيب خط المرشحات مرة واحدة عند البدء، بدلًا من كل طلب، مكسب سهل في المسارات الساخنة.

## استخدامات معروفة

- `DispatcherServlet` في Spring MVC متحكم أمامي نموذجي: يستقبل servlet واحد الطلبات ويفوّض إلى روابط المعالجات، ومحوّلات المعالجات، ومحلّلات العروض.
- يرسل ASP.NET Core كل طلب عبر خط معالجة وسيطات وتوجيه نقاط النهاية قبل استدعاء إجراء متحكم أو معالج واجهة برمجية مصغرة.
- توجّه Express، وKoa، وFastify في Node.js كل الطلبات عبر كائن تطبيق بمكدس وسيطات مرتب.
- يوجّه Ruby on Rails الطلبات عبر وسيطات Rack إلى موجّهه، الذي يوزّع إلى إجراءات المتحكمات.
- تمرر أطر PHP مثل Symfony وLaravel الطلبات عبر نقطة دخول `index.php` واحدة ونواة HTTP؛ ويوحّد PSR-15 عقد الوسيطات.

## أنماط ذات صلة

- [متحكم الصفحة](../متحكم-الصفحة/): البديل، متحكم واحد لكل صفحة أو إجراء؛ أبسط، لكن يجب وراثة المنطق المشترك أو تكراره.
- [متحكم التطبيق](../متحكم-التطبيق/): يقرر تدفق الشاشات وأي عرض يأتي تاليًا؛ وكثيرًا ما يفوّض إليه متحكم أمامي.
- [الأمر](../الأمر/): الشكل المعتاد للمعالجات التي يوزّع إليها المتحكم الأمامي.
- [المعترض](../المعترض/): آلية إدخال المعالجة القبلية والبعدية في خط المعالجة.
- [سلسلة المسؤولية](../سلسلة-المسؤولية/): البنية خلف أغلب سلاسل المرشحات والوسيطات.
- [النموذج والعرض والمتحكم](../النموذج-والعرض-والمتحكم/): المتحكم الأمامي جانب مدخلات «المتحكم» في أطر MVC للويب.
- [عرض القالب](../عرض-القالب/): طريقة شائعة لتصيير ما يعيده الأمر الموزَّع.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): نقطة دخول واحدة أمام خدمات كثيرة، تعمل على مستوى الشبكة لا داخل تطبيق واحد.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 14، «Web Presentation Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Front Controller»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/frontController.html>
- Deepak Alur وJohn Crupi وDan Malks، *Core J2EE Patterns: Best Practices and Design Strategies*، الطبعة الثانية، Prentice Hall، 2003.
- Oracle، «Core J2EE Patterns: Front Controller». <https://www.oracle.com/java/technologies/front-controller.html>
- Oracle، «Core J2EE Patterns: Intercepting Filter». <https://www.oracle.com/java/technologies/intercepting-filter.html>
- مرجع Spring Framework، «DispatcherServlet». <https://docs.spring.io/spring-framework/reference/web/webmvc/mvc-servlet.html>
- Microsoft، «ASP.NET Core Middleware». <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/>
- PHP-FIG، «PSR-15: HTTP Server Request Handlers». <https://www.php-fig.org/psr/psr-15/>
- ويكيبيديا، «Front controller». <https://en.wikipedia.org/wiki/Front_controller>
