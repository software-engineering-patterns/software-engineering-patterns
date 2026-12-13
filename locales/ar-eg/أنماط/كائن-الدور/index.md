---
title: كائن الدور
slug: كائن-الدور
category: object-oriented-design
kind: pattern
summary: نمذج الأدوار المختلفة التي يؤديها كائن كائناتِ أدوار منفصلة مرفقة بنواة مشتركة، حتى يمكن إضافة الأدوار وإزالتها وقت التشغيل دون اشتقاق.
aliases:
  - كائن الدور
  - الأدوار
  - Role Object
  - Roles
tags:
  - plop
  - structural
  - domain-modeling
  - composition
related:
  - كائن-الامتداد
  - المزخرف
  - الحالة
  - كائن-النوع
  - التركيب-بدلًا-من-الوراثة
  - التحكم-في-الوصول-القائم-على-الأدوار
  - وراثة-جدول-الصنف
---
# كائن الدور

## ملخص

يقسم كائن الدور الكيان إلى نواة تحمل ما يصح عنه دائمًا (الهوية، والاسم، والعنوان) ومجموعة من كائنات الأدوار تحمل ما لا يصح إلا ما دام يؤدي دورًا معيّنًا (عميل، ومورّد، وموظف). تدير النواة أدوارها، ويطلب العملاء من النواة الدور الذي يهمهم، ويمكن إضافة كل دور أو إزالته بينما يستمر الكيان في الحياة. وهو الإجابة القياسية عن «هذا الشيء أحيانًا مشترٍ، وأحيانًا بائع، وأحيانًا الاثنان».

## أسماء أخرى

