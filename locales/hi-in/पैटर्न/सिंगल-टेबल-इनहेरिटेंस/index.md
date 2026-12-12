---
title: सिंगल टेबल इनहेरिटेंस
slug: सिंगल-टेबल-इनहेरिटेंस
category: enterprise-application
kind: pattern
summary: एक inheritance पदानुक्रम की हर क्लास को एक टेबल में संग्रहीत करें, हर क्लास के हर फ़ील्ड के लिए एक कॉलम और एक टाइप कॉलम के साथ जो बताता है कि एक पंक्ति किस क्लास की है।
aliases:
  - सिंगल टेबल इनहेरिटेंस
  - एकल टेबल वंशानुक्रम
  - Table per Hierarchy
  - TPH
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - relational-databases
related:
  - क्लास-टेबल-इनहेरिटेंस
  - कंक्रीट-टेबल-इनहेरिटेंस
  - डेटा-मैपर
  - एक्टिव-रिकॉर्ड
  - आइडेंटिटी-फ़ील्ड
  - टाइप-कोड-को-सबक्लास-से-बदलें
  - सिंगल-टेबल-डिज़ाइन
  - एम्बेडेड-वैल्यू
---
# सिंगल टेबल इनहेरिटेंस

## सारांश

Single Table Inheritance एक पूरे क्लास पदानुक्रम को एक टेबल से मैप करता है। टेबल में पदानुक्रम की हर क्लास के हर फ़ील्ड के लिए एक कॉलम है, और एक टाइप कॉलम (अक्सर discriminator कहा जाता है) जो दर्ज करता है कि हर पंक्ति किस ठोस क्लास को प्रस्तुत करती है। एक पंक्ति लोड करने का मतलब है टाइप पढ़ना, मेल खाती subclass का इंस्टेंस बनाना, और उन कॉलम को अनदेखा करना जो उस पर लागू नहीं होते।

## अन्य नाम

टेबल प्रति पदानुक्रम (table per hierarchy, TPH), वह नाम जो Entity Framework Core उपयोग करता है। Java Persistence API इसे `InheritanceType.SINGLE_TABLE` कहता है, और Rails इसे STI कहता है।

## उद्देश्य

एक रिलेशनल डेटाबेस में [inheritance](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)) को बिना joins और बिना unions के प्रस्तुत करें, ताकि बहुरूपी क्वेरी और लोड एक एकल-टेबल क्वेरी जितने तेज़ और सरल हों।

## समस्या

एक बिलिंग सिस्टम ग्राहकों को फ़ाइल पर कई भुगतान तरीके रखने देता है। तीन प्रकार हैं: कार्ड (ब्रांड, अंतिम चार अंक, समाप्ति माह और वर्ष), बैंक खाते (बैंक का नाम, खाते के अंतिम चार अंक, routing नंबर), और डिजिटल वॉलेट (प्रदाता और खाता ईमेल)। डोमेन मॉडल एक स्वाभाविक पदानुक्रम है: एक ID, ग्राहक, उपनाम, और डिफ़ॉल्ट फ़्लैग वाला एक abstract `PaymentMethod`, और तीन subclasses जो अपने फ़ील्ड और अपना व्यवहार जोड़ती हैं (एक कार्ड समाप्त हो सकता है, एक बैंक खाते को सत्यापन चाहिए, एक वॉलेट को कोई नहीं)।

रिलेशनल डेटाबेस में कोई inheritance नहीं। फिर भी सबसे आम क्वेरी बहुरूपी है: “ग्राहक 81 के सभी भुगतान तरीके दिखाओ, डिफ़ॉल्ट पहले”। आप जो भी मैपिंग चुनें उसे इसका तेज़ी से उत्तर देना होगा, आपको अगली तिमाही एक चौथा प्रकार जोड़ने देना होगा, और इनवॉइस को यह परवाह किए बिना कि कौन सा प्रकार, “एक भुगतान तरीके” तक एक foreign key रखने देना होगा।

तीन क्लासिक उत्तर हैं। आप हर क्लास को अपनी टेबल दे सकते हैं और उन्हें join कर सकते हैं ([क्लास टेबल इनहेरिटेंस](../क्लास-टेबल-इनहेरिटेंस/)), हर ठोस क्लास को एक पूरी टेबल दे सकते हैं और उनका union कर सकते हैं ([कंक्रीट टेबल इनहेरिटेंस](../कंक्रीट-टेबल-इनहेरिटेंस/)), या सब कुछ एक टेबल में रख सकते हैं। यह प्रविष्टि तीसरा है।

## संदर्भ और प्रभावी कारक

