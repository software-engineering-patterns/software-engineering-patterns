---
title: مشكلة اليويو
slug: مشكلة-اليويو
category: anti-patterns
kind: anti-pattern
summary: هرمية وراثة عميقة ومليئة بالتجاوزات إلى حد أن فهم استدعاء واحد يعني القفز صعودًا وهبوطًا بين أصناف كثيرة.
aliases:
  - مشكلة اليويو
  - أثر اليويو
  - هرمية الوراثة العميقة
  - Yo-yo Problem
  - Yo-yo Effect
  - Deep Inheritance Hierarchy
tags:
  - inheritance
  - object-oriented-design
  - readability
  - maintainability
related:
  - التركيب-بدلًا-من-الوراثة
  - طريقة-القالب
  - استبدال-الصنف-الفرعي-بمفوَّض
  - طي-الهرمية
  - الإرث-المرفوض
  - مبدأ-استبدال-ليسكوف
  - هرميات-الوراثة-المتوازية
  - النوع-الأعلى-للطبقة
---
# مشكلة اليويو

## ملخص

مشكلة اليويو هي ما تشعر به عند قراءة الكود حين تكون هرمية الأصناف عميقة ويتجاوز كل مستوى شيئًا. لتفهم ما تفعله `send()` على الصنف في الأسفل، تبدأ هناك، وتقفز إلى أبيه من أجل الطريقة، وتقفز عائدًا إلى الأسفل لأن الأب يستدعي خطافًا متجاوَزًا، وتقفز مستويين إلى الأعلى لأن ذلك الخطاف يستدعي `super`، وهكذا. فيصعد انتباهك ويهبط كاليويو، ولا يمكن فهم سلوك أي طريقة إلا بحمل الهرمية كلها في رأسك.

## أسماء أخرى

