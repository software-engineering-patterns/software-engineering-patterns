---
title: रेसिपिएंट लिस्ट
slug: रेसिपिएंट-लिस्ट
category: enterprise-integration
kind: pattern
summary: हर संदेश के लिए इच्छुक प्राप्तकर्ताओं के समूह की गणना करें, फिर उनमें से हर एक को संदेश की एक कॉपी भेजें।
aliases:
  - रेसिपिएंट लिस्ट
  - प्राप्तकर्ता सूची
  - Recipient List
  - Recipient List Router
  - Multicast Router
tags:
  - messaging
  - routing
  - integration
  - fan-out
related:
  - कंटेंट-आधारित-राउटर
  - पब्लिश-सब्सक्राइब-चैनल
  - डायनेमिक-राउटर
  - स्कैटर-गैदर
  - मैसेज-राउटर
  - आइडेम्पोटेंट-रिसीवर
  - रूटिंग-स्लिप
  - स्प्लिटर
---
# रेसिपिएंट लिस्ट

## सारांश

एक Recipient List एक router है जो हर आने वाले संदेश का निरीक्षण करता है, तय करता है कि किन प्राप्तकर्ताओं को उसे मिलना चाहिए, और उनमें से हर एक को एक कॉपी भेजता है। सूची संदेश दर संदेश भिन्न हो सकती है, और मूल संदेश के भेजने वाले को यह जानने की ज़रूरत नहीं कि प्राप्तकर्ता कौन हैं। यह एक publish-subscribe चैनल का जानबूझकर, भेजने-पक्ष का समकक्ष है: हर सदस्य के स्वयं तय करने के बजाय, router तय करता है कि संदेश किसे मिलता है।

## अन्य नाम

प्राप्तकर्ता सूची router (Recipient List Router, Spring Integration), multicast router। एक स्थिर प्राप्तकर्ता सूची, जहाँ हर संदेश गंतव्यों के एक ही स्थिर समूह को जाता है, अक्सर बस एक multicast कहलाती है।

## उद्देश्य

एक अकेले संदेश को गंतव्यों के एक परिवर्तनशील, गणना किए समूह तक पहुँचाएँ, “इसकी किसे ज़रूरत है” तय करने वाले लॉजिक को भेजने वाले और प्राप्तकर्ताओं में फैलाने के बजाय एक जगह रखते हुए।

## समस्या

मान लीजिए आप एक खुदरा कैटलॉग सर्विस चलाते हैं। जब एक प्रोडक्ट की क़ीमत या स्टॉक बदलता है, तो बदलाव को हर उस बिक्री चैनल तक पहुँचना होगा जहाँ वह प्रोडक्ट सूचीबद्ध है: आपकी अपनी वेब दुकान, दो तृतीय-पक्ष marketplaces, भौतिक दुकानों में point-of-sale सिस्टम, और एक business-to-business portal। हर प्रोडक्ट हर जगह सूचीबद्ध नहीं। एक clearance आइटम केवल दुकानों में बिक सकता है; एक थोक पैक केवल B2B portal पर; एक नया gadget हर जगह सिवाय एक marketplace के जो उस श्रेणी पर प्रतिबंध लगाता है।

आपके पास तीन स्पष्ट विकल्प हैं, और हर एक चोट पहुँचाता है:

- **कैटलॉग स्वयं हर बिक्री चैनल को कॉल करता है।** अब कैटलॉग सर्विस पाँच एकीकरणों, उनकी queues, और उनके listing नियमों के बारे में जानती है। हर नए marketplace का मतलब कैटलॉग में एक बदलाव है।
- **हर बदलाव को एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) के ज़रिए सभी को प्रसारित करें।** तब हर बिक्री चैनल adapter को उन प्रोडक्ट के अपडेट फ़िल्टर करने होंगे जिन्हें वह सूचीबद्ध नहीं करता, जिसका मतलब है हर adapter को listing डेटा की एक कॉपी चाहिए। प्रति API कॉल शुल्क लेने वाले, या आपकी दर-सीमा लगाने वाले marketplaces को वह ट्रैफ़िक मिलता है जिसे आप फिर फेंक देते हैं।
- **एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) उपयोग करें।** एक content-based router प्रति संदेश ठीक एक गंतव्य चुनता है। चार जगहों पर सूचीबद्ध एक प्रोडक्ट के क़ीमत बदलाव को चार गंतव्य चाहिए।

