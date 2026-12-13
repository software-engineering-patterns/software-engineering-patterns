---
title: व्यावसायिक क्षमता के अनुसार विभाजन
slug: व्यावसायिक-क्षमता-के-अनुसार-विभाजन
category: microservices
kind: pattern
summary: सर्विस सीमाओं को संगठन की बिज़नेस क्षमताओं के इर्द-गिर्द खींचें, ताकि हर सर्विस उस एक स्थिर चीज़ की मालिक हो जो बिज़नेस करता है।
aliases:
  - बिज़नेस क्षमता द्वारा विघटन
  - क्षमता-आधारित विघटन
  - बिज़नेस क्षमता संरेखण
  - Decompose by Business Capability
  - Capability-Based Decomposition
  - Business Capability Alignment
tags:
  - microservices
  - decomposition
  - architecture
  - business-architecture
related:
  - सबडोमेन-के-अनुसार-विभाजन
  - सर्विस-पर-टीम
  - माइक्रोसर्विस-आर्किटेक्चर
  - डेटाबेस-पर-सर्विस
  - कॉनवे-का-नियम
  - मॉड्यूलर-मोनोलिथ
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
  - डिस्ट्रिब्यूटेड-मोनोलिथ
---
# व्यावसायिक क्षमता के अनुसार विभाजन

## सारांश

बिज़नेस क्षमता द्वारा विघटन का मतलब है कि आप सर्विसें यह पूछकर पाते हैं कि “यह बिज़नेस क्या करता है?” न कि “यह कोड क्या करता है?”। हर सर्विस एक बिज़नेस क्षमता लागू करती है, जैसे ऑर्डर प्रबंधन, inventory, या भुगतान, और अपने डेटा और व्यवहार की मालिक है। क्योंकि क्षमताएँ प्रक्रियाओं, संगठन चार्टों, या तकनीक की तुलना में कहीं कम बदलती हैं, परिणामी सीमाएँ टिकी रहती हैं।

## अन्य नाम

क्षमता-आधारित विघटन (capability-based decomposition), बिज़नेस क्षमता संरेखण (business capability alignment)। लुईस और फ़ाउलर microservices के अपने 2014 के विवरण में इसी विचार को “बिज़नेस क्षमताओं के इर्द-गिर्द संगठित” के रूप में वर्णित करते हैं।

## उद्देश्य

एक [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/) को बिज़नेस क्षमता मॉडल से व्युत्पन्न करके स्थिर, सुसंगठित, ढीली जुड़ी सर्विस सीमाएँ दें, ताकि अधिकांश बिज़नेस बदलाव एक अकेली टीम के स्वामित्व वाली एक अकेली सर्विस के अंदर आएँ।

## समस्या

एक online retailer के पास 600,000 पंक्तियों का एक monolith है और वह उसे microservices में बाँटना चाहता है। पहला प्रस्ताव codebase से आता है: एक “डेटाबेस सर्विस”, एक “सूचना सर्विस”, एक “सत्यापन सर्विस”, और एक “UI सर्विस”। हर एक एक तकनीकी परत है। “ग्राहकों को एक delivery समय स्लॉट चुनने दें” जितना सरल फ़ीचर ship करने के लिए अब UI सर्विस, सत्यापन सर्विस, डेटाबेस सर्विस, और शायद सूचना सर्विस में बदलाव चाहिए, चार टीमों में समन्वित और एक साथ जारी। आर्किटेक्चर वितरित हो गया, लेकिन हर बदलाव अभी भी सब कुछ छूता है। यह एक [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/) है।

दूसरा प्रस्ताव वर्तमान प्रक्रिया से आता है: checkout प्रवाह में प्रति चरण एक सर्विस। यह बिज़नेस-उन्मुख दिखता है, लेकिन प्रक्रियाएँ लगातार बदलती हैं। जब retailer click-and-collect जोड़ता है, तो “delivery चरण सर्विस” का अब कोई अर्थ नहीं रहता, और ज़िम्मेदारियाँ उन सर्विसों में फेरबदल होती हैं जो उन्हें साझा करने के लिए कभी डिज़ाइन नहीं की गई थीं।