الأدوار (Roles). كثيرًا ما يُناقش النمط تحت العنوان الأوسع [البرمجة الموجهة بالأدوار](https://en.wikipedia.org/wiki/Role-oriented_programming)، وتقارنه ورقة مارتن فاولر «Dealing with Roles» بعدة بدائل أبسط.

## الغرض

تكييف كائن مع حاجات العملاء المختلفة عبر كائنات أدوار مرفقة بشفافية، يمثّل كلٌّ منها دورًا يؤديه الكائن في سياق ذلك العميل. وهذا قريب من صياغة ديرك باومر (Dirk Bäumer) وديرك رييله (Dirk Riehle) وفولف زيبرسكي (Wolf Siberski) ومارتينا فولف (Martina Wulf). يدير الكائن مجموعة أدواره ديناميكيًا، ولا يرى كل سياق إلا الدور الذي يحتاجه.

## المشكلة

تأمل سوقًا بين الشركات. تسجّل الشركات، والنموذج البديهي صنف `Company`. ثم ينمو المنتج:

- بعض الشركات تشتري. وللمشترين حد ائتماني، وشروط دفع، وقائمة بالمشترين المعتمدين.
- بعض الشركات تبيع. وللبائعين حساب مصرفي لدفع المستحقات، ونسبة عمولة، وتقييم للتنفيذ، ورصيد معلّق.
- بعض الشركات تفعل الاثنين، ويمكن أن يصبح المشتري بائعًا الشهر القادم أو أن يُعلَّق بيعه بعد نزاع.

تستخدم المحاولة الأولى الوراثة: `BuyerCompany extends Company` و`SellerCompany extends Company`. وهذا يفشل في اللحظة التي تكون فيها شركة واحدة الاثنين معًا. يصلح صنف `BuyerSellerCompany` تلك الحالة ويستدعي دورًا ثالثًا (شريك لوجستي) يضاعف عدد الأصناف مرة أخرى. والأسوأ أن الكائن لا يستطيع تغيير صنفه: حين يبدأ مشترٍ بالبيع، ستضطر إلى إنشاء كائن جديد بهوية جديدة وترقيع كل مرجع إلى القديم.

تضع المحاولة الثانية كل شيء على `Company`. فصار لها `creditLimitCents` و`paymentTermsDays` و`payoutAccount` و`commissionRate` و`fulfillmentRating`، كلٌّ منها اختياري، وكلٌّ منها بلا معنى لبعض الشركات. وتفحص خدمة المستحقات `if (company.payoutAccount)` لتقرر هل الشيء بائع، ويضيف فريق المخاطر علم `isSellingSuspended` ينسى نصف الشيفرة فحصه. الصنف يتحول إلى [كائن الإله](../كائن-الإله/)، ولا يوجد مفهوم «البائع» إلا نمطًا من الحقول القابلة للفراغ.

## السياق والقوى المؤثرة

- **هوية واحدة، ومنظورات كثيرة.** تتحدث أنظمة الشراء والبيع والمالية الفرعية كلها عن الشركة نفسها ويجب أن تتفق على هويتها.
- **الأدوار تأتي وتذهب.** تكتسب الشركة أدوارًا وتفقدها طوال عمرها، ويجب أن ينجو الكائن الأساسي من تلك التغييرات.
- **الأدوار تحمل حالتها وقواعدها.** نسبة عمولة البائع ورصيد مستحقاته بيانات حقيقية بثوابت حقيقية، لا زخارف.
- **ينبغي أن تبقى الأنظمة الفرعية منفصلة.** ينبغي ألا يحتاج فريق الشراء إلى قراءة شيفرة البائع أو ترجمتها، والعكس.
- **التركيبات مفتوحة النهاية.** قد تنطبق أي مجموعة جزئية من الأدوار في آن، فلا يتسع صنف لكل تركيبة.
- **يحتاج العملاء أحيانًا إلى معاملة أي دور على أنه الكيان.** قد تتلقى خدمة إشعارات دور بائع وتظل تحتاج إلى اسم الشركة وبريدها الإلكتروني.

## الحل

افصل الكيان إلى نواة وأدوارها، وامنح الاثنين الواجهة الأساسية نفسها.

المشاركون هم:

- **المكوّن**: الواجهة المشتركة بين النواة وأدوارها، مثل `Party` بالحقول `id` و`legalName` و`contactEmail`. وتصرّح أيضًا بعمليات إدارة الأدوار: `hasRole` و`getRole` و`addRole` و`removeRole`.
- **نواة المكوّن**: الكائن الذي يحمل هوية الكيان وبياناته الجوهرية ويملك مجموعة أدواره.
- **دور المكوّن**: أساس مجرد للأدوار. يحمل مرجعًا إلى النواة ويمرر إليها كل عملية من عمليات المكوّن، فيمكن للدور أن يحل محل الكيان حيثما يُتوقع `Party`.
- **الأدوار الملموسة**: `BuyerRole` و`SellerRole` وغيرها، يضيف كلٌّ منها حالة دور واحد وسلوكه.
- **العميل**: يطلب من النواة الدور الذي يحتاجه سياقه، مستخدمًا نوع الدور أو اسمه مفتاحًا.

يجعل التمرير كائنات الأدوار تشبه [المزخرف](../المزخرف/): فهي تطبّق الواجهة نفسها التي تطبّقها النواة وتفوّض إليها. والفرق في الغرض والعمر. يضيف المزخرف سلوكًا إلى عملية تملكها النواة أصلًا؛ أما الدور فيضيف وجهًا مختلفًا، بحالته الخاصة، وتتتبع النواة الوجوه التي تملكها حاليًا. وبالمقارنة مع [كائن الامتداد](../كائن-الامتداد/)، فإن كائن الدور هو التخصيص الخاص بنمذجة المجال: الامتدادات عادةً عروض عديمة الحالة تُحسب من الموضوع، أما الأدوار فمفاهيم أعمال ببيانات يجب تخزينها والتحقق منها وإحالتها إلى التقاعد.

## البنية

```mermaid
classDiagram
    class Party {
        <<interface>>
        +id: string
        +legalName: string
        +getRole~R~(type) R or undefined
        +hasRole(type) boolean
    }
    class PartyCore {
        -roles: Map
        +addRole(role)
        +removeRole(type)
    }
    class PartyRole {
        <<abstract>>
        #core: PartyCore
    }
    class BuyerRole {
        +creditLimitCents: number
        +canPurchase(amountCents) boolean
    }
    class SellerRole {
        +commissionRate: number
        +settle(saleCents) Payout
    }
    Party <|.. PartyCore
    Party <|.. PartyRole
    PartyRole <|-- BuyerRole
    PartyRole <|-- SellerRole
    PartyCore o--> PartyRole : roles
    PartyRole --> PartyCore : forwards to
```

يطلب عميل يعالج إتمام الشراء من الشركة دورها `BuyerRole` ويفحص الحد الائتماني. وتطلب خدمة المستحقات من الشركة نفسها دورها `SellerRole` وتسوّي عملية بيع. ويمرر الدوران كلاهما أسئلة الهوية (`id` و`legalName`) إلى `PartyCore` المشتركة، فيتفقان على هوية الشركة. وإضافة دور البائع إلى مشترٍ موجود استدعاء `addRole` واحد على النواة؛ ولا يتغير شيء آخر ولا تنكسر أي مراجع.

## مثال

يستخدم المثال صنف الدور مفتاحًا للبحث، ما يُبقي `getRole` محددة الأنواع بالكامل دون أسماء نصية.

```typescript
type RoleType<R extends PartyRole> = abstract new (core: PartyCore, ...args: never[]) => R;

interface Party {
  readonly id: string;
  readonly legalName: string;
  readonly contactEmail: string;
  hasRole(type: RoleType<PartyRole>): boolean;
  getRole<R extends PartyRole>(type: RoleType<R>): R | undefined;
}

class PartyCore implements Party {
  readonly #roles = new Map<RoleType<PartyRole>, PartyRole>();

  constructor(readonly id: string, readonly legalName: string, readonly contactEmail: string) {}

  hasRole(type: RoleType<PartyRole>): boolean {
    return this.#roles.has(type);
  }

  getRole<R extends PartyRole>(type: RoleType<R>): R | undefined {
    return this.#roles.get(type) as R | undefined;
  }

  addRole(role: PartyRole): void {
    const type = role.constructor as RoleType<PartyRole>;
    if (this.#roles.has(type)) throw new Error(`${this.legalName} already has role ${type.name}`);
    this.#roles.set(type, role);
  }

  removeRole(type: RoleType<PartyRole>): void {
    this.#roles.delete(type);
  }
}

abstract class PartyRole implements Party {
  constructor(protected readonly core: PartyCore) {}

  get id() { return this.core.id; }
  get legalName() { return this.core.legalName; }
  get contactEmail() { return this.core.contactEmail; }
  hasRole(type: RoleType<PartyRole>) { return this.core.hasRole(type); }
  getRole<R extends PartyRole>(type: RoleType<R>) { return this.core.getRole(type); }
}
```

يملك كل دور ملموس حالته والقواعد المصاحبة لها:

```typescript
class BuyerRole extends PartyRole {
  #outstandingCents = 0;

  constructor(core: PartyCore, readonly creditLimitCents: number, readonly paymentTermsDays: 30 | 60) {
    super(core);
  }

  canPurchase(amountCents: number): boolean {
    return this.#outstandingCents + amountCents <= this.creditLimitCents;
  }

  recordInvoice(amountCents: number): void {
    if (!this.canPurchase(amountCents)) throw new Error(`Credit limit exceeded for ${this.legalName}`);
    this.#outstandingCents += amountCents;
  }
}

interface Payout { partyId: string; grossCents: number; commissionCents: number; netCents: number; iban: string }

class SellerRole extends PartyRole {
  constructor(core: PartyCore, readonly commissionRate: number, private readonly payoutIban: string) {
    super(core);
    if (commissionRate < 0 || commissionRate > 0.5) throw new Error("Commission rate out of range");
  }

  settle(saleCents: number): Payout {
    const commissionCents = Math.round(saleCents * this.commissionRate);
    return { partyId: this.id, grossCents: saleCents, commissionCents, netCents: saleCents - commissionCents, iban: this.payoutIban };
  }
}
```

يطلب كل نظام فرعي دوره الخاص ويعامل الدور المفقود على أنه «غير مسموح هنا»:

```typescript
function placeOrder(party: Party, totalCents: number): string {
  const buyer = party.getRole(BuyerRole);
  if (!buyer) return `${party.legalName} is not registered to buy`;
  buyer.recordInvoice(totalCents);
  return `Order accepted on ${buyer.paymentTermsDays}-day terms`;
}

function settleSale(party: Party, saleCents: number): Payout {
  const seller = party.getRole(SellerRole);
  if (!seller) throw new Error(`${party.legalName} cannot receive payouts`);
  return seller.settle(saleCents);
}

const acme = new PartyCore("p-1042", "Acme Industrial Supply", "ap@acme.example");
acme.addRole(new BuyerRole(acme, 5_000_000, 30));

console.log(placeOrder(acme, 120_000)); // "Order accepted on 30-day terms"

// Next quarter Acme starts selling surplus stock. Same object, new role.
acme.addRole(new SellerRole(acme, 0.08, "DE89370400440532013000"));
console.log(settleSale(acme, 250_000).netCents); // 230000

// A dispute suspends selling; buying is unaffected.
acme.removeRole(SellerRole);
console.log(acme.hasRole(SellerRole), acme.hasRole(BuyerRole)); // false true
```

تستطيع خدمة إشعارات تتلقى نسخة `SellerRole` أن تقرأ `legalName` و`contactEmail`، لأن الدور يمررهما إلى النواة. ولأن `getRole` تُمرَّر أيضًا، يستطيع عميل يحمل دورًا واحدًا الوصول إلى دور آخر للطرف نفسه.

## متى تستخدمه

- حين يؤدي كيان عدة أدوار، وقد تنطبق أي تركيبة منها في آن، وتتغير الأدوار خلال عمره (عملاء يصبحون مورّدين، وموظفون يصبحون متعاقدين).
- حين يكون لكل دور حالة وقواعد ذات معنى خاصة به، فيخفي العلم المنطقي أو الحقل القابل للفراغ سلوكًا حقيقيًا.
- حين تهتم أنظمة فرعية منفصلة بأدوار منفصلة، وتريد أن يعتمد كلٌّ منها على الدور الذي يستخدمه فقط.
- حين يجب الحفاظ على الهوية عبر تغييرات الأدوار لأن كائنات أخرى تحمل مراجع إلى الكيان.
- حين يحتاج الاشتقاق إلى صنف لكل تركيبة من الأدوار، أو يتطلب أن يغيّر كائن صنفه.

## متى لا تستخدمه

- حين يكون للكيان نوع واحد ثابت طوال حياته. فالصنف الفرعي أو الاتحاد المميَّز أبسط ويفحصه المترجم بالكامل.
- حين لا تختلف «الأدوار» إلا في قيم قليلة أو تسمية، دون سلوك. فـ[كائن النوع](../كائن-النوع/) أو حقل عادي يكفي.
- حين يتغير السلوك لأن الكيان ينتقل عبر مراحل (مسودة، ونشط، ومغلق) ولا تنطبق إلا مرحلة واحدة في كل مرة. فتلك [الحالة](../الحالة/).
- حين تنمذج الصلاحيات، مثل «يجوز لهذا المستخدم اعتماد الفواتير». فذلك [التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/)، حيث الدور حزمة مسمّاة من الصلاحيات، لا كائن بحالة مجال.
- حين يحتاج فريقك إلى دلالات هوية كائنات بسيطة في كل مكان. فكائنات الأدوار كائنات متمايزة تمثّل كيانًا واحدًا، ما يعقّد فحوص التساوي والتخزين المؤقت.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُضاف الأدوار وتُزال وقت التشغيل دون تغيير الهوية | صار الكيان المفاهيمي الواحد عدة كائنات، فيحتاج التساوي والهوية إلى عناية |
| يحتفظ كل دور بحالته وثوابته في مكان واحد | يجب أن يبحث العملاء عن الأدوار ويعالجوا غيابها |
| لا تعتمد الأنظمة الفرعية إلا على الأدوار التي تستخدمها | يجب إبقاء طرق التمرير في الصنف الأساسي للأدوار متزامنة مع الواجهة |
| لا انفجار في الأصناف لتركيبات الأدوار | الاستمرارية أعقد: تحتاج الأدوار عادةً إلى جداولها أو مستنداتها الخاصة |
| تبقى النواة صغيرة ومستقرة | القواعد العابرة للأدوار (يجب أن يكون البائع أيضًا مشتريًا موثّقًا) بلا موطن طبيعي |

التوتر المحوري بين الوحدة المفاهيمية والفصل المعياري. يفكر المستخدمون في «Acme» شيئًا واحدًا؛ ويقسمها النمط عن قصد إلى نواة وعدة كائنات أدوار حتى يتطور كل نظام فرعي وحده. ويؤتي ذلك التقسيم ثماره حين تكون الأدوار غنية وتتغير باستقلال. ويكلّفك حين تكون الأدوار رقيقة، لأنك بنيت إطارًا من التمرير والبحث والاستمرارية ليحمل ما كان يمكن أن يكون حقلين. وتطرح ورقة فاولر «Dealing with Roles» النقطة نفسها: ابدأ بأبسط خيار يناسب، وانتقل إلى كائنات الأدوار حين تحمل الأدوار سلوكًا حقيقيًا متباعدًا.

## ملاحظات التنفيذ

- **عرّف الهوية مرة واحدة.** قارن الأطراف بـ`id`، أو اكشف النواة من كل دور، ولا تقارن أبدًا بمرجع الكائن بين دور ونواته. واكتب تلك القاعدة للفريق.
- **أبقِ الصنف الأساسي للأدوار رقيقًا.** ينبغي ألا يفعل إلا تمرير عمليات المكوّن. فإن وجدت منطق أعمال هناك، فمكانه النواة أو دور ملموس.
- **اختر مفتاح الدور بعناية.** مُنشئات الأصناف (كما في المثال) تعطي أمان الأنواع. والأسماء النصية أسهل في الحفظ والتهيئة لكنها تحتاج إلى جدول بحث محدد الأنواع لتجنب التحويلات. وتناقش الورقة الأصلية عدة طرق لتحديد الدور الذي يطلبه العميل.
- **احفظ الأدوار في سجلاتها الخاصة.** يستخدم ربط شائع جدولًا واحدًا للنواة وجدولًا لكل نوع دور، مفتاحه معرّف الطرف، وهذا يحاكي [وراثة جدول الصنف](../وراثة-جدول-الصنف/) لكنه يسمح بعدة صفوف أدوار لكل طرف.
- **عالج إزالة الأدوار صراحةً.** قرّر هل يُحذف الدور المُزال، أو يُؤرشف بتاريخ انتهاء، أو يُعطَّل فقط. والمدققون يريدون التاريخ عادةً.
- **ضع القواعد العابرة للأدوار في النواة أو في خدمة مجال.** «يجب أن يكون للبائع حساب مصرفي موثّق قبل أن يجوز له الشراء بالائتمان» يمتد عبر الأدوار وينبغي ألا يعيش داخل أحدها.
- **اختبر الأدوار بمعزل.** ابنِ نواة ودورًا واحدًا لكل اختبار. واختبر إدارة الأدوار في النواة (إضافة المكرر، والإزالة، والبحث) منفصلة.
- **الوصول بإعادة الهيكلة.** [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/) خطوة أولى طبيعية من صنف فرعي لكل دور نحو كائنات الأدوار.

## أنماط ذات صلة

- [كائن الامتداد](../كائن-الامتداد/): الآلية العامة لإرفاق واجهات بكائن؛ ويخصصها كائن الدور لأدوار المجال ذات الحالة ودورة الحياة.
- [المزخرف](../المزخرف/): تتشارك الأدوار واجهة النواة وتمرر إليها، كما تفعل المزخرفات، لكنها تضيف وجهًا جديدًا بدلًا من تغيير العمليات الموجودة.
- [الحالة](../الحالة/): حالة نشطة واحدة في كل مرة ينتقل بينها الكائن؛ أما الأدوار فتتراكم وتتعايش.
- [كائن النوع](../كائن-النوع/): يناسب التنويعات التي هي بيانات لا سلوك، مثل مستوى عميل الطرف.
- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): يستبدل كائن الدور «البائع نوع من الشركات» بـ«للشركة دور بائع».
- [التحكم في الوصول القائم على الأدوار](../التحكم-في-الوصول-القائم-على-الأدوار/): يتشارك كلمة «الدور» لكنه يتعلق بالصلاحيات الممنوحة للمستخدمين، لا بكائنات المجال.
- [وراثة جدول الصنف](../وراثة-جدول-الصنف/): نقطة بداية شائعة لتخزين بيانات الأدوار بجانب النواة.

