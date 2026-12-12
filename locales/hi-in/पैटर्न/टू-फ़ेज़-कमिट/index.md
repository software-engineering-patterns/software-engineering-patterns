---
title: टू-फ़ेज़ कमिट
slug: टू-फ़ेज़-कमिट
category: distributed-systems
kind: pattern
summary: कई संसाधनों में फैले एक ट्रांज़ैक्शन को atomic बनाएँ, पहले हर प्रतिभागी से तैयार होने और वादा करने को कहकर, फिर सभी को केवल तभी commit करने को कहकर जब हर एक ने हाँ कहा।
aliases:
  - टू-फ़ेज़ कमिट
  - द्वि-चरणीय कमिट
  - Two-Phase Commit
  - 2PC
  - Atomic Commitment Protocol
tags:
  - distributed-systems
  - transactions
  - atomicity
  - consistency
related:
  - सागा
  - कम्पेन्सेटिंग-ट्रांज़ैक्शन
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - राइट-अहेड-लॉग
  - पैक्सोस
  - आइडेम्पोटेंसी-की
  - टाइमआउट
  - डिस्ट्रिब्यूटेड-लॉक
---
# टू-फ़ेज़ कमिट

## सारांश

Two-Phase Commit (2PC) कई स्वतंत्र संसाधनों, जैसे दो डेटाबेस या एक डेटाबेस और एक message broker, को एक ट्रांज़ैक्शन atomic रूप से commit करने देता है: या तो हर प्रतिभागी बदलाव लागू करता है या कोई नहीं। एक समन्वयक पहले हर प्रतिभागी से तैयार होने को कहता है, जिसका मतलब है बदलाव को टिकाऊ लेकिन अभी दृश्यमान नहीं बनाना और कहे जाने पर commit करने का वादा करना। केवल जब हर प्रतिभागी हाँ वोट देता है तब समन्वयक एक commit निर्णय रिकॉर्ड करता है और सबको समाप्त करने को कहता है।

## अन्य नाम

2PC, परमाणु प्रतिबद्धता protocol (atomic commitment protocol)। X/Open XA मानक इसके लिए सबसे व्यापक interface है, इसलिए कई डेवलपर इसे “XA transactions” के रूप में जानते हैं।

## उद्देश्य

