---
title: ओपन होस्ट सर्विस
slug: ओपन-होस्ट-सर्विस
category: domain-driven-design
kind: pattern
summary: एक bounded context के कई उपभोक्ताओं को एक सुपरिभाषित, प्रलेखित protocol दें, उनमें से हर एक के लिए एक विशेष एकीकरण बनाने के बजाय।
aliases:
  - ओपन होस्ट सर्विस
  - खुली होस्ट सेवा
  - ओएचएस
  - Open Host Service
  - OHS
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - api-design
  - integration
related:
  - पब्लिश्ड-लैंग्वेज
  - एंटी-करप्शन-लेयर
  - कन्फ़ॉर्मिस्ट
  - कस्टमर-सप्लायर
  - कॉन्टेक्स्ट-मैप
  - api-वर्ज़निंग
  - टॉलरेंट-रीडर
  - api-गेटवे
---
# ओपन होस्ट सर्विस

## सारांश

एक Open Host Service एक protocol है जिसे एक bounded context हर उस व्यक्ति के लिए खोलता है जिसे उसके साथ एकीकृत होना है: operations और डेटा आकारों का एक प्रलेखित, स्थिर समूह, उपभोक्ताओं के लिए डिज़ाइन किया और आंतरिक मॉडल से अलग रखा गया। हर नए उपभोक्ता के लिए एक एकबारगी अनुवादक लिखने के बजाय, upstream टीम एक सार्वजनिक interface बनाए रखती है और जब एक नई ज़रूरत कई के लिए सामान्य हो तो उसे विस्तारित करती है। यह “हर कोई हमारा डेटा चाहता है” का upstream का उत्तर है, और यह स्वाभाविक रूप से एक [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) के साथ जुड़ता है।

## अन्य नाम

ओएचएस (OHS), विशेष रूप से [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) diagrams पर, जहाँ इसे एक संबंध के upstream छोर पर एक label के रूप में लिखा जाता है।

## उद्देश्य

एक [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) के साथ एकीकृत होना सस्ता बनाएँ, एक अकेला सार्वजनिक protocol परिभाषित करके जो सभी उपभोक्ताओं की सेवा करता है, जबकि आंतरिक मॉडल को उसके पीछे विकसित होने के लिए स्वतंत्र रखें।

## समस्या

एक बढ़ती खुदरा कंपनी में एक inventory टीम की कल्पना करें। शुरुआत में, storefront को stock स्तर चाहिए, इसलिए inventory टीम ठीक उस आकार का एक endpoint जोड़ती है जो storefront माँगता है। फिर गोदाम सिस्टम आरक्षण events चाहता है, इसलिए वे गोदाम टीम की पसंद के अनुसार नामित fields वाला एक संदेश topic जोड़ते हैं। फिर marketplace एकीकरण एक रात्रि file चाहता है। फिर finance एक डेटाबेस view के ज़रिए मूल्यांकन डेटा चाहता है।

दो वर्ष बाद, inventory टीम सात एकीकरण बनाए रखती है, हर एक अपने डेटा आकारों, नामकरण परंपराओं, और विचित्रताओं के साथ। हर आंतरिक refactoring उनमें से एक को तोड़ती है। हर नए उपभोक्ता का मतलब एक और विशेष अनुवादक और एक और meeting है। बदतर, कई उपभोक्ता सीधे आंतरिक tables पढ़ते हैं, इसलिए टीम विभागों में एक बदलाव रोक के बिना एक column का नाम नहीं बदल सकती।

हर एकीकरण अपने आप में तर्कसंगत था। साथ में उन्होंने inventory मॉडल को एक साझा देनदारी में बदल दिया जिसे कोई बदल नहीं सकता। टीम को एक मुख्य द्वार चाहिए: एक protocol जो एक बार, सबके लिए डिज़ाइन किया गया हो, जो आंतरिक मॉडल को छिपाए और एक ज्ञात समय-सारणी पर बदले।

## संदर्भ और प्रभावी कारक

