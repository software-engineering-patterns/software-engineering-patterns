---
title: مفتاح واجهة برمجة التطبيقات
slug: مفتاح-واجهة-برمجة-التطبيقات
category: security
kind: pattern
summary: أعطِ كل برنامج مستدعٍ سرًا عشوائيًا طويلًا يحدده عند كل طلب، وخزّن تجزئته فقط، وألحق النطاقات، والانتهاء، والإلغاء بتلك الهوية.
aliases:
  - مفتاح واجهة برمجة التطبيقات
  - مفتاح التطبيق
  - مفتاح الاشتراك
  - مفتاح المطور
  - API Key
  - Application Key
  - Subscription Key
  - Developer Key
tags:
  - authentication
  - api-security
  - credentials
related:
  - رمز-الوصول
  - التفويض-المفوَّض
  - tls-المتبادل
  - إدارة-الأسرار
  - تحديد-المعدل
  - بوابة-واجهة-برمجة-التطبيقات
  - تجزئة-كلمات-المرور-المملّحة
  - مبدأ-أقل-الامتيازات
---
# مفتاح واجهة برمجة التطبيقات

## ملخص

مفتاح واجهة برمجة التطبيقات سلسلة طويلة، وعشوائية، ومعتمة يرسلها برنامج مع كل طلب حتى يعرف الخادم أي عميل يستدعي. لا يخزن الخادم إلا تجزئة المفتاح، ويبحث عن العميل الذي يملكه، ويطبق نطاقات ذلك العميل، وحصصه، وانتهاءه. إن أُحسن، فهو أبسط اعتماد لا يزال آمنًا لاستدعاءات خادم إلى خادم؛ وإن أُهمل، فهو كلمة مرور لا تنتهي أبدًا وتُلصق في كل مستودع.

## أسماء أخرى

مفتاح التطبيق (Application key)، ومفتاح الاشتراك (subscription key، في Azure API Management)، ومفتاح المطور، والمفتاح السري. وكثيرًا ما يقسمها البائعون إلى مفاتيح «قابلة للنشر» تحدد فقط، ومفاتيح «سرية» تصادق.

## الغرض

تحديد تطبيق مستدعٍ (لا شخص) ومصادقته باعتماد سهل الاستخدام من أي عميل HTTP، ورخيص التحقق، وتستطيع حصره، وقياسه، وتدويره، وإلغاءه باستقلال لكل عميل.

## المشكلة

لنفترض أنك تشغّل منصة إدارة طلبات ويريد تجارك سحب الطلبات إلى أنظمة مستودعاتهم بسكربت ليلي. يعمل السكربت دون رقابة على خادم، فلا أحد هناك لكتابة كلمة مرور أو الموافقة على مطالبة تسجيل دخول. ويريد مطور التاجر شيئًا يستطيع وضعه في متغير بيئة وإرساله في ترويسة بـ`curl`.

تبدو النسخة الأولى عادةً هكذا: رمز مشترك واحد في ملف ضبط، يُقارن بـ`===`، يمنح الوصول إلى كل شيء. وسرعان ما يكون لديك أربعون تاجرًا، أحدهم أودع الرمز في مستودع عام، ولا تستطيع معرفة أي تاجر قدّم مليوني الطلب التي أبطأت قاعدة البيانات الثلاثاء الماضي، وإلغاء الرمز المسرب سيكسر كل تكامل آخر. ولا تستطيع أيضًا ترك تاجر يعطي بائع تحليلاته وصولًا للقراءة فقط دون تسليم وصول كتابة كامل.

ما تحتاجه اعتماد منفصل لكل عميل ولكل غرض، يستطيع الخادم التعرف عليه بسرعة، ونسبته في السجلات، وتقييده بعمليات معينة، وحد حجمه، وقتله وحده دون مس أي أحد آخر.

## السياق والقوى المؤثرة

