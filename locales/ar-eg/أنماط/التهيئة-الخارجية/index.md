---
title: التهيئة الخارجية
slug: التهيئة-الخارجية
category: cloud
kind: pattern
summary: أبقِ الإعدادات التي تتغير بين البيئات أو أثناء التشغيل خارج الأداة القابلة للنشر، واجعل التطبيق يقرؤها من بيئته أو من مخزن تهيئة.
aliases:
  - التهيئة الخارجية
  - مخزن التهيئة الخارجي
  - خادم التهيئة
  - التهيئة المركزية
  - Externalized Configuration
  - External Configuration Store
  - Configuration server
  - Centralized configuration
tags:
  - configuration
  - deployment
  - microservices
  - operations
related:
  - تطبيق-العوامل-الاثني-عشر
  - إدارة-الأسرار
  - مفتاح-الميزة
  - ابنِ-مرة-انشر-مرات
  - الفشل-السريع
  - مُهيِّئ-المكوّنات
  - البنية-التحتية-غير-القابلة-للتغيير
  - العرف-بدلًا-من-التهيئة
---
# التهيئة الخارجية

## ملخص

تنقل التهيئة الخارجية إعدادات مثل نقاط نهاية قواعد البيانات، ومراجع بيانات الاعتماد، والمهل، والحدود، ومفاتيح الميزات خارج الشيفرة وخارج أداة البناء. ويقرؤها التطبيق عند الإقلاع، أو أثناء التشغيل، من بيئته أو من مخزن تهيئة مخصص. فتستطيع أداة واحدة حينها العمل دون تغيير في التطوير، والتجهيز، والإنتاج، ويستطيع المشغّلون تغيير السلوك دون إعادة بناء.

## أسماء أخرى

مخزن التهيئة الخارجي (External Configuration Store، الاسم في أنماط التصميم السحابية لدى Microsoft)، وخادم التهيئة (configuration server)، والتهيئة المركزية (centralized configuration).

## الغرض

فصل ما يفعله التطبيق عن أين وكيف يُهيأ ليعمل، حتى يمكن ترقية البناء نفسه عبر البيئات، وتغيير الإعدادات وتدقيقها دون إعادة نشر الشيفرة، ويمكن لنسخ أو خدمات كثيرة تشارك مصدر تهيئة واحد متسق.

## المشكلة

يشغّل فريق مدفوعات خدمة استرداد في ثلاث بيئات. ويعيش عنوان قاعدة البيانات، ونقطة نهاية مزوّد الدفع، وحدود إعادة المحاولة، وأقصى مبلغ استرداد بلا موافقة مدير في ملف `config.production.json` محزوم في صورة الحاوية. وللتجهيز ملفه، ويحتفظ كل مطوّر بملف محلي متزامن في الغالب.

تصل المشكلات بانتظام. يدوّر مزوّد نقطة نهايته، فيجب على الفريق إعادة بناء ونشر كل خدمة تتحدث إليه، أثناء تجميد للتغييرات. ويبني أحدهم صورة التجهيز خطأً بملف الإنتاج، فيرسل التجهيز استردادات تجريبية إلى المزوّد الحقيقي. ويريد قسم المالية خفض عتبة الموافقة من 500 إلى 250 أثناء موجة احتيال، اليوم، فيُقال له إن ذلك يحتاج إصدارًا. وحين تعمل اثنتا عشرة نسخة خلف موازن حمل، لا طريقة سهلة للتأكد من أنها كلها تستخدم العتبة نفسها، لأن اثنتين منها بدأتا من صورة أقدم.

الإعدادات ليست جزءًا من الشيفرة حقًا. إنها تصف البيئة التي تعمل فيها الشيفرة، وتتغير على جدول مختلف، يقرره أناس مختلفون.

## السياق والقوى المؤثرة

