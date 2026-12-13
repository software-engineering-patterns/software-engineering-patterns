---
title: एक्सपैंड और कॉन्ट्रैक्ट
slug: एक्सपैंड-और-कॉन्ट्रैक्ट
category: data
kind: pattern
summary: एक तोड़ने वाला schema या interface बदलाव तीन पीछे-संगत चरणों में करें (नया आकार जोड़ें, सब कुछ उस पर migrate करें, फिर पुराना आकार हटाएँ) ताकि कोई deploy कभी एक चल रहे version को न तोड़े।
aliases:
  - एक्सपैंड एंड कॉन्ट्रैक्ट
  - विस्तार और संकुचन
  - समानांतर बदलाव
  - विस्तार/स्थानांतरण/संकुचन
  - Expand and Contract
  - Parallel Change
  - Expand/Migrate/Contract
tags:
  - schema-evolution
  - zero-downtime
  - continuous-delivery
  - refactoring
related:
  - वर्ज़न्ड-डेटाबेस-माइग्रेशन
  - ब्रांच-बाय-एब्स्ट्रैक्शन
  - फ़ीचर-टॉगल
  - ब्लू-ग्रीन-डिप्लॉयमेंट
  - रोलिंग-डिप्लॉयमेंट
  - टॉलरेंट-रीडर
  - पैरेलल-रन
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
---
# एक्सपैंड और कॉन्ट्रैक्ट

## सारांश

