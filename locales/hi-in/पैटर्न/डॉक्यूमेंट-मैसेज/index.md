---
title: डॉक्यूमेंट मैसेज
slug: डॉक्यूमेंट-मैसेज
category: enterprise-integration
kind: pattern
summary: एक संदेश जो एप्लिकेशन के बीच एक आत्मनिर्भर डेटा संरचना स्थानांतरित करता है और उसके साथ क्या करना है इसका निर्णय प्राप्तकर्ता पर छोड़ता है।
aliases:
  - डॉक्यूमेंट मैसेज
  - दस्तावेज़ संदेश
  - Document Message
  - Data Message
tags:
  - messaging
  - integration
  - data-transfer
  - distributed-systems
related:
  - मैसेज
  - कमांड-मैसेज
  - इवेंट-मैसेज
  - क्लेम-चेक
  - कैनोनिकल-डेटा-मॉडल
  - इवेंट-कैरिड-स्टेट-ट्रांसफ़र
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
  - गारंटीड-डिलीवरी
---
# डॉक्यूमेंट मैसेज

## सारांश

एक document message एक [मैसेज](../मैसेज/) है जिसका काम डेटा ले जाना है। यह एक पूर्ण, स्व-वर्णनात्मक रिकॉर्ड, जैसे एक ख़रीद ऑर्डर, एक ग्राहक प्रोफ़ाइल, या एक क़ीमत सूची, एक एप्लिकेशन से दूसरे तक ढोता है। यह प्राप्तकर्ता को नहीं बताता कि क्या करना है; प्राप्तकर्ता तय करता है कि डेटा कैसे उपयोग करना है, चाहे इसका मतलब उसे संग्रहीत करना हो, index करना हो, या उसके साथ उत्तर देना हो।

## अन्य नाम

