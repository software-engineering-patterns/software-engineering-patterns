---
title: اللاتوجيه المباشر
slug: اللاتوجيه-المباشر
category: grasp
kind: pattern
summary: ضع كائنًا وسيطًا بين مكوّنين حتى يتعاونا دون أن يعتمد أحدهما على الآخر مباشرة.
aliases:
  - اللاتوجيه المباشر
  - مستوى اللاتوجيه
  - Indirection
  - Level of Indirection
tags:
  - grasp
  - responsibility-assignment
  - coupling
  - object-oriented-design
related:
  - الاقتران-المنخفض
  - الاصطناع-الخالص
  - التغيرات-المحمية
  - المحوّل
  - الوسيط
  - الواجهة
  - الرجل-الوسيط
  - مبدأ-عكس-التبعية
---
# اللاتوجيه المباشر

## ملخص

يسند اللاتوجيه المباشر مسؤولية إلى كائن وسيط مهمته الوقوف بين مكوّنين آخرين، حتى لا يعتمد أحدهما على الآخر مباشرة. فبدلًا من أن تستدعي خدمة الطلبات حزمة تطوير البرمجيات (SDK) لمورّد رسائل قصيرة، تستدعي مُخطِرًا، ويستدعي المُخطِر المورّد. يمتص الوسيط التغيير، والكلفة قفزة إضافية للقراءة عبرها.

## أسماء أخرى