- **ابنِ مرة، وانشر كثيرًا.** ينبغي أن تكون الأداة التي اختبرتها هي بالضبط الأداة التي تشغّلها في الإنتاج؛ وإعادة البناء لكل بيئة تهدم ذلك. انظر [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/).
- **معدلات تغيير مختلفة.** تتغير الشيفرة مع الإصدارات؛ وتتغير نقاط النهاية، والحدود، والمفاتيح مع العمليات وقرارات العمل.
- **الاتساق عبر النسخ.** ينبغي أن تتفق نسخ وخدمات كثيرة على الإعدادات المشتركة.
- **الأمان.** قيمة تهيئة سيئة قد تُسقط الإنتاج بقدر ما يفعل نشر سيئ، وأسرع، لأنها كثيرًا ما تتخطى المراجعة والاختبار.
- **الأسرار.** بعض الإعدادات بيانات اعتماد، تحتاج تخزينًا، وتحكمًا في الوصول، وتدويرًا أصرم من الإعدادات العادية.
- **الإتاحة.** إن جاءت التهيئة من مخزن بعيد، يصبح المخزن اعتمادية للإقلاع وربما لكل طلب.
- **قابلية التدقيق.** يريد الناس معرفة من غيّر أي قيمة، ومتى، ولماذا.

## الحل

عامل التهيئة مُدخلًا تزوّده البيئة، لا شيئًا مُدمجًا عند الترجمة أبدًا. ويصف microservices.io هذا بإخراج كل التهيئة حتى تقرأها الخدمة عند الإقلاع من مصدر خارجي. ويذهب External Configuration Store لدى Microsoft أبعد: ينقل التهيئة إلى مخزن مشترك مركزي تقرؤه عدة تطبيقات، بإصدارات وإشعار بالتغيير.

هناك نموذجا توصيل رئيسيان، وتستخدم أنظمة كثيرة كليهما:

- **الدفع (من البيئة).** تحقن منصة النشر الإعدادات [متغيرات بيئة](https://en.wikipedia.org/wiki/Environment_variable)، أو ملفات مركّبة، أو وسائط سطر أوامر. وتوصي منهجية [تطبيق العوامل الاثني عشر](../تطبيق-العوامل-الاثني-عشر/) بمتغيرات البيئة. وتعمل ConfigMaps وSecrets في Kubernetes بهذه الطريقة.
- **السحب (خدمة تهيئة).** يجلب التطبيق الإعدادات من خادم أو مخزن تهيئة عند الإقلاع، واختياريًا، يستطلع أو يشترك في التغييرات. ومن الأمثلة Spring Cloud Config، وAzure App Configuration، وAWS AppConfig، ومخزن المفتاح والقيمة في Consul، وetcd.

المشاركون:

- **التطبيق**: يعلن الإعدادات التي يحتاجها مخططًا مُنمَّطًا ويقرؤها عبر مكوّن تهيئة واحد، لا ارتجالًا من البيئة أبدًا.
- **مصادر التهيئة**: الافتراضيات في الشيفرة، ومتغيرات البيئة أو الملفات، ومخزن بعيد، مرتبة في طبقات بأسبقية محددة.
- **مخزن التهيئة**: مخزن إعدادات خارجي، مُصدَر، محكوم الوصول، كثيرًا بوسوم لكل بيئة وتاريخ تغييرات.
- **مخزن الأسرار**: نظام منفصل لبيانات الاعتماد؛ ولا تحمل التهيئة إلا مراجع إلى الأسرار. انظر [إدارة الأسرار](../إدارة-الأسرار/).
- **المحمّل والمتحقق**: يدمج المصادر، ويتحقق من النتيجة، ويرفض الإقلاع على تهيئة غير صالحة، كما في [الفشل السريع](../الفشل-السريع/).
- **مستمع التغيير** (اختياري): يطبق التغييرات الآمنة أثناء التشغيل بلا إعادة تشغيل، محتفظًا بآخر قيم جيدة معروفة إن تعذر الوصول إلى المخزن.

تتعلق التهيئة الخارجية بـ*أين تعيش الإعدادات*. و[مفتاح الميزة](../مفتاح-الميزة/) استخدام للتهيئة لتبديل مسارات الشيفرة، يُوصل كثيرًا عبر المخزن نفسه. و[العرف بدلًا من التهيئة](../العرف-بدلًا-من-التهيئة/) يتعلق بالحاجة إلى إعدادات أقل أصلًا.

## البنية

```mermaid
flowchart LR
    subgraph Build
        IMG["One container image"]
    end
    subgraph Environments
        DEV["Dev env vars"]
        PROD["Prod env vars"]
    end
    STORE[("Configuration store (versioned, labeled)")]
    SECRETS[("Secret store")]
    IMG --> APP1["Instance in staging"]
    IMG --> APP2["Instances in production"]
    DEV --> APP1
    PROD --> APP2
    STORE -->|"startup load + change polling"| APP2
    STORE --> APP1
    SECRETS -->|"resolved references"| APP2
```

تعمل الصورة نفسها في كل مكان. وتحقن كل بيئة مجموعة صغيرة من قيم الإقلاع (أي مخزن يُقرأ، وأي وسم، وهوية النسخة). ويحمّل التطبيق تهيئته الكاملة من المخزن باستخدام تلك الهوية، ويحل مراجع الأسرار من مخزن الأسرار، ويتحقق من كل شيء، ويبدأ. وفي الإنتاج يستطلع المخزن للتغييرات في الإعدادات المعلَّمة آمنة التغيير أثناء التشغيل.

## مثال

يرتب هذا المحمّل الافتراضيات، ومتغيرات البيئة، ومخزنًا بعيدًا في طبقات؛ ويتحقق من النتيجة في كائن مُنمَّط مجمّد؛ ويخفق سريعًا عند الإقلاع؛ ويحدّث الإعدادات الديناميكية في الخلفية مع الاحتفاظ بآخر لقطة جيدة معروفة.

```typescript
interface RefundServiceConfig {
  databaseUrl: string;
  provider: { baseUrl: string; timeoutMs: number; maxRetries: number };
  refunds: { approvalThresholdCents: number; dailyLimitCents: number };
  features: { instantRefunds: boolean };
}

type FlatConfig = Record<string, string>;

class ConfigError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid configuration:\n  ${problems.join("\n  ")}`);
    this.name = "ConfigError";
  }
}