Expand and Contract एक तोड़ने वाले बदलाव को [backward-compatible](https://en.wikipedia.org/wiki/Backward_compatibility) बदलावों के एक अनुक्रम में विभाजित करता है। पहले आप विस्तार करते हैं: पुराने के बगल में नया column, field, या method जोड़ें। फिर आप migrate करते हैं: लेखकों, डेटा, और पाठकों को, एक समय में एक, स्थानांतरित करें। अंत में आप संकुचित करते हैं: जब कुछ भी पुराने आकार का उपयोग नहीं करता तो उसे हटाएँ। बीच के हर बिंदु पर, application का पुराना और नया दोनों version एक ही डेटाबेस के विरुद्ध चल सकते हैं, जो शून्य-डाउनटाइम deploys को संभव बनाता है।

## अन्य नाम

समानांतर बदलाव (Parallel Change), वह नाम जो Danilo Sato ने martinfowler.com पर इसके लिए उपयोग किया। विस्तार/स्थानांतरण/संकुचन (Expand/Migrate/Contract) मध्य चरण को स्पष्ट करता है। *Refactoring Databases* में, Scott Ambler और Pramod Sadalage उसी विचार को एक “संक्रमण अवधि” के रूप में वर्णित करते हैं जिसके दौरान पुराना और नया schema सह-अस्तित्व में रहते हैं।

## उद्देश्य

हर उपभोक्ता के एक साथ upgrade का समन्वय किए बिना एक साझा interface (एक डेटाबेस schema, एक API, एक संदेश प्रारूप, एक फ़ंक्शन हस्ताक्षर) बदलें, पुराने और नए रूपों को साथ-साथ उपलब्ध रखकर जब तक अंतिम उपभोक्ता स्थानांतरित न हो जाए।

## समस्या

आपकी भुगतान सर्विस राशियों को `numeric(10,2)` प्रकार के एक `payments.amount` column में, डॉलर में, संग्रहीत करती है। रिपोर्टों में rounding bugs दिखते रहते हैं, और टीम एक नए column, `amount_cents bigint`, में integer सेंट संग्रहीत करने और पुराने को drop करने का निर्णय लेती है।

भोला बदलाव एक migration है: `amount_cents` जोड़ें, डेटा कॉपी करें, `amount` drop करें, और `amount_cents` उपयोग करने वाला कोड deploy करें। एक server और एक रखरखाव खिड़की वाली दुनिया में, वह काम करता है। आपकी दुनिया में नहीं:

- आप एक load balancer के पीछे बारह instances चलाते हैं और एक [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/) के साथ deploy करते हैं। कई मिनटों तक, पुराने instances और नए instances साथ traffic की सेवा करते हैं। अगर migration पहले चलता है, तो पुराने instances अनुपस्थित `amount` column पर crash होते हैं। अगर कोड पहले ship होता है, तो नए instances अनुपस्थित `amount_cents` पर crash होते हैं।
- finance टीम के स्वामित्व वाला मिलान job सीधे `amount` पढ़ता है। यह अपने समय-सारणी पर deploy होता है।
- अगर नए कोड में एक bug है, तो आप rollback करना चाहते हैं। `DROP COLUMN` के बाद, rollback का मतलब एक backup पुनर्स्थापित करना है।
- table में 8 करोड़ पंक्तियाँ हैं। उन्हें एक statement में कॉपी करना इसे इतनी देर lock करता है कि एक outage हो।

बदलाव छोटा है। समस्या यह है कि schema और कोड एक ही क्षण में deploy नहीं किए जा सकते, और schema का हर उपभोक्ता एक अलग deploy है।

## संदर्भ और प्रभावी कारक

- **deploys परमाणु नहीं हैं।** rolling, canary, और blue-green deploys सभी में एक खिड़की होती है जहाँ दो versions एक साथ चलते हैं।
- **साझा डेटा कोड से अधिक जीता है।** कोड का कोई भी version schema के किसी भी ऐसे version से मिल सकता है जो एक कदम दूर है।
- **rollback सस्ता रहना चाहिए।** एक विनाशकारी कदम आपका निकास द्वार हटा देता है।
- **उपभोक्ता स्वतंत्र हैं।** दूसरी सर्विसें, रिपोर्ट, और batch jobs वही table पढ़ते हैं और अपनी गति से चलते हैं।
- **बड़ा डेटा एक बार में नहीं हिल सकता।** लंबे locks और replication lag से बचने के लिए backfills को batch करना होगा।
- **अस्थायी जटिलता की एक लागत है।** दोहरे writes और संगतता कोड ऋण हैं जिन्हें चुकाना होगा, वरना “संक्रमण” स्थायी बन जाता है।

## समाधान

बदलाव को चरणों में तोड़ें। हर चरण एक अलग deploy है, और हर एक अपने पहले और बाद के चरण के साथ संगत है।

1. **विस्तार।** कुछ भी हटाए बिना नया आकार जोड़ें। `amount_cents` को एक nullable column के रूप में जोड़ें। पुराना कोड इसे अनदेखा करता है।
2. **दोहरा write।** ऐसा कोड deploy करें जो हर insert और update पर `amount` और `amount_cents` दोनों लिखता है, और अभी भी `amount` पढ़ता है।
3. **Backfill।** ऐतिहासिक डेटा को छोटे batches में नए आकार में कॉपी करें जब तक हर पंक्ति में `amount_cents` न हो। फिर, अगर उचित हो, `NOT NULL` बाधा जोड़ें।
4. **reads स्विच करें।** ऐसा कोड deploy करें जो `amount_cents` पढ़ता है। दोनों लिखते रहें, ताकि चरण 2 पर rollback सुरक्षित हो। इस चरण में दूसरे उपभोक्ताओं, जैसे मिलान job, को भी स्थानांतरित करें।
5. **पुराना आकार लिखना बंद करें।** ऐसा कोड deploy करें जो केवल `amount_cents` लिखता है। अगर `amount` nullable नहीं था तो पहले उसे nullable बनाएँ।
6. **संकुचन।** जब कोई deployed कोड और कोई बाहरी उपभोक्ता `amount` को नहीं छूता, तो उसे drop करें।

प्रतिभागी हैं:

- **पुराना आकार और नया आकार**: interface के दो सह-अस्तित्व वाले रूप।
- **Migration scripts**: आमतौर पर [वर्ज़न्ड डेटाबेस माइग्रेशन](../वर्ज़न्ड-डेटाबेस-माइग्रेशन/) द्वारा लागू, प्रति schema चरण एक।
- **संगतता परत**: application कोड जो दोनों लिखता है और एक पढ़ता है, अक्सर एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) द्वारा स्विच किया गया।
- **Backfill job**: ऐतिहासिक डेटा को batches में स्थानांतरित करता है।
- **उपभोक्ता**: बाक़ी सब कुछ जो interface पढ़ता या लिखता है और जिसे संकुचन चरण से पहले स्थानांतरित करना होगा।

