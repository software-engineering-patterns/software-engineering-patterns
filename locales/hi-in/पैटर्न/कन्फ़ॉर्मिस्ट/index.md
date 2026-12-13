---
title: कन्फ़ॉर्मिस्ट
slug: कन्फ़ॉर्मिस्ट
category: domain-driven-design
kind: pattern
summary: जब एक upstream टीम आपको समायोजित नहीं करेगी और अनुवाद की लागत उसकी बचत से अधिक है, तो जान-बूझकर upstream मॉडल को अपने रूप में अपनाएँ और अपना प्रयास कहीं और लगाएँ।
aliases:
  - अनुरूपवादी
  - कन्फ़ॉर्मिस्ट
  - Conformist
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - integration
related:
  - एंटी-करप्शन-लेयर
  - कस्टमर-सप्लायर
  - ओपन-होस्ट-सर्विस
  - पब्लिश्ड-लैंग्वेज
  - कॉन्टेक्स्ट-मैप
  - बाउंडेड-कॉन्टेक्स्ट
  - सेपरेट-वेज़
  - शेयर्ड-कर्नेल
---
# कन्फ़ॉर्मिस्ट

## सारांश

एक Conformist एक downstream टीम है जो जान-बूझकर एक upstream सिस्टम के मॉडल को, बिना अनुवाद परत के, अपने रूप में अपनाती है। upstream टीम के पास downstream टीम की ज़रूरतें पूरी करने का कोई कारण या क्षमता नहीं, इसलिए downstream टीम upstream मॉडल से लड़ना बंद करती है और सीधे उस पर बनाती है। यह सरलता और गति के लिए डिज़ाइन स्वतंत्रता का सौदा करती है, और यह एक विकल्प है जिसे आप [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) पर दर्ज करते हैं, न कि कुछ जो बस आपके साथ होता है।

## उद्देश्य

दो मॉडलों के बीच अनुवाद की लागत हटाएँ जब upstream मॉडल आपके उद्देश्यों के लिए पर्याप्त अच्छा है और आप उसे प्रभावित नहीं कर सकते, upstream की अवधारणाओं, नामों, और संरचना को अपने [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) की भाषा के रूप में स्वीकार करके।

## समस्या

मान लीजिए आप एक ऑनलाइन खुदरा विक्रेता के लिए एक returns portal बनाने वाली एक छोटी टीम चलाते हैं। ऑर्डर, line items, shipments, और refunds सभी किसी दूसरे विभाग के स्वामित्व वाले, या एक vendor से ख़रीदे, एक बड़े commerce platform में रहते हैं। वह platform अपनी शब्दावली के साथ एक API उजागर करता है: एक `Order` में `fulfillments` हैं, हर fulfillment में `fulfillment_line_items` हैं, और एक refund ऑर्डर से जुड़ा `refund` प्रकार का एक `transaction` है।

आपकी टीम एक साफ़ मॉडल का रेखाचित्र बनाती है: `ReturnLines` के साथ एक `Return` aggregate, एक `Parcel`, और एक `Reimbursement`। इसका उपयोग करने के लिए, आपको हर आने वाले ऑर्डर और हर जाने वाले refund का दोनों मॉडलों के बीच अनुवाद करना होगा। आप हफ़्तों के mapping कोड, साथ में tests, साथ में हर बार platform के एक field जोड़ने पर निरंतर रखरखाव का अनुमान लगाते हैं।

आप platform टीम से उनकी API में एक “return” अवधारणा जोड़ने को कहते हैं। वे विनम्रता से मना करते हैं: वे दर्जनों उपभोक्ताओं की सेवा करते हैं, आपका portal एक छोटा है, और उनका roadmap अगले वर्ष के लिए भरा है। अगर यह एक vendor उत्पाद है, तो आपको एक meeting भी नहीं मिलती।

अब आपके सामने एक वास्तविक निर्णय है। आप एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) बना सकते हैं और अपने मॉडल के स्वामी हो सकते हैं, या आप स्वीकार कर सकते हैं कि, एक returns portal के लिए, ऑर्डर और refunds का platform का दृष्टिकोण पूरी तरह पर्याप्त है और बस उसे उपयोग करें। दूसरा विकल्प Conformist पैटर्न है।

## संदर्भ और प्रभावी कारक

