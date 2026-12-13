---
title: रूल्स इंजन
slug: रूल्स-इंजन
category: architecture
kind: pattern
summary: बिज़नेस नियमों को नेस्टेड कंडीशनल के रूप में हार्ड-कोड करने के बजाय ऐसे डेटा के रूप में रखें जिसे एक छोटा, सामान्य इंजन तथ्यों के एक समूह पर मूल्यांकित करता है।
aliases:
  - रूल्स इंजन
  - नियम इंजन
  - बिज़नेस रूल्स इंजन
  - Business Rules Engine
  - Production Rule System
tags:
  - business-rules
  - configuration
  - decision-logic
  - domain-logic
related:
  - स्पेसिफ़िकेशन
  - स्ट्रैटेजी
  - इंटरप्रेटर
  - चेन-ऑफ़-रिस्पॉन्सिबिलिटी
  - पॉलिसी-ऐज़-कोड
  - हार्ड-कोडिंग
  - इनर-प्लेटफ़ॉर्म-इफ़ेक्ट
  - डोमेन-मॉडल
---
# रूल्स इंजन

## सारांश

एक रूल्स इंजन स्वतंत्र नियमों के एक संग्रह को, हर एक एक शर्त और एक क्रिया, तथ्यों के एक समूह पर मूल्यांकित करता है, और उन क्रियाओं को लागू करता है जिनकी शर्तें सही हैं। नियम इंजन को कॉल करने वाले कोड के बाहर रहते हैं, अक्सर डेटा के रूप में, इसलिए आप नियंत्रण प्रवाह फिर से लिखे बिना उन्हें जोड़, बदल और ऑडिट कर सकते हैं। यह उन डोमेन के लिए उपयुक्त है जहाँ लॉजिक एक स्थिर एल्गोरिदम के बजाय कई छोटे, बार-बार बदलने वाले निर्णय है।

## अन्य नाम

Business Rules Engine, Production Rule System। Martin Fowler की *Domain-Specific Languages* मूल तंत्र को “Production Rule System” के रूप में सूचीबद्ध करती है।

## उद्देश्य

*बिज़नेस क्या तय करता है* को *प्रोग्राम कैसे चलता है* से अलग करें, ताकि निर्णय लॉजिक का एक बड़ा, अस्थिर समूह घोषणात्मक नियमों की एक सूची के रूप में व्यक्त किया जा सके, एक सामान्य इंजन द्वारा मूल्यांकित हो, और नियम-दर-नियम बदला, टेस्ट और समझाया जा सके।

## समस्या

एक ऑनलाइन स्टोर हर ऑर्डर को शिप होने से पहले धोखाधड़ी के लिए जाँचता है। पहला संस्करण एक अकेला फ़ंक्शन था: अगर ग्राहक नया है और ऑर्डर बड़ा है, तो उसे रोक लो। फिर धोखाधड़ी टीम ने freight forwarders के बारे में एक नियम माँगा। फिर पिछले chargebacks वाले ग्राहकों के बारे में एक। फिर एक छुट्टी अपवाद, एक हर-देश सीमा, एक प्रोडक्ट लाइन के लिए एक अस्थायी नियम जिसका resellers दुरुपयोग कर रहे थे, और सत्यापित बिज़नेस अकाउंट के लिए एक ओवरराइड।

दो साल बाद `screenOrder` नेस्टेड `if` कथनों की 600 पंक्तियाँ है। कोई उस प्रश्न का उत्तर नहीं दे सकता जो धोखाधड़ी टीम सबसे अधिक पूछती है: “ऑर्डर 81723 क्यों रोका गया?” हर बदलाव को एक डेवलपर, एक कोड समीक्षा, और एक डिप्लॉयमेंट चाहिए, इसलिए धोखाधड़ी टीम आज दोपहर हो रहे एक हमले पर प्रतिक्रिया देने के लिए दिनों तक प्रतीक्षा करती है। और बुरा, शर्तें उन तरीकों से परस्पर क्रिया करती हैं जिनकी किसी ने योजना नहीं बनाई। एक जाँच को दूसरी के ऊपर ले जाना बदल देता है कि कौन से ऑर्डर अस्वीकार होते हैं, और नीति का एकमात्र दस्तावेज़ीकरण स्वयं कोड है।

