---
title: सबडोमेन के अनुसार विभाजन
slug: सबडोमेन-के-अनुसार-विभाजन
category: microservices
kind: pattern
summary: सर्विस सीमाओं को domain-driven design से पाए उपडोमेनों और सीमित संदर्भों के इर्द-गिर्द खींचें, ताकि हर सर्विस एक सुसंगत domain मॉडल की मालिक हो।
aliases:
  - उपडोमेन द्वारा विघटन
  - सीमित-संदर्भ विघटन
  - डीडीडी विघटन
  - Decompose by Subdomain
  - Bounded-Context Decomposition
  - DDD Decomposition
tags:
  - microservices
  - decomposition
  - domain-driven-design
  - architecture
related:
  - बाउंडेड-कॉन्टेक्स्ट
  - व्यावसायिक-क्षमता-के-अनुसार-विभाजन
  - कोर-डोमेन
  - कॉन्टेक्स्ट-मैप
  - सर्वव्यापी-भाषा
  - एंटी-करप्शन-लेयर
  - डेटाबेस-पर-सर्विस
  - सर्विस-पर-टीम
---
# सबडोमेन के अनुसार विभाजन

## सारांश

उपडोमेन द्वारा विघटन सर्विस सीमाओं पर [domain-driven design](https://en.wikipedia.org/wiki/Domain-driven_design) (DDD) लागू करता है। आप बिज़नेस domain को उपडोमेनों में बाँटते हैं, हर एक को core, supporting, या generic के रूप में वर्गीकृत करते हैं, हर एक को उसके अपने [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) से मॉडल करते हैं, और हर सीमित संदर्भ को एक सर्विस के रूप में लागू करते हैं। सीमा वहाँ चलती है जहाँ एक domain मॉडल और उसकी भाषा सुसंगत रहती है, इसलिए हर सर्विस के पास सबके साथ साझा एक समझौते के बजाय एक सुसंगत मॉडल होता है।

## अन्य नाम

सीमित-संदर्भ विघटन (bounded-context decomposition), डीडीडी विघटन (DDD decomposition)।

## उद्देश्य

वहाँ सर्विस सीमाएँ पाएँ जहाँ domain मॉडल स्वाभाविक रूप से अलग होते हैं, ताकि हर सर्विस एक [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) वाले एक मॉडल की मालिक हो, और डिज़ाइन प्रयास वहाँ लगाएँ जहाँ बिज़नेस वास्तव में प्रतिस्पर्धा करता है।

## समस्या

एक food delivery कंपनी के monolith में एक `Order` class है। ग्राहक-सामने कोड इसे basket, मूल्यों, और promotions के लिए उपयोग करता है। रसोई इसे तैयारी tickets और समय के लिए उपयोग करती है। courier dispatch कोड इसे pickup और drop-off स्थानों के लिए उपयोग करता है। वित्त इसे commission और कर के लिए उपयोग करता है। class में 70 fields हैं, उनमें से आधे nullable क्योंकि वे केवल एक चरण में अर्थ रखते हैं, और 23 मानों वाला एक status enum जिसे कोई एक व्यक्ति नहीं समझा सकता।

जब टीम इसे बिज़नेस क्षमता द्वारा microservices में बाँटने की कोशिश करती है, तो उसे एक “Order Management” सर्विस मिलती है और वह वहीं वापस आ जाती है जहाँ से शुरू की थी: एक सर्विस जो एक अकेला, अतिभारित मॉडल रखती है जिसे लोगों के चार समूह चार अलग कारणों से बदलते हैं। “order” शब्द समस्या नहीं है। समस्या यह है कि रसोई, courier, और लेखाकार इससे अलग चीज़ें मतलब रखते हैं, और एक मॉडल को उन सबकी सेवा के लिए मजबूर करना हर बदलाव को हर दूसरे से जोड़ता है।

आपको उन स्थानों पर सीमाएँ पाने का एक तरीक़ा चाहिए जहाँ अर्थ बदलता है, और यह तय करने का एक तरीक़ा कि उनमें से कौन से क्षेत्र आपके सबसे अच्छे लोगों और आपके सबसे सावधान डिज़ाइन के हक़दार हैं।

## संदर्भ और प्रभावी कारक

- **प्रति अर्थ एक मॉडल।** हर उपयोग की सेवा करने की कोशिश करने वाला मॉडल अस्पष्ट और नाज़ुक बनता है। अलग मालिकों वाले अलग मॉडल कम भटकते हैं।
- **भाषा सीमाओं का अनुसरण करती है।** जब एक ही शब्द अलग समूहों के लिए अलग चीज़ें मतलब रखता है, तो वह आमतौर पर एक सीमा है।
- **सीमित डिज़ाइन क्षमता।** आप हर चीज़ को सावधानी से मॉडल नहीं कर सकते। प्रयास वहाँ जाना चाहिए जहाँ बिज़नेस अलग दिखता है।
- **सर्विस स्वायत्तता।** सर्विसों को स्वतंत्र रूप से बदलना, तैनात होना, और डेटा संग्रहित करना चाहिए।
- **सहयोग बोझ।** हर सीमा अनुवाद, एकीकरण, और eventual consistency जोड़ती है।
- **सीखने में समय लगता है।** domain समझ बनाते हुए सुधरती है, इसलिए पहली सीमाएँ शायद ही कभी परिपूर्ण होती हैं।

## समाधान

समस्या क्षेत्र का विश्लेषण करें, फिर समाधान क्षेत्र डिज़ाइन करें।

**समस्या क्षेत्र** में, domain को उपडोमेनों में बाँटें: बिज़नेस के ऐसे क्षेत्र जिनका अपना उद्देश्य और विशेषज्ञता है। DDD उन्हें वर्गीकृत करता है:

- **Core उपडोमेन**: जहाँ बिज़नेस प्रतिस्पर्धा करता है और अलग दिखता है। delivery कंपनी के लिए, dispatch अनुकूलन (couriers को orders से मिलाना) core है। इसे अपनी सबसे मज़बूत टीम के साथ in-house बनाएँ; [कोर डोमेन](../कोर-डोमेन/) देखें।
- **Supporting उपडोमेन**: आवश्यक और बिज़नेस के लिए विशिष्ट, लेकिन एक विभेदक नहीं, जैसे restaurant onboarding। इसे सरलता से बनाएँ।
- **Generic उपडोमेन**: हल की गई समस्याएँ जो हर बिज़नेस के पास हैं, जैसे भुगतान, पहचान, या email। एक मौजूदा उत्पाद ख़रीदें या अपनाएँ।

**समाधान क्षेत्र** में, हर उपडोमेन को एक सीमित संदर्भ से मॉडल करें: एक स्पष्ट सीमा जिसके अंदर एक मॉडल और एक भाषा सुसंगत रूप से लागू होती है। हर सीमित संदर्भ को एक सर्विस के रूप में लागू करें, [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) के अनुसार उसके अपने डेटा भंडार के साथ। जहाँ संदर्भ सहयोग करते हैं, संबंध को एक [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) में स्पष्ट रूप से वर्णित करें: कौन upstream है, कौन अनुरूप होता है, और कहाँ एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) अनुवाद करती है।