const defaults: FlatConfig = {
  "provider.timeoutMs": "2000",
  "provider.maxRetries": "2",
  "features.instantRefunds": "false",
};

// REFUNDS__PROVIDER__TIMEOUT_MS=3000 becomes "provider.timeoutMs".
function fromEnvironment(env: Record<string, string | undefined>, prefix = "REFUNDS__"): FlatConfig {
  const result: FlatConfig = {};
  for (const [name, value] of Object.entries(env)) {
    if (!name.startsWith(prefix) || value === undefined) continue;
    const key = name
      .slice(prefix.length)
      .split("__")
      .map((part) => part.toLowerCase().replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()))
      .join(".");
    result[key] = value;
  }
  return result;
}

function parse(flat: FlatConfig): RefundServiceConfig {
  const problems: string[] = [];
  const str = (key: string): string => {
    const v = flat[key];
    if (!v) problems.push(`${key} is required`);
    return v ?? "";
  };
  const int = (key: string, min: number, max: number): number => {
    const n = Number(flat[key]);
    if (!Number.isInteger(n) || n < min || n > max) problems.push(`${key} must be an integer in [${min}, ${max}], got "${flat[key]}"`);
    return n;
  };
  const bool = (key: string): boolean => {
    if (!["true", "false"].includes(flat[key] ?? "")) problems.push(`${key} must be true or false`);
    return flat[key] === "true";
  };

  const config: RefundServiceConfig = {
    databaseUrl: str("databaseUrl"),
    provider: { baseUrl: str("provider.baseUrl"), timeoutMs: int("provider.timeoutMs", 100, 30_000), maxRetries: int("provider.maxRetries", 0, 5) },
    refunds: {
      approvalThresholdCents: int("refunds.approvalThresholdCents", 0, 10_000_000),
      dailyLimitCents: int("refunds.dailyLimitCents", 0, 1_000_000_000),
    },
    features: { instantRefunds: bool("features.instantRefunds") },
  };
  if (config.refunds.approvalThresholdCents > config.refunds.dailyLimitCents) {
    problems.push("refunds.approvalThresholdCents cannot exceed refunds.dailyLimitCents");
  }
  if (problems.length > 0) throw new ConfigError(problems);
  return Object.freeze(config);
}