- **संबंध एक-दिशात्मक है।** upstream टीम आप पर निर्भर नहीं है और आपके लिए बदलने का कोई प्रोत्साहन नहीं। एक [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/) संबंध, जहाँ आपकी ज़रूरतें उनके roadmap को आकार देती हैं, उपलब्ध नहीं।
- **अनुवाद महँगा है।** एक अनुवाद परत कोड है जिसे आपको लिखना, परखना, और हर upstream बदलाव के साथ तालमेल में रखना है। यह तभी उचित है जब आपका अपना मॉडल आपको कुछ ख़रीदे।
- **upstream मॉडल अच्छा हो सकता है।** परिपक्व platforms अक्सर वर्षों का domain ज्ञान encode करते हैं। उनका मॉडल उससे बेहतर हो सकता है जो आपकी टीम एक तिमाही में गढ़ेगी।
- **आपका संदर्भ रणनीतिक नहीं हो सकता।** अगर downstream सिस्टम एक supporting या generic क्षमता है, तो एक विशेष मॉडल शायद ही कभी वहाँ है जहाँ आपका प्रतिस्पर्धी लाभ है।
- **अनुरूपता फैलती है।** एक बार आप upstream अवधारणाएँ अपनाते हैं, वे आपके डेटाबेस schema, UI labels, और बातचीत में दिखती हैं। बाद में अपना मन बदलना महँगा है।
- **upstream बदलाव आपके बदलाव बनते हैं।** एक अनुवाद परत के बिना, upstream का हर तोड़ने वाला बदलाव सीधे आपके कोड में फैलता है।

## समाधान

स्पष्ट रूप से, अपने bounded context में upstream मॉडल अपनाना चुनें। domain के उन हिस्सों के लिए जिन्हें आप साझा करते हैं, upstream के entity नाम, पहचानकर्ता, और संबंधों को अपनी [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) के रूप में उपयोग करें। एक समानांतर मॉडल गढ़ने के बजाय उस मॉडल के ऊपर अपना तर्क लिखें।

अनुरूपता पूर्ण या आंशिक हो सकती है। पूर्ण अनुरूपता में, आपके domain types upstream types हैं (अक्सर upstream के schema से उत्पन्न)। आंशिक अनुरूपता में, आप साझा अवधारणाओं के लिए upstream मॉडल अपनाते हैं और अपना मॉडल केवल उन अवधारणाओं के लिए रखते हैं जो upstream में बिल्कुल नहीं हैं, जैसे एक return कारण या एक निरीक्षण परिणाम।

प्रतिभागी हैं:

- **Upstream संदर्भ**: मॉडल का स्वामी है और उसे प्रकाशित करता है, अक्सर एक [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/) और कभी-कभी एक [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) के ज़रिए।
- **Conformist downstream संदर्भ**: upstream मॉडल को सीधे उपभोग करता है और उसे केवल उन अवधारणाओं से विस्तारित करता है जो upstream में नहीं हैं।
- **पतला client**: एक छोटा module जो डेटा का नाम बदले या आकार बदले बिना transport चिंताएँ (प्रमाणीकरण, pagination, पुनः प्रयास) करता है।
- **Context map प्रविष्टि**: एक लिखित रिकॉर्ड कि यह संबंध Conformist है, क्यों, और क्या पुनर्विचार trigger करेगा।

Evans विकल्प को एक दबाव मुक्ति वाल्व के रूप में प्रस्तुत करते हैं: जब upstream आपसे आधे रास्ते नहीं मिलेगा और एक Anti-Corruption Layer उचित नहीं, तो अनुरूप होना upstream को आपका डिज़ाइन आकार देने देने की क़ीमत पर अनुवाद की जटिलता हटाता है। मुख्य शब्द जान-बूझकर है। टीमें हर समय अनुरूपता में भटकती हैं; पैटर्न इसे खुली आँखों से चुनने के बारे में है।

## संरचना

```mermaid
flowchart LR
    subgraph Upstream["Commerce platform (upstream)"]
        API["Orders API<br/>Order, Fulfillment, Transaction"]
    end
    subgraph Downstream["Returns portal (conformist)"]
        Client["Thin client<br/>auth, paging, retries"]
        Logic["Return logic<br/>uses Order, Fulfillment as-is"]
        Own["Own concepts<br/>ReturnReason, Inspection"]
    end
    API -- "upstream model, unchanged" --> Client
    Client --> Logic
    Own --> Logic
```

डेटा upstream API से एक पतले client के ज़रिए बहता है जो केवल transport संभालता है। return तर्क सीधे upstream types पर काम करता है। downstream टीम केवल उन अवधारणाओं के types स्वयं डिज़ाइन करती है जिन्हें upstream बिल्कुल मॉडल नहीं करता। इसकी तुलना एक Anti-Corruption Layer से करें, जहाँ एक अनुवादक client और तर्क के बीच बैठेगा और हर type का आकार बदलेगा।

