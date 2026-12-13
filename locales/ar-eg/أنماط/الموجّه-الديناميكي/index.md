---
title: الموجّه الديناميكي
slug: الموجّه-الديناميكي
category: enterprise-integration
kind: pattern
summary: موجّه تُبنى قواعد توجيهه وتُغيَّر وقت التشغيل برسائل تحكم من الوجهات نفسها.
aliases:
  - الموجّه الديناميكي
  - الموجّه ذاتي التهيئة
  - Dynamic Router
  - Self-Configuring Router
tags:
  - messaging
  - integration
  - routing
  - runtime-configuration
related:
  - الموجّه-القائم-على-المحتوى
  - موجّه-الرسائل
  - ناقل-التحكم
  - قائمة-المستلمين
  - مرشح-الرسائل
  - قسيمة-التوجيه
  - سجل-الخدمات
  - المستهلك-الانتقائي
---
# الموجّه الديناميكي

## ملخص

يوجّه الموجّه الديناميكي كل رسالة إلى وجهة بناءً على قواعد لا يملكها. تعلن الوجهات عن نفسها عبر قناة تحكم، قائلةً «أرسل لي الرسائل التي تطابق هذه الشروط»، وتنسحب لاحقًا بالطريقة نفسها. ويحفظ الموجّه تلك الإعلانات في قاعدة قواعد ويوجّه مقابلها، فتستطيع إضافة مستقبِلين، أو نقلهم، أو إزالتهم دون إعادة نشر الموجّه.

## أسماء أخرى

الموجّه ذاتي التهيئة. وفي بعض أطر العمل يُستخدم اسم «الموجّه الديناميكي» لفكرة مختلفة، موجّه يحسب القفزة التالية وقت التشغيل خطوة بخطوة؛ انظر ملاحظات التنفيذ.

## الغرض

الإبقاء على كفاءة قرار توجيه مركزي واحد، مع ترك مجموعة الوجهات ومسؤولياتها تتغير وقت التشغيل تحت تحكم الوجهات نفسها.

## المشكلة

تحسب شركة لوجستيات أسعار الشحن عبر محركات تسعير إقليمية: واحد لأمريكا الشمالية، وواحد للاتحاد الأوروبي، وواحد للمملكة المتحدة، ومحركات جديدة كلما توسعت الشركة. وتتدفق الطلبات عبر [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/) يربط جدول قواعده بلدان الوجهة بالمحرك الصحيح.

نجح ذلك حين كانت هناك ثلاثة محركات. والآن تطلق الفرق الإقليمية محركات وفق جداولها، وتقسم المناطق («تنتقل كندا إلى محركها الخاص الثلاثاء القادم»)، وتشغّل محركات مؤقتة أثناء الترحيلات. ويتطلب كل تغيير طلب سحب على الموجّه الذي يملكه فريق المنصة، ونشرًا، وتوقيتًا حذرًا حتى لا يرسل الموجّه الطلبات الكندية إلى محرك لم يعمل بعد، أو يواصل إرسالها إلى محرك أُغلق. ومرتين في ربع واحد، هبط طلب على طابور أُخرج من الخدمة وقبع هناك حتى اشتكى عميل.

صار الموجّه المكان الذي تتصادم فيه خطة إصدار كل منطقة. ومعرفة «أعالج كندا الآن» تنتمي إلى المحرك الكندي، لكن جدول التوجيه ينتمي إلى شخص آخر.

## السياق والقوى المؤثرة

- **التوجيه المركزي كفء.** قرار واحد لكل رسالة، يُتخذ في مكان واحد، يتجنب أن يفحص كل مستقبِل الحركة ويتجاهلها.
- **المعرفة المركزية عنق زجاجة.** الموجّه الذي يجب تحريره كلما تغيّر مستقبِل يقرن كل فريق مستقبِل بعملية إصدار واحدة.
- **يعرف المستقبِلون قدراتهم.** الفريق الذي يبني المحرك يعرف ما يعالجه ومتى يكون جاهزًا.
- **يأتي المستقبِلون ويذهبون.** تغيّر أحداث التوسع، والترحيلات، والإخفاقات مجموعة الوجهات دون أن يحرر أحد التهيئة.
- **قد تتعارض القواعد.** قد يطالب مستقبِلان بالرسائل نفسها؛ ويحتاج الموجّه سياسة لذلك.
- **قاعدة القواعد حالة.** يجب أن تنجو من إعادات تشغيل الموجّه ويجب ألا تواصل التوجيه إلى مستقبِلين ماتوا دون أن يودّعوا.

