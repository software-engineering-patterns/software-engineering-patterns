---
title: حالة الجلسة لدى الخادم
slug: حالة-الجلسة-لدى-الخادم
category: enterprise-application
kind: pattern
summary: احتفظ بحالة جلسة المستخدم على الخادم، كائنًا متسلسلًا يُعثر عليه عبر معرّف جلسة يرسله العميل مع كل طلب.
aliases:
  - حالة الجلسة لدى الخادم
  - الجلسة على جانب الخادم
  - جلسة HTTP
  - Server Session State
  - Server-Side Session
  - HTTP Session
tags:
  - poeaa
  - session-state
  - web
  - security
related:
  - حالة-الجلسة-لدى-العميل
  - حالة-الجلسة-في-قاعدة-البيانات
  - الكائن-الكبير-المتسلسل
  - رمز-الوصول
  - التخزين-المؤقت-الجانبي
  - معمارية-عدم-المشاركة
  - وحدة-العمل
---
# حالة الجلسة لدى الخادم

## ملخص

تحتفظ حالة الجلسة لدى الخادم ببيانات محادثة المستخدم على الخادم ولا تعطي العميل إلا معرّف جلسة معتمًا، عادةً في ملف تعريف ارتباط. وعند كل طلب يبحث الخادم عن المعرّف، ويحمّل كائن الجلسة، ويترك التطبيق يستخدمه، ثم يحفظه مجددًا. لا يحمل العميل تقريبًا شيئًا ولا يستطيع العبث بما لا يراه، لكن الخادم يملك الآن التخزين، وانتهاء الصلاحية، ومسألة كم آلة تستطيع الوصول إلى ذلك التخزين.

## أسماء أخرى

الجلسة على جانب الخادم، وجلسة HTTP. وتوفرها أغلب أطر الويب جاهزة باسم «session» (`HttpSession` في servlets لـJava، و`$_SESSION` في PHP، و`request.session` في Django).

## الغرض

حمل حالة الجلسة في مخزن على جانب الخادم مفهرس بمعرّف، حتى تكون الحالة كبيرة، وسرية، وبسيطة البرمجة، بينما لا يحمل العميل إلا إشارة.

## المشكلة

يتيح متجر بقالة إلكتروني للمتسوقين ملء سلة على مدى زيارة طويلة. تحمل السلة عشرات الأصناف مع بدائل مختارة، وموعد توصيل محدد محجوز لعشرين دقيقة، ورموز قسائم مطبقة، وإجماليًا جاريًا يعتمد على تسعير الولاء. ويتوقع المتسوقون أن تنجو السلة من تحديث الصفحة وأن تظهر في الطلب التالي أيًّا كان الخادم الذي يعالجه.

وضع كل هذا في ملف تعريف ارتباط، كما في [حالة الجلسة لدى العميل](../حالة-الجلسة-لدى-العميل/)، سيتجاوز سريعًا الكيلوبايتات الأربعة تقريبًا التي تضمنها المتصفحات لكل ملف تعريف ارتباط، وسيشحن السلة كاملة مع كل طلب صورة، وسيكشف تفاصيل تسعير الولاء ومعرّفات حجز المواعيد لأي أحد يفحص ملفات تعريف ارتباطه. يساعد التوقيع ضد العبث لكنه لا يفعل شيئًا للحجم، والتشفير لا يجعل ملف تعريف ارتباط بحجم 30 كيلوبايت يتسع.

ومع ذلك فالسلة ليست بيانات عمل تمامًا أيضًا. فحتى الدفع، لا شيء آخر في الشركة يحتاج رؤيتها، وأغلب السلال تُهجر. وكتابة كلٍّ منها في جداول الطلبات، بقيودها وتقاريرها، مبالغة. ما تريده مسودة خاصة لكل متسوق، على الخادم، تزول من تلقاء نفسها.

## السياق والقوى المؤثرة