प्रतिभागी हैं:

- **उपडोमेन**: समस्या क्षेत्र का एक हिस्सा, core, supporting, या generic के रूप में वर्गीकृत।
- **सीमित संदर्भ**: एक मॉडल की समाधान-क्षेत्र सीमा; आदर्श रूप से प्रति उपडोमेन एक।
- **सर्विस**: एक सीमित संदर्भ लागू करने वाली तैनाती योग्य इकाई। एक बड़ा संदर्भ कुछ सर्विसों में बाँटा जा सकता है, लेकिन एक सर्विस को संदर्भों में नहीं फैलना चाहिए।
- **संदर्भ मानचित्र**: संदर्भों के बीच प्रलेखित संबंध और अनुवाद।
- **Domain विशेषज्ञ**: वे लोग जिनकी भाषा हर संदर्भ के मॉडल को परिभाषित करती है।

[व्यावसायिक क्षमता के अनुसार विभाजन](../व्यावसायिक-क्षमता-के-अनुसार-विभाजन/) से अंतर शुरुआती बिंदु है। क्षमता विघटन संगठन क्या करता है इसके एक business architecture मानचित्र से शुरू होता है। उपडोमेन विघटन मॉडलों और भाषा से शुरू होता है, और इस प्रश्न से कि बिज़नेस कहाँ प्रतिस्पर्धा करता है। व्यवहार में सीमाएँ अक्सर मेल खाती हैं; जहाँ वे भिन्न होती हैं, उपडोमेन दृश्य आमतौर पर एक ऐसा मॉडल उजागर करता है जिसे एक क्षमता नाम ने छिपाया था।

## संरचना

