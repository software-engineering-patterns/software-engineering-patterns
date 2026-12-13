---
title: المحوّل
slug: المحوّل
category: object-oriented-design
kind: pattern
summary: حوّل واجهة صنف موجود إلى الواجهة التي تتوقعها شيفرتك، حتى تعمل أصناف ذات واجهات غير متوافقة معًا دون تغيير.
aliases:
  - المحوّل
  - الغلاف
  - Adapter
  - Wrapper
tags:
  - gof
  - structural
  - integration
  - wrapper
related:
  - الواجهة
  - المزخرف
  - الوكيل
  - الجسر
  - طبقة-مكافحة-الفساد
  - حاوية-المحوّل
  - محوّل-القناة
  - المعمارية-السداسية
---
# المحوّل

## ملخص

يضع المحوّل كائنًا مترجمًا صغيرًا بين شيفرتك وصنف لا تناسب واجهته. تستدعي شيفرتك الواجهة التي صُممت حولها؛ ويحوّل المحوّل كل استدعاء إلى ما يحتاجه الصنف الآخر (أسماء طرق مختلفة، وأشكال وسائط، ووحدات، واصطلاحات أخطاء، واستدعاءات رد بدلًا من الوعود) ويترجم النتيجة عائدًا. ولا يتغير أي من الطرفين.

## أسماء أخرى

الغلاف (Wrapper)، وهو الاسم البديل في كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns). ويُستخدم «الغلاف» أيضًا بتساهل لـ[المزخرف](../المزخرف/) و[الوكيل](../الوكيل/)، اللذين يغلّفان كائنًا دون تغيير واجهته، لذا تستخدم هذه الصفحة اسم «المحوّل».

## الغرض

تحويل واجهة صنف إلى واجهة أخرى يتوقعها العملاء. يتيح المحوّل لأصناف أن تعمل معًا ما كانت لتعمل معًا لولاه بسبب عدم توافق واجهاتها. واجهة العميل تأتي أولًا؛ ويُكيَّف المُحوَّل ليناسبها، لا العكس.

## المشكلة

يرسل منتج حجز المواعيد لديك تذكيرات بالرسائل القصيرة. وكُتبت وحدة الإشعارات وفق واجهة صغيرة صممها فريقك:

```typescript
interface SmsSender {
  send(message: { to: string; body: string }): Promise<{ providerMessageId: string }>;
}
```

يُستبدل مورّد الرسائل القصيرة الحالي بآخر أرخص في بعض الدول. ولا تشبه مجموعة تطوير البرمجيات (SDK) الخاصة به لـNode.js واجهتك في شيء. فهي قائمة على استدعاءات الرد. وتريد أرقام الهواتف دون علامة `+` في أولها. وتسمّي الرسالة `text` وتحدها بـ459 حرفًا (ثلاثة مقاطع). وتبلّغ عن الإخفاق عبر رموز حالة رقمية في استدعاء رد ناجح بدلًا من الأخطاء، وبعض هذه الرموز يعني «حاول مجددًا» بينما يعني بعضها الآخر «هذا الرقم لن يعمل أبدًا».

يمكنك تغيير وحدة الإشعارات لتستدعي مجموعة التطوير الجديدة مباشرة. وحينها ستحتاج الوحدة إلى `if` لكل مورّد، وستتسرب أنواع المورّدين إلى شيفرة نطاقك، وسيتعين على مجدول التذكيرات (الذي يعيد المحاولة عند الإخفاقات العابرة) أن يتعلم مجموعة ثانية من رموز الأخطاء. ولا يمكنك تغيير مجموعة التطوير أيضًا؛ فهي شيفرة شخص آخر، وستحدّثها لاحقًا. واجهتان، كلتاهما معقولة، ولا تقبل أي منهما أن تتزحزح.

## السياق والقوى المؤثرة