versioned migrations वह तंत्र है जो हर schema कदम को क्रम में लागू करता है; Expand and Contract वह योजना है जो तय करती है कि कौन से कदम और कब लागू करने हैं। आप लगभग हमेशा दोनों उपयोग करेंगे।

## संरचना

```mermaid
sequenceDiagram
    participant DB as Database
    participant App as Application
    participant Job as Backfill job
    Note over DB: Expand
    DB->>DB: ADD COLUMN amount_cents (nullable)
    Note over App: Dual write, read old
    App->>DB: write amount and amount_cents
    Job->>DB: fill amount_cents in batches
    Note over App: Read new, still dual write
    App->>DB: read amount_cents
    Note over App: Write new only
    App->>DB: write amount_cents
    Note over DB: Contract
    DB->>DB: DROP COLUMN amount
```

इस diagram पर हर तीर एक अलग deploy या job run है। उनमें से किसी भी दो के बीच, पहले आया version और बाद में आने वाला version दोनों वर्तमान schema के विरुद्ध काम करते हैं, इसलिए एक rolling deploy या एक rollback कभी ऐसे column से नहीं मिलता जिसकी वह अपेक्षा नहीं करता।

## उदाहरण

नीचे की repository एक चरण setting द्वारा नियंत्रित है जिसे टीम एक समय में एक deploy आगे बढ़ाती है। एक वास्तविक सिस्टम में चरण configuration या एक feature flag सर्विस में रहता है ताकि इसे कोड बदलाव के बिना बदला, और वापस किया, जा सके।

```typescript
import pg from "pg";

export type AmountMigrationPhase =
  | "dual-write-read-old"
  | "dual-write-read-new"
  | "write-new-read-new";

export interface Payment {
  id: string;
  orderId: string;
  amountCents: number;
  currency: string;
}

type PaymentRow = {
  id: string;
  order_id: string;
  amount: string | null;        // numeric arrives as a string from pg
  amount_cents: string | null;  // bigint arrives as a string from pg
  currency: string;
};

const dollarsToCents = (dollars: string): number => {
  const [whole, fraction = ""] = dollars.split(".");
  const sign = whole.startsWith("-") ? -1 : 1;
  return sign * (Math.abs(Number(whole)) * 100 + Number(fraction.padEnd(2, "0").slice(0, 2)));
};
const centsToDollars = (cents: number): string => (cents / 100).toFixed(2);

export class PaymentRepository {
  constructor(private readonly pool: pg.Pool, private readonly phase: () => AmountMigrationPhase) {}

  async insert(p: Payment): Promise<void> {
    if (this.phase() === "write-new-read-new") {
      await this.pool.query(
        "INSERT INTO payments (id, order_id, amount_cents, currency) VALUES ($1, $2, $3, $4)",
        [p.id, p.orderId, p.amountCents, p.currency],
      );
      return;
    }
    await this.pool.query(
      "INSERT INTO payments (id, order_id, amount, amount_cents, currency) VALUES ($1, $2, $3, $4, $5)",
      [p.id, p.orderId, centsToDollars(p.amountCents), p.amountCents, p.currency],
    );
  }

  async findById(id: string): Promise<Payment | undefined> {
    const { rows } = await this.pool.query<PaymentRow>("SELECT * FROM payments WHERE id = $1", [id]);
    const row = rows[0];
    if (!row) return undefined;
    return { id: row.id, orderId: row.order_id, amountCents: this.readAmount(row), currency: row.currency };
  }

  private readAmount(row: PaymentRow): number {
    if (this.phase() === "dual-write-read-old") {
      if (row.amount === null) throw new Error(`Payment ${row.id} has no legacy amount`);
      return dollarsToCents(row.amount);
    }
    if (row.amount_cents === null) throw new Error(`Payment ${row.id} not backfilled`);
    return Number(row.amount_cents);
  }
}

// Backfill in small batches using keyset pagination, so no long locks.
export async function backfillAmountCents(pool: pg.Pool, batchSize = 5_000): Promise<number> {
  let lastId = "";
  let total = 0;
  for (;;) {
    const { rows, rowCount } = await pool.query<{ id: string }>(
      `UPDATE payments p
          SET amount_cents = round(p.amount * 100)::bigint
         FROM (SELECT id FROM payments
                WHERE id > $1 AND amount_cents IS NULL AND amount IS NOT NULL
                ORDER BY id LIMIT $2) batch
        WHERE p.id = batch.id
        RETURNING p.id`,
      [lastId, batchSize],
    );
    if (!rowCount) return total;
    total += rowCount;
    lastId = rows.reduce((max, r) => (r.id > max ? r.id : max), lastId);
    await new Promise((resolve) => setTimeout(resolve, 50)); // let replicas keep up
  }
}
```

