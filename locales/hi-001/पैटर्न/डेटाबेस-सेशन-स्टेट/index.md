---
title: डेटाबेस सेशन स्टेट
slug: डेटाबेस-सेशन-स्टेट
category: enterprise-application
kind: pattern
summary: एक उपयोगकर्ता की session स्टेट को एप्लिकेशन डेटाबेस में सामान्य रिकॉर्ड के रूप में संग्रहीत करें, बिज़नेस ट्रांज़ैक्शन commit होने तक लंबित चिह्नित।
aliases:
  - डेटाबेस सेशन स्टेट
  - Database Session State
tags:
  - poeaa
  - session-state
  - persistence
  - scalability
related:
  - सर्वर-सेशन-स्टेट
  - क्लाइंट-सेशन-स्टेट
  - यूनिट-ऑफ़-वर्क
  - ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक
  - पेसिमिस्टिक-ऑफ़लाइन-लॉक
  - डेटा-मैपर
  - रिपॉज़िटरी
  - शेयर्ड-नथिंग-आर्किटेक्चर
---
# डेटाबेस सेशन स्टेट

## सारांश

Database Session State एक चल रहे वार्तालाप का डेटा एप्लिकेशन के अपने डेटाबेस में, सामान्य टेबल में सामान्य पंक्तियों के रूप में रखता है, और क्लाइंट पर केवल एक session या मसौदा आइडेंटिफ़ायर रखता है। सर्वर हर अनुरोध पर डेटाबेस से जो चाहिए पढ़ता है और response देने से पहले बदलाव वापस लिखता है, इसलिए यह अनुरोधों के बीच मेमोरी में कुछ नहीं रखता। क्योंकि session commit हुए डेटा के साथ रहता है, आपको लंबित डेटा को वास्तविक बिज़नेस रिकॉर्ड समझे जाने से रोकना होगा, और उन मसौदों को साफ़ करना होगा जिन्हें उपयोगकर्ता छोड़ देते हैं।

## उद्देश्य

वेब और एप्लिकेशन परतों को stateless और प्रगति में काम को टिकाऊ और क्वेरी योग्य बनाएँ, session डेटा को उसी डेटाबेस में संग्रहीत करके जिसमें वह बिज़नेस डेटा है जो वह अंततः बनेगा।

## समस्या

एक थोक आपूर्तिकर्ता अपने व्यावसायिक ग्राहकों को एक वेब पोर्टल पर ख़रीद ऑर्डर बनाने देता है। एक ख़रीदार सोमवार को एक ऑर्डर शुरू करता है, कैटलॉग से चालीस पंक्तियाँ जोड़ता है, एक मीटिंग के लिए जाता है, मंगलवार को एक अलग लैपटॉप से जारी रखता है, और बुधवार को सबमिट करने से पहले एक सहकर्मी से उसकी समीक्षा करने को कहता है। इस बीच आपूर्तिकर्ता की बिक्री टीम उन बड़े ऑर्डर को देखना चाहती है जो अभी बन रहे हैं, ताकि वे मात्रा छूटों के बारे में ग्राहक को कॉल कर सकें।

[क्लाइंट सेशन स्टेट](../क्लाइंट-सेशन-स्टेट/) चालीस पंक्तियाँ नहीं रख सकती, ख़रीदार के साथ दूसरे लैपटॉप पर नहीं जाती, और बिक्री टीम के लिए अदृश्य है। [सर्वर सेशन स्टेट](../सर्वर-सेशन-स्टेट/) पंक्तियाँ रख सकती है, लेकिन यह 30-मिनट idle timeout वाले एक कैश में रहती है और मसौदे को एक अपारदर्शी blob के रूप में संग्रहीत करती है। सहकर्मी उसे खोल नहीं सकता, बिक्री टीम उसे क्वेरी नहीं कर सकती, और सोमवार रात एक कैश eviction ख़रीदार का काम खो देता है।

