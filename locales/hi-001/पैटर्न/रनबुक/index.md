---
title: रनबुक
slug: रनबुक
category: devops
kind: pattern
summary: एक विशिष्ट परिचालन स्थिति का निदान और संचालन करने के ठोस चरण पहले से लिखें, उन्हें उस alert से link करें जो इसका संकेत देता है, और जैसे-जैसे चरण स्थिर होते हैं उन्हें स्वचालित करें।
aliases:
  - रनबुक
  - संचालन पुस्तिका
  - प्लेबुक
  - मानक संचालन प्रक्रिया
  - Runbook
  - Playbook
  - Standard Operating Procedure
tags:
  - site-reliability-engineering
  - incident-response
  - on-call
  - automation
related:
  - इंसिडेंट-कमांड
  - दोषरहित-पोस्टमॉर्टम
  - गेम-डे
  - डॉक्स-ऐज़-कोड
  - सर्विस-लेवल-ऑब्जेक्टिव
  - गोल्डन-सिग्नल
  - सिंथेटिक-मॉनिटरिंग
  - इन्फ्रास्ट्रक्चर-ऐज़-कोड
---
# रनबुक

## सारांश

एक runbook एक परिचालन स्थिति के लिए एक लिखित प्रक्रिया है: एक alert का क्या मतलब है, समस्या की पुष्टि कैसे करें, क्या जाँचें, कौन सी कार्रवाइयाँ सुरक्षित हैं, और कब escalate करें। इसे शांत परिस्थितियों में सिस्टम को समझने वाले लोगों द्वारा लिखा जाता है, ताकि सुबह 3 बजे जो भी on call हो वह सब कुछ फिर से खोजे बिना जल्दी और सुरक्षित रूप से कार्य कर सके। अच्छी runbooks सीधे alerts से link होती हैं, कोड के बगल में रखी जाती हैं, व्यवहार में परखी जाती हैं, और धीरे-धीरे स्वचालन में बदली जाती हैं।

## अन्य नाम