schema कदम क्रम में लागू साधारण migration files हैं, यहाँ उनमें मौजूद SQL के रूप में दिखाए गए:

```typescript
export const amountCentsMigrations = [
  { version: 41, name: "expand_add_amount_cents",
    sql: "ALTER TABLE payments ADD COLUMN amount_cents bigint" },
  { version: 42, name: "enforce_amount_cents",
    sql: "ALTER TABLE payments ALTER COLUMN amount_cents SET NOT NULL" },
  { version: 43, name: "relax_legacy_amount",
    sql: "ALTER TABLE payments ALTER COLUMN amount DROP NOT NULL" },
  { version: 44, name: "contract_drop_amount",
    sql: "ALTER TABLE payments DROP COLUMN amount" },
] as const;

// Usage across deploys:
// Deploy A: migration 41, code with phase "dual-write-read-old".
// Job:      await backfillAmountCents(pool); then migration 42.
// Deploy B: phase "dual-write-read-new"; move the reconciliation job to amount_cents.
// Deploy C: migration 43, phase "write-new-read-new".
// Deploy D: after a full release cycle with no reads of amount, migration 44.
```

चरणों के सापेक्ष migrations 42 और 43 के क्रम पर ध्यान दें। नए column पर `NOT NULL` केवल तब सुरक्षित है जब हर लेखक इसे भरता है और backfill हो चुका है। पुराने column पर `NOT NULL` हटाना किसी भी कोड के इसे लिखना बंद करने से पहले होना चाहिए। उन दो क्रमों को सही करना अधिकांश शिल्प है। PostgreSQL में, एक बड़ी table पर `NOT NULL` जोड़ना उसे scan करता है; एक `CHECK (amount_cents IS NOT NULL) NOT VALID` बाधा जोड़ना और उसे अलग से मान्य करना एक लंबे अनन्य lock से बचाता है।

## कब उपयोग करें

- एक schema में कोई भी तोड़ने वाला बदलाव जिसे कोड का एक से अधिक चलता version छू सकता है: नाम बदलना, प्रकार बदलाव, columns या tables को विभाजित या विलय करना, डेटा को एक नई table में ले जाना।
- आप rolling, canary, या [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/) के साथ deploy करते हैं और शून्य डाउनटाइम चाहते हैं।
- दूसरी टीमें या सर्विसें वही table, API, या event उपभोग करती हैं, और आप उन्हें एक साथ upgrade नहीं कर सकते।
- बदलाव के बाद कम से कम एक release के लिए rollback संभव रहना चाहिए।
- एक codebase के अंदर, एक व्यापक रूप से उपयोग किए फ़ंक्शन या interface हस्ताक्षर को एक विशाल commit के बिना बदलने के लिए।

