---
title: تأثير النظام الثاني
slug: تأثير-النظام-الثاني
category: anti-patterns
kind: anti-pattern
summary: يُثقل خليفة نظام صغير ناجح بكل فكرة أجّلتها النسخة الأولى، فينهار تحت طموحه.
aliases:
  - تأثير النظام الثاني
  - متلازمة النظام الثاني
  - Second-System Effect
  - Second-system syndrome
tags:
  - project-management
  - scope
  - rewrites
  - complexity
related:
  - الطلاء-بالذهب
  - إعادة-الكتابة-الشاملة
  - لن-تحتاج-إليه
  - تأثير-المنصة-الداخلية
  - التصميم-الشامل-المسبق
  - قانون-غال
  - الأسوأ-هو-الأفضل
  - تطبيق-شجرة-التين-الخانقة
---
# تأثير النظام الثاني

## ملخص

تأثير النظام الثاني ميل النظام التالي لنظام أول رشيق وناجح إلى أن يصبح متضخمًا، ومتأخرًا، وهشًا. أمسك مصممو النسخة الأولى عن أفكار كثيرة لأنهم كانوا غير متأكدين أو ضيقي الوقت. وحين تعمل النسخة الأولى، يشعرون بالثقة، وتدخل كل فكرة مؤجلة النسخة الثانية دفعة واحدة، مع عمومية لم يطلبها أحد. وقد سماه Fred Brooks في *[The Mythical Man-Month](https://en.wikipedia.org/wiki/The_Mythical_Man-Month)* ووصف النظام الثاني بأنه «أخطر نظام يصممه إنسان على الإطلاق».

## أسماء أخرى

متلازمة النظام الثاني (Second-system syndrome). وستسمعه أيضًا موصوفًا بـ«فخ الإصدار الثاني»، أو «إعادة الكتابة الكبرى»، أو ببساطة «هذه المرة سنفعلها كما ينبغي». وهو يتداخل مع [الطلاء بالذهب](../الطلاء-بالذهب/) و[إعادة الكتابة الشاملة](../إعادة-الكتابة-الشاملة/)، لكنه قصة محددة: الخطر يأتي من النجاح ومن كومة الأفكار الجيدة التي يجعلها النجاح تبدو ميسورة الكلفة.

## الأعراض

- **خارطة طريق هي قائمة أمنيات.** هذا [زحف الميزات](https://en.wikipedia.org/wiki/Feature_creep) مخططًا مسبقًا: تُقرأ خطة النسخة الثانية ككل تذكرة «لاحقًا» من النسخة الأولى، مضافًا إليها كل ميزة لدى منافس، مضافًا إليها نظام إضافات.
- **عمومية تسبق الحاجة.** للتصميم الجديد محرك قواعد، أو لغة إعدادات، أو نموذج «كيان» عام حيث كان للقديم ثلاثة أنواع ملموسة. ولا أحد يستطيع تسمية عميل ثانٍ للعمومية.
- **تنقيح تقنيات عفا عليها الزمن أصلًا.** لاحظ Brooks مصممين يصقلون ميزات تغيرت افتراضاتها الأساسية. وبمصطلحات حديثة: طبقة تخزين مؤقت متقنة لعبء عمل يتسع الآن في الذاكرة.
- **تقديرات واثقة.** يقدّر الفريق النسخة الثانية بالقياس على الأولى («بنينا الأولى في ستة أشهر»)، متجاهلًا أن النطاق تضاعف ثلاث مرات.
- **النسخة الأولى مجمدة.** ينتظر العملاء النظام الجديد بينما لا يحصل القديم إلا على إصلاحات عاجلة، فيزداد ضغط العمل لشحن النسخة الثانية كل شهر.
- **وثيقة المعمارية تأتي قبل البرمجيات العاملة.** تناقش مراجعات التصميم نقاط التوسعة بينما لا شيء يعمل من الطرف إلى الطرف.

## الأسباب

- **النجاح يولّد الثقة.** بُني النظام الأول بعناية، على أيدي أناس عرفوا أنهم لا يعرفون الكثير. ولاحظ Brooks أن معماري النظام الأول حذر؛ وفي المرة الثانية، يكون للشخص نفسه سجل إنجازات ودرج مليء بالأفكار.
- **تأجيلات متراكمة.** يصبح كل تعليق «سنفعل ذلك كما ينبغي في الإصدار الثاني» متطلبًا. وكان تأجيل كلٍّ منها معقولًا وهو معقول وحده، لكن لا أحد يسعّر المجموع.
- **الاستياء من اختصارات النظام الأول.** يعرف الفريق أين النسخة الأولى قبيحة ويريد إصلاح كل ذلك، ما يدفع نحو إعادة كتابة بدلًا من الإصلاح التدريجي.
- **لا قيد خارجي.** كان للنظام الأول موعد نهائي، أو فريق صغير، أو عتاد محدود. وللثاني ميزانية وحسن نية، ولا شيء يجبر الفريق على قول لا.
- **العمومية بديلًا عن الجودة.** كثيرًا ما يعامل المهندسون «أكثر قابلية للإعداد» على أنه «أفضل تصميمًا»، وهي الغريزة التي وُجد [لن تحتاج إليه](../لن-تحتاج-إليه/) لمعاكستها.

## العواقب

- **يُسلَّم متأخرًا أو لا يُسلَّم أبدًا.** النطاق المجمع أكبر بكثير مما يبدو، ويكشف تكامل أنظمة فرعية جديدة كثيرة مشكلات لم يُظهرها أيٌّ منها وحده.
- **أسوأ للمستخدمين الأصليين.** النظام المرن كثيرًا ما يكون أبطأ وأصعب استخدامًا للحالة الشائعة التي عالجتها النسخة الأولى جيدًا.
- **منصة داخلية.** النظام الذي يحاول أن يكون قابلًا للإعداد لكل حاجة مستقبلية قد يتحول إلى نسخة أضعف من اللغة أو قاعدة البيانات التي يعمل عليها، وهذا [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/).
- **خسارة الموقع في السوق.** بينما يعيد الفريق البناء، يركد المنتج القديم. ويستخدم مقال Joel Spolsky «Things You Should Never Do, Part I» إعادة كتابة Netscape لمتصفحها التي استمرت سنوات حكايةً تحذيرية.
- **ضرر المعنويات.** مشروع طويل بلا إصدار يُنهك الفرق وقد ينقلب إلى [مسيرة الموت](../مسيرة-الموت/).

## مثال

بنى فريق خدمة إشعارات صغيرة: ترسل رسائل بريد الطلبات عبر مزوّد واحد. نجحت، فخُططت النسخة الثانية «منصة إشعارات». وهذا جوهر التصميم الذي خرج من اجتماعات التخطيط.

```typescript
// Version one: about 40 lines, in production for two years.
interface OrderConfirmed { orderId: string; customerEmail: string; totalCents: number }

export async function sendOrderConfirmation(
  event: OrderConfirmed,
  mailer: { send(to: string, subject: string, html: string): Promise<void> },
): Promise<void> {
  const total = (event.totalCents / 100).toFixed(2);
  await mailer.send(event.customerEmail, `Order ${event.orderId} confirmed`, `<p>Total: $${total}</p>`);
}

// Version two: "do it properly this time".
type ChannelKind = "email" | "sms" | "push" | "webhook" | "slack" | "fax";

interface ChannelPlugin<TConfig = unknown> {
  kind: ChannelKind;
  configure(config: TConfig): void;
  deliver(recipient: Recipient, rendered: RenderedMessage): Promise<DeliveryReceipt>;
}

interface Rule {
  id: string;
  when: string; // expression in our own mini-language, e.g. "event.totalCents > 10000 && user.locale == 'fr'"
  then: { template: string; channels: ChannelKind[]; delayMs?: number; escalateAfterMs?: number }[];
}

interface Recipient { id: string; addresses: Partial<Record<ChannelKind, string>>; locale: string; quietHours?: [number, number] }
interface RenderedMessage { subject?: string; body: string; attachments?: Uint8Array[] }
interface DeliveryReceipt { channel: ChannelKind; providerId: string; acceptedAt: Date }

export class NotificationPlatform {
  private readonly plugins = new Map<ChannelKind, ChannelPlugin>();
  private readonly rules: Rule[] = [];

  registerPlugin(plugin: ChannelPlugin): void { this.plugins.set(plugin.kind, plugin); }
  loadRules(source: string): void { this.rules.push(...parseRuleDsl(source)); }

  async publish(eventType: string, payload: Record<string, unknown>, recipient: Recipient): Promise<DeliveryReceipt[]> {
    const receipts: DeliveryReceipt[] = [];
    for (const rule of this.rules.filter((r) => evaluate(r.when, { event: payload, user: recipient }))) {
      for (const step of rule.then) {
        const rendered = await renderTemplate(step.template, recipient.locale, payload);
        for (const kind of step.channels) {
          const plugin = this.plugins.get(kind);
          if (!plugin) throw new Error(`No plugin for ${kind}`);
          receipts.push(await plugin.deliver(recipient, rendered));
        }
      }
    }
    return receipts;
  }
}

declare function parseRuleDsl(source: string): Rule[];
declare function evaluate(expression: string, scope: Record<string, unknown>): boolean;
declare function renderTemplate(name: string, locale: string, data: Record<string, unknown>): Promise<RenderedMessage>;
```

كل قطعة تبدو معقولة. ومعًا تضيف لغة قواعد بمحللها ومقيّمها الخاصين، وقوالب مترجمة، وساعات هدوء، وتصعيدًا، وست قنوات، ودورة حياة إضافات. وكان المتطلب الجديد الملموس الوحيد في التذكرة الأصلية «أرسل رسالة قصيرة حين يُشحن طلب». وبعد ثمانية أشهر ما زالت المنصة بلا حركة مرور إنتاج، ولـ`evaluate` مراجعة أمنية مفتوحة لأنها تفسّر تعبيرات يقدمها المستخدم، وما زالت النسخة الأولى ترسل كل رسالة بريد.

## الحل بعد إعادة الهيكلة

العلاج معاملة النسخة الثانية سلسلةً من الخطوات الصغيرة بحجم النسخة الأولى، كلٌّ منها مبرر بحاجة مستخدم حقيقية، وإبقاء النظام العامل في الإنتاج بينما تغيّره.

1. **سعّر قائمة الأمنيات.** دوّن كل فكرة مؤجلة وأرفق بكلٍّ منها مستخدمًا مسمى ونتيجة قابلة للقياس. والأفكار التي لا تملك أيًّا منهما تذهب إلى موقف انتظار، لا إلى الخطة.
2. **نمِّ النظام القائم.** أضف القدرة الجديدة الوحيدة التي لها عميل، خلف أصغر تجريد يغطي حالات اليوم. وباتباع [قانون غال](../قانون-غال/)، النظام المعقد الذي يعمل تطور من نظام بسيط كان يعمل.
3. **استبدل الأجزاء تدريجيًا.** إن كان التصميم القديم حقًا لا يستطيع التمدد، فوجّه شريحة من حركة المرور إلى كود جديد بـ[تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/) بدلًا من انتقال شامل.
4. **عمّم عند الحالة الثالثة.** أدخل واجهة إضافات حالما تملك ثلاثة تنفيذات ملموسة تفهمها، لا قبل ذلك.

```typescript
// The actual requirement: shipping notifications by SMS, plus the existing email.
interface Customer { email: string; phone?: string; smsOptIn: boolean }
interface OrderShipped { orderId: string; trackingUrl: string; customer: Customer }

interface Channel {
  send(to: string, text: string): Promise<void>;
}

export class ShippingNotifier {
  constructor(
    private readonly email: Channel,
    private readonly sms: Channel,
  ) {}

  async notify(event: OrderShipped): Promise<void> {
    const text = `Order ${event.orderId} has shipped. Track it at ${event.trackingUrl}`;
    await this.email.send(event.customer.email, text);
    if (event.customer.smsOptIn && event.customer.phone) {
      await this.sms.send(event.customer.phone, text);
    }
  }
}

// Usage with real adapters wired at startup.
const notifier = new ShippingNotifier(
  { send: async (to, text) => console.log(`email to ${to}: ${text}`) },
  { send: async (to, text) => console.log(`sms to ${to}: ${text}`) },
);
await notifier.notify({
  orderId: "A-1042",
  trackingUrl: "https://track.example.com/A-1042",
  customer: { email: "pat@example.com", phone: "+15555550123", smsOptIn: true },
});
```

يُشحن هذا في أيام. ويُدخل واجهة `Channel` صغيرة واحدة لأن هناك الآن قناتين، ولا شيء أكثر. وحين تصل الإشعارات الفورية متطلبًا حقيقيًا، سيكون لديك ثلاثة أمثلة تصمم منها تجريدًا أفضل، وستبقى كلفة توسيع هذا الكود منخفضة. وإن تبرر محرك قواعد يومًا، فسيبرره دليل من الإنتاج لا اجتماع تخطيط.

كانت نصيحة Brooks نفسه عن الانضباط لا التقنية: ينبغي أن يكون المعماري واعيًا بالخطر عن قصد، وأن يعطي كل وظيفة قيمة بالذاكرة والوقت، وأن يقاوم الميزات التي تكلف أكثر مما تعيد. ويستطيع مدير المشروع المساعدة بالإصرار على معماري بنى نظامين على الأقل من قبل، وبسؤال «من يحتاج هذا، وماذا نخسر إن انتظر؟» عن كل بند.

## متى تستخدمه

نادرًا ما يوجد سبب جيد لتكرار التأثير، لكن نظامًا ثانيًا طموحًا عن عمد قد يكون القرار الصائب حين:

- **تكون الافتراضات الجوهرية للنظام الأول خاطئة الآن**، مثلًا تصميم بمستأجر واحد يجب أن يصبح متعدد المستأجرين لأسباب تنظيمية، ولا يوجد مسار تدريجي. وحتى حينها، أبقِ النطاق على ما يتطلبه الافتراض الجديد.
- **تبني نموذجًا أوليًا بحثيًا** حيث استكشاف فضاء تصميم كبير هو الهدف ولا أحد يعتمد على شحنه.
- **كان النظام الأول معدًا للتخلص منه بالتصميم.** نصح Brooks أيضًا بـ«خطط للتخلص من واحد»؛ فإن كانت النسخة الأولى صراحةً نموذج تعلم أوليًا، فالبناء الثاني الأكمل هو الخطة، لا فخ. وأبقه محدودًا بالدروس، لا بقائمة الأمنيات.

## متى لا تستخدمه

- **حين يعمل النظام الحالي وله مستخدمون.** طوّره؛ لا توقفه لبناء بديله.
- **حين يكون المبرر «أنظف» أو «أكثر مرونة»** دون مستخدم مسمى أو مكسب قابل للقياس.
- **حين تجمع الخطة تحسينات كثيرة غير مترابطة** في إصدار واحد. قسّمها واشحن كلًّا منها وحده.
- **حين لم يشحن الفريق قط نظامًا من هذا النوع.** قلة الخبرة تضاعف مخاطر النطاق.
- **حين تكون العمومية تخمينية.** نظام إضافات بإضافة واحدة، أو لغة قواعد بقاعدة واحدة، كلفة بلا فائدة.

## أنماط ذات صلة

- [الطلاء بالذهب](../الطلاء-بالذهب/): إضافة صقل غير مطلوب إلى ميزة؛ وتأثير النظام الثاني طلاء بالذهب على مستوى نظام كامل، يقوده نجاح سابق.
- [إعادة الكتابة الشاملة](../إعادة-الكتابة-الشاملة/): استبدال نظام في انتقال واحد؛ وكثيرًا ما تُسلَّم الأنظمة الثانية بهذه الطريقة، ما يضاعف المخاطر.
- [لن تحتاج إليه](../لن-تحتاج-إليه/): المبدأ الذي يقلص قائمة الأمنيات إلى ما يُحتاج الآن.
- [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/): ما تصبح عليه الأنظمة الثانية المفرطة في التعميم كثيرًا.
- [التصميم الشامل المسبق](../التصميم-الشامل-المسبق/): أسلوب التخطيط الذي يتيح لقائمة الأمنيات كلها الوصول إلى الورق قبل اختبار أي منها.
- [قانون غال](../قانون-غال/): الأنظمة المعقدة العاملة تتطور من أنظمة بسيطة عاملة.
- [الأسوأ هو الأفضل](../الأسوأ-هو-الأفضل/): الحجة بأن نظامًا أبسط وأقل اكتمالًا كثيرًا ما يتفوق على نظام كامل.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): البديل التدريجي لاستبدال النظام الأول بالجملة.

## المراجع وقراءات إضافية

- Frederick P. Brooks Jr.، *The Mythical Man-Month: Essays on Software Engineering*، Addison-Wesley، 1975؛ طبعة الذكرى السنوية، 1995. الفصل الخامس، «The Second-System Effect»، هو الوصف الأصلي. <https://en.wikipedia.org/wiki/The_Mythical_Man-Month>
- Wikipedia، «Second-system effect». <https://en.wikipedia.org/wiki/Second-system_effect>
- Joel Spolsky، «Things You Should Never Do, Part I»، *Joel on Software*، 2000. <https://www.joelonsoftware.com/2000/04/06/things-you-should-never-do-part-i/>
- Eric S. Raymond، *The Art of Unix Programming*، Addison-Wesley، 2003. يناقش التعقيد، وزحف الميزات، وتأثير النظام الثاني في تاريخ Unix.
- Richard P. Gabriel، «Lisp: Good News, Bad News, How to Win Big»، 1991. المقال الذي قدّم «الأسوأ هو الأفضل».
- John Gall، *Systemantics: How Systems Really Work and How They Fail*، Quadrangle/The New York Times Book Company، 1977. مصدر قانون غال.
- Martin Fowler، «StranglerFigApplication»، martinfowler.com. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Wikipedia، «Feature creep». <https://en.wikipedia.org/wiki/Feature_creep>
