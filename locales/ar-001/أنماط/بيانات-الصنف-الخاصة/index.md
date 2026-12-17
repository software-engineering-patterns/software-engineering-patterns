---
title: بيانات الصنف الخاصة
slug: بيانات-الصنف-الخاصة
category: object-oriented-design
kind: pattern
summary: انقل السمات التي تُضبط مرة واحدة في الصنف إلى كائن بيانات منفصل ومغلق، حتى لا تستطيع حتى طرق الصنف نفسه تغييرها بعد الإنشاء.
aliases:
  - بيانات الصنف الخاصة
  - Private Class Data
tags:
  - encapsulation
  - structural
  - information-hiding
  - immutability
related:
  - الكائن-غير-القابل-للتغيير
  - كائن-القيمة
  - إخفاء-المعلومات
  - تغليف-السجل
  - إزالة-طريقة-التعيين
  - التذكار
  - البيانات-القابلة-للتغيير
---
# بيانات الصنف الخاصة

## ملخص

تقسم بيانات الصنف الخاصة الصنفَ إلى جزأين: كائن بيانات صغير يحمل السمات التي يجب أن تثبت بعد بناء الكائن، والصنف نفسه، الذي يحمل السلوك وأي حالة تتغير بشكل مشروع. ولا يكشف كائن البيانات إلا الوصول للقراءة، فلا يستطيع أحد بعد الإنشاء الكتابة فوق تلك السمات، بما في ذلك طرق الصنف الذي يملكها. وهي شكل ضيق ودفاعي من [التغليف](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) موجّه إلى الوصول للكتابة من الداخل.

## الغرض

التحكم في الوصول للكتابة إلى سمات الصنف، وفصل البيانات عن الطرق التي تستخدمها، وتغليف كيفية تهيئة تلك البيانات، ومنحك ضمان «نهائي بعد الإنشاء» في اللغات أو قواعد الشيفرة التي لا توفّره فيها معدّلات الوصول العادية.

## المشكلة

خذ عميل بوابة دفع في خدمة طلبات. يُبنى مرة واحدة عند بدء التشغيل بمعرّف تاجر، ومفتاح API، وعنوان URL أساسي، وعملة، وحد لكل عملية تحصيل. ويتتبع أيضًا قليلًا من الحالة التشغيلية، مثل عدد الإخفاقات المتتالية، يستخدمه للإبلاغ عن السلامة.

في البداية كل قيمة حقل عادي في الصنف. ثم تنمو قاعدة الشيفرة:

- يضيف أحدهم طريقة `useSandbox()` لاختبار تكامل. تعيد إسناد `this.baseUrl`. وينجح الاختبار. وبعد شهر يستدعيها سكربت دعم في الإنتاج على النسخة المشتركة، فيبدأ كل طلب في تلك العملية بضرب البيئة التجريبية.
- يفعل تغيير في التسجيل `logger.info(JSON.stringify(this))` لوصف العميل. ومفتاح API حقل، فيذهب إلى مجمّع السجلات.
- تدمج إعادة هيكلة طريقتين فيتسلل إسناد إلى `this.maxAmountCents` حيث كان المقصود متغيرًا محليًا. فيتغير الحد بصمت لكل عملية تحصيل لاحقة.

لم يساعد تعليم الحقول `private` في أي من هذه، لأن عمليات الكتابة الثلاث كلها تحدث داخل الصنف. فالوصول الخاص يحمي الصنف من عملائه. ولا يحمي الصنف من نفسه، وفي صنف طويل العمر له مساهمون كثيرون، «نفسه» شيفرة كثيرة.

## السياق والقوى المؤثرة

- **بعض السمات تهيئة، وبعضها حالة.** ينبغي ألا تتغير الهوية وبيانات الاعتماد والحدود أبدًا بعد الإنشاء. والعدادات والذواكر المؤقتة ومقابض الاتصالات تتغير طوال الوقت. والصنف الذي يخلط الاثنين يجعل كل حقل يبدو قابلًا للكتابة بالقدر نفسه.
- **قد تفتقر اللغة إلى «نهائي» لكل حقل.** لم يكن في JavaScript القديمة حقول خاصة إطلاقًا، والكلمتان المفتاحيتان `readonly` و`private` في TypeScript وقت الترجمة فقط. ويتجاوزهما مستدعو JavaScript العادية وتحويلات `as any` مباشرة.
- **قواعد التهيئة تنتمي إلى مكان واحد.** ينبغي أن يجري التحقق من صيغة معرّف التاجر أو مدى الحد مرة واحدة، لا أن تعيد تطبيقه كل طريقة قد تلمس القيمة.
- **الأسرار تحتاج إلى كشف مضبوط.** تريد أن يُستخدم مفتاح API، لا أن يُقرأ ويُمرَّر هنا وهناك، ولا أن يُسلسَل مصادفة بالتأكيد.
- **للأنواع الإضافية كلفة.** كل صنف إضافي لاتوجيه آخر للقرّاء. والصنف ذو العشرة أسطر والحقلين لا يكسب شيئًا من تقسيمه.

