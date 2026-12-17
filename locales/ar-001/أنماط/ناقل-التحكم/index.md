---
title: ناقل التحكم
slug: ناقل-التحكم
category: enterprise-integration
kind: pattern
summary: أدِر نظام مراسلة موزعًا بإرسال الأوامر وجمع الحالة عبر قنوات تحكم مخصصة تعمل بجانب تدفق رسائل التطبيق.
aliases:
  - ناقل التحكم
  - ناقل الإدارة
  - قناة التحكم
  - Control Bus
  - Management bus
  - Control channel
tags:
  - messaging
  - system-management
  - operations
  - integration
related:
  - ناقل-الرسائل
  - التحويلة
  - التنصت-على-السلك
  - رسالة-الاختبار
  - مراقبة-نقطة-نهاية-الصحة
  - مقاييس-التطبيق
  - مفتاح-الميزة
  - منظّف-القناة
---
# ناقل التحكم

## ملخص

ناقل التحكم مجموعة من قنوات المراسلة المحجوزة لإدارة نظام التكامل نفسه. يستمع عليه كل مكوّن إلى أوامر مثل «أوقف مؤقتًا»، أو «استأنف»، أو «غيّر هذا الإعداد»، وينشر إليه نبضات القلب، والإحصاءات، والأخطاء. ويدير المشغّلون والأدوات عشرات المكوّنات الموزعة عبر عائلة قنوات واحدة، باستخدام البنية التحتية للمراسلة نفسها التي تسافر عليها بيانات العمل أصلًا، لكن منفصلة عنها.

## أسماء أخرى