interface ConfigStoreClient {
  // Returns undefined when nothing changed since the given ETag.
  fetch(label: string, etag?: string): Promise<{ values: FlatConfig; etag: string } | undefined>;
}

class ConfigProvider {
  private current!: RefundServiceConfig;
  private etag?: string;
  private remote: FlatConfig = {};
  private readonly listeners: ((next: RefundServiceConfig, prev: RefundServiceConfig) => void)[] = [];

  constructor(
    private readonly store: ConfigStoreClient,
    private readonly label: string,
    private readonly env: Record<string, string | undefined>,
  ) {}

  // Precedence: defaults < remote store < environment (so operators can override in an emergency).
  private build(): RefundServiceConfig {
    return parse({ ...defaults, ...this.remote, ...fromEnvironment(this.env) });
  }

  async load(): Promise<RefundServiceConfig> {
    const result = await this.store.fetch(this.label);
    if (!result) throw new Error(`Configuration label "${this.label}" not found`);
    this.remote = result.values;
    this.etag = result.etag;
    this.current = this.build(); // throws ConfigError: the process should exit
    return this.current;
  }

  get(): RefundServiceConfig {
    return this.current;
  }

  onChange(listener: (next: RefundServiceConfig, prev: RefundServiceConfig) => void): void {
    this.listeners.push(listener);
  }