आपको जो चाहिए वह एक घटक है जो, प्रति संदेश, परवाह करने वाले गंतव्यों का समूह देखे, और संदेश को ठीक उस समूह तक फैलाए।

## संदर्भ और प्रभावी कारक

- **भेजने वाले को प्राप्तकर्ताओं से अनजान रहना चाहिए।** कैटलॉग सर्विस प्रोडक्ट की मालिक है, marketplace एकीकरणों की नहीं। इसे हर उपभोक्ता से जोड़ना इसे ग़लत कारणों से बदलवाता है।
- **प्राप्तकर्ताओं का समूह प्रति संदेश भिन्न होता है।** यह संदेश सामग्री (कौन सा प्रोडक्ट), संदर्भ डेटा (listings), और कभी-कभी समय या कॉन्फ़िगरेशन पर निर्भर है।
- **प्राप्तकर्ताओं को वह फ़िल्टर नहीं करना चाहिए जो उन्होंने कभी नहीं चाहा।** बर्बाद डिलीवरी bandwidth, पैसा (प्रति-कॉल मूल्य), और debugging के समय ध्यान ख़र्च करती हैं।
- **कई गंतव्यों तक डिलीवरी atomic नहीं है।** पाँच चैनलों पर भेजना तीन के लिए सफल और दो के लिए विफल हो सकता है। आपको आंशिक विफलता के लिए एक योजना चाहिए।
- **routing लॉजिक दृश्यमान होना चाहिए।** जब एक marketplace शिकायत करता है कि उसे कभी एक क़ीमत बदलाव नहीं मिला, तो किसी को उत्तर देना होगा “यह किसे भेजा गया, और क्यों?”

## समाधान

भेजने वाले और प्राप्तकर्ताओं के बीच एक router रखें। हर आने वाले संदेश के लिए, router:

1. **प्राप्तकर्ता सूची की गणना करता है।** यह संदेश सामग्री के विरुद्ध नियमों का मूल्यांकन करता है, संदर्भ डेटा देखता है, या दोनों, गंतव्य चैनलों का एक समूह बनाते हुए।
2. **हर प्राप्तकर्ता को एक कॉपी भेजता है।** हर प्राप्तकर्ता चैनल एक ही संदेश प्राप्त करता है, संभवतः एक header के साथ जो दर्ज करता है कि वह किसे संबोधित था।
3. **परिणाम का हिसाब रखता है।** यह दर्ज करता है कि किन प्राप्तकर्ताओं ने संदेश प्राप्त किया है, ताकि एक crash या आंशिक विफलता के बाद एक पुनःप्रयास उन्हें फिर से न भेजे जिनके पास पहले से है।

प्रतिभागी हैं:

- **भेजने वाला**: प्राप्तकर्ता सूची के इनपुट चैनल पर एक संदेश प्रकाशित करता है और अंतिम गंतव्यों के बारे में कुछ नहीं जानता।
- **Recipient List (router)**: नियम रखता या देखता है, गंतव्यों की गणना करता है, और कॉपियाँ भेजता है।
- **प्राप्तकर्ता चैनल**: प्रति गंतव्य एक, आमतौर पर हर प्राप्तकर्ता के स्वामित्व वाली point-to-point queues।
- **प्राप्तकर्ता**: अपने चैनल से उपभोग करते हैं। उन्हें [idempotent](https://en.wikipedia.org/wiki/Idempotence) होना चाहिए, क्योंकि कम-से-कम-एक-बार डिलीवरी का मतलब है एक कॉपी दो बार आ सकती है।
- **नियम सोर्स** (वैकल्पिक): एक कॉन्फ़िगरेशन फ़ाइल, डेटाबेस टेबल, या नियंत्रण चैनल जो router को बताता है कि कौन क्या चाहता है।

Hohpe और Woolf Recipient List को उसके पड़ोसियों से इससे अलग करते हैं कि कौन तय करता है। एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) में, चैनल हर सदस्य को पहुँचाता है और हर सदस्य तय करता है कि क्या रखना है। एक Recipient List में, router तय करता है, और प्राप्तकर्ता केवल उनके लिए बने संदेश देखते हैं। जब प्राप्तकर्ता एक नियंत्रण चैनल पर रन टाइम पर अपनी रुचि दर्ज करते हैं, तो आपके पास एक प्राप्तकर्ता सूची को डेटा देने वाला एक [डायनेमिक राउटर](../डायनेमिक-राउटर/) है।