- **कई उपभोक्ता, समान ज़रूरतें।** जब तीन या अधिक टीमों को मोटे तौर पर एक ही क्षमताएँ चाहिए, तो विशेष एकीकरण मूल्य गुणा किए बिना कार्य गुणा करते हैं।
- **आंतरिक मॉडल को विकसित होते रहना चाहिए।** अगर उपभोक्ता आंतरिक tables या classes से जुड़ते हैं, तो upstream अपने domain को refactor करने की क्षमता खो देता है।
- **उपभोक्ता स्थिरता चाहते हैं।** उन्हें एक अनुबंध चाहिए जो शायद ही कभी, पूर्वानुमेय रूप से, और सूचना के साथ बदले।
- **हर अनुरोध एक protocol बदलाव का पात्र नहीं।** एक उपभोक्ता की वास्तव में अद्वितीय ज़रूरत उस उपभोक्ता द्वारा बेहतर संभाली जा सकती है, उदाहरण के लिए अपने अनुवाद के साथ।
- **एक सार्वजनिक protocol डिज़ाइन करने में सावधानी लगती है।** नामकरण, granularity, versioning, और दस्तावेज़ीकरण सभी को जान-बूझकर ध्यान चाहिए जो एक त्वरित endpoint को कभी नहीं मिलता।
- **protocol स्तर पर युग्मन अभी भी युग्मन है।** एक सार्वजनिक protocol एक वादा है; इसे तोड़ना सबके लिए महँगा है।

## समाधान

एक protocol परिभाषित करें जो आपके bounded context तक सर्विसों के एक समूह के रूप में पहुँच देता है। इसे हर उस व्यक्ति के लिए खोलें जिसे एकीकृत होना है। जब एक नए उपभोक्ता की एक ज़रूरत हो, तो protocol को बढ़ाएँ और विस्तारित करें ताकि वह सामान्य मामले को कवर करे, एक निजी पथ जोड़ने के बजाय। जब एक उपभोक्ता की वास्तव में असामान्य आवश्यकता हो, तो साझा protocol को विकृत करने के बजाय उस उपभोक्ता को अपनी तरफ़ एक एकबारगी अनुवादक उपयोग करने दें।

