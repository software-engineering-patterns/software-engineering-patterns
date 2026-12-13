---
title: डेवलपर एक्सपीरियंस सर्वे
slug: डेवलपर-एक्सपीरियंस-सर्वे
category: organizational
kind: pattern
summary: engineers से, नियमित रूप से और गोपनीय रूप से, पूछें कि उनके उपकरण, प्रक्रियाएँ, और परिवेश उनके काम में कैसे मदद या बाधा डालते हैं, और सुधार चुनने और सत्यापित करने के लिए उत्तरों को सिस्टम data के साथ उपयोग करें।
aliases:
  - डेवलपर अनुभव सर्वेक्षण
  - डेवएक्स सर्वेक्षण
  - डेवलपर संतुष्टि सर्वेक्षण
  - इंजीनियरिंग संतुष्टि सर्वेक्षण
  - Developer Experience Survey
  - DevEx survey
  - Developer satisfaction survey
  - Engineering satisfaction survey
tags:
  - developer-productivity
  - measurement
  - feedback
  - platform-engineering
related:
  - डॉगफ़ूडिंग
  - प्लेटफ़ॉर्म-टीम
  - गोल्डन-पाथ
  - रेट्रोस्पेक्टिव
  - टिकाऊ-गति
  - एनेबलिंग-टीम
  - कम्युनिटी-ऑफ़-प्रैक्टिस
  - सर्विस-लेवल-ऑब्जेक्टिव
---
# डेवलपर एक्सपीरियंस सर्वे

## सारांश

एक developer experience survey engineers से, एक नियमित समय-सारणी पर और प्रश्नों के एक स्थिर समूह के साथ, पूछता है कि उनका काम कैसा लगता है: उनके प्रतिक्रिया loops कितने तेज़ हैं, उनके उपकरण कितना घर्षण जोड़ते हैं, उन्हें कितनी बार निर्बाध समय मिलता है, और वे कितने संतुष्ट हैं। परिणाम टीम और क्षेत्र द्वारा एकत्रित किए जाते हैं, समय के साथ तुलना किए जाते हैं, और build times जैसे सिस्टम data के साथ पढ़े जाते हैं। मुद्दा यह तय करना है कि आगे क्या ठीक करना है और यह जाँचना कि पिछले सुधार ने काम किया या नहीं।

## अन्य नाम

डेवएक्स सर्वेक्षण (DevEx survey), डेवलपर संतुष्टि सर्वेक्षण (developer satisfaction survey), इंजीनियरिंग संतुष्टि सर्वेक्षण (engineering satisfaction survey)। कुछ कंपनियाँ अपने को एक आंतरिक brand नाम देती हैं; प्रारूप वही है।

## उद्देश्य

[developer productivity](https://en.wikipedia.org/wiki/Developer_productivity) के उन हिस्सों को मापें जिन्हें केवल developers रिपोर्ट कर सकते हैं (घर्षण, बाधाएँ, आत्मविश्वास, संतुष्टि) ताकि tooling और प्रक्रिया में निवेश वहाँ जाए जहाँ यह सबसे अधिक दर्द हटाता है, और ताकि आप बता सकें कि इसने ऐसा किया या नहीं।

## समस्या

400 लोगों के एक engineering संगठन की कल्पना करें जिसमें CI (continuous integration), स्थानीय विकास परिवेशों, और deployment tooling के लिए ज़िम्मेदार एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) है। नेतृत्व platform टीम से एक उचित प्रश्न पूछता है: “हमें अगली तिमाही कहाँ निवेश करना चाहिए, और हम कैसे जानेंगे कि इसने मदद की?”

platform टीम के पास dashboards हैं। माध्यिका CI अवधि ग्यारह मिनट है। deployment आवृत्ति स्वस्थ है। pull requests लगभग एक दिन में merge होते हैं। इन संख्याओं से, चीज़ें ठीक दिखती हैं, और टीम तिमाही को एक ऐसे migration पर बिताने के लिए ललचाती है जो उसे रोचक लगता है।

