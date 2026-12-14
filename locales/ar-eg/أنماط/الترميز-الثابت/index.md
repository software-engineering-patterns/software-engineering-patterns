---
title: الترميز الثابت
slug: الترميز-الثابت
category: anti-patterns
kind: anti-pattern
summary: قيم ينبغي أن تختلف حسب البيئة، أو العميل، أو الزمن، مثل الروابط، وبيانات الاعتماد، والحدود، وقواعد العمل، تُكتب مباشرة في الكود المصدري، فيتطلب تغييرها تغيير كود وإعادة نشر.
aliases:
  - الترميز الثابت
  - القيم المرمّزة ثابتًا
  - Hard Coding
  - Hardcoding
  - Hard-Coded Values
tags:
  - configuration
  - maintainability
  - security
  - deployment
  - secrets
related:
  - الرقم-السحري
  - استبدال-القيمة-الحرفية-السحرية
  - التهيئة-الخارجية
  - تطبيق-العوامل-الاثني-عشر
  - إدارة-الأسرار
  - مفتاح-الميزة
  - تأثير-المنصة-الداخلية
  - حقن-التبعيات
---
# الترميز الثابت

## ملخص

[الترميز الثابت](https://en.wikipedia.org/wiki/Hard_coding) (hard coding) تضمين بيانات في الكود المصدري تنتمي إلى خارجه: مضيفو قواعد البيانات، ونقاط نهاية الواجهات البرمجية، وبيانات الاعتماد، ومسارات الملفات، ومهل الانتظار، ونسب الضرائب، والقواعد الخاصة بالعملاء. يعمل البرنامج في الإعداد الوحيد الذي كان في ذهن المؤلف ولا مكان غيره. ويصبح كل تغيير لقيمة تغيير كود، ومراجعة، وبناءً، ونشرًا، وأسوأ حالة، سر مرمّز ثابتًا، يتسرب إلى كل من يستطيع قراءة المستودع.

## أسماء أخرى

الترميز الثابت (hardcoding)، أو القيم المرمّزة ثابتًا (hard-coded values)، أو «خَبز» قيمة في الكود. ويُسمى الطرف المعاكس، نقل المنطق نفسه إلى الإعداد حتى يصبح الإعداد لغة برمجة، أحيانًا [الترميز اللين](https://en.wikipedia.org/wiki/Softcoding) (softcoding).

## الأعراض

- **قيم خاصة بالبيئة في الكود.** يظهر `https://api.staging.example.com`، أو `localhost:5432`، أو `/home/deploy/uploads`، أو اسم طابور إنتاج في ملف مصدري.
- **بيانات اعتماد في المستودع.** مفاتيح الواجهات البرمجية، أو كلمات مرور قواعد البيانات، أو أسرار التوقيع نصوص حرفية، ربما «مؤقتًا». وتدرج MITRE هذا تحت CWE-798، «Use of Hard-coded Credentials».
- **تفرعات على الهوية.** `if (tenantId === "acme-corp")`، أو `if (user.email.endsWith("@ourcompany.com"))`، أو `if (region === "EU")` مبعثرة عبر منطق العمل.
- **أرقام العمل في الشروط.** تظهر نسب الضرائب، ونسب الرسوم، والحدود، والعتبات قيمًا حرفية في منتصف الطرق. وحين يكون الرقم بلا اسم، يتداخل هذا مع رائحة [الرقم السحري](../الرقم-السحري/).
- **إعادات نشر لتغييرات ليست في الكود.** يحتاج تغيير مهلة انتظار، أو عنوان مرسل، أو خصم طلب سحب وإصدارًا.
- **بناءات مختلفة لكل بيئة.** يصون الفريق فروعًا أو أعلام بناء للتجهيز والإنتاج لأن القيم مُترجمة ضمنه.
- **تواريخ في الكود.** `if (new Date() < new Date("2026-12-31"))` لعرض ترويجي، يجب أن يتذكر أحدهم إزالته.

## الأسباب

- **إنها أسرع طريقة لجعله يعمل.** أثناء التطوير توجد بيئة واحدة وعميل واحد، فتكون القيمة الحرفية أبسط شيء يعمل.
- **قيم «مؤقتة» تبقى.** مفتاح أو رابط مؤقت مقصود لعرض توضيحي ينجو إلى الإنتاج لأن لا شيء يفرض إزالته.
- **لا آلية إعداد.** إن لم تكن لقاعدة الكود طريقة راسخة لقراءة الإعداد، فإما يخترع كل مطور واحدة أو يتخطاها.
- **ملكية غير واضحة للقيم.** لم يقرر أحد إن كان حد الشحن المجاني يخص الهندسة أو التسويق، فيعيش حيث يستطيع المهندسون تحريره.
- **حالات خاصة لعملاء مهمين.** تُضاف قاعدة فريدة لعميل كبير تحت ضغط الموعد النهائي، ثم ثانية، ثم ثالثة.
- **سوء فهم ما يتغير.** لم يتوقع المؤلف أن القيمة ستختلف بين البيئات، أو المستأجرين، أو مع الوقت.

## العواقب

- **حوادث أمنية.** تنتشر الأسرار الملتزم بها في التحكم بالمصادر إلى كل استنساخ، وتفريع، ونسخة احتياطية، وسجل تكامل مستمر، وتبقى في تاريخ الإصدارات بعد حذفها. وتدويرها يعني تغيير كود.
- **احتكاك النشر.** لا يمكن ترقية قطعة بناء واحدة من التجهيز إلى الإنتاج إن احتاجت كل بيئة قيمًا حرفية مختلفة. وهذا يكسر [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/).
- **استجابة بطيئة للتغيير.** تغيير نسبة تنظيمية أو حادث يحتاج مهلة انتظار أقصر ينتظر قطار الإصدار.
- **قواعد عمل مخفية.** التفرعات الخاصة بالعملاء غير مرئية لمالكي المنتج وموظفي الدعم، الذين لا يستطيعون رؤيتها أو تغييرها.
- **صعوبة الاختبار.** الكود الذي يمد يده إلى رابط، أو مسار، أو ساعة ثابتة صعب التشغيل بمعزل؛ فتنتهي الاختبارات بضرب خدمات حقيقية أو الاعتماد على التاريخ الحالي.
- **التكرار.** ينتهي الأمر بالقيمة الحرفية نفسها في عدة ملفات؛ وتغييرها يعني إيجاد كل نسخة، مشكلة [جراحة البندقية](../جراحة-البندقية/).

## مثال

ترسل خدمة إشعارات لمتجر إلكتروني رسائل الطلبات عبر مزوّد بريد وتطبق بضع قواعد عمل.

```typescript
export class OrderNotifier {
  async sendShippedEmail(order: { id: string; tenantId: string; email: string; totalCents: number }) {
    // Customer-specific rule added for a big client.
    if (order.tenantId === "acme-corp") return; // Acme sends its own emails

    const body = {
      from: "orders@shop.example.com",
      to: order.email,
      subject: `Your order ${order.id} has shipped`,
      // Holiday promotion, remove after New Year.
      text: new Date() < new Date("2027-01-01")
        ? "Use code HOLIDAY10 for 10% off your next order."
        : "Thanks for shopping with us.",
    };

    for (let attempt = 1; attempt <= 3; attempt++) {
      const res = await fetch("https://api.mailprovider.example/v3/send", {
        method: "POST",
        headers: {
          Authorization: "Bearer EXAMPLE-SECRET-API-KEY-DO-NOT-COMMIT",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) return;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
    throw new Error(`Could not send shipped email for ${order.id}`);
  }
}

// Usage
await new OrderNotifier().sendShippedEmail({ id: "SO-10442", tenantId: "beta-shop", email: "kim@example.org", totalCents: 8_499 });
```

عُدّ القيم التي ستحتاج إلى التغيير: عنوان المرسل (لكل مستأجر، في النهاية)، ورابط المزوّد (مختلف في التجهيز، حيث لا تريد إرسال رسائل حقيقية)، ومفتاح الواجهة الحي (الآن في استنساخ كل مطور وفي تاريخ الإصدارات)، وعدد إعادة المحاولة ومهلة الانتظار (الضبط أثناء حادث)، ونص العرض الترويجي وتاريخ انتهائه (يملكهما التسويق)، واستثناء Acme (تملكه إدارة الحسابات). وكلٌّ منها يتطلب مهندسًا، ومراجعة، ونشرًا. واختبار الصنف يرسل بريدًا حقيقيًا ما لم يرقّع أحدهم `fetch` عموميًا.

## الحل بعد إعادة الهيكلة

افصل ما يتغير عما لا يتغير، وضع كل نوع من القيم حيث يستطيع مالكوه تغييره بأمان:

- **إعداد البيئة** (الروابط، ومهل الانتظار، وأعداد إعادة المحاولة) يأتي من البيئة عند بدء التشغيل، كما يصف مدخلا [تطبيق العوامل الاثني عشر](../تطبيق-العوامل-الاثني-عشر/) و[التهيئة الخارجية](../التهيئة-الخارجية/). حلّله وتحقق منه مرة، وافشل سريعًا إن كان خاطئًا.
- **الأسرار** تأتي من مخزن أسرار أو متغيرات بيئة محقونة، لا من المصدر أبدًا؛ انظر [إدارة الأسرار](../إدارة-الأسرار/).
- **بيانات العمل** (العروض الترويجية، وتفضيلات المستأجرين) تعيش في قاعدة بيانات أو أداة إدارة يملكها من يغيّرونها، أو خلف [مفتاح الميزة](../مفتاح-الميزة/) للسلوك المؤقت.
- **الثوابت الحقيقية** (عدد أجزاء الألف من الثانية في الثانية، إصدار بروتوكول) تبقى في الكود، بأسماء، باستخدام [استبدال القيمة الحرفية السحرية](../استبدال-القيمة-الحرفية-السحرية/).

```typescript
// config.ts: read and validate once, at startup.
export interface MailConfig {
  apiUrl: URL;
  apiKey: string;
  defaultSender: string;
  timeoutMs: number;
  maxAttempts: number;
}

function required(env: Record<string, string | undefined>, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

function positiveInt(env: Record<string, string | undefined>, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${name} must be a positive integer, got "${raw}"`);
  return n;
}

