---
title: वर्क-इन-प्रोग्रेस सीमा
slug: वर्क-इन-प्रोग्रेस-सीमा
category: organizational
kind: pattern
summary: एक workflow के हर चरण में एक साथ कितनी काम मदें हो सकती हैं इसकी सीमा रखें, ताकि टीम और शुरू करने से पहले काम समाप्त करे और प्रवाह तेज़ और अधिक पूर्वानुमेय हो।
aliases:
  - प्रगति में काम सीमा
  - डब्ल्यूआईपी सीमा
  - कानबन सीमा
  - कॉलम सीमा
  - Work-in-Progress Limit
  - WIP Limit
  - Kanban Limit
  - Column Limit
tags:
  - kanban
  - lean
  - flow
  - process
related:
  - टाइमबॉक्सिंग
  - डेफ़िनिशन-ऑफ़-डन
  - बैकप्रेशर
  - बल्कहेड
  - रेट-लिमिटिंग
  - टिकाऊ-गति
  - कंटीन्यूअस-डिलीवरी
  - हीरो-डेवलपर
---
# वर्क-इन-प्रोग्रेस सीमा

## सारांश

एक work-in-progress (WIP) सीमा एक workflow के एक चरण में, या पूरे workflow में, एक समय पर अनुमत मदों की संख्या पर एक स्पष्ट सीमा है। जब एक चरण भरा हो, कोई इसमें नया काम नहीं खींचता; लोग वहाँ पहले से मौजूद चीज़ों को समाप्त करने या अवरोध हटाने में मदद करते हैं। WIP सीमाएँ ज्ञान कार्य के लिए [Kanban method](https://en.wikipedia.org/wiki/Kanban_(development)) की परिभाषित प्रथा हैं, और वे एक push सिस्टम, जहाँ काम जब भी आता है सौंपा जाता है, को एक pull सिस्टम में बदलती हैं, जहाँ काम केवल तब शुरू होता है जब इसे समाप्त करने की क्षमता हो।

## अन्य नाम

डब्ल्यूआईपी सीमा (WIP limit), कानबन सीमा (Kanban limit), कॉलम सीमा (column limit), कॉलम बाधा (column constraint, कुछ board उपकरणों में)।

## उद्देश्य

समवर्ती काम की मात्रा सीमित करके lead time छोटा करें, अड़चनें उजागर करें, और पूर्वानुमेयता सुधारें, ताकि टीम अपना प्रयास मदों को उछालने के बजाय उन्हें समाप्त करने में लगाए।

## समस्या

छह developers की एक टीम एक warehouse management सिस्टम का समर्थन करती है। board 31 cards “In progress”, 14 “In review”, और 9 “Ready for QA” दिखाता है। हर developer के पास चार या पाँच चीज़ें खुली हैं। जब पूछा जाता है कि एक विशिष्ट सुधार कब ship होगा, कोई नहीं बता सकता; ईमानदार उत्तर है “तीन दिन और छह सप्ताह के बीच कहीं”।

लक्षण परिचित हैं। code reviews दिनों प्रतीक्षा करती हैं क्योंकि हर कोई नया काम शुरू करने में व्यस्त है। pull requests बासी होती हैं और एक-दूसरे से टकराती हैं। context switching घंटे खाती है: एक developer एक सप्ताह बाद एक branch पर लौटता है और सुबह यह याद करने में बिताता है कि यह किसलिए था। अकेली tester दबी हुई हैं, इसलिए समाप्त कोड उनके सामने बिना परीक्षण के ढेर होता है, जबकि developers और उत्पन्न करते रहते हैं। तत्काल मदें queue में कूदती हैं, जो बाकी सब कुछ और पीछे धकेलती है। हर व्यक्ति पूरी तरह उपयोग में है, और फिर भी टीम धीरे वितरित करती है।

मूल कारण प्रयास या कौशल नहीं है। यह है कि सिस्टम जितना पूरा कर सकता है उससे अधिक काम स्वीकार करता है, और प्रक्रिया में कुछ भी नहीं कहता “शुरू करना बंद करो”।

## संदर्भ और प्रभावी कारक

- **अधिक समवर्ती काम का मतलब लंबी प्रतीक्षाएँ।** [Little's law](https://en.wikipedia.org/wiki/Little%27s_law) कहता है कि, एक स्थिर सिस्टम में, औसत चालू काम औसत throughput गुणा औसत lead time के बराबर है। throughput लगभग निश्चित होने के साथ, अधिक WIP का मतलब है हर मद अधिक समय लेती है।
- **उपयोग उत्पादक लगता है।** हर किसी को व्यस्त रखना कुशल दिखता है, लेकिन जैसे-जैसे उपयोग 100% के निकट आता है queues तेज़ी से बढ़ती हैं, जैसा [queueing theory](https://en.wikipedia.org/wiki/Queueing_theory) भविष्यवाणी करती है।
- **switching लागतें वास्तविक हैं।** [Human multitasking](https://en.wikipedia.org/wiki/Human_multitasking) प्रदर्शन घटाती है; कार्यों के बीच switching context फिर से बनाने में समय खर्च करती है।
- **अड़चनें बहुतायत में छिपती हैं।** जब हर चरण अतिभारित है, आप नहीं देख सकते कि कौन सा पूरे सिस्टम को बाधित करता है।
- **निष्क्रिय समय असहज है।** एक भरे चरण का मतलब है कि कुछ लोग नया काम शुरू नहीं कर सकते, और उन्हें मदद के अन्य तरीके खोजने होंगे।
- **तात्कालिकता असमान रूप से वितरित है।** कुछ काम को वास्तव में तेज़ होना चाहिए, और एक कठोर सीमा इसे रोक सकती है।

## समाधान

workflow को हर चरण के लिए एक column वाले एक board के रूप में दृश्यमान बनाएँ, फिर हर column पर एक संख्या रखें: cards की अधिकतम संख्या जो यह रख सकता है। काम एक चरण में तब *खींचे* जाकर चलता है जब उस चरण में जगह हो, कभी इसलिए धकेला नहीं जाता कि पिछला चरण समाप्त हुआ। जब एक चरण अपनी सीमा पर है, ऊपर की ओर के लोग नया काम शुरू करना बंद करते हैं और इसके बजाय नीचे की ओर मदद करते हैं: समीक्षा, परीक्षण, एक अवरुद्ध मद पर जोड़ी बनाना, या अवरोध का कारण ठीक करना। समाप्त काम एक साझा [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/) द्वारा परिभाषित है, इसलिए एक card जगह बनाने के लिए एक चरण से आधा-अधूरा नहीं फिसल सकता।

David J. Anderson की *Kanban* वर्णन करती है कि Microsoft और Corbis की टीमों ने मौजूदा प्रक्रियाओं पर सीमाएँ कैसे प्रस्तुत कीं और lead times गिरते और वितरण पूर्वानुमेय होते देखा। विधि का नारा है “शुरू करना बंद करो, समाप्त करना शुरू करो”।

प्रतिभागी हैं:

- **Workflow चरण**: board पर columns, यह दर्शाते हुए कि काम आज वास्तव में कैसे बहता है, न कि एक आदर्श प्रक्रिया।
- **सीमाएँ**: प्रति चरण, प्रति व्यक्ति, या पूरे सिस्टम के लिए। एक सामान्य प्रारंभिक बिंदु उस चरण में काम करने वाले लोगों की वर्तमान संख्या से थोड़ा ऊपर है, फिर नीचे की ओर समायोजित करें।
- **Pull संकेत**: सीमा से नीचे एक खाली slot संकेत है कि नया काम प्रवेश कर सकता है।
- **सेवा की श्रेणियाँ**: विभिन्न प्रकार के काम के लिए नीतियाँ, जैसे एक की सीमा वाली एक expedite lane, जो सीमाओं को समाप्त किए बिना तत्काल मदों को गुज़रने देती हैं।
- **प्रवाह metrics**: lead time, throughput, और समय के साथ WIP, अक्सर एक [cumulative flow diagram](https://en.wikipedia.org/wiki/Cumulative_flow_diagram) में दिखाए गए।

### यह अपने पड़ोसियों से कैसे भिन्न है

एक WIP सीमा सीमित करती है कि उड़ान में *कितनी* मदें हैं; [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/) सीमित करती है कि एक गतिविधि *कितनी देर* चलती है। Scrum एक Sprint में प्रवेश करने वाली चीज़ तय करके अप्रत्यक्ष रूप से WIP सीमित करता है; Kanban इसे सीधे, प्रति चरण, पुनरावृत्तियों के बिना सीमित करता है। software सिस्टमों में, वही विचार [बल्कहेड](../बल्कहेड/) (प्रति निर्भरता एक समवर्तिता सीमा), [बैकप्रेशर](../बैकप्रेशर/) (एक नीचे का चरण संकेत देता है कि यह भरा है ताकि ऊपर धीमा हो), और [रेट लिमिटिंग](../रेट-लिमिटिंग/) (समवर्ती मदों के बजाय प्रति समय इकाई आगमन पर एक सीमा) के रूप में प्रकट होता है। एक WIP सीमा backpressure का मानव-प्रक्रिया समरूप है।

## संरचना

```mermaid
flowchart LR
    BL[Backlog, no limit] -->|pull when room| DEV["Develop (limit 4)"]
    DEV -->|pull when room| REV["Review (limit 2)"]
    REV -->|pull when room| QA["Test (limit 2)"]
    QA --> DONE[Done]
    EXP["Expedite lane (limit 1)"] --> DEV
    QA -. full: stop starting, help test .-> DEV
```

cards Develop में केवल तब प्रवेश करते हैं जब इसमें चार से कम मदें हों। जब Test भरा है, एक मद समाप्त करने वाले developers इसे आगे नहीं धकेल सकते; review और develop columns भरते हैं, और board अड़चन को स्पष्ट बनाता है। सही प्रतिक्रिया परीक्षण पर झुंड बनाना या जो भी परीक्षण को धीमा बनाता है उसे ठीक करना है, जो ठीक वही बातचीत है जिसे भड़काने के लिए सीमा मौजूद है। expedite lane एक तत्काल मद को हर किसी के लिए सीमाएँ निलंबित किए बिना क्रम को दरकिनार करने देती है।

## उदाहरण

निम्नलिखित TypeScript एक टीम board को model करता है जो सीमाएँ लागू करता है और प्रवाह metrics रिपोर्ट करता है। board उपकरण वही नियम लागू करते हैं; उन्हें कोड के रूप में लिखना नीतियों को स्पष्ट और परीक्षण योग्य बनाता है।

```typescript
type Stage = "backlog" | "develop" | "review" | "test" | "done";
type ServiceClass = "standard" | "expedite";

interface Card {
  id: string;
  title: string;
  serviceClass: ServiceClass;
  stage: Stage;
  startedAt?: Date;
  finishedAt?: Date;
  blockedReason?: string;
}

type PullResult =
  | { ok: true; card: Card }
  | { ok: false; reason: string; suggestion: string };

const FLOW: Stage[] = ["backlog", "develop", "review", "test", "done"];

export class KanbanBoard {
  private readonly cards = new Map<string, Card>();

  constructor(
    private readonly limits: Partial<Record<Stage, number>>,
    private readonly expediteLimit = 1,
    private readonly now: () => Date = () => new Date(),
  ) {}

  add(card: Omit<Card, "stage">): void {
    this.cards.set(card.id, { ...card, stage: "backlog" });
  }

  countIn(stage: Stage): number {
    return [...this.cards.values()].filter((c) => c.stage === stage).length;
  }

  pull(cardId: string): PullResult {
    const card = this.cards.get(cardId);
    if (!card) return { ok: false, reason: `unknown card ${cardId}`, suggestion: "check the id" };
    const next = FLOW[FLOW.indexOf(card.stage) + 1];
    if (!next) return { ok: false, reason: "card is already done", suggestion: "pick another card" };
    if (card.blockedReason) {
      return { ok: false, reason: `blocked: ${card.blockedReason}`, suggestion: "swarm on the blocker" };
    }

    if (card.serviceClass === "expedite") {
      const expediting = [...this.cards.values()].filter(
        (c) => c.serviceClass === "expedite" && c.stage !== "backlog" && c.stage !== "done",
      ).length;
      if (card.stage === "backlog" && expediting >= this.expediteLimit) {
        return { ok: false, reason: "expedite lane is full", suggestion: "finish the current expedite item first" };
      }
    } else {
      const limit = this.limits[next];
      if (limit !== undefined && this.countIn(next) >= limit) {
        return {
          ok: false,
          reason: `${next} is at its limit of ${limit}`,
          suggestion: `stop starting; help clear ${next}`,
        };
      }
    }

    card.stage = next;
    if (next === "develop") card.startedAt ??= this.now();
    if (next === "done") card.finishedAt = this.now();
    return { ok: true, card };
  }

  // Little's law: average lead time = average WIP / average throughput.
  flowMetrics(windowDays: number): { wip: number; throughputPerDay: number; forecastLeadTimeDays: number } {
    const since = this.now().getTime() - windowDays * 86_400_000;
    const finished = [...this.cards.values()].filter((c) => c.finishedAt && c.finishedAt.getTime() >= since);
    const wip = [...this.cards.values()].filter((c) => c.stage !== "backlog" && c.stage !== "done").length;
    const throughputPerDay = finished.length / windowDays;
    return {
      wip,
      throughputPerDay,
      forecastLeadTimeDays: throughputPerDay > 0 ? wip / throughputPerDay : Number.POSITIVE_INFINITY,
    };
  }
}
```

उपयोग में, board एक developer को review भरा होने पर एक नया ticket शुरू करने से मना करता है, और बताता है क्यों।

```typescript
const board = new KanbanBoard({ develop: 4, review: 2, test: 2 });

board.add({ id: "WMS-210", title: "Pick list ignores bin priority", serviceClass: "standard" });
board.add({ id: "WMS-214", title: "Cycle count export times out", serviceClass: "standard" });
board.add({ id: "WMS-219", title: "Barcode scanner double-submits", serviceClass: "standard" });
board.add({ id: "WMS-231", title: "Dock door assignment crashes", serviceClass: "expedite" });

for (const id of ["WMS-210", "WMS-214", "WMS-219"]) board.pull(id); // into develop
board.pull("WMS-210"); // develop -> review
board.pull("WMS-214"); // develop -> review, review is now full

const attempt = board.pull("WMS-219");
if (!attempt.ok) console.log(`${attempt.reason}; ${attempt.suggestion}`);
// review is at its limit of 2; stop starting; help clear review

console.log(board.pull("WMS-231").ok); // true: the expedite lane bypasses ordering, limit 1
console.log(board.flowMetrics(14));
```

WMS-219 रखने वाला developer अब दो प्रतीक्षारत pull requests में से एक की समीक्षा करता है। कुछ सप्ताहों में, टीम देखती है कि review बाधा है, समीक्षा समय घटाने के लिए जटिल बदलावों के लिए [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/) अपनाती है, और develop सीमा को चार से तीन तक घटाती है। `flowMetrics` से पूर्वानुमानित lead time WIP के साथ गिरता है, जैसा Little's law भविष्यवाणी करता है।

## कब उपयोग करें

- काम निरंतर आता है, जैसे रखरखाव, support, platform, या operations टीमों में, जहाँ पुनरावृत्तियाँ अजीब तरह से फ़िट होती हैं।
- lead times लंबे और अप्रत्याशित हैं, और लोगों के पास एक साथ कई मदें खुली हैं।
- काम एक चरण (review, test, deployment अनुमोदन) के सामने ढेर होता है, और आप चाहते हैं कि अड़चन दृश्यमान हो।
- आप पहले भूमिकाओं को पुनर्गठित किए बिना, एक मौजूदा प्रक्रिया को धीरे-धीरे सुधारना चाहते हैं। Anderson की विधि आप अभी जो करते हैं उससे शुरू होती है।
- पहले से पुनरावृत्तियाँ उपयोग करने वाली टीमें अभी भी हर पुनरावृत्ति में बहुत अधिक शुरू और बहुत कम समाप्त देखती हैं।

## कब उपयोग न करें

- एक अकेला व्यक्ति एक समय में एक चीज़ पर अकेले काम करता है। सीमा पहले से एक है; इसे औपचारिक बनाना कुछ नहीं जोड़ता।
- workflow में कोई दोहराने योग्य चरण नहीं, उदाहरण के लिए एक एकबारगी अनुसंधान प्रयास। एक [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/) दृष्टिकोण बेहतर फ़िट होता है।
- प्रबंधन निष्क्रिय क्षमता को बर्बादी मानेगा और नया काम शुरू न करने के लिए लोगों को दंडित करेगा। सीमाएँ चुपचाप अनदेखी की जाएँगी; पहले वह संस्कृति ठीक करें।
- बाधा पूरी तरह टीम के बाहर है, जैसे एक मासिक release खिड़की। सीमाएँ queue दिखाएँगी लेकिन अकेले इसे छोटा नहीं कर सकतीं; बाहरी बाधा को संबोधित करें, उदाहरण के लिए [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/) के साथ।
- “नहीं” कहने के विकल्प के रूप में। एक WIP सीमा सिस्टम के अंदर प्रवाह नियंत्रित करती है; यह तय नहीं करती कि backlog में क्या प्रवेश करना चाहिए।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| छोटे, अधिक पूर्वानुमेय lead times | लोगों के पास कभी-कभी शुरू करने के लिए “अपना” कुछ नहीं होता, जो अनुत्पादक लगता है |
| अड़चनें queues में छिपे रहने के बजाय दृश्यमान होती हैं | बहुत कम निर्धारित सीमाएँ भुखमरी और बार-बार निष्क्रियता का कारण बनती हैं |
| कम context switching और कम बासी branches | बहुत ऊँची निर्धारित सीमाएँ कुछ नहीं बदलतीं और झूठा आराम देती हैं |
| अवरुद्ध काम पर सहयोग और झुंड बनाने को प्रोत्साहित करता है | अनुशासन चाहिए; दबाव में सीमाएँ चुपचाप क्षरित होती हैं |
| throughput data से पूर्वानुमान संभव बनाता है | expedite नीतियों का तब तक दुरुपयोग हो सकता है जब तक सब कुछ तत्काल न हो |

केंद्रीय तनाव संसाधन दक्षता और प्रवाह दक्षता के बीच है। पारंपरिक प्रबंधन हर व्यक्ति को व्यस्त रखने के लिए अनुकूलित करता है, जो स्थानीय उपयोग को अधिकतम करता है और queues लंबी करता है। WIP सीमाएँ हर काम मद के शुरू से अंत तक जल्दी चलने के लिए अनुकूलित करती हैं, जो कभी-कभी एक व्यक्ति को शुरू करने के लिए नए काम के बिना छोड़ देती हैं। टीमें “व्यस्त” को फिर से परिभाषित करके इसे हल करती हैं: जब आपका column भरा है, सबसे उत्पादक चीज़ जो आप कर सकते हैं वह नीचे की ओर कुछ समाप्त करने में मदद करना, एक उपकरण सुधारना, या एक बार-बार आने वाले अवरोध का कारण हटाना है। लोगों में कुछ ढिलाई स्वीकार करना सिस्टम में गति की क़ीमत है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले वास्तविक workflow का नक्शा बनाएँ।** columns को दर्शाना चाहिए कि काम आज वास्तव में कैसे चलता है, “ready for review” जैसी प्रतीक्षा स्थितियों सहित।
- **ढीला शुरू करें, फिर कसें।** वर्तमान WIP के निकट शुरू करें और टीम के अनुकूल होने के साथ सीमाओं को कदम दर कदम घटाएँ; आक्रामक पहली सीमाएँ विद्रोह का कारण बनती हैं।
- **अवरुद्ध मदों को सीमा के विरुद्ध गिनें।** वरना अवरोध जगह बनाने का एक तरीका बन जाता है, और कुछ भी किसी को अवरोध हटाने के लिए नहीं धकेलता।
- **queues को भी सीमित करें।** “Ready for test” गिना जाता है। असीमित buffer columns चुपचाप पूरी प्रथा को पूर्ववत करते हैं।
- **वीरता पर नज़र रखें।** “मदद” करने के लिए कई मदें ढोने वाला एक अकेला व्यक्ति एक [हीरो डेवलपर](../हीरो-डेवलपर/) पैटर्न का संकेत है और सीमा को विफल करता है।
- **मापें।** lead time, throughput, और एक cumulative flow diagram ट्रैक करें। सीमाएँ एक परिकल्पना हैं; data आपको बताता है कि वे मदद करती हैं या नहीं।
- **एक गति के साथ जोड़ें जिसे आप बनाए रख सकें।** कम WIP उस उन्मत्त multitasking को घटाता है जो [टिकाऊ गति](../टिकाऊ-गति/) को कमज़ोर करती है।

## ज्ञात उपयोग

- टोयोटा उत्पादन प्रणाली ने निर्माण स्टेशनों के बीच inventory सीमित करने के लिए भौतिक kanban cards उपयोग किए; software प्रथा उस विचार को अनुकूलित करती है।
- एंडरसन की *Kanban* Microsoft के XIT sustained engineering समूह और Corbis में इसके अनुप्रयोग की रिपोर्ट करती है।
- सामान्य board उपकरण, Jira और Azure Boards सहित, प्रति-column WIP सीमाओं का समर्थन करते हैं।

## संबंधित पैटर्न

- [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/): मात्रा के बजाय अवधि सीमित करती है; कई टीमें दोनों उपयोग करती हैं।
- [डेफ़िनिशन ऑफ़ डन](../डेफ़िनिशन-ऑफ़-डन/): परिभाषित करती है कि एक मद कब सिस्टम छोड़ सकती है और एक slot मुक्त कर सकती है।
- [बैकप्रेशर](../बैकप्रेशर/): runtime समकक्ष, जहाँ एक भरा consumer अपने producers को धीमा करता है।
- [बल्कहेड](../बल्कहेड/): एक निर्भरता को समवर्ती calls सीमित करता है, software संसाधनों के लिए एक WIP सीमा।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/): प्रति समय खिड़की आगमन सीमित करता है, प्रगति में मदें नहीं।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): deployment queues हटाती है जिन्हें WIP सीमाएँ अक्सर उजागर करती हैं।
- [टिकाऊ गति](../टिकाऊ-गति/): कम multitasking और स्थिर प्रवाह द्वारा समर्थित।
- [हीरो डेवलपर](../हीरो-डेवलपर/): एक anti-pattern जो व्यक्तिगत अतिभार के ज़रिए सीमाओं को कमज़ोर करता है।

## संदर्भ और आगे पढ़ने के लिए

- David J. Anderson, *Kanban: Successful Evolutionary Change for Your Technology Business*, Blue Hole Press, 2010।
- Donald G. Reinertsen, *The Principles of Product Development Flow: Second Generation Lean Product Development*, Celeritas Publishing, 2009।
- John D. C. Little, “A Proof for the Queuing Formula: L = λW”, *Operations Research*, 9(3), 1961। <https://doi.org/10.1287/opre.9.3.383>
- Eliyahu M. Goldratt और Jeff Cox, *The Goal: A Process of Ongoing Improvement*, North River Press, 1984।
- Dominica DeGrandis, *Making Work Visible: Exposing Time Theft to Optimize Work and Flow*, IT Revolution, 2017।
- Mary Poppendieck और Tom Poppendieck, *Lean Software Development: An Agile Toolkit*, Addison-Wesley, 2003।
- Agile Alliance, “Kanban”, Agile Glossary। <https://agilealliance.org/glossary/kanban/>
- Wikipedia, “Kanban (development)”। <https://en.wikipedia.org/wiki/Kanban_(development)>
- Wikipedia, “Little's law”। <https://en.wikipedia.org/wiki/Little%27s_law>