प्लेबुक (Playbook) (वह शब्द जो गूगल SRE पुस्तकें alert-विशिष्ट मार्गदर्शन के लिए उपयोग करती हैं), और अधिक औपचारिक संचालन परिवेशों में [Standard Operating Procedure](https://en.wikipedia.org/wiki/Standard_operating_procedure)। कुछ संगठन दोनों में भेद करते हैं: नियमित, दोहराने योग्य कार्यों के लिए एक runbook, incidents की एक श्रेणी पर प्रतिक्रिया देने के लिए एक playbook। यह प्रविष्टि दोनों को कवर करती है, क्योंकि पैटर्न एक ही है।

## उद्देश्य

विशेषज्ञ ज्ञान को स्पष्ट, कार्रवाई योग्य, सत्यापित चरणों के रूप में पकड़कर ज्ञात परिचालन स्थितियों को संभालने का समय और जोखिम घटाएँ, ठीक वहाँ और तब उपलब्ध जहाँ और जब responder को उनकी ज़रूरत हो।

## समस्या

एक food delivery platform अपने on-call engineer को रात 2:40 बजे page करता है: `PaymentEventsConsumerLag high`। engineer तीन सप्ताह पहले टीम में शामिल हुए। alert में कोई विवरण नहीं। वे उपभोक्ता का dashboard खोलते हैं और lag बढ़ता देखते हैं, लेकिन नहीं जानते कि यह तत्काल है या नहीं, क्या यह ग्राहकों को प्रभावित करता है, या सामान्य कारण क्या हैं। वे chat इतिहास खोजते हैं और आठ महीने पहले का एक thread पाते हैं जहाँ किसी ने “उपभोक्ता” को restart किया और चीज़ें सुधरीं। वे इसे restart करते हैं। lag पाँच मिनट के लिए गिरता है, फिर फिर से बढ़ता है। 3:30 बजे वे एक वरिष्ठ engineer को जगाते हैं, जो तुरंत जानते हैं: एक poison message एक partition के शीर्ष पर अटका है, और सुधार इसे एक admin command से dead-letter topic में ले जाना है, फिर एक retry नियम जोड़ना। वरिष्ठ engineer ने यह पहले चार बार किया है। ज्ञान एक व्यक्ति के दिमाग़ में रहता था।

इस incident का हर दोहराव एक घंटे की ख़राब सेवा, दो लोगों की नींद, और एक जोखिम भरी तात्कालिक कार्रवाई खर्च करता है। इससे बुरा, जो restart मदद करता लगा वह हानिकारक था: इसने एक rebalance ट्रिगर किया जिसने स्वस्थ partitions को भी थोड़ी देर के लिए रोक दिया।

## संदर्भ और प्रभावी कारक

- **तनाव निर्णय को कमज़ोर करता है।** रात में जगाए गए लोग, दबाव में, ग्राहकों के प्रभावित होते हुए, ऐसी ग़लतियाँ करते हैं जो वे दिन में कभी नहीं करते। checklists मदद करती हैं, जैसा Atul Gawande *The Checklist Manifesto* में दर्ज करते हैं।
- **विशेषज्ञता असमान रूप से वितरित है।** on-call rotations में नए टीम सदस्य और अन्य टीमों के लोग शामिल हैं जो एक सर्विस को केवल इसके dashboards से जानते हैं।
- **समय मायने रखता है।** SRE पुस्तक का परिचय बताता है कि सर्वोत्तम प्रथाओं को पहले से एक playbook में दर्ज करने से तात्कालिकता की तुलना में मरम्मत के औसत समय में लगभग तीन गुना सुधार हुआ।
- **सिस्टम बदलते हैं।** पिछले साल की architecture के लिए लिखी एक runbook आज सक्रिय रूप से ख़तरनाक हो सकती है।
- **लिखना सस्ता है; रखरखाव नहीं।** सौ runbooks जिनकी कोई समीक्षा नहीं करता उन सिस्टमों से तेज़ी से सड़ेंगी जिनका वे वर्णन करती हैं।
- **दोहराव स्वचालन का संकेत देता है।** हर सप्ताह हाथ से पालन की गई एक प्रक्रिया [toil](https://sre.google/sre-book/eliminating-toil/) है, और इसका वर्णन करने वाली runbook उस program का एक विनिर्देश है जिसे इसे बदलना चाहिए।
- **हर स्थिति script नहीं की जा सकती।** नई विफलताओं को निदान और निर्णय चाहिए, एक नुस्ख़ा नहीं।

## समाधान

हर alert और हर आवर्ती परिचालन कार्य के लिए, एक छोटी, विशिष्ट प्रक्रिया लिखें और इसे वहाँ रखें जहाँ responder पहले देखेगा: alert में ही।

एक उपयोगी runbook में होता है:

- **शीर्षक और ट्रिगर**: यह कौन सा alert या स्थिति कवर करती है, और उस alert का वापस एक link।
- **प्रभाव**: जब यह चलता है तो उपयोगकर्ता क्या अनुभव करते हैं, और यह कितना तत्काल है। यह responder को जल्दी तय करने देता है कि एक incident घोषित करना है और [इंसिडेंट कमांड](../इंसिडेंट-कमांड/) लाना है या नहीं।
- **निदान**: सटीक commands, queries, या dashboard links के साथ ठोस जाँचें, और हर परिणाम का क्या मतलब है। उन्हें सबसे संभावित और सबसे सस्ते से सबसे कम संभावित और सबसे महँगे तक क्रमित करें।
- **शमन**: कार्रवाइयाँ जो उपयोगकर्ता प्रभाव को जल्दी और सुरक्षित रूप से घटाती हैं, जैसे rollback, failover, scaling out, या एक सुविधा अक्षम करना, हर एक अपने जोखिमों के साथ और यह सत्यापित करने के तरीके के साथ कि इसने काम किया।
- **Escalation**: runbook का पालन कब बंद करना है और किसे बुलाना है, निर्भरता स्वामियों सहित।
- **पृष्ठभूमि**: घटक कैसे काम करता है इस पर कुछ पंक्तियाँ और architecture docs के links, उन responders के लिए जिन्हें चरणों से आगे तर्क करना है।
- **Metadata**: स्वामी, अंतिम समीक्षा तिथि, और अंतिम बार कब उपयोग हुई।

प्रतिभागी हैं:

- **Alert**: अपनी runbook का एक link रखता है, उदाहरण के लिए `runbook_url` जैसे एक annotation में।
- **Runbook**: दस्तावेज़, सर्विस के साथ versioned, आदर्श रूप से कोड की तरह समीक्षित ([डॉक्स ऐज़ कोड](../डॉक्स-ऐज़-कोड/))।
- **Responder**: on-call engineer जो इसका पालन करता है और दर्ज करता है कि उन्होंने क्या किया।
- **स्वचालन**: scripts या उपकरण जो चरण लागू करते हैं, read-only निदान से शुरू करके सुरक्षित उपचारों तक बढ़ते हुए।
- **प्रतिक्रिया loop**: postmortems, game days, और हर on-call shift runbook को अद्यतन करते हैं जब वास्तविकता पृष्ठ से भिन्न हो।

runbooks एक स्पेक्ट्रम पर विकसित होती हैं: एक लिखित पृष्ठ, फिर copy-and-paste commands के साथ एक पृष्ठ, फिर एक उपकरण जो निदान चलाता है और अनुमोदन के लिए उपचार प्रस्तावित करता है, और अंत में पूरी तरह स्वचालित उपचार जहाँ alert को अब बिल्कुल एक मनुष्य की ज़रूरत नहीं।

## संरचना

```mermaid
flowchart LR
    Alert[Alert fires] -->|runbook_url| RB[Runbook]
    RB --> Diag[Diagnostic steps]
    Diag --> Decide{Known cause?}
    Decide -->|yes| Mit[Mitigation steps]
    Decide -->|no| Esc[Escalate or declare incident]
    Mit --> Verify{Impact gone?}
    Verify -->|yes| Record[Record actions in timeline]
    Verify -->|no| Esc
    Record --> Review[Postmortem and runbook update]
    Esc --> Review
    Review -->|edits and automation| RB
```

alert सीधे अपनी runbook से link होता है। responder निदान चलाता है, जो या तो एक प्रलेखित शमन के साथ एक ज्ञात कारण की पहचान करते हैं या दिखाते हैं कि स्थिति नई है, जिस स्थिति में runbook का काम जल्दी escalation को सौंपना है। हर उपयोग जो हुआ उसके एक record के साथ समाप्त होता है, और उसके बाद की समीक्षा सुधारों और नए स्वचालन को वापस runbook में खिलाती है।

## उदाहरण

runbooks आमतौर पर Markdown के रूप में शुरू होती हैं, और यह ठीक है। एक बार चरण स्थिर हो जाएँ, उन्हें कोड के रूप में encode करना आपको typed, परीक्षण योग्य, audit योग्य प्रक्रियाएँ देता है। नीचे का TypeScript एक runbook को चरणों के एक क्रम के रूप में मॉडल करता है, जहाँ निदान चरण स्वचालित रूप से और read-only चलते हैं, और बदलने वाले चरणों को responder की स्पष्ट पुष्टि चाहिए। हर चरण incident समयरेखा में लिखा जाता है।

```typescript
type StepKind = "diagnostic" | "mitigation";

interface StepContext {
  incidentId: string;
  responder: string;
  findings: Map<string, unknown>;
  confirm(question: string): Promise<boolean>;
  log(message: string): Promise<void>;
}

interface RunbookStep {
  id: string;
  kind: StepKind;
  description: string;
  applies?(ctx: StepContext): boolean; // skip steps that do not match the findings
  // Returns "continue", "stop" (resolved), or "escalate".
  run(ctx: StepContext): Promise<"continue" | "stop" | "escalate">;
}

interface Runbook {
  id: string;
  alert: string;
  owner: string;
  lastReviewed: string;
  impact: string;
  escalateTo: string;
  steps: readonly RunbookStep[];
}

export async function execute(runbook: Runbook, ctx: StepContext): Promise<"resolved" | "escalated" | "completed"> {
  await ctx.log(`Started runbook ${runbook.id} (reviewed ${runbook.lastReviewed}). Impact: ${runbook.impact}`);
  for (const step of runbook.steps) {
    if (step.applies && !step.applies(ctx)) continue;
    if (step.kind === "mitigation") {
      const ok = await ctx.confirm(`${step.description}. Run this now?`);
      if (!ok) {
        await ctx.log(`Skipped ${step.id} at responder's request`);
        continue;
      }
    }
    await ctx.log(`Running ${step.id}: ${step.description}`);
    const outcome = await step.run(ctx);
    if (outcome === "stop") {
      await ctx.log(`Resolved by ${step.id}`);
      return "resolved";
    }
    if (outcome === "escalate") {
      await ctx.log(`Escalating to ${runbook.escalateTo} after ${step.id}`);
      return "escalated";
    }
  }
  return "completed";
}
```

यहाँ समस्या के उपभोक्ता lag alert की runbook है, वरिष्ठ engineer के ज्ञान को लिखा हुआ। निदान एक poison message (एक partition अटका) को कम-क्षमता (सभी partitions पिछड़ रहे) से अलग करते हैं, और केवल तब मेल खाती कार्रवाई प्रस्तावित करते हैं।

```typescript
interface PartitionLag { partition: number; lag: number; committedOffsetAgeSeconds: number }

