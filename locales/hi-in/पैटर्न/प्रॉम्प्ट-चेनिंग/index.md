---
title: प्रॉम्प्ट चेनिंग
slug: प्रॉम्प्ट-चेनिंग
category: ai-and-ml
kind: pattern
summary: एक कार्य को LLM calls के एक निश्चित क्रम में बाँटें, जहाँ हर call पिछली call के output पर काम करती है और कोड चरणों के बीच परिणाम जाँचता है।
aliases:
  - प्रॉम्प्ट चेनिंग
  - प्रॉम्प्ट शृंखलन
  - एलएलएम चेन
  - प्रॉम्प्ट पाइपलाइन
  - क्रमिक वर्कफ़्लो
  - Prompt Chaining
  - LLM Chain
  - Prompt Pipeline
  - Sequential Workflow
tags:
  - llm
  - workflows
  - pipelines
  - decomposition
related:
  - ऑगमेंटेड-llm
  - पाइप-और-फ़िल्टर
  - llm-रूटिंग
  - ऑर्केस्ट्रेटर-वर्कर
  - इवैल्यूएटर-ऑप्टिमाइज़र
  - स्ट्रक्चर्ड-आउटपुट
  - गार्डरेल
  - चेन-ऑफ़-थॉट-प्रॉम्प्टिंग
---
# प्रॉम्प्ट चेनिंग

## सारांश

prompt chaining एक कार्य को चरणों की एक निश्चित शृंखला में विघटित करती है, हर एक अपनी language model call द्वारा संभाला गया, हर call पिछली वाली का output उपभोग करते हुए। चरणों के बीच, साधारण कोड मध्यवर्ती परिणाम जाँच सकता है (एक “gate”) और रोक, retry, या शाखा बना सकता है। आप उच्च सटीकता के लिए थोड़ी latency का व्यापार करते हैं, क्योंकि हर call एक संकीर्ण काम करती है जिसमें model अच्छा है।

## अन्य नाम

एलएलएम चेन (LLM Chain), प्रॉम्प्ट पाइपलाइन (Prompt Pipeline), क्रमिक वर्कफ़्लो (Sequential Workflow)। Microsoft का agent orchestration मार्गदर्शन बहु-agent संस्करण को “sequential orchestration” कहता है।

## उद्देश्य

model को एक समय में एक अच्छी तरह सीमित उप-कार्य देकर, और उन जगहों पर प्रोग्रामेटिक जाँचें डालकर जहाँ एक शुरुआती चरण में एक ग़लती नीचे की हर चीज़ को बर्बाद कर देगी, एक बहु-चरण कार्य पर विश्वसनीय परिणाम पाएँ।

## समस्या

आपका marketplace विक्रेताओं को कुछ तस्वीरें और एक मोटा नोट upload करने देता है (“नीला merino sweater, size M, दो बार पहना, बाएँ आस्तीन पर छोटा खिंचाव”)। आप एक समाप्त product listing चाहते हैं: search filters के लिए संरचित विशेषताएँ, एक अनुपालक शीर्षक, एक मैत्रीपूर्ण विवरण, और English और Spanish में संस्करण।

पहला प्रयास एक बड़ा prompt है: “विशेषताएँ निकालें, 80 अक्षरों से कम का एक शीर्षक लिखें, दोषों का उल्लेख करने वाला एक विवरण लिखें, हमारी प्रतिबंधित-शब्द सूची का पालन करें, और English और Spanish को JSON के रूप में output करें।” यह ज़्यादातर काम करता है। फिर reports आती हैं। कुछ शीर्षक 80 अक्षरों से अधिक हैं। कुछ विवरण दोष छोड़ देते हैं, जो प्रयुक्त वस्तुओं के लिए एक क़ानूनी समस्या है। Spanish कभी-कभी brand नाम का अनुवाद करता है। जब कुछ ग़लत होता है आप नहीं बता सकते कि model ने कौन सा निर्देश छोड़ा, और prompt में हर सुधार कुछ और तोड़ता है।

