---
title: وراثة جدول الصنف
slug: وراثة-جدول-الصنف
category: enterprise-application
kind: pattern
summary: اربط هرم وراثة بجداول علائقية بجدول واحد لكل صنف، يحمل كلٌّ منها الحقول التي يعلنها ذلك الصنف فقط، مربوطة بمفتاح أساسي مشترك.
aliases:
  - وراثة جدول الصنف
  - جدول لكل نوع
  - وراثة الجداول المربوطة
  - الوراثة متعددة الجداول
  - Class Table Inheritance
  - Table per Type
  - Joined Table Inheritance
  - Multi-Table Inheritance
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - database-design
related:
  - وراثة-الجدول-الواحد
  - وراثة-الجدول-الملموس
  - مُخطِّط-البيانات
  - حقل-الهوية
  - تخطيط-المفتاح-الأجنبي
  - تخطيط-البيانات-الوصفية
  - التحميل-الكسول
---
# وراثة جدول الصنف

## ملخص

تخزّن وراثة جدول الصنف هرم وراثة في قاعدة بيانات علائقية بمنح كل صنف، مجردًا كان أو ملموسًا، جدوله الخاص. يحمل كل جدول الأعمدة للحقول التي يعلنها ذلك الصنف فقط، وتتشارك الصفوف التي تكوّن كائنًا واحدًا المفتاح الأساسي نفسه. وتحميل كائن يعني ربط الجداول على امتداد سلسلة وراثته، ما يُبقي المخطط نظيفًا ومطبّعًا بكلفة ربطات إضافية.

## أسماء أخرى

جدول لكل نوع (TPT) في Entity Framework، ووراثة الجداول المربوطة في Hibernate (`InheritanceType.JOINED`) وSQLAlchemy، والوراثة متعددة الجداول في Django.

## الغرض

تمثيل هرم وراثة كائني التوجه في مخطط علائقي بحيث تعكس الجداول الأصناف واحدًا لواحد، وينتمي كل عمود إلى صنف واحد بالضبط، وتستطيع قاعدة البيانات فرض قيود كل صنف على أعمدته.

## المشكلة

افترض أنك تدير جانب المدفوعات لمتجر إلكتروني. لكل دفعة طلب، ومبلغ، وعملة، وطابع زمني. وللدفعة بالبطاقة أيضًا شبكة بطاقات، وآخر أربعة أرقام، ورمز تخويل. وللتحويل المصرفي IBAN (رقم الحساب المصرفي الدولي)، ومرجع حوالة، وتاريخ تسوية يبقى فارغًا حتى يصل المال. وفي الشيفرة، هذا هرم [وراثة](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) نموذجي: `Payment` مجرد تحته `CardPayment` و`BankTransferPayment`.

لا وراثة في قواعد البيانات العلائقية، فعليك اختيار شكل. إن وضعت كل شيء في جدول عريض واحد (وراثة الجدول الواحد)، يحمل كل صف تحويل مصرفي ثلاثة أعمدة بطاقة فارغة والعكس. ولا تستطيع إعلان `authorization_code NOT NULL`، لأن التحويلات ليس لها واحد، فتتوقف قاعدة البيانات عن حمايتك وتنتقل القاعدة إلى شيفرة التطبيق. ويضطر فريق المالية، الذي يستعلم المستودع مباشرة، لتعلم أي الأعمدة ذات معنى لأي قيمة `kind`.

وإن منحت كل صنف ملموس جدوله الكامل (وراثة الجدول الملموس)، تتكرر الأعمدة المشتركة، ويصبح «كل الدفعات للطلب 1042» `UNION` عبر الجداول. ولا يجد جدول استردادات يريد مفتاحًا أجنبيًا إلى «أي دفعة» شيئًا يشير إليه.

تريد الحقائق المشتركة مخزنة مرة واحدة، وحقائق الأصناف الفرعية مخزنة بقيود حقيقية، ومكانًا واحدًا تعيش فيه هوية كل دفعة. وهذه هي الفجوة التي يملؤها هذا النمط، أحد الوجوه الكلاسيكية لـ[عدم التوافق بين الكائنات والنموذج العلائقي](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch).

## السياق والقوى المؤثرة