  startPolling(intervalMs: number): () => void {
    const timer = setInterval(async () => {
      try {
        const result = await this.store.fetch(this.label, this.etag);
        if (!result) return;
        const previousRemote = this.remote;
        this.remote = result.values;
        let next: RefundServiceConfig;
        try {
          next = this.build();
        } catch (error) {
          this.remote = previousRemote; // keep last known good
          console.error("Rejected configuration update", (error as ConfigError).problems);
          return;
        }
        const prev = this.current;
        this.current = next;
        this.etag = result.etag;
        this.listeners.forEach((l) => l(next, prev));
      } catch (error) {
        console.warn("Configuration store unreachable; keeping current values", error);
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }
}
```

يقرأ الاستخدام التهيئة عبر المزوّد كل مرة يُتخذ فيها قرار، فتسري تغييرات وقت التشغيل بلا إعادة تشغيل. أما الإعدادات التي لا يمكن تغييرها بأمان أثناء التشغيل، مثل عنوان قاعدة البيانات، فتُقرأ مرة واحدة.

```typescript
declare const storeClient: ConfigStoreClient;
declare function connectDatabase(url: string): Promise<unknown>;
declare const env: Record<string, string | undefined>; // process.env in Node

const config = new ConfigProvider(storeClient, env.CONFIG_LABEL ?? "production", env);

try {
  const initial = await config.load();
  await connectDatabase(initial.databaseUrl); // startup-only setting
} catch (error) {
  console.error(error instanceof ConfigError ? error.message : error);
  throw error; // let the orchestrator restart us; never run on half-valid configuration
}

config.onChange((next, prev) => {
  if (next.databaseUrl !== prev.databaseUrl) {
    console.warn("databaseUrl changed in the store; it takes effect on the next restart");
  }
});
const stopPolling = config.startPolling(30_000);

function requiresApproval(amountCents: number): boolean {
  return amountCents > config.get().refunds.approvalThresholdCents; // dynamic setting
}
```

حين تخفض المالية العتبة إلى 25,000 سنت في مخزن التهيئة، تلتقطها كل نسخة خلال ثلاثين ثانية. وإن كتب أحدهم «25k» خطأً، يُرفض التحديث، ويُسجَّل خطأ، وتحتفظ النسخ بالقيمة السابقة بدلًا من الانهيار أو الموافقة على كل شيء.

## متى تستخدمه

- حين يعمل البناء نفسه في عدة بيئات، أو مناطق، أو مستأجرين لا يختلفون إلا في الإعدادات.
- حين تتغير الإعدادات على جدول مختلف، أو يملكها أناس مختلفون، عن الشيفرة.
- حين يجب أن تتشارك نسخ أو خدمات كثيرة إعدادات متسقة، مثل نقاط النهاية أو الحدود.
- حين تريد مسار تدقيق وتراجعًا لتغييرات التهيئة.
- حين يحتاج المشغّلون تعديل السلوك سريعًا (الخنق، والعتبات، ومفاتيح الإيقاف) بلا إصدار.
- حين تشغّل حاويات أو دوال بلا خوادم، حيث يعاكس خبز الإعدادات في الصورة أو الحزمة نموذج المنصة.

## متى لا تستخدمه

- للقيم التي هي حقًا جزء من منطق البرنامج وينبغي ألا تتغير إلا بمراجعة شيفرة واختبارات، مثل ثوابت الخوارزميات أو قواعد العمل التي تحتاج تغييرات شيفرة على أي حال. فإخراجها يخفي التغييرات عن المراجعة.
- للأسرار المخزنة في تهيئة عادية. أبقِ بيانات الاعتماد في مخزن أسرار مخصص وأشر إليها؛ انظر [إدارة الأسرار](../إدارة-الأسرار/).
- لأداة صغيرة أو نص لبيئة واحدة، حيث الملف المحلي أبسط والمخزن البعيد اعتمادية جديدة.
- حين لا يوجد تحقق أو تحكم في التغيير على المخزن. فالمخزن المركزي غير المتحقق منه يتيح لخطأ طباعي واحد كسر كل خدمة دفعة واحدة.
- لبيانات العمل لكل طلب. فالتهيئة للإعدادات، لا لسجلات المستأجرين أو قوائم الأسعار التي تنتمي إلى قاعدة بيانات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| أداة واحدة تُرقّى عبر كل البيئات | تصبح التهيئة شيئًا قابلًا للنشر قد يكسر الإنتاج |
| تغيير الإعدادات بلا إعادة بناء أو نشر | المخزن البعيد اعتمادية أخرى للإقلاع والإتاحة |
| قيم متسقة عبر النسخ والخدمات | تغييرات وقت التشغيل أصعب اختبارًا من تغييرات الشيفرة |
| تدقيق، وإصدارات، وتراجع مركزية | يعتمد السلوك الآن على قيم غير مرئية في الشيفرة المصدرية |
| فصل نظيف بين الشيفرة والبيئة | تضيف إعادة التحميل الديناميكية أسئلة تزامن واتساق |
| يدعم ضوابط التشغيل الطارئة | التمدد: مئات الإعدادات التي لا يجرؤ أحد على إزالتها |

التوتر المحوري المرونة مقابل الأمان. فكل إعداد تُخرجه ضابط تستطيع إدارته سريعًا، وطريقة أيضًا لكسر الأشياء سريعًا بلا حمايات مراجعة الشيفرة، والاختبارات، والطرح المرحلي. عامل تغييرات التهيئة بانضباط الشيفرة نفسه: مخططات مُنمَّطة، وتحقق عند التحميل، ومراجعة لتغييرات الإنتاج، وطرح مرحلي للقيم الخطرة، وطريق سريع للعودة إلى الإصدار السابق.

## ملاحظات التنفيذ

- **تحقق عند الحافة.** حلّل التهيئة إلى كائن مُنمَّط مرة واحدة، وارفض القيم غير الصالحة، واخفق عند الإقلاع بدلًا من أول طلب يستخدم قيمة سيئة.
- **افصل الأسرار.** خزّن مراجع الأسرار (مسار خزنة أو اسم سر) في التهيئة وحلها عبر مخزن أسرار بسياسة وصول وتدوير خاصة.
- **قرر أي الإعدادات ديناميكية.** علّم الإعدادات للإقلاع فقط أو قابلة لإعادة التحميل. فإعادة تحميل سلسلة اتصال تحت حركة حية عملية مختلفة جدًا عن تغيير عتبة.
- **احتفظ بآخر جيد معروف.** إن تعذر الوصول إلى المخزن أو أرجع بيانات غير صالحة، واصل العمل بالقيم الحالية. وخزّن آخر لقطة جيدة محليًا حتى تستطيع النسخ إعادة التشغيل أثناء انقطاع المخزن.
- **عرّف الأسبقية صراحة.** ترتيب شائع: الافتراضيات، ثم المخزن المشترك، ثم المخزن الخاص بالبيئة، ثم متغيرات البيئة. وثّقه وسجّل مصدر كل قيمة عند الإقلاع (دون تسجيل قيم الأسرار).
- **أصدِر ووسم.** استخدم وسومًا أو نطاقات أسماء لكل بيئة ولكل تطبيق، واحفظ التاريخ، واربط الإصدارات بإصدارات التهيئة حين يجب أن تتغير معًا.
- **اطرح التغييرات الخطرة تدريجيًا.** تدعم بعض المخازن نشرًا مرحليًا للتهيئة بتراجع تلقائي عند الإنذارات؛ وAWS AppConfig أحد الأمثلة.
- **اختبر التهيئة.** شغّل التحقق نفسه في خط الإنتاج على تهيئة كل بيئة، حتى تُلتقط القيمة السيئة قبل أن تبلغ المخزن.

## استخدامات معروفة

- تنص منهجية Twelve-Factor App على تخزين التهيئة في البيئة، منفصلة عن الشيفرة.
- تحقن ConfigMaps وSecrets في Kubernetes الإعدادات في الحجيرات متغيرات بيئة أو ملفات مركّبة.
- يوفر Spring Cloud Config خادم تهيئة مدعومًا بـGit أو مخازن أخرى، بتحديث على جانب العميل.
- Azure App Configuration وAWS AppConfig مخازن تهيئة مُدارة بوسوم، وتاريخ، وأعلام ميزات.
- يُستخدم مخزن المفتاح والقيمة في HashiCorp Consul وetcd كثيرًا خلفيات تهيئة بدعم للمراقبة.

## أنماط ذات صلة

- [تطبيق العوامل الاثني عشر](../تطبيق-العوامل-الاثني-عشر/): عامله الثالث، «Config»، أكثر صياغات هذا النمط استشهادًا.
- [إدارة الأسرار](../إدارة-الأسرار/): يعالج المجموعة الفرعية من التهيئة التي يجب إبقاؤها سرية وتدويرها.
- [مفتاح الميزة](../مفتاح-الميزة/): يستخدم الإعدادات الخارجية لتبديل السلوك أثناء التشغيل.
- [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/): يعتمد على كون التهيئة خارج الأداة.
- [الفشل السريع](../الفشل-السريع/): ارفض الإقلاع بتهيئة غير صالحة.
- [مُهيِّئ المكوّنات](../مُهيِّئ-المكوّنات/): يعيد تهيئة المكوّنات أثناء التشغيل، قريب أقدم على مستوى الكائنات للتهيئة الديناميكية.
- [البنية التحتية غير القابلة للتغيير](../البنية-التحتية-غير-القابلة-للتغيير/): يثبّت الأداة والخادم، ما يدفع كل متغير إلى التهيئة.
- [العرف بدلًا من التهيئة](../العرف-بدلًا-من-التهيئة/): يقلل مقدار التهيئة الذي تحتاجه أصلًا.

## المراجع وقراءات إضافية

- Microsoft، «External Configuration Store pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/external-configuration-store>
- Chris Richardson، «Pattern: Externalized configuration»، microservices.io. <https://microservices.io/patterns/externalized-configuration.html>
- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 11، «Developing production-ready services». <https://www.manning.com/books/microservices-patterns>
- Adam Wiggins، «The Twelve-Factor App: III. Config». <https://12factor.net/config>
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010، الفصل 2، «Configuration Management».
- Microsoft، «What is Azure App Configuration?». <https://learn.microsoft.com/en-us/azure/azure-app-configuration/overview>
- AWS، «What is AWS AppConfig?»، AWS AppConfig User Guide. <https://docs.aws.amazon.com/appconfig/latest/userguide/what-is-appconfig.html>
- Spring، توثيق «Spring Cloud Config» المرجعي. <https://docs.spring.io/spring-cloud-config/reference/>
- توثيق Kubernetes، «ConfigMaps». <https://kubernetes.io/docs/concepts/configuration/configmap/>
