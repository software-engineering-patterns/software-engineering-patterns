---
title: وراثة الجدول الواحد
slug: وراثة-الجدول-الواحد
category: enterprise-application
kind: pattern
summary: خزّن كل صنف في هرم وراثة في جدول واحد، بعمود لكل حقل من كل صنف وعمود نوع يقول أي صنف يحمله الصف.
aliases:
  - وراثة الجدول الواحد
  - جدول لكل هرم
  - Single Table Inheritance
  - Table per Hierarchy
  - TPH
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - relational-databases
related:
  - وراثة-جدول-الصنف
  - وراثة-الجدول-الملموس
  - مُخطِّط-البيانات
  - السجل-النشط
  - حقل-الهوية
  - استبدال-رمز-النوع-بأصناف-فرعية
  - تصميم-الجدول-الواحد
  - القيمة-المضمّنة
---
# وراثة الجدول الواحد

## ملخص

تربط وراثة الجدول الواحد هرم أصناف كاملًا بجدول واحد. للجدول عمود لكل حقل من كل صنف في الهرم، إضافة إلى عمود نوع (يُسمّى كثيرًا المميِّز) يسجّل أي صنف ملموس يمثّله كل صف. وتحميل صف يعني قراءة النوع، وإنشاء نسخة الصنف الفرعي المطابق، وتجاهل الأعمدة التي لا تنطبق عليه.

## أسماء أخرى

جدول لكل هرم (TPH)، الاسم الذي يستخدمه Entity Framework Core. وتسمّيه Java Persistence API `InheritanceType.SINGLE_TABLE`، ويسمّيه Rails STI.

## الغرض

تمثيل [الوراثة](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) في قاعدة بيانات علائقية بلا ربطات ولا اتحادات، حتى تكون الاستعلامات والتحميلات متعددة الأشكال بسرعة استعلام الجدول الواحد وبساطته.

## المشكلة

يتيح نظام فوترة للعملاء الاحتفاظ بعدة طرق دفع مسجلة. وهناك ثلاثة أنواع: البطاقات (العلامة التجارية، وآخر أربعة أرقام، وشهر الانتهاء وسنته)، والحسابات المصرفية (اسم البنك، وآخر أربعة أرقام من الحساب، ورقم التوجيه)، والمحافظ الرقمية (المزوّد وبريد الحساب). ونموذج النطاق هرم طبيعي: `PaymentMethod` مجرد بمعرّف، وعميل، واسم مستعار، وعلامة افتراضي، وثلاثة أصناف فرعية تضيف حقولها وسلوكها (البطاقة يمكن أن تنتهي، والحساب المصرفي يحتاج إلى تحقق، والمحفظة لا هذا ولا ذاك).

لا وراثة في قواعد البيانات العلائقية. ومع ذلك فأكثر الاستعلامات شيوعًا متعدد الأشكال: «أرني كل طرق الدفع للعميل 81، الافتراضية أولًا». ويجب أن يجيب أي تخطيط تختاره عن ذلك بسرعة، وأن يتيح لك إضافة نوع رابع الربع القادم، وأن يتيح للفواتير حمل مفتاح أجنبي إلى «طريقة دفع» دون الاكتراث بنوعها.

هناك ثلاث إجابات كلاسيكية. تستطيع منح كل صنف جدوله وربطها ([وراثة جدول الصنف](../وراثة-جدول-الصنف/))، أو منح كل صنف ملموس جدولًا كاملًا وتوحيدها ([وراثة الجدول الملموس](../وراثة-الجدول-الملموس/))، أو وضع كل شيء في جدول واحد. وهذا المدخل الثالثة.

## السياق والقوى المؤثرة

- **الاستعلامات متعددة الأشكال متكررة.** يجب ألا يتطلب سرد كل طرق الدفع لعميل ربطًا أو اتحادًا عبر ثلاثة جداول.
- **تستهدف المفاتيح الأجنبية النوع الأساسي.** تشير الفواتير إلى «طريقة دفع»، فينبغي أن يعيش المفتاح المشار إليه في مكان واحد.
- **تختلف الأصناف الفرعية في حقول قليلة.** أغلب الأعمدة مشتركة؛ ويضيف كل صنف فرعي حفنة.
- **الأهرام تتطور.** ينبغي ألا يتطلب نقل حقل لأعلى أو لأسفل في الهرم، أو إضافة صنف فرعي، إعادة هيكلة عدة جداول.
- **ينبغي أن تظل قاعدة البيانات تحرس البيانات.** صف بطاقة بلا تاريخ انتهاء خلل، رغم أن صفوف البنوك لا يكون لها ذلك أبدًا.
- **الصفوف العريضة المتناثرة تهدر المساحة والانتباه.** يحمل كل صف أعمدة فارغة لكل صنف فرعي آخر.

