---
title: LLM-ऐज़-ए-जज
slug: llm-ऐज़-ए-जज
category: ai-and-ml
kind: pattern
summary: एक AI सिस्टम के outputs को grade करने या तुलना करने के लिए एक rubric द्वारा निर्देशित एक language model उपयोग करें ताकि आप उस पैमाने पर गुणवत्ता का मूल्यांकन कर सकें जहाँ मानव समीक्षा नहीं पहुँच सकती।
aliases:
  - न्यायाधीश के रूप में एलएलएम
  - मॉडल-ग्रेडेड मूल्यांकन
  - एआई न्यायाधीश
  - एलएलएम मूल्यांकक
  - LLM-as-a-Judge
  - Model-Graded Evaluation
  - AI Judge
  - LLM Evaluator
tags:
  - llm
  - evaluation
  - testing
  - quality
related:
  - इवैल्यूएटर-ऑप्टिमाइज़र
  - ह्यूमन-इन-द-लूप
  - गार्डरेल
  - निरंतर-मॉडल-मूल्यांकन
  - स्ट्रक्चर्ड-आउटपुट
  - चेन-ऑफ़-थॉट-प्रॉम्प्टिंग
  - a-b-टेस्टिंग
  - रिफ़्लेक्शन-एजेंट
---
# LLM-ऐज़-ए-जज

## सारांश