- **ينبغي أن يكون المخطط مفهومًا بذاته.** يقرأ المحللون، وأدوات التقارير، والخدمات الأخرى الجداول مباشرة. والأعمدة التي لا تعني شيئًا لنصف الصفوف تربكهم.
- **ينبغي أن تفرض قاعدة البيانات الثوابت.** قيود `NOT NULL`، و`CHECK`، والمفاتيح الأجنبية رخيصة، وموثوقة، وتنجو من الأخطاء في أي تطبيق منفرد.
- **الاستعلامات عبر الهرم كله شائعة.** ينبغي ألا يحتاج «إجمالي المدفوع لهذا الطلب» أو «كل الدفعات أمس» إلى معرفة كل صنف فرعي.
- **تحتاج جداول أخرى إلى الإشارة إلى النوع الأساسي.** تشير الاستردادات، والنزاعات، ومدخلات دفتر الأستاذ إلى «دفعة»، لا إلى دفعة بطاقة تحديدًا.
- **الربطات تكلّف شيئًا.** يضيف كل مستوى من الهرم ربطًا إلى التحميلات، وإدراجًا متعدد الجداول لكل كائن.
- **الأهرام تتغير.** ينبغي ألا تتطلب إضافة نوع دفع بالمحفظة أو نقل حقل لأعلى إلى الصنف الأعلى إعادة كتابة جداول غير ذات صلة.

## الحل

أنشئ جدولًا واحدًا لكل صنف في الهرم. يحمل جدول الجذر حقول صنف الجذر إضافة إلى المفتاح الأساسي. ويحمل كل جدول صنف فرعي الحقول التي يضيفها ذلك الصنف الفرعي فقط، ومفتاحه الأساسي أيضًا مفتاح أجنبي إلى المفتاح الأساسي لجدول أبيه. فيُنشر الكائن الواحد عبر صف واحد في كل جدول على امتداد مسار وراثته، وتتشارك كل تلك الصفوف قيمة المفتاح نفسها.

لتحميل كائن تربط من جدول الجذر نزولًا. ولمعرفة أي صنف فرعي تبني، إما تخزّن رمز نوع في جدول الجذر أو تتحسس جداول الأصناف الفرعية بربطات خارجية وترى أيها له صف. ورمز النوع أرخص وأكثر صراحة؛ والتحسس يتجنب البيانات الزائدة لكنه يصبح أغلى مع كل صنف فرعي.

المشاركون:

- **جدول الجذر**: صف واحد لكل كائن من أي نوع. يملك الهوية (انظر [حقل الهوية](../حقل-الهوية/)) والحقول المشتركة، وهو ما تشير إليه الجداول الأخرى.
- **جداول الأصناف الفرعية**: واحد لكل صنف تحت الجذر، مفهرس بمعرّف الجذر، يحمل حقول ذلك الصنف فقط بقيود كاملة.
- **مميِّز النوع** (اختياري لكنه شائع): عمود في جدول الجذر يسمّي الصنف الملموس.
- **المخطِّط**: عادةً [مُخطِّط البيانات](../مُخطِّط-البيانات/) يكتب الصفوف في معاملة واحدة، ويجمّع الربطات عند القراءة، وينشئ نسخة الصنف الصحيح.

## البنية

```mermaid
erDiagram
    payments ||--o| card_payments : "extended by"
    payments ||--o| bank_transfer_payments : "extended by"
    payments ||--o{ refunds : "refunded by"
    payments {
        uuid id PK
        uuid order_id
        int amount_cents
        char currency
        timestamptz created_at
        text kind
    }
    card_payments {
        uuid payment_id PK, FK
        text network
        char last4
        text authorization_code
    }
    bank_transfer_payments {
        uuid payment_id PK, FK
        text iban
        text reference
        timestamptz settled_at
    }
    refunds {
        uuid id PK
        uuid payment_id FK
        int amount_cents
    }
```

لكل دفعة صف واحد بالضبط في `payments`. ولدفعة البطاقة صف إضافي في `card_payments` بالمفتاح نفسه؛ وللتحويل المصرفي صف إضافي في `bank_transfer_payments`. ويشير جدول `refunds` إلى `payments`، فيستطيع الاسترداد الإشارة إلى أي نوع من الدفعات بمفتاح أجنبي حقيقي. ويعلن كل جدول صنف فرعي أعمدته `NOT NULL` حيث يقول النطاق ذلك، و`settled_at` قابل للفراغ فقط لأن التحويل غير المسوّى ليس له حقًا تاريخ تسوية.

