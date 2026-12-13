---
title: एंटी-करप्शन लेयर
slug: एंटी-करप्शन-लेयर
category: microservices
kind: pattern
summary: अपने मॉडल और एक विदेशी या legacy सिस्टम के बीच एक अनुवाद परत रखें, ताकि दूसरे सिस्टम की अवधारणाएँ, कोड, और विचित्रताएँ आपके डिज़ाइन में रिसने के बजाय सीमा पर रुक जाएँ।
aliases:
  - एंटी-करप्शन लेयर
  - भ्रष्टाचार-रोधी परत
  - दूषण-रोधी परत
  - एसीएल
  - Anti-Corruption Layer
  - ACL
  - Anticorruption Layer
tags:
  - domain-driven-design
  - integration
  - legacy-modernization
  - microservices
  - bounded-context
related:
  - बाउंडेड-कॉन्टेक्स्ट
  - कॉन्टेक्स्ट-मैप
  - कन्फ़ॉर्मिस्ट
  - ओपन-होस्ट-सर्विस
  - पब्लिश्ड-लैंग्वेज
  - अडैप्टर
  - फ़साड
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
---
# एंटी-करप्शन लेयर

## सारांश

एक दूषण-रोधी परत (ACL) एक सीमा component है जो आपके मॉडल और उस दूसरे सिस्टम के मॉडल के बीच अनुवाद करता है जिसके साथ आपको एकीकृत होना है, आमतौर पर एक legacy application या एक तृतीय-पक्ष प्लेटफ़ॉर्म। आपका कोड परत से आपकी शब्दावली में बात करता है; परत दूसरे सिस्टम से उसकी शब्दावली में बात करती है और दोनों दिशाओं में परिवर्तित करती है। जब दूसरा सिस्टम बदलता है या बदल दिया जाता है, तो क्षति एक स्थान में सीमित रहती है।

## अन्य नाम

एसीएल (ACL)। एरिक इवांस की *Domain-Driven Design* इसे “Anticorruption Layer” लिखती है। संक्षिप्त नाम को पहुँच नियंत्रण सूचियों (access control lists) से भ्रमित न करें।

## उद्देश्य

एक [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) को उस सिस्टम के मॉडल से अलग करें जिस पर वह निर्भर है, ताकि आप अपना मॉडल साफ़ डिज़ाइन कर सकें भले ही दूसरे सिस्टम का मॉडल अटपटा, पुराना, या आपके नियंत्रण से बाहर हो।

## समस्या