## الحل

أنشئ جدولًا واحدًا للهرم كله. امنحه:

- أعمدة الصنف الأساسي (`id`، و`customer_id`، و`nickname`، و`is_default`)؛
- أعمدة كل صنف فرعي، كلها قابلة للفراغ على مستوى الجدول (`card_brand`، و`card_last4`، و`bank_name`، و`wallet_provider`، وهكذا)؛
- عمود نوع تعرّف قيمته الصنف الملموس (`'card'`، و`'bank_account'`، و`'wallet'`).

يكتب المخطِّط رمز النوع وحقول الصنف الملموس عند الإدراج، تاركًا أعمدة الأصناف الفرعية الأخرى فارغة. وعند التحميل، يقرأ رمز النوع ويوجّه إلى مُنشئ الصنف الفرعي الصحيح. والاستعلام متعدد الأشكال `SELECT` عادي؛ واستعلام صنف فرعي واحد يضيف `WHERE type = 'card'`.

ولأن `NOT NULL` على مستوى الجدول لا يستطيع التعبير عن «مطلوب للبطاقات فقط»، استعد السلامة بقيود فحص مفتاحها عمود النوع. فهذا يحوّل أغلب ضعف «كل شيء قابل للفراغ» إلى قاعدة مخطط تفرضها قاعدة البيانات.

المشاركون:

- **الهرم**: صنف أساسي مجرد وأصنافه الفرعية الملموسة.
- **الجدول**، بأعمدة أساسية، وأعمدة أصناف فرعية، وعمود النوع.
- **المخطِّط** (أو مخطِّط واحد لكل صنف يتشارك [مُخطِّط البيانات](../مُخطِّط-البيانات/) أساسيًا)، يكتب رمز النوع ويوجّه عليه عند التحميل.

## البنية

```mermaid
classDiagram
  class PaymentMethod {
    <<abstract>>
    +id
    +customerId
    +nickname
    +isDefault
  }
  class Card {
    +brand
    +last4
    +expMonth
    +expYear
  }
  class BankAccount {
    +bankName
    +last4
    +routingNumber
  }
  class Wallet {
    +provider
    +email
  }
  PaymentMethod <|-- Card
  PaymentMethod <|-- BankAccount
  PaymentMethod <|-- Wallet
  class payment_methods {
    <<table>>
    id, customer_id, nickname, is_default
    type
    card_brand, card_last4, card_exp_month, card_exp_year
    bank_name, bank_last4, bank_routing_number
    wallet_provider, wallet_email
  }
  PaymentMethod ..> payment_methods : all rows
```

أربعة أصناف، وجدول واحد. يملأ كل صف الأعمدة الأساسية ومجموعة أعمدة صنف فرعي واحد؛ وتقول قيمة `type` أي مجموعة. ووضع بادئات على أعمدة الأصناف الفرعية (`card_`، و`bank_`) يتجنب التصادم حين يكون لصنفين فرعيين حقل بالاسم نفسه، مثل `last4`.

## مثال

يُربط رمز النوع بمُنشئ عبر كائن سجل، فإضافة صنف فرعي تعني إضافة مدخل واحد. ويعرف كل صنف فرعي كيف يكتب أعمدته.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

type PaymentMethodRow = {
  id: string;
  customer_id: string;
  nickname: string;
  is_default: boolean;
  type: "card" | "bank_account" | "wallet";
  card_brand: string | null;
  card_last4: string | null;
  card_exp_month: number | null;
  card_exp_year: number | null;
  bank_name: string | null;
  bank_last4: string | null;
  bank_routing_number: string | null;
  wallet_provider: string | null;
  wallet_email: string | null;
};

type Base = Pick<PaymentMethodRow, "id" | "customer_id" | "nickname" | "is_default">;
type Columns = Partial<Omit<PaymentMethodRow, keyof Base>>;

abstract class PaymentMethod {
  constructor(
    readonly id: string,
    readonly customerId: string,
    public nickname: string,
    public isDefault: boolean,
  ) {}
  abstract readonly type: PaymentMethodRow["type"];
  abstract isUsable(today: Date): boolean;
  abstract label(): string;
  abstract columns(): Columns;
}

