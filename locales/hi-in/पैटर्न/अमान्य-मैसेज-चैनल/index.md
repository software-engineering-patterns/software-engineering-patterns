---
title: अमान्य मैसेज चैनल
slug: अमान्य-मैसेज-चैनल
category: enterprise-integration
kind: pattern
summary: जब एक प्राप्तकर्ता को ऐसा संदेश मिलता है जिसका वह अर्थ नहीं निकाल सकता, तो वह उसे फेंकने या उस पर अटकने के बजाय ख़राब संदेशों के लिए एक समर्पित चैनल पर ले जाता है।
aliases:
  - इनवैलिड मैसेज चैनल
  - अमान्य संदेश चैनल
  - Invalid Message Channel
  - Invalid message queue
  - Parking lot for malformed messages
tags:
  - messaging
  - error-handling
  - validation
  - integration
related:
  - डेड-लेटर-चैनल
  - मैसेज-चैनल
  - डेटाटाइप-चैनल
  - मैसेज-फ़िल्टर
  - फ़ॉर्मेट-इंडिकेटर
  - आइडेम्पोटेंट-रिसीवर
  - मैसेज-स्टोर
  - इनपुट-वैलिडेशन
---
# अमान्य मैसेज चैनल

## सारांश

एक Invalid Message Channel वह चैनल है जिसका उपयोग प्राप्तकर्ता उन संदेशों को अलग रखने के लिए करते हैं जिनकी वे व्याख्या नहीं कर सकते: विकृत payloads, अज्ञात संदेश टाइप, या ऐसी सामग्री जो चैनल द्वारा वादा किए अनुबंध को तोड़ती है। संदेश को फेंकने या बार-बार उस पर crash होने के बजाय, प्राप्तकर्ता उसे, एक व्याख्या के साथ, ऐसी जगह आगे भेजता है जहाँ लोग और टूल उसका निरीक्षण कर सकें। चैनल स्वयं वैध ट्रैफ़िक के साथ जारी रहता है।

## अन्य नाम

अमान्य संदेश कतार (invalid message queue)। टीमें अक्सर इसे “parking lot” या “quarantine” queue कहती हैं। कई brokers दोनों उद्देश्यों के लिए एक अकेली dead-letter queue देकर इसे [डेड लेटर चैनल](../डेड-लेटर-चैनल/) से धुंधला कर देते हैं; नीचे का भेद फिर भी आपके दिमाग़ में और आपके metadata में रखने लायक़ है।

## उद्देश्य

एक प्राप्तकर्ता को उन संदेशों को अस्वीकार करने का एक सुरक्षित, स्पष्ट, देखने योग्य तरीक़ा दें जिनकी सामग्री वह संसाधित नहीं कर सकता, ताकि ख़राब डेटा न चुपचाप ग़ायब हो और न उसके पीछे अच्छे डेटा की stream को रोके।

## समस्या