डेटा संदेश (data message)। एकीकरण टीमें “payload message” या बस “document” भी कहती हैं, एक शब्द जो [electronic data interchange](https://en.wikipedia.org/wiki/Electronic_data_interchange) (EDI) जैसे बिज़नेस दस्तावेज़ आदान-प्रदान से आता है।

## उद्देश्य

एप्लिकेशन के बीच एक डेटा संरचना को एक इकाई के रूप में विश्वसनीय रूप से स्थानांतरित करें, ताकि प्राप्तकर्ता को भेजने वाले को वापस कॉल किए बिना वह सब मिल जाए जिसकी उसे ज़रूरत है।

## समस्या

आपकी प्रोडक्ट कैटलॉग सर्विस प्रोडक्ट के लिए रिकॉर्ड प्रणाली है: नाम, विवरण, क़ीमतें, आयाम, और stock-keeping unit (SKU) कोड। search सर्विस को अपना index बनाने के लिए एक कॉपी चाहिए। pricing सर्विस को promotions की गणना के लिए एक कॉपी चाहिए। गोदाम सर्विस को पैकिंग के लिए आयाम चाहिए।

पहला वर्ज़न [साझा डेटाबेस](../साझा-डेटाबेस/) उपयोग करता है: हर कोई कैटलॉग टेबल सीधे पढ़ता है। यह पहली बार ही बिखर जाता है जब कैटलॉग टीम एक कॉलम का नाम बदलती है। दूसरे वर्ज़न में हर उपभोक्ता जब भी उसे एक प्रोडक्ट चाहिए कैटलॉग की REST API कॉल करता है। अब search indexer एक पूर्ण reindex के दौरान 200,000 अनुरोध करता है, कैटलॉग सर्विस हर दूसरी टीम के लिए बाधा बन जाती है, और जब वह बंद होती है, तो search फिर से नहीं बन सकता।

उपभोक्ता वास्तव में जो चाहते हैं वह स्वयं डेटा है, उन तक पहुँचाया गया, एक ऐसे रूप में जिसे वे अपने कार्यक्रम पर संग्रहीत और उपयोग कर सकें। वे यह नहीं बताया जाना चाहते कि इसके साथ क्या करना है, और कैटलॉग टीम जानना नहीं चाहती। कैटलॉग को कहने में सक्षम होना चाहिए “यहाँ प्रोडक्ट KB-201 है जैसा अभी है” और आगे बढ़ना चाहिए।

## संदर्भ और प्रभावी कारक

- **डेटा का मालिक भेजने वाला है, उसके उपयोग के मालिक प्राप्तकर्ता।** कैटलॉग को “search index अपडेट करो” या “promotions फिर से गणना करो” से जोड़ना हर उपभोक्ता की चिंताओं को producer में लीक करेगा।
- **पूर्णता बातूनीपन को हराती है।** एक प्राप्तकर्ता जिसे आधा रिकॉर्ड मिलता है और बाकी के लिए वापस कॉल करना पड़ता है, फिर से भेजने वाले से समय में जुड़ जाता है।
- **आकार मायने रखता है।** messaging सिस्टम की आकार सीमाएँ होती हैं (अक्सर दसियों या सैकड़ों kilobytes, कभी-कभी कुछ megabytes), और बड़े संदेश ले जाने और संग्रहीत करने में धीमे हैं।
- **क्रम और बासीपन मायने रखते हैं।** एक ही प्रोडक्ट के दो अपडेट क्रम से बाहर आ सकते हैं। एक पुराना दस्तावेज़ एक नए को अधिलेखित नहीं करना चाहिए।
- **डिलीवरी समय से अधिक मायने रखती है।** एक ख़रीद ऑर्डर खोना एक गंभीर त्रुटि है; उसे एक मिनट देर से प्राप्त करना आमतौर पर नहीं।
- **फ़ॉर्मेट विकसित होते हैं।** कैटलॉग फ़ील्ड जोड़ेगा, और उपभोक्ता अपने कार्यक्रम पर deploy करते हैं, इसलिए दस्तावेज़ फ़ॉर्मेट को बदलाव सहन करना होगा।

## समाधान

डेटा संरचना को एक संदेश के body में रखें और भेजें। संदेश पूरा रिकॉर्ड, या उसकी एक पूरी, सार्थक इकाई ढोता है, साथ में उसे पहचानने वाला metadata: एक दस्तावेज़ टाइप, एक स्कीमा वर्ज़न, बिज़नेस key, और एक वर्ज़न या टाइमस्टैम्प जो प्राप्तकर्ताओं को बासी कॉपियाँ पहचानने देता है।

Hohpe और Woolf document message की तुलना उसके दो भाई-बहनों से करते हैं। एक [कमांड मैसेज](../कमांड-मैसेज/) प्राप्तकर्ता से एक विशिष्ट ऑपरेशन चलाने को कहता है। एक [इवेंट मैसेज](../इवेंट-मैसेज/) घोषित करता है कि कुछ हुआ, और उसका समय मुख्य बात है। एक document message सामग्री पर ज़ोर देता है: डेटा वह है जो मायने रखता है, और प्राप्तकर्ता तय करता है कि उसके साथ क्या करना है। वे यह भी बताते हैं कि दस्तावेज़ों के लिए विश्वसनीयता आमतौर पर गति से अधिक मायने रखती है, इसलिए [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/) एक आम साथी है, जबकि संदेश समाप्ति आमतौर पर नहीं।

Document messages किसी भी प्रकार के चैनल पर यात्रा करते हैं। एक [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/) पर, एक प्राप्तकर्ता दस्तावेज़ पाता है, जैसे एक अकेले आपूर्तिकर्ता को भेजा एक ख़रीद ऑर्डर। एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) पर, हर सदस्य एक कॉपी पाता है, जैसे search, pricing, और गोदाम तक replicate किया प्रोडक्ट डेटा।

प्रतिभागी हैं:

- **भेजने वाला**: वह रिकॉर्ड प्रणाली जो डेटा की मालिक है।
- **दस्तावेज़**: आत्मनिर्भर डेटा संरचना, एक आइडेंटिफ़ायर, एक स्कीमा वर्ज़न, और एक वर्ज़न नंबर या टाइमस्टैम्प के साथ।
- **चैनल**: एक अकेले प्राप्तकर्ता के लिए point-to-point, replication के लिए publish-subscribe।
- **प्राप्तकर्ता**: हर एक दस्तावेज़ को अपने उद्देश्यों के लिए संग्रहीत या उपयोग करता है, आमतौर पर एक स्थानीय कॉपी upsert करके।