مستوى اللاتوجيه (Level of Indirection). والفكرة أقدم بكثير من [GRASP](https://en.wikipedia.org/wiki/GRASP_(object-oriented_design))، مجموعة كريغ لارمان من أنماط إسناد المسؤوليات. نسب بتلر لامبسون (Butler Lampson)، في محاضرة جائزة تورنغ، إلى [ديفيد ويلر](https://en.wikipedia.org/wiki/David_Wheeler_(computer_scientist)) (David Wheeler) عبارة «Any problem in computer science can be solved with another level of indirection» (أي مشكلة في علوم الحاسوب يمكن حلها بمستوى آخر من اللاتوجيه)، بينما تنسبها مصادر أقدم إلى روجر نيدهام (Roger Needham). وتُعرف الآن بـ[المبرهنة الأساسية لهندسة البرمجيات](https://en.wikipedia.org/wiki/Fundamental_theorem_of_software_engineering)، وترافقها عادةً لازمة فكاهية: «باستثناء مشكلة كثرة مستويات اللاتوجيه».

## الغرض

فصل المكوّنات التي تحتاج إلى التعاون بتوجيه تفاعلها عبر وسيط، حتى لا يتموج تغيير في جانب (مورّد جديد، أو بروتوكول جديد، أو مصدر بيانات جديد) إلى الجانب الآخر.

## المشكلة

يرسل متجر إلكتروني رسائل إلى العملاء: تأكيدات الطلبات، وتحديثات الشحن، وإعادة تعيين كلمات المرور، وتنبيهات عودة المنتجات إلى المخزون. بنى كل ميزة فريق مختلف، واستدعى كل فريق مورّدي المراسلة مباشرة. تستورد وحدة الدفع حزمة تطوير مورّد البريد الإلكتروني. وتستورد وحدة الشحن حزمة تطوير مورّد الرسائل القصيرة، وللعملاء الذين اختاروها، حزمة تطوير إشعارات الهاتف. ولوحدة الحساب شيفرة بريدها الخاصة بحلقة إعادة محاولة مختلفة قليلًا.

ثم تحدث ثلاثة أشياء في ربع سنة واحد. تشترط الشؤون القانونية أن تحترم كل رسالة قائمة إلغاء اشتراك واحدة مركزية. ويرفع مورّد الرسائل القصيرة أسعاره، وتريد الأعمال تبديل المزوّدين في بلدين. ويطلب الدعم سجلًا بكل رسالة أُرسلت إلى عميل. وكل تغيير صار يلمس كل وحدة ترسل رسائل. وأنواع المورّد (`SendMessageRequest`، ورموز أخطائه، وترويسات حدود معدله) منتشرة عبر شيفرة الأعمال. ولا يستطيع أحد أن يقول بيقين كم مكانًا يرسل رسائل قصيرة، لأن الطريقة الوحيدة لمعرفة ذلك البحث في الشيفرة عن اسم حزمة المورّد.

الوحدات مقترنة مباشرة بالمورّدين. ولا شيء بينها يستطيع امتصاص سياسة، أو تبديل، أو تدقيق.

## السياق والقوى المؤثرة

- **يريد العملاء التعبير عن النية، لا الآليات.** «أخبر هذا العميل أن طلبه شُحن» هو ما يهم الدفع والشحن. وأي مورّد، وأي قناة، وأي سياسة إعادة محاولة يستخدمون، فشأن غيرهم.
- **يتغير المزوّدون بجدولهم الخاص.** يرفع المورّدون الأسعار، ويهملون الواجهات البرمجية، ويتعطلون. وتُعاد كتابة الخدمات الداخلية.
- **السياسة العابرة تحتاج إلى مكان واحد تعيش فيه.** إلغاء الاشتراك، وساعات الهدوء، والتدقيق، والتقييد تنطبق على كل رسالة. وإن استدعى كل عميل المورّد مباشرة، فيجب أن يطبّقها كل عميل.
- **الاتصالات متعددة إلى متعدد تتضاعف.** مع خمسة مرسلين وثلاث قنوات، تنشئ الاستدعاءات المباشرة حتى خمسة عشر اقترانًا. والوسيط يحوّل ذلك إلى ثمانية.
- **كل قفزة تكلّف شيئًا.** تضيف كل طبقة شيفرة للقراءة، ومكانًا للأخطاء، وتأخيرًا محتملًا، واسمًا يجب أن يتعلمه القرّاء.
- **الاستدعاءات المباشرة أسهل تتبعًا.** «اذهب إلى التعريف» على استدعاء مباشر يحط على الشيفرة التي تعمل.

## الحل

أسند مسؤولية التوسط بين المكوّنات إلى كائن وسيط. يعتمد العملاء على الوسيط. ويعتمد الوسيط على المزوّدين، أو الأفضل، على واجهات يطبّقها المزوّدون. فيتركز الاقتران الذي كان منتشرًا عبر كل زوج من المكوّنات في مكان واحد، تستطيع تغييره مرة واحدة.

يسرد لارمان اللاتوجيه المباشر واحدًا من أنماط GRASP ويعطيه المشكلة «أين تُسند مسؤولية، لتجنب الاقتران المباشر بين شيئين (أو أكثر)؟». وإجابته إعطاء تلك المسؤولية لكائن وسيط. وكثيرًا ما يكون الوسيط [الاصطناع الخالص](../الاصطناع-الخالص/)، صنفًا مخترعًا للغرض (فـ`Notifier` ليس شيئًا سيتعرف عليه عميل)، لكنه قد يكون أيضًا كائن مجال يجلس طبيعيًا في الوسط.

المشاركون هم:

- **العملاء**: المكوّنات التي تحتاج إلى خدمة، مثل `CheckoutService` و`ShippingService`.
- **الوسيط**: الكائن الذي يتحدثون إليه، مثل `Notifier`. يملك التوجيه، والسياسة، والترجمة.
- **المزوّدون**: المكوّنات التي تقوم بالعمل، مثل بوابة بريد إلكتروني أو رسائل قصيرة. وفي الحالة المثلى تجلس خلف واجهات صغيرة يعرّفها الوسيط.

اللاتوجيه المباشر آلية عامة، وعدة أنماط في الفهرس أشكال محددة منه:

- [المحوّل](../المحوّل/) لاتوجيه يترجم واجهة إلى أخرى.
- [الواجهة](../الواجهة/) لاتوجيه يبسّط الوصول إلى نظام فرعي كامل.
- [الوسيط](../الوسيط/) لاتوجيه ينسّق أقرانًا كثيرين حتى لا يشير بعضهم إلى بعض.
- [الوكيل](../الوكيل/) لاتوجيه يتحكم في الوصول إلى كائن بالواجهة نفسها.
- يضيف [حقن التبعيات](../حقن-التبعيات/) و[مبدأ عكس التبعية](../مبدأ-عكس-التبعية/) اللاتوجيه على مستوى الأنواع: تعتمد الشيفرة عالية المستوى على واجهة بدلًا من صنف ملموس.

ما يفصل اللاتوجيه المباشر عن [التغيرات المحمية](../التغيرات-المحمية/) هو الغاية مقابل الوسيلة. التغيرات المحمية هي الهدف: منع تغيير متوقع من الإضرار ببقية النظام. واللاتوجيه المباشر إحدى الطرق الرئيسية لبلوغه. ويمكنك إضافة لاتوجيه دون حماية أي شيء (غلاف تمرير)، ويمكنك حماية التغيرات دون كائن وسيط (بيانات تهيئة، أو بروتوكول مستقر).

## البنية

```mermaid
classDiagram
    class CheckoutService
    class ShippingService
    class Notifier {
        +notify(customerId, message) Promise~DeliveryResult[]~
    }
    class Channel {
        <<interface>>
        +kind ChannelKind
        +send(address, message) Promise~void~
    }
    class EmailChannel
    class SmsChannel
    class PreferencesStore {
        <<interface>>
        +forCustomer(customerId) Promise~Preferences~
    }
    CheckoutService --> Notifier
    ShippingService --> Notifier
    Notifier --> Channel : routes to
    Notifier --> PreferencesStore : checks opt-outs
    Channel <|.. EmailChannel
    Channel <|.. SmsChannel
```

لا يعرف العملاء إلا `Notifier`. يبحث المُخطِر عن تفضيلات العميل، ويطبّق السياسة، ويوجّه الرسالة إلى كل قناة مسموحة. والقنوات محوّلات صغيرة حول حزم تطوير المورّدين. وتبديل مورّدي الرسائل القصيرة يعني كتابة تطبيق `SmsChannel` جديد وتغيير سطر توصيل واحد. وإضافة التدقيق تعني تحرير المُخطِر. ولا يصل أي التغييرين إلى الدفع أو الشحن.

## مثال

يعرّف الوسيط الأشكال التي يحتاجها من المزوّدين، فلا تتسرب أنواع المورّدين إلى الأعلى أبدًا:

```typescript
type ChannelKind = "email" | "sms" | "push";

interface OutboundMessage {
  template: "order-confirmed" | "order-shipped" | "password-reset" | "back-in-stock";
  subject: string;
  body: string;
  transactional: boolean; // transactional messages ignore marketing opt-outs
}

interface Preferences {
  addresses: Partial<Record<ChannelKind, string>>;
  optedOut: ReadonlySet<ChannelKind>;
}

interface PreferencesStore {
  forCustomer(customerId: string): Promise<Preferences>;
}

interface Channel {
  readonly kind: ChannelKind;
  send(address: string, message: OutboundMessage): Promise<void>;
}

interface DeliveryResult { channel: ChannelKind; ok: boolean; error?: string }
```

المُخطِر هو حيث تعيش السياسة والتوجيه. وهو المكان الوحيد الذي يعرف أي القنوات موجودة:

```typescript
class Notifier {
  readonly #channels: ReadonlyMap<ChannelKind, Channel>;

  constructor(
    channels: readonly Channel[],
    private readonly preferences: PreferencesStore,
    private readonly audit: (entry: { customerId: string; template: string; results: DeliveryResult[] }) => void,
  ) {
    this.#channels = new Map(channels.map((c) => [c.kind, c]));
  }

  async notify(customerId: string, message: OutboundMessage): Promise<DeliveryResult[]> {
    const prefs = await this.preferences.forCustomer(customerId);
    const targets = [...this.#channels.values()].filter((c) => {
      const address = prefs.addresses[c.kind];
      if (!address) return false;
      return message.transactional || !prefs.optedOut.has(c.kind);
    });

    const results = await Promise.all(
      targets.map(async (channel): Promise<DeliveryResult> => {
        try {
          await channel.send(prefs.addresses[channel.kind]!, message);
          return { channel: channel.kind, ok: true };
        } catch (err) {
          return { channel: channel.kind, ok: false, error: err instanceof Error ? err.message : String(err) };
        }
      }),
    );

    this.audit({ customerId, template: message.template, results });
    return results;
  }
}
```

كل قناة محوّل صغير. تغلّف هذه واجهة HTTP لمورّد؛ وتبديل المورّدين يعني كتابة صنف آخر بالقيمة `kind` نفسها:

```typescript
class HttpSmsChannel implements Channel {
  readonly kind = "sms";
  constructor(private readonly baseUrl: string, private readonly apiKey: string, private readonly sender: string) {}

  async send(address: string, message: OutboundMessage): Promise<void> {
    const response = await fetch(new URL("/v1/messages", this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ from: this.sender, to: address, text: message.body }),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`SMS vendor returned ${response.status}`);
  }
}

class ConsoleEmailChannel implements Channel {
  readonly kind = "email";
  async send(address: string, message: OutboundMessage): Promise<void> {
    console.log(`[email to ${address}] ${message.subject}`);
  }
}
```

صار العملاء يصرّحون بالنية ولا شيء غيرها:

```typescript
class ShippingService {
  constructor(private readonly notifier: Notifier) {}

  async markShipped(orderId: string, customerId: string, trackingUrl: string): Promise<void> {
    // ...update shipment state...
    await this.notifier.notify(customerId, {
      template: "order-shipped",
      subject: `Order ${orderId} is on its way`,
      body: `Track your parcel: ${trackingUrl}`,
      transactional: true,
    });
  }
}

const preferences: PreferencesStore = {
  forCustomer: async () => ({ addresses: { email: "sam@example.com", sms: "+15555550123" }, optedOut: new Set(["sms"]) }),
};

const notifier = new Notifier(
  [new ConsoleEmailChannel(), new HttpSmsChannel("https://sms.vendor.example", "key-from-config", "ShopCo")],
  preferences,
  (entry) => console.log("audit", JSON.stringify(entry)),
);

await new ShippingService(notifier).markShipped("ord-1001", "cust-7", "https://track.example/abc");
```

كل متطلب من المشكلة يحط الآن في صنف واحد. قائمة إلغاء الاشتراك المركزية هي `PreferencesStore`. وتبديل المورّد `Channel` جديدة. وسجل الدعم استدعاء الرد `audit`. ولم يتغير الشحن ولا الدفع.

## متى تستخدمه

- حين يتحدث عدة عملاء إلى النظام الخارجي نفسه، وتريد مكانًا واحدًا تغيّره حين يتغير ذلك النظام.
- حين يجب أن تنطبق السياسة (الموافقة، والحصص، والتدقيق، وإعادة المحاولة، والمهل) بشكل موحد على كل استدعاء من نوع معيّن.
- حين يشكّل العملاء والمزوّدون شبكة متعدد إلى متعدد، وسيقلل وسيط عدد الاتصالات.
- حين تكون واجهة مزوّد محرجة، أو غير مستقرة، أو غريبة عن مجالك، وتريد ترجمتها مرة واحدة.
- حين تحتاج إلى درز للاختبار: يمكن استبدال الوسيط أو واجهات مزوّديه بمزيفات.
- حين تتوقع استبدال مزوّد (مورّد، أو قاعدة بيانات، أو خدمة داخلية) خلال عمر الشيفرة.

## متى لا تستخدمه

- حين سيمرر الوسيط الاستدعاءات دون تغيير. فالغلاف بلا سياسة أو ترجمة أو توجيه [الرجل الوسيط](../الرجل-الوسيط/)؛ أزله بـ[إزالة الرجل الوسيط](../إزالة-الرجل-الوسيط/).
- حين يوجد عميل واحد ومزوّد واحد، كلاهما تحت سيطرتك، ولا علامة على أن أيًا منهما سيتغير. فالاستدعاء المباشر أبسط، ويمكنك إدخال اللاتوجيه لاحقًا حين يظهر التغيير.
- حين يهم التأخير أو التخصيص في مسار ساخن أكثر من المرونة، والقفزة قابلة للقياس. فالاستدعاء الافتراضي رخيص، لكن وكيل الشبكة أو حد التسلسل ليس كذلك.
- حين تضيف طبقات «للمرونة» دون تغيير محدد في الذهن. فذلك [العمومية التخمينية](../العمومية-التخمينية/)، ويجعل كل قارئ مستقبلي يدفع الثمن.
- حين سيخفي اللاتوجيه إخفاقات يجب أن يعالجها العميل. فالوسيط الذي يبتلع الأخطاء لإبقاء واجهته نظيفة يحوّل المشكلات المرئية إلى صامتة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتغير العملاء والمزوّدون باستقلال | كائن إضافي للتسمية والإيجاد والفهم |
| تعيش السياسة العابرة في مكان واحد | تتبع استدعاء يعني القفز عبر الطبقات؛ وقد يحط «اذهب إلى التعريف» على واجهة |
| تنهار الاقترانات متعدد إلى متعدد إلى متعدد إلى واحد وواحد إلى متعدد | قد يصبح الوسيط عنق زجاجة أو [كائن الإله](../كائن-الإله/) إن امتص عملًا غير مترابط |
| درز طبيعي لبدائل الاختبار والاستبدال | قد تضيف كل طبقة تأخيرًا، خصوصًا عبر حدود العمليات |
| تبقى أنواع المزوّدين وغرائبهم خارج شيفرة الأعمال | واجهات الوسيط سيئة الاختيار تسرّب تفاصيل المزوّد على أي حال، فتعطي كلفة بلا فائدة |

التوتر المحوري بين الفصل والمباشرة. كل مستوى من اللاتوجيه يشتري لك مكانًا لامتصاص التغيير ويحمّلك ثمنه في المقروئية وأحيانًا في الأداء. وتستحق الطبقات كلفتها حين تحمل قرارات حقيقية: التوجيه، أو الترجمة، أو السياسة، أو واجهة مستقرة فوق أخرى غير مستقرة. وهي كلفة خالصة حين لا تفعل إلا التمرير. وعادة جيدة أن تسأل ما الذي سيتغير لو حذفت الوسيط. إن كانت الإجابة «لا شيء سوى عبارات الاستيراد»، فاحذفه.

## ملاحظات التنفيذ

- **دع الوسيط يملك واجهاته.** `Channel` أعلاه تعرّفها حاجات المُخطِر، لا أي مورّد. وهذا [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): تملك الوحدة عالية المستوى التجريد، وتطبّقه الوحدات منخفضة المستوى.
- **أبقِ مسؤولية واحدة لكل وسيط.** المُخطِر الذي ينسّق الفواتير أيضًا ويدير الجلسات كائن إلهي يرتدي اسم وسيط. استخدم [التماسك العالي](../التماسك-العالي/) فحصًا.
- **لا تسرّب أنواع المزوّد عبر الوسيط.** إن اضطر العملاء إلى استيراد رموز أخطاء المورّد لمعالجة إخفاقات المُخطِر، فالاقتران ما زال موجودًا. ترجم الأخطاء إلى أنواعك.
- **قرّر المتزامن مقابل غير المتزامن عن قصد.** الكائن داخل العملية أخف الأشكال. والطابور بين العميل والمزوّد لاتوجيه أقوى (فصل زمني إضافة إلى فصل الأنواع) بسلوك إخفاق مختلف جدًا.
- **عُدّ الطبقات.** من المتحكم إلى الخدمة إلى المدير إلى البوابة إلى العميل إلى حزمة التطوير ست قفزات لاستدعاء HTTP واحد. وينبغي أن يكون لكلٍّ منها سبب تستطيع ذكره.
- **اختبر عند الوسيط.** أغلب المنطق المثير (التوجيه، والسياسة) يعيش هناك، فاختبره بمزوّدين مزيفين، وامنح كل محوّل مزوّد اختبار عقد ضيقًا خاصًا به.

## استخدامات معروفة

- تستخدم أنظمة التشغيل [الذاكرة الافتراضية](https://en.wikipedia.org/wiki/Virtual_memory): تستخدم البرامج عناوين افتراضية، ويربطها جدول الصفحات بالذاكرة الفيزيائية، فيستطيع نظام التشغيل نقل الصفحات ومشاركتها وتبديلها دون أن تلاحظ البرامج.
- يضيف نظام أسماء النطاقات لاتوجيهًا بين أسماء الخدمات وعناوين IP، فتستطيع الخوادم الانتقال دون أن يتغير العملاء.
- تضع واجهات الوصول إلى قواعد البيانات مثل [Java Database Connectivity](https://en.wikipedia.org/wiki/Java_Database_Connectivity) (JDBC) وODBC واجهة مشغّل بين التطبيقات ومنتجات قواعد البيانات.
- تشمل أمثلة لارمان نفسه `TaxCalculatorAdapter` يجلس بين نظام نقاط بيع ومنتجات حساب الضرائب الخارجية.
- تضع وسطاء الرسائل مثل RabbitMQ وApache Kafka قناة بين المنتجين والمستهلكين، ما يفصلهم في الهوية وفي الزمن.

## أنماط ذات صلة

- [الاقتران المنخفض](../الاقتران-المنخفض/): الهدف الذي يخدمه اللاتوجيه المباشر عادةً؛ يقلل الوسيط عدد التبعيات المباشرة وقوتها.
- [الاصطناع الخالص](../الاصطناع-الخالص/): كثيرًا ما يكون الوسيط صنفًا مخترعًا؛ ويشرح الاصطناع الخالص لماذا يُقبل اختراعه.
- [التغيرات المحمية](../التغيرات-المحمية/): المبدأ الأوسع؛ واللاتوجيه المباشر إحدى أكثر آلياته شيوعًا.
- [المحوّل](../المحوّل/): لاتوجيه مهمته ترجمة واجهة إلى أخرى.
- [الوسيط](../الوسيط/): لاتوجيه ينسّق أقرانًا كثيرين حتى لا يشير بعضهم إلى بعض أبدًا.
- [الواجهة](../الواجهة/): لاتوجيه يقدّم نقطة دخول بسيطة واحدة إلى نظام فرعي.
- [الرجل الوسيط](../الرجل-الوسيط/): رائحة الشيفرة للاتوجيه الذي لا يفعل شيئًا سوى التمرير.
- [مبدأ عكس التبعية](../مبدأ-عكس-التبعية/): لاتوجيه عبر تجريدات تملكها الوحدة عالية المستوى.

## المراجع وقراءات إضافية

- Craig Larman، *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*، الطبعة الثالثة، Prentice Hall، 2004. يقدّم فصل «GRASP: More Objects with Responsibilities» اللاتوجيه المباشر مع الاصطناع الخالص وتعدد الأشكال والتغيرات المحمية.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المحوّل والجسر والواجهة والوسيط والوكيل كلها أشكال متخصصة من اللاتوجيه.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. تصف «Middle Man» و«Hide Delegate» و«Remove Middle Man» متى يساعد اللاتوجيه ومتى يضر. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، «Gateway»، في Catalog of Patterns of Enterprise Application Architecture. كائن يغلّف الوصول إلى نظام خارجي. <https://martinfowler.com/eaaCatalog/gateway.html>
- Robert C. Martin، *Agile Software Development, Principles, Patterns, and Practices*، Prentice Hall، 2002. مبدأ عكس التبعية واستخدامه التجريدات وسطاء.
- Butler W. Lampson، «Principles for Computer System Design»، محاضرة جائزة تورنغ لعام 1992، أُلقيت عام 1993. تنسب إلى ديفيد ويلر العبارة عن اللاتوجيه. <https://bwlampson.site/Slides/TuringLecture.htm>
- ويكيبيديا، «Indirection». <https://en.wikipedia.org/wiki/Indirection>
- ويكيبيديا، «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