आप ग्राहकों के लिए shipments ट्रैक करने वाली एक नई fulfillment सर्विस बना रहे हैं। कंपनी के orders और warehouse संचालन अभी भी एक बीस साल पुराने [enterprise resource planning](https://en.wikipedia.org/wiki/Enterprise_resource_planning) (ERP) सिस्टम पर चलते हैं, और अगले दो वर्षों के लिए fulfillment को उससे shipment स्थिति पढ़नी होगी।

ERP का एकीकरण API इस तरह के रिकॉर्ड लौटाता है:

```json
{ "ORDNO": "0000481516", "STAT": "03", "WHSE": "W2", "SHPDT": "00000000",
  "CARR": "UPSG", "TRKNO": "", "LINES": [{ "ITMNO": "TOOL-0042", "QTY": "0005", "UOM": "EA" }] }
```

स्थिति `"03"` का मतलब “picked” है, जब तक warehouse `W9` न हो, जहाँ ऐतिहासिक कारणों से इसका मतलब “स्टॉक में लौटाया गया” है। `"00000000"` की shipping तिथि का मतलब “ship नहीं हुआ” है। मात्राएँ शून्य-भरी strings हैं। carrier कोड एक तालिका से चार-अक्षर का स्मृति-सहायक है जिसे ERP टीम एक spreadsheet में बनाए रखती है।

एकीकृत करने का सबसे तेज़ तरीक़ा इन रिकॉर्डों को सीधे उपयोग करना है: `STAT` को इधर-उधर भेजें, ग्राहक सूचना कोड में इसकी तुलना `"03"` से करें, tracking पृष्ठ में `SHPDT` parse करें, और तीन अलग स्थानों पर carriers खोजें। एक वर्ष के भीतर, नई सर्विस ERP कोडों से भरी है। आपके domain विशेषज्ञ “परिवहन में shipments” के बारे में बात करते हैं, लेकिन कोड “एक nonzero SHPDT के साथ STAT 04” के बारे में बात करता है। नई सर्विस चुपचाप पुरानी का एक विस्तार बन गई है। जब ERP अंततः बदला जाता है, तो उनमें से हर स्थान को बदलना होगा, और किसी को याद नहीं कि `W9` विशेष क्यों है।

## संदर्भ और प्रभावी कारक

- **आप दूसरे सिस्टम को बदल नहीं सकते।** यह किसी दूसरी टीम, एक vendor, या अतीत का है।
- **आपको फिर भी इसका डेटा और व्यवहार चाहिए।** एकीकरण वैकल्पिक नहीं है।
- **आपके मॉडल को आपके domain को दर्शाना चाहिए।** fulfillment की अपनी [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) है, और ERP की भाषा को प्रतिबिंबित करने वाला कोड उसे घिसता है।
- **दूसरा सिस्टम बदलेगा या ग़ायब होगा।** आधुनिकीकरण प्रयासों का उद्देश्य आमतौर पर legacy सिस्टम को सेवानिवृत्त करना होता है, इसलिए एकीकरण को बदलना आसान होना चाहिए।
- **अनुवाद में प्रयास और latency लगती है।** mapping कोड की एक परत लिखने, टेस्ट करने, और चलाने को अधिक कोड है।
- **अर्थ सूक्ष्म हैं।** सबसे कठिन हिस्सा fields का नाम बदलना नहीं, अलग अर्थों का मिलान करना है (क्या “shipped” माना जाता है, कौन सा warehouse एक वापसी का मालिक है)।

## समाधान

एक परत बनाएँ जो आपके सीमित संदर्भ की हो और उसके और बाहरी सिस्टम के बीच बैठे। आपके संदर्भ के अंदर, सब कुछ आपके मॉडल में व्यक्त होता है। परत का काम आपके मॉडल के interfaces देना है, बाहरी सिस्टम को कॉल करके और अनुवाद करके लागू।

इवांस परत को आमतौर पर तीन प्रकार के टुकड़ों से बनी बताते हैं, जो प्रतिभागियों पर map होते हैं:

- **Domain-सामने interface (port)**: आपके मॉडल की शब्दावली में परिभाषित एक interface, जैसे `ShipmentTracking`। आपका application कोड केवल इस पर निर्भर करता है।
- **Facade**: बाहरी सिस्टम के लिए एक सरलीकृत client जो उसका protocol, प्रमाणीकरण, paging, और त्रुटि प्रारूप छिपाता है। यह अभी भी बाहरी मॉडल बोलता है। [फ़साड](../फ़साड/) देखें।
- **Translator**: शुद्ध फ़ंक्शन जो बाहरी रिकॉर्डों और कोडों को आपके domain objects में, और आपके commands को बाहरी requests में बदलते हैं। यहीं अर्थ संबंधी निर्णय रहते हैं।
- **Adapter**: वह class जो facade और translator को जोड़कर आपका port लागू करती है। [अडैप्टर](../अडैप्टर/) देखें।
- **बाहरी सिस्टम**: legacy या तृतीय-पक्ष सिस्टम, अपरिवर्तित।

परत आपकी सर्विस के अंदर चल सकती है, जो एक उपभोक्ता के लिए सामान्य मामला है, या एक अलग सर्विस के रूप में जब कई नई सर्विसों को एक ही अनुवाद चाहिए। माइक्रोसॉफ़्ट का एज़्योर आर्किटेक्चर सेंटर दोनों विकल्पों का वर्णन करता है और नोट करता है कि एक अलग सर्विस एक नेटवर्क hop और scale और संचालित करने को कुछ और जोड़ती है।

ACL एक [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) पर संबंधों में से एक है, और इसे विरोधाभास से समझना सबसे आसान है। एक [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/) downstream टीम हार मानकर upstream मॉडल को जैसा है अपनाती है: सस्ता, और ठीक जब upstream मॉडल अच्छा हो। एक [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) के साथ एक [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/) upstream पक्ष है जो स्वयं को उपभोग में आसान बनाता है। एक ACL downstream टीम का रक्षात्मक चुनाव है जब upstream मॉडल ख़राब फ़िट हो और upstream नहीं बदलेगा। यह एक [अडैप्टर](../अडैप्टर/) से भी अधिक है: एक adapter एक interface को दूसरे में बदलता है, जबकि एक ACL एक मॉडल को दूसरे में बदलती है, अक्सर कई interfaces में और वास्तविक अर्थ संबंधी निर्णयों के साथ। और यह एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) से अधिक है, जो केवल parsing को बदलाव के प्रति लचीला बनाता है; एक ACL बदलती है कि डेटा आपकी शब्दावली में क्या मतलब रखता है।

