---
title: गेटवे
slug: गेटवे
category: enterprise-application
kind: pattern
summary: एक बाहरी सिस्टम या संसाधन तक पहुँच को एक ऐसे ऑब्जेक्ट में लपेटें जिसका इंटरफ़ेस आपके एप्लिकेशन की भाषा बोलता है, ताकि बाकी कोड कभी विदेशी API को न छुए।
aliases:
  - गेटवे
  - प्रवेश द्वार
  - Gateway
tags:
  - poeaa
  - integration
  - encapsulation
  - testing
related:
  - अडैप्टर
  - फ़साड
  - एंटी-करप्शन-लेयर
  - सर्विस-स्टब
  - सेपरेटेड-इंटरफ़ेस
  - टेबल-डेटा-गेटवे
  - मैसेजिंग-गेटवे
  - api-गेटवे
---
# गेटवे

## सारांश

एक gateway एक ऑब्जेक्ट है जो एक बाहरी सिस्टम या संसाधन तक पहुँच को समाहित करता है: एक तृतीय-पक्ष API, एक legacy सर्विस, एक संदेश broker, एक फ़ाइल फ़ॉर्मेट, एक डेटाबेस। आप इसका इंटरफ़ेस उसके चारों ओर डिज़ाइन करते हैं जो आपके एप्लिकेशन को चाहिए, आपके एप्लिकेशन के टाइप और शब्दावली में, और gateway उन कॉल को उसमें अनुवाद करता है जो विदेशी सिस्टम अपेक्षा करता है। बाहरी दुनिया के बारे में सब कुछ अटपटा एक जगह समाहित है, जो आपको टेस्टिंग और बाद में बाहरी सिस्टम बदलने के लिए एक स्पष्ट seam भी देता है।

## उद्देश्य

एप्लिकेशन को एक बाहरी संसाधन के साथ संपर्क का एक अकेला, उद्देश्य-निर्मित बिंदु दें, ताकि विदेशी टाइप, protocols, और विचित्रताएँ कोडबेस में न फैलें।

## समस्या

एक ऑनलाइन फ़र्नीचर स्टोर एक माल वाहक से ship करता है। वाहक की दर API बाहरी सर्विस की विशिष्ट है। यह एक दशमलव स्थान के साथ पाउंड में वज़न, इंच में आयाम, और एक `zip5` और `zip4` में विभाजित डाक कोड अपेक्षा करती है। यह क़ीमतें US डॉलर में दशमलव strings के रूप में, डिलीवरी अनुमान एक अप्रलेखित cut-off के सापेक्ष “व्यावसायिक दिनों” के रूप में, और त्रुटियाँ एक `errorCode` फ़ील्ड के साथ HTTP 200 responses के रूप में लौटाती है। इसके सेवा स्तरों के कोड `LTL-STD` और `WG-2MAN` (white glove, दो-व्यक्ति डिलीवरी) जैसे हैं।

इसे एकीकृत करने वाला पहला डेवलपर checkout कोड से सीधे API कॉल करता है। दूसरा उस कोड को ऑर्डर admin स्क्रीन में कॉपी करता है। तीसरा returns प्रवाह में एक कॉल जोड़ता है। हर एक ग्राम को पाउंड में थोड़ा अलग बदलता है; एक round करता है, एक truncate करता है। हर एक क़ीमत string को एक floating-point संख्या में parse करता है। जब वाहक अपनी API का संस्करण 3 जारी करता है, metric इकाइयों और एक नई प्रमाणीकरण योजना के साथ, तो बदलाव तीन टीमों के स्वामित्व वाले चार मॉड्यूल में ग्यारह फ़ाइलें छूता है।

टेस्टिंग और बुरी है। checkout चलाने वाला हर टेस्ट या तो वास्तविक वाहक sandbox को कॉल करता है, जो धीमा और कभी-कभी बंद है, या हाथ से बने JSON से `fetch` mock करता है जो वाहक वास्तव में जो भेजता है उससे बहता है।

## संदर्भ और प्रभावी कारक

