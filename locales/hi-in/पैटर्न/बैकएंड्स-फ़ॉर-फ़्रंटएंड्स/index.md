---
title: बैकएंड्स फ़ॉर फ़्रंटएंड्स
slug: बैकएंड्स-फ़ॉर-फ़्रंटएंड्स
category: cloud
kind: pattern
summary: हर प्रकार के उपयोगकर्ता interface को अपना सर्वर-पक्ष backend दें, उस interface को बनाने वाली टीम के स्वामित्व में, ताकि हर client को सबके साझा एक समझौते के बजाय अपनी screens के लिए आकार दिया एक API मिले।
aliases:
  - फ़्रंटएंड के लिए बैकएंड
  - बैकएंड्स फ़ॉर फ़्रंटएंड्स
  - बीएफ़एफ़
  - Backends for Frontends
  - BFF
  - Backend for Frontend
tags:
  - api
  - microservices
  - mobile
  - team-topology
related:
  - api-गेटवे
  - गेटवे-एग्रीगेशन
  - api-कंपोज़िशन
  - रिमोट-फ़साड
  - ग्रेसफ़ुल-डिग्रेडेशन
  - कॉनवे-का-नियम
  - स्कीमा-फ़ेडरेशन
  - स्ट्रीम-अलाइन्ड-टीम
---
# बैकएंड्स फ़ॉर फ़्रंटएंड्स

## सारांश

फ़्रंटएंड के लिए बैकएंड (BFF) हर अलग उपयोगकर्ता अनुभव के पीछे एक पतला सर्वर-पक्ष component रखता है: एक mobile app के लिए, एक web app के लिए, शायद एक साझेदार एकीकरणों के लिए। हर BFF साझा downstream सर्विसों को कॉल करता है, उनके डेटा को एकत्र और छाँटता है, और ठीक वही API उजागर करता है जिसकी उसके client को ज़रूरत है। उपयोगकर्ता interface बनाने वाली टीम आमतौर पर उसके BFF की भी मालिक होती है, ताकि वह उस API के दोनों पक्ष एक साथ बदल सके।

## अन्य नाम

बीएफ़एफ़ (BFF), एक फ़्रंटएंड के लिए बैकएंड (backend for frontend)। Phil Calçado ने SoundCloud में बनाने में मदद किए दृष्टिकोण के लिए यह नाम गढ़ा, और Sam Newman के 2015 के लेख ने इसे व्यापक रूप से ज्ञात बनाया।

## उद्देश्य

हर प्रकार के client को तेज़ी से और कुशलता से विकसित होने दें, उसे एक समर्पित backend देकर जो downstream सर्विसों को उस client की ज़रूरतों के अनुसार ढालता है, सभी clients को एक सामान्य-उद्देश्य API से गुज़रने पर मजबूर करने के बजाय जो उनमें से किसी के लिए अच्छी तरह फ़िट नहीं।

## समस्या

एक online दुकान के पास एक web app और एक मूल mobile app है। दोनों एक सामान्य-उद्देश्य API से बात करते हैं जो orders, catalog, और shipping सर्विसों के सामने बैठता है। “मेरे ऑर्डर” screen एक thumbnail, एक delivery अनुमान, और एक कुल के साथ हाल के ऑर्डर दिखाती है।

web टीम समृद्ध डेटा चाहती है: पूरे line items, बड़ी images, tracking इतिहास, वापसी पात्रता। API वह सब लौटाता है। mobile app को उसका एक अंश चाहिए, लेकिन उसे दस ऑर्डरों के लिए वही 180 KB payload मिलता है, एक cellular connection पर, और फिर tracking के लिए प्रति ऑर्डर एक अलग कॉल करता है क्योंकि सामान्य API उसे शामिल नहीं करता। एक ट्रेन पर screen load होने में चार सेकंड लगते हैं।

mobile टीम API टीम से एक संक्षिप्त endpoint माँगती है। API टीम web टीम के एक request, एक साझेदार एकीकरण, और orders टीम के एक schema बदलाव को भी संभाल रही है, और उन सबको संतुलित करना होगा। mobile बदलाव तीन sprints बाद आता है, एक `?client=mobile` flag के पीछे जिसके बारे में web टीम को अब जानना होगा। एक वर्ष में सामान्य-उद्देश्य API client-विशिष्ट flags और विशेष मामलों से भर जाता है, और हर बदलाव को चार टीमों के बीच समन्वय चाहिए। Newman ठीक इस भटकाव का वर्णन करते हैं: एक साझा API backend कई ज़िम्मेदारियाँ प्राप्त करता है, अपनी टीम पाता है, और client टीमों और उनकी निर्भर सर्विसों के बीच एक bottleneck बन जाता है।