```mermaid
flowchart LR
    subgraph Core
        D[Dispatch context: Delivery, Courier]
    end
    subgraph Supporting
        K[Kitchen context: Ticket, PrepTime]
        O[Ordering context: Basket, Order]
    end
    subgraph Generic
        P[Payments context: wraps external provider]
    end
    O -- OrderPlaced event --> K
    O -- OrderPlaced event --> D
    K -- TicketReady event --> D
    O -- via anti-corruption layer --> P
```

हर box एक सर्विस के रूप में लागू एक सीमित संदर्भ है, उपडोमेन प्रकार से समूहित। Ordering संदर्भ `OrderPlaced` प्रकाशित करता है; Kitchen और Dispatch हर एक उसे अपने मॉडल में अनुवादित करता है (एक ticket, एक delivery)। Payments generic है, एक बाहरी प्रदाता द्वारा समर्थित, और Ordering संदर्भ उस तक एक anti-corruption layer के ज़रिए पहुँचता है ताकि प्रदाता का मॉडल अंदर रिसे नहीं।

## उदाहरण

अकेली `Order` class तीन सर्विसों में तीन मॉडल बनती है। हर संदर्भ केवल वह रखता है जिसकी उसे ज़रूरत है और साझा इवेंट को अपनी भाषा में अनुवादित करता है।

```typescript
// Published language: the event contract shared between contexts.
export interface OrderPlaced {
  type: "OrderPlaced";
  orderId: string;
  restaurantId: string;
  items: { menuItemId: string; name: string; quantity: number }[];
  deliveryAddress: { lat: number; lng: number; line1: string };
  placedAt: string; // ISO 8601
}

// Kitchen context: an order is a ticket to prepare.
namespace Kitchen {
  export type TicketState = "accepted" | "preparing" | "ready";

  export class Ticket {
    private state: TicketState = "accepted";
    constructor(
      readonly ticketId: string,
      readonly restaurantId: string,
      readonly lines: readonly { name: string; quantity: number }[],
      readonly readyBy: Date,
    ) {}

    startPreparing(): void {
      if (this.state !== "accepted") throw new Error(`cannot start a ${this.state} ticket`);
      this.state = "preparing";
    }
    markReady(): void {
      if (this.state !== "preparing") throw new Error("ticket is not being prepared");
      this.state = "ready";
    }
  }

  export function onOrderPlaced(event: OrderPlaced, prepMinutes: number): Ticket {
    const readyBy = new Date(Date.parse(event.placedAt) + prepMinutes * 60_000);
    return new Ticket(
      `ticket-${event.orderId}`,
      event.restaurantId,
      event.items.map(({ name, quantity }) => ({ name, quantity })),
      readyBy,
    );
  }
}

// Dispatch context (core): an order is a delivery to assign to a courier.
namespace Dispatch {
  export interface Location { lat: number; lng: number }
  export interface Courier { courierId: string; location: Location; available: boolean }

  export class Delivery {
    courierId?: string;
    constructor(
      readonly deliveryId: string,
      readonly pickup: Location,
      readonly dropOff: Location,
    ) {}

    assign(candidates: readonly Courier[]): Courier {
      const best = candidates
        .filter((c) => c.available)
        .sort((a, b) => distanceKm(a.location, this.pickup) - distanceKm(b.location, this.pickup))[0];
      if (!best) throw new Error(`no courier available for ${this.deliveryId}`);
      this.courierId = best.courierId;
      return best;
    }
  }

  export function onOrderPlaced(event: OrderPlaced, restaurantLocation: Location): Delivery {
    const { lat, lng } = event.deliveryAddress;
    return new Delivery(`delivery-${event.orderId}`, restaurantLocation, { lat, lng });
  }

  function distanceKm(a: Location, b: Location): number {
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }
}

// Usage: each service subscribes to the same event and builds its own model.
const event: OrderPlaced = {
  type: "OrderPlaced",
  orderId: "o-1042",
  restaurantId: "r-17",
  items: [{ menuItemId: "m-3", name: "Pad Thai", quantity: 2 }],
  deliveryAddress: { lat: 52.3702, lng: 4.8952, line1: "Damrak 1" },
  placedAt: new Date().toISOString(),
};

const ticket = Kitchen.onOrderPlaced(event, 15);
ticket.startPreparing();

const delivery = Dispatch.onOrderPlaced(event, { lat: 52.3676, lng: 4.9041 });
delivery.assign([
  { courierId: "c-1", location: { lat: 52.36, lng: 4.9 }, available: true },
  { courierId: "c-2", location: { lat: 52.39, lng: 4.88 }, available: true },
]);
```