- **बाहरी APIs सबके लिए डिज़ाइन की जाती हैं, आपके लिए नहीं।** उनके टाइप, इकाइयाँ, और नामकरण प्रदाता के मॉडल को दर्शाते हैं।
- **विदेशी अवधारणाएँ फैलती हैं।** एक बार एक मॉड्यूल वाहक के सेवा कोड उपयोग करता है, दूसरे उन्हें इधर-उधर पास करने लगते हैं।
- **बाहरी सिस्टम अपने समय पर बदलते हैं।** संस्करण अपग्रेड, अवमूल्यन, और प्रदाता बदलाव अपरिहार्य हैं।
- **दूरस्थ कॉल टेस्ट में धीमी और अविश्वसनीय हैं।** आप तेज़, निर्धारक टेस्ट चाहते हैं जो किसी और के sandbox पर निर्भर न हों।
- **अनुवाद लॉजिक को एक घर चाहिए।** इकाई रूपांतरण, त्रुटि मैपिंग, और प्रमाणीकरण वास्तविक कोड हैं जिन्हें एक बार लिखा और टेस्ट किया जाना चाहिए।
- **लपेटने की कुछ लागत है।** हर अतिरिक्त परत बनाए रखने को कोड है, और एक अत्यधिक सामान्य आवरण थोड़ा जोड़ता है।

## समाधान

एक ऑब्जेक्ट (या फ़ंक्शनों का एक मॉड्यूल) लिखें जो बाहरी संसाधन से बात करने की अनुमति वाला एकमात्र कोड हो। पहले इसका इंटरफ़ेस कॉलर के दृष्टिकोण से परिभाषित करें: एप्लिकेशन को अपने शब्दों में क्या पूछना है? फिर उन अनुरोधों को विदेशी API में अनुवाद करने और परिणामों को वापस अनुवाद करने के लिए gateway लागू करें।

gateway में अनुवाद होना चाहिए और कुछ नहीं। बिज़नेस निर्णय (कौन सा वाहक चुनना है, क्या मुफ़्त शिपिंग लागू होती है) डोमेन या एक [सर्विस लेयर](../सर्विस-लेयर/) के हैं। पैटर्न पर Fowler का 2021 का लेख gateway को दो हिस्सों में बाँटने का सुझाव देता है:

- **Gateway**: वह इंटरफ़ेस जिसे आपका एप्लिकेशन कॉल करता है। यह parameters को विदेशी प्रतिनिधित्व में बदलता है, connection को कॉल करता है, और परिणाम को वापस बदलता है। यह हिस्सा दिलचस्प लॉजिक रखता है और unit test करना आसान है।
- **Connection**: वास्तविक कॉल (एक HTTP अनुरोध, एक क्लाइंट लाइब्रेरी कॉल) के चारों ओर एक पतला आवरण। यह जितना संभव हो उतना कम करता है, ताकि टेस्ट में इसे एक stub से बदलने में लगभग कुछ न खोए।

जब इंटरफ़ेस डोमेन में परिभाषित और कहीं और लागू होता है, तो gateway एक [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/) बन जाता है, और टेस्ट या स्थानीय विकास के दौरान एक [सर्विस स्टब](../सर्विस-स्टब/) उसकी जगह ले सकता है।

Gateway को तीन क्लासिक पैटर्न से भ्रमित करना आसान है, और अंतर स्पष्ट करने लायक हैं:

- एक [फ़साड](../फ़साड/) सामान्य उपयोग के लिए एक जटिल सबसिस्टम को सरल बनाता है, और आमतौर पर सबसिस्टम के प्रदाता द्वारा लिखा जाता है। एक gateway क्लाइंट द्वारा, उसकी अपनी विशिष्ट ज़रूरतों के लिए लिखा जाता है।
- एक [अडैप्टर](../अडैप्टर/) एक मौजूदा इंटरफ़ेस को दूसरे मौजूदा इंटरफ़ेस में बदलता है। एक gateway के साथ, आप विदेशी संसाधन को लपेटते समय लक्ष्य इंटरफ़ेस डिज़ाइन कर रहे होते हैं। व्यवहार में शब्द “adapter” ढीले ढंग से उपयोग होता है, और कई gateways को adapters कहा जाता है, विशेष रूप से [hexagonal architecture](https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)) में।
- एक [मीडिएटर](../मीडिएटर/) कई ऑब्जेक्ट का समन्वय करता है जो उसके बारे में जानते हैं। एक gateway आमतौर पर एक संसाधन लपेटता है, जो gateway के बारे में कुछ नहीं जानता।