model इसलिए विफल नहीं हो रहा कि कार्य इसकी क्षमता से परे है। यह इसलिए विफल हो रहा है कि एक call एक दर्जन निर्देशों को उछाल रही है, और उन सब पर फैला ध्यान हर एक पर पतला है।

## संदर्भ और प्रभावी कारक

- **संकीर्ण prompts अधिक सटीक हैं।** एक चीज़ करने को कहा गया model छह करने को कहे गए से बेहतर निर्देशों का पालन करता है।
- **कुछ चरण कोड द्वारा जाँचने योग्य हैं।** लंबाई सीमाएँ, आवश्यक fields, और प्रतिबंधित शब्दों को सत्यापित करने के लिए एक model की ज़रूरत नहीं।
- **त्रुटियाँ चक्रवृद्धि होती हैं।** चरण एक में निकाली एक ग़लत विशेषता शीर्षक, विवरण, और अनुवाद को विषाक्त करती है।
- **latency और लागत जुड़ती हैं।** हर अतिरिक्त call एक round trip और tokens जोड़ती है।
- **debug योग्यता मायने रखती है।** जब output ग़लत है, आप ठीक देखना चाहते हैं कि किस चरण ने ग़लती उत्पन्न की।
- **चरण पहले से ज्ञात हैं।** इस प्रकार के कार्य के लिए, आप input देखने से पहले क्रम लिख सकते हैं।

## समाधान