## संदर्भ और प्रभावी कारक

- **clients भिन्न हैं।** screen आकार, bandwidth, battery, अंतःक्रिया शैली, और release गति web, mobile, smart TVs, और साझेदार सिस्टमों के बीच व्यापक रूप से भिन्न है।
- **बातूनी clients धीमे हैं।** एक उच्च-latency नेटवर्क पर एक फ़ोन से कई round trips एक data center के अंदर उन्हीं कॉलों से कहीं अधिक ख़र्च करते हैं।
- **टीमें स्वायत्तता चाहती हैं।** एक UI टीम जिसे एक साझा API टीम के पीछे बदलाव कतार में लगाने होते हैं धीरे ship करती है।
- **downstream सर्विसें सामान्य रहनी चाहिए।** domain सर्विसों में प्रति-client endpoints नहीं बढ़ने चाहिए।
- **दोहराव घुसता है।** कई BFFs समान एकत्रीकरण और client कोड दोहरा सकते हैं।
- **हर नए backend की लागत है।** हर BFF बनाने, तैनात करने, सुरक्षित करने, और चलाने को एक सर्विस है।

## समाधान

प्रति उपयोगकर्ता अनुभव एक backend बनाएँ। हर BFF:

- अपने client की screens और अंतःक्रियाओं के इर्द-गिर्द डिज़ाइन किया एक API उजागर करता है,
- जहाँ संभव हो downstream सर्विसों को समानांतर कॉल करता है और उनके परिणाम एकत्र करता है,
- client के लिए डेटा छाँटता, फिर से आकार देता, और प्रारूपित करता है (image आकार, स्थानीयकृत strings, pagination),
- तय करता है कि एक downstream सर्विस धीमी या बंद होने पर कैसे घटना है,
- उस client के लिए session संचालन या token विनिमय जैसी client-विशिष्ट चिंताएँ रखता है।

प्रतिभागी हैं:

- **Client application**: web, mobile, या साझेदार front end।
- **BFF**: उस client का सर्वर-पक्ष आधा, आपकी नेटवर्क परिधि के अंदर।
- **Downstream सर्विसें**: orders, catalog, और shipping जैसी domain सर्विसें, जो client-अज्ञेय रहती हैं।
- **स्वामी टीम**: आदर्श रूप से वही टीम जो client बनाती है, ताकि BFF UI के साथ क़दम मिलाकर बदले।

कितने BFFs? एक दिशानिर्देश जिसका श्रेय Newman Stewart Gleadow को देते हैं “एक अनुभव, एक BFF” है। अगर iOS और Android apps वही अनुभव देते हैं और एक टीम दोनों बनाती है, तो वे एक BFF साझा कर सकते हैं। अगर अनुभव भटकते हैं, या अलग टीमें उनकी मालिक हैं, तो अलग BFFs हर एक को केंद्रित रखते हैं। टीम संरचना यहाँ मायने रखती है, [कॉनवे का नियम](../कॉनवे-का-नियम/) का एक सीधा परिणाम।

BFF को अक्सर इसके पड़ोसियों से भ्रमित किया जाता है। एक [API गेटवे](../api-गेटवे/) सभी clients के लिए एक अकेला प्रवेश बिंदु है जो routing और cross-cutting चिंताएँ संभालता है; आप प्रति client प्रकार एक gateway चला सकते हैं, जिस तरह Chris Richardson API gateway के BFF संस्करण का वर्णन करते हैं। [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/) और [API कंपोज़िशन](../api-कंपोज़िशन/) कई कॉलों को एक में जोड़ने के तंत्र का वर्णन करते हैं, जिसे एक BFF उपयोग करता है; BFF का परिभाषित लक्षण यह है कि यह एक client को समर्पित है और उस client की टीम के स्वामित्व में है।

## संरचना

```mermaid
flowchart LR
    Web["Web app"] --> WebBFF["Web BFF"]
    Mobile["Mobile app (iOS and Android)"] --> MobBFF["Mobile BFF"]
    Partner["Partner integrations"] --> PartBFF["Partner BFF"]
    WebBFF --> Orders["Orders service"]
    WebBFF --> Catalog["Catalog service"]
    WebBFF --> Shipping["Shipping service"]
    MobBFF --> Orders
    MobBFF --> Catalog
    MobBFF --> Shipping
    PartBFF --> Orders
```