लेकिन संख्याएँ वह चूकती हैं जिसकी engineers वास्तव में गलियारे की बातचीत में शिकायत करते हैं: स्थानीय परिवेश को सेट करने में आधा दिन लगता है और हर dependency अद्यतन के बाद टूटता है; अस्थिर end-to-end परीक्षण reruns मजबूर करते हैं, इसलिए *अनुभव किया* CI समय चालीस मिनट के निकट है; आंतरिक सर्विसों के लिए दस्तावेज़ीकरण बिखरा है; और mobile टीमें एक अकेले अतिभारित समीक्षक से code review के लिए दो दिन प्रतीक्षा करती हैं। इसमें से कुछ telemetry के लिए अदृश्य है क्योंकि यह laptops पर या लोगों के दिमाग़ों में होता है। कुछ दृश्यमान है लेकिन औसतों में डूबा है। और गलियारे की सबसे ऊँची आवाज़ें एक प्रतिनिधि नमूना नहीं: वे वे हैं जो संयोग से platform टीम के पास बैठते हैं।

आपको हर किसी से सुनने का एक तरीका चाहिए, सुसंगत रूप से, एक ऐसे रूप में जिसकी आप टीमों में और समय के साथ तुलना कर सकें, इसे एक प्रदर्शन समीक्षा में बदले बिना।

## संदर्भ और प्रभावी कारक