## कब उपयोग न करें

- बदलाव विशुद्ध रूप से योगात्मक है: एक नया nullable column या एक नया वैकल्पिक field पहले से पीछे-संगत है और उसे संकुचन चरण की ज़रूरत नहीं।
- आप एकमात्र उपभोक्ता के स्वामी हैं और एक छोटी रखरखाव खिड़की वहन कर सकते हैं; एक अकेला migration सरल है और उसी दिन समाप्त होता है।
- डेटा फेंकने योग्य है (एक cache table, एक staging schema) और फिर से बनाया जा सकता है।
- बहुत प्रारंभिक prototypes, जहाँ schema रोज़ बदलता है और अभी कोई production डेटा मौजूद नहीं।
- आपको एक interface के बजाय पूरा घटक बदलना है; [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) या [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/) की ओर बढ़ें, जो उसी भावना को एक बड़े पैमाने पर लागू करते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई डाउनटाइम नहीं और कोई एक साथ deploys नहीं | एक बदलाव दिनों या हफ़्तों में फैले चार से छह deploys बन जाता है |
| हर कदम rollback किया जा सकता है | दोहरे writes और संगतता कोड अस्थायी जटिलता जोड़ते हैं |
| उपभोक्ता अपनी गति से migrate करते हैं | संकुचन चरण भूलना आसान है, मृत columns को हमेशा के लिए छोड़ते हुए |
| बड़े backfills पृष्ठभूमि में, batches में चलते हैं | अगर कोई लेखक दोहरा write छोड़ दे तो पुराना और नया डेटा भटक सकता है |
| schemas, APIs, events, और कोड हस्ताक्षरों के लिए समान रूप से काम करता है | टीमों में अनुशासन और ट्रैकिंग चाहिए |

केंद्रीय तनाव सुरक्षा और गति के बीच है। Expand and Contract एक जोखिम भरे कदम को कई सुरक्षित कदमों में बदलता है, जिसकी लागत कैलेंडर समय और ध्यान है। विफलता मोड एक टूटा deploy नहीं है; यह वह migration है जो विस्तार चरण के बाद रुक जाता है और वर्षों तक दोनों आकार यथावत छोड़ देता है। संकुचन कदम को काम के हिस्से के रूप में मानें, शुरू करते समय इसे एक ticket और एक स्वामी दें, और इसे drop करने से पहले query logs या column-स्तरीय auditing से सत्यापित करें कि कुछ भी अभी भी पुराना आकार नहीं पढ़ता।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **डेटाबेस triggers दोहरा write कर सकते हैं।** एक trigger जो `amount` को `amount_cents` में कॉपी करता है, कोड बदलाव के बिना पुराने कोड पथों को संगत रखता है। यह व्यवहार को डेटाबेस में छिपाता है, इसलिए इसका दस्तावेज़ीकरण करें और संकुचन चरण में इसे हटाएँ।
- **reads स्विच करने से पहले सत्यापित करें।** एक तुलना query चलाएँ (पंक्तियाँ जहाँ दोनों columns असहमत हैं) और किसी भी परिणाम पर alert करें। जोखिम भरे रूपांतरणों के लिए, production में दोनों पढ़ें और तुलना करें, [पैरेलल रन](../पैरेलल-रन/) की शैली में।
- **नाम बदलना क्लासिक मामला है।** एक column या table का नाम बदलना हमेशा एक expand and contract बदलाव है। कुछ टीमें विस्तार चरण के हिस्से के रूप में पुराने नाम के साथ एक view जोड़ती हैं।
- **APIs उसी तरह काम करते हैं।** नया field जोड़ें, servers के दोनों लौटाते समय clients को उस पर स्थानांतरित करवाएँ, फिर पुराना field हटाएँ। एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) विस्तार चरण को clients के लिए अदृश्य बनाता है।
- **हर migration को छोटा और online रखें।** अपने डेटाबेस के online index निर्माण और बाधा सत्यापन विकल्प उपयोग करें; एक अवरोधक `ALTER` लाभ को रद्द कर देता है।
- **चरणों को एक जगह ट्रैक करें।** pull request या ticket में एक छोटी checklist (विस्तार, दोहरा write, backfill, reads स्विच, पुराने writes बंद, संकुचन) हफ़्तों में अनुक्रम को दृश्यमान रखती है।