हर client केवल अपने BFF को कॉल करता है। mobile BFF “मेरे ऑर्डर” के एक request को orders सर्विस पर एक कॉल और उसके बाद catalog और shipping पर समानांतर कॉलों में बदलता है, फिर cards की एक संक्षिप्त सूची लौटाता है। web BFF उन्हीं सर्विसों को कॉल करता है लेकिन समृद्ध डेटा लौटाता है। साझेदार BFF तृतीय पक्षों के लिए एक स्थिर, versioned उपसमूह उजागर करता है। downstream सर्विसें नहीं जानतीं कि एक request के पीछे कौन सा client है।

## उदाहरण

नीचे का mobile BFF “मेरे ऑर्डर” screen परोसता है। ऑर्डर आवश्यक हैं; thumbnails और tracking वैकल्पिक हैं और सुरुचिपूर्ण ढंग से घटते हैं, इसलिए एक धीमी shipping सर्विस उपयोगकर्ता को एक tracking पंक्ति ख़र्च करवाती है, पूरी screen नहीं। क़ीमतें सर्वर पर उपयोगकर्ता के locale में प्रारूपित होती हैं, और image URLs वह thumbnail आकार हैं जो app वास्तव में दिखाता है।

```typescript
// mobile-bff/my-orders.ts
interface OrderLine { sku: string; quantity: number }
interface Order {
  id: string;
  status: "placed" | "packed" | "shipped" | "delivered" | "canceled";
  lines: OrderLine[];
  totalCents: number;
  currency: string;
  shipmentId?: string;
}
interface CatalogItem { sku: string; images: { size: "thumb" | "medium" | "large"; url: string }[] }
interface Shipment { id: string; carrier: string; estimatedDelivery?: string; latestEvent?: string }

export interface Downstream {
  listRecentOrders(customerId: string, limit: number, signal: AbortSignal): Promise<Order[]>;
  getCatalogItems(skus: string[], signal: AbortSignal): Promise<CatalogItem[]>;
  getShipments(ids: string[], signal: AbortSignal): Promise<Shipment[]>;
}

// Exactly what one card on the mobile screen shows.
export interface MobileOrderCard {
  orderId: string;
  headline: string;
  total: string;
  itemCount: number;
  thumbnails: string[];
  tracking: { carrier: string; latest: string } | null;
}

export interface MyOrdersResponse {
  cards: MobileOrderCard[];
  degraded: ("thumbnails" | "tracking")[];
}

function headlineFor(order: Order, shipment: Shipment | undefined, locale: string): string {
  if (order.status === "delivered") return "Delivered";
  if (order.status === "canceled") return "Canceled";
  if (shipment?.estimatedDelivery) {
    const day = new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric" });
    return `Arrives ${day.format(new Date(shipment.estimatedDelivery))}`;
  }
  return order.status === "shipped" ? "On its way" : "Preparing your order";
}

export async function getMyOrders(customerId: string, locale: string, downstream: Downstream): Promise<MyOrdersResponse> {
  const orders = await downstream.listRecentOrders(customerId, 10, AbortSignal.timeout(800));

  const skus = [...new Set(orders.flatMap((o) => o.lines.slice(0, 3).map((l) => l.sku)))];
  const shipmentIds = orders.flatMap((o) => (o.shipmentId ? [o.shipmentId] : []));

  const [catalog, shipping] = await Promise.allSettled([
    skus.length ? downstream.getCatalogItems(skus, AbortSignal.timeout(400)) : Promise.resolve([]),
    shipmentIds.length ? downstream.getShipments(shipmentIds, AbortSignal.timeout(400)) : Promise.resolve([]),
  ]);

  const degraded: MyOrdersResponse["degraded"] = [];
  if (catalog.status === "rejected") degraded.push("thumbnails");
  if (shipping.status === "rejected") degraded.push("tracking");

  const thumbBySku = new Map(
    (catalog.status === "fulfilled" ? catalog.value : []).map((item) => [
      item.sku,
      item.images.find((image) => image.size === "thumb")?.url,
    ]),
  );
  const shipmentById = new Map((shipping.status === "fulfilled" ? shipping.value : []).map((s) => [s.id, s]));

  const cards = orders.map((order): MobileOrderCard => {
    const shipment = order.shipmentId ? shipmentById.get(order.shipmentId) : undefined;
    return {
      orderId: order.id,
      headline: headlineFor(order, shipment, locale),
      total: new Intl.NumberFormat(locale, { style: "currency", currency: order.currency }).format(order.totalCents / 100),
      itemCount: order.lines.reduce((sum, line) => sum + line.quantity, 0),
      thumbnails: order.lines
        .slice(0, 3)
        .map((line) => thumbBySku.get(line.sku))
        .filter((url): url is string => url !== undefined),
      tracking: shipment?.latestEvent ? { carrier: shipment.carrier, latest: shipment.latestEvent } : null,
    };
  });

  return { cards, degraded };
}
```