- **لشيفرتك واجهة مستقرة تعتمد عليها.** صُممت حول احتياجاتك ويستخدمها مستدعون كثيرون.
- **مكوّن موجود يؤدي المهمة بواجهة مختلفة.** نادرًا ما تطابق مجموعات التطوير الخارجية والوحدات القديمة وخدمات الفرق الأخرى أشكالك.
- **لا تستطيع أو لا ينبغي أن تغيّر أيًّا من الطرفين.** فأحدهما خارجي؛ والآخر يتشاركه مستدعون كثيرون.
- **عدم التطابق يتجاوز الأسماء.** فالوحدات والتنسيقات واصطلاحات الأخطاء والاستدعاءات المتزامنة مقابل غير المتزامنة وأساليب التقسيم إلى صفحات كلها تختلف.
- **المورّدون يتغيرون.** تريد تبديل المزوّدين دون لمس المستدعين.
- **لكل طبقة ترجمة كلفة.** فهي شيفرة أكثر، ومكان آخر للأخطاء، وأحيانًا معلومات مفقودة.

## الحل

اكتب صنفًا يطبّق الواجهة التي يتوقعها عميلك (الهدف) ويحمل مرجعًا إلى الكائن غير المتوافق (المُحوَّل). تترجم كل طريقة في الهدف وسائطها، وتستدعي المُحوَّل، وتترجم النتيجة أو الخطأ عائدًا. ويتلقى العميل المحوّل كأنه أي تطبيق آخر للهدف.

المشاركون هم:

- **الهدف**: الواجهة التي يستخدمها العميل، وهي هنا `SmsSender`.
- **العميل**: شيفرة مكتوبة وفق الهدف، وهي هنا خدمة التذكيرات.
- **المُحوَّل**: الصنف الموجود ذو الواجهة غير المتوافقة، وهو هنا عميل مجموعة تطوير المورّد.
- **المحوّل**: يطبّق الهدف ويفوّض إلى المُحوَّل، مترجمًا في الاتجاهين.