## الحل

أعطِ الموجّه دخلين: قناة الرسائل العادية، وقناة تحكم. يرسل المستقبِلون رسائل تحكم إلى الموجّه: اشتراكًا يسمّي قناتهم ويصف الرسائل التي يريدونها، وإلغاء اشتراك حين يتوقفون. ويخزّن الموجّه الاشتراكات في قاعدة قواعد ويوجّه كل رسالة واردة بتقييمها مقابل القواعد الحالية.

المشاركون:

- **قناة الدخل**: تحمل الرسائل المطلوب توجيهها.
- **قناة التحكم**: تحمل رسائل الاشتراك وإلغائه من المستقبِلين. وكثيرًا ما تكون جزءًا من [ناقل التحكم](../ناقل-التحكم/).
- **الموجّه الديناميكي**: يصون قاعدة القواعد من رسائل التحكم ويوجّه كل رسالة مقابلها.
- **قاعدة القواعد**: المجموعة الحالية من أزواج (المعايير، الوجهة)، محفوظة حتى تنجو من إعادات التشغيل.
- **المستقبِلون**: يشتركون بمعاييرهم عند البدء، ويجددون إن انتهت صلاحية الاشتراكات، ويلغون الاشتراك عند الإيقاف.

لأن القواعد تصل رسائلَ، يجب أن تكون بيانات، لا شيفرة: قائمة بلدان، أو قيمة ترويسة، أو تعبيرًا بلغة مقيّدة. ويفسّرها الموجّه.

يحتاج الموجّه أيضًا سياسة تعارض. والخيارات الشائعة: يفوز أول اشتراك، أو تفوز القاعدة الأكثر تحديدًا، أو تفوز أعلى أولوية معلنة، أو رفض الاشتراك المتداخل كليًا. ويرسل متغير [قائمة المستلمين](../قائمة-المستلمين/) من هذا النمط إلى كل مستقبِل مطابق بدلًا من اختيار واحد، ما يتجنب التعارضات حين يكون البث مقبولًا.

مقارنة بجيرانه: للموجّه القائم على المحتوى سلوك التوجيه نفسه بجدول قواعد ثابت؛ ويترك [المستهلك الانتقائي](../المستهلك-الانتقائي/) كل مستقبِل يرشح قناة مشتركة، فلا موجّه أصلًا؛ ويسجّل [سجل الخدمات](../سجل-الخدمات/) أين تعيش الخدمات لاستدعاءات الطلب والاستجابة، وهو القريب المتزامن لقاعدة قواعد الموجّه الديناميكي.

## البنية

```mermaid
sequenceDiagram
    participant CA as Canada engine
    participant NA as North America engine
    participant CC as Control channel
    participant DR as Dynamic Router
    participant IN as Rate requests
    NA->>CC: subscribe(countries=US,CA,MX, channel=rates.na)
    CC->>DR: update rule base
    IN->>DR: request for CA
    DR->>NA: route to rates.na
    CA->>CC: subscribe(countries=CA, priority=10, channel=rates.ca)
    CC->>DR: update rule base
    IN->>DR: request for CA
    DR->>CA: route to rates.ca (higher priority)
```

يشترك محرك أمريكا الشمالية أولًا ويتلقى الطلبات الكندية. وحين يعمل محرك كندا الجديد، يشترك بقاعدة أضيق وأولوية أعلى، ويبدأ الموجّه إرسال الطلبات الكندية إلى هناك بلا أي نشر. وإن ألغى محرك كندا اشتراكه أو انتهى عقد إيجاره، تعود الحركة الكندية إلى أمريكا الشمالية تلقائيًا.

## مثال

يخزّن الموجّه الاشتراكات بعقد إيجار. ويجب أن يجدد المستقبِلون قبل انتهاء عقد الإيجار، فالمستقبِل الذي ينهار دون إلغاء اشتراكه يختفي من قاعدة القواعد وحده.