अंतर्निहित मुद्दा यह है कि लॉजिक वास्तव में एक एल्गोरिदम नहीं है। यह “जब ये तथ्य सही हों, तो यह निष्कर्ष निकालो” के रूप के छोटे, ज़्यादातर स्वतंत्र कथनों का एक बढ़ता ढेर है। उस ढेर को अनिवार्य नियंत्रण प्रवाह के रूप में एन्कोड करना आपको हाथ से एक मूल्यांकन क्रम तय करने को मजबूर करता है, और हर नियम को आपके चुने क्रम के अंदर छिपा देता है।

## संदर्भ और प्रभावी कारक

- **नियम कोड शिप होने से तेज़ बदलते हैं।** नीति मालिक अपने शेड्यूल पर सीमाएँ समायोजित करना और नियम जोड़ना चाहते हैं।
- **व्याख्यात्मकता मायने रखती है।** ऑडिटर, सपोर्ट स्टाफ़, और ग्राहक जानना चाहते हैं कि किस नियम ने एक निर्णय पैदा किया।
- **नियम परस्पर क्रिया करते हैं।** एक नियम का निष्कर्ष अक्सर दूसरे नियम का आधार है, इसलिए मूल्यांकन क्रम और chaining वास्तविक चिंताएँ हैं।
- **सामान्यता स्पष्टता की लागत लेती है।** एक सामान्य इंजन एक सादे फ़ंक्शन से पढ़ने में कठिन है, और नियमों की श्रृंखलाओं को डीबग करना वास्तव में कठिन है।
- **गैर-डेवलपर नियम लिख सकते हैं,** लेकिन नियम अब भी छद्मवेश में कोड हैं: उन्हें समीक्षा, वर्ज़निंग, और टेस्ट चाहिए।
- **प्रदर्शन मायने रख सकता है।** बड़े तथ्य समूहों पर मूल्यांकित हज़ारों नियमों को एक भोले लूप से अधिक चतुर मिलान चाहिए।

## समाधान

