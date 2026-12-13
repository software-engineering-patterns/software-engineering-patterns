---
title: إدارة الأسرار
slug: إدارة-الأسرار
category: security
kind: pattern
summary: أبقِ الاعتمادات، والمفاتيح، والرموز خارج الكود والضبط بتخزينها في خدمة مخصصة، ومضبوطة الوصول، ومدققة تسلّمها لأعباء العمل المفوضة وقت التشغيل وتدوّرها.
aliases:
  - إدارة الأسرار
  - مخزن الأسرار
  - خزنة الأسرار
  - إدارة الاعتمادات
  - Secrets Management
  - Secret Store
  - Secrets Vault
  - Credential Management
tags:
  - credentials
  - configuration
  - key-management
  - operations
related:
  - التهيئة-الخارجية
  - تشفير-المظروف
  - مفتاح-واجهة-برمجة-التطبيقات
  - tls-المتبادل
  - مبدأ-أقل-الامتيازات
  - مسار-التدقيق
  - الحاوية-الجانبية
  - تجزئة-كلمات-المرور-المملّحة
---
# إدارة الأسرار

## ملخص

تعامل إدارة الأسرار الاعتمادات (كلمات مرور قواعد البيانات، ومفاتيح الواجهات البرمجية، ومفاتيح التوقيع، والشهادات) نوعًا متميزًا من البيانات بدورة حياة خاصة. يحمل مخزن أسرار مركزي هذه الاعتمادات مشفرة، ويصادق كل عبء عمل بهوية منصته، ويمنح كلًّا منها الأسرار التي يحتاجها فقط، ويسجل كل وصول، ويدوّر الأسرار أو يولّدها حتى لا يعيش أيٌّ منها طويلًا. ويطلب كود التطبيق سرًا وقت التشغيل بدلًا من إيجاده في ملف.

## أسماء أخرى

مخزن الأسرار (Secret store)، وخزنة الأسرار (secrets vault)، وإدارة الاعتمادات (credential management). وكثيرًا ما تُسمى المنتجات خزائن أو خزائن مفاتيح؛ والنمط مستقل عن أي منتج.

## الغرض

ضمان أن لكل سر موطنًا رسميًا واحدًا، ولا يبلغ إلا أعباء العمل التي تحتاجه، ولا يُكتب أبدًا في الكود المصدري، أو الصور، أو السجلات، ويمكن تدويره دون إصدار، ويترك سجل تدقيق في كل مرة يُقرأ.

## المشكلة

تتصل خدمة المخزون لديك بـPostgreSQL، ومزود دفع، ووسيط رسائل. بدأت كلمة مرور قاعدة البيانات حياتها في `config/production.json`، الموجود في Git. لاحقًا انتقلت إلى متغير بيئة مضبوط في بيان النشر، الموجود أيضًا في Git، مرمّزًا بـbase64. ومفتاح مزود الدفع ملصوق في نظام CI، وملفات `.env` لثلاثة مطورين، وصفحة ويكي بعنوان «prod creds».

يغادر متعاقد. لا أحد يعرف أي الأسرار رأى. ويعني تدوير كلمة مرور قاعدة البيانات تحرير أربعة أماكن، وإعادة نشر ست خدمات بالترتيب الصحيح، والأمل في ألا ينكسر سكربت حاسوب أحد. فلا يدوّرها أحد، وعمر كلمة المرور الآن خمس سنوات. وحين يطبع سجل CI البيئة عرضًا أثناء بناء فاشل، ينكشف المفتاح لكل من يملك وصولًا إلى سجلات البناء، ولا تستطيع معرفة هل استُخدم.

المشكلة الأساسية أن الأسرار عوملت ضبطًا. الضبط معدّ ليُنسخ، ويُصدّر، ويُراجع، ويُقرأ بحرية. وتحتاج الأسرار العكس على كل محور تقريبًا.

## السياق والقوى المؤثرة