- **बहुरूपी क्वेरी बार-बार होती हैं।** एक ग्राहक के सभी भुगतान तरीके सूचीबद्ध करने के लिए तीन टेबल में एक join या union नहीं चाहिए।
- **foreign keys आधार टाइप को लक्षित करती हैं।** इनवॉइस “एक भुगतान तरीके” को रेफ़र करते हैं, इसलिए रेफ़र की गई key एक जगह रहनी चाहिए।
- **subclasses कुछ फ़ील्ड में भिन्न हैं।** अधिकांश कॉलम साझा हैं; हर subclass मुट्ठी भर जोड़ती है।
- **पदानुक्रम विकसित होते हैं।** एक फ़ील्ड को पदानुक्रम में ऊपर या नीचे ले जाना, या एक subclass जोड़ना, कई टेबल का पुनर्गठन नहीं माँगना चाहिए।
- **डेटाबेस को फिर भी डेटा की रक्षा करनी चाहिए।** समाप्ति तिथि के बिना एक कार्ड पंक्ति एक बग है, भले ही बैंक पंक्तियों में कभी एक न हो।
- **चौड़ी, विरल पंक्तियाँ जगह और ध्यान बर्बाद करती हैं।** हर पंक्ति हर दूसरी subclass के लिए null कॉलम ले जाती है।

## समाधान

पूरे पदानुक्रम के लिए एक टेबल बनाएँ। इसे दें:

- आधार क्लास के कॉलम (`id`, `customer_id`, `nickname`, `is_default`);
- हर subclass के कॉलम, सभी टेबल स्तर पर nullable (`card_brand`, `card_last4`, `bank_name`, `wallet_provider`, इत्यादि);
- एक टाइप कॉलम जिसका मान ठोस क्लास की पहचान करता है (`'card'`, `'bank_account'`, `'wallet'`)।

mapper insert पर टाइप कोड और ठोस क्लास के फ़ील्ड लिखता है, दूसरी subclasses के कॉलम null छोड़ता है। लोड पर, यह टाइप कोड पढ़ता है और सही subclass constructor को भेजता है। एक बहुरूपी क्वेरी एक सादा `SELECT` है; एक subclass की क्वेरी `WHERE type = 'card'` जोड़ती है।

क्योंकि टेबल-स्तरीय `NOT NULL` “केवल कार्ड के लिए आवश्यक” व्यक्त नहीं कर सकता, टाइप कॉलम पर keyed check constraints से integrity बहाल करें। यह “सब कुछ nullable” कमज़ोरी के अधिकांश को एक स्कीमा नियम में बदल देता है जिसे डेटाबेस लागू करता है।

प्रतिभागी:

- **पदानुक्रम**: एक abstract आधार क्लास और उसकी ठोस subclasses।
- **टेबल**, आधार कॉलम, subclass कॉलम, और टाइप कॉलम के साथ।
- **Mapper** (या एक आधार [डेटा मैपर](../डेटा-मैपर/) साझा करते हर क्लास के लिए एक mapper), जो टाइप कोड लिखता है और लोड करते समय उस पर dispatch करता है।

## संरचना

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

चार क्लास, एक टेबल। हर पंक्ति आधार कॉलम और एक subclass के कॉलम समूह को भरती है; `type` मान बताता है कि कौन सा समूह। subclass कॉलम पर prefix लगाना (`card_`, `bank_`) तब टकराव से बचाता है जब दो subclasses में एक ही नाम का फ़ील्ड हो, जैसे `last4`।

## उदाहरण

टाइप कोड एक registry ऑब्जेक्ट के ज़रिए एक constructor से मैप होता है, इसलिए एक subclass जोड़ने का मतलब एक प्रविष्टि जोड़ना है। हर subclass जानती है कि अपने कॉलम कैसे लिखें।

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

स्कीमा वह integrity ले जाता है जो nullable कॉलम खो देते हैं:

```sql
ALTER TABLE payment_methods ADD CONSTRAINT payment_method_shape CHECK (
  (type = 'card' AND card_brand IS NOT NULL AND card_last4 IS NOT NULL
     AND card_exp_month BETWEEN 1 AND 12 AND card_exp_year IS NOT NULL)
  OR (type = 'bank_account' AND bank_name IS NOT NULL AND bank_last4 IS NOT NULL
     AND bank_routing_number IS NOT NULL)
  OR (type = 'wallet' AND wallet_provider IS NOT NULL AND wallet_email IS NOT NULL)
);
```

loaders में non-null assertions (`!`) उस constraint से उचित हैं: डेटाबेस गारंटी देता है कि एक `card` पंक्ति के पास उसके card कॉलम हैं। constraint के बिना, वे assertions कोरी कल्पना होंगे।

## कब उपयोग करें