आपको ऐसी सीमाएँ चाहिए जो बिज़नेस में किसी ऐसी चीज़ का अनुसरण करें जो शायद ही बदलती हो, ताकि हर सर्विस एक चीज़ के बारे में हो, कारणों के एक समूह के लिए बदले, और एक टीम के स्वामित्व में हो सके।

## संदर्भ और प्रभावी कारक

- **सुसंगठन।** जो चीज़ें एक साथ बदलती हैं उन्हें एक साथ रहना चाहिए, जो सर्विसों पर लागू [सामान्य क्लोज़र सिद्धांत](../सामान्य-क्लोज़र-सिद्धांत/) है।
- **ढीला युग्मन।** हर सर्विस को दूसरों के साथ समन्वय के बिना बदलने और तैनात होने में सक्षम होना चाहिए।
- **स्थिरता।** एक बार अपने डेटाबेस, APIs, और टीमें होने पर सीमाओं को हिलाना महँगा है।
- **टीम स्वामित्व।** सर्विसें इतनी छोटी होनी चाहिए कि एक टीम उन्हें पूरी तरह समझ सके, और टीम संरचना सिस्टम संरचना को प्रतिबिंबित करती है ([कॉनवे का नियम](../कॉनवे-का-नियम/))।
- **बिज़नेस संरेखण।** product managers और engineers को एक ही इकाइयों के बारे में बात करने में सक्षम होना चाहिए।
- **डेटा स्वामित्व।** हर सर्विस को “इस डेटा के लिए सत्य का स्रोत कौन है?” का एक स्पष्ट उत्तर चाहिए।

## समाधान