वास्तविक कोड में हर namespace अपनी repository और डेटाबेस के साथ एक अलग सर्विस है; namespaces उदाहरण को एक listing में रखते हैं। रसोई कभी निर्देशांक नहीं देखती और dispatcher कभी menu items नहीं देखता। हर मॉडल अपने नियम लागू करता है (तैयारी शुरू होने से पहले एक ticket को तैयार चिह्नित नहीं किया जा सकता), और एकमात्र युग्मन प्रकाशित `OrderPlaced` अनुबंध है। ध्यान दें कि परिष्कार कहाँ रहता है: dispatch, core उपडोमेन, वह जगह है जहाँ आप वास्तविक routing और अनुकूलन में निवेश करेंगे, जबकि रसोई मॉडल जान-बूझकर सरल रहता है।

## कब उपयोग करें

- domain जटिल है, और एक ही शब्द विशेषज्ञों के अलग समूहों के लिए अलग चीज़ें मतलब रखते हैं।
- आपके पास domain विशेषज्ञों तक पहुँच है और आप सहयोगी modeling वहन कर सकते हैं, जैसे event storming कार्यशालाएँ।
- आपको तय करना है कि engineering प्रयास कहाँ निवेश करें, और core, supporting, और generic वर्गीकरण एक स्पष्ट उत्तर देता है।
- एक क्षमता-आधारित विभाजन ने एक ऐसी सर्विस उत्पन्न की जिसका मॉडल अभी भी अतिभारित है।
- आप पहले से सर्विसों के अंदर DDD tactical पैटर्न ([एग्रीगेट](../एग्रीगेट/), [डोमेन इवेंट](../डोमेन-इवेंट/)) उपयोग कर रहे हैं और चाहते हैं कि सीमाएँ मेल खाएँ।

## कब उपयोग न करें

- domain थोड़े व्यवहार वाला सरल CRUD (create, read, update, delete) है। उपडोमेन विश्लेषण बहुत कुछ उजागर किए बिना औपचारिकता जोड़ता है।
- वास्तविक domain ज्ञान वाला कोई उपलब्ध नहीं। अकेले engineers द्वारा अनुमानित सीमित संदर्भ डेटाबेस schema को प्रतिबिंबित करते हैं।
- एक विश्वसनीय बिज़नेस क्षमता मानचित्र पहले से मौजूद है और domain मॉडल सीधे हैं। [व्यावसायिक क्षमता के अनुसार विभाजन](../व्यावसायिक-क्षमता-के-अनुसार-विभाजन/) आपको वहाँ तेज़ी से पहुँचाता है।
- उत्पाद प्रारंभिक है और domain ख़राब समझा गया है। एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) में modules से शुरू करें, जहाँ एक सीमा हिलाना एक refactoring है, migration नहीं।
- आप हर [एग्रीगेट](../एग्रीगेट/) को एक सर्विस बनाने के लालच में हैं। aggregates एक संदर्भ के अंदर सुसंगतता सीमाएँ हैं, अपने आप में सर्विसें होने के लिए बहुत छोटे ([नैनोसर्विसेज़](../नैनोसर्विसेज़/) देखें)।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर सर्विस का एक सुसंगत मॉडल और भाषा है | domain विशेषज्ञता और modeling कौशल चाहिए जो कई टीमों में नहीं |
| सीमाएँ वहाँ पड़ती हैं जहाँ अर्थ बदलते हैं, जो cross-service बदलावों को न्यूनतम करता है | मॉडलों के बीच अनुवाद कोड, इवेंट, और eventual consistency जोड़ता है |
| core, supporting, और generic वर्गीकरण प्रयास और build-बनाम-buy निर्णयों पर ध्यान केंद्रित करता है | प्रारंभिक सीमाएँ अक्सर ग़लत होती हैं और डेटा बँटने के बाद हिलाना महँगा है |
| संदर्भ मानचित्र एकीकरण संबंधों को स्पष्ट बनाते हैं | DDD शब्दावली ऐसा jargon बन सकती है जो उन्हीं बिज़नेस लोगों को बाहर करे जिन्हें शामिल करना चाहिए |
| इवेंट-चालित एकीकरण और DDD tactical पैटर्नों के साथ अच्छा काम करता है | अति-उत्साही टीमें बहुत सारे छोटे संदर्भ उत्पन्न करती हैं |