## संरचना

```mermaid
flowchart LR
    S[Catalog service] --> IN[(product-updates)]
    IN --> RL{Recipient List}
    DIR[(Listing directory)] -. lookup .-> RL
    RL --> Q1[(webshop)]
    RL --> Q2[(marketplace-a)]
    RL --> Q3[(pos)]
    RL -. not listed .-> Q4[(marketplace-b)]
    Q1 --> W[Web shop adapter]
    Q2 --> M[Marketplace A adapter]
    Q3 --> P[POS adapter]
```

कैटलॉग सर्विस एक अकेले इनपुट चैनल पर एक प्रोडक्ट अपडेट प्रकाशित करती है। Recipient List उसे पढ़ता है, देखता है कि प्रोडक्ट कहाँ सूचीबद्ध है, और हर मेल खाने वाली गंतव्य queue पर एक कॉपी रखता है। यहाँ प्रोडक्ट marketplace B पर सूचीबद्ध नहीं, इसलिए वह adapter कभी अपडेट नहीं देखता। हर adapter अपनी queue से अपनी गति से उपभोग करता है, इसलिए एक धीमा marketplace वेब दुकान को नहीं रोकता।

## उदाहरण

नीचे का router एक resolver फ़ंक्शन, नामित चैनलों का एक map, और एक डिलीवरी लॉग लेता है। डिलीवरी लॉग वह है जो आंशिक विफलता को सहनीय बनाता है: अगर पाँच में से दो भेजने विफल होते हैं, तो संदेश router को फिर से पहुँचाया जाता है, जो उन तीन प्राप्तकर्ताओं को छोड़ देता है जिनके पास पहले से है।

```typescript
export interface Message<T> {
  id: string;
  type: string;
  body: T;
  headers: Readonly<Record<string, string>>;
}

export interface Channel {
  readonly name: string;
  send(message: Message<unknown>): Promise<void>;
}

export interface DeliveryLog {
  delivered(messageId: string): Promise<ReadonlySet<string>>;
  markDelivered(messageId: string, recipient: string): Promise<void>;
}

export type RecipientResolver<T> = (message: Message<T>) => Promise<readonly string[]>;

export interface RoutingReport {
  messageId: string;
  delivered: string[];
  skipped: string[];
  failed: { recipient: string; reason: string }[];
  unknown: string[];
}

export class RecipientDeliveryError extends Error {
  constructor(public readonly report: RoutingReport) {
    super(`${report.failed.length} recipient(s) failed for message ${report.messageId}`);
    this.name = "RecipientDeliveryError";
  }
}

export class RecipientList<T> {
  constructor(
    private readonly resolve: RecipientResolver<T>,
    private readonly channels: ReadonlyMap<string, Channel>,
    private readonly log: DeliveryLog,
  ) {}

  async route(message: Message<T>): Promise<RoutingReport> {
    const recipients = [...new Set(await this.resolve(message))];
    const already = await this.log.delivered(message.id);

    const report: RoutingReport = { messageId: message.id, delivered: [], skipped: [], failed: [], unknown: [] };
    const targets: Channel[] = [];
    for (const name of recipients) {
      const channel = this.channels.get(name);
      if (!channel) report.unknown.push(name);
      else if (already.has(name)) report.skipped.push(name);
      else targets.push(channel);
    }

    const outcomes = await Promise.allSettled(
      targets.map(async (channel) => {
        await channel.send({ ...message, headers: { ...message.headers, "x-recipient": channel.name } });
        await this.log.markDelivered(message.id, channel.name);
      }),
    );

    outcomes.forEach((outcome, i) => {
      const name = targets[i].name;
      if (outcome.status === "fulfilled") report.delivered.push(name);
      else report.failed.push({ recipient: name, reason: String(outcome.reason) });
    });

    if (report.failed.length > 0) throw new RecipientDeliveryError(report);
    return report;
  }
}
```

अब कैटलॉग-विशिष्ट जोड़। resolver संदर्भ डेटा (प्रोडक्ट कहाँ सूचीबद्ध है) को एक बिज़नेस नियम (बंद प्रोडक्ट clearance टीम को भी जाते हैं) के साथ जोड़ता है, और एक ऑडिट चैनल हमेशा एक कॉपी प्राप्त करता है।