नीति के हर टुकड़े को एक *नियम* के रूप में मॉडल करें: नामित तथ्यों पर शर्तों का एक समूह और एक क्रिया। एक इंजन को नियम और तथ्यों का एक प्रारंभिक समूह दें। इंजन बार-बार उन नियमों को खोजता है जिनकी शर्तें मेल खाती हैं, एक संघर्ष-समाधान रणनीति (आमतौर पर प्राथमिकता, कभी-कभी salience कहलाती है) के अनुसार एक चुनता है, और उसे fire करता है। fire करना तथ्य जोड़ या बदल सकता है, जो और नियमों को मेल करा सकता है। इस लूप को [forward chaining](https://en.wikipedia.org/wiki/Forward_chaining) कहा जाता है; यह तब रुकता है जब कोई अन-fired नियम मेल नहीं खाता। इंजन हर firing दर्ज करता है, जो आपको व्याख्या मुफ़्त में देता है।

प्रतिभागी ये हैं:

- **तथ्य** (working memory): वह डेटा जिसके बारे में नियम तर्क करते हैं, जैसे ऑर्डर कुल, ग्राहक आयु, और अब तक पहुँचे निष्कर्ष।
- **नियम**: शर्त और क्रिया जोड़े, हर एक एक आइडेंटिफ़ायर, एक विवरण, और एक प्राथमिकता के साथ।
- **नियम रिपॉज़िटरी**: जहाँ नियम संग्रहीत और वर्ज़न किए जाते हैं, जो सोर्स फ़ाइलें, एक डेटाबेस, या एक निर्णय सर्विस हो सकती है।
- **इंजन** (inference engine): नियमों को तथ्यों से मिलाता है, संघर्ष हल करता है, क्रियाएँ fire करता है, और अंतहीन लूप से बचाता है।
- **ट्रेस**: किन नियमों ने fire किया और उन्होंने क्या बदला इसका क्रमित रिकॉर्ड।

यह विचार 1970 और 1980 के दशक के कृत्रिम बुद्धिमत्ता शोध के [production systems](https://en.wikipedia.org/wiki/Production_system_(computer_science)) से आता है। व्यावसायिक इंजन हर बदलाव के बाद हर शर्त को फिर से मूल्यांकित करने से बचने के लिए Charles Forgy द्वारा प्रकाशित [Rete algorithm](https://en.wikipedia.org/wiki/Rete_algorithm) का उपयोग करते हैं। अधिकांश बिज़नेस एप्लिकेशन को Rete की ज़रूरत नहीं; कुछ सौ नियमों पर एक सीधा लूप पर्याप्त तेज़ है।

रूल्स इंजन पर Fowler का 2009 का नोट आवश्यक चेतावनी देता है: एक रूल्स इंजन सेट अप करना आसान है और नियमों के chain होना शुरू होने के बाद उसके व्यवहार को समझने योग्य रखना कठिन है। हर इंजन को एक संकीर्ण डोमेन तक रखें, नियम भाषा को छोटा रखें, और नियमों को कोड जितनी गंभीरता से टेस्ट करें।

## संरचना

```mermaid
flowchart LR
    Caller -->|initial facts| Engine
    Repo[(Rule repository)] -->|versioned rules| Engine
    Engine --> Match{Any unfired rule matches?}
    Match -->|yes| Pick[Pick highest priority]
    Pick --> Fire[Fire action, update facts, record trace]
    Fire --> Match
    Match -->|no| Result[Final facts and trace]
    Result --> Caller
```

कॉलर तथ्य देता है और निष्कर्ष और एक ट्रेस प्राप्त करता है। इंजन एक रिपॉज़िटरी से नियम लोड करता है जिसे नीति मालिक समीक्षा के तहत बदल सकते हैं। इंजन के अंदर, match, pick, और fire चक्र तब तक दोहराता है जब तक तथ्य बदलना बंद न करें। क्योंकि हर fired नियम दूसरों को सक्षम कर सकता है, अंतिम परिणाम किसी अकेले नियम के बजाय पूरे नियम समूह पर निर्भर करता है, जो पैटर्न की शक्ति और उसकी डीबगिंग लागत दोनों का स्रोत है।

## उदाहरण

यह धोखाधड़ी जाँच के लिए एक संक्षिप्त forward-chaining इंजन है। शर्तें सादा डेटा हैं, इसलिए वही नियम परिभाषाएँ JSON के रूप में संग्रहीत और एक समीक्षा वर्कफ़्लो के ज़रिए संपादित की जा सकती हैं। हर नियम हर रन में अधिकतम एक बार fire करता है, जो एक नियम को ख़ुद को फिर से ट्रिगर करने से रोकता है।

```typescript
type Fact = string | number | boolean;
type Facts = Map<string, Fact>;

type Condition =
  | { fact: string; op: "eq" | "neq"; value: Fact }
  | { fact: string; op: "gt" | "gte" | "lt" | "lte"; value: number }
  | { fact: string; op: "in"; value: Fact[] }
  | { fact: string; op: "missing" };

export interface Rule {
  id: string;
  description: string;
  priority: number; // higher fires first
  when: Condition[]; // all conditions must hold
  then: { set: string; to: Fact };
}

export interface Firing {
  ruleId: string;
  set: string;
  to: Fact;
}

function matches(condition: Condition, facts: Facts): boolean {
  const actual = facts.get(condition.fact);
  if (condition.op === "missing") return actual === undefined;
  if (actual === undefined) return false;

  switch (condition.op) {
    case "eq":
      return actual === condition.value;
    case "neq":
      return actual !== condition.value;
    case "in":
      return condition.value.includes(actual);
    case "gt":
      return typeof actual === "number" && actual > condition.value;
    case "gte":
      return typeof actual === "number" && actual >= condition.value;
    case "lt":
      return typeof actual === "number" && actual < condition.value;
    case "lte":
      return typeof actual === "number" && actual <= condition.value;
  }
}

export class RulesEngine {
  private readonly rules: readonly Rule[];

  constructor(rules: readonly Rule[], readonly version: string) {
    const ids = new Set(rules.map((r) => r.id));
    if (ids.size !== rules.length) throw new Error("Duplicate rule ids");
    this.rules = [...rules].sort((a, b) => b.priority - a.priority);
  }

  run(initial: Record<string, Fact>): { facts: Facts; trace: Firing[]; version: string } {
    const facts: Facts = new Map(Object.entries(initial));
    const fired = new Set<string>();
    const trace: Firing[] = [];

    // Each rule fires at most once, so this loop ends after rules.length firings.
    for (;;) {
      const rule = this.rules.find(
        (r) => !fired.has(r.id) && r.when.every((c) => matches(c, facts)),
      );
      if (!rule) break;
      fired.add(rule.id);
      facts.set(rule.then.set, rule.then.to);
      trace.push({ ruleId: rule.id, set: rule.then.set, to: rule.then.to });
    }
    return { facts, trace, version: this.version };
  }
}
```

नियम स्वयं धोखाधड़ी टीम के नीति दस्तावेज़ की तरह पढ़े जाते हैं। दो नियम एक जोखिम स्तर बढ़ाते हैं, एक नियम एक बढ़े हुए स्तर को एक मैनुअल समीक्षा में बदलता है, और एक डिफ़ॉल्ट वह सब स्वीकृत करता है जिसे किसी दूसरे नियम ने तय नहीं किया। ध्यान दें कि `"missing"` शर्तें एक कम-प्राथमिकता नियम को उस निर्णय को ओवरराइड करने से कैसे रोकती हैं जो एक उच्च-प्राथमिकता नियम पहले ही कर चुका है।

```typescript
const fraudRules: Rule[] = [
  {
    id: "decline-repeat-chargebacks",
    description: "Two or more chargebacks in the past year: decline",
    priority: 100,
    when: [{ fact: "chargebacksLastYear", op: "gte", value: 2 }],
    then: { set: "decision", to: "decline" },
  },
  {
    id: "new-customer-large-order",
    description: "Account younger than 30 days ordering over $500",
    priority: 50,
    when: [
      { fact: "accountAgeDays", op: "lt", value: 30 },
      { fact: "orderTotalCents", op: "gt", value: 50_000 },
    ],
    then: { set: "riskTier", to: "elevated" },
  },
  {
    id: "freight-forwarder",
    description: "Shipping address belongs to a known freight forwarder",
    priority: 50,
    when: [{ fact: "shipsToFreightForwarder", op: "eq", value: true }],
    then: { set: "riskTier", to: "elevated" },
  },
  {
    id: "elevated-risk-review",
    description: "Elevated risk without a decision goes to manual review",
    priority: 10,
    when: [
      { fact: "riskTier", op: "eq", value: "elevated" },
      { fact: "accountType", op: "neq", value: "verified-business" },
      { fact: "decision", op: "missing" },
    ],
    then: { set: "decision", to: "manual-review" },
  },
  {
    id: "default-approve",
    description: "Approve anything no other rule decided",
    priority: 0,
    when: [{ fact: "decision", op: "missing" }],
    then: { set: "decision", to: "approve" },
  },
];

const engine = new RulesEngine(fraudRules, "fraud-rules-2026-12-01");

const { facts, trace, version } = engine.run({
  orderId: "81723",
  orderTotalCents: 72_500,
  accountAgeDays: 6,
  accountType: "consumer",
  chargebacksLastYear: 0,
  shipsToFreightForwarder: false,
});

console.log(facts.get("decision")); // "manual-review"
console.log(version, trace.map((f) => f.ruleId));
// fraud-rules-2026-12-01 [ "new-customer-large-order", "elevated-risk-review" ]
```

ट्रेस “ऑर्डर 81723 क्यों रोका गया?” का सीधे उत्तर देता है, और हर निर्णय के साथ नियम-समूह वर्ज़न संग्रहीत करना आपको अगले साल, नियमों के बदलने के बाद, फिर से उत्तर देने देता है।

## कब उपयोग करें

- निर्णय लॉजिक छोटी, ज़्यादातर स्वतंत्र शर्तों का एक बड़ा समूह है जो अक्सर बदलती हैं, जैसे मूल्य निर्धारण, पात्रता, धोखाधड़ी जाँच, underwriting, या प्रमोशन।
- नीति मालिकों को एप्लिकेशन की पूरी रिलीज़ के बिना, एक समीक्षित वर्कफ़्लो के ज़रिए, अपनी गति से नियम समायोजित करने हैं।
- हर निर्णय व्याख्या योग्य और ऑडिट योग्य होना चाहिए, इस रिकॉर्ड के साथ कि किस नियम-समूह वर्ज़न के तहत किन नियमों ने fire किया।
- वही नियम कई जगहों (एक वेब चेकआउट, एक बैच जॉब, एक बैक-ऑफ़िस टूल) में चलने चाहिए, इसलिए उन्हें केंद्रीकृत करना भटकाव से बचाता है।
- निष्कर्ष एक-दूसरे पर बनते हैं, और आप अन्यथा एक नाज़ुक मूल्यांकन क्रम हाथ से कोड करते।

## कब उपयोग न करें

- लॉजिक मुट्ठी भर शाखाओं वाला एक स्थिर एल्गोरिदम है। एक अच्छे नाम वाला फ़ंक्शन या एक [स्ट्रैटेजी](../स्ट्रैटेजी/) स्पष्ट और डीबग करने में आसान है।
- आपको कोड में कुछ पुनः उपयोग योग्य predicates मिलाने हैं। [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/) पैटर्न आपको एक इंजन के बिना संयोज्य, type-checked शर्तें देता है।
- मुख्य प्रेरणा “बिज़नेस उपयोगकर्ता नियम ख़ुद लिखेंगे” है और कोई उनकी समीक्षा, वर्ज़निंग, या टेस्टिंग की योजना नहीं बनाता। यह एक बदतर भाषा में बिना टेस्ट किया कोड पैदा करता है।
- नियम भाषा में लूप, वेरिएबल, और फ़ंक्शन कॉल बढ़ रहे हैं। आप अपने प्रोग्राम के अंदर एक प्रोग्रामिंग भाषा बना रहे हैं, [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/)।
- निर्णय प्राधिकरण या इन्फ्रास्ट्रक्चर नीति हैं। एक समर्पित [पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/) इंजन एक सामान्य बिज़नेस रूल्स इंजन से बेहतर फ़िट है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| नियम छोटे, पठनीय, और अलग-अलग टेस्ट योग्य हैं | व्यवहार नियम परस्पर क्रियाओं से उभरता है और किसी एक नियम से अनुमान लगाना कठिन है |
| नियंत्रण प्रवाह संपादित किए बिना नीति बदल सकती है | सीखने, वर्ज़न करने, समीक्षा और डिप्लॉय करने के लिए एक दूसरी “भाषा” |
| firing ट्रेस के ज़रिए अंतर्निहित व्याख्या | नियमों की श्रृंखलाओं को डीबग करने के लिए विशेष टूलिंग और धैर्य चाहिए |
| एक नियम समूह कई एप्लिकेशन की सेवा कर सकता है | सामान्य तथ्य मैप कंपाइलर की type checking खो देते हैं |
| संघर्ष समाधान और chaining एक बार, इंजन में, संभाले जाते हैं | एक अरखरखाव योग्य inner platform में भटकना आसान |

केंद्रीय तनाव लचीलापन बनाम समझने योग्यता है। हर क़दम जो नियमों को अलगाव में बदलना आसान बनाता है (कम कोड, कम औपचारिकता, कोई डिप्लॉयमेंट नहीं) सिस्टम के समग्र व्यवहार को देखना कठिन बनाता है। रास्ता यह है कि नियम समूह को एक प्रथम-श्रेणी कलाकृति मानें: इसे वर्ज़न कंट्रोल या इतिहास वाले एक स्टोर में रखें, बदलावों के लिए समीक्षा आवश्यक करें, हर नए वर्ज़न पर वास्तविक मामलों का एक regression suite चलाएँ, और इंजन का दायरा इतना संकीर्ण रखें कि कोई अब भी सभी नियम अपने दिमाग़ में रख सके।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **नियम समूह का वर्ज़न बनाएँ और वर्ज़न दर्ज करें** हर निर्णय के साथ। इसके बिना, एक बदलाव के बाद ट्रेस पुनरुत्पादित नहीं किया जा सकता।
- **golden मामलों से टेस्ट करें।** अपेक्षित निर्णयों के साथ वास्तविक, अनाम इनपुट की एक लाइब्रेरी रखें, और हर प्रस्तावित नियम बदलाव पर इसे चलाएँ। आश्चर्यजनक अंतर ही इस अभ्यास का मुद्दा है।
- **लोड पर नियम सत्यापित करें।** जाँचें कि हर तथ्य नाम ज्ञात है, ऑपरेटर तथ्य प्रकारों से मेल खाते हैं, और आइडेंटिफ़ायर अद्वितीय हैं। untyped JSON नियम मौन विफलता का एक आम स्रोत हैं।
- **लूप से बचाएँ।** हर नियम को अधिकतम एक बार fire करना (refraction) सबसे सरल बचाव है। अगर नियम बार-बार fire कर सकते हैं, तो चक्रों की संख्या सीमित करें और ज़ोर से विफल हों।
- **सपाट, गैर-chaining लॉजिक के लिए decision tables को प्राथमिकता दें।** एक [decision table](https://en.wikipedia.org/wiki/Decision_table), जैसा Decision Model and Notation (DMN) विनिर्देश द्वारा मानकीकृत, बिज़नेस पाठकों के लिए एक chained नियम समूह से आसान है।
- **तथ्यों को बाहर से अपरिवर्तनीय रखें।** एक रन के दौरान इंजन को working memory का मालिक होना चाहिए; कॉलर बाद में परिणाम पढ़ते हैं।
- **तय करने को करने से अलग करें।** नियमों को निष्कर्ष पैदा करने दें, और एप्लिकेशन कोड को उन पर कार्य करने दें (ईमेल भेजो, कार्ड चार्ज करो)। साइड इफ़ेक्ट वाले नियम टेस्ट करने में कठिन और रीप्ले करने में असंभव हैं।

## ज्ञात उपयोग

- Drools, एक ओपन-सोर्स Java रूल्स इंजन जो एक Rete-व्युत्पन्न एल्गोरिदम लागू करता है और DMN decision tables को सपोर्ट करता है।
- Jess, Java Expert System Shell, Ernest Friedman-Hill की *Jess in Action* में वर्णित।
- json-rules-engine, एक JavaScript लाइब्रेरी जो JSON के रूप में व्यक्त नियमों का मूल्यांकन करती है, भावना में ऊपर के उदाहरण के समान।
- IBM Operational Decision Manager और FICO Blaze Advisor जैसे व्यावसायिक निर्णय प्रबंधन प्लेटफ़ॉर्म, बीमा underwriting और क्रेडिट निर्णयों के लिए व्यापक रूप से उपयोग किए जाते हैं।

## संबंधित पैटर्न

- [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/): कोड में संयोज्य predicates; एक हल्का विकल्प जब आपको एक इंजन के बिना पुनः उपयोग योग्य शर्तें चाहिए।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): पूरे एल्गोरिदम बदलता है; इसे प्राथमिकता दें जब कई छोटे नियमों के बजाय कुछ अलग व्यवहार हों।
- [इंटरप्रेटर](../इंटरप्रेटर/): वह पैटर्न जिसका एक इंजन एक नियम भाषा का मूल्यांकन करने के लिए आंतरिक रूप से उपयोग करता है।
- [चेन ऑफ़ रिस्पॉन्सिबिलिटी](../चेन-ऑफ़-रिस्पॉन्सिबिलिटी/): एक रिक्वेस्ट को एक निश्चित क्रम में हैंडलर के साथ आगे बढ़ाता है; एक रूल्स इंजन प्राथमिकताओं और तथ्यों से गतिशील रूप से क्रम चुनता है।
- [पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/): प्राधिकरण और इन्फ्रास्ट्रक्चर के लिए नियम, आमतौर पर एक समर्पित इंजन और भाषा के साथ।
- [हार्ड कोडिंग](../हार्ड-कोडिंग/): विपरीत चरम, हर नीति मान सोर्स में पका हुआ।
- [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/): एक रूल्स इंजन क्या बन जाता है जब उसकी भाषा एक सामान्य प्रोग्रामिंग भाषा में बढ़ जाती है।
- [डोमेन मॉडल](../डोमेन-मॉडल/): बिज़नेस लॉजिक के लिए एक वैकल्पिक घर, बाहरी नियमों के बजाय समृद्ध ऑब्जेक्ट के अंदर।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “RulesEngine”, martinfowler.com, 2009। <https://martinfowler.com/bliki/RulesEngine.html>
- Martin Fowler और Rebecca Parsons, *Domain-Specific Languages*, Addison-Wesley, 2010। “Production Rule System” पैटर्न शामिल है। <https://martinfowler.com/dslCatalog/productionRule.html>
- Charles L. Forgy, “Rete: A Fast Algorithm for the Many Pattern/Many Object Pattern Match Problem”, *Artificial Intelligence* 19(1), 1982। <https://doi.org/10.1016/0004-3702(82)90020-0>
- Ernest Friedman-Hill, *Jess in Action: Rule-Based Systems in Java*, Manning, 2003।
- Drools दस्तावेज़ीकरण। <https://docs.drools.org/>
- json-rules-engine, GitHub रिपॉज़िटरी। <https://github.com/CacheControl/json-rules-engine>
- Wikipedia, “Business rules engine”। <https://en.wikipedia.org/wiki/Business_rules_engine>
- Wikipedia, “Decision Model and Notation”। <https://en.wikipedia.org/wiki/Decision_Model_and_Notation>