```typescript
interface Message<T> {
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

// Rules travel as data over the control channel.
type Criteria =
  | { kind: "header-in"; header: string; values: string[] }
  | { kind: "header-equals"; header: string; value: string };

type ControlMessage =
  | { type: "subscribe"; subscriberId: string; channel: string; criteria: Criteria; priority: number; leaseMs: number }
  | { type: "unsubscribe"; subscriberId: string };

interface Subscription {
  subscriberId: string;
  channel: string;
  criteria: Criteria;
  priority: number;
  expiresAt: number;
}

function matches(criteria: Criteria, headers: Record<string, string>): boolean {
  const actual = headers[criteria.header];
  if (actual === undefined) return false;
  return criteria.kind === "header-in" ? criteria.values.includes(actual) : actual === criteria.value;
}

export class DynamicRouter<T> {
  private readonly rules = new Map<string, Subscription>();

  constructor(
    private readonly resolveChannel: (name: string) => Channel<T>,
    private readonly unroutable: Channel<T>,
    private readonly persist: (rules: Subscription[]) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {}

  async onControl(message: ControlMessage): Promise<void> {
    if (message.type === "subscribe") {
      this.rules.set(message.subscriberId, {
        subscriberId: message.subscriberId,
        channel: message.channel,
        criteria: message.criteria,
        priority: message.priority,
        expiresAt: this.now() + message.leaseMs,
      });
    } else {
      this.rules.delete(message.subscriberId);
    }
    await this.persist([...this.rules.values()]);
  }

  async route(message: Message<T>): Promise<string | undefined> {
    const now = this.now();
    const candidates = [...this.rules.values()]
      .filter((s) => s.expiresAt > now && matches(s.criteria, message.headers))
      .sort((a, b) => b.priority - a.priority || a.subscriberId.localeCompare(b.subscriberId));

    const winner = candidates[0];
    if (!winner) {
      await this.unroutable.send(message);
      return undefined;
    }
    await this.resolveChannel(winner.channel).send(message);
    return winner.subscriberId;
  }

  restore(saved: Subscription[]): void {
    for (const s of saved) this.rules.set(s.subscriberId, s);
  }
}
```

يشترك كل محرك تسعير عند البدء، ويجدد على مؤقّت بجزء من مدة عقد إيجاره، ويلغي اشتراكه عند الإيقاف اللطيف. ولا يعرف الموجّه نفسه شيئًا عن المناطق أبدًا؛ لا يعرف إلا الترويسات، والأولويات، وأسماء القنوات.

```typescript
interface RateRequest { shipmentId: string; weightGrams: number; destinationCountry: string }

// Router process
const router = new DynamicRouter<RateRequest>(
  (name) => channel<RateRequest>(name),
  channel<RateRequest>("rates.unroutable"),
  (rules) => ruleStore.save("rate-router", rules),
);
router.restore(await ruleStore.load("rate-router"));
subscribe<ControlMessage>("rates.router.control", (m) => router.onControl(m.body));
subscribe<RateRequest>("rates.requests", async (m) => {
  await router.route(m);
});

// Canada rating engine process
const control = channel<ControlMessage>("rates.router.control");
const LEASE_MS = 30_000;

async function announce(): Promise<void> {
  await control.send({
    headers: {},
    body: {
      type: "subscribe",
      subscriberId: "rating-engine-ca",
      channel: "rates.ca",
      criteria: { kind: "header-in", header: "destination-country", values: ["CA"] },
      priority: 10,
      leaseMs: LEASE_MS,
    },
  });
}

await announce();
const renewal = setInterval(() => void announce(), LEASE_MS / 3);

process.once("SIGTERM", async () => {
  clearInterval(renewal);
  await control.send({ headers: {}, body: { type: "unsubscribe", subscriberId: "rating-engine-ca" } });
});

declare function channel<T>(name: string): Channel<T>;
declare function subscribe<T>(name: string, handler: (message: Message<T>) => Promise<void>): void;
declare const ruleStore: {
  save(key: string, rules: Subscription[]): Promise<void>;
  load(key: string): Promise<Subscription[]>;
};
```

يُبقي التوجيه على ترويسة (`destination-country`) تقييم القواعد رخيصًا ويُبقي الموجّه مستقلًا عن صيغة جسم كل رسالة. ويعني كسر التعادل الحتمي على معرّف المشترك أن موجّهين بقاعدة القواعد نفسها يتخذان الاختيار نفسه، وهذا مهم إن شغّلت أكثر من نسخة موجّه.