## مثال

المخطط، في PostgreSQL:

```sql
CREATE TABLE payments (
  id           uuid PRIMARY KEY,
  order_id     uuid NOT NULL,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  currency     char(3) NOT NULL,
  created_at   timestamptz NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('card', 'bank_transfer'))
);

CREATE TABLE card_payments (
  payment_id         uuid PRIMARY KEY REFERENCES payments (id) ON DELETE CASCADE,
  network            text NOT NULL,
  last4              char(4) NOT NULL,
  authorization_code text NOT NULL
);

CREATE TABLE bank_transfer_payments (
  payment_id uuid PRIMARY KEY REFERENCES payments (id) ON DELETE CASCADE,
  iban       text NOT NULL,
  reference  text NOT NULL,
  settled_at timestamptz
);
```

أصناف النطاق لا تعرف شيئًا عن الجداول:

```typescript
export type PaymentKind = "card" | "bank_transfer";
export type CardNetwork = "visa" | "mastercard" | "amex";

export interface PaymentBase {
  id: string;
  orderId: string;
  amountCents: number;
  currency: string;
  createdAt: Date;
}

export abstract class Payment {
  abstract readonly kind: PaymentKind;
  constructor(readonly base: PaymentBase) {}
  get id(): string {
    return this.base.id;
  }
}

export class CardPayment extends Payment {
  readonly kind = "card";
  constructor(
    base: PaymentBase,
    readonly network: CardNetwork,
    readonly last4: string,
    readonly authorizationCode: string,
  ) {
    super(base);
  }
}

export class BankTransferPayment extends Payment {
  readonly kind = "bank_transfer";
  constructor(
    base: PaymentBase,
    readonly iban: string,
    readonly reference: string,
    readonly settledAt: Date | null,
  ) {
    super(base);
  }
}
```

يملك المخطِّط الجداول. يكتب صفًا واحدًا لكل جدول داخل معاملة، ويقرأ متعدد الأشكال بربطات يسارية، ويقرأ صنفًا فرعيًا واحدًا بربط داخلي لا يلمس إلا الجداول التي يحتاجها.

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface PaymentRow {
  id: string;
  order_id: string;
  amount_cents: number;
  currency: string;
  created_at: Date;
  kind: PaymentKind;
  network: CardNetwork | null;
  last4: string | null;
  authorization_code: string | null;
  iban: string | null;
  reference: string | null;
  settled_at: Date | null;
}

const SELECT_ANY_PAYMENT = `
  SELECT p.id, p.order_id, p.amount_cents, p.currency, p.created_at, p.kind,
         c.network, c.last4, c.authorization_code,
         b.iban, b.reference, b.settled_at
  FROM payments p
  LEFT JOIN card_payments c ON c.payment_id = p.id
  LEFT JOIN bank_transfer_payments b ON b.payment_id = p.id`;

export class PaymentMapper {
  constructor(private readonly db: Sql) {}