एक [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) आदान-प्रदान में उत्तर संदेश बहुत अक्सर एक document message होता है: अनुरोध एक प्रश्न पूछता है, उत्तर वह डेटा ढोता है जो उसका जवाब देता है।

## संरचना

```mermaid
flowchart LR
    C[Catalog service] -->|ProductDocument v7 for KB-201| T((catalog.products topic))
    T --> S[Search indexer]
    T --> P[Pricing service]
    T --> W[Warehouse service]
    S --> SI[(Search index)]
    P --> PD[(Price rules store)]
    W --> WD[(Packing data)]
```

कैटलॉग हर बार एक प्रोडक्ट बदलने पर एक पूर्ण प्रोडक्ट दस्तावेज़ प्रकाशित करता है। हर सदस्य अपनी कॉपी प्राप्त करता है और उसे अपने भंडार में upsert करता है, उन फ़ील्ड को रखते हुए जिनकी उसे परवाह है। कोई सदस्य कैटलॉग को वापस कॉल नहीं करता, और कैटलॉग नहीं जानता या परवाह करता कि कितने सदस्य हैं। अगर एक सदस्य ऑफ़लाइन है, तो उसकी टिकाऊ सदस्यता उसके लौटने तक दस्तावेज़ रखती है।

## उदाहरण

कैटलॉग एक पूर्ण प्रोडक्ट दस्तावेज़ प्रकाशित करता है। स्पष्ट दस्तावेज़ टाइप, स्कीमा वर्ज़न, और एक एकदिशीय रूप से बढ़ता प्रति-प्रोडक्ट वर्ज़न नोट करें।

```typescript
export interface ProductDocument {
  sku: string;
  version: number; // increases on every change to this product
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  dimensionsMm: { length: number; width: number; height: number };
  weightGrams: number;
  status: "active" | "discontinued";
  updatedAt: string; // ISO 8601
}

export interface DocumentEnvelope<T> {
  documentType: string;   // for example "catalog.Product"
  schemaVersion: number;  // format of the body
  documentId: string;     // business key
  messageId: string;      // unique per message
  sentAt: string;
  body: T;
}

export interface Publisher {
  publish(topic: string, key: string, message: DocumentEnvelope<unknown>): Promise<void>;
}

export class ProductDocumentPublisher {
  constructor(private readonly publisher: Publisher) {}

  async publish(product: ProductDocument): Promise<void> {
    await this.publisher.publish("catalog.products", product.sku, {
      documentType: "catalog.Product",
      schemaVersion: 2,
      documentId: product.sku,
      messageId: crypto.randomUUID(),
      sentAt: new Date().toISOString(),
      body: product,
    });
  }
}
```

संदेश को SKU से key करना Apache Kafka जैसे विभाजित logs पर मायने रखता है, जहाँ एक ही key वाले संदेश एक partition के भीतर क्रम में रहते हैं। उस गारंटी के बिना brokers पर, प्राप्तकर्ता पर वर्ज़न जाँच वही काम करती है।

हर प्राप्तकर्ता केवल वही रखता है जो उसे चाहिए और एक पुराने दस्तावेज़ को एक नए को अधिलेखित करने से मना करता है।

```typescript
interface SearchEntry {
  sku: string;
  version: number;
  title: string;
  text: string;
  priceCents: number;
  visible: boolean;
}

export interface SearchIndex {
  get(sku: string): Promise<SearchEntry | undefined>;
  put(entry: SearchEntry): Promise<void>;
}

export class ProductSearchIndexer {
  constructor(private readonly index: SearchIndex) {}

  async onDocument(message: DocumentEnvelope<unknown>): Promise<void> {
    if (message.documentType !== "catalog.Product") return;
    if (message.schemaVersion > 2) {
      throw new Error(`Unsupported catalog.Product schema ${message.schemaVersion}`);
    }
    const product = message.body as ProductDocument; // validate with a schema in production

    const current = await this.index.get(product.sku);
    if (current && current.version >= product.version) {
      return; // stale or duplicate document: keep what we have
    }

    await this.index.put({
      sku: product.sku,
      version: product.version,
      title: product.name,
      text: product.description,
      priceCents: product.priceCents,
      visible: product.status === "active",
    });
  }
}
```