कई प्रतिभागियों के पार [atomic commit](https://en.wikipedia.org/wiki/Atomic_commit) की गारंटी दें जो हर एक अपने डेटा को नियंत्रित करता है, ताकि किसी भी बिंदु पर एक विफलता सिस्टम को या तो पूरी तरह committed या पूरी तरह rolled back छोड़े, कभी आधा-आधा नहीं।

## समस्या

एक ऑर्डर सर्विस अपने orders डेटाबेस में एक ऑर्डर row लिखती है और एक अलग इन्वेंटरी डेटाबेस में स्टॉक घटाती है। दोनों होने चाहिए, या कोई नहीं। अगर सर्विस ऑर्डर commit करती है और फिर इन्वेंटरी अपडेट करने से पहले crash होती है, तो आपने ऐसा स्टॉक बेचा जो शायद आपके पास नहीं। अगर वह पहले इन्वेंटरी अपडेट करती है और फिर ऑर्डर insert विफल होता है, तो आपके पास भूतिया आरक्षण हैं जिन्हें कोई कभी ship नहीं करेगा।

हर डेटाबेस एक स्थानीय ट्रांज़ैक्शन देने में ख़ुश है। परेशानी दो commits के बीच का अंतराल है। आप दोनों को ठीक एक ही क्षण में commit नहीं कर सकते, और कोई भी प्रक्रिया, नेटवर्क link, या disk उस अंतराल में विफल हो सकती है। और कोशिश करना (दूसरे commit का पुनःप्रयास, एक सफ़ाई job जोड़ना) खिड़की संकरी करता है लेकिन बंद नहीं करता, और हर सफ़ाई job बग्स के लिए एक नई जगह है।

आप जो चाहते हैं वह हर प्रतिभागी को ऐसी स्थिति में लाने का एक तरीक़ा है जहाँ वह अभी भी किसी भी ओर जा सकता है लेकिन गारंटी दे चुका है कि वह commit करने में विफल नहीं होगा, और फिर एक अकेला, टिकाऊ निर्णय लेना जिसका सब पालन करें।

## संदर्भ और प्रभावी कारक

- **हर संसाधन अपनी atomicity लागू करता है।** एक डेटाबेस अपने बदलाव roll back कर सकता है, लेकिन दूसरे डेटाबेस की स्टेट के बारे में कुछ नहीं जानता।
- **कोई भी प्रतिभागी veto कर सकता है।** एक constraint उल्लंघन, एक deadlock, या एक भरी disk एक प्रतिभागी को commit करने में असमर्थ बना सकती है।
- **विफलताएँ चरणों के बीच होती हैं।** crashes और नेटवर्क विभाजन कुछ प्रतिभागियों के कार्य करने के बाद और दूसरों के करने से पहले हो सकते हैं।
- **locks महँगे हैं।** दूसरे सिस्टम की प्रतीक्षा करते हुए row locks रखना समवर्ती ट्रांज़ैक्शन रोकता है।
- **पुनर्प्राप्ति स्वचालित होनी चाहिए।** एक crash के बाद, एक प्रतिभागी को बिना इंसान के पता लगाने में सक्षम होना चाहिए कि क्या तय हुआ।
- **उपलब्धता सुसंगतता से प्रतिस्पर्धा करती है।** हर प्रतिभागी की प्रतीक्षा करने वाला protocol किसी एक के अपहुँच होने पर प्रगति करना बंद कर देता है।

## समाधान

एक **समन्वयक** (ट्रांज़ैक्शन प्रबंधक भी कहा जाता है) प्रस्तुत करें और commit को दो चरणों में बाँटें।

**चरण 1, तैयारी (मतदान)।** समन्वयक हर प्रतिभागी को `prepare` भेजता है। हर प्रतिभागी वह सारा काम करता है जो विफल हो सकता है: वह constraints जाँचता है, locks प्राप्त करता है, और बदलाव और एक “तैयार” रिकॉर्ड अपने [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) में लिखता है। अगर वह सफल होता है, तो वह हाँ वोट देता है, जो एक वादा है: अब से वह कहे जाने पर commit करेगा, एक crash के बाद भी। अगर कुछ भी विफल होता है, तो वह ना वोट देता है और roll back करता है।

**निर्णय।** अगर हर वोट हाँ है, तो समन्वयक इस ट्रांज़ैक्शन के लिए टिकाऊ रूप से “commit” log करता है। अगर कोई वोट ना है, या एक प्रतिभागी एक [टाइमआउट](../टाइमआउट/) के भीतर उत्तर नहीं देता, तो वह “abort” log करता है। यह रिकॉर्ड लिखना वह क्षण है जब ट्रांज़ैक्शन commit होता है; उससे पहले सब कुछ अभी भी पूर्ववत किया जा सकता है।

**चरण 2, commit या abort (पूर्णता)।** समन्वयक निर्णय हर प्रतिभागी को भेजता है और हर एक के स्वीकृति देने तक फिर से भेजता रहता है। प्रतिभागी अपने तैयार बदलाव लागू या त्यागते हैं, locks छोड़ते हैं, और स्वीकृति देते हैं। जब सभी स्वीकृति दे चुके हों, तो समन्वयक ट्रांज़ैक्शन भूल सकता है।

प्रतिभागी हैं:

- **समन्वयक**: protocol चलाता है, एक टिकाऊ निर्णय log रखता है, और एक crash के बाद निर्णयों को फिर से चलाता है।
- **प्रतिभागी (संसाधन प्रबंधक)**: डेटाबेस, brokers, या सर्विस जो एक वैश्विक ट्रांज़ैक्शन ID से पहचाने एक ट्रांज़ैक्शन को तैयार, commit, और abort कर सकते हैं।
- **ट्रांज़ैक्शन log**: तैयार स्थितियों (प्रतिभागियों पर) और निर्णयों (समन्वयक पर) के टिकाऊ रिकॉर्ड।
- **Application**: वैश्विक ट्रांज़ैक्शन शुरू करता है, हर प्रतिभागी के विरुद्ध काम करता है, और समन्वयक से commit करने को कहता है।

कमज़ोर स्थान एक प्रतिभागी के हाँ वोट देने के बाद और निर्णय सुनने से पहले की खिड़की है। उस खिड़की में वह **संदेह में** है: वह अपने आप commit नहीं कर सकता (किसी और ने ना वोट दिया हो सकता है) और अपने आप abort नहीं कर सकता (समन्वयक पहले ही commit log कर चुका हो सकता है)। अगर समन्वयक बंद है, तो प्रतिभागी को अपने locks रखते हुए प्रतीक्षा करनी होगी। इसीलिए 2PC को एक [blocking](https://en.wikipedia.org/wiki/Blocking_(computing)) protocol कहा जाता है।

## संरचना

```mermaid
sequenceDiagram
    participant App as Order service
    participant C as Coordinator
    participant O as Orders DB
    participant I as Inventory DB
    App->>C: commit(tx-81)
    C->>O: prepare(tx-81)
    C->>I: prepare(tx-81)
    O-->>C: yes (prepared, locks held)
    I-->>C: yes (prepared, locks held)
    Note over C: durably log COMMIT tx-81
    C->>O: commit(tx-81)
    C->>I: commit(tx-81)
    O-->>C: ack
    I-->>C: ack
    Note over C: forget tx-81
```

application हर प्रतिभागी के स्थानीय ट्रांज़ैक्शन के अंदर अपने writes पहले ही कर चुका है, `tx-81` से टैग किए। चरण 1 उन स्थानीय ट्रांज़ैक्शन में से हर एक को एक टिकाऊ, तैयार स्थिति में बदलता है। समन्वयक का log write commit बिंदु है। चरण 2 बस एक ऐसे निर्णय की डिलीवरी है जो अब बदल नहीं सकता, यही कारण है कि सफल होने तक उसका पुनःप्रयास किया जाता है।

## उदाहरण

वास्तविक सिस्टम आमतौर पर एक डेटाबेस driver या ट्रांज़ैक्शन प्रबंधक में XA समर्थन पर निर्भर करते हैं। नीचे का उदाहरण protocol स्वयं दिखाता है, जो तब मदद करता है जब आप ऐसे प्रतिभागी एकीकृत करते हैं जो केवल prepare, commit, और abort ऑपरेशन उजागर करते हैं, उदाहरण के लिए `PREPARE TRANSACTION` उपयोग करने वाले दो PostgreSQL डेटाबेस।

```typescript
type TxId = string;
type Decision = "commit" | "abort";

interface Participant {
  readonly name: string;
  prepare(txId: TxId): Promise<boolean>; // true = vote yes, durably prepared
  commit(txId: TxId): Promise<void>;     // must be idempotent
  abort(txId: TxId): Promise<void>;      // must be idempotent
}

interface DecisionLog {
  record(txId: TxId, decision: Decision, participants: string[]): Promise<void>;
  markDone(txId: TxId): Promise<void>;
  pending(): Promise<{ txId: TxId; decision: Decision; participants: string[] }[]>;
}

const withTimeout = <T>(work: Promise<T>, ms: number): Promise<T> =>
  Promise.race([
    work,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms)),
  ]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class TwoPhaseCoordinator {
  constructor(
    private readonly participants: ReadonlyMap<string, Participant>,
    private readonly log: DecisionLog,
    private readonly prepareTimeoutMs = 5_000,
  ) {}

  async commit(txId: TxId, names: string[]): Promise<Decision> {
    const votes = await Promise.allSettled(
      names.map((n) => withTimeout(this.participant(n).prepare(txId), this.prepareTimeoutMs)),
    );
    const allYes = votes.every((v) => v.status === "fulfilled" && v.value);
    const decision: Decision = allYes ? "commit" : "abort";

    // The commit point: once this write is durable, the outcome is fixed.
    await this.log.record(txId, decision, names);
    await this.complete(txId, decision, names);
    return decision;
  }

  // Run on startup: finish every transaction that was decided but not fully delivered.
  async recover(): Promise<void> {
    for (const { txId, decision, participants } of await this.log.pending()) {
      await this.complete(txId, decision, participants);
    }
  }

  private async complete(txId: TxId, decision: Decision, names: string[]): Promise<void> {
    await Promise.all(names.map((n) => this.deliver(this.participant(n), txId, decision)));
    await this.log.markDone(txId);
  }

  private async deliver(p: Participant, txId: TxId, decision: Decision): Promise<void> {
    for (let attempt = 0; ; attempt++) {
      try {
        await (decision === "commit" ? p.commit(txId) : p.abort(txId));
        return;
      } catch (error) {
        // Phase 2 cannot give up: the decision is final. Back off and try again.
        console.warn(`${decision} ${txId} on ${p.name} failed (attempt ${attempt + 1})`, error);
        await sleep(Math.min(30_000, 200 * 2 ** attempt));
      }
    }
  }

  private participant(name: string): Participant {
    const p = this.participants.get(name);
    if (!p) throw new Error(`unknown participant ${name}`);
    return p;
  }
}
```

PostgreSQL-समर्थित एक प्रतिभागी सीधे protocol पर map होता है। application पहले `BEGIN` के अंदर एक समर्पित connection पर अपने writes करता है, फिर समन्वयक बाक़ी चलाता है:

```typescript
interface SqlConnection { query(sql: string, params?: unknown[]): Promise<{ rowCount: number }> }

class PostgresParticipant implements Participant {
  constructor(readonly name: string, private readonly db: SqlConnection) {}

  async prepare(txId: TxId): Promise<boolean> {
    try {
      await this.db.query(`PREPARE TRANSACTION '${txId}'`); // txId is generated by us, never user input
      return true;
    } catch {
      return false; // PostgreSQL has already rolled the transaction back
    }
  }

  async commit(txId: TxId): Promise<void> {
    await this.ignoreMissing(`COMMIT PREPARED '${txId}'`);
  }

  async abort(txId: TxId): Promise<void> {
    await this.ignoreMissing(`ROLLBACK PREPARED '${txId}'`);
  }

  // A retried commit after a lost ack finds nothing to do; treat that as success.
  private async ignoreMissing(sql: string): Promise<void> {
    try {
      await this.db.query(sql);
    } catch (error) {
      if ((error as { code?: string }).code !== "42704") throw error; // undefined_object
    }
  }
}

// Usage inside the order service
async function placeOrder(orderId: string, sku: string, qty: number, orders: SqlConnection, inventory: SqlConnection) {
  const txId = `order-${orderId}`;
  await orders.query("BEGIN");
  await inventory.query("BEGIN");
  try {
    await orders.query("INSERT INTO orders (id, sku, qty) VALUES ($1, $2, $3)", [orderId, sku, qty]);
    const { rowCount } = await inventory.query(
      "UPDATE stock SET on_hand = on_hand - $2 WHERE sku = $1 AND on_hand >= $2", [sku, qty]);
    if (rowCount === 0) throw new Error("insufficient stock");
  } catch (error) {
    await Promise.all([orders.query("ROLLBACK"), inventory.query("ROLLBACK")]);
    throw error;
  }
  return coordinator.commit(txId, ["orders", "inventory"]);
}

declare const coordinator: TwoPhaseCoordinator;
```

दो विवरण शुद्धता ढोते हैं। समन्वयक चरण 2 भेजने से पहले अपना निर्णय लिखता है और startup पर लंबित निर्णय फिर से चलाता है, इसलिए एक समन्वयक crash प्रतिभागियों को विरोधी परिणामों के साथ नहीं छोड़ सकता। और commit और abort [idempotent](https://en.wikipedia.org/wiki/Idempotence) हैं, इसलिए एक खोई स्वीकृति के बाद एक निर्णय फिर से पहुँचाना सुरक्षित है।

## कब उपयोग करें

- एक अकेले बिज़नेस ऑपरेशन को कई ट्रांज़ैक्शनल संसाधनों को atomic रूप से अपडेट करना होगा, और दूसरों को दिखने वाली एक मध्यवर्ती स्थिति अस्वीकार्य है।
- सभी प्रतिभागी आपके नियंत्रण में हैं, एक विश्वसनीय नेटवर्क पर पास-पास बैठे हैं, और prepare, commit, और abort का समर्थन करते हैं (XA डेटाबेस, PostgreSQL prepared transactions, ट्रांज़ैक्शनल brokers)।
- ट्रांज़ैक्शन छोटे हैं, इसलिए दो round trips के पार locks रखना सहनीय है।
- आप एक वितरित डेटाबेस के आंतरिक हिस्से बना रहे हैं, जहाँ हर shard स्वयं एक दोष-सहिष्णु प्रतिकृत समूह है और समन्वयक की स्टेट भी प्रतिकृत है।

## कब उपयोग न करें

- प्रतिभागी अलग टीमों के स्वामित्व वाली स्वतंत्र सर्विस, या तृतीय-पक्ष APIs हैं। वे शायद ही कभी prepare का समर्थन करते हैं, और उनकी उपलब्धता जोड़ना एक बुरा सौदा है। [कम्पेन्सेटिंग ट्रांज़ैक्शन](../कम्पेन्सेटिंग-ट्रांज़ैक्शन/) चरणों के साथ एक [सागा](../सागा/) उपयोग करें।
- आपको केवल एक डेटाबेस अपडेट करना और एक इवेंट publish करना है। एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) आपको एक स्थानीय ट्रांज़ैक्शन से atomicity देता है।
- ट्रांज़ैक्शन लंबे चलते हैं (मिनट, मानव स्वीकृति)। इतनी देर locks रखना सिस्टम जमा देता है।
- तत्काल सुसंगतता से अधिक उच्च उपलब्धता मायने रखती है। एक अपहुँच प्रतिभागी हर उस ट्रांज़ैक्शन को रोकता है जिसका वह हिस्सा है।
- आपको nodes को विफलताओं के बावजूद एक मान पर सहमत करना है, एक बदलाव को सर्वसम्मति से स्वीकार करने के बजाय। वह सहमति है, [पैक्सोस](../पैक्सोस/) का काम।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| स्वतंत्र संसाधनों के पार मज़बूत atomicity | Blocking: संदेह में प्रतिभागी समन्वयक के लौटने तक locks रखते हैं |
| application कोड साधारण ट्रांज़ैक्शन जैसा दिखता है | प्रति commit कम से कम दो round trips और कई बलपूर्वक log writes |
| अच्छी तरह मानकीकृत (XA) और परिपक्व डेटाबेस द्वारा समर्थित | throughput सबसे धीमे प्रतिभागी से सीमित |
| टिकाऊ logs से स्पष्ट पुनर्प्राप्ति अर्थ | उपलब्धता हर प्रतिभागी की उपलब्धता का गुणनफल है |
| लिखने या टेस्ट करने को कोई क्षतिपूर्ति लॉजिक नहीं | ऑपरेटरों के heuristic निर्णय atomicity तोड़ सकते हैं |

केंद्रीय तनाव atomicity और उपलब्धता के बीच है। 2PC हर प्रतिभागी को हर दूसरे पर और समन्वयक पर प्रतीक्षा करवाकर आपको सब-या-कुछ-नहीं परिणाम देता है। एक डेटा केंद्र और एक टीम के डेटाबेस के भीतर, यह अक्सर एक अच्छा सौदा है। सर्विस, संगठनों, या क्षेत्रों के पार, जुड़ाव और blocking आमतौर पर सुसंगतता के मूल्य से अधिक ख़र्च करते हैं, और अस्थायी असंगति स्वीकार करने वाले पैटर्न, जैसे sagas और outboxes, जीतते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **भेजने से पहले log करें।** समन्वयक का निर्णय किसी भी प्रतिभागी के सुनने से पहले टिकाऊ होना चाहिए। प्रतिभागियों को हाँ वोट देने से पहले टिकाऊ रूप से “तैयार” रिकॉर्ड करना होगा।
- **चरण 2 को idempotent और अथक बनाएँ।** निर्णयों का स्वीकृति तक पुनःप्रयास किया जाता है; प्रतिभागियों को एक दोहराए commit या abort को no-op मानना होगा। एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) शैली ट्रांज़ैक्शन ID इसे स्वाभाविक बनाती है।
- **अनुमानित abort।** अगर समन्वयक के पास एक ट्रांज़ैक्शन का कोई रिकॉर्ड नहीं, तो उत्तर abort है। R* सिस्टम का यह अनुकूलन समन्वयक को aborts log करना छोड़ने देता है।
- **अनाथ तैयार ट्रांज़ैक्शन पर नज़र रखें।** एक तैयार ट्रांज़ैक्शन जिसका समन्वयक ग़ायब हो गया हमेशा के लिए locks रखता है। उनकी निगरानी करें (PostgreSQL उन्हें `pg_prepared_xacts` में सूचीबद्ध करता है) और एक runbook रखें।
- **heuristic परिणामों से बचें।** कुछ ट्रांज़ैक्शन प्रबंधक एक ऑपरेटर को एक संदेह में ट्रांज़ैक्शन को बलपूर्वक commit या abort करने देते हैं। अनुमान ग़लत होने पर यह atomicity तोड़ता है; इसे केवल समन्वयक के log के पूर्ण ज्ञान के साथ उपयोग करें।
- **समन्वयक को दोष-सहिष्णु बनाएँ।** समन्वयक blocking का अकेला बिंदु है। वितरित डेटाबेस सहमति से उसकी स्टेट की प्रतिकृति बनाते हैं; Gray और Lamport का Paxos Commit blocking खिड़की पूरी तरह हटाता है।
- **three-phase commit व्यवहार में सुधार नहीं।** [Three-phase commit](https://en.wikipedia.org/wiki/Three-phase_commit_protocol) केवल उन धारणाओं (सीमित विलंब, कोई विभाजन नहीं) के तहत blocking से बचता है जिनका वास्तविक नेटवर्क उल्लंघन करते हैं।

## ज्ञात उपयोग

- X/Open XA विनिर्देश, Java के JTA ट्रांज़ैक्शन प्रबंधकों और Microsoft Distributed Transaction Coordinator (MSDTC) द्वारा लागू।
- पोस्टग्रेएसक्यूएल `PREPARE TRANSACTION`, `COMMIT PREPARED`, और `ROLLBACK PREPARED` के ज़रिए प्रतिभागी ऑपरेशन सीधे उजागर करता है; माईएसक्यूएल `XA` statements देता है।
- गूगल स्पैनर shards में फैले ट्रांज़ैक्शन के लिए Paxos-प्रतिकृत समूहों के पार two-phase commit चलाता है।
- अपाचे काफ़्का के transactions partitions के पार writes को atomic बनाने के लिए एक द्वि-चरणीय योजना में एक ट्रांज़ैक्शन समन्वयक और commit markers उपयोग करते हैं।
- कॉकरोचडीबी Raft-प्रतिकृत ranges के ऊपर एक two-phase commit रूप (parallel commits) उपयोग करता है।

## संबंधित पैटर्न

- [सागा](../सागा/): एक लंबे ट्रांज़ैक्शन को क्षतिपूर्तियों वाले स्थानीय चरणों में बाँटता है; blocking से बचने के लिए अलगाव और atomicity छोड़ता है।
- [कम्पेन्सेटिंग ट्रांज़ैक्शन](../कम्पेन्सेटिंग-ट्रांज़ैक्शन/): वह पूर्ववत चरण जो एक saga 2PC के rollback के बजाय चलाता है।
- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): संदेश को उसी स्थानीय ट्रांज़ैक्शन में लिखकर एक डेटाबेस और एक broker के बीच 2PC से बचता है।
- [राइट-अहेड लॉग](../राइट-अहेड-लॉग/): कैसे प्रतिभागी और समन्वयक तैयार स्थितियों और निर्णयों को टिकाऊ बनाते हैं।
- [पैक्सोस](../पैक्सोस/): सहमति अल्पमत विफलताएँ सहती है; 2PC को सर्वसम्मति चाहिए। वे Paxos Commit और Spanner में जुड़ते हैं।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): पुनःप्रयास किए चरण 2 संदेशों को सुरक्षित बनाता है।
- [टाइमआउट](../टाइमआउट/): चरण 1 में एक मौन प्रतिभागी को एक abort वोट में बदलता है।
- [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/): तैयार प्रतिभागी प्रभावी रूप से एक दूरस्थ समन्वयक की ओर से locks रखते हैं, समान जीवंतता जोखिमों के साथ।