```typescript
interface ProductUpdated {
  sku: string;
  priceCents: number;
  currency: string;
  stockLevel: number;
  discontinued: boolean;
}

type SalesChannel = "webshop" | "marketplace-a" | "marketplace-b" | "pos" | "b2b-portal";

interface ListingDirectory {
  channelsListing(sku: string): Promise<SalesChannel[]>;
}

declare const listings: ListingDirectory;
declare const deliveryLog: DeliveryLog;
declare function publishToQueue(queue: string, payload: string, messageId: string): Promise<void>;

const queueChannel = (name: string): Channel => ({
  name,
  send: (message) => publishToQueue(name, JSON.stringify(message), message.id),
});

const channels = new Map(
  ["webshop", "marketplace-a", "marketplace-b", "pos", "b2b-portal", "clearance", "pricing-audit"].map(
    (name) => [name, queueChannel(name)] as const,
  ),
);

const resolveProductRecipients: RecipientResolver<ProductUpdated> = async ({ body }) => {
  const recipients: string[] = await listings.channelsListing(body.sku);
  if (body.discontinued) recipients.push("clearance");
  recipients.push("pricing-audit");
  return recipients;
};

const productRouter = new RecipientList(resolveProductRecipients, channels, deliveryLog);

export async function onProductUpdated(message: Message<ProductUpdated>): Promise<void> {
  try {
    const report = await productRouter.route(message);
    if (report.unknown.length > 0) {
      console.warn(`no channel configured for ${report.unknown.join(", ")}`, { messageId: message.id });
    }
  } catch (error) {
    if (error instanceof RecipientDeliveryError) {
      console.error("partial delivery, will be redelivered", error.report);
    }
    throw error; // let the broker redeliver; the delivery log prevents duplicates to recipients already served
  }
}
```

कुछ चुनाव उल्लेखनीय हैं। गणना की सूची में डुप्लिकेट एक `Set` से हटाए जाते हैं, क्योंकि नियम अक्सर अतिव्यापी होते हैं। अज्ञात प्राप्तकर्ता रिपोर्ट किए जाते हैं, throw नहीं, क्योंकि listing टेबल में एक टाइपो को बाकी सभी को डिलीवरी नहीं रोकनी चाहिए; आप ऐसे संदेशों को इसके बजाय एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर route करना पसंद कर सकते हैं। और router तब throw करता है जब कोई भेजना विफल होता है, अपना पुनःप्रयास loop आविष्कृत करने के बजाय पुनःप्रयास messaging infrastructure को सौंपते हुए।

## कब उपयोग करें

- हर संदेश को कई गंतव्यों तक पहुँचना होगा, और कौन से, यह संदेश सामग्री या संदर्भ डेटा पर निर्भर है।
- भेजने वाले को प्राप्तकर्ताओं के बारे में नहीं जानना चाहिए, और प्राप्तकर्ताओं को उन संदेशों को फेंकना नहीं पड़ना चाहिए जो कभी उनके लिए नहीं थे।
- एक अरुचि वाले प्राप्तकर्ता को डिलीवरी की वास्तविक लागत है: प्रति-कॉल शुल्क, दर सीमाएँ, bandwidth, या गोपनीयता (एक आपूर्तिकर्ता को दूसरे आपूर्तिकर्ता के ऑर्डर नहीं देखने चाहिए)।
- आप ऑडिटिंग या सहायता के लिए “यह संदेश किसे मिला और क्यों” का उत्तर देने के लिए एक जगह चाहते हैं।
- आप एक [स्कैटर-गैदर](../स्कैटर-गैदर/) का “scatter” आधा बना रहे हैं जहाँ quote प्रदाताओं या उत्तरदाताओं का समूह ज्ञात और पहले से चुना है।

## कब उपयोग न करें