## الحل

أنشئ صنف بيانات منفصلًا يحمل السمات التي يجب ألا تتغير بعد الإنشاء. يأخذ مُنشئه كل قيمة، ويتحقق منها، ويخزّنها في حقول لا يمكن الكتابة إليها من الخارج. واكشف دوال قراءة للقيم التي يجوز للمستدعين قراءتها وطرقًا كاشفة للنية (مثل «ابنِ ترويسة التفويض») للقيم التي ينبغي أن يستخدموها فقط. ولا تضف ضوابط.

ينشئ الصنف الرئيسي نسخة واحدة من صنف البيانات أو يتلقاها ويحتفظ بها في حقل واحد للقراءة فقط. وتقرأ طرقه عبر تلك النسخة. وتبقى الحالة التشغيلية القابلة للتغيير حقولًا عادية في الصنف الرئيسي، حيث صارت قابليتها للتغيير واضحة لأنها الشيء الوحيد الذي يمكن أن يتغير.

المشاركون:

- **صنف البيانات** (مثل `GatewayData`): يملك السمات المحمية، ويتحقق منها عند الإنشاء، ويقدّم وصولًا للقراءة فقط.
- **الصنف الرئيسي** (مثل `PaymentGateway`): يملك السلوك. ويحمل مرجعًا إلى كائن البيانات وأي حالة قابلة للتغيير حقًا.
- **العميل**: يبني الصنف الرئيسي بالقيم الأولية ويستخدم سلوكه. ولا يرى كائن البيانات مباشرة أبدًا.

يطبّق النمط [إخفاء المعلومات](../إخفاء-المعلومات/) خطوة أعمق إلى الداخل: يعتمد الصنف الرئيسي على واجهة كائن البيانات، لا على حقول خام يمكنه الكتابة فوقها.

## البنية

```mermaid
classDiagram
    class PaymentGateway {
        -data: GatewayData
        -consecutiveFailures: number
        +charge(request) Promise~ChargeResult~
        +healthy boolean
        +describe() object
    }
    class GatewayData {
        -merchantId: string
        -apiKey: string
        -baseUrl: URL
        -maxAmountCents: number
        +constructor(settings)
        +merchantId string
        +maxAmountCents number
        +endpoint(path) URL
        +authorizationHeader() string
        +toJSON() object
    }
    class Client
    Client --> PaymentGateway : uses
    PaymentGateway *-- GatewayData : owns, reads only
```

يبني العميل `PaymentGateway` من الإعدادات. وتمرر البوابة تلك الإعدادات إلى `GatewayData`، التي تتحقق منها وتخزّنها. ومن ثم تقرأ البوابة عبر دوال القراءة والطرق المساعدة. وسهم التركيب أحادي الاتجاه وللقراءة فقط: لا توجد طريقة في `GatewayData` تغيّر شيئًا، فلا يستطيع أي مسار شيفرة في `PaymentGateway`، مهما تطور، تغيير معرّف التاجر أو المفتاح.

## مثال

صار في TypeScript حقول `#fields` خاصة وقت التشغيل، تسد الثغرة التي يتركها `private` مفتوحة. ويستخدمها صنف البيانات مع `readonly` و`Object.freeze`، فيصمد الضمان وقت الترجمة ووقت التشغيل.