  async insert(payment: Payment): Promise<void> {
    const b = payment.base;
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO payments (id, order_id, amount_cents, currency, created_at, kind)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [b.id, b.orderId, b.amountCents, b.currency, b.createdAt, payment.kind],
      );
      if (payment instanceof CardPayment) {
        await tx.query(
          `INSERT INTO card_payments (payment_id, network, last4, authorization_code)
           VALUES ($1, $2, $3, $4)`,
          [b.id, payment.network, payment.last4, payment.authorizationCode],
        );
      } else if (payment instanceof BankTransferPayment) {
        await tx.query(
          `INSERT INTO bank_transfer_payments (payment_id, iban, reference, settled_at)
           VALUES ($1, $2, $3, $4)`,
          [b.id, payment.iban, payment.reference, payment.settledAt],
        );
      }
    });
  }

  async findById(id: string): Promise<Payment | undefined> {
    const [row] = await this.db.query<PaymentRow>(`${SELECT_ANY_PAYMENT} WHERE p.id = $1`, [id]);
    return row ? this.load(row) : undefined;
  }

  async findByOrder(orderId: string): Promise<Payment[]> {
    const rows = await this.db.query<PaymentRow>(
      `${SELECT_ANY_PAYMENT} WHERE p.order_id = $1 ORDER BY p.created_at`,
      [orderId],
    );
    return rows.map((row) => this.load(row));
  }

  // Superclass-only question: no joins at all.
  async totalPaidCents(orderId: string): Promise<number> {
    const [row] = await this.db.query<{ total: string }>(
      "SELECT COALESCE(SUM(amount_cents), 0) AS total FROM payments WHERE order_id = $1",
      [orderId],
    );
    return Number(row?.total ?? 0);
  }

  // Subclass-only question: inner join, only the tables on this path.
  async findUnsettledTransfers(olderThan: Date): Promise<BankTransferPayment[]> {
    const rows = await this.db.query<PaymentRow>(
      `SELECT p.id, p.order_id, p.amount_cents, p.currency, p.created_at, p.kind,
              NULL AS network, NULL AS last4, NULL AS authorization_code,
              b.iban, b.reference, b.settled_at
       FROM bank_transfer_payments b
       JOIN payments p ON p.id = b.payment_id
       WHERE b.settled_at IS NULL AND p.created_at < $1`,
      [olderThan],
    );
    return rows.map((row) => this.load(row) as BankTransferPayment);
  }

  private load(row: PaymentRow): Payment {
    const base: PaymentBase = {
      id: row.id,
      orderId: row.order_id,
      amountCents: row.amount_cents,
      currency: row.currency,
      createdAt: row.created_at,
    };
    switch (row.kind) {
      case "card":
        if (!row.network || !row.last4 || !row.authorization_code) {
          throw new Error(`Payment ${row.id} is missing its card_payments row`);
        }
        return new CardPayment(base, row.network, row.last4, row.authorization_code);
      case "bank_transfer":
        if (!row.iban || !row.reference) {
          throw new Error(`Payment ${row.id} is missing its bank_transfer_payments row`);
        }
        return new BankTransferPayment(base, row.iban, row.reference, row.settled_at);
      default: {
        const unknownKind: never = row.kind;
        throw new Error(`Unknown payment kind: ${String(unknownKind)}`);
      }
    }
  }
}
```

استخدامه يشبه أي مخطِّط آخر؛ ولا يرى المستدعون الربطات أبدًا:

```typescript
const payments = new PaymentMapper(db);

await payments.insert(
  new CardPayment(
    { id: crypto.randomUUID(), orderId, amountCents: 4_999, currency: "USD", createdAt: new Date() },
    "visa",
    "4242",
    "A1B2C3",
  ),
);

const history = await payments.findByOrder(orderId);
for (const p of history) {
  console.log(p.kind, p.base.amountCents);
}