- हर संदेश ठीक एक गंतव्य को जाता है। वह एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) है।
- हर इच्छुक पक्ष को एक टाइप का हर संदेश मिलना चाहिए और वह स्वयं फ़िल्टर करने में ख़ुश है। एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) सरल है और प्राप्तकर्ताओं के ज्ञान को केंद्रीकृत नहीं करता।
- संदेश को एक क्रम में गंतव्यों पर जाना होगा, हर क़दम अगले को सौंपते हुए। वह एक [रूटिंग स्लिप](../रूटिंग-स्लिप/) या एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) है।
- routing नियम लगातार बदलते हैं और उनके मालिक स्वयं प्राप्तकर्ता हैं। हर बदलाव के लिए एक केंद्रीय नियम फ़ाइल संपादित करने के बजाय प्राप्तकर्ताओं को एक [डायनेमिक राउटर](../डायनेमिक-राउटर/) या broker-पक्ष सदस्यताओं के ज़रिए रुचि घोषित करने दें।
- आपको सभी प्राप्तकर्ताओं की सफलता चाहिए या किसी की नहीं। एक प्राप्तकर्ता सूची आपको atomic बहु-गंतव्य डिलीवरी नहीं दे सकती; आपको एक transactional broker या एक [सागा](../सागा/) चाहिए होगा।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भेजने वाले और प्राप्तकर्ता एक-दूसरे से अलग रहते हैं | router हर प्राप्तकर्ता को जानता है, इसलिए यह स्वयं एक coupling बिंदु बन जाता है |
| प्राप्तकर्ताओं को केवल उनके लिए बने संदेश मिलते हैं | आंशिक विफलता सामान्य है और idempotent भेजने और एक डिलीवरी लॉग से संभाली जानी चाहिए |
| routing निर्णय केंद्रीकृत, निरीक्षण योग्य, और टेस्ट योग्य हैं | एक केंद्रीय नियम समूह विशेष मामलों की उलझन में बढ़ सकता है |
| प्राप्तकर्ताओं की गणना केवल संदेश सामग्री से नहीं, संदर्भ डेटा से भी की जा सकती है | संदर्भ डेटा देखना हर संदेश में latency और एक निर्भरता जोड़ता है |
| हर प्राप्तकर्ता अपने चैनल से, अपनी गति से उपभोग करता है | fan-out संदेश मात्रा और भंडारण को गुणा करता है |

केंद्रीय तनाव केंद्रीय नियंत्रण और स्वायत्तता के बीच है। एक Recipient List आपको एक जगह देती है जहाँ “इसे किसे मिलता है” तय होता है, जो ठीक वही है जो आप गोपनीयता, लागत नियंत्रण, और ऑडिटिंग के लिए चाहते हैं। यह ठीक वही भी है जो आप नहीं चाहते जब दस टीमों को अपनी सदस्यताएँ समायोजित करनी हों, क्योंकि हर बदलाव अब router के मालिक से होकर जाता है। एक उपयोगी नियम: जब निर्णय उस बिज़नेस डेटा पर निर्भर हो जो प्राप्तकर्ताओं के पास नहीं (listings, अनुबंध, पात्रताएँ), तो एक प्राप्तकर्ता सूची उपयोग करें। जब प्राप्तकर्ता अकेले संदेश से प्रासंगिकता आँक सकें और एक अतिरिक्त डिलीवरी से किसी को नुक़सान न हो, तो publish-subscribe को प्राथमिकता दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सूची स्थायी रखें, या उसे पुनरुत्पादनीय बनाएँ।** अगर router fan-out के बीच crash होता है, तो फिर से पहुँचाए संदेश को वही प्राप्तकर्ता देने चाहिए। या तो गणना की सूची डिलीवरी लॉग के साथ संग्रहीत करें या सुनिश्चित करें कि resolver एक दिए संदेश के लिए निर्धारक हो (बीच में बदले संदर्भ डेटा से सावधान रहें)।
- **प्राप्तकर्ताओं को idempotent बनाएँ।** एक डिलीवरी लॉग के साथ भी, `send` और `markDelivered` के बीच एक crash एक प्राप्तकर्ता को फिर से भेजता है। हर कॉपी को एक स्थिर message ID दें और दूसरी तरफ़ एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) उपयोग करें।
- **समानांतर भेजें, लेकिन सीमित करें।** पाँच प्राप्तकर्ताओं पर `Promise.allSettled` ठीक है; पाँच हज़ार पर यह कनेक्शन ख़त्म कर देगा। बड़ी सूचियों के लिए एक समवर्तिता सीमा उपयोग करें।
- **एक धीमे प्राप्तकर्ता को बाकी को रोकने न दें।** हर भेजने पर एक timeout रखें, और याद रखें कि हर प्राप्तकर्ता की अपनी queue buffer है: router को केवल सौंपना है, प्रसंस्करण की प्रतीक्षा नहीं करनी।
- **निर्णय दर्ज करें।** प्रति message ID गणना की प्राप्तकर्ता सूची लॉग करना (या उसे एक header के रूप में जोड़ना) “क्या marketplace B को यह मिला?” को एक जाँच के बजाय एक lookup बनाता है।
- **resolver को अलग से टेस्ट करें।** routing नियम शुद्ध बिज़नेस लॉजिक हैं। उन्हें सादे संदेशों और नक़ली संदर्भ डेटा के साथ unit-test करें; dispatch यांत्रिकी अलग से टेस्ट करें।
- **रूपांतर: संदेश में ढोई प्राप्तकर्ता सूची।** कुछ सिस्टम भेजने वाले, या एक पहले के क़दम, को एक header के रूप में गंतव्यों की एक सूची जोड़ने देते हैं, और router बस उसे पढ़ता है। यह सरल है लेकिन प्राप्तकर्ताओं के ज्ञान को भेजने वाले की ओर वापस ले जाता है।