- **تتمدد الأسرار.** دون موطن، تتراكم الاعتمادات في المستودعات، والصور، ومتغيرات CI، والمحادثات، والتوثيق. وكل نسخة تسرب ينتظر الحدوث.
- **تشيخ الأسرار الساكنة بشكل سيئ.** يبقى الاعتماد الذي لا يتغير أبدًا صالحًا لكل شخص ونظام رآه يومًا.
- **التدوير محفوف بالمخاطر.** يتطلب تغيير سر تتشاركه عدة خدمات تنسيقًا، فتتجنبه الفرق.
- **الإقلاع لا مفر منه.** يحتاج عبء العمل اعتمادًا أوليًا ما لجلب الأسرار. والحيلة جعل ذلك الاعتماد الأول شيئًا توفره المنصة، لا سرًا ساكنًا آخر.
- **التوفر مهم.** إن كان مخزن الأسرار معطلًا عند البدء، لا يبدأ شيء. وإن خُزّنت الأسرار مؤقتًا، يكون الإلغاء أبطأ.
- **يسأل المدققون من وصل إلى ماذا.** تحتاج اللوائح والاستجابة للحوادث كلتاهما سجلًا لكل قراءة.
- **يحتاج المطورون مسارًا منخفض الاحتكاك.** إن كان المسار الآمن أصعب من لصق كلمة مرور في ملف، فسيلصق الناس.

## الحل

أدخل مخزن أسرار مخصصًا واجعله المصدر الرسمي الوحيد للأسرار. مسؤولياته:

- **التخزين المشفر.** تُشفّر الأسرار في حالة السكون، عادةً بـ[تشفير المظروف](../تشفير-المظروف/) تحت مفتاح جذر محفوظ في وحدة أمن عتادية أو خدمة إدارة مفاتيح سحابية.
- **الوصول القائم على الهوية.** تصادق أعباء العمل بهوية تضمنها المنصة أصلًا (رمز حساب خدمة Kubernetes، أو هوية نسخة سحابية، أو شهادة [TLS المتبادل](../tls-المتبادل/))، لا بكلمة مرور ساكنة.
- **سياسة دقيقة.** لا يجوز لكل هوية قراءة إلا مسارات محددة، باتباع [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/).
- **التدقيق.** تُسجّل كل قراءة، وكتابة، وتغيير سياسة بهوية المستدعي في [مسار التدقيق](../مسار-التدقيق/).
- **دورة الحياة.** للأسرار إصدارات، وانتهاء، وتدوير. وحيث يسمح النظام المستهدف، يولّد المخزن **أسرارًا ديناميكية**: اعتمادات فريدة قصيرة العمر تُنشأ عند الطلب (مثل مستخدم قاعدة بيانات يوجد لساعة واحدة) وتُلغى حين ينتهي عقد الإيجار.

المشاركون **مخزن الأسرار**، و**مزود الهوية** الذي يضمن أعباء العمل، و**السياسة** التي تربط الهويات بمسارات الأسرار، و**المستهلك** (التطبيق أو وكيل في [الحاوية الجانبية](../الحاوية-الجانبية/) يجلب نيابة عنه)، و**الأنظمة المستهدفة** التي يصدر المخزن اعتماداتها أو يدوّرها.

هذا مختلف عن [التهيئة الخارجية](../التهيئة-الخارجية/). تنقل التهيئة الخارجية الإعدادات خارج البناء حتى يعمل أثر واحد في بيئات كثيرة؛ ولا بأس أن تكون تلك الإعدادات مرئية للمشغّلين. وتضيف إدارة الأسرار السرية، والوصول بأقل الامتيازات، والتدقيق، والتدوير. وتستخدم فرق كثيرة الاثنين: يقول الضبط *أي* مسار سر يُقرأ، ويوفر مخزن الأسرار القيمة.

## البنية

```mermaid
sequenceDiagram
    participant App as inventory-service
    participant Platform as Platform identity
    participant Store as Secret store
    participant DB as PostgreSQL
    Platform-->>App: service account token (mounted)
    App->>Store: login with platform token
    Store->>Platform: verify token
    Store-->>App: store token (TTL 1 h)
    App->>Store: read database/creds/inventory-rw
    Store->>DB: CREATE ROLE v-inventory-x7k2 VALID UNTIL +1 h
    Store-->>App: username, password, lease 1 h
    App->>DB: connect with dynamic credentials
    Note over App,Store: before lease expiry: renew, or fetch new credentials and reconnect
    Store->>DB: DROP ROLE when lease ends
```

يبدأ التطبيق بلا شيء سوى رمز الهوية الذي تركّبه له منصته. يبادل ذلك الرمز برمز مخزن قصير العمر، ثم يطلب اعتمادات قاعدة البيانات. وينشئ المخزن دور قاعدة بيانات فريدًا بانتهاء ويعيده مع عقد إيجار. وقبل نفاد عقد الإيجار، يجدده التطبيق أو يدوّر إلى اعتمادات طازجة؛ وحين ينتهي عقد الإيجار، يزيل المخزن الدور. ولا توجد كلمة مرور قاعدة بيانات طويلة العمر في أي مكان.