केंद्रीय तनाव मॉडल शुद्धता और एकीकरण लागत के बीच है। हर नया सीमित संदर्भ आपको एक साफ़ मॉडल और बनाए रखने को एक नया अनुवाद देता है। वहाँ बाँटें जहाँ भाषा और नियम वास्तव में अलग होते हैं, और स्वतंत्रता की क़ीमत के रूप में संदर्भों में डेटा के कुछ दोहराव (एक order ID, एक पता) को स्वीकार करें। जब दो संदर्भ हर field को एक-से-एक अनुवादित करते हैं और क़दम मिलाकर बदलते हैं, तो वे शायद एक संदर्भ हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **भाषा सुनें।** event storming या समान कार्यशालाएँ चलाएँ और नोट करें कि विशेषज्ञ कहाँ एक ही शब्द अलग तरह से या एक ही चीज़ के लिए अलग शब्द उपयोग करते हैं। वे उम्मीदवार सीमाएँ हैं।
- **बाँटने से पहले map करें।** लक्ष्य डिज़ाइन करने से पहले, monolith के अंतर्निहित संदर्भों सहित, वर्तमान सिस्टम का [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) खींचें।
- **पहचानकर्ता साझा करें, मॉडल नहीं।** संदर्भ एक-दूसरे की entities को ID से संदर्भित करते हैं और केवल वे attributes कॉपी करते हैं जिनकी उन्हें ज़रूरत है।
- **प्रकाशित अनुबंध उपयोग करें।** एकीकरण इवेंट और APIs को एक प्रकाशित भाषा के रूप में परिभाषित करें, versioned और उपभोक्ता-परीक्षित ([कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) देखें)।
- **generic उपडोमेन ख़रीदें।** भुगतान, पहचान, और सूचनाएँ शायद ही बनाने लायक हैं। उत्पाद को एक [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) के पीछे लपेटें।
- **core को छोटा और अच्छे कर्मचारियों वाला रखें।** सबसे अनुभवी engineers को core उपडोमेन को सौंपें, और generic चिंताओं को उसमें ले जाने का विरोध करें।
- **सीमाओं पर फिर से विचार करें।** जैसे domain विकसित होता है, संदर्भ मिल या बँट सकते हैं। पहले मानचित्र को स्थायी मानने के बजाय इसकी योजना बनाएँ।

## ज्ञात उपयोग

- *Microservices Patterns* में क्रिस रिचर्डसन का FTGO उदाहरण order taking, kitchen management, delivery, और accounting जैसे उपडोमेन पहचानता है, और उन्हें सर्विसों पर map करता है।
- माइक्रोसॉफ़्ट की एज़्योर आर्किटेक्चर सेंटर की microservices डिज़ाइन करने पर मार्गदर्शिका एक drone delivery application के domain विश्लेषण से गुज़रती है, उपडोमेनों से सीमित संदर्भों तक सर्विसों तक।
- वॉन वर्नन की *Implementing Domain-Driven Design* एक बहु-संदर्भ नमूना application पर उपडोमेन और संदर्भ mapping से गुज़रती है।

## संबंधित पैटर्न

- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): वह DDD निर्माण खंड जिसे यह पैटर्न सर्विसों में बदलता है।
- [व्यावसायिक क्षमता के अनुसार विभाजन](../व्यावसायिक-क्षमता-के-अनुसार-विभाजन/): एक क्षमता मानचित्र पर आधारित सहोदर रणनीति; अक्सर पहले उपयोग, फिर उपडोमेन विश्लेषण से परिष्कृत।
- [कोर डोमेन](../कोर-डोमेन/): उपडोमेन वर्गीकरण जो तय करता है कि कहाँ निवेश करें।
- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): प्रलेखित करता है कि परिणामी सर्विसें कैसे संबंधित हैं।
- [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/): साझा भाषा जिसकी सीमाएँ संदर्भ उजागर करती हैं।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एक संदर्भ के मॉडल को upstream या बाहरी मॉडलों से बचाती है।
- [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/): हर संदर्भ के मॉडल को उसके अपने भंडार में रखता है।
- [सर्विस पर टीम](../सर्विस-पर-टीम/): हर संदर्भ को एक अकेली स्वामी टीम देता है।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003।
- Eric Evans, *Domain-Driven Design Reference*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013।
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021।
- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 2, “Decomposition strategies”। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Decompose by subdomain”, microservices.io। <https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- Martin Fowler, “BoundedContext”, martinfowler.com, 2014। <https://martinfowler.com/bliki/BoundedContext.html>
- Microsoft, “Using domain analysis to model microservices”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Microsoft, “Identify domain-model boundaries for each microservice”, .NET Microservices: Architecture for Containerized .NET Applications। <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/architect-microservice-container-applications/identify-microservice-domain-model-boundaries>
- Wikipedia, “Domain-driven design”। <https://en.wikipedia.org/wiki/Domain-driven_design>