HTTP handler पतला है। प्रमाणीकरण किनारे पर संभाला गया, इसलिए BFF एक विश्वसनीय header से सत्यापित ग्राहक ID पढ़ता है, और caches को बताता है कि यह response निजी और अल्पकालिक है।

```typescript
// mobile-bff/routes.ts
export async function handleMyOrders(request: Request, downstream: Downstream): Promise<Response> {
  const customerId = request.headers.get("x-verified-customer-id");
  if (!customerId) return new Response(null, { status: 401 });
  const locale = request.headers.get("accept-language")?.split(",")[0] ?? "en-US";

  try {
    const body = await getMyOrders(customerId, locale, downstream);
    return Response.json(body, { headers: { "cache-control": "private, max-age=30" } });
  } catch {
    // Orders are required for this screen; without them there is nothing useful to show.
    return Response.json({ title: "Orders are temporarily unavailable" }, { status: 503, headers: { "retry-after": "5" } });
  }
}
```

mobile app एक request करता है और cards render करता है। अगर `degraded` में `"tracking"` है, तो यह एक त्रुटि दिखाने के बजाय tracking row छिपाता है। web टीम के स्वामित्व वाला web BFF एक अलग endpoint उजागर करता है जो पूरे line items और tracking समयरेखा लौटाता है। कोई टीम दूसरे की प्रतीक्षा नहीं करती।

## कब उपयोग करें

- clients उन्हें चाहिए डेटा, उसके आकार, या उनकी नेटवर्क परिस्थितियों में काफ़ी भिन्न हैं।
- mobile या embedded clients अन्यथा एक screen जोड़ने के लिए कई round trips करेंगे।
- एक साझा सामान्य-उद्देश्य API client टीमों के बीच एक समन्वय bottleneck बन गया है।
- अलग टीमें अलग clients की मालिक हैं, और आप चाहते हैं कि हर एक दूसरों से बातचीत किए बिना ship करे।
- आपको अपनी परिधि के अंदर client-विशिष्ट चिंताओं के लिए एक स्थान चाहिए जैसे single-page apps के लिए token संचालन, सर्वर-पक्ष rendering, या response प्रारूपण।

## कब उपयोग न करें