मसौदा ऑर्डर एक वास्तविक ऑर्डर जैसा बहुत दिखता है। इसमें पंक्तियाँ, प्रोडक्ट, मात्राएँ, और एक ग्राहक है। इसका स्वाभाविक घर ऑर्डर टेबल हैं। परेशानी यह है कि एक मसौदा एक ऑर्डर नहीं: इसे चुना, इनवॉइस किया, राजस्व रिपोर्ट में गिना, या हमेशा के लिए स्टॉक आरक्षित करने नहीं दिया जाना चाहिए।

## संदर्भ और प्रभावी कारक

- **stateless सर्वर scale करने में आसान हैं।** अगर हर अनुरोध अपनी स्टेट डेटाबेस से पढ़ता है, तो कोई भी इंस्टेंस कोई भी अनुरोध परोस सकता है।
- **कुछ sessions लंबे और मूल्यवान हैं।** एक कैश eviction या एक deployment से घंटों का काम खोना अस्वीकार्य है।
- **दूसरे लोगों को प्रगति में काम देखना है।** सहकर्मी, अनुमोदक, सपोर्ट स्टाफ़, और एनालिटिक्स सभी मसौदों को क्वेरी कर सकते हैं।
- **लंबित डेटा अलग होना चाहिए।** commit हुए बिज़नेस रिकॉर्ड के नियम, रिपोर्ट, और downstream उपभोक्ता हैं जिन्हें मसौदों को ट्रिगर नहीं करना चाहिए।
- **डेटाबेस पहले से bottleneck है।** हर अनुरोध पर session डेटा पढ़ना और लिखना सबसे महँगी परत पर भार जोड़ता है।
- **छोड़े गए sessions जमा होते हैं।** सफ़ाई के बिना, मसौदा पंक्तियाँ असीम बढ़ती हैं और वास्तविक टेबल पर क्वेरी धीमी करती हैं।

## समाधान

session डेटा को डेटा मानें। हर अनुरोध पर, सर्वर क्लाइंट से session आइडेंटिफ़ायर लेता है (अक्सर URL या एक cookie में एक मसौदा ID), डेटाबेस से संबंधित रिकॉर्ड लोड करता है, बदलाव लागू करता है, और रिकॉर्ड वापस लिखता है। कोई ऑब्जेक्ट अनुरोधों के बीच मेमोरी में नहीं बचता।

कठिन हिस्सा लंबित और commit हुए डेटा के बीच की सीमा है। Fowler दो मुख्य दृष्टिकोण वर्णित करते हैं:

- **वास्तविक टेबल पर एक लंबित marker।** मसौदे द्वारा उपयोग की जाने वाली टेबल में एक status या `is_pending` कॉलम, और एक session आइडेंटिफ़ायर, जोड़ें। बिज़नेस ट्रांज़ैक्शन समाप्त करने वाले [database transaction](https://en.wikipedia.org/wiki/Database_transaction) को commit करना marker को पलटता है। केवल commit हुए डेटा देखने वाली हर क्वेरी को उस पर फ़िल्टर करना होगा, जिसे भूलना आसान है; views या row-level policies मदद करती हैं।
- **अलग लंबित टेबल।** मसौदों को `draft_orders` और `draft_order_lines` में रखें, उसी या एक ढीले स्कीमा के साथ, और commit पर उन्हें वास्तविक टेबल में कॉपी करें। commit हुए-डेटा क्वेरी डिफ़ॉल्ट रूप से सुरक्षित हैं, डुप्लिकेट स्कीमा और एक कॉपी क़दम की लागत पर।

प्रतिभागी हैं:

- **Session या मसौदा आइडेंटिफ़ायर**: वह key जिसे क्लाइंट वापस भेजता है; यह एक डेटाबेस primary key हो सकती है।
- **Session रिकॉर्ड**: प्रगति में स्टेट रखने वाली पंक्तियाँ, आइडेंटिफ़ायर से जुड़ी।
- **Mapper या repository**: हर अनुरोध पर रिकॉर्ड लोड और सहेजता है, अक्सर एक [डेटा मैपर](../डेटा-मैपर/) या [रिपॉज़िटरी](../रिपॉज़िटरी/)।
- **Commit क़दम**: मसौदे को सत्यापित करता है और उसे एक डेटाबेस ट्रांज़ैक्शन में commit हुए बिज़नेस डेटा में बदलता है।
- **Reaper**: एक निर्धारित जॉब जो समाप्त हुए मसौदों को डिलीट या archive करता है।

## संरचना

```mermaid
flowchart LR
    B[Browser] -- "draftId" --> W1[Web server A]
    B -- "draftId" --> W2[Web server B]
    W1 -- "load / save draft rows" --> DB[(Database)]
    W2 -- "load / save draft rows" --> DB
    DB --- D["purchase_orders (status = draft)"]
    DB --- C["purchase_orders (status = submitted)"]
    R[Reaper job] -- "delete expired drafts" --> DB
    Rep[Reports and fulfillment] -- "status = submitted only" --> DB
```

हर अनुरोध डेटाबेस से होकर जाता है, इसलिए कोई भी वेब सर्वर उसे परोस सकता है। मसौदा और सबमिट किए ऑर्डर टेबल साझा करते हैं लेकिन status से अलग होते हैं, और commit हुए डेटा का हर उपभोक्ता उस पर फ़िल्टर करता है। reaper उन मसौदों को हटाता है जिन्हें किसी ने एक निर्धारित अवधि तक नहीं छुआ।

## उदाहरण

यह उदाहरण लंबित-marker दृष्टिकोण उपयोग करता है: मसौदे `status = 'draft'` के साथ `purchase_orders` में रहते हैं। एक छोटा `Db` इंटरफ़ेस एक PostgreSQL क्लाइंट की जगह लेता है।

```typescript
export interface Db {
  query<Row>(sql: string, params?: unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export interface DraftLine { sku: string; quantity: number; unitPriceCents: number }
export interface DraftOrder {
  id: string;
  customerId: string;
  version: number;
  lines: DraftLine[];
  updatedAt: Date;
}

export class ConcurrentEditError extends Error {}

export class DraftOrderStore {
  constructor(private readonly db: Db, private readonly draftLifetimeDays = 14) {}

  async start(customerId: string, createdBy: string): Promise<string> {
    const [row] = await this.db.query<{ id: string }>(
      `INSERT INTO purchase_orders (customer_id, created_by, status, version, updated_at)
       VALUES ($1, $2, 'draft', 1, now()) RETURNING id`,
      [customerId, createdBy],
    );
    return row.id;
  }

  async load(draftId: string, customerId: string): Promise<DraftOrder | undefined> {
    const [order] = await this.db.query<{ id: string; customer_id: string; version: number; updated_at: Date }>(
      `SELECT id, customer_id, version, updated_at FROM purchase_orders
       WHERE id = $1 AND customer_id = $2 AND status = 'draft'`,
      [draftId, customerId],
    );
    if (!order) return undefined;
    const lines = await this.db.query<{ sku: string; quantity: number; unit_price_cents: number }>(
      `SELECT sku, quantity, unit_price_cents FROM purchase_order_lines WHERE order_id = $1 ORDER BY sku`,
      [draftId],
    );
    return {
      id: order.id,
      customerId: order.customer_id,
      version: order.version,
      updatedAt: order.updated_at,
      lines: lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unitPriceCents: l.unit_price_cents })),
    };
  }

  async setLine(draft: DraftOrder, line: DraftLine): Promise<number> {
    return this.db.transaction(async (tx) => {
      const bumped = await tx.query<{ version: number }>(
        `UPDATE purchase_orders SET version = version + 1, updated_at = now()
         WHERE id = $1 AND status = 'draft' AND version = $2 RETURNING version`,
        [draft.id, draft.version],
      );
      if (bumped.length === 0) throw new ConcurrentEditError(`Draft ${draft.id} changed or was submitted`);
      if (line.quantity === 0) {
        await tx.query(`DELETE FROM purchase_order_lines WHERE order_id = $1 AND sku = $2`, [draft.id, line.sku]);
      } else {
        await tx.query(
          `INSERT INTO purchase_order_lines (order_id, sku, quantity, unit_price_cents)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (order_id, sku) DO UPDATE SET quantity = EXCLUDED.quantity,
             unit_price_cents = EXCLUDED.unit_price_cents`,
          [draft.id, line.sku, line.quantity, line.unitPriceCents],
        );
      }
      return bumped[0].version;
    });
  }

  async submit(draft: DraftOrder): Promise<void> {
    if (draft.lines.length === 0) throw new Error("Cannot submit an empty order");
    await this.db.transaction(async (tx) => {
      const updated = await tx.query<{ id: string }>(
        `UPDATE purchase_orders SET status = 'submitted', submitted_at = now(), version = version + 1
         WHERE id = $1 AND status = 'draft' AND version = $2 RETURNING id`,
        [draft.id, draft.version],
      );
      if (updated.length === 0) throw new ConcurrentEditError(`Draft ${draft.id} changed or was submitted`);
      await tx.query(`INSERT INTO outbox (topic, payload) VALUES ('order-submitted', $1)`, [
        JSON.stringify({ orderId: draft.id }),
      ]);
    });
  }

  async reapExpired(): Promise<number> {
    const removed = await this.db.query<{ id: string }>(
      `DELETE FROM purchase_orders
       WHERE status = 'draft' AND updated_at < now() - make_interval(days => $1)
       RETURNING id`,
      [this.draftLifetimeDays],
    );
    return removed.length; // lines go too, via ON DELETE CASCADE
  }
}
```

एक अनुरोध handler मसौदा लोड करता है, एक बदलाव लागू करता है, और लौटता है। मेमोरी में कुछ नहीं रखा जाता, इसलिए अगला अनुरोध कहीं भी जा सकता है, और ऑर्डर की समीक्षा करने वाला सहकर्मी ठीक वही देखता है जो ख़रीदार ने सहेजा।

```typescript
declare const drafts: DraftOrderStore;
declare function currentCustomerId(request: Request): Promise<string>;
declare function priceFor(customerId: string, sku: string): Promise<number>;

export async function handleSetLine(request: Request, draftId: string): Promise<Response> {
  const customerId = await currentCustomerId(request);
  const draft = await drafts.load(draftId, customerId);
  if (!draft) return new Response("Draft not found", { status: 404 });

  const { sku, quantity, expectedVersion } = (await request.json()) as {
    sku: string; quantity: number; expectedVersion: number;
  };
  if (expectedVersion !== draft.version) return new Response("Draft changed; reload", { status: 409 });

  try {
    const version = await drafts.setLine(draft, { sku, quantity, unitPriceCents: await priceFor(customerId, sku) });
    return Response.json({ draftId, version });
  } catch (error) {
    if (error instanceof ConcurrentEditError) return new Response(error.message, { status: 409 });
    throw error;
  }
}

// Run hourly from a scheduler
export async function reapDrafts(): Promise<void> {
  const count = await drafts.reapExpired();
  console.info(`Removed ${count} expired draft orders`);
}
```

तीन विवरण डिज़ाइन को ढोते हैं। `version` कॉलम एक [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/) है, इसलिए ख़रीदार और समीक्षक चुपचाप एक-दूसरे को अधिलेखित नहीं कर सकते। सबमिशन एक अकेला डेटाबेस ट्रांज़ैक्शन है जो status पलटता है और एक outbox संदेश लिखता है, इसलिए downstream सिस्टम केवल commit हुए ऑर्डर के बारे में सुनते हैं। और reaper छोड़े गए मसौदों को वास्तविक टेबल में जमा होने से रोकता है।

## कब उपयोग करें

- प्रगति में काम लंबे समय तक चलने वाला और इतना मूल्यवान है कि उसे खोना उपयोगकर्ताओं को नाराज़ करेगा।
- कई लोगों, डिवाइस, या बैक-ऑफ़िस प्रक्रियाओं को उसी प्रगति में काम को देखना या जारी रखना है।
- आप stateless एप्लिकेशन सर्वर चाहते हैं और आपके पास कोई साझा कैश नहीं, या आप एक पर निर्भर नहीं होना चाहते।
- session डेटा उस commit हुए बिज़नेस डेटा से बहुत मिलता है जो वह बनेगा।
- आपको प्रगति में गतिविधि पर रिपोर्ट करनी है, जैसे छोड़ी गई कार्ट या बन रहे ऑर्डर।

## कब उपयोग न करें

- session छोटा, अल्पकालिक, और निजी है; [क्लाइंट सेशन स्टेट](../क्लाइंट-सेशन-स्टेट/) या [सर्वर सेशन स्टेट](../सर्वर-सेशन-स्टेट/) बहुत कम लागत लेते हैं।
- हर अनुरोध केवल session context फिर से बनाने के लिए डेटाबेस पर भारी पड़ेगा, और डेटाबेस पहले से आपका bottleneck है।
- अधिकांश sessions अनाम हैं और मिनटों में छोड़ दिए जाते हैं, इसलिए डेटाबेस कचरे से उससे तेज़ भरता है जितना एक reaper साफ़ कर सके।
- आपकी commit हुए-डेटा क्वेरी असंख्य और टीमों में फैली हैं, और आप विश्वसनीय रूप से उन सभी को लंबित पंक्तियाँ फ़िल्टर करने नहीं दे सकते। इसके बजाय अलग लंबित टेबल, या एक दूसरा पैटर्न उपयोग करें।
- session स्टेट शुद्ध रूप से प्रस्तुतिगत है, जैसे चुना गया tab या क्रम।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एप्लिकेशन सर्वर कोई स्टेट नहीं रखते और स्वतंत्र रूप से scale करते हैं | हर अनुरोध डेटाबेस पठन और लेखन की क़ीमत चुकाता है |
| मसौदे restarts, deployments, और लंबी अनुपस्थितियों से बचते हैं | लंबित डेटा को हर जगह commit हुए डेटा से अलग करना होगा |
| प्रगति में काम सहकर्मियों, सपोर्ट, और रिपोर्ट को दिखाई देता है | छोड़े गए sessions को एक reaper चाहिए और टेबल फुलाव जोड़ते हैं |
| मौजूदा स्कीमा, mappers, और backups का पुनः उपयोग करता है | संपादकों के बीच समवर्तिता को स्पष्ट locking चाहिए |
| किसी भी दूसरे बिज़नेस डेटा की तरह टिकाऊ और ट्रांज़ैक्शनल | स्कीमा बदलावों को पुराने आकारों में मसौदों का ध्यान रखना होगा |

केंद्रीय तनाव टिकाऊपन और लागत के बीच है। session स्टेट को डेटाबेस में रखना उसे आपके बिज़नेस डेटा जितना सुरक्षित और दृश्यमान बनाता है, जो ठीक वही है जिसकी लंबे, साझा, मूल्यवान काम को ज़रूरत है। यह डेटाबेस को हर आगंतुक के हर keystroke की क़ीमत भी चुकवाता है, और यह “कोई इस बारे में सोच रहा है” और “यह हुआ” के बीच की रेखा धुंधली करता है। पैटर्न तब फल देता है जब sessions कम, लंबे, और मूल्यवान हों; यह एक बोझ बन जाता है जब वे कई, छोटे, और फेंकने योग्य हों।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **लंबित अलगाव को भूलना कठिन बनाएँ।** केवल-commit हुए क्वेरी को views या row-level security policies के पीछे रखें, या अलग लंबित टेबल उपयोग करें। एक भूला `WHERE status = 'submitted'` अंततः एक मसौदे का इनवॉइस बनाएगा।
- **मसौदों के लिए constraints सावधानी से ढीले करें।** मसौदे अक्सर अधूरे होते हैं। जहाँ एक मसौदे को ज़रूरत है वहाँ nulls की अनुमति दें और commit क़दम में और status पर keyed check constraints से पूर्णता लागू करें।
- **पहुँच का दायरा तय करें।** मसौदों को आइडेंटिफ़ायर और मालिक दोनों से लोड करें, जैसा `load` `customerId` के साथ करता है, ताकि एक अनुमानित ID किसी और का मसौदा न खोल सके।
- **optimistic locking उपयोग करें।** एक वर्ज़न कॉलम दो tabs या दो लोगों से समवर्ती संपादन पकड़ता है। एक [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/) केवल तब उपयोग करें जब टकराव बार-बार और महँगे हों।
- **reaper के लिए इंडेक्स करें।** `(status, updated_at)` पर एक इंडेक्स सफ़ाई को सस्ता रखता है।
- **दुर्लभ संसाधनों को अनिश्चित काल तक आरक्षित न करें।** अगर एक मसौदा स्टॉक या एक समय slot रखता है, तो उस रोक को उसकी अपनी छोटी समाप्ति दें।
- **जहाँ मदद मिले पैटर्न मिलाएँ।** छोटी प्रस्तुति स्टेट को क्लाइंट पर या सर्वर मेमोरी में, और केवल मूल्यवान मसौदे को डेटाबेस में रखना आम है।

## ज्ञात उपयोग

- ईमेल क्लाइंट और वेब मेल सर्विस जो संदेश मसौदों को सर्वर-पक्ष संग्रहीत करती हैं ताकि वे हर डिवाइस पर दिखें।
- WordPress जैसे सामग्री प्रबंधन सिस्टम, जो अप्रकाशित पोस्ट और संशोधनों को प्रकाशित पोस्ट वाली उसी टेबल में पंक्तियों के रूप में संग्रहीत करते हैं, एक status कॉलम से अलग।
- सहेजी गई कार्ट और अनुमोदन की प्रतीक्षा में requisitions वाले business-to-business ऑर्डरिंग और ख़रीद पोर्टल।
- Django का डेटाबेस session back end session डेटा को एक टेबल में संग्रहीत करता है, हालाँकि एक serialize किए blob के रूप में; यह इस पैटर्न और [सर्वर सेशन स्टेट](../सर्वर-सेशन-स्टेट/) के बीच बैठता है।

## संबंधित पैटर्न

- [सर्वर सेशन स्टेट](../सर्वर-सेशन-स्टेट/): session को सर्वर पर एक अपारदर्शी ऑब्जेक्ट के रूप में रखता है; इसे तब चुनें जब किसी और को डेटा क्वेरी करने की ज़रूरत न हो।
- [क्लाइंट सेशन स्टेट](../क्लाइंट-सेशन-स्टेट/): session को क्लाइंट पर रखता है; छोटी, निजी स्टेट के लिए सबसे सस्ता विकल्प।
- [ऑप्टिमिस्टिक ऑफ़लाइन लॉक](../ऑप्टिमिस्टिक-ऑफ़लाइन-लॉक/): अनुरोधों में एक ही मसौदे के परस्पर विरोधी संपादन पहचानता है।
- [पेसिमिस्टिक ऑफ़लाइन लॉक](../पेसिमिस्टिक-ऑफ़लाइन-लॉक/): एक संपादक को मसौदे का दावा करने देकर टकराव रोकता है।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): commit क़दम अक्सर एक के अंदर चलता है, एक मसौदे को परमाणु रूप से commit हुए रिकॉर्ड में बदलते हुए।
- [डेटा मैपर](../डेटा-मैपर/): session रिकॉर्ड को किसी भी दूसरे डोमेन ऑब्जेक्ट की तरह लोड और सहेजता है।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): उन क्वेरी के लिए एक स्वाभाविक घर जिन्हें लंबित को commit हुए से अलग करना है।
- [शेयर्ड-नथिंग आर्किटेक्चर](../शेयर्ड-नथिंग-आर्किटेक्चर/): वह stateless एप्लिकेशन परत जिसे यह पैटर्न सक्षम करता है, डेटाबेस साझा घटक के रूप में।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 6, “Session State”, और अध्याय 17, “Session State Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Database Session State”, *Patterns of Enterprise Application Architecture* का कैटलॉग। <https://martinfowler.com/eaaCatalog/databaseSessionState.html>
- Martin Fowler, “Server Session State”, *Patterns of Enterprise Application Architecture* का कैटलॉग। <https://martinfowler.com/eaaCatalog/serverSessionState.html>
- Martin Fowler, “Client Session State”, *Patterns of Enterprise Application Architecture* का कैटलॉग। <https://martinfowler.com/eaaCatalog/clientSessionState.html>
- OWASP, “Session Management Cheat Sheet”। <https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- Django दस्तावेज़ीकरण, “How to use sessions”। <https://docs.djangoproject.com/en/stable/topics/http/sessions/>
- Wikipedia, “Session (computer science)”। <https://en.wikipedia.org/wiki/Session_(computer_science)>