- पदानुक्रम उथला है और subclasses हर एक केवल कुछ फ़ील्ड जोड़ती हैं, इसलिए टेबल बेतुकी रूप से चौड़ी नहीं होती।
- बहुरूपी क्वेरी (“सभी भुगतान तरीके”, “सभी खाते”) हावी हैं, और आप उन्हें एकल-टेबल पठन चाहते हैं।
- दूसरी टेबल को आधार टाइप तक एक foreign key चाहिए, और आप चाहते हैं कि वह key एक अकेली टेबल की ओर इशारा करे।
- पदानुक्रम अक्सर बदलता है (क्लास के बीच फ़ील्ड जाते हैं, नई subclasses) और आप चाहते हैं कि वे बदलाव कॉलम जोड़ना हों, टेबल पुनर्गठन नहीं।
- आप Rails जैसा एक [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) फ़्रेमवर्क उपयोग करते हैं, जहाँ single table inheritance अंतर्निहित, आज़माया हुआ रास्ता है।

## कब उपयोग न करें

- subclasses के अपने कई फ़ील्ड हैं, इसलिए पंक्तियाँ अधिकांशतः nulls होंगी और टेबल किसी भी एक पंक्ति के लिए अप्रासंगिक दर्जनों कॉलम ले जाएगी। [क्लास टेबल इनहेरिटेंस](../क्लास-टेबल-इनहेरिटेंस/) उन्हें हर क्लास के लिए एक टेबल में normalize करता है।
- subclasses लगभग विशेष रूप से अपने आप क्वेरी होती हैं और शायद ही कभी एक साथ। [कंक्रीट टेबल इनहेरिटेंस](../कंक्रीट-टेबल-इनहेरिटेंस/) हर एक को एक साफ़, पूरी तरह constrained टेबल देता है।
- आपका डेटाबेस हर-टाइप check constraints व्यक्त नहीं कर सकता और डेटा महत्वपूर्ण है। बिना आकार जाँच के nullable कॉलम भ्रष्ट पंक्तियों को आमंत्रित करते हैं।
- अलग subclasses के लेखन मात्रा या प्रतिधारण नियम बहुत अलग हैं। एक टेबल उन सभी पर एक भंडारण, इंडेक्सिंग, और partitioning रणनीति थोपती है।
- आप एक NoSQL key-value स्कीमा डिज़ाइन कर रहे हैं जो access-pattern कारणों से एक टेबल में कई एंटिटी टाइप संग्रहीत करता है। वह [सिंगल-टेबल डिज़ाइन](../सिंगल-टेबल-डिज़ाइन/) है, समान नाम वाली एक अलग तकनीक।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक टेबल: एक ऑब्जेक्ट लोड करने के लिए कोई joins नहीं, बहुरूपी क्वेरी के लिए कोई unions नहीं। | subclass कॉलम nullable होने चाहिए, इसलिए सादा `NOT NULL` उनकी रक्षा नहीं कर सकता। |
| आधार टाइप तक foreign keys एक टेबल की ओर इशारा करती हैं। | पंक्तियाँ चौड़ी और विरल हैं, कुछ जगह बर्बाद करती हैं और टेबल को पढ़ना कठिन बनाती हैं। |
| पदानुक्रम के भीतर फ़ील्ड ले जाने के लिए टेबल के बीच कोई डेटा migration नहीं चाहिए। | सभी subclasses इंडेक्स, locks, और भंडारण सेटिंग्स का एक समूह साझा करती हैं। |
| लागू करने और SQL से डीबग करने के लिए सबसे सरल मैपिंग। | subclasses के बीच कॉलम नाम टकराव prefixes से बचाने होंगे। |
| अधिकांश ORMs द्वारा तुरंत सपोर्टेड। | टेबल केवल बढ़ सकती है; एक subclass हटाना कॉलम पीछे छोड़ता है जब तक आप सफ़ाई न करें। |