## संरचना

```mermaid
flowchart LR
    subgraph Fulfillment context
        APP[Notification and tracking code] --> PORT[ShipmentTracking port]
        subgraph Anti-corruption layer
            AD[ErpShipmentTracking adapter] --> TR[ErpShipmentTranslator]
            AD --> FA[ErpClient facade]
        end
        PORT -.implemented by.-> AD
    end
    FA -->|ERP records and codes| ERP[(Legacy ERP)]
```

application कोड `ShipmentTracking` port को कॉल करता है और `"in-transit"` जैसी स्थितियों वाले `Shipment` objects प्राप्त करता है। adapter facade के ज़रिए कच्चे रिकॉर्ड लाता है और उन्हें translator को सौंपता है। हर ERP कोड, भरी हुई string, और warehouse अपवाद धराशायी सीमा के अंदर संभाला जाता है। परत के बाईं ओर कुछ भी एक ERP type import नहीं करता।

## उदाहरण

fulfillment संदर्भ का अपना मॉडल छोटा है और उसकी अपनी भाषा में व्यक्त है:

```typescript
// fulfillment/domain/shipment.ts
export type ShipmentStatus = "awaiting-pick" | "picked" | "in-transit" | "returned" | "canceled" | "on-hold";

export interface Shipment {
  orderId: string;
  status: ShipmentStatus;
  shippedOn: Date | null;
  carrier: { name: string; trackingUrl: string | null } | null;
  items: Array<{ sku: string; quantity: number }>;
}

export interface ShipmentTracking {
  forOrder(orderId: string): Promise<Shipment | null>;
  requestCancellation(orderId: string, reason: "customer-request" | "fraud"): Promise<void>;
}
```

facade ERP का protocol जानता है लेकिन उसके डेटा की व्याख्या करने का कोई प्रयास नहीं करता:

```typescript
// fulfillment/erp-acl/erp-client.ts
export interface ErpOrderRecord {
  ORDNO: string;
  STAT: string;
  WHSE: string;
  SHPDT: string;
  CARR: string;
  TRKNO: string;
  LINES: Array<{ ITMNO: string; QTY: string; UOM: string }>;
}

export class ErpClient {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async getOrder(erpOrderNumber: string): Promise<ErpOrderRecord | null> {
    const response = await fetch(`${this.baseUrl}/api/ord/${erpOrderNumber}`, {
      headers: { "x-api-key": this.apiKey },
      signal: AbortSignal.timeout(3_000),
    });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`ERP returned ${response.status}`);
    return (await response.json()) as ErpOrderRecord;
  }

  async submitHold(erpOrderNumber: string, holdCode: string): Promise<void> {
    const response = await fetch(`${this.baseUrl}/api/ord/${erpOrderNumber}/hold`, {
      method: "POST",
      headers: { "x-api-key": this.apiKey, "content-type": "application/json" },
      body: JSON.stringify({ HOLDCD: holdCode }),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`ERP hold failed with ${response.status}`);
  }
}
```

translator ERP के बारे में हर अर्थ संबंधी निर्णय रखता है, शुद्ध फ़ंक्शनों में जिन्हें टेस्ट करना आसान है:

```typescript
// fulfillment/erp-acl/erp-shipment-translator.ts
import type { Shipment, ShipmentStatus } from "../domain/shipment.js";
import type { ErpOrderRecord } from "./erp-client.js";

const CARRIERS: Record<string, { name: string; tracking: (n: string) => string }> = {
  UPSG: { name: "UPS Ground", tracking: (n) => `https://www.ups.com/track?tracknum=${n}` },
  FDXE: { name: "FedEx Express", tracking: (n) => `https://www.fedex.com/fedextrack/?trknbr=${n}` },
  LTL1: { name: "Regional freight", tracking: () => "" },
};

export class UntranslatableRecordError extends Error {}