```typescript
type Currency = "USD" | "EUR" | "GBP";

interface GatewaySettings {
  merchantId: string;
  apiKey: string;
  baseUrl: string;
  currency: Currency;
  maxAmountCents: number;
}

class GatewayData {
  readonly #merchantId: string;
  readonly #apiKey: string;
  readonly #baseUrl: URL;
  readonly #currency: Currency;
  readonly #maxAmountCents: number;

  constructor(settings: GatewaySettings) {
    if (!/^m_[a-z0-9]{8,}$/.test(settings.merchantId)) {
      throw new Error("merchantId must look like m_xxxxxxxx");
    }
    if (!Number.isInteger(settings.maxAmountCents) || settings.maxAmountCents <= 0) {
      throw new RangeError("maxAmountCents must be a positive integer");
    }
    this.#merchantId = settings.merchantId;
    this.#apiKey = settings.apiKey;
    this.#baseUrl = new URL(settings.baseUrl);
    this.#currency = settings.currency;
    this.#maxAmountCents = settings.maxAmountCents;
    Object.freeze(this);
  }

  get merchantId(): string { return this.#merchantId; }
  get currency(): Currency { return this.#currency; }
  get maxAmountCents(): number { return this.#maxAmountCents; }

  // Return a fresh URL so callers cannot mutate the stored one.
  endpoint(path: string): URL { return new URL(path, this.#baseUrl); }

  // The key is used, never handed out.
  authorizationHeader(): string { return `Bearer ${this.#apiKey}`; }

  toJSON() {
    return { merchantId: this.#merchantId, baseUrl: this.#baseUrl.href, currency: this.#currency };
  }
}
```

يحتفظ الصنف الرئيسي بكائن البيانات في حقل واحد للقراءة فقط ويُبقي حالته القابلة للتغيير منفصلة بوضوح:

```typescript
interface ChargeRequest { orderId: string; amountCents: number; cardToken: string }
interface ChargeResult { chargeId: string; status: "succeeded" | "declined" }

class PaymentGateway {
  readonly #data: GatewayData;
  readonly #http: typeof fetch;
  #consecutiveFailures = 0; // operational state: allowed to change

  constructor(settings: GatewaySettings, http: typeof fetch = fetch) {
    this.#data = new GatewayData(settings);
    this.#http = http;
  }

  async charge(request: ChargeRequest): Promise<ChargeResult> {
    const limit = this.#data.maxAmountCents;
    if (request.amountCents > limit) {
      throw new RangeError(`amount ${request.amountCents} exceeds limit ${limit}`);
    }
    const response = await this.#http(this.#data.endpoint("/v1/charges"), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: this.#data.authorizationHeader(),
        "idempotency-key": request.orderId,
      },
      body: JSON.stringify({
        merchant: this.#data.merchantId,
        currency: this.#data.currency,
        amount: request.amountCents,
        source: request.cardToken,
      }),
    });
    if (!response.ok) {
      this.#consecutiveFailures += 1;
      throw new Error(`charge failed with HTTP ${response.status}`);
    }
    this.#consecutiveFailures = 0;
    const body = (await response.json()) as { id: string; outcome: "succeeded" | "declined" };
    return { chargeId: body.id, status: body.outcome };
  }

  get healthy(): boolean { return this.#consecutiveFailures < 3; }

  describe() { return { ...this.#data.toJSON(), healthy: this.healthy }; }
}
```

استخدامه يشبه أي عميل آخر. ويظهر الفرق حين يحاول أحدهم فعل الشيء الخاطئ:

```typescript
const gateway = new PaymentGateway({
  merchantId: "m_7f3a9c21",
  apiKey: "sk_live_loaded_from_secret_store",
  baseUrl: "https://api.payments.example",
  currency: "USD",
  maxAmountCents: 500_000,
});

const result = await gateway.charge({ orderId: "ord_1042", amountCents: 12_999, cardToken: "tok_visa_4242" });
console.log(result.status);

console.log(JSON.stringify(gateway.describe()));
// {"merchantId":"m_7f3a9c21","baseUrl":"https://api.payments.example/","currency":"USD","healthy":true}

// A later "useSandbox" method has nothing to assign to:
// this.#data.baseUrl = ...  -> compile error: no setter, and #baseUrl is private to GatewayData
// this.#data = new GatewayData(...) -> compile error: #data is readonly
```

لا يظهر مفتاح API أبدًا في المخرجات المسلسلة، ولا يمكن أن ينجرف الحد، والحقل الوحيد الذي يتغير بعد الإنشاء هو عداد الإخفاقات، وهو بالضبط ما يتوقع القارئ أن يتغير.

## متى تستخدمه

- حين يملك كائن طويل العمر (عميل، أو جلسة، أو خدمة مهيأة) سمات يجب أن تبقى ثابتة طوال عمره، ويحرّر الصنف أشخاص كثيرون.
- حين ينبغي أن تكون الأسرار أو المعرّفات قابلة للاستخدام من الصنف لكن لا تُكشف أو يُعاد إسنادها أو تُسلسَل أبدًا.
- حين تعمل في لغة أو قاعدة شيفرة بلا عدم قابلية تغيير موثوقة لكل حقل (JavaScript القديمة، ولغات البرمجة النصية، وشيفرة يستهلكها مستدعون بلا أنواع) وتحتاج إلى ضمان وقت التشغيل.
- حين يخلط الصنف تهيئة تُضبط مرة واحدة مع حالة تتغير كثيرًا، وتريد أن يكون الفرق مرئيًا في بنية الشيفرة.
- حين يكون التحقق من القيم الأولية مبعثرًا على الطرق وتريده أن يجري مرة واحدة، عند الإنشاء.

## متى لا تستخدمه

- حين يمكن أن يكون الكائن كله غير قابل للتغيير. اجعله [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/) أو [كائن القيمة](../كائن-القيمة/) بدلًا من تقسيمه.
- حين يكون الصنف صغيرًا ويملكه شخص واحد. فـ`readonly #field` على الصنف نفسه تعطي حماية وقت الترجمة ووقت التشغيل نفسها دون نوع ثانٍ.
- حين يُقصد أن تتغير القيم. فإخفاؤها خلف دوال قراءة لإضافة ضوابط لاحقًا مراسم بلا فائدة.
- حين لا تحتاج إلا إلى منع المستدعين الخارجيين من تغيير سجل. فـ[تغليف السجل](../تغليف-السجل/) و[إزالة طريقة التعيين](../إزالة-طريقة-التعيين/) تعالجان ذلك بشكل أكثر مباشرة.
- في الحلقات الداخلية الحرجة للأداء حيث يهم اللاتوجيه الإضافي والكائنات المجمّدة بشكل قابل للقياس (نادر، لكن حلّل الأداء قبل الافتراض في أي اتجاه).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يمكن الكتابة فوق السمات التي تُضبط مرة واحدة، حتى من طرق الصنف نفسه | صنف إضافي للتسمية والقراءة والإبقاء متزامنًا مع الصنف الرئيسي |
| الحالة القابلة للتغيير منفصلة بوضوح عن التهيئة | تضيف دوال القراءة شيفرة متكررة، خاصة للحقول الكثيرة |
| يجري التحقق مرة واحدة، في مُنشئ واحد | يقرأ الصنف الرئيسي عبر قفزة إضافية، وهو ما يراه بعضهم صاخبًا |
| يمكن استخدام الأسرار دون كشفها أو سلسلتها | الحماية سطحية: الكائن القابل للتغيير المخزن (مصفوفة، أو Date، أو URL) يظل قابلًا للتغيير ما لم يُنسخ |
| يعمل ضمانًا وقت التشغيل، لا مجرد تلميح لمدقق الأنواع | زائد عن الحاجة إلى حد كبير في اللغات ذات معدّلات final أو readonly القوية لكل حقل |

التوتر المحوري بين ضمان بنيوي والبساطة. تعطي `readonly #field` في TypeScript الحديثة أصلًا أغلب ما اختُرع هذا النمط من أجله، ففي صنف صغير يكون النمط مبالغة. ويستحق مكانه حين يكون الصنف كبيرًا ومشتركًا، أو حين تكون البيانات التي تُضبط مرة واحدة مجموعة متماسكة تستحق التسمية، أو حين تريد السلسلة والتحقق ومعالجة الأسرار لتلك المجموعة في مكان واحد. استخدمه حدًا مقصودًا، لا غلافًا افتراضيًا حول كل حقل.

## ملاحظات التنفيذ

- **انسخ المدخلات والمخرجات القابلة للتغيير.** تخزين مصفوفة مستدعٍ أو `Date` يعني أن المستدعي ما زال يستطيع تغييرها. انسخ عند الدخول وأعِد نسخًا (أو عروضًا للقراءة فقط) عند الخروج. ويسميها بلوك النسخ الدفاعية.
- **جمّد كائن البيانات.** `Object.freeze(this)` في نهاية المُنشئ يوقف إضافة الخصائص وإعادة إسنادها وقت التشغيل. وهو سطحي، فتحتاج الكائنات المتداخلة إلى تجميدها أو نسخها.
- **فضّل الطرق الكاشفة للنية على دوال القراءة للقيم الحساسة.** `authorizationHeader()` أكثر أمانًا من `get apiKey()`، لأنها تحد ما يستطيع المستدعون فعله بالسر.
- **تحكّم في السلسلة.** طبّق `toJSON` على كائن البيانات، ولا تعتمد على تخطي `JSON.stringify` للحقول الخاصة وحده، إذ قد تحوّلها إعادة هيكلة لاحقة إلى حقول عامة.
- **اعرف أدوات لغتك.** في TypeScript، تختفي `private` و`readonly` وقت التشغيل؛ أما `#fields` فلا. وفي Java، تعطي حقول `final` كثيرًا من الضمان دون صنف منفصل. وفي C#، تفعل حقول `readonly` وخصائص `init`-only الشيء نفسه.
- **الاختبار.** اختبر تحقق صنف البيانات مباشرة. واختبر الصنف الرئيسي بـ`fetch` مزيفة وتحقق من السلوك ومن أن `describe()` والسجلات لا تحتوي السر أبدًا.
- **لا تخلطه بكائن المعاملات.** واجهة الإعدادات التي تجمع وسائط المُنشئ تتعلق بالراحة؛ أما بيانات الصنف الخاصة فتتعلق بمن يجوز له الكتابة بعد ذلك.

## استخدامات معروفة

- النمط موثّق بهذا الاسم في فهرس SourceMaking، الذي يسرده ضمن الأنماط البنيوية بغرض «التحكم في الوصول للكتابة إلى سمات الصنف».
- استخدمت شيفرة JavaScript المكتوبة قبل حقول الأصناف الخاصة عادةً الإغلاقات لحمل البيانات التي تُضبط مرة واحدة، معيدة كائنًا تستطيع طرقه قراءة القيم المأسورة لا إعادة إسنادها؛ و[نمط الوحدة](https://en.wikipedia.org/wiki/Module_pattern) أشهر أشكاله.
- تفصل عملاء حزم تطوير كثيرة كائن تهيئة غير قابل للتغيير عن العميل الذي يستخدمه. فحزمة AWS SDK لـJava 2.x، مثلًا، تبني عملاء خدمات غير قابلين للتغيير عبر بُناة، فلا يمكن إعادة إسناد منطقة العميل ومزوّد بيانات اعتماده بعد الإنشاء.

## أنماط ذات صلة

- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): يجعل الكائن كله غير قابل للتغيير؛ أما بيانات الصنف الخاصة فتجمّد فقط المجموعة الجزئية التي يجب ألا تتغير وتترك الحالة التشغيلية قابلة للتغيير.
- [كائن القيمة](../كائن-القيمة/): صنف البيانات كثيرًا ما يكون كائن قيمة في كل شيء إلا الاسم، يُقارن بمحتوياته وخاليًا من الهوية.
- [إخفاء المعلومات](../إخفاء-المعلومات/): المبدأ الذي يطبّقه هذا النمط داخل صنف واحد.
- [تغليف السجل](../تغليف-السجل/): إعادة الهيكلة التي تغلّف البيانات الخام في كائن بوصول مضبوط، خطوة أولى شائعة نحو هذا النمط.
- [إزالة طريقة التعيين](../إزالة-طريقة-التعيين/): إعادة الهيكلة التي تزيل الضوابط للحقول التي ينبغي أن تثبت بعد الإنشاء.
- [التذكار](../التذكار/): يحزم أيضًا حالة كائن في كائن منفصل، لكن لالتقاطها واستعادتها، لا لمنع الكتابة.
- [البيانات القابلة للتغيير](../البيانات-القابلة-للتغيير/): رائحة الشيفرة التي يحرس منها هذا النمط لمجموعة محددة من الحقول.

## المراجع وقراءات إضافية

- SourceMaking، «Private Class Data». <https://sourcemaking.com/design_patterns/private_class_data>
- David L. Parnas، «On the Criteria To Be Used in Decomposing Systems into Modules»، *Communications of the ACM*، 15(12)، 1972. الورقة المؤسسة لإخفاء المعلومات. <https://doi.org/10.1145/361598.361623>
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. انظر «Minimize the accessibility of classes and members» و«Minimize mutability» و«Make defensive copies when needed».
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. انظر «Encapsulate Record» و«Encapsulate Variable» و«Remove Setting Method». <https://martinfowler.com/books/refactoring.html>
- MDN Web Docs، «Private elements». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Private_elements>
- دليل TypeScript، «Classes»، يتناول `readonly` و`private` وحقول ECMAScript الخاصة. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- ويكيبيديا، «Encapsulation (computer programming)». <https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)>