LLM-as-a-Judge एक [large language model](https://en.wikipedia.org/wiki/Large_language_model) (LLM) का उपयोग दूसरे model, या उसी के output का एक लिखित rubric के विरुद्ध मूल्यांकन करने के लिए करता है। judge एक अकेले उत्तर को अंक देता है, दो में से बेहतर चुनता है, या स्रोतों के प्रति निष्ठा जैसी एक विशिष्ट विशेषता जाँचता है। एक बार जब आपने दिखा दिया कि यह मानव raters से पर्याप्त बार सहमत होता है, तो यह आपको API calls की लागत पर प्रति घंटे हज़ारों outputs का मूल्यांकन करने देता है।

## अन्य नाम

मॉडल-ग्रेडेड मूल्यांकन (Model-Graded Evaluation), एआई न्यायाधीश (AI Judge), एलएलएम मूल्यांकक (LLM Evaluator)। जब कई judge models vote करते हैं, तो परिणाम को कभी-कभी jury या panel कहा जाता है।

## उद्देश्य

खुले-अंत वाले model output के लिए तेज़, सस्ते, दोहराने योग्य गुणवत्ता माप प्रदान करें, जहाँ सटीक-मिलान परीक्षण काम नहीं करते और मानव समीक्षा हर बदलाव पर चलाने के लिए बहुत धीमी या महँगी है।

## समस्या

आपकी टीम एक support सहायक बनाए रखती है जो agents के लिए ग्राहक tickets का सारांश देता है। आप एक सस्ते model पर जाना चाहते हैं, और आपने prompt फिर से लिखा है। गुणवत्ता बढ़ी या घटी?

unit परीक्षण आपको नहीं बता सकते। कोई एक सही सारांश नहीं, इसलिए आप strings की तुलना नहीं कर सकते। [machine translation evaluation](https://en.wikipedia.org/wiki/Evaluation_of_machine_translation) से शास्त्रीय अतिव्यापन metrics, जैसे BLEU (Bilingual Evaluation Understudy) और ROUGE (Recall-Oriented Understudy for Gisting Evaluation), एक reference के साथ शब्द अतिव्यापन को पुरस्कृत करते हैं, जो इस बात से ख़राब सहसंबंधित है कि एक सारांश उपयोगी है या नहीं। मानव समीक्षा काम करती है: दो support प्रमुखों ने पिछली तिमाही 150 सारांशों को rate करने में एक दिन बिताया। लेकिन आप prompt साप्ताहिक बदलते हैं, और प्रति बदलाव वरिष्ठ समय का एक दिन टिकाऊ नहीं। इसलिए व्यवहार में, बदलाव अनुमान पर ship होते हैं: कोई दस outputs पढ़ता है, वे ठीक दिखते हैं, और regression एक महीने बाद agent शिकायतों में दिखता है।

आपको एक evaluator चाहिए जो उपयोगिता का न्याय करने के लिए भाषा को पर्याप्त अच्छी तरह समझे, स्पष्ट मानदंडों का पालन करे, मिनटों में चले, और दिनों के बजाय डॉलर खर्च करे।

## संदर्भ और प्रभावी कारक

- **खुले-अंत वाले outputs का कोई एक सही उत्तर नहीं।** गुणवत्ता सटीकता, पूर्णता, लहजे, और उपयोगिता के बारे में एक निर्णय है।
- **मानव निर्णय स्वर्ण मानक और अड़चन है।** यह धीमा, महँगा, raters के बीच असंगत, और हर commit पर दोहराना कठिन है।
- **मज़बूत models उचित रूप से अच्छा न्याय करते हैं।** Zheng और सहयोगियों (2023) ने पाया कि मज़बूत LLM judges उनके benchmark पर मानव प्राथमिकताओं से लगभग उतनी ही बार सहमत हुए जितनी बार मनुष्य एक-दूसरे से सहमत हुए।
- **judges के पक्षपात हैं।** वे पहले दिखाए उत्तर (स्थिति पक्षपात), लंबे उत्तरों (शब्दाडंबर पक्षपात), और कभी-कभी अपने outputs (आत्म-प्राथमिकता) का पक्ष लेते हैं।
- **अंक भटकते हैं।** एक judge model upgrade या एक prompt बदलाव हर अंक को खिसका सकता है, पिछले महीने से तुलनाओं को अमान्य करते हुए।
- **लागत अभी भी मायने रखती है।** न्याय मनुष्यों से सस्ता है, लेकिन हर production अनुरोध पर एक मज़बूत judge उस सिस्टम से अधिक खर्च कर सकता है जिसका यह न्याय करता है।

## समाधान

“अच्छे” का क्या मतलब है इसे एक स्पष्ट rubric के रूप में लिखें, इसे input और मूल्यांकन किए जाने वाले output के साथ एक सक्षम model को दें, और एक छोटे औचित्य के साथ एक संरचित निर्णय माँगें। फिर इस पर भरोसा करने से पहले judge को मानव labels के विरुद्ध सत्यापित करें, और जाँचते रहें।

तीन मुख्य मोड हैं:

- **बिंदुवार grading**: एक output को एक पैमाने पर या प्रति मानदंड पास/विफल अंक दें। सरल, और समय के साथ ट्रैक करना आसान, लेकिन निरपेक्ष पैमाने भटकते हैं।
- **युग्मवार तुलना**: दो outputs दिखाएँ और पूछें कि कौन बेहतर है। दो prompts या models की तुलना के लिए अधिक विश्वसनीय, और Chatbot Arena शैली rankings का आधार।
- **reference-निर्देशित grading**: एक ज्ञात-अच्छा उत्तर या स्रोत दस्तावेज़ प्रदान करें और पूछें कि output उनसे सहमत है या नहीं। तथ्यात्मक कार्यों के लिए और यह जाँचने के लिए सबसे अच्छा कि एक [रिट्रीवल-ऑगमेंटेड जनरेशन](../रिट्रीवल-ऑगमेंटेड-जनरेशन/) उत्तर अपने स्रोतों के प्रति निष्ठावान रहता है।

प्रतिभागी हैं:

- **परीक्षणाधीन सिस्टम**: outputs उत्पन्न करने वाला model, prompt, या pipeline।
- **मूल्यांकन समूह**: प्रतिनिधि inputs, आदर्श रूप से production traffic से लिए गए, जानबूझकर जोड़े किनारे के मामलों के साथ।
- **Rubric**: अस्पष्ट (“मददगार है”) के बजाय विशिष्ट, अवलोकनीय मानदंड (“order number का उल्लेख करता है”, “ग्राहक के अनुरोधित परिणाम को बताता है”)।
- **Judge**: rubric के साथ prompted एक model जो एक [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/) निर्णय लौटाता है।
- **Calibration समूह**: लोगों द्वारा labeled कुछ सौ उदाहरण, यह मापने के लिए उपयोग किए जाते हैं कि judge उनसे कितनी अच्छी तरह सहमत है।
- **Aggregator**: अलग-अलग निर्णयों को अनिश्चितता के साथ एक metric में बदलता है: जीत दर, पास दर, विश्वास अंतराल।

## संरचना

```mermaid
flowchart TD
    E[Evaluation set] --> A[System A output]
    E --> B[System B output]
    A --> J1[Judge: A first, B second]
    B --> J1
    A --> J2[Judge: B first, A second]
    B --> J2
    R[Rubric] --> J1
    R --> J2
    J1 --> C{Verdicts agree?}
    J2 --> C
    C -- yes --> W[Record winner]
    C -- no --> T[Record tie]
    W --> M[Win rate and interval]
    T --> M
    H[Human-labeled calibration set] -.-> K[Agreement check]
    K -.-> J1
```

मूल्यांकन समूह में हर input के लिए, दोनों सिस्टम outputs उत्पन्न करते हैं। judge क्रम बदलकर उनकी दो बार तुलना करता है, जो स्थिति पक्षपात को रद्द करता है: अगर judge दोनों बार A पसंद करता है, A जीतता है; अगर इसकी प्राथमिकता क्रम के साथ पलटती है, तुलना एक बराबरी गिनी जाती है। निर्णय एक जीत दर में एकत्रित होते हैं। अलग से, एक calibration समूह पर मानव labels के साथ judge की सहमति आपको बताती है कि संख्याओं पर भरोसा करना है या नहीं।

## उदाहरण

ticket सारांशों के लिए एक युग्मवार judge, क्रम बदलने, संरचित निर्णयों, और [Cohen's kappa](https://en.wikipedia.org/wiki/Cohen%27s_kappa) का उपयोग करके मानव labels के विरुद्ध एक calibration जाँच के साथ, जो संयोग से परे सहमति मापता है।

```typescript
interface Ticket {
  id: string;
  text: string;
}

type Choice = "A" | "B" | "tie";

interface JudgeVerdict {
  reasoning: string; // short, produced before the choice
  winner: Choice;
}

// Any client that returns JSON matching the schema; see Structured Output.
type CompleteJson = <T>(args: { system: string; user: string; schema: object }) => Promise<T>;

const RUBRIC = `You are grading summaries of customer support tickets for support agents.
A better summary:
1. States the customer's problem and the outcome they want.
2. Includes order numbers, product names, and dates that appear in the ticket.
3. Contains nothing that is not supported by the ticket.
4. Is short enough to read in ten seconds. Do not prefer a summary just because it is longer.
Think briefly about each criterion, then choose the better summary, or "tie" if neither is clearly better.`;

const verdictSchema = {
  type: "object",
  properties: {
    reasoning: { type: "string" },
    winner: { type: "string", enum: ["A", "B", "tie"] },
  },
  required: ["reasoning", "winner"],
  additionalProperties: false,
};

export class PairwiseJudge {
  constructor(private readonly complete: CompleteJson) {}

  private ask(ticket: Ticket, first: string, second: string): Promise<JudgeVerdict> {
    return this.complete<JudgeVerdict>({
      system: RUBRIC,
      user: `<ticket>\n${ticket.text}\n</ticket>\n<summary_a>\n${first}\n</summary_a>\n<summary_b>\n${second}\n</summary_b>`,
      schema: verdictSchema,
    });
  }

  // Judge twice with positions swapped; only a consistent preference counts.
  async compare(ticket: Ticket, baseline: string, candidate: string): Promise<"baseline" | "candidate" | "tie"> {
    const [forward, reversed] = await Promise.all([
      this.ask(ticket, baseline, candidate),
      this.ask(ticket, candidate, baseline),
    ]);
    if (forward.winner === "A" && reversed.winner === "B") return "baseline";
    if (forward.winner === "B" && reversed.winner === "A") return "candidate";
    return "tie";
  }
}

export async function winRate(
  judge: PairwiseJudge,
  cases: { ticket: Ticket; baseline: string; candidate: string }[],
): Promise<{ candidateWinRate: number; ties: number; n: number }> {
  const results = await Promise.all(cases.map((c) => judge.compare(c.ticket, c.baseline, c.candidate)));
  const wins = results.filter((r) => r === "candidate").length;
  const losses = results.filter((r) => r === "baseline").length;
  const decided = wins + losses;
  return { candidateWinRate: decided ? wins / decided : 0.5, ties: results.length - decided, n: results.length };
}

// Agreement between judge and human labels, corrected for chance.
export function cohensKappa<T extends string>(judge: T[], human: T[]): number {
  if (judge.length !== human.length || judge.length === 0) throw new Error("label arrays must match and be non-empty");
  const n = judge.length;
  const labels = [...new Set([...judge, ...human])];
  const observed = judge.filter((label, i) => label === human[i]).length / n;
  const expected = labels.reduce((sum, label) => {
    const pJudge = judge.filter((x) => x === label).length / n;
    const pHuman = human.filter((x) => x === label).length / n;
    return sum + pJudge * pHuman;
  }, 0);
  return expected === 1 ? 1 : (observed - expected) / (1 - expected);
}

// Usage in a CI job that gates prompt changes.
declare const completeJson: CompleteJson;
declare function loadCalibrationSet(): Promise<{ ticket: Ticket; baseline: string; candidate: string; humanPick: "baseline" | "candidate" | "tie" }[]>;
declare function loadRegressionCases(): Promise<{ ticket: Ticket; baseline: string; candidate: string }[]>;

const judge = new PairwiseJudge(completeJson);

const calibration = await loadCalibrationSet();
const judgePicks = await Promise.all(calibration.map((c) => judge.compare(c.ticket, c.baseline, c.candidate)));
const kappa = cohensKappa(judgePicks, calibration.map((c) => c.humanPick));
if (kappa < 0.6) throw new Error(`Judge agreement with humans too low (kappa ${kappa.toFixed(2)}); fix the rubric first`);

const result = await winRate(judge, await loadRegressionCases());
console.log(`Candidate wins ${(result.candidateWinRate * 100).toFixed(1)}% of decided comparisons (${result.ties} ties, n=${result.n})`);
```

judge अपने चयन से पहले एक छोटा तर्क field उत्पन्न करता है, [चेन-ऑफ़-थॉट प्रॉम्प्टिंग](../चेन-ऑफ़-थॉट-प्रॉम्प्टिंग/) का एक हल्का रूप जो निर्णयों को सुधारता है और जब आप इससे असहमत हों तो आपको पढ़ने के लिए कुछ देता है। rubric स्पष्ट रूप से judge को लंबाई को पुरस्कृत न करने को कहता है। calibration चरण उस judge से जीत दर रिपोर्ट करने से मना करता है जो आपके लोगों से सहमत नहीं, जो पूरे पैटर्न में सबसे महत्वपूर्ण अकेली सुरक्षा है। 0.6 सीमा एक टीम विकल्प है, एक सार्वभौमिक स्थिरांक नहीं।

## कब उपयोग करें

- आप prompts, models, या retrieval settings पर पुनरावृत्ति करते हैं और हर बदलाव पर एक regression संकेत चाहिए।
- outputs खुले-अंत वाला text हैं जहाँ सटीक-मिलान या अतिव्यापन metrics वह चूकते हैं जो मायने रखता है।
- आप live traffic का नमूना लेकर production गुणवत्ता की निगरानी करना चाहते हैं, [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/) के हिस्से के रूप में।
- आपको छाँटना है: judge को संभावित विफलताओं को चिह्नित करने दें ताकि मानव समीक्षक केवल उन पर समय बिताएँ।
- आप एक [A/B टेस्टिंग](../a-b-टेस्टिंग/) चला रहे हैं और users को उजागर करने से पहले एक offline गुणवत्ता अनुमान चाहते हैं।

## कब उपयोग न करें

- कार्य का एक जाँचने योग्य उत्तर है: कोड जिसे परीक्षण पास करने होंगे, ज्ञात मानों के साथ निकाले fields, एक गणित परिणाम। नियतात्मक जाँचें उपयोग करें; वे सस्ती और सटीक हैं।
- आपने judge को मानव labels के विरुद्ध सत्यापित नहीं किया। एक असत्यापित judge आत्मविश्वासी संख्याएँ उत्पन्न करता है जिनका कोई मतलब न हो।
- निर्णय को ऐसी विशेषज्ञता या context चाहिए जो judge में नहीं, जैसे चिकित्सा सटीकता या आपकी कंपनी की अलिखित परिपाटियाँ। विशेषज्ञ समीक्षा उपयोग करें, संभवतः judge-आधारित छँटाई के साथ।
- हर अनुरोध पर एक inline सुरक्षा gate के रूप में। [गार्डरेल](../गार्डरेल/) उपयोग करें, जो latency के लिए बनी हैं, और judges को मूल्यांकन के लिए रखें।
- उच्च-दाँव परिणामों पर अंतिम अधिकार के रूप में। जहाँ त्रुटियाँ महँगी हैं वहाँ [ह्यूमन-इन-द-लूप](../ह्यूमन-इन-द-लूप/) समीक्षा रखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| मामूली लागत पर मिनटों में हज़ारों outputs का मूल्यांकन करता है | जब तक आप नियंत्रित न करें, स्थिति, लंबाई, और अपनी शैली की ओर पक्षपाती |
| खुले-अंत वाले outputs संभालता है जो string metrics नहीं कर सकते | भरोसेमंद होने के लिए मानव-labeled calibration data चाहिए |
| दोहराने योग्य: वही rubric, वही judge, तुलनीय runs | जब judge model या rubric बदलता है तो अंक खिसकते हैं |
| rubric गुणवत्ता मानदंडों को स्पष्ट और समीक्षा योग्य बनाता है | खेला जा सकता है: एक judge के विरुद्ध कठोर अनुकूलन इसके अंधे स्थान खोजता है |
| औचित्य आपको विफलताएँ debug करने में मदद करते हैं | उन कार्यों का न्याय करने में कमज़ोर जो judge स्वयं हल कर सकने से कठिन हैं |

केंद्रीय तनाव पैमाने और वैधता के बीच है। एक judge आपको लोगों से कहीं अधिक मापने देता है, लेकिन यह जो मापता है वह गुणवत्ता का इसका अपना सन्निकटन है। उस सन्निकटन को ईमानदार रखें: judge model version को pin करें, rubric को version करें, जब भी कोई बदले तब मनुष्यों के साथ सहमति मापें, और judge पर भरोसा होने के बाद भी मानव समीक्षा की एक छोटी, नियमित धारा रखें। judge को किसी अन्य माप उपकरण की तरह मानें जिसे आवधिक calibration चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **तुलनाओं के लिए युग्मवार, निगरानी के लिए बिंदुवार पसंद करें।** “क्या B, A से बेहतर है?” के लिए युग्मवार निर्णय अधिक स्थिर हैं; प्रति मानदंड बिंदुवार पास/विफल समय के साथ ट्रैक करना आसान है।
- **द्विआधारी या छोटे पैमाने उपयोग करें।** “क्या सारांश में order number शामिल है? हाँ/नहीं” “पूर्णता को 1 से 10 तक rate करें” से अधिक विश्वसनीय है।
- **स्थितियाँ बदलें और पलटों को बराबरी गिनें।** Wang और सहयोगियों (2023) ने दिखाया कि उम्मीदवारों को केवल फिर से क्रमित करना बदल सकता है कि judge किसे पसंद करता है।
- **judge के रूप में एक अलग, अधिमानतः मज़बूत, model उपयोग करें।** आत्म-न्याय अंकों को फुलाता है। छोटे, विविध models का एक panel कम लागत पर एक बड़े judge से मेल खा सकता है (Verga और सहयोगी, 2024)।
- **अनिश्चितता रिपोर्ट करें।** 80 तुलनाओं पर 54 प्रतिशत जीत दर शोर है। एक विश्वास अंतराल गणना करें और अपने मूल्यांकन समूह का आकार तदनुसार रखें।
- **असहमतियाँ पढ़ें।** वे मामले जहाँ judge और मनुष्य असहमत हैं वे हैं जहाँ rubric अस्पष्ट है। rubric ठीक करें, labels नहीं।
- **judge prompts को training loop से बाहर रखें।** अगर परीक्षणाधीन सिस्टम उसी judge के विरुद्ध tuned है, तो आप इस पर overfit करेंगे।

## ज्ञात उपयोग

- एमटी-बेंच और Chatbot Arena, Zheng और सहयोगियों द्वारा प्रस्तुत, crowdsourced मानव votes के साथ बहु-turn बातचीत को grade करने के लिए मज़बूत LLMs का उपयोग करते हैं।
- जी-इवैल सारांश और dialogue गुणवत्ता को अंक देने के लिए chain-of-thought और form-भरने के साथ एक LLM उपयोग करता है।
- प्रोमेथियस एक open model है जिसे विशेष रूप से एक rubric-पालन करने वाले evaluator के रूप में कार्य करने के लिए प्रशिक्षित किया गया है।
- संवैधानिक एआई (Constitutional AI) training के दौरान लिखित सिद्धांतों के विरुद्ध model-उत्पन्न प्रतिक्रिया का उपयोग करता है, मानव labels के स्थान पर AI निर्णय का एक शुरुआती बड़े पैमाने का उपयोग।
- ओपन-सोर्स मूल्यांकन frameworks, जैसे OpenAI Evals, Ragas, और promptfoo, model-graded evaluators ship करते हैं।

## संबंधित पैटर्न

- [इवैल्यूएटर-ऑप्टिमाइज़र](../इवैल्यूएटर-ऑप्टिमाइज़र/): एक judge को एक generation loop के अंदर रखता है ताकि इसकी प्रतिक्रिया संशोधनों को चलाए; LLM-as-a-Judge अपने आप में केवल मापता है।
- [रिफ़्लेक्शन (एजेंट)](../रिफ़्लेक्शन-एजेंट/): एक model अपने काम की आलोचना करता है; एक judge आमतौर पर एक निश्चित rubric के साथ एक अलग model है।
- [ह्यूमन-इन-द-लूप](../ह्यूमन-इन-द-लूप/): मानव समीक्षा वह ज़मीनी सत्य है जो judge को calibrate करती है।
- [गार्डरेल](../गार्डरेल/): runtime प्रवर्तन; judges offline या नमूना मूल्यांकन के लिए हैं।
- [निरंतर मॉडल मूल्यांकन](../निरंतर-मॉडल-मूल्यांकन/): judges निरंतर निगरानी के लिए गुणवत्ता metrics प्रदान करते हैं।
- [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/): निर्णयों को machine-पठनीय और विश्वसनीय रूप से parse योग्य बनाता है।
- [चेन-ऑफ़-थॉट प्रॉम्प्टिंग](../चेन-ऑफ़-थॉट-प्रॉम्प्टिंग/): निर्णय से पहले एक संक्षिप्त तर्क judge सटीकता सुधारता है।
- [A/B टेस्टिंग](../a-b-टेस्टिंग/): judges एक online प्रयोग से पहले एक offline अनुमान देते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Lianmin Zheng और अन्य, “Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena”, NeurIPS 2023 Datasets and Benchmarks Track। <https://arxiv.org/abs/2306.05685>
- Yang Liu और अन्य, “G-Eval: NLG Evaluation using GPT-4 with Better Human Alignment”, EMNLP 2023। <https://arxiv.org/abs/2303.16634>
- Seungone Kim और अन्य, “Prometheus: Inducing Fine-grained Evaluation Capability in Language Models”, ICLR 2024। <https://arxiv.org/abs/2310.08491>
- Peiyi Wang और अन्य, “Large Language Models are not Fair Evaluators”, 2023। <https://arxiv.org/abs/2305.17926>
- Pat Verga और अन्य, “Replacing Judges with Juries: Evaluating LLM Generations with a Panel of Diverse Models”, 2024। <https://arxiv.org/abs/2404.18796>
- Yuntao Bai और अन्य, “Constitutional AI: Harmlessness from AI Feedback”, Anthropic, 2022। <https://arxiv.org/abs/2212.08073>
- Hamel Husain, “Using LLM-as-a-Judge For Evaluation: A Complete Guide”, 2024। <https://hamel.dev/blog/posts/llm-judge/>
- Wikipedia, “Inter-rater reliability”। <https://en.wikipedia.org/wiki/Inter-rater_reliability>