## संदर्भ और आगे पढ़ने के लिए

- Jim Gray, “Notes on Data Base Operating Systems”, *Operating Systems: An Advanced Course* में, Lecture Notes in Computer Science 60, Springer, 1978। two-phase commit का क्लासिक वर्णन। <https://doi.org/10.1007/3-540-08755-9_9>
- Jim Gray और Andreas Reuter, *Transaction Processing: Concepts and Techniques*, Morgan Kaufmann, 1992।
- Jim Gray और Leslie Lamport, “Consensus on Transaction Commit”, *ACM Transactions on Database Systems*, 2006। <https://doi.org/10.1145/1132863.1132867>
- C. Mohan, Bruce Lindsay, और Ron Obermarck, “Transaction Management in the R* Distributed Database Management System”, *ACM Transactions on Database Systems*, 1986। presumed abort और presumed commit प्रस्तुत करता है। <https://doi.org/10.1145/7239.7266>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। Two-Phase Commit पैटर्न शामिल है। <https://martinfowler.com/articles/patterns-of-distributed-systems/two-phase-commit.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 9, “Consistency and Consensus”। <https://dataintensive.net/>
- PostgreSQL दस्तावेज़ीकरण, “PREPARE TRANSACTION”। <https://www.postgresql.org/docs/current/sql-prepare-transaction.html>
- Chris Richardson, “Pattern: Saga”, microservices.io। <https://microservices.io/patterns/data/saga.html>
- Wikipedia, “Two-phase commit protocol”। <https://en.wikipedia.org/wiki/Two-phase_commit_protocol>
