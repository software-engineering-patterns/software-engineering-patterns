---
title: एनालिसिस पैरालिसिस
slug: एनालिसिस-पैरालिसिस
category: anti-patterns
kind: anti-pattern
summary: एक टीम एक पूर्ण और सही डिज़ाइन की खोज में विश्लेषण, modeling, और बहस करती रहती है, और कभी निर्माण में इतना आगे नहीं जाती कि सीखे कि इसे वास्तव में क्या चाहिए।
aliases:
  - विश्लेषण पक्षाघात
  - विश्लेषण द्वारा पक्षाघात
  - अति-विश्लेषण
  - Analysis Paralysis
  - Paralysis by analysis
  - Overanalysis
tags:
  - project-management
  - decision-making
  - process
  - agile
related:
  - बिग-डिज़ाइन-अप-फ़्रंट
  - स्पाइक
  - टाइमबॉक्सिंग
  - वॉकिंग-स्केलेटन
  - मिनिमम-वायबल-प्रोडक्ट
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
  - डिज़ाइन-बाय-कमेटी
  - बाइकशेडिंग
---
# एनालिसिस पैरालिसिस

## सारांश

[Analysis paralysis](https://en.wikipedia.org/wiki/Analysis_paralysis) तब होता है जब एक project समस्या को पूरी तरह समझने और निर्दिष्ट करने में इतना समय लगाता है कि यह कभी इसे हल करना शुरू नहीं करता, या इतनी देर से शुरू करता है कि कोड आने तक विश्लेषण पुराना हो जाता है। आवश्यकता दस्तावेज़ बढ़ते हैं, models अधिक अमूर्त होते जाते हैं, हर निर्णय तीन नए प्रश्न खोलता है, और टीम का आत्मविश्वास ऊपर के बजाय नीचे जाता है। काम ज़िम्मेदार लगता है, क्योंकि यह सावधान है, लेकिन यह कोई प्रतिक्रिया उत्पन्न नहीं करता, और प्रतिक्रिया के बिना विश्लेषण अभिसरित होना बंद कर देता है।

Brown, Malveau, McCormick, और Mowbray इसकी जड़ एक विश्वास में रखते हैं कि समस्या पहले से पूरी तरह जानने योग्य है: कि पर्याप्त विश्लेषण के साथ, आप कोई कोड लिखने से पहले डिज़ाइन सही कर सकते हैं। अधिकांश software में, आप जो सबसे महत्वपूर्ण चीज़ें सीखते हैं वे निर्माण और shipping से आती हैं, इसलिए निर्माण के बिना विश्लेषण अंततः एक जगह घूमता रहता है।

## अन्य नाम

विश्लेषण द्वारा पक्षाघात (paralysis by analysis), अति-विश्लेषण (overanalysis), और बातचीत में “योजना द्वारा मृत्यु” (death by planning)। यह वाक्यांश software से पहले का है; यह सामान्य रूप से व्यक्तिगत और संगठनात्मक निर्णय-निर्माण का वर्णन करता है। software में यह भारी अग्रिम चरणों से निकटता से जुड़ा है जैसे एक [waterfall model](https://en.wikipedia.org/wiki/Waterfall_model) में एक विस्तारित आवश्यकता या डिज़ाइन चरण।

इसे अपने पड़ोसियों से अलग रखें। [बिग डिज़ाइन अप फ़्रंट](../बिग-डिज़ाइन-अप-फ़्रंट/) एक *विधि* है: निर्माण से पहले डिज़ाइन करें। analysis paralysis वह *विफलता मोड* है जिसमें वह डिज़ाइन चरण कभी समाप्त नहीं होता। [बाइकशेडिंग](../बाइकशेडिंग/) तुच्छ निर्णयों पर असमान समय लगाना है; analysis paralysis में महत्वपूर्ण निर्णय शामिल हो सकते हैं जो बस कभी नहीं लिए जाते। [डिज़ाइन बाय कमेटी](../डिज़ाइन-बाय-कमेटी/) एक डिज़ाइन को आकार देने वाले बहुत सारे लोगों के बारे में है; यह अक्सर analysis paralysis का कारण बनता है, लेकिन एक अकेला पूर्णतावादी अकेले पक्षाघात उत्पन्न कर सकता है।

## लक्षण

- **विश्लेषण चरण बढ़ता रहता है।** “आवश्यकताएँ पूर्ण” या “architecture स्वीकृत” के milestones बार-बार खिसकते हैं, जबकि कोई काम करने वाला software मौजूद नहीं।
- **दस्तावेज़ बढ़ते हैं, निर्णय नहीं।** विनिर्देश सैकड़ों पृष्ठ है, लेकिन मुख्य प्रश्न (कौन सा database, पहले कौन से ग्राहक, मूल प्रवाह क्या है) “खुले” रहते हैं।
- **models समय के साथ अधिक अमूर्त होते जाते हैं।** समस्या को इसके अपने शब्दों में वर्णित करने के बजाय, डिज़ाइन generic frameworks में बदल जाता है जो “किसी भी मामले को संभालेंगे”। अमूर्तन की ओर यह बहाव सबसे विश्वसनीय संकेतों में से एक है।
- **नए प्रश्न उत्तरों से तेज़ आते हैं।** हर समीक्षा किनारे के मामले उठाती है जिन्हें अधिक विश्लेषण चाहिए, और किसी के पास “काफ़ी अच्छा” कहने का अधिकार या मानदंड नहीं।
- **अपरिवर्तनीय का डर।** हर निर्णय को स्थायी माना जाता है, इसलिए हर निर्णय को अधिक साक्ष्य चाहिए।
- **spikes प्रस्तावित होते हैं लेकिन चलाए नहीं जाते।** लोग एक दोपहर में एक बनाने के बजाय बहस करते हैं कि एक prototype क्या दिखाएगा।
- **टीम कुछ भी demo नहीं कर सकती।** हितधारकों ने slides और diagrams देखे हैं, लेकिन कुछ भी जो चलता हो नहीं।
- **मूल आवश्यकताएँ पुरानी हो जाती हैं** विश्लेषण स्वीकृत होने से पहले, इसलिए विश्लेषण फिर से शुरू होता है।

## कारण

- **यह धारणा कि समस्या पूरी तरह जानने योग्य है।** software समस्याएँ अक्सर [wicked problems](https://en.wikipedia.org/wiki/Wicked_problem) होती हैं: आप उन्हें केवल समाधान आज़माकर समझते हैं। अकेला विश्लेषण उस अंतर को बंद नहीं कर सकता।
- **दोष का डर।** दृश्य ग़लतियों को दंडित करने वाले संगठनों में, अंतहीन विश्लेषण छिपने की एक सुरक्षित जगह है। एक डिज़ाइन जो कभी समाप्त नहीं होता कभी ग़लत नहीं होता।
- **कोई निर्णय स्वामी नहीं।** जब कोई निर्णय लेने के लिए जवाबदेह नहीं, तो सहमति मानक बन जाती है, और खुले प्रश्नों पर सहमति शायद ही कभी आती है। [डिज़ाइन बाय कमेटी](../डिज़ाइन-बाय-कमेटी/) गतिशीलता इसे बदतर बनाती है।
- **पूर्णतावाद।** लक्ष्य सीखने के लिए काफ़ी अच्छे डिज़ाइन के बजाय सर्वोत्तम संभव डिज़ाइन बन जाता है। पुरानी कहावत [perfect is the enemy of good](https://en.wikipedia.org/wiki/Perfect_is_the_enemy_of_good) लागू होती है।
- **अनुबंध और स्वीकृति द्वार।** fixed-price अनुबंध और phase gates जिन्हें एक पूर्ण विनिर्देश चाहिए टीमों को तब तक निर्दिष्ट करते रहने को धकेलते हैं जब तक हर जोखिम “कवर” न हो।
- **क्रमिक delivery के साथ अनुभवहीनता।** जिन टीमों ने कभी एक पतली slice ship करके पुनरावृत्ति नहीं की वे शायद विश्वास न करें कि यह काम करता है, इसलिए वे विश्लेषण पर लौट आती हैं।
- **अस्पष्ट दायरा।** अगर किसी ने तय नहीं किया कि पहली release में क्या है, तो हर संभव feature का विश्लेषण करना होगा।

## परिणाम

- **कोई प्रतिक्रिया नहीं, इसलिए कोई सीख नहीं।** आप केवल निर्माण के बाद पता लगाते हैं कि users कुछ अलग चाहते थे, या कि चुनी तकनीक भार नहीं संभाल सकती। निर्माण में देरी उस खोज में देरी करती है।
- **बिना product के समय-सारणी और budget जलते हैं।** analysis paralysis projects बड़ी मात्रा में समय और पैसा खा सकते हैं और फिर कुछ भी देने से पहले रद्द हो सकते हैं।
- **अति-सामान्यीकृत डिज़ाइन।** हर मामले को कवर करने का प्रयास करने वाला विश्लेषण frameworks और extension points उत्पन्न करता है जिनकी किसी को ज़रूरत नहीं, जो architectural पैमाने पर [अनुमानित सामान्यता](../अनुमानित-सामान्यता/) है।
- **मनोबल ढहता है।** engineers निर्माण करना चाहते हैं। बिना कोड के महीनों की बैठकें निराशा और टर्नओवर पैदा करती हैं।
- **जल्दबाज़ी में implementation।** जब समय-सीमा अंततः एक शुरुआत को मजबूर करती है, निर्माण चरण दबाया जाता है, और सावधान विश्लेषण दबाव में छोड़ दिया जाता है, कभी-कभी project को एक [डेथ मार्च](../डेथ-मार्च/) में बदलते हुए।
- **हितधारक विश्वास घटता है।** जिन प्रायोजकों ने एक वर्ष तक केवल दस्तावेज़ देखे हैं वे मुसीबत आने पर टीम को संदेह का लाभ देने की संभावना नहीं रखते।

## उदाहरण

एक clinic network online appointment booking चाहता है। छह महीने में, “architecture” हर उस मामले के लिए सावधानी से समीक्षित interfaces से बना है जिसकी टीम कल्पना कर सकती थी। कुछ भी उन्हें लागू नहीं करता।

```typescript
// scheduling-core.ts, version 14 of the design. No implementations exist yet.

/** Any schedulable thing: doctors, rooms, equipment, telehealth links, future robots. */
export interface Resource<TAttributes extends Record<string, unknown> = Record<string, unknown>> {
  id: string;
  kind: string;
  attributes: TAttributes;
  calendars: CalendarSource[];
}

/** Pluggable calendar providers, including ones we have not chosen yet. */
export interface CalendarSource {
  provider: string;
  sync(strategy: "push" | "pull" | "hybrid" | "event-sourced"): Promise<void>;
}

/** Rules engine so clinics can configure booking logic without code. */
export interface BookingRule {
  priority: number;
  appliesTo(context: BookingContext): boolean;
  evaluate(context: BookingContext): RuleOutcome;
}

export interface BookingContext {
  tenant: TenantConfig;
  locale: string;
  currency: string;               // for a future paid-booking feature
  timezoneStrategy: "patient" | "clinic" | "resource" | "utc";
  requestedResources: Resource[];
  constraints: Constraint[];      // generic constraint language, still under review
}

export type RuleOutcome = { allow: boolean; reasons: string[]; alternatives?: BookingContext[] };
export interface Constraint { expression: string } // syntax TBD, see open issue #212
export interface TenantConfig { id: string; featureFlags: Record<string, boolean> }
```

यहाँ हर interface अपने आप में बचाव योग्य है। साथ मिलकर वे समस्या दिखाते हैं: डिज़ाइन multi-tenancy, भुगतान, कई calendar providers, और एक constraint भाषा की आशा करता है, लेकिन किसी ने एक भी appointment book नहीं किया। time zones और constraint syntax के बारे में खुले प्रश्न हफ़्तों से “समीक्षाधीन” हैं क्योंकि कोई नहीं जानता कि वास्तविक मरीज़ और receptionists सिस्टम का उपयोग कैसे करेंगे। इस बीच, clinics अभी भी phone से bookings ले रहे हैं।

## रीफ़ैक्टर किया गया समाधान

Brown और अन्य क्रमिक, पुनरावृत्त विकास की अनुशंसा करते हैं: शुरू करने के लिए पर्याप्त विश्लेषण करें, एक छोटा टुकड़ा दें, और आप जो सीखते हैं उसे विश्लेषण के अगले दौर को चलाने दें। आधुनिक अभ्यास आपको विशिष्ट उपकरण देता है।

- **एक [वॉकिंग स्केलेटन](../वॉकिंग-स्केलेटन/) बनाएँ।** एक पतला प्रवाह, अंत से अंत तक, deployed। यह अमूर्त डिज़ाइन प्रश्नों को ठोस में बदलता है।
- **हर जोखिम भरे अज्ञात के लिए एक [स्पाइक](../स्पाइक/) चलाएँ**: एक छोटा, फेंकने योग्य प्रयोग जो एक प्रश्न का उत्तर देता है।
- **विश्लेषण को [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/) करें।** हर निर्णय को एक निश्चित budget दें। जब यह समाप्त हो, जो आप जानते हैं उससे निर्णय लें।
- **निर्णयों को उलटने योग्यता द्वारा वर्गीकृत करें।** Amazon शेयरधारकों को Jeff Bezos का 2015 का पत्र Type 1 निर्णयों (एक-तरफ़ा दरवाज़े, उलटना कठिन, सावधान विश्लेषण के लायक) को Type 2 निर्णयों (दो-तरफ़ा दरवाज़े, उलटना सस्ता, छोटे समूहों द्वारा जल्दी लिए गए) से अलग करता है। अधिकांश software निर्णय Type 2 हैं।
- **निर्णयों को दर्ज करें** एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) में, ताकि एक निर्णय ज्ञात मान्यताओं के साथ लिया जा सके और बाद में सब कुछ फिर से खोले बिना फिर से देखा जा सके।
- **एक [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/) ship करें** वास्तविक users को, और उनके व्यवहार को उन प्रश्नों का उत्तर देने दें जिनका विश्लेषण नहीं दे सका।

यहाँ clinic के लिए walking skeleton है: एक clinic, एक doctor प्रकार, एक time zone, कोई नियम engine नहीं। यह चलता है, इसका demo हो सकता है, और इसे इस सप्ताह एक receptionist के सामने रखा जा सकता है।

```typescript
export interface Slot { doctorId: string; start: Date; durationMinutes: number }
export interface Appointment { id: string; patientId: string; slot: Slot; bookedAt: Date }

export class BookingService {
  private readonly appointments = new Map<string, Appointment>();

  constructor(
    private readonly openingHours: { startHour: number; endHour: number },
    private readonly clock: () => Date = () => new Date(),
  ) {}

  availableSlots(doctorId: string, day: Date, durationMinutes = 20): Slot[] {
    const slots: Slot[] = [];
    for (let h = this.openingHours.startHour; h < this.openingHours.endHour; h++) {
      for (let m = 0; m + durationMinutes <= 60; m += durationMinutes) {
        const start = new Date(day);
        start.setHours(h, m, 0, 0);
        const slot = { doctorId, start, durationMinutes };
        if (start > this.clock() && !this.isTaken(slot)) slots.push(slot);
      }
    }
    return slots;
  }

  book(patientId: string, slot: Slot): Appointment {
    if (this.isTaken(slot)) throw new Error("Slot no longer available");
    const appointment: Appointment = { id: crypto.randomUUID(), patientId, slot, bookedAt: this.clock() };
    this.appointments.set(appointment.id, appointment);
    return appointment;
  }

  private isTaken(slot: Slot): boolean {
    return [...this.appointments.values()].some(
      (a) => a.slot.doctorId === slot.doctorId && a.slot.start.getTime() === slot.start.getTime(),
    );
  }
}

// Decisions are explicit, timeboxed, and marked by how hard they are to undo.
export interface Decision {
  question: string;
  decision: string;
  reversible: boolean;
  revisitWhen: string;
}

export const decisions: Decision[] = [
  { question: "Time zone handling", decision: "Clinic local time only", reversible: true, revisitWhen: "First clinic outside the current time zone" },
  { question: "Rules engine", decision: "None; hard-code the one clinic's rules", reversible: true, revisitWhen: "Three clinics need different rules" },
  { question: "Patient data store", decision: "Managed relational database in-region", reversible: false, revisitWhen: "Compliance review each year" },
];

// Usage
const service = new BookingService({ startHour: 9, endHour: 12 });
const tomorrow = new Date(Date.now() + 86_400_000);
const [first] = service.availableSlots("dr_okafor", tomorrow);
if (first) console.log(service.book("pat_1043", first));
```

skeleton भोला है, और यही बात है। वास्तविक उपयोग के एक सप्ताह के भीतर, टीम सीखेगी कि क्या मरीज़ अपेक्षा से अधिक रद्द करते हैं, क्या receptionists को overbooking चाहिए, और क्या 20-मिनट slots समझ में आते हैं। वे निष्कर्ष तय करते हैं कि पुराने डिज़ाइन के चौदह versions में से कौन से कुछ मूल्य के थे। ध्यान दें कि एकमात्र Type 1 निर्णय, मरीज़ data कहाँ रहता है, को सावधान विश्लेषण मिला; बाक़ी सब तेज़ी से लिया गया और उलटने योग्य चिह्नित किया गया।

## कब उपयोग करें

निर्माण से पहले लंबा, सावधान विश्लेषण कुछ स्थितियों में सही निर्णय है, और उनमें यह परिश्रम है, पक्षाघात नहीं:

- **अपरिवर्तनीय, उच्च-दाँव निर्णय।** विनियमित स्वास्थ्य या वित्तीय डेटा के लिए डेटा निवास, कई बाहरी उपभोक्ताओं वाले सार्वजनिक एपीआई अनुबंध, और ग्राहकों को भेजा जाने वाला भौतिक हार्डवेयर गहरे विश्लेषण के लायक हैं।
- **सुरक्षा-महत्वपूर्ण सिस्टम।** एवियोनिक्स, चिकित्सा उपकरण, और रेलवे सिग्नलिंग के पास अच्छे कारणों से विश्लेषण और प्रमाणन प्रक्रियाएँ हैं।
- **निश्चित आवश्यकताओं वाली अच्छी तरह समझी समस्याएँ।** जब आप एक ज्ञात प्रोटोकॉल या पहले से लिखे एक विनियम को फिर से लागू कर रहे हैं, विश्लेषण अभिसरित होता है क्योंकि समस्या जानने योग्य है।
- **बहुत महँगे प्रयोग।** जब एक प्रोटोटाइप बनाना सोचने से अधिक महँगा है, तो पहले सोचना सस्ता है।

तब भी, विश्लेषण के पास एक स्पष्ट निकास मानदंड होना चाहिए, ताकि यह समाप्त हो।

## कब उपयोग न करें

- **नए products और बाज़ार।** users और आवश्यकताएँ अज्ञात हैं, और केवल shipping उन्हें प्रकट करेगी।
- **उलटने योग्य निर्णय।** framework चुनाव, आंतरिक module सीमाएँ, और अधिकांश तकनीक चयन बदले जा सकते हैं। जल्दी तय करें और data के साथ फिर से देखें।
- **जब हफ़्तों के काम के बाद कुछ नहीं चलता।** वह अकेले विश्लेषण बंद करने और एक skeleton बनाने का संकेत है।
- **जब नए प्रश्न उत्तरों से अधिक हैं।** विचलित होता विश्लेषण अपने आप अभिसरित नहीं होगा; एक spike या prototype होगा।
- **जब टीम बहस कर रही है कि एक prototype क्या दिखाएगा।** prototype बनाएँ।

## संबंधित पैटर्न

- [बिग डिज़ाइन अप फ़्रंट](../बिग-डिज़ाइन-अप-फ़्रंट/): वह विधि जिसका यह विफलता मोड है।
- [स्पाइक](../स्पाइक/): एक छोटा प्रयोग जो बहस को साक्ष्य से बदलता है।
- [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/): एक निश्चित budget जो एक निर्णय को मजबूर करता है।
- [वॉकिंग स्केलेटन](../वॉकिंग-स्केलेटन/): सबसे छोटा अंत-से-अंत implementation, जो डिज़ाइन को वास्तविकता में स्थापित करता है।
- [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/): दस्तावेज़ों के बजाय users से सीखना।
- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): निर्णयों को स्पष्ट और फिर से देखने योग्य बनाता है, ताकि वे कम अंतिम लगें।
- [डिज़ाइन बाय कमेटी](../डिज़ाइन-बाय-कमेटी/): एक बार-बार कारण, जब कोई अकेले निर्णय नहीं ले सकता।
- [बाइकशेडिंग](../बाइकशेडिंग/): तुच्छ बातों पर विश्लेषण प्रयास खर्च करने की संबंधित विफलता।

## संदर्भ और आगे पढ़ने के लिए

- William J. Brown, Raphael C. Malveau, Hays W. “Skip” McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। मूल Analysis Paralysis प्रविष्टि।
- Kent Beck और Cynthia Andres, *Extreme Programming Explained: Embrace Change*, दूसरा संस्करण, Addison-Wesley, 2004। अग्रिम विश्लेषण के विकल्प के रूप में क्रमिक डिज़ाइन और छोटे प्रतिक्रिया loops।
- Mary Poppendieck और Tom Poppendieck, *Lean Software Development: An Agile Toolkit*, Addison-Wesley, 2003। “जितनी देर से संभव हो तय करें” और विकल्प सोच।
- Martin Fowler, “Is Design Dead?”, martinfowler.com। <https://martinfowler.com/articles/designDead.html>
- Martin Fowler, “Yagni”, martinfowler.com। <https://martinfowler.com/bliki/Yagni.html>
- Alistair Cockburn, *Crystal Clear: A Human-Powered Methodology for Small Teams*, Addison-Wesley, 2004। walking skeleton प्रस्तुत करता है।
- Jeff Bezos, 2015 Letter to Shareholders, Amazon.com, Inc., 2016। Type 1 और Type 2 निर्णय।
- Michael Nygard, “Documenting Architecture Decisions”, Cognitect, 2011। <https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions>
- Wikipedia, “Analysis paralysis”। <https://en.wikipedia.org/wiki/Analysis_paralysis>
