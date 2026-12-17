---
title: وسيط الرسائل
slug: وسيط-الرسائل
category: enterprise-integration
kind: pattern
summary: وجّه الرسائل بين تطبيقات كثيرة عبر محور مركزي واحد يتلقى كل رسالة، ويحدد وجهاتها، ويترجمها عند الحاجة، ويحوّلها.
aliases:
  - وسيط الرسائل
  - محور التكامل
  - تكامل المحور والأذرع
  - Message Broker
  - Integration hub
  - Hub-and-spoke integration
tags:
  - messaging
  - routing
  - integration
  - middleware
related:
  - السمسار
  - ناقل-الرسائل
  - موجّه-الرسائل
  - مترجم-الرسائل
  - نموذج-البيانات-القياسي
  - الموجّه-القائم-على-المحتوى
  - قناة-النشر-والاشتراك
  - المُطبِّع
---
# وسيط الرسائل

## ملخص

وسيط الرسائل محور تكامل مركزي. ترسل التطبيقات رسائلها إلى الوسيط وتتلقى الرسائل منه؛ ويقرر الوسيط إلى أين يجب أن تذهب كل رسالة، ويحوّلها إلى الصيغة التي يتوقعها كل مستقبِل، ويسلّمها. ولا يعرف المرسلون والمستقبِلون إلا الوسيط، فتعيش قواعد التوجيه والترجمة التي كانت ستتبعثر عبر كل اتصال ثنائي في مكان واحد.

## أسماء أخرى