يصف الكتاب شكلين. *محوّل الكائن* يحمل المُحوَّل حقلًا ويفوّض إليه، وهو شكل [تركيب الكائنات](https://en.wikipedia.org/wiki/Object_composition) المعروض هنا والذي ستستخدمه دائمًا تقريبًا. و*محوّل الصنف* يرث من المُحوَّل ويطبّق الهدف في الوقت نفسه؛ وهو يحتاج إلى وراثة متعددة أو إلى مُحوَّل يكون صنفًا يمكنك توسيعه، ويربط المحوّل بالتفاصيل الداخلية للمُحوَّل. وفي TypeScript فضّل محوّلات الكائنات.

يسهل الخلط بين المحوّل وجيرانه البنيويين، لذا يفيد أن تقارنها بما تفعله بالواجهة. المحوّل *يغيّر* واجهة لتطابق واجهة موجودة. و[الواجهة](../الواجهة/) *تعرّف واجهة جديدة أبسط* فوق نظام فرعي كامل. و[المزخرف](../المزخرف/) *يحتفظ* بالواجهة ويضيف سلوكًا. و[الوكيل](../الوكيل/) *يحتفظ* بالواجهة ويتحكم في الوصول. و[الجسر](../الجسر/) يُصمم مسبقًا ليتيح للتجريد والتطبيق أن يتغيرا منفصلين، بينما يُطبَّق المحوّل عادةً لاحقًا ليجعل القطع الموجودة تتلاءم.

## البنية

```mermaid
classDiagram
    class ReminderService {
        +remind(appointment)
    }
    class SmsSender {
        <<interface>>
        +send(message) Promise~SendResult~
    }
    class QuickTextSmsAdapter {
        -client: QuickTextClient
        +send(message) Promise~SendResult~
    }
    class QuickTextClient {
        +sendMessage(params, callback)
    }
    class FakeSmsSender {
        +send(message) Promise~SendResult~
    }
    ReminderService --> SmsSender : uses
    SmsSender <|.. QuickTextSmsAdapter
    SmsSender <|.. FakeSmsSender
    QuickTextSmsAdapter --> QuickTextClient : delegates and translates
```

لا يعتمد `ReminderService` إلا على `SmsSender`. يطبّق `QuickTextSmsAdapter` تلك الواجهة ويحمل `QuickTextClient` الخاص بالمورّد، فيحوّل كل `send` إلى استدعاء `sendMessage` ونتيجة استدعاء الرد إلى وعد. ويطبّق كائن مزيّف الهدف نفسه للاختبارات، ويحصل المورّد التالي على محوّله الخاص.

## مثال

مجموعة تطوير المورّد كما تُشحن. لم تكتبها ولا تغيّرها؛ ولا يهم منها هنا إلا تصريحات أنواعها.

```typescript
// From the vendor package's type declarations
interface QuickTextParams { msisdn: string; text: string; sender: string; validityMinutes?: number }
interface QuickTextResponse { status: number; ref?: string; detail?: string }
declare class QuickTextClient {
  constructor(options: { accountId: string; token: string });
  sendMessage(params: QuickTextParams, callback: (err: Error | null, res?: QuickTextResponse) => void): void;
}
```

واجهتك الهدف وأخطاء النطاق التي يفهمها منطق إعادة المحاولة لديك:

```typescript
interface OutgoingSms { to: string; body: string }
interface SendResult { providerMessageId: string }

interface SmsSender {
  send(message: OutgoingSms): Promise<SendResult>;
}

class TransientSmsError extends Error { readonly retryable = true }
class PermanentSmsError extends Error { readonly retryable = false }
```

المحوّل. كل ترجمة تعيش هنا: تنسيق الهاتف، وأسماء الحقول، وحد الطول، واستدعاء الرد إلى وعد، ورموز الحالة إلى أخطاء محددة الأنواع.

```typescript
class QuickTextSmsAdapter implements SmsSender {
  private static readonly MAX_LENGTH = 459;

  constructor(private readonly client: QuickTextClient, private readonly senderId: string) {}

  async send({ to, body }: OutgoingSms): Promise<SendResult> {
    if (!/^\+[1-9]\d{7,14}$/.test(to)) throw new PermanentSmsError(`Not an E.164 number: ${to}`);

    const text = body.length > QuickTextSmsAdapter.MAX_LENGTH
      ? body.slice(0, QuickTextSmsAdapter.MAX_LENGTH - 3) + "..."
      : body;

    const res = await new Promise<QuickTextResponse>((resolve, reject) => {
      this.client.sendMessage({ msisdn: to.slice(1), text, sender: this.senderId, validityMinutes: 60 }, (err, response) => {
        if (err) reject(new TransientSmsError(`QuickText network error: ${err.message}`, { cause: err }));
        else if (!response) reject(new TransientSmsError("QuickText returned no response"));
        else resolve(response);
      });
    });

    return QuickTextSmsAdapter.toResult(res);
  }

  private static toResult(res: QuickTextResponse): SendResult {
    switch (res.status) {
      case 0:
        return { providerMessageId: res.ref ?? "unknown" };
      case 14: // throttled
      case 51: // carrier temporarily unavailable
        throw new TransientSmsError(`QuickText status ${res.status}: ${res.detail ?? ""}`);
      default: // invalid number, blocked, opted out, and so on
        throw new PermanentSmsError(`QuickText status ${res.status}: ${res.detail ?? ""}`);
    }
  }
}
```

لأن `send` دالة `async`، يصل كل إخفاق، سواء كان خطأ تحقق أو خطأ شبكة من استدعاء الرد أو رمز حالة سيئًا، إلى المستدعي وعدًا مرفوضًا يحمل أحد نوعي أخطاء نطاقك.

لا يعرف العميل شيئًا عن المورّدين. فهو يعتمد على الهدف وعلى أنواع أخطائك:

```typescript
interface Appointment { id: string; ownerPhone: string; petName: string; startsAt: Date; clinicName: string }

class ReminderService {
  constructor(private readonly sms: SmsSender, private readonly maxAttempts = 3) {}

  async remind(a: Appointment): Promise<"sent" | "undeliverable"> {
    const body = `Reminder: ${a.petName} has an appointment at ${a.clinicName} on ${a.startsAt.toLocaleString("en-US")}. Reply C to confirm.`;
    for (let attempt = 1; ; attempt++) {
      try {
        await this.sms.send({ to: a.ownerPhone, body });
        return "sent";
      } catch (e) {
        if (e instanceof PermanentSmsError) return "undeliverable";
        if (attempt >= this.maxAttempts) throw e;
        await new Promise((r) => setTimeout(r, 2 ** attempt * 250));
      }
    }
  }
}

// Composition root
const quickText = new QuickTextClient({ accountId: process.env.QT_ACCOUNT!, token: process.env.QT_TOKEN! });
const reminders = new ReminderService(new QuickTextSmsAdapter(quickText, "PAWCLINIC"));
await reminders.remind({
  id: "apt_311", ownerPhone: "+14155550123", petName: "Biscuit", startsAt: new Date("2026-04-02T15:30:00Z"), clinicName: "Mission Vet",
});
```

حين يصل المورّد التالي، يحصل على محوّله الخاص، ولا يتغير `ReminderService`. تستخدم الاختبارات `SmsSender` مزيّفًا، وتشغّل مجموعة صغيرة من اختبارات العقود كل محوّل مقابل بيئة التجربة لدى المورّد للتأكد من أن الترجمة تظل صحيحة حين تُحدَّث مجموعة التطوير.

المحوّلات ليست أصنافًا دائمًا. فالدالة التي تحوّل اصطلاح استدعاء إلى آخر محوّل أيضًا: تكيّف `util.promisify` في Node.js أي دالة بأسلوب استدعاء الرد لتعيد وعدًا، و`map` على استجابات واجهة برمجة تطبيقات تعيد تسمية الحقول محوّل صغير للبيانات.

## متى تستخدمه

- حين تريد استخدام صنف موجود (مجموعة تطوير مورّد، أو وحدة قديمة، أو عميل فريق آخر) لا تطابق واجهته الواجهة التي تعتمد عليها شيفرتك.
- حين تصمم منفذًا في [المعمارية السداسية](../المعمارية-السداسية/) وتحتاج إلى تطبيقات ملموسة تربطه بتقنية حقيقية.
- حين تتوقع تبديل المزوّدين وتريد حصر غرائب كل مزوّد في صنف واحد.
- حين تحتاج إلى تحويل اصطلاحات الاستدعاء: استدعاءات الرد إلى وعود، والتدفقات إلى متكررات غير متزامنة، والمتزامن إلى غير المتزامن، وواجهات الصفحات إلى متكررات.
- حين تريد جعل عدة أصناف متشابهة لكن مختلفة الشكل قابلة للاستخدام عبر واجهة واحدة.
- حين تنتقل من واجهة قديمة إلى جديدة وتريد أن يواصل المستدعون العمل بينما تبدّل التطبيق من تحتهم.

## متى لا تستخدمه

- حين تتحكم في الطرفين ويكون عدم التطابق صغيرًا. غيّر أحدهما؛ فالمحوّل لا يفعل سوى الحفاظ على تناقض كان بوسعك إزالته.
- حين يكون الهدف تبسيط نظام فرعي كبير ومعقد لمستدعيك. فتلك [الواجهة](../الواجهة/)، حتى لو كانت الواجهات المبسطة والمحوّلات كثيرًا ما تجلس جنبًا إلى جنب.
- حين يختلف نموذج النظام الآخر بأكمله عن نموذجك، لا واجهته فقط (مفاهيم ودورات حياة وثوابت مختلفة). فلن يحتمل صنف محوّل واحد تلك الترجمة؛ بل تحتاج إلى [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/)، المبنية من محوّلات ومترجمات وواجهات مبسطة.
- حين تريد إضافة سلوك (تخزين مؤقت، أو تسجيل، أو إعادة محاولة) دون تغيير الواجهة. فذلك [المزخرف](../المزخرف/) أو [الوكيل](../الوكيل/).
- حين لا تناسب قدرات المُحوَّل الهدف إطلاقًا. إذا احتاج المحوّل إلى تزييف نصف الطرق أو رمي «غير مدعوم»، فالواجهة الهدف خاطئة.
- حين تُدمج على مستوى البنية التحتية، كأن تكشف مقاييس تطبيق قديم بتنسيق قياسي. فذلك [حاوية المحوّل](../حاوية-المحوّل/)، وهو نمط نشر، لا صنف.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| إعادة استخدام شيفرة موجودة دون تعديلها | طبقة لاتوجيه إضافية في كل استدعاء |
| غرائب المورّدين والشيفرة القديمة محصورة في صنف واحد | قد تفقد الترجمة معلومات (تفاصيل الأخطاء، والميزات الإضافية) قد يحتاجها المستدعون |
| يعتمد المستدعون على واجهة صممتها وتملكها | تخفي المحوّلات الفروق في الأداء، كاستدعاء يبدو رخيصًا لكنه يجري ثلاثة طلبات شبكة |
| يمكن تبديل المزوّدين أو تشغيلهم جنبًا إلى جنب | محوّلات كثيرة لمورّدين كثيرين تعني ترجمات كثيرة يجب إبقاؤها صحيحة عبر تحديثات مجموعات التطوير |
| يجعل عمليات الدمج قابلة للاختبار عبر كائنات مزيّفة للهدف | قد يصعب على المُحوَّل التالي تلبية واجهة هدف شكّلها مُحوَّل واحد |

التوتر المحوري بين العزل والأمانة. كلما ترجم المحوّل أكثر، كانت شيفرتك أكثر حماية من نموذج الطرف الآخر، وفُقد أو تسطّح المزيد من تفاصيل ذلك الطرف وقدراته. والمحوّل الجيد يترجم بالضبط ما يحتاجه هدفك، ويحوّل الأخطاء إلى فئات يتصرف بناءً عليها مستدعوك، ويُبقي الخطأ الأصلي مرفقًا (كما في `cause` أعلاه) لأغراض التشخيص. وحين تجد نفسك تضيف إلى الهدف طرقًا لا يدعمها إلا مُحوَّل واحد، فأعد النظر في الهدف، لا في المحوّل.

## ملاحظات التنفيذ

- **صمّم الهدف أولًا.** شكّله مما يحتاجه عميلك، ثم كيّف المُحوَّلات لتناسبه. فالواجهة المنسوخة من مجموعة تطوير المورّد الأول لا تفعل سوى نقل الترابط.
- **ترجم الأخطاء عن قصد.** حوّل إخفاقات المُحوَّل إلى مجموعة صغيرة من أنواع أخطاء النطاق يستطيع المستدعون التصرف بناءً عليها (قابل لإعادة المحاولة، دائم، مدخلات غير صالحة)، واحفظ الأصلي عبر `cause`.
- **أبقِ المحوّلات رفيعة.** ترجمة فقط: لا قواعد أعمال. فإن تسلل المنطق، فسيتكرر في المحوّل التالي.
- **اكتب اختبارات العقود.** مجموعة اختبارات واحدة معاملها المحوّل، تُشغَّل على بيئة التجربة لكل مورّد، تلتقط انحراف الترجمة عند تحديثات مجموعات التطوير.
- **المحوّلات ثنائية الاتجاه.** أحيانًا يجب أن يطبّق المحوّل الواجهتين كلتيهما حتى يرى نظامان فرعيان الكائن نفسه كلٌّ بطريقته؛ وهذا وارد في كتاب GoF، لكن اجعله نادرًا.
- **المحوّلات القابلة للتوصيل.** حين يجب أن يعمل مكوّن مع مُحوَّلات كثيرة، فاقبل دوال صغيرة (مثل `getLabel: (item: T) => string`) بدلًا من اشتراط صنف محوّل كامل لكل منها. هكذا تكيّف كثير من مكوّنات القوائم في واجهات المستخدم بيانات اعتباطية.
- **سمِّه باسم المُحوَّل.** يقول `QuickTextSmsAdapter` أي مورّد يغلّف وأي منفذ يطبّق، وهذا يساعد حين يتعايش عدة محوّلات.

## استخدامات معروفة

- يكيّف `java.io.InputStreamReader` في Java تدفق `InputStream` الموجّه بالبايتات مع واجهة `Reader` الموجّهة بالمحارف، ويكيّف `Arrays.asList` مصفوفة مع واجهة `List`.
- تكيّف `util.promisify` في Node.js الدوال بأسلوب استدعاء الرد لتصبح دوالًا تعيد وعودًا.
- تكيّف وحدات الجسر في SLF4J الاستدعاءات الموجهة إلى واجهات تسجيل أخرى (مثل Apache Commons Logging وjava.util.logging) لتمر إلى SLF4J.
- يستخدم عميل HTTP المسمّى Axios محوّلات ليعرض واجهة طلبات واحدة فوق XMLHttpRequest في المتصفح ووحدة `http` في Node.js.
- المثال المحفّز في كتاب Design Patterns محرر رسوم يكيّف صنف `TextView` موجودًا مع واجهة `Shape` الخاصة به.

## أنماط ذات صلة

- [الواجهة](../الواجهة/): تعرّف واجهة جديدة أبسط فوق نظام فرعي؛ أما المحوّل فيجعل واجهة موجودة تطابق واجهة لديك أصلًا.
- [المزخرف](../المزخرف/): يحتفظ بالواجهة ويضيف سلوكًا؛ أما المحوّل فيغيّر الواجهة.
- [الوكيل](../الوكيل/): يحتفظ بالواجهة ويتحكم في الوصول إلى الموضوع.
- [الجسر](../الجسر/): يفصل التجريد عن التطبيق بالتصميم، مسبقًا؛ أما المحوّل فيوفّق بين أصناف موجودة لاحقًا.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): طبقة ترجمة كاملة بين سياقات محددة، تُبنى عادةً من محوّلات وواجهات مبسطة.
- [حاوية المحوّل](../حاوية-المحوّل/): نمط النشر السحابي الذي يوحّد الواجهة الخارجية للحاوية، الفكرة نفسها على مستوى البنية التحتية.
- [محوّل القناة](../محوّل-القناة/): يربط تطبيقًا بنظام مراسلة، وهو قريبه من أنماط التكامل.
- [المعمارية السداسية](../المعمارية-السداسية/): مبنية على المنافذ والمحوّلات؛ وكل محوّل مُقاد فيها نسخة من هذا النمط.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للمحوّل في الفهرس، بما في ذلك محوّلات الأصناف والكائنات.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يقارن الفصل الخاص بالمحوّل والواجهة المبسطة بينهما.
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. انظر «Extract Adapter» و«Unify Interfaces with Adapter».
- Alistair Cockburn، «Hexagonal Architecture»، 2005، الذي يصف التطبيقات منافذ تحيط بها محوّلات.
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. يعرض فصل Anti-Corruption Layer المحوّلات بوصفها إحدى لبناتها.
- Microsoft، «Anti-corruption Layer pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Node.js، «Util»، توثيق Node.js، قسم `util.promisify`. <https://nodejs.org/api/util.html>
- Refactoring.Guru، «Adapter». <https://refactoring.guru/design-patterns/adapter>
- ويكيبيديا، «Adapter pattern». <https://en.wikipedia.org/wiki/Adapter_pattern>