उपयोग, broker क्लाइंट घोषित के साथ:

```typescript
declare const broker: Publisher & {
  subscribe(topic: string, group: string, handler: (m: DocumentEnvelope<unknown>) => Promise<void>): void;
};
declare const searchIndex: SearchIndex;

const indexer = new ProductSearchIndexer(searchIndex);
broker.subscribe("catalog.products", "search-indexer", (m) => indexer.onDocument(m));

const catalog = new ProductDocumentPublisher(broker);
await catalog.publish({
  sku: "KB-201",
  version: 7,
  name: "Mechanical keyboard, tenkeyless",
  description: "Hot-swappable switches, aluminum case.",
  priceCents: 12_900,
  currency: "USD",
  dimensionsMm: { length: 360, width: 140, height: 40 },
  weightGrams: 980,
  status: "active",
  updatedAt: new Date().toISOString(),
});
```

वर्ज़न जाँच handler को [idempotent](https://en.wikipedia.org/wiki/Idempotence) बनाती है: वर्ज़न 7 को फिर से पहुँचाना कुछ नहीं बदलता, और एक देर से आया वर्ज़न 6 अनदेखा होता है। क्योंकि हर संदेश एक पूर्ण दस्तावेज़ है, एक प्राप्तकर्ता जिसने अपना डेटा खो दिया, topic को replay करके या कैटलॉग से सब कुछ फिर से प्रकाशित करने को कहकर फिर से बना सकता है, बिना किसी विशेष पुनर्प्राप्ति protocol के।

## कब उपयोग करें

- एक रिकॉर्ड प्रणाली को अपना डेटा दूसरे एप्लिकेशन के साथ साझा करना है जो उसे स्वतंत्र रूप से संग्रहीत या संसाधित करते हैं।
- आप संदर्भ डेटा (प्रोडक्ट, ग्राहक, क़ीमत सूचियाँ, विनिमय दरें) उन सर्विस तक replicate कर रहे हैं जिन्हें गति या स्वायत्तता के लिए स्थानीय कॉपियाँ चाहिए।
- आप संगठनों या विभागों के बीच बिज़नेस दस्तावेज़ों का आदान-प्रदान कर रहे हैं: ख़रीद ऑर्डर, इनवॉइस, शिपिंग सूचनाएँ।
- आप एक [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) आदान-प्रदान में एक query का उत्तर दे रहे हैं, जहाँ उत्तर अनुरोधित डेटा ढोता है।
- प्राप्तकर्ताओं को भेजने वाले के ऑफ़लाइन रहते काम करने में सक्षम होना चाहिए, इसलिए वे विवरण के लिए वापस कॉल करने पर निर्भर नहीं हो सकते।

## कब उपयोग न करें

- आप चाहते हैं कि प्राप्तकर्ता एक विशिष्ट कार्य करे। यह आशा करने के बजाय कि प्राप्तकर्ता डेटा से इरादा अनुमान लगाएगा, इसे एक [कमांड मैसेज](../कमांड-मैसेज/) से कहें।
- रोचक बात यह है कि कुछ हुआ और उसका समय, पूरा स्टेट नहीं। एक [इवेंट मैसेज](../इवेंट-मैसेज/) हल्का और स्पष्ट है।
- डेटा बड़ा है (छवियाँ, PDFs, बहु-megabyte निर्यात)। उसे कहीं और संग्रहीत करें और [क्लेम चेक](../क्लेम-चेक/) से एक संदर्भ भेजें।
- प्राप्तकर्ताओं को सोर्स के साथ मज़बूत, तत्काल संगति चाहिए। replicated दस्तावेज़ स्वभाव से अंततः सुसंगत हैं।
- डेटा संवेदनशील है और अधिकांश प्राप्तकर्ताओं को केवल कुछ फ़ील्ड चाहिए। पूर्ण दस्तावेज़ प्रसारित करना व्यक्तिगत डेटा को उन सिस्टम तक फैलाता है जिन्हें इसे कभी नहीं रखना चाहिए; प्रति उपभोक्ता एक फ़िल्टर किया दस्तावेज़ भेजें या एक [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/) उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्राप्तकर्ताओं को वह सब मिलता है जो उन्हें चाहिए, भेजने वाले को बिना वापस कॉल के | संदेश बड़े होते हैं, bandwidth, भंडारण, और broker सीमाओं का ख़र्च करते हुए |
| भेजने वाले और प्राप्तकर्ता समय और उद्देश्य में अलग हैं | हर प्राप्तकर्ता दस्तावेज़ के आकार पर निर्भर है, इसलिए स्कीमा बदलावों को सावधानी चाहिए |
| पूर्ण दस्तावेज़ replays और पुनर्निर्माण को सरल बनाते हैं | प्राप्तकर्ता ऐसी कॉपियाँ रखते हैं जो सोर्स के साथ अंततः सुसंगत हैं |
| वर्ज़न नंबर प्रसंस्करण को idempotent और क्रम-सहिष्णु बनाते हैं | पूर्ण रिकॉर्ड प्रसारित करना संवेदनशील डेटा को अति-साझा कर सकता है |
| point-to-point और publish-subscribe दोनों चैनलों पर काम करता है | प्राप्तकर्ताओं को तय करना होगा कि क्या बदला, क्योंकि दस्तावेज़ केवल बताता है कि क्या है |

केंद्रीय तनाव आत्मनिर्भरता और आकार के बीच है। दस्तावेज़ जितना पूर्ण, प्राप्तकर्ता भेजने वाले पर उतना कम निर्भर, और संदेश उतना भारी और व्यापक रूप से जुड़ा। एक पतला संदेश अनुबंध को छोटा रखता है लेकिन प्राप्तकर्ताओं को विवरण के लिए वापस कॉल करने को मजबूर करता है, जो उस समय coupling को फिर से लाता है जिसे messaging हटाने के लिए थी। एक अच्छा नियम है कि वह सब कुछ शामिल करें जो entity को एक इकाई के रूप में परिभाषित करता है, उसका वर्ज़न करें, और भारी संलग्नकों को बाहर ले जाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **फ़ॉर्मेट और डेटा का अलग-अलग वर्ज़न करें।** एक स्कीमा वर्ज़न प्राप्तकर्ता को बताता है कि कैसे parse करना है; एक प्रति-entity वर्ज़न उसे बताता है कि कॉपी उसके पास जो है उससे नई है या नहीं।
- **सहनशील पाठकों के लिए डिज़ाइन करें।** प्राप्तकर्ताओं को अज्ञात फ़ील्ड अनदेखा करने चाहिए और लापता वैकल्पिक फ़ील्ड के लिए डिफ़ॉल्ट देने चाहिए, ताकि भेजने वाला एक बड़े-धमाके वाले release को समन्वित किए बिना फ़ील्ड जोड़ सके।
- **आंशिक अपडेट से पूर्ण स्टेट को प्राथमिकता दें।** एक दस्तावेज़ जो कहता है “क़ीमत 129.00 में बदली” वास्तव में एक इवेंट है; जो प्राप्तकर्ता इसे चूक जाता है उसके पास पुनर्प्राप्ति का कोई तरीक़ा नहीं। पूर्ण दस्तावेज़ स्व-उपचारी हैं।
- **जब कई सिस्टम एक ही दस्तावेज़ों का आदान-प्रदान करते हैं तो एक canonical फ़ॉर्मेट उपयोग करें।** एक [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/) सिस्टम के हर जोड़े के लिए एक translator से बचाता है।
- **broker सीमाओं का ध्यान रखें।** उदाहरण के लिए, Amazon SQS संदेश आकार सीमित करता है, और बड़े संदेश हर उपभोक्ता को धीमा करते हैं। संपीड़ित करें, छाँटें, या एक claim check उपयोग करें।
- **transfer objects से अलग करें।** एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) एक प्रक्रिया-के-भीतर या RPC डेटा वाहक है; एक document message उसी प्रकार का वाहक है जो एक चैनल के ज़रिए asynchronously यात्रा करता है, अपनी डिलीवरी और versioning चिंताओं के साथ।
- **क्रम से बाहर और डुप्लिकेट डिलीवरी के साथ टेस्ट करें।** प्राप्तकर्ता को वर्ज़न 7, फिर वर्ज़न 6, फिर फिर से वर्ज़न 7 दें, और अंतिम स्टेट assert करें।