## ज्ञात उपयोग

- डैनिलो Sato का martinfowler.com पर “ParallelChange” लेख कोड और interfaces के लिए पैटर्न का वर्णन करता है।
- *Refactoring Databases* दर्जनों डेटाबेस refactorings (Rename Column, Split Table, Replace Type Code) को एक स्पष्ट संक्रमण अवधि के साथ सूचीबद्ध करती है जिसमें पुराना और नया schema सह-अस्तित्व में रहते हैं।
- गिटहब के gh-ost और पर्कोना के pt-online-schema-change जैसे online schema migration उपकरण MySQL के लिए विस्तार, कॉपी, और cut-over अनुक्रम का एक संबंधित shadow-table रूप स्वचालित करते हैं।
- पीजीरोल (pgroll) जैसे PostgreSQL उपकरण पुराने और नए schema versions को साथ-साथ परोसते हुए expand and contract migrations चलाने के इर्द-गिर्द बने हैं।

## संबंधित पैटर्न

- [वर्ज़न्ड डेटाबेस माइग्रेशन](../वर्ज़न्ड-डेटाबेस-माइग्रेशन/): वह तंत्र जो हर चरण के schema बदलाव को क्रम में लागू करता है; Expand and Contract चरण तय करता है।
- [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/): वही वृद्धिशील विचार एक interface के पीछे एक कार्यान्वयन बदलने पर लागू।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): रन टाइम पर read और write चरण स्विच करता है और आपको deploy के बिना वापस करने देता है।
- [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/): वह deploy शैली जो मिश्रित-version संगतता को अनिवार्य बनाती है।
- [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/): उसी संगतता की ज़रूरत है, क्योंकि दोनों परिवेश डेटाबेस साझा करते हैं।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): API और संदेश उपभोक्ताओं को विस्तार चरण से अछूते बचने देता है।
- [पैरेलल रन](../पैरेलल-रन/): स्विच करने से पहले विश्वास बनाने के लिए पुराने और नए पथ साथ चलाता है और परिणामों की तुलना करता है।
- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): एक पूरे सिस्टम के पैमाने पर वृद्धिशील प्रतिस्थापन।

## संदर्भ और आगे पढ़ने के लिए

- Danilo Sato, “ParallelChange”, martinfowler.com, 2014। <https://martinfowler.com/bliki/ParallelChange.html>
- Scott W. Ambler और Pramod J. Sadalage, *Refactoring Databases: Evolutionary Database Design*, Addison-Wesley, 2006।
- Pramod Sadalage और Martin Fowler, “Evolutionary Database Design”, martinfowler.com। <https://martinfowler.com/articles/evodb.html>
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, अध्याय 12, “Managing Data”।
- Pete Hodgson, “Feature Toggles (aka Feature Flags)”, martinfowler.com, 2017। <https://martinfowler.com/articles/feature-toggles.html>
- Martin Fowler, “BranchByAbstraction”, martinfowler.com। <https://martinfowler.com/bliki/BranchByAbstraction.html>
- PostgreSQL दस्तावेज़ीकरण, “ALTER TABLE”। <https://www.postgresql.org/docs/current/sql-altertable.html>
- Wikipedia, “Schema migration”। <https://en.wikipedia.org/wiki/Schema_migration>