## المراجع وقراءات إضافية

- Dirk Bäumer وDirk Riehle وWolf Siberski وMartina Wulf، «Role Object»، في Neil Harrison وBrian Foote وHans Rohnert (محررون)، *Pattern Languages of Program Design 4*، Addison-Wesley، 2000. النسخة المنقحة القانونية من النمط.
- Dirk Bäumer وDirk Riehle وWolf Siberski وMartina Wulf، «Role Object»، نسخة مؤتمر PLoP '97، مع ملخص على موقع ديرك رييله. <https://riehle.org/computer-science/research/1997/plop-1997-role-object.html>
- Martin Fowler، «Dealing with Roles»، 1997. يقارن كائنات الأدوار بأنواع الدور الواحد، والأنواع الفرعية للأدوار، وعلاقات الأدوار. <https://martinfowler.com/apsupp/roles.pdf>
- Martin Fowler، *Analysis Patterns: Reusable Object Models*، Addison-Wesley، 1996. أنماط الطرف والمساءلة التي تبني عليها نمذجة الأدوار.
- Erich Gamma، «Extension Object»، في Robert C. Martin وDirk Riehle وFrank Buschmann (محررون)، *Pattern Languages of Program Design 3*، Addison-Wesley، 1998.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. خلفية عن المزخرف والحالة.
- ويكيبيديا، «Role-oriented programming». <https://en.wikipedia.org/wiki/Role-oriented_programming>