ناقل الإدارة أو قناة التحكم. وتبني فرق كثيرة الشيء نفسه تحت تسمية «مستوى التحكم»، مستعيرةً فكرة الشبكات عن [مستوى التحكم](https://en.wikipedia.org/wiki/Control_plane) المتمايز عن مستوى البيانات.

## الغرض

إدارة مكوّنات حل مراسلة موزع، ومراقبتها، وإعادة تهيئتها عن بعد وبشكل موحد، دون خلط حركة الإدارة بقنوات بيانات التطبيق.

## المشكلة

يمتد تدفق تنفيذ الطلبات لديك عبر اثني عشر مكوّنًا في ثلاثة مراكز بيانات: موجّهات، ومترجمات، ومُثريات، ومحوّلات إلى نظام مستودع وواجهة برمجية لناقل شحن. وفي الجمعة السوداء تبدأ واجهة الناقل في إعادة أخطاء. فتحتاج إيقاف محوّل الناقل مؤقتًا حتى تصطف الرسائل بدلًا من أن تخفق، وفحص كم رسالة عالجها كل موجّه في الدقيقة الأخيرة، وتشغيل التسجيل المفصّل في مترجم واحد. وبعض المكوّنات تعمل على آلات افتراضية، وبعضها في حاويات، وواحد منتج مورّد.

بلا قناة إدارة مشتركة، تعني كل مهمة من تلك أداة مختلفة: SSH إلى مضيف، أو إعادة نشر بمتغير بيئة جديد، أو فتح لوحة مورّد، أو البحث في السجلات على عدة آلات. وبعض المكوّنات لا يمكن الوصول إليها أصلًا من شبكة العمليات، لأن منفذ الوسيط وحده مفتوح بين مراكز البيانات. تستطيع أن ترى أن شيئًا خاطئ، لكنك لا تستطيع التصرف على النظام كوحدة.

تتشارك المكوّنات مسبقًا شيئًا واحدًا: نظام المراسلة. فكل واحد منها يستطيع أصلًا إرسال الرسائل وتلقيها عبر كل الشبكات المعنية.

## السياق والقوى المؤثرة

- **المكوّنات منتشرة.** تعمل على مضيفين، وشبكات، ومنصات مختلفة، كثيرًا خلف جدران حماية لا تسمح إلا بحركة الوسيط.
- **يحتاج المشغّلون واجهة موحدة.** تعلّم طريقة واحدة للإيقاف المؤقت، والفحص، وإعادة التهيئة أفضل بكثير من تعلّم اثنتي عشرة.
- **يجب ألا تتداخل حركة الإدارة مع حركة العمل.** يجب ألا تؤخر متأخرات من الطلبات أمر «أوقف مؤقتًا»، ويجب ألا يُبطئ سيل من نبضات القلب الطلبات.
- **التحكم قوي وخطر.** من يستطيع إرسال «امسح» أو «أعد التوجيه» يستطيع إحداث ضرر حقيقي، فيجب التحكم في الوصول بإحكام.
- **يجب أن تتدفق الحالة باستمرار.** الصحة، والإنتاجية، وأعداد الأخطاء مفيدة فقط إن واصلت الوصول.
- **ينبغي أن تبقى المكوّنات بسيطة.** ينبغي ألا يحتاج كل واحد خادم ويب إداريًا خاصًا، ومكدس مصادقة، وواجهة برمجية للتهيئة.

## الحل

أنشئ قنوات تحكم مخصصة تستخدم البنية التحتية للمراسلة نفسها التي يستخدمها التطبيق، وصل كل مكوّن بها إضافةً إلى قنوات بياناته. فيقع كل مكوّن على نظامين فرعيين للمراسلة: تدفق رسائل التطبيق وناقل التحكم.

تقع الحركة المعتادة على الناقل في بضع مجموعات:

- **التهيئة**: أوامر تغيّر المعاملات وقت التشغيل، مثل جدول توجيه، أو حجم دفعة، أو مستوى تسجيل. ويُشغَّل [التحويلة](../التحويلة/) ويُطفأ بهذه الطريقة.
- **دورة الحياة**: البدء، والإيقاف، والإيقاف المؤقت، والاستئناف، والتصريف.
- **نبضات القلب**: رسائل «أنا حي» دورية حتى يستطيع مراقب كشف الإخفاقات الصامتة.
- **رسائل الاختبار**: رسائل اصطناعية تُحقن في تدفق البيانات ويُتحقق منها، كما يصف [رسالة الاختبار](../رسالة-الاختبار/).
- **الاستثناءات**: تقارير عن أخطاء عالجها مكوّن أو لم يستطع معالجتها.
- **الإحصاءات**: أعداد، وأزمنة تأخير، وأعماق طوابير، تُنشر دوريًا أو عند الطلب.
- **اللوحة الحية**: أداة مشغّل ترسل الأوامر وتعرض الحالة للنظام كله.

المشاركون:

- **المكوّن المُدار**: أي نقطة نهاية، أو موجّه، أو مترجم، أو محوّل يكشف واجهة إدارة صغيرة.
- **وكيل التحكم**: شيفرة داخل المكوّن أو بجانبه تستمع إلى قناة الأوامر، وتصادق الأوامر وتنفذها، وتنشر الحالة.
- **قناة الأوامر**: تحمل التعليمات إلى المكوّنات، كثيرًا قناة لكل مكوّن أو [قناة النشر والاشتراك](../قناة-النشر-والاشتراك/) بعنونة.
- **قناة الحالة**: تحمل نبضات القلب، والإحصاءات، والاستثناءات من المكوّنات إلى المراقبين.
- **لوحة الإدارة**: الأداة أو الأتمتة التي تصدر الأوامر وتجمّع الحالة.

## البنية

```mermaid
flowchart TB
    subgraph Data["Application message flow"]
        IN[(orders.in)] --> R[Order router] --> T[Translator] --> A[Carrier adapter] --> OUT[(carrier.out)]
    end
    subgraph Control["Control Bus"]
        CMD[(control.commands)]
        STAT[(control.status)]
    end
    CON[Management console] --> CMD
    CMD -.-> R
    CMD -.-> T
    CMD -.-> A
    R -.-> STAT
    T -.-> STAT
    A -.-> STAT
    STAT --> CON
```

المسار المصمت تدفق العمل. والخطوط المنقطة ناقل التحكم. تنشر اللوحة الأوامر إلى `control.commands`؛ ويلتقط وكيل تحكم كل مكوّن الأوامر الموجهة إليه، وينفذها، وينشر نتيجة إلى `control.status`. وتنشر المكوّنات أيضًا نبضات القلب والإحصاءات هناك بمؤقت. ولأن قنوات التحكم منفصلة، لا يؤخر طابور من 50,000 طلب أمر إيقاف مؤقت.

## مثال

يرتبط وكيل التحكم هذا المكتوب بـTypeScript بأي مكوّن ينفذ واجهة `Manageable` صغيرة. يقبل أوامر موقّعة من قائمة سماح من المشغّلين، وينفذها، ويبلّغ النتائج ونبضات القلب.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface Bus {
  subscribe(channel: string, handler: (body: string) => Promise<void>): void;
  publish(channel: string, body: string): Promise<void>;
}

interface Manageable {
  readonly name: string;
  pause(): Promise<void>;
  resume(): Promise<void>;
  configure(settings: Record<string, string | number | boolean>): Promise<void>;
  stats(): { processed: number; failed: number; paused: boolean; backlog: number };
}

type ControlCommand =
  | { kind: "pause" }
  | { kind: "resume" }
  | { kind: "configure"; settings: Record<string, string | number | boolean> }
  | { kind: "report-stats" };

interface Envelope {
  commandId: string;
  target: string;      // component name, or "*" for all
  issuedBy: string;
  issuedAt: string;
  command: ControlCommand;
  signature: string;   // HMAC over the other fields
}

export class ControlAgent {
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly bus: Bus,
    private readonly component: Manageable,
    private readonly secret: Buffer,
    private readonly allowedOperators: ReadonlySet<string>,
    private readonly maxAgeMs = 60_000,
  ) {}

  start(): void {
    this.bus.subscribe("control.commands", (body) => this.onCommand(body));
    this.timer = setInterval(() => void this.emit("heartbeat", this.component.stats()), 15_000);
  }

  stop(): void {
    clearInterval(this.timer);
  }

  private async onCommand(body: string): Promise<void> {
    const envelope = JSON.parse(body) as Envelope;
    if (envelope.target !== this.component.name && envelope.target !== "*") return;

    const rejection = this.validate(envelope);
    if (rejection) {
      await this.emit("command-rejected", { commandId: envelope.commandId, reason: rejection });
      return;
    }

    try {
      const { command } = envelope;
      switch (command.kind) {
        case "pause": await this.component.pause(); break;
        case "resume": await this.component.resume(); break;
        case "configure": await this.component.configure(command.settings); break;
        case "report-stats": break;
      }
      await this.emit("command-completed", { commandId: envelope.commandId, stats: this.component.stats() });
    } catch (error) {
      await this.emit("command-failed", { commandId: envelope.commandId, error: String(error) });
    }
  }

  private validate(e: Envelope): string | undefined {
    if (!this.allowedOperators.has(e.issuedBy)) return "operator not allowed";
    if (Date.now() - Date.parse(e.issuedAt) > this.maxAgeMs) return "command expired";
    const { signature, ...unsigned } = e;
    const expected = createHmac("sha256", this.secret).update(JSON.stringify(unsigned)).digest();
    const given = Buffer.from(signature, "hex");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return "bad signature";
    return undefined;
  }

  private emit(kind: string, data: Record<string, unknown> | object): Promise<void> {
    return this.bus.publish(
      "control.status",
      JSON.stringify({ component: this.component.name, kind, at: new Date().toISOString(), data }),
    );
  }
}
```

استخدامه مع محوّل الناقل، وإيقاف ذلك المحوّل مؤقتًا من سكربت عمليات:

```typescript
declare const bus: Bus;
declare const carrierAdapter: Manageable; // name: "carrier-adapter"
declare const controlSecret: Buffer;