- **المستدعون برامج.** لا متصفح، ولا مستخدم حاضر، ولا فرصة لتسجيل دخول تفاعلي أو عامل ثانٍ.
- **تدفع البساطة التبني.** ترويسة بسلسلة تعمل من كل لغة، وصدفة، وأداة بلا كود. وأي شيء أثقل يرفع كلفة التكامل معك.
- **تتسرب المفاتيح.** تنتهي في التحكم في المصدر، وسجلات CI، ولقطات الشاشة، وتذاكر الدعم، وحزم تطبيقات الجوال. ويجب أن تفترض أن بعضها سينكشف وتخطط لإلغاء سريع وموجه.
- **التحقق على المسار الساخن.** يفحص كل طلب المفتاح، فيجب أن يكون الفحص رخيصًا وألا يصبح عرّاف توقيت.
- **تتسرب محتويات قاعدة البيانات أيضًا.** إن سُرّب جدول مفاتيحك، يجب ألا يسلّم المهاجم اعتمادات عاملة.
- **النسبة مهمة.** تحتاج الحصص، والفوترة، ومعالجة الإساءة، والتدقيق كلها معرفة أي عميل قدّم استدعاءً.
- **المفتاح اعتماد حامل.** من يحمله يستطيع استخدامه. ولا شيء في المفتاح يثبت أن المرسل مالكه الشرعي.

## الحل

