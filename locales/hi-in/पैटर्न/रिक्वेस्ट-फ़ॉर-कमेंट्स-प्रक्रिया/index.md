---
title: रिक्वेस्ट फ़ॉर कमेंट्स प्रक्रिया
slug: रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया
category: organizational
kind: pattern
summary: महत्वपूर्ण बदलावों को लिखित दस्तावेज़ों के रूप में प्रस्तावित करें जिन्हें कोई भी प्रभावित व्यक्ति निर्णय लिए जाने से पहले एक निर्धारित अवधि तक पढ़ और उन पर टिप्पणी कर सके।
aliases:
  - टिप्पणी अनुरोध प्रक्रिया
  - आरएफ़सी प्रक्रिया
  - चर्चा अनुरोध
  - डिज़ाइन दस्तावेज़ समीक्षा
  - Request for Comments Process
  - RFC Process
  - Request for Discussion
  - Design Document Review
tags:
  - decision-making
  - documentation
  - architecture
  - collaboration
related:
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
  - आर्किटेक्ट-भी-इम्प्लीमेंट-करता-है
  - कोड-रिव्यू
  - इनर-सोर्स
  - डिज़ाइन-बाय-कमेटी
  - बाइकशेडिंग
  - एनालिसिस-पैरालिसिस
  - कम्युनिटी-ऑफ़-प्रैक्टिस
---
# रिक्वेस्ट फ़ॉर कमेंट्स प्रक्रिया

## सारांश