कार्य को model calls की एक [pipeline](https://en.wikipedia.org/wiki/Pipeline_(software)) के रूप में लिखें। हर चरण का अपना prompt, अपने input और output प्रकार, और, जहाँ उपयोगी हो, एक gate है जो अगले चरण के चलने से पहले output जाँचता है।

प्रतिभागी हैं:

- **चरण**: अलग-अलग model calls, हर एक एक केंद्रित prompt के साथ। एक चरण अपने tools या retrieval के साथ एक [ऑगमेंटेड LLM](../ऑगमेंटेड-llm/) हो सकता है।
- **Gates**: चरणों के बीच नियतात्मक जाँचें (schema सत्यापन, लंबाई जाँचें, आवश्यक सामग्री)। एक gate पास, विफल, या पिछले चरण से प्रतिक्रिया के साथ फिर से कोशिश करने को कह सकता है।
- **Chain runner**: वह कोड जो चरणों को क्रम में निष्पादित करता है, gates लागू करता है, हर मध्यवर्ती output दर्ज करता है, और विफलता संभालता है।
- **Context**: एक चरण से अगले तक पास किया typed data। इसे स्पष्ट रखें; हर चरण को केवल वह मिलना चाहिए जिसकी इसे ज़रूरत है।

क्रम आपके द्वारा तय है, model द्वारा चुना नहीं। यही prompt chaining को [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/) से अलग करता है, जहाँ एक model run time पर उप-कार्य तय करता है, और [LLM रूटिंग](../llm-रूटिंग/) से, जहाँ एक model कई पथों में से एक चुनता है। एक chain अपने चरणों में से एक के रूप में एक router रख सकती है, लेकिन chain स्वयं एक सीधी रेखा है।

prompt chaining सामान्य [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) शैली को model calls पर लागू करती है। अंतर यह है कि filters क्या हैं: संभाव्य घटक जिनके outputs को जाँच चाहिए, यही कारण है कि gates बाद का विचार होने के बजाय पैटर्न का एक प्रथम-श्रेणी हिस्सा हैं।

## संरचना

```mermaid
flowchart LR
    In[Seller notes] --> S1[Extract attributes]
    S1 --> G1{Gate: schema valid?}
    G1 -- no --> S1
    G1 -- yes --> S2[Write title and description]
    S2 --> G2{Gate: length, defects, banned words}
    G2 -- no --> S2
    G2 -- yes --> S3[Translate]
    S3 --> Out[Listing]
    G1 -- retries exhausted --> F[Flag for human review]
    G2 -- retries exhausted --> F
```

runner निष्कर्षण चरण call करता है, परिणाम को एक schema के विरुद्ध सत्यापित करता है, और विफल होने पर सत्यापन त्रुटि के साथ वापस loop करता है। copywriting चरण केवल सत्यापित विशेषताएँ प्राप्त करता है, और इसका gate कोड में कठोर नियम जाँचता है। अनुवाद चरण समाप्त English text प्राप्त करता है। अगर कोई gate कुछ प्रयासों के बाद विफल होता रहता है, तो मद प्रकाशित होने के बजाय एक व्यक्ति के पास जाती है।

## उदाहरण

उदाहरण तीन चरणों और दो gates में एक listing बनाता है। हर चरण एक छोटा function है; runner retries संभालता है और एक trace रखता है।

```typescript
interface ModelClient {
  complete(req: { system: string; prompt: string; json?: boolean }): Promise<string>;
}

interface Attributes {
  category: string;
  brand: string | null;
  color: string;
  size: string | null;
  material: string | null;
  condition: "new" | "like-new" | "good" | "fair";
  defects: string[];
}

interface Copy { title: string; description: string }
interface Listing { attributes: Attributes; en: Copy; es: Copy }

class GateError extends Error {}

type Gate<T> = (value: T) => void; // throws GateError with a message the model can act on

interface TraceEntry { step: string; attempt: number; output: string; error?: string }

async function runStep<T>(
  name: string,
  trace: TraceEntry[],
  call: (feedback: string | null) => Promise<string>,
  parse: (raw: string) => T,
  gate: Gate<T>,
  maxAttempts = 3,
): Promise<T> {
  let feedback: string | null = null;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const raw = await call(feedback);
    try {
      const value = parse(raw);
      gate(value);
      trace.push({ step: name, attempt, output: raw });
      return value;
    } catch (error) {
      feedback = error instanceof Error ? error.message : String(error);
      trace.push({ step: name, attempt, output: raw, error: feedback });
    }
  }
  throw new GateError(`Step "${name}" failed after ${maxAttempts} attempts: ${feedback}`);
}

const CONDITIONS = ["new", "like-new", "good", "fair"] as const;
const BANNED = [/\bauthentic\b/i, /\bguaranteed\b/i, /\bbest price\b/i];

const attributesGate: Gate<Attributes> = (a) => {
  if (!a.category || !a.color) throw new GateError("category and color are required");
  if (!CONDITIONS.includes(a.condition)) throw new GateError(`condition must be one of ${CONDITIONS.join(", ")}`);
  if (!Array.isArray(a.defects)) throw new GateError("defects must be an array, possibly empty");
};

const copyGate = (attributes: Attributes): Gate<Copy> => (c) => {
  if (c.title.length > 80) throw new GateError(`title is ${c.title.length} characters; maximum is 80`);
  for (const defect of attributes.defects) {
    const keyword = defect.split(" ").at(-1) ?? defect;
    if (!c.description.toLowerCase().includes(keyword.toLowerCase())) {
      throw new GateError(`description must mention the defect "${defect}"`);
    }
  }
  const banned = BANNED.find((re) => re.test(c.title) || re.test(c.description));
  if (banned) throw new GateError(`remove the phrase matching ${banned}`);
};

const withFeedback = (prompt: string, feedback: string | null) =>
  feedback ? `${prompt}\n\nYour previous answer was rejected: ${feedback}. Fix that and answer again.` : prompt;

export async function buildListing(model: ModelClient, sellerNotes: string): Promise<{ listing: Listing; trace: TraceEntry[] }> {
  const trace: TraceEntry[] = [];

  const attributes = await runStep(
    "extract",
    trace,
    (fb) => model.complete({
      system: "Extract product attributes from seller notes. Reply with JSON only. Use null when unknown.",
      prompt: withFeedback(`Seller notes:\n${sellerNotes}`, fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Attributes,
    attributesGate,
  );

  const en = await runStep(
    "copywrite",
    trace,
    (fb) => model.complete({
      system: "Write a marketplace title (max 80 characters) and a two-paragraph description. Mention every defect plainly. Reply as JSON {title, description}.",
      prompt: withFeedback(`Attributes:\n${JSON.stringify(attributes)}`, fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Copy,
    copyGate(attributes),
  );

  const es = await runStep(
    "translate",
    trace,
    (fb) => model.complete({
      system: "Translate this listing to Latin American Spanish. Keep brand names unchanged. Reply as JSON {title, description}.",
      prompt: withFeedback(JSON.stringify(en), fb),
      json: true,
    }),
    (raw) => JSON.parse(raw) as Copy,
    (c) => {
      if (c.title.length > 80) throw new GateError("title over 80 characters");
      if (attributes.brand && !c.title.includes(attributes.brand)) throw new GateError(`keep the brand "${attributes.brand}" unchanged`);
    },
  );

  return { listing: { attributes, en, es }, trace };
}
```

इसका उपयोग साधारण application कोड है। एक gate विफलता एक ख़राब listing के बजाय एक समीक्षा कार्य बन जाती है।

```typescript
declare const model: ModelClient;
declare function publish(listing: Listing): Promise<void>;
declare function sendToReview(notes: string, reason: string): Promise<void>;

const notes = "Blue Patagonia merino sweater, size M, worn twice, small pull on left sleeve";
try {
  const { listing, trace } = await buildListing(model, notes);
  console.info(`built listing in ${trace.length} model calls`);
  await publish(listing);
} catch (error) {
  if (error instanceof GateError) await sendToReview(notes, error.message);
  else throw error;
}
```

ध्यान दें कि copywriting चरण कभी कच्चे विक्रेता नोट्स नहीं देखता, केवल सत्यापित विशेषताएँ। वह अलगाव जानबूझकर है: यह model को असत्यापित दावे फिर से प्रस्तुत करने से रोकता है, और इसका मतलब है कि विवरण में एक bug हमेशा या तो विशेषताओं या copywriting prompt तक पता लगाया जा सकता है।

## कब उपयोग करें

- कार्य उप-कार्यों के एक ज्ञात, निश्चित क्रम में साफ़ विघटित होता है (रूपरेखा, फिर मसौदा, फिर संपादन)।
- एक-बार के prompts निर्देश छोड़ रहे हैं, और हर निर्देश अपने आप में आसान होगा।
- मध्यवर्ती परिणाम कोड में सस्ते में जाँचे जा सकते हैं, इसलिए आप त्रुटियाँ जल्दी पकड़ सकते हैं।
- आपको output का audit या debug करना है और देखना चाहते हैं कि प्रक्रिया में कहाँ एक ग़लती प्रवेश की।
- विभिन्न चरण विभिन्न models, temperatures, या tools से लाभान्वित होते हैं (निष्कर्षण के लिए एक छोटा model, लेखन के लिए एक मज़बूत model)।

## कब उपयोग न करें

- एक अकेली call पहले से आपके गुणवत्ता मानदंड को पूरा करती है। अतिरिक्त चरण केवल latency और लागत जोड़ते हैं।
- उप-कार्य पहले से ज्ञात नहीं हो सकते और input पर निर्भर हैं। [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/) उपयोग करें।
- उप-कार्य एक-दूसरे से स्वतंत्र हैं। उन्हें क्रम में के बजाय [सेक्शनिंग और वोटिंग](../सेक्शनिंग-और-वोटिंग/) के साथ समानांतर में चलाएँ।
- चरणों को दोनों तरफ़ बहती जानकारी के साथ तंग आगे-पीछे चाहिए। एक chain केवल आगे बहती है; एक [इवैल्यूएटर-ऑप्टिमाइज़र](../इवैल्यूएटर-ऑप्टिमाइज़र/) loop या एक agent पर विचार करें।
- संवादात्मक latency महत्वपूर्ण है और हर चरण user के अनुरोध पथ पर होना चाहिए।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर call का एक संकीर्ण काम है, जो निर्देश पालन सुधारता है | कुल latency हर चरण का योग है |
| gates त्रुटियों को चक्रवृद्धि होने से पहले पकड़ते हैं | लिखने, version करने, और मूल्यांकन करने के लिए अधिक prompts |
| मध्यवर्ती outputs विफलताओं को खोजना आसान बनाते हैं | एक शुरुआती चरण में खोई जानकारी बाद में पुनर्प्राप्त नहीं हो सकती |
| चरण विभिन्न models और settings उपयोग कर सकते हैं | अति-विभाजन वह context हटाता है जिसकी एक चरण को अपना काम अच्छी तरह करने के लिए ज़रूरत है |
| नियतात्मक नियंत्रण प्रवाह परीक्षण और तर्क करने में आसान है | कठोर क्रम असामान्य inputs के अनुकूल नहीं हो सकता |

केंद्रीय तनाव विघटन और context के बीच है। हर विभाजन एक चरण को आसान और अधिक जाँचने योग्य बनाता है, और संकीर्ण करता है कि वह चरण क्या देख सकता है। उन बिंदुओं पर बाँटें जहाँ मध्यवर्ती output एक स्वाभाविक, जाँचने योग्य artifact है (संरचित विशेषताएँ, एक रूपरेखा, एक मसौदा), और वह सब आगे पास करें जिसकी अगले चरण को वास्तव में ज़रूरत है। अगर आप ख़ुद को “बस मामले में” हर चरण को मूल input पास करते पाते हैं, तो chain ग़लत जगह पर बाँटी गई हो सकती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सीमाओं को type करें।** चरणों के बीच [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/) या JSON schemas उपयोग करें ताकि gates गद्य parse करने के बजाय fields सत्यापित कर सकें।
- **gate त्रुटियाँ वापस खिलाएँ।** विशिष्ट अस्वीकृति कारण के साथ एक retry एक अंधे retry से कहीं तेज़ अभिसरित होता है।
- **retries सीमित करें और escalate करें।** हर gate को एक निकास चाहिए: एक fallback, एक मानव समीक्षा queue, या एक स्पष्ट त्रुटि। transport त्रुटियों के लिए [रीट्राई](../रीट्राई/) नीतियों के साथ जोड़ें, जो gate विफलताओं से एक अलग चिंता है।
- **एक trace रखें।** हर चरण का prompt, output, और gate निर्णय संग्रहीत करें। यह आपका प्राथमिक debugging और मूल्यांकन उपकरण है।
- **प्रति चरण मूल्यांकन करें।** हर चरण के लिए एक छोटा परीक्षण समूह बनाएँ। निष्कर्षण में एक regression निष्कर्षण मूल्यांकन में दिखना चाहिए, केवल end-to-end अंकों में नहीं।
- **chain-of-thought से भ्रमित न हों।** [चेन-ऑफ़-थॉट प्रॉम्प्टिंग](../चेन-ऑफ़-थॉट-प्रॉम्प्टिंग/) एक call से चरण दर चरण तर्क करने को कहती है; prompt chaining बीच में कोड के साथ अलग calls करती है।
- **चरणों के पार injection का ध्यान रखें।** एक चरण का output अगले का input है। अगर एक शुरुआती चरण अविश्वसनीय text संसाधित करता है, तो इसके output को भी अविश्वसनीय मानें।

## ज्ञात उपयोग

- एंथ्रोपिक का “Building effective agents” prompt chaining को पहले workflow पैटर्न के रूप में सूचीबद्ध करता है, marketing copy लिखने और फिर इसका अनुवाद करने, या एक रूपरेखा लिखने, इसे जाँचने, और फिर दस्तावेज़ लिखने जैसे उदाहरणों के साथ।
- वू, टेरी, और काई का “AI Chains” अध्ययन (CHI 2022) ने पाया कि chaining ने users की नियंत्रण की भावना और model व्यवहार debug करने की उनकी क्षमता सुधारी।
- लैंगचेन का मूल केंद्रीय अमूर्तन मॉडल कॉल की “chain” था, और लैंगग्राफ़, वर्सेल एआई एसडीके, और माइक्रोसॉफ़्ट का सिमैंटिक कर्नेल सभी क्रमिक एलएलएम वर्कफ़्लो प्रलेखित करते हैं।
- डीएसपाई model calls की एक chain को एक program के रूप में मानता है जिसके prompts स्वचालित रूप से अनुकूलित किए जा सकते हैं।

## संबंधित पैटर्न

- [ऑगमेंटेड LLM](../ऑगमेंटेड-llm/): हर चरण के लिए उपयोग निर्माण खंड।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): सामान्य architectural शैली जिसे prompt chaining model calls पर लागू करती है।
- [LLM रूटिंग](../llm-रूटिंग/): एक निश्चित क्रम पर चलने के बजाय एक पथ चुनती है; अक्सर एक chain का पहला चरण।
- [ऑर्केस्ट्रेटर-वर्कर](../ऑर्केस्ट्रेटर-वर्कर/): तब उपयोग करें जब चरण पहले से तय नहीं हो सकते।
- [सेक्शनिंग और वोटिंग](../सेक्शनिंग-और-वोटिंग/): स्वतंत्र उप-कार्यों के लिए समानांतर समकक्ष।
- [इवैल्यूएटर-ऑप्टिमाइज़र](../इवैल्यूएटर-ऑप्टिमाइज़र/): जब गुणवत्ता व्यक्तिपरक हो तो एक loop में एक कोड gate को एक model आलोचक से बदलता है।
- [स्ट्रक्चर्ड आउटपुट](../स्ट्रक्चर्ड-आउटपुट/): चरणों के बीच हस्तांतरण को typed और जाँचने योग्य बनाता है।
- [गार्डरेल](../गार्डरेल/): gates guardrail का एक हल्का, चरण-स्थानीय रूप हैं।