export const erpOrderNumber = (orderId: string): string => orderId.replace(/^ORD-/, "").padStart(10, "0");
export const orderIdFromErp = (ordno: string): string => `ORD-${ordno.replace(/^0+/, "")}`;

function status(record: ErpOrderRecord): ShipmentStatus {
  // W9 is the returns warehouse; there, "03" historically means back in stock.
  if (record.WHSE === "W9" && record.STAT === "03") return "returned";
  switch (record.STAT) {
    case "01":
    case "02": return "awaiting-pick";
    case "03": return "picked";
    case "04": return "in-transit";
    case "09": return "canceled";
    case "99": return "on-hold";
    default: throw new UntranslatableRecordError(`unknown ERP status ${record.STAT} on ${record.ORDNO}`);
  }
}

function date(yyyymmdd: string): Date | null {
  if (!/^\d{8}$/.test(yyyymmdd) || yyyymmdd === "00000000") return null;
  const [y, m, d] = [yyyymmdd.slice(0, 4), yyyymmdd.slice(4, 6), yyyymmdd.slice(6, 8)];
  return new Date(`${y}-${m}-${d}T00:00:00Z`);
}

export function toShipment(record: ErpOrderRecord): Shipment {
  const carrier = CARRIERS[record.CARR.trim()];
  const trackingNumber = record.TRKNO.trim();
  return {
    orderId: orderIdFromErp(record.ORDNO),
    status: status(record),
    shippedOn: date(record.SHPDT),
    carrier: carrier
      ? { name: carrier.name, trackingUrl: trackingNumber ? carrier.tracking(trackingNumber) || null : null }
      : null,
    items: record.LINES.filter((l) => l.UOM === "EA").map((l) => ({
      sku: l.ITMNO.trim(),
      quantity: Number.parseInt(l.QTY, 10),
    })),
  };
}

export function toHoldCode(reason: "customer-request" | "fraud"): string {
  return reason === "fraud" ? "FR" : "CX";
}
```

adapter दोनों को जोड़कर domain का port लागू करता है:

```typescript
// fulfillment/erp-acl/erp-shipment-tracking.ts
import type { Shipment, ShipmentTracking } from "../domain/shipment.js";
import { ErpClient } from "./erp-client.js";
import { erpOrderNumber, toHoldCode, toShipment } from "./erp-shipment-translator.js";

export class ErpShipmentTracking implements ShipmentTracking {
  constructor(private readonly erp: ErpClient) {}

  async forOrder(orderId: string): Promise<Shipment | null> {
    const record = await this.erp.getOrder(erpOrderNumber(orderId));
    return record ? toShipment(record) : null;
  }

  async requestCancellation(orderId: string, reason: "customer-request" | "fraud"): Promise<void> {
    // In the ERP, a cancellation request is a hold with a reason code; fulfillment staff release or cancel it.
    await this.erp.submitHold(erpOrderNumber(orderId), toHoldCode(reason));
  }
}
```

application कोड domain की तरह पढ़ता है, ERP का कोई निशान नहीं:

```typescript
// fulfillment/app/notify-shipment.ts
import type { ShipmentTracking } from "../domain/shipment.js";

export async function shipmentNotice(tracking: ShipmentTracking, orderId: string): Promise<string> {
  const shipment = await tracking.forOrder(orderId);
  if (!shipment) return "We could not find that order.";
  if (shipment.status !== "in-transit") return `Your order is ${shipment.status.replace("-", " ")}.`;
  const where = shipment.carrier?.trackingUrl ? ` Track it at ${shipment.carrier.trackingUrl}` : "";
  return `Your order shipped on ${shipment.shippedOn?.toDateString() ?? "an unknown date"} via ${shipment.carrier?.name ?? "our carrier"}.${where}`;
}