## متى تستخدمه

- حين يُضاف المستقبِلون، أو يُزالون، أو يُعاد تحديد نطاقهم كثيرًا، وينبغي أن يستطيع مالكوهم فعل ذلك دون تغيير الموجّه.
- حين لا تزال تريد قرار توجيه واحدًا لكل رسالة، بدلًا من أن يفحص كل مستقبِل تدفقًا مشتركًا.
- حين يستطيع المستقبِلون وصف ما يعالجونه بمعايير بسيطة مدفوعة بالبيانات.
- حين تشغّل ترحيلات أو تسليمات تدريجية تنتقل فيها مسؤولية مجموعة جزئية من الرسائل من مستقبِل إلى آخر.
- حين يكون لديك مسبقًا قناة تحكم أو [ناقل التحكم](../ناقل-التحكم/) وتريد أن يشارك التوجيه فيها.

## متى لا تستخدمه

- حين تكون مجموعة الوجهات صغيرة ومستقرة. فـ[الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/) بجدول قواعد مراجَع أبسط وأسهل استدلالًا.
- حين لا يكون المستقبِلون جديرين بالثقة. فأي مكوّن يستطيع إرسال رسائل تحكم يستطيع إعادة توجيه الحركة إلى نفسه، فتحتاج قناة التحكم مصادقة وتفويضًا قد لا يكونان لديك.
- حين تحتاج القواعد شيفرة اعتباطية. فشحن محمولات قابلة للتنفيذ عبر قناة مشكلة أمان وإصدارات.
- حين يدعم الوسيط مسبقًا مرشحات لكل اشتراك. فترك المستقبِلين يرشحون بـ[المستهلك الانتقائي](../المستهلك-الانتقائي/) أو قواعد اشتراك الوسيط يحقق فك اقتران مشابهًا بلا موجّه مخصص.
- حين تحتاج الرسالة نفسها لتصل إلى كل مستقبِل مهتم. فاستخدم قناة نشر واشتراك أو [قائمة المستلمين](../قائمة-المستلمين/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يغيّر المستقبِلون التوجيه بلا عمليات نشر للموجّه | لم يعد سلوك التوجيه ظاهرًا في التحكم بالمصدر |
| قرار توجيه واحد كفء لكل رسالة | قاعدة القواعد حالة يجب حفظها، وتكرارها، وإنهاء صلاحيتها |
| يخرج المستقبِلون المنهارون تلقائيًا بعقود الإيجار | ينشئ توقيت عقود الإيجار نوافذ تذهب فيها الرسائل إلى مستقبِل ميت أو إلى لا مكان |
| يدعم التسليمات التدريجية عبر الأولويات | تحتاج الاشتراكات المتعارضة سياسة واضحة موثقة |
| يلائم طبيعيًا حافلة التحكم واكتشاف الخدمات | قناة التحكم سطح هجوم حساس أمنيًا |

التوتر المحوري بين المرونة وقابلية التنبؤ. يمكن مراجعة الموجّه الثابت: افتح الملف، فتعرف أين تذهب الرسالة. وسلوك الموجّه الديناميكي يعتمد على أي اشتراكات وصلت مؤخرًا، وهذا قوي أثناء الترحيلات ومربك أثناء الحوادث. عوّض بالوضوح. اكشف قاعدة القواعد الحالية عبر نقطة نهاية إدارية، وسجّل كل تغيير اشتراك، وسجّل أي قاعدة وجّهت كل رسالة (مثلًا بـ[تاريخ الرسالة](../تاريخ-الرسالة/))، حتى يكون لـ«لماذا ذهب هذا إلى هناك؟» إجابة.

## ملاحظات التنفيذ

- **استخدم عقود الإيجار، لا رسائل إلغاء الاشتراك فقط.** تنهار العمليات دون أن تودّع. وإنهاء صلاحية الاشتراكات التي لا تُجدَّد يُبقي قاعدة القواعد صادقة.
- **احفظ قاعدة القواعد.** بعد إعادة تشغيل، يرسل موجّه بقاعدة قواعد فارغة كل شيء إلى القناة غير القابلة للتوجيه حتى يجدد المستقبِلون. استعِدها من التخزين، أو اجعل المستقبِلين يعيدون الإعلان حين يشير الموجّه إلى أنه أعاد التشغيل.
- **اجعل كسر التعادل حتميًا.** رتّب بالأولوية، ثم بمفتاح مستقر، حتى تتفق نسخ الموجّه المتعددة.
- **أمّن قناة التحكم.** صادق المشتركين وقيّد أي قنوات ومعايير يجوز لكلٍّ المطالبة بها.
- **أبقِ المعايير بسيطة.** مساواة الترويسات، وعضوية المجموعات، والبادئات تغطي أغلب الحالات وسهلة التحقق. وتجنب لغة تعبيرات عامة ما لم تحتجها.
- **اعرف تصادم التسمية.** يحسب Dynamic Router EIP الأساسي في Apache Camel نقطة النهاية التالية مرارًا حتى يعيد null، ما يتصرف أشبه بـ[قسيمة التوجيه](../قسيمة-التوجيه/) ديناميكية. ومكوّن Dynamic Router المنفصل في Camel، بقناة تحكمه، يطابق النمط الموصوف هنا.
- **اختبر سباقات الاشتراك.** حاكِ اشتراكًا يصل بينما تُوجّه رسالة، وعقد إيجار ينتهي في منتصف تسليم، ومشتركين يطالبان بالمفتاح نفسه.

## استخدامات معروفة

- يتيح مكوّن Dynamic Router في Apache Camel (المتاح منذ Camel 3.15) للمشاركين الاشتراك وإلغاءه عبر قناة تحكم بمحمول وURI نقطة نهاية، متبعًا النمط عن كثب.
- تستطيع موجّهات Spring Integration تغيير ربطات قنواتها وقت التشغيل، بما في ذلك عبر حافلة تحكم، ويسمّيها توثيقها موجّهات ديناميكية.
- تتلقى شبكات الخدمات والوكلاء مثل Envoy تهيئة التوجيه وقت التشغيل عبر واجهات الاكتشاف البرمجية (بروتوكول xDS)، فتتغير المسارات كلما سجّلت الخدمات وألغت تسجيلها؛ وهذه الفكرة نفسها مطبقة على حركة الطلبات.

## أنماط ذات صلة

- [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/): النسخة الثابتة، بجدول قواعد يملكه الموجّه.
- [موجّه الرسائل](../موجّه-الرسائل/): العائلة العامة لمكونات التوجيه.
- [ناقل التحكم](../ناقل-التحكم/): قناة الإدارة التي تسافر عبرها الاشتراكات عادةً.
- [قائمة المستلمين](../قائمة-المستلمين/): يمكن جعلها ديناميكية بالطريقة نفسها، مرسلةً إلى كل مشترك مطابق.
- [مرشح الرسائل](../مرشح-الرسائل/): ما سيحتاجه كل مستقبِل بلا موجّه؛ والاشتراكات مرشحات محفوظة مركزيًا.
- [قسيمة التوجيه](../قسيمة-التوجيه/): تحسب مسارًا كاملًا مقدمًا وتربطه بالرسالة.
- [سجل الخدمات](../سجل-الخدمات/): النظير في الطلب والاستجابة لقاعدة قواعد تُصان ذاتيًا.
- [المستهلك الانتقائي](../المستهلك-الانتقائي/): يدفع القرار إلى المستقبِلين بدلًا من جمع قواعدهم في موجّه.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> يعرّف الموجّه الديناميكي وقناة تحكمه.
- Gregor Hohpe، «Dynamic Router»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DynamicRouter.html>
- Gregor Hohpe، «Control Bus»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- توثيق Apache Camel، مكوّن «Dynamic Router». <https://camel.apache.org/components/latest/dynamic-router-component.html>
- توثيق Apache Camel، «Dynamic Router» EIP (الأساسي). <https://camel.apache.org/components/latest/eips/dynamicRouter-eip.html>
- مرجع Spring Integration، «Routers»، بما في ذلك القسم عن الموجّهات الديناميكية. <https://docs.spring.io/spring-integration/reference/router.html>
- Chris Richardson، «Pattern: Service registry»، microservices.io. <https://microservices.io/patterns/service-registry.html>
- توثيق Envoy، «xDS REST and gRPC protocol». <https://www.envoyproxy.io/docs/envoy/latest/api-docs/xds_protocol>