protocol एक [REST](https://en.wikipedia.org/wiki/REST) या gRPC API, event streams का एक समूह, या दोनों हो सकता है। तकनीक तीन गुणों से कम मायने रखती है: यह उपभोक्ताओं के लिए डिज़ाइन किया गया है, यह आंतरिक मॉडल से अलग है, और यह प्रलेखित और versioned है।

प्रतिभागी हैं:

- **Host संदर्भ**: upstream bounded context जो domain तर्क और डेटा का स्वामी है।
- **सार्वजनिक protocol**: वे operations और संदेश आकार जिन्हें उपभोक्ता उपयोग करते हैं, अक्सर एक OpenAPI या AsyncAPI दस्तावेज़ जैसी एक [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) में व्यक्त।
- **Protocol mapping**: host के अंदर कोड जो आंतरिक मॉडल और सार्वजनिक प्रतिनिधित्वों के बीच अनुवाद करता है। यह बाहर की ओर मुख वाली एक anti-corruption layer है, उपभोक्ताओं को आपके internals से और आपके internals को उपभोक्ताओं से बचाती हुई।
- **उपभोक्ता**: downstream संदर्भ। वे protocol के अनुरूप हो सकते हैं ([कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/) देखें) या अपनी [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) के ज़रिए इसका अनुवाद कर सकते हैं।
- **Versioning policy**: protocol कैसे बदलता है, पुराने versions कितने समय तक जीते हैं, और उपभोक्ताओं को कैसे बताया जाता है, इसके नियम।

एक Open Host Service एक रणनीतिक, संदर्भ-स्तरीय विचार है। यह एक [API गेटवे](../api-गेटवे/) के समान नहीं, जो एक infrastructure घटक है जो कई सर्विसों तक traffic route और सुरक्षित करता है। एक gateway एक Open Host Service के सामने हो सकता है, लेकिन gateway एक protocol को अच्छी तरह डिज़ाइन नहीं बनाता।

## संरचना

```mermaid
flowchart LR
    subgraph Host["Inventory context (host)"]
        Domain["Internal model<br/>StockItem, Reservation, Bin"]
        Mapping["Protocol mapping"]
        Protocol["Public protocol v1<br/>REST + events"]
        Domain --> Mapping --> Protocol
    end
    Storefront["Storefront<br/>(conformist)"] --> Protocol
    Warehouse["Warehouse system<br/>(own ACL)"] --> Protocol
    Marketplace["Marketplace sync"] --> Protocol
    Finance["Finance reporting"] --> Protocol
```

सभी उपभोक्ता उसी सार्वजनिक protocol के ज़रिए inventory संदर्भ तक पहुँचते हैं। आंतरिक रूप से टीम एक `StockItem` को कई aggregates में विभाजित कर सकती है, bins को tables के बीच ले जा सकती है, या आरक्षण तर्क फिर से लिख सकती है; जब तक protocol mapping अभी भी वही सार्वजनिक प्रतिनिधित्व उत्पन्न करती है, कोई उपभोक्ता ध्यान नहीं देता। हर उपभोक्ता फिर अपनी तरफ़ तय करता है कि protocol के अनुरूप हो या उसका अनुवाद करे।

## उदाहरण

inventory संदर्भ में गोदाम bins और आरक्षणों के साथ एक समृद्ध आंतरिक मॉडल है। इसका सार्वजनिक protocol एक सरल, उपभोक्ता-उन्मुख दृश्य उजागर करता है: प्रति SKU उपलब्धता, versioned resource आकारों के साथ। handler मानक `Request` और `Response` types उपयोग करता है, जो Node.js 18 और बाद, Deno, और Bun में काम करते हैं।

```typescript
// ----- Internal model: free to change -----
interface Bin {
  warehouseCode: string;
  binId: string;
  onHand: number;
  quarantined: boolean;
}

interface Reservation {
  orderId: string;
  quantity: number;
  expiresAt: Date;
}

class StockItem {
  constructor(
    readonly sku: string,
    private readonly bins: Bin[],
    private readonly reservations: Reservation[],
  ) {}

  sellableQuantity(at: Date): number {
    const onHand = this.bins.filter((b) => !b.quarantined).reduce((sum, b) => sum + b.onHand, 0);
    const reserved = this.reservations.filter((r) => r.expiresAt > at).reduce((sum, r) => sum + r.quantity, 0);
    return Math.max(0, onHand - reserved);
  }

  warehouses(): string[] {
    return [...new Set(this.bins.filter((b) => b.onHand > 0 && !b.quarantined).map((b) => b.warehouseCode))];
  }
}

interface StockRepository {
  findBySku(sku: string): Promise<StockItem | undefined>;
}

// ----- Public protocol v1: designed for consumers, documented, stable -----
export interface AvailabilityV1 {
  sku: string;
  available: number;
  status: "in_stock" | "low_stock" | "out_of_stock";
  shipsFrom: string[];
  asOf: string; // ISO 8601 timestamp
}

export interface ProblemV1 {
  type: string;
  title: string;
  status: number;
}

const LOW_STOCK_THRESHOLD = 5;

// ----- Protocol mapping: the only code that knows both shapes -----
function toAvailabilityV1(item: StockItem, at: Date): AvailabilityV1 {
  const available = item.sellableQuantity(at);
  return {
    sku: item.sku,
    available,
    status: available === 0 ? "out_of_stock" : available <= LOW_STOCK_THRESHOLD ? "low_stock" : "in_stock",
    shipsFrom: item.warehouses(),
    asOf: at.toISOString(),
  };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": status < 400 ? "application/json" : "application/problem+json" },
  });
}

export function createInventoryHost(repository: StockRepository, clock: () => Date = () => new Date()) {
  return async function handle(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/v1\/availability\/([A-Z0-9-]+)$/);
    if (request.method !== "GET" || !match) {
      return json({ type: "about:blank", title: "Not Found", status: 404 } satisfies ProblemV1, 404);
    }

    const item = await repository.findBySku(match[1]);
    if (!item) {
      return json({ type: "https://inventory.example.com/problems/unknown-sku", title: "Unknown SKU", status: 404 } satisfies ProblemV1, 404);
    }
    return json(toAvailabilityV1(item, clock()));
  };
}
```

एक उपभोक्ता कभी bins या आरक्षण देखे बिना protocol उपयोग करता है।

```typescript
const repository: StockRepository = {
  async findBySku(sku) {
    if (sku !== "TEE-BLK-M") return undefined;
    return new StockItem(
      sku,
      [
        { warehouseCode: "DAL1", binId: "A-14", onHand: 12, quarantined: false },
        { warehouseCode: "RNO2", binId: "C-02", onHand: 3, quarantined: true },
      ],
      [{ orderId: "ord_771", quantity: 9, expiresAt: new Date(Date.now() + 600_000) }],
    );
  },
};

const handle = createInventoryHost(repository);
const response = await handle(new Request("https://inventory.example.com/v1/availability/TEE-BLK-M"));
const availability = (await response.json()) as AvailabilityV1;
console.log(availability); // { sku: "TEE-BLK-M", available: 3, status: "low_stock", shipsFrom: ["DAL1"], ... }
```

जब inventory टीम बाद में प्रति-चैनल आवंटन प्रस्तुत करती है, तो वे `StockItem` को स्वतंत्र रूप से बदलते हैं। अगर marketplaces को आवंटन-जागरूक उपलब्धता चाहिए, तो टीम v1 में एक वैकल्पिक `channel` query parameter जोड़ती है, क्योंकि वह एक सामान्य ज़रूरत है। अगर केवल एक उपभोक्ता bins का एक कच्चा dump चाहता है, तो टीम मना करती है और सुझाव देती है कि वह उपभोक्ता events की सदस्यता ले और अपना view बनाए।

## कब उपयोग करें

- कई downstream संदर्भों को आपके साथ एकीकृत होना है, और उनकी ज़रूरतें काफ़ी अतिव्यापी हैं।
- आपका आंतरिक मॉडल तेज़ी से बदल रहा है और उपभोक्ताओं को उस मंथन से बचाने के लिए आपको एक स्थिर सतह चाहिए।
- उपभोक्ता आपके डेटाबेस या आंतरिक classes में पहुँच रहे हैं, और आपको उन्हें कुछ बेहतर देना है।
- आप एक platform या साझा-क्षमता टीम हैं जिसका काम एकीकृत होना है।
- आप अपना interface बाहरी भागीदारों या जनता को प्रकाशित करना चाहते हैं, जहाँ आप हर उपभोक्ता के साथ समन्वय नहीं कर सकते।

## कब उपयोग न करें

- आपके पास ठीक एक उपभोक्ता है और उसके साथ एक निकट कार्य संबंध है। एक अनुकूलित interface के साथ एक [पार्टनरशिप](../पार्टनरशिप/) या [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/) व्यवस्था सस्ती है।
- दोनों संदर्भ इतने गुँथे हैं कि एक छोटा साझा मॉडल बेहतर काम करता है; [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/) देखें।
- आपका domain मॉडल अभी खोजा जा रहा है और अवधारणात्मक स्तर पर साप्ताहिक बदलता है। एक protocol को बहुत जल्दी प्रकाशित करना ग़लत अवधारणाओं को जमा देता है।
- उपभोक्ताओं की ज़रूरतें गहराई से टकराती हैं। एक protocol जो उन सभी की सेवा करने की कोशिश करता है एक फूला हुआ समझौता बन जाता है; प्रति दर्शक अलग interfaces पर विचार करें, जैसे [बैकएंड्स फ़ॉर फ़्रंटएंड्स](../बैकएंड्स-फ़ॉर-फ़्रंटएंड्स/) में।
- एकीकरण वास्तव में आवश्यक नहीं। [सेपरेट वेज़](../सेपरेट-वेज़/) ईमानदार उत्तर हो सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रति उपभोक्ता एक के बजाय एक एकीकरण सतह | एक अच्छा सामान्य protocol डिज़ाइन करने में कौशल और समय लगता है |
| protocol के पीछे आंतरिक मॉडल स्वतंत्र रूप से refactor हो सकता है | protocol mapping बनाए रखने के लिए अतिरिक्त कोड है |
| उपभोक्ताओं को स्थिरता, दस्तावेज़ीकरण, और versioning मिलती है | एक सामान्य protocol हर व्यक्तिगत उपभोक्ता की थोड़ी कम अच्छी सेवा कर सकता है |
| नए उपभोक्ता meetings के बिना जुड़ते हैं | तोड़ने वाले बदलाव महँगे बनते हैं और एक version policy चाहिए |
| अनुबंध का स्पष्ट स्वामित्व | एकबारगी सुविधाएँ जोड़ने का दबाव समय के साथ protocol को फुला सकता है |

केंद्रीय तनाव सामान्यता बनाम फिट है। protocol जितना सामान्य, उतने अधिक उपभोक्ताओं की वह बिना बदलाव सेवा करता है, और उनमें से किसी की उतनी ही कम सटीक सेवा करता है। सामान्यता की ओर बहुत ज़ोर दें और protocol अस्पष्ट हो जाता है; हर उपभोक्ता के आगे झुकें और यह विशेष मामलों का एक ढेर बन जाता है। पैटर्न का अपना नियम एक अच्छा मार्गदर्शक है: protocol को उन ज़रूरतों के लिए विस्तारित करें जो सामान्य हैं, और एक असामान्य ज़रूरत वाले एक अकेले उपभोक्ता को अपनी तरफ़ अनुवाद करने दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सार्वजनिक types को आंतरिक types से अलग करें।** domain entities को कभी सीधे serialize न करें। mapping परत वह है जो आपको एक को दूसरे के बिना बदलने देती है।
- **स्पष्ट रूप से version करें।** version को path, एक header, या media type में रखें, और एक deprecation policy प्रकाशित करें। [API वर्ज़निंग](../api-वर्ज़निंग/) देखें।
- **योगात्मक बदलावों को डिफ़ॉल्ट बनाएँ।** नए वैकल्पिक fields और नए operations किसी को नहीं तोड़ने चाहिए, बशर्ते उपभोक्ता [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) दृष्टिकोण का अनुसरण करें।
- **protocol को एक Published Language के रूप में प्रलेखित करें।** उदाहरणों और त्रुटि प्रारूपों के साथ एक OpenAPI या AsyncAPI दस्तावेज़ protocol को जनजातीय ज्ञान से एक अनुबंध में बदलता है। RFC 9457 problem details जैसे मानक त्रुटि bodies मदद करते हैं।
- **consumer-driven contracts से सत्यापित करें।** [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) आपको बताते हैं कि उपभोक्ता वास्तव में protocol के किन हिस्सों पर निर्भर हैं, जो deprecation निर्णयों को सुरक्षित बनाता है।
- **अनुरोधों के साथ events भी दें।** कई उपभोक्ता poll करने के बजाय बदलावों पर प्रतिक्रिया करना चाहते हैं। उसी प्रलेखित protocol के ज़रिए [डोमेन इवेंट](../डोमेन-इवेंट/) प्रकाशित करना अक्सर भार और युग्मन घटाता है।
- **“एक और field” पर नज़र रखें।** protocol बदलावों की समीक्षा वैसे करें जैसे आप एक सार्वजनिक library release की करेंगे।

## ज्ञात उपयोग

- भुगतान, messaging, और source-hosting providers की सार्वजनिक वेब APIs (उदाहरण के लिए Stripe और GitHub REST APIs) Open Host Services के रूप में काम करती हैं: हर ग्राहक के लिए एक प्रलेखित, versioned protocol, आंतरिक भंडारण से अलग रखा।
- माइक्रोसर्विस संगठनों में आंतरिक platform टीमें आमतौर पर identity, inventory, या pricing जैसी एक क्षमता को सभी दूसरी टीमों के लिए एक अकेली versioned API और event stream के ज़रिए उजागर करती हैं।
- माइक्रोसॉफ़्ट का microservices के लिए domain विश्लेषण पर मार्गदर्शन यह वर्णित करते समय Open Host Service और Published Language उपयोग करता है कि bounded contexts कैसे एकीकृत होते हैं।

## संबंधित पैटर्न

- [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/): वह प्रलेखित भाषा जिसमें एक Open Host Service आमतौर पर बोलती है; दोनों अक्सर साथ उपयोग होते हैं।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): downstream की सुरक्षा; एक Open Host Service घटाती है कि एक ACL को कितना अनुवाद करना है।
- [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/): एक उपभोक्ता जो खुले protocol को सीधे अपनाता है; एक अच्छा protocol उसे एक सुरक्षित विकल्प बनाता है।
- [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/): एक संबंध जहाँ एक downstream की ज़रूरतें upstream की योजनाओं को संचालित करती हैं; एक Open Host Service कई downstreams की समान रूप से सेवा करती है।
- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): जहाँ OHS label संबंधों के upstream छोर से जुड़ा होता है।
- [API गेटवे](../api-गेटवे/): traffic routing और सुरक्षा के लिए infrastructure; यह एक Open Host Service उजागर कर सकता है लेकिन उसके डिज़ाइन की जगह नहीं लेता।
- [API वर्ज़निंग](../api-वर्ज़निंग/): उपभोक्ताओं को तोड़े बिना protocol विकसित करने की यांत्रिकी।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): उपभोक्ता-पक्ष अनुशासन जो protocol को योगात्मक रूप से बढ़ने देता है।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 14, “Maintaining Model Integrity”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 3, “Context Maps”, और अध्याय 13, “Integrating Bounded Contexts”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, अध्याय 4, “Integrating Bounded Contexts”। <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Microsoft, “Using domain analysis to model microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- DDD Crew, “Context Mapping” संदर्भ और cheat sheet। <https://github.com/ddd-crew/context-mapping>
- M. Nottingham, E. Wilde, और S. Dalal, “Problem Details for HTTP APIs”, RFC 9457, IETF, 2023। <https://www.rfc-editor.org/rfc/rfc9457>
- OpenAPI Initiative, “OpenAPI Specification”। <https://spec.openapis.org/oas/latest.html>
- Martin Fowler, “TolerantReader”, martinfowler.com, 2011। <https://martinfowler.com/bliki/TolerantReader.html>