// main.ts
const tracking = new ErpShipmentTracking(new ErpClient("https://erp.internal", process.env.ERP_API_KEY ?? ""));
console.log(await shipmentNotice(tracking, "ORD-481516"));
```

जब ERP को एक नई order management सर्विस से बदला जाता है, तो आप `ShipmentTracking` का एक दूसरा कार्यान्वयन लिखते हैं और उसे बदल देते हैं। domain मॉडल, सूचना कोड, और दोनों के tests अछूते रहते हैं।

## कब उपयोग करें

- आपको एक ऐसे legacy सिस्टम के साथ एकीकृत होना है जिसका मॉडल भ्रमित करने वाला, असंगत, या ऐसे कोडों से भरा है जो आपके डिज़ाइन को दूषित करेंगे।
- आप एक तृतीय-पक्ष प्लेटफ़ॉर्म (एक भुगतान प्रदाता, एक ERP, एक CRM) पर निर्भर हैं जिसका मॉडल आपके बजाय उसके vendor के विश्व दृष्टिकोण को दर्शाता है।
- आप एक [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) से एक monolith से सर्विसें निकाल रहे हैं और नई सर्विसों को संक्रमण के दौरान अभी भी पुराने सिस्टम का डेटा पढ़ना या लिखना है।
- upstream टीम आपके लिए अपना interface नहीं बदल सकती या नहीं बदलेगी, और उसका मॉडल आपके domain से सार्थक रूप से भिन्न है।
- आप बाद में बाहरी सिस्टम को बदलने की अपेक्षा करते हैं और चाहते हैं कि प्रतिस्थापन केवल एक component को छुए।

## कब उपयोग न करें

- upstream मॉडल अच्छा है, या आपके काफ़ी निकट है। एक [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/) होना सस्ता और पूरी तरह सम्मानजनक है।
- upstream पहले से एक साफ़ [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/) के साथ एक [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/) देता है जो आपकी ज़रूरतों में फ़िट होती है।
- एकीकरण छोटा और अल्पकालिक है, जैसे एक बार का डेटा import। एक सरल mapping script पर्याप्त है।
- latency महत्वपूर्ण है और अनुवाद को अतिरिक्त round trips या एकत्रीकरण चाहिए जिसे आप वहन नहीं कर सकते।
- आपकी टीम के पास अभी एक अलग मॉडल नहीं है। एक ऐसे मॉडल में अनुवाद करना जो मौजूद नहीं, बिना सुरक्षात्मक मूल्य के नाम बदले fields की एक परत उत्पन्न करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| आपके domain मॉडल और भाषा को साफ़ रखता है | बनाए रखने को कोड, tests, और संभवतः एक सर्विस जोड़ता है |
| बाहरी सिस्टम के ज्ञान को एक स्थान में केंद्रित करता है | अनुवाद latency जोड़ सकता है, ख़ासकर एक अलग सर्विस के रूप में |
| बाहरी सिस्टम को बदलना एक स्थानीय बदलाव बनाता है | अगर बाहरी मॉडल फैला हुआ है तो translators बड़े हो सकते हैं |
| शुद्ध translator फ़ंक्शनों को unit test करना आसान है | अर्थ संबंधी बेमेलों को अभी भी मानवीय निर्णय चाहिए; परत केवल उन्हें एक घर देती है |
| upstream बदलावों के विस्फोट क्षेत्र को सीमित करता है | कुछ अवधारणाएँ दोनों दिशाओं में ख़राब अनुवादित होती हैं, हानिपूर्ण round trips पैदा करते हुए |

केंद्रीय तनाव मॉडल अखंडता और एकीकरण लागत के बीच है। ACL जिस भी अवधारणा का अनुवाद करती है वह एक ऐसी अवधारणा है जिसके इर्द-गिर्द आपके domain को झुकना नहीं पड़ता, और हर एक mapping कोड है जिसे किसी को लिखना और बनाए रखना होगा। प्रयास वहाँ लगाएँ जहाँ बाहरी मॉडल आपके से सबसे अधिक विरोध में है और जहाँ आपका कोड उस पर सबसे अधिक निर्भर है, और जहाँ बाहरी अवधारणाएँ पहले से अच्छी फ़िट हैं वहाँ अनुरूप रहें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **port को अपने domain से अंदर की ओर परिभाषित करें।** `ShipmentTracking` को ऐसे लिखें जैसे ERP मौजूद न हो, फिर ERP को उसमें फ़िट करें। अगर port बाहरी कोडों का उल्लेख करता है, तो परत रिस रही है।
- **translator को शुद्ध रखें।** अनुवाद फ़ंक्शनों में कोई I/O नहीं; यह उन्हें दर्ज बाहरी रिकॉर्डों के साथ टेस्ट करना तुच्छ बनाता है।
- **जिन अज्ञात कोडों पर आप निर्भर हैं उन पर ज़ोर से विफल हों**, और उन्हें निगरानी पर भेजें। एक मौन डिफ़ॉल्ट (एक अज्ञात स्थिति को “pick की प्रतीक्षा” मानना) वास्तविक समस्याएँ छिपाता है।
- **अर्थ संबंधी निर्णय दर्ज करें।** translator में `W9` नोट जैसी टिप्पणियाँ वह संस्थागत स्मृति हैं जिसे legacy सिस्टम ने कभी नहीं लिखा।
- **दोनों दिशाओं में अनुवाद करें।** बाहर जाने वाले commands (रद्दीकरण, holds) आने वाले डेटा जितनी ही सावधानी के हक़दार हैं।
- **इवेंट पर विचार करें।** जब बाहरी सिस्टम बदलाव प्रकाशित कर सकता है, या आप उन्हें [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) से पकड़ सकते हैं, तो ACL उन्हें आपके अपने [डोमेन इवेंट](../डोमेन-इवेंट/) में अनुवादित करके एक स्थानीय read मॉडल रख सकती है, जो runtime युग्मन हटाता है।
- **केवल किसी कारण से अलग से तैनात करें।** एक साझा ACL सर्विस तब अर्थपूर्ण है जब कई सर्विसों को समान अनुवाद चाहिए; अन्यथा एक अतिरिक्त hop से बचने के लिए इसे in-process रखें।
- **वास्तविक नमूनों के साथ टेस्ट करें।** बाहरी सिस्टम से अनाम रिकॉर्ड एकत्र करें, विचित्र रिकॉर्डों सहित, और उन्हें translator fixtures के रूप में उपयोग करें।

## ज्ञात उपयोग

- एरिक इवांस ने *Domain-Driven Design* (2003) में पैटर्न प्रस्तुत किया, पुस्तक के सीमित संदर्भों के बीच मॉडल अखंडता बनाए रखने वाले भाग में, और इसे पूरी पुस्तक में चलने वाले cargo shipping domain से समझाया।
- माइक्रोसॉफ़्ट का एज़्योर आर्किटेक्चर सेंटर legacy migration और अलग अर्थों वाले सिस्टमों को एकीकृत करने के लिए पैटर्न प्रलेखित करता है।
- क्रिस रिचर्डसन का microservices.io इसे एक monolith से microservices पर जाने के refactoring पैटर्नों में सूचीबद्ध करता है।
- सैम न्यूमैन की *Monolith to Microservices* और वॉन वर्नन की *Implementing Domain-Driven Design* दोनों ACLs को सीमित संदर्भों के बीच मानक रक्षात्मक एकीकरण के रूप में चर्चा करती हैं।

## संबंधित पैटर्न

- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): वह सीमा जिसकी एक ACL रक्षा करती है।
- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): जहाँ आप दर्ज करते हैं कि एक संदर्भ एक ACL से स्वयं को दूसरे से बचाता है।
- [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/): विपरीत चुनाव, बिना अनुवाद के upstream मॉडल अपनाना।
- [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/): upstream का स्वयं को उपभोग में आसान बनाने का तरीक़ा, जो एक ACL को अनावश्यक बना सकता है।
- [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/): एक अच्छी तरह से प्रलेखित साझा मॉडल जिससे downstream संदर्भ अनुवाद करते हैं।
- [अडैप्टर](../अडैप्टर/): एक interface को दूसरे में बदलता है; एक ACL adapters उपयोग करती है लेकिन पूरे मॉडलों का अनुवाद करती है।
- [फ़साड](../फ़साड/): परत के अंदर बाहरी सिस्टम तक पहुँच को सरल बनाता है।
- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): ACLs एक क्रमिक migration के दौरान नई सर्विसों को legacy सिस्टम के साथ सह-अस्तित्व में रहने देती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 14, “Maintaining Model Integrity”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft, “Anti-corruption Layer pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Chris Richardson, “Pattern: Anti-corruption layer”, microservices.io। <https://microservices.io/patterns/refactoring/anti-corruption-layer.html>
- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019। <https://samnewman.io/books/monolith-to-microservices/>
- Martin Fowler, “BoundedContext”, martinfowler.com, 2014। <https://martinfowler.com/bliki/BoundedContext.html>
- Gregor Hohpe और Bobby Woolf, “Message Translator”, *Enterprise Integration Patterns*, Addison-Wesley, 2003। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageTranslator.html>
- Wikipedia, “Domain-driven design”। <https://en.wikipedia.org/wiki/Domain-driven_design>