export function loadMailConfig(env: Record<string, string | undefined>): MailConfig {
  return {
    apiUrl: new URL(required(env, "MAIL_API_URL")),
    apiKey: required(env, "MAIL_API_KEY"), // injected from the secret store
    defaultSender: required(env, "MAIL_DEFAULT_SENDER"),
    timeoutMs: positiveInt(env, "MAIL_TIMEOUT_MS", 5_000),
    maxAttempts: positiveInt(env, "MAIL_MAX_ATTEMPTS", 3),
  };
}

// Business settings owned by people, not by code.
export interface TenantSettings { sendShippingEmails: boolean; senderAddress?: string }
export interface TenantSettingsStore { get(tenantId: string): Promise<TenantSettings> }
export interface PromotionService { footerFor(tenantId: string, at: Date): Promise<string> }

export class OrderNotifier {
  constructor(
    private readonly config: MailConfig,
    private readonly tenants: TenantSettingsStore,
    private readonly promotions: PromotionService,
    private readonly http: typeof fetch = fetch,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async sendShippedEmail(order: { id: string; tenantId: string; email: string }): Promise<void> {
    const settings = await this.tenants.get(order.tenantId);
    if (!settings.sendShippingEmails) return;

    const body = {
      from: settings.senderAddress ?? this.config.defaultSender,
      to: order.email,
      subject: `Your order ${order.id} has shipped`,
      text: await this.promotions.footerFor(order.tenantId, this.now()),
    };

    for (let attempt = 1; attempt <= this.config.maxAttempts; attempt++) {
      const res = await this.http(new URL("send", this.config.apiUrl), {
        method: "POST",
        headers: { Authorization: `Bearer ${this.config.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
      if (res.ok) return;
      if (attempt < this.config.maxAttempts) await new Promise((r) => setTimeout(r, 1_000 * attempt));
    }
    throw new Error(`Could not send shipped email for ${order.id}`);
  }
}

// Composition root
// const notifier = new OrderNotifier(loadMailConfig(process.env), tenantStore, promotionService);
```

لم يعد في الصنف بيئة، أو سر، أو عميل، أو تقويم مخبوز. يعمل البناء نفسه في التجهيز مقابل نقطة نهاية بريد تجريبية وفي الإنتاج مقابل الحقيقية. وتدوير مفتاح الواجهة مهمة تشغيلية. ويطفئ مديرو الحسابات رسائل Acme في إعدادات المستأجر؛ ويجدول التسويق العروض دون إصدار. وفي الاختبارات، تمرر `http` مزيفًا و`now` ثابتًا، وهو [حقن التبعيات](../حقن-التبعيات/) عادي. ولاحظ أن `MAIL_API_URL` ينبغي أن ينتهي بشرطة مائلة (مثلًا `https://api.mailprovider.example/v3/`) حتى يُحَل `new URL("send", base)` تحته.

إن التُزم بسر أصلًا، فإزالته من الإصدار الأخير لا تكفي: يبقى في التاريخ وفي كل استنساخ. تعامل معه بوصفه مخترقًا، ودوّره لدى المزوّد، وبعدها فقط نظّف. ولإيقاف التالي، شغّل ماسح أسرار (مثل gitleaks، أو مسح الأسرار المدمج في مضيف الكود) في خطاف ما قبل الالتزام وفي التكامل المستمر، وابحث في قاعدة الكود عن مضيفين، ومعرّفات حسابات، وأسماء مستأجرين تبدو خاصة بالبيئة.

تحذيران. أولًا، لا تسرّب الأسرار إلى السجلات حين تسجل الإعداد عند بدء التشغيل؛ سجّل الأسماء والوجود، لا القيم. ثانيًا، لا تبالغ في التصحيح. نقل كل قيمة حرفية إلى الإعداد ينتج ملفات لا يفهمها أحد، وقيمًا لا تتغير فعلًا أبدًا، وفي النهاية لغة إعداد تعيد تنفيذ لغة البرمجة بشكل سيئ، وهو [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/). أخرِج قيمة حين يحتاج شخص غير المطور تغييرها، أو حين تختلف بين عمليات النشر، أو حين تكون سرًا.

## متى تستخدمه

الترميز الثابت الخيار الصحيح أكثر مما توحي به سمعته:

- **الثوابت الحقيقية.** الثوابت الفيزيائية والرياضية، وتحويلات الوحدات، ومعرّفات البروتوكولات، ورموز حالة HTTP لا تتغير. سمّها وأبقها في الكود.
- **قيم لا تتغير إلا مع الكود.** إن كان تغيير قيمة يتطلب أيضًا تغيير المنطق حولها، فمقبض الإعداد يتظاهر بالمرونة فقط.
- **افتراضات معقولة.** مهلة انتظار أو حجم صفحة افتراضي في الكود، قابل للتجاوز بالإعداد، يبقي النظام قابلًا للتشغيل دون أي إعداد.
- **السكربتات، والنماذج الأولية، والاختبارات.** ترحيل لمرة واحدة أو تجهيز اختبار بقيم حرفية أوضح من واحد يقرأ الإعداد.
- **الخيارات الحرجة أمنيًا.** خوارزميات التشفير المسموح بها أو أدنى إصدارات TLS كثيرًا ما تكون أكثر أمانًا مثبتة في الكود ومغيّرة عبر المراجعة، بدلًا من كشفها مقابض وقت تشغيل يمكن إضعافها.

## متى لا تستخدمه

- **بيانات الاعتماد والأسرار، دائمًا.** يجب ألا يُلتزم بالمفاتيح، وكلمات المرور، والرموز، والشهادات في التحكم بالمصادر أبدًا.
- **أي شيء يختلف بين البيئات.** المضيفون، والمنافذ، وأسماء الطوابير، وأسماء الحاويات التخزينية، ونقاط نهاية الميزات تنتمي إلى إعداد النشر.
- **قيم يضبطها المشغّلون تحت الضغط.** قد تحتاج مهل الانتظار، وأعداد إعادة المحاولة، وأحجام المجمّعات، وحدود المعدل إلى التغيير أثناء حادث دون إصدار.
- **قواعد عمل يملكها غير المهندسين.** ينبغي أن تكون الأسعار، والعروض، والعتبات، ونسب الضرائب بيانات يستطيع مالكوها رؤيتها وتغييرها.
- **سلوك خاص بالعملاء.** التفرعات على معرّف مستأجر أو عميل تنتمي إلى إعدادات المستأجر أو الاستحقاقات، لا إلى الشروط.
- **أي شيء له تاريخ انتهاء.** ينبغي أن يكون السلوك محدود الوقت مفتاحًا أو بيانات مجدولة، حتى لا يبقى بعد مرور التاريخ.

## أنماط ذات صلة

- [الرقم السحري](../الرقم-السحري/): رائحة الكود لقيمة حرفية بلا اسم. قد يكون الرقم السحري ثابتًا حقيقيًا لا يحتاج إلا اسمًا؛ والترميز الثابت يتعلق بقيم لا ينبغي أن تكون في الكود أصلًا.
- [استبدال القيمة الحرفية السحرية](../استبدال-القيمة-الحرفية-السحرية/): إعادة الهيكلة للقيم الحرفية التي تنتمي فعلًا إلى الكود.
- [التهيئة الخارجية](../التهيئة-الخارجية/): النمط لنقل القيم الخاصة بالبيئة خارج قطعة البناء.
- [تطبيق العوامل الاثني عشر](../تطبيق-العوامل-الاثني-عشر/): ينص عامله «Config» على قاعدة تخزين الإعداد في البيئة.
- [إدارة الأسرار](../إدارة-الأسرار/): حيث تذهب بيانات الاعتماد بدلًا من الكود المصدري.
- [مفتاح الميزة](../مفتاح-الميزة/): ينقل السلوك محدود الوقت أو الخاص بكل عميل من التفرعات المرمّزة ثابتًا.
- [حقن التبعيات](../حقن-التبعيات/): يمرر الإعداد، والساعات، والعملاء إلى الداخل، وهو ما يجعل الكود قابلًا للاختبار أيضًا.
- [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/): الإخفاق على الجانب الآخر، حين ينمو الإعداد إلى لغة برمجة ثانية.

## المراجع وقراءات إضافية

- Adam Wiggins، «The Twelve-Factor App: III. Config». <https://12factor.net/config>
- MITRE، «CWE-798: Use of Hard-coded Credentials»، Common Weakness Enumeration. <https://cwe.mitre.org/data/definitions/798.html>
- Microsoft، «External Configuration Store pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/external-configuration-store>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. يتضمن إعادة الهيكلة Replace Magic Literal. <https://refactoring.com/>
- Andrew Hunt وDavid Thomas، *The Pragmatic Programmer*، طبعة الذكرى العشرين، Addison-Wesley، 2019. يوصي موضوع «Configuration» بإضافة معاملات إلى تطبيقك بإعداد خارجي.
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010. عن إدارة الإعداد منفصلًا عن قطعة البناء.
- Wikipedia، «Hard coding». <https://en.wikipedia.org/wiki/Hard_coding>
- Wikipedia، «Softcoding». <https://en.wikipedia.org/wiki/Softcoding>
- Wikipedia، «Magic number (programming)». <https://en.wikipedia.org/wiki/Magic_number_(programming)>
