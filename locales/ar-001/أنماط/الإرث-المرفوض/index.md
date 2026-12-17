---
title: الإرث المرفوض
slug: الإرث-المرفوض
category: code-smells
kind: code-smell
summary: يرث صنف فرعي طرقًا أو بيانات لا يريدها، فيتجاهلها، أو يتجاوزها لتفعل لا شيء، أو يرمي خطأً، ما يشير إلى هرمية لا تلائم.
aliases:
  - الإرث المرفوض
  - Refused Bequest
tags:
  - inheritance
  - polymorphism
  - refactoring
  - code-quality
related:
  - مبدأ-استبدال-ليسكوف
  - التركيب-بدلًا-من-الوراثة
  - إنزال-الطريقة
  - إنزال-الحقل
  - استبدال-الصنف-الأعلى-بمفوَّض
  - استبدال-الصنف-الفرعي-بمفوَّض
  - مبدأ-فصل-الواجهات
  - مشكلة-اليويو
---
# الإرث المرفوض

## ملخص

[الوراثة](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) وصية: يتلقى الصنف الفرعي كل طريقة وحقل من أبيه. والإرث المرفوض ما تشمه حين لا يريد صنف فرعي جزءًا مما تلقاه. فيترك الحقول الموروثة غير مستخدمة، أو يتجاوز الطرق الموروثة بأجسام فارغة، أو يرمي منها «غير مدعوم». ويلاحظ Fowler وBeck في *Refactoring* أن الشكل الخفيف، صنف فرعي يتجاهل بعض التنفيذ الموروث، شائع وكثيرًا ما يكون غير ضار. والشكل القوي حين يرفض صنف فرعي *واجهة* الأب: لا يعود المستدعون الذين يحملون مرجعًا إلى نوع الأب يستطيعون الوثوق بأن طريقة ستعمل. وهذا يكسر [مبدأ استبدال ليسكوف](https://en.wikipedia.org/wiki/Liskov_substitution_principle) ويجب إصلاحه.

## الأعراض

- تجاوزات ترمي: `throw new Error("Not supported")`، `throw new UnsupportedOperationError()`.
- تجاوزات بأجسام فارغة، أو تعيد قيمة صورية (`return 0`، `return []`) فقط لإرضاء الأب.
- حقول موروثة لا تُقرأ ولا تُكتب أبدًا في الصنف الفرعي، أو تُعيَّن بقيم مؤقتة في مُنشئه.
- مستدعون يفحصون النوع الملموس قبل استدعاء طريقة: `if (!(method instanceof GiftCard)) method.refund(...)`.
- صنف فرعي لا يستخدم إلا طريقة مساعدة أو اثنتين من أب كبير، كأنه ورث لإعادة استخدام الكود لا لأنه نوع من الأب.
- توثيق على الأب باستثناءات: «كل وسائل الدفع يمكن استردادها، عدا بطاقات الهدايا».
- اختبارات لعقد الأب يجب تخطيها لصنف فرعي واحد.

## لماذا يضر

تقطع هرمية الأصناف وعدًا: أي شيء تستطيع فعله بالأب، تستطيع فعله بأي ابن. والكود الذي يقبل نوع الأب يعتمد على ذلك الوعد دون النظر إلى أي صنف فرعي أُعطي. وحين يرفض صنف فرعي جزءًا من الإرث، يصبح الوعد كاذبًا، ويظهر الفشل وقت التشغيل في كود لم يفعل شيئًا خاطئًا، كثيرًا بعيدًا عن الصنف الفرعي.

ورد الفعل المعتاد دفاعي: يضيف المستدعون فحوص `instanceof`، ولديك الآن [التبديلات المتكررة](../التبديلات-المتكررة/) على النوع، التي كان يُفترض أن يزيلها تعدد الأشكال. وكل صنف فرعي جديد يفرض مراجعة كل فحص كهذا.

وحتى للشكل الخفيف كلفة. الحقول الموروثة غير المستخدمة تربك القرّاء («هل للمنتج الرقمي وزن؟»)، وتضخّم الكائنات، وتدعو سوء الاستخدام. والآباء المشكَّلون باتحاد حاجات كل صنف فرعي ينمون حتى يصعب تغييرهم، وكل تغيير في الأب يخاطر بكسر أصناف فرعية كانت تستعير الكود فحسب. ويقفز القرّاء صعودًا وهبوطًا في الهرمية لمعرفة أي سلوك ينطبق، [مشكلة اليويو](../مشكلة-اليويو/).

## الأسباب

- **الوراثة لإعادة استخدام الكود.** يوسّع صنف آخر ليحصل على بضع طرق مفيدة، دون أن يكون نوعًا فرعيًا حقيقيًا. والمثال الكلاسيكي من مكتبة Java المعيارية `java.util.Stack` الموسِّع لـ`Vector`، ما يعطي المكدس كل عمليات القائمة، بما فيها الإدراج في المنتصف.
- **تعميم كان مبكرًا.** صُمم الأب حول أول صنفين فرعيين؛ والثالث لا يلائم، لكن التوسيع كان أسرع طريقة للشحن.
- **التصنيف الواقعي فوق السلوك.** «بطاقة الهدايا وسيلة دفع» صحيح في المحادثة. وهل تدعم كل عملية في صنف `PaymentMethod` لديك سؤال مختلف.
- **أصناف أساس سمينة.** أب بمسؤوليات كثيرة يضمن أن بعض الأصناف الفرعية لن تريدها كلها.

## مثال

ينمذج نظام دفع وسائل الدفع بصنف أساس. جاءت البطاقات أولًا، فيدعم صنف الأساس كل ما تدعمه البطاقة.

```typescript
export abstract class PaymentMethod {
  constructor(readonly customerId: string) {}

  abstract authorize(amountCents: number): Promise<string>; // returns an authorization ID
  abstract capture(authorizationId: string): Promise<void>;
  abstract refund(authorizationId: string, amountCents: number): Promise<void>;
  abstract saveForFutureUse(): Promise<void>;
}

export class CardPayment extends PaymentMethod {
  constructor(customerId: string, private readonly token: string) { super(customerId); }

  async authorize(amountCents: number) { return gateway.authorize(this.token, amountCents); }
  async capture(id: string) { await gateway.capture(id); }
  async refund(id: string, amountCents: number) { await gateway.refund(id, amountCents); }
  async saveForFutureUse() { await vault.store(this.customerId, this.token); }
}

export class GiftCardPayment extends PaymentMethod {
  constructor(customerId: string, private readonly code: string) { super(customerId); }

  async authorize(amountCents: number) { return giftCards.hold(this.code, amountCents); }
  async capture(id: string) { await giftCards.redeem(id); }
  async refund(): Promise<void> {
    throw new Error("Gift card payments cannot be refunded; issue store credit instead");
  }
  async saveForFutureUse(): Promise<void> {
    // Gift cards are single-use; silently do nothing.
  }
}

// A caller written against the base class.
export async function cancelOrder(payment: PaymentMethod, authorizationId: string, amountCents: number) {
  await payment.refund(authorizationId, amountCents); // throws for gift cards
}

declare const gateway: {
  authorize(token: string, cents: number): Promise<string>;
  capture(id: string): Promise<void>;
  refund(id: string, cents: number): Promise<void>;
};
declare const vault: { store(customerId: string, token: string): Promise<void> };
declare const giftCards: { hold(code: string, cents: number): Promise<string>; redeem(id: string): Promise<void> };
```

يرفض `GiftCardPayment` جزأين من إرثه: أحدهما بصوت عالٍ (`refund` يرمي) والآخر بهدوء (`saveForFutureUse` لا يفعل شيئًا، فيبدو مربع اختيار «تذكّر وسيلة الدفع هذه» عاملًا وهو ليس كذلك). وتُترجم `cancelOrder`، وتجتاز المراجعة، وتفشل في الإنتاج عند أول طلب بطاقة هدايا ملغى.

الإصلاح جعل الأنواع تقول الحقيقة. يحتفظ العقد الأساسي فقط بما تدعمه كل وسيلة دفع. وتصبح القدرات الاختيارية واجهات منفصلة لا ينفذها صنف إلا إن كان يملكها فعلًا، بروح [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/). ويطلب المستدعون الذين يحتاجون قدرة ما في أنواع معاملاتهم، أو يفحصونها مرة ويأخذون مسارًا بديلًا صريحًا.

```typescript
export interface PaymentMethod {
  readonly customerId: string;
  authorize(amountCents: number): Promise<string>;
  capture(authorizationId: string): Promise<void>;
}

export interface Refundable {
  refund(authorizationId: string, amountCents: number): Promise<void>;
}

export interface Storable {
  saveForFutureUse(): Promise<void>;
}

export class CardPayment implements PaymentMethod, Refundable, Storable {
  constructor(readonly customerId: string, private readonly token: string) {}
  async authorize(amountCents: number) { return gateway.authorize(this.token, amountCents); }
  async capture(id: string) { await gateway.capture(id); }
  async refund(id: string, amountCents: number) { await gateway.refund(id, amountCents); }
  async saveForFutureUse() { await vault.store(this.customerId, this.token); }
}

export class GiftCardPayment implements PaymentMethod {
  constructor(readonly customerId: string, private readonly code: string) {}
  async authorize(amountCents: number) { return giftCards.hold(this.code, amountCents); }
  async capture(id: string) { await giftCards.redeem(id); }
}

const isRefundable = (p: PaymentMethod): p is PaymentMethod & Refundable =>
  typeof (p as Partial<Refundable>).refund === "function";

export async function cancelOrder(payment: PaymentMethod, authorizationId: string, amountCents: number) {
  if (isRefundable(payment)) {
    await payment.refund(authorizationId, amountCents);
  } else {
    await storeCredit.issue(payment.customerId, amountCents); // the business rule, made explicit
  }
}

declare const gateway: {
  authorize(token: string, cents: number): Promise<string>;
  capture(id: string): Promise<void>;
  refund(id: string, cents: number): Promise<void>;
};
declare const vault: { store(customerId: string, token: string): Promise<void> };
declare const giftCards: { hold(code: string, cents: number): Promise<string>; redeem(id: string): Promise<void> };
declare const storeCredit: { issue(customerId: string, cents: number): Promise<void> };
```

ما زال هناك فحص نوع واحد في `cancelOrder`، لكنه نوع مختلف من الفحص. يسأل عن قدرة مصرّح بها، ويعرف المترجم ما يستطيع كل فرع استدعاءه، وقاعدة «بطاقات الهدايا تحصل على رصيد متجر» تعيش الآن في الكود بدلًا من رسالة خطأ. وتستطيع واجهة الدفع بالمثل عرض «احفظ وسيلة الدفع هذه» فقط لـ`Storable`.

والشكل الشائع الثاني الوراثة لإعادة الاستخدام. افترض أن سجل تدقيق للإلحاق فقط كُتب `class AuditLog extends Array<AuditEntry>` ليحصل على التكرار و`filter` مجانًا. لكنه يرث أيضًا `splice`، و`pop`، والإسناد بالفهرس، ما يجعل «للإلحاق فقط» أمنية. ويصلحه [استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/): احمل مصفوفة خاصة، واكشف `append` ومكرّرًا للقراءة فقط، ومرّر فقط العمليات التي ينبغي أن يملكها السجل.

## عمليات إعادة الهيكلة المفيدة

- [إنزال الطريقة](../إنزال-الطريقة/) و[إنزال الحقل](../إنزال-الحقل/): الإصلاح التقليدي للشكل الخفيف. انقل ما لا تستخدمه إلا بعض الأصناف الفرعية إلى تلك الأصناف، أو إلى شقيق جديد، حتى لا يحمل الأب إلا المشترك.
- [استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/): حين ورث الصنف الفرعي لإعادة الاستخدام ولا يدعم واجهة الأب، احمل الأب السابق حقلًا ومرّر فقط ما تحتاجه.
- [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/): حين يكون السلوك المتغير أفضل نمذجةً جزءًا قابلًا للتركيب لا صنفًا فرعيًا.
- [استخراج صنف أعلى](../استخراج-صنف-أعلى/): أدخل أبًا مشتركًا أصغر (أو واجهة) يستطيع كل صنف فرعي احترامه كاملًا.
- [طي الهرمية](../طي-الهرمية/): حين يرفض صنف فرعي الكثير بحيث بالكاد يختلف عن أبيه، أو بالكاد ينتمي معه.

## متى تستخدمه

تحمّل إرث مرفوض معقول حين:

- يتجاهل الصنف الفرعي فقط بعض *التنفيذ* الموروث (مساعدًا لا يستدعيه أبدًا، أو حقلًا محميًا لا يحتاجه) ويحترم الواجهة العامة للأب كاملًا. ويقول Fowler وBeck إن هذا الشكل الخفيف كثيرًا لا يستحق الإصلاح.
- يأتي الأب من إطار عمل لا تستطيع تغييره، ويتطلب الإطار أن توسّعه مع ترك معظم الخطافات بلا عمل (طرق دورة الحياة على مكونات الواجهة، مثلًا).
- تكون الطريقة المرفوضة موثقة اختيارية في عقد الأب، وكل مستدعٍ يعالج أصلًا نتيجة «غير مدعوم» بالتصميم (تأخذ واجهات المجموعات في Java هذا النهج مع العمليات الاختيارية).
- تكون الهرمية داخلية، وصغيرة، وعلى وشك الاستبدال.

## متى لا تستخدمه

أصلح الهرمية حين:

- يرمي تجاوز أو لا يفعل شيئًا بصمت لعملية يتوقع مستدعو نوع الأب أن تعمل.
- بدأ المستدعون يفحصون أنواع الأصناف الفرعية الملموسة قبل استدعاء الطرق الموروثة.
- ورث صنف فرعي أساسًا لإعادة استخدام الكود ويكشف عمليات أب ستفسد ثوابته.
- يجب تخطي اختبارات العقد المكتوبة للأب أو معاملتها حالة خاصة لصنف فرعي.

## أنماط ذات صلة

- [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/): المبدأ الذي ينتهكه الشكل القوي لهذه الرائحة.
- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): إرشاد التصميم خلف معظم الإصلاحات.
- [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/): الواجهات الصغيرة الخاصة بالقدرات تعني أن أحدًا لا يضطر لرفض شيء.
- [أصناف بديلة بواجهات مختلفة](../أصناف-بديلة-بواجهات-مختلفة/): المشكلة المعاكسة، حيث لا تتشارك أصناف واجهة ينبغي أن تتشاركها.
- [مشكلة اليويو](../مشكلة-اليويو/): صعوبة قراءة الهرميات العميقة، التي كثيرًا ما تزيدها التجاوزات الجزئية سوءًا.
- [هرميات الوراثة المتوازية](../هرميات-الوراثة-المتوازية/): علامة أخرى على أن الوراثة تحمل تصميمًا لا تلائمه.
- [طريقة القالب](../طريقة-القالب/): نمط مشروع قد تترك فيه الأصناف الفرعية طرق الخطاف الاختيارية فارغة بالتصميم.

## المراجع وقراءات إضافية

- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018، الفصل 3، «Bad Smells in Code» (كُتب مع Kent Beck)، والفصل 12، «Dealing with Inheritance». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler، كتالوج عمليات إعادة الهيكلة على الإنترنت، «Replace Superclass with Delegate». <https://refactoring.com/catalog/replaceSuperclassWithDelegate.html>
- Barbara Liskov وJeannette Wing، «A Behavioral Notion of Subtyping»، *ACM Transactions on Programming Languages and Systems*، 16(6)، 1994. <https://doi.org/10.1145/197320.197383>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. مصدر «favor object composition over class inheritance».
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018، «Favor composition over inheritance».
- Robert C. Martin، *Agile Software Development, Principles, Patterns, and Practices*، Prentice Hall، 2002. مبدأ ليسكوف ومبدأ فصل الواجهات.
- Oracle، توثيق Java SE API، «Class Stack». <https://docs.oracle.com/javase/8/docs/api/java/util/Stack.html>
- Wikipedia، «Liskov substitution principle». <https://en.wikipedia.org/wiki/Liskov_substitution_principle>
- Wikipedia، «Code smell». <https://en.wikipedia.org/wiki/Code_smell>