## उदाहरण

returns portal commerce platform के ऑर्डर मॉडल के अनुरूप है। यह platform के types का पुन: उपयोग करता है (यहाँ हाथ से घोषित; व्यवहार में आप उन्हें platform के OpenAPI दस्तावेज़ से उत्पन्न करेंगे) और केवल वह जोड़ता है जो platform में नहीं।

```typescript
// Upstream types, mirrored exactly. Field names stay in the platform's snake_case on purpose.
export interface PlatformLineItem {
  id: number;
  sku: string;
  title: string;
  quantity: number;
  price: string; // decimal string, as the platform sends it
}

export interface PlatformFulfillment {
  id: number;
  status: "pending" | "success" | "cancelled" | "failure";
  line_items: PlatformLineItem[];
  created_at: string;
}

export interface PlatformOrder {
  id: number;
  name: string; // human order number, for example "#1042"
  currency: string;
  fulfillments: PlatformFulfillment[];
}

export interface PlatformRefundRequest {
  order_id: number;
  note: string;
  refund_line_items: { line_item_id: number; quantity: number; restock_type: "return" | "no_restock" }[];
}

// Thin client: transport only, no renaming or reshaping.
export class CommercePlatformClient {
  constructor(private readonly baseUrl: string, private readonly token: string) {}

  async getOrder(orderId: number): Promise<PlatformOrder> {
    return this.request<PlatformOrder>(`/orders/${orderId}`);
  }

  async createRefund(refund: PlatformRefundRequest): Promise<{ id: number }> {
    return this.request<{ id: number }>(`/orders/${refund.order_id}/refunds`, {
      method: "POST",
      body: JSON.stringify({ refund }),
    });
  }

  private async request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${this.baseUrl}${path}`, {
      ...init,
      headers: { "content-type": "application/json", authorization: `Bearer ${this.token}` },
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Commerce platform responded ${response.status} for ${path}`);
    return (await response.json()) as T;
  }
}
```

downstream तर्क platform की भाषा बोलता है। केवल वे अवधारणाएँ जो platform में नहीं हैं, return कारण और निरीक्षण परिणाम, returns टीम द्वारा डिज़ाइन की गई हैं।

```typescript
// Concepts the upstream does not model: these are ours.
export type ReturnReason = "damaged" | "wrong_item" | "no_longer_needed" | "size_issue";
export type InspectionOutcome = "resellable" | "damaged_in_transit" | "customer_damage";

export interface ReturnRequest {
  orderId: number;
  lineItemId: number; // the platform's identifier, used as-is
  quantity: number;
  reason: ReturnReason;
}

export class ReturnWindowClosedError extends Error {}

const RETURN_WINDOW_DAYS = 30;

export class ReturnsService {
  constructor(private readonly platform: CommercePlatformClient, private readonly now: () => Date = () => new Date()) {}

  async approveReturn(request: ReturnRequest, inspection: InspectionOutcome): Promise<{ refundId: number }> {
    const order = await this.platform.getOrder(request.orderId);

    // Work directly with the upstream structure: fulfillments contain line items.
    const fulfillment = order.fulfillments.find(
      (f) => f.status === "success" && f.line_items.some((li) => li.id === request.lineItemId),
    );
    if (!fulfillment) throw new Error(`Line item ${request.lineItemId} was never shipped on order ${order.name}`);

    const ageDays = (this.now().getTime() - Date.parse(fulfillment.created_at)) / 86_400_000;
    if (ageDays > RETURN_WINDOW_DAYS) throw new ReturnWindowClosedError(`Order ${order.name} is outside the return window`);

    const refund = await this.platform.createRefund({
      order_id: order.id,
      note: `Return: ${request.reason}, inspection: ${inspection}`,
      refund_line_items: [
        {
          line_item_id: request.lineItemId,
          quantity: request.quantity,
          restock_type: inspection === "resellable" ? "return" : "no_restock",
        },
      ],
    });
    return { refundId: refund.id };
  }
}

// Usage
const service = new ReturnsService(new CommercePlatformClient("https://commerce.example.com/api/2024-10", "secret-token"));
await service.approveReturn({ orderId: 5012, lineItemId: 88123, quantity: 1, reason: "size_issue" }, "resellable");
```

देखें क्या अनुपस्थित है: कोई `toDomain` या `fromDomain` mapping फ़ंक्शन नहीं, platform के ऑर्डर की छाया बनाता कोई समानांतर `Return` aggregate नहीं। लागत भी दिखती है: अगर platform `line_items` का नाम बदलता है या `price` को एक string से एक object में बदलता है, तो यह कोड बदलता है। base URL में API version pin करना समय ख़रीदता है, लेकिन प्रतिरक्षा नहीं।

## कब उपयोग करें

- upstream टीम आपकी ज़रूरतों को समायोजित नहीं कर सकती या नहीं करेगी, उदाहरण के लिए एक vendor उत्पाद, एक बड़ा साझा platform, या एक नियामक-परिभाषित interface।
- upstream मॉडल उचित रूप से साफ़ है और आपके use cases के लिए पर्याप्त फिट है।
- आपका bounded context एक supporting या generic क्षमता है, आपका [कोर डोमेन](../कोर-डोमेन/) नहीं।
- एक Anti-Corruption Layer की लागत (अनुवादों का निर्माण, परीक्षण, और रखरखाव) स्पष्ट रूप से एक स्वतंत्र मॉडल के लाभ से अधिक है।
- आपको जल्दी ship करना है और upstream API स्थिर और versioned है।
- upstream एक सुप्रलेखित [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) देता है, इसलिए अनुरूप होने का मतलब एक विचित्रता के बजाय एक मानक अपनाना है।

## कब उपयोग न करें

- downstream संदर्भ आपका core domain है। किसी और के मॉडल को अपने सबसे मूल्यवान तर्क को आकार देने देना वह चीज़ दे देता है जिसमें आपको सर्वश्रेष्ठ होना है।
- upstream मॉडल भ्रमित करने वाला, legacy-आकार का, या अतिभारित fields से भरा है। एक गड़बड़ के अनुरूप होना गड़बड़ फैलाता है; एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) उपयोग करें।
- आप upstream पर वास्तविक प्रभाव पा सकते हैं। इसके बजाय एक [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/) संबंध पर बातचीत करें।
- upstream अक्सर और बिना सूचना के बदलता है, इसलिए प्रत्यक्ष युग्मन लगातार टूटने का कारण बनेगा।
- आप परस्पर विरोधी मॉडलों वाले कई upstreams पर निर्भर हैं। आप एक साथ उन सभी के अनुरूप नहीं हो सकते।
- एकीकरण कम मूल्य देता है। [सेपरेट वेज़](../सेपरेट-वेज़/) पर विचार करें और इसे छोड़ दें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| लिखने, परखने, या बनाए रखने के लिए कोई अनुवाद परत नहीं | आपका डिज़ाइन उन निर्णयों से बाधित है जिन्हें आप नियंत्रित नहीं करते |
| तेज़ डिलीवरी, विशेष रूप से शुरुआत में | upstream तोड़ने वाले बदलाव सीधे आपके कोड पर लगते हैं |
| upstream टीम और उसके दस्तावेज़ीकरण के साथ साझा शब्दावली | आपके लिए मायने रखने वाली अवधारणाएँ upstream मॉडल में अटपटी या अनुपस्थित हो सकती हैं |
| upstream में पहले से encode domain ज्ञान से लाभ | एक बार upstream मॉडल आपके schema और UI में फैल जाए तो उलटना कठिन |
| mapping ग़लतियों से कम bugs | चुपचाप एक vendor पर निर्भरता ([vendor lock-in](https://en.wikipedia.org/wiki/Vendor_lock-in)) में बदल सकता है |

केंद्रीय तनाव स्वायत्तता बनाम प्रयास है। एक स्वतंत्र मॉडल आपको अपने domain को सटीक रूप से व्यक्त करने की स्वतंत्रता देता है, लेकिन इसकी लागत एक अनुवाद परत है जिसे कभी देखभाल की ज़रूरत बंद नहीं होती। अनुरूप होना आपको वह प्रयास वापस देता है लेकिन डिज़ाइन प्राधिकार किसी ऐसे को सौंपता है जो आपकी ज़रूरतें नहीं जानता या परवाह नहीं करता। निर्णायक प्रश्न यह है कि आपका भिन्नताकारी मूल्य कहाँ रहता है। अगर downstream संदर्भ एक commodity है, तो अनुरूप हों और आगे बढ़ें। अगर यह वहाँ है जहाँ आप प्रतिस्पर्धा करते हैं, तो अनुवाद के लिए भुगतान करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इसे लिखें।** Conformist संबंध को context map पर कारण और उन शर्तों के साथ दर्ज करें जो इसे बदलेंगी (“अगर हम exchanges देना शुरू करें, तो फिर से विचार करें”)।
- **types उत्पन्न करें।** जब upstream एक schema (OpenAPI, JSON Schema, Protocol Buffers) प्रकाशित करता है, तो हाथ से कॉपी करने के बजाय उससे अपने types उत्पन्न करें। हाथ से कॉपी किए types भटकते हैं।
- **वैसे भी एक पतला जोड़ रखें।** transport चिंताओं के लिए एक छोटा client module कम लागत का है और अगर संबंध बदले तो बाद में अनुवाद प्रस्तुत करने के लिए आपको एक जगह देता है।
- **versions pin करें और changelogs देखें।** एक versioned API के अनुरूप होना एक unversioned के अनुरूप होने से कहीं सुरक्षित है। deprecation सूचनाओं की सदस्यता लें।
- **सहनशीलता से पढ़ें।** उन fields को अनदेखा करें जिन्हें आप उपयोग नहीं करते ताकि योगात्मक upstream बदलाव आपको न तोड़ें ([टॉलरेंट रीडर](../टॉलरेंट-रीडर/) देखें)।
- **वास्तविक अनुबंध के विरुद्ध परखें।** contract tests या दर्ज responses production से पहले upstream बदलाव पकड़ते हैं।
- **आंशिक अनुरूपता सामान्य है।** साझा अवधारणाओं पर अनुरूप हों, उन अवधारणाओं के स्वामी बनें जो upstream में नहीं। उन स्वामित्व वाली अवधारणाओं को स्पष्ट रूप से अलग रखें ताकि कोई उन्हें upstream fields न समझे।

## ज्ञात उपयोग

- बड़े commerce, CRM, या ERP platforms पर बने applications आमतौर पर platform के object मॉडल (ऑर्डर, खाते, अवसर, सामग्री) को सीधे अपनाते हैं, क्योंकि वे vendors अपने मॉडलों को व्यक्तिगत ग्राहकों के लिए अनुकूलित नहीं करते।
- भुगतान नेटवर्कों या कर अधिकारियों के साथ एकीकृत करने वाली टीमें आमतौर पर बाहरी रूप से परिभाषित संदेश प्रारूपों के अनुरूप होती हैं, क्योंकि मानक के साथ कोई बातचीत नहीं।
- एवन्स अनुरूपता को एक सामान्य, कभी-कभी बुद्धिमान, प्रतिक्रिया के रूप में वर्णित करते हैं जब एक टीम एक ठोस मॉडल वाले एक बड़े तैयार घटक पर निर्भर होती है।

## संबंधित पैटर्न

- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): विकल्प जब upstream मॉडल आपके को नुक़सान पहुँचाएगा; आप अनुरूप होने के बजाय अनुवाद करते हैं।
- [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/): वह संबंध जो आप पसंद करेंगे, जहाँ upstream आपकी ज़रूरतों के लिए योजना बनाता है; Conformist वह है जो तब बचता है जब वह उपलब्ध न हो।
- [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/): एक upstream जो एक साफ़, स्थिर protocol देता है अनुरूप होना कहीं सुरक्षित बनाता है।
- [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/): एक प्रलेखित, साझा भाषा के अनुरूप होना एक तदर्थ मॉडल के अनुरूप होने से कम जोखिम भरा है।
- [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/): दो टीमें एक मॉडल का हिस्सा साझा करती हैं और उसे संयुक्त रूप से बदलती हैं; एक Conformist मॉडल साझा करता है लेकिन उसमें उसकी कोई आवाज़ नहीं।
- [सेपरेट वेज़](../सेपरेट-वेज़/): बिल्कुल एकीकृत न करने का विकल्प, जब एकीकरण का मूल्य कम हो।
- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): जहाँ Conformist संबंध दर्ज किया जाता है।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): वह सीमा जिसकी भाषा आप उधार लेना चुन रहे हैं।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 14, “Maintaining Model Integrity”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 3, “Context Maps”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016।
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, अध्याय 4, “Integrating Bounded Contexts”। <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- DDD Crew, “Context Mapping” संदर्भ और cheat sheet। <https://github.com/ddd-crew/context-mapping>
- Microsoft, “Using domain analysis to model microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Martin Fowler, “BoundedContext”, martinfowler.com, 2014। <https://martinfowler.com/bliki/BoundedContext.html>
- Wikipedia, “Domain-driven design”। <https://en.wikipedia.org/wiki/Domain-driven_design>