एक Request for Comments (RFC) प्रक्रिया एक महत्वपूर्ण बदलाव प्रस्तावित करने वाले किसी भी व्यक्ति से इसे एक दस्तावेज़ के रूप में लिखने, इसे हर उस व्यक्ति में प्रसारित करने जो प्रभावित हो सकता है, और निर्णय लिए जाने से पहले एक परिभाषित अवधि के लिए टिप्पणियाँ इकट्ठा करने को कहती है। यह अपना नाम और भावना [Request for Comments](https://en.wikipedia.org/wiki/Request_for_Comments) शृंखला से उधार लेती है जिसने 1969 से Internet को आकार दिया है। अच्छी तरह किए जाने पर, यह एक बढ़ते संगठन को cross-cutting निर्णय खुले में, अतुल्यकालिक रूप से, और एक लिखित trail के साथ लेने देती है।

## अन्य नाम

आरएफ़सी प्रक्रिया; ऑक्साइड कंप्यूटर कंपनी में चर्चा अनुरोध (आरएफ़डी); कई कंपनियों में डिज़ाइन दस्तावेज़ या डिज़ाइन समीक्षाएँ; ओपन सोर्स में संवर्धन प्रस्ताव (पाइथन के पेप, कुबेरनेटीज़ के केप)।

## उद्देश्य

एक महत्वपूर्ण निर्णय के तय होने से पहले संगठन भर में मौजूद ज्ञान, आपत्तियों, और विकल्पों को सामने लाएँ, और निर्णय लेने को इस पर निर्भर होने के बजाय पारदर्शी, समावेशी, और अतुल्यकालिक बनाएँ कि एक बैठक में कौन था।

## समस्या

एक e-commerce कंपनी तीन टीमों से पंद्रह तक बढ़ी है। पिछली तिमाही, checkout टीम ने order events के लिए एक नया message broker अपनाने का निर्णय लिया। उन्होंने इसे अपने tech lead और एक architect के साथ दो घंटे की बैठक में चुना, और बनाना शुरू किया। छह सप्ताह बाद, warehouse टीम ने निर्णय तब खोजा जब उनसे नए events consume करने को कहा गया। उन्होंने पहले से एक अलग broker पर मानकीकरण किया था, उसके लिए परिचालन runbooks थे, और एक on-call rotation था जो इसे अच्छी तरह जानता था। data platform टीम को उसके एक महीने बाद पता चला, जब उनकी ingestion jobs नया प्रारूप नहीं पढ़ सकीं।

किसी ने बुरी नीयत से काम नहीं किया। checkout टीम ने कमरे में मौजूद लोगों के साथ एक उचित निर्णय लिया। लेकिन कमरा बहुत छोटा था, और इसके बाहर किसी को नहीं पता था कि एक निर्णय लिया जा रहा है। दो brokers का सामंजस्य बिठाने की लागत महीनों तक चली।

विपरीत विफलता उतनी ही सामान्य है: हर cross-team निर्णय एक साप्ताहिक architecture board में जाता है, जहाँ भरे calendars वाले मुट्ठी भर लोग एक अड़चन बन जाते हैं, और निर्णय केवल उतनी तेज़ी से होते हैं जितनी बार board मिलता है।

## संदर्भ और प्रभावी कारक

- **ज्ञान वितरित है।** एक बाधा के बारे में जानने वाले लोग अक्सर निर्णय लेने वाले लोग नहीं होते।
- **बैठकें scale नहीं होतीं।** तुल्यकालिक समीक्षा को एक साथ हर किसी का calendar चाहिए और तर्क का कोई लिखित record नहीं छोड़ती।
- **लिखना सोच को स्पष्ट करता है।** कई प्रस्ताव बदलते हैं, या छोड़ दिए जाते हैं, जबकि उनके लेखक उन्हें लिखते हैं।
- **खुलापन शोर को आमंत्रित करता है।** अधिक समीक्षकों का मतलब है अधिक टिप्पणियाँ, विषय से बाहर वाली और तुच्छ बातों पर बहसों सहित।
- **निर्णयों को एक अंत चाहिए।** एक समय-सीमा या एक निर्णायक के बिना चर्चा [एनालिसिस पैरालिसिस](../एनालिसिस-पैरालिसिस/) में भटक जाती है।
- **स्वायत्तता मायने रखती है।** टीमों को हर विकल्प के लिए अनुमति की ज़रूरत नहीं होनी चाहिए; केवल दूसरों को प्रभावित करने वाले निर्णय एक व्यापक प्रक्रिया से गुज़रने चाहिए।

## समाधान

उन निर्णयों के लिए एक हल्की, लिखित प्रक्रिया स्थापित करें जो टीम सीमाएँ पार करते हैं या पलटने में कठिन हैं:

1. **लिखें।** प्रस्तावक एक template से एक RFC लिखता है: समस्या, लक्ष्य और गैर-लक्ष्य, प्रस्तावित डिज़ाइन, विचार किए गए विकल्प, जोखिम, rollout योजना, और खुले प्रश्न।
2. **प्रकाशित करें।** RFC ऐसी जगह जाता है जहाँ हर कोई इसे खोज सके, आमतौर पर एक repository (एक pull request के रूप में) या एक साझा दस्तावेज़ स्थान, और प्रभावित होने की संभावना वाले लोगों को घोषित किया जाता है।
3. **चर्चा करें।** कोई भी एक परिभाषित समीक्षा अवधि के लिए टिप्पणी कर सकता है। लेखक उत्तर देता है, संशोधित करता है, और दर्ज करता है कि क्या बदला।
4. **तय करें।** एक स्पष्ट रूप से नामित निर्णायक (एक सलाह प्रक्रिया के तहत लेखक, अनुमोदकों का एक छोटा समूह, या एक maintainers की टीम) प्रस्ताव को स्वीकार, अस्वीकार, या स्थगित करता है। कुछ प्रक्रियाएँ एक अंतिम टिप्पणी अवधि जोड़ती हैं: एक छोटी अंतिम खिड़की, स्पष्ट रूप से घोषित, जिसके बाद निर्णय खड़ा रहता है।
5. **दर्ज करें।** RFC की अंतिम स्थिति संरक्षित होती है, और निर्णय अक्सर एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) में निचोड़ा जाता है।

प्रतिभागी हैं:

- **लेखक**: प्रस्ताव का स्वामी है, चर्चा चलाता है, और इसे संशोधित करता है।
- **समीक्षक**: कोई भी प्रभावित या जानकार; वे टिप्पणी करते हैं, चिंताएँ उठाते हैं, और विकल्प सुझाते हैं।
- **निर्णायक**: परिणाम के लिए जवाबदेह व्यक्ति या समूह, पहले से नामित।
- **Shepherd** (वैकल्पिक): एक वरिष्ठ व्यक्ति जो लेखक को प्रक्रिया में नेविगेट करने में मदद करता है और चर्चा को पटरी पर रखता है।
- **RFC repository**: सभी प्रस्तावों और उनकी स्थिति का खोज योग्य घर।