## संरचना

```mermaid
classDiagram
    class ShippingRates {
        <<interface>>
        +quote(shipment) Promise~RateQuote[]~
    }
    class FreightCarrierGateway {
        -connection: CarrierConnection
        +quote(shipment) Promise~RateQuote[]~
    }
    class CarrierConnection {
        <<interface>>
        +postRates(body) Promise~unknown~
    }
    class HttpCarrierConnection
    class StubCarrierConnection
    CheckoutService --> ShippingRates
    ShippingRates <|.. FreightCarrierGateway
    FreightCarrierGateway --> CarrierConnection
    CarrierConnection <|.. HttpCarrierConnection
    CarrierConnection <|.. StubCarrierConnection
```

checkout `ShippingRates` पर निर्भर है, स्टोर के शब्दों में लिखा एक इंटरफ़ेस: ग्राम, सेंटीमीटर, integer सेंट, डिलीवरी तिथियाँ। `FreightCarrierGateway` वाहक के शब्दों में और उनसे अनुवाद करके इसे लागू करता है। connection कच्चा HTTP काम करता है; टेस्ट में, एक stub connection दर्ज किए responses लौटाता है ताकि gateway का अनुवाद लॉजिक बिना नेटवर्क के चले।

## उदाहरण

```typescript
// The application's own vocabulary
export interface Money { amountCents: number; currency: "USD" }
export interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
export interface Shipment { fromPostalCode: string; toPostalCode: string; parcels: Parcel[]; needsAssembly: boolean }
export interface RateQuote { service: "standard" | "white-glove"; price: Money; estimatedDelivery: Date }

export interface ShippingRates {
  quote(shipment: Shipment, shipDate: Date): Promise<RateQuote[]>;
}

export class ShippingUnavailableError extends Error {}

// The connection: as thin as possible
export interface CarrierConnection {
  postRates(body: unknown): Promise<unknown>;
}

export class HttpCarrierConnection implements CarrierConnection {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async postRates(body: unknown): Promise<unknown> {
    const response = await fetch(`${this.baseUrl}/v2/rates`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": this.apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new ShippingUnavailableError(`Carrier HTTP ${response.status}`);
    return response.json();
  }
}

// The carrier's vocabulary, known only inside this module
interface CarrierRate { serviceCode: string; totalCharge: string; transitDays: number }
interface CarrierRatesResponse { errorCode?: string; errorMessage?: string; rates?: CarrierRate[] }

const SERVICE_CODES: Record<string, RateQuote["service"]> = { "LTL-STD": "standard", "WG-2MAN": "white-glove" };
const GRAMS_PER_POUND = 453.59237;
const CM_PER_INCH = 2.54;

export class FreightCarrierGateway implements ShippingRates {
  constructor(private readonly connection: CarrierConnection) {}

  async quote(shipment: Shipment, shipDate: Date): Promise<RateQuote[]> {
    const raw = (await this.connection.postRates({
      origin: splitZip(shipment.fromPostalCode),
      destination: splitZip(shipment.toPostalCode),
      pieces: shipment.parcels.map((p) => ({
        weightLbs: Math.ceil((p.weightGrams / GRAMS_PER_POUND) * 10) / 10, // carrier bills by the tenth, rounded up
        dimsIn: [p.lengthCm, p.widthCm, p.heightCm].map((cm) => Math.ceil(cm / CM_PER_INCH)),
      })),
      accessorials: shipment.needsAssembly ? ["ASSEMBLY"] : [],
    })) as CarrierRatesResponse;

    if (raw.errorCode) throw new ShippingUnavailableError(`${raw.errorCode}: ${raw.errorMessage ?? "unknown"}`);

    return (raw.rates ?? [])
      .filter((rate) => rate.serviceCode in SERVICE_CODES)
      .map((rate) => ({
        service: SERVICE_CODES[rate.serviceCode],
        price: { amountCents: dollarsToCents(rate.totalCharge), currency: "USD" as const },
        estimatedDelivery: addBusinessDays(shipDate, rate.transitDays),
      }));
  }
}

function splitZip(postalCode: string): { zip5: string; zip4?: string } {
  const match = /^(\d{5})(?:-(\d{4}))?$/.exec(postalCode.trim());
  if (!match) throw new RangeError(`Unsupported postal code: ${postalCode}`);
  return { zip5: match[1], zip4: match[2] };
}

function dollarsToCents(amount: string): number {
  const match = /^(\d+)\.(\d{2})$/.exec(amount);
  if (!match) throw new ShippingUnavailableError(`Unexpected price format: ${amount}`);
  return Number(match[1]) * 100 + Number(match[2]); // no floating-point rounding
}

function addBusinessDays(from: Date, days: number): Date {
  const result = new Date(from);
  let remaining = days;
  while (remaining > 0) {
    result.setUTCDate(result.getUTCDate() + 1);
    const weekday = result.getUTCDay();
    if (weekday !== 0 && weekday !== 6) remaining--;
  }
  return result;
}
```

