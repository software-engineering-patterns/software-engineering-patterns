---
title: पार्टनरशिप
slug: पार्टनरशिप
category: domain-driven-design
kind: pattern
summary: जब दो टीमों के bounded contexts साथ सफल या विफल होते हैं, तो एक के दूसरे पर हुक्म चलाने के बजाय उन्हें भागीदारों के रूप में संयुक्त रूप से योजना, एकीकरण, और release करवाएँ।
aliases:
  - साझेदारी
  - पार्टनरशिप
  - Partnership
tags:
  - domain-driven-design
  - strategic-design
  - context-mapping
  - team-organization
related:
  - शेयर्ड-कर्नेल
  - कस्टमर-सप्लायर
  - कॉन्टेक्स्ट-मैप
  - बाउंडेड-कॉन्टेक्स्ट
  - सेपरेट-वेज़
  - कंटीन्यूअस-इंटीग्रेशन
  - कॉनवे-का-नियम
  - फ़ीचर-टॉगल
---
# पार्टनरशिप

## सारांश

Partnership दो टीमों के बीच एक संबंध है जिनके [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) एक-दूसरे पर इतनी निकटता से निर्भर हैं कि एक सफल नहीं हो सकता जबकि दूसरा विफल हो। एक upstream के एक downstream पर शर्तें थोपने के बजाय, दोनों टीमें अपनी योजना का समन्वय करती हैं, संयुक्त रूप से एकीकरण का प्रबंधन करती हैं, और अपने releases साथ निर्धारित करती हैं। Evans ने इसे 2015 के *Domain-Driven Design Reference* में context-mapping शब्दावली में जोड़ा।

## उद्देश्य

दो टीमों के बीच एक परस्पर निर्भरता को स्पष्ट और प्रबंधनीय बनाएँ, संयुक्त योजना, एक संयुक्त रूप से स्वामित्व वाला एकीकरण, और समन्वित डिलीवरी स्थापित करके, ताकि किसी भी टीम के बदलाव दूसरी को न तोड़ें और दोनों अपने साझा लक्ष्य तक पहुँचें।

## समस्या

एक food-delivery कंपनी निर्धारित deliveries शुरू कर रही है: ग्राहक आज कल शाम 7 बजे की delivery के लिए ऑर्डर करते हैं। ordering टीम ऑर्डर जीवनचक्र और ग्राहक अनुभव की स्वामी है। dispatch टीम courier assignment और routing की स्वामी है। कोई भी अकेले सुविधा ship नहीं कर सकती। ordering को dispatch से एक भविष्य time slot स्वीकार करवाना और क्षमता की पुष्टि करवानी है। dispatch को ordering से एक delivery खिड़की के साथ निर्धारित ऑर्डर भेजवाने और slot शुरू होने से पहले रद्दीकरण संभलवाने हैं।

शुरुआत में, टीमें इसे किसी भी upstream-downstream एकीकरण की तरह मानती हैं। ordering dispatch से एक API माँगता है; dispatch इसे अगली तिमाही के अपने backlog पर रखता है। ordering एक अनुमानित interface के विरुद्ध बनाता है। dispatch कुछ अलग ship करता है। हर टीम की sprint समीक्षा हरा दिखाती है, और end-to-end प्रवाह काम नहीं करता। marketing launch तिथि दो बार खिसकती है। दोनों टीमें एक-दूसरे को दोष देती हैं, क्योंकि हर एक दूसरी को निर्भरता के रूप में देखती है।

वास्तविक मुद्दा संरचनात्मक है। इन दोनों संदर्भों की एक साझा परिणाम पर परस्पर निर्भरता है। कोई भी upstream नहीं। एक-दिशात्मक निर्भरता के लिए डिज़ाइन किया एक संबंध इसे प्रबंधित नहीं कर सकता।

## संदर्भ और प्रभावी कारक