Internet Engineering Task Force (IETF), जिसकी प्रक्रिया RFC 2026 में प्रलेखित है, दिखाती है कि विचार हज़ारों प्रतिभागियों तक scale हो सकता है। इसके निर्णय सर्वसम्मति के बजाय [rough consensus](https://en.wikipedia.org/wiki/Consensus_decision-making) पर टिके हैं, जैसा RFC 7282 समझाता है: प्रश्न यह नहीं है कि हर कोई सहमत है, बल्कि यह कि क्या हर आपत्ति सुनी और संबोधित की गई है। कॉर्पोरेट RFC प्रक्रियाएँ कहीं हल्की हैं, लेकिन मूल विचार आगे ले जाए जाते हैं।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Draft: author writes from template
    Draft --> InReview: published and announced
    InReview --> InReview: comments and revisions
    InReview --> FinalComment: decider signals intent
    FinalComment --> Accepted: no new blocking concerns
    FinalComment --> InReview: new concern raised
    InReview --> Rejected
    InReview --> Postponed
    Accepted --> Implemented
    Implemented --> [*]
    Rejected --> [*]
    Postponed --> Draft: revisited later
```

एक मसौदा घोषित होने पर सार्वजनिक हो जाता है। समीक्षा पुनरावृत्त और अतुल्यकालिक है। जब निर्णायक मानता है कि चर्चा अभिसरित हो गई है, वे एक प्रस्तावित परिणाम के साथ एक अंतिम टिप्पणी अवधि घोषित करते हैं। उस खिड़की में मौन निर्णय की पुष्टि करता है; एक वास्तव में नई चिंता समीक्षा फिर से खोलती है। अस्वीकृत और स्थगित RFCs repository में रहते हैं, जो भविष्य के लेखकों को पुरानी चर्चाएँ दोहराने से बचाता है।

## उदाहरण

प्रक्रिया नियम रखना आसान है जब एक bot उबाऊ हिस्सों को लागू करता है। यह TypeScript module एक RFC के जीवनचक्र और उन जाँचों को model करता है जो एक repository bot एक समय-सारणी पर चलाता है: रुकी समीक्षाओं को धक्का देना, और अंतिम टिप्पणी अवधियों को स्वचालित रूप से बंद करना।

```typescript
type RfcStatus = "draft" | "in-review" | "final-comment" | "accepted" | "rejected" | "postponed";

interface Rfc {
  id: number;
  title: string;
  author: string;
  deciders: string[];
  status: RfcStatus;
  statusChangedAt: Date;
  lastActivityAt: Date;
  proposedOutcome?: "accepted" | "rejected" | "postponed";
  blockingConcerns: { by: string; resolved: boolean }[];
}

interface ProcessPolicy {
  minReviewDays: number;
  finalCommentDays: number;
  staleAfterDays: number;
}

type BotAction =
  | { kind: "close-final-comment"; rfcId: number; outcome: NonNullable<Rfc["proposedOutcome"]> }
  | { kind: "reopen-review"; rfcId: number; reason: string }
  | { kind: "nudge"; rfcId: number; who: string[]; message: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const daysSince = (from: Date, now: Date) => (now.getTime() - from.getTime()) / DAY_MS;

export function startFinalComment(rfc: Rfc, outcome: NonNullable<Rfc["proposedOutcome"]>, policy: ProcessPolicy, now: Date): Rfc {
  if (rfc.status !== "in-review") throw new Error(`RFC ${rfc.id} is not in review`);
  if (daysSince(rfc.statusChangedAt, now) < policy.minReviewDays) {
    throw new Error(`RFC ${rfc.id} needs at least ${policy.minReviewDays} days of review first`);
  }
  if (rfc.blockingConcerns.some((c) => !c.resolved)) {
    throw new Error(`RFC ${rfc.id} has unresolved blocking concerns`);
  }
  return { ...rfc, status: "final-comment", proposedOutcome: outcome, statusChangedAt: now };
}

export function reviewTick(rfcs: Rfc[], policy: ProcessPolicy, now: Date): BotAction[] {
  const actions: BotAction[] = [];
  for (const rfc of rfcs) {
    if (rfc.status === "final-comment" && rfc.proposedOutcome) {
      const open = rfc.blockingConcerns.filter((c) => !c.resolved);
      if (open.length > 0) {
        actions.push({ kind: "reopen-review", rfcId: rfc.id, reason: `New blocking concern from ${open[0]!.by}` });
      } else if (daysSince(rfc.statusChangedAt, now) >= policy.finalCommentDays) {
        actions.push({ kind: "close-final-comment", rfcId: rfc.id, outcome: rfc.proposedOutcome });
      }
    } else if (rfc.status === "in-review" && daysSince(rfc.lastActivityAt, now) >= policy.staleAfterDays) {
      actions.push({
        kind: "nudge",
        rfcId: rfc.id,
        who: rfc.deciders,
        message: `"${rfc.title}" has had no activity for ${policy.staleAfterDays} days. Decide, postpone, or ask for specific input.`,
      });
    }
  }
  return actions;
}

// Usage: a scheduled job loads open RFCs from the repository and applies the actions.
const policy: ProcessPolicy = { minReviewDays: 7, finalCommentDays: 5, staleAfterDays: 14 };
const now = new Date("2026-06-15T09:00:00Z");

const brokerRfc: Rfc = {
  id: 42,
  title: "Standardize on one message broker for domain events",
  author: "checkout-team",
  deciders: ["architecture-guild"],
  status: "in-review",
  statusChangedAt: new Date("2026-06-01T09:00:00Z"),
  lastActivityAt: new Date("2026-06-12T16:30:00Z"),
  blockingConcerns: [{ by: "warehouse-team", resolved: true }],
};

const inFinalComment = startFinalComment(brokerRfc, "accepted", policy, new Date("2026-06-09T09:00:00Z"));
for (const action of reviewTick([inFinalComment], policy, now)) {
  console.log(action); // { kind: "close-final-comment", rfcId: 42, outcome: "accepted" }
}
```

कोड तीन प्रक्रिया निर्णयों को encode करता है जो कोड से अधिक मायने रखते हैं: एक न्यूनतम समीक्षा अवधि ताकि अन्य समय क्षेत्रों में और छुट्टी पर गए लोगों को एक उचित मौका मिले, एक नियम कि अनसुलझी अवरोधक चिंताएँ समापन रोकती हैं, और जब एक RFC रुकता है तो नामित निर्णायकों (लेखक नहीं) को एक धक्का, क्योंकि रुके RFCs लगभग हमेशा अधिक टिप्पणियों के बजाय एक निर्णय की प्रतीक्षा कर रहे होते हैं।

## कब उपयोग करें

- एक निर्णय एक से अधिक टीमों को प्रभावित करता है: साझा infrastructure, cross-service अनुबंध, platform विकल्प, संगठन-व्यापी परिपाटियाँ।
- संगठन इतना बड़ा या वितरित है कि सही समीक्षक सभी एक बैठक में नहीं हो सकते, या समय क्षेत्रों में काम करते हैं।
- आप इसका एक खोज योग्य इतिहास चाहते हैं कि महत्वपूर्ण बदलाव क्यों किए गए और कौन से विकल्प अस्वीकार किए गए।
- एक open source project को बाहरी योगदानकर्ताओं के लिए पर्याप्त बदलाव प्रस्तावित करने का एक निष्पक्ष, पारदर्शी तरीका चाहिए।
- आप एक अड़चन architecture review board को एक ऐसी प्रक्रिया से बदलना चाहते हैं जो scale हो।

## कब उपयोग न करें

- निर्णय एक टीम के लिए स्थानीय है और आसानी से पलटा जा सकता है। टीम को तय करने दें; वहाँ एक RFC माँगना केवल उन्हें धीमा करता है।
- प्रश्न को चर्चा से अधिक तेज़ प्रयोग चाहिए। पहले एक [स्पाइक](../स्पाइक/) बनाएँ और अगर अभी भी ज़रूरत हो तो सबूत एक RFC में लाएँ।
- संगठन इतना छोटा है कि हर प्रभावित व्यक्ति पहले से रोज़ बात करता है। एक बातचीत और एक ADR पर्याप्त है।
- संस्कृति असहमति को दंडित करती है। लिखित टिप्पणियाँ या तो मौन होंगी या राजनीतिक, और प्रक्रिया दिखावा बन जाती है।
- एक आपातकाल को अभी कार्रवाई चाहिए। तय करें, कार्य करें, और तर्क पकड़ने के लिए बाद में RFC या ADR लिखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रतिबद्धता से पहले संगठन भर से ज्ञान इकट्ठा करता है | एक कमरे में लिए निर्णय से धीमा |
| अतुल्यकालिक: समय क्षेत्रों और calendars में काम करता है | एक अच्छा RFC लिखने में वास्तविक प्रयास लगता है |
| तर्क और विकल्पों का एक टिकाऊ, खोज योग्य record छोड़ता है | चर्चा में आसान विवरणों पर [बाइकशेडिंग](../बाइकशेडिंग/) को आमंत्रित करता है |
| केवल वरिष्ठ लोगों को नहीं, हर किसी को बदलाव प्रस्तावित करने का एक तरीका देता है | एक स्पष्ट निर्णायक के बिना [डिज़ाइन बाय कमेटी](../डिज़ाइन-बाय-कमेटी/) में फिसल सकता है |
| लिखना कमज़ोर प्रस्तावों को किसी के बनाने से पहले उजागर करता है | समय-सीमाओं के बिना, समीक्षा भटकती है और प्रस्ताव रुकते हैं |

केंद्रीय तनाव समावेश और निर्णायकता के बीच है। आप जितने अधिक लोगों को आमंत्रित करते हैं, उतना अधिक ज्ञान इकट्ठा करते हैं और अभिसरण उतना कठिन होता है। सफल RFC प्रक्रियाएँ इनपुट को निर्णय से अलग करके इसे हल करती हैं: कोई भी टिप्पणी कर सकता है, एक नामित व्यक्ति या समूह तय करता है, और समीक्षा अवधि का एक अंत है। एक निर्णायक के बिना खुलापन पक्षाघात उत्पन्न करता है; खुलेपन के बिना एक निर्णायक बैठक कक्ष को पुन: उत्पन्न करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सीमा परिभाषित करें।** लिखें कि किन निर्णयों को एक RFC चाहिए (उदाहरण के लिए, नए production datastores, सार्वजनिक API बदलाव, एक से अधिक टीमों को प्रभावित करने वाली कोई भी चीज़)। बाकी सब एक टीम निर्णय है।
- **निर्णायक का नाम पहले से दें।** हर RFC बताता है कि कौन तय करेगा। एक सलाह प्रक्रिया के तहत, लेखक हर प्रभावित व्यक्ति से सलाह लेने के बाद तय करता है; Andrew Harmel-Law द्वारा वर्णित दृष्टिकोण इसे ADRs के साथ जोड़ता है।
- **एक template उपयोग करें, और इसे छोटा रखें।** समस्या, प्रस्ताव, विकल्प, जोखिम, rollout। गैर-लक्ष्य स्पष्ट रूप से माँगें; वे दायरे की बहसें रोकते हैं।
- **अवरोधक चिंताओं को सुझावों से अलग करें।** समीक्षकों को एक टिप्पणी को अवरोधक चिह्नित करने दें। केवल अवरोधक चिंताओं को स्वीकृति से पहले सुलझाया जाना चाहिए।
- **समीक्षा को timebox करें।** एक से दो सप्ताह सामान्य है, एक छोटी अंतिम टिप्पणी अवधि के साथ। दोनों स्पष्ट रूप से घोषित करें।
- **संग्रह को खोज योग्य बनाएँ।** RFCs को क्रमांकित करें और उन्हें एक repository या अनुक्रमित स्थान में संग्रहीत करें। पुराने अस्वीकृत RFCs मूल्यवान हैं।
- **निर्णय दर्ज करें।** एक बार स्वीकार होने पर, इसे एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) में सारांशित करें ताकि पूरी चर्चा फिर से पढ़े बिना परिणाम खोजना आसान हो।
- **इसे अभ्यास से जोड़ें।** काम करते कोड पर आधारित प्रस्ताव, अक्सर [आर्किटेक्ट भी इम्प्लीमेंट करता है](../आर्किटेक्ट-भी-इम्प्लीमेंट-करता-है/) शैली के काम से, बेहतर और तेज़ समीक्षाएँ पाते हैं।

## ज्ञात उपयोग

- आईईटीएफ़ RFC 2026 में परिभाषित प्रक्रिया का पालन करते हुए Internet मानकों को RFCs के रूप में प्रकाशित करता है। शृंखला 1969 में Steve Crocker द्वारा RFC 1, “Host Software” के साथ शुरू हुई।
- रस्ट project `rust-lang/rfcs` repository में RFCs के ज़रिए पर्याप्त भाषा और library बदलावों पर निर्णय लेता है, एक अंतिम टिप्पणी अवधि सहित।
- पाइथन Python Enhancement Proposals (PEPs) उपयोग करता है, जिनका PEP 1 में वर्णन है।
- कुबेरनेटीज़ `kubernetes/enhancements` repository में Kubernetes Enhancement Proposals (KEPs) उपयोग करता है।
- ऑक्साइड कंप्यूटर कंपनी अपनी आंतरिक प्रक्रिया को Requests for Discussion के रूप में चलाती है, जिसका RFD 1 में सार्वजनिक रूप से वर्णन है।
- कई कंपनियाँ बड़ा काम शुरू होने से पहले सहकर्मियों द्वारा समीक्षित डिज़ाइन दस्तावेज़ उपयोग करती हैं; Malte Ubl ने Google की प्रथा का वर्णन किया है।

## संबंधित पैटर्न

- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): एक RFC द्वारा पहुँचे निर्णय का संक्षिप्त record; RFCs चर्चा रखते हैं, ADRs परिणाम।
- [आर्किटेक्ट भी इम्प्लीमेंट करता है](../आर्किटेक्ट-भी-इम्प्लीमेंट-करता-है/): प्रस्तावों को वास्तविक कोड पर आधारित करता है, जो RFC गुणवत्ता सुधारता है।
- [कोड रिव्यू](../कोड-रिव्यू/): वही अतुल्यकालिक, लिखित समीक्षा जो प्रस्तावों के बजाय कोड पर लागू होती है।
- [इनर सोर्स](../इनर-सोर्स/): टीमों में खुला सहयोग, अक्सर बड़े योगदानों के लिए RFCs उपयोग करते हुए।
- [कम्युनिटी ऑफ़ प्रैक्टिस](../कम्युनिटी-ऑफ़-प्रैक्टिस/): साझा चिंताओं पर RFCs की समीक्षा के लिए एक स्वाभाविक मंच।
- [डिज़ाइन बाय कमेटी](../डिज़ाइन-बाय-कमेटी/): वह anti-pattern जिसका एक RFC प्रक्रिया एक स्पष्ट निर्णायक के बिना जोखिम उठाती है।
- [बाइकशेडिंग](../बाइकशेडिंग/): तुच्छ विवरणों पर अनुपातहीन ध्यान, खुली समीक्षा में एक सामान्य ख़तरा।
- [एनालिसिस पैरालिसिस](../एनालिसिस-पैरालिसिस/): क्या होता है जब समीक्षा अवधियाँ कभी समाप्त नहीं होतीं।

## संदर्भ और आगे पढ़ने के लिए

- Scott Bradner, RFC 2026, “The Internet Standards Process -- Revision 3”, IETF, 1996। <https://www.rfc-editor.org/rfc/rfc2026>
- Steve Crocker, RFC 1, “Host Software”, 1969। <https://www.rfc-editor.org/rfc/rfc1>
- Pete Resnick, RFC 7282, “On Consensus and Humming in the IETF”, 2014। <https://www.rfc-editor.org/rfc/rfc7282>
- Oxide Computer Company, “RFD 1: Requests for Discussion”। <https://rfd.shared.oxide.computer/rfd/0001>
- The Rust RFC Book और repository। <https://rust-lang.github.io/rfcs/>
- Python Software Foundation, “PEP 1: PEP Purpose and Guidelines”। <https://peps.python.org/pep-0001/>
- Kubernetes Enhancement Proposals repository। <https://github.com/kubernetes/enhancements>
- Malte Ubl, “Design Docs at Google”, Industrial Empathy, 2020। <https://www.industrialempathy.com/posts/design-docs-at-google/>
- Gergely Orosz, “Scaling Engineering Teams via RFCs: Writing Things Down”, The Pragmatic Engineer। <https://blog.pragmaticengineer.com/scaling-engineering-teams-via-writing-things-down-rfcs/>
- Andrew Harmel-Law, “Scaling the Practice of Architecture, Conversationally”, martinfowler.com, 2021। <https://martinfowler.com/articles/scaling-architecture-conversationally.html>