declare const kafkaAdmin: {
  consumerLag(group: string): Promise<PartitionLag[]>;
  moveHeadToDeadLetter(group: string, topic: string, partition: number): Promise<{ offset: number }>;
};
declare const deployments: { scale(service: string, replicas: number): Promise<void>; replicas(service: string): Promise<number> };

const GROUP = "payment-events-consumer";
const TOPIC = "payment-events";

export const paymentConsumerLag: Runbook = {
  id: "payment-events-consumer-lag",
  alert: "PaymentEventsConsumerLag",
  owner: "payments-platform",
  lastReviewed: "2024-10-02",
  impact: "Order status updates and receipts are delayed; payments themselves still succeed.",
  escalateTo: "payments-platform secondary on-call",
  steps: [
    {
      id: "classify-lag",
      kind: "diagnostic",
      description: "Check whether lag is on one partition (stuck) or all partitions (capacity)",
      async run(ctx) {
        const lags = await kafkaAdmin.consumerLag(GROUP);
        const stuck = lags.filter((p) => p.lag > 1_000 && p.committedOffsetAgeSeconds > 300);
        ctx.findings.set("stuckPartitions", stuck.map((p) => p.partition));
        ctx.findings.set("allLagging", lags.every((p) => p.lag > 1_000));
        await ctx.log(`Stuck partitions: ${stuck.map((p) => p.partition).join(", ") || "none"}`);
        return "continue";
      },
    },
    {
      id: "skip-poison-message",
      kind: "mitigation",
      description: "Move the head message of each stuck partition to the dead-letter topic (do NOT restart the consumer)",
      applies(ctx) {
        const stuck = ctx.findings.get("stuckPartitions") as number[];
        return stuck.length > 0 && stuck.length <= 2; // the poison-message pattern
      },
      async run(ctx) {
        const stuck = ctx.findings.get("stuckPartitions") as number[];
        for (const partition of stuck) {
          const { offset } = await kafkaAdmin.moveHeadToDeadLetter(GROUP, TOPIC, partition);
          await ctx.log(`Moved partition ${partition} offset ${offset} to dead-letter topic`);
        }
        return "stop";
      },
    },
    {
      id: "scale-out",
      kind: "mitigation",
      description: "All partitions lagging: scale the consumer by 50% (max 12 replicas, one per partition)",
      async run(ctx) {
        if (ctx.findings.get("allLagging") !== true) return "escalate"; // unknown shape of lag
        const current = await deployments.replicas(GROUP);
        const target = Math.min(12, Math.ceil(current * 1.5));
        if (target === current) return "escalate";
        await deployments.scale(GROUP, target);
        await ctx.log(`Scaled from ${current} to ${target} replicas; watch lag for 10 minutes`);
        return "stop";
      },
    },
  ],
};
```

टिप्पणी “उपभोक्ता को restart न करें” उस incident का सबक encode करती है जहाँ एक restart ने चीज़ों को बदतर बनाया। क्योंकि runbook सर्विस repository में रहती है, partition गिनतियाँ या उपभोक्ता व्यवहार बदलने वाला pull request वह जगह भी है जहाँ समीक्षक उन पर निर्भर runbook देखते हैं। वही चरण एक chat उपकरण या एक command-line interface में उजागर किए जा सकते हैं, ताकि responder एक फ़ोन पर पालन कर सके।

## कब उपयोग करें

- एक alert चल सकता है, और कोई जिसने सर्विस नहीं बनाई वह प्रतिक्रिया देने वाला हो सकता है।
- एक परिचालन स्थिति दोहराती है: एक ज्ञात विफलता मोड, एक certificate rotation, एक failover, एक data backfill।
- एक कार्य इतना जोखिम भरा या दुर्लभ है कि लोग घटनाओं के बीच विवरण भूल जाते हैं, जैसे एक क्षेत्रीय failover या एक database restore।
- आप जोखिम बढ़ाए बिना on-call को एक बड़े rotation में फैलाना चाहते हैं, नए engineers सहित।
- आप एक मैन्युअल प्रक्रिया को स्वचालित करने के रास्ते पर हैं और पहले एक सहमत विनिर्देश चाहिए।

## कब उपयोग न करें

- कारण ठीक करने के विकल्प के रूप में। अगर वही runbook हर सप्ताह चलती है, तो runbook एक bug या toil का दस्तावेज़ीकरण कर रही है; समस्या को स्वचालित या समाप्त करें।
- नए incidents के लिए। एक runbook सब कुछ अनुमान नहीं लगा सकती; हर कल्पनीय विफलता के लिए एक लिखने की कोशिश एक ऐसी library उत्पन्न करती है जिसे कोई खोज नहीं सकता। इसके बजाय अच्छे निदान, [गोल्डन सिग्नल](../गोल्डन-सिग्नल/), और escalation में निवेश करें।
- जब कोई इसका स्वामी नहीं या इसकी समीक्षा नहीं करता। एक पुरानी runbook जो एक responder को एक बंद क्षेत्र में failover करने को कहती है किसी के न होने से बदतर है।
- एक लंबी कथा के रूप में। अगर एक responder को पहली कार्रवाई खोजने के लिए तीन पृष्ठ पढ़ने पड़ें, तो इसे फिर से लिखें।
- उन alerts के लिए जो नहीं होने चाहिए। अगर runbook का पहला चरण “इसे अनदेखा करें जब तक यह एक घंटा न चले” है, तो इसके बजाय alert ठीक करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| ज्ञात विफलता मोडों के लिए शमन का समय घटाता है | सिस्टम बदलने के साथ रखरखाव होना चाहिए, वरना यह ख़तरनाक हो जाता है |
| कम अनुभवी responders को सुरक्षित रूप से कार्य करने देता है | निर्णय की ज़रूरत होने पर चरणों के यांत्रिक पालन को प्रोत्साहित कर सकता है |
| लोगों के जाने से पहले कबीलाई ज्ञान पकड़ता है | अच्छी runbooks लिखना पहले से व्यस्त लोगों से समय लेता है |
| स्वचालन के लिए एक विनिर्देश बनाता है | बड़े runbook संग्रह खोजने और भरोसा करने में कठिन हो जाते हैं |
| incident कार्रवाइयों को सुसंगत और audit योग्य बनाता है | runbook के चरण समाप्त होने पर responders खोज बंद कर सकते हैं |

केंद्रीय तनाव नुस्ख़े और समझ के बीच है। एक runbook सबसे मूल्यवान तब है जब यह आधी नींद में पालन करने लायक विशिष्ट हो, फिर भी सबसे ज़्यादा चोट पहुँचाने वाली स्थितियाँ वे हैं जो किसी नुस्ख़े से मेल नहीं खातीं। इसे ज्ञात स्थितियों के लिए runbooks को छोटा और विशिष्ट रखकर, हमेशा “क्या” के साथ “क्यों” शामिल करके ताकि चरण समाप्त होने पर responders तर्क कर सकें, और हर runbook में एक स्पष्ट escalation बिंदु लिखकर हल करें ताकि इसका पालन कभी मदद पाने में देरी का कारण न बने।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर paging alert को एक runbook से link करें।** कई टीमें page कर सकने वाले किसी भी alert के लिए एक runbook URL को आवश्यक field बनाती हैं, और एक लापता link को alert configuration समीक्षा में एक विफल जाँच मानती हैं।
- **पहली कार्रवाई से शुरू करें।** प्रभाव और पहला निदान चरण शीर्ष पर रखें। पृष्ठभूमि नीचे जाती है।
- **commands को copy-and-paste के लिए तैयार बनाएँ।** स्पष्ट रूप से चिह्नित placeholders के साथ सटीक commands शामिल करें, और पहले से फ़िल्टर dashboards और log queries के links।
- **ख़तरनाक चरणों को चिह्नित करें।** बताएँ कि कौन सी कार्रवाइयाँ अपरिवर्तनीय हैं, किन्हें एक दूसरे व्यक्ति की ज़रूरत है, और rollback कैसे करें।
- **runbooks को कोड के साथ संग्रहीत करें।** उन्हें [डॉक्स ऐज़ कोड](../डॉक्स-ऐज़-कोड/) के रूप में मानने का मतलब है कि वे versioned, समीक्षित, और उसी pull request में अद्यतन होती हैं जिस बदलाव से वे ग़लत होतीं।
- **उनका अभ्यास करें।** एक [गेम डे](../गेम-डे/) जो विफलता डालता है और किसी से runbook का पालन करवाता है वह एकमात्र विश्वसनीय परीक्षण है कि यह काम करती है।
- **हर उपयोग के बाद अद्यतन करें।** हर incident समीक्षा को “runbook में क्या ग़लत या लापता था?” से समाप्त करें। [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/) स्वाभाविक जगह है।
- **क्रमिक रूप से स्वचालित करें।** पहले read-only निदान स्वचालित करें, क्योंकि वे सुरक्षित हैं और सबसे ज़्यादा समय बचाते हैं। अगले पुष्ट उपचार जोड़ें। केवल उन कार्रवाइयों को पूरी तरह स्वचालित करें जो अच्छी तरह समझी, idempotent, और सीमित हैं, और स्वचालन क्या करता है इसका एक मानव-पठनीय विवरण रखें।
- **एक समीक्षा तिथि दर्ज करें।** छह महीनों में समीक्षित न हुई runbooks, और उन्हें जिनकी सर्विस तब से काफ़ी बदल गई है, flag करें।

## ज्ञात उपयोग

- गूगल की SRE टीमें alerts के लिए playbook प्रविष्टियाँ रखती हैं, जैसा SRE पुस्तक में और *Site Reliability Workbook* के on-call अध्याय में वर्णित है।
- प्रोमेथियस Alertmanager deployments आमतौर पर alerting नियमों से एक `runbook_url` annotation संलग्न करते हैं, और समुदाय-अनुरक्षित kube-prometheus alerts हर नियम के लिए प्रकाशित runbooks से link करते हैं।
- एडब्ल्यूएस Systems Manager Automation runbooks (पहले Automation documents कहलाते) चलाता है जो AWS संसाधनों पर परिचालन कार्य करती हैं।
- एज़्योर ऑटोमेशन परिचालन कार्यों और उपचार के लिए PowerShell और Python runbooks निष्पादित करता है।
- पेजरड्यूटी रनबुक ऑटोमेशन, रनडेक पर आधारित, responders को एक incident से पूर्वनिर्धारित प्रक्रियाएँ चलाने देता है।

## संबंधित पैटर्न

- [इंसिडेंट कमांड](../इंसिडेंट-कमांड/): एक बड़े incident के दौरान लोगों का समन्वय करता है; runbooks इसके भीतर तकनीकी कार्रवाइयों का मार्गदर्शन करती हैं।
- [दोषरहित पोस्टमॉर्टम](../दोषरहित-पोस्टमॉर्टम/): पता लगाता है कि क्या ग़लत हुआ और सुधारों को वापस runbooks में खिलाता है।
- [गेम डे](../गेम-डे/): विफलताओं का पूर्वाभ्यास करता है ताकि runbooks ज़रूरत से पहले परखी जाएँ।
- [डॉक्स ऐज़ कोड](../डॉक्स-ऐज़-कोड/): सर्विस के साथ runbooks को संग्रहीत, समीक्षित, और version करने का तरीका।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): SLO-आधारित alerts responder को बताते हैं कि स्थिति कितनी तत्काल है; runbook बताती है कि क्या करना है।
- [गोल्डन सिग्नल](../गोल्डन-सिग्नल/): वे dashboards जिनसे एक runbook के निदान चरण आमतौर पर शुरू होते हैं।
- [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/): विफल कृत्रिम जाँचों को किसी भी अन्य paging alert की तरह एक runbook से link होना चाहिए।
- [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/): कई runbook चरणों का गंतव्य जब वे घोषणात्मक, समीक्षित बदलावों में स्वचालित होते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering: How Google Runs Production Systems*, O'Reilly, 2016। playbooks और मरम्मत के औसत समय पर परिचय, और अध्याय 11, “Being On-Call” देखें। <https://sre.google/sre-book/being-on-call/>
- वही पुस्तक, अध्याय 5, “Eliminating Toil”। <https://sre.google/sre-book/eliminating-toil/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, और Stephen Thorne (संपादक), *The Site Reliability Workbook: Practical Ways to Implement SRE*, O'Reilly, 2018, अध्याय “On-Call”। <https://sre.google/workbook/on-call/>
- Atul Gawande, *The Checklist Manifesto: How to Get Things Right*, Metropolitan Books, 2009। <https://www.atulgawande.com/book/the-checklist-manifesto/>
- Thomas A. Limoncelli, Strata R. Chalup, और Christina J. Hogan, *The Practice of Cloud System Administration: Designing and Operating Large Distributed Systems*, खंड 2, Addison-Wesley, 2014।
- Amazon Web Services, “Creating your own runbooks”, AWS Systems Manager User Guide। <https://docs.aws.amazon.com/systems-manager/latest/userguide/automation-documents.html>
- Microsoft, “Azure Automation runbook types”। <https://learn.microsoft.com/en-us/azure/automation/automation-runbook-types>
- PagerDuty, “PagerDuty Incident Response” दस्तावेज़ीकरण। <https://response.pagerduty.com/>
- Wikipedia, “Runbook”। <https://en.wikipedia.org/wiki/Runbook>