- **قد تكون بيانات الجلسة كبيرة وغنية.** رسوم الكائنات، والقوائم، وعمليات البحث المخزنة مؤقتًا طبيعية الحفظ بينما يعمل المستخدم.
- **السرية تفضّل الخادم.** البيانات التي لا تغادر الخادم أبدًا لا يستطيع العميل قراءتها أو تعديلها.
- **بساطة البرمجة مهمة.** يريد المطورون `session.cart.add(item)`، لا مرمِّزًا وميزانية حجم.
- **تأتي الخوادم وتذهب.** تُعاد تشغيل النسخ، وتتوسع، وتُستبدل أثناء عمليات النشر.
- **الذاكرة محدودة.** تستهلك كل جلسة حية وكل جلسة مهجورة مساحة حتى تنتهي.
- **تفضّل موازنات الحمل الحرية.** توزيع الحركة بالتساوي أسهل حين تستطيع أي نسخة خدمة أي طلب.

## الحل

امنح كل جلسة معرّفًا عشوائيًا غير قابل للتخمين ولا ترسل إلى العميل إلا ذلك المعرّف. واحتفظ ببيانات الجلسة في مخزن على الخادم، مفهرسًا بالمعرّف. وعند بداية الطلب، حمّل الجلسة؛ وعند نهايته، احفظها إن تغيرت. وأنهِ الجلسات بعد فترة من عدم النشاط.

تُخزَّن البيانات كاملة، عادةً متسلسلة إلى كتلة ثنائية أو JSON. ولا تستعلم بقية التطبيق داخلها؛ ولا تقرؤها وتكتبها إلا آلية الجلسة. وذلك الإعتام السمة المحددة والفرق الرئيسي عن [حالة الجلسة في قاعدة البيانات](../حالة-الجلسة-في-قاعدة-البيانات/)، التي تنشر الجلسة في سجلات قاعدة بيانات عادية.

أين يعيش المخزن قرار التصميم الأساسي:

- **في ذاكرة العملية.** الأسرع والأبسط، لكن الجلسة تضيع حين تموت العملية، ويجب أن يصل كل طلب لاحق إلى العملية نفسها. وذلك يتطلب [تقارب الجلسة](https://en.wikipedia.org/wiki/Load_balancing_(computing))، ويسمّى أيضًا الجلسات اللاصقة، في موازن الحمل.
- **في مخزن مشترك.** ذاكرة مؤقتة مثل [Redis](https://en.wikipedia.org/wiki/Redis)، أو جدول يحمل [الكائن الكبير المتسلسل](../الكائن-الكبير-المتسلسل/). تستطيع أي نسخة تحميل أي جلسة، فتبقى طبقة الويب قابلة للتبادل.
- **منسوخة بين الخوادم.** تنسخ بعض خوادم التطبيقات الجلسات بين أعضاء العنقود. وهذا يتجنب مخزنًا منفصلًا لكنه يضيف ثرثرة شبكية وتعقيدًا.

المشاركون:

- **معرّف الجلسة**: قيمة عشوائية طويلة في ملف تعريف ارتباط. إنه اعتماد ويجب معاملته كذلك.
- **مخزن الجلسات**: يربط المعرّفات ببيانات الجلسة المتسلسلة، مع مدة صلاحية.
- **مدير الجلسات**: يحمّل الجلسات، ويحفظها، وينشئها، ويعيد توليدها، ويدمّرها حول كل طلب.
- **كائن الجلسة**: الحالة نفسها، كما يراها التطبيق.

## البنية

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Web server (any instance)
    participant S as Session store
    B->>W: GET /basket, Cookie: sid=7f3a...
    W->>S: get(sid)
    S-->>W: serialized session
    W->>W: deserialize, handle request
    W->>S: set(sid, serialized session, TTL)
    W-->>B: 200 (cookie unchanged)
```

لا يحمل المتصفح إلا `sid`. ويستخدمه خادم الويب لجلب الجلسة من المخزن، ويعمل بالكائن المفكوك تسلسله، ويكتبه عائدًا بمدة صلاحية مجددة. ولأن المخزن مشترك، يستطيع الطلب التالي الذهاب إلى نسخة مختلفة ورؤية السلة نفسها.

## مثال

يعمل مدير الجلسات أدناه على واجهة مفتاح وقيمة صغيرة، فتعمل الشيفرة نفسها على خريطة في الذاكرة في الاختبارات وعلى ذاكرة مؤقتة مشتركة في الإنتاج. يولّد معرّفات غير قابلة للتخمين، ويطبّق انتهاء صلاحية منزلقًا، ولا يحفظ إلا حين يتغير شيء، ويعيد توليد المعرّف عند تسجيل الدخول لمنع [تثبيت الجلسة](https://en.wikipedia.org/wiki/Session_fixation).

```typescript
import { randomBytes } from "node:crypto";

export interface KeyValueStore {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface BasketItem { sku: string; quantity: number; allowSubstitute: boolean }

export interface ShopperSession {
  userId?: string;
  basket: BasketItem[];
  deliverySlot?: { slotId: string; reservedUntil: string };
  coupons: string[];
}

const emptySession = (): ShopperSession => ({ basket: [], coupons: [] });

export class SessionHandle {
  private dirty = false;
  constructor(public id: string, private data: ShopperSession, readonly isNew: boolean) {}

  read(): Readonly<ShopperSession> {
    return this.data;
  }
  update(change: (draft: ShopperSession) => void): void {
    const draft = structuredClone(this.data);
    change(draft);
    this.data = draft;
    this.dirty = true;
  }
  get changed(): boolean { return this.dirty; }
  markChanged(): void { this.dirty = true; }
}

export class SessionManager {
  constructor(
    private readonly store: KeyValueStore,
    private readonly idleTimeoutSeconds = 30 * 60,
  ) {}

  private static newId(): string {
    return randomBytes(32).toString("base64url"); // 256 bits of randomness
  }
  private static key(id: string): string {
    return `session:${id}`;
  }

  async load(id: string | undefined): Promise<SessionHandle> {
    if (id) {
      const raw = await this.store.get(SessionManager.key(id));
      if (raw) return new SessionHandle(id, JSON.parse(raw) as ShopperSession, false);
    }
    return new SessionHandle(SessionManager.newId(), emptySession(), true);
  }

  async save(session: SessionHandle): Promise<void> {
    // Always refresh the TTL so active shoppers are not logged out (sliding expiration).
    await this.store.set(SessionManager.key(session.id), JSON.stringify(session.read()), this.idleTimeoutSeconds);
  }

  async regenerate(session: SessionHandle): Promise<void> {
    const oldId = session.id;
    session.id = SessionManager.newId();
    session.markChanged();
    await this.save(session);
    await this.store.delete(SessionManager.key(oldId));
  }

  async destroy(session: SessionHandle): Promise<void> {
    await this.store.delete(SessionManager.key(session.id));
  }

  cookieFor(session: SessionHandle): string {
    return `sid=${session.id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${this.idleTimeoutSeconds}`;
  }
}
```

تبقى معالجات الطلبات بسيطة: تقرأ الجلسة وتحدّثها كأنها محلية، ويتولى غلاف صغير التحميل والحفظ.

```typescript
type Handler = (request: Request, session: SessionHandle) => Promise<Response>;

function readSid(request: Request): string | undefined {
  const match = /(?:^|;\s*)sid=([^;]+)/.exec(request.headers.get("cookie") ?? "");
  return match?.[1];
}

export function withSession(sessions: SessionManager, handler: Handler) {
  return async (request: Request): Promise<Response> => {
    const session = await sessions.load(readSid(request));
    const response = await handler(request, session);
    await sessions.save(session);
    if (session.isNew || session.changed) {
      const headers = new Headers(response.headers);
      headers.append("set-cookie", sessions.cookieFor(session));
      return new Response(response.body, { status: response.status, headers });
    }
    return response;
  };
}

declare const sessions: SessionManager;
declare function verifyPassword(email: string, password: string): Promise<string | undefined>;

export const addToBasket = withSession(sessions, async (request, session) => {
  const { sku, quantity } = (await request.json()) as { sku: string; quantity: number };
  session.update((s) => {
    const line = s.basket.find((item) => item.sku === sku);
    if (line) line.quantity += quantity;
    else s.basket.push({ sku, quantity, allowSubstitute: true });
  });
  return Response.json({ items: session.read().basket.length });
});

export const logIn = withSession(sessions, async (request, session) => {
  const form = await request.formData();
  const userId = await verifyPassword(String(form.get("email")), String(form.get("password")));
  if (!userId) return new Response("Invalid credentials", { status: 401 });
  await sessions.regenerate(session); // new identifier, same basket
  session.update((s) => { s.userId = userId; });
  return Response.json({ ok: true });
});
```

تنجو السلة من تسجيل الدخول لأن إعادة التوليد تحتفظ بالبيانات ولا تستبدل إلا المعرّف. والمهاجم الذي زرع `sid` معروفًا قبل تسجيل الدخول لا يكسب شيئًا.

## متى تستخدمه

- حين تكون بيانات الجلسة كبيرة جدًا، أو حساسة جدًا، أو محرجة جدًا لإرسالها إلى العميل عند كل طلب.
- حين تريد أبسط نموذج برمجة: الجلسة كائن تقرؤه وتعدّله.
- حين تستطيع تشغيل مخزن جلسات مشترك، أو تقبل الجلسات اللاصقة وضياع الجلسات حين تموت نسخة.
- حين تكون بيانات الجلسة خاصة بمستخدم واحد ولا شيء آخر في النظام يحتاج الاستعلام عنها.
- حين تحتاج إنهاء الجلسات فورًا، مثلًا عند تسجيل الخروج أو بعد إعادة تعيين كلمة المرور، بحذفها من المخزن.

## متى لا تستخدمه

- حين تريد طبقة ويب عديمة الحالة كليًا بلا بنية تحتية للجلسات والحالة صغيرة؛ فاستخدم [حالة الجلسة لدى العميل](../حالة-الجلسة-لدى-العميل/).
- حين يجب أن يرى مستخدمون آخرون أو عمليات المكتب الخلفي البيانات الجارية (وكيل دعم يعرض سلة، أو تقرير عن السلال المهجورة)؛ فاستخدم [حالة الجلسة في قاعدة البيانات](../حالة-الجلسة-في-قاعدة-البيانات/).
- حين يجب أن تنجو البيانات من غياب طويل أو تغيير جهاز. فمخزن جلسات بمهلة خمول ثلاثين دقيقة الموطن الخاطئ لسلة محفوظة.
- مع الجلسات في الذاكرة في بيئة تستبدل النسخ كثيرًا (التوسّع التلقائي، وعمليات النشر المتكررة)، ما لم يكن ضياع الجلسات مقبولًا.
- لعملاء الواجهات البرمجية الذين يصادقون كل طلب برمز وليست لهم محادثة؛ فالجلسة تضيف بحثًا وملف تعريف ارتباط بلا مقابل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يستطيع العميل قراءة الحالة أو العبث بها | تحتاج تخزينًا، وانتهاء صلاحية، وتخطيط سعة على الخادم |
| يمكن أن تكون الحالة كبيرة وغنية دون إبطاء الطلبات | تحتاج الجلسات في الذاكرة توجيهًا لاصقًا وتختفي عند إعادة التشغيل |
| سهلة البرمجة: الجلسة مجرد كائن | يضيف المخزن المشترك قفزة شبكية وتبعية حرجة |
| يمكن إبطال الجلسات فورًا بحذفها | الكتل المتسلسلة معتمة للاستعلامات والتقارير |
| لا يعبر الشبكة إلا معرّف صغير | قد تكتب الطلبات المتزامنة في جلسة واحدة فوق بعضها |

التوتر المحوري بين الراحة والحالة. حالة الجلسة لدى الخادم أريح نمط للبرمجة، ولهذا يأتي بها كل إطار عمل، لكنها تعيد الحالة بهدوء إلى طبقة تريد على الأرجح معاملتها قابلة للرمي. ضع المخزن في ذاكرة العملية فتقايض قابلية التوسّع والمرونة بالسرعة. وضعه في ذاكرة مؤقتة مشتركة فتقايض تبعية وقفزة شبكية بخوادم قابلة للتبادل. وتختار أغلب أنظمة الإنتاج المخزن المشترك، ثم تتأكد أن تعطل المخزن يُضعف الموقع بدلًا من إسقاطه.

## ملاحظات التنفيذ

- **عامل المعرّف اعتمادًا.** ولّده من مصدر آمن تشفيريًا بما لا يقل عن 128 بت من الإنتروبيا، وأرسله عبر HTTPS فقط مع `HttpOnly` و`Secure`، وأعد توليده عند تسجيل الدخول وتغييرات الصلاحيات.
- **أنهِ الصلاحية مرتين.** استخدم مهلة خمول (منزلقة) وعمرًا مطلقًا، حتى لا يمكن إبقاء جلسة مسروقة حية إلى الأبد.
- **أبقِ الجلسات رشيقة.** خزّن المعرّفات وخيارات المستخدم، لا نسخًا مخزنة مؤقتًا من المنتجات أو الأسعار قد تتقادم.
- **تعامل مع التزامن.** يستطيع طلبان متوازيان تحميل الجلسة نفسها ويفوز الحفظ الثاني. فإما أبقِ التحديثات صغيرة وعديمة الأثر عند التكرار، أو اقفل لكل جلسة، أو خزّن الأجزاء كثيرة التغير في مفاتيح منفصلة.
- **أصدِر الشكل المتسلسل بإصدارات.** بعد نشر، يجب أن تظل الجلسات القديمة في المخزن قابلة لفك التسلسل. أضف حقل إصدار أو تسامح مع الخصائص المفقودة.
- **خطط لتعطلات المخزن.** قرّر هل يعني المخزن المفقود «جلسة مجهولة فارغة» أم صفحة خطأ، واختبره.
- **افصل الجلسة عن الهوية حين تستطيع.** للواجهات البرمجية، كثيرًا ما يحل [رمز الوصول](../رمز-الوصول/) محل بحث الجلسة كليًا.

## استخدامات معروفة

- `HttpSession` في Java Servlet API، مع خوادم تطبيقات تقدّم مديري جلسات في الذاكرة، ومنسوخة، ودائمة.
- Spring Session، الذي ينقل بيانات `HttpSession` إلى Redis، أو JDBC، أو Hazelcast فتُشارك عبر النسخ.
- معالجة الجلسات المدمجة في PHP، التي تخزّن بيانات الجلسة المتسلسلة في ملفات افتراضيًا وتدعم معالجات مخصصة.
- إطار الجلسات في Django، بواجهات خلفية لقاعدة البيانات، والذاكرة المؤقتة، والملفات.
- حالة الجلسة في ASP.NET Core، مدعومة بأي تطبيق لـ`IDistributedCache`.
- وسيطة `express-session` في Express، بمخازن قابلة للتوصيل.

## أنماط ذات صلة

- [حالة الجلسة لدى العميل](../حالة-الجلسة-لدى-العميل/): الموضع المعاكس، بالحالة كاملة لدى العميل ولا شيء على الخادم.
- [حالة الجلسة في قاعدة البيانات](../حالة-الجلسة-في-قاعدة-البيانات/): تخزّن بيانات الجلسة سجلاتٍ قابلة للاستعلام في قاعدة بيانات التطبيق بدلًا من كتلة معتمة.
- [الكائن الكبير المتسلسل](../الكائن-الكبير-المتسلسل/): طريقة شائعة لحفظ جلسة خادم في جدول علائقي.
- [رمز الوصول](../رمز-الوصول/): اعتماد يحمله العميل يزيل الحاجة إلى جلسة على جانب الخادم للمصادقة.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): انضباط تحميل وتخزين مشابه حول ذاكرة مؤقتة؛ وكثيرًا ما تكون مخازن الجلسات عنقود الذاكرة المؤقتة نفسه.
- [معمارية عدم المشاركة](../معمارية-عدم-المشاركة/): تتطلب أن تعيش الجلسات في مخزن مشترك أو لدى العميل، لا في ذاكرة عقدة واحدة أبدًا.
- [وحدة العمل](../وحدة-العمل/): إيقاع التحميل، والتغيير، والحفظ إن اتسخ لدى مدير الجلسات يعكسها على نطاق أصغر.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 6، «Session State»، والفصل 17، «Session State Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Server Session State»، فهرس *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/serverSessionState.html>
- OWASP، «Session Management Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- Microsoft، «Session in ASP.NET Core»، توثيق ASP.NET Core. <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/app-state>
- Spring، توثيق مشروع «Spring Session». <https://spring.io/projects/spring-session>
- توثيق Django، «How to use sessions». <https://docs.djangoproject.com/en/stable/topics/http/sessions/>
- دليل PHP، «Session Handling». <https://www.php.net/manual/en/book.session.php>
- توثيق Express، «express-session middleware». <https://expressjs.com/en/resources/middleware/session.html>
