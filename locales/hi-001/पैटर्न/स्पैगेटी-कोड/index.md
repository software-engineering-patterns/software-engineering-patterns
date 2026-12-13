---
title: स्पैगेटी कोड
slug: स्पैगेटी-कोड
category: anti-patterns
kind: anti-pattern
summary: ऐसा कोड जिसका नियंत्रण प्रवाह flags, jumps, और साझा स्थिति से इतना उलझा है कि आप हर पंक्ति खोजे बिना इसके ज़रिए एक पथ का अनुसरण नहीं कर सकते।
aliases:
  - स्पेगेटी कोड
  - उलझा कोड
  - Spaghetti Code
tags:
  - control-flow
  - readability
  - maintainability
  - structured-programming
  - refactoring
related:
  - बिग-बॉल-ऑफ़-मड
  - एरो-कोड
  - लंबा-फ़ंक्शन
  - कंडीशनल-जटिलता
  - कॉलबैक-हेल
  - कंडीशनल-को-विघटित-करें
  - नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें
  - फ़ाइनाइट-स्टेट-मशीन
---
# स्पैगेटी कोड

## सारांश

स्पेगेटी कोड वह कोड है जिसका [control flow](https://en.wikipedia.org/wiki/Control_flow) इतनी बार अपने आप पर मुड़ता है कि एक धागा खींचने से पूरी प्लेट हिलती है। निष्पादन शाखाओं के बीच कूदता है, एक जगह set किए flags दूर किए निर्णयों को बदलते हैं, और साझा variables कई पथों से बदले जाते हैं। आप इसे अभी भी चला सकते हैं, और यह सही भी हो सकता है, लेकिन कोई इसे ऊपर से नीचे पढ़कर भविष्यवाणी नहीं कर सकता कि यह क्या करता है।

## अन्य नाम

स्पेगेटी कोड के लिए स्वयं कोई व्यापक रूप से उपयोग किया वैकल्पिक नाम नहीं है, लेकिन developer लोककथा में इसके पास्ता चचेरे भाइयों का एक परिवार है। “लज़ान्या कोड” (lasagna code) बहुत अधिक पतली परतों का वर्णन करता है, और “रैवियोली कोड” (ravioli code) छोटे objects के एक झुंड का वर्णन करता है जिनकी अंतःक्रियाओं का अनुसरण करना कठिन है। वे अलग समस्याएँ हैं, और केवल spaghetti उलझे प्रवाह के बारे में है।

## लक्षण

- **इसे समझने के लिए आपको एक debugger चाहिए।** कोड पढ़ना आपको नहीं बताता कि एक दिए input के लिए कौन सा पथ चलता है; आपको इसके ज़रिए step करना होगा।
- **flags जो बाद के कोड को चलाते हैं।** `done`, `skip`, `retry`, या `isSpecial` जैसे booleans एक शाखा में set और कई शाखाओं बाद जाँचे जाते हैं, इसलिए एक पंक्ति का अर्थ इतिहास पर निर्भर करता है।
- **गहरी nesting।** conditionals के अंदर loops के अंदर conditionals, वह आकार जिसे [एरो कोड](../एरो-कोड/) के रूप में जाना जाता है।
- **बीच से बाहर कूदना।** labels के साथ `break` और `continue`, अलग गहराइयों पर दबे प्रारंभिक returns, loops से बचने के लिए फेंके exceptions ([कंट्रोल फ़्लो के रूप में एक्सेप्शन](../कंट्रोल-फ़्लो-के-रूप-में-एक्सेप्शन/) देखें)। पुरानी भाषाओं में, `goto`।
- **अलग उद्देश्यों के लिए फिर से उपयोग किए variables।** `result` एक गिनती रखता है, फिर एक स्थिति string, फिर एक त्रुटि।
- **बहुत लंबे functions।** spaghetti एक [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/) में फलती-फूलती है, क्योंकि उलझनों को जगह चाहिए।
- **उच्च जटिलता metrics।** [Cyclomatic complexity](https://en.wikipedia.org/wiki/Cyclomatic_complexity), 1976 में Thomas McCabe द्वारा प्रस्तुत, एक function के ज़रिए स्वतंत्र पथों को गिनता है। दर्जनों में मान spaghetti कोड में सामान्य हैं।
- **object-oriented कोड में, objects जो वास्तव में procedures हैं।** Brown और अन्य object-oriented spaghetti को प्रक्रियाओं के नाम पर classes के रूप में वर्णित करते हैं, लंबे methods के साथ, inheritance या [polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) का कम उपयोग, और objects के बीच कम संबंध।
- **असमकालिक उलझनें।** नेस्टेड callbacks और promise chains जो शाखा बनाती और फिर जुड़ती हैं, असमकालिक प्रकार जिसे [कॉलबैक हेल](../कॉलबैक-हेल/) के रूप में जाना जाता है।

## कारण

- **फिर से डिज़ाइन के बजाय पैच करना।** हर bug सुधार उस बिंदु पर एक और `if` जोड़ता है जहाँ लक्षण दिखा। कुछ वर्षों बाद, function अपना पूरा bug इतिहास encode करता है।
- **आवश्यकताएँ जो एक मामले से कई तक बढ़ीं।** कोड एक shipping carrier के लिए लिखा गया, फिर एक flag के साथ एक दूसरा carrier जोड़ा गया, फिर एक और flag के साथ एक तीसरा।
- **शामिल स्थितियों का कोई model नहीं।** जब domain में स्थितियाँ और संक्रमण हैं (एक order, एक shipment, एक भुगतान) लेकिन कोड उन्हें स्पष्ट रूप से प्रस्तुत नहीं करता, तो स्थितियाँ booleans के संयोजनों के रूप में encoded हो जाती हैं।
- **संरचना बदलने का डर।** परीक्षणों के बिना, पुनर्गठन जोखिम भरा लगता है, इसलिए developers इसके बजाय शाखाएँ जोड़ते हैं।
- **अनुभवहीनता या भाषा आदतें।** जिन developers ने `goto` या global variables वाली भाषाओं में सीखा, या जिन्होंने कभी [structured programming](https://en.wikipedia.org/wiki/Structured_programming) समझाया नहीं देखा, वे उलझन को एक समस्या के रूप में नहीं पहचान सकते।
- **समय दबाव।** सुलझाने में सोचने का समय लगता है; एक शाखा जोड़ने में एक मिनट लगता है।

## परिणाम

- **bugs पथ संयोजनों में छिपते हैं।** एक दर्जन flags के साथ, संभव पथों की संख्या विस्फोट करती है। उनमें से कई कभी परीक्षित नहीं हुए, और कुछ बकवास उत्पन्न करते हैं।
- **सुधार regressions पैदा करते हैं।** एक शाखा बदलना एक flag बदलता है जिस पर दूसरी शाखा निर्भर है, इसलिए एक जगह सुधार उसी function में कहीं और कुछ तोड़ता है।
- **समीक्षा अप्रभावी है।** एक diff पढ़ने वाला समीक्षक नहीं देख सकता कि यह किन पथों को प्रभावित करता है, इसलिए समीक्षाएँ उन बदलावों को स्वीकृत करती हैं जिन्हें वे नहीं समझतीं।
- **परीक्षण को संपूर्ण मामले चाहिए।** क्योंकि व्यवहार इतिहास पर निर्भर है, unit परीक्षणों को एक विशेष स्थिति तक पहुँचने के लिए लंबा सेटअप चाहिए, और coverage संख्याएँ वास्तविक स्थिति की चापलूसी करती हैं।
- **ज्ञान silos बनते हैं।** function को समझने वाला एक व्यक्ति इसका स्थायी स्वामी बन जाता है।

spaghetti कोड एक कोड-स्तरीय समस्या है। जब संरचना की वही कमी modules के बीच दिखती है, निर्भरताएँ हर दिशा में चलती हुई, तो आपके पास एक [बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/) है। दोनों आमतौर पर एक साथ दिखते हैं, लेकिन आप spaghetti को एक समय में एक function ठीक कर सकते हैं, जो इसे शुरू करने के लिए एक अच्छी जगह बनाता है।

## उदाहरण

एक logistics सर्विस carriers से tracking घटनाएँ प्राप्त करती है और shipments अपडेट करती है। नीचे का function छोटा शुरू हुआ और प्रति घटना एक विशेष मामला सोख लिया।

```typescript
type CarrierEvent = {
  trackingNumber: string;
  carrier: "acme" | "rapid" | "postal";
  code: string;
  occurredAt: string;
};

type ShipmentStatus = "label-created" | "in-transit" | "out-for-delivery" | "delivered" | "exception" | "returned";

interface Shipment { id: string; status: ShipmentStatus; attempts: number; customerEmail: string }

declare const shipments: {
  find(trackingNumber: string): Promise<Shipment | undefined>;
  save(s: Shipment): Promise<void>;
};
declare function notify(email: string, message: string): Promise<void>;

export async function handleCarrierEvents(events: CarrierEvent[]): Promise<number> {
  let processed = 0;
  let notifyCustomer = false;
  let msg = "";
  outer: for (const e of events) {
    const s = await shipments.find(e.trackingNumber);
    if (s) {
      if (s.status !== "delivered" && s.status !== "returned") {
        let code = e.code;
        if (e.carrier === "rapid") {
          if (code === "D1" || code === "D2") code = "DL";
          else if (code === "OFD") code = "OD";
        } else if (e.carrier === "postal") {
          if (code.startsWith("9")) { code = "EX"; }
        }
        if (code === "DL") {
          s.status = "delivered";
          notifyCustomer = true;
          msg = "Your package was delivered";
        } else if (code === "OD") {
          if (s.status === "exception") {
            msg = "";
            continue outer; // ignore, exception wins until support clears it
          }
          s.status = "out-for-delivery";
          notifyCustomer = s.attempts === 0;
          msg = "Out for delivery today";
        } else if (code === "EX") {
          s.attempts++;
          if (s.attempts >= 3) {
            s.status = "returned";
            msg = "Your package is being returned";
            notifyCustomer = true;
          } else {
            s.status = "exception";
          }
        } else {
          if (s.status === "label-created") s.status = "in-transit";
          else { processed++; continue; }
        }
        await shipments.save(s);
        if (notifyCustomer && msg) await notify(s.customerEmail, msg);
        processed++;
      }
    }
  }
  return processed;
}
```

केवल कोड से कुछ प्रश्नों का उत्तर देने का प्रयास करें। तीन से कम प्रयासों वाली एक “EX” घटना के बाद, क्या ग्राहक को सूचित किया जाता है? यह इस पर निर्भर करता है कि क्या उसी batch में एक पहले की घटना ने `notifyCustomer` को true set किया, क्योंकि flag कभी reset नहीं होता। क्या एक लौटाया shipment वापस in-transit में जा सकता है? नहीं, लेकिन आप यह केवल बारह पंक्तियाँ ऊपर की एक शर्त से सीखते हैं। क्या एक in-transit shipment के लिए एक अज्ञात घटना processed गिनी जाती है? हाँ, एक `continue` के ज़रिए जो save छोड़ देता है। इनमें से हर उत्तर को खोज की ज़रूरत है, और पहला एक bug है जो बासी “आज delivery के लिए बाहर” emails भेज रहा है।

## रीफ़ैक्टर किया गया समाधान

उलझन एक साथ गुँथी तीन चिंताओं से आती है: carrier codes का अनुवाद, shipment की अगली स्थिति तय करना, और side effects करना। उन्हें अलग करें, और एक [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/) के साथ स्थितियों को स्पष्ट बनाएँ। जो बचता है उसे समतल करने के लिए [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/) और [नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/) उपयोग करें।

```typescript
type Signal = "delivered" | "out-for-delivery" | "exception" | "scan";

const carrierCodes: Record<CarrierEvent["carrier"], (code: string) => Signal> = {
  acme: (c) => (c === "DL" ? "delivered" : c === "OD" ? "out-for-delivery" : c === "EX" ? "exception" : "scan"),
  rapid: (c) => (c === "D1" || c === "D2" ? "delivered" : c === "OFD" ? "out-for-delivery" : "scan"),
  postal: (c) => (c.startsWith("9") ? "exception" : c === "DL" ? "delivered" : "scan"),
};

type Transition = { status: ShipmentStatus; attempts: number; notice?: string };

const MAX_ATTEMPTS = 3;

// Pure: given the current shipment and a signal, decide what happens next.
export function nextState(s: Shipment, signal: Signal): Transition | undefined {
  if (s.status === "delivered" || s.status === "returned") return undefined;

  switch (signal) {
    case "delivered":
      return { status: "delivered", attempts: s.attempts, notice: "Your package was delivered" };
    case "out-for-delivery":
      if (s.status === "exception") return undefined;
      return {
        status: "out-for-delivery",
        attempts: s.attempts,
        notice: s.attempts === 0 ? "Out for delivery today" : undefined,
      };
    case "exception": {
      const attempts = s.attempts + 1;
      return attempts >= MAX_ATTEMPTS
        ? { status: "returned", attempts, notice: "Your package is being returned" }
        : { status: "exception", attempts };
    }
    case "scan":
      return s.status === "label-created" ? { status: "in-transit", attempts: s.attempts } : undefined;
  }
}

// Imperative shell: load, decide, save, notify. One event at a time, no carried flags.
export async function handleCarrierEvents(events: CarrierEvent[]): Promise<number> {
  let applied = 0;
  for (const event of events) {
    const shipment = await shipments.find(event.trackingNumber);
    if (!shipment) continue;

    const transition = nextState(shipment, carrierCodes[event.carrier](event.code));
    if (!transition) continue;

    await shipments.save({ ...shipment, status: transition.status, attempts: transition.attempts });
    if (transition.notice) await notify(shipment.customerEmail, transition.notice);
    applied++;
  }
  return applied;
}

// Usage: the decision logic is now testable with plain values.
const sample: Shipment = { id: "s-1", status: "exception", attempts: 1, customerEmail: "a@example.com" };
console.assert(nextState(sample, "out-for-delivery") === undefined);
console.assert(nextState(sample, "exception")?.status === "exception");
console.assert(nextState({ ...sample, attempts: 2 }, "exception")?.status === "returned");
```

हर टुकड़ा अब एक प्रश्न का उत्तर देता है। carrier अनुवाद एक lookup table है, इसलिए एक carrier जोड़ना एक प्रविष्टि है, एक और शाखा नहीं। `nextState` एक [pure function](https://en.wikipedia.org/wiki/Pure_function) है जिसका व्यवहार आप मामला-दर-मामला पढ़ सकते हैं और mocks के बिना परीक्षण कर सकते हैं, और TypeScript जाँचता है कि हर संकेत संभाला गया है। loop body में कोई flags नहीं हैं जो iterations के बीच बचे रहें, जो निर्माण द्वारा बासी-सूचना bug को हटाता है। return मान का अर्थ भी थोड़ा बदला, “घटनाएँ जिन्हें हमने छुआ” से “लागू संक्रमण” तक; उस तरह का निर्णय सचेत रूप से लें, callers के साथ, एक दुर्घटना को संरक्षित करने के बजाय।

वास्तविक कोड पर सुरक्षित रूप से वहाँ कैसे पहुँचें:

1. **पहले व्यवहार pin करें।** [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) मामले लिखें जो दर्ज inputs खिलाते हैं और outputs और side effects पर assert करते हैं, bugs सहित। bugs को अलग, दृश्य बदलावों के रूप में ठीक करें।
2. **निर्णयों को प्रभावों से अलग करें।** शुद्ध तर्क को [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) से बाहर निकालें ताकि आप इसका सीधे परीक्षण कर सकें। यह लघु रूप में [फ़ंक्शनल कोर, इम्पेरेटिव शेल](../फ़ंक्शनल-कोर-इम्पेरेटिव-शेल/) विचार है।
3. **flags को मानों से बदलें।** booleans set करने के बजाय जिन्हें बाद का कोड जाँचता है, क्या करना है वर्णन करने वाला एक परिणाम लौटाएँ।
4. **स्थितियों का नाम दें।** अगर booleans स्थितियों का वर्णन करने के लिए जुड़ते हैं, तो उन्हें एक union type या एक state machine से बदलें।
5. **guard clauses से समतल करें।** पहले निकास संभालें, फिर मुख्य पथ को इंडेंटेशन के एक स्तर पर चलने दें।
6. **जब शाखाएँ व्यवहार बढ़ाएँ तो polymorphism पर विचार करें।** अगर हर मामला अपना तर्क बढ़ाता है, तो [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/) या [स्टेट](../स्टेट/) पैटर्न हर मामले को अपना घर देता है।

## कब उपयोग करें

उलझा नियंत्रण प्रवाह कभी अच्छा डिज़ाइन नहीं है, लेकिन ऐसे समय हैं जब इसे अकेला छोड़ना समझदारी है:

- **उत्पन्न कोड।** उपकरणों द्वारा उत्पन्न पार्सर, लेक्सर, और स्थिति तालिकाएँ अक्सर कूदों का एक ढेर हैं। कोई उन्हें पढ़ता या संपादित नहीं करता, और जनरेटर का इनपुट वास्तविक स्रोत है।
- **हाथ से ट्यून किए हॉट पाथ।** एक कोडेक या एक पार्सर में एक सावधानी से मापा आंतरिक लूप गति के लिए फ़्लैग और कूद उपयोग कर सकता है। इसे छोटा, अलग, भारी परीक्षित, और कारण के साथ टिप्पणी किया रखें।
- **एकबारगी स्क्रिप्ट।** एक डेटा माइग्रेशन जो एक बार चलता है और हटा दिया जाता है उसे सुंदर होने की ज़रूरत नहीं।
- **हटाने के लिए निर्धारित कोड।** अगर मॉड्यूल बदला जा रहा है, तो इसे सुलझाना व्यर्थ काम हो सकता है। इसे सीमित करें और आगे बढ़ें।

## कब उपयोग न करें

- **व्यावसायिक नियम जो अक्सर बदलते हैं।** pricing, पात्रता, और कार्यप्रवाह कोड लगातार संपादित होता है, और हर उलझन हर संपादन की लागत गुणा करती है।
- **कई लोगों द्वारा बनाए रखा कोड।** अगर इसे समझने के लिए इसके लेखक की ज़रूरत है, तो यह टीम के लिए एक जोखिम है।
- **कहीं भी जहाँ bugs महँगे हैं।** भुगतान, स्वास्थ्य सेवा, और सुरक्षा-संबंधी तर्क को ऐसे पथ चाहिए जिन्हें एक समीक्षक सत्यापित कर सके।
- **जब आप एक और शाखा जोड़ने वाले हैं।** वह पुनर्गठन का सबसे सस्ता क्षण है, क्योंकि आपके पास पहले से context loaded है और क्षेत्र का परीक्षण करने का एक कारण है।
- **असमकालिक कार्यप्रवाह।** उलझे callbacks त्रुटि प्रबंधन और रद्दीकरण छिपाते हैं; इसके बजाय `async`/`await` और स्पष्ट स्थितियाँ उपयोग करें।

## संबंधित पैटर्न

- [बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/): module और सिस्टम स्तर पर संरचना की वही कमी।
- [एरो कोड](../एरो-कोड/): गहराई से नेस्टेड conditionals, spaghetti का एक सामान्य आकार।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): वह smell जो spaghetti को बढ़ने की जगह देता है।
- [कंडीशनल जटिलता](../कंडीशनल-जटिलता/): conditionals का तब तक गुणा होना जब तक व्यवहार की भविष्यवाणी कठिन न हो।
- [कॉलबैक हेल](../कॉलबैक-हेल/): उलझे प्रवाह का असमकालिक रूप।
- [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/) और [नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/): पहुँचने के लिए पहले refactorings।
- [फ़ाइनाइट-स्टेट मशीन](../फ़ाइनाइट-स्टेट-मशीन/) और [स्टेट](../स्टेट/): स्पष्ट models जो flag संयोजनों को बदलते हैं।
- [गॉड ऑब्जेक्ट](../गॉड-ऑब्जेक्ट/): एक class-स्तरीय जमाख़ोरी समस्या; god objects में अक्सर spaghetti methods होते हैं, लेकिन दोनों अलग तरह से ठीक होते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Edsger W. Dijkstra, “Go To Statement Considered Harmful”, *Communications of the ACM*, 11(3), 1968। वह पत्र जिसने structured programming बहस शुरू की। <https://doi.org/10.1145/362929.362947>
- Corrado Böhm और Giuseppe Jacopini, “Flow Diagrams, Turing Machines and Languages with Only Two Formation Rules”, *Communications of the ACM*, 9(5), 1966। वह परिणाम कि क्रम, चयन, और पुनरावृत्ति पर्याप्त हैं।
- Donald E. Knuth, “Structured Programming with go to Statements”, *ACM Computing Surveys*, 6(4), 1974। इस बारे में एक सूक्ष्म प्रतिवाद कि jumps कब उचित हैं।
- Thomas J. McCabe, “A Complexity Measure”, *IEEE Transactions on Software Engineering*, SE-2(4), 1976। cyclomatic complexity की परिभाषा।
- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। Spaghetti Code को एक software विकास anti-pattern के रूप में शामिल करता है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Decompose Conditional, guard clauses, और polymorphism refactorings। <https://refactoring.com/>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। अपरीक्षित कोड को सुलझाने के लिए characterization परीक्षण और seams।
- Wikipedia, “Spaghetti code”। <https://en.wikipedia.org/wiki/Spaghetti_code>