संगठन की [बिज़नेस क्षमताओं](https://en.wikipedia.org/wiki/Capability_management_in_business) का मॉडल बनाएँ और प्रति क्षमता एक सर्विस बनाएँ। एक बिज़नेस क्षमता वह चीज़ है जो एक बिज़नेस मूल्य उत्पन्न करने के लिए करता है: वह क्या करता है, यह नहीं कि वह कैसे करता है या कौन करता है। क्षमताओं को आमतौर पर संज्ञाओं या संज्ञा वाक्यांशों के रूप में नाम दिया जाता है: “Product Catalog Management”, “Inventory Management”, “Order Management”, “Payment Processing”, “Shipment Delivery”, “Customer Support”।

क्षमताएँ एक पदानुक्रम बनाती हैं। “Supplier Management” “Supplier Onboarding”, “Purchase Ordering”, और “Supplier Invoicing” में टूटता है। आप पदानुक्रम का वह स्तर चुनते हैं जो उचित आकार की सर्विसें देता है, अक्सर दूसरा या तीसरा स्तर, और अगर कोई क्षमता एक टीम के लिए बहुत बड़ी हो जाए तो आप उसे बाद में बाँटने के लिए स्वतंत्र हैं।

प्रतिभागी हैं:

- **क्षमता मानचित्र**: बिज़नेस क्या करता है उसका एक पदानुक्रमित मॉडल, बिज़नेस हितधारकों के साथ बनाया गया। यह एक [business architecture](https://en.wikipedia.org/wiki/Business_architecture) कलाकृति है, software से स्वतंत्र।
- **सर्विस**: एक क्षमता (या एक उप-क्षमता) लागू करती है। यह [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) के अनुसार क्षमता के डेटा की अपने भंडार में मालिक है, और क्षमता द्वारा आकारित एक API उजागर करती है।
- **टीम**: एक या अधिक क्षमता-संरेखित सर्विसों की शुरू से अंत तक मालिक।
- **सहयोग**: क्षमताओं में फैली बिज़नेस प्रक्रियाएँ, सर्विसों के बीच API कॉलों, इवेंट, या sagas के रूप में लागू।

निर्णायक बदलाव यह है कि “ऑर्डर देना” जैसी एक बिज़नेस प्रक्रिया एक सर्विस नहीं रहती। यह Order, Inventory, Payment, और Shipping सर्विसों के बीच एक सहयोग बनती है, हर एक अपना हिस्सा करती हुई।

## संरचना

```mermaid
flowchart TB
    subgraph Map[Business capability map]
        C1[Product Catalog Management]
        C2[Inventory Management]
        C3[Order Management]
        C4[Payment Processing]
        C5[Shipment Delivery]
    end
    C1 --> S1[Catalog service]
    C2 --> S2[Inventory service]
    C3 --> S3[Order service]
    C4 --> S4[Payment service]
    C5 --> S5[Shipping service]
    S3 -- reserve stock --> S2
    S3 -- authorize payment --> S4
    S3 -- OrderPlaced event --> S5
```

क्षमता मानचित्र पहले आता है और software से स्वतंत्र रूप से मौजूद है। हर क्षमता, चुने गए स्तर पर, एक सर्विस से map होती है जो उसके डेटा की मालिक है। ऑर्डर देने जैसी cross-capability प्रक्रियाएँ सर्विसों के बीच तीरों के रूप में दिखती हैं: Order सर्विस समन्वय करती है, जबकि Inventory, Payment, और Shipping हर एक अपने डेटा के बारे में अपने निर्णय लेती है।

## उदाहरण

विघटन एक डिज़ाइन गतिविधि है, लेकिन आप उसके परिणाम को encode करके उसे ईमानदार रख सकते हैं। नीचे का TypeScript क्षमता मानचित्र का वर्णन करता है, घोषित करता है कि कौन सी सर्विस कौन सी क्षमता लागू करती है, और continuous integration में दो नियम जाँचता है: हर क्षमता की ठीक एक स्वामी सर्विस है, और कोई सर्विस दूसरी क्षमता के डेटा में नहीं पहुँचती। फिर यह विघटन से निकलने वाले सर्विस अनुबंध दिखाता है।

```typescript
type CapabilityId =
  | "catalog" | "inventory" | "orders" | "payments" | "shipping";

interface Capability {
  id: CapabilityId;
  name: string;
  owns: readonly string[]; // business entities this capability is the source of truth for
}

interface ServiceDeclaration {
  name: string;
  implements: readonly CapabilityId[];
  readsTablesOf: readonly CapabilityId[]; // detected by a schema-access scan
}

const capabilities: readonly Capability[] = [
  { id: "catalog", name: "Product Catalog Management", owns: ["Product", "Category"] },
  { id: "inventory", name: "Inventory Management", owns: ["StockLevel", "Reservation"] },
  { id: "orders", name: "Order Management", owns: ["Order", "OrderLine"] },
  { id: "payments", name: "Payment Processing", owns: ["Payment", "Refund"] },
  { id: "shipping", name: "Shipment Delivery", owns: ["Shipment", "Parcel"] },
];

export function checkDecomposition(
  caps: readonly Capability[],
  services: readonly ServiceDeclaration[],
): string[] {
  const problems: string[] = [];
  for (const cap of caps) {
    const owners = services.filter((s) => s.implements.includes(cap.id));
    if (owners.length !== 1) {
      problems.push(`${cap.name} is implemented by ${owners.length} services`);
    }
  }
  for (const service of services) {
    if (service.implements.length > 1) {
      problems.push(`${service.name} spans ${service.implements.join(", ")}; consider splitting`);
    }
    for (const foreign of service.readsTablesOf) {
      if (!service.implements.includes(foreign)) {
        problems.push(`${service.name} reads ${foreign} data directly; call its API instead`);
      }
    }
  }
  return problems;
}

// Contracts that follow from the decomposition: each speaks its own capability's language.
export interface InventoryApi {
  reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<
    { status: "reserved"; reservationId: string } | { status: "insufficient"; skus: string[] }
  >;
  release(reservationId: string): Promise<void>;
}

export interface PaymentApi {
  authorize(orderId: string, amountCents: number, currency: string): Promise<
    { status: "authorized"; paymentId: string } | { status: "declined"; reason: string }
  >;
}

export class PlaceOrderHandler {
  constructor(
    private readonly inventory: InventoryApi,
    private readonly payments: PaymentApi,
    private readonly orders: { save(order: { id: string; status: string }): Promise<void> },
  ) {}

  async handle(orderId: string, lines: { sku: string; quantity: number }[], totalCents: number) {
    const stock = await this.inventory.reserve(orderId, lines);
    if (stock.status === "insufficient") return { ok: false, reason: `out of stock: ${stock.skus}` };

    const payment = await this.payments.authorize(orderId, totalCents, "USD");
    if (payment.status === "declined") {
      await this.inventory.release(stock.reservationId); // compensate
      return { ok: false, reason: payment.reason };
    }
    await this.orders.save({ id: orderId, status: "placed" });
    return { ok: true };
  }
}

// In CI:
const problems = checkDecomposition(capabilities, [
  { name: "catalog-service", implements: ["catalog"], readsTablesOf: ["catalog"] },
  { name: "inventory-service", implements: ["inventory"], readsTablesOf: ["inventory"] },
  { name: "order-service", implements: ["orders"], readsTablesOf: ["orders", "inventory"] },
  { name: "payment-service", implements: ["payments"], readsTablesOf: ["payments"] },
  { name: "shipping-service", implements: ["shipping"], readsTablesOf: ["shipping"] },
]);
if (problems.length > 0) throw new Error(problems.join("\n"));
// Fails: "order-service reads inventory data directly; call its API instead"
```

order सर्विस orders की मालिक है और किसी और चीज़ की नहीं। स्टॉक जाँचने के लिए यह inventory क्षमता को उसके API के ज़रिए कॉल करती है, और जाँच inventory tables को सीधे पढ़ने के शॉर्टकट को पकड़ती है, जो वह तरीक़ा है जिससे क्षमता सीमाएँ चुपचाप घिसती हैं। place-order लॉजिक एक सहयोग है, भुगतान विफल होने पर एक क्षतिपूर्ति क्रिया के साथ। लंबी प्रक्रियाओं के लिए वह सहयोग एक [सागा](../सागा/) में बढ़ता है।

## कब उपयोग करें

- आप एक नया microservice आर्किटेक्चर डिज़ाइन कर रहे हैं, या एक monolith बाँट रहे हैं, और सर्विस सीमाओं पर एक बचाव योग्य पहला कट चाहिए।
- संगठन के पास पहले से एक बिज़नेस क्षमता मानचित्र है, या वह जल्दी बना सकता है (business architecture प्रथा वाले उद्यमों में सामान्य)।
- आप चाहते हैं कि सर्विसें और टीमें बिज़नेस हितधारकों के सोचने के तरीक़े से संरेखित हों, ताकि product बातचीत सर्विसों पर map हो।
- बिज़नेस प्रक्रियाएँ अक्सर बदलती हैं, और आप ऐसी सीमाएँ चाहते हैं जो प्रक्रिया पुनःडिज़ाइन से बचें।
- कई टीमों को न्यूनतम समन्वय के साथ समानांतर में काम करना है।

## कब उपयोग न करें

- बिज़नेस युवा है और अभी भी खोज रहा है कि वह क्या करता है। क्षमताएँ अभी स्थिर नहीं; एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) से शुरू करें और बाद में सर्विसें निकालें।
- सिस्टम एक टीम के लिए पर्याप्त छोटा है। छह engineers के लिए पाँच क्षमताओं को पाँच सर्विसों में बाँटना अधिकतर परिचालन बोझ ख़रीदता है।
- domain का कठिन हिस्सा एक जटिल मॉडल है जो क्षमता नामों को पार करता है, जैसे हर जगह उपयोग होने वाले मूल्य नियम। मॉडलों और भाषा पर अपने ध्यान के साथ [सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/) बेहतर फ़िट होता है।
- क्षमता मानचित्र एक सलाहकार ने बनाया और बिज़नेस में कोई उसे नहीं पहचानता। वास्तविकता को न दर्शाने वाला मानचित्र आपको आधिकारिक दिखने वाले labels के साथ मनमानी सीमाएँ देता है।
- आपको तकनीकी कारणों से सीमाएँ चाहिए (एक hardware एकीकरण, एक अलग सुरक्षा क्षेत्र)। वे वैध हैं, लेकिन वे क्षमताएँ नहीं हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सीमाएँ स्थिर हैं क्योंकि क्षमताएँ धीरे बदलती हैं | एक अच्छा क्षमता मानचित्र बनाने में समय और बिज़नेस भागीदारी लगती है |
| सर्विसें सुसंगठित हैं: अधिकांश बदलाव एक सर्विस में आते हैं | क्षमता नाम बहुत अलग आंतरिक मॉडल छिपा सकते हैं; एक क्षमता को अभी भी बाँटने की ज़रूरत हो सकती है |
| स्वाभाविक रूप से टीम स्वामित्व और बिज़नेस बातचीत पर map होता है | बिज़नेस प्रक्रियाएँ सर्विसों में फैलती हैं, इसलिए आपको sagas, इवेंट, और सावधान API डिज़ाइन चाहिए |
| हर सर्विस को अपने डेटा का मालिक होने को प्रोत्साहित करता है | कुछ डेटा (ग्राहक, उत्पाद) लगभग हर क्षमता द्वारा संदर्भित है, जो टीमों को उसे साझा करने के लिए लुभाता है |
| प्रक्रिया-आधारित विभाजनों से बेहतर पुनर्गठनों और प्रक्रिया पुनःडिज़ाइनों से बचता है | क्षमता पदानुक्रम का सही स्तर चुनना बिना किसी सूत्र के एक निर्णय है |

केंद्रीय तनाव स्थिरता और निष्ठा के बीच है। क्षमताएँ स्थिर हैं क्योंकि वे अमूर्त हैं: “Order Management” तब तक मौजूद रहेगा जब तक बिज़नेस चीज़ें बेचता है। वही अमूर्तता दिलचस्प हिस्से को छिपा सकती है। दो क्षमताएँ एक इतना पेचीदा मॉडल साझा कर सकती हैं कि उन्हें बाँटना हर बदलाव को एक वितरित बदलाव बना देता है, और एक क्षमता दो बहुत अलग मॉडल छिपा सकती है। पहले कट के लिए क्षमता मानचित्र उपयोग करें, फिर हर सीमा को वास्तविक बदलाव इतिहास और domain मॉडलों के विरुद्ध परखें, और समायोजित करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **मानचित्र बिज़नेस के साथ बनाएँ।** product owners और संचालन लोगों के साथ क्षमता कार्यशालाएँ अकेले architects द्वारा खींचे मानचित्र से बेहतर हैं।
- **क्षमताओं को क्या से नाम दें, कैसे से नहीं।** “Payment Processing”, “Stripe Integration” नहीं। “Shipment Delivery”, “Warehouse Batch Job” नहीं।
- **मोटे से शुरू करें।** पहले पदानुक्रम का ऊँचा स्तर चुनें। बाद में एक सर्विस को बाँटना उन दो सर्विसों को मिलाने से आसान है जिनका डेटा अलग हो गया है।
- **हर entity को एक मालिक सौंपें।** जब दो क्षमताएँ एक ही entity का दावा करती हैं, तो उनका आमतौर पर उससे अलग मतलब होता है (catalog में एक उत्पाद बनाम inventory में एक stock-keeping unit)। हर एक को उसका अपना मॉडल दें और केवल पहचानकर्ता साझा करें।
- **अपने बदलाव इतिहास को खंगालें।** फ़ाइलें और tables जो एक ही commits में एक साथ बदलती हैं वे एक ही सर्विस में संबंधित हैं। प्रस्तावित विभाजन को मान्य करने के लिए version control डेटा उपयोग करें।
- **क्रमिक रूप से निकालें।** एक monolith से एक समय में एक क्षमता बाहर ले जाने के लिए [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) दृष्टिकोण उपयोग करें।
- **बातूनी सीमाओं पर नज़र रखें।** अगर दो सर्विसें लगभग हर request पर एक-दूसरे को कॉल करती हैं, तो सीमा शायद ग़लत स्थान पर है।

## ज्ञात उपयोग

- अमेज़न का एक monolithic retail application से छोटी टीमों के स्वामित्व वाली सर्विसों की ओर अच्छी तरह से प्रलेखित बदलाव क्षमता-संरेखित सर्विसों के मानक उदाहरण के रूप में व्यापक रूप से उद्धृत है।
- लुईस और फ़ाउलर का microservices पर 2014 का लेख “बिज़नेस क्षमताओं के इर्द-गिर्द संगठित” को एक परिभाषित विशेषता के रूप में सूचीबद्ध करता है और टीम संरचना समझाने के लिए इसका उपयोग करता है।
- *Microservices Patterns* में क्रिस रिचर्डसन का FTGO (Food to Go) संदर्भ application अपनी Order, Kitchen, Delivery, और Accounting सर्विसें एक बिज़नेस क्षमता विश्लेषण से व्युत्पन्न करता है।
- बिज़नेस आर्किटेक्चर फ़्रेमवर्क, जैसे बिज़नेस आर्किटेक्चर गिल्ड की BIZBOK मार्गदर्शिका और द ओपन ग्रुप का TOGAF, क्षमता मानचित्रों को एक मुख्य कलाकृति मानते हैं, जो उन्हें कई उद्यमों में सर्विस डिज़ाइन के लिए उपलब्ध इनपुट बनाता है।

## संबंधित पैटर्न

- [सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/): domain-driven design विकल्प। यह एक क्षमता मानचित्र के बजाय domain मॉडलों और भाषा से शुरू होता है; दोनों अक्सर समान सीमाएँ उत्पन्न करते हैं और एक साथ सबसे अच्छे उपयोग होते हैं।
- [सर्विस पर टीम](../सर्विस-पर-टीम/): हर क्षमता-संरेखित सर्विस को एक टीम को सौंपता है।
- [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/): हर क्षमता को उसका अपना डेटा देता है, जो सीमा को वास्तविक बनाता है।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): समझाता है कि टीम संरचना और सर्विस सीमाएँ क्यों सहमत होनी चाहिए।
- [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/): वही क्षमता सीमाएँ, एक तैनाती योग्य इकाई के अंदर modules के रूप में लागू।
- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): एक मौजूदा सिस्टम से क्षमताएँ निकालने का सामान्य तरीक़ा।
- [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/): वह anti-pattern जो आपको तब मिलता है जब सीमाएँ इसके बजाय तकनीकी परतों का अनुसरण करती हैं।
- [सागा](../सागा/): क्षमता सर्विसों में फैली बिज़नेस प्रक्रियाओं को लागू करता है।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 2, “Decomposition strategies”। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Decompose by business capability”, microservices.io। <https://microservices.io/patterns/decomposition/decompose-by-business-capability.html>
- James Lewis और Martin Fowler, “Microservices”, martinfowler.com, 2014। <https://martinfowler.com/articles/microservices.html>
- Zhamak Dehghani, “How to break a Monolith into Microservices”, martinfowler.com, 2018। <https://martinfowler.com/articles/break-monolith-into-microservices.html>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly, 2021।
- Ulrich Homann, “A Business-Oriented Foundation for Service Orientation”, Microsoft, 2006।
- Microsoft, “Using domain analysis to model microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Wikipedia, “Capability management in business”। <https://en.wikipedia.org/wiki/Capability_management_in_business>
- Wikipedia, “Business architecture”। <https://en.wikipedia.org/wiki/Business_architecture>