class Card extends PaymentMethod {
  readonly type = "card";
  constructor(base: Base, readonly brand: string, readonly last4: string, readonly expMonth: number, readonly expYear: number) {
    super(base.id, base.customer_id, base.nickname, base.is_default);
  }
  isUsable(today: Date): boolean {
    const y = today.getUTCFullYear();
    const m = today.getUTCMonth() + 1;
    return this.expYear > y || (this.expYear === y && this.expMonth >= m);
  }
  label(): string {
    return `${this.brand} ending ${this.last4}`;
  }
  columns(): Columns {
    return { card_brand: this.brand, card_last4: this.last4, card_exp_month: this.expMonth, card_exp_year: this.expYear };
  }
}

class BankAccount extends PaymentMethod {
  readonly type = "bank_account";
  constructor(base: Base, readonly bankName: string, readonly last4: string, readonly routingNumber: string) {
    super(base.id, base.customer_id, base.nickname, base.is_default);
  }
  isUsable(): boolean {
    return true;
  }
  label(): string {
    return `${this.bankName} account ending ${this.last4}`;
  }
  columns(): Columns {
    return { bank_name: this.bankName, bank_last4: this.last4, bank_routing_number: this.routingNumber };
  }
}

class Wallet extends PaymentMethod {
  readonly type = "wallet";
  constructor(base: Base, readonly provider: string, readonly email: string) {
    super(base.id, base.customer_id, base.nickname, base.is_default);
  }
  isUsable(): boolean {
    return true;
  }
  label(): string {
    return `${this.provider} (${this.email})`;
  }
  columns(): Columns {
    return { wallet_provider: this.provider, wallet_email: this.email };
  }
}

// The discriminator registry: one entry per concrete class.
const loaders: { [K in PaymentMethodRow["type"]]: (r: PaymentMethodRow) => PaymentMethod } = {
  card: (r) => new Card(r, r.card_brand!, r.card_last4!, r.card_exp_month!, r.card_exp_year!),
  bank_account: (r) => new BankAccount(r, r.bank_name!, r.bank_last4!, r.bank_routing_number!),
  wallet: (r) => new Wallet(r, r.wallet_provider!, r.wallet_email!),
};

const SUBCLASS_COLUMNS = [
  "card_brand", "card_last4", "card_exp_month", "card_exp_year",
  "bank_name", "bank_last4", "bank_routing_number",
  "wallet_provider", "wallet_email",
] as const;

class PaymentMethodMapper {
  constructor(private readonly db: Sql) {}

  // Polymorphic query: one table, no joins, no unions.
  async findForCustomer(customerId: string): Promise<PaymentMethod[]> {
    const rows = await this.db.query<PaymentMethodRow>(
      "SELECT * FROM payment_methods WHERE customer_id = $1 ORDER BY is_default DESC, nickname",
      [customerId],
    );
    return rows.map((r) => loaders[r.type](r));
  }

  // Subclass query: same table, filtered by the type column.
  async findCardsExpiringBy(year: number, month: number): Promise<Card[]> {
    const rows = await this.db.query<PaymentMethodRow>(
      `SELECT * FROM payment_methods
        WHERE type = 'card' AND (card_exp_year, card_exp_month) <= ($1, $2)`,
      [year, month],
    );
    return rows.map((r) => loaders.card(r) as Card);
  }

  async insert(pm: PaymentMethod): Promise<void> {
    const own = pm.columns();
    // Write every subclass column, null where it does not apply to this type.
    const values = SUBCLASS_COLUMNS.map((c) => own[c] ?? null);
    const placeholders = SUBCLASS_COLUMNS.map((_, i) => `$${i + 6}`).join(", ");
    await this.db.query(
      `INSERT INTO payment_methods (id, customer_id, nickname, is_default, type, ${SUBCLASS_COLUMNS.join(", ")})
       VALUES ($1, $2, $3, $4, $5, ${placeholders})`,
      [pm.id, pm.customerId, pm.nickname, pm.isDefault, pm.type, ...values],
    );
  }
}