## مثال

يتحدث عميل TypeScript هذا إلى واجهة HTTP برمجية على طريقة HashiCorp Vault. يسجل الدخول برمز حساب خدمة Kubernetes، ويجلب اعتمادات قاعدة بيانات ديناميكية، ويحدّثها قبل انتهاء عقد الإيجار. ويعيد مجمّع اتصالات بناء نفسه حين تتغير الاعتمادات.

```typescript
import { readFile } from "node:fs/promises";

interface DatabaseCredentials { username: string; password: string }
interface Lease<T> { value: T; leaseId: string; expiresAt: number }

export class SecretStoreClient {
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly address: string,
    private readonly role: string,
    private readonly jwtPath = "/var/run/secrets/kubernetes.io/serviceaccount/token",
  ) {}

  private async login(): Promise<string> {
    if (this.token && this.token.expiresAt - Date.now() > 60_000) return this.token.value;
    const jwt = (await readFile(this.jwtPath, "utf8")).trim();
    const body = await this.call<{ auth: { client_token: string; lease_duration: number } }>(
      "POST", "/v1/auth/kubernetes/login", { role: this.role, jwt }, null,
    );
    this.token = {
      value: body.auth.client_token,
      expiresAt: Date.now() + body.auth.lease_duration * 1000,
    };
    return this.token.value;
  }

  async databaseCredentials(dbRole: string): Promise<Lease<DatabaseCredentials>> {
    const token = await this.login();
    const body = await this.call<{
      lease_id: string;
      lease_duration: number;
      data: DatabaseCredentials;
    }>("GET", `/v1/database/creds/${encodeURIComponent(dbRole)}`, undefined, token);
    return {
      value: { username: body.data.username, password: body.data.password },
      leaseId: body.lease_id,
      expiresAt: Date.now() + body.lease_duration * 1000,
    };
  }

  private async call<T>(method: string, path: string, json: unknown, token: string | null): Promise<T> {
    const response = await fetch(`${this.address}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { "x-vault-token": token } : {}),
      },
      body: json === undefined ? undefined : JSON.stringify(json),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`secret store ${method} ${path} failed: ${response.status}`);
    return (await response.json()) as T;
  }
}
```

يحتفظ المحدِّث بعقد إيجار حالي، ويجلب اعتمادات جديدة عند ثلثي عمر عقد الإيجار، ويخبر المجمّع بالتبديل. وتُعاد محاولة الإخفاقات ما دامت الاعتمادات القديمة صالحة، فلا يُسقط انقطاع قصير للمخزن الخدمة.

```typescript
interface Pool { end(): Promise<void> }
declare function createPool(credentials: DatabaseCredentials): Pool;

export class RotatingDatabase {
  private pool: Pool | null = null;
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly secrets: SecretStoreClient, private readonly dbRole: string) {}

  async start(): Promise<void> {
    await this.refresh();
  }

  current(): Pool {
    if (!this.pool) throw new Error("database not started");
    return this.pool;
  }

  private async refresh(): Promise<void> {
    try {
      const lease = await this.secrets.databaseCredentials(this.dbRole);
      const previous = this.pool;
      this.pool = createPool(lease.value);
      previous?.end().catch(() => {}); // drain old connections; the old role expires on its own
      this.schedule(((lease.expiresAt - Date.now()) * 2) / 3);
    } catch (error) {
      console.error(JSON.stringify({ event: "secrets.refresh_failed", message: String(error) }));
      if (!this.pool) throw error; // cannot start without credentials
      this.schedule(15_000);       // keep using current credentials and retry soon
    }
  }

  private schedule(delayMs: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.refresh(), Math.max(1_000, delayMs));
    this.timer.unref();
  }
}