एप्लिकेशन कोड केवल `ShippingRates` पर निर्भर है, और टेस्ट एक stub connection के ज़रिए gateway का अनुवाद चलाते हैं:

```typescript
// Production wiring
const rates: ShippingRates = new FreightCarrierGateway(
  new HttpCarrierConnection("https://api.freight.example.com", process.env.CARRIER_API_KEY ?? ""),
);

export async function cheapestDelivery(shipment: Shipment): Promise<RateQuote | undefined> {
  const quotes = await rates.quote(shipment, new Date());
  return quotes.sort((a, b) => a.price.amountCents - b.price.amountCents)[0];
}

// Test: no network, real translation logic
class StubCarrierConnection implements CarrierConnection {
  lastRequest: unknown;
  constructor(private readonly response: CarrierRatesResponse) {}
  async postRates(body: unknown): Promise<unknown> {
    this.lastRequest = body;
    return this.response;
  }
}

const stub = new StubCarrierConnection({
  rates: [{ serviceCode: "WG-2MAN", totalCharge: "189.40", transitDays: 3 }],
});
const [quote] = await new FreightCarrierGateway(stub).quote(
  { fromPostalCode: "30301", toPostalCode: "94103-1234", parcels: [{ weightGrams: 40_000, lengthCm: 200, widthCm: 90, heightCm: 80 }], needsAssembly: true },
  new Date("2026-03-06T12:00:00Z"), // a Friday
);
console.assert(quote.price.amountCents === 18_940);
console.assert(quote.estimatedDelivery.toISOString().startsWith("2026-03-11")); // skips the weekend
```

जब वाहक metric इकाइयों के साथ संस्करण 3 ship करता है, तो केवल `FreightCarrierGateway` और उसके टेस्ट बदलते हैं। अगर स्टोर एक दूसरा वाहक जोड़ता है, तो वह उसी `ShippingRates` इंटरफ़ेस को लागू करने वाला एक दूसरा gateway लिखता है, और checkout को पता नहीं चलता।

## कब उपयोग करें

- आपका कोड किसी भी बाहरी सिस्टम को कॉल करता है: एक तृतीय-पक्ष API, एक legacy सर्विस, एक cloud SDK, एक फ़ाइल फ़ॉर्मेट, एक हार्डवेयर डिवाइस।
- बाहरी API ऐसे टाइप, इकाइयाँ, नामकरण, या त्रुटि परिपाटियाँ उपयोग करती है जो आपसे भिन्न हैं।
- आपके कोडबेस के कई हिस्सों को वही बाहरी क्षमता चाहिए।
- आप तेज़, विश्वसनीय टेस्ट चाहते हैं जो बाहरी सिस्टम के उपलब्ध होने पर निर्भर न हों।
- आप बाहरी क्षमता के लिए प्रदाताओं को अपग्रेड, बदलने, या जोड़ने की अपेक्षा करते हैं।