- **गतिविधि metrics इकट्ठा करना आसान और ग़लत पढ़ना आसान है।** commits, pull requests, और कोड की पंक्तियाँ इस बारे में थोड़ा कहती हैं कि लोग अच्छा काम कर सकते हैं या नहीं, और वे खेल को आमंत्रित करती हैं, जैसा [Goodhart's law](https://en.wikipedia.org/wiki/Goodhart%27s_law) भविष्यवाणी करता है।
- **कुछ घर्षण केवल इसे महसूस करने वाले व्यक्ति को दृश्यमान है।** संज्ञानात्मक भार, बाधाएँ, और भ्रमित करने वाला दस्तावेज़ीकरण सिस्टम logs में कोई निशान नहीं छोड़ते।
- **धारणा और सिस्टम data असहमत होते हैं, और दोनों सूचनात्मक हैं।** एक तेज़ build जिस पर engineers अविश्वास करते हैं अभी भी एक समस्या है।
- **ईमानदार उत्तरों को सुरक्षा चाहिए।** लोग एक बुरे manager या एक नफ़रत वाले आदेश की रिपोर्ट नहीं करेंगे अगर वे पहचाने जाने से डरते हैं।
- **सर्वेक्षण थकान वास्तविक है।** लंबे या बार-बार के surveys कम प्रतिक्रिया दरें और लापरवाह उत्तर पाते हैं।
- **पूछना एक दायित्व बनाता है।** एक survey जिसके परिणाम ग़ायब हो जाते हैं लोगों को सिखाता है कि उत्तर देना व्यर्थ है, और अगली प्रतिक्रिया दर यह दिखाती है।

## समाधान

प्रश्नों के एक स्थिर मूल के साथ एक छोटा, आवर्ती, गोपनीय survey चलाएँ, इसका टीम और developer workflow के क्षेत्र द्वारा विश्लेषण करें, और जो यह प्रकट करता है उस पर कार्य करके सार्वजनिक रूप से loop बंद करें।

Forsgren और सहयोगियों का SPACE framework (Satisfaction and well-being, Performance, Activity, Communication and collaboration, Efficiency and flow) तर्क देता है कि उत्पादकता को एक metric से नहीं पकड़ा जा सकता और इसे कई आयामों में मापा जाना चाहिए, लोगों से धारणात्मक data को उपकरणों से सिस्टम data के साथ मिलाते हुए। Noda, Storey, Forsgren, और Greiler का बाद का DevEx framework survey के focus को तीन आयामों तक संकीर्ण करता है जिन्हें developers सीधे अनुभव करते हैं: **प्रतिक्रिया loops** (आप कितनी जल्दी सीखते हैं कि कुछ काम करता है या नहीं), **संज्ञानात्मक भार** (चीज़ें करने के लिए आपको अपने दिमाग़ में कितना रखना होगा), और **प्रवाह स्थिति** (आप कितनी बार बिना बाधा के काम कर सकते हैं)।

प्रतिभागी हैं:

- **Survey स्वामी**: आमतौर पर एक platform, developer productivity, या [एनेबलिंग टीम](../एनेबलिंग-टीम/), engineering नेतृत्व में एक प्रायोजक के साथ।
- **उपकरण**: 15 से 30 प्रश्न, ज़्यादातर एक [Likert scale](https://en.wikipedia.org/wiki/Likert_scale) पर, हर एक एक आयाम और एक workflow क्षेत्र (build, test, review, deploy, docs, on-call) से map, साथ ही एक या दो खुले-text प्रश्न। मूल प्रश्न निश्चित रहते हैं ताकि रुझान सार्थक हों।
- **उत्तरदाता**: सभी engineers, एक पूर्वानुमेय लय पर आमंत्रित, आमतौर पर त्रैमासिक या वर्ष में दो बार।
- **गोपनीयता परत**: एकत्रीकरण के लिए टीम सदस्यता इकट्ठा करती है लेकिन कभी एक न्यूनतम आकार से नीचे के समूहों की रिपोर्ट नहीं करती, [k-anonymity](https://en.wikipedia.org/wiki/K-anonymity) से संबंधित एक विचार।
- **विश्लेषण**: प्रति प्रश्न, प्रति टीम, और प्रति क्षेत्र अनुकूलता अंक, पिछले दौर से तुलना किए गए और सिस्टम metrics (CI अवधि, अस्थिर परीक्षण दर, समीक्षा विलंब) के साथ जोड़े गए।
- **कार्रवाई loop**: प्रकाशित परिणाम, कुछ प्रतिबद्ध सुधार, और यह जाँचने के लिए अगले दौर में एक अनुवर्ती कि अंक हिले या नहीं।

survey एक नैदानिक है, एक scoreboard नहीं। यह आपको बताता है कि कहाँ देखना है, और अनुवर्ती काम (साक्षात्कार, telemetry, प्रश्नगत उपकरणों का [डॉगफ़ूडिंग](../डॉगफ़ूडिंग/)) आपको बताता है कि क्या बदलना है।

## संरचना

```mermaid
flowchart LR
    Design["Stable question set\nmapped to dimensions and areas"] --> Run["Run survey\n(quarterly, confidential)"]
    Run --> Agg["Aggregate by team and area\n(suppress small groups)"]
    Telemetry["System data:\nCI time, flaky tests, review latency"] --> Agg
    Agg --> Pick["Pick top 2 or 3 friction points"]
    Pick --> Act["Improve tooling or process"]
    Act --> Share["Publish results and commitments"]
    Share --> Run
```

loop एक स्थिर उपकरण से शुरू होता है ताकि हर दौर पिछले से तुलनीय हो। प्रतिक्रियाएँ एक ऐसे स्तर पर एकत्रित होती हैं जहाँ किसी की पहचान नहीं हो सकती, फिर उन्हीं क्षेत्रों के लिए telemetry के साथ जोड़ी जाती हैं। स्वामी काम करने के लिए कुछ घर्षण बिंदु चुनता है, सार्वजनिक रूप से ऐसा कहता है, और अगले दौर में जाँचता है कि उन अंकों में सुधार हुआ या नहीं। चक्र पैटर्न है; एक एकबारगी survey बस एक मतदान है।

## उदाहरण

नीचे का TypeScript एक survey दौर को model करता है: DevEx आयामों और workflow क्षेत्रों से map प्रश्न, गोपनीय प्रतिक्रियाएँ, छोटे-समूह दमन के साथ प्रति-टीम एकत्रीकरण, दौर-दर-दौर तुलना, और घर्षण बिंदुओं की एक रैंक सूची जो survey अनुकूलता को telemetry के साथ जोड़ती है।

```typescript
type Dimension = "feedback-loops" | "cognitive-load" | "flow-state" | "satisfaction";
type Area = "local-dev" | "ci" | "code-review" | "deploy" | "docs" | "on-call";
type Likert = 1 | 2 | 3 | 4 | 5;

interface Question {
  id: string;
  text: string;
  dimension: Dimension;
  area: Area;
}

interface Response {
  respondentTeam: string; // no individual identifier is stored
  answers: Record<string, Likert | undefined>; // undefined means skipped
}

interface AreaTelemetry {
  area: Area;
  metric: string;
  value: number;
  unit: string;
}

interface Score {
  favorable: number; // share of 4s and 5s, 0..1
  responses: number;
}

const MIN_GROUP_SIZE = 5;

function score(values: readonly Likert[]): Score {
  const favorable = values.filter((v) => v >= 4).length;
  return { favorable: values.length ? favorable / values.length : 0, responses: values.length };
}

export class SurveyRound {
  constructor(
    public readonly id: string,
    private readonly questions: readonly Question[],
    private readonly responses: readonly Response[],
  ) {}

  private answersFor(questionId: string, team?: string): Likert[] {
    return this.responses
      .filter((r) => team === undefined || r.respondentTeam === team)
      .map((r) => r.answers[questionId])
      .filter((a): a is Likert => a !== undefined);
  }

  byQuestion(): Map<string, Score> {
    return new Map(this.questions.map((q) => [q.id, score(this.answersFor(q.id))]));
  }

  // Teams below the minimum size are reported as suppressed, never as numbers.
  byTeam(questionId: string): Map<string, Score | "suppressed"> {
    const teams = new Set(this.responses.map((r) => r.respondentTeam));
    const result = new Map<string, Score | "suppressed">();
    for (const team of teams) {
      const values = this.answersFor(questionId, team);
      result.set(team, values.length < MIN_GROUP_SIZE ? "suppressed" : score(values));
    }
    return result;
  }

  frictionRanking(previous: SurveyRound | undefined, telemetry: readonly AreaTelemetry[]) {
    const now = this.byQuestion();
    const before = previous?.byQuestion();
    return this.questions
      .map((q) => {
        const current = now.get(q.id)!;
        const prior = before?.get(q.id);
        return {
          question: q.text,
          area: q.area,
          dimension: q.dimension,
          favorable: Math.round(current.favorable * 100),
          change: prior ? Math.round((current.favorable - prior.favorable) * 100) : undefined,
          telemetry: telemetry.filter((t) => t.area === q.area).map((t) => `${t.metric}: ${t.value} ${t.unit}`),
        };
      })
      .sort((a, b) => a.favorable - b.favorable);
  }
}
```

यहाँ platform टीम अस्थिर परीक्षणों पर तिमाही बिताने के बाद, तीसरी तिमाही के बगल में चौथी तिमाही के परिणाम पढ़ रही है।

```typescript
const questions: Question[] = [
  { id: "ci-trust", text: "I trust CI results without rerunning them", dimension: "feedback-loops", area: "ci" },
  { id: "local-setup", text: "I can get a working local environment quickly", dimension: "feedback-loops", area: "local-dev" },
  { id: "docs-find", text: "I can find documentation for services I depend on", dimension: "cognitive-load", area: "docs" },
  { id: "focus", text: "I regularly get two or more hours of uninterrupted focus time", dimension: "flow-state", area: "on-call" },
];

declare function loadResponses(roundId: string): Promise<Response[]>;
declare function loadTelemetry(): Promise<AreaTelemetry[]>;

const [q3Responses, q4Responses, telemetry] = await Promise.all([
  loadResponses("2026-Q3"),
  loadResponses("2026-Q4"),
  loadTelemetry(), // for example: { area: "ci", metric: "flaky rerun rate", value: 4, unit: "%" }
]);

const q3 = new SurveyRound("2026-Q3", questions, q3Responses);
const q4 = new SurveyRound("2026-Q4", questions, q4Responses);

for (const item of q4.frictionRanking(q3, telemetry)) {
  const delta = item.change === undefined ? "new" : `${item.change >= 0 ? "+" : ""}${item.change} pts`;
  console.log(`${item.favorable}% favorable (${delta}) ${item.question} [${item.telemetry.join("; ")}]`);
}

for (const [team, s] of q4.byTeam("focus")) {
  console.log(team, s === "suppressed" ? "too few responses to report" : `${Math.round(s.favorable * 100)}%`);
}
```

तीन डिज़ाइन विकल्प कोड से अधिक मायने रखते हैं। प्रतिक्रियाएँ एक टीम रखती हैं, एक व्यक्ति नहीं, और छोटी टीमें दबाई जाती हैं, इसलिए एक तीन-व्यक्ति टीम का manager यह पता नहीं लगा सकता कि किसने क्या उत्तर दिया। हर प्रश्न एक क्षेत्र से बँधा है ताकि survey अंक workflow के उसी हिस्से के लिए telemetry के बगल में पहुँचें, जो वह जगह है जहाँ रोचक असहमतियाँ दिखती हैं। और ranking पिछले दौर से बदलाव रिपोर्ट करती है, क्योंकि survey का काम आपको यह बताना है कि अस्थिर-परीक्षण काम ने वास्तव में “मैं CI परिणामों पर भरोसा करता हूँ” को हिलाया या नहीं, न कि एक अकेला grade उत्पन्न करना।

## कब उपयोग करें

- आपके पास एक platform, tooling, या developer productivity प्रयास है, या आप इसे वित्तपोषित करने वाले हैं, और इसकी प्राथमिकताएँ चुनने और उचित ठहराने की ज़रूरत है।
- सिस्टम metrics स्वस्थ दिखते हैं लेकिन engineers घर्षण रिपोर्ट करते हैं, या आपको संदेह है कि पूछे जाने पर करेंगे।
- संगठन इतना बड़ा है (दर्जनों engineers या अधिक) कि गलियारे की बातचीत अब हर किसी तक नहीं पहुँचती।
- आप जाँचना चाहते हैं कि एक सुधार, जैसे एक नया [गोल्डन पाथ](../गोल्डन-पाथ/) या एक तेज़ build, ने वास्तव में बदला कि काम कैसा लगता है।
- आप [टिकाऊ गति](../टिकाऊ-गति/) के साथ समस्याओं की शुरुआती चेतावनी चाहते हैं, जैसे बढ़ती बाधाएँ या गिरती संतुष्टि।

## कब उपयोग न करें

- एक इतनी छोटी टीम में कि एक [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/) या एक सीधी बातचीत हर किसी को कवर करती है; एक औपचारिक survey overhead जोड़ता है और उत्तरों को गोपनीय नहीं रख सकता।
- जब किसी के पास परिणामों पर कार्य करने की क्षमता या अधिकार नहीं। एक survey चलाना जिसे आप अनदेखा करेंगे न पूछने से अधिक भरोसे को नुक़सान पहुँचाता है।
- एक व्यक्तिगत प्रदर्शन माप के रूप में, या टीमों को एक-दूसरे के विरुद्ध रैंक करने के लिए। लोग रणनीतिक रूप से उत्तर देंगे, और data ईमानदार होना बंद हो जाएगा।
- सिस्टम metrics के प्रतिस्थापन के रूप में। विश्वसनीयता और latency लक्ष्य एक [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) में आते हैं; survey telemetry का पूरक है, इसे प्रतिस्थापित नहीं करता।
- जब आपको एक विशिष्ट प्रश्न का तेज़ उत्तर चाहिए। इसके बजाय मुट्ठी भर engineers का साक्षात्कार लें या किसी को उपकरण उपयोग करते देखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| घर्षण पकड़ता है जिसे telemetry नहीं देख सकती | स्व-रिपोर्ट data [response bias](https://en.wikipedia.org/wiki/Response_bias) और मूड के अधीन है |
| हर engineer तक पहुँचता है, केवल सबसे ऊँची आवाज़ों तक नहीं | हर किसी का समय खर्च करता है और survey थकान का जोखिम |
| समय के साथ एक तुलनीय रुझान देता है | रुझानों को एक स्थिर उपकरण चाहिए, जो प्रश्न बदलने को सीमित करता है |
| tooling निवेश को प्राथमिकता देने और उचित ठहराने में मदद करता है | टीमों या managers के लिए एक scoreboard के रूप में आसानी से दुरुपयोग |
| संकेत देता है कि नेतृत्व परवाह करता है कि काम कैसा लगता है | बिना कार्रवाई के परिणाम भरोसा और भविष्य की प्रतिक्रिया दरें क्षरित करते हैं |

केंद्रीय तनाव माप और भरोसे के बीच है। परिणामों का जितना अधिक न्याय करने के लिए उपयोग होता है (टीमें, managers, स्वयं platform टीम), उत्तर उतने कम ईमानदार होते हैं। जितना अधिक वे संरक्षित हैं (एकत्रीकरण, दमन, कोई rankings नहीं), data उतना कम बारीक है। इसे भरोसे के पक्ष में हल करें: उस स्तर पर रिपोर्ट करें जहाँ कार्रवाई होती है (workflow का एक क्षेत्र, टीमों का एक समूह), कभी व्यक्तिगत स्तर पर नहीं, और survey की विश्वसनीयता तुलनाओं के बजाय दृश्यमान सुधारों पर खर्च करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इसे छोटा रखें।** अधिकतम दस से पंद्रह मिनट। आप जो हर प्रश्न जोड़ते हैं वह पूर्णता और उत्तर गुणवत्ता घटाता है।
- **प्रश्नों का एक मूल समूह जमा दें।** वर्तमान विषयों के लिए प्रति दौर कुछ वैकल्पिक प्रश्न घुमाएँ, लेकिन कम से कम एक वर्ष के लिए मूल को स्थिर रखें।
- **अनुभव के बारे में पूछें, लोगों की राय के बारे में नहीं।** “मैं उन सर्विसों के लिए दस्तावेज़ीकरण खोज सकता हूँ जिन पर मैं निर्भर हूँ” कार्रवाई योग्य है; “platform टीम सहायक है” राजनीति को आमंत्रित करता है।
- **कुछ सप्ताहों के भीतर परिणाम प्रकाशित करें**, उन दो या तीन चीज़ों के साथ जिन पर आप काम करेंगे और हर एक के लिए एक स्वामी।
- **अंकों को telemetry और साक्षात्कारों के साथ जोड़ें।** जब survey कहता है CI अविश्वसनीय है और dashboard कहता है CI ठीक है, अंतर ही निष्कर्ष है।
- **प्रतिक्रिया दर पर नज़र रखें।** एक गिरती दर अपने आप में एक परिणाम है, आमतौर पर इसका मतलब है कि लोग अब विश्वास नहीं करते कि उत्तर बदलाव की ओर ले जाते हैं।
- **[Hawthorne effect](https://en.wikipedia.org/wiki/Hawthorne_effect) और मौसमीपन का ध्यान रखें।** पुनर्गठनों के बाद और crunch अवधियों के दौरान अंक गिरते हैं; समान की समान से तुलना करें।
- **गहराई में जाने के लिए समुदायों का उपयोग करें।** परीक्षण या frontend काम के लिए एक [कम्युनिटी ऑफ़ प्रैक्टिस](../कम्युनिटी-ऑफ़-प्रैक्टिस/) यह खोजने के लिए एक अच्छी जगह है कि एक अंक कम क्यों है।

## ज्ञात उपयोग

- गूगल ने *IEEE Software* में अपने “Developer Productivity for Humans” column में एक आवर्ती engineering संतुष्टि survey चलाने और इसे logs-आधारित metrics के साथ जोड़ने का वर्णन किया है।
- डोरा (DevOps Research and Assessment) कार्यक्रम ने 2014 से बड़े वार्षिक surveys चलाए हैं, State of DevOps reports के रूप में प्रकाशित, और *Accelerate* के पीछे का अनुसंधान survey-आधारित है।
- स्पेस और DevEx frameworks Microsoft, GitHub, और University of Victoria सहित अन्य के शोधकर्ताओं द्वारा विकसित किए गए, और दोनों survey data को एक मुख्य इनपुट के रूप में अनुशंसित करते हैं।
- आंतरिक developer platforms चलाने वाली कई कंपनियाँ platform roadmaps के मुख्य इनपुट के रूप में त्रैमासिक developer surveys प्रकाशित करती हैं।

## संबंधित पैटर्न

- [डॉगफ़ूडिंग](../डॉगफ़ूडिंग/): निर्माता अनुभव को प्रत्यक्ष महसूस करते हैं; survey इसे बाकी सबसे सुनता है।
- [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/): survey परिणामों का सबसे सामान्य स्वामी और उपभोक्ता।
- [गोल्डन पाथ](../गोल्डन-पाथ/): survey निष्कर्षों की एक बार-बार की प्रतिक्रिया, और इसका अपनाना अगले दौर में दिखना चाहिए।
- [रेट्रोस्पेक्टिव](../रेट्रोस्पेक्टिव/): टीम-स्तरीय, बातचीत वाली प्रतिक्रिया; survey संगठन-स्तरीय, मात्रात्मक समकक्ष है।
- [टिकाऊ गति](../टिकाऊ-गति/): जब गति अस्थायी होती है तब प्रवाह और संतुष्टि अंक शुरुआती चेतावनियाँ हैं।
- [एनेबलिंग टीम](../एनेबलिंग-टीम/): उन निष्कर्षों पर कार्य करने का एक अच्छा वाहन जिन्हें tooling के बजाय coaching चाहिए।
- [कम्युनिटी ऑफ़ प्रैक्टिस](../कम्युनिटी-ऑफ़-प्रैक्टिस/): एक विशिष्ट शिल्प में कम अंकों की जाँच और सुधार की एक जगह।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): सिस्टम-स्तरीय लक्ष्य जो धारणात्मक survey data के पूरक हैं।

## संदर्भ और आगे पढ़ने के लिए

- Nicole Forsgren, Margaret-Anne Storey, Chandra Maddila, Thomas Zimmermann, Brian Houck, और Jenna Butler, “The SPACE of Developer Productivity: There's more to it than you think”, *ACM Queue*, खंड 19, अंक 1, 2021। <https://doi.org/10.1145/3454122.3454124>
- Abi Noda, Margaret-Anne Storey, Nicole Forsgren, और Michaela Greiler, “DevEx: What Actually Drives Productivity”, *ACM Queue*, 2023। <https://doi.org/10.1145/3595878>
- Michaela Greiler, Margaret-Anne Storey, और Abi Noda, “An Actionable Framework for Understanding and Improving Developer Experience”, *IEEE Transactions on Software Engineering*, 2022।
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018। <https://itrevolution.com/product/accelerate/>
- DORA, अनुसंधान कार्यक्रम और State of DevOps reports। <https://dora.dev/research/>
- Ciera Jaspan और Collin Green, “Developer Productivity for Humans” column, *IEEE Software*, 2022 से आगे।
- Tim Cochran, “Maximizing Developer Effectiveness”, martinfowler.com, 2021। <https://martinfowler.com/articles/developer-effectiveness.html>
- Robert M. Groves, Floyd J. Fowler Jr., Mick P. Couper, James M. Lepkowski, Eleanor Singer, और Roger Tourangeau, *Survey Methodology*, दूसरा संस्करण, Wiley, 2009।
- Wikipedia, “Developer experience”। <https://en.wikipedia.org/wiki/Developer_experience>