// Usage at startup: the only input is non-secret configuration.
const secrets = new SecretStoreClient(process.env.SECRET_STORE_ADDR!, "inventory-service");
const database = new RotatingDatabase(secrets, "inventory-rw");
await database.start();
```

لاحظ ما هو غائب: لا كلمة مرور في متغير بيئة، ولا كلمة مرور في ملف، ولا شيء للتدوير يدويًا. والأشياء الوحيدة في الضبط عنوان المخزن وأسماء الأدوار، وإيداعها آمن.

## متى تستخدمه

- لأي نظام إنتاج يحمل اعتمادات لقواعد بيانات، أو واجهات برمجية لأطراف ثالثة، أو مفاتيح توقيع، أو شهادات.
- حين تتشارك عدة خدمات، أو فرق، أو بيئات بنية تحتية وتحتاج فصل من يستطيع قراءة أي الأسرار.
- حين يتطلب الامتثال (PCI DSS، وSOC 2، وISO 27001، وHIPAA) التحكم في الوصول، والتدقيق، وتدوير الاعتمادات.
- حين تريد اعتمادات قصيرة العمر أو ديناميكية، حتى تنتهي القيمة المسربة من تلقاء نفسها.
- حين يجب أن تستطيع الاستجابة للحوادث الإجابة عن «أي أعباء العمل قرأت هذا السر، ومتى؟»

## متى لا تستخدمه

- للضبط غير الحساس مثل أعلام الميزات، والمهلات، وعناوين الخدمات. أبقها في [التهيئة الخارجية](../التهيئة-الخارجية/) حيث يسهل قراءتها ومراجعتها.
- لتخزين كلمات مرور المستخدمين التي تحتاج التحقق منها فقط. ينبغي تجزئتها بـ[تجزئة كلمات المرور المملّحة](../تجزئة-كلمات-المرور-المملّحة/)، لا تخزينها بشكل قابل للاسترجاع أبدًا.
- لتشفير البيانات بالجملة. خزّن المفاتيح، لا التيرابايتات؛ شفّر البيانات بـ[تشفير المظروف](../تشفير-المظروف/) ولا تحفظ في الخدمة المُدارة إلا مفتاح تشفير المفاتيح.
- لنموذج أولي لمطور واحد بلا بيانات حقيقية، حيث ملف محلي غير متتبع متناسب. خطط للانتقال قبل وصول أول اعتماد حقيقي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| موطن رسمي مشفر واحد لكل سر | يصبح المخزن بنية تحتية حرجة؛ وقد يحجب انقطاعه عمليات النشر والبدء |
| وصول قائم على الهوية بأقل الامتيازات لكل عبء عمل | يتطلب إقلاع الهوية والسياسات عمل منصة حقيقيًا |
| مسار تدقيق كامل للقراءات والتغييرات | تحتاج التطبيقات كودًا أو حاوية جانبية لجلب الأسرار وتحديثها |
| يقلّص التدوير والأسرار الديناميكية العمر المفيد للتسرب | تضيف الاعتمادات الديناميكية تقلبًا على الأنظمة المستهدفة (أدوار قاعدة بيانات قصيرة العمر كثيرة) |
| يزيل الأسرار من المستودعات، والصور، وسجلات CI | يؤخر التخزين المؤقت للمرونة الإلغاء؛ وعدم التخزين المؤقت يربطك بإحكام بتوفر المخزن |

التوتر المحوري بين التحكم والتوفر. كلما مركزت الأسرار بإحكام أكبر، وقصّرت أعمارها، اعتمدت أنظمتك أكثر على أن يكون مخزن الأسرار قابلًا للبلوغ لحظة حاجتها إليه. احسم ذلك بتشغيل المخزن بتوفر عالٍ، وتخزين الأسرار مؤقتًا في الذاكرة لا أطول من عقد إيجارها، والتجديد قبل الانتهاء بوقت كافٍ، والتأكد أن خدمة عاملة تستمر في العمل عبر انقطاع قصير للمخزن، كما يفعل المحدِّث أعلاه.

## ملاحظات التنفيذ

- **ابدأ بالاكتشاف.** امسح المستودعات وتاريخها بحثًا عن أسرار قائمة (أدوات مثل gitleaks أو مسح الأسرار في المنصة). ودوّر أي شيء يُعثر عليه، لأن حذفه من آخر إيداع لا يزيله من التاريخ.
- **تجنب متغيرات البيئة للأسرار حيث تستطيع.** تتسرب إلى تفريغات الانهيار، والعمليات الفرعية، ونقاط نهاية التصحيح. وفضّل الجلب في الذاكرة، أو ملفات على وحدة تخزين مدعومة بالذاكرة بصلاحيات مشددة.
- **فضّل الديناميكي على الساكن، والقصير على الطويل.** حيث يدعم النظام المستهدف ذلك، ولّد اعتمادات لكل عبء عمل بعقود إيجار. وحيث لا يدعم، أتمت التدوير بإصدارين صالحين متداخلين.
- **اعرف ما هي أسرار Kubernetes.** إنها كائنات مرمّزة بـbase64، غير مشفرة افتراضيًا. فعّل التشفير في حالة السكون لـetcd، وقيّد RBAC، أو زامن من مخزن خارجي بأدوات مثل External Secrets Operator.
- **أحكم إغلاق مسار كسر الزجاج.** ينبغي تقسيم رموز الجذر ومفاتيح فك الختم بين عدة أشخاص ولا تُستخدم إلا في طوارئ مدققة.
- **أبقِ الأسرار خارج السجلات.** غلّف قيم الأسرار في نوع تعيد دالتا `toString` و`toJSON` فيه عنصرًا نائبًا، فلا يطبع التسجيل العرضي شيئًا مفيدًا.
- **خطط لتعطل المخزن.** قرّر صراحة كم من الوقت يجوز لخدمة العمل على اعتمادات مخزنة مؤقتًا، واختبر ذلك المسار.

## استخدامات معروفة

- يوفر HashiCorp Vault (وتفرعه OpenBao) أسرار KV، واعتمادات قواعد البيانات والسحابة الديناميكية، وإصدار PKI، وخدمة تشفير عابرة.
- تخزن خدمة AWS Secrets Manager الأسرار بتدوير تلقائي عبر دوال Lambda، بجانب AWS Systems Manager Parameter Store للحالات الأبسط.
- توفر Azure Key Vault وGoogle Cloud Secret Manager تخزين أسرار مُدارًا مربوطًا بأنظمة الهوية في منصتيهما.
- تركّب أسرار Kubernetes، مع التشفير في حالة السكون ومشغّل Secrets Store CSI Driver، الأسرار من مخازن خارجية في الحاويات.
- يقدم CyberArk Conjur وDoppler إدارة أسرار تركز على التطبيقات وسير عمل المطورين.

## أنماط ذات صلة

- [التهيئة الخارجية](../التهيئة-الخارجية/): تنقل الإعدادات غير السرية خارج البناء؛ وتضيف إدارة الأسرار السرية، والتدقيق، والتدوير.
- [تشفير المظروف](../تشفير-المظروف/): كيف تشفّر مخازن الأسرار محتوياتها، وكيف تشفّر التطبيقات البيانات بمفاتيح يحميها المخزن.
- [مفتاح واجهة برمجة التطبيقات](../مفتاح-واجهة-برمجة-التطبيقات/): من أشيع الأسرار التي يجب أن يخزنها العملاء ويدوّروها.
- [TLS المتبادل](../tls-المتبادل/): هوية أعباء عمل تستطيع المصادقة لدى المخزن، وشهادات يستطيع المخزن إصدارها.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): يقود السياسات لكل عبء عمل على مسارات الأسرار.
- [مسار التدقيق](../مسار-التدقيق/): يسجل كل وصول إلى سر للامتثال والاستجابة للحوادث.
- [الحاوية الجانبية](../الحاوية-الجانبية/): وكيل بجانب التطبيق يجلب الأسرار ويجددها فلا يقرأ الكود إلا ملفًا.
- [تجزئة كلمات المرور المملّحة](../تجزئة-كلمات-المرور-المملّحة/): لكلمات مرور المستخدمين، التي ينبغي التحقق منها، لا تخزينها أسرارًا قابلة للاسترجاع.

## المراجع وقراءات إضافية

- OWASP Cheat Sheet Series، «Secrets Management Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html>
- OWASP Cheat Sheet Series، «Key Management Cheat Sheet». <https://cheatsheetseries.owasp.org/cheatsheets/Key_Management_Cheat_Sheet.html>
- Elaine Barker، *Recommendation for Key Management: Part 1, General*، NIST SP 800-57 Part 1 المراجعة 5، 2020. <https://doi.org/10.6028/NIST.SP.800-57pt1r5>
- MITRE، «CWE-798: Use of Hard-coded Credentials». <https://cwe.mitre.org/data/definitions/798.html>
- Adam Wiggins، «The Twelve-Factor App: III. Config». <https://12factor.net/config>
- HashiCorp، «Database secrets engine»، توثيق Vault. <https://developer.hashicorp.com/vault/docs/secrets/databases>
- Amazon Web Services، «What is AWS Secrets Manager?». <https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html>
- Microsoft، «About Azure Key Vault»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/key-vault/general/overview>
- توثيق Kubernetes، «Secrets». <https://kubernetes.io/docs/concepts/configuration/secret/>
- توثيق External Secrets Operator. <https://external-secrets.io/latest/>