## कब उपयोग न करें

- बाहरी लाइब्रेरी पहले से आपके डोमेन के आकार की और स्थिर है, जैसे एक अच्छी तरह डिज़ाइन की तिथि लाइब्रेरी या भाषा की मानक लाइब्रेरी। एक आवरण बिना अनुवाद के अप्रत्यक्षता जोड़ता है।
- आप कई प्रदाताओं की हर सुविधा कवर करने वाला एक सामान्य, प्रदाता-तटस्थ gateway बनाने को ललचा रहे हैं। उसके लिए डिज़ाइन करें जो आपके एप्लिकेशन को चाहिए, हर संभव प्रदाता के लिए नहीं।
- “बाहरी सिस्टम” आपका अपना डेटाबेस है जिस तक एक ORM के ज़रिए पहुँचा जाता है जो पहले से डोमेन ऑब्जेक्ट से मैप करता है। एक [रिपॉज़िटरी](../रिपॉज़िटरी/) या [डेटा मैपर](../डेटा-मैपर/) अधिक विशिष्ट पैटर्न है।
- आपको नेटवर्क किनारे पर कई क्लाइंट से कई सर्विस तक ट्रैफ़िक route, प्रमाणित, और rate-limit करना है। वह एक [API गेटवे](../api-गेटवे/) है, समान नाम और अलग काम वाला एक इन्फ़्रास्ट्रक्चर घटक।
- दो मॉडल के बीच अनुवाद इतना व्यापक और गहरा है कि उसे सर्विस और मॉडल की अपनी परत चाहिए; कई gateways और translators से बनी एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) की ओर बढ़ें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| विदेशी टाइप और विचित्रताएँ एक जगह रहती हैं | लिखने और बनाए रखने को एक और परत |
| एप्लिकेशन हर जगह अपनी शब्दावली बोलता है | एक संकीर्ण इंटरफ़ेस वे प्रदाता सुविधाएँ छिपा सकता है जिनकी आपको बाद में ज़रूरत हो |
| बाहरी सिस्टम बदलना या अपग्रेड करना एक मॉड्यूल छूता है | stubs वास्तविक सिस्टम के व्यवहार से बह सकते हैं |
| एक stub connection टेस्ट को तेज़ और निर्धारक बनाता है | ख़राब दायरे वाले gateways बिज़नेस लॉजिक के लिए कूड़ेदान बन जाते हैं |
| timeouts, retries, और त्रुटि मैपिंग के लिए एक स्वाभाविक जगह | कई प्रदाताओं के लिए सामान्य gateways किसी के आकार के नहीं रहते |

