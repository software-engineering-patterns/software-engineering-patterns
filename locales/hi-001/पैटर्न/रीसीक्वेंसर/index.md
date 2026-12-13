---
title: रीसीक्वेंसर
slug: रीसीक्वेंसर
category: enterprise-integration
kind: pattern
summary: क्रम से बाहर आने वाले संदेशों को buffer करें और उन्हें उनके सही क्रम में जारी करें।
aliases:
  - रीसीक्वेंसर
  - पुनःक्रमक
  - Resequencer
  - Reorder Buffer
tags:
  - messaging
  - ordering
  - integration
  - stateful
related:
  - मैसेज-सीक्वेंस
  - एग्रीगेटर
  - कोरिलेशन-आइडेंटिफ़ायर
  - सीक्वेंशियल-कॉन्वॉय
  - प्रतिस्पर्धी-कंज़्यूमर
  - स्प्लिटर
  - बैकप्रेशर
  - आइडेम्पोटेंट-रिसीवर
---
# रीसीक्वेंसर

## सारांश

एक Resequencer एक ऐसे चैनल पर बैठता है जहाँ संदेश क्रम से बाहर आ सकते हैं, जल्दी आने वालों को एक buffer में रखता है, और संदेशों को सख़्ती से क्रम में आगे भेजता है। यह इस पर निर्भर है कि हर संदेश एक sequence number ढोए, ताकि वह बता सके कि अगला कौन सा संदेश आना चाहिए और क्या कुछ लापता है। यह स्वयं संदेशों के बारे में कुछ नहीं बदलता; यह केवल बदलता है कि वे कब पहुँचाए जाते हैं।

## अन्य नाम

पुनःक्रम buffer (reorder buffer)। Apache Camel दो मुख्य रूपों को batch resequencing और stream resequencing कहता है। वही तंत्र [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol) के अंदर रहता है, जो application को bytes सौंपने से पहले segments को फिर से क्रमबद्ध करता है।

## उद्देश्य

समानांतर प्रसंस्करण, कई डिलीवरी पथों, या पुनःप्रयासों द्वारा फेंटे जाने के बाद संबंधित संदेशों की एक stream में एक ज्ञात क्रम बहाल करें, ताकि क्रम-संवेदनशील उपभोक्ता उन्हें उस क्रम में देखें जो निर्माता का इरादा था।

## समस्या

एक भुगतान प्रदाता आपको webhooks के ज़रिए खाता इवेंट भेजता है: `funds.deposited`, `funds.reserved`, `funds.captured`, `funds.released`। हर इवेंट खाता ID और एक खाता-दायरे वाला sequence number ढोता है। आपके balance projection को उन्हें क्रम में लागू करना होगा, क्योंकि “reserved” से पहले “captured” लागू करना उपलब्ध balance को संक्षेप में ऋणात्मक बनाता है और एक धोखाधड़ी alert चलाता है।

लेकिन webhooks अलग HTTP कनेक्शनों पर भेजने वालों के एक बेड़े द्वारा पहुँचाए जाते हैं, विफलता पर पुनःप्रयास होते हैं, और आपकी तरफ़ एक load balancer के पीछे कई इंस्टेंस द्वारा संसाधित होते हैं। इवेंट 42 इवेंट 41 से पहले आ सकता है। इवेंट 40 पुनःप्रयास होकर 43 के बाद फिर से आ सकता है। नेटवर्क में कुछ भी क्रम की गारंटी नहीं देता, और आपने throughput के लिए जानबूझकर समानांतरता जोड़ी।

