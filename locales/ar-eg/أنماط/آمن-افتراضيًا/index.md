---
title: آمن افتراضيًا
slug: آمن-افتراضيًا
category: security
kind: pattern
summary: اشحن برمجيات يكون ضبطها الجاهز آمنًا أصلًا، حتى يتطلب إضعاف الأمن خيارًا متعمدًا ومرئيًا وموثقًا بدلًا من أن يتطلب تقويته عملًا إضافيًا.
aliases:
  - آمن افتراضيًا
  - الإعدادات الافتراضية الآمنة
  - سالم افتراضيًا
  - Secure by Default
  - Secure defaults
  - Safe by default
tags:
  - configuration
  - hardening
  - secure-by-design
  - developer-experience
related:
  - الإعدادات-الافتراضية-الآمنة-عند-الفشل
  - القبول-النفسي
  - مبدأ-أقل-الامتيازات
  - الدفاع-المتعمق
  - العرف-بدلًا-من-التهيئة
  - إدارة-الأسرار
  - نمذجة-التهديدات
  - اقتصاد-الآلية
---
# آمن افتراضيًا

## ملخص

يعني الآمن افتراضيًا أن الضبط الذي يُشحن به المنتج هو الآمن. المصادقة مفعّلة، والتشفير مفعّل، ومستمعو الشبكة مغلقون أو مربوطون بـlocalhost، ومخرجات التصحيح مطفأة، ولا توجد كلمات مرور افتراضية مشتركة. ومن يريد إعدادًا أقل أمانًا يستطيع الحصول عليه، لكن يجب أن يطلبه صراحة، ويجعل المنتج ذلك الخيار مرئيًا. ينتقل العبء من كل عميل إلى البائع الواحد الذي يبني المنتج.

## أسماء أخرى

الإعدادات الافتراضية الآمنة (Secure defaults)، والسالم افتراضيًا (safe by default). ولخصت دورة حياة التطوير الآمن من Microsoft أهدافها بـ«SD3+C»: آمن بالتصميم، وآمن افتراضيًا، وآمن في النشر، والاتصالات. وفي 2023 جعلت CISA والوكالات الشريكة الآمن افتراضيًا إحدى ركيزتي مبادرتها «آمن بالتصميم».

## الغرض

جعل الضبط الآمن هو ما يحصل عليه الناس حين لا يفعلون شيئًا، حتى لا يعتمد الأمن على قراءة كل مشغّل دليل تقوية وفهمه وتطبيقه بشكل صحيح.

## المشكلة

في أوائل 2017، مسح مهاجمون أو احتجزوا مقابل فدية عشرات الآلاف من قواعد بيانات MongoDB التي كانت قابلة للبلوغ من الإنترنت دون مصادقة. لم تُخترق قواعد البيانات بأي معنى ذكي. فإصدارات MongoDB الأقدم، المشغّلة دون ملف ضبط مقوّى، استمعت على كل واجهات الشبكة ولم تتطلب مصادقة ما لم يفعّلها المشغّل. ولم يفعل كثير من المشغّلين ذلك قط. وكان توثيق تأمين التثبيت موجودًا طوال الوقت، ولم يهم. وغيّرت MongoDB الافتراضي إلى الربط بـlocalhost فقط في الإصدار 3.6، الصادر لاحقًا ذلك العام.

تتكرر القصة نفسها مع الموجّهات التي تُشحن بـ`admin/admin`، وحاويات التخزين السحابية التي تبدأ عامة، وأطر الويب التي تطبع تتبعات المكدس في الإنتاج، والمكتبات التي تتخطى واجهتها البرمجية الأسهل التحقق من الشهادات. في كل مرة، يحتوي توثيق المنتج دليل تقوية، وفي كل مرة لا تطبقه حصة كبيرة من التثبيتات أبدًا.