केंद्रीय तनाव अलगाव और विश्वसनीयता के बीच है। gateway जितनी अच्छी तरह विदेशी सिस्टम को आपके शब्दों में अनुवाद करता है, आपका कोड बदलाव से उतना बेहतर सुरक्षित है, और आप उतना अधिक अपने अनुवाद के सही होने पर निर्भर हैं। stubs इसे और तीखा बनाते हैं: एक stub किया gateway आपको तेज़ टेस्ट देता है, लेकिन यह आपके टेस्ट को एक काल्पनिक प्रदाता के विरुद्ध पास होने भी देता है। इसे contract या integration tests के एक छोटे समूह से संतुलित करें जो प्रदाता के sandbox के विरुद्ध वास्तविक connection चलाएँ, और connection ऑब्जेक्ट को पतला रखें ताकि अपरीक्षित हिस्सा छोटा हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इंटरफ़ेस कॉलर के पक्ष से डिज़ाइन करें।** वह call site लिखें जिसकी आप कामना करते हैं, फिर उसे सच बनाने के लिए gateway लागू करें।
- **बिज़नेस लॉजिक बाहर रखें।** इकाई रूपांतरण, त्रुटि मैपिंग, और प्रमाणीकरण gateway में आते हैं; मूल्य निर्धारण नियम और वाहक चयन नहीं।
- **त्रुटियों का भी अनुवाद करें।** प्रदाता-विशिष्ट विफलताओं को एप्लिकेशन exceptions के एक छोटे समूह में मैप करें, जैसे `ShippingUnavailableError`, ताकि कॉलर उन्हें एक तरह से संभालें।
- **लचीलापन किनारे पर रखें।** timeouts, [रीट्राई](../रीट्राई/), और [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) लॉजिक स्वाभाविक रूप से gateway के अंदर या चारों ओर फ़िट होते हैं।
- **इसे क्षमता या प्रदाता के नाम पर रखें।** इंटरफ़ेस के लिए `ShippingRates`, कार्यान्वयन के लिए `FreightCarrierGateway`, प्रतिस्थापन बिंदु को स्पष्ट बनाता है।
- **विशेषीकृत रूप मौजूद हैं।** [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/) और [रो डेटा गेटवे](../रो-डेटा-गेटवे/) डेटाबेस टेबल और पंक्तियों के gateways हैं; [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/) एक messaging सिस्टम को डोमेन-विशिष्ट मेथड के पीछे लपेटता है।

## ज्ञात उपयोग

- hexagonal और clean architecture कोडबेस में repository और storage “adapters” दूसरे नाम के तहत gateways हैं।
- Active Merchant, Shopify से निकाली गई Ruby भुगतान लाइब्रेरी, हर भुगतान प्रदाता को एक आम बिलिंग इंटरफ़ेस के पीछे एक gateway क्लास में लपेटती है।
- Spring Integration एक messaging gateway सुविधा देता है जो एक messaging सिस्टम को एक सादे Java इंटरफ़ेस के ज़रिए उजागर करती है।

## संबंधित पैटर्न

- [अडैप्टर](../अडैप्टर/): दो मौजूदा इंटरफ़ेस के बीच बदलता है; एक gateway अपना इंटरफ़ेस परिभाषित करता है और अंदर एक adapter उपयोग कर सकता है।
- [फ़साड](../फ़साड/): सामान्य उपयोग के लिए एक सबसिस्टम को सरल बनाता है और उसके प्रदाता द्वारा लिखा जाता है; एक gateway उसके क्लाइंट द्वारा लिखा जाता है।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): bounded contexts के बीच एक बड़ी अनुवाद सीमा, आमतौर पर gateways से बनी।
- [सर्विस स्टब](../सर्विस-स्टब/): एक gateway के लिए एक टेस्ट या विकास प्रतिस्थापन।
- [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/): डोमेन को gateway के इंटरफ़ेस का मालिक होने देता है जबकि कार्यान्वयन कहीं और रहता है।
- [टेबल डेटा गेटवे](../टेबल-डेटा-गेटवे/): एक डेटाबेस टेबल के लिए विशेषीकृत एक gateway।
- [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/): एक gateway जो एक messaging सिस्टम को एप्लिकेशन-विशिष्ट मेथड के पीछे छिपाता है।
- [API गेटवे](../api-गेटवे/): कई क्लाइंट के लिए एक नेटवर्क-किनारा प्रवेश बिंदु; इस पैटर्न की तुलना में एक facade के क़रीब।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, अध्याय 18, “Base Patterns”। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Gateway”, *Patterns of Enterprise Application Architecture* का कैटलॉग। <https://martinfowler.com/eaaCatalog/gateway.html>
- Martin Fowler, “Gateway”, martinfowler.com, 2021। <https://martinfowler.com/articles/gateway-pattern.html>
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Adapter, Facade, और Mediator का स्रोत।
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, “Messaging Gateway”। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingGateway.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003। <https://www.domainlanguage.com/ddd/>
- Microsoft, “Anti-corruption Layer pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