## संदर्भ और आगे पढ़ने के लिए

- Erik Schluntz और Barry Zhang, “Building effective agents”, Anthropic Engineering, दिसंबर 2024। <https://www.anthropic.com/engineering/building-effective-agents>
- Anthropic, GitHub पर claude-cookbooks repository, “patterns/agents” निर्देशिका, जिसमें chaining कवर करने वाली एक basic workflows notebook शामिल है। <https://github.com/anthropics/claude-cookbooks/tree/main/patterns/agents>
- Tongshuang Wu, Michael Terry, और Carrie J. Cai, “AI Chains: Transparent and Controllable Human-AI Interaction by Chaining Large Language Model Prompts”, CHI 2022। <https://arxiv.org/abs/2110.01691>
- Omar Khattab और अन्य, “DSPy: Compiling Declarative Language Model Calls into Self-Improving Pipelines”, 2023। <https://arxiv.org/abs/2310.03714>
- Lei Wang और अन्य, “Plan-and-Solve Prompting: Improving Zero-Shot Chain-of-Thought Reasoning by Large Language Models”, ACL 2023। <https://arxiv.org/abs/2305.04091>
- Microsoft, “AI agent orchestration patterns”, Azure Architecture Center। sequential orchestration कवर करता है। <https://learn.microsoft.com/en-us/azure/architecture/ai-ml/guide/ai-agent-design-patterns>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003। Pipes and Filters अध्याय अंतर्निहित शैली का वर्णन करता है। <https://www.enterpriseintegrationpatterns.com/>
- Chip Huyen, *AI Engineering: Building Applications with Foundation Models*, O'Reilly Media, 2025।