أصدر لكل عميل مفتاحًا أو أكثر مولّدًا من [مولد أعداد عشوائية آمن تشفيريًا](https://en.wikipedia.org/wiki/Cryptographically_secure_pseudorandom_number_generator)، بعشوائية 128 بتًا على الأقل (ويُفضل 256). أرِ العميل المفتاح الكامل مرة واحدة بالضبط، عند الإنشاء، ولا تخزن إلا تجزئة جزئه السري. وأعطِ كل مفتاح معرّفًا عامًا، مدمجًا في المفتاح نفسه، حتى تجد السجل الصحيح ببحث مفهرس ثم تقارن التجزئات بزمن ثابت.

ألحق كل ما يهمك بسجل المفتاح: المستأجر المالك، واسمًا مقروءًا للبشر («مزامنة المستودع، الإنتاج»)، وقائمة نطاقات، وتاريخ انتهاء، وطابع إلغاء، وطابع آخر استخدام. ويرسل العملاء المفتاح عبر TLS في ترويسة، لا في عنوان URL أبدًا، لأن عناوين URL تنتهي في سجلات الوكلاء، وتاريخ المتصفح، وترويسات المُحيل.

المشاركون:

- **تطبيق العميل**: يحمل المفتاح في مخزن أسراره الخاص ويرسله مع كل طلب.
- **مُصدر المفاتيح**: وحدة تحكم ذاتية الخدمة أو واجهة برمجية إدارية تنشئ المفاتيح، وتسردها، وتدوّرها، وتلغيها.
- **مخزن المفاتيح**: جدول سجلات المفاتيح، يحمل التجزئات، لا النص الصريح أبدًا.
- **المتحقق**: وسيط (أو [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/)) يحلل المفتاح، ويجد السجل، ويفحص التجزئة، والانتهاء، والإلغاء، ويلحق هوية العميل بالطلب.
- **فحوص السياسات**: فحوص النطاقات للتفويض وطبقة [تحديد المعدل](../تحديد-المعدل/) مفتاحها العميل.

لأن مفاتيح الواجهات البرمجية قيم عشوائية عالية العشوائية لا كلمات مرور يختارها البشر، تكفي تجزئة سريعة واحدة مثل SHA-256 لحمايتها في حالة السكون. توجد الدوال البطيئة المملّحة الموصوفة في [تجزئة كلمات المرور المملّحة](../تجزئة-كلمات-المرور-المملّحة/) لمقاومة تخمين الأسرار منخفضة العشوائية؛ والسر العشوائي من 256 بتًا لا يمكن تخمينه، فلن تفعل الكلفة الإضافية سوى إبطاء كل طلب.

## البنية

```mermaid
sequenceDiagram
    participant Admin as Merchant developer
    participant Issuer as Key issuer
    participant Store as Key store
    participant Client as Client application
    participant API as API verifier
    Admin->>Issuer: create key (name, scopes, expiry)
    Issuer->>Store: insert id, SHA-256(secret), scopes
    Issuer-->>Admin: full key, shown once
    Admin->>Client: put key in secret store
    Client->>API: GET /orders, Authorization: Bearer prefix_id_secret
    API->>Store: find record by id
    API->>API: constant-time compare hashes, check expiry, revocation, scope
    API-->>Client: 200 orders, or 401 / 403
```

ينشئ المطور مفتاحًا عبر المُصدر، الذي لا يحفظ إلا التجزئة ويعيد النص الصريح مرة واحدة. ويحتفظ العميل بالمفتاح في مخزن أسراره الخاص ويقدمه مع كل استدعاء. ويستخدم المتحقق المعرّف المدمج لجلب سجل واحد، ويقارن تجزئة السر المقدم بالتجزئة المخزنة، ثم يفحص دورة الحياة والنطاق قبل أن يبلغ الطلب منطق العمل.

## مثال

تصدر الخدمة أدناه مفاتيح بالصيغة `shop_live_<id>_<secret>`. تجعل البادئة المفاتيح المسربة سهلة التعرف لماسحات الأسرار، ويتيح المعرّف بحثًا مفهرسًا، والسر 32 بايتًا عشوائية.

```typescript
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export type Scope = "orders:read" | "orders:write" | "inventory:read";

export interface ApiKeyRecord {
  id: string;
  tenantId: string;
  name: string;
  secretHash: Buffer;
  scopes: readonly Scope[];
  createdAt: Date;
  expiresAt: Date | null;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
}

export interface ApiKeyRepository {
  insert(record: ApiKeyRecord): Promise<void>;
  findById(id: string): Promise<ApiKeyRecord | undefined>;
  touch(id: string, at: Date): Promise<void>;
  revoke(id: string, at: Date): Promise<void>;
}

const KEY_PATTERN = /^shop_live_(?<id>[0-9a-f]{16})_(?<secret>[A-Za-z0-9_-]{43})$/;
const DAY_MS = 86_400_000;

const sha256 = (value: string): Buffer => createHash("sha256").update(value, "utf8").digest();

export class ApiKeyService {
  constructor(
    private readonly repo: ApiKeyRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async issue(tenantId: string, name: string, scopes: readonly Scope[], ttlDays = 365) {
    const id = randomBytes(8).toString("hex");
    const secret = randomBytes(32).toString("base64url"); // 43 characters
    const createdAt = this.now();
    await this.repo.insert({
      id,
      tenantId,
      name,
      secretHash: sha256(secret),
      scopes,
      createdAt,
      expiresAt: new Date(createdAt.getTime() + ttlDays * DAY_MS),
      revokedAt: null,
      lastUsedAt: null,
    });
    // The only time the plaintext exists on the server side.
    return { id, key: `shop_live_${id}_${secret}` };
  }

  async authenticate(presented: string): Promise<ApiKeyRecord | null> {
    const groups = KEY_PATTERN.exec(presented)?.groups;
    if (!groups?.id || !groups.secret) return null;

    const record = await this.repo.findById(groups.id);
    if (!record) return null;
    if (!timingSafeEqual(record.secretHash, sha256(groups.secret))) return null;

    const now = this.now();
    if (record.revokedAt) return null;
    if (record.expiresAt && record.expiresAt <= now) return null;

    this.repo.touch(record.id, now).catch(() => {}); // best effort, off the hot path
    return record;
  }

  async rotate(old: ApiKeyRecord): Promise<{ id: string; key: string }> {
    // Issue a replacement with the same scopes; the old key stays valid until revoked.
    return this.issue(old.tenantId, `${old.name} (rotated)`, old.scopes);
  }

  revoke(id: string): Promise<void> {
    return this.repo.revoke(id, this.now());
  }
}
```

إليك المتحقق في معالج HTTP عادي في Node.js. يقبل المفتاح في ترويسة `Authorization`، ويميّز «من أنت؟» (401) عن «لا يجوز لك فعل ذلك» (403)، ويسلّم هوية المستأجر إلى محدِّد المعدل ومنطق العمل.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

declare const apiKeys: ApiKeyService;
declare const rateLimiter: { tryAcquire(clientId: string): boolean };
declare function listOrders(tenantId: string): Promise<unknown[]>;

function presentedKey(req: IncomingMessage): string | null {
  const header = req.headers.authorization;
  return header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : null;
}

async function requireKey(req: IncomingMessage, res: ServerResponse, scope: Scope) {
  const key = presentedKey(req);
  const record = key ? await apiKeys.authenticate(key) : null;
  if (!record) {
    res.writeHead(401, { "www-authenticate": 'Bearer realm="orders-api"' }).end();
    return null;
  }
  if (!record.scopes.includes(scope)) {
    res.writeHead(403, { "content-type": "application/json" })
      .end(JSON.stringify({ error: "insufficient_scope", required: scope }));
    return null;
  }
  if (!rateLimiter.tryAcquire(record.id)) {
    res.writeHead(429, { "retry-after": "1" }).end();
    return null;
  }
  return record;
}

createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/v1/orders") {
    const client = await requireKey(req, res, "orders:read");
    if (!client) return;
    const orders = await listOrders(client.tenantId);
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(orders));
    return;
  }
  res.writeHead(404).end();
}).listen(8080);
```

بضعة تفاصيل تحمل الأمن. تستخدم مقارنة التجزئة `timingSafeEqual` فلا يكشف زمن الاستجابة كم بايتًا تطابق ([هجوم توقيت](https://en.wikipedia.org/wiki/Timing_attack)). والمخزنان كلاهما خلاصتا SHA-256، فهما دائمًا متساويا الطول، وهذا ما تتطلبه `timingSafeEqual`. ومفتاح محدِّد المعدل معرّف المفتاح، ما يجعل الحصص لكل عميل لا لكل عنوان IP. والتدوير خطوتان: أصدر المفتاح الجديد، ودع العميل ينشره، ثم ألغِ القديم بمجرد أن يتوقف طابع آخر استخدامه عن التحرك.

## متى تستخدمه

- لتكاملات خادم إلى خادم حيث يشغّل شريك أو عميل كودًا غير مراقب على واجهتك البرمجية.
- للواجهات البرمجية العامة حيث تحتاج نسبة الاستخدام للحصص، والفوترة، والتحليلات، ومعالجة الإساءة.
- للأدوات والسكربتات الداخلية التي تحتاج اعتمادًا بسيطًا قابلًا للإلغاء بنطاقات ضيقة.
- معرّفَ عميل لنقاط النهاية المجهولة منخفضة الخطر (مفتاح قابل للنشر لعنصر خرائط)، حيث يقيس الاستخدام ويُقيّد بالمُحيل أو التطبيق، دون ادعاء سرية.
- حين يتفاوت مستهلكوك كثيرًا في التمرس ويكون الاعتماد القائم على الترويسة الخيار الوحيد الذي يستطيعون كلهم تبنيه.

## متى لا تستخدمه

- للتصرف نيابة عن مستخدم نهائي. استخدم [التفويض المفوَّض](../التفويض-المفوَّض/) (مثل OAuth 2.0) حتى يوافق المستخدم ويحمل [رمز الوصول](../رمز-الوصول/) الناتج هويته وينتهي بسرعة.
- داخل JavaScript المتصفح أو تطبيقات الجوال لأي شيء حساس. يمكن استخراج أي شيء يُشحن إلى جهاز، فالمفتاح «السري» هناك عام.
- لحركة خدمة إلى خدمة عالية الضمان داخل منصتك، حيث يعطيك [TLS المتبادل](../tls-المتبادل/) أو رموز أعباء العمل قصيرة العمر إثبات حيازة وتدويرًا تلقائيًا.
- حين تتطلب اللوائح أو نموذج تهديداتك إثبات أن المرسل يحمل مفتاحًا خاصًا. فمفتاح الحامل لا يثبت إلا أن للمرسل نسخة من السلسلة.
- ضابطًا وحيدًا على واجهة برمجية للكتابة عالية القيمة. اجمع المفاتيح مع النطاقات، أو قوائم سماح IP، أو توقيع الطلبات، أو انتقل إلى اعتمادات أقوى.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تافه الاستخدام للعملاء من أي لغة أو أداة | اعتماد حامل: يعمل المفتاح المسرب لأي أحد حتى يُلغى |
| رخيص التحقق: بحث مفهرس واحد وتجزئة واحدة | طويل العمر افتراضيًا، فنوافذ الانكشاف طويلة |
| نسبة لكل عميل للحصص، والفوترة، والتدقيق | يحدد تطبيقًا لا مستخدمًا، فلا موافقة لكل مستخدم |
| إلغاء وحصر مستقلان لكل مفتاح | يعتمد التدوير على إعادة نشر العملاء، وكثيرون لا يفعلون أبدًا |
| تعني التجزئة في حالة السكون أن جدولًا مسروقًا لا يعطي مفاتيح قابلة للاستخدام | سهل سوء الاستخدام (مفاتيح في عناوين URL، وفي كود الواجهة الأمامية، وفي السجلات) |

التوتر المحوري بين الراحة والانكشاف. الخاصية التي تجعل مفاتيح الواجهات البرمجية شائعة (سلسلة ساكنة تعمل في أي مكان) هي نفسها التي تجعلها خطرة، لأن السلسلة الساكنة يمكن نسخها إلى أي مكان. وتدير التوتر بجعل التسربات قابلة للنجاة: نطاقات ضيقة، وتواريخ انتهاء، وبادئات قابلة للتعرف للمسح، وتتبع آخر استخدام لترى المفاتيح الميتة، وإلغاء بنقرة واحدة. وحين ترتفع المخاطر فوق ما تغطيه التسربات القابلة للنجاة، ارتقِ إلى رموز قصيرة العمر أو [TLS المتبادل](../tls-المتبادل/).

## ملاحظات التنفيذ

- **ضع بادئة لمفاتيحك.** تتيح بادئة مميزة مثل `shop_live_` لك، ولعملائك، ولماسحات أسرار منصات استضافة المصدر رصد المفاتيح المسربة. وتمنع البادئات المنفصلة لبيئتي الاختبار والإنتاج مفاتيح الاختبار من العمل في الإنتاج.
- **لا تسجّل المفتاح الكامل أبدًا.** سجّل المعرّف فقط. وأضف حجبًا لنمط المفتاح في خط أنابيب التسجيل احتياطًا.
- **افصل التحديد عن السرية.** إن وجب دمج مفتاح في تطبيق عميل، فعامله عامًا، وقيّده بالمُحيل، أو معرّف الحزمة، أو الواجهة البرمجية، وافرض الحصص. وأبقِ المفاتيح السرية على الخوادم.
- **أعد 401 و403 بشكل صحيح.** تحصل المفاتيح المفقودة أو غير الصالحة على 401؛ وتحصل المفاتيح الصالحة التي تفتقر إلى نطاق على 403. ولا تكشف هل معرّف معين موجود.
- **خطط للتدوير تداخلًا.** اسمح بمفتاحين نشطين على الأقل لكل عميل حتى يتحول دون توقف.
- **فكّر في توقيع الطلبات.** لضمان أعلى، أبقِ السر خارج السلك كليًا ودع العملاء يوقعون كل طلب بـ[HMAC](https://en.wikipedia.org/wiki/HMAC) على الطريقة، والمسار، والطابع الزمني، وتجزئة الجسم. وAWS Signature Version 4 مثال معروف.
- **خزّن نتائج التحقق مؤقتًا لفترة قصيرة.** تبقي ذاكرة مؤقتة قصيرة في الذاكرة لعمليات البحث الحديثة قاعدة البيانات خارج المسار الساخن، لكن أبقِ زمن الصلاحية قصيرًا حتى يسري الإلغاء بسرعة.
- **خزّن المفاتيح كأي سر آخر على جانب العميل.** أوصِ مستهلكيك بـ[إدارة الأسرار](../إدارة-الأسرار/)، لا بملفات `.env` مودعة في Git.

## استخدامات معروفة

- تصدر Stripe مفاتيح سرية وقابلة للنشر ببادئات على نمط `sk_live_` و`pk_live_`، إضافة إلى مفاتيح مقيدة بصلاحيات محدودة.
- تدعم Google Cloud مفاتيح واجهات برمجية بقيود التطبيق والواجهة البرمجية، وتوصي باعتمادات أخرى لأي شيء يتطلب هوية مستخدم.
- تستخدم خدمة Azure API Management مفاتيح اشتراك، تُرسل في ترويسة، لتحديد المستهلكين وتطبيق المنتجات والحصص.
- تستخدم خدمة Amazon API Gateway مفاتيح واجهات برمجية مع خطط استخدام للتقنين والحصص، وينصح توثيقها بعدم الاعتماد عليها وحدها للتفويض.
- تبنّت GitHub صيغ رموز ذات بادئات (مثل `ghp_`) حتى يمكن اكتشاف الرموز المسربة بمسح الأسرار.

## أنماط ذات صلة

- [رمز الوصول](../رمز-الوصول/): اعتماد قصير العمر، مربوط كثيرًا بمستخدم، يصدره خادم تفويض؛ فضّله حين يكون مستخدم معنيًا.
- [التفويض المفوَّض](../التفويض-المفوَّض/): التدفق على طريقة OAuth للتصرف نيابة عن مستخدم، الذي لا تستطيع مفاتيح الواجهات البرمجية التعبير عنه.
- [TLS المتبادل](../tls-المتبادل/): يصادق المستدعي بشهادة ومفتاح خاص، معطيًا إثبات حيازة يفتقر إليه مفتاح الحامل.
- [تجزئة كلمات المرور المملّحة](../تجزئة-كلمات-المرور-المملّحة/): التخزين الصحيح للأسرار التي يختارها البشر؛ ولا تحتاج مفاتيح الواجهات البرمجية العشوائية إلا تجزئة سريعة.
- [إدارة الأسرار](../إدارة-الأسرار/): حيث ينبغي أن يحتفظ العملاء بمفاتيحهم، وكيف يدوّرونها.
- [تحديد المعدل](../تحديد-المعدل/): مفتاحه هوية مفتاح الواجهة البرمجية لفرض حصص لكل عميل.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): مكان شائع للتحقق من المفاتيح مرة لخدمات خلفية كثيرة.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): سبب وجوب أن يحمل كل مفتاح أضيق النطاقات التي تعمل.

## المراجع وقراءات إضافية

- OWASP، «OWASP Top 10 API Security Risks, 2023». <https://owasp.org/API-Security/editions/2023/en/0x11-t10/>
- OWASP، «API2:2023 Broken Authentication». <https://owasp.org/API-Security/editions/2023/en/0xa2-broken-authentication/>
- OWASP Cheat Sheet Series، «REST Security Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html>
- Google Cloud، «Best practices for managing API keys». <https://cloud.google.com/docs/authentication/api-keys-best-practices>
- Microsoft، «Subscriptions in Azure API Management»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/api-management/api-management-subscriptions>
- Amazon Web Services، «Usage plans and API keys for REST APIs in API Gateway». <https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-api-usage-plans.html>
- Stripe، توثيق «API keys». <https://docs.stripe.com/keys>
- GitHub Engineering، «Behind GitHub's new authentication token formats»، 2021. <https://github.blog/engineering/platform-security/behind-githubs-new-authentication-token-formats/>
- M. Jones وD. Hardt، «The OAuth 2.0 Authorization Framework: Bearer Token Usage»، RFC 6750، IETF، 2012. <https://www.rfc-editor.org/rfc/rfc6750>
- ويكيبيديا، «API key». <https://en.wikipedia.org/wiki/API_key>
