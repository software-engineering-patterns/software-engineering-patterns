---
title: الكيان
slug: الكيان
category: domain-driven-design
kind: pattern
summary: نمذج كائن نطاق تعرّفه هوية مستمرة عبر الزمن وتغيرات الحالة، لا سماته.
aliases:
  - الكيان
  - الكائن المرجعي
  - Entity
  - Reference Object
tags:
  - domain-modeling
  - tactical-design
  - identity
  - object-oriented-design
related:
  - كائن-القيمة
  - التجميعة
  - حقل-الهوية
  - المستودع
  - نموذج-النطاق
  - المصنع
  - خريطة-الهوية
  - حدث-النطاق
---
# الكيان

## ملخص

الكيان كائن نطاق هويته أهم من سماته. العميل الذي يغيّر اسمه، وبريده الإلكتروني، وعنوانه لا يزال العميل نفسه؛ والعميلان اللذان يتصادف أن لهما الاسم نفسه لا يزالان عميلين. تعطي الكيان معرّفًا مستقرًا، وتقارن الكيانات بذلك المعرّف، وتترك سماته تتغير عبر دورة حياة بينما تبقى الهوية ثابتة.

## أسماء أخرى

الكائن المرجعي (Reference Object)، مصطلح Martin Fowler في *Patterns of Enterprise Application Architecture*، في مقابل كائن القيمة. وتظهر كلمة «الكيان» أيضًا في [نمذجة الكيانات والعلاقات](https://en.wikipedia.org/wiki/Entity%E2%80%93relationship_model) وفي أطر التخطيط الكائني العلائقي (ORM) مثل Entity Framework، حيث تعني «صنفًا معيّنًا إلى جدول». وتلك فكرة تخزين؛ أما كيان التصميم الموجه بالنطاق (DDD) فقرار نمذجة بشأن الهوية، و«كيانات» ORM كثيرة تُنمذج أفضل كائنات قيمة.

## الغرض

تمثيل الأشياء التي يتتبعها النطاق أفرادًا عبر الزمن، حتى تستطيع البرمجيات متابعة شيء واحد عبر كل تغيراته، والتمييز بين أشياء متشابهة المظهر، وإبقاء القواعد الخاصة بكيفية تغيّر ذلك الشيء في مكان واحد.

## المشكلة

يخزّن برنامج ولاء الأعضاء سجلات عادية مفتاحها عنوان البريد الإلكتروني. ويعمل حتى يغيّر عضو بريده. يحدّث فريق الدعم السجل، وفجأة يصبح تاريخ نقاط العضو، الذي كان مفتاحه البريد القديم، ملكًا لا أحد. ويسجّل عضو آخر بالعنوان المعاد تدويره لحساب مغلق فيرث نقاط ذلك الشخص. ويدمج ترحيل بيانات عضوين «مكررين» يتشاركان اسمًا وتاريخ ميلاد، وهما في الواقع توأمان.

لكل واحدة من تلك العلل السبب نفسه: خلط النظام بين *شكل العضو* و*أي عضو هو*. قد تتغير سمات مثل البريد، والاسم، والعنوان، وقد يتشاركها أفراد مختلفون. ويحتاج البرنامج مفهومًا للتماثل ينجو من التغيير ولا يعتمد على المصادفة.

وتقبع مشكلة ثانية أهدأ في الكود نفسه. تتبعثر تحديثات الأعضاء عبر المتحكمات والسكربتات التي تضبط الحقول مباشرة: `member.tier = "gold"`، و`member.status = "closed"`. ولا شيء يمنع عضوًا مغلقًا من كسب النقاط، أو مستوى من الضبط دون الإنفاق المؤهِّل. للسجل هوية في قاعدة البيانات، لكن لا سلوك يحرس دورة حياته.

## السياق والقوى المؤثرة

- **تُتتبع بعض الأشياء أفرادًا.** يهتم النطاق بأي عميل، وأي شحنة، وأي حساب مصرفي، لا بالقيم التي تحملها فقط.
- **تتغير السمات.** تتغير الأسماء، والعناوين، والحالات، والأرصدة، أحيانًا كثيرًا؛ ويجب أن يبقى الشيء معروفًا طوال ذلك.
- **توجد المتشابهات.** طلبان للعناصر نفسها بالسعر نفسه لا يزالان طلبين.
- **يجب أن تكون الهوية مستقرة عبر الأنظمة والزمن.** يظهر العضو نفسه في قاعدة البيانات، وفي الأحداث، وفي [السياق المحدود](../السياق-المحدود/) أخرى، وفي تذاكر الدعم بعد سنوات.
- **الهوية مكلفة.** يحتاج كل كيان توليد معرّفات، وبحثًا، وإدارة دورة حياة، وعناية بالتعديل المتزامن. وجعل كل شيء كيانًا يضاعف تلك الكلفة.
- **لقواعد دورة الحياة مكان ما.** «لا يستطيع حساب مغلق كسب النقاط» قاعدة عن حالة فرد واحد عبر الزمن.

## الحل

حين يتميز كائن بهويته لا بسماته، اجعل تلك الهوية أساسية في النموذج. أبقِ تعريف الصنف مركزًا على استمرارية دورة الحياة والهوية: أعطه معرّفًا فريدًا داخل النطاق المعني لا يتغير أبدًا، وعرّف المساواة بدلالة ذلك المعرّف فقط، ودع السمات تتطور عبر دوال تفرض قواعد النطاق.

القرارات الأساسية:

- **من أين تأتي الهوية.** قد يوفرها النطاق (رقم جواز سفر، أو رقم تعريف مركبة)، وقد يولّدها التطبيق ([UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier)، يُولَّد عادةً مبكرًا حتى يملك الكيان هويته قبل حفظه)، وقد تعيّنها قاعدة البيانات (مفتاح بزيادة تلقائية، ما يعني أن الكيان بلا هوية حتى يُخزّن). فضّل المعرّفات التي يتحكم فيها التطبيق.
- **ماذا تعني المساواة.** كائنا كيان هما الكيان نفسه إذا وفقط إذا كان لهما المعرّف والنوع نفسه. ولا صلة لقيم السمات بالتماثل.
- **ما الذي يجوز أن يتغير، وكيف.** اعرض دوالًا كاشفة عن النية (`changeEmail`، و`close`، و`earnPoints`) بدلًا من الضابطات، وافرض قواعد دورة الحياة داخلها.
- **ما الذي يكون قيمة بدلًا من ذلك.** انقل السمات الوصفية إلى [كائن القيمة](../كائن-القيمة/) (`EmailAddress`، و`PostalAddress`، و`Points`) حتى يكون الكيان غلافًا رقيقًا من الهوية ودورة الحياة حول قيم حسنة السلوك.

المشاركون:

- **الكيان**: الهوية، وحالة دورة الحياة، والسلوك.
- **المعرّف**: كثيرًا ما يكون نوع قيمة صغيرًا خاصًا به حتى لا تختلط معرّفات الكيانات المختلفة.
- **كائنات القيمة**: السمات التي يحملها الكيان.
- **[المستودع](../المستودع/)**: يجد الكيانات ويخزّنها حسب الهوية.
- **[المصنع](../المصنع/)** أو دالة إنشاء: يعيّن الهوية ويؤسس الحالة الصالحة الأولية.

## البنية

```mermaid
classDiagram
    class Member {
        +MemberId id
        -EmailAddress email
        -Tier tier
        -MemberStatus status
        -Points balance
        +changeEmail(EmailAddress)
        +earn(Points)
        +close(reason)
        +equals(Member) bool
    }
    class MemberId {
        +string value
    }
    class EmailAddress {
        +string value
    }
    class Points {
        +number amount
        +add(Points) Points
    }
    Member --> MemberId : identified by
    Member --> EmailAddress
    Member --> Points
    MemberRepository ..> Member : finds by MemberId
```

يُعرَّف الكيان `Member` بـ`MemberId` لا يتغير أبدًا. وبريده، ومستواه، ورصيد نقاطه كائنات قيمة تُستبدل، لا تُعدَّل، حين تتغير. ويجد المستودع الأعضاء بالمعرّف، لا بالبريد أبدًا، فلا يستطيع بريد متغيّر أن يُيتّم أي شيء يشير إلى العضو.

## مثال

```typescript
// Identity as its own type, so a MemberId cannot be passed where an OrderId is expected.
export class MemberId {
  private constructor(readonly value: string) {}
  static generate(): MemberId {
    return new MemberId(crypto.randomUUID());
  }
  static from(value: string): MemberId {
    if (!/^[0-9a-f-]{36}$/.test(value)) throw new Error(`Invalid member id: ${value}`);
    return new MemberId(value);
  }
  equals(other: MemberId): boolean {
    return this.value === other.value;
  }
}

// Value objects: compared by value, immutable.
export class EmailAddress {
  private constructor(readonly value: string) {}
  static parse(raw: string): EmailAddress {
    const normalized = raw.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) throw new Error(`Invalid email: ${raw}`);
    return new EmailAddress(normalized);
  }
}

export class Points {
  constructor(readonly amount: number) {
    if (!Number.isInteger(amount) || amount < 0) throw new Error("Points must be a non-negative integer");
  }
  add(other: Points): Points {
    return new Points(this.amount + other.amount);
  }
}

type Tier = "standard" | "silver" | "gold";
type MemberStatus = "active" | "closed";

export type MemberEvent =
  | { type: "MemberEmailChanged"; memberId: string; from: string; to: string }
  | { type: "PointsEarned"; memberId: string; points: number; balance: number }
  | { type: "MemberPromoted"; memberId: string; tier: Tier }
  | { type: "MemberClosed"; memberId: string; reason: string };

export interface MemberSnapshot {
  id: string;
  email: string;
  tier: Tier;
  status: MemberStatus;
  balance: number;
  lifetimePoints: number;
}

export class Member {
  private readonly pending: MemberEvent[] = [];

  private constructor(
    readonly id: MemberId,
    private email: EmailAddress,
    private tier: Tier,
    private status: MemberStatus,
    private balance: Points,
    private lifetimePoints: Points,
  ) {}

  // Creation: identity is assigned here, before the member is ever saved.
  static enroll(email: EmailAddress): Member {
    return new Member(MemberId.generate(), email, "standard", "active", new Points(0), new Points(0));
  }

  // Reconstitution from storage: no rules re-run, no events raised.
  static fromSnapshot(s: MemberSnapshot): Member {
    return new Member(
      MemberId.from(s.id), EmailAddress.parse(s.email), s.tier, s.status,
      new Points(s.balance), new Points(s.lifetimePoints),
    );
  }

  changeEmail(next: EmailAddress): void {
    this.ensureActive();
    if (next.value === this.email.value) return;
    this.pending.push({ type: "MemberEmailChanged", memberId: this.id.value, from: this.email.value, to: next.value });
    this.email = next;
  }

  earn(points: Points): void {
    this.ensureActive();
    this.balance = this.balance.add(points);
    this.lifetimePoints = this.lifetimePoints.add(points);
    this.pending.push({ type: "PointsEarned", memberId: this.id.value, points: points.amount, balance: this.balance.amount });
    this.promoteIfQualified();
  }

  close(reason: string): void {
    if (this.status === "closed") return;
    this.status = "closed";
    this.pending.push({ type: "MemberClosed", memberId: this.id.value, reason });
  }

  equals(other: Member): boolean {
    return this.id.equals(other.id); // identity, never attributes
  }

  pullEvents(): MemberEvent[] {
    return this.pending.splice(0, this.pending.length);
  }

  toSnapshot(): MemberSnapshot {
    return {
      id: this.id.value, email: this.email.value, tier: this.tier, status: this.status,
      balance: this.balance.amount, lifetimePoints: this.lifetimePoints.amount,
    };
  }

  private promoteIfQualified(): void {
    const next: Tier = this.lifetimePoints.amount >= 50_000 ? "gold"
      : this.lifetimePoints.amount >= 10_000 ? "silver" : "standard";
    if (next !== this.tier && next !== "standard") {
      this.tier = next;
      this.pending.push({ type: "MemberPromoted", memberId: this.id.value, tier: next });
    }
  }

  private ensureActive(): void {
    if (this.status !== "active") throw new Error(`Member ${this.id.value} is closed`);
  }
}
```

يُظهر استخدامه الهوية تؤدي عملها. يغيّر العضو بريده ويحتفظ بنقاطه، ويبقى عضوان بسمات متطابقة متميزين.

```typescript
interface MemberRepository {
  findById(id: MemberId): Promise<Member | undefined>;
  save(member: Member): Promise<void>;
}

async function recordPurchase(members: MemberRepository, memberId: string, spendCents: number): Promise<void> {
  const member = await members.findById(MemberId.from(memberId));
  if (!member) throw new Error(`No member ${memberId}`);
  member.earn(new Points(Math.floor(spendCents / 100)));
  await members.save(member);
}

const ana = Member.enroll(EmailAddress.parse("ana@example.com"));
ana.earn(new Points(12_000));
ana.changeEmail(EmailAddress.parse("ana.lima@example.com"));
console.log(ana.toSnapshot().tier); // "silver": history followed the identity, not the email

const twinA = Member.enroll(EmailAddress.parse("twins@example.com"));
const twinB = Member.enroll(EmailAddress.parse("twins@example.com"));
console.log(twinA.equals(twinB)); // false: same attributes, different individuals

const reloaded = Member.fromSnapshot(ana.toSnapshot());
console.log(reloaded.equals(ana)); // true: different object in memory, same entity
```

لاحظ الفصل بين `enroll` و`fromSnapshot`. إنشاء عضو جديد حدث نطاق بقواعد؛ وتحميل موجود ليس كذلك، فتتخطى إعادة البناء التحقق الذي لا ينطبق إلا على الأعضاء الجدد ولا تطلق أحداثًا. ولاحظ أن `twinA` و`twinB` يتشاركان بريدًا هنا فقط لإيضاح الفكرة؛ وهل يجب أن يكون البريد فريدًا عبر الأعضاء قاعدة منفصلة لا يستطيع كيان واحد فرضها وحده، لأنها تمتد عبر أعضاء كثيرين (انظر [خدمة النطاق](../خدمة-النطاق/) و[التجميعة](../التجميعة/)).

## متى تستخدمه

- حين يتتبع النطاق شيئًا فرديًا عبر الزمن: العملاء، والحسابات، والطلبات، والشحنات، والوثائق، والمرضى، والأجهزة.
- حين يجب أن يُعامل كائنان بسمات متطابقة مختلفين مع ذلك.
- حين تحتاج كائنات أخرى، أو سياقات أخرى، أو أطراف خارجية الإشارة إلى هذا الشيء بمرجع مستقر.
- حين يكون للشيء دورة حياة بحالات وقواعد عن الانتقالات المسموحة.
- حين تحتاج تغييراته تدقيقًا، أو إصدارات، أو تحكمًا في التزامن.

## متى لا تستخدمه

- حين لا تهم إلا القيمة: المبالغ المالية، ونطاقات التواريخ، والعناوين كما تُكتب على ملصق، والألوان، والقياسات. استخدم [كائن القيمة](../كائن-القيمة/).
- لمجرد أن الكائن مخزّن في جدول قاعدة بيانات خاص به. شكل التخزين لا يقرر الهوية؛ فقد يكون سطر طلب قيمة داخل طلب حتى إن كان له صفه الخاص.
- حين تكون «الهوية» في الحقيقة مفتاحًا طبيعيًا قد يتغير، مثل بريد أو رقم هاتف. استخدم معرّفًا بديلًا واحفظ المفتاح الطبيعي سمةً.
- للإسقاطات والتقارير للقراءة فقط. تحتاج عادةً معرّفًا للبحث لكن بلا دورة حياة أو سلوك؛ فبنية بيانات عادية أو [كائن نقل البيانات](../كائن-نقل-البيانات/) يكفي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتتبع الأفراد بشكل صحيح عبر التغيير | يتطلب توليد معرّفات، وبحثًا، وإدارة دورة حياة |
| تعيش قواعد دورة الحياة مع الشيء الذي تحكمه | تستدعي الحالة القابلة للتعديل تعارضات التزامن |
| مراجع مستقرة عبر السياقات وعلى مر الزمن | يحوّل الإفراط في الاستخدام القيم البسيطة إلى كائنات ثقيلة |
| المساواة واضحة ورخيصة | يجب إبقاء الهوية متسقة عبر النسخ والذواكر المؤقتة |
| موطن طبيعي للأحداث عما حدث له | يسهل انحداره إلى كيس ضابطات بلا سلوك |

التوتر المحوري بين الهوية والبساطة. الهوية ما يجعل الكيان مفيدًا، وهي أيضًا ما يجعله مكلفًا: قابل للتعديل، ومشترك، ومخزّن، ويُحرَّر بالتزامن. وأفضل نماذج الكيانات تبقي الكيان نفسه رقيقًا (معرّف، ودورة حياة، والقواعد التي تحرس الانتقالات) وتدفع البيانات الوصفية إلى كائنات قيمة غير قابلة للتعديل. وعند الشك، نمذج المفهوم قيمةً أولًا ورقّه إلى كيان فقط حين يتتبعه النطاق حقًا فردًا.

## ملاحظات التنفيذ

- **ولّد المعرّفات في التطبيق.** تتيح لك UUID أو ما يشبهها إنشاء كيان، والإشارة إليه في الأحداث، وحفظه في خطوة واحدة، دون رحلة إلى قاعدة البيانات لمفتاح بزيادة تلقائية.
- **اجعل معرّفاتك ذات أنواع.** يمنع صنف `MemberId` أو نوع سلسلة موسوم تمرير معرّف طلب حيث ينتمي معرّف عضو.
- **المساواة بالمعرّف، لا بالمرجع.** قد يمثل كائنان في الذاكرة حُمّلا منفصلين الكيان نفسه. وتحفظ [خريطة الهوية](../خريطة-الهوية/) كائنًا واحدًا لكل معرّف داخل وحدة عمل، إن احتجت ذلك الضمان.
- **تجنّب الضابطات العامة.** سمِّ العمليات بأفعال النطاق حتى تظهر [اللغة المشتركة](../اللغة-المشتركة/) في الواجهة البرمجية ويكون للقواعد موطن واحد. والكيان بالجالبات والضابطات فقط عَرَض لـ[نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/).
- **افصل الإنشاء عن إعادة البناء.** تحقق وأطلق الأحداث عند الإنشاء؛ وتخطَّ كليهما عند التحميل من التخزين.
- **انتبه لنطاق التفرد.** رقم سطر الطلب فريد فقط داخل طلبه. وتنتمي مثل هذه الهويات المحلية إلى كيانات داخل [التجميعة](../التجميعة/)، يُشار إليها عبر جذر التجميعة.
- **التزامن.** أضف رقم إصدار واستخدم [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/) حين يستطيع عدة مستخدمين تحرير الكيان نفسه.
- **تخطيط التخزين.** يخزّن [حقل الهوية](../حقل-الهوية/) معرّف الكيان في صفه في قاعدة البيانات؛ وينبغي ألا يملي التخطيط النموذج.

## استخدامات معروفة

- يستخدم *Domain-Driven Design* لـEvans كيانات مثل البضائع، والعملاء، والرحلات في مثال الشحن، ويقابلها بكائنات القيمة.
- تُظهر إرشادات Microsoft للخدمات المصغرة في .NET أصنافًا أساسية للكيانات بمساواة مبنية على الهوية في تطبيقها المرجعي eShopOnContainers.
- يعيّن كلٌّ من Java Persistence API (JPA) وEntity Framework Core الكائنات ذات المعرّفات إلى صفوف قاعدة البيانات، وتبني قواعد كود DDD كثيرة كيانات النطاق فوقهما مع إبقاء اهتمامات التخزين عند الأطراف.

## أنماط ذات صلة

- [كائن القيمة](../كائن-القيمة/): النظير المعرَّف بالسمات؛ وينبغي أن تكون معظم سمات الكيان كائنات قيمة.
- [التجميعة](../التجميعة/): عنقود من الكيانات والقيم بكيان واحد جذرًا وحدًّا للاتساق.
- [المستودع](../المستودع/): يخزّن الكيانات ويسترجعها حسب الهوية.
- [المصنع](../المصنع/): ينشئ الكيانات في حالة أولية صالحة ويعيّن الهوية.
- [حقل الهوية](../حقل-الهوية/): نمط التخزين لحفظ معرّف الكيان.
- [خريطة الهوية](../خريطة-الهوية/): تضمن كائنًا واحدًا في الذاكرة لكل هوية كيان داخل جلسة.
- [حدث النطاق](../حدث-النطاق/): يسجّل ما حدث لكيان في دورة حياته.
- [نموذج النطاق](../نموذج-النطاق/): النموذج الكلي الذي تعيش فيه الكيانات.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 5، «A Model Expressed in Software». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 5، «Entities». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002.
- Martin Fowler، «EvansClassification»، martinfowler.com. <https://martinfowler.com/bliki/EvansClassification.html>
- Microsoft، «Design a microservice domain model»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft، «Using tactical DDD to design microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Scott Millett وNick Tune، *Patterns, Principles, and Practices of Domain-Driven Design*، Wrox، 2015. <https://www.wiley.com/en-us/Patterns%2C+Principles%2C+and+Practices+of+Domain+Driven+Design-p-9781118714706>
- ويكيبيديا، «Identity (object-oriented programming)». <https://en.wikipedia.org/wiki/Identity_(object-oriented_programming)>