new ControlAgent(bus, carrierAdapter, controlSecret, new Set(["oncall@ops", "release-bot"])).start();

async function sendCommand(target: string, command: ControlCommand, operator: string): Promise<string> {
  const unsigned = {
    commandId: crypto.randomUUID(),
    target,
    issuedBy: operator,
    issuedAt: new Date().toISOString(),
    command,
  };
  const signature = createHmac("sha256", controlSecret).update(JSON.stringify(unsigned)).digest("hex");
  await bus.publish("control.commands", JSON.stringify({ ...unsigned, signature }));
  return unsigned.commandId; // watch control.status for this ID
}

await sendCommand("carrier-adapter", { kind: "pause" }, "oncall@ops");
```

حين يتوقف المحوّل مؤقتًا، يكف عن السحب من طابور دخله، فتتراكم الطلبات بأمان في الوسيط. وحين يتعافى الناقل، يصرّف أمر `resume` المتأخرات. ويتيح معرّف الأمر للوحة مطابقة كل تقرير `command-completed` بالطلب الذي سبّبه. ولاحظ أن التوقيع يُحسب على حقول الظرف بترتيب ثابت، وهذا يعمل لأن الجانبين يبنيان الكائن بالطريقة نفسها؛ وستستخدم نسخة إنتاجية تسلسلًا قانونيًا أو صيغة رمز معيارية.

## متى تستخدمه

- حين يمتد حل التكامل لديك عبر مكوّنات كثيرة على مضيفين أو شبكات مختلفة، والوسيط الشيء الوحيد الذي تستطيع كلها الوصول إليه.
- حين يحتاج المشغّلون إيقاف المكوّنات مؤقتًا، أو استئنافها، أو إعادة تهيئتها، أو فحصها وقت التشغيل دون إعادة نشر.
- حين تريد تشغيل أنماط التشخيص مثل [التحويلة](../التحويلة/) أو [التنصت على السلك](../التنصت-على-السلك/) وإطفاءها عن بعد.
- حين تحتاج نبضات قلب وإحصاءات من مكوّنات لا تكشف نقاط نهاية HTTP.
- حين تشغّل مراقبة نشطة بـ[رسالة الاختبار](../رسالة-الاختبار/) وتحتاج قناة لإبلاغ النتائج.

## متى لا تستخدمه

- حين تعمل كل مكوّناتك مسبقًا على منصة بواجهة برمجية للإدارة، مثل Kubernetes أو خدمة تكامل مُدارة. فاستخدم مستوى تحكم تلك المنصة بدلًا من بناء واحد موازٍ.
- حين لا تحتاج إلا فحوص الصحة والمقاييس. فـ[مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/) القائمة على السحب و[مقاييس التطبيق](../مقاييس-التطبيق/) المعيارية أبسط وأفضل دعمًا بالأدوات.
- حين تكون تغييرات التهيئة نادرة ويمكنها انتظار نشر. فخدمة [مفتاح الميزة](../مفتاح-الميزة/) أو إعادة النشر أسهل في التدقيق.
- حين لا تستطيع تأمين قنوات التحكم كما ينبغي. فناقل التحكم غير المصادَق زر «أطفئ كل شيء» عن بعد لأي أحد له وصول إلى الوسيط.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| طريقة موحدة واحدة لإدارة مكوّنات موزعة غير متجانسة | يحتاج كل مكوّن وكيل تحكم، وهي شيفرة إضافية للبناء والاختبار |
| يعمل حيثما يصل الوسيط، بما في ذلك عبر جدران الحماية | الناقل هدف عالي القيمة؛ يحتاج مصادقة وتدقيقًا قويين |
| يُبقي حركة الإدارة خارج قنوات العمل | إن تعطّل الوسيط نفسه، تفقد البيانات والتحكم معًا |
| لا تزامني: تنجو الأوامر والحالة من الانقطاعات القصيرة | تعقّد الأوامر اللاتزامنية التأكيد؛ يجب أن تربط النتائج |
| مأوى طبيعي لنبضات القلب، والإحصاءات، ونتائج الاختبارات | يتداخل مع مستويات التحكم في المنصات الحديثة ومكدسات الرصد |

التوتر المحوري بين الوصول والاستقلال. ركوب البنية التحتية للمراسلة الموجودة يعطي ناقل التحكم وصولًا إلى كل مكوّن مجانًا، لكنه يعني أيضًا أن نظام الإدارة يتشارك المصير مع ما يديره. فحين يكون الوسيط محملًا فوق طاقته، قد تكون قنوات التحكم بطيئة بالضبط حين تحتاجها. خفّف هذا بطوابير منفصلة أو مضيف افتراضي منفصل، وبأولوية لرسائل التحكم حيث يدعمها الوسيط، وبمسار احتياطي (واجهة برمجية للمنصة أو وصول مباشر) للحالة التي يكون فيها الوسيط نفسه المشكلة.

## ملاحظات التنفيذ

- **افصل، لا تكتفِ بالتسمية.** استخدم قنوات متمايزة أو مضيفًا افتراضيًا متمايزًا لحركة التحكم، حتى لا تؤثر فيها المتأخرات والحصص على قنوات البيانات.
- **اجعل الأوامر متساوية القوى ومنتهية الصلاحية.** أمر «أوقف مؤقتًا» متأخر يصل بعد «استأنف» قد يكون أسوأ من لا أمر. ضمّن وقت إصدار، وارفض الأوامر البائتة، وأعطِ كل أمر معرّفًا حتى تكون إعادات المحاولة غير ضارة.
- **صادِق، وفوّض، ودقّق.** وقّع الأوامر أو صادِقها، وقيّد من يستطيع إصدار أي أنواع، وسجّل كل أمر ونتيجته في مخزن دائم.
- **فضّل السحب مع الدفع للحالة.** تكشف نبضات القلب الدورية الموت الصامت؛ وتعطي أوامر `report-stats` عند الطلب أرقامًا طازجة حين يسأل مشغّل.
- **انتبه لنبضات القلب الغائبة.** يجب أن ينبّه المراقب على مكوّن يكف عن الإبلاغ، لا على تقارير الإخفاق فقط.
- **اجسر إلى الأدوات الحديثة.** انشر الإحصاءات من قناة الحالة إلى نظام المقاييس لديك بدلًا من بناء لوحات من الصفر.

## استخدامات معروفة

- يوفر Spring Integration نقطة نهاية Control Bus تقبل رسائل أوامر لاستدعاء عمليات إدارة على الحبوب، مثل بدء نقاط النهاية وإيقافها، ويتكامل مع [Java Management Extensions](https://en.wikipedia.org/wiki/Java_Management_Extensions) (JMX).
- يتيح مكوّن Control Bus في Apache Camel للرسائل بدء المسارات، وإيقافها، وتعليقها، واستئنافها، والاستعلام عن حالة المسارات وإحصاءاتها.
- يوضح كتاب Hohpe وWoolf النمط بتجهيز مثال Loan Broker لديهما بلوحة إدارة.

## أنماط ذات صلة

- [ناقل الرسائل](../ناقل-الرسائل/): البنية التحتية المشتركة لبيانات التطبيق؛ وناقل التحكم ناقل موازٍ للإدارة.
- [التحويلة](../التحويلة/): موجّه يُبدَّل مساره عبر ناقل التحكم.
- [التنصت على السلك](../التنصت-على-السلك/): كثيرًا ما يُفعَّل أو يُعطَّل عبر أوامر التحكم.
- [رسالة الاختبار](../رسالة-الاختبار/): حركة اصطناعية تُبلَّغ نتائجها على ناقل التحكم.
- [منظّف القناة](../منظّف-القناة/): عملية إدارة تُطلق عادةً عبر الناقل.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): الطريقة القائمة على السحب والموجهة نحو HTTP لرصد الصحة.
- [مقاييس التطبيق](../مقاييس-التطبيق/): حيث تنتهي الحالة من الناقل عادةً.
- [مفتاح الميزة](../مفتاح-الميزة/): تهيئة وقت التشغيل لسلوك التطبيق لا لمكوّنات التكامل.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. يقدّم الفصل 11، «System Management»، ناقل التحكم. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Control Bus»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- Gregor Hohpe وBobby Woolf، «Introduction to System Management»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementIntro.html>
- توثيق مرجع Spring Integration، «Control Bus». <https://docs.spring.io/spring-integration/reference/control-bus.html>
- توثيق مرجع Spring Integration، «JMX Support». <https://docs.spring.io/spring-integration/reference/jmx.html>
- توثيق Apache Camel، مكوّن «Control Bus». <https://camel.apache.org/components/latest/controlbus-component.html>
- ويكيبيديا، «Control plane». <https://en.wikipedia.org/wiki/Control_plane>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. يغطي مستويات التحكم وضوابط التشغيل لأنظمة الإنتاج. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