- **परस्पर निर्भरता।** हर टीम को दूसरी से चीज़ें चाहिए। किसी को एक निश्चित आपूर्तिकर्ता नहीं माना जा सकता।
- **साझा लक्ष्य।** व्यावसायिक परिणाम (निर्धारित-delivery सुविधा) केवल तब मौजूद होता है जब दोनों पक्ष साथ काम करें।
- **अलग मॉडल अभी भी मायने रखते हैं।** ordering और dispatch के एक “ऑर्डर” के वैध रूप से अलग मॉडल हैं; उन्हें एक संदर्भ में विलय करना वह स्पष्टता खो देगा।
- **समन्वय समय लेता है।** संयुक्त योजना, साझा अनुष्ठान, और समकालिक releases हर टीम के स्वतंत्र प्रवाह को धीमा करते हैं।
- **भरोसा और निकटता भिन्न होते हैं।** Partnership तब काम करती है जब टीमें आसानी से बात कर सकें और सहयोग करना चाहें। यह संगठनात्मक, राजनीतिक, या भौगोलिक दूरी के पार विफल होती है।
- **संबंध बदलते हैं।** एक launch के लिए फिट एक partnership सुविधा के स्थिर होने के बाद अनावश्यक हो सकती है।

## समाधान

जब दोनों में से किसी भी संदर्भ में एक विफलता का मतलब दोनों के लिए साझा लक्ष्य की विफलता हो, तो उनकी स्वामी टीमों को भागीदार बनाएँ। व्यवहार में:

- **संयुक्त योजना।** टीमें अपनी सीमा पार करने वाली सुविधाओं की साथ योजना बनाती हैं और अपने milestones संरेखित करती हैं।
- **एकीकरण का संयुक्त प्रबंधन।** संदर्भों के बीच का interface दोनों टीमों का है। कोई भी बदलाव प्रस्तावित कर सकती है; कोई भी इसे एकतरफ़ा नहीं बदलती।
- **साझा एकीकरण tests।** एक test suite जो end-to-end अंतःक्रिया का परीक्षण करता है दोनों टीमों की pipelines में चलता है, ताकि भागीदार को तोड़ने वाला कोई भी बदलाव merge से पहले विफल हो।
- **समन्वित releases।** interface को प्रभावित करने वाले बदलाव साथ ship होते हैं, अक्सर एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) के पीछे जिसे दोनों टीमें नियंत्रित करती हैं।
- **प्रत्यक्ष संचार।** developers एक-दूसरे से बात करते हैं, एक ticket कतार के ज़रिए नहीं।

प्रतिभागी हैं:

- **दो bounded contexts**, हर एक अपने मॉडल और कोड के साथ।
- **दो टीमें**, हर एक एक संदर्भ की स्वामी, सहयोग के एक स्थायी समझौते के साथ।
- **एकीकरण अनुबंध**, संयुक्त रूप से स्वामित्व और विकसित।
- **एक संयुक्त test suite और release योजना**, व्यावहारिक मशीनरी जो partnership को ईमानदार रखती है।

Partnership को [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/) पर दो पड़ोसियों से भ्रमित करना आसान है। एक [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/) का मतलब है टीमें वास्तविक कोड या schema साझा करती हैं, मॉडल का एक उपसमूह जिसे दोनों उपयोग करती हैं। Partnership कोई मॉडल साझा नहीं करती; यह ज़िम्मेदारी और एक समय-सारणी साझा करती है। एक [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/) संबंध एक-दिशात्मक है: downstream ग्राहक की ज़रूरतें upstream आपूर्तिकर्ता की योजनाओं को आकार देती हैं, लेकिन आपूर्तिकर्ता ग्राहक पर निर्भर नहीं। Partnership द्वि-दिशात्मक है।

## संरचना

```mermaid
flowchart LR
    subgraph Ordering["Ordering team / context"]
        OModel["Order, DeliveryWindow"]
    end
    subgraph Dispatch["Dispatch team / context"]
        DModel["Job, Slot, Courier"]
    end
    OModel -- "reserve slot, cancel" --> DModel
    DModel -- "slot confirmed, slot lost" --> OModel
    Contract[["Jointly owned contract<br/>+ shared integration tests<br/>+ release toggle"]]
    Ordering -.- Contract
    Dispatch -.- Contract
```

दोनों संदर्भ एक-दूसरे को भेजते और प्राप्त करते हैं, जो निर्भरता को परस्पर बनाता है। अनुबंध box एक साझा runtime घटक नहीं है। यह एक समझौते का प्रतिनिधित्व करता है: संदेश और API परिभाषाएँ, एक test suite जिसे दोनों pipelines चलाती हैं, और एक release toggle जिसे टीमें साथ पलटती हैं।

## उदाहरण