## ज्ञात उपयोग

- अपाचे कैमल एक `recipientList` processor देता है जो endpoints पाने के लिए प्रति संदेश एक expression का मूल्यांकन करता है, समानांतर प्रसंस्करण और अमान्य endpoints को अनदेखा करने के विकल्पों के साथ।
- स्प्रिंग इंटीग्रेशन एक `RecipientListRouter` देता है जिसके प्राप्तकर्ता selector expressions के साथ जोड़े जा सकते हैं, और जिसे रन टाइम पर बदला जा सकता है।
- रैबिटएमक्यू `CC` और `BCC` संदेश headers के ज़रिए “sender-selected distribution” सपोर्ट करता है, जो एक प्रकाशित संदेश को कई routing keys पर route होने देते हैं।
- ईमेल रोज़मर्रा का समकक्ष है: “To” और “Cc” फ़ील्ड भेजने वाले द्वारा गणना की एक प्राप्तकर्ता सूची हैं, और मेल सिस्टम संदेश को फैलाता है।

## संबंधित पैटर्न

- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): प्रति संदेश ठीक एक गंतव्य चुनता है; एक प्राप्तकर्ता सूची कोई भी संख्या चुनती है।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): हर सदस्य को हर संदेश मिलता है और वह स्वयं प्रासंगिकता तय करता है; एक प्राप्तकर्ता सूची प्राप्तकर्ताओं की ओर से तय करती है।
- [डायनेमिक राउटर](../डायनेमिक-राउटर/): प्राप्तकर्ताओं को रन टाइम पर अपनी रुचि दर्ज करने देता है, अक्सर उन नियमों को डेटा देते हुए जिन्हें एक प्राप्तकर्ता सूची उपयोग करती है।
- [मैसेज राउटर](../मैसेज-राउटर/): वह सामान्य परिवार जिससे यह पैटर्न संबंधित है।
- [स्कैटर-गैदर](../स्कैटर-गैदर/): जाने वाले अनुरोध के लिए एक प्राप्तकर्ता सूची, उत्तरों के लिए एक [एग्रीगेटर](../एग्रीगेटर/) के साथ।
- [स्प्लिटर](../स्प्लिटर/): एक संदेश के अलग हिस्सों को अलग जगहों पर भेजता है, जबकि एक प्राप्तकर्ता सूची पूरे संदेश को कई जगहों पर भेजती है।
- [रूटिंग स्लिप](../रूटिंग-स्लिप/): एक संदेश को समानांतर के बजाय क्रम में कई गंतव्यों पर भेजता है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): एक fan-out से अपरिहार्य डुप्लिकेट डिलीवरी को हानिरहित बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। “Recipient List” पैटर्न। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Recipient List”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/RecipientList.html>
- Apache Camel दस्तावेज़ीकरण, “Recipient List”। <https://camel.apache.org/components/latest/eips/recipientList-eip.html>
- Spring Integration संदर्भ, “Router Implementations” (recipient list router सहित)। <https://docs.spring.io/spring-integration/reference/router/implementations.html>
- Claus Ibsen और Jonathan Anstey, *Camel in Action*, दूसरा संस्करण, Manning, 2018। Camel के दूसरे routing पैटर्न के साथ recipient list कवर करता है। <https://www.manning.com/books/camel-in-action-second-edition>
- Microsoft, “Publisher-Subscriber pattern”, Azure Architecture Center। प्राप्तकर्ता-पक्ष फ़िल्टरिंग से तुलना के लिए उपयोगी। <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- RabbitMQ, “Publish/Subscribe” tutorial (JavaScript)। fanout exchanges के साथ प्रसारण विकल्प दिखाता है। <https://www.rabbitmq.com/tutorials/tutorial-three-javascript>
- Wikipedia, “Enterprise Integration Patterns”। <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