محور التكامل، وتكامل [المحور والأذرع](https://en.wikipedia.org/wiki/Spoke%E2%80%93hub_distribution_paradigm). واحذر من الاسم: في الكلام اليومي يعني «وسيط الرسائل» أيضًا خادم [برمجيات وسيطة موجهة بالرسائل](https://en.wikipedia.org/wiki/Message-oriented_middleware) مثل RabbitMQ أو ActiveMQ. وتلك المنتجات توفر القنوات والتسليم. أما النمط الموصوف هنا فعن منطق التوجيه والترجمة الذي يقع في المنتصف، والذي قد تبنيه فوق منتج كهذا.

## الغرض

فك اقتران وجهة رسالة عن مرسلها والإبقاء على تحكم مركزي في تدفق الرسائل، بتوجيه كل رسالة عبر محور يملك قواعد أين تذهب الرسائل وكيف تُحوّل.

## المشكلة

يشغّل موزع مستلزمات طبية ستة أنظمة أساسية: نظام إدارة علاقات العملاء (CRM)، ونظام إدارة الطلبات، ونظام إدارة المستودعات، ونظام الفوترة، وبوابة المورّدين، ومستودع التقارير. وعلى مر السنين حصل كل زوج احتاج التحدث على اتصاله الخاص. يرسل نظام الطلبات الطلبات إلى المستودع نصًا ثابت العرض وإلى الفوترة XML. ويدفع CRM تغييرات العملاء إلى الطلبات، والفوترة، والتقارير بثلاثة أشكال مختلفة. وحين انتقلت الفوترة من منتج مورّد إلى آخر، اضطرت أربعة أنظمة أخرى إلى تغيير شيفرتها الصادرة.

مع n نظامًا، قد يحتاج التكامل نقطة إلى نقطة ما يصل إلى n(n-1)/2 اتصالًا، لكلٍّ قرارات توجيهه وتحويلات صيغته. ستة أنظمة تعني ما يصل إلى 15 تكاملًا؛ واثنا عشر تعني ما يصل إلى 66. ولا يستطيع أحد الإجابة عن «من يتلقى تحديثات العملاء؟» دون قراءة شيفرة كل مرسل. وإضافة نظام سابع، واجهة المتجر الإلكتروني الجديدة، تعني مس أغلب الأنظمة الموجودة.

معرفة التوجيه هي المشكلة. فهي مبعثرة عبر كل مرسل، ويدفع كل مرسل ثمن كل تغيير في كل مستقبِل.

## السياق والقوى المؤثرة

- **تطبيقات كثيرة، وتدفقات كثيرة.** ينمو عدد التكاملات أسرع بكثير من عدد الأنظمة.
- **ينبغي ألا يعرف المرسلون المستقبِلين.** المرسل الذي يسمّي مستقبِليه يجب أن يتغير كلما تغيروا.
- **تختلف الصيغ وستظل تختلف.** لا يمكن جعل التطبيقات الجاهزة والأنظمة القديمة تتفق على مخطط واحد.
- **يحتاج أحد الصورة الكبيرة.** تريد فرق العمليات، والأمان، والتدقيق مكانًا واحدًا لرؤية أي الرسائل تذهب إلى أين ومراقبتها والتحكم فيها.
- **تركّز المكونات المركزية المخاطر.** المحور الذي تمر عبره كل رسالة عنق زجاجة إنتاجية ونقطة إخفاق واحدة ما لم تصمم لكليهما.
- **تصبح الفرق المركزية أعناق زجاجة أيضًا.** إن احتاج كل تغيير في تدفق فريق التكامل، يتباطأ التسليم.

## الحل

ضع وسيط رسائل في المركز. يتصل كل تطبيق بالوسيط بقناة داخلة واحدة وقناة صادرة واحدة، عادةً عبر [محوّل القناة](../محوّل-القناة/) أو [بوابة المراسلة](../بوابة-المراسلة/). ويتلقى الوسيط كل رسالة، ويترجمها إلى شكل داخلي مشترك، ويطبّق قواعد التوجيه لتقرير الوجهات، ويترجم الرسالة إلى صيغة كل وجهة، ويرسلها.

المشاركون:

- **تطبيقات الأذرع**: الأنظمة المراد تكاملها. يتحدث كلٌّ إلى الوسيط فقط.
- **المترجمات الداخلة**: تحوّل الصيغة الأصلية لكل تطبيق إلى النموذج الداخلي للوسيط، كثيرًا [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/). وتعمل معًا [المُطبِّع](../المُطبِّع/).
- **قواعد التوجيه**: تقرر، لكل رسالة، أي التطبيقات ينبغي أن تتلقاها. وهي داخليًا مكونات [موجّه الرسائل](../موجّه-الرسائل/)، كثيرًا قواعد [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/) وقوائم المستلمين.
- **المترجمات الصادرة**: تحوّل من النموذج الداخلي إلى صيغة كل مستقبِل، باستخدام مكونات [مترجم الرسائل](../مترجم-الرسائل/).
- **بيئة تشغيل الوسيط**: تستضيف القواعد والمترجمات، وتدير القنوات، وتوفر المراقبة ومعالجة الأخطاء.

يقدّم كتاب EIP وسيط الرسائل نمطًا معماريًا يحزم هذه الأنماط الأصغر للتوجيه والتحويل في محور واحد. وقارنه بثلاثة جيران:

- يتعلق النمط المعماري [السمسار](../السمسار/) (من كتب POSA) بالاستدعاء البعيد: يستدعي العملاء الخدمات عبر وكلاء، ويحدد الوسيط مواقع الخوادم. أما وسيط الرسائل فيتعلق بتوجيه الرسائل اللاتزامنية بين التطبيقات.
- [ناقل الرسائل](../ناقل-الرسائل/) بنية تحتية مشتركة تتفق فيها التطبيقات على قنوات، وصيغ رسائل، وأوامر مشتركة، فتستطيع التحدث بلا محور ذكي في المنتصف. تدفع الحافلة الاتفاق إلى الحواف؛ ويُبقي الوسيط الذكاء في المركز.
- تتيح [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/) للمستقبِلين اختيار ما يسمعونه بالاشتراك. ويقرر الوسيط عنهم، وفق قواعد مركزية.

## البنية

```mermaid
flowchart LR
    CRM[CRM] --> In1[Inbound translator]
    Orders[Order system] --> In2[Inbound translator]
    In1 --> Router{Routing rules}
    In2 --> Router
    Router --> Out1[Outbound translator]
    Router --> Out2[Outbound translator]
    Router --> Out3[Outbound translator]
    Out1 --> Billing[Billing]
    Out2 --> WMS[Warehouse]
    Out3 --> Reporting[Reporting]
    subgraph Broker[Message broker hub]
        In1
        In2
        Router
        Out1
        Out2
        Out3
    end
```

تدخل الرسائل من اليسار بالصيغة الأصلية لكل مرسل. وتحوّلها المترجمات الداخلة إلى الشكل القانوني، وتختار قواعد التوجيه الوجهات، وتنتج المترجمات الصادرة صيغة كل مستقبِل. وإضافة واجهة المتجر تعني مترجمًا داخلًا واحدًا، وربما مترجمًا صادرًا واحدًا، وبضع قواعد توجيه. ولا يتغير أي تطبيق موجود.

## مثال

الوسيط أدناه النواة على جانب التطبيق لمحور كهذا. وتقف واجهة `Transport` مكان منتج المراسلة الأساسي. وقواعد التوجيه بيانات إضافة إلى محمولات، فيمكن إدراجها، واختبارها، ومراجعتها في ملف واحد.

```typescript
interface RawMessage {
  source: string;       // which application sent it
  contentType: string;  // "application/json", "text/x-fixed-width", ...
  body: string;
  headers: Record<string, string>;
}

interface Transport {
  subscribe(channel: string, handler: (message: RawMessage) => Promise<void>): void;
  send(channel: string, message: RawMessage): Promise<void>;
}

// Canonical model shared inside the hub.
type CanonicalEvent =
  | { kind: "CustomerChanged"; customerId: string; name: string; creditHold: boolean; region: string }
  | { kind: "OrderPlaced"; orderId: string; customerId: string; lines: { sku: string; quantity: number }[]; region: string };

interface Spoke {
  name: string;
  inboundChannel: string;
  outboundChannel: string;
  toCanonical?: (message: RawMessage) => CanonicalEvent;
  fromCanonical?: (event: CanonicalEvent) => RawMessage;
}

interface RoutingRule {
  name: string;
  matches: (event: CanonicalEvent) => boolean;
  destinations: string[];
}

class UnroutableMessageError extends Error {}

class MessageBroker {
  private readonly spokes = new Map<string, Spoke>();

  constructor(
    private readonly transport: Transport,
    private readonly rules: RoutingRule[],
    private readonly invalidChannel: string,
  ) {}

  register(spoke: Spoke): void {
    this.spokes.set(spoke.name, spoke);
    if (spoke.toCanonical) {
      this.transport.subscribe(spoke.inboundChannel, (message) => this.route(spoke, message));
    }
  }

  private async route(sender: Spoke, message: RawMessage): Promise<void> {
    let event: CanonicalEvent;
    try {
      event = sender.toCanonical!(message);
    } catch (error) {
      await this.transport.send(this.invalidChannel, { ...message, headers: { ...message.headers, error: String(error) } });
      return;
    }

    const destinations = new Set(this.rules.filter((r) => r.matches(event)).flatMap((r) => r.destinations));
    destinations.delete(sender.name); // never echo a message back to its sender
    if (destinations.size === 0) throw new UnroutableMessageError(`no route for ${event.kind} from ${sender.name}`);

    await Promise.all(
      [...destinations].map(async (name) => {
        const target = this.spokes.get(name);
        if (!target?.fromCanonical) throw new UnroutableMessageError(`destination ${name} is not registered`);
        const outbound = target.fromCanonical(event);
        outbound.headers["correlation-id"] = message.headers["correlation-id"] ?? crypto.randomUUID();
        await this.transport.send(target.outboundChannel, outbound);
      }),
    );
  }
}
```

الجزء المثير للعمل جدول القواعد والمترجمات. يريد المستودع نصًا ثابت العرض؛ وتريد التقارير JSON؛ ويجب أن تسمع الفوترة فورًا عن العملاء الموقوف ائتمانهم:

```typescript
declare const transport: Transport;

const rules: RoutingRule[] = [
  { name: "orders-to-fulfillment", matches: (e) => e.kind === "OrderPlaced", destinations: ["warehouse", "billing", "reporting"] },
  { name: "customer-to-orders", matches: (e) => e.kind === "CustomerChanged", destinations: ["orders", "reporting"] },
  { name: "credit-holds-to-billing", matches: (e) => e.kind === "CustomerChanged" && e.creditHold, destinations: ["billing"] },
];

const broker = new MessageBroker(transport, rules, "hub.invalid");

broker.register({
  name: "crm",
  inboundChannel: "crm.out",
  outboundChannel: "crm.in",
  toCanonical: (m) => {
    const c = JSON.parse(m.body) as { id: string; displayName: string; onHold: "Y" | "N"; territory: string };
    return { kind: "CustomerChanged", customerId: c.id, name: c.displayName, creditHold: c.onHold === "Y", region: c.territory };
  },
});

broker.register({
  name: "warehouse",
  inboundChannel: "wms.out",
  outboundChannel: "wms.in",
  fromCanonical: (e) => {
    if (e.kind !== "OrderPlaced") throw new UnroutableMessageError("warehouse accepts orders only");
    const lines = e.lines.map((l) => `${l.sku.padEnd(12)}${String(l.quantity).padStart(6, "0")}`).join("\n");
    return { source: "hub", contentType: "text/x-fixed-width", body: `ORD${e.orderId.padEnd(16)}\n${lines}`, headers: {} };
  },
});

broker.register({
  name: "reporting",
  inboundChannel: "reporting.out",
  outboundChannel: "reporting.in",
  fromCanonical: (e) => ({ source: "hub", contentType: "application/json", body: JSON.stringify(e), headers: {} }),
});
// orders and billing are registered the same way.
```

لاحظ ما هو غائب: لا يعرف CRM أن الفوترة موجودة، ولا يعرف المستودع من أين تأتي الطلبات. وجدول القواعد أيضًا توثيق مشهد التكامل.

## متى تستخدمه

- حين تكامل تطبيقات كثيرة، خاصة الأنظمة الجاهزة أو القديمة التي لا تستطيع تغييرها، وتتكاثر الاتصالات نقطة إلى نقطة.
- حين تستخدم التطبيقات صيغًا وبروتوكولات مختلفة، وتريد مكانًا واحدًا يملك التحويلات.
- حين يكون فريق مركزي مسؤولًا عن التكامل، والمراقبة، والامتثال، ويحتاج مكانًا واحدًا لرؤية التدفقات والتحكم فيها.
- حين تتغير قواعد التوجيه أكثر من التطبيقات، مثلًا كلما أُضيفت مناطق، أو شركاء، أو شركات تابعة.
- حين تحتاج معالجة متسقة شاملة لكل رسالة: التدقيق، ومعالجة الرسائل غير الصالحة، وإعادة التشغيل.

## متى لا تستخدمه

- حين لديك حفنة من الخدمات يملكها فريق واحد يستطيع الاتفاق على صيغ الأحداث. فـ[قناة النشر والاشتراك](../قناة-النشر-والاشتراك/) أو [ناقل الرسائل](../ناقل-الرسائل/) بـ«نقاط نهاية ذكية وأنابيب غبية» أبسط.
- حين تشحن فرق مستقلة كثيرة باستقلال. فالمحور المركزي الذي يجب أن يمر عبره كل تغيير يصبح عنق زجاجة تنظيميًا.
- حين تحتاج إنتاجية عالية جدًا أو تأخيرًا منخفضًا جدًا لبضعة تدفقات. فالقناة المباشرة تتجنب القفزة الإضافية وكلفة الترجمة.
- حين سيبدأ الوسيط بحمل منطق العمل (التسعير، والأهلية، والموافقات). فذلك ينتمي إلى التطبيقات أو إلى [مدير العمليات](../مدير-العمليات/).
- حين لا تحتاج إلا شفافية الموقع للاستدعاءات البعيدة. فذلك النمط المعماري [السمسار](../السمسار/)، لا هذا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يقلّص ما يصل إلى n(n-1)/2 تكاملًا نقطة إلى نقطة إلى n اتصالًا بالمحور | المحور نقطة إخفاق واحدة وعنق زجاجة إنتاجية محتمل |
| لا يعرف المرسلون والمستقبِلون بعضهم | يعتمد كل تدفق على فريق المحور ودورة إصداره |
| تعيش قواعد التوجيه والترجمة في مكان واحد قابل للمراجعة | قد ينمو المحور إلى مستودع منطق كبير هش |
| مراقبة، وتدقيق، ومعالجة أخطاء مركزية | قفزة إضافية وتحويلات إضافية على كل رسالة |
| تتصل التطبيقات الجديدة دون تغيير الموجودة | تنجرف النماذج القانونية إلى تسويات لا تلائم أي نظام جيدًا |

التوتر المحوري بين التحكم المركزي واستقلالية الفرق. يعطيك المحور مكانًا واحدًا لرؤية كل تكامل، وحوكمته، وتغييره، وهو بالضبط ما تحتاجه شركة بتطبيقات جاهزة كثيرة. والمحور نفسه يصبح طابورًا من طلبات التغيير ومكبًّا للمنطق حين تبني فرق مستقلة كثيرة خدماتها. وهذا السبب الرئيسي لتفضيل حركة الخدمات المصغرة «نقاط نهاية ذكية وأنابيب غبية». استخدم وسيطًا حيث لا تستطيع التطبيقات أن تكون ذكية، وأبقِه رقيقًا.

## ملاحظات التنفيذ

- **أبقِ المحور عديم الحالة ووسّعه أفقيًا.** شغّل عدة نسخ تقرأ من القنوات الداخلة نفسها [المستهلكون المتنافسون](../المستهلكون-المتنافسون/). واحفظ أي حالة في نظام المراسلة أو قاعدة بيانات.
- **فكّر في تسلسل هرمي من الوسطاء.** يوصي كتاب EIP بهذا للمشاهد الكبيرة: يوجّه وسيط محلي لكل وحدة عمل أو منطقة الحركة المحلية، ويعالج وسيط أعلى الحركة بينها، كالشبكات الفرعية في شبكة.
- **استخدم قناة رسائل غير صالحة.** يجب أن تذهب الرسائل التي تخفق ترجمتها إلى مكان مرئي، ولا تُسقط بصمت أبدًا (انظر [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/)).
- **عامل جدول القواعد شيفرةً.** أعطِه إصدارات، وراجعه، واختبره برسائل نموذجية لكل قاعدة.
- **أعطِ النموذج القانوني إصدارات.** إضافة الحقول سهلة؛ وتغيير المعنى ليس كذلك. تجعل المترجمات التغييرات الكاسرة قابلة للنجاة، لكن فقط إن أعطيت الإصدارات عمدًا.
- **لا تدع المحور ينسّق.** التوجيه والترجمة مهمته. والعمليات العملية متعددة الخطوات تنتمي إلى مدير عمليات، قد يعمل بجانب الوسيط جيدًا.

## استخدامات معروفة

- وسطاء التكامل مثل IBM Integration Bus (سابقًا WebSphere Message Broker)، وTIBCO، وMicrosoft BizTalk Server، التي توفر توجيهًا وتحويلًا قائمين على المحور.
- Apache Camel وSpring Integration، المستخدمان عادةً لبناء محاور بأسلوب الوسيط في Java.
- موجّهات الأحداث السحابية مثل Amazon EventBridge، حيث تطابق قواعد مركزية الأحداث وتوجهها إلى الأهداف، مع تحويل الدخل اختياريًا.
- ميزات تكامل المؤسسات في Azure Logic Apps، التي توفر ربط المخططات والتوجيه لرسائل الأعمال بين الشركات.

## أنماط ذات صلة

- [السمسار](../السمسار/): النمط المعماري للاستدعاء البعيد عبر وسيط؛ قريب روحًا، ومختلف غرضًا.
- [ناقل الرسائل](../ناقل-الرسائل/): البديل الذي يعتمد على صيغ وقنوات مشتركة بدلًا من محور ذكي.
- [موجّه الرسائل](../موجّه-الرسائل/): لبنة التوجيه داخل الوسيط.
- [مترجم الرسائل](../مترجم-الرسائل/): لبنة التحويل داخل الوسيط.
- [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/): النموذج الداخلي المشترك الذي يمنع المترجمات من التكاثر.
- [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/): أشيع نوع من قواعد التوجيه في المحور.
- [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/): تتيح للمستقبِلين الاختيار بالاشتراك، بدلًا من قاعدة مركزية.
- [المُطبِّع](../المُطبِّع/): يحوّل صيغًا داخلة كثيرة إلى واحدة، كما يفعل جانب الوسيط الداخل.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. مدخل الفهرس الأصلي لوسيط الرسائل. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Message Broker»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBroker.html>
- Frank Buschmann وRegine Meunier وHans Rohnert وPeter Sommerlad وMichael Stal، *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*، Wiley، 1996. يصف النمط المعماري Broker للمقارنة.
- James Lewis وMartin Fowler، «Microservices»، martinfowler.com، 2014. يناقش «نقاط نهاية ذكية وأنابيب غبية» ردَّ فعل على محاور التكامل المركزية. <https://martinfowler.com/articles/microservices.html>
- توثيق Apache Camel، «Message Broker». <https://camel.apache.org/components/latest/eips/message-broker.html>
- Amazon Web Services، «What Is Amazon EventBridge?»، دليل مستخدم Amazon EventBridge. <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html>
- Microsoft، «Publisher-Subscriber pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- ويكيبيديا، «Message broker». <https://en.wikipedia.org/wiki/Message_broker>
- ويكيبيديا، «Enterprise service bus». <https://en.wikipedia.org/wiki/Enterprise_service_bus>