const stale = await payments.findUnsettledTransfers(new Date(Date.now() - 3 * 86_400_000));
console.log(`${stale.length} transfers have not settled in three days`);
```

لاحظ الفحوص الدفاعية في `load`. مع رمز نوع في جدول الجذر، صف الصنف الفرعي المفقود خلل في سلامة البيانات، ومن الأفضل الإخفاق بصوت عالٍ من بناء كائن نصف فارغ.

## متى تستخدمه

- حين تكون للأصناف الفرعية حقول مختلفة جوهريًا، وسيكون جدول عريض واحد في الغالب أعمدة فارغة.
- حين تريد أن تفرض قاعدة البيانات قيود `NOT NULL`، و`CHECK`، والمفاتيح الأجنبية على الحقول الخاصة بالأصناف الفرعية.
- حين تحتاج جداول أخرى إلى مفتاح أجنبي إلى النوع الأساسي (الاستردادات إلى أي دفعة، والتعليقات إلى أي مستند، والفواتير إلى أي طرف).
- حين يقرأ أشخاص وأدوات خارج تطبيقك المخطط مباشرة، ويكون تخطيط جدول لكل صنف الأسهل شرحًا.
- حين تستهدف الاستعلامات في الغالب إما الحقول الأساسية عبر كل الأنواع أو صنفًا فرعيًا محددًا، وكلاهما يخدمه هذا التخطيط جيدًا.
- حين يُرجّح أن ينمو الهرم: صنف فرعي جديد جدول جديد وفرع جديد في المخطِّط، دون تعديل الجداول الموجودة.

## متى لا تستخدمه

- حين يكون الهرم ضحلًا وتضيف الأصناف الفرعية حقلًا أو حقلين لكلٍّ منها. فـ[وراثة الجدول الواحد](../وراثة-الجدول-الواحد/) أبسط وأسرع، والأعمدة الفارغة ثمن صغير.
- حين تحمّل المسارات الساخنة كائنات كاملة متعددة الأشكال والهرم عميق. فكل مستوى ربط آخر، ويبطؤ تشعب الربطات اليسارية على أصناف فرعية كثيرة.
- حين لا تستعلم تقريبًا أبدًا عبر الهرم ولا شيء يشير إلى النوع الأساسي. فـ[وراثة الجدول الملموس](../وراثة-الجدول-الملموس/) تمنح كل صنف جدولًا مكتفيًا بذاته وتتجنب الربطات كليًا.
- حين تكون إنتاجية الكتابة حرجة. فكل إدراج يلمس جدولًا لكل مستوى، داخل معاملة، ويتنازع على فهارس جدول الجذر.
- حين يكون «الهرم» في الحقيقة تنوعًا في السلوك، لا في البيانات. فنمذجه بـ[الاستراتيجية](../الاستراتيجية/) أو رمز نوع على جدول واحد بدلًا من الوراثة في المخطط.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| مطبّعة: ينتمي كل عمود إلى صنف واحد وله معنى لكل صف | يحتاج تحميل كائن كامل ربطًا لكل مستوى في الهرم |
| يمكن أن تكون أعمدة الأصناف الفرعية `NOT NULL` وتحمل قيودًا حقيقية | تحتاج التحميلات متعددة الأشكال ربطات خارجية لكل جدول صنف فرعي، أو استعلامًا ثانيًا |
| تستطيع جداول أخرى الإشارة إلى الجذر بمفتاح أجنبي حقيقي | تلمس الإدراجات والحذوفات عدة جداول وتحتاج معاملة |
| يعكس المخطط نموذج الأصناف، فيسهل قراءته وشرحه | يصبح جدول الجذر نقطة ساخنة للكتابات والأقفال |
| إضافة صنف فرعي تضيف جدولًا دون تعديل غيره | نقل حقل لأعلى أو لأسفل في الهرم يعني ترحيل بيانات بين الجداول |
| استعلامات الحقول الأساسية («مجموع كل الدفعات») لا تحتاج ربطات | يجب أن تعرف استعلامات التقارير المخصصة أي الجداول تربط |

التوتر المحوري بين وضوح المخطط وكلفة القراءة. تمنحك وراثة جدول الصنف أنظف نموذج علائقي وأكثره تقييدًا لشجرة وراثة، وتدفع ثمن ذلك ربطات في كل قراءة متعددة الأشكال. وحين يكون الهرم ضحلًا وتكون أغلب القراءات إما «الحقول الأساسية فقط» أو «صنف فرعي واحد معروف»، تكون الربطات رخيصة والوضوح يستحق الكثير. وحين تحمّل أغلب القراءات مجموعات مختلطة من كائنات عميقة، تهيمن الربطات ويكون أحد نمطي الوراثة الآخرين عادةً ملاءمة أفضل. وتمزج فرق كثيرة بينها: وراثة جدول الصنف في أعلى هرم حيث تهم الإشارات، ووراثة الجدول الواحد لعنقود من أصناف الأوراق الصغيرة.

## ملاحظات التنفيذ

- **خزّن مميِّزًا في جدول الجذر.** تحسس جداول الأصناف الفرعية بربطات خارجية يعمل، لكن عمود `kind` يجعل النوع صريحًا، ويتيح لك بناء الكائن الصحيح دون مسح كل جدول صنف فرعي، ويساعد من يستعلمون يدويًا. وأضف قيد `CHECK` حتى لا ينحرف.
- **حمّل في استعلام واحد أو اثنين، عن قصد.** الاستعلام الواحد بربطات يسارية لكل صنف فرعي بسيط لكنه يتسع مع كل صنف فرعي. والبديل قراءة صفوف الجذر أولًا، والتجميع حسب `kind`، ثم جلب صفوف كل صنف فرعي في استعلام واحد لكل نوع. قِس كليهما على بيانات واقعية.
- **استخدم معاملة لكل كتابة.** الكائن عدة صفوف؛ والانهيار بين الإدراجات يترك صف جذر يتيمًا. و`ON DELETE CASCADE` من الصنف الفرعي إلى الجذر يجعل الحذوفات ذرية من الجذر.
- **ولّد الهوية في التطبيق أو جدول الجذر.** تتجنب UUID ([المعرّفات الفريدة عالميًا](https://en.wikipedia.org/wiki/Universally_unique_identifier)) المنشأة في الشيفرة رحلة لمعرفة مفتاح صف الجذر قبل إدراج صف الصنف الفرعي.
- **فهرس المفاتيح الأجنبية التي تستعلم بها.** المفتاح الأساسي للصنف الفرعي مفهرس مسبقًا؛ وتحتاج أعمدة مثل `order_id` على الجذر فهارسها الخاصة.
- **انتبه لتغييرات النوع.** تغيير صنف كائن (دفعة معلقة تصبح دفعة بطاقة) يعني حذف صف صنف فرعي وإدراج آخر، وتحديث المميِّز، في معاملة واحدة.
- **فكر في العروض للقرّاء.** يمنح عرض قاعدة بيانات لكل صنف ملموس يربط سلسلته المحللين جدولًا مسطحًا دون التخلي عن التخزين المطبّع.
- **اختبر المخطِّط على قاعدة بيانات حقيقية.** الأخطاء المثيرة انتهاكات القيود، وصفوف الأصناف الفرعية المفقودة، وأخطاء الربط، التي لن يعيد إنتاجها مزيف في الذاكرة.

## استخدامات معروفة

- يدعم Hibernate وJakarta Persistence API هذا التخطيط بـ`@Inheritance(strategy = InheritanceType.JOINED)`.
- يدعمه Entity Framework Core استراتيجيةَ جدول لكل نوع (TPT)، منذ EF Core 5.0، ويناقش توثيقه كلفة الأداء مقارنةً بجدول لكل هرم.
- يسمّيه Django الوراثة متعددة الجداول: اشتقاق نموذج ملموس ينشئ جدولًا جديدًا برابط واحد لواحد إلى جدول الأب.
- يدعمه SQLAlchemy وراثةَ الجداول المربوطة، بخيارات لتحميل أعمدة الأصناف الفرعية بتلهف أو عند الطلب.

## أنماط ذات صلة

- [وراثة الجدول الواحد](../وراثة-الجدول-الواحد/): الهرم كله في جدول واحد بعمود نوع؛ ربطات أقل، وأعمدة فارغة أكثر، وقيود أضعف.
- [وراثة الجدول الملموس](../وراثة-الجدول-الملموس/): جدول كامل واحد لكل صنف ملموس؛ لا ربطات لقراءات الصنف الواحد، لكن لا جدول مشترك للإشارة إليه أو الاستعلام عبره.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): الطبقة التي تطبّق هذا النمط عادةً، مبقية أصناف النطاق جاهلة بتخطيط الجداول.
- [حقل الهوية](../حقل-الهوية/): المفتاح المشترك الذي يربط صفوف الكائن عبر الجداول.
- [تخطيط المفتاح الأجنبي](../تخطيط-المفتاح-الأجنبي/): كيف تشير الكائنات الأخرى إلى النوع الأساسي عبر جدول الجذر.
- [تخطيط البيانات الوصفية](../تخطيط-البيانات-الوصفية/): كيف تتيح لك مخطِّطات الكائنات العلائقية إعلان هذه الاستراتيجية بالتوصيفات أو التهيئة بدلًا من كتابة الربطات يدويًا.
- [التحميل الكسول](../التحميل-الكسول/): طريقة لتأجيل تحميل أعمدة الأصناف الفرعية حتى تُحتاج.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مدخل الفهرس الأصلي، مع المقارنة بوراثة الجدول الواحد ووراثة الجدول الملموس. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Class Table Inheritance»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/classTableInheritance.html>
- Scott W. Ambler، «Mapping Objects to Relational Databases: O/R Mapping In Detail»، agiledata.org. يقارن استراتيجيات تخطيط الوراثة. <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft، «Inheritance»، توثيق Entity Framework Core. يتناول تخطيطات TPH وTPT وTPC وأداءها. <https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Hibernate ORM User Guide، قسم «Inheritance». <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- توثيق Django، «Models: Multi-table inheritance». <https://docs.djangoproject.com/en/stable/topics/db/models/>
- توثيق SQLAlchemy، «Mapping Class Inheritance Hierarchies». <https://docs.sqlalchemy.org/en/20/orm/inheritance.html>
- ويكيبيديا، «Object-relational impedance mismatch». <https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch>