वही समस्या एक [स्प्लिटर](../स्प्लिटर/) और [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के एक pool के बाद दिखती है: आइटम उस क्रम में ख़त्म होते हैं जिसमें workers ने उन्हें संसाधित किया, और उन्हें दस्तावेज़ क्रम में अपेक्षित करने वाला एक downstream सिस्टम अराजकता देखता है। सामान्य रूप से, यह [out-of-order delivery](https://en.wikipedia.org/wiki/Out-of-order_delivery) है, और जब भी आप एक अकेले pipe को कई समानांतर वालों से बदलते हैं, आप इसे आमंत्रित करते हैं।

## संदर्भ और प्रभावी कारक

- **समानांतरता और क्रम विपरीत दिशाओं में खींचते हैं।** competing consumers, कई partitions, और पुनःप्रयास throughput बढ़ाते हैं और क्रम तोड़ते हैं।
- **कुछ उपभोक्ताओं को सच में क्रम चाहिए।** balance projections, state machines, और append-only logs अक्सर फिर से क्रमबद्धता सहन नहीं कर सकते।
- **संदेश लापता हो सकते हैं या बहुत देर से आ सकते हैं।** अगर संदेश 41 कभी नहीं आता, तो हमेशा उसकी प्रतीक्षा हर बाद के संदेश को रोकती है: क्लासिक [head-of-line blocking](https://en.wikipedia.org/wiki/Head-of-line_blocking)।
- **Buffers सीमित हैं।** अगर अंतराल बना रहता है जबकि निर्माता भेजता रहता है, तो buffer तब तक बढ़ता है जब तक memory ख़त्म न हो जाए।
- **क्रम आमतौर पर प्रति key चाहिए, वैश्विक रूप से नहीं।** खाता A के इवेंट क्रमबद्ध होने चाहिए; खाता A और खाता B को एक-दूसरे के सापेक्ष क्रमबद्ध होने की ज़रूरत नहीं।
- **डुप्लिकेट होते हैं।** एक पुनःप्रयास संदेश जिसका sequence number पहले से जारी हो चुका है, फिर से जारी नहीं होना चाहिए।

## समाधान

क्रम-संवेदनशील उपभोक्ता के सामने एक Resequencer डालें। हर क्रम key (उदाहरण के लिए, एक खाता ID) के लिए, यह अगला अपेक्षित sequence number और जल्दी आए संदेशों का एक buffer रखता है। हर आने वाले संदेश के लिए, यह:

1. **डुप्लिकेट और बासी संदेश गिराता है**: अगले अपेक्षित से कम sequence number वाला कुछ भी, या पहले से buffered।
2. **Buffer करता है** संदेश को अगर वह अगले अपेक्षित नंबर से आगे है।
3. **जारी करता है** संदेश को अगर वह ठीक अगला अपेक्षित है, फिर buffer से तब तक जारी करता रहता है जब तक अगले नंबर मौजूद हों।
4. **अंतराल संभालता है** एक नीति से: अगर सबसे पुराने buffered संदेश ने एक gap timeout से अधिक प्रतीक्षा की है, तो या तो लापता नंबर छोड़कर जारी रखें, या रुकें और एक alarm उठाएँ, इस पर निर्भर कि छोड़ा गया संदेश कितना हानिकारक है।
5. **स्वयं की रक्षा करता है** buffer को सीमित करके और भरने पर पीछे धकेलकर (स्वीकृति अस्वीकार या विलंबित करके)।

प्रतिभागी हैं:

- **निर्माता**: प्रति key अंतराल-रहित, एकरस रूप से बढ़ते sequence numbers देता है। इसके बिना, पैटर्न काम नहीं कर सकता।
- **अक्रमित चैनल**: कुछ भी जो फिर से क्रमबद्ध कर सके, समानांतर workers और पुनःप्रयासों सहित।
- **Resequencer**: प्रति-key स्टेट रखता है (अगला अपेक्षित नंबर, buffer, सबसे पुराना प्रतीक्षा समय)।
- **क्रमित आउटपुट चैनल** और **क्रम-संवेदनशील उपभोक्ता**।

दो मुख्य शैलियाँ हैं। एक **batch resequencer** संबंधित संदेशों का एक समूह इकट्ठा करता है (उदाहरण के लिए, एक विभाजित ऑर्डर के सभी भाग) और जारी करने से पहले उन्हें sort करता है; यह एक [एग्रीगेटर](../एग्रीगेटर/) के क़रीब है जो भागों को जोड़ने के बजाय निकालता है। एक **stream resequencer** अगला नंबर आते ही लगातार जारी करता है, जो खाता इवेंट जैसे असीमित प्रवाहों के लिए उपयुक्त है। नीचे का उदाहरण एक stream resequencer है।

## संरचना

```mermaid
sequenceDiagram
    participant P as Webhook handlers
    participant R as Resequencer (account 7)
    participant C as Balance projection
    Note over R: next expected = 40
    P->>R: event 41
    Note over R: buffer {41}
    P->>R: event 43
    Note over R: buffer {41, 43}
    P->>R: event 40
    R->>C: event 40
    R->>C: event 41
    Note over R: next expected = 42, buffer {43}
    P->>R: event 42
    R->>C: event 42
    R->>C: event 43
    P->>R: event 40 (retry)
    Note over R: stale, dropped
```

इवेंट 41 और 43 इवेंट 40 से पहले आते हैं, इसलिए वे buffer में प्रतीक्षा करते हैं। जब 40 आता है तो वह 41 के साथ जारी होता है, जो पंक्ति में अगला है। इवेंट 43 तब तक buffered रहता है जब तक 42 नहीं आता। 40 का एक देर से पुनःप्रयास पहले से जारी के रूप में पहचाना जाता है और गिराया जाता है। अगर 42 कभी नहीं आया होता, तो gap timeout तय करता कि उसे छोड़ें या रुकें।

## उदाहरण

resequencer प्रति-key स्टेट रखता है और दो प्रवेश बिंदुओं से चलता है: हर संदेश के लिए `accept` और एक timer पर `checkGaps`। अंतराल नीति कॉन्फ़िगर करने योग्य है क्योंकि सही उत्तर domain से भिन्न है: एक balance projection के लिए, एक इवेंट छोड़ना रुकने से बुरा है, जबकि एक लाइव मूल्य feed के लिए, एक बासी tick छोड़ना ठीक है।

```typescript
export interface Sequenced<T> {
  key: string;
  sequence: number;
  body: T;
}

export type GapPolicy = "skip" | "halt";

export class ResequencerBufferFullError extends Error {
  constructor(public readonly key: string, public readonly size: number) {
    super(`resequencer buffer for ${key} is full (${size} messages)`);
    this.name = "ResequencerBufferFullError";
  }
}

interface KeyState<T> {
  next: number;
  buffer: Map<number, Sequenced<T>>;
  waitingSince?: number;
  halted: boolean;
}

export interface ResequencerOptions<T> {
  firstSequence: (key: string) => Promise<number>; // e.g. last applied + 1, from the consumer's store
  deliver: (message: Sequenced<T>) => Promise<void>;
  onGap: (key: string, missingFrom: number, missingTo: number, policy: GapPolicy) => void;
  gapTimeoutMs: number;
  maxBufferPerKey: number;
  gapPolicy: GapPolicy;
  now?: () => number;
}

export class Resequencer<T> {
  private readonly states = new Map<string, KeyState<T>>();
  private readonly now: () => number;

  constructor(private readonly options: ResequencerOptions<T>) {
    this.now = options.now ?? Date.now;
  }

  async accept(message: Sequenced<T>): Promise<"delivered" | "buffered" | "stale"> {
    const state = await this.stateFor(message.key);
    if (message.sequence < state.next || state.buffer.has(message.sequence)) return "stale";

    if (message.sequence === state.next && !state.halted) {
      await this.options.deliver(message);
      state.next++;
      await this.drain(message.key, state);
      return "delivered";
    }

    if (state.buffer.size >= this.options.maxBufferPerKey) {
      throw new ResequencerBufferFullError(message.key, state.buffer.size); // caller should not ack
    }
    state.buffer.set(message.sequence, message);
    state.waitingSince ??= this.now();
    return "buffered";
  }

  /** Call on a timer. Applies the gap policy to keys that have waited too long. */
  async checkGaps(): Promise<void> {
    const deadline = this.now() - this.options.gapTimeoutMs;
    for (const [key, state] of this.states) {
      if (state.halted || state.waitingSince === undefined || state.waitingSince > deadline) continue;
      const lowestBuffered = Math.min(...state.buffer.keys());
      this.options.onGap(key, state.next, lowestBuffered - 1, this.options.gapPolicy);
      if (this.options.gapPolicy === "halt") {
        state.halted = true; // an operator must resolve the gap; messages keep buffering until full
        continue;
      }
      state.next = lowestBuffered;
      await this.drain(key, state);
    }
  }

  private async drain(key: string, state: KeyState<T>): Promise<void> {
    let candidate = state.buffer.get(state.next);
    while (candidate) {
      await this.options.deliver(candidate);
      state.buffer.delete(state.next);
      state.next++;
      candidate = state.buffer.get(state.next);
    }
    state.waitingSince = state.buffer.size > 0 ? this.now() : undefined;
    if (state.buffer.size === 0) this.states.delete(key); // reload from the consumer next time
  }

  private async stateFor(key: string): Promise<KeyState<T>> {
    let state = this.states.get(key);
    if (!state) {
      state = { next: await this.options.firstSequence(key), buffer: new Map(), halted: false };
      this.states.set(key, state);
    }
    return state;
  }
}
```

खाता इवेंट के लिए उपयोग। projection प्रति खाता अंतिम लागू sequence संग्रहीत करता है, जो एक restart के बाद resequencer के प्रारंभिक बिंदु का भी काम करता है। webhook handler भेजने वाले को तभी स्वीकृति देता है जब इवेंट या तो पहुँचा दिया गया हो या सुरक्षित रूप से buffered हो।

```typescript
type AccountEvent =
  | { type: "funds.deposited"; amountCents: number }
  | { type: "funds.reserved"; amountCents: number; reservationId: string }
  | { type: "funds.captured"; reservationId: string }
  | { type: "funds.released"; reservationId: string };

declare const projection: {
  lastAppliedSequence(accountId: string): Promise<number>;
  apply(accountId: string, sequence: number, event: AccountEvent): Promise<void>;
};
declare function alertOnCall(summary: string): void;

const accountResequencer = new Resequencer<AccountEvent>({
  firstSequence: async (accountId) => (await projection.lastAppliedSequence(accountId)) + 1,
  deliver: (m) => projection.apply(m.key, m.sequence, m.body),
  onGap: (accountId, from, to, policy) =>
    alertOnCall(`account ${accountId}: events ${from}-${to} missing, policy ${policy}`),
  gapTimeoutMs: 60_000,
  maxBufferPerKey: 500,
  gapPolicy: "halt", // a skipped ledger event corrupts the balance, so stop instead
});

export async function handleWebhook(accountId: string, sequence: number, event: AccountEvent): Promise<number> {
  try {
    await accountResequencer.accept({ key: accountId, sequence, body: event });
    return 200;
  } catch (error) {
    if (error instanceof ResequencerBufferFullError) return 503; // sender retries later
    throw error;
  }
}

setInterval(() => void accountResequencer.checkGaps().catch(console.error), 10_000);
```

यह in-memory वर्ज़न मानता है कि एक दिए खाते के सभी इवेंट एक ही प्रक्रिया इंस्टेंस तक पहुँचते हैं, उदाहरण के लिए sticky routing या खाते से keyed एक partitioned queue के ज़रिए, और कि एक key के कॉल एक समय में एक संभाले जाते हैं। वरना एक ही इवेंट की दो समवर्ती कॉपियाँ दोनों “अगला अपेक्षित” जाँच पास कर सकती हैं जबकि पहली डिलीवरी अभी await कर रही हो; एक प्रति-key queue या एक partition उपभोक्ता आपको वह क्रमबद्धता मुफ़्त देता है। कई इंस्टेंस और कोई affinity न होने पर, आप प्रति-key स्टेट को एक साझा भंडार में ले जाएँगे और प्रति key lock करेंगे, जो पहले स्थान पर partitioned डिलीवरी को प्राथमिकता देने का एक अच्छा कारण है।

## कब उपयोग करें

- एक उपभोक्ता को निर्माता क्रम में संदेश चाहिए, और upstream कुछ (समानांतर workers, पुनःप्रयास, कई नेटवर्क पथ) उन्हें फिर से क्रमबद्ध करता है।
- संदेश प्रति क्रम key अंतराल-रहित sequence numbers ढोते हैं, या उन्हें दिए जा सकते हैं।
- आप throughput के लिए upstream समानांतर प्रसंस्करण रखना और केवल उस एक बिंदु पर क्रम बहाल करना चाहते हैं जिसे उसकी ज़रूरत है।
- एक [स्प्लिटर](../स्प्लिटर/) और समानांतर प्रसंस्करण के बाद, भागों को जुड़े बिना, एक downstream सिस्टम तक उनके मूल दस्तावेज़ क्रम में पहुँचना होगा।

## कब उपयोग न करें

- आपका broker आपके लिए प्रति key क्रम बनाए रख सकता है, partition keys, message sessions, या FIFO message groups के ज़रिए। application कोड में क्रम फिर से बनाने के बजाय उसे उपयोग करें, जैसे [सीक्वेंशियल कॉन्वॉय](../सीक्वेंशियल-कॉन्वॉय/) पैटर्न में।
- संदेशों के पास विश्वसनीय sequence numbers नहीं। अलग मशीनों के timestamps विकल्प नहीं; clocks भटकती हैं और बराबरी होती है।
- उपभोक्ता को इसके बजाय क्रम-असंवेदनशील बनाया जा सकता है, उदाहरण के लिए commutative ऑपरेशन, version जाँच, या एक version number पर “अंतिम लेखक जीतता है” उपयोग करके। वह आमतौर पर सस्ता और अधिक मज़बूत है।
- आपको संबंधित संदेशों को एक में जोड़ना है। वह एक [एग्रीगेटर](../एग्रीगेटर/) है।
- latency क्रम से अधिक मायने रखती है, और बासी संदेश बस गिराए जा सकते हैं। उपभोक्ता पर एक version जाँच पर्याप्त है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| upstream समानांतरता छोड़े बिना क्रम बहाल करता है | latency जोड़ता है: एक देर से संदेश उसके पीछे सब कुछ विलंबित करता है |
| downstream क्रम-संवेदनशील लॉजिक सरल रखता है | stateful, ऐसे buffers के साथ जिन्हें सीमाएँ और स्थायित्व चाहिए |
| लापता संदेशों का स्पष्ट रूप से पता लगाता है | अंतराल प्रबंधन बिना सुरक्षित डिफ़ॉल्ट वाला एक बिज़नेस निर्णय है |
| एक दुष्प्रभाव के रूप में डुप्लिकेट और बासी पुनःप्रयास गिराता है | निर्माता से अंतराल-रहित sequence numbers चाहिए |
| प्रति key काम करता है, इसलिए असंबंधित streams एक-दूसरे को नहीं रोकतीं | scale out करने को key affinity या साझा, locked स्टेट चाहिए |

केंद्रीय तनाव क्रम और जीवंतता के बीच है। एक सख़्त resequencer कभी क्रम से बाहर नहीं पहुँचाता, लेकिन एक अकेला खोया संदेश उसकी key को हमेशा के लिए रोक देता है। एक उदार वाला अंतराल छोड़कर बहता रहता है, कभी-कभी एक अधूरा इतिहास पहुँचाने की क़ीमत पर। अधिकांश सिस्टम को दोनों चाहिए, प्रति stream चुने: वित्तीय ledgers के लिए रुकें और alert करें, telemetry के लिए छोड़ें और लॉग करें। आप जो भी चुनें, अंतरालों को metrics और alerts के रूप में दृश्यमान बनाएँ, क्योंकि एक मूक रुकावट बिल्कुल एक शांत दिन जैसी दिखती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **sequence numbers निर्माता से आते हैं।** उन्हें वहाँ दिया जाना चाहिए जहाँ सच्चा क्रम ज्ञात है, आमतौर पर सत्य के सोर्स पर, प्रति key, बिना अंतराल के। अगर निर्माता अंतराल-रहित नंबरों की गारंटी नहीं दे सकता, तो अंतराल पहचान अनुमान बन जाती है।
- **अगला अपेक्षित नंबर उपभोक्ता की स्टेट के साथ स्थायी रखें।** इसे projection के बगल में, लागू इवेंट के साथ एक ही transaction में संग्रहीत करना restarts को सुरक्षित और resequencer की अपनी स्टेट को पुनर्निर्माण योग्य बनाता है।
- **buffer सीमित करें और पीछे धकेलें।** जब एक key का buffer भरता है, तो नए संदेशों की स्वीकृति बंद करें ताकि broker या भेजने वाला उन्हें रखे। Hohpe और Woolf इसी कारण से स्वीकृतियों के ज़रिए निर्माता को throttle करने का सुझाव देते हैं; [बैकप्रेशर](../बैकप्रेशर/) देखें।
- **क्रम key सावधानी से चुनें।** बहुत मोटी (एक अकेला वैश्विक sequence) सब कुछ क्रमबद्ध करती है; बहुत बारीक वह क्रम खोती है जो आपको चाहिए था।
- **जहाँ उपलब्ध हो infrastructure क्रम को प्राथमिकता दें।** Kafka एक partition के भीतर क्रम बनाए रखता है, Azure Service Bus sessions और Amazon SQS FIFO message groups प्रति समूह क्रम बनाए रखते हैं। एक resequencer तब का विकल्प है जब निर्माता और उपभोक्ता के बीच का पथ क्रम बनाए नहीं रख सकता।
- **बुरे मामले टेस्ट करें।** क्रम से बाहर, डुप्लिकेट, अंतराल फिर देर से आगमन, buffer भरा, अंतराल के बीच restart। एक inject करने योग्य clock gap timeouts को sleep किए बिना टेस्ट योग्य बनाती है।

## ज्ञात उपयोग

- अपाचे कैमल का `resequence` processor कॉन्फ़िगर करने योग्य timeouts और क्षमता के साथ batch और stream resequencing देता है।
- स्प्रिंग इंटीग्रेशन एक resequencer देता है जो उसके splitters द्वारा सेट sequence-number header उपयोग करता है, आंशिक sequences जारी करने के विकल्प के साथ।
- टीसीपी हर byte को नंबर देता है और प्राप्त segments को application तक पहुँचाने से पहले फिर से क्रमबद्ध करता है, जैसा RFC 9293 में निर्दिष्ट है।
- एज़्योर सर्विस बस message sessions और अमेज़न SQS FIFO queues broker पर प्रति समूह क्रम बनाए रखती हैं, कई डिज़ाइन में एक resequencer की ज़रूरत हटाते हुए।

## संबंधित पैटर्न

- [मैसेज सीक्वेंस](../मैसेज-सीक्वेंस/): वह क्रम metadata परिभाषित करता है जिस पर एक resequencer निर्भर है।
- [एग्रीगेटर](../एग्रीगेटर/): यह भी सहसंबंधित और buffer करता है, लेकिन संदेशों को क्रम में जारी करने के बजाय एक में जोड़ता है।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): वह क्रम key या समूह पहचानता है जिससे एक संदेश संबंधित है।
- [सीक्वेंशियल कॉन्वॉय](../सीक्वेंशियल-कॉन्वॉय/): broker में प्रति समूह क्रम बनाए रखता है, अक्सर एक resequencer की ज़रूरत हटाते हुए।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): फिर से क्रमबद्धता का सामान्य सोर्स जिसे एक resequencer ठीक करता है।
- [स्प्लिटर](../स्प्लिटर/): वे स्थितियाँ लगाता है जिनसे एक batch resequencer sort करता है।
- [बैकप्रेशर](../बैकप्रेशर/): जो एक भरे resequencer buffer को upstream लागू करना होगा।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): वह डुप्लिकेट गिराना जो एक resequencer एक दुष्प्रभाव के रूप में करता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। “Resequencer” पैटर्न। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Resequencer”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Resequencer.html>
- Apache Camel दस्तावेज़ीकरण, “Resequence”। <https://camel.apache.org/components/latest/eips/resequence-eip.html>
- Spring Integration संदर्भ, “Resequencer”। <https://docs.spring.io/spring-integration/reference/resequencer.html>
- Microsoft, “Sequential Convoy pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Microsoft, “Message sessions”, Azure Service Bus दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/message-sessions>
- W. Eddy (संपादक), “Transmission Control Protocol (TCP)”, RFC 9293, IETF, 2022। <https://www.rfc-editor.org/rfc/rfc9293>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। अध्याय 9, “Consistency and Consensus”, क्रम गारंटी और total order broadcast पर चर्चा करता है।