## ज्ञात उपयोग

- ANSI ASC X12 और UN/EDIFACT जैसे EDI मानक बिज़नेस दस्तावेज़ (ख़रीद ऑर्डर, इनवॉइस, अग्रिम शिपिंग सूचनाएँ) परिभाषित करते हैं जिनका व्यापारिक भागीदार संदेशों के रूप में आदान-प्रदान करते हैं।
- अपाचे काफ़्का के log-compacted topics आमतौर पर हर entity की नवीनतम पूर्ण स्टेट वितरित करने के लिए उपयोग होते हैं, उसके आइडेंटिफ़ायर से keyed।
- डिबेज़ियम जैसे change data capture टूल पंक्ति-स्तरीय बदलाव संदेश प्रकाशित करते हैं जिनमें बदलाव के बाद की पूरी पंक्ति शामिल होती है।
- SOAP और दूसरे request-reply protocols में उत्तर दस्तावेज़ ढोते हैं: एक query का परिणाम, XML या JSON के रूप में serialize किया।

## संबंधित पैटर्न

- [मैसेज](../मैसेज/): सामान्य पैटर्न; एक document message इसके इरादों में से एक है।
- [कमांड मैसेज](../कमांड-मैसेज/): प्राप्तकर्ता से एक कार्य करने को कहता है, जबकि एक दस्तावेज़ कार्य प्राप्तकर्ता पर छोड़ता है।
- [इवेंट मैसेज](../इवेंट-मैसेज/): एक तथ्य और उसका समय घोषित करता है; जब एक इवेंट पूर्ण स्टेट ढोता है, तो यह एक दस्तावेज़ में मिल जाता है।
- [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/): ऐसे इवेंट के लिए microservices शब्द जो प्राप्तकर्ताओं को स्थानीय कॉपियाँ रखने के लिए पर्याप्त डेटा ढोते हैं।
- [क्लेम चेक](../क्लेम-चेक/): बड़े दस्तावेज़ bodies को चैनल से बाहर रखता है।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): कई एप्लिकेशन में एक साझा दस्तावेज़ फ़ॉर्मेट।
- [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): एक दस्तावेज़ का प्रक्रिया-के-भीतर चचेरा भाई।
- [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/): सुनिश्चित करता है कि एक broker restart होने पर एक दस्तावेज़ न खोए।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Document Message”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DocumentMessage.html>
- Gregor Hohpe, “Message Construction”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageConstructionIntro.html>
- Martin Fowler, “What do you mean by 'Event-Driven'?”, martinfowler.com, 2017। event-carried state transfer का वर्णन करता है, जहाँ इवेंट दस्तावेज़ों के रूप में कार्य करते हैं। <https://martinfowler.com/articles/201701-event-driven.html>
- Ben Stopford, *Designing Event-Driven Systems*, O'Reilly, 2018। सर्विस के बीच डेटा साझा करने के लिए logs के उपयोग को कवर करता है। <https://www.confluent.io/designing-event-driven-systems/>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Data Transfer Object पैटर्न।
- Microsoft, “Asynchronous messaging options”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Wikipedia, “Electronic data interchange”। <https://en.wikipedia.org/wiki/Electronic_data_interchange>