تصوغ إرشادات CISA المشكلة بصراحة: بدلًا من ضبط إعدادات افتراضية أكثر أمانًا، «كثيرًا ما يختار المصنّعون إنتاج دليل تقوية يجب أن ينفذه العملاء على نفقتهم»، و«الاعتماد على أدلة التقوية ببساطة لا يتوسع». دليل التقوية قائمة بأشياء كان البائع يستطيع فعلها مرة، لكنه بدلًا من ذلك يطلب من آلاف العملاء فعلها منفردين، وبشكل صحيح، وإلى الأبد.

## السياق والقوى المؤثرة

- **معظم الناس لا يغيّرون الإعدادات الافتراضية أبدًا.** [أثر الافتراضي](https://en.wikipedia.org/wiki/Default_effect) من أكثر النتائج موثوقية في البحث السلوكي، والمشغّلون تحت ضغط الوقت ليسوا استثناءً.
- **الراحة تبيع.** المنتج الذي يعمل لحظة تثبيته يُعرض أفضل من الذي يطلب الشهادات وكلمات المرور أولًا.
- **يجذب التوافق مع الإصدارات السابقة في الاتجاه الآخر.** قد يكسر تغيير افتراضي غير آمن عمليات نشر قائمة اعتمدت عليه.
- **تحتاج بعض البيئات إعدادات مختلفة.** للتطوير المحلي، والشبكات المعزولة هوائيًا، وتجهيزات الاختبار أسباب حقيقية لتخفيف الضوابط.
- **لكل خيار كلفة.** يضيف كل إعداد أمني قرارًا للمستخدمين وتركيبة لتختبرها. وتلاحظ CISA أن الإعداد مثاليًا «ينبغي ألا يوجد» أصلًا.
- **تقع المسؤولية على الباني.** يفهم البائع مخاطر المنتج أفضل من أي عميل ويستطيع إصلاح افتراضي مرة للجميع.

## الحل

اختر القيمة المعقولة الأكثر أمانًا لكل إعداد ذي صلة بالأمن واجعلها الافتراضية. اشترط إلغاءات صريحة، ومسماة، ومرئية لأي شيء أضعف، وارفض الإلغاءات الأخطر رفضًا قاطعًا حيث لا معنى لها أبدًا، كما في الإنتاج. وأزل الميزات غير الآمنة كليًا حين تستطيع، بدلًا من تعطيلها افتراضيًا. وتتبّع كل انحراف عن خط الأساس الآمن وأبلغ عنه.

بشكل ملموس، المنتج الآمن افتراضيًا:

- يتطلب المصادقة من التشغيل الأول، دون كلمة مرور افتراضية عامة. فإما يجعل المسؤول يضبط واحدة أثناء التثبيت أو يولّد واحدة فريدة لكل تثبيت.
- يشفّر حركة الشبكة والأسرار المخزنة دون ضبط إضافي.
- يكشف أصغر [سطح هجوم](https://en.wikipedia.org/wiki/Attack_surface): مستمعون مربوطون بـlocalhost، ووحدات اختيارية مطفأة، ونقاط نهاية إدارية معطلة حتى تُحتاج.
- يمنح المستخدمين والتكاملات الجدد أقل امتياز يتيح لهم العمل، باتباع [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/).
- يسمّي الخيارات غير الآمنة بحيث تبدو غير آمنة (`dangerouslySetInnerHTML` في React المثال الشهير) ويتطلب سببًا مكتوبًا لاستخدامها.
- يستبدل دليل التقوية بما تسمّيه CISA «دليل التخفيف»: توثيق لكل افتراضي آمن، ولماذا يوجد، وأي خطر تقبله بتخفيفه.

المشاركون:

- **المنتج أو المكتبة**: يملك الإعدادات الافتراضية ومحلّل الضبط.
- **محلّل الضبط**: يدمج مدخلات المستخدم مع الإعدادات الافتراضية الآمنة، ويتحقق من التركيبات، ويرفض المحظورة.
- **التجاوزات غير الآمنة**: خيارات مسماة صراحة، يتطلب كلٌّ منها سببًا، تخفف افتراضيًا واحدًا.
- **التقرير الأمني**: مدخل سجل عند البدء، أو مقياس، أو صفحة إدارة تسرد كل انحراف نشط عن خط الأساس الآمن.

أبقِ هذا متميزًا عن [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/)، مبدأ Saltzer وSchroeder لعام 1975 بأن قرارات الوصول ينبغي أن تُبنى على إذن صريح، فحين لا تنطبق قاعدة تكون الإجابة «ارفض». تحكم الإعدادات الافتراضية الآمنة عند الفشل منطق فحص الوصول. ويحكم الآمن افتراضيًا الضبط الذي يُشحن به المنتج. وقد ينفذ منتج فحوص وصول آمنة عند الفشل ويظل يُشحن بمنفذ إدارة مفتوح، والعكس.

## البنية

```mermaid
flowchart LR
    O[Operator options] --> CR[Configuration resolver]
    D[Safe defaults] --> CR
    CR -->|forbidden in production| X[Startup error]
    CR -->|allowed with reason| W[Security report and warnings]
    CR --> RC[Resolved configuration]
    RC --> S[Running service]
```

لا يقدم المشغّل إلا ما يريد تغييره. ويبدأ المحلّل من الإعدادات الافتراضية الآمنة، ويطبق خيارات المشغّل، ويفحص التجاوزات غير الآمنة مقابل البيئة. وتوقف التركيبات المحظورة الخدمة قبل أن تبدأ. وتُسجل التجاوزات المسموحة ويُعلن عنها، فلا يمر انحراف دون ملاحظة أبدًا. ولا ترى الخدمة إلا الضبط المحلول.

## مثال

ينتمي محلّل الضبط هذا إلى عدة أدوات خدمات HTTP داخلية لشركة. تحصل الفرق على خدمة آمنة بضبط من سطر واحد، ويتطلب كل إضعاف تجاوزًا مسمى بسبب.

```typescript
export type Environment = "development" | "test" | "production";

interface Justified {
  reason: string;
}

export interface UnsafeOverrides {
  dangerouslyAllowPlaintextHttp?: Justified;    // e.g. TLS terminated by a sidecar
  dangerouslyAllowAnyOrigin?: Justified;
  dangerouslyDisableAuthentication?: Justified;
  dangerouslyExposeErrorDetails?: Justified;
}

export interface ServiceOptions {
  name: string;
  environment: Environment;
  listenHost?: string;
  port?: number;
  tls?: { certFile: string; keyFile: string };
  allowedOrigins?: readonly string[];
  sessionTtlMinutes?: number;
  unsafe?: UnsafeOverrides;
}

export interface ResolvedConfig {
  name: string;
  listenHost: string;
  port: number;
  tls: { certFile: string; keyFile: string } | null;
  allowedOrigins: readonly string[] | "*";
  requireAuthentication: boolean;
  exposeErrorDetails: boolean;
  cookie: { secure: boolean; httpOnly: true; sameSite: "lax" | "strict" };
  sessionTtlMinutes: number;
  securityHeaders: Readonly<Record<string, string>>;
  deviations: readonly string[];
}

const SAFE_HEADERS = {
  "strict-transport-security": "max-age=63072000; includeSubDomains",
  "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
} as const;

const FORBIDDEN_IN_PRODUCTION: ReadonlySet<keyof UnsafeOverrides> = new Set([
  "dangerouslyDisableAuthentication",
  "dangerouslyExposeErrorDetails",
  "dangerouslyAllowAnyOrigin",
]);

export class InsecureConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InsecureConfigurationError";
  }
}

export function resolveServiceConfig(options: ServiceOptions): ResolvedConfig {
  const unsafe = options.unsafe ?? {};
  const deviations: string[] = [];

  for (const [key, value] of Object.entries(unsafe) as [keyof UnsafeOverrides, Justified | undefined][]) {
    if (!value) continue;
    if (value.reason.trim().length < 10) {
      throw new InsecureConfigurationError(`${key} needs a real reason, not "${value.reason}".`);
    }
    if (options.environment === "production" && FORBIDDEN_IN_PRODUCTION.has(key)) {
      throw new InsecureConfigurationError(`${key} is not allowed in production.`);
    }
    deviations.push(`${key}: ${value.reason}`);
  }

  if (!options.tls && !unsafe.dangerouslyAllowPlaintextHttp) {
    throw new InsecureConfigurationError("TLS is required. Provide tls, or justify dangerouslyAllowPlaintextHttp.");
  }

  const plaintext = !options.tls;
  return {
    name: options.name,
    listenHost: options.listenHost ?? "127.0.0.1", // reachable from the network only when you say so
    port: options.port ?? 8443,
    tls: options.tls ?? null,
    allowedOrigins: unsafe.dangerouslyAllowAnyOrigin ? "*" : options.allowedOrigins ?? [],
    requireAuthentication: !unsafe.dangerouslyDisableAuthentication,
    exposeErrorDetails: Boolean(unsafe.dangerouslyExposeErrorDetails),
    cookie: { secure: !plaintext || options.environment === "production", httpOnly: true, sameSite: "lax" },
    sessionTtlMinutes: Math.min(options.sessionTtlMinutes ?? 30, 12 * 60),
    securityHeaders: SAFE_HEADERS,
    deviations,
  };
}
```

يبدو استخدامه هكذا. لا تحتاج خدمة الإنتاج إلا اسمها، وبيئتها، وشهادتها، والمضيف الواحد الذي يجب أن تقبل الحركة عليه. وتستطيع خدمة التطوير تخفيف الإعدادات، لكن يجب أن تقول لماذا، وتبلغ عدة الأدوات عن ذلك عند البدء.

```typescript
declare function startService(config: ResolvedConfig): Promise<void>;
declare const metrics: { gauge(name: string, value: number, tags: Record<string, string>): void };

async function boot(options: ServiceOptions): Promise<void> {
  const config = resolveServiceConfig(options);
  for (const deviation of config.deviations) {
    console.warn(`[${config.name}] security default relaxed: ${deviation}`);
  }
  metrics.gauge("security.default_deviations", config.deviations.length, { service: config.name });
  await startService(config);
}

await boot({
  name: "inventory-api",
  environment: "production",
  listenHost: "0.0.0.0",
  tls: { certFile: "/var/run/certs/tls.crt", keyFile: "/var/run/certs/tls.key" },
  allowedOrigins: ["https://inventory.example.com"],
});

await boot({
  name: "inventory-api",
  environment: "development",
  unsafe: {
    dangerouslyAllowPlaintextHttp: { reason: "local laptop only, no TLS proxy" },
    dangerouslyExposeErrorDetails: { reason: "stack traces help during local debugging" },
  },
});
```

لاحظ ما يحصل عليه فريق بعدم فعل شيء: المصادقة مفعّلة، وTLS مطلوب، وCORS مغلق، وتفاصيل الأخطاء مخفية، وملفات تعريف الارتباط `HttpOnly` و`Secure`، والجلسات قصيرة، وترويسات الأمن مضبوطة. والفريق الذي يريد شيئًا أضعف يستطيع الحصول عليه، لكنه يظهر في مراجعة الكود كلمةً تبدأ بـ«dangerously» بجانب جملة تشرح السبب، وعلى لوحة معلومات تعدّ الانحرافات لكل خدمة.

## متى تستخدمه

- لأي منتج، أو مكتبة، أو إطار، أو منصة يثبّتها الآخرون، أو يضبطونها، أو يبنون عليها.
- للمنصات الداخلية وقوالب الخدمات، حيث تصبح الإعدادات الافتراضية لفريق واحد ضبط مئات الخدمات.
- للأجهزة والأدوات التي نادرًا ما يعيد العملاء ضبطها بعد التثبيت.
- للواجهات البرمجية ذات النسخ الآمنة وغير الآمنة لعملية، مثل التهريب والمخرج الخام.
- للإصدارات الرئيسية الجديدة، حيث لديك فرصة لإصلاح افتراضي غير آمن بتغيير كاسر موثق.

## متى لا تستخدمه

- ذريعةً لإعدادات افتراضية تجعل المنتج غير قابل للاستخدام. إن منع الافتراضي الآمن الناس من إنهاء الإعداد، فسيجدون الحل الالتفافي الأقل أمانًا. اجمع هذا النمط مع [القبول النفسي](../القبول-النفسي/).
- لتغيير سلوك يعتمد عليه المستخدمون الحاليون بصمت في إصدار ترقيع. غيّر الإعدادات الافتراضية غير الآمنة عمدًا، بإشعار ومسار ترحيل.
- للإعدادات بلا أثر أمني، حيث يكون افتراضي مختار للأداء أو الراحة مقبولًا.
- ضابطًا وحيدًا. يحمي الافتراضي الآمن التثبيتات الجديدة؛ ولا يفعل شيئًا لمشغّل يتجاوزه عمدًا، فتبقى المراقبة و[الدفاع المتعمق](../الدفاع-المتعمق/) مهمتين.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحمي المستخدمين الكثيرين الذين لا يغيّرون الضبط أبدًا | لتجربة التشغيل الأول خطوات أكثر (الشهادات، وكلمات المرور) |
| ينقل العمل الأمني من كل عميل إلى بائع واحد | قد يكسر تغيير افتراضي قائم عمليات النشر |
| يجعل الانحرافات صريحة، وقابلة للمراجعة، والقياس | قد لا تلائم الإعدادات الافتراضية الآمنة البيئات غير المعتادة |
| يقلّص دليل التقوية ومجال الخطأ | قد ينسخ المطورون تجاوزات «dangerously» دون قراءتها |
| يقلل سطح الهجوم لتثبيت نموذجي | كود تحقق أكثر في معالجة الضبط |

التوتر المحوري بين الأمان والراحة عند الاتصال الأول. تجعل الإعدادات الافتراضية غير الآمنة المنتج سريع التجربة وسهل العرض؛ وتضيف الآمنة خطوات إلى الساعة الأولى وتحمي كل ساعة بعدها. احسم ذلك بأتمتة الخطوات الآمنة (ولّد الشهادات، وولّد اعتمادات فريدة، وقدّم إعدادًا موجّهًا) حتى يكون الآمن سريعًا أيضًا، وبإبقاء التخفيفات ممكنة لكن لافتة.

## ملاحظات التنفيذ

- **فضّل إزالة الميزات على تعطيلها افتراضيًا.** البروتوكول الذي لم تعد تشحنه لا يمكن إعادة تفعيله خطأً.
- **ولّد الاعتمادات، ولا تدمجها أبدًا.** تنتمي الأسرار الفريدة لكل تثبيت إلى مخزن يصفه [إدارة الأسرار](../إدارة-الأسرار/)، لا إلى شجرة مصدرك.
- **أخفق عند البدء، لا وقت التشغيل.** ارفض ضبط إنتاج غير آمن قبل أن تقبل العملية حركة.
- **اجعل الواجهة الآمنة القصيرة.** `render(text)` تهرّب؛ و`renderTrustedHtml(html)` لا تفعل. يمد المطورون أيديهم إلى الاسم الأقصر.
- **اكتب دليل تخفيف.** لكل افتراضي، وثّق ما يحمي منه وما تقبله بتخفيفه.
- **قِس الانحرافات.** عُدّ التجاوزات لكل خدمة ولكل نوع؛ والعدد المتزايد إشارة إلى أن افتراضيًا خاطئ أو أن دليلًا مفقود.
- **راجع الإعدادات الافتراضية بـ[نمذجة التهديدات](../نمذجة-التهديدات/).** تغيّر التهديدات الجديدة معنى «آمن». فإصدارات TLS، ومجموعات التشفير، وأطوال الجلسات كلها تشيخ.
- **الإعدادات الافتراضية أعراف.** يعمل [العرف بدلًا من التهيئة](../العرف-بدلًا-من-التهيئة/) للأمن أيضًا: ينبغي أن يكون المسار العرفي هو الآمن.

## استخدامات معروفة

- غيّرت MongoDB 3.6 الربط الشبكي الافتراضي إلى localhost بعد الاستغلال الجماعي لقواعد البيانات المكشوفة غير المصادقة.
- بدأت خدمة Amazon S3 تفعيل حجب الوصول العام وتعطيل قوائم التحكم في الوصول افتراضيًا للحاويات الجديدة في أبريل 2023.
- روّج OpenBSD طويلًا لـ«آمن افتراضيًا»، شاحنًا بالخدمات مطفأة ومدعيًا ثغرات بعيدة قليلة جدًا في التثبيت الافتراضي لعقود.
- يهرّب React القيم المصيّرة في JSX، والبديل غير المهرّب اسمه `dangerouslySetInnerHTML`.
- يفعّل إطار Ruby on Rails الحماية من تزوير الطلبات عبر المواقع للتطبيقات الجديدة افتراضيًا.
- تطلب إرشادات «آمن بالتصميم» من CISA من المصنّعين إزالة كلمات المرور الافتراضية، وجعل المصادقة متعددة العوامل إلغاءً اختياريًا للمسؤولين، وتوفير التسجيل وتسجيل الدخول الموحد دون كلفة إضافية.

## أنماط ذات صلة

- [الإعدادات الافتراضية الآمنة عند الفشل](../الإعدادات-الافتراضية-الآمنة-عند-الفشل/): ترفض فحوص الوصول ما لم يُمنح الإذن؛ ويتعلق الآمن افتراضيًا بالضبط المشحون.
- [القبول النفسي](../القبول-النفسي/): يجب أن تكون الإعدادات الافتراضية الآمنة قابلة للاستخدام أيضًا، وإلا تجاوزها الناس.
- [مبدأ أقل الامتيازات](../مبدأ-أقل-الامتيازات/): ينبغي أن تبدأ الحسابات، والرموز، والتكاملات الجديدة بحقوق دنيا.
- [الدفاع المتعمق](../الدفاع-المتعمق/): الإعدادات الافتراضية طبقة واحدة؛ وتلتقط أخرى التجاوزات المتعمدة أو الخاطئة.
- [العرف بدلًا من التهيئة](../العرف-بدلًا-من-التهيئة/): المسار العرفي هو المسار الآمن.
- [إدارة الأسرار](../إدارة-الأسرار/): حيث تعيش الاعتمادات المولّدة لكل تثبيت.
- [نمذجة التهديدات](../نمذجة-التهديدات/): تخبرك أي الإعدادات الافتراضية مهمة ومتى تغيّرها.
- [اقتصاد الآلية](../اقتصاد-الآلية/): إعدادات أقل تعني طرقًا أقل لسوء الضبط.

## المراجع وقراءات إضافية

- CISA والوكالات الشريكة، *Shifting the Balance of Cybersecurity Risk: Principles and Approaches for Secure by Design Software*، أكتوبر 2023 (نُشر أولًا في أبريل 2023). <https://www.cisa.gov/sites/default/files/2023-10/SecureByDesign_1025_508c.pdf>
- CISA، «Secure by Design». <https://www.cisa.gov/securebydesign>
- Michael Howard وSteve Lipner، *The Security Development Lifecycle*، Microsoft Press، 2006.
- Michael Howard وDavid LeBlanc، *Writing Secure Code*، الطبعة الثانية، Microsoft Press، 2002.
- UK National Cyber Security Centre، «Secure by default». <https://www.ncsc.gov.uk/information/secure-default>
- OWASP Foundation، «A05:2021 Security Misconfiguration»، OWASP Top 10. <https://owasp.org/Top10/A05_2021-Security_Misconfiguration/>
- توثيق MongoDB، «IP Binding in Self-Managed Deployments». <https://www.mongodb.com/docs/manual/core/security-mongodb-configuration/>
- AWS News Blog، «Heads-Up: Amazon S3 Security Changes Are Coming in April of 2023». <https://aws.amazon.com/blogs/aws/heads-up-amazon-s3-security-changes-are-coming-in-april-of-2023/>
- Jerome H. Saltzer وMichael D. Schroeder، «The Protection of Information in Computer Systems»، *Proceedings of the IEEE*، المجلد 63، العدد 9، 1975. مصدر الإعدادات الافتراضية الآمنة عند الفشل. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- ويكيبيديا، «Secure by design». <https://en.wikipedia.org/wiki/Secure_by_design>