// Usage: pick the payment method to charge for a renewal.
export async function chooseRenewalMethod(db: Sql, customerId: string, today = new Date()): Promise<string> {
  const methods = await new PaymentMethodMapper(db).findForCustomer(customerId);
  const usable = methods.filter((m) => m.isUsable(today)); // polymorphic behavior
  if (usable.length === 0) throw new Error("no usable payment method on file");
  return usable[0].label();
}
```

يحمل المخطط السلامة التي تفقدها الأعمدة القابلة للفراغ:

```sql
ALTER TABLE payment_methods ADD CONSTRAINT payment_method_shape CHECK (
  (type = 'card' AND card_brand IS NOT NULL AND card_last4 IS NOT NULL
     AND card_exp_month BETWEEN 1 AND 12 AND card_exp_year IS NOT NULL)
  OR (type = 'bank_account' AND bank_name IS NOT NULL AND bank_last4 IS NOT NULL
     AND bank_routing_number IS NOT NULL)
  OR (type = 'wallet' AND wallet_provider IS NOT NULL AND wallet_email IS NOT NULL)
);
```

تأكيدات عدم الفراغ (`!`) في المحمِّلات مبررة بذلك القيد: تضمن قاعدة البيانات أن لصف `card` أعمدة بطاقته. ودون القيد، ستكون تلك التأكيدات تمنيات.

## متى تستخدمه

- حين يكون الهرم ضحلًا ولا تضيف الأصناف الفرعية إلا حقولًا قليلة لكلٍّ منها، فلا يصبح الجدول عريضًا بشكل سخيف.
- حين تهيمن الاستعلامات متعددة الأشكال («كل طرق الدفع»، و«كل الحسابات»)، وتريدها قراءات جدول واحد.
- حين تحتاج جداول أخرى إلى مفتاح أجنبي إلى النوع الأساسي، وتريد أن يشير ذلك المفتاح إلى جدول واحد.
- حين يتغير الهرم كثيرًا (حقول تنتقل بين الأصناف، وأصناف فرعية جديدة) وتريد أن تكون تلك التغييرات إضافات أعمدة، لا إعادة هيكلة جداول.
- حين تستخدم إطار [السجل النشط](../السجل-النشط/) مثل Rails، حيث وراثة الجدول الواحد المسار المدمج المطروق جيدًا.

## متى لا تستخدمه

- حين يكون للأصناف الفرعية حقول خاصة كثيرة، فتكون الصفوف في الغالب فراغات ويحمل الجدول عشرات الأعمدة غير ذات الصلة بأي صف. فـ[وراثة جدول الصنف](../وراثة-جدول-الصنف/) تطبّعها في جدول واحد لكل صنف.
- حين تُستعلم الأصناف الفرعية تقريبًا حصرًا وحدها ونادرًا معًا. فـ[وراثة الجدول الملموس](../وراثة-الجدول-الملموس/) تمنح كلًّا منها جدولًا نظيفًا مقيدًا بالكامل.
- حين لا تستطيع قاعدة بياناتك التعبير عن قيود فحص لكل نوع والبيانات مهمة. فالأعمدة القابلة للفراغ بلا فحوص شكل تدعو إلى صفوف تالفة.
- حين تكون للأصناف الفرعية المختلفة أحجام كتابة أو قواعد احتفاظ مختلفة جدًا. فالجدول الواحد يفرض استراتيجية تخزين، وفهرسة، وتقسيم واحدة عليها كلها.
- حين تصمم مخطط مفتاح وقيمة NoSQL يخزّن أنواع كيانات كثيرة في جدول واحد لأسباب أنماط الوصول. فذلك [تصميم الجدول الواحد](../تصميم-الجدول-الواحد/)، تقنية مختلفة باسم مشابه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| جدول واحد: لا ربطات لتحميل كائن، ولا اتحادات للاستعلامات متعددة الأشكال. | يجب أن تكون أعمدة الأصناف الفرعية قابلة للفراغ، فلا يستطيع `NOT NULL` العادي حمايتها. |
| تشير المفاتيح الأجنبية إلى النوع الأساسي إلى جدول واحد. | الصفوف عريضة ومتناثرة، تهدر بعض المساحة وتجعل الجدول أصعب قراءة. |
| نقل الحقول داخل الهرم لا يحتاج ترحيل بيانات بين الجداول. | تتشارك كل الأصناف الفرعية مجموعة واحدة من الفهارس، والأقفال، وإعدادات التخزين. |
| أبسط تخطيط للتطبيق وللتصحيح بـSQL. | يجب تجنب تصادم أسماء الأعمدة بين الأصناف الفرعية بالبادئات. |
| مدعوم جاهزًا في أغلب مخطِّطات الكائنات العلائقية. | لا يستطيع الجدول إلا النمو؛ وإسقاط صنف فرعي يترك أعمدة خلفه ما لم تنظّف. |

التوتر المحوري بين السرعة والبساطة ودقة المخطط. تجعل وراثة الجدول الواحد كل قراءة قراءة جدول واحد وتُبقي المخطِّط تافهًا، وفي المقابل تتخلى عن قدرة قاعدة البيانات على قول «هذا العمود مطلوب» بالطريقة المباشرة. وتستعيد قيود الفحص لكل نوع أغلب تلك الدقة. وحين ينمو الهرم عميقًا أو تتباعد الأصناف الفرعية كثيرًا حتى يكون أغلب كل صف فارغًا، تنقلب المقايضة ويصبح التخطيط متعدد الجداول يستحق ربطاته.

## ملاحظات التنفيذ

- **اختر رموز الأنواع بعناية.** خزّن رموزًا مستقرة (`card`) بدلًا من أسماء الأصناف (`CardPaymentMethod`). فيخزّن Rails اسم الصنف افتراضيًا، ما يجعل إعادة تسمية صنف ترحيل بيانات.
- **فهرس عمود النوع مع رفاقه الشائعين.** يخدم فهرس مركّب مثل `(type, card_exp_year, card_exp_month)` أو فهرس جزئي على `WHERE type = 'card'` استعلامات الأصناف الفرعية جيدًا.
- **اكتب قيود فحص لكل نوع.** إنها الدفاع الرئيسي ضد الصفوف التالفة؛ ولّدها من البيانات الوصفية للتخطيط إن كان الهرم كبيرًا.
- **تعامل مع رموز الأنواع غير المعروفة صراحةً.** ينبغي أن يخفق المحمِّل الذي يصادف رمزًا لا يعرفه (من نشر أحدث، مثلًا) بخطأ واضح، لا أن ينشئ نسخة من الصنف الأساسي.
- **امزج الاستراتيجيات عند الحاجة.** تتيح بعض مخطِّطات الكائنات العلائقية لهرم واحد استخدام جدول واحد لأغلب الأصناف الفرعية وجدول ثانوي لواحد كثير الحقول.
- **قادم من حقل رمز نوع؟** إن كان للجدول عمود `type` مسبقًا والشيفرة مليئة بالتفرعات عليه، طبّق [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/) في الذاكرة، واحتفظ بهذا التخطيط على القرص.

## استخدامات معروفة

- يستخدم Active Record في Ruby on Rails وراثة الجدول الواحد تلقائيًا حين يكون لجدول نموذج عمود `type`.
- تدعم Java Persistence API `@Inheritance(strategy = InheritanceType.SINGLE_TABLE)` مع `@DiscriminatorColumn`؛ وهي الاستراتيجية الافتراضية، ويطبّقها Hibernate وEclipseLink.
- يربط Entity Framework Core الأهرام بجدول لكل هرم افتراضيًا، باستخدام عمود `Discriminator`.
- يقدّم Doctrine ORM لـPHP وراثة الجدول الواحد بخريطة مميِّز.

## أنماط ذات صلة

- [وراثة جدول الصنف](../وراثة-جدول-الصنف/): جدول واحد لكل صنف، مربوطة عند التحميل؛ مطبّعة لكنها أبطأ للقراءات متعددة الأشكال.
- [وراثة الجدول الملموس](../وراثة-الجدول-الملموس/): جدول واحد لكل صنف ملموس، موحّدة للقراءات متعددة الأشكال؛ لا فراغات لكن أعمدة أساسية مكررة.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): يوجّه المخطِّط على رمز النوع لبناء الصنف الفرعي الصحيح.
- [السجل النشط](../السجل-النشط/): تستخدم الأطر المبنية عليه هذا التخطيط للوراثة كثيرًا.
- [حقل الهوية](../حقل-الهوية/): يتشارك الهرم فضاء مفاتيح واحدًا لأن كل الصفوف تعيش في جدول واحد.
- [استبدال رمز النوع بأصناف فرعية](../استبدال-رمز-النوع-بأصناف-فرعية/): إعادة الهيكلة في الذاكرة التي كثيرًا ما تقترن بهذا التخطيط.
- [تصميم الجدول الواحد](../تصميم-الجدول-الواحد/): تقنية نمذجة NoSQL تشترك في الاسم لا في الغرض.
- [القيمة المضمّنة](../القيمة-المضمّنة/): طريقة أخرى لوضع بيانات منظمة في صف واحد، للقيم لا للأصناف الفرعية.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مصدر النمط، بجانب وراثة جدول الصنف ووراثة الجدول الملموس. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Single Table Inheritance»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/singleTableInheritance.html>
- Scott W. Ambler، «Mapping Objects to Relational Databases: O/R Mapping In Detail»، Agile Data. يقارن استراتيجيات تخطيط الوراثة. <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft، «Inheritance»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Ruby on Rails API، «ActiveRecord::Inheritance». <https://api.rubyonrails.org/classes/ActiveRecord/Inheritance.html>
- Hibernate ORM User Guide، «Inheritance». <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Christian Bauer وGavin King وGary Gregory، *Java Persistence with Hibernate*، الطبعة الثانية، Manning، 2015. <https://www.manning.com/books/java-persistence-with-hibernate-second-edition>
- ويكيبيديا، «Single Table Inheritance». <https://en.wikipedia.org/wiki/Single_Table_Inheritance>