dispatch टीम एक slot-आरक्षण API उजागर करती है, और ordering टीम इसे उपभोग करती है। dispatch टीम बदले में रद्दीकरण events के लिए ordering पर निर्भर है। दिलचस्प हिस्सा API नहीं है बल्कि संयुक्त रूप से बनाए रखा एकीकरण test है जिसे दोनों repositories चलाती हैं, और release toggle जो सुविधा की रक्षा करता है।

```typescript
// Dispatch context: its own model of slots and capacity.
export interface SlotReservation {
  reservationId: string;
  orderRef: string;
  windowStart: Date;
  windowEnd: Date;
  status: "held" | "confirmed" | "released";
}

export class NoCapacityError extends Error {}

export class SlotService {
  private readonly reservations = new Map<string, SlotReservation>();
  constructor(private readonly capacityPerWindow: number) {}

  reserve(orderRef: string, windowStart: Date, windowEnd: Date): SlotReservation {
    const taken = [...this.reservations.values()].filter(
      (r) => r.status !== "released" && r.windowStart.getTime() === windowStart.getTime(),
    ).length;
    if (taken >= this.capacityPerWindow) throw new NoCapacityError(`No couriers free at ${windowStart.toISOString()}`);
    const reservation: SlotReservation = {
      reservationId: crypto.randomUUID(), orderRef, windowStart, windowEnd, status: "held",
    };
    this.reservations.set(reservation.reservationId, reservation);
    return reservation;
  }

  confirm(reservationId: string): void {
    this.mustFind(reservationId).status = "confirmed";
  }

  // Called when ordering publishes an OrderCanceled event: dispatch depends on ordering here.
  releaseForOrder(orderRef: string): void {
    for (const r of this.reservations.values()) if (r.orderRef === orderRef) r.status = "released";
  }

  private mustFind(id: string): SlotReservation {
    const r = this.reservations.get(id);
    if (!r) throw new Error(`Unknown reservation ${id}`);
    return r;
  }
}
```

```typescript
// Ordering context: its own model of scheduled orders.
export interface DispatchPort {
  reserve(orderRef: string, windowStart: Date, windowEnd: Date): { reservationId: string };
  confirm(reservationId: string): void;
  releaseForOrder(orderRef: string): void;
}

export interface Flags { isEnabled(flag: "scheduled-delivery"): boolean }

export type ScheduledOrder = {
  orderId: string;
  window: { start: Date; end: Date };
  reservationId: string;
  state: "placed" | "canceled";
};

export class SchedulingService {
  constructor(private readonly dispatch: DispatchPort, private readonly flags: Flags) {}

  place(orderId: string, start: Date): ScheduledOrder {
    if (!this.flags.isEnabled("scheduled-delivery")) throw new Error("Scheduled delivery is not available yet");
    const end = new Date(start.getTime() + 30 * 60_000);
    const { reservationId } = this.dispatch.reserve(orderId, start, end);
    this.dispatch.confirm(reservationId);
    return { orderId, window: { start, end }, reservationId, state: "placed" };
  }

  cancel(order: ScheduledOrder): ScheduledOrder {
    this.dispatch.releaseForOrder(order.orderId); // in production, an OrderCanceled event
    return { ...order, state: "canceled" };
  }
}
```

partnership इस test file में रहती है। यह एक छोटी repository में बैठती है जिसकी दोनों टीमें स्वामी हैं (`@acme/dispatch` और `@acme/ordering` packages दोनों टीमों के builds हैं), और हर टीम की CI pipeline इसे अपने नवीनतम build के विरुद्ध चलाती है, ताकि किसी भी तरफ़ का बदलाव जो दूसरे को तोड़ता है merge से पहले विफल हो। उदाहरण Node.js का अंतर्निहित test runner उपयोग करता है।

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { SlotService, NoCapacityError } from "@acme/dispatch";
import { SchedulingService, type Flags } from "@acme/ordering";

const enabled: Flags = { isEnabled: () => true };
const sevenPm = new Date("2026-12-12T19:00:00Z");

test("a canceled scheduled order frees its courier slot for another customer", () => {
  const dispatch = new SlotService(1);
  const ordering = new SchedulingService(dispatch, enabled);

  const first = ordering.place("ord-1", sevenPm);
  assert.throws(() => ordering.place("ord-2", sevenPm), NoCapacityError);

  ordering.cancel(first);
  const second = ordering.place("ord-2", sevenPm);
  assert.equal(second.state, "placed");
});