- आपके पास एक client है, या लगभग समान ज़रूरतों वाले कई clients। एक API सरल है।
- downstream सर्विसें पहले से मोटे-दाने वाले, client-अनुकूल APIs उजागर करती हैं, इसलिए BFF एक pass-through होगा।
- आप स्वामित्व के लिए लोग नहीं दे सकते। एक स्पष्ट स्वामी टीम के बिना एक BFF वही साझा bottleneck बनता है जिससे आप बचने की कोशिश कर रहे थे।
- [GraphQL](https://en.wikipedia.org/wiki/GraphQL) जैसी एक अकेली, लचीली query परत पहले से हर client को ठीक वही माँगने देती है जो उसे चाहिए, और आपकी टीमें उस model के साथ सहज हैं ([स्कीमा फ़ेडरेशन](../स्कीमा-फ़ेडरेशन/) देखें)।
- latency बजट एक अतिरिक्त नेटवर्क hop सोख नहीं सकते, और clients अच्छी तरह डिज़ाइन की सर्विसों को सीधे कॉल कर सकते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर client को उसकी screens और नेटवर्क के लिए आकार दिया एक API मिलता है | बनाने, तैनात करने, निगरानी करने, और सुरक्षित करने को अधिक सर्विसें |
| सीमित clients के लिए कम round trips और छोटे payloads | एकत्रीकरण और client कोड BFFs में दोहराया जाता है |
| client टीमें UI और backend एक साथ, बिना कतार के, बदलती हैं | client और सर्विसों के बीच एक और नेटवर्क hop |
| domain सर्विसें सामान्य और client flags से मुक्त रहती हैं | बिज़नेस लॉजिक के BFFs में रिसने का जोखिम |
| विफलता संचालन और अवनति प्रति client समायोजित | केंद्रित रहने के लिए स्पष्ट टीम स्वामित्व चाहिए |

केंद्रीय तनाव स्वायत्तता और दोहराव के बीच है। अलग BFFs हर टीम को स्वतंत्र रूप से चलने और हर API को कसा रखने देते हैं, कई स्थानों पर समान कोड की क़ीमत पर। Newman स्पष्ट हैं कि वह एक सर्विस के भीतर दोहराव की तुलना में सर्विसों में दोहराव अधिक आसानी से सहते हैं, क्योंकि साझा कोड निकालना युग्मन बनाता है। BFFs पतले रखें: वे संयोजित और आकार देते हैं, और बिज़नेस नियम domain सर्विसों में रहते हैं। जब वही एकत्रीकरण एक तीसरे BFF में दिखता है, तो उसे एक downstream सर्विस में धकेलने पर विचार करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **domain लॉजिक बाहर रखें।** एक BFF तय करता है कि क्या दिखाना है, यह नहीं कि एक ऑर्डर रद्द हो सकता है या नहीं। नियमों को उस सर्विस में रखें जो उनकी मालिक है।
- **समानांतर करें और बजट सेट करें।** स्वतंत्र downstream कॉलें समवर्ती रूप से जारी करें, हर एक को एक [टाइमआउट](../टाइमआउट/) दें, और तय करें कि कौन सी आवश्यक हैं।
- **आंशिक responses के लिए डिज़ाइन करें।** जो आपके पास है लौटाएँ और client को बताएँ कि क्या ग़ायब है, जैसा ऊपर की `degraded` सूची के साथ, ताकि वह उसके अनुसार render कर सके ([ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/))।
- **infrastructure साझा करें, फ़ीचर नहीं।** logging, tracing, और प्रमाणीकरण plumbing के लिए एक सामान्य सर्विस template उपयोग करें; screen-विशिष्ट लॉजिक की एक साझा library से बचें।
- **cross-cutting किनारे की चिंताएँ सामने रखें।** TLS, rate limiting, और token validation BFFs के सामने एक API gateway में रह सकते हैं ([गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/) देखें)।
- **client के साथ version करें।** mobile apps महीनों तक स्थापित रहते हैं; एक BFF को एक साथ कई app वर्ज़नों का समर्थन करना होगा।

## ज्ञात उपयोग

- साउंडक्लाउड, जहाँ Phil Calçado और सहयोगियों ने एक monolith से दूर जाने के दौरान BFFs पेश किए; Calçado का 2015 का लेख इसका वर्णन करता है।
- आरईए Group, जहाँ Newman प्रति mobile प्लेटफ़ॉर्म एक BFF के सख़्त model का वर्णन करते हैं।
- नेटफ़्लिक्स ने सर्वर पर चलने वाले client-विशिष्ट adapter कोड के साथ प्रति device परिवार अपना API ढाला, पैटर्न का एक प्रारंभिक रिश्तेदार जो उसके engineering blog में वर्णित है।

## संबंधित पैटर्न

- [API गेटवे](../api-गेटवे/): सभी clients के लिए एक अकेला प्रवेश बिंदु; एक BFF एक client-विशिष्ट backend है, कभी-कभी प्रति client प्रकार एक gateway के रूप में लागू।
- [गेटवे एग्रीगेशन](../गेटवे-एग्रीगेशन/): वह एकत्रीकरण तकनीक जिस पर एक BFF निर्भर है।
- [API कंपोज़िशन](../api-कंपोज़िशन/): एक query के लिए कई सर्विसों से डेटा संयोजित करना, जो BFFs अक्सर करते हैं।
- [गेटवे ऑफ़लोडिंग](../गेटवे-ऑफ़लोडिंग/): साझा किनारे की चिंताओं को BFFs से बाहर एक सामान्य gateway में ले जाता है।
- [रिमोट फ़साड](../रिमोट-फ़साड/): round trips घटाने के लिए सूक्ष्म-दाने वाले objects पर एक मोटे-दाने वाला interface, विचार का in-application पूर्वज।
- [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/): वैकल्पिक निर्भरताओं के विफल होने पर एक BFF एक screen को उपयोगी कैसे रखता है।
- [स्कीमा फ़ेडरेशन](../स्कीमा-फ़ेडरेशन/): एक GraphQL विकल्प जहाँ clients समर्पित backends के बजाय एक एकीकृत schema से query करते हैं।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): समझाता है कि BFF सीमाएँ टीम सीमाओं का अनुसरण क्यों करती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Sam Newman, “Pattern: Backends For Frontends”, samnewman.io, 2015। <https://samnewman.io/patterns/architectural/bff/>
- Phil Calçado, “The Back-end for Front-end Pattern (BFF)”, philcalcado.com, 2015। <https://philcalcado.com/2015/09/18/the_back_end_for_front_end_pattern_bff.html>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, दूसरा संस्करण, O'Reilly Media, 2021।
- Microsoft, “Backends for Frontends pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends>
- Chris Richardson, “Pattern: API Gateway / Backends for Frontends”, microservices.io। <https://microservices.io/patterns/apigateway.html>
- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, “Remote Facade”।