एक इन्वेंटरी सर्विस की कल्पना करें जो `inventory.adjustments` नामक चैनल से स्टॉक समायोजन उपभोग करती है। गोदाम, returns सिस्टम, और एक रात्रिकालीन मिलान job सभी उस पर प्रकाशित करते हैं। हर संदेश को एक SKU, एक गोदाम कोड, एक integer मात्रा delta, और एक कारण वाला [JSON](https://en.wikipedia.org/wiki/JSON) होना चाहिए।

एक सुबह एक नया जुड़ा गोदाम मात्राओं को दशमलव वाली strings (`"3.0"`) के रूप में भेजने लगता है, और returns सिस्टम में एक बग बिना किसी SKU के संदेश भेजता है। इन्वेंटरी सर्विस को उनके साथ क्या करना चाहिए?

- **एक exception फेंकें और broker को फिर से पहुँचाने दें।** संदेश वापस आता है, फिर विफल होता है, और फिर वापस आता है। यह कभी सफल नहीं होगा, क्योंकि इसके बारे में कुछ नहीं बदलेगा। एक क्रमबद्ध queue पर यह अपने पीछे हर वैध समायोजन को रोकता है।
- **लॉग करें और स्वीकार करें।** queue चलती रहती है, लेकिन संदेश चला गया। “invalid payload” कहने वाली एक लॉग पंक्ति स्वयं payload का एक ख़राब विकल्प है, और जब तक एक स्टॉक गिनती ग़लत न हो तब तक किसी को पता नहीं चलेगा।
- **अनुमान लगाएँ।** `"3.0"` को `3` में बदलें, लापता SKU को किसी चीज़ पर डिफ़ॉल्ट करें। अब ख़राब डेटा चुपचाप रिकॉर्ड प्रणाली में फैलता है।

इनमें से कोई स्वीकार्य नहीं। प्राप्तकर्ता को एक चौथा विकल्प चाहिए: “यह संदेश ग़लत है, और यहाँ क्यों है; इसे कहीं रखो जहाँ मैं और भेजने वाले के मालिक इसे देख सकें।”

## संदर्भ और प्रभावी कारक

- **प्राप्तकर्ता भेजने वालों पर भरोसा नहीं कर सकते।** कई प्रकाशकों वाला एक चैनल अंततः कुछ ऐसा ढोएगा जो अनुबंध से मेल नहीं खाता, बग, वर्ज़न बहाव, या ग़लत कॉन्फ़िगरेशन के ज़रिए।
- **पुनःप्रयास ख़राब सामग्री ठीक नहीं करता।** पुनः डिलीवरी एक डेटाबेस timeout जैसे क्षणिक दोषों में मदद करती है। parsing में विफल होने वाला संदेश हमेशा parsing में विफल होगा।
- **सबूत मायने रखता है।** भेजने वाले को ठीक करने के लिए आपको उसके भेजे सटीक bytes, वह चैनल जिससे वह आया, और वह कारण जिससे उसे अस्वीकार किया गया, चाहिए।
- **वैध stream बहती रहनी चाहिए।** एक विकृत संदेश को हज़ारों अच्छों को नहीं रोकना चाहिए।
- **अस्वीकृति परिणामों वाला एक निर्णय है।** एक संदेश फेंकना जो वास्तव में वैध था (क्योंकि प्राप्तकर्ता में एक बग या एक पुराना स्कीमा था) डेटा खो देता है। उसे अलग रखना बाद में उसे फिर से चलाने का विकल्प रखता है।
- **हर विफलता का मतलब यह नहीं कि संदेश अमान्य है।** एक प्राप्तकर्ता को “मैं इसे समझ नहीं सकता” को “मैं इसे अभी संसाधित नहीं कर सकता” से अलग करना होगा।

## समाधान

अमान्य संदेशों के लिए एक समर्पित चैनल परिभाषित करें, और इनपुट सत्यापित करने वाले हर प्राप्तकर्ता से अस्वीकृतियाँ वहाँ route करवाएँ। जब एक संदेश parsing, स्कीमा सत्यापन ([data validation](https://en.wikipedia.org/wiki/Data_validation) देखें), या एक अर्थगत जाँच में विफल होता है जिसे कोई भी पुनःप्रयास ठीक नहीं कर सकता, तो प्राप्तकर्ता उसे निदान headers से समृद्ध करके अमान्य संदेश चैनल पर प्रकाशित करता है, और फिर मूल को स्वीकार करता है ताकि वह सोर्स चैनल छोड़ दे।

प्रतिभागी हैं:

- **सोर्स चैनल**: वह सामान्य चैनल जिसका प्राप्तकर्ता उपभोग करता है, जैसे `inventory.adjustments`।
- **प्राप्तकर्ता**: वह उपभोक्ता जो हर संदेश को संभालने से पहले parse और सत्यापित करता है।
- **सत्यापक**: वह कोड जो तय करता है कि एक संदेश वैध है या नहीं। इसे केवल एक boolean नहीं, एक कारण लौटाना चाहिए।
- **अमान्य संदेश चैनल**: `inventory.adjustments.invalid` जैसा एक चैनल जो अस्वीकृत संदेश रखता है। यह प्रति सोर्स चैनल या एक सिस्टम में साझा हो सकता है।
- **निदान metadata**: मूल चैनल, अस्वीकृति कारण, सत्यापन त्रुटियाँ, प्राप्तकर्ता नाम और वर्ज़न, टाइमस्टैम्प, और मूल संदेश आइडेंटिफ़ायर और body, byte दर byte संरक्षित।
- **निरीक्षक**: जो भी अमान्य चैनल पढ़ता है: एक alert, एक dashboard, एक सहायता टूल, या एक सुधार के बाद एक replay job।

Hohpe और Woolf मुख्य रेखा स्पष्ट रूप से खींचते हैं। [डेड लेटर चैनल](../डेड-लेटर-चैनल/) उन संदेशों के लिए है जिन्हें *messaging सिस्टम* पहुँचा नहीं सका: कोई route नहीं, समाप्त, बहुत अधिक डिलीवरी प्रयास। Invalid Message Channel उन संदेशों के लिए है जो ठीक पहुँचाए गए, लेकिन जिन्हें *प्राप्त करने वाले एप्लिकेशन* ने बकवास माना। पहला एक infrastructure चिंता है; दूसरा एक अनुबंध चिंता।

## संरचना

```mermaid
flowchart LR
    S1[Warehouse publisher] --> C[(inventory.adjustments)]
    S2[Returns publisher] --> C
    C --> R[Inventory receiver]
    R --> V{Valid?}
    V -- yes --> H[Apply adjustment]
    V -- no --> I[(inventory.adjustments.invalid)]
    I --> O[Alerts and inspection tool]
    O -. after fix .-> C
```

कई प्रकाशक सोर्स चैनल पर लिखते हैं। प्राप्तकर्ता हर संदेश सत्यापित करता है। वैध संदेश बिज़नेस handler पर जाते हैं। अमान्य वाले निदान headers के साथ अमान्य चैनल पर कॉपी होते हैं, और मूल स्वीकार होता है। एक ऑपरेटर या टूल अमान्य चैनल पर नज़र रखता है, भेजने वाले के मालिकों के साथ मुद्दा उठाता है, और, कारण ठीक होने पर, सुधारे गए संदेश सोर्स चैनल पर फिर से प्रकाशित कर सकता है।

## उदाहरण

नीचे का प्राप्तकर्ता स्टॉक समायोजन उपभोग करता है। यह एक छोटा सत्यापक उपयोग करता है जो समस्याओं की एक सूची लौटाता है, अमान्य सामग्री को क्षणिक विफलताओं से अलग करता है, और अस्वीकृतियों को उन्हें debug करने के लिए पर्याप्त context के साथ आगे भेजता है।

```typescript
interface IncomingMessage {
  id: string;
  channel: string;
  body: Uint8Array;
  headers: Record<string, string>;
}

interface Publisher {
  publish(channel: string, body: Uint8Array, headers: Record<string, string>): Promise<void>;
}

interface StockAdjustment {
  sku: string;
  warehouse: string;
  delta: number;
  reason: "receipt" | "sale" | "return" | "count-correction";
}

type Validation<T> = { ok: true; value: T } | { ok: false; errors: string[] };

const REASONS = new Set(["receipt", "sale", "return", "count-correction"]);

function parseAdjustment(body: Uint8Array): Validation<StockAdjustment> {
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    return { ok: false, errors: ["body is not valid UTF-8 JSON"] };
  }
  if (typeof data !== "object" || data === null) {
    return { ok: false, errors: ["body is not a JSON object"] };
  }
  const d = data as Record<string, unknown>;
  const errors: string[] = [];
  if (typeof d.sku !== "string" || !/^[A-Z0-9-]{4,32}$/.test(d.sku)) errors.push("sku missing or malformed");
  if (typeof d.warehouse !== "string" || d.warehouse.length !== 4) errors.push("warehouse must be a 4-character code");
  if (typeof d.delta !== "number" || !Number.isInteger(d.delta) || d.delta === 0) errors.push("delta must be a non-zero integer");
  if (typeof d.reason !== "string" || !REASONS.has(d.reason)) errors.push("reason is not a known value");
  return errors.length > 0
    ? { ok: false, errors }
    : { ok: true, value: d as unknown as StockAdjustment };
}

// Thrown by handlers for faults that may succeed later (database down, lock timeout).
export class TransientError extends Error {}

export class InvalidMessageRouter {
  constructor(
    private readonly publisher: Publisher,
    private readonly receiverName: string,
    private readonly receiverVersion: string,
  ) {}

  async reject(message: IncomingMessage, errors: string[]): Promise<void> {
    await this.publisher.publish(`${message.channel}.invalid`, message.body, {
      ...message.headers,
      "x-original-message-id": message.id,
      "x-original-channel": message.channel,
      "x-rejected-by": `${this.receiverName}@${this.receiverVersion}`,
      "x-rejected-at": new Date().toISOString(),
      "x-rejection-reason": "validation-failed",
      "x-validation-errors": JSON.stringify(errors),
    });
  }
}

export async function handleAdjustmentMessage(
  message: IncomingMessage,
  invalid: InvalidMessageRouter,
  apply: (adjustment: StockAdjustment) => Promise<void>,
): Promise<"processed" | "rejected"> {
  const parsed = parseAdjustment(message.body);
  if (!parsed.ok) {
    await invalid.reject(message, parsed.errors); // must succeed before we acknowledge
    return "rejected";
  }
  // TransientError propagates: the broker redelivers and we try again later.
  await apply(parsed.value);
  return "processed";
}
```

और यहाँ एक उपभोक्ता loop इसे कैसे जोड़ता है। स्वीकृति केवल तब होती है जब या तो बिज़नेस handler सफल हो या अस्वीकृति सुरक्षित रूप से प्रकाशित हो चुकी हो, इसलिए दोनों क़दमों के बीच एक crash एक पुनः डिलीवरी की ओर ले जाता है, कभी एक खोए संदेश की ओर नहीं।

```typescript
interface Consumer {
  onMessage(handler: (message: IncomingMessage) => Promise<void>): void;
  ack(message: IncomingMessage): Promise<void>;
  nack(message: IncomingMessage, options: { requeue: boolean }): Promise<void>;
}

declare const consumer: Consumer;
declare const publisher: Publisher;
declare function applyToStockLedger(adjustment: StockAdjustment): Promise<void>;
declare const metrics: { increment(name: string, tags?: Record<string, string>): void };

const invalidRouter = new InvalidMessageRouter(publisher, "inventory-service", "4.12.0");

consumer.onMessage(async (message) => {
  try {
    const outcome = await handleAdjustmentMessage(message, invalidRouter, applyToStockLedger);
    if (outcome === "rejected") {
      metrics.increment("inventory.adjustments.rejected", { channel: message.channel });
    }
    await consumer.ack(message);
  } catch (error) {
    // Transient or unexpected: let the broker redeliver; its own limits move
    // repeat offenders to the dead letter channel.
    await consumer.nack(message, { requeue: true });
    throw error;
  }
});
```

ध्यान दें कि प्राप्तकर्ता कभी `"3.0"` को `3` में नहीं बदलता। एक प्राप्तकर्ता जो चुपचाप इनपुट की मरम्मत करता है, भेजने वाले के बग छिपाता है और और अधिक को न्योता देता है। यहाँ सख़्त होना, और इसके बारे में दृश्यमान होना, लंबे समय में सभी के प्रति अधिक दयालु है।

## कब उपयोग करें

- एक चैनल के कई प्रकाशक हैं, या दूसरी टीमों के स्वामित्व वाले प्रकाशक, इसलिए आप गारंटी नहीं दे सकते कि हर संदेश अनुबंध से मेल खाता है।
- संदेश आपके संगठन के बाहर से आते हैं (भागीदार, उपकरण, एक queue पर जोड़े गए webhooks) जहाँ विकृत इनपुट नियमित है।
- आपको अस्वीकृत डेटा का एक ऑडिट ट्रेल चाहिए, उदाहरण के लिए वित्त, स्वास्थ्य सेवा, या इन्वेंटरी में, जहाँ एक गिरा संदेश एक मिलान समस्या बन जाता है।
- आप एक स्कीमा या [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/) के विरुद्ध सत्यापित करते हैं और चाहते हैं कि वर्ज़न बेमेल घातक के बजाय दृश्यमान हों।
- क्रमबद्ध या विभाजित उपभोग का मतलब है कि एक अटका संदेश अपने पीछे सब कुछ रोक देगा।

## कब उपयोग न करें

- डेटाबेस बंद होने या दर-सीमित downstream API जैसी क्षणिक विफलताओं के लिए। उनका पुनःप्रयास करें; उन्हें एक अमान्य चैनल पर ले जाना एक अस्थायी झटके को हाथ के काम में बदल देता है।
- उन संदेशों के लिए जो वैध हैं लेकिन इस प्राप्तकर्ता के लिए बस अरुचिकर हैं। वह एक [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/) या एक [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/) है, और उन्हें गिराना सही है।
- जब भेजने वाला और प्राप्तकर्ता एक साझा टाइप्ड स्कीमा के साथ साथ deploy करने वाली एक ही छोटी टीम हैं, और एक अनुबंध उल्लंघन को build विफल करना चाहिए, रन टाइम पर एक queue में नहीं आना चाहिए।
- जब कोई कभी चैनल को नहीं देखेगा। एक अनदेखी अमान्य queue डेटा फेंकने का एक धीमा तरीक़ा है; पहले स्वामित्व ठीक करें।
- उच्च-मात्रा telemetry के लिए जहाँ एक विकृत नमूना खोना हानिरहित है और एक counter पर्याप्त है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| ख़राब संदेश खोने के बजाय context के साथ संरक्षित होते हैं | किसी को चैनल का मालिक बनना, निगरानी करना, और उसे ख़ाली करना होगा |
| वैध ट्रैफ़िक ख़राब संदेशों के पार बहता रहता है | stream से निकाले गए संदेश उस key के लिए क्रम गारंटियाँ तोड़ते हैं |
| अनुबंध त्रुटियों को infrastructure त्रुटियों से अलग करता है | सत्यापक में एक बग थोक में अच्छे संदेश अस्वीकार कर सकता है |
| भेजने वाली टीमों को ठोस, फिर से चलाने योग्य सबूत देता है | अमान्य चैनल ऐसा संवेदनशील डेटा रख सकते हैं जिसे सोर्स जैसी ही सुरक्षा चाहिए |
| metrics के ज़रिए स्कीमा बहाव को देखने योग्य बनाता है | सुधारे गए संदेशों को फिर से चलाने के लिए डुप्लिकेट से बचने को टूलिंग और सावधानी चाहिए |

केंद्रीय तनाव सख़्ती बनाम निरंतरता है। एक सख़्त प्राप्तकर्ता डेटा गुणवत्ता की रक्षा करता है लेकिन अधिक संदेश अस्वीकार करता है, और हर अस्वीकृति एक इंसान के लिए काम है। एक उदार प्राप्तकर्ता अधिक संदेश बहते रखता है लेकिन ख़राब डेटा अंदर आने देता है। Invalid Message Channel सख़्ती को वहनीय बनाता है: क्योंकि अस्वीकृति दृश्यमान और उलटने योग्य है, आप सख़्त होने का ख़र्च उठा सकते हैं, फिर एक नियम को जानबूझकर ढीला कर सकते हैं अगर अमान्य चैनल दिखाता है कि एक भेजने वाले का बदलाव वास्तव में वैध है। यह [मज़बूती का सिद्धांत](../मज़बूती-का-सिद्धांत/) के आसपास की बहसों का व्यावहारिक उत्तर है: केवल वहाँ उदार रहें जहाँ आपने होना तय किया है, और हर उस चीज़ का सबूत रखें जिसे आपने अस्वीकार किया।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **त्रुटियों को सटीक रूप से वर्गीकृत करें।** केवल सामग्री त्रुटियाँ अमान्य चैनल पर जाती हैं। infrastructure त्रुटियों को एक अलग टाइप (जैसे ऊपर `TransientError`) में लपेटें ताकि एक refactor ग़लती से एक डेटाबेस timeout को अमान्य queue पर न भेज सके।
- **मूल bytes संरक्षित करें।** कच्चा body आगे भेजें, फिर से serialize किया ऑब्जेक्ट नहीं। फिर से serialization वही दोष छिपा सकता है जिसका आप निदान करने की कोशिश कर रहे हैं, जैसे एक ग़लत encoding।
- **चैनलों को सुसंगत रूप से नाम दें।** एक suffix परिपाटी (`<channel>.invalid`) टूलिंग को हर अमान्य चैनल खोजने और उसे उसके सोर्स से वापस मैप करने देती है।
- **स्वीकार करने से पहले प्रकाशित करें।** अगर अमान्य चैनल पर प्रकाशित करना विफल होता है, तो मूल को स्वीकार न करें। अस्वीकृति को एक क्षणिक विफलता मानें।
- **अस्तित्व पर नहीं, दर पर alert करें।** एक बाहरी भागीदार से अस्वीकृतियों की एक धार सामान्य हो सकती है। एक deployment के बाद एक अचानक उछाल एक घटना है।
- **सत्यापक का वर्ज़न रखें।** metadata में प्राप्तकर्ता वर्ज़न शामिल करें ताकि, जब एक सत्यापक बग मिले, तो आप हर उस संदेश को पहचान और फिर से चला सकें जिसे उसने ग़लत तरीक़े से अस्वीकार किया।
- **replay की योजना बनाएँ।** भेजने वाले के अपना बग ठीक करने के बाद, आप अमान्य चैनल से संदेश फिर से प्रकाशित करना चाह सकते हैं। प्राप्तकर्ता को एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) बनाएँ ताकि replays सुरक्षित हों, और अगर आपको लंबा अवधारण चाहिए तो एक [मैसेज स्टोर](../मैसेज-स्टोर/) पर विचार करें।
- **डेटा की रक्षा करें।** अमान्य चैनलों में अक्सर सबसे असामान्य और संवेदनशील payloads होते हैं। सोर्स चैनल जैसे ही पहुँच नियंत्रण, encryption, और अवधारण नियम लागू करें।
- **अस्वीकृति पथ टेस्ट करें।** सत्यापक को प्रतिनिधि ख़राब इनपुट के साथ unit-test करें, और एक integration test चलाएँ जो पुष्टि करे कि एक ख़राब संदेश अपने headers सही-सलामत के साथ अमान्य चैनल पर पहुँचता है।

## ज्ञात उपयोग

- एज़्योर सर्विस बस (Azure Service Bus) एक प्राप्तकर्ता को एक कस्टम कारण और विवरण के साथ एक संदेश को स्पष्ट रूप से dead-letter करने देता है, जो उस प्लेटफ़ॉर्म पर एप्लिकेशन एक अमान्य संदेश चैनल लागू करने का तरीक़ा है।
- अपाचे काफ़्का के लिए Spring एक `ErrorHandlingDeserializer` को एक `DeadLetterPublishingRecoverer` के साथ जोड़ता है ताकि जो रिकॉर्ड deserialize नहीं हो सकते वे partition रोकने के बजाय exception headers के साथ एक अलग topic पर प्रकाशित हों।
- काफ़्का कनेक्ट (Kafka Connect) रूपांतरण या transformation में विफल होने वाले रिकॉर्ड को एक कॉन्फ़िगर किए त्रुटि topic (`errors.deadletterqueue.topic.name`) पर route कर सकता है, विफलता का वर्णन करने वाले headers के साथ।
- अपाचे कैमल (Apache Camel) का dead letter channel त्रुटि handler आमतौर पर routes के अंदर उठी सत्यापन विफलताओं के लिए एक अमान्य संदेश चैनल के रूप में कॉन्फ़िगर किया जाता है।

## संबंधित पैटर्न

- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): infrastructure समकक्ष, उन संदेशों के लिए जो पहुँचाए नहीं जा सके न कि उन संदेशों के लिए जो समझे नहीं जा सके।
- [मैसेज चैनल](../मैसेज-चैनल/): अमान्य चैनल एक विशेष उद्देश्य वाला बस एक और चैनल है।
- [डेटाटाइप चैनल](../डेटाटाइप-चैनल/): प्रति चैनल एक टाइप “अमान्य” को परिभाषित और पहचानना आसान बनाता है।
- [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/): एक प्राप्तकर्ता को एक वैध रूप से नए फ़ॉर्मेट को एक टूटे से अलग बताने देता है।
- [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/): वैध लेकिन अवांछित संदेश फेंकता है; अमान्य चैनल अमान्य वालों को रखता है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): एक सुधार के बाद अस्वीकृत संदेशों को फिर से चलाना सुरक्षित बनाता है।
- [मैसेज स्टोर](../मैसेज-स्टोर/): अस्वीकृत संदेशों के लिए दीर्घकालिक अवधारण और खोज।
- [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/): वह सामान्य अनुशासन जिसे प्राप्तकर्ता एक संदेश पर भरोसा करने से पहले लागू करता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। पैटर्न का स्रोत और Dead Letter Channel से उसका भेद। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Invalid Message Channel”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/InvalidMessageChannel.html>
- Microsoft, “Overview of Service Bus dead-letter queues”, Azure Service Bus दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues>
- Spring for Apache Kafka संदर्भ, “Handling Exceptions”। <https://docs.spring.io/spring-kafka/reference/kafka/annotation-error-handling.html>
- Robin Moffatt, “Kafka Connect Deep Dive: Error Handling and Dead Letter Queues”, Confluent blog। <https://www.confluent.io/blog/kafka-connect-deep-dive-error-handling-dead-letter-queues/>
- Apache Kafka दस्तावेज़ीकरण, “Kafka Connect”। <https://kafka.apache.org/documentation/#connect>
- JSON Schema, वह विनिर्देश जिसे कई टीमें संदेश payloads सत्यापित करने के लिए उपयोग करती हैं। <https://json-schema.org/>
- Wikipedia, “Data validation”। <https://en.wikipedia.org/wiki/Data_validation>