test("the feature stays off until both teams flip the shared toggle", () => {
  const ordering = new SchedulingService(new SlotService(5), { isEnabled: () => false });
  assert.throws(() => ordering.place("ord-3", sevenPm), /not available yet/);
});
```

कोई भी टीम अकेले पहला test नहीं लिख सकती थी। यह साझा परिणाम encode करता है, “जब ग्राहक रद्द करते हैं तो क्षमता नहीं खोती”, जो केवल दोनों संदर्भों के पार मौजूद है। जब dispatch टीम बाद में `releaseForOrder` को एक कारण कोड माँगने के लिए बदलती है, तो यह test उनकी pipeline में विफल होता है, और बदलाव production के बजाय संयुक्त योजना में जाता है।

## कब उपयोग करें

- दो संदर्भों की एक वास्तविक परस्पर निर्भरता है: हर एक को एक साझा व्यावसायिक परिणाम देने के लिए दूसरे की ज़रूरत है।
- टीमें आसानी से संवाद कर सकती हैं और उनकी एक सहयोगी कार्य संस्कृति है, आदर्श रूप से एक ही संगठन और समान time zones में।
- एक महत्वपूर्ण सुविधा दोनों संदर्भों को पार करती है और दोनों को इसका समर्थन करने के लिए अपने मॉडल विकसित करने होंगे।
- किसी भी टीम का दूसरी पर स्वाभाविक अधिकार नहीं, इसलिए एक upstream-downstream संबंध कृत्रिम होगा।
- युग्मन वास्तविक है लेकिन मॉडल इतने भिन्न हैं कि संदर्भों को विलय करना, या एक [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/) साझा करना, ग़लत होगा।

## कब उपयोग न करें

- निर्भरता एक तरफ़ चलती है। [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/) उपयोग करें, या अगर upstream सहयोग नहीं करेगा तो [कन्फ़ॉर्मिस्ट](../कन्फ़ॉर्मिस्ट/)।
- टीमें संगठन, प्रोत्साहनों, या भूगोल में दूर हैं, इसलिए संयुक्त योजना धीमी और निराशाजनक होगी।
- एकीकरण का मूल्य छोटा है। [सेपरेट वेज़](../सेपरेट-वेज़/) बेहतर उत्तर हो सकता है।
- दोनों संदर्भ इतने उलझे हैं कि वे वास्तव में एक मॉडल हैं। उन्हें एक bounded context और एक टीम में विलय करें।
- आपके पास कई टीमें हैं जो सभी एक-दूसरे पर निर्भर हैं। कई टीमों के बीच जोड़ी-वार partnerships एक समन्वय जाल पैदा करती हैं जो सबको रोक देता है; सीमाओं पर फिर से विचार करें या एक [ओपन होस्ट सर्विस](../ओपन-होस्ट-सर्विस/) प्रस्तुत करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| साझा परिणाम एक टीम के दूसरी को रोके बिना दिए जाते हैं | निरंतर समन्वय ओवरहेड: संयुक्त योजना, meetings, समकालिक releases |
| एकीकरण समस्याएँ साझा tests के ज़रिए जल्दी सामने आती हैं | हर टीम अपनी समय-सारणी पर कुछ स्वायत्तता खोती है |
| हर संदर्भ अपना मॉडल और कोड रखता है | सद्भावना पर निर्भर; भरोसा घटने या प्राथमिकताएँ भिन्न होने पर टूट जाती है |
| परस्पर निर्भरता की स्पष्ट, सुस्पष्ट स्वीकृति | टीमों को आवश्यकता से अधिक समय तक साथ बाँधने की प्रवृत्ति |
| प्रत्यक्ष developer-से-developer संचार को प्रोत्साहित करती है | कई टीमों तक स्केल नहीं होती |

केंद्रीय तनाव सहयोग बनाम स्वायत्तता है। एक partnership हर टीम के स्वतंत्र प्रवाह का सौदा कुछ ऐसा देने की क्षमता के लिए करती है जिसे कोई भी अकेले नहीं बना सकती थी। वह सौदा संयुक्त खोज की अवधि के दौरान उत्कृष्ट है और एक स्थायी व्यवस्था के रूप में एक ख़राब सौदा। Team Topologies अपने “collaboration” अंतःक्रिया मोड के बारे में एक समान बात कहती है: यह नवाचार के लिए शक्तिशाली है और बनाए रखने में महँगा। एक partnership को एक जीवनकाल वाली चीज़ मानें, और साझा सुविधा के स्थिर होने पर एक ढीले संबंध की ओर बढ़ने की योजना बनाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **partnership को context map पर लिखें** दोनों टीमों के नाम, साझा लक्ष्य, और एक अपेक्षित समीक्षा तिथि के साथ।
- **साझा tests स्वचालित करें।** संयुक्त एकीकरण या contract tests, दोनों pipelines में चलाए, अच्छे इरादों को प्रवर्तन में बदलते हैं। दोनों codebases में [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) पैटर्न का तकनीकी हृदय है।
- **toggles के साथ releases का समन्वय करें।** एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) दोनों टीमों को साथ release करते हुए स्वतंत्र रूप से deploy करने देता है।
- **छोटे संयुक्त योजना sessions रखें।** एक आवर्ती cross-team योजना slot आमतौर पर पर्याप्त है; दैनिक संयुक्त standups की शायद ही कभी ज़रूरत होती है।
- **मॉडलों को अलग रखें।** “समय बचाने” के लिए domain classes साझा करने के प्रलोभन का विरोध करें। यह partnership को किसी के तय किए बिना एक Shared Kernel में बदल देता है।
- **[कॉनवे का नियम](../कॉनवे-का-नियम/) का ध्यान रखें।** अगर दोनों टीमों को लगातार एक-दूसरे की ज़रूरत है, तो bounded context सीमा ग़लत जगह हो सकती है। विचार करें कि क्या एक पुनर्गठन, या एक [इनवर्स कॉनवे मैन्यूवर](../इनवर्स-कॉनवे-मैन्यूवर/), partnership की ज़रूरत हटा देगा।
- **निकास की योजना बनाएँ।** जब सुविधा स्थिर हो, तो Customer-Supplier या एक Open Host Service पर उतरें ताकि हर टीम अपनी स्वतंत्रता वापस पाए।

## ज्ञात उपयोग

- एवन्स का *Domain-Driven Design Reference* (2015) Partnership को उनकी 2003 की पुस्तक के संबंधों के साथ context-mapping पैटर्नों में सूचीबद्ध करता है।
- व्लाड Khononov की *Learning Domain-Driven Design* Partnership को bounded contexts को एकीकृत करने के सहयोग पैटर्नों में से एक के रूप में, Shared Kernel के बगल में, प्रस्तुत करती है।
- डीडीडी Crew की context-mapping cheat sheet context maps बनाने के लिए एक टीम संबंध प्रकार के रूप में Partnership शामिल करती है।

## संबंधित पैटर्न

- [शेयर्ड कर्नेल](../शेयर्ड-कर्नेल/): दूसरा निकट-सहयोग संबंध; टीमें केवल ज़िम्मेदारी और समय-सारणी के बजाय स्वयं मॉडल का हिस्सा साझा करती हैं।
- [कस्टमर-सप्लायर](../कस्टमर-सप्लायर/): एक एक-दिशात्मक निर्भरता जहाँ downstream की ज़रूरतें upstream की योजना को आकार देती हैं; अक्सर वह जो एक partnership चीज़ों के स्थिर होने पर बनती है।
- [सेपरेट वेज़](../सेपरेट-वेज़/): विपरीत विकल्प, कोई एकीकरण और कोई समन्वय नहीं।
- [कॉन्टेक्स्ट मैप](../कॉन्टेक्स्ट-मैप/): जहाँ partnership दर्ज और समीक्षित की जाती है।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): partnerships दो संदर्भों को जोड़ती हैं जो भिन्न रहते हैं।
- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): वह अभ्यास जो दोनों पक्षों को लगातार एकीकृत रखता है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): deployment को समन्वित release से अलग करता है।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): समझाता है कि स्थायी partnerships ग़लत जगह की सीमाओं का संकेत क्यों दे सकती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 14, “Maintaining Model Integrity”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 3, “Context Maps”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly Media, 2021, अध्याय 4, “Integrating Bounded Contexts”। <https://www.oreilly.com/library/view/learning-domain-driven-design/9781098100124/>
- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
- DDD Crew, “Context Mapping” संदर्भ और cheat sheet। <https://github.com/ddd-crew/context-mapping>
- Martin Fowler, “Continuous Integration”, martinfowler.com। <https://martinfowler.com/articles/continuousIntegration.html>
- Wikipedia, “Conway's law”। <https://en.wikipedia.org/wiki/Conway%27s_law>