أثر اليويو (Yo-yo Effect)؛ وهو عرض لهرمية الوراثة العميقة (Deep Inheritance Hierarchy). يأتي المصطلح من David Taenzer وMurthy Ganti وSunil Podar، الذين وصفوه في ورقة ECOOP (المؤتمر الأوروبي للبرمجة كائنية التوجه) عام 1989 عن إعادة الاستخدام كائنية التوجه: «كثيرًا ما نشعر بأننا نركب يويو حين نحاول فهم إحدى أشجار الرسائل هذه». ومشكلة [الصنف الأساسي الهش](https://en.wikipedia.org/wiki/Fragile_base_class) ابنة عمها القريبة: مشكلة اليويو عن قراءة الهرمية، والصنف الأساسي الهش عن تغييرها.

## الأعراض

- **هرميات عميقة.** أربعة، أو خمسة، أو أكثر من مستويات الأصناف الملموسة بين صنف أساسي والصنف الذي تنشئ منه مثيلًا. وتبلّغ أدوات التحليل الساكن عن هذا بـDIT (عمق شجرة الوراثة)، أحد مقاييس Chidamber وKemerer.
- **استدعاءات ترتد.** طريقة في صنف أساسي تستدعي `this.something()`، المتجاوَزة مستويين إلى الأسفل، التي تستدعي `super.something()`، التي تستدعي خطافًا آخر متجاوَزًا مستوى واحدًا إلى الأسفل. وتتبع [الإرسال الديناميكي](https://en.wikipedia.org/wiki/Dynamic_dispatch) يدويًا الطريقة الوحيدة لمعرفة ما يعمل.
- **«اذهب إلى التعريف» تكذب.** يقفز محررك إلى الطريقة الأساسية، لكن المثيل المعني سيشغّل تجاوزًا مختلفًا. فتحتاج «جِد كل التنفيذات» لكل استدعاء.
- **حالة محمية مشتركة عبر المستويات.** حقول تُضبط في باني مستوى، ويعدّلها خطاف بعد مستويين إلى الأسفل، ويقرؤها الصنف الأساسي. ولا أحد يملكها.
- **تجاوزات يجب أن تستدعي `super`، وفي موضع معين.** يسمي Fowler متطلب تذكر استدعاء `super` رائحة «Call Super». وحين يجب أن يحدث قبل بعض الأسطر وبعد أخرى، تكون الهرمية قد صارت بروتوكولًا.
- **أصناف فرعية تعطل السلوك الموروث.** تجاوز يرمي أو يعود مبكرًا لأن سلوك الأب خاطئ لهذه الحالة. وذلك [الإرث المرفوض](../الإرث-المرفوض/)، وكثيرًا ما يظهر عميقًا في هرمية يويو.
- **التصحيح بالتنقل خطوة خطوة.** يكف المطورون عن القراءة ويضعون نقاط توقف، لأن التنقل أسرع من التفكير في الهرمية.

## الأسباب

- **الوراثة مستخدمة لإعادة استخدام الكود.** أسرع طريقة لإعادة استخدام عشرين سطرًا توسيع الصنف الذي يملكها. وكرر ذلك بضع مرات فتعكس الهرمية تاريخ إعادة الاستخدام، لا علاقة «هو من نوع» ذات معنى.
- **طرق قالب مكدسة فوق طرق قالب.** [طريقة القالب](../طريقة-القالب/) على مستوى واحد واضحة. وإضافة كل مستوى خطافاته إلى خطافات المستوى السابق تنتج رسم استدعاءات مرتدًا.
- **أطر عمل تشجع التوسعة.** أصناف أساسية مثل `AbstractController` أو `BaseRepository` تدعو التطبيقات إلى إضافة طبقاتها الخاصة بينها: `AppController`، و`SecuredController`، و`TenantAwareController`.
- **حماس التصنيف.** نمذجة تصنيف (`Notification` إلى `EmailNotification` إلى `TransactionalEmail` إلى `OrderEmail` إلى `OrderConfirmationEmail`) لأنه يبدو طبيعيًا، رغم أن السلوك يتغير على عدة محاور مستقلة.
- **الخوف من التكرار.** يُسحب كل سطر مشترك إلى صنف أعلى، بغض النظر عن تغير الأصناف للأسباب نفسها.

## العواقب

- **كلفة فهم عالية.** معنى الطريقة منتشر عبر الهرمية. وقراءة صنف واحد تخبرك القليل؛ يجب أن تقرأها كلها، بترتيب الإرسال.
- **التغييرات تتموج بشكل غير متوقع.** تغيير خطاف صنف أساسي قد يبدّل كل صنف فرعي، بما فيها أصناف لم يعرف المؤلف بوجودها.
- **الاختبار غير مباشر.** لا تستطيع اختبار صنف في مستوى متوسط دون اختيار أي صنف فرعي ملموس تنشئ منه مثيلًا، ويُختبر سلوك الصنف الأساسي مرارًا عبر كل ورقة.
- **التنويع على عدة محاور مستحيل.** تعطي الوراثة محور تنويع واحدًا. وحين تحتاج الهرمية اثنين (القناة والمحتوى، مثلًا)، تحصل على [هرميات الوراثة المتوازية](../هرميات-الوراثة-المتوازية/) أو انفجار تركيبي من الأصناف الفرعية.
- **قابلية الاستبدال تتآكل.** تميل الأصناف الفرعية العميقة إلى انتهاك [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/)، لأن كل مستوى يغيّر قليلًا ما وعد به أبوه.

## مثال

نظام إشعارات لمتجر إلكتروني. أضاف كل مستوى «شيئًا واحدًا فقط» على مدى بضع سنوات.

```typescript
interface Message { to: string; subject: string; body: string }

abstract class Notifier {
  protected sent: Message[] = [];
  async send(recipient: string, data: Record<string, string>): Promise<void> {
    if (!this.shouldSend(recipient)) return;
    const message = this.build(recipient, data);
    await this.deliver(this.decorate(message));
    this.afterSend(message);
  }
  protected shouldSend(_recipient: string): boolean { return true; }
  protected decorate(m: Message): Message { return m; }
  protected afterSend(m: Message): void { this.sent.push(m); }
  protected abstract build(recipient: string, data: Record<string, string>): Message;
  protected abstract deliver(m: Message): Promise<void>;
}

abstract class TemplatedNotifier extends Notifier {
  protected abstract template(): string;
  protected build(recipient: string, data: Record<string, string>): Message {
    const body = this.template().replace(/{{(\w+)}}/g, (_, k: string) => data[k] ?? "");
    return { to: recipient, subject: this.subject(data), body };
  }
  protected subject(_data: Record<string, string>): string { return "Update from Shopwise"; }
}

abstract class EmailNotifier extends TemplatedNotifier {
  protected decorate(m: Message): Message {
    return { ...super.decorate(m), body: `${m.body}\n\n-- Shopwise` };
  }
  protected async deliver(m: Message): Promise<void> {
    console.log(`SMTP to ${m.to}: ${m.subject}`);
  }
}

abstract class TransactionalEmailNotifier extends EmailNotifier {
  // Transactional mail ignores marketing opt-outs, but must still respect bounces.
  protected shouldSend(recipient: string): boolean {
    return super.shouldSend(recipient) && !recipient.endsWith("@bounced.invalid");
  }
  protected decorate(m: Message): Message {
    const base = super.decorate(m);
    return { ...base, subject: `[Order] ${base.subject}` };
  }
}

class OrderConfirmationEmail extends TransactionalEmailNotifier {
  protected template(): string { return "Hi {{name}}, order {{orderId}} is confirmed."; }
  protected subject(data: Record<string, string>): string { return `Order ${data.orderId} confirmed`; }
  protected afterSend(m: Message): void {
    super.afterSend(m);
    console.log(`audit: confirmation sent for ${m.to}`);
  }
}

await new OrderConfirmationEmail().send("ana@example.com", { name: "Ana", orderId: "A-1009" });
```

الآن أجب عن سؤال بسيط: ما سطر الموضوع الذي تتلقاه Ana؟ ابدأ من `Notifier.send` (المستوى 1)، التي تستدعي `build` في `TemplatedNotifier` (المستوى 2)، التي تستدعي `subject` المتجاوَزة في `OrderConfirmationEmail` (المستوى 5). ثم تستدعي `send` `decorate`، التي تُحَل إلى `TransactionalEmailNotifier` (المستوى 4)، التي تستدعي `super.decorate` في `EmailNotifier` (المستوى 3)، التي تستدعي `super.decorate` عائدةً في `Notifier` (المستوى 1)، ثم يضيف المستوى 4 بادئة إلى الموضوع. والجواب «[Order] Order A-1009 confirmed»، وإيجاده عنى قراءة خمسة أصناف بترتيب لا يكشفه أيٌّ منها. والآن يطلب المنتج تأكيدات طلبات بالرسائل القصيرة. تحتاج الرسائل القصيرة القوالب وقواعد المعاملات لكن لا توقيع البريد، وليس للهرمية مكان لهذا التركيب.

## الحل بعد إعادة الهيكلة

سطّح الهرمية واستبدل بالوراثة التركيب: [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/). يصبح كل محور تنويع متعاونًا صغيرًا بمهمة واحدة، ويعيش تسلسل الإرسال في مكان واحد تستطيع قراءته من الأعلى إلى الأسفل. وإعادات الهيكلة هي [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/) و[استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/)، يليها [طي الهرمية](../طي-الهرمية/) لما يتبقى من مستويات فارغة.

```typescript
interface Message { to: string; subject: string; body: string }

interface Template { render(data: Record<string, string>): { subject: string; body: string } }
interface Channel { readonly name: string; format(m: Message): Message; deliver(m: Message): Promise<void> }
interface SendPolicy { allows(recipient: string): boolean }

const orderConfirmation: Template = {
  render: (d) => ({
    subject: `[Order] Order ${d.orderId} confirmed`,
    body: `Hi ${d.name}, order ${d.orderId} is confirmed.`,
  }),
};

const email: Channel = {
  name: "email",
  format: (m) => ({ ...m, body: `${m.body}\n\n-- Shopwise` }),
  deliver: async (m) => console.log(`SMTP to ${m.to}: ${m.subject}`),
};

const sms: Channel = {
  name: "sms",
  format: (m) => ({ ...m, body: m.body.slice(0, 160) }),
  deliver: async (m) => console.log(`SMS to ${m.to}: ${m.body}`),
};

const transactional: SendPolicy = { allows: (r) => !r.endsWith("@bounced.invalid") };

class Notification {
  constructor(
    private readonly template: Template,
    private readonly channel: Channel,
    private readonly policy: SendPolicy,
    private readonly audit: (m: Message, channel: string) => void = () => {},
  ) {}

  // The whole sequence, readable in one screen.
  async send(recipient: string, data: Record<string, string>): Promise<boolean> {
    if (!this.policy.allows(recipient)) return false;
    const { subject, body } = this.template.render(data);
    const message = this.channel.format({ to: recipient, subject, body });
    await this.channel.deliver(message);
    this.audit(message, this.channel.name);
    return true;
  }
}

const log = (m: Message, channel: string) => console.log(`audit: ${channel} confirmation to ${m.to}`);
await new Notification(orderConfirmation, email, transactional, log).send("ana@example.com", { name: "Ana", orderId: "A-1009" });
await new Notification(orderConfirmation, sms, transactional, log).send("+15551234567", { name: "Ana", orderId: "A-1009" });
```

سطر الموضوع الآن مرئي في مكان واحد. ولم تحتج تأكيدات الرسائل القصيرة صنفًا جديدًا، بل قيمة `Channel` جديدة فقط. ويمكن اختبار كل متعاون وحده: القالب بسجل بيانات، والسياسة ببضعة عناوين، والقناة بوسيلة نقل مزيفة. و`Notification.send` منطق التسلسل الوحيد ويتسع في شاشة واحدة.

خطوات لهرمية قائمة:

1. **ارسم رسم الاستدعاءات** للطريقة التي يكافح الناس معها، مدوّنًا إلى أي مستوى يُحَل كل استدعاء. وهذا المخطط عادةً يثبت الحاجة إلى إعادة الهيكلة وحده.
2. **حدد محاور التنويع.** هنا: المحتوى (القالب)، والنقل (القناة)، والقواعد (السياسة). وكل تجاوز في الهرمية ينتمي إلى محور واحد.
3. **استخرج محورًا واحدًا في كل مرة إلى واجهة**، بادئًا بالذي تجاوزاته أكثر تبعثرًا. واجعل الصنف الأساسي يفوّض إليها.
4. **انقل التجاوزات إلى تنفيذات** الواجهة الجديدة، حاذفًا إياها من الأصناف الفرعية.
5. **اطوِ المستويات الفارغة** حين تفقد آخر تجاوز لها.
6. **أبقِ الوراثة حيث تكون ضحلة وصادقة**: واجهة بعدة تنفيذات، أو قاعدة مجردة واحدة بـ[طريقة القالب](../طريقة-القالب/) واحدة ودون تفريع إضافي، سهلة القراءة.

## متى تستخدمه

الهرميات العميقة أو كثيفة التجاوز أحيانًا خيار معقول:

- **نقاط توسعة أطر عمل لا تتحكم فيها.** إن تطلبت عدة أدوات UI (واجهة المستخدم) توسيع `Component` من `Widget` من `Element`، فاقبل عمقها وأبقِ إضافاتك في مستوى واحد.
- **تصنيفات حقيقية مستقرة.** أنواع عقد شجرة الصياغة المجردة في مترجم، أو هرمية أشكال في مكتبة رسوميات، قد تكون عميقة مع بقائها مقروءة، لأن الأصناف نادرًا ما تتجاوز السلوك بطرق مرتدة.
- **[النوع الأعلى للطبقة](../النوع-الأعلى-للطبقة/) واحد موثق جيدًا** يقدم سباكة مشتركة (الهوية، والطوابع الزمنية) لكل كيان، بلا خطافات يجب أن تتجاوزها الأصناف الفرعية.
- **كود قصير العمر** حيث تكلف إعادة الهيكلة أكثر من وقت القراءة المتبقي.

## متى لا تستخدمه

- **حين يتغير السلوك على أكثر من محور.** يعالج التركيب التنويع المستقل؛ وتفرض الوراثة مجموعة تركيبية من الأصناف الفرعية.
- **حين يجب أن تستدعي الأصناف الفرعية `super` في مواضع محددة.** ذلك بروتوكول مخفي؛ استبدل به متعاونين صريحين.
- **حين تستدعي الأصناف الأساسية خطافات متجاوَزة بعد عدة مستويات إلى الأسفل.** ذلك رسم الاستدعاءات المرتد، وهو المشكلة.
- **حين توجد الوراثة فقط لمشاركة الكود.** استخرج دالة أو متعاونًا بدلًا من ذلك؛ إعادة الاستخدام لا تحتاج علاقة «هو من نوع».
- **حين تفرّع فرق خارج فريقك أصنافك.** يصبح كل تغيير في الأساس تغييرًا كاسرًا محتملًا لأصناف فرعية لا تستطيع رؤيتها.

## أنماط ذات صلة

- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): المبدأ الذي يمنع مشكلة اليويو ويعالجها.
- [طريقة القالب](../طريقة-القالب/): لا بأس بها على مستوى واحد؛ ومكدسة عبر مستويات كثيرة، تنتج رسم الاستدعاءات المرتد.
- [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/): إعادة الهيكلة الجوهرية لنقل التنويع خارج الهرمية.
- [طي الهرمية](../طي-الهرمية/): يزيل المستويات التي لم تعد تستحق مكانها.
- [الإرث المرفوض](../الإرث-المرفوض/): أصناف فرعية لا تريد ما ترثه، رفيق متكرر للهرميات العميقة.
- [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/): سلاسل التجاوز العميقة تجعل قابلية الاستبدال صعبة التفكير فيها وسهلة الكسر.
- [هرميات الوراثة المتوازية](../هرميات-الوراثة-المتوازية/): ما يحدث حين يُفرض محور تنويع ثانٍ على الوراثة.
- [النوع الأعلى للطبقة](../النوع-الأعلى-للطبقة/): الشكل المقبول الضحل لصنف أساسي مشترك.

## المراجع وقراءات إضافية

- David Taenzer وMurthy Ganti وSunil Podar، «Problems in Object-Oriented Software Reuse»، *ECOOP '89: Proceedings of the Third European Conference on Object-Oriented Programming*، Cambridge University Press، 1989. الورقة التي سمّت المشكلة.
- Wikipedia، «Yo-yo problem». <https://en.wikipedia.org/wiki/Yo-yo_problem>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. يحاجّ الفصل الأول لصالح تفضيل تركيب الكائنات على وراثة الأصناف.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. Replace Subclass with Delegate وReplace Superclass with Delegate وCollapse Hierarchy. <https://refactoring.com/>
- Martin Fowler، «CallSuper»، martinfowler.com. <https://martinfowler.com/bliki/CallSuper.html>
- Shyam R. Chidamber وChris F. Kemerer، «A Metrics Suite for Object Oriented Design»، *IEEE Transactions on Software Engineering*، 1994. يعرّف عمق شجرة الوراثة (DIT) بين مقاييس أخرى.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البنود عن تفضيل التركيب على الوراثة والتصميم للوراثة أو منعها.
- Wikipedia، «Fragile base class». <https://en.wikipedia.org/wiki/Fragile_base_class>