केंद्रीय तनाव गति और सरलता बनाम स्कीमा सटीकता है। Single Table Inheritance हर पठन को एक एकल-टेबल पठन बनाता है और mapper को तुच्छ रखता है, और बदले में यह सीधे तरीके से “यह कॉलम आवश्यक है” कहने की डेटाबेस की क्षमता छोड़ देता है। हर-टाइप check constraints उस सटीकता का अधिकांश वापस पाते हैं। जब पदानुक्रम गहरा होता है या subclasses इतनी भिन्न होती हैं कि हर पंक्ति का अधिकांश null है, तो सौदा पलटता है और एक बहु-टेबल मैपिंग अपने joins के लायक हो जाती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **टाइप कोड सावधानी से चुनें।** क्लास नामों (`CardPaymentMethod`) के बजाय स्थिर कोड (`card`) संग्रहीत करें। Rails डिफ़ॉल्ट रूप से क्लास नाम संग्रहीत करता है, जो एक क्लास का नाम बदलने को एक डेटा migration बनाता है।
- **टाइप कॉलम को उसके आम साथियों के साथ इंडेक्स करें।** `(type, card_exp_year, card_exp_month)` जैसा एक composite इंडेक्स या `WHERE type = 'card'` पर एक partial इंडेक्स subclass क्वेरी की अच्छी सेवा करता है।
- **हर-टाइप check constraints लिखें।** वे भ्रष्ट पंक्तियों के विरुद्ध मुख्य बचाव हैं; अगर पदानुक्रम बड़ा है तो उन्हें मैपिंग मेटाडेटा से जनरेट करें।
- **अज्ञात टाइप कोड स्पष्ट रूप से संभालें।** एक loader जो एक ऐसे कोड से मिलता है जिसे वह नहीं पहचानता (मान लीजिए एक नए deployment से), उसे एक स्पष्ट त्रुटि के साथ विफल होना चाहिए, आधार क्लास का इंस्टेंस नहीं बनाना चाहिए।
- **ज़रूरत पड़ने पर रणनीतियाँ मिलाएँ।** कुछ ORMs एक पदानुक्रम को अधिकांश subclasses के लिए एक अकेली टेबल और एक फ़ील्ड-भारी के लिए एक द्वितीयक टेबल उपयोग करने देते हैं।
- **एक टाइप कोड फ़ील्ड से आ रहे हैं?** अगर टेबल में पहले से एक `type` कॉलम है और कोड उस पर switches से भरा है, तो मेमोरी में [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/) करें, और डिस्क पर यह मैपिंग रखें।

## ज्ञात उपयोग

- Ruby on Rails Active Record स्वचालित रूप से single table inheritance उपयोग करता है जब एक model की टेबल में एक `type` कॉलम होता है।
- Java Persistence API `@DiscriminatorColumn` के साथ `@Inheritance(strategy = InheritanceType.SINGLE_TABLE)` को सपोर्ट करता है; यह डिफ़ॉल्ट रणनीति है, और Hibernate और EclipseLink इसे लागू करते हैं।
- Entity Framework Core डिफ़ॉल्ट रूप से एक `Discriminator` कॉलम का उपयोग करते हुए table per hierarchy से पदानुक्रम मैप करता है।
- PHP के लिए Doctrine ORM एक discriminator map के साथ single table inheritance देता है।

## संबंधित पैटर्न

- [क्लास टेबल इनहेरिटेंस](../क्लास-टेबल-इनहेरिटेंस/): हर क्लास के लिए एक टेबल, लोड पर join; normalized लेकिन बहुरूपी पठन के लिए धीमा।
- [कंक्रीट टेबल इनहेरिटेंस](../कंक्रीट-टेबल-इनहेरिटेंस/): हर ठोस क्लास के लिए एक टेबल, बहुरूपी पठन के लिए union; कोई nulls नहीं लेकिन डुप्लिकेट आधार कॉलम।
- [डेटा मैपर](../डेटा-मैपर/): mapper सही subclass बनाने के लिए टाइप कोड पर dispatch करता है।
- [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/): इस पर बने फ़्रेमवर्क आमतौर पर inheritance के लिए यह मैपिंग उपयोग करते हैं।
- [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/): पदानुक्रम एक key स्थान साझा करता है क्योंकि सभी पंक्तियाँ एक टेबल में रहती हैं।
- [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/): इन-मेमोरी refactoring जो अक्सर इस मैपिंग के साथ जोड़ी बनाती है।
- [सिंगल-टेबल डिज़ाइन](../सिंगल-टेबल-डिज़ाइन/): एक NoSQL मॉडलिंग तकनीक जो नाम साझा करती है लेकिन उद्देश्य नहीं।
- [एम्बेडेड वैल्यू](../एम्बेडेड-वैल्यू/): संरचित डेटा को एक पंक्ति में रखने का एक और तरीका, subclasses के बजाय मानों के लिए।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। पैटर्न का स्रोत, Class Table और Concrete Table Inheritance के साथ। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Single Table Inheritance”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/singleTableInheritance.html>
- Scott W. Ambler, “Mapping Objects to Relational Databases: O/R Mapping In Detail”, Agile Data। inheritance मैपिंग रणनीतियों की तुलना करता है। <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft, “Inheritance”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Ruby on Rails API, “ActiveRecord::Inheritance”। <https://api.rubyonrails.org/classes/ActiveRecord/Inheritance.html>
- Hibernate ORM User Guide, “Inheritance”। <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Christian Bauer, Gavin King और Gary Gregory, *Java Persistence with Hibernate*, दूसरा संस्करण, Manning, 2015। <https://www.manning.com/books/java-persistence-with-hibernate-second-edition>
- Wikipedia, “Single Table Inheritance”। <https://en.wikipedia.org/wiki/Single_Table_Inheritance>
